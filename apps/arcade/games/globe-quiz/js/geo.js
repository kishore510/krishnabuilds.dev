// Globe maths, pure and DOM-free (tested by scripts/globe-quiz.test.mjs):
// decoding the TopoJSON shapes in world.js, the orthographic projection the
// globe is drawn with (and its inverse, for taps in the Atlas), country
// centres and sizes, great-circle distance and the plane's path.
const RAD = Math.PI / 180;

// Shapes -> { id, polys: [[ring of [lon, lat]]] }.
export function decodeWorld(transform, arcs, shapes) {
  const [sx, sy] = transform.scale, [tx, ty] = transform.translate;
  const abs = arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; });
  });
  const ring = (ids) => {
    const out = [];
    ids.forEach((i, k) => {
      const pts = i < 0 ? abs[~i].slice().reverse() : abs[i];
      out.push(...(k ? pts.slice(1) : pts));
    });
    return out;
  };
  return shapes.map(([id, polys]) => ({ id, polys: polys.map((p) => p.map(ring)) }));
}

// Longitudes of a ring made continuous (no jump at the date line).
export function unwrap(ring) {
  const out = []; let prev = null, off = 0;
  for (const [lon, lat] of ring) {
    if (prev !== null) { const d = lon - prev; if (d > 180) off -= 360; else if (d < -180) off += 360; }
    prev = lon; out.push([lon + off, lat]);
  }
  return out;
}
// Rough area in square degrees, scaled by cos(lat) so poles don't swell.
export function ringArea(ring) {
  const r = unwrap(ring); let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  const lat = r.reduce((s, p) => s + p[1], 0) / r.length;
  return Math.abs(a / 2) * Math.cos(lat * RAD);
}
export function toVec(lon, lat) { const l = lon * RAD, p = lat * RAD; return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)]; }
export function toLonLat(v) { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [Math.atan2(v[1], v[0]) / RAD, Math.asin(Math.max(-1, Math.min(1, v[2] / n))) / RAD]; }

// The centre of a shape's largest polygon, and how wide it is (degrees of
// arc from the centre to its farthest point): the globe leans in on small
// ones.
export function shapeInfo(shape) {
  let best = null, bestA = -1, total = 0;
  for (const p of shape.polys) { const a = ringArea(p[0]); total += a; if (a > bestA) { bestA = a; best = p[0]; } }
  const v = [0, 0, 0];
  for (const [lon, lat] of best) { const u = toVec(lon, lat); v[0] += u[0]; v[1] += u[1]; v[2] += u[2]; }
  let [lon, lat] = toLonLat(v);
  // a curved country (Norway, Chile) can have its mean outside itself: take
  // the nearest point inside instead
  const own = { polys: [[best]] };
  if (!contains(own, lon, lat)) {
    const r = unwrap(best); let lo0 = Infinity, lo1 = -Infinity, la0 = Infinity, la1 = -Infinity;
    for (const [x, y] of r) { lo0 = Math.min(lo0, x); lo1 = Math.max(lo1, x); la0 = Math.min(la0, y); la1 = Math.max(la1, y); }
    const step = Math.max(0.1, Math.min(lo1 - lo0, la1 - la0) / 40);
    let bd = Infinity, bp = null;
    for (let x = lo0; x <= lo1; x += step) for (let y = la0; y <= la1; y += step) {
      const lx = ((x + 540) % 360) - 180;
      if (!contains(own, lx, y)) continue;
      const d = arcDeg([lon, lat], [lx, y]);
      if (d < bd) { bd = d; bp = [lx, y]; }
    }
    if (bp) [lon, lat] = bp;
  }
  let span = 0;
  for (const [lo, la] of best) span = Math.max(span, arcDeg([lon, lat], [lo, la]));
  return { lon, lat, span, area: total };
}

export function arcDeg(a, b) {
  const u = toVec(a[0], a[1]), v = toVec(b[0], b[1]);
  return Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))) / RAD;
}
export const EARTH_KM = 6371;
export const distanceKm = (a, b) => (arcDeg(a, b) * RAD) * EARTH_KM;

// A point t (0-1) of the way along the great circle from a to b.
export function slerp(a, b, t) {
  const u = toVec(a[0], a[1]), v = toVec(b[0], b[1]);
  const w = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])));
  if (w < 1e-6) return [a[0], a[1]];
  const s = Math.sin(w), k1 = Math.sin((1 - t) * w) / s, k2 = Math.sin(t * w) / s;
  return toLonLat([u[0] * k1 + v[0] * k2, u[1] * k1 + v[1] * k2, u[2] * k1 + v[2] * k2]);
}

// Orthographic projection centred on (lon0, lat0): x right, y down, on a
// unit sphere; `z` >= 0 means the point faces the viewer.
export function makeView(lon0, lat0) {
  const l0 = lon0 * RAD, p0 = lat0 * RAD;
  return { lon0, lat0, sp0: Math.sin(p0), cp0: Math.cos(p0), l0 };
}
export function project(view, lon, lat) {
  const l = lon * RAD - view.l0, p = lat * RAD, cp = Math.cos(p), sp = Math.sin(p), cl = Math.cos(l);
  return { x: cp * Math.sin(l), y: -(view.cp0 * sp - view.sp0 * cp * cl), z: view.sp0 * sp + view.cp0 * cp * cl };
}
// Screen point on the unit disc -> [lon, lat], or null off the globe.
export function invert(view, x, y) {
  const yy = -y, rho = Math.hypot(x, yy);
  if (rho > 1) return null;
  if (rho < 1e-9) return [view.lon0, view.lat0];
  const c = Math.asin(rho), sc = Math.sin(c), cc = Math.cos(c);
  const lat = Math.asin(cc * view.sp0 + (yy * sc * view.cp0) / rho);
  const lon = view.l0 + Math.atan2(x * sc, rho * cc * view.cp0 - yy * sc * view.sp0);
  return [((lon / RAD + 540) % 360) - 180, lat / RAD];
}

// Is [lon, lat] inside a shape? Even-odd over every ring, with longitudes
// unwrapped around the point so the date line never splits a ring.
export function contains(shape, lon, lat) {
  let inside = false;
  for (const poly of shape.polys) for (const ring of poly) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      let xi = ring[i][0], xj = ring[j][0];
      xi = lon + ((((xi - lon) % 360) + 540) % 360) - 180;
      xj = lon + ((((xj - lon) % 360) + 540) % 360) - 180;
      if (Math.abs(xi - xj) > 180) continue;
      const yi = ring[i][1], yj = ring[j][1];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

// Ease a view's centre toward a target along the shorter way round.
export function lonDiff(a, b) { return ((((b - a) % 360) + 540) % 360) - 180; }

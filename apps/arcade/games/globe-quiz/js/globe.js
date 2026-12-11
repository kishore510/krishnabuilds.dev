// The globe: an orthographic projection of Natural Earth's 1:110m countries,
// drawn each frame. Unpainted land is parchment; painted countries take their
// continent's colour, complete ones get a gold edge. Hidden points are pushed
// onto the rim (cheap horizon clipping that fills correctly). The view can
// lean in (zoom) on a small country: the globe keeps its size and acts as a
// lens. Also the route of the flight, the plane, markers for countries too
// small to draw, and the highlight on the country being asked about.
import { V, OUT, hexA, glow } from './gfx.js';
import { TRANSFORM, ARCS, SHAPES } from './world.js';
import { COUNTRIES, BY_NUM, BY_CODE, CONTINENTS } from './countries.js';
import * as G from './geo.js';
import { fullMask } from './rules.js';

export const WORLD = G.decodeWorld(TRANSFORM, ARCS, SHAPES);
export const SHAPE_OF = {}; // country code -> shape
export const INFO = {}; // country code -> { lon, lat, span }
for (const s of WORLD) { const c = BY_NUM[s.id]; if (c) SHAPE_OF[c.code] = s; }
for (const c of COUNTRIES) INFO[c.code] = c.dot ? { lon: c.lon, lat: c.lat, span: 0.6 } : G.shapeInfo(SHAPE_OF[c.code]);
export const CENTRES = Object.fromEntries(COUNTRIES.map((c) => [c.code, [INFO[c.code].lon, INFO[c.code].lat]]));
// How far the globe leans in to show a country well (1 for big ones).
export function zoomFor(code) { const s = INFO[code].span; return Math.max(1, Math.min(4.5, 14 / Math.max(2.5, s))); }

const PARCH = '#f4e4c1', PARCH_EDGE = '#d9c39a', LAND_NEUTRAL = '#e2d3b3';
const SEA0 = '#3fb6d9', SEA1 = '#1a6fa8', SEA2 = '#0d3f73';

// The current transform, set by drawGlobe for project/hit helpers.
let cur = { cx: 0, cy: 0, R: 1, k: 1, view: G.makeView(0, 0) };
export function screenOf(lon, lat) { const p = G.project(cur.view, lon, lat); return { x: cur.cx + p.x * cur.k, y: cur.cy + p.y * cur.k, z: p.z, on: p.z >= 0 && Math.hypot(p.x * cur.k, p.y * cur.k) <= cur.R }; }
// A tap in the Atlas: which country is under (x, y)?
export function countryAt(x, y) {
  const dx = (x - cur.cx) / cur.k, dy = (y - cur.cy) / cur.k;
  if (Math.hypot(x - cur.cx, y - cur.cy) > cur.R) return null;
  const ll = G.invert(cur.view, dx, dy); if (!ll) return null;
  for (const c of COUNTRIES) if (!c.dot && G.contains(SHAPE_OF[c.code], ll[0], ll[1])) return c.code;
  let best = null, bd = 14; // markers: the nearest within reach of a finger
  for (const c of COUNTRIES) if (c.dot) { const p = screenOf(c.lon, c.lat); if (p.z < 0) continue; const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = c.code; } }
  return best;
}

function ringPath(c, ring) {
  let any = false, first = true;
  const { cx, cy, k, view } = cur;
  for (let i = 0; i < ring.length; i++) {
    const p = G.project(view, ring[i][0], ring[i][1]);
    let x = p.x, y = p.y;
    if (p.z < 0) { const n = Math.hypot(x, y) || 1; x /= n; y /= n; } else any = true;
    if (first) { c.moveTo(cx + x * k, cy + y * k); first = false; } else c.lineTo(cx + x * k, cy + y * k);
  }
  c.closePath();
  return any;
}
function shapePath(c, shape) { let any = false; c.beginPath(); for (const poly of shape.polys) for (const ring of poly) any = ringPath(c, ring) || any; return any; }

function polyline(c, pts) {
  const { cx, cy, k, view } = cur; let pen = false;
  for (const [lon, lat] of pts) {
    const p = G.project(view, lon, lat);
    if (p.z < 0) { pen = false; continue; }
    if (!pen) { c.moveTo(cx + p.x * k, cy + p.y * k); pen = true; } else c.lineTo(cx + p.x * k, cy + p.y * k);
  }
}
const GRAT = [];
for (let lon = -180; lon < 180; lon += 30) { const m = []; for (let lat = -80; lat <= 80; lat += 4) m.push([lon, lat]); GRAT.push(m); }
for (let lat = -60; lat <= 60; lat += 30) { const m = []; for (let lon = -180; lon <= 180; lon += 4) m.push([lon, lat]); GRAT.push(m); }

export function fillFor(code, stamps, opts) {
  const c = BY_CODE[code], m = stamps[code] || 0;
  if (opts.fresh && opts.fresh.code === code) return PARCH; // painted by the splash on top
  return m ? CONTINENTS[c.cont].color : PARCH;
}

// opts: { stamps, highlight, hiColor, hiPulse, fresh: {code, t}, route: [codes], plane: {lon, lat, ang}, dim, t, reduced }
export function drawGlobe(cx, cy, R, view, opts) {
  const c = V.ctx, k = R * (view.zoom || 1), t = opts.t || 0;
  cur = { cx, cy, R, k, view: G.makeView(view.lon, view.lat) };
  const stamps = opts.stamps || {};
  // halo and a soft shadow behind
  glow(cx, cy, R * 1.35, '#7fd8ff', 0.22);
  c.beginPath(); c.arc(cx + R * 0.05, cy + R * 0.08, R + 4, 0, Math.PI * 2); c.fillStyle = 'rgba(10,6,30,.45)'; c.fill();
  // ocean
  const sea = c.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
  sea.addColorStop(0, SEA0); sea.addColorStop(0.55, SEA1); sea.addColorStop(1, SEA2);
  c.save(); c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fillStyle = sea; c.fill(); c.clip();
  // gentle wave glints on the sea
  if (!opts.reduced) {
    c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) { const a = i * 2.4, rr = R * (0.2 + ((i * 37) % 70) / 100); const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.9; const w = 5 + (i % 3) * 3, ph = Math.sin(t * 1.3 + i) * 2; c.beginPath(); c.moveTo(x - w, y + ph * 0.3); c.quadraticCurveTo(x, y - 2 + ph * 0.3, x + w, y + ph * 0.3); c.stroke(); }
  }
  // graticule
  c.beginPath(); for (const g of GRAT) polyline(c, g); c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 1; c.stroke();
  // land
  const lw = Math.max(0.6, Math.min(1.6, 0.6 * (view.zoom || 1)));
  for (const s of WORLD) {
    const country = BY_NUM[s.id];
    if (!shapePath(c, s)) continue;
    const code = country && country.code;
    c.fillStyle = code ? fillFor(code, stamps, opts) : LAND_NEUTRAL; c.fill();
    c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = code && stamps[code] ? hexA(OUT, 0.75) : hexA('#6b5233', 0.55); c.stroke();
  }
  // gold edges on complete countries
  c.lineWidth = Math.max(1.2, lw * 1.6); c.strokeStyle = '#ffe066';
  for (const code in stamps) { const cc = BY_CODE[code]; if (cc && !cc.dot && stamps[code] === fullMask(cc) && shapePath(c, SHAPE_OF[code])) c.stroke(); }
  // a freshly painted country: colour spreads out from its centre
  if (opts.fresh) {
    const f = opts.fresh, cc = BY_CODE[f.code], col = CONTINENTS[cc.cont].color;
    if (!cc.dot && shapePath(c, SHAPE_OF[f.code])) {
      c.save(); c.clip(); const p = screenOf(INFO[f.code].lon, INFO[f.code].lat);
      const rr = Math.max(2, Math.min(1, f.t / 0.55) * (INFO[f.code].span * Math.PI / 180) * k * 1.6 + 2);
      c.beginPath(); c.arc(p.x, p.y, rr, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.restore();
      shapePath(c, SHAPE_OF[f.code]); c.lineWidth = lw; c.strokeStyle = hexA(OUT, 0.75); c.stroke();
    }
  }
  // markers for countries too small to draw
  for (const cc of COUNTRIES) {
    if (!cc.dot) continue; const p = screenOf(cc.lon, cc.lat); if (p.z < 0.05) continue;
    const m = stamps[cc.code] || 0, painted = m || (opts.fresh && opts.fresh.code === cc.code && opts.fresh.t > 0.2);
    const r = Math.max(2.2, Math.min(5, 1.6 * (view.zoom || 1)));
    c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fillStyle = painted ? CONTINENTS[cc.cont].color : PARCH; c.fill();
    c.lineWidth = m === fullMask(cc) ? 1.8 : 1; c.strokeStyle = m === fullMask(cc) ? '#ffe066' : OUT; c.stroke();
  }
  // the country being asked about
  if (opts.highlight) {
    const code = opts.highlight, cc = BY_CODE[code], pu = opts.hiPulse || 0;
    if (cc.dot) {
      const p = screenOf(cc.lon, cc.lat);
      for (let i = 0; i < 2; i++) { const ph = ((t * 0.9 + i * 0.5) % 1); c.beginPath(); c.arc(p.x, p.y, 6 + ph * 22, 0, Math.PI * 2); c.strokeStyle = `rgba(255,240,120,${(1 - ph) * 0.9})`; c.lineWidth = 3; c.stroke(); }
      c.beginPath(); c.arc(p.x, p.y, 6, 0, Math.PI * 2); c.fillStyle = opts.hiColor || '#fff07a'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    } else if (shapePath(c, SHAPE_OF[code])) {
      c.globalAlpha = 0.75 + pu * 0.25; c.fillStyle = opts.hiColor || '#fff07a'; c.fill(); c.globalAlpha = 1;
      c.lineWidth = 2.5 + pu * 1.5; c.strokeStyle = OUT; c.stroke();
    }
  }
  // the route so far, as a dashed contrail
  if (opts.route && opts.route.length > 1) {
    c.beginPath();
    for (let i = 1; i < opts.route.length; i++) {
      const a = CENTRES[opts.route[i - 1]], b = CENTRES[opts.route[i]], pts = [];
      const n = Math.max(6, Math.ceil(G.arcDeg(a, b) / 3));
      for (let j = 0; j <= n; j++) pts.push(G.slerp(a, b, j / n));
      polyline(c, pts);
    }
    c.setLineDash([5, 5]); c.lineDashOffset = -t * 12; c.lineWidth = 2.2; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); c.setLineDash([]);
    for (const code of opts.route) { const p = screenOf(...CENTRES[code]); if (p.z < 0) continue; c.beginPath(); c.arc(p.x, p.y, 2.6, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke(); }
  }
  // light: a sheen top left, a shade bottom right
  const sh = c.createRadialGradient(cx - R * 0.45, cy - R * 0.5, 0, cx - R * 0.2, cy - R * 0.2, R * 1.5);
  sh.addColorStop(0, 'rgba(255,255,255,.28)'); sh.addColorStop(0.35, 'rgba(255,255,255,0)'); sh.addColorStop(0.75, 'rgba(10,10,50,0)'); sh.addColorStop(1, 'rgba(10,10,50,.42)');
  c.fillStyle = sh; c.fillRect(cx - R, cy - R, R * 2, R * 2);
  if (opts.dim) { c.fillStyle = `rgba(20,10,50,${opts.dim})`; c.fillRect(cx - R, cy - R, R * 2, R * 2); }
  c.restore();
  // the plane flies above the globe, so it isn't clipped
  if (opts.plane) { const p = screenOf(opts.plane.lon, opts.plane.lat); if (p.z >= 0) drawPlane(p.x, p.y, opts.plane.ang, opts.plane.lift || 0, opts.plane.color); }
  // rim
  c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.arc(cx, cy, R - 3.5, Math.PI * 1.05, Math.PI * 1.55); c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke();
}

// A little cartoon plane, nose along `ang`, lifted off the globe by `lift`
// (its shadow stays on the ground).
export function drawPlane(x, y, ang, lift, color) {
  const c = V.ctx, s = 1 + lift * 0.35;
  c.save(); c.translate(x + 4 + lift * 6, y + 6 + lift * 8); c.rotate(ang); c.scale(s, s); c.fillStyle = 'rgba(10,6,30,.35)'; planeShape(c); c.fill(); c.restore();
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
  planeShape(c); c.fillStyle = color || '#fff7e8'; c.fill(); c.lineWidth = 2; c.lineJoin = 'round'; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.ellipse(5, 0, 2.6, 1.7, 0, 0, Math.PI * 2); c.fillStyle = '#4cc9f0'; c.fill();
  c.restore();
}
function planeShape(c) {
  c.beginPath();
  c.moveTo(11, 0); c.quadraticCurveTo(9, -2.6, 4, -2.6); c.lineTo(1, -2.6); c.lineTo(-3, -11); c.lineTo(-6.5, -11); c.lineTo(-4.5, -2.6);
  c.lineTo(-8.5, -2.4); c.lineTo(-11, -6); c.lineTo(-13, -6); c.lineTo(-11.5, 0); c.lineTo(-13, 6); c.lineTo(-11, 6); c.lineTo(-8.5, 2.4);
  c.lineTo(-4.5, 2.6); c.lineTo(-6.5, 11); c.lineTo(-3, 11); c.lineTo(1, 2.6); c.lineTo(4, 2.6); c.quadraticCurveTo(9, 2.6, 11, 0); c.closePath();
}

// The water and the land. The sea is a colour wash with wave crests pinned
// to the world (so you feel the boat move), gusts drawn as dark ripples
// ("cat's paws") and lulls as glassy patches. Land is built from circles
// with a wobbly coastline, in layers: shallows, beach, then grass or rock,
// with palms, pines, houses and a lighthouse standing up off it.
import { V, OUT, ell, line, roundRect, mix, hexA, hash, clamp } from './gfx.js';

const PI = Math.PI, TAU = PI * 2;
let shapes = [], decor = [], venueKey = null;

// a wobbly outline for every land circle, and the things that stand on it
export function buildScenery(venue, race, key) {
  venueKey = key;
  shapes = race.land.map((l, i) => {
    const n = l.rock ? 12 : 40, pts = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU, w = l.rock ? 0.18 : 0.07;
      const r = 1 + w * (Math.sin(a * 3 + i) * 0.6 + Math.sin(a * 7 + i * 2) * 0.3 + (hash(i * 50 + k) - 0.5) * 0.5);
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return { ...l, pts };
  });
  decor = [];
  venue.land.forEach((l, i) => {
    const pine = key === 'whale' || key === 'storm';
    for (let k = 0; k < (l.trees || 0); k++) {
      const a = hash(i * 13 + k) * TAU, d = (0.15 + 0.6 * hash(i * 7 + k * 3)) * (l.r - 40);
      decor.push({ kind: pine ? 'pine' : 'palm', x: l.x + Math.cos(a) * d, y: l.y + Math.sin(a) * d * 0.8, s: 0.8 + hash(k + i) * 0.5, ph: hash(k * 9 + i) * 6 });
    }
    if (l.lighthouse) decor.push({ kind: 'lighthouse', x: l.x + 30, y: l.y + 30 });
  });
  (venue.town || []).forEach(([x, y], k) => decor.push({ kind: 'house', x, y, col: ['#ef3e4a', '#ffb703', '#4cc9f0', '#f8f4e8', '#7ae582', '#ff7a1a'][k % 6], s: 1 }));
  decor.sort((a, b) => a.y - b.y);
}

function landPath(c, s, grow) {
  c.beginPath();
  s.pts.forEach(([px, py], k) => { const x = s.x + px * (s.r + grow), y = s.y + py * (s.r + grow); if (k) c.lineTo(x, y); else c.moveTo(x, y); });
  c.closePath();
}
function visible(s, v, pad) { return s.x + s.r + pad > v.x0 && s.x - s.r - pad < v.x1 && s.y + s.r + pad > v.y0 && s.y - s.r - pad < v.y1; }

// ---------- the sea ----------
export function drawSea(race, view, t, water) {
  const c = V.ctx, { x0, y0, x1, y1 } = view;
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, water[0]); g.addColorStop(1, water[1]);
  c.fillStyle = g; c.fillRect(x0 - 10, y0 - 10, x1 - x0 + 20, y1 - y0 + 20);
  // big soft blotches of depth, pinned to the world
  const B = 260;
  for (let gx = Math.floor(x0 / B) - 1; gx <= Math.ceil(x1 / B); gx++) for (let gy = Math.floor(y0 / B) - 1; gy <= Math.ceil(y1 / B); gy++) {
    const h = hash(gx * 31 + gy * 57), x = gx * B + h * B, y = gy * B + hash(gx * 7 - gy * 3) * B, r = 90 + h * 120;
    const rg = c.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, h > 0.5 ? 'rgba(120,235,240,.16)' : 'rgba(5,70,120,.13)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // lulls: glassy, pale and smooth
  for (const gu of race.gusts) {
    if (gu.k >= 0 || gu.x + gu.r < x0 || gu.x - gu.r > x1 || gu.y + gu.r < y0 || gu.y - gu.r > y1) continue;
    const rg = c.createRadialGradient(gu.x, gu.y, 0, gu.x, gu.y, gu.r);
    const a = Math.min(1, -gu.k * 1.6);
    rg.addColorStop(0, `rgba(205,250,255,${0.42 * a})`); rg.addColorStop(0.7, `rgba(205,250,255,${0.22 * a})`); rg.addColorStop(1, 'rgba(205,250,255,0)');
    c.fillStyle = rg; c.beginPath(); c.ellipse(gu.x, gu.y, gu.r, gu.r * 0.82, gu.rot, 0, TAU); c.fill();
    c.strokeStyle = `rgba(255,255,255,${0.35 * a})`; c.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) { const a2 = gu.rot + k * 1.7, rr = gu.r * (0.25 + 0.15 * k); c.beginPath(); c.ellipse(gu.x + Math.cos(a2) * rr * 0.5, gu.y + Math.sin(a2) * rr * 0.4, rr * 0.5, rr * 0.18, gu.rot, 0, PI); c.stroke(); }
  }
  // wave crests: little white curls that drift downwind
  const wt = race.wind.dir + PI, dx = Math.cos(wt), dy = Math.sin(wt), C = 46;
  const strong = clamp((race.wind.kn - 9) / 9, 0, 1);
  c.lineCap = 'round';
  for (let gx = Math.floor(x0 / C) - 1; gx <= Math.ceil(x1 / C); gx++) for (let gy = Math.floor(y0 / C) - 1; gy <= Math.ceil(y1 / C); gy++) {
    const h = hash(gx * 91 + gy * 23), h2 = hash(gx * 17 - gy * 41);
    const life = (t * 0.35 + h * 3) % 1, drift = life * 16;
    let x = gx * C + h * C + dx * drift, y = gy * C + h2 * C + dy * drift;
    const gf = gustOn(race, x, y);
    if (gf < -0.12) continue; // no crests in a lull
    const a = Math.sin(life * PI) * (0.28 + 0.25 * strong + Math.max(0, gf) * 0.8);
    const l = 5 + h2 * 7 + Math.max(0, gf) * 6;
    c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 1.6 + strong;
    const px = -dy, py = dx; // crests lie across the wind
    c.beginPath(); c.moveTo(x - px * l / 2, y - py * l / 2); c.quadraticCurveTo(x + dx * 3, y + dy * 3, x + px * l / 2, y + py * l / 2); c.stroke();
    if (strong > 0.5 && h > 0.86) { c.fillStyle = `rgba(255,255,255,${a * 0.9})`; c.beginPath(); c.ellipse(x, y, 3, 1.6, 0, 0, TAU); c.fill(); } // white caps in a blow
  }
  // gusts: a dark patch scratched with ripples, streaking downwind
  for (const gu of race.gusts) {
    if (gu.k <= 0 || gu.x + gu.r < x0 - 40 || gu.x - gu.r > x1 + 40 || gu.y + gu.r < y0 - 40 || gu.y - gu.r > y1 + 40) continue;
    const a = Math.min(1, gu.k * 2.4);
    c.save(); c.translate(gu.x, gu.y);
    const rg = c.createRadialGradient(0, 0, 0, 0, 0, gu.r);
    rg.addColorStop(0, `rgba(4,48,92,${0.34 * a})`); rg.addColorStop(0.75, `rgba(4,48,92,${0.24 * a})`); rg.addColorStop(1, 'rgba(4,48,92,0)');
    c.fillStyle = rg; c.beginPath(); c.ellipse(0, 0, gu.r, gu.r * 0.82, gu.rot, 0, TAU); c.fill();
    c.strokeStyle = `rgba(2,36,72,${0.42 * a})`; c.lineWidth = 1.5;
    for (let k = 0; k < 46; k++) {
      const an = hash(gu.id * 100 + k) * TAU, d = Math.sqrt(hash(gu.id * 300 + k)) * gu.r * 0.92;
      const sx = Math.cos(an) * d, sy = Math.sin(an) * d * 0.82, len = 6 + hash(k + gu.id) * 7, sh = ((t * 2 + hash(k * 3)) % 1) * 4;
      c.beginPath(); c.moveTo(sx - dx * len / 2 + dx * sh, sy - dy * len / 2 + dy * sh); c.lineTo(sx + dx * len / 2 + dx * sh, sy + dy * len / 2 + dy * sh); c.stroke();
    }
    c.restore();
  }
}
function gustOn(race, x, y) {
  let f = 0;
  for (const g of race.gusts) { const d2 = ((x - g.x) ** 2 + (y - g.y) ** 2) / (g.r * g.r); if (d2 < 1) f += g.k * (1 - d2) ** 2; }
  return f;
}

// ---------- the land ----------
export function drawLand(view, t, theme) {
  const c = V.ctx, vis = shapes.filter((s) => visible(s, view, 80));
  if (!vis.length) return;
  const T = THEMES[theme] || THEMES.harbour;
  // shallows, a lighter ring of water round every coast
  c.fillStyle = 'rgba(190,255,245,.38)'; vis.forEach((s) => { landPath(c, s, s.rock ? 14 : 42); c.fill(); });
  c.fillStyle = 'rgba(220,255,250,.35)'; vis.forEach((s) => { landPath(c, s, s.rock ? 7 : 20); c.fill(); });
  // surf: a white line that breathes
  const surf = 6 + Math.sin(t * 1.4) * 2;
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.5; vis.forEach((s) => { landPath(c, s, surf + (s.rock ? -2 : 4)); c.stroke(); });
  // ink outline, then sand, then the land itself
  c.fillStyle = OUT; vis.forEach((s) => { landPath(c, s, 3); c.fill(); });
  c.fillStyle = T.sand; vis.filter((s) => !s.rock).forEach((s) => { landPath(c, s, 0); c.fill(); });
  c.fillStyle = OUT; vis.filter((s) => !s.rock).forEach((s) => { landPath(c, s, -14); c.fill(); });
  c.fillStyle = T.grass; vis.filter((s) => !s.rock).forEach((s) => { landPath(c, s, -16.5); c.fill(); });
  // texture: tufts on the grass, pebbles on the sand
  vis.filter((s) => !s.rock).forEach((s, i) => {
    for (let k = 0; k < Math.min(40, s.r / 6); k++) {
      const a = hash(s.x + k * 7) * TAU, d = Math.sqrt(hash(s.y + k * 13)) * (s.r - 30), x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d;
      if (x < view.x0 - 20 || x > view.x1 + 20 || y < view.y0 - 20 || y > view.y1 + 20) continue;
      c.strokeStyle = T.tuft; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x - 1, y - 4); c.moveTo(x, y); c.lineTo(x + 1, y - 5); c.moveTo(x + 3, y); c.lineTo(x + 3, y - 3); c.stroke();
    }
  });
  // rocks: grey boulders with a lit face
  vis.filter((s) => s.rock).forEach((s) => {
    c.fillStyle = '#8a8296'; landPath(c, s, 0); c.fill();
    c.fillStyle = '#a69eb3'; c.beginPath(); c.ellipse(s.x - s.r * 0.25, s.y - s.r * 0.3, s.r * 0.55, s.r * 0.38, -0.3, 0, TAU); c.fill();
    c.fillStyle = 'rgba(42,15,44,.25)'; c.beginPath(); c.ellipse(s.x + s.r * 0.3, s.y + s.r * 0.35, s.r * 0.45, s.r * 0.3, 0.2, 0, TAU); c.fill();
  });
}
const THEMES = {
  harbour: { sand: '#ffd98a', grass: '#6fcf5a', tuft: '#3f9e3a' },
  gull: { sand: '#f3d6a0', grass: '#9bc45a', tuft: '#5f8a2f' },
  turtle: { sand: '#ffe3a3', grass: '#58c96a', tuft: '#2f9446' },
  lighthouse: { sand: '#ffd98a', grass: '#7bd36a', tuft: '#3f9e3a' },
  whale: { sand: '#d9c9a6', grass: '#4f9a5a', tuft: '#2d6b3c' },
  storm: { sand: '#cfc1a0', grass: '#5a8f5a', tuft: '#355f3a' },
};

// things standing on the land, drawn with height
export function drawDecor(view, t, wind) {
  const c = V.ctx;
  for (const d of decor) {
    if (d.x < view.x0 - 80 || d.x > view.x1 + 80 || d.y < view.y0 - 40 || d.y > view.y1 + 160) continue;
    if (d.kind === 'palm') palm(c, d, t, wind);
    else if (d.kind === 'pine') pine(c, d);
    else if (d.kind === 'house') house(c, d);
    else if (d.kind === 'lighthouse') lighthouse(c, d, t);
  }
}
function palm(c, d, t, wind) {
  const s = d.s, sway = Math.sin(t * 1.3 + d.ph) * 2 + Math.cos(wind + PI) * 3;
  ell(d.x + 6 * s, d.y + 2, 14 * s, 5 * s, 'rgba(0,40,20,.22)');
  const tx = d.x + sway * s, ty = d.y - 30 * s;
  c.lineWidth = 5 * s; c.strokeStyle = OUT; c.lineCap = 'round';
  c.beginPath(); c.moveTo(d.x, d.y); c.quadraticCurveTo(d.x + 4 * s, d.y - 16 * s, tx, ty); c.stroke();
  c.lineWidth = 2.6 * s; c.strokeStyle = '#a06a3a'; c.stroke();
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + d.ph, lx = Math.cos(a) * 17 * s, ly = Math.sin(a) * 9 * s + 3 * s;
    c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + lx * 0.6, ty + ly * 0.3 - 6 * s, tx + lx, ty + ly);
    c.lineWidth = 5.5 * s; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 3.2 * s; c.strokeStyle = k % 2 ? '#2f9e46' : '#3cb357'; c.stroke();
  }
  ell(tx, ty, 3 * s, 3 * s, '#7a4a22', 1.2);
}
function pine(c, d) {
  const s = d.s;
  ell(d.x + 6 * s, d.y + 2, 12 * s, 5 * s, 'rgba(0,40,20,.25)');
  line(d.x, d.y, d.x, d.y - 8 * s, 4 * s, '#6b4a2b');
  for (let k = 0; k < 3; k++) {
    const y = d.y - 6 * s - k * 10 * s, w = (13 - k * 3.5) * s;
    c.beginPath(); c.moveTo(d.x - w, y); c.lineTo(d.x, y - 15 * s); c.lineTo(d.x + w, y); c.closePath();
    c.fillStyle = k % 2 ? '#2f7a4a' : '#24693e'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  }
}
function house(c, d) {
  const w = 26, h = 16, wall = 13;
  ell(d.x + 5, d.y + 4, w * 0.7, 6, 'rgba(0,40,20,.22)');
  c.fillStyle = '#f8f4e8'; c.fillRect(d.x - w / 2, d.y - wall, w, wall); c.lineWidth = 2; c.strokeStyle = OUT; c.strokeRect(d.x - w / 2, d.y - wall, w, wall);
  c.fillStyle = '#7fc8f8'; c.fillRect(d.x - 8, d.y - 9, 5, 5); c.fillRect(d.x + 3, d.y - 9, 5, 5);
  c.beginPath(); c.moveTo(d.x - w / 2 - 3, d.y - wall); c.lineTo(d.x - w / 2 + 3, d.y - wall - h); c.lineTo(d.x + w / 2 - 3, d.y - wall - h); c.lineTo(d.x + w / 2 + 3, d.y - wall); c.closePath();
  c.fillStyle = d.col; c.fill(); c.stroke();
}
function lighthouse(c, d, t) {
  const x = d.x, y = d.y;
  ell(x + 10, y + 3, 18, 6, 'rgba(0,40,20,.25)');
  c.beginPath(); c.moveTo(x - 11, y); c.lineTo(x - 7, y - 54); c.lineTo(x + 7, y - 54); c.lineTo(x + 11, y); c.closePath();
  c.fillStyle = '#ffffff'; c.fill();
  c.save(); c.clip(); c.fillStyle = '#ef3e4a'; c.fillRect(x - 12, y - 18, 24, 10); c.fillRect(x - 12, y - 40, 24, 10); c.restore();
  c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = '#ffe066'; c.fillRect(x - 7, y - 66, 14, 12); c.strokeRect(x - 7, y - 66, 14, 12);
  c.beginPath(); c.moveTo(x - 10, y - 66); c.lineTo(x, y - 76); c.lineTo(x + 10, y - 66); c.closePath(); c.fillStyle = '#ef3e4a'; c.fill(); c.stroke();
  // the lamp turns
  const a = t * 1.2, bx = Math.cos(a) * 70, by = Math.sin(a) * 26;
  c.save(); c.globalAlpha = 0.25 + 0.15 * Math.max(0, Math.cos(a));
  c.beginPath(); c.moveTo(x, y - 60); c.lineTo(x + bx - by * 0.3, y - 60 + by - 8); c.lineTo(x + bx + by * 0.3, y - 60 + by + 8); c.closePath();
  c.fillStyle = '#fff5b0'; c.fill(); c.restore();
}

// ---------- course furniture ----------
// the laylines: the two lines at the best angle up to a windward mark
export function drawLaylines(m, windDir, up, len) {
  const c = V.ctx;
  c.save(); c.setLineDash([10, 10]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.45)';
  for (const s of [-1, 1]) { const a = windDir + PI + s * up; c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(m.x + Math.cos(a) * len, m.y + Math.sin(a) * len); c.stroke(); }
  c.restore();
}
export function drawFinishLine(L, t, active) {
  const c = V.ctx, n = 18;
  c.save();
  for (let i = 0; i < n; i++) {
    const k0 = i / n, k1 = (i + 1) / n;
    c.strokeStyle = i % 2 ? (active ? '#2a0f2c' : 'rgba(42,15,44,.4)') : (active ? '#ffffff' : 'rgba(255,255,255,.5)');
    c.lineWidth = active ? 4 : 2.5;
    c.beginPath(); c.moveTo(L.a.x + (L.b.x - L.a.x) * k0, L.a.y + (L.b.y - L.a.y) * k0); c.lineTo(L.a.x + (L.b.x - L.a.x) * k1, L.a.y + (L.b.y - L.a.y) * k1); c.stroke();
  }
  c.restore();
}
export { mix, hexA, roundRect };

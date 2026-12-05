// The plot itself, painted once into an offscreen canvas per plot (grass,
// the path, fences, gates, bed frames, soil spots, trees, ponds, flowers), and
// the weather that drifts over it.
import { V, OUT, ell, line, poly, roundRect, hexA, mix, hash } from './gfx.js';
import { FIELD_W, FIELD_H, CELL, SEASONS } from './data.js';

const TAU = Math.PI * 2;
let cache = { key: null, cv: null };

export function fieldCanvas(G, scale) {
  const key = G.plot.id + '@' + scale.toFixed(3);
  if (cache.key === key) return cache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(FIELD_W * scale); cv.height = Math.ceil(FIELD_H * scale);
  const save = V.ctx; V.ctx = cv.getContext('2d'); V.ctx.scale(scale, scale);
  paintField(G);
  V.ctx = save;
  cache = { key, cv };
  return cv;
}

function paintField(G) {
  const c = V.ctx, S = SEASONS[G.plot.season], M = G.M;
  // mown grass in stripes, with tufts and clover
  c.fillStyle = S.grass; c.fillRect(0, 0, FIELD_W, FIELD_H);
  for (let i = 0; i < 9; i++) { c.fillStyle = hexA(S.grass2, 0.35); c.fillRect(i * 80, 0, 40, FIELD_H); }
  for (let i = 0; i < 260; i++) {
    const x = hash(i * 3.1) * FIELD_W, y = hash(i * 7.7 + 2) * FIELD_H;
    c.strokeStyle = hexA(mix(S.grass2, OUT, 0.2), 0.5); c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 1.5, y - 4); c.moveTo(x, y); c.lineTo(x + 1.5, y - 4.5); c.stroke();
  }
  for (let i = 0; i < 40; i++) { const x = hash(i * 13.3) * FIELD_W, y = hash(i * 5.9 + 1) * FIELD_H; c.fillStyle = hexA('#ffffff', 0.5); for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x + Math.cos(k * 2.1) * 2, y + Math.sin(k * 2.1) * 2, 1.6, 0, TAU); c.fill(); } }
  // the path: a dark edge, the earth, then worn middle and pebbles
  for (const rt of M.routes) strokeRoute(rt.wp, 34, mix(S.path2, OUT, 0.35));
  for (const rt of M.routes) strokeRoute(rt.wp, 30, S.path2);
  for (const rt of M.routes) strokeRoute(rt.wp, 24, S.path);
  for (const rt of M.routes) {
    for (let d = 10; d < rt.len; d += 23) {
      const q = at(rt, d), j = hash(d + rt.len);
      ell(q.x + (j - 0.5) * 14, q.y + (hash(d * 1.7) - 0.5) * 14, 2 + j * 2, 1.6 + j, hexA(mix(S.path, '#ffffff', 0.3), 0.7));
    }
  }
  // the fence round the plot
  c.lineWidth = 2.5; c.strokeStyle = '#8a5a2a';
  for (const y of [5, FIELD_H - 5]) { line(0, y, FIELD_W, y, 3, '#a8763e'); }
  for (let x = 6; x < FIELD_W; x += 30) { if (!nearGate(M, x, 0)) post(x, 6); if (!nearGate(M, x, FIELD_H)) post(x, FIELD_H - 4); }
  // gates: two posts and an arch over the way in
  for (const gt of M.gates) gate(gt);
  // decor
  for (const d of M.decor) {
    if (d.kind === 't') tree(d.x, d.y, S, d.r * 7 + d.c);
    else if (d.kind === 'w') pond(d.x, d.y);
    else flowers(d.x, d.y, S);
  }
  // bed frames: raised wooden boxes of dark soil
  for (const b of G.beds) {
    roundRect(b.x - 18, b.y - 15, 36, 30, 4); c.fillStyle = '#9a6a3a'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    roundRect(b.x - 15, b.y - 12, 30, 24, 3); c.fillStyle = S.soil; c.fill();
    for (let k = 0; k < 3; k++) line(b.x - 12, b.y - 6 + k * 6, b.x + 12, b.y - 6 + k * 6, 1, hexA(OUT, 0.25));
    line(b.x - 17, b.y - 13, b.x + 17, b.y - 13, 1, hexA('#ffffff', 0.3));
  }
  // soil spots for helpers
  for (const s of G.spots) {
    ell(s.x, s.y + 2, 15, 11, hexA(OUT, 0.18));
    ell(s.x, s.y, 14, 10, mix(S.soil, '#ffffff', 0.12), 1.6);
    ell(s.x - 3, s.y - 2, 5, 2.5, hexA('#ffffff', 0.15));
  }
}
function at(rt, d) {
  let i = 0; while (i < rt.seg.length - 1 && rt.cum[i + 1] < d) i++;
  const a = rt.wp[i], b = rt.wp[i + 1], t = rt.seg[i] ? (d - rt.cum[i]) / rt.seg[i] : 0;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
function strokeRoute(wp, w, color) {
  const c = V.ctx; c.beginPath(); wp.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.lineWidth = w; c.strokeStyle = color; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
}
function nearGate(M, x, y) { return M.gates.some((g) => Math.abs(g.c * CELL + 20 - x) < 30 && Math.abs(g.r * CELL + 20 - y) < 30); }
function post(x, y) { roundRect(x - 2.5, y - 6, 5, 11, 1.5); V.ctx.fillStyle = '#c08a4e'; V.ctx.fill(); V.ctx.lineWidth = 1.2; V.ctx.strokeStyle = OUT; V.ctx.stroke(); }
function gate(gt) {
  const c = V.ctx, x = gt.c * CELL + 20, y = gt.r * CELL + 20;
  const side = gt.c === 0 || gt.c === 8 && gt.r > 0 && gt.r < 12;
  c.save(); c.translate(x, y); if (side) c.rotate(Math.PI / 2);
  for (const s of [-1, 1]) { roundRect(s * 19 - 3, -10, 6, 18, 2); c.fillStyle = '#8a5a2a'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); }
  c.strokeStyle = '#3f8a3a'; c.lineWidth = 5; c.beginPath(); c.arc(0, -6, 19, Math.PI, 0); c.stroke();
  c.strokeStyle = OUT; c.lineWidth = 1.2; c.stroke();
  for (let i = 0; i < 7; i++) { const a = Math.PI + (i / 6) * Math.PI; ell(Math.cos(a) * 19, -6 + Math.sin(a) * 19, 2.4, 2.4, ['#ff8fab', '#ffd23f', '#ffffff'][i % 3], 0.8); }
  c.restore();
}
function tree(x, y, S, seed) {
  const c = V.ctx, r = 17 + hash(seed) * 4;
  ell(x + 4, y + 10, r * 0.9, r * 0.45, hexA(OUT, 0.2));
  line(x, y + 8, x, y - 2, 5, '#7a4a2a');
  const leaf = S.weather === 'leaves' ? '#e08a3a' : S.weather === 'bunting' ? '#4fb86a' : '#3f9a4a';
  for (const [dx, dy, k] of [[-7, -4, 0.7], [7, -5, 0.7], [0, -12, 0.75], [0, -3, 0.85]]) ell(x + dx, y + dy, r * k, r * k * 0.9, leaf, 1.6);
  ell(x - 4, y - 12, r * 0.3, r * 0.2, hexA('#ffffff', 0.25));
  if (S.weather === 'petals') for (let i = 0; i < 5; i++) ell(x - 10 + hash(seed + i) * 20, y - 16 + hash(seed * 2 + i) * 16, 2, 2, '#ffd1e8', 0.8);
  if (S.weather === 'leaves' || S.weather === 'butterflies') for (let i = 0; i < 3; i++) ell(x - 8 + hash(seed + i) * 16, y - 12 + hash(seed * 3 + i) * 12, 2.4, 2.4, '#ff4d4d', 0.9);
}
function pond(x, y) {
  // a water butt
  const c = V.ctx;
  ell(x + 3, y + 13, 13, 4, hexA(OUT, 0.2));
  roundRect(x - 11, y - 12, 22, 25, 5); c.fillStyle = '#3f6a8a'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
  for (const dy of [-6, 6]) line(x - 11, y + dy, x + 11, y + dy, 1.6, '#2a4a6a');
  ell(x, y - 12, 11, 3.6, '#5ec8e8', 1.5);
  ell(x - 3, y - 13, 4, 1.2, hexA('#ffffff', 0.6));
}
function flowers(x, y, S) {
  for (let i = 0; i < 6; i++) {
    const fx = x - 13 + hash(x + i) * 26, fy = y - 12 + hash(y * 2 + i) * 24;
    line(fx, fy + 6, fx, fy, 1.2, '#3f8a3a');
    for (let k = 0; k < 5; k++) ell(fx + Math.cos(k * 1.26) * 2.6, fy + Math.sin(k * 1.26) * 2.6, 2, 2, S.bloom[i % 3], 0.7);
    ell(fx, fy, 1.4, 1.4, '#ffd23f');
  }
}

// ---------- weather ----------
const motes = [];
export function weatherStep(dt, S, W, H, rain) {
  const want = V.reduced ? 6 : rain ? 70 : 22;
  while (motes.length < want) motes.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random(), ph: Math.random() * 6 });
  if (motes.length > want) motes.length = want;
  for (const m of motes) {
    if (rain) { m.x -= 40 * dt; m.y += 420 * dt; }
    else if (S.weather === 'butterflies') { m.x += Math.sin(V.t * 1.3 + m.ph) * 30 * dt; m.y += Math.cos(V.t * 0.9 + m.ph) * 20 * dt; }
    else if (S.weather === 'bunting') { m.y += 26 * dt; m.x += Math.sin(V.t * 2 + m.ph) * 20 * dt; }
    else { m.y += (18 + m.s * 20) * dt; m.x += Math.sin(V.t * 1.5 + m.ph) * 16 * dt; }
    if (m.y > H + 10) { m.y = -10; m.x = Math.random() * W; }
    if (m.x < -10) m.x = W + 10; if (m.x > W + 10) m.x = -10;
    if (S.weather === 'butterflies' && (m.y < -10)) m.y = H;
  }
}
export function weatherDraw(S, rain) {
  const c = V.ctx;
  for (const m of motes) {
    if (rain) { line(m.x, m.y, m.x - 3, m.y + 11, 1.3, hexA('#d8eeff', 0.6)); continue; }
    c.save(); c.translate(m.x, m.y);
    if (S.weather === 'butterflies') {
      const f = Math.abs(Math.sin(V.t * 14 + m.ph)), col = S.bloom[Math.floor(m.s * 3)];
      ell(-2.5 * f, 0, 3 * f + 0.5, 3, col, 0.9); ell(2.5 * f, 0, 3 * f + 0.5, 3, col, 0.9); ell(0, 0, 0.8, 2.6, OUT);
    } else if (S.weather === 'leaves') { c.rotate(V.t * 2 + m.ph); ell(0, 0, 4, 2, ['#e08a3a', '#d94f2b', '#ffcf5a'][Math.floor(m.s * 3)], 0.8); }
    else if (S.weather === 'bunting') { c.rotate(Math.sin(V.t * 3 + m.ph)); c.fillStyle = S.bloom[Math.floor(m.s * 3)]; c.fillRect(-3, -2, 6, 4); }
    else { c.rotate(V.t + m.ph); ell(0, 0, 2.6, 1.6, S.bloom[Math.floor(m.s * 3)] || '#ffd1e8'); }
    c.restore();
  }
}
// a strip of hedge and sky above the field when the screen is tall
export function drawSurround(S, W, H, fy, fh, fz, fx) {
  const c = V.ctx;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, S.sky); g.addColorStop(1, mix(S.grass2, OUT, 0.2));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // a hedge along the top of the field and under it
  c.fillStyle = mix(S.grass2, '#1a5a2a', 0.5);
  for (let x = -10; x < W + 20; x += 18) { c.beginPath(); c.arc(x, fy - 2, 14 + hash(x) * 5, Math.PI, 0); c.fill(); }
  c.fillStyle = mix(S.grass2, '#1a4a2a', 0.6); c.fillRect(0, fy + fh * fz, W, H);
  if (fx > 0) { c.fillStyle = mix(S.grass2, '#1a5a2a', 0.5); c.fillRect(0, fy, fx, fh * fz); c.fillRect(W - fx, fy, fx, fh * fz); }
}

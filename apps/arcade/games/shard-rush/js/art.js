// The shards (a cut per colour, drawn once into sprites), specials, frost,
// slag, and the stained-glass window.
import { V, OUT, mix, hexA, roundRect } from './gfx.js';
import { SHARDS, CELL } from './data.js';

// ---------- cuts: each colour's own silhouette ----------
function ngon(n, rx, ry, rot, cy) { const p = []; for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2; p.push([Math.cos(a) * rx, (cy || 0) + Math.sin(a) * ry]); } return p; }
const CUTS = {
  kite: [[0, -16.5], [14, -4], [0, 16.5], [-14, -4]],
  drop: [[0, -17], [7, -8], [12, 0], [12.5, 6], [9, 12.5], [0, 15.5], [-9, 12.5], [-12.5, 6], [-12, 0], [-7, -8]],
  step: [[-8, -15], [8, -15], [13.5, -9.5], [13.5, 9.5], [8, 15], [-8, 15], [-13.5, 9.5], [-13.5, -9.5]],
  tri: [[0, -15.5], [8, -2], [15.5, 12], [0, 12.5], [-15.5, 12], [-8, -2]],
  round: ngon(12, 15.5, 15.5, -Math.PI / 2),
  hex: [[0, -16.5], [14.5, -8.2], [14.5, 8.2], [0, 16.5], [-14.5, 8.2], [-14.5, -8.2]],
};
// the inner table each cut's facets run to
const TABLE = { kite: 0.42, drop: 0.45, step: 0.55, tri: 0.42, round: 0.55, hex: 0.5 };
function path(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }

const SPR = 2.6;          // sprite px per logical px (crisp at 2x DPR on phones)
const SZ = Math.ceil(CELL * SPR);
const cache = new Map();
function sprite(key, draw) {
  let cv = cache.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = SZ; cv.height = SZ;
  const c = cv.getContext('2d'); c.scale(SPR, SPR); c.translate(CELL / 2, CELL / 2);
  draw(c);
  cache.set(key, cv);
  return cv;
}

// a faceted shard at the origin, in a 40 px cell
export function paintShard(c, k, opts) {
  opts = opts || {};
  const S = SHARDS[k], pts = CUTS[S.cut], tk = TABLE[S.cut], ty = S.cut === 'tri' ? 2 : S.cut === 'drop' ? 2 : -1;
  const tab = pts.map(([x, y]) => [x * tk, ty + (y - ty) * tk]);
  c.save();
  if (opts.alpha != null) c.globalAlpha = opts.alpha;
  // soft drop shadow
  c.save(); c.translate(1.5, 2.5); path(c, pts); c.fillStyle = 'rgba(20,6,30,0.35)'; c.fill(); c.restore();
  const g = c.createLinearGradient(-12, -16, 12, 16);
  g.addColorStop(0, S.light); g.addColorStop(0.45, S.base); g.addColorStop(1, S.dark);
  path(c, pts); c.fillStyle = g; c.fill();
  // facets: lower half darker, upper lighter
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], ta = tab[i], tb = tab[(i + 1) % pts.length];
    const my = (a[1] + b[1]) / 2;
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(tb[0], tb[1]); c.lineTo(ta[0], ta[1]); c.closePath();
    c.fillStyle = my > ty + 2 ? 'rgba(30,0,40,0.18)' : (i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)');
    c.fill();
  }
  if (S.id === 'opal') {
    // an opal's play of colour
    const spots = [['#ff9ad5', -5, -3], ['#8ff0ff', 4, 4], ['#c8ff9a', 3, -6], ['#ffd88f', -4, 6]];
    for (const [col, x, y] of spots) { const rg = c.createRadialGradient(x, y, 0, x, y, 7); rg.addColorStop(0, hexA(col, 0.65)); rg.addColorStop(1, hexA(col, 0)); c.save(); path(c, pts); c.clip(); c.fillStyle = rg; c.fillRect(-16, -16, 32, 32); c.restore(); }
  }
  path(c, tab); c.fillStyle = hexA(S.light, 0.55); c.fill();
  c.lineWidth = 0.8; c.strokeStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < pts.length; i++) { c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(tab[i][0], tab[i][1]); c.stroke(); }
  path(c, tab); c.stroke();
  // glint
  c.beginPath(); c.ellipse(-5, -7 + (S.cut === 'tri' ? 4 : 0), 4.2, 2, -0.6, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();
  c.beginPath(); c.arc(-1, -9 + (S.cut === 'tri' ? 5 : 0), 1.1, 0, Math.PI * 2); c.fill();
  path(c, pts); c.lineJoin = 'round'; c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  c.restore();
}
function paintBeam(c, dir) {
  c.save(); if (dir === 'v') c.rotate(Math.PI / 2);
  const g = c.createLinearGradient(0, -6, 0, 6);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(-15, -6, 30, 12);
  // arrow tips
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 19.5, 0); c.lineTo(s * 14, -5); c.lineTo(s * 14, 5); c.closePath(); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); }
  c.restore();
}
function paintNovaBack(c) {
  c.beginPath();
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 11 : 19.5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath(); c.fillStyle = '#ffd166'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
}
export function shardSprite(k, sp) {
  return sprite(`s${k}${sp || ''}`, (c) => {
    if (sp === 'nova') { paintNovaBack(c); c.scale(0.86, 0.86); }
    paintShard(c, k);
    if (sp === 'h' || sp === 'v') paintBeam(c, sp);
    if (sp === 'nova') { c.beginPath(); c.arc(0, 0, 4, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); }
  });
}
// a Prism: a clear brilliant with the rainbow turning inside it
export function drawPrism(x, y, s, t) {
  const c = V.ctx, pts = CUTS.round;
  c.save(); c.translate(x, y); c.scale(s, s);
  c.save(); c.translate(1.5, 2.5); path(c, pts); c.fillStyle = 'rgba(20,6,30,0.35)'; c.fill(); c.restore();
  path(c, pts); c.save(); c.clip();
  const n = SHARDS.length - 1;
  for (let i = 0; i < 12; i++) {
    const a0 = t * 1.6 + (i / 12) * Math.PI * 2, a1 = a0 + Math.PI / 6 + 0.02;
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 18, a0, a1); c.closePath(); c.fillStyle = SHARDS[i % n].base; c.fill();
  }
  const rg = c.createRadialGradient(0, -2, 1, 0, 0, 17); rg.addColorStop(0, 'rgba(255,255,255,0.95)'); rg.addColorStop(0.45, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = rg; c.fillRect(-18, -18, 36, 36);
  c.restore();
  const tab = pts.map(([px, py]) => [px * 0.5, py * 0.5 - 1]);
  c.lineWidth = 0.9; c.strokeStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < pts.length; i++) { c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(tab[i][0], tab[i][1]); c.stroke(); }
  path(c, tab); c.stroke();
  path(c, pts); c.lineJoin = 'round'; c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  c.restore();
}
export function slagSprite() {
  return sprite('slag', (c) => {
    const pts = [[-14, 2], [-12, -9], [-4, -15], [6, -13], [14, -6], [15, 5], [9, 14], [-3, 15], [-12, 11]];
    c.save(); c.translate(1.5, 2.5); path(c, pts); c.fillStyle = 'rgba(20,6,30,0.35)'; c.fill(); c.restore();
    const g = c.createLinearGradient(-10, -14, 10, 14); g.addColorStop(0, '#6d5a6e'); g.addColorStop(1, '#2d2233');
    path(c, pts); c.fillStyle = g; c.fill();
    // glowing cracks: it is cooled glass with a little heat left in it
    c.strokeStyle = '#ff8a3d'; c.lineWidth = 1.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-8, -6); c.lineTo(-2, -1); c.lineTo(-4, 6); c.moveTo(-2, -1); c.lineTo(6, -3); c.lineTo(9, 4); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.ellipse(-4, -9, 5, 2.2, -0.4, 0, Math.PI * 2); c.fill();
    path(c, pts); c.lineJoin = 'round'; c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  });
}
export function frostSprite(n) {
  return sprite('frost' + n, (c) => {
    const s = 18.5;
    c.beginPath(); c.roundRect ? c.roundRect(-s, -s, s * 2, s * 2, 6) : c.rect(-s, -s, s * 2, s * 2);
    c.fillStyle = n > 1 ? 'rgba(196,236,255,0.66)' : 'rgba(210,242,255,0.42)'; c.fill();
    c.lineWidth = n > 1 ? 2.6 : 1.8; c.strokeStyle = 'rgba(255,255,255,0.95)'; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-s + 3, -6); c.lineTo(-6, -2); c.lineTo(-1, -s + 3); c.moveTo(s - 3, 8); c.lineTo(7, 3); c.lineTo(3, s - 3); c.stroke();
    // a snowflake in the corner
    c.save(); c.translate(-s + 7, -s + 7); for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-4, 0); c.lineTo(4, 0); c.stroke(); } c.restore();
    if (n > 1) { c.save(); c.translate(s - 7, s - 7); for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-4, 0); c.lineTo(4, 0); c.stroke(); } c.restore(); }
  });
}
// draw a shard sprite centred at x,y (logical px), scaled
export function drawSprite(cv, x, y, s, rot) {
  const c = V.ctx, d = CELL * (s || 1);
  if (rot) { c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(cv, -d / 2, -d / 2, d, d); c.restore(); }
  else c.drawImage(cv, x - d / 2, y - d / 2, d, d);
}

// ---------- the window ----------
const UNLIT = '#1d1530';
export function paneFill(color, fill, per) {
  if (color < 0) return '#c4cee6';
  const p = SHARDS[color].pane;
  if (fill >= per) return p;
  return mix(UNLIT, p, 0.22 + 0.32 * (fill / per));
}
// Draw a window with its top-left at x,y and panes of `ps` px. Each pane
// is { r, c, color, fill, flash }; the arch's round head crops the top
// two rows, and `stone` is [frame, backing].
export function windowSize(ps) { return { w: 7 * ps + 16, h: 9 * ps + 22 }; }
export function drawWindow(x, y, ps, panes, per, stone) {
  const c = V.ctx, ww = 7 * ps, hh = 9 * ps, r = ww / 2, fx = x + 8, fy = y + 8;
  const arch = (pad) => { c.beginPath(); c.moveTo(fx - pad, fy + hh + pad); c.lineTo(fx - pad, fy + r); c.arc(fx + r, fy + r, r + pad, Math.PI, 0); c.lineTo(fx + ww + pad, fy + hh + pad); c.closePath(); };
  c.save();
  arch(8); c.fillStyle = stone[0]; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  // stone blocks round the arch and down the jambs
  c.strokeStyle = hexA(OUT, 0.35); c.lineWidth = 1.2; c.beginPath();
  for (let i = 1; i < 8; i++) { const a = Math.PI + (i / 8) * Math.PI; c.moveTo(fx + r + Math.cos(a) * r, fy + r + Math.sin(a) * r); c.lineTo(fx + r + Math.cos(a) * (r + 8), fy + r + Math.sin(a) * (r + 8)); }
  for (let yy = fy + r + ps; yy < fy + hh; yy += ps * 1.6) { c.moveTo(fx - 8, yy); c.lineTo(fx, yy); c.moveTo(fx + ww, yy + ps * 0.8); c.lineTo(fx + ww + 8, yy + ps * 0.8); }
  c.stroke();
  arch(0); c.fillStyle = stone[1]; c.fill();
  c.save(); arch(0); c.clip();
  for (const p of panes) {
    const px = fx + p.c * ps, py = fy + p.r * ps;
    c.fillStyle = paneFill(p.color, p.fill, per); c.fillRect(px, py, ps, ps);
    if (p.color >= 0 && p.fill >= per) { c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(px + ps * 0.12, py + ps * 0.12, ps * 0.32, ps * 0.16); }
    if (p.flash > 0) { c.fillStyle = `rgba(255,255,255,${Math.min(1, p.flash) * 0.85})`; c.fillRect(px, py, ps, ps); }
  }
  // lead
  c.strokeStyle = OUT; c.lineWidth = Math.max(1.2, ps * 0.12); c.beginPath();
  for (let i = 1; i < 7; i++) { c.moveTo(fx + i * ps, fy); c.lineTo(fx + i * ps, fy + hh); }
  for (let j = 1; j < 9; j++) { c.moveTo(fx, fy + j * ps); c.lineTo(fx + ww, fy + j * ps); }
  c.stroke();
  c.restore();
  arch(0); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = stone[0]; roundRect(fx - 13, fy + hh + 5, ww + 26, 8, 3); c.fill(); c.lineWidth = 2.5; c.stroke();
  c.restore();
}
export function paneCentre(x, y, ps, p) { return { x: x + 8 + p.c * ps + ps / 2, y: y + 8 + p.r * ps + ps / 2 }; }

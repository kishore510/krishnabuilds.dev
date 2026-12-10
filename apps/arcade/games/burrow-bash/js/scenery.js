// The garden: a sky that runs from dawn to night in a round (sun, moon,
// clouds, stars), hills, a hedge and a picket fence, the striped lawn with
// its worn tunnel tracks, the holes' mounds and the soil strip the HUD sits
// on. The still parts are drawn once per screen size into two offscreen
// canvases and blitted.
import { V, OUT, ell, line, poly, hash, mix, glow, hexA } from './gfx.js';
import { W, FRAME_H, HOLES, LINKS } from './data.js';
import { moundBack } from './art.js';

export const LAWN_TOP = 118, SOIL_TOP = 498;
// sky colours (top, bottom) through the day, by seconds into the round
const SKY = [
  [0, '#8b78e6', '#ffbe8a'], [9, '#56b9f0', '#c6efff'], [21, '#3aa6ea', '#a9e4ff'],
  [34, '#7b4fb0', '#ff9a62'], [47, '#1b1f55', '#4b3c8a'], [60, '#101438', '#2e2766'],
];
export function skyAt(t) {
  if (t <= SKY[0][0]) return [SKY[0][1], SKY[0][2]];
  for (let i = 1; i < SKY.length; i++) if (t <= SKY[i][0]) {
    const a = SKY[i - 1], b = SKY[i], k = (t - a[0]) / (b[0] - a[0]);
    return [mix(a[1], b[1], k), mix(a[2], b[2], k)];
  }
  const l = SKY[SKY.length - 1]; return [l[1], l[2]];
}
// how dark the garden is (0 day, 0.36 at night)
export function darkAt(t) { return t < 34 ? 0 : t < 44 ? ((t - 34) / 10) * 0.16 : Math.min(0.36, 0.16 + ((t - 44) / 6) * 0.2); }
export function sunX(t) { return 24 + 312 * Math.min(1, t / 47); }

let hills = null, garden = null, built = '';
function offscreen(w, h, k) { const cv = document.createElement('canvas'); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k); const c = cv.getContext('2d'); c.scale(k, k); return { cv, c }; }
export function build(k) {
  const key = k.toFixed(3);
  if (built === key) return; built = key;
  const save = V.ctx;
  // hills: two layers on a clear canvas
  hills = offscreen(W, 140, k); V.ctx = hills.c;
  let c = V.ctx;
  c.beginPath(); c.moveTo(0, 140); for (let x = 0; x <= W; x += 6) c.lineTo(x, 46 - Math.sin(x / 70 + 1) * 14 - Math.sin(x / 31) * 4); c.lineTo(W, 140); c.closePath();
  c.fillStyle = '#7fbf86'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = hexA(OUT, 0.5); c.stroke();
  c.beginPath(); c.moveTo(0, 140); for (let x = 0; x <= W; x += 6) c.lineTo(x, 72 - Math.sin(x / 55 + 4) * 12 - Math.sin(x / 19) * 3); c.lineTo(W, 140); c.closePath();
  c.fillStyle = '#5daa5f'; c.fill(); c.stroke();
  for (let i = 0; i < 9; i++) { const x = hash(i + 3) * W, y = 66 + hash(i + 9) * 20; ell(x, y, 9, 7, '#3f8f4c', 1.8); line(x, y + 6, x, y + 12, 2.5, '#6b4423'); }
  // the garden: hedge, fence, lawn, tracks, mounds, soil
  garden = offscreen(W, FRAME_H, k); V.ctx = garden.c; c = V.ctx;
  for (let i = 0; i < 18; i++) { const x = i * 21 + (hash(i) - 0.5) * 6; ell(x, 92, 20, 22, i % 2 ? '#2f7a3a' : '#34843f', 2.5); }
  c.fillStyle = '#2f7a3a'; c.fillRect(0, 92, W, 30);
  // picket fence
  for (let x = 6; x < W; x += 22) poly([[x, 124], [x + 14, 124], [x + 14, 86], [x + 7, 79], [x, 86]], '#fff3dc', 2.2);
  c.fillStyle = '#f0dfc0'; c.strokeStyle = OUT; c.lineWidth = 2.2;
  for (const y of [92, 110]) { c.fillRect(0, y, W, 6); c.strokeRect(-2, y, W + 4, 6); }
  // striped lawn
  const bands = 13, bh = (SOIL_TOP - LAWN_TOP) / bands;
  for (let i = 0; i < bands; i++) { c.fillStyle = i % 2 ? '#74c64f' : '#68ba45'; c.fillRect(0, LAWN_TOP + i * bh, W, bh + 1); }
  c.fillStyle = hexA('#1f4a18', 0.35); c.fillRect(0, LAWN_TOP, W, 5);
  // worn tracks where the tunnels run
  c.lineCap = 'round';
  for (const [a, b] of LINKS) {
    const A = HOLES[a], B = HOLES[b];
    c.beginPath(); c.moveTo(A.x, A.y + 4); c.lineTo(B.x, B.y + 4); c.lineWidth = 12; c.strokeStyle = hexA('#4a6b1f', 0.32); c.stroke();
    for (let j = 1; j < 6; j++) { const t = j / 6, x = A.x + (B.x - A.x) * t, y = A.y + 4 + (B.y - A.y) * t; ell(x + (hash(a * 9 + b + j) - 0.5) * 6, y, 2.2, 1.6, hexA('#6b4423', 0.5)); }
  }
  // tufts and little flowers
  for (let i = 0; i < 70; i++) {
    const x = hash(i * 3.1) * W, y = LAWN_TOP + 12 + hash(i * 7.7) * (SOIL_TOP - LAWN_TOP - 24);
    if (HOLES.some((h) => Math.abs(h.x - x) < 52 && Math.abs(h.y - y) < 24)) continue;
    if (i % 5 === 0) { ell(x, y, 3, 3, ['#ffffff', '#ffd166', '#ff8fab'][i % 3], 1.2); ell(x, y, 1.2, 1.2, '#ffb703'); }
    else { line(x - 3, y, x - 4, y - 6, 1.6, '#3f8a2a'); line(x, y, x, y - 8, 1.6, '#3f8a2a'); line(x + 3, y, x + 4, y - 6, 1.6, '#3f8a2a'); }
  }
  HOLES.forEach((h) => moundBack(h.x, h.y));
  // the soil strip
  c.fillStyle = '#3b2418'; c.fillRect(0, SOIL_TOP, W, FRAME_H - SOIL_TOP + 400);
  c.beginPath(); c.moveTo(0, SOIL_TOP); for (let x = 0; x <= W; x += 8) c.lineTo(x, SOIL_TOP + (x / 8) % 2 * 5); c.lineTo(W, SOIL_TOP + 10); c.lineTo(0, SOIL_TOP + 10); c.closePath(); c.fillStyle = '#4f8f2f'; c.fill();
  line(0, SOIL_TOP + 9, W, SOIL_TOP + 9, 3);
  for (let i = 0; i < 30; i++) ell(hash(i * 5.3) * W, SOIL_TOP + 16 + hash(i * 2.9) * 30, 2 + hash(i) * 2, 1.5 + hash(i) * 1.2, '#4e3122');
  V.ctx = save;
}

// the live sky: gradient, sun or moon, clouds, stars
export function drawSky(t, beat, top) {
  const c = V.ctx, h = V.oy + 80, [a, b] = skyAt(t);
  const g = c.createLinearGradient(0, top, 0, h); g.addColorStop(0, a); g.addColorStop(1, b);
  c.fillStyle = g; c.fillRect(0, top, W, h - top + 2);
  const night = darkAt(t);
  if (night > 0.05) for (let i = 0; i < 26; i++) {
    const x = hash(i * 4.7) * W, y = top + 8 + hash(i * 1.9) * (h - top - 40);
    c.globalAlpha = Math.min(1, night * 3) * (0.5 + 0.5 * Math.sin(V.clock * 2 + i));
    ell(x, y, 1.3, 1.3, '#ffffff');
  }
  c.globalAlpha = 1;
  // sun on an arc across the day, the moon rising at dusk
  const arcH = Math.max(40, h - top - 60);
  if (t < 50) {
    const k = Math.min(1, t / 47), sx = sunX(t), sy = top + 100 + (1 - Math.sin(Math.PI * Math.min(1, k * 1.05))) * Math.max(10, arcH - 60) * 0.8;
    const r = 17 + beat * 1.5;
    glow(sx, sy, 60, '#ffd166', 0.55);
    ell(sx, sy, r, r, t > 34 ? '#ff9f5a' : '#ffd84d', 3);
    ell(sx - 5, sy - 5, 5, 4, hexA('#ffffff', 0.55));
  }
  if (t > 40) {
    const k = Math.min(1, (t - 40) / 16), mx = 40 + k * 110, my = top + 96 + (1 - k) * Math.max(10, arcH - 60) * 0.7;
    c.globalAlpha = Math.min(1, (t - 40) / 4);
    glow(mx, my, 50, '#e8f0ff', 0.35); ell(mx, my, 15, 15, '#f4f1e0', 3); ell(mx - 4, my + 3, 3, 3, '#d8d2b8'); ell(mx + 5, my - 4, 2.2, 2.2, '#d8d2b8');
    c.globalAlpha = 1;
  }
  // a few clouds drifting
  const cl = night > 0.2 ? 0.25 : 0.85;
  for (let i = 0; i < 3; i++) {
    const x = ((hash(i * 9) * W + V.clock * (6 + i * 3)) % (W + 120)) - 60, y = top + 26 + i * 30 + hash(i) * 10;
    if (y > h - 50) continue;
    c.globalAlpha = cl; ell(x, y, 26, 10, '#ffffff'); ell(x - 14, y + 2, 15, 8, '#ffffff'); ell(x + 15, y + 2, 17, 8, '#ffffff'); c.globalAlpha = 1;
  }
}
export function drawHills() { if (hills) V.ctx.drawImage(hills.cv, 0, V.oy - 20, W, 140); }
export function drawGarden() { if (garden) V.ctx.drawImage(garden.cv, 0, V.oy, W, FRAME_H); }
// dim the garden for dusk and night (critters are drawn after, so they stay clear)
export function drawDark(t, top) { const d = darkAt(t); if (d <= 0) return; V.ctx.fillStyle = hexA('#120e3a', d); V.ctx.fillRect(0, top, W, V.H - top); }

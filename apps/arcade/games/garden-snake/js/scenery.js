// The garden around the bed: a sky that runs from dawn to evening as the
// caterpillar molts (one light per instar), clouds, the hedge with its
// flowers, the raised bed's planks and soil, and the strip under it the HUD
// sits on. The still parts are drawn once per screen scale into offscreen
// canvases and blitted.
import { V, OUT, ell, line, poly, hash, mix, glow, hexA, roundRect } from './gfx.js';
import { W, FRAME_H, COLS, ROWS, CELL, BX, BY, SOIL_TOP } from './data.js';

// sky (top, bottom), the sun's height and a tint over the bed, per instar
export const LIGHT = [
  { name: 'Dawn', top: '#f7a8a0', bot: '#ffe3c4', sun: 0.82, tint: '#ff9a8a', a: 0.1 },
  { name: 'Morning', top: '#7cc8f5', bot: '#d4f1ff', sun: 0.45, tint: '#ffffff', a: 0 },
  { name: 'Noon', top: '#45aef0', bot: '#bfe9ff', sun: 0.18, tint: '#fff3c0', a: 0.05 },
  { name: 'Afternoon', top: '#5a9fe0', bot: '#ffe7b0', sun: 0.4, tint: '#ffd08a', a: 0.07 },
  { name: 'Evening', top: '#e9785a', bot: '#ffcf8a', sun: 0.85, tint: '#ff9a4a', a: 0.14 },
];
export function lightAt(f) { // f: a float instar, eased by the world
  const i = Math.max(0, Math.min(LIGHT.length - 1, Math.floor(f))), j = Math.min(LIGHT.length - 1, i + 1), k = Math.max(0, Math.min(1, f - i));
  const A = LIGHT[i], B = LIGHT[j];
  return { top: mix(A.top, B.top, k), bot: mix(A.bot, B.bot, k), sun: A.sun + (B.sun - A.sun) * k, tint: mix(A.tint, B.tint, k), a: A.a + (B.a - A.a) * k };
}

let hedge = null, bed = null, built = '';
function offscreen(w, h, k) { const cv = document.createElement('canvas'); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k); const c = cv.getContext('2d'); c.scale(k, k); return { cv, c }; }
export function build(k) {
  const key = k.toFixed(3);
  if (built === key) return; built = key;
  const save = V.ctx;
  // the hedge: a bushy band with hawthorn blossom and foxgloves, 90 tall
  hedge = offscreen(W, 90, k); V.ctx = hedge.c;
  let c = V.ctx;
  for (let layer = 0; layer < 2; layer++) {
    const col = layer ? '#3f8a3a' : '#2f6e30';
    for (let x = -10; x < W + 20; x += 16) { const r = 16 + hash(x + layer * 9) * 10; ell(x + hash(x * 3) * 8, 36 + layer * 12 + hash(x + 5) * 10, r, r * 0.8, col, 2.2); }
  }
  c.fillStyle = '#3f8a3a'; c.fillRect(0, 56, W, 40);
  for (let i = 0; i < 70; i++) { const x = hash(i * 7.3) * W, y = 24 + hash(i * 2.1) * 50; ell(x, y, 3 + hash(i) * 2, 2 + hash(i + 1) * 2, hexA('#ffffff', 0.12)); }
  // hawthorn blossom
  for (let i = 0; i < 26; i++) { const x = hash(i * 5.7 + 1) * W, y = 22 + hash(i * 3.3 + 2) * 40; for (let p = 0; p < 5; p++) ell(x + Math.cos(p * 1.26) * 2.4, y + Math.sin(p * 1.26) * 2.4, 1.8, 1.8, '#fff2f5'); ell(x, y, 1.2, 1.2, '#f5c12a'); }
  // foxgloves
  [34, 120, 236, 318].forEach((x, i) => { line(x, 80, x, 30 + i % 2 * 8, 2.5, '#4f8a3a'); for (let j = 0; j < 6; j++) ell(x + (j % 2 ? 3 : -3), 36 + i % 2 * 8 + j * 7, 3.4, 4, j % 2 ? '#d04f9a' : '#e86fb0', 1.2); });
  // the bed: planks, soil with a faint checker, pebbles and crumbs
  bed = offscreen(W, FRAME_H, k); V.ctx = bed.c; c = V.ctx;
  const bw = COLS * CELL, bh = ROWS * CELL;
  // grass around the bed
  c.fillStyle = '#5aa04a'; c.fillRect(0, 0, W, FRAME_H);
  for (let i = 0; i < 260; i++) { const x = hash(i * 1.7) * W, y = hash(i * 2.9) * FRAME_H; line(x, y, x + (hash(i) - 0.5) * 3, y - 4, 1.2, hexA(i % 2 ? '#3f8a3a' : '#8ccf5a', 0.7)); }
  // planks
  roundRect(BX - 11, BY - 11, bw + 22, bh + 22, 6); c.fillStyle = '#a8743f'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = hexA(OUT, 0.35); c.lineWidth = 1.2;
  for (let i = 0; i < 9; i++) { const y = BY - 8 + hash(i * 4) * (bh + 14); c.beginPath(); c.moveTo(BX - 9, y); c.lineTo(BX - 3, y + 2); c.stroke(); c.beginPath(); c.moveTo(BX + bw + 3, y + 7); c.lineTo(BX + bw + 9, y + 9); c.stroke(); }
  for (let i = 0; i < 12; i++) { const x = BX + hash(i * 9.1) * bw; c.beginPath(); c.moveTo(x, BY - 8); c.lineTo(x + 8, BY - 6); c.stroke(); c.beginPath(); c.moveTo(x + 5, BY + bh + 4); c.lineTo(x + 13, BY + bh + 6); c.stroke(); }
  [[BX - 11, BY - 11], [BX + bw + 1, BY - 11], [BX - 11, BY + bh + 1], [BX + bw + 1, BY + bh + 1]].forEach(([x, y]) => { roundRect(x, y, 10, 10, 2); c.fillStyle = '#8a5a30'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); ell(x + 5, y + 5, 1.4, 1.4, '#d8c8a8'); });
  // soil
  c.fillStyle = '#8a5a32'; c.fillRect(BX, BY, bw, bh);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if ((x + y) % 2) { c.fillStyle = hexA('#ffffff', 0.035); c.fillRect(BX + x * CELL, BY + y * CELL, CELL, CELL); }
  for (let i = 0; i < 420; i++) { const x = BX + hash(i * 3.1) * bw, y = BY + hash(i * 5.3) * bh; ell(x, y, 0.8 + hash(i) * 1.4, 0.6 + hash(i + 2), hexA(i % 3 ? '#5e3a1c' : '#a87a50', 0.7)); }
  for (let i = 0; i < 26; i++) { const x = BX + 6 + hash(i * 8.7) * (bw - 12), y = BY + 6 + hash(i * 6.1) * (bh - 12); ell(x, y, 2 + hash(i) * 2, 1.6 + hash(i + 3) * 1.5, '#9a8a7a', 1); }
  c.strokeStyle = hexA('#1a0f08', 0.35); c.lineWidth = 4; c.strokeRect(BX + 2, BY + 2, bw - 4, bh - 4);
  // the strip under the bed
  c.fillStyle = '#3d2a17'; c.fillRect(0, SOIL_TOP, W, FRAME_H - SOIL_TOP);
  c.fillStyle = hexA('#ffffff', 0.08); c.fillRect(0, SOIL_TOP, W, 3);
  line(0, SOIL_TOP, W, SOIL_TOP, 2.5);
  V.ctx = save;
}

export function drawSky(L, beat, t) {
  const c = V.ctx, g = c.createLinearGradient(0, 0, 0, V.oy + 20);
  g.addColorStop(0, L.top); g.addColorStop(1, L.bot);
  c.fillStyle = g; c.fillRect(0, 0, W, V.oy + 20);
  // the sun climbs and sets across a life
  const sx = 300, sy = 18 + L.sun * Math.max(20, V.oy - 70), r = 16 + beat * 1.5;
  glow(sx, sy, 60, '#fff3b0', 0.5);
  ell(sx, sy, r, r, '#ffd84d', 2.5);
  // clouds drift
  for (let i = 0; i < 3; i++) {
    const x = ((t * (6 + i * 3) + i * 140) % (W + 120)) - 60, y = 14 + i * 16 + hash(i) * 10;
    if (y > V.oy - 30) continue;
    c.globalAlpha = 0.85; ell(x, y, 22, 8, '#ffffff'); ell(x + 14, y - 5, 13, 9, '#ffffff'); ell(x - 12, y - 3, 11, 7, '#ffffff'); c.globalAlpha = 1;
  }
}
export function drawHedge() { if (hedge) V.ctx.drawImage(hedge.cv, 0, V.oy - 80, W, 90); }
export function drawBed() { if (bed) V.ctx.drawImage(bed.cv, 0, V.oy, W, FRAME_H); }
// the time of day over the bed
export function drawTint(L) { if (L.a <= 0) return; const c = V.ctx; c.globalAlpha = L.a; c.fillStyle = L.tint; c.fillRect(0, 0, W, V.H); c.globalAlpha = 1; }
export const cellX = (x) => BX + x * CELL + CELL / 2;
export const cellY = (y) => V.oy + BY + y * CELL + CELL / 2;

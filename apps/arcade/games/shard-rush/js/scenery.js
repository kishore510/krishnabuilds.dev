// Each hall's stone backdrop, painted once into an offscreen canvas, plus the
// live bits: the shafts of coloured light the window throws on the bench
// and the dust drifting through them.
import { V, OUT, hexA, mix, hash } from './gfx.js';
import { W } from './data.js';

const R = 2; // backdrop px per logical px
const cache = new Map();
export function hallBackdrop(hall, H) {
  const key = hall.id + H;
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement('canvas'); cv.width = W * R; cv.height = H * R;
  const c = cv.getContext('2d'); c.scale(R, R);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mix(hall.stoneDark, '#000000', 0.25)); g.addColorStop(0.55, hall.stoneDark); g.addColorStop(1, hall.floor);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // stone courses
  const rowH = 22;
  for (let y = 0, row = 0; y < H; y += rowH, row++) {
    const off = row % 2 ? 0 : 26;
    for (let x = -off; x < W; x += 52) {
      const n = hash(row * 31 + x);
      c.fillStyle = hexA(n > 0.5 ? hall.stone : mix(hall.stone, '#000000', 0.3), 0.1 + n * 0.08);
      c.beginPath(); c.roundRect ? c.roundRect(x + 1.5, y + 1.5, 49, rowH - 3, 4) : c.rect(x + 1.5, y + 1.5, 49, rowH - 3); c.fill();
    }
  }
  // two pillars at the sides
  for (const x of [0, W - 22]) {
    const pg = c.createLinearGradient(x, 0, x + 22, 0);
    pg.addColorStop(0, mix(hall.stone, '#000', 0.45)); pg.addColorStop(0.5, mix(hall.stone, '#000', 0.15)); pg.addColorStop(1, mix(hall.stone, '#000', 0.5));
    c.fillStyle = pg; c.fillRect(x, 0, 22, H);
    c.strokeStyle = hexA(OUT, 0.6); c.lineWidth = 2; c.strokeRect(x + 1, -2, 20, H + 4);
    for (let y = 30; y < H; y += 60) { c.fillStyle = hexA(OUT, 0.25); c.fillRect(x, y, 22, 3); }
  }
  // vignette
  const vg = c.createRadialGradient(W / 2, H * 0.4, H * 0.2, W / 2, H * 0.45, H * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,0,20,0.55)');
  c.fillStyle = vg; c.fillRect(0, 0, W, H);
  cache.set(key, cv);
  return cv;
}

// light from the window falling on the bench: brighter as more panes are lit
export function drawShafts(x0, x1, yTop, yBottom, colors, power, t) {
  if (power <= 0.01) return;
  const c = V.ctx;
  c.save(); c.globalCompositeOperation = 'lighter';
  const n = colors.length, span = x1 - x0;
  for (let i = 0; i < n; i++) {
    const a = x0 + (i / n) * span, b = x0 + ((i + 1) / n) * span;
    const sway = Math.sin(t * 0.6 + i) * 6;
    const g = c.createLinearGradient(0, yTop, 0, yBottom);
    g.addColorStop(0, hexA(colors[i], 0.26 * power)); g.addColorStop(1, hexA(colors[i], 0));
    c.fillStyle = g; c.beginPath();
    c.moveTo(a, yTop); c.lineTo(b, yTop);
    c.lineTo(W / 2 + (b - W / 2) * 2.6 + sway, yBottom); c.lineTo(W / 2 + (a - W / 2) * 2.6 + sway, yBottom); c.closePath(); c.fill();
  }
  c.restore();
}

// dust in the light
const dust = [];
export function drawDust(dt, H, power) {
  const c = V.ctx;
  while (dust.length < (V.reduced ? 8 : 26)) dust.push({ x: Math.random() * W, y: Math.random() * H, v: 4 + Math.random() * 8, p: Math.random() * 6, s: 0.6 + Math.random() * 1.2 });
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const d of dust) {
    d.y -= d.v * dt; d.p += dt; if (d.y < 0) { d.y = H; d.x = Math.random() * W; }
    const a = (0.25 + 0.35 * power) * (0.5 + 0.5 * Math.sin(d.p * 1.3));
    c.fillStyle = `rgba(255,240,210,${a})`; c.beginPath(); c.arc(d.x + Math.sin(d.p) * 4, d.y, d.s, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

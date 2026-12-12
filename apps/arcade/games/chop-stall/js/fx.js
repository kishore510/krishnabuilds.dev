// Particles and words: juice off a cut, little cubes when something is
// diced, yolk when an egg cracks, confetti off a full ticket, comic words and
// floating pay. Calm effects keep the words and drop most of the rest.
import { V, OUT, clamp } from './gfx.js';
import { BULBS } from './scenery.js';

export const FX = { parts: [], texts: [], shake: 0, flash: 0 };
export function reset() { FX.parts.length = 0; FX.texts.length = 0; FX.shake = 0; FX.flash = 0; }
const rnd = (a, b) => a + Math.random() * (b - a);
export function juice(x, y, col, dx, dy, f) {
  const L = Math.hypot(dx, dy) || 1, n = Math.round((V.reduced ? 3 : 10) * f + (V.reduced ? 1 : 4));
  for (let i = 0; i < n; i++) { const sp = rnd(60, 260); FX.parts.push({ x, y, vx: (dx / L) * sp * 0.5 + rnd(-120, 120), vy: (dy / L) * sp * 0.5 + rnd(-160, 60), life: rnd(0.35, 0.7), max: 0.7, sz: rnd(2, 4.5), col, g: 700 }); }
}
export function cubes(x, y, col) { if (V.reduced) return; for (let i = 0; i < 10; i++) FX.parts.push({ x: x + rnd(-15, 15), y: y + rnd(-15, 15), vx: rnd(-80, 80), vy: rnd(-160, 20), life: 0.7, max: 0.7, sz: rnd(4, 6), col, g: 700, cube: true }); }
export function confetti(x, y) { if (V.reduced) return; for (let i = 0; i < 16; i++) FX.parts.push({ x, y, vx: rnd(-140, 140), vy: rnd(-200, 40), life: 0.9, max: 0.9, sz: rnd(3, 5), col: BULBS[i % BULBS.length], g: 300, conf: true }); }
export function sparkle(x, y, col) { if (V.reduced) return; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; FX.parts.push({ x, y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 0.4, max: 0.4, sz: 2.5, col, g: 0 }); } }
export function text(x, y, s, col, size = 20, life = 0.9) { FX.texts.push({ x: clamp(x, 60, 300), y, s, col, size, life, max: life }); }
export function shake(n) { if (!V.reduced) FX.shake = Math.max(FX.shake, n); }
export function update(dt) {
  for (const q of FX.parts) { q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
  FX.parts = FX.parts.filter((q) => q.life > 0);
  for (const t of FX.texts) { t.life -= dt; t.y -= 26 * dt; }
  FX.texts = FX.texts.filter((t) => t.life > 0);
  FX.shake = Math.max(0, FX.shake - dt * 30);
  FX.flash = Math.max(0, FX.flash - dt * 3);
}
export function drawParts() {
  const c = V.ctx;
  for (const q of FX.parts) {
    c.globalAlpha = clamp((q.life / q.max) * 1.5, 0, 1); c.fillStyle = q.col;
    if (q.cube || q.conf) { c.save(); c.translate(q.x, q.y); c.rotate(q.life * 9); const h = q.sz * (q.conf ? 0.6 : 1); c.fillRect(-q.sz / 2, -h / 2, q.sz, h); c.lineWidth = 1; c.strokeStyle = OUT; c.strokeRect(-q.sz / 2, -h / 2, q.sz, h); c.restore(); }
    else { c.beginPath(); c.ellipse(q.x, q.y, q.sz, q.sz, 0, 0, Math.PI * 2); c.fill(); }
  }
  c.globalAlpha = 1;
}
export function drawTexts() {
  const c = V.ctx;
  for (const t of FX.texts) {
    const k = t.life / t.max, pop = !V.reduced && k > 0.85 ? 1 + (k - 0.85) * 3 : 1;
    c.globalAlpha = clamp(k * 2, 0, 1); c.font = `900 ${t.size * pop}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.lineWidth = 6; c.strokeStyle = OUT; c.lineJoin = 'round'; c.strokeText(t.s, t.x, t.y); c.fillStyle = t.col; c.fillText(t.s, t.x, t.y);
  }
  c.globalAlpha = 1;
}

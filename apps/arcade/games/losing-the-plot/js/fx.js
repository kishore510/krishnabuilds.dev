// Feedback in the side view's world: soil puffs and crumbs, falling seed,
// the pulled root flying off, and comic words. Calm effects keeps the
// words and drops most of the particles.
import { V, ell, text, stroke } from './gfx.js';
import { P } from './data.js';

const parts = [], words = [];
export const fx = {
  puff(x, y, n = 12, col = P.soil) {
    const m = V.calm ? Math.ceil(n / 4) : n;
    for (let i = 0; i < m; i++) parts.push({ x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 160, r: 2 + Math.random() * 4, col, t: 0, life: 0.7 + Math.random() * 0.4, g: 520 });
  },
  dust(x, y) { if (V.calm) return; for (let i = 0; i < 6; i++) parts.push({ x: x + (Math.random() - 0.5) * 40, y, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30, r: 6 + Math.random() * 8, col: 'rgba(160,122,82,.35)', t: 0, life: 0.9, g: -10, soft: 1 }); },
  seed(x, y0, y1) { parts.push({ x, y: y0, vx: (Math.random() - 0.5) * 20, vy: 40, r: 2.6, col: '#c9b98a', t: 0, life: 2, g: 900, stopY: y1, seed: 1 }); },
  root(x, y, len) { parts.push({ x, y, vx: 120 + Math.random() * 60, vy: -260, r: len, col: P.root, t: 0, life: 1.2, g: 500, rootBit: 1, rot: 0 }); },
  word(x, y, s, col = P.cream) { words.push({ x, y, s, col, t: 0 }); },
  step(dt) {
    for (const p of parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.stopY != null && p.y > p.stopY) { p.y = p.stopY; p.vy = 0; p.vx = 0; p.g = 0; } if (p.rootBit) p.rot += dt * 6; }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > parts[i].life) parts.splice(i, 1);
    for (const w of words) w.t += dt;
    for (let i = words.length - 1; i >= 0; i--) if (words[i].t > 1.1) words.splice(i, 1);
  },
  drawWorld(c) {
    for (const p of parts) {
      const a = Math.max(0, 1 - p.t / p.life);
      c.globalAlpha = p.soft ? a : Math.min(1, a * 2);
      if (p.rootBit) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.beginPath(); c.moveTo(-p.r / 2, 0); c.quadraticCurveTo(0, -6, p.r / 2, 0); stroke(c, 4.4); stroke(c, 2.4, p.col); c.restore(); }
      else if (p.seed) ell(c, p.x, p.y, p.r * 1.3, p.r, p.col, 1, 0.3);
      else ell(c, p.x, p.y, p.r, p.r * 0.8, p.col, p.soft ? 0 : 1);
    }
    c.globalAlpha = 1;
    const z = c.getTransform().a / V.dpr;
    for (const w of words) {
      const k = Math.min(1, w.t * 6), up = w.t * 40;
      c.save(); c.translate(w.x, w.y - up / z); c.scale(1 / z, 1 / z);
      c.globalAlpha = Math.max(0, 1 - Math.max(0, w.t - 0.7) / 0.4);
      text(c, w.s, 0, 0, 20 * V.s * (0.7 + 0.3 * k), w.col, 'center', 900, 5);
      c.restore();
    }
    c.globalAlpha = 1;
  },
  clear() { parts.length = 0; words.length = 0; },
};

// Little bits of feedback in world space: dust puffs, coin pops, hearts and
// sparkles. Calm effects keeps the words and drops most of the motion.
import { V, OUT, ell, text, clamp } from './gfx.js';
import { PAL } from './data.js';

const list = [];

export function puff(x, y, n = 8, col = '#f3dca8') {
  const k = V.calm ? Math.ceil(n / 3) : n;
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2 + Math.random() * 0.5;
    list.push({ kind: 'puff', x, y, vx: Math.cos(a) * (18 + Math.random() * 22), vy: Math.sin(a) * 9 - 6, r: 4 + Math.random() * 4, life: 0.55 + Math.random() * 0.25, t: 0, col });
  }
}
export function dust(x, y, dir) {
  if (V.calm) return;
  list.push({ kind: 'puff', x: x - dir * 6, y: y - 2, vx: -dir * (10 + Math.random() * 10), vy: -4 - Math.random() * 6, r: 2.5 + Math.random() * 2.5, life: 0.5, t: 0, col: '#e9cf98' });
}
// water thrown from an elephant's trunk: drops that arc up and fall
export function splash(x, y, dir) {
  const k = V.calm ? 1 : 4;
  for (let i = 0; i < k; i++) list.push({ kind: 'drop', x, y, vx: dir * (6 + Math.random() * 18) - dir * 10, vy: -40 - Math.random() * 30, life: 0.7 + Math.random() * 0.3, t: 0 });
}
export function pop(x, y, s, col = PAL.ok) { list.push({ kind: 'text', x, y, s, col, life: 1.1, t: 0 }); }
export function heart(x, y) { list.push({ kind: 'heart', x, y, life: 1.1, t: 0, vx: (Math.random() - 0.5) * 10 }); }
export function sparkle(x, y, n = 6) {
  const k = V.calm ? 2 : n;
  for (let i = 0; i < k; i++) list.push({ kind: 'spark', x: x + (Math.random() - 0.5) * 20, y: y - Math.random() * 16, life: 0.7 + Math.random() * 0.3, t: Math.random() * -0.2 });
}
export function ring(x, y, col = '#fff6df') { list.push({ kind: 'ring', x, y, life: 0.45, t: 0, col }); }

export function updateFx(dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.t += dt;
    if (p.t >= p.life) { list.splice(i, 1); continue; }
    if (p.kind === 'puff') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; }
    if (p.kind === 'heart') p.x += p.vx * dt;
    if (p.kind === 'drop') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; }
  }
}

export function drawFx(c, z) {
  for (const p of list) {
    if (p.t < 0) continue;
    const k = p.t / p.life;
    if (p.kind === 'puff') { c.globalAlpha = 0.8 * (1 - k); ell(c, p.x, p.y, p.r * (1 + k), p.r * (0.8 + k * 0.6), p.col); c.globalAlpha = 1; }
    else if (p.kind === 'text') {
      const rise = V.calm ? 10 * k : 26 * k - 6 * k * k;
      c.globalAlpha = clamp(2.2 - k * 2.2, 0, 1);
      text(c, p.s, p.x, p.y - 12 - rise, 13 / Math.max(0.8, z) * 1.4, p.col, 'center', 900, 4 / Math.max(0.8, z) * 1.4);
      c.globalAlpha = 1;
    } else if (p.kind === 'heart') {
      const y = p.y - 26 - k * 22, s = (k < 0.2 ? k / 0.2 : 1) * 1.1;
      c.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
      c.save(); c.translate(p.x, y); c.scale(s, s);
      c.beginPath(); c.moveTo(0, 4); c.bezierCurveTo(-8, -2, -5, -9, 0, -5); c.bezierCurveTo(5, -9, 8, -2, 0, 4); c.closePath();
      c.fillStyle = PAL.pink; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
      c.restore(); c.globalAlpha = 1;
    } else if (p.kind === 'spark') {
      const s = Math.sin(k * Math.PI) * 4;
      c.fillStyle = '#fff6a0'; c.beginPath();
      c.moveTo(p.x, p.y - s); c.lineTo(p.x + s * 0.3, p.y - s * 0.3); c.lineTo(p.x + s, p.y); c.lineTo(p.x + s * 0.3, p.y + s * 0.3); c.lineTo(p.x, p.y + s); c.lineTo(p.x - s * 0.3, p.y + s * 0.3); c.lineTo(p.x - s, p.y); c.lineTo(p.x - s * 0.3, p.y - s * 0.3); c.closePath(); c.fill();
    } else if (p.kind === 'drop') {
      c.globalAlpha = 0.9 * (1 - k); ell(c, p.x, p.y, 1.6, 2.2, '#bfe8f4'); c.globalAlpha = 1;
    } else if (p.kind === 'ring') {
      c.globalAlpha = 1 - k; c.lineWidth = 3; c.strokeStyle = p.col; c.beginPath(); c.ellipse(p.x, p.y, 8 + k * 22, 4 + k * 10, 0, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1;
    }
  }
}
export function clearFx() { list.length = 0; }

// Particles: floating points, comic words, rings, confetti, sparks, smoke
// and fireworks (shared with Brick Breaker; a goal throws confetti out of
// the slot). Under calm effects most of them are thinned.
import { V, OUT, ell, label, line, star4 } from './gfx.js';

export const parts = [];
const cap = () => (V.reduced ? 180 : 900);
function add(p) { if (parts.length < cap()) parts.push(p); }
export function popText(x, y, text, color, size) { add({ kind: 'text', x, y, vx: 0, vy: -46, life: 0.9, max: 0.9, color, size: size || 13, text, pop: 0 }); }
export function burst(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (40 + Math.random() * 140); add({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.35, max: 0.7, color, size: 1.5 + Math.random() * 2.5 }); }
}
export function sparks(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (100 + Math.random() * 160); add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.24, max: 0.24, color }); }
}
// a comic word in a starburst: `big` ones always show, small ones are skipped under calm effects
export function comic(x, y, text, color, big) { if (V.reduced && !big) return; add({ kind: 'comic', x, y, vx: 0, vy: -18, life: big ? 1.1 : 0.7, max: big ? 1.1 : 0.7, text, size: big ? 20 : 14, rot: Math.random() * 0.3 - 0.15, col: color || '#ff4d6d' }); }
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.6 : 0.35, max: big ? 0.6 : 0.35, color, big }); }
// torn wrapping paper fluttering down
export function scraps(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) add({ kind: 'scrap', x: x + (Math.random() - 0.5) * 20, y, vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 120, g: 420, life: 1.1, max: 1.1, color, spin: Math.random() * 6, size: 2.5 + Math.random() * 3 });
}
// clay shards from a pot
export function shards(x, y, color, n) { if (V.reduced) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) add({ kind: 'shard', x, y, vx: (Math.random() - 0.5) * 220, vy: -60 - Math.random() * 150, g: 700, life: 0.9, max: 0.9, color, spin: Math.random() * 6, size: 3 + Math.random() * 3 }); }
export function smoke(x, y, n) { if (V.reduced) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) add({ kind: 'puff', x: x + (Math.random() - 0.5) * 16, y, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 30, life: 0.9, max: 0.9, size: 5 + Math.random() * 5, color: '#c9b8d8' }); }
// a firework burst: a ring of falling stars
export function shell(x, y, color, n, big) {
  if (V.reduced) n = Math.ceil(n / 3);
  const sp = big ? 190 : 120;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.random() * 0.1, s = sp * (0.75 + Math.random() * 0.3); add({ kind: 'star', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 90, drag: 0.985, life: 1.1 + Math.random() * 0.5, max: 1.5, color }); }
  add({ kind: 'flashball', x, y, vx: 0, vy: 0, life: 0.18, max: 0.18, size: big ? 40 : 22, color });
}
// a rocket climbing from the bottom; it bursts at `ty`
export function rocket(x, y, ty, color, big) { add({ kind: 'rocket', x, y, vx: (Math.random() - 0.5) * 30, vy: -520 - Math.random() * 120, ty, life: 3, max: 3, color, big }); }
export function confetti(W) { if (V.reduced) return; const C = ['#ff8fab', '#ffcf5a', '#7ae582', '#8ecae6', '#ffffff', '#c77dff']; for (let i = 0; i < 50; i++) parts.push({ kind: 'scrap', x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 60 + Math.random() * 60, g: 20, life: 3.2, max: 3.2, color: C[i % 6], spin: Math.random() * 6, size: 3 + Math.random() * 2 }); }
export function confettiAt(x, y, cols, n) {
  if (V.reduced) n = Math.ceil(n / 3);
  const dir = y < V.H / 2 ? 1 : -1;
  for (let i = 0; i < n; i++) add({ kind: 'scrap', x: x + (Math.random() - 0.5) * 60, y, vx: (Math.random() - 0.5) * 260, vy: dir * (80 + Math.random() * 260), g: -dir * 60, drag: 0.97, life: 1.4, max: 1.4, color: cols[i % cols.length], spin: Math.random() * 6, size: 2.5 + Math.random() * 2.5 });
}
export function clearParts() { parts.length = 0; }
export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt;
    if (p.kind === 'rocket' && (p.y <= p.ty || p.life <= 0)) { parts.splice(i, 1); shell(p.x, p.y, p.color, p.big ? 34 : 22, p.big); continue; }
    if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.g) p.vy += p.g * dt;
    if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; }
    if (p.kind === 'dot' || p.kind === 'puff') { p.vx *= 0.92; p.vy *= 0.92; }
    if (p.kind === 'scrap' || p.kind === 'shard') { p.spin += dt * 9; if (p.kind === 'scrap') p.vx *= 0.97; }
    if (p.kind === 'rocket' && Math.random() < 0.6) add({ kind: 'dot', x: p.x, y: p.y + 4, vx: (Math.random() - 0.5) * 30, vy: 40, life: 0.3, max: 0.3, color: '#ffd9a0', size: 1.5 });
    if (p.kind === 'text') p.pop += dt;
  }
}
export function drawParts() {
  const c = V.ctx;
  for (const p of parts) {
    const a = Math.max(0, p.life / p.max), x = p.x;
    c.globalAlpha = Math.min(1, a * 1.6);
    if (p.kind === 'text') { const s = p.pop < 0.08 ? 0.6 + p.pop * 5 : 1; c.save(); c.translate(x, p.y); c.scale(s, s); label(p.text, 0, 0, p.size, p.color); c.restore(); }
    else if (p.kind === 'comic') {
      c.save(); c.translate(x, p.y); c.rotate(p.rot); const s = 1 + (1 - a) * 0.25; c.scale(s, s);
      c.fillStyle = '#fff3b0'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? p.size * 1.05 : p.size * 1.6, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.6, Math.sin(an) * r * 0.8); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.62, p.col); c.restore();
    }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = p.big ? 5 : 3; c.beginPath(); c.arc(x, p.y, 4 + (1 - a) * (p.big ? 90 : 26), 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(x, p.y, x - p.vx * 0.05, p.y - p.vy * 0.05, 2.5, p.color);
    else if (p.kind === 'puff') { c.globalAlpha = a * 0.5; ell(x, p.y, p.size * (1.6 - a * 0.6), p.size * (1.6 - a * 0.6), p.color); }
    else if (p.kind === 'scrap') { c.save(); c.translate(x + Math.sin(p.spin) * 3, p.y); c.rotate(p.spin); c.scale(1, Math.cos(p.spin * 1.3)); c.fillStyle = p.color; c.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2); c.restore(); }
    else if (p.kind === 'shard') { c.save(); c.translate(x, p.y); c.rotate(p.spin); c.fillStyle = p.color; c.strokeStyle = OUT; c.lineWidth = 1; c.beginPath(); c.moveTo(-p.size, p.size * 0.6); c.lineTo(0, -p.size); c.lineTo(p.size, p.size * 0.4); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    else if (p.kind === 'star') { const tw = 0.6 + 0.4 * Math.sin(p.life * 40 + x); c.globalAlpha = Math.min(1, a * 1.4) * tw; c.fillStyle = p.color; c.fillRect(x - 1.5, p.y - 1.5, 3, 3); c.globalAlpha *= 0.35; c.fillRect(x - 3, p.y - 0.5, 6, 1); }
    else if (p.kind === 'flashball') { c.globalAlpha = a; const g = c.createRadialGradient(x, p.y, 0, x, p.y, p.size); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - p.size, p.y - p.size, p.size * 2, p.size * 2); }
    else if (p.kind === 'rocket') { c.globalAlpha = 1; line(x, p.y, x - p.vx * 0.03, p.y - p.vy * 0.03, 2.5, '#ffe2a8'); star4(x, p.y, 5, '#ffffff', p.life * 8); }
    else ell(x, p.y, p.size * a + 0.8, p.size * a + 0.8, p.color);
  }
  c.globalAlpha = 1;
}

// Particles, floating text, comic words, rings, dirt clods, flying buckets,
// fireflies and confetti.
import { V, OUT, ell, label, line, poly, hexA } from './gfx.js';

export const parts = [];
const cap = () => (V.reduced ? 180 : 700);
function add(p) { if (parts.length < cap()) parts.push(p); }
export function popText(x, y, text, color, size) { add({ kind: 'text', x, y, vx: 0, vy: -46, life: 0.9, max: 0.9, color, size: size || 13, text, pop: 0 }); }
export function burst(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (50 + Math.random() * 170); add({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.35, max: 0.7, color, size: 2 + Math.random() * 3 }); }
}
export function sparks(x, y, color, n, dir) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const a = (dir == null ? Math.random() * Math.PI * 2 : dir + (Math.random() - 0.5) * 1.4), s = 140 + Math.random() * 160; add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.22, max: 0.22, color }); }
}
export function shards(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) add({ kind: 'shard', x, y, vx: Math.random() * 280 - 140, vy: Math.random() * 280 - 170, life: 0.8, max: 0.8, color, spin: Math.random() * 6, size: 4 + Math.random() * 6 });
}
// a comic word in a starburst: `big` ones always show, small ones are skipped under calm effects
export function comic(x, y, text, color, big) { if (V.reduced && !big) return; add({ kind: 'comic', x, y, vx: 0, vy: -22, life: big ? 0.9 : 0.65, max: big ? 0.9 : 0.65, text, size: big ? 24 : 17, rot: Math.random() * 0.3 - 0.15, col: color || '#ff4d6d' }); }
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.6 : 0.4, max: big ? 0.6 : 0.4, color, big }); }
// floor dust where a ball lands
export function dust(x, y, color) { const n = V.reduced ? 2 : 7; for (let i = 0; i < n; i++) add({ kind: 'dot', x: x + (Math.random() - 0.5) * 20, y, vx: (Math.random() - 0.5) * 120, vy: -20 - Math.random() * 50, life: 0.4, max: 0.4, color, size: 2 + Math.random() * 3 }); }
// clods of soil thrown up from a hole
export function dirt(x, y, n, color) { if (V.reduced) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) add({ kind: 'clod', x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 160, vy: -90 - Math.random() * 160, life: 0.55, max: 0.55, color: color || '#6b4423', size: 2.5 + Math.random() * 3.5 }); }
// Tinhat's bucket, knocked off and spinning away
export function bucket(x, y) { add({ kind: 'bucket', x, y, vx: (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 60), vy: -260, life: 1.1, max: 1.1, spin: 0 }); }
// a drifting glow at night, a bee by day, a butterfly in the morning
export function critterFly(kind, W, top, bottom) { if (V.reduced) return; add({ kind, x: Math.random() * W, y: top + Math.random() * (bottom - top), vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 16, life: 5 + Math.random() * 3, max: 7, spin: Math.random() * 6, color: kind === 'fly' ? ['#ff8fab', '#ffd166', '#8ecae6'][Math.floor(Math.random() * 3)] : '#fff59d' }); }
export function confetti(W) { if (V.reduced) return; const C = ['#ff6b6b', '#ffcf5a', '#7ae582', '#5ec8e8', '#ffffff', '#e98bd8']; for (let i = 0; i < 50; i++) parts.push({ kind: 'petal', x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 90 + Math.random() * 80, life: 3, max: 3, color: C[i % 6], spin: Math.random() * 6 }); }
export function clearParts() { parts.length = 0; }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'dot') { p.vx *= 0.96; p.vy *= 0.96; }
    if (p.kind === 'shard' || p.kind === 'clod') p.vy += 520 * dt;
    if (p.kind === 'bucket') { p.vy += 700 * dt; p.spin += dt * 9; }
    if (p.kind === 'glow' || p.kind === 'fly' || p.kind === 'bee') { p.spin += dt; p.vx += Math.sin(p.spin * 2.1) * 12 * dt; p.vy += Math.cos(p.spin * 1.7) * 10 * dt; }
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
      for (let i = 0; i < 16; i++) { const r = i % 2 ? p.size * 1.05 : p.size * 1.6, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.45, Math.sin(an) * r * 0.8); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.62, p.col); c.restore();
    }
    else if (p.kind === 'shard') { c.save(); c.translate(x, p.y); c.rotate(p.spin + p.life * 7); c.fillStyle = p.color; c.strokeStyle = OUT; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-p.size / 2, p.size / 3); c.lineTo(0, -p.size / 2); c.lineTo(p.size / 2, p.size / 3); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = p.big ? 5 : 3; c.beginPath(); c.arc(x, p.y, 6 + (1 - a) * (p.big ? 150 : 34), 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(x, p.y, x - p.vx * 0.05, p.y - p.vy * 0.05, 2.5, p.color);
    else if (p.kind === 'petal') { c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
    else if (p.kind === 'clod') ell(x, p.y, p.size, p.size * 0.8, p.color, 1.2);
    else if (p.kind === 'bucket') { c.save(); c.translate(x, p.y); c.rotate(p.spin); poly([[-11, -9], [11, -9], [8, 9], [-8, 9]], '#b8c2cc', 2.2); line(-11, -9, 11, -9, 3); c.restore(); }
    else if (p.kind === 'glow') { const f = 0.5 + 0.5 * Math.sin(p.spin * 5); c.globalAlpha = Math.min(1, a * 3) * (0.35 + 0.65 * f); ell(x, p.y, 7, 7, 'rgba(255,245,157,0.25)'); ell(x, p.y, 2.2, 2.2, '#fff59d'); }
    else if (p.kind === 'fly') { c.globalAlpha = Math.min(1, a * 3); const f = Math.abs(Math.sin(p.spin * 14)); ell(x - 3, p.y, 4 * f + 1, 3.5, p.color, 1.2); ell(x + 3, p.y, 4 * f + 1, 3.5, p.color, 1.2); }
    else if (p.kind === 'bee') { c.globalAlpha = Math.min(1, a * 3); ell(x, p.y - 3, 3, 2, 'rgba(255,255,255,0.8)'); ell(x, p.y, 3.5, 2.6, '#ffcf3a', 1.2); line(x - 0.5, p.y - 2, x - 0.5, p.y + 2, 1.2); }
    else ell(x, p.y, p.size * a + 0.8, p.size * a + 0.8, p.color);
  }
  c.globalAlpha = 1;
}
export { hexA };

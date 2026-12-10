// Particles, floating text, comic words, rings, leaf crumbs, feathers, bees
// and petals.
import { V, OUT, ell, label, line, hexA } from './gfx.js';

export const parts = [];
const cap = () => (V.reduced ? 160 : 600);
function add(p) { if (parts.length < cap()) parts.push(p); }
export function popText(x, y, text, color, size) { add({ kind: 'text', x, y, vx: 0, vy: -40, life: 0.9, max: 0.9, color, size: size || 13, text, pop: 0 }); }
export function burst(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (40 + Math.random() * 140); add({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.35, max: 0.7, color, size: 1.5 + Math.random() * 2.5 }); }
}
export function sparks(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 100 + Math.random() * 140; add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.22, max: 0.22, color }); }
}
// a comic word in a starburst: `big` ones always show, small ones are skipped under calm effects
export function comic(x, y, text, color, big) { if (V.reduced && !big) return; add({ kind: 'comic', x, y, vx: 0, vy: -20, life: big ? 1 : 0.65, max: big ? 1 : 0.65, text, size: big ? 22 : 15, rot: Math.random() * 0.3 - 0.15, col: color || '#ff4d6d' }); }
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.6 : 0.4, max: big ? 0.6 : 0.4, color, big }); }
// bits of leaf flying from a munch
export function crumbs(x, y, color, n) { if (V.reduced) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) add({ kind: 'crumb', x, y, vx: (Math.random() - 0.5) * 150, vy: (Math.random() - 0.5) * 150, life: 0.5, max: 0.5, color, spin: Math.random() * 6, size: 2 + Math.random() * 3 }); }
export function feathers(x, y, n) { if (V.reduced) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) add({ kind: 'feather', x, y, vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 60, life: 1.4, max: 1.4, color: i % 3 ? '#8a5a3a' : '#e8642a', spin: Math.random() * 6 }); }
// bees by the hedge, butterflies over the bed
export function flyer(kind, W, top, bottom, color) { if (V.reduced) return; add({ kind, x: Math.random() * W, y: top + Math.random() * (bottom - top), vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 14, life: 5 + Math.random() * 3, max: 7, spin: Math.random() * 6, color: color || '#ffd166' }); }
export function confetti(W) { if (V.reduced) return; const C = ['#ff8fab', '#ffcf5a', '#7ae582', '#8ecae6', '#ffffff', '#c77dff']; for (let i = 0; i < 50; i++) parts.push({ kind: 'petal', x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 80 + Math.random() * 70, life: 3.2, max: 3.2, color: C[i % 6], spin: Math.random() * 6 }); }
export function clearParts() { parts.length = 0; }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'dot' || p.kind === 'crumb') { p.vx *= 0.93; p.vy *= 0.93; p.spin = (p.spin || 0) + dt * 8; }
    if (p.kind === 'feather') { p.vy += 40 * dt; p.vx += Math.sin(p.life * 5 + p.spin) * 60 * dt; p.spin += dt * 2; }
    if (p.kind === 'bee' || p.kind === 'fly') { p.spin += dt; p.vx += Math.sin(p.spin * 2.1) * 14 * dt; p.vy += Math.cos(p.spin * 1.7) * 10 * dt; }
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
      for (let i = 0; i < 16; i++) { const r = i % 2 ? p.size * 1.05 : p.size * 1.6, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.5, Math.sin(an) * r * 0.8); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.62, p.col); c.restore();
    }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = p.big ? 5 : 3; c.beginPath(); c.arc(x, p.y, 5 + (1 - a) * (p.big ? 140 : 30), 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(x, p.y, x - p.vx * 0.05, p.y - p.vy * 0.05, 2.5, p.color);
    else if (p.kind === 'crumb') { c.save(); c.translate(x, p.y); c.rotate(p.spin); c.fillStyle = p.color; c.strokeStyle = OUT; c.lineWidth = 1; c.beginPath(); c.moveTo(-p.size, 0); c.lineTo(0, -p.size * 0.7); c.lineTo(p.size, 0.3); c.lineTo(0, p.size * 0.6); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    else if (p.kind === 'feather') { c.save(); c.translate(x, p.y); c.rotate(Math.sin(p.spin * 3) * 0.8); ell(0, 0, 2.2, 6, p.color, 1); line(0, -6, 0, 6, 0.8, hexA(OUT, 0.6)); c.restore(); }
    else if (p.kind === 'petal') { c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
    else if (p.kind === 'fly') { c.globalAlpha = Math.min(1, a * 3); const f = Math.abs(Math.sin(p.spin * 14)); ell(x - 3, p.y, 4 * f + 1, 3.5, p.color, 1.2); ell(x + 3, p.y, 4 * f + 1, 3.5, p.color, 1.2); }
    else if (p.kind === 'bee') { c.globalAlpha = Math.min(1, a * 3); ell(x, p.y - 3, 3, 2, 'rgba(255,255,255,0.8)'); ell(x, p.y, 3.5, 2.6, '#ffcf3a', 1.2); line(x - 0.5, p.y - 2, x - 0.5, p.y + 2, 1.2); }
    else ell(x, p.y, p.size * a + 0.8, p.size * a + 0.8, p.color);
  }
  c.globalAlpha = 1;
}

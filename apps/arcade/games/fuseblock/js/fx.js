// Particles: floating points, comic words, rings, stones and grit, sparks,
// dust and smoke, soot, ore glints and confetti. Under calm effects most of
// them are thinned.
import { V, OUT, ell, label, line, star4 } from './gfx.js';

export const parts = [];
const cap = () => (V.reduced ? 160 : 800);
function add(p) { if (parts.length < cap()) parts.push(p); }
export function popText(x, y, text, color, size) { add({ kind: 'text', x, y, vx: 0, vy: -40, life: 0.95, max: 0.95, color, size: size || 12, text, pop: 0 }); }
export function burst(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (40 + Math.random() * 120); add({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.35, max: 0.65, color, size: 1.5 + Math.random() * 2.2 }); }
}
export function sparks(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (90 + Math.random() * 150); add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.22, max: 0.22, color }); }
}
// a comic word in a starburst: `big` ones always show, small ones are skipped under calm effects
export function comic(x, y, text, color, big) { if (V.reduced && !big) return; add({ kind: 'comic', x, y, vx: 0, vy: -16, life: big ? 1.1 : 0.75, max: big ? 1.1 : 0.75, text, size: big ? 19 : 13, rot: Math.random() * 0.3 - 0.15, col: color || '#ff4d6d' }); }
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.55 : 0.32, max: big ? 0.55 : 0.32, color, big }); }
// chips of stone that bounce off the floor
export function stones(x, y, color, n, up) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) add({ kind: 'stone', x: x + (Math.random() - 0.5) * 14, y, floor: y + 8 + Math.random() * 6, vx: (Math.random() - 0.5) * 150, vy: -(up || 1) * (60 + Math.random() * 140), g: 620, life: 0.9, max: 0.9, color, spin: Math.random() * 6, size: 2 + Math.random() * 3 });
}
export function dust(x, y, n, color, spread) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) add({ kind: 'puff', x: x + (Math.random() - 0.5) * (spread || 18), y: y + (Math.random() - 0.5) * (spread || 18) * 0.5, vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 26, life: 0.8 + Math.random() * 0.4, max: 1.2, size: 5 + Math.random() * 6, color: color || '#d9cbb8' });
}
export function smoke(x, y, n) { dust(x, y, n, '#6b5a6e', 14); }
export function glints(x, y, color, n) { if (V.reduced) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 60; add({ kind: 'glint', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: 0.6, max: 0.6, color, rot: Math.random() * 3 }); } }
// zzz-style stars that circle a dazed head
export function confetti(W, H) { if (V.reduced) return; const C = ['#ff8fab', '#ffcf5a', '#7ae582', '#8ecae6', '#ffffff', '#c77dff']; for (let i = 0; i < 60; i++) parts.push({ kind: 'scrap', x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 60 + Math.random() * 60, g: 30, life: 3.2, max: 3.2, color: C[i % 6], spin: Math.random() * 6, size: 3 + Math.random() * 2 }); }
export function clearParts() { parts.length = 0; }
export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt;
    if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.g) p.vy += p.g * dt;
    if (p.kind === 'stone' && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; }
    if (p.kind === 'dot' || p.kind === 'puff' || p.kind === 'glint') { p.vx *= 0.92; p.vy *= 0.92; }
    if (p.kind === 'scrap' || p.kind === 'stone') { p.spin += dt * 9; if (p.kind === 'scrap') p.vx *= 0.97; }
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
      c.fillStyle = '#fff3b0'; c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? p.size * 1.05 : p.size * 1.6, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.6, Math.sin(an) * r * 0.8); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.62, p.col); c.restore();
    }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = p.big ? 4 : 2.5; c.beginPath(); c.arc(x, p.y, 4 + (1 - a) * (p.big ? 70 : 22), 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(x, p.y, x - p.vx * 0.05, p.y - p.vy * 0.05, 2.2, p.color);
    else if (p.kind === 'puff') { c.globalAlpha = a * 0.55; ell(x, p.y, p.size * (1.7 - a * 0.7), p.size * (1.5 - a * 0.6), p.color); }
    else if (p.kind === 'stone') { c.save(); c.translate(x, p.y); c.rotate(p.spin); c.fillStyle = p.color; c.strokeStyle = OUT; c.lineWidth = 1; c.beginPath(); c.moveTo(-p.size, p.size * 0.5); c.lineTo(-p.size * 0.3, -p.size); c.lineTo(p.size, -p.size * 0.2); c.lineTo(p.size * 0.5, p.size * 0.8); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    else if (p.kind === 'glint') star4(x, p.y, 3 + a * 3, p.color, p.rot + p.life * 4);
    else if (p.kind === 'scrap') { c.save(); c.translate(x + Math.sin(p.spin) * 3, p.y); c.rotate(p.spin); c.scale(1, Math.cos(p.spin * 1.3)); c.fillStyle = p.color; c.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2); c.restore(); }
    else ell(x, p.y, p.size * a + 0.8, p.size * a + 0.8, p.color);
  }
  c.globalAlpha = 1;
}

// Particles, floating text, comic words, rings, splinters, dust, sea spray,
// wind streaks and confetti. Under calm effects most of them are thinned.
import { V, OUT, ell, label, line } from './gfx.js';

export const parts = [];
const cap = () => (V.reduced ? 160 : 600);
function add(p) { if (parts.length < cap()) parts.push(p); }
export function popText(x, y, text, color, size) { add({ kind: 'text', x, y, vx: 0, vy: -42, life: 1, max: 1, color, size: size || 14, text, pop: 0 }); }
export function burst(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (40 + Math.random() * 140); add({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.35, max: 0.7, color, size: 1.5 + Math.random() * 2.5 }); }
}
export function sparks(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 100 + Math.random() * 160; add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.24, max: 0.24, color }); }
}
// a comic word in a starburst: `big` ones always show, small ones are skipped under calm effects
export function comic(x, y, text, color, big) { if (V.reduced && !big) return; add({ kind: 'comic', x, y, vx: 0, vy: -18, life: big ? 1.1 : 0.7, max: big ? 1.1 : 0.7, text, size: big ? 22 : 15, rot: Math.random() * 0.3 - 0.15, col: color || '#ff4d6d' }); }
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.6 : 0.4, max: big ? 0.6 : 0.4, color, big }); }
// dust puffing out sideways from under a landing crate
export function dust(x, y, w, n) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1; add({ kind: 'puff', x: x + side * (w / 2 - 4), y, vx: side * (40 + Math.random() * 70), vy: -10 - Math.random() * 25, life: 0.5, max: 0.5, size: 4 + Math.random() * 4, color: '#fff3dc' }); }
}
// wood splinters flying off a hard landing or a topple
export function splinters(x, y, color, n) { if (V.reduced) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) add({ kind: 'chip', x, y, vx: (Math.random() - 0.5) * 220, vy: -60 - Math.random() * 160, g: 600, life: 0.9, max: 0.9, color, spin: Math.random() * 6, size: 2 + Math.random() * 3 }); }
// a splash where something hits the harbour
export function splash(x, y, n) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) add({ kind: 'drop', x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 140, vy: -120 - Math.random() * 220, g: 700, life: 0.9, max: 0.9, color: i % 3 ? '#bfe9ff' : '#ffffff', size: 2 + Math.random() * 3 });
  add({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.6, max: 0.6, color: '#ffffff', big: false });
}
// streaks across the sky in a gust
export function streak(W, top, bottom, dir) { if (V.reduced) return; add({ kind: 'streak', x: dir > 0 ? -40 : W + 40, y: top + Math.random() * (bottom - top), vx: dir * (380 + Math.random() * 200), vy: 0, life: 1.4, max: 1.4, len: 30 + Math.random() * 50 }); }
export function confetti(W) { if (V.reduced) return; const C = ['#ff8fab', '#ffcf5a', '#7ae582', '#8ecae6', '#ffffff', '#c77dff']; for (let i = 0; i < 50; i++) parts.push({ kind: 'petal', x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 80 + Math.random() * 70, life: 3.2, max: 3.2, color: C[i % 6], spin: Math.random() * 6 }); }
export function clearParts() { parts.length = 0; }
// everything moves with the camera: `dy` is how far the world moved down the screen this frame
export function updateParts(dt, dy) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt + (p.kind === 'streak' || p.kind === 'petal' ? 0 : dy);
    if (p.g) p.vy += p.g * dt;
    if (p.kind === 'dot' || p.kind === 'puff') { p.vx *= 0.92; p.vy *= 0.92; }
    if (p.kind === 'chip') p.spin += dt * 10;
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
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = p.big ? 5 : 3; c.beginPath(); c.ellipse(x, p.y, 5 + (1 - a) * (p.big ? 150 : 34), (5 + (1 - a) * (p.big ? 150 : 34)) * (p.big ? 1 : 0.4), 0, 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(x, p.y, x - p.vx * 0.05, p.y - p.vy * 0.05, 2.5, p.color);
    else if (p.kind === 'puff') ell(x, p.y, p.size * (1.6 - a * 0.6), p.size * (1.6 - a * 0.6) * 0.8, p.color);
    else if (p.kind === 'chip') { c.save(); c.translate(x, p.y); c.rotate(p.spin); c.fillStyle = p.color; c.strokeStyle = OUT; c.lineWidth = 1; c.fillRect(-p.size, -p.size * 0.35, p.size * 2, p.size * 0.7); c.strokeRect(-p.size, -p.size * 0.35, p.size * 2, p.size * 0.7); c.restore(); }
    else if (p.kind === 'drop') ell(x, p.y, p.size, p.size * 1.3, p.color);
    else if (p.kind === 'streak') { c.globalAlpha = Math.min(0.5, a); line(x, p.y, x - Math.sign(p.vx) * p.len, p.y, 2, '#ffffff'); }
    else if (p.kind === 'petal') { c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
    else ell(x, p.y, p.size * a + 0.8, p.size * a + 0.8, p.color);
  }
  c.globalAlpha = 1;
}

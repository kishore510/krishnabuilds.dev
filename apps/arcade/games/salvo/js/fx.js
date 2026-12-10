// Particles, floating text, comic words, rings, splashes, smoke, bubbles,
// snow, rain and confetti.
import { V, OUT, ell, label, line, star4, hexA } from './gfx.js';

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
// rain streaks for a wet night
export function rain(W, H, wind) { if (V.reduced) return; add({ kind: 'rain', x: Math.random() * (W + 80) - 40, y: -10, vx: wind * 0.6, vy: 620 + Math.random() * 120, life: 1.4, max: 1.4 }); }
// streaks of wind across the screen (a gust)
export function windStreak(W, H, from) { if (V.reduced) return; for (let i = 0; i < 10; i++) add({ kind: 'wind', x: from ? W + Math.random() * 60 : -Math.random() * 60, y: 60 + Math.random() * (H - 120), vx: (from ? -1 : 1) * (500 + Math.random() * 300), vy: 0, life: 0.9, max: 0.9, len: 30 + Math.random() * 40 }); }
export function confetti(W) { if (V.reduced) return; const C = ['#ff6b6b', '#ffcf5a', '#7ae582', '#5ec8e8', '#ffffff', '#e98bd8']; for (let i = 0; i < 50; i++) parts.push({ kind: 'petal', x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 90 + Math.random() * 80, life: 3, max: 3, color: C[i % 6], spin: Math.random() * 6 }); }
// a column of water where a shell lands
export function splash(x, y, s) {
  const n = V.reduced ? 4 : 14;
  for (let i = 0; i < n; i++) add({ kind: 'drop', x: x + (Math.random() - 0.5) * 6 * s, y, vx: (Math.random() - 0.5) * 90 * s, vy: -(120 + Math.random() * 160) * s, life: 0.7, max: 0.7, size: (1.5 + Math.random() * 2.5) * s, g: 520 * s, floor: y + 4 });
  add({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.5, max: 0.5, color: '#ffffff', big: false });
}
// smoke from a burning hull: rises and spreads
export function smoke(x, y, s, dark) { if (V.reduced && Math.random() < 0.6) return; add({ kind: 'smoke', x: x + (Math.random() - 0.5) * 4, y, vx: 8 + Math.random() * 8, vy: -(14 + Math.random() * 16) * s, life: 1.4, max: 1.4, size: (3 + Math.random() * 3) * s, color: dark ? '60,50,60' : '120,120,130' }); }
export function bubbles(x, y, s, n) { if (V.reduced) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) add({ kind: 'bubble', x: x + (Math.random() - 0.5) * 16 * s, y: y + (Math.random() - 0.5) * 8 * s, vx: (Math.random() - 0.5) * 10, vy: -(6 + Math.random() * 14) * s, life: 0.8 + Math.random() * 0.8, max: 1.6, size: (1.2 + Math.random() * 2.2) * s }); }
export function snow(W, H) { if (V.reduced) return; add({ kind: 'snow', x: Math.random() * W, y: -6, vx: Math.random() * 16 - 8, vy: 24 + Math.random() * 26, life: (H + 20) / 30, max: 99, size: 1 + Math.random() * 2, spin: Math.random() * 6 }); }
export function clearParts() { parts.length = 0; }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'dot') { p.vx *= 0.96; p.vy *= 0.96; }
    if (p.kind === 'shard') { p.vy += 300 * dt; }
    if (p.kind === 'text') p.pop += dt;
    if (p.kind === 'drop') { p.vy += p.g * dt; if (p.y > p.floor && p.vy > 0) p.life = Math.min(p.life, 0.05); }
    if (p.kind === 'smoke') { p.size += dt * 5; p.vx *= 0.99; }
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
    else if (p.kind === 'rain') { c.globalAlpha = 0.35; line(x, p.y, x - p.vx * 0.025, p.y - p.vy * 0.025, 1.5, '#9fd8ff'); }
    else if (p.kind === 'wind') { c.globalAlpha = a * 0.55; line(x, p.y, x - Math.sign(p.vx) * p.len, p.y, 2, '#ffffff'); }
    else if (p.kind === 'drop') ell(x, p.y, p.size, p.size * 1.3, '#eaf8ff');
    else if (p.kind === 'smoke') { c.globalAlpha = a * 0.45; ell(x, p.y, p.size, p.size, `rgb(${p.color})`); }
    else if (p.kind === 'bubble') { c.globalAlpha = a * 0.8; c.strokeStyle = '#e8fbff'; c.lineWidth = 1; c.beginPath(); c.arc(x, p.y, p.size, 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'snow') { c.globalAlpha = 0.85; ell(x + Math.sin(p.life * 2 + p.spin) * 6, p.y, p.size, p.size, '#ffffff'); }
    else if (p.kind === 'petal') { c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
    else ell(x, p.y, p.size * a + 0.8, p.size * a + 0.8, p.color);
  }
  c.globalAlpha = 1;
}
export { hexA };

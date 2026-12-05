// Particles, floating text, comic words, rings, splashes, crumbs and veg on the move.
import { V, OUT, ell, label, line, star4, hexA } from './gfx.js';
import { drawVeg } from './art.js';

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
const WORDS = { pop: ['SCAT!', 'SHOO!', 'BOP!', 'OFF YOU GO!'], bonk: ['POUNCE!', 'THWACK!', 'GOTCHA!'], saved: ['SAVED!', 'MINE!', 'GOT IT BACK!'], big: ['HOORAY!', 'WHAT A HARVEST!'], munch: ['MUNCH!', 'NOM!', 'CRUNCH!'], lost: ['OH NO!', 'THIEF!'], flap: ['FLAP!', 'BOO!'] };
export function comic(x, y, kind, color) { if (V.reduced && kind !== 'big' && kind !== 'bonk') return; const w = WORDS[kind] || WORDS.pop; add({ kind: 'comic', x, y, vx: 0, vy: -22, life: 0.65, max: 0.65, text: w[Math.floor(Math.random() * w.length)], size: kind === 'big' || kind === 'bonk' ? 26 : 18, rot: Math.random() * 0.4 - 0.2, col: color || '#ff4d6d' }); }
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.6 : 0.4, max: big ? 0.6 : 0.4, color, big }); }
// leaves: torn bits that flutter down, in the band's leaf colour
export function leaves(x, y, color, n, up) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) add({ kind: 'leafp', x, y, vx: Math.random() * 160 - 80, vy: (up ? -1 : 1) * (40 + Math.random() * 120), life: 0.9 + Math.random() * 0.6, max: 1.5, color, spin: Math.random() * 6, size: 4 + Math.random() * 3 });
}
// streaks of wind across the screen (a gust)
// a veg flying home along an arc to its bed
export function vegHome(x, y, tx, ty, crop) { add({ kind: 'veg', x, y, x0: x, y0: y, tx, ty, vx: 0, vy: 0, life: 0.6, max: 0.6, crop }); }
// water droplets in a ring
export function splash(x, y, r) { const n = V.reduced ? 6 : 16; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.random() * 0.3, s = r * (2.2 + Math.random()); add({ kind: 'drop', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, life: 0.45, max: 0.45, color: '#9fe0ff', size: 2 + Math.random() * 1.5 }); } }
export function windStreak(W, H, from) { if (V.reduced) return; for (let i = 0; i < 10; i++) add({ kind: 'wind', x: from ? W + Math.random() * 60 : -Math.random() * 60, y: 60 + Math.random() * (H - 120), vx: (from ? -1 : 1) * (500 + Math.random() * 300), vy: 0, life: 0.9, max: 0.9, len: 30 + Math.random() * 40 }); }
export function confetti(W) { if (V.reduced) return; const C = ['#ff6b6b', '#ffcf5a', '#7ae582', '#5ec8e8', '#ffffff', '#e98bd8']; for (let i = 0; i < 50; i++) parts.push({ kind: 'petal', x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 90 + Math.random() * 80, life: 3, max: 3, color: C[i % 6], spin: Math.random() * 6 }); }
export function clearParts() { parts.length = 0; }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'dot') { p.vx *= 0.96; p.vy *= 0.96; }
    if (p.kind === 'shard') { p.vy += 300 * dt; }
    if (p.kind === 'leafp') { p.vx *= 0.97; p.vy += (p.vy < 50 ? 160 : -20) * dt; }
    if (p.kind === 'text') p.pop += dt;
    if (p.kind === 'drop') { p.vx *= 0.94; p.vy = p.vy * 0.94 + 40 * dt; }
    if (p.kind === 'veg') { const k = 1 - p.life / p.max; p.x = p.x0 + (p.tx - p.x0) * k; p.y = p.y0 + (p.ty - p.y0) * k - Math.sin(k * Math.PI) * 40; }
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
    else if (p.kind === 'leafp') { c.save(); c.translate(x + Math.sin(p.life * 6 + p.spin) * 6, p.y); c.rotate(p.spin + p.life * 4); ell(0, 0, p.size, p.size * 0.45, p.color, 1.2); c.restore(); }
    else if (p.kind === 'wind') { c.globalAlpha = a * 0.55; line(x, p.y, x - Math.sign(p.vx) * p.len, p.y, 2, '#ffffff'); }
    else if (p.kind === 'veg') { c.globalAlpha = 1; c.save(); c.translate(x, p.y); c.rotate(p.life * 9); drawVeg(p.crop, 10); c.restore(); }
    else if (p.kind === 'drop') { c.globalAlpha = a; ell(x, p.y, p.size, p.size, p.color); }
    else if (p.kind === 'petal') { c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
    else ell(x, p.y, p.size * a + 0.8, p.size * a + 0.8, p.color);
  }
  c.globalAlpha = 1;
}
export { hexA };

// Particles, floating text, comic words, rings, smoke, sparks, tyre marks,
// weather and confetti. Particles marked `road` are painted on the tarmac
// and scroll down with it.
import { V, OUT, ell, label, line, hexA } from './gfx.js';

export const parts = [];
const cap = () => (V.reduced ? 160 : 650);
function add(p) { if (parts.length < cap()) parts.push(p); }
export function popText(x, y, text, color, size) { add({ kind: 'text', x, y, vx: 0, vy: -50, life: 0.95, max: 0.95, color, size: size || 13, text, pop: 0 }); }
export function burst(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (50 + Math.random() * 170); add({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.35, max: 0.7, color, size: 2 + Math.random() * 3 }); }
}
export function sparks(x, y, color, n, dir) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const a = dir == null ? Math.random() * Math.PI * 2 : dir + (Math.random() - 0.5) * 1.4, s = 140 + Math.random() * 200; add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.25, max: 0.25, color }); }
}
export function shards(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) add({ kind: 'shard', x, y, vx: Math.random() * 300 - 150, vy: Math.random() * 260 - 180, life: 0.75, max: 0.75, color, spin: Math.random() * 6, size: 4 + Math.random() * 6 });
}
// a comic word in a starburst: `big` ones always show, small ones are skipped under calm effects
export function comic(x, y, text, color, big) { if (V.reduced && !big) return; add({ kind: 'comic', x, y, vx: 0, vy: -24, life: big ? 0.95 : 0.7, max: big ? 0.95 : 0.7, text, size: big ? 22 : 16, rot: Math.random() * 0.3 - 0.15, col: color || '#ff4d6d' }); }
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.6 : 0.4, max: big ? 0.6 : 0.4, color, big }); }
// exhaust and damage smoke: drifts back down the road and grows
export function puff(x, y, color, size, vy) { add({ kind: 'puff', x, y, vx: (Math.random() - 0.5) * 16, vy: vy || 60, life: 0.7, max: 0.7, color, size: size || 4 }); }
// tyre marks and splashes painted on the road
export function mark(x, y, color, w, h) { add({ kind: 'mark', road: true, x, y, vx: 0, vy: 0, life: 2.4, max: 2.4, color, w, h }); }
export function splash(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, s = 80 + Math.random() * 140; add({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, life: 0.45, max: 0.45, color, size: 2 + Math.random() * 2.5 }); }
}
// speed streaks down the screen, a slingshot's whoosh
export function streak(x, y, len, color) { add({ kind: 'streak', road: true, x, y, vx: 0, vy: 0, life: 0.45, max: 0.45, len, color }); }
// weather, spawned along the top of the screen
export function rain(W) { if (V.reduced) return; add({ kind: 'rain', x: Math.random() * (W + 40) - 20, y: -10, vx: -30, vy: 700 + Math.random() * 120, life: 1.3, max: 1.3 }); }
export function snow(W) { if (V.reduced) return; add({ kind: 'snow', x: Math.random() * W, y: -8, vx: Math.random() * 30 - 15, vy: 90 + Math.random() * 60, life: 9, max: 9, size: 1.5 + Math.random() * 2.5, ph: Math.random() * 6 }); }
export function petal(W, color) { if (V.reduced) return; add({ kind: 'petal', x: Math.random() * W, y: -8, vx: 20 + Math.random() * 30, vy: 70 + Math.random() * 50, life: 9, max: 9, color, spin: Math.random() * 6 }); }
export function dust(W, H) { if (V.reduced) return; add({ kind: 'dust', x: -10, y: Math.random() * H, vx: 160 + Math.random() * 120, vy: 20, life: 2.6, max: 2.6, size: 1.5 + Math.random() * 2 }); }
export function confetti(W) { if (V.reduced) return; const C = ['#ff6b6b', '#ffcf5a', '#7ae582', '#5ec8e8', '#ffffff', '#e98bd8']; for (let i = 0; i < 60; i++) parts.push({ kind: 'petal', x: Math.random() * W, y: -10 - Math.random() * 90, vx: Math.random() * 60 - 30, vy: 90 + Math.random() * 90, life: 3, max: 3, color: C[i % 6], spin: Math.random() * 6 }); }
export function clearParts() { parts.length = 0; }

// `roadV`: how fast the road scrolls down the screen (px/s)
export function updateParts(dt, roadV, H) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt;
    if (p.life <= 0 || p.y > H + 60) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.road) p.y += roadV * dt;
    if (p.kind === 'dot') { p.vx *= 0.95; p.vy *= 0.95; }
    if (p.kind === 'shard') p.vy += 320 * dt;
    if (p.kind === 'puff') { p.size += dt * 14; p.y += roadV * 0.35 * dt; }
    if (p.kind === 'snow') p.x += Math.sin(p.life * 2 + p.ph) * 18 * dt;
    if (p.kind === 'text') p.pop += dt;
  }
}
// marks first (under the cars), the rest on top
export function drawMarks() {
  const c = V.ctx;
  for (const p of parts) {
    if (!p.road) continue;
    const a = Math.max(0, p.life / p.max);
    if (p.kind === 'mark') { c.globalAlpha = Math.min(0.55, a); c.fillStyle = p.color; c.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h); }
    else if (p.kind === 'streak') { c.globalAlpha = a * 0.7; line(p.x, p.y, p.x, p.y - p.len, 2.5, p.color); }
  }
  c.globalAlpha = 1;
}
export function drawParts() {
  const c = V.ctx;
  for (const p of parts) {
    if (p.road) continue;
    const a = Math.max(0, p.life / p.max), x = p.x;
    c.globalAlpha = Math.min(1, a * 1.6);
    if (p.kind === 'text') { const s = p.pop < 0.08 ? 0.6 + p.pop * 5 : 1; c.save(); c.translate(x, p.y); c.scale(s, s); label(p.text, 0, 0, p.size, p.color); c.restore(); }
    else if (p.kind === 'comic') {
      c.save(); c.translate(x, p.y); c.rotate(p.rot); const s = 1 + (1 - a) * 0.25; c.scale(s, s);
      c.fillStyle = '#fff3b0'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? p.size * 1.05 : p.size * 1.6, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.5, Math.sin(an) * r * 0.8); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.62, p.col); c.restore();
    }
    else if (p.kind === 'shard') { c.save(); c.translate(x, p.y); c.rotate(p.spin + p.life * 7); c.fillStyle = p.color; c.strokeStyle = OUT; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-p.size / 2, p.size / 3); c.lineTo(0, -p.size / 2); c.lineTo(p.size / 2, p.size / 3); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = p.big ? 5 : 3; c.beginPath(); c.arc(x, p.y, 6 + (1 - a) * (p.big ? 140 : 36), 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(x, p.y, x - p.vx * 0.05, p.y - p.vy * 0.05, 2.5, p.color);
    else if (p.kind === 'puff') { c.globalAlpha = a * 0.55; ell(x, p.y, p.size, p.size, p.color); }
    else if (p.kind === 'rain') { c.globalAlpha = 0.35; line(x, p.y, x - p.vx * 0.025, p.y - p.vy * 0.025, 1.5, '#9fd8ff'); }
    else if (p.kind === 'snow') { c.globalAlpha = 0.9; ell(x, p.y, p.size, p.size, '#ffffff'); }
    else if (p.kind === 'dust') { c.globalAlpha = 0.45 * a; ell(x, p.y, p.size * 2, p.size, '#fff1d6'); }
    else if (p.kind === 'petal') { c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
    else ell(x, p.y, p.size * a + 0.8, p.size * a + 0.8, p.color);
  }
  c.globalAlpha = 1;
}
export { hexA };

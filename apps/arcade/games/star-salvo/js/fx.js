// Particles, floating text, comic hit words, rings, shards and stardust.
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
const WORDS = { pop: ['POP!', 'BLIP!', 'PLOP!'], crack: ['KRAK!', 'CRUNCH!'], zap: ['ZAP!', 'FZZT!'], big: ['KABOOM!', 'WHAM!', 'BLAMMO!'], salvo: ['SALVO!'], shield: ['BOINK!'] };
export function comic(x, y, kind, color) { if (V.reduced && kind !== 'big' && kind !== 'salvo') return; const w = WORDS[kind] || WORDS.pop; add({ kind: 'comic', x, y, vx: 0, vy: -22, life: 0.65, max: 0.65, text: w[Math.floor(Math.random() * w.length)], size: kind === 'big' || kind === 'salvo' ? 30 : 20, rot: Math.random() * 0.4 - 0.2, col: color || '#ff4d6d' }); }
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.6 : 0.4, max: big ? 0.6 : 0.4, color, big }); }
// stardust: shots turned to dust drift a moment, then rush to the ship
export function dust(x, y, target) { add({ kind: 'dust', x, y, vx: Math.random() * 60 - 30, vy: Math.random() * 60 - 30, life: 1.1, max: 1.1, target, spin: Math.random() * 6 }); }
export function confetti(W) { if (V.reduced) return; const C = ['#ff4d6d', '#ffbe0b', '#3ddc97', '#4cc9f0', '#ffffff', '#c77dff']; for (let i = 0; i < 50; i++) parts.push({ kind: 'petal', x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 90 + Math.random() * 80, life: 3, max: 3, color: C[i % 6], spin: Math.random() * 6 }); }
export function clearParts() { parts.length = 0; }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    if (p.kind === 'dust') {
      const t = p.target(); const k = 1 - p.life / p.max;
      if (k > 0.3) { const dx = t[0] - p.x, dy = t[1] - p.y, d = Math.hypot(dx, dy) || 1, v = 200 + k * 900; p.vx = (dx / d) * v; p.vy = (dy / d) * v; if (d < 12) { parts.splice(i, 1); continue; } }
      else { p.vx *= 0.92; p.vy *= 0.92; }
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'dot') { p.vx *= 0.96; p.vy *= 0.96; }
    if (p.kind === 'shard') { p.vy += 300 * dt; }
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
    else if (p.kind === 'dust') { c.globalAlpha = 1; star4(x, p.y, 5, '#fff3b0', p.spin + p.life * 8); star4(x, p.y, 2.5, '#ffffff', 0); }
    else if (p.kind === 'petal') { c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
    else ell(x, p.y, p.size * a + 0.8, p.size * a + 0.8, p.color);
  }
  c.globalAlpha = 1;
}
export { hexA };

// Particles, floating text, comic hit words, rings and the screen flash.
import { V, OUT, ell, label, line, starfruit } from './gfx.js';

export const parts = [];
// world-space unless `screen` is set
export function popText(x, y, text, color, size, screen) { parts.push({ kind: 'text', x, y, vx: 0, vy: -60, life: 0.8, max: 0.8, color, size, text, screen, pop: 0 }); }
export function burst(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (80 + Math.random() * 180); parts.push({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: 0.45 + Math.random() * 0.3, max: 0.75, color, size: 2.5 + Math.random() * 3.5 }); }
}
export function sparkle(x, y, color) {
  const n = V.reduced ? 2 : 5;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 0.3, max: 0.3, color }); }
}
export function dust(x, y, n, back) { if (V.reduced) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) parts.push({ kind: 'dust', x: x + Math.random() * 16 - 8, y: y - Math.random() * 4, vx: (back ? -60 : 0) + Math.random() * 80 - 40, vy: -15 - Math.random() * 30, life: 0.45, max: 0.45, size: 4 + Math.random() * 5 }); }
export function leaves(x, y, colors, n) { if (V.reduced) n = 2; for (let i = 0; i < (n || 6); i++) parts.push({ kind: 'leaf', x, y, vx: Math.random() * 160 - 80, vy: -120 - Math.random() * 100, life: 1.2, max: 1.2, color: colors[i % colors.length], spin: Math.random() * 6 }); }
export function chips(x, y, color, n) { if (V.reduced) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) parts.push({ kind: 'chip', x, y, vx: Math.random() * 300 - 80, vy: -150 - Math.random() * 200, life: 0.8, max: 0.8, color, spin: Math.random() * 6, size: 4 + Math.random() * 6 }); }
const WORDS = { hit: ['BONK', 'OOF', 'THWACK', 'KLONK'], smash: ['SMASH', 'KRAK', 'BOOM', 'POW'], fall: ['WHOOPS', 'SPLOOSH'] };
export function comic(x, y, kind) { const w = WORDS[kind] || WORDS.hit; parts.push({ kind: 'comic', x, y, vx: 0, vy: -30, life: 0.65, max: 0.65, text: w[Math.floor(Math.random() * w.length)], size: 24, rot: Math.random() * 0.4 - 0.2, col: kind === 'smash' ? '#ff9f1c' : '#ff4d6d' }); }
export function ring(x, y, color, screen) { parts.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.4, max: 0.4, color, screen }); }
export function flyFruit(x, y, tx, ty) { parts.push({ kind: 'fly', screen: true, x, y, sx: x, sy: y, tx, ty, vx: 0, vy: 0, life: 0.45, max: 0.45 }); }
export function confetti(W) { if (V.reduced) return; const C = ['#ff4d6d', '#ffbe0b', '#3ddc97', '#4cc9f0', '#ffffff', '#c77dff']; for (let i = 0; i < 40; i++) parts.push({ kind: 'petal', screen: true, x: Math.random() * W, y: -10 - Math.random() * 60, vx: Math.random() * 60 - 30, vy: 110 + Math.random() * 90, life: 2.6, max: 2.6, color: C[i % 6], spin: Math.random() * 6 }); }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    if (p.kind === 'fly') { const k = 1 - p.life / p.max, e = k * k; p.x = p.sx + (p.tx - p.sx) * e; p.y = p.sy + (p.ty - p.sy) * e - Math.sin(k * Math.PI) * 40; continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'dot' || p.kind === 'chip') p.vy += 700 * dt;
    if (p.kind === 'leaf') { p.vy = Math.min(p.vy + 260 * dt, 60); p.vx *= 0.98; }
    if (p.kind === 'text') p.pop += dt;
  }
}
export function drawParts(cam, screen) {
  const c = V.ctx;
  for (const p of parts) {
    if (!!p.screen !== !!screen) continue;
    const a = Math.max(0, p.life / p.max), x = p.x - (screen ? 0 : cam);
    c.globalAlpha = Math.min(1, a * 1.6);
    if (p.kind === 'text') { const s = p.pop < 0.08 ? 0.6 + p.pop * 5 : 1; c.save(); c.translate(x, p.y); c.scale(s, s); label(p.text, 0, 0, p.size, p.color); c.restore(); }
    else if (p.kind === 'comic') {
      c.save(); c.translate(x, p.y); c.rotate(p.rot); const s = 1 + (1 - a) * 0.3; c.scale(s, s);
      c.fillStyle = '#fff3b0'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? p.size * 1.1 : p.size * 1.7, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.5, Math.sin(an) * r * 0.85); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.62, p.col); c.restore();
    }
    else if (p.kind === 'dust') ell(x, p.y, p.size * (1.6 - a), p.size * (1.6 - a) * 0.7, 'rgba(255,244,220,.45)');
    else if (p.kind === 'leaf') { c.save(); c.translate(x + Math.sin(p.life * 5) * 6, p.y); c.rotate(Math.sin(p.life * 4 + p.spin) * 1.2); ell(0, 0, 3, 7, p.color, 1.5); c.restore(); }
    else if (p.kind === 'chip') { c.save(); c.translate(x, p.y); c.rotate(p.spin + p.life * 8); c.fillStyle = p.color; c.strokeStyle = OUT; c.lineWidth = 2; c.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); c.strokeRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); c.restore(); }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = 3; c.beginPath(); c.arc(x, p.y, 8 + (1 - a) * 36, 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(x, p.y, x - p.vx * 0.05, p.y - p.vy * 0.05, 3, p.color);
    else if (p.kind === 'fly') { c.globalAlpha = 1; starfruit(p.x, p.y, 9, p.life * 10); }
    else if (p.kind === 'petal') { c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
    else ell(x, p.y, p.size * a + 1, p.size * a + 1, p.color);
  }
  c.globalAlpha = 1;
}

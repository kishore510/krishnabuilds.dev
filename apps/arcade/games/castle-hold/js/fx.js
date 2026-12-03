// Particles, floating text, comic hit words, smoke, stone chips, rings and
// confetti. Positions are world units (drawn inside the world transform)
// unless `screen` is set. Calm effects (V.reduced) cuts most of them.
import { V, OUT, ell, label, line, coin, poly } from './gfx.js';

export const parts = [];
export function popText(x, y, text, color, size, screen) { parts.push({ kind: 'text', x, y, vx: 0, vy: -46, life: 0.9, max: 0.9, color, size: size || 16, text, screen, pop: 0 }); }
export function burst(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (60 + Math.random() * 160); parts.push({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.4 + Math.random() * 0.35, max: 0.75, color, size: 2 + Math.random() * 3 }); }
}
export function sparks(x, y, color, n) {
  n = V.reduced ? 2 : n || 6;
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, s = 140 + Math.random() * 140; parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.25, max: 0.25, color: color || '#ffe066' }); }
}
export function smoke(x, y, n, big) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) parts.push({ kind: 'smoke', x: x + Math.random() * 16 - 8, y: y + Math.random() * 8 - 4, vx: Math.random() * 30 - 15, vy: -20 - Math.random() * 30, life: 0.8 + Math.random() * 0.6, max: 1.4, size: (big ? 10 : 5) + Math.random() * (big ? 10 : 5) });
}
export function chips(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) parts.push({ kind: 'chip', x, y, vx: Math.random() * 200 - 60, vy: -80 - Math.random() * 180, life: 0.9, max: 0.9, color, spin: Math.random() * 6, size: 4 + Math.random() * 6 });
}
export function oilSplash(x0, x1, y) {
  const n = V.reduced ? 8 : 30;
  for (let i = 0; i < n; i++) parts.push({ kind: 'oil', x: x0 + Math.random() * (x1 - x0), y: y - 160 - Math.random() * 40, vx: Math.random() * 20 - 10, vy: 120 + Math.random() * 80, life: 1, max: 1, size: 3 + Math.random() * 4, floor: y });
}
export function arrowRain(x, r, delay) {
  const n = V.reduced ? 8 : 26;
  for (let i = 0; i < n; i++) { const tx = x + (Math.random() * 2 - 1) * r; parts.push({ kind: 'rain', x: tx - 120, y: -40 - Math.random() * 60, tx, ty: 372 + Math.random() * 10, life: delay + 0.25, max: delay + 0.25, t0: delay * (0.75 + Math.random() * 0.25) }); }
}
const WORDS = { blast: ['BOOM', 'KA-BOOM', 'THOOM'], ram: ['CRACK', 'KRAK', 'THUD'], shove: ['SHOVED!', 'HEAVE!', 'OFF!'], brace: ['BRACED!', 'HOLD!'], oil: ['SCALDED!', 'HISSS'], volley: ['VOLLEY!'], over: ['OVER!', 'BREACH!'], kill: ['POW', 'WHACK', 'BONK'], smash: ['SMASH!', 'KRUNCH'] };
export function comic(x, y, kind, screen) {
  const w = WORDS[kind] || WORDS.kill;
  parts.push({ kind: 'comic', x, y, vx: 0, vy: -24, life: 0.75, max: 0.75, text: w[Math.floor(Math.random() * w.length)], size: kind === 'volley' || kind === 'shove' ? 26 : 22, rot: Math.random() * 0.4 - 0.2, screen,
    col: kind === 'shove' || kind === 'brace' ? '#1fa3a0' : kind === 'oil' ? '#ff9f1c' : kind === 'volley' ? '#2e86de' : '#ff4d6d' });
}
export function ring(x, y, color, big) { parts.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.45, max: 0.45, color, big }); }
export function flyCoin(x, y, tx, ty) { if (parts.filter((p) => p.kind === 'fly').length > 14) return; parts.push({ kind: 'fly', screen: true, x, y, sx: x, sy: y, tx, ty, vx: 0, vy: 0, life: 0.6, max: 0.6 }); }
export function confetti(W) { if (V.reduced) return; const C = ['#ff4d6d', '#ffbe0b', '#1fa3a0', '#2e86de', '#ffffff', '#c77dff']; for (let i = 0; i < 50; i++) parts.push({ kind: 'petal', screen: true, x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 80 + Math.random() * 70, life: 3, max: 3, color: C[i % 6], spin: Math.random() * 6 }); }
export function clearParts() { parts.length = 0; }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    if (p.kind === 'fly') { const k = 1 - p.life / p.max, e = k * k; p.x = p.sx + (p.tx - p.sx) * e; p.y = p.sy + (p.ty - p.sy) * e - Math.sin(k * Math.PI) * 50; continue; }
    if (p.kind === 'rain') continue;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'dot') { p.vy += 380 * dt; p.vx *= 0.97; }
    if (p.kind === 'chip') { p.vy += 520 * dt; p.vx *= 0.98; if (p.y > 378) { p.y = 378; p.vy *= -0.35; p.vx *= 0.6; } }
    if (p.kind === 'smoke') { p.vx *= 0.96; p.size += dt * 10; }
    if (p.kind === 'oil') { p.vy += 300 * dt; if (p.y > p.floor) { p.y = p.floor; p.vy = 0; p.vx = 0; } }
    if (p.kind === 'text') p.pop += dt;
  }
}
export function drawParts(screen) {
  const c = V.ctx;
  for (const p of parts) {
    if (!!p.screen !== !!screen) continue;
    const a = Math.max(0, p.life / p.max);
    c.globalAlpha = Math.min(1, a * 1.6);
    if (p.kind === 'text') { const s = p.pop < 0.08 ? 0.6 + p.pop * 5 : 1; c.save(); c.translate(p.x, p.y); c.scale(s, s); label(p.text, 0, 0, p.size, p.color); c.restore(); }
    else if (p.kind === 'comic') {
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); const s = 1 + (1 - a) * 0.3; c.scale(s, s);
      c.fillStyle = '#fff3b0'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? p.size * 1.1 : p.size * 1.7, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.6, Math.sin(an) * r * 0.85); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.6, p.col); c.restore();
    }
    else if (p.kind === 'smoke') { c.globalAlpha = a * 0.55; ell(p.x, p.y, p.size, p.size * 0.85, '#d8d0e0'); }
    else if (p.kind === 'chip') { c.save(); c.translate(p.x, p.y); c.rotate(p.spin + p.life * 6); poly([-p.size / 2, p.size / 3, 0, -p.size / 2, p.size / 2, p.size / 3], p.color, 1.6); c.restore(); }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, 8 + (1 - a) * (p.big ? 80 : 36), 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(p.x, p.y, p.x - p.vx * 0.05, p.y - p.vy * 0.05, 2.6, p.color);
    else if (p.kind === 'fly') { c.globalAlpha = 1; coin(p.x, p.y, 7); }
    else if (p.kind === 'oil') { c.globalAlpha = Math.min(1, a * 2); ell(p.x, p.y, p.size, p.size * (p.vy ? 1.4 : 0.5), '#c97a2a'); ell(p.x - 1, p.y - 1, p.size * 0.4, p.size * 0.4, '#ffd166'); }
    else if (p.kind === 'rain') {
      const k = Math.min(1, Math.max(0, (p.max - p.life) / p.t0));
      if (k < 1) { const x = p.x + (p.tx - p.x) * k, y = p.y + (p.ty - p.y) * k; c.globalAlpha = 1; line(x - 9, y - 9, x, y, 2.2, OUT); line(x - 9, y - 9, x, y, 1.2, '#fff7e8'); }
      else { c.globalAlpha = Math.min(1, p.life * 4); line(p.tx - 5, p.ty - 7, p.tx, p.ty, 2, '#5a3a1a'); }
    }
    else if (p.kind === 'petal') { c.save(); c.translate(p.x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
    else ell(p.x, p.y, p.size * a + 1, p.size * a + 1, p.color);
  }
  c.globalAlpha = 1;
}

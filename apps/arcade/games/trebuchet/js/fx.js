// Particles, floating numbers, comic hit words, dust, rubble, fire, smoke,
// weather and screen shake.
import { V, OUT, ell, label, line, hexA } from './gfx.js';

export const parts = [];
export const shake = { t: 0, amp: 0 };
const cap = () => (V.reduced ? 160 : 600);
function add(p) { if (parts.length < cap()) parts.push(p); }

export function quake(amp, t) { if (V.reduced) return; shake.amp = Math.max(shake.amp, amp); shake.t = Math.max(shake.t, t || 0.3); }
export function popText(x, y, text, color, size) { add({ kind: 'text', x, y, vx: 0, vy: -38, life: 1, max: 1, color, size: size || 14, text, pop: 0 }); }
export function burst(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (40 + Math.random() * 120); add({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, g: 260, life: 0.35 + Math.random() * 0.35, max: 0.7, color, size: 1.5 + Math.random() * 2.5 }); }
}
export function dust(x, y, n, color) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 20 + Math.random() * 50; add({ kind: 'puff', x: x + Math.cos(a) * 6, y: y + Math.sin(a) * 3, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.4 - 12, life: 0.6 + Math.random() * 0.4, max: 1, color: color || '#e8dcc6', size: 5 + Math.random() * 6 }); }
}
export function rubble(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) add({ kind: 'chunk', x, y, vx: Math.random() * 180 - 90, vy: -60 - Math.random() * 160, g: 520, life: 0.8, max: 0.8, color, spin: Math.random() * 6, size: 3 + Math.random() * 5, floor: y + 8 + Math.random() * 10 });
}
export function splash(x, y) {
  for (let i = 0; i < (V.reduced ? 5 : 14); i++) add({ kind: 'dot', x, y, vx: Math.random() * 120 - 60, vy: -80 - Math.random() * 120, g: 420, life: 0.6, max: 0.6, color: i % 2 ? '#bfe9ff' : '#ffffff', size: 2 + Math.random() * 2 });
  ring(x, y, '#ffffff');
}
export function sparks(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 90 + Math.random() * 120; add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.22, max: 0.22, color }); }
}
export function flames(x, y) { if (Math.random() < (V.reduced ? 0.3 : 1)) add({ kind: 'flame', x: x + Math.random() * 20 - 10, y: y + Math.random() * 8, vx: Math.random() * 10 - 5, vy: -30 - Math.random() * 25, life: 0.5, max: 0.5, size: 4 + Math.random() * 4 }); }
export function smoke(x, y) { add({ kind: 'puff', x, y, vx: Math.random() * 10 - 5, vy: -18, life: 1.2, max: 1.2, color: '#5a4a52', size: 5 + Math.random() * 4 }); }
const WORDS = { hit: ['THWACK!', 'BONK!', 'WHAM!'], crack: ['CRUNCH!', 'KRAK!'], big: ['KA-BOOM!', 'CRASH!', 'BOOM!'], block: ['CLANG!'], miss: ['MISS'], spoil: ['SPOILED!'], drown: ['SPLOOSH!'], shove: ['SHOVE!', 'HUP!'] };
export function comic(x, y, kind, color) {
  if (V.reduced && kind !== 'big') return;
  const w = WORDS[kind] || WORDS.hit;
  add({ kind: 'comic', x, y, vx: 0, vy: -20, life: 0.75, max: 0.75, text: w[Math.floor(Math.random() * w.length)], size: kind === 'big' ? 24 : 16, rot: Math.random() * 0.4 - 0.2, col: color || '#ff4d6d' });
}
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.6 : 0.4, max: big ? 0.6 : 0.4, color, big }); }
export function confetti(W) { if (V.reduced) return; const C = ['#ff4d6d', '#ffbe0b', '#3ddc97', '#4cc9f0', '#ffffff', '#c77dff']; for (let i = 0; i < 60; i++) parts.push({ kind: 'petal', x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 80 + Math.random() * 80, life: 3.2, max: 3.2, color: C[i % 6], spin: Math.random() * 6 }); }
export function clearParts() { parts.length = 0; }

export function updateParts(dt) {
  if (shake.t > 0) { shake.t -= dt; if (shake.t <= 0) shake.amp = 0; }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.g) p.vy += p.g * dt;
    if (p.kind === 'chunk' && p.y > p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; }
    if (p.kind === 'dot') p.vx *= 0.97;
    if (p.kind === 'puff') { p.vx *= 0.95; p.vy *= 0.97; }
    if (p.kind === 'text') p.pop += dt;
  }
}
export function shakeOffset() { if (shake.t <= 0) return [0, 0]; const a = shake.amp * Math.min(1, shake.t / 0.2); return [(Math.random() * 2 - 1) * a, (Math.random() * 2 - 1) * a]; }

export function drawParts() {
  const c = V.ctx;
  for (const p of parts) {
    const a = Math.max(0, p.life / p.max), x = p.x;
    c.globalAlpha = Math.min(1, a * 1.6);
    if (p.kind === 'text') { const s = p.pop < 0.08 ? 0.6 + p.pop * 5 : 1; c.save(); c.translate(x, p.y); c.scale(s, s); label(p.text, 0, 0, p.size, p.color); c.restore(); }
    else if (p.kind === 'comic') {
      c.save(); c.translate(x, p.y); c.rotate(p.rot); const s = 1 + (1 - a) * 0.2; c.scale(s, s);
      c.fillStyle = '#fff3b0'; c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? p.size * 1.0 : p.size * 1.5, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.5, Math.sin(an) * r * 0.8); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.62, p.col); c.restore();
    }
    else if (p.kind === 'chunk') { c.save(); c.translate(x, p.y); c.rotate(p.spin + p.life * 8); c.fillStyle = p.color; c.strokeStyle = OUT; c.lineWidth = 1.5; c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size); c.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size); c.restore(); }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = p.big ? 4 : 2.5; c.beginPath(); c.ellipse(x, p.y, 4 + (1 - a) * (p.big ? 60 : 24), (4 + (1 - a) * (p.big ? 60 : 24)) * 0.6, 0, 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(x, p.y, x - p.vx * 0.05, p.y - p.vy * 0.05, 2, p.color);
    else if (p.kind === 'puff') { c.globalAlpha = a * 0.7; ell(x, p.y, p.size * (1.6 - a * 0.6), p.size * (1.6 - a * 0.6) * 0.8, p.color); }
    else if (p.kind === 'flame') { const s = p.size * a; ell(x, p.y, s, s * 1.4, a > 0.5 ? '#ffd166' : '#ff6b3d'); }
    else if (p.kind === 'petal') { c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
    else ell(x, p.y, p.size * a + 0.6, p.size * a + 0.6, p.color);
  }
  c.globalAlpha = 1;
}

// ---------- weather, per region ----------
const wx = [];
export function weather(kind, dt, W, H) {
  if (!kind || V.reduced) { wx.length = 0; return; }
  const want = { petals: 14, leaves: 16, mist: 6, gulls: 3, snow: 40, embers: 26 }[kind] || 0;
  while (wx.length < want) wx.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random(), k: kind, ph: Math.random() * 6 });
  if (wx.length > want) wx.length = want;
  const c = V.ctx;
  for (const p of wx) {
    p.ph += dt;
    if (kind === 'snow') { p.y += (20 + p.s * 30) * dt; p.x += Math.sin(p.ph) * 10 * dt; }
    else if (kind === 'embers') { p.y -= (18 + p.s * 30) * dt; p.x += Math.sin(p.ph * 2) * 14 * dt; }
    else if (kind === 'mist') { p.x += (6 + p.s * 6) * dt; }
    else if (kind === 'gulls') { p.x += (24 + p.s * 10) * dt; }
    else { p.y += (16 + p.s * 18) * dt; p.x += (14 + Math.sin(p.ph) * 18) * dt; }
    if (p.y > H + 10) { p.y = -10; p.x = Math.random() * W; }
    if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
    if (p.x > W + 40) { p.x = -40; p.y = Math.random() * H; }
    if (kind === 'snow') ell(p.x, p.y, 1.5 + p.s * 1.5, 1.5 + p.s * 1.5, 'rgba(255,255,255,0.85)');
    else if (kind === 'embers') { c.globalAlpha = 0.5 + 0.5 * Math.sin(p.ph * 5); ell(p.x, p.y, 1.6, 1.6, '#ffb347'); c.globalAlpha = 1; }
    else if (kind === 'mist') { c.globalAlpha = 0.12; ell(p.x, p.y, 60, 14, '#ffffff'); c.globalAlpha = 1; }
    else if (kind === 'gulls') { c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.6; const f = Math.sin(p.ph * 6) * 3; c.beginPath(); c.moveTo(p.x - 6, p.y - f); c.quadraticCurveTo(p.x - 3, p.y - 3, p.x, p.y); c.quadraticCurveTo(p.x + 3, p.y - 3, p.x + 6, p.y - f); c.stroke(); }
    else { c.save(); c.translate(p.x, p.y); c.rotate(p.ph * 2); c.fillStyle = kind === 'leaves' ? (p.s > 0.5 ? '#e07a2f' : '#c9452b') : (p.s > 0.5 ? '#ffd6e8' : '#ffffff'); c.globalAlpha = 0.85; c.fillRect(-3, -1.6, 6, 3.2); c.restore(); c.globalAlpha = 1; }
  }
}
export { hexA };

// Particles, floating text, comic hit words and the beat-edge glow.
import { V, OUT, ell, label, hexA, line } from './gfx.js';

export const parts = [];
// world-space unless `screen` is set
export function popText(x, y, text, color, size, screen) { parts.push({ kind: 'text', x, y, vx: 0, vy: -50, life: 0.9, max: 0.9, color, size, text, screen, pop: 0 }); }
export function burst(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (80 + Math.random() * 180); parts.push({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: 0.5 + Math.random() * 0.3, max: 0.8, color, size: 3 + Math.random() * 4 }); }
}
export function dust(x, y, n) { for (let i = 0; i < n; i++) parts.push({ kind: 'dust', x: x + Math.random() * 16 - 8, y, vx: -20 - Math.random() * 40, vy: -10 - Math.random() * 20, life: 0.5, max: 0.5, size: 4 + Math.random() * 4 }); }
export function feathers(x, y, colors) { for (let i = 0; i < 6; i++) parts.push({ kind: 'feather', x, y, vx: Math.random() * 120 - 60, vy: -100 - Math.random() * 80, life: 1.4, max: 1.4, color: colors[i % colors.length], spin: Math.random() * 6 }); }
const WORDS = ['THWACK', 'BONK', 'CRACK', 'WHAM', 'KA-THUD', 'SMASH'];
export function comic(x, y, big) { parts.push({ kind: 'comic', x, y, vx: 0, vy: -20, life: 0.6, max: 0.6, text: WORDS[Math.floor(Math.random() * WORDS.length)], size: big ? 30 : 22, rot: Math.random() * 0.4 - 0.2 }); }
export function ring(x, y, color) { parts.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.4, max: 0.4, color }); }
export function confetti(W) { const C = ['#ff4d6d', '#ffbe0b', '#3ddc97', '#4cc9f0', '#ffffff', '#c77dff']; for (let i = 0; i < 8; i++) parts.push({ kind: 'petal', screen: true, x: Math.random() * W, y: -10, vx: Math.random() * 60 - 30, vy: 110 + Math.random() * 90, life: 2.6, max: 2.6, color: C[i % 6], spin: Math.random() * 6 }); }
export function thorns(fx) { for (let i = 0; i < 16; i++) parts.push({ kind: 'thorn', x: fx - 240 + Math.random() * 280, y: 80 - Math.random() * 120, vx: 0, vy: 1000, life: 0.45, max: 0.45, color: '#b5179e' }); }
export function boulders(fx) { for (let i = 0; i < 5; i++) parts.push({ kind: 'boulder', x: fx + 80 + i * 40, y: 100 + i * 10, vx: -520 - Math.random() * 120, vy: 0, life: 1.1, max: 1.1, size: 14 + Math.random() * 10, spin: 0 }); }
export function bolt(x) { parts.push({ kind: 'bolt', x, y: 0, vx: 0, vy: 0, life: 0.25, max: 0.25 }); }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'dot') p.vy += 500 * dt;
    if (p.kind === 'feather') { p.vy = Math.min(p.vy + 200 * dt, 40); p.vx *= 0.98; }
    if (p.kind === 'boulder') { p.vy += 900 * dt; if (p.y > 362 - p.size) { p.y = 362 - p.size; p.vy *= -0.45; } p.spin -= dt * 10; }
    if (p.kind === 'text') p.pop += dt;
  }
}
export function drawParts(cam, screen) {
  const c = V.ctx;
  for (const p of parts) {
    if (!!p.screen !== !!screen) continue;
    const a = Math.max(0, p.life / p.max), x = p.x - (screen ? 0 : cam);
    c.globalAlpha = Math.min(1, a * 1.5);
    if (p.kind === 'text') { const s = p.pop < 0.08 ? 0.6 + p.pop * 6 : 1; c.save(); c.translate(x, p.y); c.scale(s, s); label(p.text, 0, 0, p.size, p.color); c.restore(); }
    else if (p.kind === 'comic') {
      c.save(); c.translate(x, p.y); c.rotate(p.rot); const s = 1 + (1 - a) * 0.3; c.scale(s, s);
      c.fillStyle = '#fff3b0'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? p.size * 1.1 : p.size * 1.7, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.4, Math.sin(an) * r * 0.8); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.6, '#ff4d6d'); c.restore();
    }
    else if (p.kind === 'dust') ell(x, p.y, p.size * (1.5 - a), p.size * (1.5 - a) * 0.7, 'rgba(255,240,220,.35)');
    else if (p.kind === 'feather') { c.save(); c.translate(x + Math.sin(p.life * 5) * 6, p.y); c.rotate(Math.sin(p.life * 4 + p.spin) * 0.8); ell(0, 0, 2.5, 7, p.color, 1.5); c.restore(); }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = 3; c.beginPath(); c.arc(x, p.y, 10 + (1 - a) * 40, 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'petal') { c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
    else if (p.kind === 'thorn') { c.fillStyle = p.color; c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 4, p.y - 14); c.lineTo(x, p.y + 6); c.lineTo(x + 4, p.y - 14); c.closePath(); c.fill(); c.stroke(); }
    else if (p.kind === 'boulder') { c.save(); c.translate(x, p.y); c.rotate(p.spin); ell(0, 0, p.size, p.size * 0.9, '#7a6fd1', 3); line(-p.size * 0.4, -2, p.size * 0.3, 4, 2, OUT); c.restore(); }
    else if (p.kind === 'bolt') { c.globalAlpha = a; c.strokeStyle = '#fff3b0'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 60); for (let k = 1; k <= 6; k++) c.lineTo(x + (k % 2 ? 14 : -10), 60 + k * 50); c.stroke(); }
    else ell(x, p.y, p.size * a + 1, p.size * a + 1, p.color);
  }
  c.globalAlpha = 1;
}
export function edgePulse(pulse, color) {
  const c = V.ctx, W = V.W, H = 450, a = 0.6 * pulse, E = 28;
  if (a < 0.02) return;
  const edge = (x0, y0, x1, y1, rx, ry, rw, rh) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, hexA(color, a)); g.addColorStop(1, hexA(color, 0)); c.fillStyle = g; c.fillRect(rx, ry, rw, rh); };
  edge(0, 0, 0, E, 0, 0, W, E); edge(0, H, 0, H - E, 0, H - E, W, E); edge(0, 0, E, 0, 0, 0, E, H); edge(W, 0, W - E, 0, W - E, 0, E, H);
}

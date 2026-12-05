// Particles: spray, wake foam, floating words, comic bump words, rings and
// confetti. World-space unless `screen` is set.
import { V, OUT, ell, label, line } from './gfx.js';

export const parts = [];
export function popText(x, y, text, color, size, screen) { parts.push({ kind: 'text', x, y, vx: 0, vy: -40, life: 1.1, max: 1.1, color, size: size || 18, text, screen, pop: 0 }); }
export function spray(x, y, n, vx, vy) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) parts.push({ kind: 'drop', x: x + Math.random() * 8 - 4, y, z: 2, vx: (vx || 0) + Math.random() * 50 - 25, vy: (vy || 0) + Math.random() * 30 - 15, vz: 40 + Math.random() * 60, life: 0.6, max: 0.6, size: 1.5 + Math.random() * 2 });
}
// wake foam: a puff left on the water that spreads and fades
export function foam(x, y, size, life) { parts.push({ kind: 'foam', x, y, vx: 0, vy: 0, life: life || 1.6, max: life || 1.6, size: size || 3 }); }
export function ring(x, y, color, big, screen) { parts.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.6, max: 0.6, color, big, screen }); }
export function sparkle(x, y, color) { const n = V.reduced ? 3 : 10; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 0.35, max: 0.35, color }); } }
const WORDS = { bump: ['BONK', 'THUD', 'OOF'], ground: ['SCRAPE', 'CRUNCH', 'GRIND'], mark: ['TONK', 'BOING'] };
export function comic(x, y, kind) { const w = WORDS[kind] || WORDS.bump; parts.push({ kind: 'comic', x, y, vx: 0, vy: -24, life: 0.8, max: 0.8, text: w[Math.floor(Math.random() * w.length)], size: 20, rot: Math.random() * 0.4 - 0.2, col: kind === 'ground' ? '#ff9f1c' : '#ff4d6d' }); }
export function confetti(W, H) { if (V.reduced) return; const C = ['#ff4d6d', '#ffbe0b', '#3ddc97', '#4cc9f0', '#ffffff', '#c77dff']; for (let i = 0; i < 60; i++) parts.push({ kind: 'petal', screen: true, x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 70 + Math.random() * 70, life: 3.5, max: 3.5, color: C[i % 6], spin: Math.random() * 6 }); }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'drop') { p.z += p.vz * dt; p.vz -= 260 * dt; if (p.z < 0) p.life = 0; }
    if (p.kind === 'text') p.pop += dt;
  }
}
// `under`: only foam (drawn below the boats); otherwise everything else
export function drawParts(screen, under) {
  const c = V.ctx;
  for (const p of parts) {
    if (!!p.screen !== !!screen) continue;
    if (!screen && (p.kind === 'foam') !== !!under) continue;
    const a = Math.max(0, p.life / p.max);
    c.globalAlpha = Math.min(1, a * 1.6);
    if (p.kind === 'foam') { c.globalAlpha = a * 0.7; const s = p.size * (1 + (1 - a) * 1.8); ell(p.x, p.y, s, s * 0.7, '#ffffff'); }
    else if (p.kind === 'drop') ell(p.x, p.y - p.z, p.size, p.size, '#ffffff');
    else if (p.kind === 'text') { const s = p.pop < 0.1 ? 0.6 + p.pop * 4 : 1; c.save(); c.translate(p.x, p.y); c.scale(s, s); label(p.text, 0, 0, p.size, p.color); c.restore(); }
    else if (p.kind === 'comic') {
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); const s = 1 + (1 - a) * 0.3; c.scale(s, s);
      c.fillStyle = '#fff3b0'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? p.size * 1.1 : p.size * 1.7, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.5, Math.sin(an) * r * 0.85); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.62, p.col); c.restore();
    }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, 10 + (1 - a) * (p.big ? 90 : 40), 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(p.x, p.y, p.x - p.vx * 0.05, p.y - p.vy * 0.05, 3, p.color);
    else if (p.kind === 'petal') { c.save(); c.translate(p.x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
  }
  c.globalAlpha = 1;
}

// Particles: glints when a tile lights, sparks, comic words in a starburst,
// rings, and paper slips (programme tickets) when a slide is solved.
import { V, OUT, ell, label, line } from './gfx.js';

export const parts = [];
const cap = () => (V.reduced ? 120 : 500);
function add(p) { if (parts.length < cap()) parts.push(p); }
export function popText(x, y, text, color, size) { add({ kind: 'text', x, y, vx: 0, vy: -40, life: 0.9, max: 0.9, color, size: size || 13, text, pop: 0 }); }
// paint flicked off a freshly painted country
export function spatter(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 150; add({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.3, max: 0.6, color, size: 1.5 + Math.random() * 3 }); }
}
export function sparks(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 120 + Math.random() * 140; add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.22, max: 0.22, color }); }
}
// a comic word in a starburst: big ones always show, small ones are skipped under calm effects
export function comic(x, y, text, color, big) { if (V.reduced && !big) return; add({ kind: 'comic', x, y, vx: 0, vy: -18, life: big ? 1.3 : 0.7, max: big ? 1.3 : 0.7, text, size: big ? 24 : 16, rot: Math.random() * 0.3 - 0.15, col: color || '#f26b38', pop: 0 }); }
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.6 : 0.4, max: big ? 0.6 : 0.4, color, big }); }
// postcards fluttering down
export function slips(W, colors) {
  if (V.reduced) return;
  for (let i = 0; i < 46; i++) parts.push({ kind: 'slip', x: Math.random() * W, y: -10 - Math.random() * 90, vx: Math.random() * 60 - 30, vy: 80 + Math.random() * 80, life: 3.2, max: 3.2, color: colors[i % colors.length], spin: Math.random() * 6 });
}
export function clearParts() { parts.length = 0; }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'dot') { p.vx *= 0.94; p.vy *= 0.94; }
    if (p.kind === 'text' || p.kind === 'comic') p.pop += dt;
  }
}
export function drawParts() {
  const c = V.ctx;
  for (const p of parts) {
    const a = Math.max(0, p.life / p.max), x = p.x;
    c.globalAlpha = Math.min(1, a * 1.6);
    if (p.kind === 'text') { const s = p.pop < 0.08 ? 0.6 + p.pop * 5 : 1; c.save(); c.translate(x, p.y); c.scale(s, s); label(p.text, 0, 0, p.size, p.color); c.restore(); }
    else if (p.kind === 'comic') {
      c.save(); c.translate(x, p.y); c.rotate(p.rot); const s = (p.pop < 0.12 ? 0.4 + p.pop * 5 : 1) * (1 + (1 - a) * 0.15); c.scale(s, s);
      c.fillStyle = '#fff3b0'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i < 18; i++) { const r = i % 2 ? p.size * 1.05 : p.size * 1.55, an = (i / 18) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.7, Math.sin(an) * r * 0.82); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.62, p.col); c.restore();
    }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = p.big ? 5 : 3; c.beginPath(); c.arc(x, p.y, 6 + (1 - a) * (p.big ? 150 : 34), 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(x, p.y, x - p.vx * 0.05, p.y - p.vy * 0.05, 2.5, p.color);
    else if (p.kind === 'slip') {
      c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 12, p.y); c.rotate(Math.sin(p.life * 3 + p.spin) * 0.8);
      c.fillStyle = p.color; c.fillRect(-6, -4, 12, 8); c.strokeStyle = 'rgba(42,15,44,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-4, -1); c.lineTo(4, -1); c.moveTo(-4, 2); c.lineTo(2, 2); c.stroke(); c.restore();
    }
    else ell(x, p.y, p.size * a + 0.8, p.size * a + 0.8, p.color);
  }
  c.globalAlpha = 1;
}

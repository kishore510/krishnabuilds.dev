// Particles (Comet Watch's, retuned for the town): sparks off a lit lamp,
// comic words in a starburst, rings, floating text, moths round the lamps,
// and paper lanterns rising over the roofs when a neighbourhood is lit.
import { V, OUT, ell, label, line, star4, roundRect } from './gfx.js';

export const parts = [];
const cap = () => (V.reduced ? 120 : 500);
function add(p) { if (parts.length < cap()) parts.push(p); }
export function popText(x, y, text, color, size) { add({ kind: 'text', x, y, vx: 0, vy: -40, life: 0.9, max: 0.9, color, size: size || 13, text, pop: 0 }); }
export function sparks(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 140; add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.25, max: 0.25, color }); }
}
// soft dots drifting up, like dust in lamplight
export function motes(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) add({ kind: 'dot', x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 40, life: 0.6 + Math.random() * 0.5, max: 1.1, color, size: 1.5 + Math.random() * 2 });
}
export function comic(x, y, text, color, big) { if (V.reduced && !big) return; x = Math.max(70, Math.min(V.W - 70, x)); y = Math.max(70, y); add({ kind: 'comic', x, y, vx: 0, vy: -18, life: big ? 1.5 : 0.8, max: big ? 1.5 : 0.8, text, size: big ? 24 : 16, rot: Math.random() * 0.3 - 0.15, col: color || '#f26b38', pop: 0 }); }
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.6 : 0.4, max: big ? 0.6 : 0.4, color, big }); }
// paper lanterns floating up from the streets
export function lanterns(pts, colors) {
  const n = V.reduced ? Math.min(6, pts.length) : Math.min(40, pts.length);
  for (let i = 0; i < n; i++) {
    const p = pts[Math.floor(Math.random() * pts.length)];
    parts.push({ kind: 'lantern', x: p.x, y: p.y, vx: (Math.random() - 0.5) * 12, vy: -(22 + Math.random() * 26), life: 5 + Math.random() * 2, max: 7, color: colors[i % colors.length], sway: Math.random() * 6, size: 5 + Math.random() * 3, delay: i * 0.06 });
  }
}
export function starfall(W, colors) {
  if (V.reduced) return;
  for (let i = 0; i < 36; i++) parts.push({ kind: 'star', x: Math.random() * W, y: -10 - Math.random() * 100, vx: Math.random() * 50 - 25, vy: 70 + Math.random() * 90, life: 3, max: 3, color: colors[i % colors.length], spin: Math.random() * 6, size: 3 + Math.random() * 3 });
}
export function clearParts() { parts.length = 0; }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    if (p.delay > 0) { p.delay -= dt; continue; }
    p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'dot') { p.vx *= 0.96; }
    if (p.kind === 'lantern') p.x += Math.sin(p.life * 1.3 + p.sway) * 6 * dt;
    if (p.kind === 'text' || p.kind === 'comic') p.pop += dt;
  }
}
export function drawParts() {
  const c = V.ctx;
  for (const p of parts) {
    if (p.delay > 0) continue;
    const a = Math.max(0, p.life / p.max), x = p.x;
    c.globalAlpha = Math.min(1, a * 1.6);
    if (p.kind === 'text') { const s = p.pop < 0.08 ? 0.6 + p.pop * 5 : 1; c.save(); c.translate(x, p.y); c.scale(s, s); label(p.text, 0, 0, p.size, p.color); c.restore(); }
    else if (p.kind === 'comic') {
      c.save(); c.translate(x, p.y); c.rotate(p.rot); const s = (p.pop < 0.12 ? 0.4 + p.pop * 5 : 1) * (1 + (1 - a) * 0.15); c.scale(s, s);
      c.fillStyle = '#fff3b0'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i < 18; i++) { const r = i % 2 ? p.size * 1.05 : p.size * 1.55, an = (i / 18) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.7, Math.sin(an) * r * 0.82); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.62, p.col); c.restore();
    }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = p.big ? 5 : 3; c.beginPath(); c.arc(x, p.y, 6 + (1 - a) * (p.big ? 150 : 30), 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(x, p.y, x - p.vx * 0.05, p.y - p.vy * 0.05, 2.5, p.color);
    else if (p.kind === 'lantern') {
      c.globalAlpha = Math.min(1, a * 2.5);
      const g = c.createRadialGradient(x, p.y, 0, x, p.y, p.size * 3.2); g.addColorStop(0, 'rgba(255,200,110,.55)'); g.addColorStop(1, 'rgba(255,200,110,0)');
      c.fillStyle = g; c.fillRect(x - p.size * 3.2, p.y - p.size * 3.2, p.size * 6.4, p.size * 6.4);
      roundRect(x - p.size * 0.7, p.y - p.size, p.size * 1.4, p.size * 1.9, p.size * 0.5); c.fillStyle = p.color; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
      ell(x, p.y + p.size * 0.6, p.size * 0.3, p.size * 0.2, '#fff3b0');
    }
    else if (p.kind === 'star') star4(x + Math.sin(p.life * 3 + p.spin) * 10, p.y, p.size, p.color, p.life * 2 + p.spin);
    else ell(x, p.y, p.size * a + 0.6, p.size * a + 0.6, p.color);
  }
  c.globalAlpha = 1;
}

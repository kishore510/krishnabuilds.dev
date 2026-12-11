// Particles, floating text, comic words, rings, glaze shards, embers, ash
// puffs and gold dust.
import { V, OUT, ell, label, line, hexA, roundRect } from './gfx.js';

export const parts = [];
const cap = () => (V.reduced ? 160 : 700);
function add(p) { if (parts.length < cap()) parts.push(p); }
export function popText(x, y, text, color, size) { add({ kind: 'text', x, y, vx: 0, vy: -40, life: 1, max: 1, color, size: size || 13, text, pop: 0 }); }
export function burst(x, y, color, n, speed) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (speed || 1) * (40 + Math.random() * 140); add({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.35, max: 0.7, color, size: 1.5 + Math.random() * 2.5 }); }
}
export function sparks(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 100 + Math.random() * 160; add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.25, max: 0.25, color }); }
}
// a comic word in a starburst: `big` ones always show, small ones are skipped under calm effects
export function comic(x, y, text, color, big) { if (V.reduced && !big) return; add({ kind: 'comic', x, y, vx: 0, vy: -20, life: big ? 1.1 : 0.7, max: big ? 1.1 : 0.7, text, size: big ? 22 : 15, rot: Math.random() * 0.3 - 0.15, col: color || '#ff4d6d' }); }
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.6 : 0.4, max: big ? 0.6 : 0.4, color, big }); }
// glazed shards flying off a fired tile, tumbling under gravity
export function shards(x, y, base, hi, n) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, s = 90 + Math.random() * 190; add({ kind: 'shard', x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.8 + Math.random() * 0.4, max: 1.2, color: i % 3 ? base : hi, spin: Math.random() * 6, vs: (Math.random() - 0.5) * 16, size: 3 + Math.random() * 4 }); }
}
// a glowing mote that flies from a fired row up to the HUD's row counter
export function mote(x, y, tx, ty, color, delay) { add({ kind: 'mote', x, y, sx: x, sy: y, tx, ty, vx: 0, vy: 0, life: 0.9 + (delay || 0), max: 0.9 + (delay || 0), delay: delay || 0, color }); }
// embers rising from the grate (ambient)
export function ember(x, y, color) { if (V.reduced) return; add({ kind: 'ember', x, y, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 50, life: 1.6 + Math.random(), max: 2.6, color, spin: Math.random() * 6, size: 1 + Math.random() * 1.8 }); }
export function puff(x, y) { const n = V.reduced ? 2 : 5; for (let i = 0; i < n; i++) add({ kind: 'puff', x: x + (Math.random() - 0.5) * 20, y, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 40, life: 0.9, max: 0.9, size: 6 + Math.random() * 8 }); }
export function dust(x, y, n) { if (V.reduced) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) add({ kind: 'dust', x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 40, life: 1 + Math.random() * 0.6, max: 1.6, spin: Math.random() * 6 }); }
export function confetti(W) { if (V.reduced) return; const C = ['#d2552a', '#e9a92a', '#2a9a8e', '#2a58c8', '#fff7e8', '#e8b830']; for (let i = 0; i < 50; i++) parts.push({ kind: 'petal', x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 80 + Math.random() * 70, life: 3.2, max: 3.2, color: C[i % 6], spin: Math.random() * 6 }); }
export function clearParts() { parts.length = 0; }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    if (p.kind === 'mote') {
      p.t = (p.t || 0) + dt; if (p.t < p.delay) continue;
      const e = Math.min(1, (p.t - p.delay) / 0.9), ee = e * e;
      p.x = p.sx + (p.tx - p.sx) * ee + Math.sin(e * Math.PI) * 30; p.y = p.sy + (p.ty - p.sy) * ee; continue;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'dot') { p.vx *= 0.93; p.vy *= 0.93; }
    if (p.kind === 'shard') { p.vy += 520 * dt; p.spin += p.vs * dt; }
    if (p.kind === 'ember') { p.vx += Math.sin(p.life * 4 + p.spin) * 30 * dt; }
    if (p.kind === 'puff') { p.vx *= 0.96; p.size += dt * 14; }
    if (p.kind === 'dust') { p.vx *= 0.97; p.spin += dt * 3; }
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
      for (let i = 0; i < 16; i++) { const r = i % 2 ? p.size * 1.05 : p.size * 1.6, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.5, Math.sin(an) * r * 0.8); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.62, p.col); c.restore();
    }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = p.big ? 5 : 3; c.beginPath(); c.arc(x, p.y, 5 + (1 - a) * (p.big ? 140 : 30), 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(x, p.y, x - p.vx * 0.05, p.y - p.vy * 0.05, 2.5, p.color);
    else if (p.kind === 'shard') { c.save(); c.translate(x, p.y); c.rotate(p.spin); c.fillStyle = p.color; c.strokeStyle = OUT; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-p.size, -p.size * 0.4); c.lineTo(p.size * 0.6, -p.size * 0.7); c.lineTo(p.size * 0.8, p.size * 0.5); c.lineTo(-p.size * 0.3, p.size * 0.6); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    else if (p.kind === 'mote') { if ((p.t || 0) < p.delay) continue; c.globalAlpha = 1; ell(x, p.y, 7, 7, hexA(p.color, 0.3)); ell(x, p.y, 3.5, 3.5, p.color, 1.2); }
    else if (p.kind === 'ember') { c.globalAlpha = Math.min(1, a * 2) * 0.9; ell(x, p.y, p.size * 2.2, p.size * 2.2, hexA(p.color, 0.25)); ell(x, p.y, p.size, p.size, '#fff0b0'); }
    else if (p.kind === 'puff') { c.globalAlpha = a * 0.5; ell(x, p.y, p.size, p.size * 0.8, '#8a7e74'); }
    else if (p.kind === 'dust') { c.globalAlpha = Math.min(1, a * 2); const r = 1.5 + Math.abs(Math.sin(p.spin)) * 1.5; ell(x, p.y, r, r, '#fff0a0'); }
    else if (p.kind === 'petal') { c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.strokeStyle = OUT; c.lineWidth = 1; roundRect(-4, -4, 8, 8, 1.5); c.fill(); c.stroke(); c.restore(); }
    else ell(x, p.y, p.size * a + 0.8, p.size * a + 0.8, p.color);
  }
  c.globalAlpha = 1;
}

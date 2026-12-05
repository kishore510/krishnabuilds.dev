// Particles: glass chips, sparks, rings, floating text, comic words, beams
// of light, and the motes of light that fly from the bench to the window.
import { V, OUT, ell, label, line, star4, hexA } from './gfx.js';

export const parts = [];
const cap = () => (V.reduced ? 160 : 650);
function add(p) { if (parts.length < cap()) parts.push(p); }
export function popText(x, y, text, color, size) { add({ kind: 'text', x, y, vx: 0, vy: -40, life: 0.9, max: 0.9, color, size: size || 13, text, pop: 0 }); }
export function sparks(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 90 + Math.random() * 170; add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.25, max: 0.25, color }); }
}
// glass chips that tumble and fall
export function chips(x, y, color, n) {
  if (V.reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) add({ kind: 'chip', x, y, vx: Math.random() * 240 - 120, vy: Math.random() * -200 - 30, life: 0.7, max: 0.7, color, spin: Math.random() * 6, size: 3 + Math.random() * 4 });
}
export function ring(x, y, color, big) { add({ kind: 'ring', x, y, vx: 0, vy: 0, life: big ? 0.55 : 0.35, max: big ? 0.55 : 0.35, color, big }); }
export function twinkle(x, y, color) { add({ kind: 'twinkle', x, y, vx: 0, vy: -8, life: 0.5, max: 0.5, color, rot: Math.random() }); }
// a line of light across the bench: x1,y1 to x2,y2
export function beam(x1, y1, x2, y2, color, w) { add({ kind: 'beam', x: x1, y: y1, x2, y2, vx: 0, vy: 0, life: 0.32, max: 0.32, color, w: w || 14 }); }
const WORDS = { good: ['NICE!', 'SHINY!', 'CLINK!'], great: ['DAZZLING!', 'BRILLIANT!', 'SPARKLING!'], huge: ['RADIANT!', 'GLORIOUS!', 'SUPERNOVA!'] };
export function comic(x, y, kind, color) { const w = WORDS[kind] || WORDS.good; add({ kind: 'comic', x, y, vx: 0, vy: -20, life: 0.9, max: 0.9, text: w[Math.floor(Math.random() * w.length)], size: kind === 'huge' ? 24 : kind === 'great' ? 20 : 16, rot: Math.random() * 0.3 - 0.15, col: color || '#ff4d6d' }); }
export function confetti(W) { if (V.reduced) return; const C = ['#ff4d6a', '#ffc43d', '#2ee07f', '#3d9bff', '#ffffff', '#bd66ff']; for (let i = 0; i < 60; i++) parts.push({ kind: 'petal', x: Math.random() * W, y: -10 - Math.random() * 80, vx: Math.random() * 60 - 30, vy: 90 + Math.random() * 80, life: 3, max: 3, color: C[i % 6], spin: Math.random() * 6 }); }

// motes of light that arc up into the window; `done` runs as each lands
export const motes = [];
export function mote(x, y, tx, ty, color, delay, done) {
  const dx = tx - x, side = Math.random() < 0.5 ? -1 : 1;
  motes.push({ x0: x, y0: y, tx, ty, cx: x + dx * 0.3 + side * (40 + Math.random() * 60), cy: Math.min(y, ty) - 30 - Math.random() * 50, t: -(delay || 0), dur: 0.5 + Math.random() * 0.25, color, done });
}
export function clearParts() { parts.length = 0; for (const m of motes) if (m.done) m.done(); motes.length = 0; }

export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'chip') p.vy += 620 * dt;
    if (p.kind === 'spark') { p.vx *= 0.92; p.vy *= 0.92; }
    if (p.kind === 'text') p.pop += dt;
  }
  for (let i = motes.length - 1; i >= 0; i--) {
    const m = motes[i]; m.t += dt;
    if (m.t >= m.dur) { motes.splice(i, 1); if (m.done) m.done(); }
  }
}
function bez(a, b, c, t) { const u = 1 - t; return u * u * a + 2 * u * t * b + t * t * c; }
export function drawParts() {
  const c = V.ctx;
  for (const p of parts) {
    const a = Math.max(0, p.life / p.max), x = p.x;
    c.globalAlpha = Math.min(1, a * 1.6);
    if (p.kind === 'text') { const s = p.pop < 0.08 ? 0.6 + p.pop * 5 : 1; c.save(); c.translate(x, p.y); c.scale(s, s); label(p.text, 0, 0, p.size, p.color); c.restore(); }
    else if (p.kind === 'comic') {
      c.save(); c.translate(x, p.y); c.rotate(p.rot); const s = 1 + (1 - a) * 0.2; c.scale(s, s);
      c.fillStyle = '#fff3b0'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? p.size * 1.05 : p.size * 1.6, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * r * 1.7, Math.sin(an) * r * 0.8); }
      c.closePath(); c.fill(); c.stroke(); label(p.text, 0, 0, p.size * 0.62, p.col); c.restore();
    }
    else if (p.kind === 'chip') { c.save(); c.translate(x, p.y); c.rotate(p.spin + p.life * 9); c.fillStyle = p.color; c.strokeStyle = OUT; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-p.size / 2, p.size / 3); c.lineTo(0, -p.size / 2); c.lineTo(p.size / 2, p.size / 3); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = p.big ? 5 : 3; c.beginPath(); c.arc(x, p.y, 6 + (1 - a) * (p.big ? 120 : 30), 0, Math.PI * 2); c.stroke(); }
    else if (p.kind === 'spark') line(x, p.y, x - p.vx * 0.05, p.y - p.vy * 0.05, 2.5, p.color);
    else if (p.kind === 'twinkle') star4(x, p.y, 3 + 5 * Math.sin(a * Math.PI), p.color, p.rot);
    else if (p.kind === 'beam') {
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
      c.lineCap = 'round'; c.strokeStyle = hexA(p.color, 0.6); c.lineWidth = p.w * (0.6 + a); c.beginPath(); c.moveTo(x, p.y); c.lineTo(p.x2, p.y2); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = p.w * 0.3 * a + 1; c.stroke(); c.restore();
    }
    else if (p.kind === 'petal') { c.save(); c.translate(x + Math.sin(p.life * 4 + p.spin) * 10, p.y); c.rotate(p.life * 3 + p.spin); c.fillStyle = p.color; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
    else ell(x, p.y, 2 * a + 0.8, 2 * a + 0.8, p.color);
  }
  c.globalAlpha = 1;
}
export function drawMotes() {
  const c = V.ctx;
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const m of motes) {
    if (m.t < 0) continue;
    const t = m.t / m.dur, e = t * t * (3 - 2 * t);
    const x = bez(m.x0, m.cx, m.tx, e), y = bez(m.y0, m.cy, m.ty, e);
    const tx = bez(m.x0, m.cx, m.tx, Math.max(0, e - 0.12)), ty = bez(m.y0, m.cy, m.ty, Math.max(0, e - 0.12));
    c.strokeStyle = hexA(m.color, 0.5); c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(tx, ty); c.lineTo(x, y); c.stroke();
    const g = c.createRadialGradient(x, y, 0, x, y, 9); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, hexA(m.color, 0.8)); g.addColorStop(1, hexA(m.color, 0));
    c.fillStyle = g; c.fillRect(x - 9, y - 9, 18, 18);
  }
  c.restore();
}

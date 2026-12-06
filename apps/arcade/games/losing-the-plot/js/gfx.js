// Shared canvas state and small drawing helpers.
import { P } from './data.js';

export const V = { ctx: null, w: 915, h: 412, dpr: 1, calm: false, t: 0, s: 1 };
export const OUT = P.ink;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t * t * (3 - 2 * t);
export function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
export function mix(h1, h2, t) {
  const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16);
  const r = Math.round((a >> 16) + ((b >> 16) - (a >> 16)) * t), g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t), bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return '#' + ((r << 16) | (g << 8) | bl).toString(16).padStart(6, '0');
}
export function ell(c, x, y, rx, ry, fill, lw, rot) {
  c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (lw) { c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); }
}
export function rrect(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
export function stroke(c, lw, color) { c.lineWidth = lw; c.strokeStyle = color || OUT; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
export function fill(c, color) { c.fillStyle = color; c.fill(); }
// a line drawn twice: a wide ink pass, then the colour, so it reads as outlined
export function inked(c, pts, w, color, lw = 1.6) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  stroke(c, w + lw * 2, OUT); stroke(c, w, color);
}
export function canvas(w, h) {
  const k = document.createElement('canvas');
  k.width = Math.max(1, Math.ceil(w)); k.height = Math.max(1, Math.ceil(h));
  return k;
}
export function text(c, s, x, y, size, color, align = 'center', weight = 900, outline = 0) {
  c.font = `${weight} ${size}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle';
  if (outline) { c.lineJoin = 'round'; c.lineWidth = outline; c.strokeStyle = OUT; c.strokeText(s, x, y); }
  c.fillStyle = color; c.fillText(s, x, y);
}
export function hash(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
// a teardrop pin with an icon drawn by the caller's shape key
export function pin(c, x, y, color, icon, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(-7, -12); c.arc(0, -21, 12.5, Math.PI * 0.78, Math.PI * 0.22); c.closePath();
  c.fillStyle = color; c.fill(); stroke(c, 2.2);
  ell(c, 0, -21, 8.5, 8.5, P.cream);
  c.fillStyle = OUT; c.strokeStyle = OUT; c.lineWidth = 2.4; c.lineCap = 'round';
  if (icon === '!') { c.beginPath(); c.moveTo(0, -26); c.lineTo(0, -20); c.stroke(); ell(c, 0, -16.5, 1.4, 1.4, OUT); }
  else if (icon === 'drop') { c.beginPath(); c.moveTo(0, -27); c.quadraticCurveTo(5, -19, 0, -16); c.quadraticCurveTo(-5, -19, 0, -27); c.fillStyle = P.water; c.fill(); c.lineWidth = 1.4; c.stroke(); }
  else if (icon === 'root') { c.lineWidth = 2; c.beginPath(); c.moveTo(-5, -24); c.lineTo(-1, -21); c.lineTo(2, -23); c.lineTo(5, -18); c.stroke(); }
  else if (icon === 'seed') { ell(c, 0, -21, 3.4, 4.6, P.beanLt, 1.4, 0.4); }
  else if (icon === '✓') { c.beginPath(); c.moveTo(-4, -21); c.lineTo(-1, -18); c.lineTo(4.5, -25); c.stroke(); }
  else if (icon === 'pod') { ell(c, 0, -21, 6, 2.6, P.bean, 1.4, -0.6); }
  else if (icon === 'slug') { c.beginPath(); c.moveTo(-6, -18); c.quadraticCurveTo(-1, -25, 4, -22); c.quadraticCurveTo(7, -20, 6, -18); c.closePath(); c.fillStyle = '#6e5c48'; c.fill(); c.lineWidth = 1.3; c.stroke(); c.beginPath(); c.moveTo(4, -22); c.lineTo(6, -26); c.stroke(); }
  else if (icon === 'bug') { ell(c, 0, -20, 4.4, 5.4, '#7fae3a', 1.3); c.lineWidth = 1.3; c.beginPath(); c.moveTo(-4, -22); c.lineTo(-7, -24); c.moveTo(4, -22); c.lineTo(7, -24); c.moveTo(-4, -18); c.lineTo(-7, -16); c.moveTo(4, -18); c.lineTo(7, -16); c.stroke(); }
  else if (icon === 'leaf') { ell(c, 0, -21, 7, 4.4, '#7a5a2a', 1.3, -0.6); ell(c, -1.6, -20, 1.6, 1.4, '#3b2a18'); ell(c, 2, -22.4, 1.4, 1.2, '#3b2a18'); }
  c.restore();
}

// Shared canvas state and small drawing helpers.
export const V = { ctx: null, w: 915, h: 412, dpr: 1, calm: false, t: 0 };
export const OUT = '#2a0f2c';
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
export function canvas(w, h) {
  const k = typeof OffscreenCanvas !== 'undefined' && !globalThis.document ? new OffscreenCanvas(w, h) : document.createElement('canvas');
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

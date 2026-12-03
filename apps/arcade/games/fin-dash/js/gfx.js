// Shared canvas state and small drawing helpers.
export const V = { ctx: null, W: 800, H: 450, reduced: false };
export const OUT = '#2a0f2c';
export function hash(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
export function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
export function mix(h1, h2, t) {
  const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16);
  const r = Math.round((a >> 16) + ((b >> 16) - (a >> 16)) * t), g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t), bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return '#' + ((r << 16) | (g << 8) | bl).toString(16).padStart(6, '0');
}
export function ell(x, y, rx, ry, fill, lw, rot) {
  const c = V.ctx; c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (lw) { c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); }
}
export function line(x1, y1, x2, y2, w, color) { const c = V.ctx; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w; c.strokeStyle = color || OUT; c.lineCap = 'round'; c.stroke(); }
export function roundRect(x, y, w, h, r) { const c = V.ctx; r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
export function label(text, x, y, size, color, align, weight) {
  const c = V.ctx;
  c.font = `${weight || 900} ${size}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`;
  c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = Math.max(3, size * 0.28); c.strokeStyle = OUT; c.strokeText(text, x, y);
  c.fillStyle = color; c.fillText(text, x, y);
}
// a pearl: cream with a pink sheen and a highlight; big ones are gold
export function pearl(x, y, r, gold, glint) {
  const c = V.ctx;
  ell(x, y, r, r, gold ? '#ffd23f' : '#fff4f0', 2.2);
  ell(x + r * 0.2, y + r * 0.25, r * 0.62, r * 0.55, gold ? '#ffb703' : '#ffc9d9');
  ell(x - r * 0.32, y - r * 0.32, r * 0.34, r * 0.26, '#ffffff');
  if (glint) { c.globalAlpha *= glint; line(x - r * 1.6, y - r * 0.9, x - r * 0.6, y - r * 0.9, 2, '#ffffff'); line(x - r * 1.1, y - r * 1.4, x - r * 1.1, y - r * 0.4, 2, '#ffffff'); c.globalAlpha /= glint; }
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

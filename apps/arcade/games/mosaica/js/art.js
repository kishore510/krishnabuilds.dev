// The glazed tiles, each with a painted motif so no glaze relies on colour
// alone, drawn once per glaze, size and screen scale into sprites and then
// blitted; a white-hot overlay for firing rows; the pieces; small icons; and
// the Courtyard's rooms with their centrepieces.
import { V, OUT, ell, line, poly, roundRect, hexA, mix, star4, hash } from './gfx.js';
import { GLAZES, ROOMS, ringOrder } from './data.js';

function motif(c, kind, s, col) {
  const r = s * 0.5;
  c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = Math.max(1.2, s * 0.07);
  switch (kind) {
    case 'flower': for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; c.beginPath(); c.ellipse(Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, r * 0.26, r * 0.15, a, 0, Math.PI * 2); c.fill(); } c.beginPath(); c.arc(0, 0, r * 0.12, 0, Math.PI * 2); c.fillStyle = hexA('#fff7e8', 0.8); c.fill(); break;
    case 'sun': c.beginPath(); c.arc(0, 0, r * 0.22, 0, Math.PI * 2); c.fill(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34); c.lineTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); c.stroke(); } break;
    case 'leaf': c.beginPath(); c.moveTo(-r * 0.45, r * 0.45); c.quadraticCurveTo(-r * 0.4, -r * 0.4, r * 0.45, -r * 0.45); c.quadraticCurveTo(r * 0.4, r * 0.4, -r * 0.45, r * 0.45); c.fill(); c.strokeStyle = hexA('#fff7e8', 0.55); c.lineWidth = Math.max(1, s * 0.04); c.beginPath(); c.moveTo(-r * 0.4, r * 0.4); c.lineTo(r * 0.35, -r * 0.35); c.stroke(); break;
    case 'dot': c.beginPath(); c.arc(0, 0, r * 0.18, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(0, 0, r * 0.4, 0, Math.PI * 2); c.stroke(); break;
    case 'wave': for (const dy of [-0.18, 0.18]) { c.beginPath(); for (let i = 0; i <= 12; i++) { const x = -0.5 + i / 12; c.lineTo(x * r * 1.1, (dy + Math.sin(i / 12 * Math.PI * 2) * 0.1) * r * 1.1); } c.stroke(); } break;
    case 'ring': c.lineWidth = Math.max(1.5, s * 0.09); c.beginPath(); c.arc(0, 0, r * 0.32, 0, Math.PI * 2); c.stroke(); break;
    case 'star': star4(0, 0, r * 0.5, col, 0); c.beginPath(); c.arc(0, 0, r * 0.08, 0, Math.PI * 2); c.fillStyle = hexA('#fff7e8', 0.7); c.fill(); break;
    case 'diamond': c.beginPath(); c.moveTo(0, -r * 0.42); c.lineTo(r * 0.3, 0); c.lineTo(0, r * 0.42); c.lineTo(-r * 0.3, 0); c.closePath(); c.fill(); break;
    case 'ash': for (let i = 0; i < 6; i++) { c.beginPath(); c.arc((hash(i * 3.1) - 0.5) * r * 1.3, (hash(i * 7.7) - 0.5) * r * 1.3, r * (0.05 + hash(i) * 0.05), 0, Math.PI * 2); c.fill(); }
      c.lineWidth = Math.max(1, s * 0.035); c.beginPath(); c.moveTo(-r * 0.6, -r * 0.1); c.lineTo(-r * 0.1, r * 0.05); c.lineTo(r * 0.15, -r * 0.3); c.lineTo(r * 0.6, -r * 0.2); c.stroke(); break;
    case 'seam': c.strokeStyle = '#fff6c0'; c.lineWidth = Math.max(1.2, s * 0.06); c.beginPath(); c.moveTo(-r * 0.7, r * 0.1); c.lineTo(-r * 0.25, -r * 0.15); c.lineTo(r * 0.1, r * 0.2); c.lineTo(r * 0.7, -r * 0.1); c.stroke(); break;
  }
}

// draw one tile of glaze `g`, size `s`, top-left at 0,0, onto context `c`
function paintTile(c, g, s) {
  const G = GLAZES[g], lw = Math.max(1.6, s * 0.065), r = s * 0.2;
  const save = V.ctx; V.ctx = c;
  roundRect(lw / 2, lw / 2, s - lw, s - lw, r);
  const grd = c.createLinearGradient(0, 0, s * 0.6, s);
  grd.addColorStop(0, G.hi); grd.addColorStop(0.45, G.base); grd.addColorStop(1, mix(G.base, G.lo, 0.5));
  c.fillStyle = grd; c.fill();
  // a bevel: the lower edge darker
  c.save(); roundRect(lw / 2, lw / 2, s - lw, s - lw, r); c.clip();
  c.fillStyle = hexA(G.lo, 0.55); c.fillRect(0, s * 0.82, s, s * 0.2); c.fillRect(s * 0.85, 0, s * 0.2, s);
  c.restore();
  // the motif
  c.save(); c.translate(s / 2, s / 2 - s * 0.02);
  const dark = g === 'x' || g === 'i' || g === 'n' || g === 'b';
  motif(c, G.motif, s, g === 'g' ? '#fff6c0' : dark ? hexA('#fff7e8', 0.62) : hexA(G.lo, 0.7));
  c.restore();
  // the glint
  c.save(); roundRect(lw / 2, lw / 2, s - lw, s - lw, r); c.clip();
  ell(s * 0.3, s * 0.24, s * 0.2, s * 0.09, hexA('#ffffff', g === 'k' ? 0.12 : 0.5), 0, -0.5);
  c.restore();
  roundRect(lw / 2, lw / 2, s - lw, s - lw, r); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke();
  V.ctx = save;
}
const SPR = new Map();
function sprite(g, s) {
  const k = V.k || 1, key = `${g}|${s}|${k.toFixed(3)}`;
  let sp = SPR.get(key);
  if (!sp) {
    if (SPR.size > 400) SPR.clear();
    const cv = document.createElement('canvas'); cv.width = Math.ceil(s * k); cv.height = Math.ceil(s * k);
    const c = cv.getContext('2d'); c.scale(k, k); paintTile(c, g, s);
    sp = cv; SPR.set(key, sp);
  }
  return sp;
}
// a tile at x, y (top left). opts: a (alpha), hot (0-1: white-hot), sq (squash 0-1)
export function tile(g, x, y, s, opts) {
  const c = V.ctx, o = opts || {};
  if (!GLAZES[g]) return;
  if (o.a != null) c.globalAlpha = o.a;
  if (o.sq) { c.save(); c.translate(x + s / 2, y + s); c.scale(1 + o.sq * 0.12, 1 - o.sq * 0.14); c.drawImage(sprite(g, s), -s / 2, -s, s, s); c.restore(); }
  else c.drawImage(sprite(g, s), x, y, s, s);
  if (o.hot) { roundRect(x + 1, y + 1, s - 2, s - 2, s * 0.2); c.fillStyle = hexA(mix('#ffb060', '#fffbe8', o.hot), Math.min(1, o.hot * 0.95)); c.fill(); }
  if (o.a != null) c.globalAlpha = 1;
}
// a ghost outline where a piece will land
export function ghost(x, y, s, col, a) {
  const c = V.ctx; roundRect(x + 3, y + 3, s - 6, s - 6, s * 0.18);
  c.fillStyle = hexA(col, 0.18 * a); c.fill();
  c.setLineDash([5, 4]); c.lineWidth = 2.5; c.strokeStyle = hexA('#fff7e8', 0.85 * a); c.stroke(); c.setLineDash([]);
}
// a piece's cells drawn with tiles of size s, its top left at x, y
export function piece(shape, g, x, y, s, opts) { for (const [r, cc] of shape.cells) tile(g, x + cc * s, y + r * s, s, opts); }

// icons
export function flame(x, y, s, col, on) {
  const c = V.ctx;
  c.beginPath(); c.moveTo(x, y - s); c.bezierCurveTo(x + s * 0.9, y - s * 0.2, x + s * 0.7, y + s * 0.8, x, y + s * 0.8); c.bezierCurveTo(x - s * 0.7, y + s * 0.8, x - s * 0.9, y - s * 0.2, x, y - s); c.closePath();
  c.fillStyle = on ? col : '#5a4038'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  if (on) ell(x, y + s * 0.3, s * 0.32, s * 0.38, '#fff0a0');
}
export function goldPip(x, y, s, on) {
  const c = V.ctx;
  c.save(); c.translate(x, y); c.rotate(Math.PI / 4); roundRect(-s, -s, s * 2, s * 2, s * 0.3); c.restore();
  c.fillStyle = on ? '#e8b830' : '#4a3a30'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  if (on) line(x - s * 0.5, y + s * 0.1, x + s * 0.5, y - s * 0.2, 1.5, '#fff6c0');
}

// ---------- the Courtyard ----------
// A room's floor: laid tiles in ring order, the rest bare plaster.
// rows: the room's laid rows (8-letter strings). fresh: how many of the last
// tiles are new (they pop in from `t`). Returns the cell size used.
export function room(i, rows, x, y, w, opts) {
  const c = V.ctx, R = ROOMS[i], o = opts || {};
  const cs = Math.floor(Math.min(w / R.w, (o.maxH || 1e9) / R.h) * 4) / 4, rw = cs * R.w, rh = cs * R.h;
  const ox = x + (w - rw) / 2, order = ringOrder(R.w, R.h), tiles = rows.join('');
  // the bed
  roundRect(ox - 5, y - 5, rw + 10, rh + 10, 6); c.fillStyle = '#8a6a4a'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = '#e8dcc4'; c.fillRect(ox, y, rw, rh);
  c.strokeStyle = hexA('#b8a684', 0.6); c.lineWidth = 0.6;
  for (let gx = 0; gx <= R.w; gx++) { c.beginPath(); c.moveTo(ox + gx * cs, y); c.lineTo(ox + gx * cs, y + rh); c.stroke(); }
  for (let gy = 0; gy <= R.h; gy++) { c.beginPath(); c.moveTo(ox, y + gy * cs); c.lineTo(ox + rw, y + gy * cs); c.stroke(); }
  const n = Math.min(tiles.length, order.length), fresh = o.fresh || 0, t = o.t == null ? 1e9 : o.t;
  for (let k = 0; k < n; k++) {
    const [gx, gy] = order[k], g = tiles[k], G = GLAZES[g];
    let sc = 1;
    if (k >= n - fresh) { const at = (k - (n - fresh)) * (o.pace || 0.012); sc = Math.max(0, Math.min(1, (t - at) / 0.18)); if (sc <= 0) continue; }
    const px = ox + gx * cs, py = y + gy * cs, inset = cs * 0.08 + (1 - sc) * cs * 0.4;
    c.fillStyle = G.base; c.fillRect(px + inset, py + inset, cs - inset * 2, cs - inset * 2);
    if (cs >= 7) { c.fillStyle = hexA(G.hi, 0.7); c.fillRect(px + inset, py + inset, (cs - inset * 2) * 0.5, (cs - inset * 2) * 0.3); }
    if (g === 'g' && cs >= 6) { c.strokeStyle = '#fff6c0'; c.lineWidth = 1; c.beginPath(); c.moveTo(px + inset, py + cs / 2); c.lineTo(px + cs - inset, py + cs * 0.4); c.stroke(); }
  }
  // a Set row laid as one band gets no special mark: the colours already show it
  c.lineWidth = 2; c.strokeStyle = hexA(OUT, 0.5); c.strokeRect(ox, y, rw, rh);
  if (n >= R.w * R.h) centrepiece(i, ox + rw / 2, y + rh / 2, Math.min(rw, rh) * 0.32);
  return { cs, ox, rw, rh };
}
// the medallion set into the middle of a finished room
export function centrepiece(i, x, y, r) {
  const c = V.ctx;
  ell(x, y, r, r, '#fff7e8', 3); ell(x, y, r * 0.86, r * 0.86, ['#2a9a8e', '#2a58c8', '#6f9a3a', '#d2552a', '#3a3a9a'][i], 2);
  c.save(); c.translate(x, y);
  const k = r / 30;
  if (i === 0) { star4(0, 0, 22 * k, '#ffd46a', 0); star4(0, 0, 14 * k, '#fff7e8', Math.PI / 4); }
  else if (i === 1) { ell(0, 10 * k, 16 * k, 5 * k, '#a6e0ff', 2); line(0, 8 * k, 0, -14 * k, 3 * k, '#fff7e8'); for (const d of [-1, 1]) { c.beginPath(); c.moveTo(0, -14 * k); c.quadraticCurveTo(d * 14 * k, -18 * k, d * 13 * k, 6 * k); c.strokeStyle = '#fff7e8'; c.lineWidth = 2.5 * k; c.stroke(); } }
  else if (i === 2) { ell(0, 0, 9 * k, 9 * k, '#a6cf62', 2); for (let a = 0; a < 6; a++) ell(Math.cos(a * 1.047) * 15 * k, Math.sin(a * 1.047) * 15 * k, 6 * k, 6 * k, '#ffd46a', 1.5); }
  else if (i === 3) { for (const d of [-1, 1]) { c.save(); c.scale(d, 1); poly([[-18 * k, 6 * k], [-2 * k, -4 * k], [6 * k, 2 * k], [-2 * k, 8 * k]], '#ff9a6a', 2); ell(-12 * k, 2 * k, 1.5 * k, 1.5 * k, OUT); c.restore(); } }
  else { ell(0, 0, 18 * k, 18 * k, '#fff3c0', 2); ell(7 * k, -5 * k, 15 * k, 15 * k, '#3a3a9a'); for (let a = 0; a < 5; a++) star4(-18 * k + a * 9 * k, 18 * k - (a % 2) * 6 * k, 3 * k, '#fff7e8', 0); }
  c.restore();
}

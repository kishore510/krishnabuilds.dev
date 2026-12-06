// The things you build, from above and side-on: the second butt, the
// shed's lean-to, the cold frame and raised-bed edging.
import { STRUCT, P, GRID } from './data.js';
import { ell, stroke, rrect, hash, OUT } from './gfx.js';

// ---------- the plan view (PU px a cell) ----------
export function structsAbove(c, S, PU) {
  const B = S.built || {};
  const box = (id) => { const k = STRUCT[id]; return [k.x0 * PU, k.y0 * PU, (k.x1 - k.x0 + 1) * PU, (k.y1 - k.y0 + 1) * PU]; };
  if (B.leanto) {
    const [x, y, w, h] = box('leanto');
    c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x + 3, y + 3, w, h);
    c.beginPath(); c.rect(x, y, w, h); c.fillStyle = '#5a5258'; c.fill(); stroke(c, 2);
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x + 2, y + (h * i) / 4); c.lineTo(x + w - 2, y + (h * i) / 4); stroke(c, 0.9, '#6f676d'); }
    // sacks and a plait under its edge
    if (S.store?.length) for (let i = 0; i < Math.min(4, S.store.length); i++) ell(c, x + 6 + i * 7, y + h - 4, 3.2, 2.6, '#c9a46a', 1);
  }
  if (B.butt2) {
    const k = STRUCT.butt2, x = k.x0 * PU + PU / 2, y = (k.y0 + 1) * PU;
    ell(c, x, y, 8, 8, '#3f6b4a', 2); ell(c, x, y, 5, 5, '#5f9ab0', 1.2);
  }
  if (B.frame) {
    const [x, y, w, h] = box('frame');
    c.beginPath(); c.rect(x + 2, y + 2, w - 4, h - 4); c.fillStyle = P.wood; c.fill(); stroke(c, 2);
    c.beginPath(); c.rect(x + 5, y + 5, w - 10, h - 10); c.fillStyle = 'rgba(207,230,234,.75)'; c.fill(); stroke(c, 1.2);
    c.beginPath(); c.moveTo(x + w / 2, y + 5); c.lineTo(x + w / 2, y + h - 5); stroke(c, 1.4);
    for (let i = 0; i < 5; i++) ell(c, x + 9 + hash(i) * (w - 18), y + 9 + hash(i * 3) * (h - 18), 2, 2, '#79a64e', 0.6);
  }
}
// boards round a raised bed
export function raisedAbove(c, b, PU) {
  const x = b.x0 * PU, y = b.y0 * PU, w = (b.x1 - b.x0 + 1) * PU, h = (b.y1 - b.y0 + 1) * PU;
  c.beginPath(); c.rect(x - 3, y - 3, w + 6, h + 6); stroke(c, 7, OUT); stroke(c, 4.5, P.wood);
  for (const [px, py] of [[x - 3, y - 3], [x + w + 3, y - 3], [x - 3, y + h + 3], [x + w + 3, y + h + 3]]) ell(c, px, py, 2.4, 2.4, P.woodDk, 1);
}

// ---------- the side view (world units, ground at y 0, CU a cell) ----------
// behind the slice, to the right of the shed (which runs to 6 cells)
export function structsSide(c, S, CU) {
  const B = S.built || {};
  if (B.leanto) {
    const x0 = 6 * CU - 24, x1 = 8.55 * CU, top = -200, low = -150;
    // posts, then a sloping roof of felt over sacks and a plait of onions
    for (const x of [x1 - 8]) { c.beginPath(); c.rect(x, low, 8, -low); c.fillStyle = P.woodDk; c.fill(); stroke(c, 1.6); }
    const sacks = Math.min(4, (S.store || []).length);
    for (let i = 0; i < sacks; i++) { const sx = x0 + 34 + i * 34; rrect(c, sx, -44 - (i % 2) * 6, 28, 44 + (i % 2) * 6, 9); c.fillStyle = i % 2 ? '#c9a46a' : '#b8925a'; c.fill(); stroke(c, 1.6); }
    if ((S.store || []).some((l) => l.p === 'onion')) { for (let i = 0; i < 6; i++) ell(c, x0 + 40 + (i % 2) * 6, low + 30 + i * 11, 6, 6, '#c9a24a', 1.2); }
    c.beginPath(); c.moveTo(x0, top); c.lineTo(x1 + 12, low); c.lineTo(x1 + 12, low + 10); c.lineTo(x0, top + 10); c.closePath(); c.fillStyle = '#4a4248'; c.fill(); stroke(c, 2.2);
    // the gutter runs to the butts
    c.beginPath(); c.moveTo(x1 + 12, low + 12); c.lineTo(x1 + 12, low + 22); stroke(c, 3, '#6a6068');
  }
  if (B.frame) {
    const x0 = 8.25 * CU, w = 1.45 * CU, back = -58, front = -30;
    c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0, back); c.lineTo(x0 + w, front); c.lineTo(x0 + w, 0); c.closePath(); c.fillStyle = P.wood; c.fill(); stroke(c, 2);
    c.beginPath(); c.moveTo(x0 + 4, back - 2); c.lineTo(x0 + w - 4, front - 2); c.lineTo(x0 + w - 4, front - 10); c.lineTo(x0 + 4, back - 12); c.closePath(); c.fillStyle = 'rgba(207,230,234,.8)'; c.fill(); stroke(c, 1.6);
    for (let i = 0; i < 3; i++) { const px = x0 + 20 + i * 36; c.beginPath(); c.moveTo(px, -4); c.lineTo(px, -22); stroke(c, 2, '#5f8a34'); ell(c, px - 4, -22, 5, 3, '#79a64e', 1); ell(c, px + 4, -24, 5, 3, '#79a64e', 1); }
  }
}
// a raised bed's end boards where the slice cuts it
export function raisedSide(c, b, CU) {
  for (const x of [b.x0 * CU - 8, (b.x1 + 1) * CU - 4]) { c.beginPath(); c.rect(x, -20, 12, 44); c.fillStyle = P.wood; c.fill(); stroke(c, 2); c.beginPath(); c.moveTo(x + 2, 2); c.lineTo(x + 10, 2); stroke(c, 1, P.woodDk); }
}
void GRID;

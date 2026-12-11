// Card faces, card backs and tables, all drawn in code and cached as
// offscreen canvases at the screen's pixel scale. Every face has two
// states: a pencil sketch on plain paper, and painted. The corner index
// (rank and suit, in the suit's colour) is the same in both, so play never
// depends on what is painted. The suits keep their own colours (crimson
// hearts, vermilion diamonds, deep green clubs, indigo spades): two warm,
// two dark, so red-on-black still reads at a glance.
import { suitOf, rankOf, RANK_LABEL } from './rules.js';

export const CW = 46, CH = 64, CR = 5;
export const INK = '#2a0f2c';
export const PENCIL = '#8d857b';
export const SUIT_COL = ['#c8203f', '#de4f17', '#1d5a46', '#2a3278'];
export const SUIT_TINT = ['#ffe1e7', '#ffe7cf', '#dcefe1', '#e1e4f8'];
const SUIT_DEEP = ['#8f1430', '#9e3409', '#12392c', '#181e52'];
const GOLD = '#ffc94a';
const SKIN = ['#f3c9a4', '#c98b5e', '#e9b48b', '#8d5a3c'];
const HAIR = ['#6b3a1f', '#2b1a12', '#c9852f', '#1b1b24'];

// ---------- shapes ----------
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
// a suit's shape, centred on x, y, s tall
export function suitPath(c, suit, x, y, s) {
  const h = s / 2;
  c.beginPath();
  if (suit === 0) { // heart
    c.moveTo(x, y + h);
    c.bezierCurveTo(x - h * 0.2, y + h * 0.55, x - h * 1.05, y + h * 0.15, x - h * 1.0, y - h * 0.35);
    c.bezierCurveTo(x - h * 0.95, y - h * 1.05, x - h * 0.1, y - h * 1.05, x, y - h * 0.45);
    c.bezierCurveTo(x + h * 0.1, y - h * 1.05, x + h * 0.95, y - h * 1.05, x + h * 1.0, y - h * 0.35);
    c.bezierCurveTo(x + h * 1.05, y + h * 0.15, x + h * 0.2, y + h * 0.55, x, y + h);
  } else if (suit === 1) { // diamond
    c.moveTo(x, y - h); c.quadraticCurveTo(x + h * 0.3, y - h * 0.3, x + h * 0.78, y); c.quadraticCurveTo(x + h * 0.3, y + h * 0.3, x, y + h);
    c.quadraticCurveTo(x - h * 0.3, y + h * 0.3, x - h * 0.78, y); c.quadraticCurveTo(x - h * 0.3, y - h * 0.3, x, y - h);
  } else if (suit === 2) { // club
    const r = h * 0.46;
    c.moveTo(x + r, y - h * 0.5); c.arc(x, y - h * 0.5, r, 0, Math.PI * 2);
    c.moveTo(x - h * 0.5 + r, y + h * 0.05); c.arc(x - h * 0.5, y + h * 0.05, r, 0, Math.PI * 2);
    c.moveTo(x + h * 0.5 + r, y + h * 0.05); c.arc(x + h * 0.5, y + h * 0.05, r, 0, Math.PI * 2);
    c.moveTo(x - h * 0.1, y); c.lineTo(x - h * 0.32, y + h); c.lineTo(x + h * 0.32, y + h); c.lineTo(x + h * 0.1, y); c.closePath();
  } else { // spade
    c.moveTo(x, y - h);
    c.bezierCurveTo(x + h * 0.2, y - h * 0.55, x + h * 1.05, y - h * 0.2, x + h * 0.98, y + h * 0.28);
    c.bezierCurveTo(x + h * 0.92, y + h * 0.8, x + h * 0.2, y + h * 0.75, x + h * 0.06, y + h * 0.38);
    c.lineTo(x + h * 0.32, y + h); c.lineTo(x - h * 0.32, y + h); c.lineTo(x - h * 0.06, y + h * 0.38);
    c.bezierCurveTo(x - h * 0.2, y + h * 0.75, x - h * 0.92, y + h * 0.8, x - h * 0.98, y + h * 0.28);
    c.bezierCurveTo(x - h * 1.05, y - h * 0.2, x - h * 0.2, y - h * 0.55, x, y - h);
  }
}
// A brush that paints in full or only sketches: `shape(fn, fill)` fills and
// inks a path when painted, and only pencils its outline when not.
function brush(c, painted) {
  return {
    painted,
    shape(fn, fill, lw) {
      fn();
      if (painted) { c.fillStyle = fill; c.fill(); c.lineWidth = lw || 0.9; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); }
      else { c.lineWidth = 0.7; c.strokeStyle = PENCIL; c.lineJoin = 'round'; c.stroke(); }
    },
    line(fn, color, lw) { fn(); c.lineCap = 'round'; c.lineWidth = painted ? (lw || 0.9) : 0.6; c.strokeStyle = painted ? (color || INK) : PENCIL; c.stroke(); },
    dot(x, y, r, color) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = painted ? (color || INK) : PENCIL; c.fill(); },
  };
}
const circ = (c, x, y, r) => () => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); };

// The suit's little picture, used for painted pips and in the court cards'
// hands: a rose, a sun, an acorn, a crescent moon.
export function motif(c, suit, x, y, s, painted) {
  const B = brush(c, painted);
  if (!painted) { suitPath(c, suit, x, y, s); c.lineWidth = 0.7; c.strokeStyle = PENCIL; c.stroke(); return; }
  const h = s / 2;
  if (suit === 0) { // rose
    B.shape(() => { c.beginPath(); c.ellipse(x - h * 0.55, y + h * 0.55, h * 0.45, h * 0.22, -0.6, 0, Math.PI * 2); }, '#4f9a4a', 0.6);
    B.shape(() => { c.beginPath(); c.ellipse(x + h * 0.55, y + h * 0.55, h * 0.45, h * 0.22, 0.6, 0, Math.PI * 2); }, '#4f9a4a', 0.6);
    B.shape(circ(c, x, y - h * 0.08, h * 0.72), SUIT_COL[0], 0.7);
    c.beginPath(); c.arc(x, y - h * 0.08, h * 0.4, 0.4, 4.6); c.lineWidth = 0.6; c.strokeStyle = SUIT_DEEP[0]; c.stroke();
  } else if (suit === 1) { // sun
    c.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? h * 0.62 : h; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = '#ff9e2c'; c.fill(); c.lineWidth = 0.6; c.strokeStyle = INK; c.stroke();
    B.shape(circ(c, x, y, h * 0.52), GOLD, 0.6);
  } else if (suit === 2) { // acorn
    B.shape(() => { c.beginPath(); c.ellipse(x, y + h * 0.22, h * 0.5, h * 0.62, 0, 0, Math.PI * 2); }, '#c4833f', 0.7);
    B.shape(() => { c.beginPath(); c.ellipse(x, y - h * 0.28, h * 0.66, h * 0.34, 0, 0, Math.PI * 2); }, '#6b4a2a', 0.7);
    B.line(() => { c.beginPath(); c.moveTo(x, y - h * 0.6); c.lineTo(x + h * 0.2, y - h * 0.95); }, INK, 0.8);
  } else { // crescent
    c.beginPath(); c.arc(x, y, h * 0.85, 0.35 * Math.PI, 1.65 * Math.PI, false); c.arc(x + h * 0.38, y - h * 0.1, h * 0.7, 1.5 * Math.PI, 0.45 * Math.PI, true); c.closePath();
    c.fillStyle = '#ffe08a'; c.fill(); c.lineWidth = 0.7; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.arc(x + h * 0.55, y - h * 0.55, h * 0.16, 0, Math.PI * 2); c.fillStyle = '#ffe08a'; c.fill();
  }
}

// ---------- faces ----------
// art area under the corner index
const AX = 5, AY = 20, AW = 36, AH = 40;
const PIPS = {
  2: [[0.5, 0], [0.5, 1]], 3: [[0.5, 0], [0.5, 0.5], [0.5, 1]], 4: [[0, 0], [1, 0], [0, 1], [1, 1]],
  5: [[0, 0], [1, 0], [0.5, 0.5], [0, 1], [1, 1]], 6: [[0, 0], [1, 0], [0, 0.5], [1, 0.5], [0, 1], [1, 1]],
  7: [[0, 0], [1, 0], [0.5, 0.25], [0, 0.5], [1, 0.5], [0, 1], [1, 1]],
  8: [[0, 0], [1, 0], [0.5, 0.25], [0, 0.5], [1, 0.5], [0.5, 0.75], [0, 1], [1, 1]],
  9: [[0, 0], [1, 0], [0, 0.333], [1, 0.333], [0.5, 0.5], [0, 0.667], [1, 0.667], [0, 1], [1, 1]],
  10: [[0, 0], [1, 0], [0.5, 0.167], [0, 0.333], [1, 0.333], [0, 0.667], [1, 0.667], [0.5, 0.833], [0, 1], [1, 1]],
};
function corner(c, card) {
  const s = suitOf(card), r = rankOf(card), lab = RANK_LABEL[r];
  c.fillStyle = SUIT_COL[s];
  c.font = `900 ${r === 10 ? 14 : 15.5}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`;
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.save(); c.translate(3.6, 15.2); if (r === 10) c.scale(0.86, 1); c.fillText(lab, 0, 0); c.restore();
  suitPath(c, s, CW - 9.5, 9.2, 10.5); c.fillStyle = SUIT_COL[s]; c.fill();
}
function paperBase(c, painted, suit) {
  rr(c, 0.5, 0.5, CW - 1, CH - 1, CR);
  c.fillStyle = painted ? '#fffaf0' : '#f6f1e5'; c.fill();
  if (!painted) {
    // faint pencil grain
    c.save(); rr(c, 0.5, 0.5, CW - 1, CH - 1, CR); c.clip();
    c.strokeStyle = 'rgba(141,133,123,.11)'; c.lineWidth = 0.5;
    for (let i = -CH; i < CW; i += 3.2) { c.beginPath(); c.moveTo(i, CH); c.lineTo(i + CH * 0.5, 0); c.stroke(); }
    c.restore();
  } else {
    c.save(); rr(c, AX - 1, AY - 1, AW + 2, AH + 2, 4); c.fillStyle = SUIT_TINT[suit]; c.fill(); c.restore();
  }
  rr(c, 0.5, 0.5, CW - 1, CH - 1, CR); c.lineWidth = 1; c.strokeStyle = painted ? INK : '#5b4d55'; c.stroke();
}
function pips(c, card, painted) {
  const s = suitOf(card), r = rankOf(card), lay = PIPS[r], size = r <= 6 ? 10 : r <= 8 ? 9 : 8;
  const x0 = AX + 7, x1 = AX + AW - 7, y0 = AY + 6, y1 = AY + AH - 6;
  for (const [u, v] of lay) {
    const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * v;
    if (painted) motif(c, s, x, y, size, true);
    else { suitPath(c, s, x, y, size); c.lineWidth = 0.75; c.strokeStyle = PENCIL; c.stroke(); }
  }
}
function ace(c, card, painted) {
  const s = suitOf(card), cx = AX + AW / 2, cy = AY + AH / 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2, x = cx + Math.cos(a) * 15.5, y = cy + Math.sin(a) * 15.5;
    if (painted) motif(c, s, x, y, 6, true);
    else { c.beginPath(); c.arc(x, y, 1.8, 0, Math.PI * 2); c.lineWidth = 0.6; c.strokeStyle = PENCIL; c.stroke(); }
  }
  suitPath(c, s, cx, cy + 0.5, 19);
  if (painted) {
    const g = c.createLinearGradient(cx - 8, cy - 9, cx + 8, cy + 9); g.addColorStop(0, SUIT_COL[s]); g.addColorStop(1, SUIT_DEEP[s]);
    c.fillStyle = g; c.fill(); c.lineWidth = 1; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.ellipse(cx - 3.5, cy - 4, 2.2, 1.2, -0.6, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
  } else { c.lineWidth = 0.8; c.strokeStyle = PENCIL; c.stroke(); }
}
// The court cards: our own figures, a bust in an arch, each holding the
// suit's picture. Jacks wear a feathered cap, queens a circlet, kings a
// crown and a beard.
function court(c, card, painted) {
  const s = suitOf(card), r = rankOf(card), B = brush(c, painted);
  const cx = AX + AW / 2, top = AY, bot = AY + AH;
  const skin = SKIN[(s + r) % 4], hair = HAIR[(s * 3 + r) % 4];
  // the arch behind
  c.save();
  c.beginPath(); c.moveTo(AX + 1, bot); c.lineTo(AX + 1, top + 12); c.arc(cx, top + 12, AW / 2 - 1, Math.PI, 0); c.lineTo(AX + AW - 1, bot); c.closePath();
  if (painted) { c.fillStyle = r === 13 ? '#fff1c9' : r === 12 ? '#ffffff' : '#f4efe4'; c.fill(); }
  c.lineWidth = painted ? 0.7 : 0.5; c.strokeStyle = painted ? 'rgba(42,15,44,.45)' : PENCIL; c.stroke();
  c.clip();
  const hy = top + 15; // head centre
  // long hair behind (queens)
  if (r === 12) B.shape(() => { c.beginPath(); c.ellipse(cx, hy + 5, 9.5, 11, 0, 0, Math.PI * 2); }, hair);
  // robe
  B.shape(() => {
    c.beginPath(); c.moveTo(cx - 17, bot + 2); c.bezierCurveTo(cx - 16, hy + 12, cx - 10, hy + 9, cx, hy + 9);
    c.bezierCurveTo(cx + 10, hy + 9, cx + 16, hy + 12, cx + 17, bot + 2); c.closePath();
  }, SUIT_COL[s]);
  if (painted) {
    // a pattern on the robe
    c.save(); c.beginPath(); c.moveTo(cx - 17, bot + 2); c.bezierCurveTo(cx - 16, hy + 12, cx - 10, hy + 9, cx, hy + 9); c.bezierCurveTo(cx + 10, hy + 9, cx + 16, hy + 12, cx + 17, bot + 2); c.closePath(); c.clip();
    c.fillStyle = 'rgba(255,255,255,.22)';
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(cx - 16 + i * 4 + (j % 2) * 2, hy + 13 + j * 4.2, 0.8, 0, Math.PI * 2); c.fill(); }
    c.restore();
  }
  // collar
  B.shape(() => { c.beginPath(); c.moveTo(cx - 8, hy + 10); c.quadraticCurveTo(cx, hy + 17, cx + 8, hy + 10); c.quadraticCurveTo(cx, hy + 13, cx - 8, hy + 10); }, r === 11 ? '#ffffff' : GOLD, 0.7);
  // neck and head
  B.shape(() => { c.beginPath(); c.rect(cx - 2.2, hy + 4, 4.4, 5); }, skin, 0.6);
  B.shape(circ(c, cx, hy, 6.6), skin);
  // hair on top
  if (r === 11) B.shape(() => { c.beginPath(); c.arc(cx, hy - 0.5, 6.7, Math.PI * 1.05, Math.PI * 1.95); c.quadraticCurveTo(cx, hy - 3, cx - 6.4, hy - 1.8); }, hair, 0.6);
  if (r === 12) B.shape(() => { c.beginPath(); c.arc(cx, hy, 6.8, Math.PI * 1.0, Math.PI * 2.0); c.quadraticCurveTo(cx + 2, hy - 2.5, cx, hy - 4); c.quadraticCurveTo(cx - 2, hy - 2.5, cx - 6.8, hy); }, hair, 0.6);
  if (r === 13) {
    B.shape(() => { c.beginPath(); c.moveTo(cx - 6, hy + 1.5); c.quadraticCurveTo(cx - 6.5, hy + 9, cx, hy + 10.5); c.quadraticCurveTo(cx + 6.5, hy + 9, cx + 6, hy + 1.5); c.quadraticCurveTo(cx, hy + 5.5, cx - 6, hy + 1.5); }, hair, 0.6);
    B.shape(() => { c.beginPath(); c.arc(cx, hy - 0.5, 6.7, Math.PI * 1.1, Math.PI * 1.9); c.quadraticCurveTo(cx, hy - 4.5, cx - 6.3, hy - 2.6); }, hair, 0.6);
  }
  // face
  B.dot(cx - 2.3, hy - 0.2, 0.8); B.dot(cx + 2.3, hy - 0.2, 0.8);
  if (painted) { c.fillStyle = 'rgba(232,90,110,.35)'; c.beginPath(); c.arc(cx - 3.6, hy + 1.9, 1.3, 0, Math.PI * 2); c.arc(cx + 3.6, hy + 1.9, 1.3, 0, Math.PI * 2); c.fill(); }
  if (r !== 13) B.line(() => { c.beginPath(); c.arc(cx, hy + 1.6, 1.8, 0.2 * Math.PI, 0.8 * Math.PI); }, INK, 0.7);
  // headwear
  if (r === 13) B.shape(() => { c.beginPath(); c.moveTo(cx - 6, hy - 5); c.lineTo(cx - 6.5, hy - 11.5); c.lineTo(cx - 3, hy - 8); c.lineTo(cx, hy - 13); c.lineTo(cx + 3, hy - 8); c.lineTo(cx + 6.5, hy - 11.5); c.lineTo(cx + 6, hy - 5); c.closePath(); }, GOLD);
  if (r === 12) {
    for (let i = -2; i <= 2; i++) { const x = cx + i * 2.9, y = hy - 6.2 + Math.abs(i) * 0.9; if (painted) motif(c, s, x, y, 3.6, true); else { c.beginPath(); c.arc(x, y, 1.3, 0, Math.PI * 2); c.lineWidth = 0.5; c.strokeStyle = PENCIL; c.stroke(); } }
  }
  if (r === 11) {
    B.line(() => { c.beginPath(); c.moveTo(cx + 3, hy - 7); c.quadraticCurveTo(cx + 12, hy - 14, cx + 13, hy - 6); }, '#ffffff', 1.4);
    B.shape(() => { c.beginPath(); c.ellipse(cx, hy - 5.6, 8, 3.1, -0.12, 0, Math.PI * 2); }, SUIT_DEEP[s]);
  }
  c.restore();
  // the suit's picture in hand, over the arch's edge
  const mx = r === 12 ? cx - 10 : cx + 10, my = bot - 8;
  if (painted) { c.beginPath(); c.arc(mx, my, 6.3, 0, Math.PI * 2); c.fillStyle = '#fffaf0'; c.fill(); c.lineWidth = 0.8; c.strokeStyle = INK; c.stroke(); }
  motif(c, s, mx, my, 8, painted);
}
export function drawFace(c, card, painted) {
  const s = suitOf(card), r = rankOf(card);
  paperBase(c, painted, s);
  corner(c, card);
  if (r === 1) ace(c, card, painted);
  else if (r > 10) court(c, card, painted);
  else pips(c, card, painted);
  if (painted && r > 10) { rr(c, AX - 1, AY - 1, AW + 2, AH + 2, 4); c.lineWidth = 0.8; c.strokeStyle = GOLD; c.stroke(); }
}

// ---------- backs ----------
export function drawBack(c, id) {
  const P = {
    lattice: ['#2c3d6e', '#f3e7cf'], trellis: ['#b23358', '#ffd8e1'], sunburst: ['#e07a1f', '#ffe6a8'],
    acorn: ['#22604b', '#e9f2d0'], stars: ['#1d1f4a', '#ffe08a'], gilt: ['#3a1238', GOLD],
  }[id] || ['#2c3d6e', '#f3e7cf'];
  rr(c, 0.5, 0.5, CW - 1, CH - 1, CR); c.fillStyle = '#fffaf0'; c.fill();
  c.save(); rr(c, 3, 3, CW - 6, CH - 6, 3.5); c.fillStyle = P[0]; c.fill(); c.clip();
  const ink = P[1]; c.strokeStyle = ink; c.fillStyle = ink;
  const cx = CW / 2, cy = CH / 2;
  if (id === 'trellis') {
    c.globalAlpha = 0.5; c.lineWidth = 0.7;
    for (let i = -CH; i < CW + CH; i += 7) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + CH, CH); c.moveTo(i, CH); c.lineTo(i + CH, 0); c.stroke(); }
    c.globalAlpha = 1;
    for (let y = 6; y < CH; y += 10.5) for (let x = (y % 21 < 10 ? 6 : 11.5); x < CW; x += 11) { suitPath(c, 0, x, y, 4.2); c.fill(); }
  } else if (id === 'sunburst') {
    c.globalAlpha = 0.45;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, 60, a, a + Math.PI / 24); c.closePath(); c.fill(); }
    c.globalAlpha = 1; c.beginPath(); c.arc(cx, cy, 8, 0, Math.PI * 2); c.fill(); c.strokeStyle = P[0]; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, 5.2, 0, Math.PI * 2); c.stroke();
  } else if (id === 'acorn') {
    c.globalAlpha = 0.35; c.lineWidth = 0.6;
    for (let x = 0; x < CW; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, CH); c.stroke(); }
    for (let y = 0; y < CH; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(CW, y); c.stroke(); }
    c.globalAlpha = 1;
    for (let y = 4; y < CH; y += 16) for (let x = 4; x < CW; x += 16) { c.beginPath(); c.ellipse(x + 4, y + 5, 2.2, 2.8, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(x + 4, y + 2.6, 3, 1.6, 0, 0, Math.PI * 2); c.fill(); }
  } else if (id === 'stars') {
    for (let i = 0; i < 26; i++) { const x = (i * 37.3) % CW, y = (i * 23.7 + i * i * 0.7) % CH, r = 0.4 + (i % 3) * 0.35; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
    c.beginPath(); c.arc(cx, cy, 9, 0.3 * Math.PI, 1.7 * Math.PI); c.arc(cx + 4, cy - 1, 7.5, 1.55 * Math.PI, 0.45 * Math.PI, true); c.closePath(); c.fill();
  } else if (id === 'gilt') {
    c.lineWidth = 0.8;
    for (let k = 0; k < 4; k++) { rr(c, 5 + k * 3.5, 5 + k * 3.5, CW - 10 - k * 7, CH - 10 - k * 7, 2.5); c.globalAlpha = 1 - k * 0.2; c.stroke(); }
    c.globalAlpha = 1;
    for (let i = 0; i < 4; i++) { suitPath(c, i, cx + (i % 2 ? 6 : -6), cy + (i < 2 ? -7 : 7), 7); c.fill(); }
  } else { // lattice
    c.globalAlpha = 0.55; c.lineWidth = 0.8;
    for (let i = -CH; i < CW + CH; i += 6) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + CH, CH); c.moveTo(i, CH); c.lineTo(i + CH, 0); c.stroke(); }
    c.globalAlpha = 1; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(cx, cy - 10); c.lineTo(cx + 7, cy); c.lineTo(cx, cy + 10); c.lineTo(cx - 7, cy); c.closePath(); c.fillStyle = P[0]; c.fill(); c.stroke();
    c.beginPath(); c.arc(cx, cy, 2.2, 0, Math.PI * 2); c.fillStyle = ink; c.fill();
  }
  c.restore();
  rr(c, 3, 3, CW - 6, CH - 6, 3.5); c.lineWidth = 0.8; c.strokeStyle = id === 'gilt' ? GOLD : 'rgba(42,15,44,.5)'; c.stroke();
  rr(c, 0.5, 0.5, CW - 1, CH - 1, CR); c.lineWidth = 1; c.strokeStyle = INK; c.stroke();
}

// ---------- the cache ----------
const cache = new Map();
let cachePx = 0;
function sprite(key, px, draw) {
  if (px !== cachePx) { cache.clear(); cachePx = px; }
  let cv = cache.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = Math.ceil(CW * px); cv.height = Math.ceil(CH * px);
    const c = cv.getContext('2d'); c.scale(px, px); draw(c);
    cache.set(key, cv);
  }
  return cv;
}
export const faceImage = (card, painted, px) => sprite(`f${card}${painted ? 'p' : 's'}`, px, (c) => drawFace(c, card, painted));
export const backImage = (id, px) => sprite('b' + id, px, (c) => drawBack(c, id));
// a stand-alone canvas element for the DOM screens (deck book, results)
export function cardCanvas(card, painted, cssW, back) {
  const px = Math.min(3, (window.devicePixelRatio || 1)) * (cssW / CW);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(CW * px); cv.height = Math.ceil(CH * px);
  cv.style.width = cssW + 'px'; cv.style.height = (cssW * CH) / CW + 'px';
  const c = cv.getContext('2d'); c.scale(px, px);
  if (back) drawBack(c, back); else drawFace(c, card, painted);
  return cv;
}

// ---------- tables ----------
// Each table is painted once per screen size into an offscreen canvas.
export const TABLE_LOOK = {
  studio: { top: '#7a4a2c', bot: '#4e2c18', glow: '#ffcf8a', slot: 'rgba(255,236,200,.35)' },
  rose: { top: '#c97a8a', bot: '#8e4459', glow: '#ffe1e8', slot: 'rgba(255,240,244,.45)' },
  lantern: { top: '#3b2552', bot: '#1c1430', glow: '#ffb347', slot: 'rgba(255,214,150,.35)' },
  ivy: { top: '#2f6b5a', bot: '#173d34', glow: '#d8f5c8', slot: 'rgba(230,255,220,.35)' },
  tide: { top: '#263a7a', bot: '#121a40', glow: '#cfe0ff', slot: 'rgba(220,232,255,.35)' },
};
let tableCv = null, tableKey = '';
export function tableImage(id, W, H, px) {
  const key = `${id}|${W}|${H}|${px}`;
  if (tableCv && tableKey === key) return tableCv;
  tableKey = key; tableCv = document.createElement('canvas');
  tableCv.width = Math.ceil(W * px); tableCv.height = Math.ceil(H * px);
  const c = tableCv.getContext('2d'); c.scale(px, px);
  paintTable(c, id, W, H);
  return tableCv;
}
function paintTable(c, id, W, H) {
  const L = TABLE_LOOK[id] || TABLE_LOOK.studio;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, L.top); g.addColorStop(1, L.bot);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  if (id === 'studio') {
    // walnut planks with grain
    for (let x = 0; x < W; x += 72) {
      c.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.08})`; c.fillRect(x, 0, 72, H);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, 0, 1.5, H);
      c.strokeStyle = 'rgba(255,220,170,.08)'; c.lineWidth = 1;
      for (let k = 0; k < 9; k++) {
        const gx = x + 6 + rnd() * 60; c.beginPath(); c.moveTo(gx, 0);
        for (let y = 0; y <= H; y += 20) c.lineTo(gx + Math.sin(y * 0.02 + k) * 3 + (rnd() - 0.5) * 1.5, y);
        c.stroke();
      }
      for (let k = 0; k < 2; k++) { const kx = x + 12 + rnd() * 48, ky = rnd() * H; c.strokeStyle = 'rgba(30,12,4,.25)'; c.beginPath(); c.ellipse(kx, ky, 4 + rnd() * 3, 9 + rnd() * 6, 0, 0, Math.PI * 2); c.stroke(); }
    }
  } else if (id === 'rose') {
    // linen weave
    c.globalAlpha = 0.1; c.fillStyle = '#ffffff';
    for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
    c.fillStyle = '#5a1f33'; for (let x = 0; x < W; x += 3) c.fillRect(x, 0, 1, H);
    c.globalAlpha = 0.12; c.fillStyle = '#ffffff';
    for (let i = 0; i < 40; i++) { const x = rnd() * W, y = rnd() * H; suitPath(c, 0, x, y, 6 + rnd() * 8); c.fill(); }
    c.globalAlpha = 1;
  } else if (id === 'lantern') {
    for (let i = 0; i < 46; i++) {
      const x = rnd() * W, y = rnd() * H, r = 6 + rnd() * 26;
      const rg = c.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(255,${150 + Math.floor(rnd() * 80)},80,${0.12 + rnd() * 0.16})`); rg.addColorStop(1, 'rgba(255,160,80,0)');
      c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  } else if (id === 'ivy') {
    c.fillStyle = 'rgba(200,255,190,.07)';
    for (let i = 0; i < 70; i++) {
      const x = rnd() * W, y = rnd() * H, s = 6 + rnd() * 9, a = rnd() * 6;
      c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s, -s * 0.2, 0, s); c.quadraticCurveTo(-s, -s * 0.2, 0, -s); c.fill(); c.restore();
    }
    c.strokeStyle = 'rgba(200,255,190,.08)'; c.lineWidth = 1.5;
    for (let k = 0; k < 6; k++) { c.beginPath(); let x = rnd() * W; c.moveTo(x, 0); for (let y = 0; y <= H; y += 30) { x += (rnd() - 0.5) * 30; c.lineTo(x, y); } c.stroke(); }
  } else if (id === 'tide') {
    c.strokeStyle = 'rgba(200,220,255,.08)'; c.lineWidth = 1.2;
    for (let y = 20; y < H; y += 22) { c.beginPath(); for (let x = 0; x <= W; x += 6) c.lineTo(x, y + Math.sin(x * 0.05 + y) * 4); c.stroke(); }
    c.fillStyle = 'rgba(255,240,200,.7)';
    for (let i = 0; i < 50; i++) { c.beginPath(); c.arc(rnd() * W, rnd() * H * 0.9, 0.4 + rnd() * 0.9, 0, Math.PI * 2); c.fill(); }
  }
  // a soft light over the middle and a vignette
  const rg = c.createRadialGradient(W / 2, H * 0.35, 20, W / 2, H * 0.45, Math.max(W, H) * 0.8);
  rg.addColorStop(0, hexA(L.glow, 0.16)); rg.addColorStop(0.55, hexA(L.glow, 0)); rg.addColorStop(1, 'rgba(0,0,0,.42)');
  c.fillStyle = rg; c.fillRect(0, 0, W, H);
}
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
export { rr };

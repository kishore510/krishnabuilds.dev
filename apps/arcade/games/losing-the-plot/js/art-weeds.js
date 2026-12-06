// The weeds besides couch, side-on, above and below ground: groundsel
// (toothed leaves, yellow-tipped heads, white puffs), chickweed (a sprawl
// of small paired leaves and star flowers), hairy bittercress (a rosette,
// tiny white flowers, slender pods), dandelion (a toothed rosette, a yellow
// head, a seed clock, a fat tap root) and bindweed (arrow leaves twining,
// white trumpets, brittle white roots deep down). Learn their seedlings:
// groundsel's are purple underneath, bittercress's round, chickweed's
// pointed and paired.
import { P, WEEDS } from './data.js';
import { weedStageIndex, weedHeight } from './weeds.js';
import { OUT, ell, stroke, mix, hash, clamp, lerp } from './gfx.js';
import { U, BU } from './art.js';
import { blade, scallop } from './art-crops.js';

const TAU = Math.PI * 2;
function curve(c, x0, y0, cx, cy, x1, y1, w, col, lw = 1.2) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); stroke(c, w + lw * 2, OUT); stroke(c, w, col); }
// a dandelion-style leaf: long, with backward-pointing teeth
function toothed(c, x, y, a, L, W, col, teeth = 4, lw = 1.2) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(0, 0);
  for (let i = 1; i <= teeth; i++) { const f = i / (teeth + 0.6), w = W * (0.45 + 0.55 * f); c.lineTo(L * (f - 0.12), -w * 0.45); c.lineTo(L * (f - 0.02), -w); }
  c.quadraticCurveTo(L * 1.02, -W * 0.5, L, 0);
  for (let i = teeth; i >= 1; i--) { const f = i / (teeth + 0.6), w = W * (0.45 + 0.55 * f); c.lineTo(L * (f - 0.02), w); c.lineTo(L * (f - 0.12), w * 0.45); }
  c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = lw; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  c.beginPath(); c.moveTo(1, 0); c.lineTo(L * 0.9, 0); stroke(c, 0.7, mix(col, '#ffffff', 0.35));
  c.restore();
}

export function weedTop(c, w, o = {}) { if (w.top) (TOP[w.kind])(c, w, o); }
export function weedRoots(c, w) { (ROOT[w.kind])(c, w); }
export const WBOX = { groundsel: [40, 70], chickweed: [55, 30], bittercress: [30, 50], dandelion: [55, 90], bindweed: [60, 170] };
const TOP = {}, ROOT = {};

// ---------- groundsel ----------
TOP.groundsel = (c, w, o) => {
  const si = weedStageIndex(w), h = weedHeight(w) * U, droop = o.droop || 0;
  if (si === 0) { // seedling: two narrow seed leaves, purple underneath
    const s = clamp(w.gdd / 45, 0.4, 1);
    curve(c, 0, 0, 0, -3, 0, -4 * s, 0.8, '#9aaa72', 0.9);
    blade(c, 0, -4 * s, Math.PI + 0.5, 7 * s, 1.8 * s, '#9a6aa0', 'lance', 0.9, false); blade(c, 0, -4 * s, -0.5, 7 * s, 1.8 * s, '#8aa05a', 'lance', 0.9, false);
    return;
  }
  const spent = si >= 4;
  const col = spent ? '#9a9a5a' : '#5f8a3a', lt = spent ? '#b0a86a' : '#7da64e';
  curve(c, 0, 0, 2, -h * 0.5, 0, -h, 1.8, spent ? '#a08a5a' : '#8a7a9a', 1.1);
  const n = 3 + Math.min(4, si * 2);
  for (let i = 0; i < n; i++) { const f = i / n, y = -h * f * 0.75 - 2, s = i % 2 ? 1 : -1; toothed(c, 0, y, -Math.PI / 2 + s * (1.15 - f * 0.4 + droop * 0.4), (7 - f * 3) * U * 0.9, 2.4 * U * 0.9, i % 2 ? col : lt, 3); }
  if (si >= 2) { // the flower heads: cylinders of green bracts tipped black, a yellow tuft; then white puffs
    for (let j = 0; j < 5; j++) {
      const a = -Math.PI / 2 + (j - 2) * 0.32, fx = Math.cos(a) * 10, fy = -h + Math.sin(a) * 8 - 2;
      curve(c, 0, -h + 6, fx * 0.5, fy + 4, fx, fy, 0.8, '#7a8a52', 0.9);
      if (si >= 3) { for (let q = 0; q < 7; q++) ell(c, fx + Math.cos(q * 0.9) * 3, fy - 3 + Math.sin(q * 0.9) * 2.4, 2.2, 2.2, '#fbf7ee', 0.7); }
      else { c.beginPath(); c.rect(fx - 1.8, fy - 6, 3.6, 6); c.fillStyle = '#6f9a4a'; c.fill(); stroke(c, 0.9); c.beginPath(); c.moveTo(fx - 1.8, fy - 6); c.lineTo(fx + 1.8, fy - 6); stroke(c, 1.2, '#2b1a10'); ell(c, fx, fy - 7, 1.6, 1.2, '#f2d03a', 0.6); }
    }
  }
};
ROOT.groundsel = (c, w) => {
  const d = clamp(3 + w.gdd / 25, 3, 12) * BU;
  curve(c, 0, 0, 1, d * 0.5, 0, d, 1, P.root, 0.9);
  for (let i = 0; i < 3; i++) curve(c, 0, d * 0.3, (i - 1) * 6, d * 0.5, (i - 1) * 9, d * 0.75, 0.6, P.root, 0.8);
};

// ---------- chickweed ----------
TOP.chickweed = (c, w) => {
  const si = weedStageIndex(w);
  if (si === 0) { const s = clamp(w.gdd / 40, 0.4, 1); curve(c, 0, 0, 0, -2, 0, -3 * s, 0.7, '#a8b88a', 0.8); blade(c, 0, -3 * s, Math.PI + 0.4, 4 * s, 1.3 * s, '#8fb05a', 'lance', 0.8, false); blade(c, 0, -3 * s, -0.4, 4 * s, 1.3 * s, '#8fb05a', 'lance', 0.8, false); return; }
  const spread = clamp(w.gdd / 4, 10, 48) * U * 0.5, spent = si >= 4, col = spent ? '#a8a86a' : '#7fa64e', lt = spent ? '#b8b07a' : '#9cc061';
  // sprawling stems along the ground, paired small pointed leaves
  for (let s = 0; s < 4; s++) {
    const dir = s % 2 ? 1 : -1, len = spread * (0.6 + hash(w.v + s) * 0.4), lift = 4 + hash(w.v * 3 + s) * 6;
    curve(c, 0, -1, dir * len * 0.5, -lift - 2, dir * len, -lift * 0.4, 0.8, '#a8b88a', 0.8);
    for (let j = 1; j <= 4; j++) {
      const f = j / 5, x = dir * len * f, y = -lift * (1 - Math.abs(f - 0.5) * 1.4) - 1;
      blade(c, x, y, -Math.PI / 2 - 0.7, 4, 1.8, j % 2 ? col : lt, 'oval', 0.8, false); blade(c, x, y, -Math.PI / 2 + 0.7, 4, 1.8, j % 2 ? lt : col, 'oval', 0.8, false);
      if (si >= 2 && (j + s) % 3 === 0) { for (let q = 0; q < 5; q++) ell(c, x + Math.cos(q * 1.26) * 1.6, y - 4 + Math.sin(q * 1.26) * 1.6, 1.1, 0.7, '#fbf7ee', 0.5, q * 1.26); }
    }
  }
};
ROOT.chickweed = (c, w) => { for (let i = 0; i < 5; i++) curve(c, 0, 0, (i - 2) * 3, 8, (i - 2) * 6, 14 + hash(w.v + i) * 8, 0.6, P.root, 0.8); };

// ---------- hairy bittercress ----------
TOP.bittercress = (c, w) => {
  const si = weedStageIndex(w), h = weedHeight(w) * U;
  if (si === 0) { const s = clamp(w.gdd / 40, 0.4, 1); curve(c, 0, 0, 0, -2, 0, -3 * s, 0.7, '#a8b88a', 0.8); ell(c, -2.6 * s, -3.5 * s, 2 * s, 1.6 * s, '#7fa64e', 0.8); ell(c, 2.6 * s, -3.5 * s, 2 * s, 1.6 * s, '#7fa64e', 0.8); return; }
  const spent = si >= 4;
  // a flat rosette of leaves made of small round leaflets
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i / 5 - 0.5) * 2.8, L = 7 * U * 0.7, ex = Math.cos(a) * L, ey = Math.min(-0.5, Math.sin(a) * L * 0.4);
    curve(c, 0, -1, ex * 0.5, ey - 1, ex, ey, 0.6, '#8aa05a', 0.8);
    for (let q = 1; q <= 3; q++) ell(c, ex * q / 3, ey * q / 3 - 1.4, 1.6 + q * 0.3, 1.4 + q * 0.3, spent ? '#a8a86a' : q === 3 ? '#5f8a3a' : '#6f9a42', 0.8);
  }
  if (si >= 2) {
    for (let s = 0; s < 3; s++) {
      const x = (s - 1) * 5, top = -h * (0.85 + hash(w.v + s) * 0.2);
      curve(c, 0, -2, x, top * 0.5, x * 1.4, top, 0.7, '#7a8a52', 0.8);
      if (si === 2 || hash(w.v * 5 + s) < 0.5) for (let q = 0; q < 4; q++) ell(c, x * 1.4 + (q - 1.5) * 1.6, top - 1 - (q % 2), 1, 1, '#fbf7ee', 0.5);
      if (si >= 3) for (let q = 0; q < 5; q++) { const py = top * (0.4 + q * 0.11), px = x * 1.4 * (0.4 + q * 0.11), s2 = q % 2 ? 1 : -1; curve(c, px, py, px + s2 * 3, py - 4, px + s2 * 2, py - 10, 0.7, spent ? '#b9a46a' : '#8fae5a', 0.7); }
    }
  }
};
ROOT.bittercress = (c, w) => { const d = clamp(3 + w.gdd / 30, 3, 9) * BU; curve(c, 0, 0, 1, d * 0.5, 0, d, 0.8, P.root, 0.8); };

// ---------- dandelion ----------
TOP.dandelion = (c, w, o) => {
  const si = weedStageIndex(w), droop = o.droop || 0;
  if (si === 0 && w.gdd < 30) { const s = clamp(w.gdd / 30, 0.4, 1); ell(c, -3 * s, -3 * s, 2.4 * s, 1.6 * s, '#7fa64e', 0.9, 0.4); ell(c, 3 * s, -3 * s, 2.4 * s, 1.6 * s, '#7fa64e', 0.9, -0.4); return; }
  const L = (si === 0 ? 5 : si === 1 ? 9 : 14) * U * 0.8 * (0.6 + 0.4 * w.vigor + (w.root / 22) * 0.1);
  const n = si <= 1 ? 4 : 8;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * (2.5 + droop * 0.4);
    toothed(c, 0, -1, a, L * (0.75 + hash(w.v + i) * 0.35), L * 0.2, i % 2 ? '#5f8a3a' : '#6f9a42', 4);
  }
  if (si >= 3) {
    // a hollow stalk with a yellow head, then the white clock
    const H = weedHeight(w) * U;
    for (let s = 0; s < (si >= 4 ? 2 : 1); s++) {
      const x = s ? 12 : -4, top = -H * (s ? 0.8 : 1);
      curve(c, 0, -2, x * 0.4, top * 0.5, x, top, 1.4, '#9aa87a', 1);
      if (si >= 4 && s === 0) { c.beginPath(); for (let q = 0; q < 26; q++) { const a = (q / 26) * TAU; c.moveTo(x, top); c.lineTo(x + Math.cos(a) * 11, top + Math.sin(a) * 11); } stroke(c, 0.6, '#d8d2c0'); for (let q = 0; q < 26; q++) { const a = (q / 26) * TAU; ell(c, x + Math.cos(a) * 11, top + Math.sin(a) * 11, 1.6, 1.6, 'rgba(255,255,255,.92)'); } ell(c, x, top, 2, 2, '#c9b98a', 0.8); }
      else { for (let q = 0; q < 14; q++) { const a = (q / 14) * TAU; blade(c, x, top, a, 7, 1.4, '#f6c62a', 'lance', 0.6, false); } ell(c, x, top, 3.4, 3.4, '#f2b01a', 0.9); }
    }
  }
};
ROOT.dandelion = (c, w) => {
  const len = w.root * BU, r = clamp(w.root / 22, 0.25, 1) * 2.2 * BU;
  // a fat, tan tap root; a snapped one shows its broken top
  const top = w.top ? 0 : 2 * BU;
  c.beginPath(); c.moveTo(-r, top); c.bezierCurveTo(-r, top + len * 0.4, -r * 0.3, top + len * 0.85, 0, top + len); c.bezierCurveTo(r * 0.3, top + len * 0.85, r, top + len * 0.4, r, top); c.closePath();
  c.fillStyle = '#d9c39a'; c.fill(); stroke(c, 1.3);
  for (let i = 1; i < 6; i++) { const y = top + (i / 6) * len * 0.9; c.beginPath(); c.moveTo(-r * (1 - i / 7) * 0.7, y); c.lineTo(r * (1 - i / 7) * 0.2, y + 2); stroke(c, 0.7, '#a8895a'); }
  for (let i = 0; i < 4; i++) { const y = top + (0.3 + i * 0.16) * len, s = i % 2 ? 1 : -1; curve(c, s * r * 0.7, y, s * (r + 6), y + 4, s * (r + 10), y + 12, 0.6, P.root, 0.8); }
  if (!w.top) { c.beginPath(); c.moveTo(-r, top); c.lineTo(-r * 0.3, top - 3); c.lineTo(r * 0.2, top + 1); c.lineTo(r, top - 2); stroke(c, 1.6, '#9a7a50'); }
};

// ---------- bindweed ----------
TOP.bindweed = (c, w, o) => {
  const si = weedStageIndex(w), H = weedHeight(w) * U * (0.6 + 0.4 * w.vigor), droop = o.droop || 0;
  if (si === 0) { const s = clamp(w.gdd / 60, 0.4, 1), h = 12 * s; curve(c, 0, 0, 3, -h * 0.6, 1, -h, 1.2, '#b8a87a', 1); c.beginPath(); c.arc(-1, -h, 2.6, 0, Math.PI * 1.4); stroke(c, 1.2, '#9aa86a'); blade(c, 1, -h + 3, -0.3, 6 * s, 2.4 * s, '#5f8a3a', 'heart', 0.9, false); return; }
  // it twines: anticlockwise spirals up whatever is near (here, a stake of its own making)
  const n = Math.max(4, Math.round(H / 8)), pts = [];
  for (let i = 0; i <= n; i++) { const f = i / n; pts.push([Math.sin(i * 1.4 + w.v) * 6 * (0.5 + f * 0.6), -f * H]); }
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) c.lineTo(q[0], q[1]); stroke(c, 3.6, OUT); stroke(c, 1.6, '#9a8a5a');
  for (let i = 1; i <= n; i++) {
    const [x, y] = pts[i], s = (i + w.v) % 2 ? 1 : -1;
    // arrowhead leaves on short stalks
    const a = -Math.PI / 2 + s * (1.2 - droop * -0.4), lx = x + Math.cos(a) * 6, ly = y + Math.sin(a) * 6;
    curve(c, x, y, x + s * 3, y - 2, lx, ly, 0.7, '#8a9a5a', 0.8);
    c.save(); c.translate(lx, ly); c.rotate(a + Math.PI / 2 * s * 0.2);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-5, 3); c.lineTo(-3, -2); c.quadraticCurveTo(0, -10, 0, -13); c.quadraticCurveTo(0, -10, 3, -2); c.lineTo(5, 3); c.closePath();
    c.fillStyle = i % 2 ? '#5f8a3a' : '#6f9a42'; c.fill(); stroke(c, 1); c.restore();
    if (si >= 3 && i % 3 === 1) { c.save(); c.translate(x - s * 6, y - 2); c.rotate(-s * 0.6); c.beginPath(); c.moveTo(0, 0); c.lineTo(-5, -10); c.quadraticCurveTo(0, -13, 5, -10); c.closePath(); c.fillStyle = '#fbf7ee'; c.fill(); stroke(c, 1.1); ell(c, 0, -10.5, 5, 2, '#f4eedc', 0.9); c.restore(); }
  }
};
ROOT.bindweed = (c, w) => {
  // brittle white roots: one plunges deep, others run sideways and branch
  const d = WEEDS.bindweed.root * BU * (0.7 + 0.3 * w.vigor), seed = w.id;
  c.save();
  const root = (x0, y0, x1, y1, wd) => { c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo(lerp(x0, x1, 0.3), y0 + 6, lerp(x0, x1, 0.7), y1 - 6, x1, y1); stroke(c, wd + 2.4, OUT); stroke(c, wd, '#f6f0e0'); };
  root(0, 0, 4, d, 2.8);
  for (let i = 0; i < 4; i++) { const y = d * (0.3 + i * 0.15), s = (i + seed) % 2 ? 1 : -1, L = 40 + hash(seed + i) * 50; root(2, y, s * L, y + 10 + hash(seed * 3 + i) * 20, 2.2); if (!w.top && i === 0) { c.beginPath(); c.moveTo(-3, 6); c.lineTo(0, 2); c.lineTo(3, 6); stroke(c, 1.6, '#9a7a50'); } }
  c.restore();
};

// ---------- the plan view: weeds from above ----------
export function weedAbove(c, w, x, y, winter) {
  if (!w.top) return;
  const si = weedStageIndex(w), r = 1.4 + si * 0.8;
  const col = { groundsel: '#5f8a3a', chickweed: '#9cc061', bittercress: '#6f9a42', dandelion: '#4f7a32', bindweed: '#7a9a4a' }[w.kind];
  ell(c, x, y, r, r * 0.9, winter ? mix(col, '#9aa65a', 0.4) : col, 0.9);
  if (w.stage === 'seeding') ell(c, x + 0.5, y - 0.5, r * 0.55, r * 0.55, '#fbf7ee', 0.7);
  else if (w.stage === 'flowering') ell(c, x + 0.5, y - 0.5, r * 0.45, r * 0.45, w.kind === 'dandelion' || w.kind === 'groundsel' ? '#f2c23a' : '#fbf7ee', 0.6);
}

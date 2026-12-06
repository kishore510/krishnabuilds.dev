// The other eleven crops, drawn side-on at every stage above and below
// ground, in the broad bean's detail (art.js). Each crop has a top (drawn at
// the origin, ground at y 0, up negative, in U per cm) and roots (BU per
// cm). Shapes follow the real plant: pea tendrils and stipules, the runner's
// twining stem on its cane, kale's curled leaves, the cabbage heart, carrot
// fern, parsnip's toothed leaflets, beetroot's red veins, onion tubes,
// potato haulm with tubers on stolons, the courgette's lobed leaves and
// lettuce hearting up and bolting.
import { P, CROPS } from './data.js';
import { stageIndex, stageT, heightOf, indexOfStage } from './crops.js';
import { OUT, ell, stroke, mix, hash, clamp, lerp } from './gfx.js';
import { U, BU, beanTop, beanRoots } from './art.js';

const TAU = Math.PI * 2;
// ---------- shared shapes ----------
// a leaf blade from (x, y) along angle a (0 = right, -PI/2 = up)
export function blade(c, x, y, a, L, W, col, shape = 'oval', lw = 1.3, vein = true) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(0, 0);
  if (shape === 'lance') { c.quadraticCurveTo(L * 0.4, -W, L, 0); c.quadraticCurveTo(L * 0.4, W, 0, 0); }
  else if (shape === 'heart') { c.bezierCurveTo(-W * 0.5, -W * 1.2, L * 0.55, -W * 1.25, L, 0); c.bezierCurveTo(L * 0.55, W * 1.25, -W * 0.5, W * 1.2, 0, 0); }
  else if (shape === 'round') { c.bezierCurveTo(L * 0.05, -W * 1.1, L, -W * 1.1, L, 0); c.bezierCurveTo(L, W * 1.1, L * 0.05, W * 1.1, 0, 0); }
  else { c.bezierCurveTo(L * 0.15, -W, L * 0.75, -W, L, 0); c.bezierCurveTo(L * 0.75, W, L * 0.15, W, 0, 0); }
  c.closePath(); c.fillStyle = col; c.fill();
  if (lw) { c.lineWidth = lw; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); }
  if (vein) { c.beginPath(); c.moveTo(L * 0.05, 0); c.lineTo(L * 0.86, 0); stroke(c, 0.7, typeof vein === 'string' ? vein : mix(col, '#2b1a10', 0.35)); }
  c.restore();
}
// a blade with a wavy (scalloped, curled or toothed) edge: kale, cabbage, lettuce, parsnip
export function scallop(c, x, y, a, L, W, col, n = 10, amp = 0.15, lw = 1.3, seed = 0) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath();
  const N = 48;
  for (let i = 0; i <= N; i++) {
    const th = (i / N) * TAU, r = 1 + amp * Math.sin(th * n + seed) * (0.6 + 0.4 * Math.sin(th * 3 + seed));
    const px = L / 2 + Math.cos(th) * (L / 2) * r, py = Math.sin(th) * W * r;
    if (i) c.lineTo(px, py); else c.moveTo(px, py);
  }
  c.closePath(); c.fillStyle = col; c.fill();
  if (lw) { c.lineWidth = lw; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); }
  c.restore();
}
function line(c, pts, w, col, lw = 1.3) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) c.lineTo(q[0], q[1]);
  stroke(c, w + lw * 2, OUT); stroke(c, w, col);
}
function curve(c, x0, y0, cx, cy, x1, y1, w, col, lw = 1.3) {
  c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); stroke(c, w + lw * 2, OUT); stroke(c, w, col);
}
const ROOT = P.root;
// the seed (or set, or seed potato) and its first root and shoot, below ground
function seedBelow(c, p, k, si, t, o = {}) {
  const sd = k.depth * BU, r = Math.max(1.2, o.r || 0.5) * BU;
  if (si === 0) { ell(c, 0, sd, r, r * 0.75, o.col || '#c9b98a', 1.1, 0.3); return; }
  const rl = (2 + 7 * t) * BU;
  curve(c, 0, sd, 2, sd + rl * 0.6, 0, sd + rl, 1.3, ROOT);
  if (t > 0.35) { const sl = ((t - 0.35) / 0.65) * (sd - 1); curve(c, 0, sd - r * 0.4, 1.5, sd - sl * 0.6, -1, sd - sl, 1.6, o.shoot || '#e9e1b0'); }
  ell(c, 0, sd, r, r * 0.75, o.col || '#c9b98a', 1.1, 0.3);
}
// a fibrous root system: n roots fanning down to `depth` (world units)
function fibrous(c, x, y0, depth, spread, n, seed, col = ROOT, w = 1.1) {
  for (let i = 0; i < n; i++) {
    const h = hash(seed * 7 + i), a = (i / Math.max(1, n - 1) - 0.5) * 1.6 + (h - 0.5) * 0.4;
    const l = depth * (0.55 + h * 0.45);
    const ex = x + Math.sin(a) * spread * (0.5 + h * 0.5), ey = y0 + Math.cos(a * 0.6) * l;
    c.beginPath(); c.moveTo(x, y0); c.quadraticCurveTo(x + Math.sin(a) * spread * 0.2, y0 + l * 0.5, ex, ey);
    stroke(c, w + 1.4, OUT); stroke(c, w, col);
    if (l > 30 && h > 0.4) { const mx = lerp(x, ex, 0.6), my = lerp(y0, ey, 0.6); c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + (h - 0.5) * 14, my + 8 + h * 6); stroke(c, 1.8, OUT); stroke(c, 0.7, col); }
  }
}
// nodules on legume roots
function nodules(c, x, y, n, seed, over) { for (let i = 0; i < n; i++) ell(c, x + (hash(seed + i) - 0.5) * 16, y + hash(seed * 3 + i) * 30, 1.8, 1.5, over ? '#b9a08a' : P.nodule, 0.9); }
const overOf = (p, k) => (p.stage === 'over' ? clamp((p.gdd - k.stages.find((s) => s.id === 'over').at) / 200, 0.25, 1) : 0);
const yellow = (col, over) => (over ? mix(col, over > 0.6 ? '#8a6a3a' : '#c9b04a', over) : col);

// ---------- dispatch ----------
const TOPS = {}, ROOTS = {};
export function cropTop(c, p, o = {}) { (TOPS[p.crop] || beanTop)(c, p, o); }
export function cropRoots(c, p) { (ROOTS[p.crop] || beanRoots)(c, p); }
// sprite boxes for the side view: half width and height above, in world units
export const BOX = {
  bean: [80, 220], pea: [60, 200], runner: [90, 380], kale: [95, 190], cabbage: [90, 110], carrot: [50, 110],
  parsnip: [70, 140], beet: [55, 90], onion: [45, 90], potato: [100, 140], courgette: [150, 130], lettuce: [60, 130], greenman: [55, 100],
};
export const ROOTBOX = { bean: [75, 170], pea: [60, 120], runner: [80, 150], kale: [80, 150], cabbage: [80, 140], carrot: [40, 130], parsnip: [45, 170], beet: [45, 110], onion: [40, 70], potato: [100, 130], courgette: [100, 140], lettuce: [50, 90], greenman: [50, 110] };

// ---------- pea: tendrils, big stipules, white flowers, flat then fat pods ----------
TOPS.pea = (c, p, o) => {
  const k = CROPS.pea, si = stageIndex(p), t = stageT(p), over = overOf(p, k), droop = o.droop || 0;
  if (si <= 1) return;
  const h = heightOf(p) * U, col = yellow('#86b05a', over), lt = yellow('#b5d08a', over);
  if (si === 2 && t < 0.4) { curve(c, 0, 0, 2, -8, -2, -10, 2, '#a9c27a'); blade(c, -2, -10, Math.PI + 0.4, 4, 2, lt, 'oval', 1); return; }
  // twiggy pea sticks behind it, once it is climbing
  if (si >= 3 && p.sup !== 0) { c.save(); c.globalAlpha = 0.9; line(c, [[-6, 4], [-4, -h * 0.6], [-10, -h * 1.05]], 1.6, P.woodDk, 1); line(c, [[-4, -h * 0.5], [6, -h * 0.85]], 1, P.woodDk, 0.9); line(c, [[-5, -h * 0.25], [-16, -h * 0.55]], 1, P.woodDk, 0.9); c.restore(); }
  const n = clamp(Math.round(h / (6 * U)) + 1, 2, 14), pts = [[0, 0]];
  for (let i = 1; i <= n; i++) pts.push([Math.sin(i * 1.3 + p.v) * 2.2 + (i % 2 ? 1 : -1), -(i * h) / n]);
  line(c, pts, clamp(1.2 + h / 120, 1.3, 2.4), yellow('#9bbd6a', over), 1.2);
  const podTop = si >= 6 ? n * 0.7 : 0;
  for (let i = 1; i <= n; i++) {
    const [x, y] = pts[i], side = (i + p.v) % 2 ? 1 : -1, s = i <= 1 ? 0.6 : 1 - (i / n) * 0.3, dead = over && i / n < over * 0.8;
    // the stipules hug the stem; a pair of leaflets out on a stalk, then a tendril
    if (!dead) {
      blade(c, x, y, Math.PI / 2 + side * 1.2 + droop * 0.3, 5.4 * U * s, 3.8 * U * s, lt, 'round', 1.1, false);
      const a = -Math.PI / 2 + side * (1.05 - droop * 0.5), lx = x + Math.cos(a) * 6 * U * s, ly = y + Math.sin(a) * 6 * U * s;
      curve(c, x, y, x + side * 3, y - 3, lx, ly, 0.9, '#9bbd6a', 1);
      blade(c, lx, ly, a - side * 0.5 + droop * 0.6, 5.2 * U * s, 2.6 * U * s, col, 'oval', 1.1);
      blade(c, lx, ly, a + side * 0.6 + droop * 0.6, 4.8 * U * s, 2.4 * U * s, lt, 'oval', 1.1);
      if (i >= 2 && !over) { const tx = lx + side * 6, ty = ly - 8; c.beginPath(); c.moveTo(lx, ly); c.quadraticCurveTo(tx, ty + 4, tx, ty); c.arc(tx - side * 2, ty, 2, 0, Math.PI * 1.5 * side); stroke(c, 0.9, '#9bbd6a'); }
    }
    if (si >= 5 && si < 7 && i > n * 0.45 && i < n && (i + p.v) % 2 === 0 && !(si >= 6 && i < podTop)) { // flowers
      const fx = x - side * 5, fy = y - 2;
      ell(c, fx, fy, 5, 4, '#fbf7ee', 1.1, side * 0.4); ell(c, fx - side * 3.4, fy + 1.5, 3, 2.6, '#f2eedc', 1, side * 0.4);
    }
    if (si >= 6 && i > n * 0.3 && i <= podTop && (p.bare ? (i + p.v) % 3 === 0 : (i + p.v) % 3 !== 1)) { // pods hang from the axils
      const plump = si === 6 ? 0.6 + 0.4 * t : 1.1, L = (7 + 4 * plump) * U;
      c.save(); c.translate(x - side * 2, y + 2); c.rotate(side > 0 ? Math.PI / 2 + 0.5 : Math.PI / 2 - 0.5);
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(L * 0.2, -4.4 * plump, L * 0.8, -4.6 * plump, L, 0); c.bezierCurveTo(L * 0.8, 3.4 * plump, L * 0.2, 3.6 * plump, 0, 0);
      c.fillStyle = si >= 8 ? mix('#a8b86a', '#c9b98a', over) : si === 7 ? '#7fb04e' : '#9cc46a'; c.fill(); stroke(c, 1.1);
      if (si >= 7) for (let j = 1; j < 5; j++) ell(c, (j / 5) * L, -0.3, 2 * plump, 2 * plump, '#a7cf72', 0.6);
      c.restore();
    }
  }
};
ROOTS.pea = (c, p) => {
  const k = CROPS.pea, si = stageIndex(p), t = stageT(p);
  if (si <= 1) { seedBelow(c, p, k, si, t, { r: 0.6, col: '#c3c48a' }); return; }
  const d = clamp(8 + p.gdd / 14, 10, 32) * BU;
  curve(c, 0, 0, 2, d * 0.5, 0, d, 1.4, ROOT);
  fibrous(c, 0, 4 * BU, d * 0.7, 30, clamp(Math.round(p.gdd / 90), 2, 6), p.v);
  if (si >= 3) nodules(c, 0, 10 * BU, clamp(Math.round(p.gdd / 120), 2, 5), p.v, p.stage === 'over');
};

// ---------- runner bean: a cane, a twining stem, heart leaflets, scarlet flowers ----------
TOPS.runner = (c, p, o) => {
  const k = CROPS.runner, si = stageIndex(p), t = stageT(p), over = overOf(p, k), droop = o.droop || 0;
  if (si <= 1) return;
  const h = heightOf(p) * U, col = yellow('#6f9a48', over), lt = yellow('#93b86a', over);
  if (si === 2 && t < 0.45) { curve(c, 0, 0, 2, -12, -2, -16, 3, '#a9b86a'); ell(c, -5, -15, 3.4, 2.2, lt, 1, 0.3); return; }
  // the cane, put in when it was sown (with none, it sprawls on the ground)
  if (p.sup !== 0) {
    line(c, [[3, 6], [4, -200 * U]], 2.6, '#c9a46a', 1.3);
    for (let y = -30; y > -200 * U; y -= 26) { c.beginPath(); c.moveTo(1.5, y); c.lineTo(6.5, y); stroke(c, 0.8, '#8a6a3a'); }
  }
  // the stem winds round it, anticlockwise as they do
  const n = Math.max(3, Math.round(h / 9)), pts = [];
  for (let i = 0; i <= n; i++) { const y = -(i * h) / n; pts.push([4 + Math.sin(i * 0.9 + p.v) * 5, y]); }
  line(c, pts, 1.6, yellow('#7fa050', over), 1.1);
  for (let i = 2; i <= n; i += 2) {
    const [x, y] = pts[i], side = (i / 2 + p.v) % 2 ? 1 : -1, s = 0.8 + 0.3 * hash(p.v + i), dead = over && i / n < over;
    if (dead) continue;
    // trifoliate: three heart-shaped leaflets on a stalk
    const a = -Math.PI / 2 + side * (1.15 - droop * 0.6), lx = x + Math.cos(a) * 8 * U * s, ly = y + Math.sin(a) * 8 * U * s;
    curve(c, x, y, x + side * 6, y - 6, lx, ly, 1, '#7fa050', 1);
    blade(c, lx, ly, a + droop * 0.5, 7 * U * s, 4.6 * U * s, col, 'heart', 1.2);
    blade(c, lx, ly, a - side * 1.1 + droop * 0.5, 5.6 * U * s, 3.6 * U * s, lt, 'heart', 1.2);
    blade(c, lx, ly, a + side * 1.1 + droop * 0.5, 5.6 * U * s, 3.6 * U * s, col, 'heart', 1.2);
    if (si >= 5 && i > n * 0.25 && (i + p.v) % 3 !== 0) {
      // scarlet flower sprays; pods take their place
      const fx = x - side * 10, fy = y - 4;
      if (si === 5 || (si === 6 && i > n * 0.6)) for (let j = 0; j < 4; j++) ell(c, fx - side * j * 3, fy - j * 4, 2.6, 2.2, j % 2 ? '#e2412e' : '#d8543a', 1);
      else if (si >= 6 && !(p.bare && (i + p.v) % 2)) {
        const L = (si === 6 ? 18 : 15) * U * (0.85 + hash(p.v * 3 + i) * 0.3);
        c.save(); c.translate(fx, fy); c.rotate(Math.PI / 2 + side * 0.12);
        c.beginPath(); c.moveTo(0, -1.8); c.lineTo(L, -2.2); c.quadraticCurveTo(L + 3, 0, L - 1, 2.4); c.lineTo(0, 2); c.closePath();
        c.fillStyle = p.stage === 'over' ? mix('#7aa04a', '#b9a46a', over) : '#7aa04a'; c.fill(); stroke(c, 1.1);
        for (let j = 1; j < 6; j++) { c.beginPath(); c.moveTo((j / 6) * L, -1.8); c.lineTo((j / 6) * L + 1, 1.8); stroke(c, 0.5, '#5f8a3a'); }
        c.restore();
      }
    }
  }
};
ROOTS.runner = (c, p) => {
  const k = CROPS.runner, si = stageIndex(p), t = stageT(p);
  if (si <= 1) { seedBelow(c, p, k, si, t, { r: 1.2, col: '#b05a8a' }); return; }
  const d = clamp(10 + p.gdd / 10, 12, 42) * BU;
  curve(c, 0, 0, 3, d * 0.5, 0, d, 2.4, ROOT);
  fibrous(c, 0, 5 * BU, d * 0.75, 50, clamp(Math.round(p.gdd / 60), 3, 7), p.v, ROOT, 1.3);
  if (si >= 3) nodules(c, 0, 12 * BU, clamp(Math.round(p.gdd / 90), 2, 6), p.v, p.stage === 'over');
};

// ---------- brassicas: heart-notched seed leaves, then kale's curls or a cabbage heart ----------
function brassicaSeedling(c, t, col) {
  const h = (2 + 3 * t) * U;
  line(c, [[0, 0], [0.5, -h]], 1.2, '#a8b88a', 1);
  for (const s of [-1, 1]) { const x = s * 4, y = -h - 1; ell(c, x, y, 4, 3, col, 1.1); ell(c, x + s * 3.6, y - 1.6, 1.2, 1.2, mix(col, '#ffffff', 0.4)); }
}
TOPS.kale = (c, p, o) => {
  const k = CROPS.kale, si = stageIndex(p), t = stageT(p), droop = o.droop || 0;
  if (si <= 1) return;
  if (si === 2 && t < 0.5) { brassicaSeedling(c, t, '#8aa88a'); return; }
  const h = heightOf(p) * U, bolt = p.stage === 'over';
  const col = '#4f7a6a', lt = '#6f9a8a', dk = '#3d6456';
  // the stem: bare below where the old leaves were picked or fell
  const top = -h;
  line(c, [[0, 0], [1, top * 0.5], [0, top]], clamp(2 + h / 50, 2, 4.4), '#8a9a72', 1.3);
  for (let y = -10; y > top * 0.6; y -= 14) { c.beginPath(); c.moveTo(-2.5, y); c.lineTo(2.5, y - 1.5); stroke(c, 1, '#5a6a4a'); }
  const n = si >= 4 ? 9 : 4 + Math.round(t * 3);
  for (let i = 0; i < n; i++) {
    const f = i / n, side = (i + p.v) % 2 ? 1 : -1, y = lerp(top * 0.45, top, f), L = (si >= 4 ? 16 : 9) * U * (1.05 - f * 0.4);
    const a = -Math.PI / 2 + side * (0.95 - f * 0.55 - droop * -0.5);
    curve(c, 0, y, side * L * 0.2, y - L * 0.2, Math.cos(a) * L * 0.25, y + Math.sin(a) * L * 0.25, 1.2, '#9aaa82', 1);
    scallop(c, Math.cos(a) * L * 0.2, y + Math.sin(a) * L * 0.2, a + droop * 0.5, L, L * 0.32, i % 3 ? col : lt, 14, 0.22, 1.2, p.v + i);
    c.save(); c.translate(Math.cos(a) * L * 0.2, y + Math.sin(a) * L * 0.2); c.rotate(a + droop * 0.5); c.beginPath(); c.moveTo(0, 0); c.lineTo(L * 0.9, 0); stroke(c, 1, '#a9c2b2'); c.restore();
  }
  // the tight curled crown
  for (let i = 0; i < 5; i++) scallop(c, -5 + i * 2.5, top - 4 - (i % 2) * 3, -Math.PI / 2 + (i - 2) * 0.4, 10, 4, i % 2 ? lt : dk, 12, 0.25, 1.1, p.v * 3 + i);
  if (bolt) for (let j = 0; j < 3; j++) { const x = (j - 1) * 10; line(c, [[x * 0.3, top], [x, top - 50 - j * 8]], 1.3, '#9aaa72', 1); for (let q = 0; q < 6; q++) ell(c, x + (hash(j * 7 + q) - 0.5) * 8, top - 46 - j * 8 - q * 4, 2, 2, '#f2d03a', 0.8); }
};
TOPS.cabbage = (c, p, o) => {
  const k = CROPS.cabbage, si = stageIndex(p), t = stageT(p), droop = o.droop || 0;
  if (si <= 1) return;
  if (si === 2 && t < 0.5) { brassicaSeedling(c, t, '#90aaa0'); return; }
  const over = p.stage === 'over', col = '#7ea89a', lt = '#a3c4b8', dk = '#5f8a7c';
  const sp = (si <= 3 ? 10 + 14 * t : 24) * U;
  // the outer wrapper leaves, broad and waxy, cupped up round the heart
  line(c, [[0, 0], [0, -6]], 3, '#9aa88a', 1.2);
  const n = si <= 3 ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, f = i / n, a = -Math.PI / 2 + side * (1.25 - f * 0.6 + droop * 0.4), L = sp * (0.65 + 0.35 * (1 - f));
    scallop(c, 0, -6, a, L, L * 0.48, i % 3 === 0 ? lt : col, 7, 0.07, 1.4, p.v + i);
    c.save(); c.translate(0, -6); c.rotate(a); for (const s of [0.35, 0.6]) { c.beginPath(); c.moveTo(L * s, 0); c.lineTo(L * (s + 0.15), -L * 0.22); c.moveTo(L * s, 0); c.lineTo(L * (s + 0.15), L * 0.22); } c.moveTo(4, 0); c.lineTo(L * 0.92, 0); stroke(c, 0.9, '#d7e6de'); c.restore();
  }
  if (si >= 4) {
    // the heart swells, firm and pale
    const r = (si === 4 ? 4 + 7 * t : 11.5) * U, cy = -6 - r * 0.9;
    ell(c, 0, cy, r * 1.05, r, '#c9dccb', 1.6);
    c.beginPath(); c.moveTo(-r * 0.9, cy + r * 0.2); c.quadraticCurveTo(0, cy - r * 1.25, r * 0.95, cy - r * 0.05); stroke(c, 1.2);
    c.beginPath(); c.arc(0, cy, r * 0.6, Math.PI * 1.1, Math.PI * 1.75); stroke(c, 1, '#9ab6a6');
    if (over) { c.beginPath(); c.moveTo(-r * 0.3, cy - r * 0.95); c.lineTo(0, cy - r * 0.35); c.lineTo(r * 0.25, cy - r * 0.9); stroke(c, 2, OUT); ell(c, 0, cy - r * 0.6, 3, 5, '#e8f0d0', 1); }
    // two wrapper leaves curl up in front of it
    for (const s of [-1, 1]) scallop(c, 0, -5, -Math.PI / 2 + s * 0.95, r * 1.5, r * 0.55, s > 0 ? dk : col, 6, 0.06, 1.3, p.v + s);
  }
};
function brassicaRoots(c, p, k) {
  const si = stageIndex(p), t = stageT(p);
  if (si <= 1) { seedBelow(c, p, k, si, t, { r: 0.5, col: '#5a3a3a' }); return; }
  const d = clamp(6 + p.gdd / 25, 8, 38) * BU;
  curve(c, 0, 0, 2, d * 0.4, 0, d * 0.7, 2.2, ROOT);
  fibrous(c, 0, 3 * BU, d, 55, clamp(Math.round(p.gdd / 120), 3, 8), p.v, ROOT, 1.1);
}
ROOTS.kale = (c, p) => brassicaRoots(c, p, CROPS.kale);
ROOTS.cabbage = (c, p) => brassicaRoots(c, p, CROPS.cabbage);

// ---------- roots: carrot fern, parsnip leaves, beetroot's red veins ----------
function fern(c, x, y, a, L, col, seed, fine = 1) {
  const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + 0.2) * L * 0.5, y + Math.sin(a + 0.2) * L * 0.5, ex, ey);
  stroke(c, 2.6, OUT); stroke(c, 1, '#8fb05a');
  const n = Math.max(3, Math.round(L / 5));
  c.beginPath();
  for (let i = 1; i < n; i++) {
    const f = i / n, px = lerp(x, ex, f), py = lerp(y, ey, f), l = (1 - f * 0.6) * L * 0.22 * fine;
    for (const s of [-1, 1]) { const b = a + s * (0.9 + hash(seed + i) * 0.3); c.moveTo(px, py); c.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); c.moveTo(px + Math.cos(b) * l * 0.5, py + Math.sin(b) * l * 0.5); c.lineTo(px + Math.cos(b - s * 0.6) * l * 0.85, py + Math.sin(b - s * 0.6) * l * 0.85); }
  }
  stroke(c, 2.8, OUT); stroke(c, 1.3, col);
}
function strapSeedling(c, t, col, stem = '#a8b88a') {
  const h = (2 + 4 * t) * U;
  line(c, [[0, 0], [0, -h * 0.5]], 0.9, stem, 0.9);
  blade(c, 0, -h * 0.5, -Math.PI / 2 - 0.5, h, 1.1, col, 'lance', 0.9, false);
  blade(c, 0, -h * 0.5, -Math.PI / 2 + 0.5, h * 0.9, 1.1, col, 'lance', 0.9, false);
}
TOPS.carrot = (c, p, o) => {
  const k = CROPS.carrot, si = stageIndex(p), t = stageT(p), droop = o.droop || 0;
  if (si <= 1) return;
  if (si === 2 && t < 0.5) { strapSeedling(c, t, '#9cbd6a'); return; }
  const h = heightOf(p) * U, n = si === 2 ? 2 : si === 3 ? 4 : 7, col = p.stage === 'over' ? '#9aa85a' : '#6f9a3a';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / Math.max(1, n - 1) - 0.5) * (1.1 + droop * 0.8) + (hash(p.v + i) - 0.5) * 0.2;
    fern(c, 0, 0, a, h * (0.75 + hash(p.v * 3 + i) * 0.3), i % 2 ? col : '#86ad4a', p.v + i);
  }
  // the orange shoulder pushes up at the surface as the root swells
  if (si >= 4) { const r = clamp((p.gdd - 300) / 400, 0.3, 1) * 2.2 * BU; c.beginPath(); c.ellipse(0, 2, r, 3, 0, Math.PI, TAU); c.fillStyle = '#e2753a'; c.fill(); stroke(c, 1.2); c.beginPath(); c.ellipse(0, 1, r * 0.7, 1.6, 0, Math.PI, TAU); c.fillStyle = '#7a9a3a'; c.fill(); }
};
function taproot(c, len, w, col, hairs, seed, dark) {
  c.beginPath(); c.moveTo(-w, 0); c.bezierCurveTo(-w * 1.05, len * 0.35, -w * 0.35, len * 0.8, 0, len); c.bezierCurveTo(w * 0.35, len * 0.8, w * 1.05, len * 0.35, w, 0); c.closePath();
  c.fillStyle = col; c.fill(); stroke(c, 1.4);
  for (let i = 1; i < 6; i++) { const y = (i / 6) * len * 0.85, ww = w * (1 - i / 7); c.beginPath(); c.moveTo(-ww * 0.6, y); c.lineTo(-ww * 0.1, y + 1.5); stroke(c, 0.8, dark); }
  for (let i = 0; i < hairs; i++) { const y = (0.2 + hash(seed + i) * 0.7) * len, s = i % 2 ? 1 : -1, ww = w * (1 - y / len); c.beginPath(); c.moveTo(s * ww * 0.9, y); c.quadraticCurveTo(s * (ww + 6), y + 3, s * (ww + 9), y + 9); stroke(c, 1.6, OUT); stroke(c, 0.6, ROOT); }
  curve(c, 0, len - 1, 1, len + 8, -1, len + 18, 0.7, ROOT, 0.9);
}
ROOTS.carrot = (c, p) => {
  const k = CROPS.carrot, si = stageIndex(p), t = stageT(p);
  if (si <= 1) { seedBelow(c, p, k, si, t, { r: 0.35, col: '#a8946a' }); return; }
  const g = clamp((p.gdd - 100) / 650, 0, 1), len = (3 + 14 * g) * BU, w = (0.2 + 1.3 * g * g) * BU;
  if (si <= 3 && g < 0.25) { curve(c, 0, 0, 1, len * 0.5, 0, len * 1.5, 1.1, g > 0.12 ? '#f2b07a' : ROOT); return; }
  taproot(c, len, w, p.stage === 'over' ? '#d9703a' : '#ee8a3e', 6, p.v, '#b85a24');
};
TOPS.parsnip = (c, p, o) => {
  const k = CROPS.parsnip, si = stageIndex(p), t = stageT(p), droop = o.droop || 0;
  if (si <= 1) return;
  if (si === 2 && t < 0.5) { strapSeedling(c, t, '#a9c27a'); return; }
  const h = heightOf(p) * U, n = si === 2 ? 2 : si === 3 ? 3 : 5, col = '#7d9a4a', lt = '#9cb86a';
  if (p.stage === 'over') { line(c, [[0, 0], [2, -160]], 2.2, '#9aa86a', 1.2); for (let j = 0; j < 5; j++) { const a = -Math.PI / 2 + (j - 2) * 0.35; c.beginPath(); c.moveTo(2, -150); c.lineTo(2 + Math.cos(a) * 16, -150 + Math.sin(a) * 16); stroke(c, 1, '#9aa86a'); ell(c, 2 + Math.cos(a) * 17, -150 + Math.sin(a) * 17, 3, 2, '#e8cf3a', 0.8); } }
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / Math.max(1, n - 1) - 0.5) * (1 + droop) + (hash(p.v + i) - 0.5) * 0.15, L = h * (0.8 + hash(p.v * 5 + i) * 0.25);
    const ex = Math.cos(a) * L, ey = Math.sin(a) * L;
    curve(c, 0, 0, ex * 0.4 + 2, ey * 0.5, ex, ey, 1.2, '#a9b87a', 1.1);
    const m = Math.max(2, Math.round(L / 22));
    for (let j = 1; j <= m; j++) {
      const f = j / m, px = ex * f, py = ey * f, s = 0.6 + 0.4 * (1 - f * 0.4);
      for (const sd of j === m ? [0] : [-1, 1]) scallop(c, px, py, a + sd * 1.1, 9 * U * s * 0.55, 3.2 * U * s * 0.55, (j + i) % 2 ? col : lt, 6, 0.2, 1.1, p.v + j * 3 + sd);
    }
  }
};
ROOTS.parsnip = (c, p) => {
  const k = CROPS.parsnip, si = stageIndex(p), t = stageT(p);
  if (si <= 1) { seedBelow(c, p, k, si, t, { r: 0.6, col: '#c9b98a' }); return; }
  const g = clamp((p.gdd - 150) / 1300, 0, 1), len = (4 + 24 * g) * BU, w = (0.25 + 2 * g) * BU;
  if (g < 0.08) { curve(c, 0, 0, 1, len * 0.5, 0, len * 1.4, 1.1, ROOT); return; }
  taproot(c, len, w, '#efe3bd', 8, p.v, '#c9b98a');
};
TOPS.beet = (c, p, o) => {
  const k = CROPS.beet, si = stageIndex(p), t = stageT(p), droop = o.droop || 0;
  if (si <= 1) return;
  if (si === 2 && t < 0.5) { strapSeedling(c, t, '#7a9a4a', '#b04a6a'); return; }
  const h = heightOf(p) * U, n = si === 2 ? 2 : si === 3 ? 4 : 7, bolt = p.stage === 'over' && p.bolt;
  if (bolt) { line(c, [[0, 0], [1, -110]], 2.2, '#b04a6a', 1.2); for (let j = 0; j < 8; j++) blade(c, (j % 2 ? 2 : -2), -30 - j * 10, (j % 2 ? -0.4 : Math.PI + 0.4), 10, 3, '#5f7a3a', 'lance', 0.9, false); }
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / Math.max(1, n - 1) - 0.5) * (1.2 + droop * 0.9), L = h * (0.9 + hash(p.v * 7 + i) * 0.2);
    const sx = Math.cos(a) * L * 0.42, sy = Math.sin(a) * L * 0.42;
    curve(c, 0, 0, sx * 0.4, sy * 0.6, sx, sy, 1.3, '#b04a6a', 1.1);
    blade(c, sx, sy, a + droop * 0.4, L * 0.62, L * 0.17, i % 2 ? '#4f6f3a' : '#5f7f42', 'oval', 1.2, '#c0486a');
  }
  // the root's red shoulder sits proud of the soil
  if (si >= 4) { const r = clamp((p.gdd - 250) / 300, 0.3, 1) * 2.8 * BU; c.beginPath(); c.ellipse(0, 3, r, r * 0.7, 0, Math.PI, TAU); c.fillStyle = '#9a2a4a'; c.fill(); stroke(c, 1.3); }
};
ROOTS.beet = (c, p) => {
  const k = CROPS.beet, si = stageIndex(p), t = stageT(p);
  if (si <= 1) { seedBelow(c, p, k, si, t, { r: 0.9, col: '#8a6a4a' }); return; }
  const g = clamp((p.gdd - 65) / 480, 0, 1), r = (0.3 + 2.6 * g) * BU, cy = r * 0.55;
  curve(c, 0, cy + r * 0.7, 2, cy + r + 12, 0, cy + r + 30 + g * 30, 1, '#e8c8c8', 1);
  fibrous(c, 0, cy + r * 0.8, 40, 20, 3, p.v, ROOT, 0.8);
  if (g < 0.08) return;
  c.beginPath(); c.ellipse(0, cy, r, r * 0.95, 0, 0, TAU); c.fillStyle = p.stage === 'over' ? '#7a2a3a' : '#9a2a4a'; c.fill(); stroke(c, 1.4);
  c.beginPath(); c.ellipse(-r * 0.15, cy, r * 0.55, r * 0.5, 0, 0, TAU); stroke(c, 0.8, '#c0486a');
  ell(c, -r * 0.35, cy - r * 0.3, r * 0.18, r * 0.12, '#c75a7a');
};

// ---------- onions: a set, hollow tubes, a bulb at the surface, tops falling ----------
TOPS.onion = (c, p, o) => {
  const k = CROPS.onion, si = stageIndex(p), t = stageT(p), droop = o.droop || 0;
  const g = clamp((p.gdd - 180) / 850, 0, 1), r = (1.2 + 2.6 * g) * BU, ready = si >= indexOfStage('onion', 'ready');
  // the bulb sits half out of the ground: the set's papery tip, then the swelling bulb
  if (si <= 1) { c.beginPath(); c.moveTo(-3, 2); c.quadraticCurveTo(0, -6, 3, 2); c.fillStyle = '#c9a26a'; c.fill(); stroke(c, 1.1); return; }
  const h = heightOf(p) * U, n = si === 2 ? 2 : si === 3 ? 4 : 6;
  const fall = ready ? clamp(t * 1.6 + 0.4, 0, 1) : 0, col = ready ? mix('#7f9a4a', '#c9b04a', fall) : '#6f9a4a';
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 + (i / Math.max(1, n - 1) - 0.5) * (0.6 + droop * 0.6), a = lerp(a0, (i % 2 ? 0.1 : Math.PI - 0.1), fall * (0.7 + 0.3 * hash(p.v + i)));
    const L = h * (0.75 + hash(p.v * 3 + i) * 0.3) * (ready ? 1.15 : 1);
    const ex = Math.cos(a) * L, ey = Math.min(-2, Math.sin(a) * L), mx = Math.cos(a0) * L * 0.35, my = Math.sin(a0) * L * 0.35;
    c.beginPath(); c.moveTo(0, -r * 0.6); c.quadraticCurveTo(mx, my - r, ex, ey); stroke(c, 5.6, OUT); stroke(c, 3.4, col);
    c.beginPath(); c.moveTo(mx * 0.5, my * 0.5 - r); c.quadraticCurveTo(mx, my - r, lerp(mx, ex, 0.6), lerp(my, ey, 0.6)); stroke(c, 0.9, mix(col, '#ffffff', 0.35));
  }
  if (si >= 3) { c.beginPath(); c.ellipse(0, 1, r, r * 0.75, 0, Math.PI, TAU); c.fillStyle = ready ? '#d9a85a' : '#e8d2a0'; c.fill(); stroke(c, 1.3); c.beginPath(); c.moveTo(-r * 0.4, -r * 0.55); c.quadraticCurveTo(0, -r * 0.3, r * 0.45, -r * 0.5); stroke(c, 0.8, '#a8803a'); }
};
ROOTS.onion = (c, p) => {
  const si = stageIndex(p), g = clamp((p.gdd - 180) / 850, 0, 1), r = (1.2 + 2.6 * g) * BU;
  const ready = si >= indexOfStage('onion', 'ready');
  if (si >= 1) { const nr = si === 1 ? 4 : 9, d = si === 1 ? 14 : clamp(16 + p.gdd / 40, 18, 45); for (let i = 0; i < nr; i++) { const a = (i / (nr - 1) - 0.5) * 1.6; c.beginPath(); c.moveTo(0, r * 0.65); c.quadraticCurveTo(Math.sin(a) * 6, d * 0.5, Math.sin(a) * d * 0.5, d); stroke(c, 1.8, OUT); stroke(c, 0.8, ROOT); } }
  // the set or bulb, below the surface half
  c.beginPath(); c.ellipse(0, 1, si <= 1 ? 1.6 * BU : r, (si <= 1 ? 1.9 * BU : r * 0.75), 0, 0, Math.PI); c.fillStyle = si <= 1 ? '#c9a26a' : ready ? '#d9a85a' : '#e8d2a0'; c.fill(); stroke(c, 1.3);
  c.beginPath(); c.moveTo(-1.2, (si <= 1 ? 1.9 * BU : r * 0.75)); c.lineTo(1.2, (si <= 1 ? 1.9 * BU : r * 0.75)); stroke(c, 2, '#8a6a3a');
};

// ---------- potato: bushy haulm above; seed tuber, stolons and new tubers below ----------
TOPS.potato = (c, p, o) => {
  const k = CROPS.potato, si = stageIndex(p), t = stageT(p), over = overOf(p, k), droop = o.droop || 0;
  // haulm cut down: a few cut stalks
  if (p.cut) { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 5; line(c, [[x * 0.6, 0], [x, -9 - hash(p.v + i) * 6]], 2.2, '#9a9a5a', 1.2); ell(c, x, -9 - hash(p.v + i) * 6, 1.6, 1, '#cfd8a0', 0.8); } return; }
  if (si <= 1) return;
  const h = heightOf(p) * U, nip = p.nip ? 1 : 0;
  // earthed-up ridge round the stems: higher each time
  if (p.earthed) { const e = p.earthed >= 2 ? 1.5 : 1; c.beginPath(); c.moveTo(-34 * e, 4); c.quadraticCurveTo(0, -16 * e, 34 * e, 4); c.closePath(); c.fillStyle = '#8c5c34'; c.fill(); stroke(c, 1.5); for (let i = 0; i < 5; i++) ell(c, -20 + i * 10, -4 - hash(p.v + i) * 6, 2.4, 1.8, '#a07040', 0.9); }
  const stems = si <= 2 ? 1 : si === 3 ? 2 : 4;
  for (let s = 0; s < stems; s++) {
    const sx = (s - (stems - 1) / 2) * 9, lean = (s - (stems - 1) / 2) * 0.22, H = h * (0.85 + hash(p.v + s * 3) * 0.2);
    const tx = sx + Math.sin(lean) * H, ty = -H * Math.cos(lean);
    const stemC = nip ? '#3b2d22' : yellow('#6f8a3a', over);
    line(c, [[sx * 0.4, -6], [lerp(sx, tx, 0.5), ty * 0.5], [tx, ty]], 2.2, stemC, 1.2);
    const m = si <= 2 ? 2 : 4;
    for (let j = 1; j <= m; j++) {
      const f = j / m, px = lerp(sx, tx, f), py = lerp(-6, ty, f), side = (j + s) % 2 ? 1 : -1;
      const a = -Math.PI / 2 + side * (1 - f * 0.4 + droop * 0.5), L = (si <= 2 ? 5 : 10) * U * (1.1 - f * 0.3);
      const dead = over && f < over;
      const col = nip ? '#3b2d22' : dead ? '#8a6a3a' : yellow(j % 2 ? '#3f6b3a' : '#4f7a42', over * 0.8);
      const ex = px + Math.cos(a) * L, ey = py + Math.sin(a) * L;
      curve(c, px, py, px + Math.cos(a) * L * 0.5, py + Math.sin(a) * L * 0.5 - 2, ex, ey, 1, stemC, 0.9);
      // pinnate: pairs of leaflets and a bigger end one, crinkled
      for (let q = 1; q <= 2; q++) for (const sd of [-1, 1]) { const qx = lerp(px, ex, q / 3), qy = lerp(py, ey, q / 3); blade(c, qx, qy, a + sd * 1.1, 3.6 * U * (si <= 2 ? 0.6 : 0.8), 1.9 * U * (si <= 2 ? 0.6 : 0.8), col, 'oval', 1, false); }
      blade(c, ex, ey, a, 4.4 * U * (si <= 2 ? 0.6 : 0.9), 2.4 * U * (si <= 2 ? 0.6 : 0.9), col, 'oval', 1.1);
    }
    if (si === indexOfStage('potato', 'flowering') || (si === indexOfStage('potato', 'ready') && t < 0.4)) for (let q = 0; q < 3; q++) { const fx = tx + (q - 1) * 5, fy = ty - 6 - (q % 2) * 4; for (let r = 0; r < 5; r++) ell(c, fx + Math.cos(r * 1.26) * 2.4, fy + Math.sin(r * 1.26) * 2.4, 1.8, 1.8, '#f4eefc', 0.7); ell(c, fx, fy, 1.2, 1.2, '#e8c83a', 0.6); }
  }
};
ROOTS.potato = (c, p) => {
  const k = CROPS.potato, si = stageIndex(p), t = stageT(p), sd = k.depth * BU;
  const g = clamp((p.gdd - 250) / 300, 0, 1), over = p.stage === 'over';
  // the seed potato with its sprouts, going soft as the plant feeds on it
  const sr = 3.2 * BU * clamp(1.1 - p.gdd / 700, 0.5, 1);
  if (si >= 1) {
    const sl = si === 1 ? t * sd : sd;
    for (let s = 0; s < (si <= 2 ? 1 : 3); s++) curve(c, s * 3 - 3, sd - sr * 0.6, 2 + s * 4, sd - sl * 0.5, (s - 1) * 6, sd - sl, 2.6, si === 1 ? '#e9d6e0' : '#d9d2a8', 1.1);
    fibrous(c, 0, sd + sr * 0.5, si === 1 ? 30 : 80, 45, si === 1 ? 3 : 7, p.v, ROOT, 0.9);
  }
  ell(c, 0, sd, sr * 1.25, sr, si <= 2 ? '#d9b98a' : '#b99a6a', 1.3, 0.1);
  if (si <= 2) { ell(c, -sr * 0.5, sd - sr * 0.2, 1.2, 1, '#8a6a4a'); ell(c, sr * 0.6, sd + sr * 0.1, 1.2, 1, '#8a6a4a'); }
  // stolons from the buried stems, each swelling into a tuber
  if (si >= 3) {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, y0 = sd * (0.3 + (i / n) * 0.55), L = (12 + hash(p.v + i) * 14) * BU * 0.5 * clamp((p.gdd - 180) / 200, 0.3, 1);
      const ex = side * L, ey = y0 + 6 + hash(p.v * 3 + i) * 10;
      curve(c, side * 3, y0, side * L * 0.5, y0 - 4, ex, ey, 1.4, ROOT, 1);
      if (g > 0) { const tr = (1 + 3.4 * g * (0.6 + hash(p.v + i * 5) * 0.6)) * BU * 0.75; ell(c, ex + side * tr * 0.6, ey, tr * 1.2, tr * 0.9, over ? '#e0c890' : '#ecd9a6', 1.4, side * 0.3); ell(c, ex + side * tr * 0.2, ey - tr * 0.3, 0.9, 0.7, '#b9946a'); ell(c, ex + side * tr, ey + tr * 0.2, 0.9, 0.7, '#b9946a'); }
    }
  }
};

// ---------- courgette: a crown of big lobed leaves, yellow trumpets, fruit ----------
function lobed(c, x, y, r, col, rot, seed, mildew) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath();
  for (let i = 0; i <= 60; i++) { const th = (i / 60) * TAU, lob = 0.62 + 0.38 * Math.abs(Math.cos(th * 2.5)), rr = r * lob * (1 + 0.05 * Math.sin(th * 23 + seed)); const px = Math.cos(th) * rr, py = Math.sin(th) * rr * 0.62; if (i) c.lineTo(px, py); else c.moveTo(px, py); }
  c.closePath(); c.fillStyle = col; c.fill(); stroke(c, 1.4);
  c.beginPath(); for (let i = 0; i < 5; i++) { const th = (i / 5) * TAU + Math.PI / 5; c.moveTo(0, 0); c.lineTo(Math.cos(th) * r * 0.8, Math.sin(th) * r * 0.5); } stroke(c, 0.9, '#c9dcae');
  // the silver-white flecks courgette leaves have; mildew powders them late on
  for (let i = 0; i < (mildew ? 10 : 4); i++) ell(c, (hash(seed + i) - 0.5) * r, (hash(seed * 3 + i) - 0.5) * r * 0.6, mildew ? 4 : 2, mildew ? 3 : 1.2, mildew ? 'rgba(240,240,232,.85)' : 'rgba(214,230,200,.9)');
  c.restore();
}
TOPS.courgette = (c, p, o) => {
  const k = CROPS.courgette, si = stageIndex(p), t = stageT(p), droop = o.droop || 0;
  if (si <= 1) return;
  if (si === 2 && t < 0.6) { const h = (3 + 4 * t) * U; line(c, [[0, 0], [0, -h]], 2, '#b8c88a', 1.1); blade(c, 0, -h, Math.PI + 0.3, 9, 5, '#8fb05a', 'oval', 1.1); blade(c, 0, -h, -0.3, 9, 5, '#7fa050', 'oval', 1.1); return; }
  const H = heightOf(p) * U, mild = p.stage === 'over', n = si <= 3 ? 3 : 6;
  // the short fat stem and big leaves on long hollow stalks, fanning up and out
  ell(c, 0, -6, 7, 8, '#8fae5a', 1.4);
  for (let i = 0; i < n; i++) {
    const f = i / Math.max(1, n - 1), side = i % 2 ? 1 : -1, a = -Math.PI / 2 + (f - 0.5) * 2.2 + droop * side * 0.4;
    const L = H * (0.7 + 0.3 * hash(p.v + i)), ex = Math.cos(a) * L * 0.75, ey = -6 + Math.sin(a) * L * 0.75;
    curve(c, 0, -6, ex * 0.3, ey * 0.7, ex, ey, 2.2, '#9ab86a', 1.1);
    lobed(c, ex + Math.cos(a) * 6, ey + Math.sin(a) * 6 + droop * 8, (si <= 3 ? 13 : 24) * U * (0.85 + 0.25 * hash(p.v * 3 + i)), i % 2 ? '#3f7a3a' : '#4f8a42', a + Math.PI / 2 + droop * side * 0.6, p.v + i, mild);
  }
  // flowers and fruit from the crown
  if (si >= indexOfStage('courgette', 'flowering')) {
    for (const s of [-1, 1]) { const fx = s * 14, fy = -16 - (s > 0 ? 6 : 0); c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + s * 9, fy - 10); c.lineTo(fx + s * 14, fy - 6); c.lineTo(fx + s * 6, fy + 2); c.closePath(); c.fillStyle = '#f2c23a'; c.fill(); stroke(c, 1.2); ell(c, fx + s * 11, fy - 9, 5, 3, '#f6d24a', 1.1, s * 0.6); }
  }
  if (si >= indexOfStage('courgette', 'ready')) {
    // if nobody picks them they swell into marrows
    const big = p.marrow ? 1 : p.bare ? 0 : clamp((p.gdd - k.stages.find((s) => s.id === 'ready').at) / 300, 0, 1), L = (16 + 20 * big) * U, R = (2.2 + 3.2 * big) * U;
    c.save(); c.translate(6, -4); c.rotate(0.12);
    c.beginPath(); c.ellipse(L / 2, 0, L / 2, R, 0, 0, TAU); c.fillStyle = big > 0.5 ? '#5f8a3a' : '#3f6b2a'; c.fill(); stroke(c, 1.4);
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(L * 0.1, -R * 0.5 + i * R * 0.33); c.lineTo(L * 0.9, -R * 0.5 + i * R * 0.33); stroke(c, 0.6, big > 0.5 ? '#9ab86a' : '#5f8a4a'); }
    ell(c, L, 0, 2.6, 2.6, '#f2c23a', 1);
    c.restore();
  }
};
ROOTS.courgette = (c, p) => {
  const k = CROPS.courgette, si = stageIndex(p), t = stageT(p);
  if (si <= 1) { seedBelow(c, p, k, si, t, { r: 1, col: '#efe6c8' }); return; }
  const d = clamp(8 + p.gdd / 12, 10, 40) * BU;
  curve(c, 0, 0, 3, d * 0.4, 0, d * 0.65, 2.4, ROOT);
  fibrous(c, 0, 4 * BU, d, 85, clamp(Math.round(p.gdd / 50), 3, 9), p.v, ROOT, 1.2);
};

// ---------- lettuce: round seed leaves, a rosette, a heart; bolting into a spire ----------
TOPS.lettuce = (c, p, o) => {
  const k = CROPS.lettuce, si = stageIndex(p), t = stageT(p), droop = o.droop || 0;
  if (si <= 1) return;
  if (si === 2 && t < 0.5) { line(c, [[0, 0], [0, -4]], 0.9, '#c8d8a0', 0.9); ell(c, -3, -5, 3, 2.2, '#a8cc72', 1, -0.3); ell(c, 3, -5, 3, 2.2, '#9cc061', 1, 0.3); return; }
  const over = p.stage === 'over';
  if (over) {
    // bolted: a tall stem with small clasping leaves and a head of yellow flowers
    const H = Math.min(heightOf(p), 15 + (p.gdd - k.stages.find((s) => s.id === 'over').at) * 0.25) * U;
    line(c, [[0, 0], [1, -H]], 2.2, '#b8c88a', 1.2);
    for (let j = 0; j < 7; j++) { const y = -10 - (j / 7) * H * 0.8, s = j % 2 ? 1 : -1; blade(c, 1, y, -Math.PI / 2 + s * 1.1, 8 * (1 - j / 10), 3.2 * (1 - j / 10), '#8fb05a', 'lance', 1, false); }
    for (let q = 0; q < 6; q++) { const a = -Math.PI / 2 + (q - 2.5) * 0.3; const fx = Math.cos(a) * 12, fy = -H + Math.sin(a) * 12; c.beginPath(); c.moveTo(1, -H); c.lineTo(fx, fy); stroke(c, 0.9, '#9aaa72'); ell(c, fx, fy - 1, 2.2, 2, '#f2d03a', 0.8); }
    for (let j = 0; j < 4; j++) scallop(c, 0, -2, -Math.PI / 2 + (j - 1.5) * 0.8, 12, 5, '#8fb05a', 8, 0.18, 1.1, p.v + j);
    return;
  }
  const sz = (si <= 3 ? 6 + 6 * t : 13 + 3 * clamp((p.gdd - 230) / 170, 0, 1)) * U * 1.15;
  const n = si <= 3 ? 5 : 8;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1), a = -Math.PI / 2 + (f - 0.5) * (2.4 + droop * 0.6);
    scallop(c, 0, -1, a, sz * (0.85 + hash(p.v + i) * 0.25), sz * 0.48, i % 2 ? '#9cc061' : '#86ad4a', 11, 0.12, 1.3, p.v + i);
  }
  // the heart: tight, upright, paler leaves
  if (si >= 4) { for (let j = 0; j < 3; j++) scallop(c, (j - 1) * 3, -3, -Math.PI / 2 + (j - 1) * 0.3, sz * 0.9, sz * 0.34, j === 1 ? '#c8e09a' : '#b2d07c', 9, 0.08, 1.2, p.v * 3 + j); }
};
ROOTS.lettuce = (c, p) => {
  const k = CROPS.lettuce, si = stageIndex(p), t = stageT(p);
  if (si <= 1) { seedBelow(c, p, k, si, t, { r: 0.35, col: '#b9b2a0' }); return; }
  const d = clamp(5 + p.gdd / 18, 6, 28) * BU;
  curve(c, 0, 0, 1, d * 0.5, 0, d, 1.4, ROOT);
  fibrous(c, 0, 2 * BU, d * 0.6, 26, clamp(Math.round(p.gdd / 70), 2, 6), p.v, ROOT, 0.8);
};

// ---------- green manure: a dense sward of rye blades and scrambling vetch ----------
TOPS.greenman = (c, p) => {
  const si = stageIndex(p), t = stageT(p);
  if (si <= 1) return;
  const h = Math.max(4, heightOf(p)) * U, n = si === 2 ? 3 : 6;
  // rye: tall narrow blades
  for (let i = 0; i < n; i++) {
    const x = (hash(p.v + i * 3) - 0.5) * 22, bh = h * (0.6 + hash(p.v * 2 + i) * 0.45), lean = (hash(i + p.v) - 0.5) * 12;
    curve(c, x, 0, x + lean * 0.3, -bh * 0.6, x + lean, -bh, 1.3, i % 2 ? '#8fae4e' : '#a3bd62', 1);
    if (si >= 5 && i % 3 === 0) { c.save(); c.translate(x + lean, -bh); c.rotate(lean * 0.03); for (let j = 0; j < 5; j++) ell(c, 0, -j * 3, 1.6, 2.2, '#c9c07a', 0.7); c.restore(); }
  }
  // vetch: small paired leaflets scrambling through, purple flowers when in flower
  if (si >= 3) for (let i = 0; i < 4; i++) {
    const x = (hash(p.v * 5 + i) - 0.5) * 26, y = -h * (0.25 + hash(p.v + i * 7) * 0.5);
    curve(c, x - 6, 0, x - 3, y * 0.5, x, y, 0.9, '#6f8a4a', 0.9);
    for (let j = 0; j < 3; j++) { blade(c, x - j * 2, y + j * 5, Math.PI + 0.5, 3.4 * U * 0.5, 1.2 * U * 0.5, '#7d9b5a', 'oval', 0.8, false); blade(c, x - j * 2, y + j * 5, -0.5, 3.4 * U * 0.5, 1.2 * U * 0.5, '#86a462', 'oval', 0.8, false); }
    if (si >= 5) { ell(c, x + 1, y - 3, 2, 2.6, '#8a5ab5', 0.8); ell(c, x + 3, y - 1, 1.8, 2.2, '#a477c9', 0.7); }
  }
  void t;
};
ROOTS.greenman = (c, p) => {
  const k = CROPS.greenman, si = stageIndex(p), t = stageT(p);
  if (si <= 1) { seedBelow(c, p, k, si, t, { r: 0.5, col: '#b9a46a' }); return; }
  fibrous(c, 0, 1, clamp(6 + p.gdd / 18, 6, 30) * BU, 22, clamp(Math.round(p.gdd / 60), 3, 8), p.v, ROOT, 0.9);
  if (si >= 3) nodules(c, 0, 6 * BU, 3, p.v, false);
};

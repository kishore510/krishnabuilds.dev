// The plants, drawn side-on: the broad bean at every stage above and below
// ground, and couch grass's shoots and white rhizomes. World units: above
// ground 1 cm = U, below ground 1 cm = BU (the cutaway is drawn deeper than
// life so roots read on a phone). Ground at y = 0, up is negative.
import { P } from './data.js';
import { stageIndex, stageT, heightOf } from './crops.js';
import { OUT, ell, stroke, mix, hash, clamp, lerp } from './gfx.js';

export const U = 1.8, BU = 3.0, CU = 90; // CU: world units per 0.5 m cell

// ---------- the broad bean, above ground ----------
// o: { droop 0-1, wind } — drawn at the origin, ground level
export function beanTop(c, p, o = {}) {
  const si = stageIndex(p), t = stageT(p);
  if (si <= 1) {
    // sprouting: the soil starts to crack over the hooked shoot
    if (si === 1 && t > 0.6) { c.beginPath(); c.moveTo(-4, 0); c.lineTo(-1, -1.5); c.lineTo(1, 0); c.lineTo(3.5, -1); stroke(c, 1.2, P.soilDk); }
    return;
  }
  const h = heightOf(p) * U, r = (k) => hash(p.v * 13 + k);
  const over = si >= 8 ? clamp((p.gdd - 880) / 120, 0.2, 1) : 0;
  const leafC = over ? mix(P.bean, '#b9a24c', over) : P.bean, leafL = over ? mix(P.beanLt, '#d9c46a', over) : P.beanLt;
  const droop = o.droop || 0;
  if (si === 2 && t < 0.45) { seedlingHook(c, h, t); return; }
  // side shoot from the base once growing
  if (si >= 4) stem(c, p, h * 0.62, 5.5, -1, si, t, over, leafC, leafL, droop, 50);
  stem(c, p, h, 0, 1, si, t, over, leafC, leafL, droop, 0);
  void r;
}

// the hook a bean pushes up with, straightening as it rises
function seedlingHook(c, h, t) {
  const lift = Math.max(4, h * 1.6 * (0.4 + t));
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(1, -lift * 0.7, -1, -lift); c.quadraticCurveTo(-4, -lift - 3, -5, -lift + 2);
  stroke(c, 5.2, OUT); stroke(c, 2.8, P.stem);
  ell(c, -5.5, -lift + 2.5, 2.6, 1.6, P.beanLt, 1, 0.8);
}

function stem(c, p, h, dx, lean, si, t, over, leafC, leafL, droop, seedK) {
  const n = clamp(Math.round(h / (5 * U)) + 1, 2, 17);
  const step = h / n, pts = [[dx, 0]];
  for (let i = 1; i <= n; i++) pts.push([dx + Math.sin(i * 1.7 + p.v + seedK) * 1.4 + lean * i * 0.25, -i * step]);
  const stemC = over ? mix(P.stem, over > 0.6 ? '#3b2d22' : '#8a7a3a', over) : P.stem;
  // the square stem: an ink pass then the colour, with a pale edge
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) c.lineTo(q[0], q[1]);
  const sw = clamp(1.4 + h / 70, 1.6, 3.4);
  stroke(c, sw + 2.6, OUT); stroke(c, sw, stemC);
  // leaves, flowers, pods at the nodes
  const lowFlower = Math.floor(n * 0.35), podTop = si >= 6 ? Math.floor(n * (si >= 7 ? 0.75 : 0.6)) : 0;
  for (let i = 1; i <= n; i++) {
    const [x, y] = pts[i], side = (i + p.v) % 2 ? 1 : -1, k = i / n;
    // over: the lowest leaves blacken and drop first
    const dead = over && k < over * 0.7;
    if (!dead) leaf(c, x, y, side, (i <= 2 ? 0.75 : 1.15 - k * 0.55) * (h < 30 * U ? 0.85 : 1), i <= 2 ? 2 : k > 0.8 ? 2 : 4, k < over ? mix(leafC, '#4a3a28', over) : leafC, leafL, droop + (over ? 0.4 : 0), p.v + i);
    if (si >= 6 && i > lowFlower && i <= podTop && (p.bare ? (i + p.v) % 3 === 1 : (i + p.v) % 3 !== 0)) pods(c, x, y, -side, si, t, over, p.v + i);
    else if (si >= 5 && si < 8 && i > lowFlower && i < n && !(si >= 6 && i <= podTop)) flowers(c, x, y, -side, p.v + i, si === 5 ? t : 1);
  }
  // the growing tip (nipped black by frost)
  const [tx, ty] = pts[n];
  if (p.nip) { ell(c, tx, ty - 1, 2.2, 2.6, '#3b2d22', 1.1); }
  else if (!over) { ell(c, tx - 1.2, ty - 2, 1.6, 3, leafL, 1, -0.3); ell(c, tx + 1.2, ty - 2.2, 1.6, 3, leafC, 1, 0.3); }
}

// a pinnate leaf: a short stalk with pairs of oval, grey-green leaflets held
// up and out (they droop and fold when dry)
function leaf(c, x, y, side, size, count, col, lt, droop, seed) {
  const ang = -0.75 + droop * 1.1 + (hash(seed) - 0.5) * 0.25, len = 5.5 * U * size;
  const ex = x + side * Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(lerp(x, ex, 0.5), lerp(y, ey, 0.5) - 2, ex, ey); stroke(c, 2.8, OUT); stroke(c, 1.3, P.stem);
  const rx = 3.9 * U * size * (1 - droop * 0.25), ry = 1.75 * U * size * (1 - droop * 0.35);
  for (let j = 0; j < count; j++) {
    const f = count === 2 ? 0.55 + j * 0.45 : 0.3 + j * (0.7 / (count - 1));
    const px = lerp(x, ex, f), py = lerp(y, ey, f) - 1;
    const up = j % 2 === 0, last = j === count - 1;
    // leaflets point forward and a little up; the last pair reaches out past the stalk
    const la = last ? ang - 0.15 : ang + (up ? -0.85 : 0.55) + (hash(seed * 7 + j) - 0.5) * 0.35 + droop * 0.6;
    const rr = rx * (last ? 1.05 : 0.9 + hash(seed + j * 3) * 0.2);
    const cx = px + side * Math.cos(la) * rr * 0.85, cy = py + Math.sin(la) * rr * 0.85;
    const rot = side > 0 ? la : Math.PI - la;
    ell(c, cx, cy, rr, ry, up ? col : lt, 1.25, rot);
    c.beginPath(); c.moveTo(cx - Math.cos(rot) * rr * 0.75, cy - Math.sin(rot) * rr * 0.75); c.lineTo(cx + Math.cos(rot) * rr * 0.6, cy + Math.sin(rot) * rr * 0.6);
    stroke(c, 0.7, mix(col, '#2b1a10', 0.3));
  }
}

// white flowers with the black blotch, two to four to a node, held close
function flowers(c, x, y, side, seed, open) {
  const n = 2 + Math.floor(hash(seed) * 3);
  for (let j = 0; j < n; j++) {
    const a = -0.2 - j * 0.42 + (hash(seed + j) - 0.5) * 0.3, d = (1.6 + j * 1.1) * U;
    const fx = x + side * Math.cos(a) * d, fy = y + Math.sin(a) * d;
    const s = (0.55 + 0.45 * open) * 1.25;
    const rot = side > 0 ? a - 0.3 : Math.PI - a + 0.3;
    ell(c, fx, fy, 3.1 * s, 2 * s, '#fbf7ee', 1.1, rot);
    ell(c, fx + Math.cos(rot) * 1.4 * s, fy + Math.sin(rot) * 1.4 * s, 1.25 * s, 1.05 * s, '#2b1a10');
    ell(c, fx - Math.cos(rot) * 1.9 * s, fy - Math.sin(rot) * 1.9 * s - 0.4, 1.3 * s, 0.95 * s, '#cdb9dc');
  }
}

// pods from the lower leaf axils: slim and upright, then fat and hanging,
// then black and leathery
function pods(c, x, y, side, si, t, over, seed) {
  const n = hash(seed * 3) < 0.55 ? 1 : 2;
  for (let j = 0; j < n; j++) {
    const h0 = hash(seed + j * 5);
    const len = (si === 6 ? 6 + 8 * t : 14 + 3 * t) * U * (0.8 + h0 * 0.35);
    const fat = si === 6 ? 1.0 + 0.5 * t : 1.85 + h0 * 0.25;
    // upright and out while setting; their weight brings them down as they fill
    const a = si === 6 ? -1.15 + j * 0.45 + h0 * 0.3 : si === 7 ? lerp(0.15, 0.85, t) + j * 0.4 + h0 * 0.3 : 1.05 + j * 0.3 + h0 * 0.2;
    const col = si >= 8 ? mix('#7d9a52', '#2f2620', clamp(over * 1.4, 0, 1)) : si === 7 ? '#8db35b' : '#86a85a';
    c.save(); c.translate(x + side * 1.5, y + j * 2); c.rotate(side > 0 ? a : Math.PI - a);
    if (side < 0) c.scale(1, -1);
    const w = fat * U, bumps = 4;
    c.beginPath(); c.moveTo(0, -w * 0.3);
    for (let b = 1; b <= bumps; b++) { const bx = (b / bumps) * len; c.quadraticCurveTo(bx - len / bumps / 2, -w * 1.25, bx, -w * 0.8); }
    c.quadraticCurveTo(len + w * 1.2, -w * 0.2, len + w * 0.2, w * 0.7);
    c.quadraticCurveTo(len * 0.55, w * 1.35, 0, w * 0.35);
    c.closePath(); c.fillStyle = col; c.fill(); stroke(c, 1.25);
    if (si === 7) { c.beginPath(); c.moveTo(len * 0.12, -w * 0.35); c.quadraticCurveTo(len * 0.5, -w * 0.75, len * 0.85, -w * 0.35); stroke(c, 0.9, '#bcd68e'); }
    c.restore();
  }
}

// ---------- the broad bean, below ground ----------
export function beanRoots(c, p) {
  const si = stageIndex(p), t = stageT(p);
  const sd = 5 * BU, seedR = 1.4 * BU;
  const over = si >= 8;
  const rootC = over ? '#d8c39a' : P.root;
  // the seed stays below ground (a bean's seed leaves never come up), shrinking as the plant feeds on it
  const shrink = si <= 1 ? 1 + 0.15 * (si === 1 ? 1 : t) : clamp(1.15 - (p.gdd - 70) / 400, 0.45, 1.15);
  const seedC = si <= 1 ? '#c9b98a' : mix('#c9b98a', '#8a6a44', clamp((p.gdd - 70) / 300, 0, 1));
  if (si === 0) { ell(c, 0, sd, seedR * shrink, seedR * 0.72 * shrink, seedC, 1.2, 0.3); ell(c, -seedR * 0.3, sd - seedR * 0.2, seedR * 0.25, seedR * 0.15, '#3b2d22', 0, 0.3); return; }
  if (si === 1) {
    // the radicle goes down first, then the shoot hooks up
    const rl = (3 + 8 * t) * BU;
    c.beginPath(); c.moveTo(seedR * 0.4, sd); c.quadraticCurveTo(seedR * 0.6, sd + rl * 0.6, 0, sd + rl); stroke(c, 3.4, OUT); stroke(c, 1.8, rootC);
    if (t > 0.3) { const sl = (t - 0.3) / 0.7 * (sd - 2); c.beginPath(); c.moveTo(0, sd - seedR * 0.5); c.quadraticCurveTo(1, sd - sl * 0.7, -1.5, sd - sl); stroke(c, 3.6, OUT); stroke(c, 2, '#e9e1b0'); }
    ell(c, 0, sd, seedR * shrink, seedR * 0.72 * shrink, seedC, 1.2, 0.3);
    return;
  }
  // the stem below ground down to the seed
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0.5, sd); stroke(c, 3.6, OUT); stroke(c, 2, '#cfd6a8');
  const depth = clamp(6 + p.gdd / 14, 8, 38) * BU;
  // the tap root
  c.beginPath(); c.moveTo(0.5, sd); c.bezierCurveTo(2, sd + depth * 0.3, -2, sd + depth * 0.7, 1, sd + depth);
  stroke(c, 3.6, OUT); stroke(c, 2, rootC);
  // laterals, more as it grows, shorter and steeper deeper down, each a little different
  const nl = clamp(Math.round(p.gdd / 85), 2, 7);
  for (let i = 0; i < nl; i++) {
    const hv = hash(p.v * 5 + i), k = (i + 0.6 + hv * 0.5) / (nl + 1), y0 = sd + depth * k * 0.85, side = (i + p.v) % 2 ? 1 : -1;
    const len = (1 - k * 0.5) * clamp(p.gdd / 14, 6, 30) * (0.6 + hv * 0.7);
    const dip = 0.35 + k * 0.6 + hash(p.v + i * 9) * 0.3;
    const ex = side * len, ey = y0 + len * dip;
    c.beginPath(); c.moveTo(0, y0); c.bezierCurveTo(side * len * 0.3, y0 + 2, side * len * 0.7, y0 + len * dip * 0.3, ex, ey);
    stroke(c, 2.5, OUT); stroke(c, 1.1, rootC);
    // a side root off the lateral, and fine hairs
    if (len > 16) { const f = 0.5 + hv * 0.2, bx = side * len * f, by = y0 + len * dip * f * f; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + side * 4, by + 6, bx + side * 2, by + 11 + hv * 6); stroke(c, 2, OUT); stroke(c, 0.8, rootC); }
    // nitrogen-fixing nodules, pink while working
    if (si >= 3) {
      const nn = clamp(Math.round((p.gdd - 150) / 140 + hv), 1, 3);
      for (let j = 0; j < nn; j++) { const f = 0.22 + j * 0.2 + hv * 0.05; ell(c, side * len * f, y0 + len * dip * f * f + 1.2, 1.9 + hv * 0.6, 1.6, over ? '#b9a08a' : P.nodule, 0.9); }
    }
  }
  ell(c, 0.6, sd, seedR * shrink, seedR * 0.7 * shrink, seedC, 1.1, 0.3);
}

// ---------- couch grass ----------
// a tuft of narrow blades; `g` 0-1 grows it, `season` dulls it in winter
export function couchShoot(c, x, g, winter, seed, sway = 0) {
  const n = 7 + Math.floor(hash(seed) * 4), h = (10 + 22 * g) * U * (winter ? 0.75 : 1);
  const col = winter ? '#9aa65a' : P.couch, dk = winter ? '#7b844a' : P.couchDk;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * 1.1 + (hash(seed + i) - 0.5) * 0.3, bh = h * (0.6 + hash(seed * 3 + i) * 0.45);
    const tx = x + Math.sin(a) * bh * 0.55 + sway * bh * 0.08, ty = -Math.cos(a) * bh;
    c.beginPath(); c.moveTo(x - 1.8, 0); c.quadraticCurveTo(x + Math.sin(a) * bh * 0.2 - 1, ty * 0.5, tx, ty); c.quadraticCurveTo(x + Math.sin(a) * bh * 0.25 + 2.2, ty * 0.45, x + 1.8, 0);
    if (pass === 0) stroke(c, 2.4, OUT); else { c.fillStyle = i % 2 ? col : dk; c.fill(); }
  }
}
// a rhizome piece: x0..x1 in world units at depth (world), `lift` 0-1 raises it
// towards the surface (loosened soil). Snapped ends drawn broken.
export function rhizome(c, x0, x1, depth, shoots, o = {}) {
  const pts = [], n = Math.max(2, Math.round((x1 - x0) / 6));
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n), lift = o.liftAt ? o.liftAt(x) : 0;
    pts.push([x, depth * (1 - lift * 0.75) + Math.sin(x * 0.09 + (o.seed || 0)) * 2.5]);
  }
  const col = o.snapped ? '#e8dcbc' : P.root;
  // the uprights to each shoot
  for (const sx of shoots) {
    const y = yAt(pts, sx);
    c.beginPath(); c.moveTo(sx, y); c.quadraticCurveTo(sx + 2, y * 0.5, sx, 0); stroke(c, 3.6, OUT); stroke(c, 1.8, col);
  }
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) c.lineTo(q[0], q[1]);
  stroke(c, 4.6, OUT); stroke(c, 2.6, col);
  // nodes every 4 cm with a scale and a few rootlets
  for (let x = x0 + 3; x < x1 - 2; x += 4 * BU * 0.7) {
    const y = yAt(pts, x);
    c.beginPath(); c.moveTo(x, y - 2.2); c.lineTo(x, y + 2.2); stroke(c, 1, P.rootDk);
    if (hash(x * 0.3) < 0.55) { c.beginPath(); c.moveTo(x, y + 1.5); c.lineTo(x + (hash(x) - 0.5) * 6, y + 6 + hash(x * 2) * 4); stroke(c, 0.7, P.rootDk); }
  }
  // snapped ends: a jagged, browned break
  for (const [ex, dir] of [[x0, -1], [x1, 1]]) {
    if (!(o.brokenA && dir < 0) && !(o.brokenB && dir > 0)) continue;
    const y = yAt(pts, ex);
    c.beginPath(); c.moveTo(ex, y - 2.6); c.lineTo(ex + dir * 2, y - 0.6); c.lineTo(ex, y + 0.4); c.lineTo(ex + dir * 2.4, y + 2.4);
    stroke(c, 1.6, '#9a7a50');
  }
}
function yAt(pts, x) {
  for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const a = pts[i - 1], b = pts[i]; return lerp(a[1], b[1], (x - a[0]) / Math.max(0.001, b[0] - a[0])); }
  return pts[pts.length - 1][1];
}

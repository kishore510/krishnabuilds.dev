// The side view: one row of the plot side-on with the soil cut away. A
// camera along the slice, the soil cross-section, the plants (cached as
// sprites per stage), the couch's rhizomes, the gardener, the robin and the
// hand jobs as they happen.
import { GRID, P, BEDS, ALL_BEDS, WILD, CROPS, PESTS } from './data.js';
import { V, OUT, ell, stroke, clamp, lerp, hash, mix, canvas, text, rrect, pin } from './gfx.js';
import { U, BU, CU, couchShoot, rhizome } from './art.js';
import { cropTop, cropRoots, BOX, ROOTBOX } from './art-crops.js';
import { weedTop, weedRoots, WBOX } from './art-weeds.js';
import { farLayer, shed, butt, compost } from './scenery.js';
import { perennialsSide, greenhouseSide } from './art-site.js';
import { structsSide, raisedSide } from './art-build.js';
import { drawGardener, GS } from './gardener.js';
import { stageIndex, heightOf } from './crops.js';
import { seasonOf, clampWeek } from './weather.js';
import { pestSkin, rootSkin, bugsOn, slug, cover, trap, pondSide, logsSide, flowersSide, hoverfly, butterfly, pigeon } from './art-pests.js';
import { flowersInBloom, hogAwake } from './pests.js';

export const PLOT_W = GRID.W * CU;
export const SV = { x: 1500, z: 0.6, gy: 250, row: 3 };
export const zBase = () => (V.h / 412) * 0.85;
export const gyBase = () => V.h * 0.62;
export const toWorld = (sx, sy) => ({ x: SV.x + (sx - V.w / 2) / SV.z, y: (sy - SV.gy) / SV.z });
export const toScreen = (wx, wy) => ({ x: (wx - SV.x) * SV.z + V.w / 2, y: SV.gy + wy * SV.z });

export function clampSide() {
  const zb = zBase();
  SV.z = clamp(SV.z, zb * 0.7, zb * 3.2);
  const half = V.w / 2 / SV.z;
  SV.x = half * 2 > PLOT_W + 200 ? PLOT_W / 2 : clamp(SV.x, half - 100, PLOT_W + 100 - half);
  const k = Math.max(0, SV.z / zb - 1);
  SV.gy = clamp(SV.gy, gyBase() - k * V.h * 0.55, gyBase() + k * V.h * 0.22);
  if (SV.z <= zb) SV.gy = gyBase();
}
export function zoomSideAt(z, sx, sy) {
  const w = toWorld(sx, sy);
  SV.z = z; clampSide();
  SV.x = w.x - (sx - V.w / 2) / SV.z; SV.gy = sy - w.y * SV.z;
  clampSide();
}
export function centreOn(wx) { SV.x = wx; clampSide(); }

// ---------- sprites for plants ----------
const sprites = new Map();
function zq() { return Math.pow(2, Math.round(Math.log2(SV.z * V.dpr) * 2) / 2); }
function sprite(key, w, h, ox, oy, draw) {
  const q = zq(), k = `${key}|${q}`;
  let s = sprites.get(k);
  if (!s) {
    if (sprites.size > 600) sprites.clear();
    const cv = canvas(w * q, h * q), c = cv.getContext('2d');
    c.scale(q, q); c.translate(ox, oy); draw(c);
    s = { cv, w, h, ox, oy }; sprites.set(k, s);
  }
  return s;
}
export function clearSprites() { sprites.clear(); }
const q4 = (v) => Math.round((v || 0) * 5);
const topKey = (p, droop) => `t|${p.crop}|${Math.round(p.gdd / 12)}|${p.v % 8}|${p.nip ? 1 : 0}|${p.bolt ? 1 : 0}|${droop}|${q4(p.hit)}${q4(p.blight)}${q4(p.mildew)}|${p.cut ? 1 : 0}${p.earthed || 0}${p.sup === 0 ? 0 : 1}${p.bare ? 1 : 0}${p.marrow ? 1 : 0}`;
const rootKey = (p) => `r|${p.crop}|${Math.round(p.gdd / 12)}|${p.v % 8}|${p.bolt ? 1 : 0}|${q4(p.fly)}${p.club ? 1 : 0}${p.tuberRot ? 1 : 0}`;
// a climber with nothing to climb sprawls along the ground
const sprawls = (p) => p.sup === 0 && CROPS[p.crop].support && stageIndex(p) >= 3;
const wKey = (w, part) => `${part}|${w.kind}|${Math.round(w.gdd / 10)}|${(w.v || w.id) % 8}|${w.top ? 1 : 0}|${Math.round(w.root || 0)}|${Math.round((w.vigor || 1) * 4)}`;
const WROOT = { groundsel: [40, 60], chickweed: [45, 50], bittercress: [30, 50], dandelion: [50, 130], bindweed: [130, 200] };
// a plant drawn at its place (lift: raised by a hand pulling it)
function drawPlantTop(c, p, A, wind, lift = 0) {
  const droop = Math.round((A.droop?.(p) || 0) * 3) / 3, [bw, bh] = BOX[p.crop] || BOX.bean;
  const s = sprite(topKey(p, droop), bw * 2, bh + 10, bw, bh, (k) => { cropTop(k, p, { droop }); pestSkin(k, p, bw, bh, heightOf(p) * U); });
  const sw = wind * Math.sin(A.t * 1.4 + p.x * 1.3) * 0.05 * Math.min(1, p.gdd / 400);
  c.save(); c.translate(p.x * CU, -lift); c.transform(1, 0, sw, 1, 0, 0);
  const flop = sprawls(p);
  if (flop) { c.save(); c.scale(1.25, 0.42); }
  c.drawImage(s.cv, -s.ox, -s.oy, s.w, s.h);
  if (flop) c.restore();
  if (p.cats || p.aph > 0.05 || p.collar) bugsOn(c, p, heightOf(p) * U * (flop ? 0.42 : 1), A.t, V.calm);
  c.restore();
}
function drawPlantRoots(c, p, lift = 0) {
  const [rw, rh] = ROOTBOX[p.crop] || ROOTBOX.bean;
  const s = sprite(rootKey(p), rw * 2, rh + 10, rw, 6, (k) => { cropRoots(k, p); rootSkin(k, p, rw, rh); });
  c.drawImage(s.cv, p.x * CU - s.ox, -s.oy - lift, s.w, s.h);
}
function drawWeed(c, w, A, wind, part, lift = 0) {
  if (part === 'top') {
    if (!w.top) return;
    const [bw, bh] = WBOX[w.kind];
    const s = sprite(wKey(w, 't'), bw * 2, bh + 10, bw, bh, (k) => weedTop(k, w, {}));
    const sw = wind * Math.sin(A.t * 1.6 + w.x * 2.1) * 0.06;
    c.save(); c.translate(w.x * CU, -lift); c.transform(1, 0, sw, 1, 0, 0); c.drawImage(s.cv, -s.ox, -s.oy, s.w, s.h); c.restore();
  } else {
    const [rw, rh] = WROOT[w.kind];
    const s = sprite(wKey(w, 'r'), rw * 2, rh + 10, rw, 6, (k) => weedRoots(k, w));
    c.drawImage(s.cv, w.x * CU - s.ox, -s.oy - lift, s.w, s.h);
  }
}

// ---------- the soil ----------
const cellColor = (cell) => {
  let col = cell.state === 'turf' ? P.turfSoil : cell.state === 'rough' ? mix(P.turfSoil, P.soil, 0.5) : P.soil;
  if (cell.kind !== 'bed') col = P.turfSoil;
  if (cell.moist < 0.3) col = mix(col, P.dry, (0.3 - cell.moist) / 0.3 * 0.8);
  else if (cell.moist > 0.82) col = mix(col, P.wet, (cell.moist - 0.82) / 0.18 * 0.8);
  if (cell.state === 'dug' && cell.loose > 0) col = mix(col, P.tilth, 0.35);
  return col;
};

function drawSoil(c, S, y, cx0, cx1, bottom) {
  // the deep subsoil, then the subsoil band with a wavy top
  c.fillStyle = P.soilDeep; c.fillRect(cx0 * CU, 0, (cx1 - cx0 + 1) * CU, bottom);
  c.beginPath(); c.moveTo(cx0 * CU, 60 * BU);
  for (let x = cx0 * CU; x <= (cx1 + 1) * CU; x += 30) c.lineTo(x, 58 * BU + Math.sin(x * 0.02) * 6 + hash(Math.floor(x / 30)) * 6);
  c.lineTo((cx1 + 1) * CU, 0); c.lineTo(cx0 * CU, 0); c.closePath(); c.fillStyle = P.soilDk; c.fill();
  // the topsoil, cell by cell
  for (let x = cx0; x <= cx1; x++) {
    const cell = S.cells[y * GRID.W + x];
    c.beginPath(); c.moveTo(x * CU, 0); c.lineTo(x * CU + CU, 0);
    for (let k = 4; k >= 0; k--) c.lineTo(x * CU + (k / 4) * CU, 30 * BU + Math.sin((x * CU + k * CU / 4) * 0.03) * 5);
    c.closePath(); c.fillStyle = cellColor(cell); c.fill();
    // crumbs and stones
    for (let i = 0; i < 7; i++) {
      const h = hash(x * 31 + y * 7 + i), px = x * CU + h * CU, py = 6 + hash(x * 13 + i * 3) * 160;
      const deep = py > 30 * BU;
      ell(c, px, py, 2 + h * 4, 1.4 + h * 2.4, deep ? '#5b3c25' : mix(cellColor(cell), '#c09060', 0.3), i % 3 === 0 ? 1 : 0);
    }
    if (hash(x * 17 + y) < 0.35) ell(c, x * CU + hash(x + y) * CU, 120 + hash(x * 5) * 160, 7, 5, '#9a8c80', 1.4);
    // a turf's mat of fine roots
    if (cell.kind === 'bed' && cell.state === 'turf') for (let i = 0; i < 9; i++) { const px = x * CU + (i + 0.5) * CU / 9; c.beginPath(); c.moveTo(px, 2); c.lineTo(px + (hash(i + x) - 0.5) * 8, 10 + hash(i * 3 + x) * 14); stroke(c, 0.8, '#d8c9a2'); }
  }
}

const inPond = (S, x, y) => S.wild?.pond && x >= WILD.pond.x0 && x <= WILD.pond.x1 && y >= WILD.pond.y0 && y <= WILD.pond.y1;
function drawSurface(c, S, y, cx0, cx1, t, winter) {
  for (let x = cx0; x <= cx1; x++) {
    const cell = S.cells[y * GRID.W + x], x0 = x * CU;
    if (inPond(S, x, y)) continue;
    if (cell.kind === 'bed' && cell.state !== 'turf') {
      // dug soil: lumps and clods, finer where it is loose
      const fine = cell.loose > 0;
      c.beginPath(); c.moveTo(x0, 0);
      for (let k = 0; k <= 9; k++) c.lineTo(x0 + (k / 9) * CU, -2 - hash(x * 9 + k) * (cell.state === 'rough' ? 9 : fine ? 4 : 6));
      c.lineTo(x0 + CU, 4); c.lineTo(x0, 4); c.closePath(); c.fillStyle = mix(cellColor(cell), P.tilth, 0.4); c.fill();
      c.beginPath(); c.moveTo(x0, 0); for (let k = 0; k <= 9; k++) c.lineTo(x0 + (k / 9) * CU, -2 - hash(x * 9 + k) * (cell.state === 'rough' ? 9 : fine ? 4 : 6)); stroke(c, 1.6);
      for (let i = 0; i < (cell.state === 'rough' ? 4 : 3); i++) ell(c, x0 + hash(x * 5 + i) * CU, -3 - hash(i + x) * 4, 3 + hash(i * 7 + x) * 3, 2.4, mix(P.tilth, '#a07040', 0.3), 1.1);
      if (cell.state === 'rough') grassBlades(c, x0, x0 + CU, 3, 14, winter ? '#8a9a52' : P.grassDk, x * 7);
    } else if (cell.kind === 'bed') {
      // neglected turf: a matted, tussocky sward
      c.beginPath(); c.rect(x0, -4, CU, 6); c.fillStyle = winter ? '#7b8a48' : P.grassDk; c.fill();
      grassBlades(c, x0, x0 + CU, 13, 22, winter ? '#9aa65a' : P.grass, x * 13);
      c.beginPath(); c.moveTo(x0, -4); c.lineTo(x0 + CU, -4); stroke(c, 1.4);
    } else {
      // mown grass strips, paths and the ground by the shed
      c.beginPath(); c.rect(x0, -6, CU, 8); c.fillStyle = winter ? '#8a9a52' : P.grass; c.fill();
      c.beginPath(); c.moveTo(x0, -6); c.lineTo(x0 + CU, -6); stroke(c, 1.6);
      grassBlades(c, x0, x0 + CU, 9, 7, winter ? '#7b8a48' : P.grassDk, x * 5);
    }
    // the cut edge where a bed meets the grass
    const next = x < GRID.W - 1 ? S.cells[y * GRID.W + x + 1] : null;
    if (next && (next.kind === 'bed') !== (cell.kind === 'bed')) { c.beginPath(); c.moveTo(x0 + CU, -6); c.lineTo(x0 + CU, 10); stroke(c, 2); }
  }
}
function grassBlades(c, x0, x1, n, h, col, seed) {
  c.beginPath();
  for (let i = 0; i < n; i++) { const x = lerp(x0, x1, (i + hash(seed + i)) / n), bh = h * (0.5 + hash(seed * 3 + i) * 0.6); c.moveTo(x, 0); c.quadraticCurveTo(x + 1, -bh * 0.5, x + (hash(i + seed) - 0.5) * 6, -bh); }
  stroke(c, 1.6, col);
}

// ---------- mulch: a dark crumbly blanket over the soil ----------
function drawMulch(c, S, y, cx0, cx1) {
  for (let x = cx0; x <= cx1; x++) {
    const cell = S.cells[y * GRID.W + x];
    if (!(cell.mulch > 0)) continue;
    const x0 = x * CU, th = 4 + Math.min(1, cell.mulch / 8) * 5;
    c.beginPath(); c.moveTo(x0, 2);
    for (let k = 0; k <= 10; k++) c.lineTo(x0 + (k / 10) * CU, -th + hash(x * 11 + k) * 3);
    c.lineTo(x0 + CU, 2); c.closePath(); c.fillStyle = '#3b2616'; c.fill(); stroke(c, 1.2);
    for (let i = 0; i < 6; i++) ell(c, x0 + hash(x * 7 + i) * CU, -th * 0.5 + hash(i * 5 + x) * 2, 2.6, 1.4, i % 2 ? '#5a3a22' : '#6a5030', 0.8, hash(i + x));
  }
}

// ---------- the drill: a groove along the row ----------
function drawDrill(c, x0, x1) {
  c.beginPath(); c.moveTo(x0, -1);
  for (let x = x0; x <= x1; x += 8) c.lineTo(x, 3 + Math.sin(x * 0.4) * 0.6);
  c.lineTo(x1, -1); stroke(c, 5, '#4a3020'); stroke(c, 2.4, '#6b4426');
}

// ---------- the whole view ----------
// ctx: { S, g (gardener), job, robin, worms, fx, t, wind, droop }
export function drawSide(c, A) {
  const { S } = A, y = SV.row, season = seasonOf(S.week), winter = season === 'winter';
  const z = SV.z, dpr = V.dpr;
  // the far layers, with a little parallax
  const far = farLayer(season, V.w, V.h, Math.round(gyBase()));
  const farH = far.height / dpr, ox = -(SV.x / PLOT_W) * 880 - (V.w / 2) * (z / zBase() - 1) * 0.2;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (SV.gy - farH > 0) { c.fillStyle = '#c7dde2'; c.fillRect(0, 0, V.w, SV.gy - farH + 2); }
  c.drawImage(far, ox, SV.gy - farH, far.width / dpr, farH);
  // into the world
  c.setTransform(dpr * z, 0, 0, dpr * z, dpr * (V.w / 2 - SV.x * z), dpr * SV.gy);
  const wx0 = SV.x - V.w / 2 / z, wx1 = SV.x + V.w / 2 / z;
  const cx0 = clamp(Math.floor(wx0 / CU) - 1, 0, GRID.W - 1), cx1 = clamp(Math.floor(wx1 / CU) + 1, 0, GRID.W - 1);
  // grass beyond the plot's ends
  c.fillStyle = P.turfSoil; c.fillRect(-2000, 0, 2000, 2000); c.fillRect(PLOT_W, 0, 2000, 2000);
  c.fillStyle = winter ? '#8a9a52' : P.grass; c.fillRect(-2000, -6, 2000, 8); c.fillRect(PLOT_W, -6, 2000, 8);
  // the plot's own big things behind the slice
  if (y <= 8) { structsSide(c, S, CU); shed(c, 1 * CU, 6 * CU - 20); butt(c, 6.8 * CU, S.butt); if (S.built?.butt2) butt(c, 7.65 * CU, S.butt); }
  else if (y < 20) compost(c, 1 * CU, 7 * CU, A.t);
  perennialsSide(c, S, y, S.week, A.t, V.calm); greenhouseSide(c, S, y, A.t, V.calm);
  const bottom = (V.h - SV.gy) / z + 10;
  drawSoil(c, S, y, cx0, cx1, bottom);
  for (const id of S.raised || []) { const b = ALL_BEDS[id - 1]; if (y >= b.y0 && y <= b.y1) raisedSide(c, b, CU); }
  if (S.wild?.pond && y >= WILD.pond.y0 && y <= WILD.pond.y1) pondSide(c, WILD.pond.x0 * CU, (WILD.pond.x1 + 1) * CU, A.t, S.wild.frogs, V.calm, winter);
  // worms below
  for (const w of A.worms) if (w.x > wx0 - 50 && w.x < wx1 + 50) worm(c, w, A.t);
  // drills
  for (const d of S.drills) if (d.y === y) drawDrill(c, d.x0 * CU, d.x1 * CU);
  if (A.job && A.job.kind === 'drill') drawDrill(c, Math.min(A.job.a, A.job.b) * CU, Math.max(A.job.a, A.job.b) * CU);
  // couch rhizomes, below ground
  const pull = A.job && A.job.kind === 'pull' ? A.job : null, pullK = pull && pull.target === 'couch' ? pull : null;
  for (const k of S.couch) {
    if (k.y !== y || k.x1 * CU < wx0 - 60 || k.x0 * CU > wx1 + 60) continue;
    const liftAt = (x) => { const cell = S.cells[y * GRID.W + clamp(Math.floor(x / CU), 0, GRID.W - 1)]; return cell.loose > 0 ? 0.65 : 0; };
    if (pullK && pullK.k === k) { drawPulling(c, k, pullK, liftAt); continue; }
    rhizome(c, k.x0 * CU, k.x1 * CU, k.depth * BU, k.shoots.map((s) => s * CU), { liftAt, snapped: !!k.snapped, brokenA: k.snapEnd === 'a', brokenB: k.snapEnd === 'b', seed: k.id });
  }
  // roots and seeds: weeds', then the crops'
  const lifted = pull && pull.target !== 'couch' ? pull.obj : null, lift = lifted ? pull.prog * 60 : 0;
  const weeds = S.weeds.filter((w) => w.y === y && w.x * CU > wx0 - 140 && w.x * CU < wx1 + 140);
  for (const w of weeds) drawWeed(c, w, A, 0, 'root', w === lifted ? lift : 0);
  const plants = S.plants.filter((p) => p.y === y && p.x * CU > wx0 - 160 && p.x * CU < wx1 + 160);
  for (const p of plants) drawPlantRoots(c, p, p === lifted ? lift : 0);
  surfaceAndAbove(c, A, S, y, cx0, cx1, plants, winter, pull, weeds, lifted, lift);
  // feedback in the world
  A.fx.drawWorld(c);
  // screen-space labels
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  labels(c, A, S, y, wx0, wx1);
}

function surfaceAndAbove(c, A, S, y, cx0, cx1, plants, winter, pull, weeds, lifted, lift) {
  drawSurface(c, S, y, cx0, cx1, A.t, winter);
  drawMulch(c, S, y, cx0, cx1);
  for (const tr of S.traps || []) if (tr.y === y) trap(c, tr.x * CU, tr);
  // the wild corners on this slice
  const W_ = S.wild || {};
  if (W_.logs && y >= WILD.logs.y0 && y <= WILD.logs.y1) logsSide(c, WILD.logs.x0 * CU, (WILD.logs.x1 + 1) * CU, W_.hog, hogAwake(S), A.t, V.calm);
  const bloom = flowersInBloom(S);
  if (W_.flowers && y >= WILD.flowers.y0 && y <= WILD.flowers.y1) flowersSide(c, WILD.flowers.x0 * CU, (WILD.flowers.x1 + 1) * CU, bloom, A.t, V.calm, seasonOf(S.week));
  for (const d of S.drills) if (d.y === y) { c.beginPath(); c.moveTo(d.x0 * CU, 0); c.lineTo(d.x1 * CU, 0); stroke(c, 2, '#4a3020'); }
  // couch shoots
  const wind = V.calm ? 0 : A.wind;
  for (const k of S.couch) {
    if (k.y !== y) continue;
    for (const s of k.shoots) {
      if (pull && pull.target === 'couch' && pull.k === k && Math.abs(s - pull.sx) < 0.01) continue;
      couchShoot(c, s * CU, 0.55 + hash(k.id + s) * 0.45, winter, Math.floor(s * 100), Math.sin(A.t * 1.7 + s) * wind);
    }
  }
  for (const w of weeds) drawWeed(c, w, A, wind, 'top', w === lifted ? lift : 0);
  // the gardener behind or in front: behind the row's plants when beside them
  const gBehind = A.g && !A.job;
  if (gBehind) drawGardener(c, A.g);
  for (const p of plants) if (stageIndex(p) >= 1) drawPlantTop(c, p, A, wind, p === lifted ? lift : 0);
  // slugs and snails out on the soil this morning
  for (const sl of S.slugsOut || []) if (sl.y === y && (!A.picked || A.picked.id !== sl.id)) slug(c, sl.x * CU, 0, sl, A.t, V.calm);
  // nets and fleece over their rows (and the one being unrolled)
  for (const cv of S.covers || []) if (cv.y === y) { const b = ALL_BEDS.find((q) => q.id === cv.bed); cover(c, b.x0 * CU + 4, (b.x1 + 1) * CU - 4, cv.kind, cv.kind === 'net' ? 130 : 70, A.t, V.calm); }
  if (A.job && A.job.kind === 'cover' && Math.abs(A.job.b - A.job.a) > 0.1) cover(c, Math.min(A.job.a, A.job.b) * CU, Math.max(A.job.a, A.job.b) * CU, A.job.cover, A.job.cover === 'net' ? 130 : 70, A.t, V.calm);
  // visitors: hoverflies to the flowers, cabbage whites over open brassicas, a pigeon
  critters(c, A, S, y, plants, bloom);
  if (A.job) drawJob(c, A, A.job);
  if (A.g && !gBehind) drawGardener(c, A.g);
  if (A.job) drawJobFront(c, A, A.job);
  if (A.robin) robin(c, A.robin, A.t);
}

// a couch piece being pulled: the run lifts out of the ground with the hand
function drawPulling(c, k, J, liftAt) {
  const a = J.span.a, b = J.span.b, rise = J.prog * 60;
  // the parts that stay in the ground
  if (a > k.x0 + 0.02) rhizome(c, k.x0 * CU, a * CU, k.depth * BU, k.shoots.filter((s) => s < a).map((s) => s * CU), { liftAt, brokenB: true, seed: k.id });
  if (b < k.x1 - 0.02) rhizome(c, b * CU, k.x1 * CU, k.depth * BU, k.shoots.filter((s) => s > b).map((s) => s * CU), { liftAt, brokenA: true, seed: k.id + 1 });
  // the pulled run, arching up towards the hand
  const sx = J.sx * CU, hy = -rise;
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const x = lerp(a, b, i / 16) * CU, d = Math.abs(x - sx) / Math.max(1, (b - a) * CU);
    const base = k.depth * BU * (1 - (liftAt(x) || 0) * 0.75);
    pts.push([x + (sx - x) * J.prog * 0.35, lerp(base, hy + 10, J.prog * (1 - d * 1.2)) + d * 6]);
  }
  c.beginPath(); c.moveTo(sx, hy); c.lineTo(sx, base0(pts, sx)); stroke(c, 4, OUT); stroke(c, 2, P.root);
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) c.lineTo(q[0], q[1]);
  stroke(c, 4.6, OUT); stroke(c, 2.6, P.root);
  for (const s of k.shoots.filter((q) => q >= a && q <= b && Math.abs(q - J.sx) > 0.01)) {
    const q = pts[Math.round((s - a) / Math.max(0.001, b - a) * 16)];
    if (q) couchShoot(c, q[0], 0.4, false, Math.floor(s * 100));
  }
  // the gripped tuft
  c.save(); c.translate(0, hy); couchShoot(c, sx, 0.8, false, Math.floor(J.sx * 100), J.wob); c.restore();
}
const base0 = (pts, x) => { let best = pts[0]; for (const q of pts) if (Math.abs(q[0] - x) < Math.abs(best[0] - x)) best = q; return best[1]; };

function critters(c, A, S, y, plants, bloom) {
  const t = A.t, calm = V.calm, wk = clampWeek(S.week);
  if (bloom) {
    const anchors = plants.filter((p) => stageIndex(p) >= 3).slice(0, 3);
    anchors.forEach((p, i) => { const h = heightOf(p) * U; hoverfly(c, p.x * CU + (calm ? 20 : Math.sin(t * 0.9 + i * 2) * 50), -h - 30 - (calm ? 0 : Math.sin(t * 1.7 + i) * 18), t, calm); });
  }
  if (wk >= PESTS.whites.from && wk <= PESTS.whites.to && !calm) {
    const open = plants.filter((p) => CROPS[p.crop].family === 'Brassicas' && stageIndex(p) >= 3 && !(S.covers || []).some((cv) => cv.y === y && cv.kind === 'net'));
    open.slice(0, 2).forEach((p, i) => butterfly(c, p.x * CU + Math.sin(t * 0.7 + i * 3) * 80, -150 - Math.sin(t * 1.3 + i) * 40 - i * 30, t + i, calm));
  }
  if (A.pigeon && A.pigeon.y === y) pigeon(c, A.pigeon.x, A.pigeon.h, A.pigeon.face, t, calm, A.pigeon.peck || 0);
}

// ---------- the jobs in progress ----------
function drawJob(c, A, J) {
  if (J.kind === 'fork') fork(c, J);
  if (J.kind === 'hoe') hoe(c, J, A.t);
}
// the Dutch hoe: a flat blade pushed just under the surface
function hoe(c, J, t) {
  const x = J.x * CU, d = J.depth * 5 * BU, a = -0.9 * J.face;
  // where it has been: a fresh scuffed line
  c.beginPath(); c.moveTo(Math.min(J.a, J.b) * CU, 1); c.lineTo(Math.max(J.a, J.b) * CU, 1); stroke(c, 3, mix(P.tilth, '#c09060', 0.3));
  c.save(); c.translate(x, d);
  c.beginPath(); c.moveTo(-14 * J.face, 0); c.lineTo(10 * J.face, 0); stroke(c, 5, OUT); stroke(c, 3, '#b9bcc0');
  c.beginPath(); c.moveTo(-14 * J.face, 0); c.lineTo(-18 * J.face, -10); c.moveTo(10 * J.face, 0); c.lineTo(14 * J.face, -10); stroke(c, 3, OUT);
  c.rotate(a); c.beginPath(); c.moveTo(0, -10); c.lineTo(0, -190 * GS); stroke(c, 7, OUT); stroke(c, 4.4, P.wood);
  c.restore();
}
// the watering can at the hand, tipped to pour while the finger is down
function can(c, J, t) {
  const x = J.x * CU, y = -70 * GS, tip = J.pouring ? 0.55 : 0.1;
  c.save(); c.translate(x - 34 * J.face * GS, y); c.scale(J.face * GS, GS); c.rotate(tip);
  c.beginPath(); c.rect(-24, -18, 40, 34); c.fillStyle = '#4f8a6a'; c.fill(); stroke(c, 2);
  c.beginPath(); c.moveTo(14, 8); c.lineTo(42, -12); stroke(c, 6, OUT); stroke(c, 3.4, '#4f8a6a');
  ell(c, 43, -13, 5, 4, '#6aa080', 1.6);
  c.beginPath(); c.moveTo(-22, -18); c.quadraticCurveTo(-4, -38, 12, -18); stroke(c, 3.6, OUT);
  c.restore();
  if (J.pouring && !V.calm) {
    const sx = x + 4 * J.face, sy = y - 4;
    c.beginPath();
    for (let i = 0; i < 9; i++) { const k = ((t * 3 + i / 9) % 1), px = sx + (hash(i) - 0.5) * 18 + k * 6 * J.face, py = sy + k * (-y + 4); c.moveTo(px, py); c.lineTo(px + 1, py + 7); }
    stroke(c, 1.6, '#9cc8e0');
  }
}
function drawJobFront(c, A, J) {
  if (J.kind === 'pull') hand(c, J.sx * CU, -J.prog * 60 - (J.target === 'couch' ? 26 : 16), J);
  if (J.kind === 'can') can(c, J, A.t);
  if (J.kind === 'plant' && J.hand != null) seedHand(c, J.hand * CU, -30, A.t);
  if (J.kind === 'sow' && J.hand) seedHand(c, J.hand.x * CU, -34, A.t);
  if (J.kind === 'drill' && J.hand != null) { c.save(); c.translate(J.hand * CU, -2); c.rotate(-0.5); c.beginPath(); c.rect(-2, -50, 4, 50); c.fillStyle = P.wood; c.fill(); stroke(c, 1.4); c.restore(); }
}
// the fork: tines into the soil by `depth`, then levered back with a clod
export function fork(c, J) {
  const x = J.x * CU, tine = 28 * BU * 0.55, dIn = J.depth * tine;
  c.save(); c.translate(x, 0); c.rotate(-J.lever * 0.6 * J.face);
  // the clod comes up on the tines as it levers
  if (J.lever > 0.05) {
    c.save(); c.translate(0, dIn * 0.6 - J.lever * (dIn * 0.6 + 26)); c.rotate(J.lever * 1.3);
    c.beginPath(); c.moveTo(-26, -6); c.quadraticCurveTo(-30, 14, -12, 22); c.lineTo(18, 20); c.quadraticCurveTo(30, 6, 22, -8); c.quadraticCurveTo(0, -14, -26, -6);
    c.fillStyle = J.turf ? '#7d5634' : '#9a6a40'; c.fill(); stroke(c, 2);
    for (let i = 0; i < 5; i++) ell(c, -16 + i * 8, 4 + hash(i) * 10, 2.4, 1.8, '#b98a5a');
    if (J.turf) { c.save(); c.translate(0, -8); c.beginPath(); for (let i = 0; i < 10; i++) { c.moveTo(-22 + i * 4.6, 0); c.lineTo(-22 + i * 4.6 + (hash(i) - 0.5) * 6, -8 - hash(i * 3) * 6); } stroke(c, 1.6, '#8a9a52'); c.restore(); }
    if (J.couch) { c.beginPath(); c.moveTo(-20, 8); c.quadraticCurveTo(0, 2, 24, 10); stroke(c, 3.4, OUT); stroke(c, 1.8, P.root); }
    // a lift: the tubers tumble out of the clod (fewer if the fork went in far off)
    if (J.lift) { const near = Math.abs(J.x - J.lift.x), n = near > 0.55 ? 2 : 4; for (let i = 0; i < n; i++) ell(c, -16 + i * 10, -10 + hash(i * 7) * 8, 6.5, 5.2, near < 0.18 && i === 1 ? '#c98a5a' : '#e2c896', 1.5, i * 0.7); }
    c.restore();
  }
  // tines and shaft
  c.beginPath(); for (const dx of [-12, -4, 4, 12]) { c.moveTo(dx, dIn); c.lineTo(dx * 0.9, -6); } stroke(c, 3.6, OUT); stroke(c, 2, '#b9bcc0');
  c.beginPath(); c.moveTo(-13, -6); c.quadraticCurveTo(0, -14, 13, -6); stroke(c, 4, OUT); stroke(c, 2.4, '#9a9ea4');
  c.beginPath(); c.moveTo(0, -12); c.lineTo(0, -150 * GS + dIn); stroke(c, 7, OUT); stroke(c, 4.4, P.wood);
  c.beginPath(); c.ellipse(0, -160 * GS + dIn, 10 * GS, 8 * GS, 0, 0, Math.PI * 2); stroke(c, 6, OUT); stroke(c, 3.4, P.woodDk);
  c.restore();
}
export function forkGrip(J) {
  // the D handle and the shaft, in world coords, where the gardener holds it
  const a = -J.lever * 0.6 * J.face, x = J.x * CU, dIn = J.depth * 28 * BU * 0.55;
  const at = (l) => [x + Math.sin(-a) * -l, -Math.cos(a) * l];
  return { top: at(160 * GS - dIn), mid: at(112 * GS - dIn) };
}
// a hand gripping the tuft, the coat cuff above it
function hand(c, x, y, J) {
  c.save(); c.translate(x, y); c.scale(GS, GS);
  c.beginPath(); c.rect(-11, -40, 22, 22); c.fillStyle = '#d99a2b'; c.fill(); stroke(c, 2);
  ell(c, 0, -8, 12, 12, '#e8b48f', 2);
  c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(-8 + i * 5, -2); c.quadraticCurveTo(-8 + i * 5, 6, -5 + i * 5, 4); } stroke(c, 1.4);
  if (J.snapT > 0) text(c, 'SNAP', 22, -30, 13, '#fbf3df', 'left', 900, 3);
  c.restore();
}
function seedHand(c, x, y, t) {
  c.save(); c.translate(x, y + Math.sin(t * 9) * 1.5); c.scale(GS, GS);
  c.beginPath(); c.rect(-10, -34, 20, 20); c.fillStyle = '#d99a2b'; c.fill(); stroke(c, 2);
  ell(c, 0, -6, 11, 9, '#e8b48f', 2);
  ell(c, 2, 2, 2.6, 2, '#c9b98a', 1);
  c.restore();
}

// ---------- small life ----------
function worm(c, w, t) {
  const wig = V.calm ? 0 : Math.sin(t * 3 + w.x) * 3;
  c.beginPath(); c.moveTo(w.x, w.y);
  for (let i = 1; i <= 4; i++) c.lineTo(w.x + i * 7 * w.dir, w.y + Math.sin(i * 1.3 + t * 2 + w.x) * (2 + wig * 0.3));
  stroke(c, 5.4, OUT); stroke(c, 3.2, P.worm);
}
function robin(c, r, t) {
  c.save(); c.translate(r.x, r.y - (r.hop || 0)); c.scale(r.face, 1);
  const peck = r.peck || 0;
  c.rotate(peck * 0.5);
  ell(c, 0, -9, 9, 8, '#8a6a4a', 1.8);
  ell(c, 4, -8, 5, 5.5, '#e2753a');
  ell(c, 6, -17, 5.5, 5.2, '#8a6a4a', 1.8);
  ell(c, 8, -16, 3.4, 3.4, '#e2753a');
  ell(c, 7.5, -18.5, 1, 1, OUT);
  c.beginPath(); c.moveTo(11, -17); c.lineTo(15, -16); c.lineTo(11, -15); c.closePath(); c.fillStyle = OUT; c.fill();
  c.beginPath(); c.moveTo(-8, -10); c.lineTo(-15, -14 + Math.sin(t * 6) * (V.calm ? 0 : 1.2)); stroke(c, 3.4, OUT); stroke(c, 1.6, '#6a4a3a');
  c.beginPath(); c.moveTo(-1, -2); c.lineTo(-2, 3); c.moveTo(2, -2); c.lineTo(2, 3); stroke(c, 1.2);
  c.restore();
}

// labels for snapped roots and seeds waiting to come up
function labels(c, A, S, y, wx0, wx1) {
  const s = V.s;
  let n = 0;
  for (const k of S.couch) {
    if (k.y !== y || !k.snapped || n >= 2) continue;
    const mx = (k.x0 + k.x1) / 2 * CU;
    if (mx < wx0 || mx > wx1) continue;
    const p = toScreen(mx, k.depth * BU);
    pill(c, p.x, p.y + 26 * s, 'Snapped root: will regrow', s);
    n++;
  }
  if (A.marks) for (const m of A.marks) { const p = toScreen(m.x * CU, m.y); pin(c, p.x, p.y, m.color, m.icon, s * 0.9); }
}
export function pill(c, x, y, str, s = 1) {
  c.font = `800 ${12 * s}px system-ui, sans-serif`;
  const w = c.measureText(str).width + 20 * s, h = 22 * s;
  x = clamp(x, w / 2 + 8, V.w - w / 2 - 8);
  rrect(c, x - w / 2 + 2 * s, y - h / 2 + 2 * s, w, h, h / 2); c.fillStyle = OUT; c.fill();
  rrect(c, x - w / 2, y - h / 2, w, h, h / 2); c.fillStyle = P.cream; c.fill(); stroke(c, 2);
  text(c, str, x, y + 0.5, 12 * s, OUT, 'center', 800);
}

// ---------- hit tests (world coords) ----------
export function cellAtWorld(wx) { return clamp(Math.floor(wx / CU), 0, GRID.W - 1); }
export function plantAt(S, wx, wy) {
  let best = null, bd = 40;
  for (const p of S.plants) {
    if (p.y !== SV.row) continue;
    const dx = Math.abs(p.x * CU - wx);
    const top = -Math.max(30, stageIndex(p) >= 2 ? heightOf(p) * U + 20 : 0);
    if (wy < top || wy > 140) continue;
    if (dx < bd) { bd = dx; best = p; }
  }
  return best;
}
export function weedAt(S, wx, wy) {
  let best = null, bd = 34;
  for (const w of S.weeds) {
    if (w.y !== SV.row || !w.top) continue;
    const dx = Math.abs(w.x * CU - wx);
    if (wy < -(20 + (WBOX[w.kind]?.[1] || 40)) || wy > 60) continue;
    if (dx < bd) { bd = dx; best = w; }
  }
  return best;
}
export const bedOfRow = (x, y) => ALL_BEDS.find((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1);

// The soil over time: the three compost bays (greens and browns, turning,
// ready in months), horse manure that must rot before it goes on, lime,
// green manure dug in, and the rotation the plot remembers from year to
// year. Pure: no DOM.
import { BEDS, ALL_BEDS, GRID, CROPS, COMPOST, JOBS, PESTS, TIRED } from './data.js';
import { clampWeek } from './weather.js';
import { stageIndex } from './crops.js';
import { spend } from './plot.js';

const r2 = (v) => Math.round(v * 100) / 100;
export const bedOf = (x, y) => ALL_BEDS.find((b) => x >= b.x0 && x < b.x1 + 1 && y >= b.y0 && y <= b.y1) || null;

// ---------- the compost bays ----------
// S.heap: { g, b } in bay 1 (barrows of greens and browns), { vol, p, r,
// turned } in bay 2 (rotting: progress 0-1, the greens' share, weeks since
// it was turned). Bay 3 is S.mulch: barrows of ready compost.
export function newHeap() { return { g: 0.6, b: 0.4, vol: 7, p: 0.55, r: 0.5, turned: 9 }; }
export const heapRatio = (g, b) => (g + b > 0 ? g / (g + b) : 0.5);
// greens from the plot: weeds (never seeding ones or perennial roots), thinnings and spent crops
export function addGreens(S, barrows) { S.heap.g = r2(Math.min(12, S.heap.g + barrows)); return S.heap.g; }
export function addBrowns(S) {
  if ((S.kit.straw || 0) < 1) return { ok: false, why: 'none' };
  S.kit.straw--; S.heap.b = r2(Math.min(12, S.heap.b + 1));
  spend(S, { day: 3, energy: 1 });
  return { ok: true };
}
// autumn leaves from the site's trees: free browns, once a visit
export function collectLeaves(S) {
  const wk = clampWeek(S.week);
  if (wk < COMPOST.leaves[0] || wk > COMPOST.leaves[1]) return { ok: false, why: 'season' };
  if (S.visit.leaves) return { ok: false, why: 'done' };
  S.visit.leaves = 1;
  S.heap.b = r2(Math.min(12, S.heap.b + COMPOST.leafBarrows));
  spend(S, JOBS.leaves);
  return { ok: true, n: COMPOST.leafBarrows };
}
// How fast the rotting bay goes: warm, balanced and freshly turned is quick;
// all greens goes slimy, all browns sits dry.
export function heapSpeed(h, airT) {
  const [lo, hi] = COMPOST.bestRatio;
  const mixF = h.r < lo ? Math.max(0.35, 1 - (lo - h.r) * 2.6) : h.r > hi ? Math.max(0.45, 1 - (h.r - hi) * 2) : 1;
  const warm = Math.min(1.3, Math.max(0.3, airT / 12));
  return COMPOST.rate * mixF * warm * (h.turned < COMPOST.turnedWeeks ? COMPOST.turnedBoost : 1);
}
// Fork bay 1 over into bay 2 (when bay 2 is empty), or turn bay 2 to air it.
export function turnHeap(S) {
  const h = S.heap;
  if (h.vol > 0.1) {
    if (h.turned < 2) return { ok: false, why: 'fresh' };
    h.turned = 0;
    spend(S, JOBS.turnHeap);
    return { ok: true, turned: true };
  }
  if (h.g + h.b < COMPOST.minTurn) return { ok: false, why: 'small' };
  h.vol = r2(h.g + h.b); h.r = r2(heapRatio(h.g, h.b)); h.p = 0; h.turned = 0; h.g = 0; h.b = 0;
  spend(S, JOBS.fillBay);
  return { ok: true, moved: h.vol };
}
// a week in the bays; returns barrows that came ready
export function compostWeek(S, airT) {
  const h = S.heap;
  h.turned = Math.min(20, h.turned + 1);
  if (h.vol <= 0.1) return 0;
  h.p = r2(h.p + heapSpeed(h, airT));
  if (h.p < 1) return 0;
  const n = Math.max(1, Math.round(h.vol * COMPOST.shrink));
  S.mulch = Math.min(20, S.mulch + n);
  h.vol = 0; h.p = 0;
  return n;
}
export function heapWords(h, airT = 12) {
  if (h.vol <= 0.1) return 'empty';
  const left = Math.max(1, Math.round((1 - h.p) / Math.max(0.005, heapSpeed(h, airT))));
  const mix = h.r > COMPOST.bestRatio[1] ? 'too many greens: slimy' : h.r < COMPOST.bestRatio[0] ? 'too many browns: dry' : 'a good mix';
  return `${Math.round(h.p * 100)}% rotted, ${mix}, ready in about ${left} wk`;
}

// ---------- manure, compost and lime on a row ----------
// Manure stacked to rot: S.manure { n barrows, age weeks }.
export const manureRotted = (S) => S.manure.age >= COMPOST.manureAge;
export function manureRow(S, b, y) {
  if (S.manure.n < 1) return { ok: false, why: 'none' };
  if (S.plants.some((p) => p.y === y && p.x >= b.x0 && p.x < b.x1 + 1 && !CROPS[p.crop].cover)) return { ok: false, why: 'crop' };
  let cells = 0;
  const fresh = !manureRotted(S);
  for (let x = b.x0; x <= b.x1; x++) {
    const c = S.cells[y * GRID.W + x];
    if (c.state !== 'dug') continue;
    c.fert = r2(Math.min(1, c.fert + 0.25)); c.struct = r2(Math.min(1, c.struct + 0.06));
    if (fresh) c.fresh = COMPOST.fresh;
    cells++;
  }
  if (!cells) return { ok: false, why: 'undug' };
  S.manure.n--;
  if (!S.manure.n) S.manure.age = 0;
  spend(S, { day: JOBS.manureCell.day * cells, energy: JOBS.manureCell.energy * cells });
  return { ok: true, cells, fresh };
}
export function limeRow(S, b, y) {
  if ((S.kit.lime || 0) < 1) return { ok: false, why: 'none' };
  for (let x = b.x0; x <= b.x1; x++) S.cells[y * GRID.W + x].lime = 104;
  S.kit.lime--;
  spend(S, JOBS.limeRow);
  return { ok: true };
}

// ---------- green manure dug in ----------
// Fork a cell of green manure and it goes back into the soil: food and crumb.
export function digInGreen(S, x, y) {
  const c = S.cells[y * GRID.W + x];
  const gm = S.plants.filter((p) => p.y === y && p.x >= x && p.x < x + 1 && CROPS[p.crop].cover);
  if (!gm.length) return 0;
  const grown = Math.min(1, Math.max(...gm.map((p) => p.gdd)) / 450);
  S.plants = S.plants.filter((p) => !gm.includes(p));
  c.fert = r2(Math.min(1, c.fert + 0.12 * grown)); c.struct = r2(Math.min(1, c.struct + 0.08 * grown));
  return grown;
}

// ---------- rotation: what grew where, remembered year to year ----------
export function recordRotation(S) {
  for (const p of S.plants) {
    const k = CROPS[p.crop];
    if (p.dead || k.cover || stageIndex(p) < 3) continue;
    const b = bedOf(p.x, p.y);
    if (!b) continue;
    S.hist[b.id] = S.hist[b.id] || {};
    S.hist[b.id][k.family] = S.year;
  }
}
// grown in this bed last year (and the soil is tired of it)?
export function tired(S, bedId, family) {
  return TIRED.families.includes(family) && S.hist[bedId]?.[family] === S.year - 1;
}
// what grew in a bed, newest first: [{ family, year }]
export function bedHistory(S, bedId) {
  return Object.entries(S.hist[bedId] || {}).map(([family, year]) => ({ family, year })).sort((a, b) => b.year - a.year);
}
// the soil's own factor on a plant's growth: crumb, tired soil, fresh manure on roots
export function soilFactor(S, p, cell) {
  const k = CROPS[p.crop];
  let f = 0.82 + 0.18 * Math.min(1, cell.struct / 0.5);
  const b = bedOf(p.x, p.y);
  if (b && tired(S, b.id, k.family)) f *= TIRED.factor;
  if (cell.fresh > 0 && k.family === 'Roots') f *= 0.85;
  return f;
}

// ---------- the soil's week, and the turn of the year ----------
export function soilWeek(S, rain) {
  if (S.manure.n > 0) S.manure.age = Math.min(99, S.manure.age + 1);
  for (let i = 0; i < S.cells.length; i++) {
    const c = S.cells[i];
    if (c.fresh > 0) c.fresh--;
    if (c.lime > 0) c.lime--;
    // heavy rain on bare dug soil slumps its crumb
    if (rain > 25 && c.kind === 'bed' && c.state === 'dug' && !(c.mulch > 0)) {
      const x = i % GRID.W, y = Math.floor(i / GRID.W);
      if (!S.plants.some((p) => p.y === y && p.x >= x && p.x < x + 1 && stageIndex(p) >= 3)) c.struct = r2(Math.max(0.05, c.struct - 0.012));
    }
  }
}
// green manure keeps weed seed from coming up where it covers the soil
export function covered(S, x, y) { return S.plants.some((p) => p.y === y && p.x >= x && p.x < x + 1 && CROPS[p.crop].cover && stageIndex(p) >= 3); }
export function newYear(S) {
  for (const c of S.cells) if (c.club) c.club = r2(c.club * PESTS.club.fade);
}

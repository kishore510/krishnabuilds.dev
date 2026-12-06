// The plot: one grid of cells (kind and soil) with the beds, plants, drills
// and weeds on it, and the hand jobs that change it. Pure: no DOM.
import { GRID, BEDS, FEATURES, PATH, CROPS, JOBS, SOIL, START_WEEK } from './data.js';
import { rnd, daylightFor } from './weather.js';
import { addCouch } from './weeds.js';
import { stageOf } from './crops.js';

export const idx = (x, y) => y * GRID.W + x;
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID.W && y < GRID.H;
export function bedAt(x, y) {
  return BEDS.find((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) || null;
}
export function featureAt(x, y) {
  return FEATURES.find((f) => x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1) || null;
}
export function kindAt(x, y) {
  if (!inGrid(x, y)) return 'out';
  if (bedAt(x, y)) return 'bed';
  const f = featureAt(x, y);
  if (f) return f.kind;
  if (y >= PATH.y0 && y <= PATH.y1) return 'path';
  return 'grass';
}

// A fresh cell. `state` is turf (neglected), rough (forked part way), dug.
export function newCell(kind) {
  return { kind, state: kind === 'bed' ? 'turf' : kind, moist: 0.7, fert: 0.5, struct: 0.45, loose: 0, seed: 0.3 };
}

// The plot as the player takes it on: plot 14, empty for two years, with
// couch through most beds. Ada (plot 13) forked bed 1 and sowed a row of
// beans in November to get you started.
export function newGame(seed = 1) {
  const S = {
    v: 1, seed, rs: seed >>> 0 || 1, year: 1, week: START_WEEK, nextId: 1,
    cells: [], plants: [], drills: [], couch: [],
    soilT: 4.5, butt: 0.8, coins: 24, inv: { bean: 24 },
    visit: null, last: null, log: [],
  };
  for (let y = 0; y < GRID.H; y++) for (let x = 0; x < GRID.W; x++) S.cells.push(newCell(kindAt(x, y)));
  // the soil varies a little across the plot
  S.cells.forEach((c) => { c.fert = 0.4 + rnd(S) * 0.2; c.struct = c.kind === 'bed' ? 0.35 + rnd(S) * 0.15 : 0.5; c.moist = 0.65 + rnd(S) * 0.15; });
  // Ada's bed: dug, with a row of autumn-sown beans
  const b1 = BEDS[0];
  for (let y = b1.y0; y <= b1.y1; y++) for (let x = b1.x0; x <= b1.x1; x++) { const c = S.cells[idx(x, y)]; c.state = 'dug'; c.struct = 0.55; c.seed = 0.15; }
  const row = 3;
  S.drills.push({ y: row, x0: b1.x0 + 0.1, x1: b1.x1 + 0.9, crop: 'bean', week: -6 });
  for (let x = b1.x0 + 0.3; x < b1.x1 + 0.9; x += 0.42) addPlant(S, 'bean', x, row, { gdd: 175 + rnd(S) * 40, sown: -6 });
  // couch: thick in some beds, a little in most, creeping in from the edge of Ada's
  const thick = { 3: 9, 4: 8, 8: 7, 9: 10 }, light = { 1: 1, 2: 4, 5: 4, 6: 5, 7: 3, 10: 5 };
  for (const b of BEDS) {
    const n = thick[b.id] || light[b.id] || 2;
    for (let i = 0; i < n; i++) {
      const y = b.y0 + Math.floor(rnd(S) * (b.y1 - b.y0 + 1));
      if (b.id === 1 && y !== 6) continue; // Ada kept it to the far row
      const len = 0.8 + rnd(S) * 2.4, x0 = b.x0 + rnd(S) * (b.x1 + 1 - b.x0 - len);
      addCouch(S, y, Math.max(b.x0, x0), Math.min(b.x1 + 1, x0 + len), 6 + rnd(S) * 8);
    }
  }
  newVisit(S);
  return S;
}

export function addPlant(S, crop, x, y, o = {}) {
  const p = { id: S.nextId++, crop, x, y, gdd: 0, sown: S.week, rot: 0, nip: 0, v: Math.floor(rnd(S) * 1000), ...o };
  p.stage = stageOf(p);
  S.plants.push(p);
  return p;
}

// ---------- a visit's daylight and energy ----------
export function newVisit(S) {
  const day = daylightFor(S.week);
  S.visit = { day, dayMax: day, energy: 100, jobs: 0, x: 4.5 };
  return S.visit;
}
export function spend(S, cost) {
  const v = S.visit;
  v.day = Math.max(0, v.day - cost.day); v.energy = Math.max(0, v.energy - cost.energy); v.jobs++;
  return v.day > 0 && v.energy > 0;
}
export const visitOver = (S) => S.visit.day <= 0 || S.visit.energy <= 0;
export function walkTo(S, x) {
  const m = Math.abs(x - S.visit.x) * GRID.M;
  S.visit.x = x;
  S.visit.day = Math.max(0, S.visit.day - m * JOBS.walkPerM);
}

// ---------- the hand jobs ----------
// Fork a cell: `depth` 0-1 is how far the tines went in. A full fork turns
// turf (or rough) to dug soil and loosens it, lifting any couch in it.
export function forkCell(S, x, y, depth = 1) {
  if (!inGrid(x, y)) return { ok: false, why: 'out' };
  const c = S.cells[idx(x, y)];
  if (c.kind !== 'bed') return { ok: false, why: c.kind === 'path' || c.kind === 'grass' ? 'path' : 'feature' };
  if (S.plants.some((p) => p.y === y && p.x >= x - 0.05 && p.x < x + 1.05 && p.stage !== 'over')) return { ok: false, why: 'crop' };
  const was = c.state, full = depth >= 0.7;
  const cost = was === 'turf' ? JOBS.forkTurf : JOBS.forkDug;
  if (!full) { if (was === 'turf') c.state = 'rough'; spend(S, { day: cost.day * 0.5, energy: cost.energy * 0.5 }); return { ok: true, full: false, was, state: c.state }; }
  c.state = 'dug';
  c.loose = SOIL.looseWeeks;
  // digging wet soil spoils its crumb; digging it moist and turning in the turf helps
  const wet = c.moist > 0.85;
  c.struct = Math.max(0, Math.min(1, c.struct + (wet ? -0.06 : was === 'turf' ? 0.05 : 0.02)));
  if (was === 'turf') c.fert = Math.min(1, c.fert + 0.03); // the turf rots down
  // drills in this cell are broken up
  S.drills = S.drills.filter((d) => !(d.y === y && d.x0 < x + 1 && d.x1 > x && !S.plants.some((p) => p.y === y && p.x >= d.x0 && p.x <= d.x1)));
  const couch = S.couch.filter((k) => k.y === y && k.x0 < x + 1 && k.x1 > x).length;
  spend(S, cost);
  return { ok: true, full: true, was, state: 'dug', wet, couch };
}

// Draw a drill along a row between x0 and x1 (cells, floats). It must lie
// in one bed, on dug soil.
export function drawDrill(S, y, x0, x1, crop = 'bean') {
  if (x1 < x0) [x0, x1] = [x1, x0];
  const b = bedAt(Math.floor(x0), y);
  if (!b) return { ok: false, why: 'bed' };
  x0 = Math.max(b.x0 + 0.05, x0); x1 = Math.min(b.x1 + 0.95, x1);
  if (x1 - x0 < 0.4) return { ok: false, why: 'short' };
  for (let x = Math.floor(x0); x <= Math.floor(x1 - 0.001); x++) if (S.cells[idx(x, y)].state !== 'dug') return { ok: false, why: 'undug', x };
  // join an overlapping drill instead of making two
  const over = S.drills.find((d) => d.y === y && d.x0 <= x1 && d.x1 >= x0);
  if (over) { over.x0 = Math.min(over.x0, x0); over.x1 = Math.max(over.x1, x1); spend(S, JOBS.drill); return { ok: true, drill: over, joined: true }; }
  const d = { y, x0, x1, crop, week: S.week };
  S.drills.push(d);
  spend(S, JOBS.drill);
  return { ok: true, drill: d };
}

export const drillAt = (S, x, y) => S.drills.find((d) => d.y === y && x >= d.x0 - 0.05 && x <= d.x1 + 0.05) || null;

// Drop one seed at x along a drill. Too close to another plant and it is
// refused (the hand moves on).
export function sowSeed(S, crop, x, y) {
  const k = CROPS[crop];
  if (!k) return { ok: false, why: 'crop' };
  if ((S.inv[crop] || 0) <= 0) return { ok: false, why: 'none' };
  const d = drillAt(S, x, y);
  if (!d) return { ok: false, why: 'drill' };
  if (S.plants.some((p) => p.y === y && Math.abs(p.x - x) < k.spacing * 0.8)) return { ok: false, why: 'close' };
  S.inv[crop]--;
  d.crop = crop;
  const p = addPlant(S, crop, x, y, { sown: S.week });
  spend(S, JOBS.seed);
  return { ok: true, plant: p };
}

// What share of a bed is worked (dug and under one third weeds): the
// committee's measure, per bed.
export function bedState(S, b) {
  let dug = 0, cells = 0, weedy = 0;
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
    cells++;
    const c = S.cells[idx(x, y)];
    if (c.state === 'dug') dug++;
    if (S.couch.some((k) => k.y === y && k.x0 < x + 1 && k.x1 > x && k.shoots.some((s) => s >= x && s < x + 1))) weedy++;
  }
  const plants = S.plants.filter((p) => p.x >= b.x0 && p.x < b.x1 + 1 && p.y >= b.y0 && p.y <= b.y1);
  return { dug: dug / cells, weedy: weedy / cells, plants: plants.length, worked: dug / cells >= 0.5 && weedy / cells < 1 / 3 };
}
export function cultivation(S) {
  const st = BEDS.map((b) => bedState(S, b));
  return { beds: st.filter((s) => s.worked).length, of: BEDS.length, each: st };
}

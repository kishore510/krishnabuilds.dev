// The plot: one grid of cells (kind and soil) with the beds, plants, drills
// and weeds on it, and the hand jobs that change it. Pure: no DOM.
import { GRID, BEDS, ALL_BEDS, HALF, MAIN_H, FEATURES, PATH, CROPS, JOBS, SOIL, START_WEEK, WATER, MULCH, TRAY, WEEDS, VARIETIES, seedCrop, SEED_IDS, COMPOST } from './data.js';
import { pestFields } from './pests.js';
import { kitchenFields } from './kitchen.js';
import { buttCap, trayMax } from './build.js';
import { newHeap, digInGreen } from './soil.js';
import { rnd, daylightFor } from './weather.js';
import { addCouch, addWeed, weedStageIndex, hoeWeed, hoeCouchShoot } from './weeds.js';
import { stageOf, stageIndex, indexOfStage } from './crops.js';
import { siteFields } from './site.js';
import { hello } from './folk.js';

export const idx = (x, y) => y * GRID.W + x;
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID.W && y < GRID.H;
export function bedAt(x, y) {
  return ALL_BEDS.find((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) || null;
}
// the beds you hold: plot 14's ten, and the half plot's three once taken on
export const bedsOf = (S) => (S && S.half ? ALL_BEDS : BEDS);
export const rowsOf = (S) => (S && S.half ? GRID.H : MAIN_H);
export function featureAt(x, y) {
  return FEATURES.find((f) => x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1) || null;
}
// `half`: the half plot next door is yours (else its ground is 'wild')
export function kindAt(x, y, half = false) {
  if (!inGrid(x, y)) return 'out';
  if (y >= HALF.y0) return y === HALF.y0 ? 'grass' : !half ? 'wild' : bedAt(x, y) ? 'bed' : 'grass';
  if (bedAt(x, y)) return 'bed';
  const f = featureAt(x, y);
  if (f) return f.kind;
  if (y >= PATH.y0 && y <= PATH.y1) return 'path';
  return 'grass';
}

// A fresh cell. `state` is turf (neglected), rough (forked part way), dug.
export function newCell(kind) {
  return { kind, state: kind === 'bed' ? 'turf' : kind, moist: 0.7, fert: 0.5, struct: 0.45, loose: 0, seed: 0.3, mulch: 0 };
}

// The plot as the player takes it on: plot 14, empty for two years, with
// couch through most beds. Ada (plot 13) forked bed 1 and sowed a row of
// beans in November to get you started.
export function newGame(seed = 1) {
  const S = {
    v: 5, seed, rs: seed >>> 0 || 1, year: 1, week: START_WEEK, nextId: 1,
    cells: [], plants: [], drills: [], couch: [], weeds: [], trays: [],
    soilT: 4.5, butt: 0.8, can: 0, mulch: MULCH.barrows, coins: 24, inv: { ...Object.fromEntries(SEED_IDS.map((k) => [k, 0])), bean: 24 },
    spell: null, visit: null, last: null, log: [], notes: [],
    heap: newHeap(), manure: { n: 0, age: 0 },
  };
  for (let y = 0; y < GRID.H; y++) for (let x = 0; x < GRID.W; x++) S.cells.push(newCell(kindAt(x, y)));
  // the soil varies a little across the plot (the half plot's is set when it is taken on)
  S.cells.slice(0, GRID.W * MAIN_H).forEach((c) => { c.fert = 0.4 + rnd(S) * 0.2; c.struct = c.kind === 'bed' ? 0.35 + rnd(S) * 0.15 : 0.5; c.moist = 0.65 + rnd(S) * 0.15; });
  // Ada's bed: dug, with a row of autumn-sown beans
  const b1 = BEDS[0];
  // years of weeds have seeded the neglected beds
  for (const c of S.cells) if (c.kind === 'bed') c.seed = 0.35 + rnd(S) * 0.25;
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
  // dandelions in the turf, and bindweed's roots waiting in three beds
  for (const b of BEDS) {
    if (b.id === 1) continue;
    const n = 1 + Math.floor(rnd(S) * 3);
    for (let i = 0; i < n; i++) addWeed(S, 'dandelion', b.x0 + 0.2 + rnd(S) * 5.6, b.y0 + Math.floor(rnd(S) * 7), { gdd: 90 + rnd(S) * 120, root: 14 + rnd(S) * 8 });
  }
  for (const id of [4, 7, 9]) {
    const b = BEDS[id - 1];
    for (let i = 0; i < 2; i++) addWeed(S, 'bindweed', b.x0 + 0.5 + rnd(S) * 5, b.y0 + Math.floor(rnd(S) * 7), { top: false, vigor: 0.8 + rnd(S) * 0.2 });
  }
  pestFields(S);
  kitchenFields(S); S.raised = [];
  siteFields(S); hello(S);
  newVisit(S);
  return S;
}

// Take on the half plot next door: three beds of matted turf, couch and
// dandelions, as neglected as plot 14 was.
export function takeHalf(S) {
  if (S.half) return { ok: false, why: 'already' };
  S.half = { year: S.year, week: S.week };
  for (let y = HALF.y0; y < GRID.H; y++) for (let x = 0; x < GRID.W; x++) {
    const c = newCell(kindAt(x, y, true));
    c.fert = 0.4 + rnd(S) * 0.2; c.moist = 0.65 + rnd(S) * 0.15;
    if (c.kind === 'bed') { c.struct = 0.35 + rnd(S) * 0.15; c.seed = 0.4 + rnd(S) * 0.25; }
    S.cells[idx(x, y)] = c;
  }
  for (const b of HALF.beds) {
    for (let i = 0; i < 5; i++) {
      const y = b.y0 + Math.floor(rnd(S) * 7), len = 0.8 + rnd(S) * 2.4, x0 = b.x0 + rnd(S) * (6 - len);
      addCouch(S, y, Math.max(b.x0, x0), Math.min(b.x1 + 1, x0 + len), 6 + rnd(S) * 8);
    }
    for (let i = 0; i < 2; i++) addWeed(S, 'dandelion', b.x0 + 0.2 + rnd(S) * 5.6, b.y0 + Math.floor(rnd(S) * 7), { gdd: 120 + rnd(S) * 100, root: 14 + rnd(S) * 8 });
  }
  return { ok: true };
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
  if (S.plants.some((p) => p.y === y && p.x >= x - 0.05 && p.x < x + 1.05 && p.stage !== 'over' && !CROPS[p.crop].cover)) return { ok: false, why: 'crop' };
  const was = c.state, full = depth >= 0.7;
  const cost = was === 'turf' ? JOBS.forkTurf : JOBS.forkDug;
  if (!full) { if (was === 'turf') c.state = 'rough'; spend(S, { day: cost.day * 0.5, energy: cost.energy * 0.5 }); return { ok: true, full: false, was, state: c.state }; }
  c.state = 'dug';
  c.loose = SOIL.looseWeeks;
  const green = digInGreen(S, x, y);
  // digging wet soil spoils its crumb; digging it moist and turning in the turf helps
  const wet = c.moist > 0.85;
  c.struct = Math.max(0, Math.min(1, c.struct + (wet ? -0.06 : was === 'turf' ? 0.05 : 0.02)));
  if (was === 'turf') c.fert = Math.min(1, c.fert + 0.03); // the turf rots down
  // drills in this cell are broken up
  S.drills = S.drills.filter((d) => !(d.y === y && d.x0 < x + 1 && d.x1 > x && !S.plants.some((p) => p.y === y && p.x >= d.x0 && p.x <= d.x1)));
  const couch = S.couch.filter((k) => k.y === y && k.x0 < x + 1 && k.x1 > x).length;
  // annual weeds are dug in (seeding ones drop their seed as they go); mulch is turned in
  let buried = 0;
  for (const w of [...S.weeds]) if (w.y === y && w.x >= x && w.x < x + 1 && WEEDS[w.kind].annual) {
    if (w.stage === 'seeding') c.seed = Math.min(1, c.seed + 0.1);
    S.weeds = S.weeds.filter((o) => o !== w); buried++;
  }
  if (c.mulch) { c.mulch = 0; c.fert = Math.min(1, c.fert + 0.03); c.struct = Math.min(1, c.struct + 0.03); }
  const roots = S.weeds.filter((w) => w.y === y && w.x >= x && w.x < x + 1 && !WEEDS[w.kind].annual).length;
  spend(S, cost);
  return { ok: true, full: true, was, state: 'dug', wet, couch, buried, roots, green };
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
// refused (the hand moves on). Beetroot "seeds" are clusters: two or three
// seedlings from each, to be thinned to one.
// `id` is a seed id: a crop, or one of its resistant varieties.
export function sowSeed(S, id, x, y) {
  const crop = seedCrop(id), k = CROPS[crop];
  if (!k) return { ok: false, why: 'crop' };
  if ((S.inv[id] || 0) <= 0) return { ok: false, why: 'none' };
  const d = drillAt(S, x, y);
  if (!d) return { ok: false, why: 'drill' };
  if (S.plants.some((p) => p.y === y && Math.abs(p.x - x) < k.gap * 0.8)) return { ok: false, why: 'close' };
  S.inv[id]--;
  d.crop = crop;
  const o = { sown: S.week };
  if (VARIETIES[id]) o.var = id;
  if (k.support) o.sup = takeSupport(S, crop);
  const p = addPlant(S, crop, x, y, o);
  if (k.clusters) { const n = 1 + Math.floor(rnd(S) * 2); for (let i = 0; i < n; i++) addPlant(S, crop, x + (i ? 0.05 : -0.05), y, { sown: S.week }); }
  const f = Math.min(1, Math.max(0.12, k.gap / 0.4));
  spend(S, { day: JOBS.seed.day * f, energy: JOBS.seed.energy * f });
  return { ok: true, plant: p };
}

// A runner bean takes a pole and a pea a stick as it is sown or planted
// out, while the shed has them. Returns 1 if it got one.
export function takeSupport(S, crop) {
  const need = CROPS[crop].support === 'poles' ? 'poles' : CROPS[crop].support === 'sticks' ? 'sticks' : null;
  if (!need || !S.kit) return 1;
  if ((S.kit[need] || 0) > 0) { S.kit[need]--; return 1; }
  return 0;
}
// give a plant without a support one from the shed (the sow card's button)
export function supportRow(S, b, y) {
  let n = 0;
  for (const p of S.plants) if (p.y === y && p.x >= b.x0 && p.x < b.x1 + 1 && CROPS[p.crop].support && p.sup === 0) { if (takeSupport(S, p.crop)) { p.sup = 1; n++; } else break; }
  if (n) spend(S, { day: n * 0.6, energy: n * 0.3 });
  return n;
}

// ---------- thinning and clearing: pulling a crop plant by hand ----------
// Thinning seedlings is part of growing; pulling a plant in its prime is a
// waste (harvesting comes later); a plant that is over is cleared.
export function pullCrop(S, p) {
  const si = stageIndex(p), k = CROPS[p.crop];
  const kind = p.stage === 'over' || p.bolt ? 'cleared' : si <= indexOfStage(p.crop, 'young') ? 'thinned' : 'pulled';
  S.plants = S.plants.filter((o) => o !== p);
  spend(S, kind === 'thinned' ? JOBS.thin : JOBS.pullAnnual);
  // pulling a carrot releases the scent carrot fly follows (phase 3)
  if (p.crop === 'carrot' && kind === 'thinned') S.cells[idx(Math.floor(p.x), p.y)].scent = 2;
  // onto the compost heap, unless it carries a disease that would spread
  const sick = p.club || p.blight > 0 || p.mildew > 0.5;
  if (S.heap && !sick) S.heap.g = Math.round(Math.min(12, S.heap.g + (kind === 'thinned' ? COMPOST.plant * 0.3 : si >= 4 ? COMPOST.bigPlant : COMPOST.plant)) * 100) / 100;
  if (p.collar && S.kit) S.kit.collars++;
  return { ok: true, kind, crop: k.name, sick };
}
// plants closer than they like: the count the growth rule uses
export function crowdOf(S, p, rowMap) {
  const k = CROPS[p.crop];
  if (stageIndex(p) < 2) return 0;
  let n = 0;
  for (const q of rowMap ? rowMap.get(p.y) || [] : S.plants.filter((o) => o.y === p.y)) {
    if (q === p || q.dead || stageIndex(q) < 2) continue;
    const want = Math.max(k.spacing, CROPS[q.crop].spacing) * 0.85;
    const d = Math.abs(q.x - p.x);
    if (d < want) n += 1.5 * (1 - d / want);
  }
  // big crops shade the next row too: they want every other row
  for (const dy of [-1, 1]) for (const q of rowMap ? rowMap.get(p.y + dy) || [] : S.plants.filter((o) => o.y === p.y + dy)) {
    if (q.dead || stageIndex(q) < 3 || !(k.wide || CROPS[q.crop].wide)) continue;
    const d = Math.abs(q.x - p.x);
    if (d < 0.6) n += 0.7 * (1 - d / 0.6);
  }
  return n;
}

// ---------- the hoe ----------
// A swipe along the row from a to b. `depth` 0-1: under 0.1 it skims over,
// 0.1-0.7 slices weeds off at the root, over 0.7 it digs in and cuts the
// shallow roots of onions and any seedling crop it passes. Only works on
// worked soil (it bounces off turf).
export function hoeRange(S, y, a, b, depth) {
  if (b < a) [a, b] = [b, a];
  const out = { killed: 0, rerooted: 0, topped: 0, couch: 0, cut: [], missed: 0, turf: 0, len: 0, kinds: {} };
  const ok = (x) => { const c = S.cells[idx(Math.floor(x), y)]; return c && c.kind === 'bed' && c.state !== 'turf'; };
  for (let x = Math.floor(a); x <= Math.floor(b); x++) { if (!ok(x + 0.5)) out.turf++; else out.len += Math.min(b, x + 1) - Math.max(a, x); }
  if (depth < 0.1) { for (const w of S.weeds) if (w.y === y && w.top && w.x >= a && w.x <= b) out.missed++; return out; }
  for (const w of [...S.weeds]) {
    if (w.y !== y || !w.top || w.x < a || w.x > b || !ok(w.x)) continue;
    const r = hoeWeed(S, w);
    out[r]++; if (r === 'killed') out.kinds[w.kind] = (out.kinds[w.kind] || 0) + 1;
  }
  for (const k of S.couch) if (k.y === y) for (const s of [...k.shoots]) if (s >= a && s <= b && ok(s)) { hoeCouchShoot(S, k, s); out.couch++; }
  if (depth > 0.7) for (const p of [...S.plants]) {
    if (p.y !== y || p.x < a || p.x > b) continue;
    const si = stageIndex(p), k = CROPS[p.crop];
    if (si <= 2 && si >= 1) { S.plants = S.plants.filter((o) => o !== p); out.cut.push(p); }
    else if (k.shallow && si >= 2) { p.gdd = Math.max(0, p.gdd - 60); p.shock = 1; p.stage = stageOf(p); out.cut.push(p); }
  }
  if (out.len > 0) spend(S, { day: JOBS.hoeCell.day * out.len, energy: JOBS.hoeCell.energy * out.len });
  return out;
}

// ---------- water: the can, the butt and the trough ----------
// Fill the can: from the butt if it has water, else the long walk to the
// site trough. Returns 'butt' | 'trough'.
export function fillCan(S) {
  const need = WATER.can - S.can, cap = buttCap(S), inButt = S.butt * cap;
  let from = 'butt';
  if (inButt >= need) { S.butt = Math.max(0, (inButt - need) / cap); spend(S, { day: WATER.buttWalk, energy: 1 }); }
  else { from = 'trough'; spend(S, { day: WATER.troughWalk, energy: 3 }); }
  S.can = WATER.can;
  return from;
}
// Pour up to `litres` from the can on the cell at x. A can can't
// waterlog a cell: once it is wet the rest runs off. Returns litres used.
export function pour(S, x, y, litres) {
  const c = S.cells[idx(Math.floor(x), y)];
  if (!c || (c.kind !== 'bed' && c.kind !== 'grass')) return 0;
  const l = Math.min(litres, S.can);
  if (l <= 0) return 0;
  S.can = Math.max(0, S.can - l);
  const room = Math.max(0, WATER.cap - c.moist);
  c.moist = Math.min(Math.max(c.moist, WATER.cap), c.moist + Math.min(room, l * WATER.perLitre));
  spend(S, { day: JOBS.waterLitre.day * l, energy: JOBS.waterLitre.energy * l });
  return l;
}
// Water a whole row up to `target` moisture, filling the can as it empties.
export function waterRow(S, b, y, target = 0.72) {
  let litres = 0, fills = 0, trough = 0;
  for (let x = b.x0; x <= b.x1; x++) {
    const c = S.cells[idx(x, y)];
    let need = Math.max(0, (target - c.moist) / WATER.perLitre);
    while (need > 0.2) {
      if (S.can < 0.2) { if (fillCan(S) === 'trough') trough++; fills++; }
      const l = pour(S, x + 0.5, y, Math.min(need, S.can));
      need -= l; litres += l;
      if (visitOver(S)) return { litres: Math.round(litres), fills, trough, stopped: true };
    }
  }
  return { litres: Math.round(litres), fills, trough };
}

// ---------- mulch ----------
// A barrow of old compost and leaf mould covers a row. It keeps the soil
// moist and smothers weed seedlings; it must wait for sown seed to come up.
export function mulchRow(S, b, y) {
  if (S.mulch < 1) return { ok: false, why: 'none' };
  if (S.plants.some((p) => p.y === y && p.x >= b.x0 && p.x < b.x1 + 1 && stageIndex(p) <= 1)) return { ok: false, why: 'seed' };
  let cells = 0, smothered = 0;
  for (let x = b.x0; x <= b.x1; x++) {
    const c = S.cells[idx(x, y)];
    if (c.state === 'turf') continue;
    c.mulch = MULCH.weeks; cells++;
    for (const w of [...S.weeds]) if (w.y === y && w.x >= x && w.x < x + 1 && WEEDS[w.kind].annual && weedStageIndex(w) <= 1) { S.weeds = S.weeds.filter((o) => o !== w); smothered++; }
  }
  if (!cells) return { ok: false, why: 'turf' };
  S.mulch--;
  spend(S, { day: JOBS.mulchCell.day * cells, energy: JOBS.mulchCell.energy * cells });
  return { ok: true, cells, smothered };
}

// ---------- seed trays and planting out ----------
export function sowTray(S, crop) {
  const k = CROPS[crop];
  if (!k.tray) return { ok: false, why: 'direct' };
  if (S.trays.length >= trayMax(S)) return { ok: false, why: 'full' };
  if ((S.inv[crop] || 0) <= 0) return { ok: false, why: 'none' };
  const n = Math.min(TRAY.cells, S.inv[crop]);
  S.inv[crop] -= n;
  const t = { id: S.nextId++, crop, n, gdd: 0, week: S.week, v: Math.floor(rnd(S) * 1000) };
  S.trays.push(t);
  spend(S, JOBS.tray);
  return { ok: true, tray: t };
}
export const trayStage = (t) => stageIndex({ crop: t.crop, gdd: t.gdd });
export const trayReady = (t) => trayStage(t) >= indexOfStage(t.crop, 'young');
export const trayLeggy = (t) => trayStage(t) >= indexOfStage(t.crop, 'growing');
// Set one young plant from a tray into dug soil at x.
export function plantOut(S, tray, x, y) {
  const k = CROPS[tray.crop], c = S.cells[idx(Math.floor(x), y)];
  if (!bedAt(Math.floor(x), y)) return { ok: false, why: 'bed' };
  if (c.state !== 'dug') return { ok: false, why: 'undug' };
  if (!trayReady(tray)) return { ok: false, why: 'small' };
  if (S.plants.some((p) => p.y === y && Math.abs(p.x - x) < k.spacing * 0.8)) return { ok: false, why: 'close' };
  // seedlings hardened off in the cold frame never sulk when moved
  const o = { gdd: tray.gdd, sown: tray.week, shock: S.built?.frame ? 0 : trayLeggy(tray) ? 2 : 1, moved: 1 };
  if (k.support) o.sup = takeSupport(S, tray.crop);
  const p = addPlant(S, tray.crop, x, y, o);
  tray.n--;
  if (tray.n <= 0) S.trays = S.trays.filter((t) => t !== tray);
  spend(S, JOBS.plantOut);
  return { ok: true, plant: p };
}

// ---------- the seed tin: packets from the trading hut ----------
export function buySeed(S, id) {
  const k = VARIETIES[id] || CROPS[id];
  if (!k || k.saved) return { ok: false, why: 'seed' };
  if (S.coins < k.price) return { ok: false, why: 'coins' };
  S.coins = Math.round((S.coins - k.price) * 100) / 100;
  S.inv[id] = (S.inv[id] || 0) + k.packet;
  return { ok: true };
}

// What share of a bed is worked (dug and under one third weeds): the
// committee's measure, per bed.
export function bedState(S, b) {
  let dug = 0, cells = 0, weedy = 0, good = 0;
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
    cells++;
    const c = S.cells[idx(x, y)];
    if (c.state === 'dug') dug++;
    const w = S.couch.some((k) => k.y === y && k.x0 < x + 1 && k.x1 > x && k.shoots.some((s) => s >= x && s < x + 1))
      || S.weeds.some((ww) => ww.y === y && ww.top && ww.x >= x && ww.x < x + 1 && weedStageIndex(ww) >= 1);
    if (w) weedy++;
    // a cell the committee counts as worked: dug, or under a crop
    if (c.state === 'dug' || (c.state === 'rough' && S.plants.some((p) => p.y === y && p.x >= x && p.x < x + 1))) good++;
  }
  // the bed's share in the committee's eyes: what is worked, halved if weeds
  // cover a third of it, and nothing once they cover two thirds
  const wf = weedy / cells < 1 / 3 ? 1 : weedy / cells < 2 / 3 ? 0.5 : 0;
  good = good * wf;
  const plants = S.plants.filter((p) => p.x >= b.x0 && p.x < b.x1 + 1 && p.y >= b.y0 && p.y <= b.y1);
  const seedlings = S.weeds.filter((w) => w.top && w.x >= b.x0 && w.x < b.x1 + 1 && w.y >= b.y0 && w.y <= b.y1).length;
  return { id: b.id, dug: dug / cells, weedy: weedy / cells, good: good / cells, plants: plants.length, weeds: seedlings, worked: dug / cells >= 0.5 && weedy / cells < 1 / 3 };
}
export function cultivation(S) {
  const beds = bedsOf(S), st = beds.map((b) => bedState(S, b));
  return { beds: st.filter((s) => s.worked).length, of: beds.length, each: st };
}

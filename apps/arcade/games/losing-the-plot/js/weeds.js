// The weeds. Couch grass: white rhizomes along a row that creep, branch
// into the next row and shoot every half metre; pulled out whole from
// loosened soil, or snapped (and regrowing) from firm. The annuals
// (groundsel, chickweed, hairy bittercress) come up from the seed bank in
// bare soil and set seed if left. Dandelion: a tap root that regrows from
// any piece left. Bindweed: brittle white roots that snap every time, but
// weaken. Pure.
import { WEEDS, BEDS, ALL_BEDS, GRID, ANNUALS, MONTH_START, COMPOST } from './data.js';
import { rnd } from './weather.js';

const W = WEEDS.couch;
const bedOf = (x, y) => ALL_BEDS.find((b) => x >= b.x0 && x < b.x1 + 1 && y >= b.y0 && y <= b.y1) || null;
const MIN_PIECE = 0.08; // 4 cm: one node is enough to grow again

// A rhizome piece along row y from x0 to x1 (cells), `depth` cm down, with
// shoots at positions along it.
export function addCouch(S, y, x0, x1, depth = 8, o = {}) {
  const k = { id: S.nextId++, y, x0, x1, depth, shoots: [], snapped: 0, ...o };
  if (!o.shoots) for (let x = x0 + 0.25; x < x1; x += W.shootGap + rnd(S) * 0.3) k.shoots.push(Math.round(x * 100) / 100);
  if (!k.shoots.length && !k.snapped) k.shoots.push(Math.round(((x0 + x1) / 2) * 100) / 100);
  S.couch.push(k);
  return k;
}
export const couchLen = (k) => k.x1 - k.x0;
export const couchInCell = (S, x, y) => S.couch.filter((k) => k.y === y && k.x0 < x + 1 && k.x1 > x);
// how much couch competes with a plant at x: shoots within a cell either side
export function couchNear(S, x, y) {
  let n = 0;
  for (const k of S.couch) if (k.y === y) for (const s of k.shoots) { const d = Math.abs(s - x); if (d < 1) n += 1 - d; }
  return Math.min(2, n);
}
export function nearestShoot(S, x, y, reach = 0.35) {
  let best = null, bd = reach;
  for (const k of S.couch) if (k.y === y) for (const s of k.shoots) { const d = Math.abs(s - x); if (d < bd) { bd = d; best = { k, x: s }; } }
  return best;
}
// a loosened cell: forked within the last few weeks
const looseAt = (S, x, y) => { const c = S.cells[y * GRID.W + Math.floor(x)]; return !!(c && c.loose > 0); };

// The run of rhizome a pull from shoot sx would bring up: through every
// loosened cell along the piece, plus firmReach into firm soil.
export function pullSpan(S, k, sx) {
  if (!looseAt(S, sx, k.y)) return { a: Math.max(k.x0, sx - W.firmReach), b: Math.min(k.x1, sx + W.firmReach), loose: false };
  // through every loosened cell either way; it snaps where firm soil starts
  let a = Math.floor(sx), b = Math.floor(sx) + 1;
  while (a > k.x0 && looseAt(S, a - 0.5, k.y)) a--;
  while (b < k.x1 && looseAt(S, b + 0.5, k.y)) b++;
  return { a: Math.max(k.x0, a), b: Math.min(k.x1, b), loose: true };
}

// Pull the couch at shoot sx. `q` (0-1) is how far the pull got before it
// snapped (1 = it came out cleanly). Takes the pulled run out of the piece;
// what is left stays in the ground, marked snapped, and regrows.
export function pullCouch(S, k, sx, q = 1) {
  const sp = pullSpan(S, k, sx);
  const a = sx - (sx - sp.a) * q, b = sx + (sp.b - sx) * q;
  const len = b - a;
  S.couch = S.couch.filter((p) => p !== k);
  const left = [];
  const keep = (x0, x1, edge) => {
    if (x1 - x0 < MIN_PIECE) return;
    const shoots = k.shoots.filter((s) => s >= x0 && s <= x1);
    const p = addCouch(S, k.y, x0, x1, k.depth, { shoots, snapped: edge && !shoots.length ? W.regrow[0] + Math.floor(rnd(S) * (W.regrow[1] - W.regrow[0] + 1)) : 0 });
    p.snapEnd = edge ? (x0 === k.x0 ? 'b' : 'a') : null;
    left.push(p);
  };
  keep(k.x0, a, a > k.x0 + MIN_PIECE);
  keep(b, k.x1, b < k.x1 - MIN_PIECE);
  // a snap leaves a piece in the ground where the pull broke off
  const snapped = left.length > 0;
  return { len, cm: Math.round(len * 50), whole: !snapped, left, a, b };
}

// One week of couch. Returns what changed for the report.
export function couchWeek(S, soilT, week) {
  const out = { crept: 0, shoots: 0, regrew: 0, branched: 0 };
  if (soilT < W.minSoil) return out;
  const warmth = Math.min(1, (soilT - W.minSoil) / 8);
  const growing = week >= 12 && week <= 38;
  for (const k of [...S.couch]) {
    // a snapped bit with no shoot puts one up after a week or two
    if (k.snapped) { k.snapped--; if (!k.snapped) { k.shoots.push(Math.round(((k.x0 + k.x1) / 2) * 100) / 100); out.regrew++; } continue; }
    const bed = bedOf((k.x0 + k.x1) / 2, k.y);
    const lo = bed ? bed.x0 : 0, hi = bed ? bed.x1 + 1 : GRID.W;
    const mulched = (S.cells[k.y * GRID.W + Math.floor(Math.min(GRID.W - 1, (k.x0 + k.x1) / 2))]?.mulch || 0) > 0;
    const step = W.creep * warmth * (0.5 + rnd(S) * 0.5) * (mulched ? 0.4 : 1);
    const ox0 = k.x0, ox1 = k.x1;
    if (rnd(S) < 0.6) k.x1 = Math.min(hi, k.x1 + step);
    if (rnd(S) < 0.6) k.x0 = Math.max(lo, k.x0 - step);
    out.crept += (ox0 - k.x0) + (k.x1 - ox1);
    // a new shoot at an end that has crept clear of the last one
    const near = (x) => k.shoots.some((s) => Math.abs(s - x) < W.shootGap) || (S.cells[k.y * GRID.W + Math.floor(x)]?.mulch || 0) > 0;
    if (!near(k.x1 - 0.1) && k.x1 - k.x0 > 0.3) { k.shoots.push(Math.round((k.x1 - 0.1) * 100) / 100); out.shoots++; }
    else if (!near(k.x0 + 0.1) && k.x1 - k.x0 > 0.3) { k.shoots.push(Math.round((k.x0 + 0.1) * 100) / 100); out.shoots++; }
    // in spring and summer, a branch into the next row of the bed
    if (growing && bed && rnd(S) < W.branch * warmth) {
      const ny = k.y + (rnd(S) < 0.5 ? -1 : 1);
      if (ny >= bed.y0 && ny <= bed.y1) {
        const x = k.x0 + rnd(S) * (k.x1 - k.x0);
        addCouch(S, ny, Math.max(lo, x - 0.15), Math.min(hi, x + 0.25), k.depth + (rnd(S) - 0.5) * 3, { shoots: [], snapped: 1 });
        out.branched++;
      }
    }
  }
  // pieces that have grown into each other join up
  S.couch.sort((a, b) => a.y - b.y || a.x0 - b.x0);
  for (let i = 0; i + 1 < S.couch.length; i++) {
    const a = S.couch[i], b = S.couch[i + 1];
    if (a.y === b.y && b.x0 <= a.x1) { a.x1 = Math.max(a.x1, b.x1); a.shoots = [...a.shoots, ...b.shoots].sort((p, q) => p - q); a.snapped = Math.min(a.snapped || 0, b.snapped || 0) || (a.shoots.length ? 0 : 1); S.couch.splice(i + 1, 1); i--; }
  }
  return out;
}

// a couch shoot cut off by the hoe: the rhizome stays, and shoots again
export function hoeCouchShoot(S, k, sx) {
  k.shoots = k.shoots.filter((s) => Math.abs(s - sx) > 0.01);
  if (!k.shoots.length && !k.snapped) k.snapped = 2;
}

// ---------- the other weeds ----------
// A weed: { id, kind, x, y, gdd, stage, root (cm of root left), vigor 0-1,
// regrow (weeks until a perennial shoots again), top (a shoot showing) }
export function weedStageIndex(w) {
  const st = WEEDS[w.kind].stages;
  let i = 0;
  while (i + 1 < st.length && w.gdd >= st[i + 1].at) i++;
  return i;
}
export const weedStage = (w) => WEEDS[w.kind].stages[weedStageIndex(w)].id;
export const weedStageName = (w) => (w.top ? WEEDS[w.kind].stages[weedStageIndex(w)].name : 'Root only: will shoot');
export function weedHeight(w) {
  const st = WEEDS[w.kind].stages, i = weedStageIndex(w), a = st[i], b = st[i + 1];
  if (!b) return a.h;
  return a.h + (b.h - a.h) * Math.min(1, Math.max(0, (w.gdd - a.at) / (b.at - a.at)));
}
export function addWeed(S, kind, x, y, o = {}) {
  const K = WEEDS[kind];
  const w = { id: S.nextId++, kind, x: Math.round(x * 100) / 100, y, gdd: 0, root: K.root || 3, vigor: 1, regrow: 0, top: true, v: Math.floor(rnd(S) * 1000), ...o };
  w.stage = weedStage(w);
  S.weeds.push(w);
  return w;
}
// cover 0-1: how much of its patch a weed takes (its share of the light, water, food)
export function weedCover(w) {
  if (!w.top) return 0;
  const K = WEEDS[w.kind], maxH = Math.max(...K.stages.map((s) => s.h));
  return K.size * Math.min(1, 0.15 + weedHeight(w) / maxH) * (w.kind === 'bindweed' ? 0.6 + 0.6 * w.vigor : 1);
}
// how much weed competes with a plant at x on row y: couch and the rest
export function weedsNear(S, x, y) {
  let n = couchNear(S, x, y);
  for (const w of S.weeds) if (w.y === y && w.top) { const d = Math.abs(w.x - x); if (d < 0.7) n += weedCover(w) * 1.6 * (1 - d / 0.7); }
  return Math.min(2, n);
}
export function nearestWeed(S, x, y, reach = 0.35) {
  let best = null, bd = reach;
  for (const w of S.weeds) if (w.y === y && w.top) { const d = Math.abs(w.x - x); if (d < bd) { bd = d; best = w; } }
  return best;
}
const cellOf = (S, x, y) => S.cells[y * GRID.W + Math.max(0, Math.min(GRID.W - 1, Math.floor(x)))];
const isBedCell = (x, y) => !!bedOf(x, y);
// seed landing round (x, y): adds to the seed bank of the cells it reaches
function scatter(S, x, y, radius, amount, bedsOnly = true) {
  let n = 0;
  for (let dy = -Math.min(1, radius); dy <= Math.min(1, radius); dy++) for (let dx = -radius; dx <= radius; dx++) {
    const cx = Math.floor(x) + dx, cy = y + dy;
    if (cx < 0 || cy < 0 || cx >= GRID.W || cy >= GRID.H || (bedsOnly && !isBedCell(cx + 0.5, cy))) continue;
    const c = S.cells[cy * GRID.W + cx], fall = 1 / (1 + Math.abs(dx) + Math.abs(dy));
    c.seed = Math.min(1, c.seed + amount * fall); n++;
  }
  return n;
}

// Pull a weed by hand. q (0-1): how cleanly (1 = slow and steady). A
// perennial's root comes out whole only from loosened soil; what is left
// regrows. Returns { whole, cm, popped, gone }.
export function pullWeed(S, w, q = 1) {
  const K = WEEDS[w.kind], st = weedStage(w), loose = cellOf(S, w.x, w.y).loose > 0;
  const out = { whole: true, cm: 0, popped: false, gone: false, kind: w.kind };
  if (K.annual) {
    // bittercress pods fling their seed when touched; groundsel puffs drop some
    if (st === 'seeding') {
      if (K.pops) { scatter(S, w.x, w.y, K.pops, K.seeds * 1.5); out.popped = true; }
      else scatter(S, w.x, w.y, 0, K.seeds * 0.4);
    }
    S.weeds = S.weeds.filter((o) => o !== w);
    out.cm = 3; out.gone = true;
    // weeds without seed go on the compost heap (seeding ones would sow it)
    if (S.heap && st !== 'seeding') { S.heap.g = Math.round(Math.min(12, S.heap.g + COMPOST.weed) * 100) / 100; out.heap = true; }
    return out;
  }
  if (w.kind === 'dandelion') {
    const reach = loose ? w.root : K.firmCm;
    const got = Math.min(w.root, reach * Math.max(0.15, q));
    out.cm = Math.round(got);
    const left = w.root - got;
    if (left < K.minPiece) { S.weeds = S.weeds.filter((o) => o !== w); out.gone = true; return out; }
    out.whole = false;
    Object.assign(w, { root: Math.round(left * 10) / 10, top: false, gdd: 0, regrow: K.regrowWeeks, stage: 'seedling' });
    return out;
  }
  // bindweed: brittle; it always snaps, but each time it comes back weaker
  out.whole = false;
  out.cm = Math.round((loose ? 16 : 7) * Math.max(0.3, q));
  w.vigor = Math.round((w.vigor - K.weaken * (loose ? 1.4 : 1) * Math.max(0.5, q)) * 100) / 100;
  if (w.vigor <= 0.05) { S.weeds = S.weeds.filter((o) => o !== w); out.gone = true; out.whole = true; return out; }
  Object.assign(w, { top: false, gdd: 0, regrow: K.regrowWeeks, stage: 'seedling' });
  return out;
}

// The hoe slices a weed off at the surface. Annual seedlings die (unless the
// soil is wet: then some re-root); perennials lose their top and shoot
// again. Returns 'killed' | 'rerooted' | 'topped'.
export function hoeWeed(S, w) {
  const K = WEEDS[w.kind], st = weedStage(w), cell = cellOf(S, w.x, w.y);
  if (K.annual) {
    if (st === 'seeding') scatter(S, w.x, w.y, 0, K.seeds * 0.5);
    if (cell.moist > 0.8 && rnd(S) < 0.3 && weedStageIndex(w) <= 1) { w.gdd *= 0.5; w.stage = weedStage(w); return 'rerooted'; }
    S.weeds = S.weeds.filter((o) => o !== w);
    return 'killed';
  }
  w.vigor = Math.max(0.1, w.vigor - (w.kind === 'bindweed' ? 0.08 : 0.04));
  Object.assign(w, { top: false, gdd: 0, regrow: K.regrowWeeks, stage: 'seedling' });
  return 'topped';
}

// ---------- a week of the other weeds ----------
// germination from the seed bank, growth, flowering and seeding, perennials
// shooting again and bindweed dying back in winter. Returns counts.
export function otherWeedsWeek(S, days, soilT, week, o = {}) {
  const out = { up: 0, seeded: 0, flowering: 0, regrew: 0, clocks: 0, upKinds: {} };
  const m = monthOf(week), meanT = days.reduce((a, d) => a + d.t, 0) / days.length;
  // ---- seedlings from the seed bank: bare, worked soil, not mulched or turf ----
  if (soilT > 3) {
    const warm = Math.min(1, (soilT - 3) / 8);
    const kinds = ANNUALS.map((k) => [k, WEEDS[k].months[m]]), tot = kinds.reduce((a, [, f]) => a + f, 0);
    for (const b of (S.half ? ALL_BEDS : BEDS)) for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
      const c = S.cells[y * GRID.W + x];
      if (c.state === 'turf' || c.mulch > 0 || c.moist < 0.2 || c.seed < 0.02 || (o.covered && o.covered(x, y))) continue;
      const here = S.weeds.filter((w) => w.y === y && w.x >= x && w.x < x + 1).length;
      if (here >= 3) continue;
      const lam = c.seed * 1.1 * warm * (c.loose > 0 ? 1.4 : 1) * (tot / ANNUALS.length);
      let n = Math.floor(lam); if (rnd(S) < lam - n) n++;
      n = Math.min(n, 3 - here);
      for (let i = 0; i < n; i++) {
        let r = rnd(S) * tot, kind = kinds[0][0];
        for (const [k, f] of kinds) { r -= f; if (r <= 0) { kind = k; break; } }
        addWeed(S, kind, x + 0.08 + rnd(S) * 0.84, y);
        c.seed = Math.max(0, c.seed - 0.035);
        out.up++; out.upKinds[kind] = (out.upKinds[kind] || 0) + 1;
      }
    }
  }
  // ---- growth ----
  for (const w of [...S.weeds]) {
    const K = WEEDS[w.kind], cell = cellOf(S, w.x, w.y);
    // perennials with no top: shoot again when it is time
    if (!w.top) {
      if (w.kind === 'bindweed' && (week < 18 || week > 40 || soilT < 8)) continue;
      if (w.regrow > 0) { w.regrow -= cell.mulch > 0 ? 0.5 : 1; continue; }
      if (soilT < 4) continue;
      w.top = true; w.gdd = 0; out.regrew++;
      continue;
    }
    // bindweed dies back in autumn, its roots wait in the ground
    if (w.kind === 'bindweed' && (week > 41 || week < 16)) { w.top = false; w.gdd = 0; w.regrow = 0; continue; }
    const before = weedStageIndex(w);
    let g = 0;
    for (const d of days) g += Math.max(0, d.t - K.base);
    if (K.coolLover && meanT > 17) g *= 0.4;
    if (cell.moist < 0.15) g *= 0.5;
    if (w.kind === 'bindweed') g *= 0.5 + w.vigor * 0.7;
    // dandelions flower in spring: the rest of the year they sit as a rosette
    if (w.kind === 'dandelion' && (week < 13 || week > 30)) w.gdd = Math.min(w.gdd + g, WEEDS.dandelion.stages[3].at - 1);
    else w.gdd += g;
    w.stage = weedStage(w);
    if (w.kind === 'dandelion') w.root = Math.min(K.root, w.root + g * 0.02);
    const after = weedStageIndex(w);
    if (w.stage === 'flowering' && after > before) out.flowering++;
    // seeding: annuals feed the seed bank round them every week they stand
    if (K.annual && w.stage === 'seeding') { scatter(S, w.x, w.y, K.scatter, K.seeds); out.seeded++; }
    if (K.annual && w.stage === 'dead') { scatter(S, w.x, w.y, K.scatter, K.seeds); S.weeds = S.weeds.filter((o) => o !== w); }
    // dandelion clocks blow across the plot and seed new dandelions in bare soil
    if (w.kind === 'dandelion' && w.stage === 'seeding') {
      out.clocks++;
      for (let i = 0; i < 3; i++) {
        const b = BEDS[Math.floor(rnd(S) * BEDS.length)], x = b.x0 + rnd(S) * 6, y = b.y0 + Math.floor(rnd(S) * 7), c = S.cells[y * GRID.W + Math.floor(x)];
        if (c.state !== 'turf' && !c.mulch && rnd(S) < 0.35) addWeed(S, 'dandelion', x, y, { root: 3 });
      }
      w.gdd = WEEDS.dandelion.stages[2].at; w.stage = weedStage(w);
    }
  }
  return out;
}
function monthOf(week) { let m = 11; while (m > 0 && week < MONTH_START[m]) m--; return m; }

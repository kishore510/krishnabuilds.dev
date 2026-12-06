// Couch grass: white rhizomes along a row that creep, branch into the next
// row and shoot every half metre; pulled out whole from loosened soil, or
// snapped (and regrowing) from firm. Pure. Phase 2 adds the other weeds.
import { WEEDS, BEDS, GRID } from './data.js';
import { rnd } from './weather.js';

const W = WEEDS.couch;
const bedOf = (x, y) => BEDS.find((b) => x >= b.x0 && x < b.x1 + 1 && y >= b.y0 && y <= b.y1) || null;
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
    const step = W.creep * warmth * (0.5 + rnd(S) * 0.5);
    const ox0 = k.x0, ox1 = k.x1;
    if (rnd(S) < 0.6) k.x1 = Math.min(hi, k.x1 + step);
    if (rnd(S) < 0.6) k.x0 = Math.max(lo, k.x0 - step);
    out.crept += (ox0 - k.x0) + (k.x1 - ox1);
    // a new shoot at an end that has crept clear of the last one
    const near = (x) => k.shoots.some((s) => Math.abs(s - x) < W.shootGap);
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

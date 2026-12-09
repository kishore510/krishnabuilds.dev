// The harvest: picking pods, leaves and courgettes again and again,
// cutting a head, pulling roots, lifting potatoes with the fork, and saving
// seed from plants left to go over. Picked produce goes in the day's
// basket. Pure: no DOM.
import { CROPS, HARVEST, HARVEST_JOBS, COMPOST, GRID, SAVED_ID, VARIETIES, WEEDS } from './data.js';
import { stageIndex, indexOfStage, stageAt, stageOf } from './crops.js';
import { spend, addPlant, bedAt } from './plot.js';
import { addToBasket } from './kitchen.js';
import { rnd, clampWeek } from './weather.js';

export const BEE_CROPS = ['bean', 'runner', 'courgette'];
export const absWeek = (S) => (S.year - 1) * 52 + S.week;
const r2 = (v) => Math.round(v * 100) / 100;
const cellOf = (S, p) => S.cells[p.y * GRID.W + Math.max(0, Math.min(GRID.W - 1, Math.floor(p.x)))];

// How big a plant's crop is for its condition and troubles (0.3-1.2).
export function sizeOf(p) {
  let f = 0.35 + 0.85 * (p.q ?? 0.6);
  if (p.hit && ['kale', 'cabbage', 'lettuce'].includes(p.crop)) f *= 1 - 0.7 * Math.min(1, p.hit);
  else if (p.hit) f *= 1 - 0.3 * Math.min(1, p.hit);
  if (p.club) f *= 0.4;
  if (p.fly) f *= 1 - 0.35 * Math.min(1, p.fly);
  if (p.mildew) f *= 1 - 0.4 * Math.min(1, p.mildew);
  if (p.aph > 0.3) f *= 1 - 0.4 * Math.min(1, p.aph);
  if (p.blight && p.crop === 'potato') f *= 1 - 0.35 * Math.min(1, p.blight);
  if (p.sup === 0 && CROPS[p.crop].support) f *= 0.75;
  return Math.max(0.15, f);
}

// What could be done with this plant now, by hand. { ok, how, young, over, seed, why, n }
export function harvestable(S, p) {
  const H = HARVEST[p.crop];
  if (!H || p.dead) return { ok: false, why: 'crop' };
  const si = stageIndex(p), over = p.stage === 'over' || !!p.bolt;
  // seed: a seed crop left to go over, two weeks on
  if (H.seed && over && (p.overWk || 0) >= 2) return { ok: true, how: 'seed', n: Math.round(H.seed * sizeOf(p)) };
  const ready = p.stage === 'ready' || (p.crop === 'potato' && si >= indexOfStage('potato', 'ready'));
  const young = !ready && !over && H.young && si >= indexOfStage(p.crop, H.young);
  if (H.how === 'pick') {
    if (over && p.crop !== 'kale') return { ok: false, why: H.seed ? 'seedling' : 'over' };
    if (!ready && !young && !over) return { ok: false, why: 'early' };
    if (p.lastPick === absWeek(S)) return { ok: false, why: 'picked' };
    return { ok: true, how: 'pick', young, over };
  }
  if (!ready && !young && !over) return { ok: false, why: 'early' };
  return { ok: true, how: H.how, young, over };
}

const residue = (S, p, big) => { if (S.heap && !(p.club || p.blight > 0 || p.mildew > 0.5)) S.heap.g = r2(Math.min(12, S.heap.g + (big ? COMPOST.bigPlant : COMPOST.plant))); };
const remove = (S, p) => { S.plants = S.plants.filter((o) => o !== p); if (p.collar && S.kit) S.kit.collars++; };
function note(S, crop, n, prod) {
  if (!S.yr) return;
  S.yr.picked[prod] = r2((S.yr.picked[prod] || 0) + n);
  if (!S.yr.firsts[crop]) S.yr.firsts[crop] = S.week;
}

// Take the crop. o: { q } a pull's quality (under 1: it came up too fast),
// { dx } for the fork: how far from the plant (cells) it went in.
// Returns { ok, prod, n, how, ...what happened }.
export function harvestPlant(S, p, o = {}) {
  const h = harvestable(S, p);
  if (!h.ok) return h;
  if (h.how === 'seed') return saveSeed(S, p);
  const H = HARVEST[p.crop], size = sizeOf(p);
  // Ravi's bees work the flowers of the beans and courgettes (phase 5)
  let f = size * (h.young ? H.youngF : 1) * (S.folk?.bees === S.year && BEE_CROPS.includes(p.crop) ? 1.1 : 1);
  const out = { ok: true, how: h.how, crop: p.crop, young: h.young, over: h.over };
  if (h.how === 'pick') {
    const since = p.lastPick ? absWeek(S) - p.lastPick : Math.max(1, absWeek(S) - (p.readyWk || absWeek(S)) + 1);
    // left a while, more has grown on (but older and tougher)
    if (p.crop !== 'courgette') f *= Math.min(2, Math.max(1, since)) * (since > 2 ? 0.85 : 1);
    if (h.over) f *= 0.5;
    let n = H.per * f, prod = p.crop;
    if (p.crop === 'courgette') n = Math.max(1, Math.round(f * (1 + (since >= 2 ? 1 : 0))));
    if (p.marrow) { out.marrow = 1; addToBasket(S, 'marrow', 1); note(S, p.crop, 1, 'marrow'); p.marrow = 0; }
    p.lastPick = absWeek(S); p.picks = (p.picks || 0) + 1; p.bare = 1;
    // picking keeps it flowering and cropping: the plant is held back a little
    if (H.hold && !h.over) p.gdd = Math.max(stageAt(p.crop, h.young ? H.young : 'ready'), p.gdd - H.hold);
    p.stage = stageOf(p);
    out.prod = prod; out.n = r2(n);
    addToBasket(S, prod, out.n); note(S, p.crop, out.n, prod);
    spend(S, HARVEST_JOBS.pick);
    return out;
  }
  if (h.over && p.crop !== 'potato') f *= p.crop === 'lettuce' ? 0.25 : 0.6;
  if (h.how === 'cut') {
    out.prod = p.crop; out.n = r2(Math.max(0.2, H.per * f));
    remove(S, p); residue(S, p, false);
    spend(S, HARVEST_JOBS.cut);
  } else if (h.how === 'pull') {
    const cell = cellOf(S, p), q = o.q ?? 1;
    // a long root pulled fast from firm soil snaps: the tip stays in
    if (H.snaps && q < 1 && !(cell.loose > 0)) { f *= H.snaps; out.snapped = true; }
    out.prod = p.crop; out.n = r2(Math.max(0.05, H.per * f));
    out.store = !out.snapped && !(p.fly > 0.2) && !(p.crop === 'onion' && h.over);
    remove(S, p); residue(S, p, false);
    spend(S, HARVEST_JOBS.pull);
  } else {
    // potatoes: the fork goes in beside the plant. Too close spears tubers;
    // too far leaves some in the ground (to come up again next spring).
    const dx = Math.abs(o.dx ?? 0.35);
    if (dx > 0.95) return { ok: false, why: 'far' };
    const kg = H.per * f, mature = p.stage === 'over' || p.cut || p.haulmDead;
    const spear = dx < 0.18 ? 0.3 * (1 - dx / 0.18) + 0.1 : 0;
    const missed = dx > 0.55 ? Math.min(0.6, (dx - 0.55) * 1.5) : 0;
    const got = kg * (1 - missed), speared = got * spear, rot = p.tuberRot ? got * 0.6 : 0;
    out.prod = mature && !h.young ? 'potato' : 'newpot';
    out.n = r2(got - speared); out.speared = r2(speared); out.missed = r2(kg * missed); out.rot = r2(Math.min(out.n, rot));
    if (speared > 0) { addToBasket(S, 'newpot', out.speared); note(S, p.crop, out.speared, 'newpot'); }
    if (missed > 0.15) { const c = cellOf(S, p); c.vol = Math.min(3, (c.vol || 0) + 1); }
    remove(S, p); residue(S, p, true);
    spend(S, HARVEST_JOBS.fork);
  }
  addToBasket(S, out.prod, out.n, out.rot || 0, out.store === false);
  note(S, p.crop, out.n, out.prod);
  return out;
}

// Seed from a plant left to go over: into the seed tin as your own variety.
export function saveSeed(S, p) {
  const H = HARVEST[p.crop];
  if (!H?.seed || !(p.stage === 'over' || p.bolt) || (p.overWk || 0) < 2) return { ok: false, why: 'seed' };
  const id = SAVED_ID[p.crop], n = Math.max(1, Math.round(H.seed * sizeOf(p)));
  S.inv[id] = Math.min(999, (S.inv[id] || 0) + n);
  if (S.yr) S.yr.seed[id] = (S.yr.seed[id] || 0) + n;
  remove(S, p); residue(S, p, false);
  spend(S, HARVEST_JOBS.seed);
  return { ok: true, how: 'seed', id, n, crop: p.crop, variety: VARIETIES[id].variety };
}

// Every ready plant in a row of a bed that can be picked or cut (the row
// card's quick job). Roots and potatoes need the hand and the fork.
export function pickRow(S, b, y) {
  const got = {}, out = { n: 0, plants: 0, got };
  for (const p of [...S.plants]) {
    if (p.y !== y || p.x < b.x0 || p.x >= b.x1 + 1) continue;
    const h = harvestable(S, p);
    if (!h.ok || (h.how !== 'pick' && h.how !== 'cut') || h.young) continue;
    if (S.visit.day <= 0 || S.visit.energy <= 0) break;
    const r = harvestPlant(S, p);
    if (r.ok) { out.plants++; got[r.prod] = r2((got[r.prod] || 0) + r.n); if (r.marrow) got.marrow = (got.marrow || 0) + 1; }
  }
  out.n = r2(Object.values(got).reduce((a, v) => a + v, 0));
  return out;
}

// ---------- the week, for the harvest ----------
// Ready plants that are left: pods set seed and the plant stops; a courgette
// left a fortnight is a marrow. Plants over count their weeks (for seed).
// Tubers missed last summer come up as volunteers in spring.
export function harvestWeek(S, wk) {
  const out = { marrows: 0, stopped: 0, volunteers: 0, firstReady: [] };
  const now = absWeek(S) + 1;
  for (const p of S.plants) {
    delete p.bare;
    if (p.dead) continue;
    const H = HARVEST[p.crop];
    if (!H) continue;
    if (p.stage === 'over' || p.bolt) { p.overWk = Math.min(30, (p.overWk || 0) + 1); continue; }
    if (p.stage !== 'ready') continue;
    if (!p.readyWk) { p.readyWk = now; out.firstReady.push(p.crop); }
    if (H.how !== 'pick') continue;
    const since = now - (p.lastPick || p.readyWk);
    if (p.crop === 'courgette') { if (since >= 2 && !p.marrow) { p.marrow = 1; out.marrows++; } }
    else if (H.hold && since >= 2) { p.gdd += H.hold * 1.5; p.stage = stageOf(p); if (p.stage === 'over') out.stopped++; }
  }
  // volunteers: a potato comes up where tubers were left in the ground
  if (clampWeek(wk) === 17) {
    for (let i = 0; i < S.cells.length; i++) {
      const c = S.cells[i];
      if (!c.vol) continue;
      const x = i % GRID.W, y = Math.floor(i / GRID.W);
      c.vol = 0;
      if (!bedAt(x, y) || S.plants.some((p) => p.y === y && Math.abs(p.x - x - 0.5) < 0.4)) continue;
      const p = addPlant(S, 'potato', x + 0.3 + rnd(S) * 0.4, y, { gdd: stageAt('potato', 'seedling') + 5, sown: S.week, vol: 1 });
      p.stage = stageOf(p); out.volunteers++;
    }
  }
  void WEEDS; void indexOfStage;
  return out;
}

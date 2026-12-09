// The perennials at the far end: rhubarb, asparagus, blackcurrants and a
// family apple tree. Planted while dormant, they take a year or two to
// settle before they crop, then come back every year. Weeds creep in
// unless they are weeded or mulched. Pure: no DOM.
import { PERENNIALS, PER_SLOTS, PER_PLANT, PER_JOBS, PER_WEEDS } from './data.js';
import { spend } from './plot.js';
import { clampWeek } from './weather.js';
import { inWindow } from './crops.js';
import { addToBasket } from './kitchen.js';
import { absWeek } from './harvest.js';

const r2 = (v) => Math.round(v * 100) / 100;
export const slotOf = (id) => PER_SLOTS.find((s) => s.id === id) || null;
export const slotAt = (x, y) => PER_SLOTS.find((s) => x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1) || null;
export const perIn = (S, slotId) => (S.per || []).find((p) => p.slot === slotId) || null;
// years settled: a crown planted in the autumn counts from the next spring
export const ageOf = (S, p) => S.year - p.from;
export const settled = (S, p) => ageOf(S, p) >= PERENNIALS[p.kind].first;

// What it looks like this week: { id, name, crop } (crop: it can be picked now if settled)
export function perStage(p, week) {
  const w = clampWeek(week);
  switch (p.kind) {
    case 'rhubarb':
      if (w >= 45 || w <= 8) return { id: 'dormant', name: 'Dormant: pink buds on the crown' };
      if (w <= 13) return { id: 'shoots', name: 'Crinkled leaves unfurling' };
      if (w <= 30) return { id: 'leaf', name: 'Big leaves on red stalks', crop: true };
      if (w <= 40) return { id: 'leaf', name: 'Building up for next year' };
      return { id: 'autumn', name: 'Leaves dying back' };
    case 'asparagus':
      if (w >= 45 || w <= 14) return { id: 'dormant', name: 'Dormant under the soil' };
      if (w <= 25) return { id: 'spears', name: 'Spears pushing up', crop: true };
      if (w <= 40) return { id: 'fern', name: 'Tall ferny fronds' };
      return { id: 'autumn', name: 'Ferns turning yellow' };
    case 'currant':
      if (w >= 45 || w <= 12) return { id: 'dormant', name: 'Bare twigs, fat buds' };
      if (w <= 16) return { id: 'flower', name: 'Strings of small flowers' };
      if (w <= 26) return { id: 'green', name: 'Green berries swelling' };
      if (w <= 31) return { id: 'fruit', name: 'Strings of black berries', crop: true };
      if (w <= 42) return { id: 'leaf', name: 'In leaf' };
      return { id: 'autumn', name: 'Leaves turning yellow' };
    default: // apple
      if (w >= 46 || w <= 14) return { id: 'dormant', name: 'Bare branches' };
      if (w <= 19) return { id: 'blossom', name: 'Pink and white blossom' };
      if (w <= 35) return { id: 'fruitlet', name: 'Small apples swelling' };
      if (w <= 43) return { id: 'fruit', name: 'Apples ripening', crop: true };
      return { id: 'autumn', name: 'Leaves falling' };
  }
}

export const canPlantNow = (S) => inWindow(PER_PLANT, S.week);
export function plantPerennial(S, slotId) {
  const sl = slotOf(slotId);
  if (!sl) return { ok: false, why: 'slot' };
  if (perIn(S, slotId)) return { ok: false, why: 'taken' };
  const k = PERENNIALS[sl.kind];
  if (!canPlantNow(S)) return { ok: false, why: 'season' };
  if (S.coins < k.price) return { ok: false, why: 'coins' };
  if (S.visit.day < PER_JOBS.plant.day * 0.5 || S.visit.energy < PER_JOBS.plant.energy * 0.5) return { ok: false, why: 'tired' };
  S.coins = r2(S.coins - k.price);
  const wk = clampWeek(S.week);
  const p = { slot: slotId, kind: sl.kind, year: S.year, week: wk, from: wk >= 40 ? S.year + 1 : S.year, weeds: 0, health: 0.8, picks: 0, lastPick: 0, mulch: 0 };
  S.per = [...(S.per || []), p];
  spend(S, PER_JOBS.plant);
  return { ok: true, per: p };
}

// Can it be picked now? { ok, why }
export function perPickable(S, p) {
  const st = perStage(p, S.week), k = PERENNIALS[p.kind];
  if (!settled(S, p)) return { ok: false, why: 'young', left: k.first - ageOf(S, p) };
  if (!st.crop) return { ok: false, why: 'season' };
  if (p.lastPick === absWeek(S)) return { ok: false, why: 'picked' };
  if (k.once && p.picks > 0) return { ok: false, why: 'done' };
  return { ok: true };
}
export function pickPerennial(S, p) {
  const can = perPickable(S, p);
  if (!can.ok) return can;
  const k = PERENNIALS[p.kind];
  // the first year it crops, rhubarb and asparagus are picked lightly
  const light = ageOf(S, p) === k.first && (p.kind === 'rhubarb' || p.kind === 'asparagus') ? 0.5 : 1;
  const n = r2(k.per * light * (0.5 + 0.5 * p.health) * (1 - 0.4 * Math.min(1, p.weeds)));
  p.picks++; p.lastPick = absWeek(S);
  // pulling rhubarb every week all season tires the crown
  if (p.kind === 'rhubarb' && p.picks > 10) p.health = Math.max(0.2, p.health - 0.08);
  addToBasket(S, k.produce, n);
  if (S.yr) S.yr.picked[k.produce] = r2((S.yr.picked[k.produce] || 0) + n);
  spend(S, PER_JOBS.pick);
  return { ok: true, prod: k.produce, n };
}
export function weedPerennial(S, p) {
  if (p.weeds < 0.05) return { ok: false, why: 'clean' };
  p.weeds = 0;
  spend(S, PER_JOBS.weed);
  return { ok: true };
}
export function mulchPerennial(S, p) {
  if (S.mulch < 1) return { ok: false, why: 'none' };
  if (p.mulch > 2) return { ok: false, why: 'mulched' };
  S.mulch--; p.mulch = 16; p.weeds = Math.max(0, p.weeds - 0.2);
  spend(S, PER_JOBS.mulch);
  return { ok: true };
}

// A week away: weeds creep in through the growing season, health follows
// them, and each perennial comes into crop in its season.
export function perennialsWeek(S, soilT) {
  const out = { ready: [], weedy: [] };
  const wk = clampWeek(S.week + 1);
  for (const p of S.per || []) {
    const was = perStage(p, S.week).crop, now = perStage(p, wk);
    if (soilT > 5) p.weeds = r2(Math.min(1, p.weeds + PER_WEEDS.rise * (p.mulch > 0 ? PER_WEEDS.mulch : 1)));
    if (p.mulch > 0) p.mulch--;
    if (p.weeds > PER_WEEDS.harm) p.health = r2(Math.max(0.2, p.health - 0.03));
    else if (soilT > 5) p.health = r2(Math.min(1, p.health + 0.015));
    if (now.crop && !was && ageOf(S, p) >= PERENNIALS[p.kind].first) out.ready.push(p);
    if (p.weeds > PER_WEEDS.harm && p.weeds - PER_WEEDS.rise <= PER_WEEDS.harm) out.weedy.push(p);
  }
  return out;
}
// the turn of the year: the season's picks start again
export function perennialsNewYear(S) { for (const p of S.per || []) p.picks = 0; }

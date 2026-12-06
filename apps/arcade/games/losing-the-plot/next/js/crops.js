// How a crop grows: stages on growing degree days, slowed by dry soil, poor
// soil and weeds; seed that rots in cold wet ground; frost that nips the
// tops. Pure. Phase 1 has the broad bean; phase 2 adds the rest.
import { CROPS } from './data.js';

export function stageIndex(p) {
  const st = CROPS[p.crop].stages;
  let i = 0;
  while (i + 1 < st.length && p.gdd >= st[i + 1].at) i++;
  return i;
}
export const stageOf = (p) => CROPS[p.crop].stages[stageIndex(p)].id;
export const stageName = (p) => CROPS[p.crop].stages[stageIndex(p)].name;
export const isUp = (p) => stageIndex(p) >= 2; // above ground

// Height in cm, growing smoothly between stages. Nipped tops take a little off.
export function heightOf(p) {
  const st = CROPS[p.crop].stages, i = stageIndex(p);
  const a = st[i], b = st[i + 1];
  const t = b ? (p.gdd - a.at) / (b.at - a.at) : 1;
  const h = b ? a.h + (b.h - a.h) * Math.min(1, Math.max(0, t)) : a.h;
  return Math.max(0, h - (p.nip || 0) * 6);
}
// 0-1 progress through the current stage
export function stageT(p) {
  const st = CROPS[p.crop].stages, i = stageIndex(p);
  const b = st[i + 1];
  return b ? Math.min(1, Math.max(0, (p.gdd - st[i].at) / (b.at - st[i].at))) : 1;
}
// weeks to the next stage at this week's warmth (for the card)
export function weeksToNext(p, airT) {
  const k = CROPS[p.crop], st = k.stages, i = stageIndex(p);
  if (i + 1 >= st.length) return null;
  const per = Math.max(0.5, airT - k.base) * 7;
  return Math.max(1, Math.round((st[i + 1].at - p.gdd) / per));
}

// The factor weeds, water and soil put on growth this week (0-1).
export function growthFactor(cell, couchNear) {
  const water = cell.moist < 0.15 ? 0.25 : cell.moist < 0.3 ? 0.6 : cell.moist > 0.95 ? 0.8 : 1;
  const food = 0.7 + 0.3 * cell.fert;
  const weeds = Math.max(0.35, 1 - 0.35 * couchNear);
  return water * food * weeds;
}

// One week for one plant. `days` are the week's weather; `soilTs` the soil
// temperature each day. Returns events for the report.
export function growWeek(p, days, soilTs, cell, couchNear, rand) {
  const k = CROPS[p.crop], ev = {};
  if (p.dead) return ev;
  const before = stageIndex(p);
  let g = 0;
  for (let d = 0; d < days.length; d++) {
    if (before <= 1) {
      // below ground: the seed runs on soil warmth, and needs minSoil to start
      if (soilTs[d] >= k.minSoil) g += Math.max(0, soilTs[d] - k.base);
    } else g += Math.max(0, days[d].t - k.base);
  }
  const f = growthFactor(cell, couchNear);
  p.gdd += g * (before <= 1 ? Math.min(1, f + 0.2) : f);
  // seed sitting in cold, wet soil may rot
  if (before <= 1) {
    const cold = soilTs.reduce((a, b) => a + b, 0) / soilTs.length < k.minSoil;
    if (cold && cell.moist > 0.8) p.rot = (p.rot || 0) + 1; else p.rot = Math.max(0, (p.rot || 0) - 1);
    if (p.rot >= 3 && rand() < 0.25) { p.dead = 'rot'; ev.rot = true; return ev; }
  }
  // frost nips the soft tops of grown plants; they shoot again from the base
  const from = k.stages.findIndex((s) => s.id === k.frostFrom);
  const coldest = Math.min(...days.map((d) => d.min));
  if (stageIndex(p) >= from && coldest <= k.frostNip) { p.nip = (p.nip || 0) + 1; p.gdd = Math.max(k.stages[from].at, p.gdd - 30); ev.nip = true; }
  else if (p.nip && rand() < 0.5) p.nip--;
  p.stage = stageOf(p);
  const after = stageIndex(p);
  if (after > before) ev.stage = p.stage;
  if (before <= 1 && after >= 2) ev.up = true;
  return ev;
}

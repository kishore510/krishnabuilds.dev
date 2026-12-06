// How a crop grows: stages on growing degree days, slowed by dry soil, poor
// soil, weeds and crowding; seed that sits in cold soil and may rot; frost
// that kills tender crops and nips hardy ones; drought that wilts and kills;
// bolting from heat, drought or a cold start. Pure.
import { CROPS, WATER } from './data.js';
import { clampWeek, frostRisk, monthOf } from './weather.js';
import { MONTH_SHORT } from './data.js';

export function stageIndex(p) {
  const st = CROPS[p.crop].stages;
  let i = 0;
  while (i + 1 < st.length && p.gdd >= st[i + 1].at) i++;
  return i;
}
export const stageOf = (p) => CROPS[p.crop].stages[stageIndex(p)].id;
export const stageName = (p) => (p.bolt ? (CROPS[p.crop].bolt.length ? 'Bolted' : 'Going over') : CROPS[p.crop].stages[stageIndex(p)].name);
export const isUp = (p) => stageIndex(p) >= 2; // above ground
export const stageAt = (crop, id) => CROPS[crop].stages.find((s) => s.id === id)?.at ?? Infinity;
export const indexOfStage = (crop, id) => CROPS[crop].stages.findIndex((s) => s.id === id);
export const isReady = (p) => p.stage === 'ready';
export const isOver = (p) => p.stage === 'over';
// how it is doing, from its condition
export const conditionWord = (p) => (p.q == null ? null : p.q > 0.75 ? 'thriving' : p.q > 0.55 ? 'doing well' : p.q > 0.35 ? 'struggling' : 'poorly');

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
  if (i + 1 >= st.length || p.bolt) return null;
  const per = Math.max(0.5, airT - k.base) * 7;
  return Math.max(1, Math.round((st[i + 1].at - p.gdd) / per));
}

// The factor water, food, weeds and crowding put on growth this week (0-1).
// `weeds` is weed cover round the plant (0-2), `crowd` the number of plants
// closer than it likes.
export function growthFactor(cell, weeds, crowd = 0, k = CROPS.bean) {
  const thirst = k.thirst || 1, m = cell.moist;
  const wilt = WATER.wiltAt + (thirst - 1) * 0.08;
  const water = m < WATER.parched ? 0.2 : m < wilt ? 0.55 : m < wilt + 0.1 ? 0.85 : m > 0.95 ? 0.75 : 1;
  const food = k.hungry > 0.003 ? 0.55 + 0.45 * cell.fert : 0.7 + 0.3 * cell.fert;
  const weedF = Math.max(0.3, 1 - 0.32 * weeds * (k.weedHit || 1));
  const crowdF = 1 / (1 + 0.4 * crowd);
  return water * food * weedF * crowdF;
}

// One week for one plant. `days` are the week's weather; `soilTs` the soil
// temperature each day. o: { weeds, crowd, rand, week }. Returns events for
// the report: stage, up, rot, nip, killed, bolt.
export function growWeek(p, days, soilTs, cell, o = {}) {
  const k = CROPS[p.crop], ev = {};
  const rand = o.rand || Math.random;
  if (p.dead) return ev;
  const before = stageIndex(p);
  const meanT = days.reduce((a, d) => a + d.t, 0) / days.length;
  const coldest = Math.min(...days.map((d) => d.min));
  // ---- below ground: the seed runs on the soil's warmth ----
  if (before <= 1) {
    let g = 0;
    // seed needs moisture to swell: in dust-dry soil it waits
    if (cell.moist > 0.18) for (let d = 0; d < days.length; d++) if (soilTs[d] >= k.minSoil) g += Math.max(0, soilTs[d] - k.base);
    p.gdd += g * Math.min(1, 0.6 + 0.4 * Math.min(1, cell.fert + 0.5));
    const cold = soilTs.reduce((a, b) => a + b, 0) / soilTs.length < k.minSoil;
    if (cold && cell.moist > 0.8) p.rot = (p.rot || 0) + 1; else p.rot = Math.max(0, (p.rot || 0) - 1);
    if (p.rot >= 3 && rand() < 0.25) { p.dead = 'rot'; ev.rot = true; return ev; }
  } else {
    // ---- above ground ----
    // tender crops die in a frost (fleece keeps a couple of degrees off)
    if (k.tender && coldest + (o.fleece ? 2 : 0) <= 0) { p.dead = 'frost'; ev.killed = 'frost'; return ev; }
    let g = 0;
    for (const d of days) g += Math.max(0, d.t - k.base);
    if (o.fleece && o.week < 20) g *= 1.08;
    // haulm cut or killed by blight: a potato grows no more
    if (p.cut || p.haulmDead) g = 0;
    const f = growthFactor(cell, o.weeds || 0, o.crowd || 0, k) * (p.shock ? 0.5 : 1) * (o.extra ?? 1);
    p.gdd += g * f;
    if (p.shock) p.shock--;
    // condition: a running average of how well it has grown (the harvest's size, later)
    if (g > 0) p.q = Math.round((p.q == null ? f : p.q * 0.8 + f * 0.2) * 1000) / 1000;
    // drought: wilting, then real harm
    if (cell.moist < WATER.parched) p.dry = (p.dry || 0) + 1; else p.dry = Math.max(0, (p.dry || 0) - 1);
    const young = before <= 3;
    if (p.dry >= (young ? 2 : 4) && !isOver(p)) { p.dead = 'drought'; ev.killed = 'drought'; return ev; }
    // a cold start makes beetroot and onions bolt later
    if (k.bolt.includes('cold') && before <= 3 && meanT < 7) p.vern = (p.vern || 0) + 1;
  }
  // frost nips the soft tops of hardy plants; they shoot again from the base
  if (k.nip != null && !(p.crop === 'potato' && p.earthed && stageIndex(p) <= 3)) {
    const from = indexOfStage(p.crop, k.frostFrom);
    if (stageIndex(p) >= from && coldest + (o.fleece ? 2 : 0) <= k.nip) { p.nip = (p.nip || 0) + 1; p.gdd = Math.max(k.stages[from].at, p.gdd - (k.tender ? 0 : 30)); ev.nip = true; }
    else if (p.nip && rand() < 0.5) p.nip--;
  }
  // ---- bolting: running to seed before its time ----
  const si = stageIndex(p);
  if (!p.bolt && si >= indexOfStage(p.crop, 'young') && !isOver(p)) {
    let chance = 0;
    if (k.bolt.includes('heat') && meanT > 19) chance += 0.3;
    if (k.bolt.includes('drought') && si >= indexOfStage(p.crop, 'growing') && cell.moist < WATER.wiltAt) chance += 0.35;
    if (k.bolt.includes('cold') && (p.vern || 0) >= 3 && si >= indexOfStage(p.crop, 'growing')) { chance += 0.5; p.vern = 0; }
    if (chance && rand() < chance) { p.bolt = 1; p.gdd = Math.max(p.gdd, stageAt(p.crop, 'over')); ev.bolt = true; }
  }
  p.stage = stageOf(p);
  const after = stageIndex(p);
  if (after > before && !ev.bolt) ev.stage = p.stage;
  if (before <= 1 && after >= 2) ev.up = true;
  return ev;
}

// ---------- sowing advice: is now a good time? ----------
export const inWindow = (win, week) => !!win && win.some(([a, b]) => clampWeek(week) >= a && clampWeek(week) <= b);
export function windowText(win) { return win.map(([a, b]) => (monthOf(a) === monthOf(b) ? MONTH_SHORT[monthOf(a)] : `${MONTH_SHORT[monthOf(a)]} – ${MONTH_SHORT[monthOf(b)]}`)).join(', '); }
// how far a week is from the window: negative before it, positive after, 0 in it
function offWindow(win, week) {
  const w = clampWeek(week);
  if (inWindow(win, w)) return 0;
  let best = Infinity;
  for (const [a, b] of win) {
    for (const d of [w - a, w - b, w + 52 - a, w - 52 - b]) if (Math.abs(d) < Math.abs(best)) best = d;
  }
  return best;
}
// { tone: good|warn|bad, text } for sowing `crop` now, in the bed or a tray
export function sowAdvice(crop, week, soilT, tray = false) {
  const k = CROPS[crop], win = tray ? k.tray : k.sow;
  if (tray && !win) return { tone: 'bad', text: 'Sow this straight in the bed' };
  if (!tray && k.tender && frostRisk(week)) return { tone: 'bad', text: 'Frost risk until late May: it dies when it comes up' };
  const off = offWindow(win, week);
  if (off < 0) {
    if (!tray && soilT < k.minSoil) return { tone: 'warn', text: `Too early: soil ${soilT.toFixed(1)}°C, it needs ${k.minSoil}°C` };
    if (k.bolt.includes('cold')) return { tone: 'warn', text: 'Too early: a cold start makes it bolt' };
    return { tone: 'warn', text: 'A bit early: it may struggle' };
  }
  if (off > 0) return { tone: off > 4 ? 'bad' : 'warn', text: 'Late: it may not crop before the cold' };
  if (!tray && soilT < k.minSoil) return { tone: 'warn', text: `In season, but the soil is ${soilT.toFixed(1)}°C: it waits for ${k.minSoil}°C` };
  return { tone: 'good', text: tray ? 'Good time to sow a tray' : 'Good time to sow' };
}

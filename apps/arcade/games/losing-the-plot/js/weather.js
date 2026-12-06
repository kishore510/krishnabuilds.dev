// The calendar and the weather: which month a week falls in, how it is
// named, and a week of days drawn from the climate table. Pure.
import { MONTHS, MONTH_START, CLIMATE, DAYLIGHT, WALKROUNDS, SPELLS, LAST_FROST, FIRST_FROST } from './data.js';

export const clampWeek = (w) => ((w - 1) % 52 + 52) % 52 + 1;
export function monthOf(week) {
  const w = clampWeek(week);
  for (let m = 11; m >= 0; m--) if (w >= MONTH_START[m]) return m;
  return 0;
}
// "early March", "mid June", "late October"
export function partOfMonth(week) {
  const w = clampWeek(week), m = monthOf(w), len = MONTH_START[m + 1] - MONTH_START[m], i = w - MONTH_START[m];
  const part = i < len / 3 ? 'early' : i < (2 * len) / 3 ? 'mid' : 'late';
  return `${part} ${MONTHS[m]}`;
}
export const seasonOf = (week) => ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][monthOf(week)];

// a smooth climate value for a week: months' values sit at their middles
function smooth(table, week) {
  const w = clampWeek(week), m = monthOf(w);
  const mid = (k) => (MONTH_START[k] + MONTH_START[k + 1] - 1) / 2;
  const here = mid(m);
  const k2 = w >= here ? (m + 1) % 12 : (m + 11) % 12;
  let there = mid(k2);
  if (w >= here && k2 === 0) there += 52;
  if (w < here && k2 === 11) there -= 52;
  const t = (w - here) / (there - here);
  return table[m] + (table[k2] - table[m]) * t;
}
export const meanTemp = (week) => smooth(CLIMATE.temp, week);
export const daylightFor = (week) => Math.round(smooth(DAYLIGHT, week) / 10) * 10;

// the next committee walk-round on or after this week
export function nextWalkround(week) {
  const w = clampWeek(week);
  return WALKROUNDS.find((x) => x >= w) || WALKROUNDS[0] + 52;
}

// A small seeded generator whose state lives in the game state, so a save
// carries on the same sequence.
export function rnd(S) {
  S.rs = (Math.imul(S.rs >>> 0, 1664525) + 1013904223) >>> 0;
  return S.rs / 4294967296;
}

// Dry spells and wet spells: a run of weeks under one kind of weather.
// S.spell is { kind: 'dry' | 'wet', left } or null. Called once a week,
// before the week's days are drawn. Returns { started } | { ended } | null.
export function advanceSpell(S, week) {
  const m = monthOf(week);
  if (S.spell) {
    S.spell.left--;
    if (S.spell.left <= 0) { const k = S.spell.kind; S.spell = null; S.spellRest = SPELLS.rest; return { ended: k }; }
    return null;
  }
  if (S.spellRest > 0) { S.spellRest--; return null; }
  for (const kind of ['dry', 'wet']) {
    const sp = SPELLS[kind];
    if (rnd(S) < sp.start[m]) {
      S.spell = { kind, left: sp.weeks[0] + Math.floor(rnd(S) * (sp.weeks[1] - sp.weeks[0] + 1)) };
      return { started: kind };
    }
  }
  return null;
}

// frost risk for tender crops: the weeks a gardener would call risky
export const frostRisk = (week) => { const w = clampWeek(week); return w < LAST_FROST + 2 || w > FIRST_FROST - 1; };

// Seven days of weather for a week: each { t, min, rain, sym }. A dry
// spell brings warm, rainless sunny days; a wet one, rain most days.
export function makeWeek(S, week) {
  const m = monthOf(week), sp = S.spell ? SPELLS[S.spell.kind] : null;
  const base = meanTemp(week) + (rnd(S) - 0.5) * 2 * CLIMATE.noise + (sp ? sp.warm : 0);
  const wetP = Math.min(0.9, (CLIMATE.wet[m] / 7) * (sp ? sp.wet : 1)), frostP = CLIMATE.frost[m] / 7;
  const days = [];
  for (let d = 0; d < 7; d++) {
    const wet = rnd(S) < wetP;
    const t = Math.round((base + (rnd(S) - 0.5) * 4 - (wet ? 1 : 0)) * 10) / 10;
    let min = t - 3 - rnd(S) * 3 - (S.spell?.kind === 'dry' ? 1.5 : 0);
    if (rnd(S) < frostP) min = Math.min(min, -0.5 - rnd(S) * 4.5);
    const rain = wet ? Math.round((2 + rnd(S) * 10) * (S.spell?.kind === 'wet' ? 1.4 : 1)) : 0;
    const sym = rain ? 'rain' : min <= 0 ? 'frost' : rnd(S) < (S.spell?.kind === 'dry' ? 0.85 : 0.45) ? 'sun' : 'cloud';
    days.push({ t, min: Math.round(min * 10) / 10, rain, sym });
  }
  return days;
}

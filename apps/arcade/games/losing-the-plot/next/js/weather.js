// The calendar and the weather: which month a week falls in, how it is
// named, and a week of days drawn from the climate table. Pure.
import { MONTHS, MONTH_START, CLIMATE, DAYLIGHT, WALKROUNDS } from './data.js';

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

// Seven days of weather for a week: each { t, min, rain, sym }.
export function makeWeek(S, week) {
  const m = monthOf(week);
  const base = meanTemp(week) + (rnd(S) - 0.5) * 2 * CLIMATE.noise;
  const wetP = CLIMATE.wet[m] / 7, frostP = CLIMATE.frost[m] / 7;
  const days = [];
  for (let d = 0; d < 7; d++) {
    const wet = rnd(S) < wetP;
    const t = Math.round((base + (rnd(S) - 0.5) * 4 - (wet ? 1 : 0)) * 10) / 10;
    let min = t - 3 - rnd(S) * 3;
    if (rnd(S) < frostP) min = Math.min(min, -0.5 - rnd(S) * 4.5);
    const rain = wet ? Math.round(2 + rnd(S) * 10) : 0;
    const sym = rain ? 'rain' : min <= 0 ? 'frost' : rnd(S) < 0.45 ? 'sun' : 'cloud';
    days.push({ t, min: Math.round(min * 10) / 10, rain, sym });
  }
  return days;
}

// The greenhouse (phase 5): four tomato plants in the border, unheated, so
// they go in after mid-April and die at the first hard frost. They need
// watering every visit; a dry week checks them and splits the fruit. Leave
// one ripe truss and its seed goes in the tin for next year. Pure: no DOM.
import { TOMATO, WATER } from './data.js';
import { spend } from './plot.js';
import { clampWeek } from './weather.js';
import { inWindow } from './crops.js';
import { addToBasket } from './kitchen.js';
import { absWeek } from './harvest.js';
import { buttCap } from './build.js';

const r2 = (v) => Math.round(v * 100) / 100;
export const ghFields = () => ({ plants: [], water: 1, seed: 0, saved: 0 });
export const hasGreenhouse = (S) => !!S.built?.greenhouse;

export function tomatoStage(t) {
  if (t.dead) return { id: 'over', name: 'Blackened by frost' };
  if (t.gdd >= TOMATO.over) return { id: 'over', name: 'Spent: clear it' };
  if (t.gdd >= TOMATO.ripe) return { id: 'ripe', name: 'Trusses ripening', crop: true };
  if (t.gdd >= TOMATO.fruit) return { id: 'green', name: 'Green fruit setting' };
  if (t.gdd >= TOMATO.flower) return { id: 'flower', name: 'Yellow flowers' };
  return { id: 'young', name: 'Young plant on its cane' };
}
export const canPlantTomatoes = (S) => hasGreenhouse(S) && inWindow([TOMATO.plant], S.week) && !(S.gh?.plants || []).length;
// Plant four in the border: bought from the hut, or raised from your own seed.
export function plantTomatoes(S, own = false) {
  if (!hasGreenhouse(S)) return { ok: false, why: 'greenhouse' };
  if (!inWindow([TOMATO.plant], S.week)) return { ok: false, why: 'season' };
  S.gh = S.gh || ghFields();
  if (S.gh.plants.length) return { ok: false, why: 'full' };
  if (own) { if (S.gh.seed < TOMATO.plants) return { ok: false, why: 'seed' }; S.gh.seed -= TOMATO.plants; }
  else { if (S.coins < TOMATO.price) return { ok: false, why: 'coins' }; S.coins = r2(S.coins - TOMATO.price); }
  for (let i = 0; i < TOMATO.plants; i++) S.gh.plants.push({ gdd: 40, picks: 0, lastPick: 0, dry: 0, own: own ? 1 : 0 });
  S.gh.water = 1;
  spend(S, { day: 12, energy: 5 });
  return { ok: true };
}
// Water the border: a few cans from the butt (or the long walk to the trough).
export function waterGreenhouse(S) {
  if (!hasGreenhouse(S) || !S.gh?.plants.length) return { ok: false, why: 'empty' };
  if (S.gh.water > 0.9) return { ok: false, why: 'wet' };
  const cap = buttCap(S), have = S.butt * cap, l = TOMATO.water.litres;
  const trough = have < l;
  if (!trough) S.butt = Math.max(0, (have - l) / cap);
  S.gh.water = 1;
  spend(S, { day: TOMATO.water.day + (trough ? WATER.troughWalk * 2 : 0), energy: TOMATO.water.energy + (trough ? 4 : 0) });
  return { ok: true, trough };
}
export function tomatoPickable(S) {
  return (S.gh?.plants || []).some((t) => tomatoStage(t).crop && t.lastPick !== absWeek(S));
}
export function pickTomatoes(S) {
  if (!tomatoPickable(S)) return { ok: false, why: 'none' };
  let n = 0;
  for (const t of S.gh.plants) {
    if (!tomatoStage(t).crop || t.lastPick === absWeek(S)) continue;
    n += TOMATO.perPick * (1 - 0.25 * Math.min(2, t.dry)) * (S.folk?.bees === S.year ? 1.05 : 1);
    t.picks++; t.lastPick = absWeek(S);
  }
  n = r2(n);
  addToBasket(S, 'tomato', n);
  if (S.yr) S.yr.picked.tomato = r2((S.yr.picked.tomato || 0) + n);
  spend(S, { day: 4, energy: 1 });
  return { ok: true, n };
}
// Save seed from a truss left to ripen fully on the plant: once a year.
export function saveTomatoSeed(S) {
  const gh = S.gh;
  if (!gh?.plants.some((t) => tomatoStage(t).crop && t.picks >= 2)) return { ok: false, why: 'ripe' };
  if (gh.saved === S.year) return { ok: false, why: 'done' };
  gh.saved = S.year; gh.seed = Math.min(99, gh.seed + TOMATO.seed);
  spend(S, { day: 3, energy: 0.5 });
  return { ok: true, n: TOMATO.seed };
}
// A week away. `days` from the week's weather.
export function greenhouseWeek(S, days) {
  const gh = S.gh, out = { dry: 0, ripe: 0, frost: 0 };
  if (!gh || !gh.plants.length) return out;
  const wk = clampWeek(S.week + 1);
  const dry = gh.water <= 0.05;
  for (const t of gh.plants) {
    if (t.dead) continue;
    const was = tomatoStage(t).id;
    const heat = days.reduce((a, d) => a + Math.max(0, d.t + TOMATO.warm - TOMATO.base), 0);
    t.gdd = r2(t.gdd + heat * (dry ? TOMATO.dryHit : 1));
    if (dry) t.dry = Math.min(3, t.dry + 1);
    // unheated: a hard frost late in the autumn finishes them
    if ((wk >= TOMATO.frostWeek || wk < 10) && days.some((d) => d.min <= -2.5)) { t.dead = 1; out.frost++; }
    if (was !== 'ripe' && tomatoStage(t).id === 'ripe') out.ripe++;
  }
  if (dry) out.dry = gh.plants.filter((t) => !t.dead).length;
  gh.water = r2(Math.max(0, gh.water - 0.55 - (days.filter((d) => d.sym === 'sun').length * 0.08)));
  return out;
}
// the turn of the year: spent plants go on the heap
export function greenhouseNewYear(S) { if (S.gh) S.gh.plants = []; }
export function clearTomatoes(S) { if (!S.gh?.plants.length) return { ok: false }; S.gh.plants = []; spend(S, { day: 8, energy: 3 }); return { ok: true }; }

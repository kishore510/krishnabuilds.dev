// Saved progress (localStorage `drumfrontSave2`) and the app-wide screen state.
import { MISSIONS, CLASSES, PERKS, DEFAULT_SQUAD, BASE_SLOTS, TRIAL } from './data.js';

export const app = { screen: 'title', paused: false, missionIdx: 0, vet: false, trial: false };

const KEY = 'drumfrontSave2';
function fresh() {
  return {
    amber: 0, mats: { hide: 0, bone: 0, ember: 0 }, stars: {}, vet: {}, gear: { shield: 0, spear: 0, archer: 0, brute: 0, mender: 0 },
    perks: { banner: 0, drum: 0, herbs: 0, whet: 0 }, squad: DEFAULT_SQUAD.slice(), trialBest: 0, bestCombo: 0,
    offset: 0, music: 0.6, sfx: 0.85, reduced: false, muted: false, hintsSeen: {},
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
export function load() {
  const s = fresh();
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && typeof v === 'object') {
      s.amber = int(v.amber, 0, 1e7);
      for (const m of ['hide', 'bone', 'ember']) s.mats[m] = int(v.mats && v.mats[m], 0, 1e5);
      for (const m of MISSIONS) { s.stars[m.id] = int(v.stars && v.stars[m.id], 0, 3); s.vet[m.id] = !!(v.vet && v.vet[m.id]); }
      for (const c in CLASSES) s.gear[c] = int(v.gear && v.gear[c], 0, 3);
      for (const p of PERKS) s.perks[p.id] = int(v.perks && v.perks[p.id], 0, p.max);
      if (Array.isArray(v.squad)) s.squad = v.squad.filter((c) => CLASSES[c]).slice(0, BASE_SLOTS + 3);
      s.trialBest = int(v.trialBest, 0, 1e7); s.bestCombo = int(v.bestCombo, 0, 1e5);
      if (Number.isFinite(v.offset)) s.offset = Math.max(-250, Math.min(250, v.offset));
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 50).map((k) => [k, true]));
    } else {
      // carry progress over from the first version of the game
      const old = JSON.parse(localStorage.getItem('drumfrontSave') || 'null');
      if (old && typeof old === 'object') {
        s.amber = int(old.amber, 0, 1e7);
        if (Array.isArray(old.stars)) ['sunrise', 'hollow', 'ridge', 'plain', 'bramble'].forEach((id, i) => (s.stars[id] = int(old.stars[i], 0, 3)));
        if (s.stars.hollow || s.stars.ridge) s.stars.tusk = s.stars.tusk || 1;
        if (old.up) { s.perks.banner = int(old.up.recruit, 0, 3); s.perks.drum = int(old.up.drum, 0, 2); }
        s.offset = Math.max(-250, Math.min(250, parseFloat(localStorage.getItem('drumfrontOffset')) || 0));
      }
    }
  } catch (e) {}
  fixSquad(s);
  return s;
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

export function slots() { return BASE_SLOTS + SAVE.perks.banner; }
export function unlockedClasses() {
  const out = ['shield', 'spear', 'archer'];
  for (const m of MISSIONS) if (m.unlockClass && SAVE.stars[m.id] > 0) out.push(m.unlockClass);
  return out;
}
export function fixSquad(s) {
  s = s || SAVE;
  const ok = new Set(['shield', 'spear', 'archer']);
  for (const m of MISSIONS) if (m.unlockClass && s.stars[m.id] > 0) ok.add(m.unlockClass);
  const n = BASE_SLOTS + s.perks.banner;
  s.squad = s.squad.filter((c) => ok.has(c)).slice(0, n);
  const fill = ['spear', 'archer', 'shield'];
  while (s.squad.length < n) s.squad.push(fill[s.squad.length % 3]);
}
export function isOpen(i) { return i === 0 || SAVE.stars[MISSIONS[i - 1].id] > 0; }
export function highestOpen() { let i = 0; while (i < MISSIONS.length - 1 && isOpen(i + 1)) i++; return i; }
export function forgeOpen() { return SAVE.stars.tusk > 0 || Object.values(SAVE.gear).some((g) => g > 0); }
export function trialOpen() { return SAVE.stars[MISSIONS[TRIAL.unlockAfter].id] > 0; }

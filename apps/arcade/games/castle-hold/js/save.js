// Saved progress (localStorage `castleHoldSave`) and the app-wide screen state.
// The siege in progress is saved at every dawn, so a visit can end between
// nights and pick up again later; leaving mid-night replays that night.
import { KEEP, SEASONS, NIGHTS } from './data.js';
import { reviveSiege, saveable } from './siege.js';

export const app = { screen: 'title', paused: false };

const KEY = 'castleHoldSave';
function fresh() {
  return {
    renown: 0, keep: Object.fromEntries(KEEP.map((k) => [k.id, 0])), open: 0,
    best: SEASONS.map(() => 0), wins: SEASONS.map(() => 0), sieges: 0, siege: null,
    music: 0.6, sfx: 0.85, reduced: false, muted: false, hintsSeen: {},
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
function store(kind) { try { return window[kind]; } catch (e) { return null; } }
export function load() {
  const s = fresh();
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    const v = JSON.parse((ls && ls.getItem(KEY)) || 'null');
    if (v && typeof v === 'object') {
      s.renown = int(v.renown, 0, 1e7);
      for (const k of KEEP) s.keep[k.id] = int(v.keep && v.keep[k.id], 0, k.cost.length);
      s.open = int(v.open, 0, SEASONS.length - 1);
      SEASONS.forEach((_, i) => { s.best[i] = int(v.best && v.best[i], 0, NIGHTS.length); s.wins[i] = int(v.wins && v.wins[i], 0, 1e5); });
      s.sieges = int(v.sieges, 0, 1e6);
      const sg = reviveSiege(v.siege);
      if (sg && sg.season <= s.open) { sg.keep = Object.assign({}, sg.keep); s.siege = sg; }
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
    } else if (ss) {
      // the first version kept a best score per tab: it becomes a little renown to start the keep
      const best = int(ss.getItem('castleHoldBest'), 0, 1e5);
      s.renown = Math.min(60, Math.floor(best / 4));
      s.muted = ss.getItem('castleHoldMuted') === '1';
      if (ss.getItem('castleHoldSeenTutorial') === '1') s.hintsSeen.raider = true;
    }
  } catch (e) {}
  return s;
}
export let SAVE = load();
export function persist() {
  try {
    const out = Object.assign({}, SAVE, { siege: SAVE.siege && !SAVE.siege.over ? saveable(SAVE.siege) : null });
    localStorage.setItem(KEY, JSON.stringify(out));
  } catch (e) {}
}
export function keepCost(id) { const k = KEEP.find((x) => x.id === id); const l = SAVE.keep[id] || 0; return l < k.cost.length ? k.cost[l] : 0; }
export function buildKeep(id) {
  const c = keepCost(id);
  if (!c || SAVE.renown < c) return false;
  SAVE.renown -= c; SAVE.keep[id]++; persist();
  return true;
}

// Saved progress (localStorage `starSalvoSave`) and the app-wide screen state.
import { MEDALS, PERKS, SECTORS, DIFF } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'starSalvoSave';
function fresh() {
  return {
    best: { cadet: 0, ace: 0 }, bestSector: { cadet: 0, ace: 0 }, reached: 0, runs: 0,
    medals: {}, perk: 'none', diff: 'cadet', start: 0,
    music: 0.5, sfx: 0.85, reduced: false, muted: false, hintsSeen: {},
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
      for (const d of Object.keys(DIFF)) { s.best[d] = int(v.best && v.best[d], 0, 1e9); s.bestSector[d] = int(v.bestSector && v.bestSector[d], 0, 99); }
      s.reached = int(v.reached, 0, SECTORS.length - 1); s.runs = int(v.runs, 0, 1e7);
      if (v.medals && typeof v.medals === 'object') for (const m of MEDALS) if (v.medals[m.id]) s.medals[m.id] = true;
      if (PERKS[v.perk] && perkOpen(v.perk, s)) s.perk = v.perk;
      if (DIFF[v.diff]) s.diff = v.diff;
      s.start = Math.min(int(v.start, 0, 3), s.reached);
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
    } else if (ss) {
      // the first version kept one best score per tab
      s.best.cadet = int(ss.getItem('starSalvoBest'), 0, 1e9);
      s.muted = ss.getItem('starSalvoMuted') === '1';
    }
  } catch (e) {}
  return s;
}
export function perkOpen(id, s) { if (id === 'none') return true; const m = MEDALS.find((x) => x.perk === id); return !!(m && (s || SAVE).medals[m.id]); }
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

// Saved progress (localStorage `koalaClimbSave`) and the app-wide screen
// state. Validated on load; the first version's per-tab bests
// (sessionStorage `koalaClimbBest2_easy|hard`, `koalaClimbMuted`) carry over once.
import { DIFF, CRITTERS, FURS, HATS, UPGRADES } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'koalaClimbSave';
function fresh() {
  return {
    best: { easy: 0, hard: 0 }, leaves: 0, runs: 0, totalM: 0, diff: 'easy',
    met: {}, furs: { grey: true }, hats: { none: true }, fur: 'grey', hat: 'none', up: {},
    music: 0.5, sfx: 0.85, reduced: false, muted: false, hintsSeen: {},
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
function store(kind) { try { return window[kind]; } catch (e) { return null; } }
const pickIds = (obj, list) => { const o = {}; if (obj && typeof obj === 'object') for (const x of list) if (obj[x.id]) o[x.id] = true; return o; };
export function load() {
  const s = fresh();
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    const v = JSON.parse((ls && ls.getItem(KEY)) || 'null');
    if (v && typeof v === 'object') {
      for (const d of Object.keys(DIFF)) s.best[d] = int(v.best && v.best[d], 0, 1e6);
      s.leaves = int(v.leaves, 0, 1e7); s.runs = int(v.runs, 0, 1e7); s.totalM = int(v.totalM, 0, 1e9);
      if (DIFF[v.diff]) s.diff = v.diff;
      s.met = pickIds(v.met, CRITTERS);
      s.furs = Object.assign({ grey: true }, pickIds(v.furs, FURS));
      s.hats = Object.assign({ none: true }, pickIds(v.hats, HATS));
      s.up = pickIds(v.up, UPGRADES);
      if (s.furs[v.fur]) s.fur = v.fur;
      if (s.hats[v.hat]) s.hat = v.hat;
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
    } else if (ss) {
      // the first version kept a best height per tab
      s.best.easy = int(ss.getItem('koalaClimbBest2_easy'), 0, 1e6);
      s.best.hard = int(ss.getItem('koalaClimbBest2_hard'), 0, 1e6);
      s.muted = ss.getItem('koalaClimbMuted') === '1';
    }
  } catch (e) {}
  return s;
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

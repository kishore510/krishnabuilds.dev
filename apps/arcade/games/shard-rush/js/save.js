// Saved progress (localStorage `shardRushSave`) and the app-wide screen
// state. Validated on load; the first version's per-tab best and mute
// (sessionStorage `shardRushBest`, `shardRushMuted`) carry over once.
import { WINDOWS, GLINTS } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'shardRushSave';
function fresh() {
  return {
    lit: {},          // window id -> 1 lit, 2 radiant
    best: {},         // window id -> most moves left
    glints: GLINTS.start, rushBest: 0, rushPlays: 0, plays: 0,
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
      for (const w of WINDOWS) {
        if (v.lit && v.lit[w.id]) s.lit[w.id] = int(v.lit[w.id], 1, 2);
        if (v.best && v.best[w.id] != null) s.best[w.id] = int(v.best[w.id], 0, w.moves);
      }
      s.glints = int(v.glints, 0, 1e7); s.rushBest = int(v.rushBest, 0, 1e9);
      s.rushPlays = int(v.rushPlays, 0, 1e7); s.plays = int(v.plays, 0, 1e7);
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
    } else if (ss) {
      // the first version kept a best score per tab: it becomes the Rush best
      s.rushBest = int(ss.getItem('shardRushBest'), 0, 1e9);
      s.muted = ss.getItem('shardRushMuted') === '1';
    }
  } catch (e) {}
  return s;
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }
// windows open in order: light one to open the next
export const isOpen = (k) => k === 0 || !!SAVE.lit[WINDOWS[k - 1].id];
export const litCount = () => WINDOWS.filter((w) => SAVE.lit[w.id]).length;
export const radiantCount = () => WINDOWS.filter((w) => SAVE.lit[w.id] === 2).length;

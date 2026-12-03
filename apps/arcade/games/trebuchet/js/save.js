// Saved progress (localStorage `trebuchetSave`) and the app-wide screen state.
import { SIEGES, WORKS, LAST_STAND } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'trebuchetSave';
function fresh() {
  return {
    seals: {},          // siege id -> [held, oath1, oath2]
    standBest: 0,       // Last Stand: most turns held
    sieges: 0,          // sieges played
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
      if (v.seals && typeof v.seals === 'object') for (const d of SIEGES) { const a = v.seals[d.id]; if (Array.isArray(a)) s.seals[d.id] = [0, 1, 2].map((i) => !!a[i]); }
      s.standBest = int(v.standBest, 0, 9999); s.sieges = int(v.sieges, 0, 1e7);
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
    } else if (ss) {
      // the first version only kept a mute switch worth carrying over
      s.muted = ss.getItem('trebuchetMuted') === '1';
    }
  } catch (e) {}
  return s;
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

export function totalSeals(s) { s = s || SAVE; return Object.values(s.seals).reduce((n, a) => n + a.filter(Boolean).length, 0); }
export function worksOpen(s) { const n = totalSeals(s); return Object.fromEntries(WORKS.filter((w) => w.seals <= n).map((w) => [w.id, true])); }
export function held(id, s) { const a = (s || SAVE).seals[id]; return !!(a && a[0]); }
export function siegeOpen(i, s) { return i === 0 || held(SIEGES[i - 1].id, s); }
export function standOpen(s) { return held(LAST_STAND.opensAfter, s); }
// keep the best of each seal, so a replay can only add
export function recordSeals(id, got) {
  const a = SAVE.seals[id] || [false, false, false];
  const fresh = got.map((g, i) => g && !a[i]);
  SAVE.seals[id] = a.map((v, i) => v || !!got[i]);
  persist();
  return fresh;
}

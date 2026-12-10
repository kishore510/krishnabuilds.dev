// Saved progress (localStorage `hoopsSave`) and the app-wide screen state.
// Validated on load. The first version kept only a per-tab best for a
// different scoring (sessionStorage `hoopsBest`), so only its mute setting
// (`hoopsMuted`) carries over.
import { COURTS, STICKERS } from './data.js';

export const app = { screen: 'title', paused: false, ci: 0 };

const KEY = 'hoopsSave';
function fresh() {
  return {
    best: {}, open: 1, stickers: {}, games: 0, shots: 0, makes: 0, bestStreak: 0, ci: 0,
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
      for (const c of COURTS) { const b = int(v.best && v.best[c.id], 0, 1e6); if (b) s.best[c.id] = b; }
      s.open = int(v.open, 1, COURTS.length);
      for (const st of STICKERS) if (v.stickers && v.stickers[st.id]) s.stickers[st.id] = true;
      s.games = int(v.games, 0, 1e7); s.shots = int(v.shots, 0, 1e8); s.makes = int(v.makes, 0, 1e8);
      s.bestStreak = int(v.bestStreak, 0, 1e5);
      s.ci = int(v.ci, 0, s.open - 1);
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
    } else if (ss) {
      s.muted = ss.getItem('hoopsMuted') === '1';
    }
  } catch (e) {}
  return s;
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

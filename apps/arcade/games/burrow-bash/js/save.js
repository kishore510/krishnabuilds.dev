// Saved progress (localStorage `burrowBashSave`) and the app-wide screen
// state. Validated on load by `sanitize` (pure, tested). The first version
// kept only a per-tab best per difficulty for a different game, so only its
// mute setting (sessionStorage `burrowBashMuted`) carries over.
import { MALLETS, ORNAMENTS } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'burrowBashSave';
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const vol = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
export function sanitize(v, oldMuted) {
  const s = {
    best: 0, turnips: 0, banked: 0, rounds: 0, bonks: 0, bestCombo: 0, gilts: 0,
    mallet: 'mallet', owned: { mallet: true }, placed: {},
    music: 0.5, sfx: 0.85, reduced: false, muted: oldMuted === '1', hintsSeen: {},
  };
  if (!v || typeof v !== 'object') return s;
  s.best = int(v.best, 0, 1e7); s.turnips = int(v.turnips, 0, 1e7); s.banked = int(v.banked, 0, 1e8);
  s.rounds = int(v.rounds, 0, 1e7); s.bonks = int(v.bonks, 0, 1e9); s.bestCombo = int(v.bestCombo, 0, 1e5); s.gilts = int(v.gilts, 0, 1e7);
  for (const m of MALLETS) if (v.owned && v.owned[m.id]) s.owned[m.id] = true;
  for (const o of ORNAMENTS) if (v.placed && v.placed[o.id]) s.placed[o.id] = true;
  if (s.owned[v.mallet]) s.mallet = v.mallet;
  s.music = vol(v.music, s.music); s.sfx = vol(v.sfx, s.sfx);
  s.reduced = !!v.reduced; s.muted = !!v.muted;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
  return s;
}
function store(kind) { try { return globalThis.window ? window[kind] : null; } catch (e) { return null; } }
export function load() {
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    return sanitize(JSON.parse((ls && ls.getItem(KEY)) || 'null'), ss && ss.getItem('burrowBashMuted'));
  } catch (e) { return sanitize(null); }
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

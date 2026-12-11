// Saved progress (localStorage `globeQuizSave`) and the app-wide screen
// state. Validated on load by `sanitize`. The old game kept only per-tab
// bests out of 15 (sessionStorage, gone with the tab) and a per-tab mute;
// the mute carries over once.
import { BY_CODE } from './countries.js';
import { DECK_ORDER, fullMask } from './rules.js';

export const app = { screen: 'title' };
const KEY = 'globeQuizSave';
const blankBest = () => ({ score: 0, stops: 0, km: 0, streak: 0 });

export function fresh() {
  return { stamps: {}, best: Object.fromEntries(DECK_ORDER.map((d) => [d, blankBest()])), flights: 0, km: 0, music: 0.5, sfx: 0.85, reduced: false, muted: false, howto: false, hintsSeen: {}, tourOpen: false };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
export function sanitize(v) {
  const s = fresh();
  if (!v || typeof v !== 'object') return s;
  if (v.stamps && typeof v.stamps === 'object') {
    for (const k of Object.keys(v.stamps)) {
      const c = BY_CODE[k], m = Math.floor(+v.stamps[k]);
      if (c && Number.isFinite(m) && m > 0 && (m & ~fullMask(c)) === 0) s.stamps[k] = m;
    }
  }
  if (v.best && typeof v.best === 'object') {
    for (const d of DECK_ORDER) {
      const b = v.best[d];
      if (b && typeof b === 'object') s.best[d] = { score: int(b.score, 0, 1e8), stops: int(b.stops, 0, 1e5), km: int(b.km, 0, 1e9), streak: int(b.streak, 0, 1e5) };
    }
  }
  s.flights = int(v.flights, 0, 1e7); s.km = int(v.km, 0, 1e10);
  if (Number.isFinite(+v.music)) s.music = Math.max(0, Math.min(1, +v.music));
  if (Number.isFinite(+v.sfx)) s.sfx = Math.max(0, Math.min(1, +v.sfx));
  s.reduced = !!v.reduced; s.muted = !!v.muted; s.howto = !!v.howto; s.tourOpen = !!v.tourOpen;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') for (const k of Object.keys(v.hintsSeen).slice(0, 40)) s.hintsSeen[k] = true;
  return s;
}
// The old game's per-tab mute ('1' or '0'), as the first save.
export function migrate(oldMuted) { const s = fresh(); s.muted = oldMuted === '1'; return s; }

function store(kind) { try { return typeof window !== 'undefined' ? window[kind] : null; } catch (e) { return null; } }
export function load() {
  const ls = store('localStorage'), ss = store('sessionStorage');
  try {
    const raw = ls && ls.getItem(KEY);
    if (raw) return sanitize(JSON.parse(raw));
    return migrate(ss && ss.getItem('globeQuizMuted'));
  } catch (e) { return fresh(); }
}
export let SAVE = fresh();
export function init() { SAVE = load(); return SAVE; }
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

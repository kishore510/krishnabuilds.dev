// Saved progress (localStorage `gardenSnakeSave`) and the app-wide screen
// state. Validated on load by `sanitize` (pure, tested). The first version
// kept only a per-tab best per difficulty for a different game, so only its
// mute setting (sessionStorage `gardenSnakeMuted`) carries over.
import { BUGS, PLANT, plantsOpen } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'gardenSnakeSave';
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const vol = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
// how many kinds of butterfly (not the moth) you have raised: it opens plants
export const kindsRaised = (s) => Object.keys(s.raised).filter((k) => !BUGS[k].moth).length;
export function sanitize(v, oldMuted) {
  const s = {
    best: 0, lives: 0, pupae: 0, leaves: 0, raised: {}, egg: 'nettle', recent: [],
    music: 0.5, sfx: 0.85, reduced: false, muted: oldMuted === '1', hintsSeen: {},
  };
  if (!v || typeof v !== 'object') return s;
  s.best = int(v.best, 0, 1e7); s.lives = int(v.lives, 0, 1e7); s.pupae = int(v.pupae, 0, 1e7); s.leaves = int(v.leaves, 0, 1e9);
  if (v.raised && typeof v.raised === 'object') for (const k of Object.keys(BUGS)) {
    const r = v.raised[k]; if (!r || typeof r !== 'object') continue;
    const n = int(r.n, 0, 1e6); if (n > 0) s.raised[k] = { n, wings: int(r.wings, 1, 3) };
  }
  // the meadow's fliers: the last dozen raised
  if (Array.isArray(v.recent)) s.recent = v.recent.filter((k) => s.raised[k]).slice(-12);
  if (PLANT[v.egg] && plantsOpen(kindsRaised(s)).includes(v.egg)) s.egg = v.egg;
  s.music = vol(v.music, s.music); s.sfx = vol(v.sfx, s.sfx);
  s.reduced = !!v.reduced; if ('muted' in v) s.muted = !!v.muted;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
  return s;
}
// record a butterfly: returns what is new about it
export function raise(s, bug, wings) {
  const before = kindsRaised(s), had = s.raised[bug];
  s.raised[bug] = { n: (had ? had.n : 0) + 1, wings: Math.max(had ? had.wings : 0, wings) };
  s.recent = [...s.recent, bug].slice(-12); s.pupae++;
  const opened = plantsOpen(kindsRaised(s)).filter((p) => !plantsOpen(before).includes(p));
  return { first: !had, bigger: !!had && wings > had.wings, opened };
}
function store(kind) { try { return globalThis.window ? window[kind] : null; } catch (e) { return null; } }
export function load() {
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    return sanitize(JSON.parse((ls && ls.getItem(KEY)) || 'null'), ss && ss.getItem('gardenSnakeMuted'));
  } catch (e) { return sanitize(null); }
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

// Saved progress (localStorage `crateStackSave`) and the app-wide screen
// state. Validated on load by `sanitize` (pure, tested). The old version kept
// only a per-tab best per difficulty for a game that scored differently, so
// only its mute setting (sessionStorage `crateStackMuted`) carries over.
// Towers are kept as [x, cargo index] per crate (the plinth is implied) for
// the skyline on the title screen and the result card's picture.
import { CARGO, CARGO_IDS, SHAPE, PLINTH, W } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'crateStackSave';
const MAX_CRATES = 160, KEEP = 5;
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const vol = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);

function cleanTower(t) {
  if (!t || typeof t !== 'object' || !Array.isArray(t.c)) return null;
  const c = t.c.slice(0, MAX_CRATES).filter((p) => Array.isArray(p) && CARGO_IDS[p[1]]).map((p) => [int(p[0], 0, W), int(p[1], 0, CARGO_IDS.length - 1)]);
  if (!c.length) return null;
  return { n: Math.max(c.length, int(t.n, 0, 1e5)), score: int(t.score, 0, 1e8), c };
}
export function packTower(r) { const cs = r.toppled || r.crates; return { n: cs.length - 1, score: r.score, c: cs.slice(1, MAX_CRATES + 1).map((c) => [Math.round(c.x), CARGO_IDS.indexOf(c.k)]) }; }
export function unpackTower(t) {
  let y = PLINTH.h; const out = [];
  for (const [x, i] of t.c) { const k = CARGO_IDS[i], C = CARGO[k]; out.push({ k, x, y, w: C.w, h: C.h }); y += C.h; }
  return out;
}

export function sanitize(v, oldMuted) {
  const s = {
    best: 0, bestN: 0, runs: 0, crates: 0, snugs: 0, shapes: {}, recent: [], bestTower: null,
    music: 0.5, sfx: 0.85, reduced: false, muted: oldMuted === '1', hintsSeen: {},
  };
  if (!v || typeof v !== 'object') return s;
  s.best = int(v.best, 0, 1e8); s.bestN = int(v.bestN, 0, 1e5); s.runs = int(v.runs, 0, 1e7); s.crates = int(v.crates, 0, 1e9); s.snugs = int(v.snugs, 0, 1e9);
  if (v.shapes && typeof v.shapes === 'object') for (const k of Object.keys(v.shapes)) if (SHAPE[k]) s.shapes[k] = true;
  if (Array.isArray(v.recent)) s.recent = v.recent.map(cleanTower).filter(Boolean).slice(-KEEP);
  s.bestTower = cleanTower(v.bestTower);
  s.music = vol(v.music, s.music); s.sfx = vol(v.sfx, s.sfx);
  s.reduced = !!v.reduced; if ('muted' in v) s.muted = !!v.muted;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
  return s;
}
// record a finished tower: returns what is new
export function record(s, r) {
  const t = packTower(r), prev = s.best, prevN = s.bestN;
  s.runs++; s.crates += t.n; s.snugs += r.stats.snugs;
  const shapes = r.shapes.filter((id) => !s.shapes[id]);
  shapes.forEach((id) => (s.shapes[id] = true));
  if (t.n > 0) s.recent = [...s.recent, t].slice(-KEEP);
  if (r.score > s.best) { s.best = r.score; if (t.n > 0) s.bestTower = t; }
  s.bestN = Math.max(s.bestN, t.n);
  return { prev, prevN, best: r.score > prev, tallest: t.n > prevN, shapes };
}
function store(kind) { try { return globalThis.window ? window[kind] : null; } catch (e) { return null; } }
export function load() {
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    return sanitize(JSON.parse((ls && ls.getItem(KEY)) || 'null'), ss && ss.getItem('crateStackMuted'));
  } catch (e) { return sanitize(null); }
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

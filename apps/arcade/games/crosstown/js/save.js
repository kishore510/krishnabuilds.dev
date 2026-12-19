// Saved progress (localStorage `crosstownSave`) and the app-wide screen
// state, validated on load by `sanitize`. The puzzle in play is saved after
// every letter, so closing the tab loses nothing. The old Word Search kept
// per-tab best times and mute in sessionStorage; the mute carries over once.
import { QUARTERS, QIDS, NB, OPEN_AFTER } from './data.js';

export const app = { screen: 'title', view: 'title' };
const KEY = 'crosstownSave';

export function fresh() {
  return {
    done: {}, // "quarter.n" -> { g gold streets, t streets, w each street 2 gold / 1 helped, lm landmark grade 0-3, sec best time }
    shifts: 0, shiftGold: 0, // night shifts finished, and their gold streets
    streets: 0, crossings: 0, // every street lit, and crossings, for the town's sign
    music: 0.5, sfx: 0.85, muted: false, reduced: false, easy: false,
    howto: false, hintsSeen: {},
    games: {}, // puzzles in play, by "quarter.n" or "shift" (each keeps its letters)
    last: '', // the one played last
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
export const nbKey = (qi, n) => QIDS[qi] + '.' + n;
export const gameKey = (g) => (g.kind === 'shift' ? 'shift' : nbKey(g.qi, g.n));
function cleanGame(g) {
  if (!g || typeof g !== 'object' || (g.kind !== 'nb' && g.kind !== 'shift')) return null;
  const qi = int(g.qi, 0, QUARTERS.length - 1);
  if (typeof g.fill !== 'string' || !/^[A-Z.#]{9,121}$/.test(g.fill)) return null;
  const m = g.mys && typeof g.mys === 'object' ? g.mys : {};
  return {
    kind: g.kind, qi, n: g.kind === 'nb' ? int(g.n, 0, NB - 1) : 0, seed: +g.seed >>> 0, fill: g.fill,
    help: Array.isArray(g.help) ? g.help.filter((x) => Number.isInteger(x) && x >= 0 && x < 40).slice(0, 40) : [],
    wrongs: int(g.wrongs, 0, 1e5), crossings: int(g.crossings, 0, 100),
    mys: { solved: !!m.solved, early: !!m.early, shown: int(m.shown, 0, 9), guesses: int(m.guesses, 0, 1e4) },
    sec: Math.max(0, Math.min(359999, +g.sec || 0)),
    cur: g.cur && typeof g.cur === 'object' ? { idx: int(g.cur.idx, 0, 120), dir: g.cur.dir === 'D' ? 'D' : 'A' } : null,
  };
}
export function sanitize(v) {
  const s = fresh();
  if (!v || typeof v !== 'object') return s;
  if (v.done && typeof v.done === 'object') for (let qi = 0; qi < QUARTERS.length; qi++) for (let n = 0; n < NB; n++) {
    const r = v.done[nbKey(qi, n)]; if (!r || typeof r !== 'object') continue;
    const t = int(r.t, 1, 40), w = typeof r.w === 'string' && /^[12]{1,40}$/.test(r.w) && r.w.length === t ? r.w : '2'.repeat(int(r.g, 0, t)).padEnd(t, '1');
    s.done[nbKey(qi, n)] = { g: int(r.g, 0, t), t, w, lm: int(r.lm, 0, 3), sec: Math.max(1, Math.min(359999, Math.round(+r.sec || 0))) };
  }
  s.shifts = int(v.shifts, 0, 1e7); s.shiftGold = int(v.shiftGold, 0, 1e8);
  s.streets = int(v.streets, 0, 1e8); s.crossings = int(v.crossings, 0, 1e8);
  if (Number.isFinite(+v.music)) s.music = Math.max(0, Math.min(1, +v.music));
  if (Number.isFinite(+v.sfx)) s.sfx = Math.max(0, Math.min(1, +v.sfx));
  s.muted = !!v.muted; s.reduced = !!v.reduced; s.easy = !!v.easy; s.howto = !!v.howto;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') for (const k of Object.keys(v.hintsSeen).slice(0, 20)) if (/^[a-z]+$/.test(k)) s.hintsSeen[k] = true;
  if (v.games && typeof v.games === 'object') for (const k of Object.keys(v.games).slice(0, 40)) {
    const g = cleanGame(v.games[k]); if (g && k === gameKey(g)) s.games[k] = g;
  }
  s.last = typeof v.last === 'string' && s.games[v.last] ? v.last : '';
  return s;
}
export function serialize(s) { return JSON.stringify(s); }
// The old game's per-tab mute ('1' or '0'), as the first save.
export function migrate(oldMuted) { const s = fresh(); s.muted = oldMuted === '1'; return s; }

function store(kind) { try { return typeof window !== 'undefined' ? window[kind] : null; } catch (e) { return null; } }
export function load() {
  const ls = store('localStorage'), ss = store('sessionStorage');
  try {
    const raw = ls && ls.getItem(KEY);
    if (raw) return sanitize(JSON.parse(raw));
    return migrate(ss && ss.getItem('wordsearchMuted'));
  } catch (e) { return fresh(); }
}
export let SAVE = fresh();
export function init() { SAVE = load(); return SAVE; }
export function persist() { try { localStorage.setItem(KEY, serialize(SAVE)); } catch (e) {} }

// ---------- the town ----------
export const isDone = (s, qi, n) => !!s.done[nbKey(qi, n)];
export const doneIn = (s, qi) => Array.from({ length: NB }, (_, n) => isDone(s, qi, n)).filter(Boolean).length;
export const quarterOpen = (s, qi) => qi === 0 || doneIn(s, qi - 1) >= OPEN_AFTER;
export const nbOpen = (s, qi, n) => quarterOpen(s, qi) && (n === 0 || isDone(s, qi, n - 1));
export const shiftOpen = (s) => doneIn(s, 0) >= NB;
export const litCount = (s) => Object.keys(s.done).length;
export const goldTotal = (s) => Object.values(s.done).reduce((t, r) => t + r.g, 0);
export const streetTotal = (s) => Object.values(s.done).reduce((t, r) => t + r.t, 0);
// The next neighbourhood to light: the first open one not yet lit, quarter by quarter.
export function nextNb(s) {
  for (let qi = 0; qi < QUARTERS.length; qi++) for (let n = 0; n < NB; n++) if (nbOpen(s, qi, n) && !isDone(s, qi, n)) return { qi, n };
  return null;
}
// A neighbourhood lit: keeps the best of each (gold streets, landmark, time).
export function recordNb(s, qi, n, g, t, w, lm, sec) {
  const k = nbKey(qi, n), r = s.done[k], first = !r;
  const best = !first && (g > r.g || lm > r.lm);
  if (!r) s.done[k] = { g, t, w, lm, sec: Math.max(1, Math.round(sec)) };
  else { if (g >= r.g) r.w = w; r.g = Math.max(r.g, g); r.t = t; r.lm = Math.max(r.lm, lm); r.sec = Math.min(r.sec, Math.max(1, Math.round(sec))); }
  s.streets += t;
  // the quarter this one opened, if it did (-1 if none)
  const opened = first && doneIn(s, qi) === OPEN_AFTER && qi + 1 < QUARTERS.length ? qi + 1 : -1;
  return { first, best, opened };
}
export function recordShift(s, g, t) { s.shifts++; s.shiftGold += g; s.streets += t; }

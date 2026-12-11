// Saved progress (localStorage `sudokuSave`) and the app-wide screen state,
// validated on load by `sanitize`. The grid in progress is saved after every
// move (bank puzzle, shuffle seed, digits, notes, clock), so closing the tab
// loses nothing. The old game kept only per-tab bests (sessionStorage, gone
// with the tab) and a per-tab mute; the mute carries over once.
import { BANK } from './bank.js';

export const app = { screen: 'title', view: 'title' };
const KEY = 'sudokuSave';
const G = [1, 2, 3, 4, 5];

export function fresh() {
  return {
    uses: Array(10).fill(0), // per technique (index 1-9): placements credited to it
    solved: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, best: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    next: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, // the next bank puzzle per grade
    clean: 0, bestClean: 0, played: 0, grade: 1, fresh: [],
    music: 0.5, sfx: 0.85, muted: false, reduced: false, colour: true, autoClear: true, flagWrong: false,
    howto: false, hintsSeen: {},
    game: null,
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
function cleanGame(g) {
  if (!g || typeof g !== 'object') return null;
  const grade = int(g.grade, 1, 5), idx = Math.floor(+g.idx);
  if (!(idx >= 0 && idx < BANK[grade].length)) return null;
  const tf = Math.floor(+g.tf); if (!(tf >= 0 && tf <= 4294967295)) return null;
  if (typeof g.board !== 'string' || !/^[0-9]{81}$/.test(g.board)) return null;
  const notes = Array.isArray(g.notes) && g.notes.length === 81 ? g.notes.map((m) => int(m, 0, 1023) & 0x3fe) : Array(81).fill(0);
  const credits = Array(10).fill(0);
  if (Array.isArray(g.credits)) for (let t = 1; t <= 9; t++) credits[t] = int(g.credits[t], 0, 81);
  return {
    grade, idx, tf, board: g.board, notes, credits,
    sec: Math.max(0, Math.min(359999, +g.sec || 0)), mistakes: int(g.mistakes, 0, 1e5), hints: int(g.hints, 0, 1e5), hunches: int(g.hunches, 0, 81),
  };
}
export function sanitize(v) {
  const s = fresh();
  if (!v || typeof v !== 'object') return s;
  if (Array.isArray(v.uses)) for (let t = 1; t <= 9; t++) s.uses[t] = int(v.uses[t], 0, 1e7);
  for (const k of G) {
    if (v.solved) s.solved[k] = int(v.solved[k], 0, 1e7);
    if (v.best) s.best[k] = int(v.best[k], 0, 359999);
    if (v.next) s.next[k] = int(v.next[k], 0, 1e7);
  }
  s.clean = int(v.clean, 0, 1e6); s.bestClean = Math.max(s.clean, int(v.bestClean, 0, 1e6)); s.played = int(v.played, 0, 1e7);
  s.grade = int(v.grade, 1, 5);
  if (Array.isArray(v.fresh)) s.fresh = [...new Set(v.fresh.map((t) => int(t, 0, 9)).filter((t) => t >= 1 && s.uses[t] > 0))];
  if (Number.isFinite(+v.music)) s.music = Math.max(0, Math.min(1, +v.music));
  if (Number.isFinite(+v.sfx)) s.sfx = Math.max(0, Math.min(1, +v.sfx));
  s.muted = !!v.muted; s.reduced = !!v.reduced; s.howto = !!v.howto;
  if (v.colour === false) s.colour = false;
  if (v.autoClear === false) s.autoClear = false;
  s.flagWrong = !!v.flagWrong;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') for (const k of Object.keys(v.hintsSeen).slice(0, 40)) s.hintsSeen[k] = true;
  s.game = cleanGame(v.game);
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
    return migrate(ss && ss.getItem('sudokuMuted'));
  } catch (e) { return fresh(); }
}
export let SAVE = fresh();
export function init() { SAVE = load(); return SAVE; }
export function persist() { try { localStorage.setItem(KEY, serialize(SAVE)); } catch (e) {} }

// A grade is open from the start (I) or after OPEN_AFTER solves of the one before.
export function isOpen(s, grade, openAfter = 2) { return grade === 1 || s.solved[grade - 1] >= openAfter; }

// Saved progress (localStorage `wordCircleSave`) and the app-wide screen
// state. Validated on load. The old game kept only per-tab best times
// (sessionStorage `wordcircle_best_*`), which measured a different game, so
// only its mute setting (`wordcircleMuted`) carries over.
import { ECON, TILESETS } from './data.js';

export const app = { screen: 'title', paused: false, mode: 'road' };

const KEY = 'wordCircleSave';
function fresh() {
  return {
    seed: (Math.random() * 1e9) | 0, n: 0, cursor: {}, cur: null, // the road: next circle, roots used, circle in play
    ink: ECON.start, jar: 0, book: '', rare: '', // Word Book: every word found, rare ones apart
    daily: { date: '', done: false, streak: 0, last: '', best: 0, cur: null, played: 0 },
    tiles: 'cream', solved: 0, words: 0, bonus: 0, hints: 0,
    music: 0.5, sfx: 0.85, reduced: false, muted: false, hintsSeen: {},
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const words = (v) => (typeof v === 'string' ? v.split(' ').filter((w) => /^[a-z]{3,7}$/.test(w)).join(' ') : '');
const date = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '');
function play(v) {
  if (!v || typeof v !== 'object' || typeof v.root !== 'string' || !/^[a-z]{4,7}$/.test(v.root)) return null;
  const list = (a) => (Array.isArray(a) ? a.filter((w) => typeof w === 'string' && /^[a-z]{3,7}$/.test(w)).slice(0, 200) : []);
  const shown = {};
  if (v.shown && typeof v.shown === 'object') for (const w of Object.keys(v.shown).slice(0, 20)) if (/^[a-z]{3,7}$/.test(w) && Array.isArray(v.shown[w])) shown[w] = v.shown[w].map((i) => int(i, 0, 6));
  return { root: v.root, found: list(v.found), bonus: list(v.bonus), shown, hints: int(v.hints, 0, 999), lenses: int(v.lenses, 0, 999), n: int(v.n, 0, 1e6) };
}
function store(kind) { try { return window[kind]; } catch (e) { return null; } }
export function load() {
  const s = fresh();
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    const v = JSON.parse((ls && ls.getItem(KEY)) || 'null');
    if (v && typeof v === 'object') {
      s.seed = int(v.seed, 0, 2e9); s.n = int(v.n, 0, 1e6);
      if (v.cursor && typeof v.cursor === 'object') for (const L of [4, 5, 6, 7]) if (v.cursor[L]) s.cursor[L] = int(v.cursor[L], 0, 1e7);
      s.cur = play(v.cur);
      s.ink = int(v.ink, 0, 1e6); s.jar = int(v.jar, 0, ECON.jar - 1);
      s.book = words(v.book); s.rare = words(v.rare);
      const d = v.daily || {};
      s.daily = { date: date(d.date), done: !!d.done, streak: int(d.streak, 0, 1e5), last: date(d.last), best: int(d.best, 0, 1e5), cur: play(d.cur), played: int(d.played, 0, 1e6) };
      if (TILESETS.some((t) => t.id === v.tiles)) s.tiles = v.tiles;
      s.solved = int(v.solved, 0, 1e7); s.words = int(v.words, 0, 1e8); s.bonus = int(v.bonus, 0, 1e8); s.hints = int(v.hints, 0, 1e7);
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
    } else if (ss) {
      s.muted = ss.getItem('wordcircleMuted') === '1';
    }
  } catch (e) {}
  return s;
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

// The Word Book, as sets (kept in step with SAVE.book / SAVE.rare).
export const BOOK = new Set(SAVE.book ? SAVE.book.split(' ') : []);
export const RARE = new Set(SAVE.rare ? SAVE.rare.split(' ') : []);
export function addToBook(w, rare) {
  if (BOOK.has(w)) return false;
  BOOK.add(w); SAVE.book = SAVE.book ? SAVE.book + ' ' + w : w;
  if (rare) { RARE.add(w); SAVE.rare = SAVE.rare ? SAVE.rare + ' ' + w : w; }
  return true;
}
export function today(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
export function yesterday(d = new Date()) { const y = new Date(d); y.setDate(y.getDate() - 1); return today(y); }

// Saved progress (localStorage `solitaireSave`) and the app-wide screen
// state. Validated on load by `sanitize`. The deal in progress is saved
// after every move as its seed and move list, so closing the tab loses
// nothing. The old game kept only per-tab bests (sessionStorage, gone
// with the tab) and a per-tab mute; the mute carries over once.
import { parse } from './rules.js';
import { TABLES, BACKS } from './feats.js';

export const app = { screen: 'title', view: 'title' };
const KEY = 'solitaireSave';

export function fresh() {
  return {
    painted: Array(52).fill(false), unseen: [],
    wins: 0, wins3: 0, daily: 0, dailyWon: [], streak: 0, bestStreak: 0, played: 0,
    best: { 1: { sec: 0, moves: 0 }, 3: { sec: 0, moves: 0 } },
    draw: 1, table: 'studio', back: 'lattice',
    music: 0.5, sfx: 0.85, muted: false, reduced: false, howto: false, hintsSeen: {},
    game: null,
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const DATE = /^\d{4}-\d{2}-\d{2}$/;
function cleanGame(g) {
  if (!g || typeof g !== 'object') return null;
  const seed = Math.floor(+g.seed);
  if (!Number.isFinite(seed) || seed < 0 || seed > 4294967295) return null;
  if (!Array.isArray(g.log) || g.log.length > 3000 || !g.log.every((m) => typeof m === 'string' && parse(m))) return null;
  return {
    seed, draw: g.draw === 3 ? 3 : 1, par: int(g.par, 0, 999), daily: typeof g.daily === 'string' && DATE.test(g.daily) ? g.daily : null,
    log: g.log.slice(), sec: Math.max(0, Math.min(36000, +g.sec || 0)), undos: int(g.undos, 0, 1e6), hints: int(g.hints, 0, 1e6), auto: !!g.auto,
  };
}
export function sanitize(v) {
  const s = fresh();
  if (!v || typeof v !== 'object') return s;
  if (typeof v.painted === 'string' && /^[01]{52}$/.test(v.painted)) s.painted = [...v.painted].map((ch) => ch === '1');
  if (Array.isArray(v.unseen)) s.unseen = [...new Set(v.unseen.map((c) => Math.floor(+c)).filter((c) => c >= 0 && c < 52 && s.painted[c]))];
  s.wins = int(v.wins, 0, 1e7); s.wins3 = int(v.wins3, 0, s.wins); s.daily = int(v.daily, 0, s.wins);
  if (Array.isArray(v.dailyWon)) s.dailyWon = v.dailyWon.filter((d) => typeof d === 'string' && DATE.test(d)).slice(-60);
  s.streak = int(v.streak, 0, 1e6); s.bestStreak = Math.max(s.streak, int(v.bestStreak, 0, 1e6)); s.played = int(v.played, 0, 1e7);
  if (v.best && typeof v.best === 'object') for (const d of [1, 3]) { const b = v.best[d]; if (b && typeof b === 'object') s.best[d] = { sec: int(b.sec, 0, 36000), moves: int(b.moves, 0, 3000) }; }
  s.draw = v.draw === 3 ? 3 : 1;
  if (TABLES.some((t) => t.id === v.table)) s.table = v.table;
  if (BACKS.some((b) => b.id === v.back)) s.back = v.back;
  if (Number.isFinite(+v.music)) s.music = Math.max(0, Math.min(1, +v.music));
  if (Number.isFinite(+v.sfx)) s.sfx = Math.max(0, Math.min(1, +v.sfx));
  s.muted = !!v.muted; s.reduced = !!v.reduced; s.howto = !!v.howto;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') for (const k of Object.keys(v.hintsSeen).slice(0, 40)) s.hintsSeen[k] = true;
  s.game = cleanGame(v.game);
  return s;
}
export function serialize(s) { return JSON.stringify({ ...s, painted: s.painted.map((p) => (p ? '1' : '0')).join('') }); }
// The old game's per-tab mute ('1' or '0'), as the first save.
export function migrate(oldMuted) { const s = fresh(); s.muted = oldMuted === '1'; return s; }

function store(kind) { try { return typeof window !== 'undefined' ? window[kind] : null; } catch (e) { return null; } }
export function load() {
  const ls = store('localStorage'), ss = store('sessionStorage');
  try {
    const raw = ls && ls.getItem(KEY);
    if (raw) return sanitize(JSON.parse(raw));
    return migrate(ss && ss.getItem('solitaireMuted'));
  } catch (e) { return fresh(); }
}
export let SAVE = fresh();
export function init() { SAVE = load(); return SAVE; }
export function persist() { try { localStorage.setItem(KEY, serialize(SAVE)); } catch (e) {} }
export function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

// Saved progress (localStorage `slideSave`) and the app-wide screen state,
// validated on load by `sanitize`. The slide in play is saved after every
// move (plate, bank scramble, tiles, moves, clock), so closing the tab loses
// nothing. The old game kept per-tab bests and mute in sessionStorage; the
// mute carries over once.
import { PLATES, plateById } from './data.js';
import { BANK } from './bank.js';

export const app = { screen: 'title', view: 'title' };
const KEY = 'slideSave';

export function fresh() {
  return {
    plates: {}, // id -> { focus 1-3, best moves, best sec, solves }
    seen: {}, // show ids already watched to the end
    next: { 3: 0, 4: 0, 5: 0 }, // walk through each size's bank
    played: 0, room: 0,
    music: 0.5, sfx: 0.85, muted: false, reduced: false, numbers: false,
    howto: false, hintsSeen: {},
    game: null,
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
function cleanGame(g) {
  if (!g || typeof g !== 'object') return null;
  const n = int(g.n, 3, 5);
  if (g.plate !== 'room' && !plateById(g.plate)) return null;
  if (g.plate !== 'room' && plateById(g.plate).size !== n) return null;
  if (g.plate === 'room' && !plateById(g.art)) return null;
  const idx = Math.floor(+g.idx); if (!(idx >= 0 && idx < BANK[n].length)) return null;
  if (!Array.isArray(g.board) || g.board.length !== n * n) return null;
  const b = g.board.map((v) => int(v, 0, n * n - 1));
  if (new Set(b).size !== n * n) return null;
  return {
    plate: g.plate, art: g.plate === 'room' ? g.art : g.plate, n, idx, board: b,
    moves: int(g.moves, 0, 1e6), sec: Math.max(0, Math.min(359999, +g.sec || 0)), hinted: !!g.hinted, peeks: int(g.peeks, 0, 1e5),
  };
}
export function sanitize(v) {
  const s = fresh();
  if (!v || typeof v !== 'object') return s;
  if (v.plates && typeof v.plates === 'object') for (const p of PLATES) {
    const r = v.plates[p.id]; if (!r || typeof r !== 'object') continue;
    const focus = int(r.focus, 0, 3); if (!focus) continue;
    s.plates[p.id] = { focus, best: int(r.best, 1, 1e6), sec: Math.max(0, Math.min(359999, +r.sec || 0)), solves: int(r.solves, 1, 1e6) };
  }
  if (v.seen && typeof v.seen === 'object') for (const k of Object.keys(v.seen).slice(0, 10)) if (/^[a-z]+$/.test(k)) s.seen[k] = true;
  for (const n of [3, 4, 5]) if (v.next) s.next[n] = int(v.next[n], 0, 1e7);
  s.played = int(v.played, 0, 1e7); s.room = int(v.room, 0, 1e7);
  if (Number.isFinite(+v.music)) s.music = Math.max(0, Math.min(1, +v.music));
  if (Number.isFinite(+v.sfx)) s.sfx = Math.max(0, Math.min(1, +v.sfx));
  s.muted = !!v.muted; s.reduced = !!v.reduced; s.numbers = !!v.numbers; s.howto = !!v.howto;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') for (const k of Object.keys(v.hintsSeen).slice(0, 20)) s.hintsSeen[k] = true;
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
    return migrate(ss && ss.getItem('slideMuted'));
  } catch (e) { return fresh(); }
}
export let SAVE = fresh();
export function init() { SAVE = load(); return SAVE; }
export function persist() { try { localStorage.setItem(KEY, serialize(SAVE)); } catch (e) {} }

// The programme opens in order: a slide opens once the one before it is projected.
export function isOpen(s, i) { return i === 0 || !!s.plates[PLATES[i - 1].id]; }
export function nextPlate(s) { const i = PLATES.findIndex((p) => !s.plates[p.id]); return i < 0 ? -1 : i; }
export const showDone = (s, si) => PLATES.filter((p) => p.show === si).every((p) => s.plates[p.id]);
// Record a solve; returns { focus, prev, best } (prev is the old focus, 0 if new).
export function record(s, plateId, focus, moves, sec) {
  const r = s.plates[plateId], prev = r ? r.focus : 0;
  if (!r) s.plates[plateId] = { focus, best: moves, sec, solves: 1 };
  else { r.focus = Math.max(r.focus, focus); r.best = Math.min(r.best, moves); r.sec = r.sec ? Math.min(r.sec, sec) : sec; r.solves++; }
  return { focus, prev, best: !r || moves < r.best };
}

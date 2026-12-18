// Saved progress (localStorage `cometWatchSave`) and the app-wide screen
// state, validated on load by `sanitize`. The sky in play is saved after
// every move, so closing the tab loses nothing. The old game kept per-tab
// best times and mute in sessionStorage; the mute carries over once.
import { FIELDS, FREE } from './sky.js';

export const app = { screen: 'title', view: 'title' };
const KEY = 'cometWatchSave';
const CAT_MAX = 500;

export function fresh() {
  return {
    nights: {}, // night number -> { sec, clean, field }: tonight's skies cleared on their own night
    tries: {}, // night number -> skies lost that night (a clean watch needs the first try)
    free: {}, // field id -> { best, clears, clean }
    cat: [], // the great comets found, oldest first: { s seed, d night (0 free watch), f field }
    bestStreak: 0, played: 0,
    music: 0.5, sfx: 0.85, muted: false, reduced: false, mode: 1,
    howto: false, hintsSeen: {},
    game: null,
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const dayOk = (k) => /^\d{1,6}$/.test(k) && +k >= 1;
function cleanGame(g) {
  if (!g || typeof g !== 'object') return null;
  if (!FIELDS[g.field] || (g.kind !== 'night' && g.kind !== 'free')) return null;
  if (typeof g.st !== 'string' || !/^[0-3]{80,200}$/.test(g.st)) return null;
  return { kind: g.kind, day: g.kind === 'night' ? int(g.day, 1, 999999) : 0, field: g.field, seed: (+g.seed >>> 0), st: g.st, cracks: int(g.cracks, 0, 3), hints: int(g.hints, 0, 1e4), sec: Math.max(0, Math.min(359999, +g.sec || 0)) };
}
export function sanitize(v) {
  const s = fresh();
  if (!v || typeof v !== 'object') return s;
  if (v.nights && typeof v.nights === 'object') for (const k of Object.keys(v.nights)) {
    const r = v.nights[k]; if (!dayOk(k) || !r || typeof r !== 'object') continue;
    s.nights[+k] = { sec: Math.max(1, Math.min(359999, Math.round(+r.sec || 0))), clean: !!r.clean, field: FIELDS[r.field] ? r.field : 'deep' };
  }
  if (v.tries && typeof v.tries === 'object') for (const k of Object.keys(v.tries)) if (dayOk(k) && int(v.tries[k], 0, 1e4)) s.tries[+k] = int(v.tries[k], 0, 1e4);
  if (v.free && typeof v.free === 'object') for (const f of FREE) {
    const r = v.free[f]; if (!r || typeof r !== 'object' || !int(r.clears, 0, 1e7)) continue;
    s.free[f] = { best: Math.max(1, Math.min(359999, Math.round(+r.best || 0))), clears: int(r.clears, 0, 1e7), clean: int(r.clean, 0, 1e7) };
  }
  if (Array.isArray(v.cat)) for (const e of v.cat.slice(-CAT_MAX)) {
    if (!e || typeof e !== 'object' || !FIELDS[e.f] || !Number.isFinite(+e.s)) continue;
    s.cat.push({ s: +e.s >>> 0, d: int(e.d, 0, 999999), f: e.f });
  }
  s.bestStreak = int(v.bestStreak, 0, 1e6); s.played = int(v.played, 0, 1e7);
  if (Number.isFinite(+v.music)) s.music = Math.max(0, Math.min(1, +v.music));
  if (Number.isFinite(+v.sfx)) s.sfx = Math.max(0, Math.min(1, +v.sfx));
  s.muted = !!v.muted; s.reduced = !!v.reduced; s.howto = !!v.howto;
  s.mode = v.mode === 2 ? 2 : 1;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') for (const k of Object.keys(v.hintsSeen).slice(0, 20)) if (/^[a-z]+$/.test(k)) s.hintsSeen[k] = true;
  s.game = cleanGame(v.game);
  s.bestStreak = Math.max(s.bestStreak, longestStreak(s));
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
    return migrate(ss && ss.getItem('cometwatchMuted'));
  } catch (e) { return fresh(); }
}
export let SAVE = fresh();
export function init() { SAVE = load(); return SAVE; }
export function persist() { try { localStorage.setItem(KEY, serialize(SAVE)); } catch (e) {} }

// ---------- nights and streaks ----------
export const watched = (s, day) => !!s.nights[day];
// Nights watched in a row, up to tonight. Tonight not yet watched doesn't
// break it: the streak counts back from last night.
export function streak(s, today) {
  let d = watched(s, today) ? today : today - 1, n = 0;
  while (watched(s, d)) { n++; d--; }
  return n;
}
export function longestStreak(s) {
  const days = Object.keys(s.nights).map(Number).sort((a, b) => a - b);
  let best = 0, run = 0, prev = -9;
  for (const d of days) { run = d === prev + 1 ? run + 1 : 1; prev = d; best = Math.max(best, run); }
  return best;
}
export const cleanNights = (s) => Object.values(s.nights).filter((r) => r.clean).length;
export const nightCount = (s) => Object.keys(s.nights).length;

// ---------- recording ----------
// Tonight's sky cleared. Clean: first try, no cracks, no hints.
export function recordNight(s, day, sec, cracks, hints, field) {
  if (s.nights[day]) return { first: false, clean: s.nights[day].clean, streak: streak(s, day) };
  const clean = !cracks && !hints && !s.tries[day];
  s.nights[day] = { sec, clean, field };
  const st = streak(s, day);
  const newBest = st > s.bestStreak; s.bestStreak = Math.max(s.bestStreak, st);
  return { first: true, clean, streak: st, newBest };
}
export function recordLoss(s, day) { if (day && !s.nights[day]) s.tries[day] = (s.tries[day] || 0) + 1; }
export function recordFree(s, field, sec, cracks, hints) {
  const clean = !cracks && !hints, r = s.free[field];
  if (!r) { s.free[field] = { best: sec, clears: 1, clean: clean ? 1 : 0 }; return { first: true, best: true, clean }; }
  const best = sec < r.best; r.best = Math.min(r.best, sec); r.clears++; if (clean) r.clean++;
  return { first: false, best, clean };
}
// The great comet of a cleared sky joins the catalogue (once per sky).
export function addComet(s, seed, day, field) {
  if (s.cat.some((e) => e.s === seed && e.d === day)) return false;
  s.cat.push({ s: seed >>> 0, d: day || 0, f: field });
  if (s.cat.length > CAT_MAX) s.cat.splice(0, s.cat.length - CAT_MAX);
  return true;
}

// Saved progress (localStorage `willowSave`) and the app-wide screen state.
// Validated on load. Willow is new, so there is nothing older to carry over.
import { FIXTURES, STAMPS } from './data.js';

export const app = { screen: 'title', paused: false, fi: 0, daily: false };

const KEY = 'willowSave';
function fresh() {
  return {
    open: 1, fi: 0, results: {}, stamps: {}, book: [],
    daily: { date: '', done: false, won: false }, superWins: 0,
    totals: { matches: 0, wins: 0, runs: 0, fours: 0, sixes: 0, balls: 0 },
    music: 0.5, sfx: 0.85, reduced: false, muted: false, hintsSeen: {},
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
export function load() {
  const s = fresh();
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!v || typeof v !== 'object') return s;
    s.open = int(v.open, 1, FIXTURES.length);
    s.fi = int(v.fi, 0, s.open - 1);
    for (const f of FIXTURES) {
      const r = v.results && v.results[f.id];
      if (r && typeof r === 'object') s.results[f.id] = { won: !!r.won, played: int(r.played, 0, 1e6), wins: int(r.wins, 0, 1e6), best: str(r.best, 60) };
    }
    for (const st of STAMPS) if (v.stamps && v.stamps[st.id]) s.stamps[st.id] = true;
    if (Array.isArray(v.book)) s.book = v.book.slice(-40).filter((e) => e && typeof e === 'object').map((e) => ({
      club: str(e.club, 40), won: !!e.won, runs: int(e.runs, 0, 999), wkts: int(e.wkts, 0, 10), base: int(e.base, 0, 999), bw: int(e.bw, 0, 10),
      top: str(e.top, 30), date: str(e.date, 10), daily: !!e.daily, note: str(e.note, 60),
    }));
    if (v.daily && typeof v.daily === 'object') s.daily = { date: str(v.daily.date, 10), done: !!v.daily.done, won: !!v.daily.won };
    s.superWins = int(v.superWins, 0, 1e6);
    if (v.totals && typeof v.totals === 'object') for (const k of Object.keys(s.totals)) s.totals[k] = int(v.totals[k], 0, 1e9);
    if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
    if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
    s.reduced = !!v.reduced; s.muted = !!v.muted;
    if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
  } catch (e) {}
  return s;
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }
export function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

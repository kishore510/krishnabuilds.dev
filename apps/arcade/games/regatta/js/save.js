// Saved progress (localStorage `regattaSave`) and the app-wide screen state.
import { SEASONS, SAILS, HINTS } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'regattaSave';
function fresh() {
  return {
    // the season in progress: which season, the next race, everyone's points, past results
    season: null,
    best: {},          // best finishing place per season id (1-4), once completed
    seasonsDone: 0,
    wins: 0, races: 0,
    sails: ['classic'], sail: 'classic',
    daily: { date: '', bestPlace: 0, bestTime: 0, streak: 0, last: '' },
    music: 0.6, sfx: 0.85, reduced: false, muted: false, hintsSeen: {},
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
function store(kind) { try { return window[kind]; } catch (e) { return null; } }
export function load() {
  const s = fresh();
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    const v = JSON.parse((ls && ls.getItem(KEY)) || 'null');
    if (v && typeof v === 'object') {
      if (v.season && typeof v.season === 'object') {
        const si = int(v.season.si, 0, SEASONS.length - 1), n = SEASONS[si].races.length;
        const pts = Array.isArray(v.season.pts) ? v.season.pts.slice(0, 4).map((p) => int(p, 0, 999)) : [];
        const results = Array.isArray(v.season.results) ? v.season.results.slice(0, n).filter((r) => Array.isArray(r) && r.length === 4).map((r) => r.map((p) => int(p, 1, 4))) : [];
        if (pts.length === 4) s.season = { si, race: int(v.season.race, 0, n), pts, results };
      }
      for (const se of SEASONS) { const b = int(v.best && v.best[se.id], 0, 4); if (b) s.best[se.id] = b; }
      s.seasonsDone = int(v.seasonsDone, 0, 1e5); s.wins = int(v.wins, 0, 1e6); s.races = int(v.races, 0, 1e6);
      const ids = new Set(SAILS.map((o) => o.id));
      if (Array.isArray(v.sails)) s.sails = [...new Set(['classic', ...v.sails.filter((o) => ids.has(o))])];
      if (s.sails.includes(v.sail)) s.sail = v.sail;
      if (v.daily && typeof v.daily === 'object') {
        s.daily.date = isDate(v.daily.date) ? v.daily.date : ''; s.daily.bestPlace = int(v.daily.bestPlace, 0, 4);
        s.daily.bestTime = Math.max(0, Math.min(9999, +v.daily.bestTime || 0)); s.daily.streak = int(v.daily.streak, 0, 1e5);
        s.daily.last = isDate(v.daily.last) ? v.daily.last : '';
      }
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).filter((k) => k in HINTS).map((k) => [k, true]));
    } else if (ss) {
      // the first Regatta kept only a mute switch and per-tab best times for
      // a different game; the mute carries over
      s.muted = ss.getItem('regattaMuted') === '1';
    }
  } catch (e) {}
  return s;
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

// a season is open once the one before it was finished on the podium
export function seasonOpen(i) { return i === 0 || (SAVE.best[SEASONS[i - 1].id] || 9) <= 3; }
export function sail() { return SAILS.find((o) => o.id === SAVE.sail) || SAILS[0]; }
export function unlockSail(id) { if (SAVE.sails.includes(id)) return false; SAVE.sails.push(id); return true; }
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function today() { return ymd(new Date()); }
export function yesterday() { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); }

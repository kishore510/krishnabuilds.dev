// Saved progress (localStorage `finDashSave`) and the app-wide screen state.
import { DIVES, FISH, UPGRADES } from './data.js';

export const app = { screen: 'title', paused: false, mode: 'dive', diveIdx: 0, riptide: false };

const KEY = 'finDashSave';
function fresh() {
  return {
    pearls: 0, stars: {}, riptide: {}, endlessBest: 0, totalRuns: 0,
    daily: { date: '', best: 0, streak: 0, last: '', claimed: '' },
    fish: ['sunfin'], current: 'sunfin', up: { magnet: 0, shield: 0, surge: 0, heart: 0 },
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
      s.pearls = int(v.pearls, 0, 1e7);
      for (const d of DIVES) { s.stars[d.id] = int(v.stars && v.stars[d.id], 0, 3); s.riptide[d.id] = !!(v.riptide && v.riptide[d.id]); }
      s.endlessBest = int(v.endlessBest, 0, 1e7); s.totalRuns = int(v.totalRuns, 0, 1e7);
      if (v.daily && typeof v.daily === 'object') {
        s.daily.date = isDate(v.daily.date) ? v.daily.date : ''; s.daily.best = int(v.daily.best, 0, 1e7);
        s.daily.streak = int(v.daily.streak, 0, 1e5); s.daily.last = isDate(v.daily.last) ? v.daily.last : '';
        s.daily.claimed = isDate(v.daily.claimed) ? v.daily.claimed : '';
      }
      const ids = new Set(FISH.map((o) => o.id));
      if (Array.isArray(v.fish)) s.fish = [...new Set(['sunfin', ...v.fish.filter((o) => ids.has(o))])];
      if (s.fish.includes(v.current)) s.current = v.current;
      for (const u of UPGRADES) s.up[u.id] = int(v.up && v.up[u.id], 0, u.cost.length);
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
    } else if (ss) {
      // the first version kept the best score (gates passed) per tab: it becomes a head start of pearls
      const best = Math.max(int(ss.getItem('finDashBest_easy'), 0, 1e5), int(ss.getItem('finDashBest_hard'), 0, 1e5));
      s.pearls = Math.min(300, best * 2);
      s.muted = ss.getItem('finDashMuted') === '1';
    }
  } catch (e) {}
  return s;
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

export function isOpen(i) { return i === 0 || SAVE.stars[DIVES[i - 1].id] > 0; }
export function highestOpen() { let i = 0; while (i < DIVES.length - 1 && isOpen(i + 1)) i++; return i; }
export function totalStars() { return DIVES.reduce((a, t) => a + (SAVE.stars[t.id] || 0), 0); }
export function dailyOpen() { return SAVE.stars[DIVES[1].id] > 0; }
export function endlessOpen() { return SAVE.stars[DIVES[0].id] > 0; }
export function fish() { return FISH.find((o) => o.id === SAVE.current) || FISH[0]; }
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function today() { return ymd(new Date()); }
export function yesterday() { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); }

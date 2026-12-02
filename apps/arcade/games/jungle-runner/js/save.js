// Saved progress (localStorage `jungleRunnerSave`) and the app-wide screen state.
import { TRAILS, OUTFITS, UPGRADES } from './data.js';

export const app = { screen: 'title', paused: false, mode: 'trail', trailIdx: 0, wild: false };

const KEY = 'jungleRunnerSave';
function fresh() {
  return {
    fruit: 0, stars: {}, wild: {}, endlessBest: 0, totalRuns: 0,
    daily: { date: '', best: 0, streak: 0, last: '', claimed: '' },
    outfits: ['scout'], outfit: 'scout', up: { magnet: 0, glider: 0, dash: 0, heart: 0 },
    music: 0.6, sfx: 0.85, reduced: false, muted: false, hintsSeen: {},
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
export function load() {
  const s = fresh();
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && typeof v === 'object') {
      s.fruit = int(v.fruit, 0, 1e7);
      for (const t of TRAILS) { s.stars[t.id] = int(v.stars && v.stars[t.id], 0, 3); s.wild[t.id] = !!(v.wild && v.wild[t.id]); }
      s.endlessBest = int(v.endlessBest, 0, 1e7); s.totalRuns = int(v.totalRuns, 0, 1e7);
      if (v.daily && typeof v.daily === 'object') {
        s.daily.date = isDate(v.daily.date) ? v.daily.date : ''; s.daily.best = int(v.daily.best, 0, 1e7);
        s.daily.streak = int(v.daily.streak, 0, 1e5); s.daily.last = isDate(v.daily.last) ? v.daily.last : '';
        s.daily.claimed = isDate(v.daily.claimed) ? v.daily.claimed : '';
      }
      const ids = new Set(OUTFITS.map((o) => o.id));
      if (Array.isArray(v.outfits)) s.outfits = [...new Set(['scout', ...v.outfits.filter((o) => ids.has(o))])];
      if (s.outfits.includes(v.outfit)) s.outfit = v.outfit;
      for (const u of UPGRADES) s.up[u.id] = int(v.up && v.up[u.id], 0, u.cost.length);
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
    } else {
      // carry the best distance (and the mute) over from the first version, which kept them per tab
      const best = Math.max(int(sessionStorage.getItem('jungleRunnerBest_easy'), 0, 1e6), int(sessionStorage.getItem('jungleRunnerBest_hard'), 0, 1e6));
      s.endlessBest = best;
      s.muted = sessionStorage.getItem('jungleRunnerMuted') === '1';
    }
  } catch (e) {}
  return s;
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

export function isOpen(i) { return i === 0 || SAVE.stars[TRAILS[i - 1].id] > 0; }
export function highestOpen() { let i = 0; while (i < TRAILS.length - 1 && isOpen(i + 1)) i++; return i; }
export function totalStars() { return TRAILS.reduce((a, t) => a + (SAVE.stars[t.id] || 0), 0); }
export function shopOpen() { return SAVE.stars[TRAILS[0].id] > 0 || SAVE.fruit > 0 || SAVE.totalRuns > 0; }
export function dailyOpen() { return SAVE.stars[TRAILS[1].id] > 0; }
export function outfit() { return OUTFITS.find((o) => o.id === SAVE.outfit) || OUTFITS[0]; }
export function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function yesterday() { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

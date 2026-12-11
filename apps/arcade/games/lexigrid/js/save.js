// Saved progress (localStorage `lexigridSave`) and the app-wide screen state.
// Validated on load by `sanitize`. Carries over the old game's keys once:
// its streak (`lexigrid_stats`), today's sheet if it was already won
// (`lexigrid_progress`; the old order gave a different word, so the won
// sheet keeps its own answer), and its per-tab mute (`lexigridMuted`).
import { FINISHES } from './data.js';
import { LETTERS, ROWS } from './rules.js';

export const app = { screen: 'title', day: 0, today: 0 };
const KEY = 'lexigridSave';

export function fresh() {
  return { days: {}, practice: null, pstats: { played: 0, won: 0, dist: [0, 0, 0, 0, 0, 0] }, legacy: null, finish: 'maple', strict: false, music: 0.5, sfx: 0.85, reduced: false, muted: false, howto: false, hintsSeen: {}, shares: 0 };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const word = (w) => typeof w === 'string' && /^[a-z]{5}$/.test(w);
function sheet(v) {
  if (!v || typeof v !== 'object' || !word(v.w) || !Array.isArray(v.g)) return null;
  const g = v.g.filter(word).slice(0, ROWS);
  const won = g.length && g[g.length - 1] === v.w;
  // the status is always worked out again from the guesses (a tab closed
  // mid-reveal can leave an old label behind)
  const st = won ? 'won' : g.length >= ROWS ? 'lost' : 'playing';
  const s = { w: v.w, g, st };
  if (v.late) s.late = true;
  if (v.strict) s.strict = true;
  if (v.sent) s.sent = true; // counted in everyone's tally
  return s;
}
export function sanitize(v) {
  const s = fresh();
  if (!v || typeof v !== 'object') return s;
  if (v.days && typeof v.days === 'object') {
    for (const k of Object.keys(v.days).slice(-3000)) {
      const n = int(k, 0, 1e6), d = sheet(v.days[k]);
      if (n >= 1 && d) s.days[n] = d;
    }
  }
  const pr = sheet(v.practice); if (pr) { pr.practice = true; s.practice = pr; }
  if (v.pstats && typeof v.pstats === 'object') {
    s.pstats = { played: int(v.pstats.played, 0, 1e6), won: int(v.pstats.won, 0, 1e6), dist: Array.from({ length: ROWS }, (_, i) => int(Array.isArray(v.pstats.dist) ? v.pstats.dist[i] : 0, 0, 1e6)) };
  }
  if (v.legacy && typeof v.legacy === 'object') s.legacy = { streak: int(v.legacy.streak, 0, 1e5), last: int(v.legacy.last, 0, 1e6), max: int(v.legacy.max, 0, 1e5) };
  if (FINISHES.some((f) => f.id === v.finish)) s.finish = v.finish;
  s.strict = !!v.strict; s.reduced = !!v.reduced; s.muted = !!v.muted; s.howto = !!v.howto;
  if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
  if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
  if (v.hintsSeen && typeof v.hintsSeen === 'object') for (const k of Object.keys(v.hintsSeen).slice(0, 40)) s.hintsSeen[k] = true;
  s.shares = int(v.shares, 0, 1e6);
  return s;
}

// The old game's two localStorage keys, turned into the new save.
export function migrate(oldStats, oldProgress, today) {
  const s = fresh();
  if (oldStats && typeof oldStats === 'object') {
    s.legacy = { streak: int(oldStats.currentStreak, 0, 1e5), last: int(oldStats.lastPlayedDayNumber, 0, 1e6), max: int(oldStats.maxStreak, 0, 1e5) };
  }
  if (oldProgress && oldProgress.dayNumber === today && Array.isArray(oldProgress.guesses)) {
    const g = oldProgress.guesses.map((x) => String((x && x.word) || '').toLowerCase()).filter(word);
    const last = oldProgress.guesses[g.length - 1];
    const won = g.length && last && Array.isArray(last.result) && last.result.length === LETTERS && last.result.every((r) => r === 'green');
    if (won) {
      s.days[today] = { w: g[g.length - 1], g, st: 'won' };
      // today now lives in the history, so the old streak ends the day before
      if (s.legacy && s.legacy.last === today && s.legacy.streak > 0) { s.legacy.streak--; s.legacy.last = today - 1; }
    }
  }
  return s;
}

function store(kind) { try { return typeof window !== 'undefined' ? window[kind] : null; } catch (e) { return null; } }
export function load(today) {
  const ls = store('localStorage'), ss = store('sessionStorage');
  try {
    const raw = ls && ls.getItem(KEY);
    if (raw) return sanitize(JSON.parse(raw));
    const parse = (k) => { try { return JSON.parse((ls && ls.getItem(k)) || 'null'); } catch (e) { return null; } };
    const s = migrate(parse('lexigrid_stats'), parse('lexigrid_progress'), today);
    if (ss) { s.muted = ss.getItem('lexigridMuted') === '1'; s.howto = ss.getItem('lexigridSeenHelp') === '1'; }
    return s;
  } catch (e) { return fresh(); }
}
export let SAVE = fresh();
export function init(today) { SAVE = load(today); return SAVE; }
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }
export const wins = () => Object.values(SAVE.days).filter((d) => d.st === 'won').length;

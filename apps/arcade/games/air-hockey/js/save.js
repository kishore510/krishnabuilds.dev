// Saved progress (localStorage `airHockeySave`) and the app-wide screen
// state, validated on load by `sanitize` (pure, tested). The old version kept
// per-tab win counts for Easy and Hard in a different game, so only its mute
// setting (sessionStorage `airHockeyMuted`) carries over.
// A season in progress is kept after every match, so a closed tab never
// loses more than the match you were playing.
import { RIVALS, RIVAL, TIERS } from './data.js';
import { SIDES, finished, position } from './league.js';

export const app = { screen: 'title', paused: false };
const KEY = 'airHockeySave';
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const vol = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
const TOT = ['matches', 'wins', 'draws', 'goals', 'against', 'curlers', 'smashes', 'banks', 'saves'];

export function cleanSeason(v) {
  if (!v || typeof v !== 'object' || !v.table) return null;
  const s = { tier: int(v.tier, 0, TIERS.length - 1), seed: int(v.seed, 1, 2 ** 31), round: int(v.round, 0, RIVALS.length), table: {}, results: [] };
  for (const id of SIDES) {
    const r = v.table[id] || {};
    s.table[id] = { p: int(r.p, 0, 5), w: int(r.w, 0, 5), d: int(r.d, 0, 5), l: int(r.l, 0, 5), gf: int(r.gf, 0, 999), ga: int(r.ga, 0, 999), pts: int(r.pts, 0, 15) };
  }
  if (Array.isArray(v.results)) {
    s.results = v.results.slice(0, s.round).map((round) => (Array.isArray(round) ? round.slice(0, 3) : []).filter((g) => Array.isArray(g) && SIDES.includes(g[0]) && SIDES.includes(g[1])).map((g) => [g[0], g[1], int(g[2], 0, 99), int(g[3], 0, 99)]));
  }
  if (s.table.you.p !== s.round) return null; // out of step: start the season again
  return s;
}
export function sanitize(v, oldMuted) {
  const s = {
    tier: 0, cups: TIERS.map(() => 0), seasons: 0, season: null, h2h: {}, met: {}, totals: {}, best: { speed: 0, rally: 0, margin: 0 },
    music: 0.5, sfx: 0.85, reduced: false, muted: oldMuted === '1', hintsSeen: {},
  };
  for (const k of TOT) s.totals[k] = 0;
  for (const r of RIVALS) s.h2h[r.id] = { w: 0, d: 0, l: 0 };
  if (!v || typeof v !== 'object') return s;
  s.tier = int(v.tier, 0, TIERS.length - 1);
  if (Array.isArray(v.cups)) s.cups = TIERS.map((_, i) => int(v.cups[i], 0, 1e6));
  s.seasons = int(v.seasons, 0, 1e6);
  s.season = cleanSeason(v.season);
  if (v.h2h && typeof v.h2h === 'object') for (const r of RIVALS) { const h = v.h2h[r.id] || {}; s.h2h[r.id] = { w: int(h.w, 0, 1e6), d: int(h.d, 0, 1e6), l: int(h.l, 0, 1e6) }; }
  if (v.met && typeof v.met === 'object') for (const r of RIVALS) if (v.met[r.id]) s.met[r.id] = true;
  if (v.totals && typeof v.totals === 'object') for (const k of TOT) s.totals[k] = int(v.totals[k], 0, 1e9);
  if (v.best && typeof v.best === 'object') { s.best.speed = int(v.best.speed, 0, 5000); s.best.rally = int(v.best.rally, 0, 9999); s.best.margin = int(v.best.margin, 0, 99); }
  s.music = vol(v.music, s.music); s.sfx = vol(v.sfx, s.sfx);
  s.reduced = !!v.reduced; if ('muted' in v) s.muted = !!v.muted;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
  return s;
}
// a match is over: fold it into the totals and the head-to-head record
export function recordMatch(s, rivalId, m) {
  const [gf, ga] = m.score, T = s.totals;
  T.matches++; T.goals += gf; T.against += ga;
  if (gf > ga) T.wins++; else if (gf === ga) T.draws++;
  T.curlers += m.stats.curlers[0]; T.smashes += m.stats.smashes[0]; T.banks += m.stats.banks[0]; T.saves += m.stats.saves[0];
  if (RIVAL[rivalId]) { const h = s.h2h[rivalId]; if (gf > ga) h.w++; else if (gf < ga) h.l++; else h.d++; s.met[rivalId] = true; }
  const news = { speed: m.stats.top > s.best.speed + 1 && s.best.speed > 0, rally: m.stats.rally > s.best.rally && s.best.rally > 0 };
  s.best.speed = Math.max(s.best.speed, Math.round(m.stats.top));
  s.best.rally = Math.max(s.best.rally, m.stats.rally);
  if (gf > ga) s.best.margin = Math.max(s.best.margin, gf - ga);
  return news;
}
// a finished season: a cup if you topped the table, and the tier moves up
export function closeSeason(s) {
  const se = s.season;
  if (!se || !finished(se)) return null;
  const pos = position(se), won = pos === 1;
  s.seasons++;
  if (won) s.cups[se.tier]++;
  const up = won && se.tier < TIERS.length - 1;
  if (up) s.tier = se.tier + 1;
  s.season = null;
  return { pos, won, up, tier: se.tier, first: won && s.cups[se.tier] === 1 };
}
function store(kind) { try { return globalThis.window ? window[kind] : null; } catch (e) { return null; } }
export function load() {
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    return sanitize(JSON.parse((ls && ls.getItem(KEY)) || 'null'), ss && ss.getItem('airHockeyMuted'));
  } catch (e) { return sanitize(null); }
}
export const SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

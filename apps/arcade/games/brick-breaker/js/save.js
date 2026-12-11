// Saved progress (localStorage `brickBreakerSave`) and the app-wide screen
// state. Validated on load by `sanitize` (pure, tested). The old version kept
// only per-tab bests for Easy and Hard in a game that scored differently, so
// only its mute setting (sessionStorage `brickBreakerMuted`) carries over.
// A night in progress is kept at the start of each wall (`night`), so a
// phone call or a closed tab costs at most the wall you were on.
import { CHARMS, CHARM, WALLS, MAX_LIVES } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'brickBreakerSave';
export const GIFT_FEAT = 25;
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const vol = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
const STATS = ['bricks', 'gifts', 'bestChain', 'maxHeat', 'walls', 'flawless', 'iron'];

function cleanNight(n) {
  if (!n || typeof n !== 'object') return null;
  const encore = !!n.encore, lo = encore ? WALLS.length : 0;
  const out = { encore, seed: int(n.seed, 1, 2 ** 31), wall: int(n.wall, lo, lo + WALLS.length - 1), lives: int(n.lives, 1, MAX_LIVES), score: int(n.score, 0, 1e8), charms: {}, stats: {} };
  if (n.charms && typeof n.charms === 'object') for (const k of Object.keys(n.charms)) if (CHARM[k]) out.charms[k] = int(n.charms[k], 0, CHARM[k].max);
  for (const k of STATS) out.stats[k] = int(n.stats && n.stats[k], 0, 1e7);
  return out;
}
export function sanitize(v, oldMuted) {
  const s = {
    best: 0, bestEncore: 0, furthest: 0, nights: 0, won: 0, encoreWon: 0, bricks: 0, gifts: 0, feats: {}, night: null,
    music: 0.5, sfx: 0.85, reduced: false, muted: oldMuted === '1', hintsSeen: {},
  };
  if (!v || typeof v !== 'object') return s;
  s.best = int(v.best, 0, 1e8); s.bestEncore = int(v.bestEncore, 0, 1e8); s.furthest = int(v.furthest, 0, WALLS.length * 2);
  s.nights = int(v.nights, 0, 1e7); s.won = int(v.won, 0, 1e7); s.encoreWon = int(v.encoreWon, 0, 1e7);
  s.bricks = int(v.bricks, 0, 1e9); s.gifts = int(v.gifts, 0, 1e9);
  if (v.feats && typeof v.feats === 'object') for (const k of ['lane', 'flawless', 'chain', 'night']) if (v.feats[k]) s.feats[k] = true;
  s.night = cleanNight(v.night);
  s.music = vol(v.music, s.music); s.sfx = vol(v.sfx, s.sfx);
  s.reduced = !!v.reduced; if ('muted' in v) s.muted = !!v.muted;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
  return s;
}
// which charms can be offered: the free ones and those whose feat is done
export function unlocked(s) {
  const done = { ...s.feats, gifts: s.gifts >= GIFT_FEAT };
  return Object.fromEntries(CHARMS.map((c) => [c.id, !c.feat || !!done[c.feat]]));
}
// keep a night in progress at the start of a wall
export function keepNight(s, r) {
  s.night = cleanNight({ encore: r.encore, seed: r.seed, wall: r.wall, lives: r.lives, score: r.score, charms: r.charms, stats: r.stats });
}
// a night is over: returns what is new
export function record(s, r) {
  const before = unlocked(s), prev = r.encore ? s.bestEncore : s.best, prevFar = s.furthest;
  s.nights++; s.bricks += r.stats.bricks; s.gifts += r.stats.gifts;
  for (const k of Object.keys(r.feats)) if (['lane', 'flawless', 'chain', 'night'].includes(k)) s.feats[k] = true;
  const reached = r.wall + (r.won ? 1 : 0);
  s.furthest = Math.max(s.furthest, reached);
  if (r.won) { if (r.encore) s.encoreWon++; else s.won++; }
  if (r.encore) s.bestEncore = Math.max(s.bestEncore, r.score); else s.best = Math.max(s.best, r.score);
  s.night = null;
  const after = unlocked(s);
  return { prev, best: r.score > prev, further: reached > prevFar && prevFar > 0, charms: CHARMS.filter((c) => after[c.id] && !before[c.id]).map((c) => c.id), firstWin: r.won && (r.encore ? s.encoreWon === 1 : s.won === 1) };
}
function store(kind) { try { return globalThis.window ? window[kind] : null; } catch (e) { return null; } }
export function load() {
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    return sanitize(JSON.parse((ls && ls.getItem(KEY)) || 'null'), ss && ss.getItem('brickBreakerMuted'));
  } catch (e) { return sanitize(null); }
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

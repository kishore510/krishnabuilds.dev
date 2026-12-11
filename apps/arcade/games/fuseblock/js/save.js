// Saved progress (localStorage `fuseblockSave`) and the app-wide screen
// state. Validated on load by `sanitize` (pure, tested). The old version kept
// only a per-tab best level in a game that played differently, so only its
// mute setting (sessionStorage `fuseblockMuted`) carries over.
import { CREW_BY, SEAMS, CHAMBERS, kitSlots } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'fuseblockSave';
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const vol = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);

export function sanitize(v, oldMuted) {
  const s = {
    best: 0, deepest: 0, descents: 0, wins: 0, bosses: 0, kills: 0, ore: 0, crew: [], kit: [],
    music: 0.5, sfx: 0.85, reduced: false, muted: oldMuted === '1', hintsSeen: {},
  };
  if (!v || typeof v !== 'object') return s;
  s.best = int(v.best, 0, 1e9); s.deepest = int(v.deepest, 0, 9999);
  s.descents = int(v.descents, 0, 1e7); s.wins = int(v.wins, 0, 1e7); s.bosses = int(v.bosses, 0, SEAMS.length);
  s.kills = int(v.kills, 0, 1e9); s.ore = int(v.ore, 0, 1e10);
  if (Array.isArray(v.crew)) s.crew = [...new Set(v.crew.filter((id) => CREW_BY[id]))];
  if (Array.isArray(v.kit)) s.kit = [...new Set(v.kit.filter((id) => s.crew.includes(id)))].slice(0, kitSlots(s.crew.length));
  s.music = vol(v.music, s.music); s.sfx = vol(v.sfx, s.sfx);
  s.reduced = !!v.reduced; if ('muted' in v) s.muted = !!v.muted;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
  return s;
}
// the shaft stops you can start a descent from: one per boss beaten
export const stops = (s) => Math.min(SEAMS.length - 1, s.bosses);
export function toggleKit(s, id) {
  if (!s.crew.includes(id)) return false;
  if (s.kit.includes(id)) { s.kit = s.kit.filter((k) => k !== id); return true; }
  const n = kitSlots(s.crew.length);
  s.kit.push(id);
  while (s.kit.length > n) s.kit.shift();
  return true;
}
// a descent is over: returns what is new
export function record(s, r) {
  const prev = s.best, prevDeep = s.deepest, prevStops = stops(s), prevSlots = kitSlots(s.crew.length);
  s.descents++; s.kills += r.stats.kills; s.ore += r.stats.ore;
  s.best = Math.max(s.best, r.score);
  s.deepest = Math.max(s.deepest, r.chamber);
  const fresh = r.newCrew.filter((id) => !s.crew.includes(id));
  s.crew.push(...fresh);
  s.bosses = Math.max(s.bosses, r.won ? SEAMS.length : beatenSoFar(r));
  if (r.won) s.wins++;
  return { prev, best: r.score > prev, deeper: r.chamber > prevDeep && prevDeep > 0, crew: fresh, newStop: stops(s) > prevStops, newSlot: kitSlots(s.crew.length) > prevSlots, firstWin: r.won && s.wins === 1 };
}
// how many seams' bosses lie behind you
export function beatenSoFar(r) {
  let n = 0;
  for (let i = 0; i < Math.min(r.chamber, CHAMBERS.length); i++) if (CHAMBERS[i].boss) n = CHAMBERS[i].seam + 1;
  if (r.chamber < CHAMBERS.length && CHAMBERS[r.chamber].boss && r.boss && r.boss.dead) n = CHAMBERS[r.chamber].seam + 1;
  if (r.chamber >= CHAMBERS.length) n = SEAMS.length;
  return n;
}
function store(kind) { try { return globalThis.window ? window[kind] : null; } catch (e) { return null; } }
export function load() {
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    return sanitize(JSON.parse((ls && ls.getItem(KEY)) || 'null'), ss && ss.getItem('fuseblockMuted'));
  } catch (e) { return sanitize(null); }
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

// Saved progress (localStorage `mosaicaSave`) and the app-wide screen state.
// Validated on load by `sanitize` (pure, tested). The first version kept a
// per-tab best (sessionStorage `mosaica_best`) for a game scored the same way
// for rows, so it carries over once as the Terracotta Yard best, along with
// its mute setting (`mosaicaMuted`).
import { KILN, GLAZES, COURT_ROWS, ROOMS, roomsDone, kilnsOpen } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'mosaicaSave';
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const vol = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
const ROW_OK = new RegExp(`^[${Object.keys(GLAZES).join('')}]{8}$`);
export function sanitize(v, oldMuted, oldBest) {
  const s = {
    best: {}, firings: 0, rows: 0, sets: 0, court: [], extra: 0, kiln: 'terracotta',
    music: 0.5, sfx: 0.85, reduced: false, muted: oldMuted === '1', hintsSeen: {},
  };
  const ob = int(oldBest, 0, 1e9);
  if (v && typeof v === 'object') {
    if (v.best && typeof v.best === 'object') for (const k of Object.keys(KILN)) { const b = int(v.best[k], 0, 1e9); if (b > 0) s.best[k] = b; }
    s.firings = int(v.firings, 0, 1e7); s.rows = int(v.rows, 0, 1e9); s.sets = int(v.sets, 0, 1e9); s.extra = int(v.extra, 0, 1e9);
    if (Array.isArray(v.court)) s.court = v.court.filter((r) => typeof r === 'string' && ROW_OK.test(r)).slice(0, COURT_ROWS);
    s.music = vol(v.music, s.music); s.sfx = vol(v.sfx, s.sfx);
    s.reduced = !!v.reduced; if ('muted' in v) s.muted = !!v.muted;
    if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
    if (typeof v.kiln === 'string' && kilnsOpen(s.court.length).includes(v.kiln)) s.kiln = v.kiln;
  }
  if (ob > (s.best.terracotta || 0)) s.best.terracotta = ob;
  return s;
}
// lay a firing's rows in the Courtyard: returns the rooms finished and kilns opened
export function layRows(s, rows) {
  const before = roomsDone(s.court.length), open0 = kilnsOpen(s.court.length);
  const room = COURT_ROWS - s.court.length, take = rows.slice(0, Math.max(0, room));
  s.court.push(...take); s.extra += rows.length - take.length;
  const after = roomsDone(s.court.length);
  const rooms = []; for (let i = before; i < after; i++) rooms.push(i);
  return { rooms, opened: kilnsOpen(s.court.length).filter((k) => !open0.includes(k)), laid: take.length, done: after === ROOMS.length };
}
function store(kind) { try { return globalThis.window ? window[kind] : null; } catch (e) { return null; } }
export function load() {
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    return sanitize(JSON.parse((ls && ls.getItem(KEY)) || 'null'), ss && ss.getItem('mosaicaMuted'), ss && ss.getItem('mosaica_best'));
  } catch (e) { return sanitize(null); }
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

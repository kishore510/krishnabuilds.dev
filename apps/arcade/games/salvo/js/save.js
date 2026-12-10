// Saved progress (localStorage `salvoSave`) and the app-wide screen state.
// Validated on load. The first version kept only a per-tab "fewest shots"
// best in sessionStorage (`salvoBest`), which counted a different game, so
// only its mute setting (`salvoMuted`) carries over.
import { ADMIRALS, ORDERS } from './data.js';
import { fleetProblems, unlocks } from './battle.js';

export const app = { screen: 'title', paused: false };

const KEY = 'salvoSave';
function fresh() {
  return {
    beaten: {}, dares: {}, best: {}, last: 0, loadout: ['sonar', 'broadside'], fleet: null,
    totals: { battles: 0, wins: 0, sunk: 0, lost: 0, shots: 0, hits: 0 },
    music: 0.5, sfx: 0.85, reduced: false, muted: false, hintsSeen: {},
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
function store(kind) { try { return window[kind]; } catch (e) { return null; } }
export function validLoadout(list, beaten) {
  const u = unlocks(beaten), out = [];
  if (Array.isArray(list)) for (const id of list) if (ORDERS[id] && id !== 'shell' && u.orders.includes(id) && !out.includes(id) && out.length < u.slots) out.push(id);
  return out;
}
export function load() {
  const s = fresh();
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    const v = JSON.parse((ls && ls.getItem(KEY)) || 'null');
    if (v && typeof v === 'object') {
      for (const a of ADMIRALS) {
        if (v.beaten && v.beaten[a.id]) s.beaten[a.id] = true;
        if (v.dares && v.dares[a.id] && s.beaten[a.id]) s.dares[a.id] = true;
        if (v.best && v.best[a.id]) s.best[a.id] = int(v.best[a.id], 1, 999);
      }
      s.last = int(v.last, 0, ADMIRALS.length - 1);
      s.loadout = validLoadout(v.loadout, s.beaten);
      if (Array.isArray(v.fleet) && !fleetProblems(v.fleet.map((p) => p && { id: p.id, x: int(p.x, 0, 9), y: int(p.y, 0, 9), dir: p.dir ? 1 : 0 }))) s.fleet = v.fleet.map((p) => ({ id: p.id, x: int(p.x, 0, 9), y: int(p.y, 0, 9), dir: p.dir ? 1 : 0 }));
      if (v.totals && typeof v.totals === 'object') for (const k of Object.keys(s.totals)) s.totals[k] = int(v.totals[k], 0, 1e9);
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
    } else if (ss) {
      s.muted = ss.getItem('salvoMuted') === '1';
    }
  } catch (e) {}
  return s;
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }
export const flags = () => ADMIRALS.filter((a) => SAVE.beaten[a.id]).length;
export const daresWon = () => ADMIRALS.filter((a) => SAVE.dares[a.id]).length;

// Saved progress (localStorage `laneRacerSave`) and the app-wide screen
// state. Validated on load. The July version kept only a per-tab best for a
// different scoring (sessionStorage `laneRacerBest_easy|hard`), so only its
// mute setting (`laneRacerMuted`) carries over.
import { TOWNS, ROADS, CARS } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'laneRacerSave';
function fresh() {
  return {
    best: 0, bestRoute: [], trips: 0, arrivals: 0, roads: {}, towns: {}, car: 'pip',
    km: 0, near: 0, sling: 0, bestChain: 0,
    music: 0.5, sfx: 0.85, reduced: false, muted: false, hintsSeen: {},
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
function store(kind) { try { return window[kind]; } catch (e) { return null; } }
export function load() {
  const s = fresh();
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    const v = JSON.parse((ls && ls.getItem(KEY)) || 'null');
    if (v && typeof v === 'object') {
      s.best = int(v.best, 0, 1e7);
      if (Array.isArray(v.bestRoute)) s.bestRoute = v.bestRoute.filter((id) => ROADS.some((r) => r.id === id)).slice(0, 5);
      s.trips = int(v.trips, 0, 1e7); s.arrivals = int(v.arrivals, 0, 1e7);
      for (const r of ROADS) if (v.roads && v.roads[r.id]) s.roads[r.id] = int(v.roads[r.id], 1, 1e6);
      for (const t of TOWNS) if (!t.home && v.towns && v.towns[t.id]) s.towns[t.id] = int(v.towns[t.id], 1, 1e6);
      s.km = Math.max(0, Math.min(1e7, +v.km || 0));
      s.near = int(v.near, 0, 1e8); s.sling = int(v.sling, 0, 1e8); s.bestChain = int(v.bestChain, 0, 1e5);
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
      s.car = CARS.some((c) => c.id === v.car) ? v.car : 'pip';
      if (!carOpen(s, s.car)) s.car = 'pip';
    } else if (ss) {
      s.muted = ss.getItem('laneRacerMuted') === '1';
    }
  } catch (e) {}
  return s;
}
export const postcards = (s) => TOWNS.filter((t) => !t.home && s.towns[t.id]).length;
export const roadsDriven = (s) => ROADS.filter((r) => s.roads[r.id]).length;
export function carOpen(s, id) { const c = CARS.find((x) => x.id === id); return !!c && postcards(s) >= c.need; }
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

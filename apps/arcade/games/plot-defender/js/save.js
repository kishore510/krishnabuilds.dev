// Saved progress (localStorage `plotDefenderSave`) and the app-wide screen
// state. Validated on load; the first version's per-tab mute
// (sessionStorage `plotDefenderMuted`) carries over once, and a player who
// had seen its tutorial skips the first hints.
import { PLOTS, OPEN_DAY, HINTS } from './data.js';

export const app = { screen: 'title', paused: false, speed: 1 };

const KEY = 'plotDefenderSave';
function fresh() {
  return { ribbons: {}, bestOpen: 0, plays: 0, kept: 0, saved: 0, last: 'carrot', music: 0.5, sfx: 0.85, reduced: false, muted: false, hintsSeen: {}, seen: {} };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
function store(kind) { try { return window[kind]; } catch (e) { return null; } }
export function load() {
  const s = fresh();
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    const v = JSON.parse((ls && ls.getItem(KEY)) || 'null');
    if (v && typeof v === 'object') {
      if (v.ribbons && typeof v.ribbons === 'object') for (const p of PLOTS) { const r = int(v.ribbons[p.id], 0, 3); if (r) s.ribbons[p.id] = r; }
      s.bestOpen = int(v.bestOpen, 0, 10000); s.plays = int(v.plays, 0, 1e7); s.kept = int(v.kept, 0, 1e8); s.saved = int(v.saved, 0, 1e8);
      if (PLOTS.some((p) => p.id === v.last) || v.last === OPEN_DAY.id) s.last = v.last;
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') for (const k of Object.keys(HINTS)) if (v.hintsSeen[k]) s.hintsSeen[k] = true;
      if (v.seen && typeof v.seen === 'object') for (const k of Object.keys(v.seen).slice(0, 20)) if (/^[a-z]+$/.test(k)) s.seen[k] = true;
    } else if (ss) {
      s.muted = ss.getItem('plotDefenderMuted') === '1';
      if (ss.getItem('plotDefenderSeenTutorial') === '1') s.hintsSeen.plant = true;
    }
  } catch (e) {}
  return s;
}
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

// a plot opens once the one before it has a ribbon; Open Day after Lettuce Lane
export function isOpen(id) {
  if (id === OPEN_DAY.id) return (SAVE.ribbons[OPEN_DAY.openAfter] || 0) > 0;
  const i = PLOTS.findIndex((p) => p.id === id);
  return i === 0 || (SAVE.ribbons[PLOTS[i - 1].id] || 0) > 0;
}
export function unlockedHelpers(id) {
  const out = [];
  for (const p of PLOTS) { out.push(...p.unlock); if (p.id === id) break; }
  return id === OPEN_DAY.id ? PLOTS.flatMap((p) => p.unlock) : out;
}
export const totalRibbons = () => Object.values(SAVE.ribbons).reduce((a, b) => a + b, 0);

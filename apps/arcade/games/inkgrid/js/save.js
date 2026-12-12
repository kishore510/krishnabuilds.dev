// Saved progress (localStorage `inkgridSave`) and the app-wide screen state,
// validated on load by `sanitize`. The panel in play is saved after every
// stroke, so closing the tab loses nothing. The old game kept per-tab best
// times and mute in sessionStorage; the mute carries over once.
import { STRETCHES } from './scroll.js';
import { PANELS, panelById, pid } from './data.js';

export const app = { screen: 'title', view: 'title' };
const KEY = 'inkgridSave';

export function fresh() {
  return {
    panels: {}, // id -> { sec best, solves, seal }
    seen: {}, // stretch ids whose finish has been shown
    played: 0,
    music: 0.5, sfx: 0.85, muted: false, reduced: false, autoCross: true, mode: 1,
    howto: false, hintsSeen: {},
    game: null,
  };
}
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
function cleanGame(g) {
  if (!g || typeof g !== 'object') return null;
  const s = int(g.s, 0, STRETCHES.length - 1), p = int(g.p, 0, 3);
  if (s !== +g.s || p !== +g.p) return null;
  const H = STRETCHES[s].rows.length;
  if (typeof g.cells !== 'string' || !new RegExp(`^[012]{${H * H}}$`).test(g.cells)) return null;
  const c = g.carry || {};
  return { s, p, cells: g.cells, carry: { left: !!c.left, right: !!c.right }, moves: int(g.moves, 0, 1e6), sec: Math.max(0, Math.min(359999, +g.sec || 0)), hinted: !!g.hinted };
}
export function sanitize(v) {
  const s = fresh();
  if (!v || typeof v !== 'object') return s;
  if (v.panels && typeof v.panels === 'object') for (const P of PANELS) {
    const r = v.panels[P.id]; if (!r || typeof r !== 'object') continue;
    const solves = int(r.solves, 0, 1e6); if (!solves) continue;
    s.panels[P.id] = { sec: Math.max(1, Math.min(359999, Math.round(+r.sec || 0))), solves, seal: !!r.seal };
  }
  if (v.seen && typeof v.seen === 'object') for (const st of STRETCHES) if (v.seen[st.id]) s.seen[st.id] = true;
  s.played = int(v.played, 0, 1e7);
  if (Number.isFinite(+v.music)) s.music = Math.max(0, Math.min(1, +v.music));
  if (Number.isFinite(+v.sfx)) s.sfx = Math.max(0, Math.min(1, +v.sfx));
  s.muted = !!v.muted; s.reduced = !!v.reduced; s.howto = !!v.howto;
  if (v.autoCross !== undefined) s.autoCross = !!v.autoCross;
  s.mode = v.mode === 2 ? 2 : 1;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') for (const k of Object.keys(v.hintsSeen).slice(0, 20)) if (/^[a-z]+$/.test(k)) s.hintsSeen[k] = true;
  s.game = cleanGame(v.game);
  return s;
}
export function serialize(s) { return JSON.stringify(s); }
// The old game's per-tab mute ('1' or '0'), as the first save.
export function migrate(oldMuted) { const s = fresh(); s.muted = oldMuted === '1'; return s; }

function store(kind) { try { return typeof window !== 'undefined' ? window[kind] : null; } catch (e) { return null; } }
export function load() {
  const ls = store('localStorage'), ss = store('sessionStorage');
  try {
    const raw = ls && ls.getItem(KEY);
    if (raw) return sanitize(JSON.parse(raw));
    return migrate(ss && ss.getItem('inkgridMuted'));
  } catch (e) { return fresh(); }
}
export let SAVE = fresh();
export function init() { SAVE = load(); return SAVE; }
export function persist() { try { localStorage.setItem(KEY, serialize(SAVE)); } catch (e) {} }

export const inked = (s, st, p) => !!s.panels[pid(st, p)];
export const stretchDone = (s, st) => [0, 1, 2, 3].every((p) => inked(s, st, p));
// a stretch unrolls once the one before it is finished; all four of its panels open at once
export const isOpen = (s, st) => st === 0 || stretchDone(s, st - 1);
export function carryFor(s, st, p) { return { left: p > 0 && inked(s, st, p - 1), right: p < 3 && inked(s, st, p + 1) }; }
// the next panel to ink: in the first unfinished stretch, one with a
// finished neighbour first (its edge carries over), else the first
export function nextPanel(s) {
  for (let st = 0; st < STRETCHES.length; st++) {
    if (stretchDone(s, st)) continue;
    if (!isOpen(s, st)) return null;
    const open = [0, 1, 2, 3].filter((p) => !inked(s, st, p));
    const p = open.find((q) => (q > 0 && inked(s, st, q - 1)) || (q < 3 && inked(s, st, q + 1)));
    return { s: st, p: p !== undefined ? p : open[0] };
  }
  return null;
}
export const inkedCount = (s) => Object.keys(s.panels).length;
export const sealCount = (s) => Object.values(s.panels).filter((r) => r.seal).length;
// Record a finished panel; returns { first, best, seal, newSeal }.
export function record(s, id, sec, seal) {
  const r = s.panels[id];
  if (!r) { s.panels[id] = { sec, solves: 1, seal }; return { first: true, best: true, seal, newSeal: seal }; }
  const best = sec < r.sec, newSeal = seal && !r.seal;
  r.sec = Math.min(r.sec, sec); r.solves++; r.seal = r.seal || seal;
  return { first: false, best, seal, newSeal };
}
export { panelById };

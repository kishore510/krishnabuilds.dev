// Saved progress (localStorage `chopStallSave`) and the app-wide screen
// state, validated on load by `sanitize` (pure, tested). Fame is everything
// you have ever taken; it adds dishes to the menu. Each dish counts how often
// you have served it (mastered at MASTER). The old Slice Master was a
// different game with per-tab bests, so only its mute setting
// (sessionStorage `sliceMasterMuted`) carries over.
import { DISHES, DISH, menuFor, MASTER } from './data.js';

export const app = { screen: 'title', paused: false };
const KEY = 'chopStallSave';
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
const vol = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);

export function sanitize(v, oldMuted) {
  const s = {
    fame: 0, nights: 0, served: {}, best: { takings: 0, tickets: 0, chain: 0 },
    totals: { tickets: 0, tips: 0, waste: 0, walks: 0, slices: 0, dices: 0, eggs: 0, vip: 0 },
    music: 0.5, sfx: 0.85, reduced: false, muted: oldMuted === '1', hintsSeen: {},
  };
  for (const d of DISHES) s.served[d.id] = 0;
  if (!v || typeof v !== 'object') return s;
  s.fame = int(v.fame, 0, 1e9); s.nights = int(v.nights, 0, 1e6);
  if (v.served && typeof v.served === 'object') for (const d of DISHES) s.served[d.id] = int(v.served[d.id], 0, 1e6);
  if (v.best && typeof v.best === 'object') { s.best.takings = int(v.best.takings, 0, 1e6); s.best.tickets = int(v.best.tickets, 0, 999); s.best.chain = int(v.best.chain, 0, 99); }
  if (v.totals && typeof v.totals === 'object') for (const k of Object.keys(s.totals)) s.totals[k] = int(v.totals[k], 0, 1e9);
  s.music = vol(v.music, s.music); s.sfx = vol(v.sfx, s.sfx);
  s.reduced = !!v.reduced; if ('muted' in v) s.muted = !!v.muted;
  if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
  return s;
}
// a night is over: fold it in. Returns what to celebrate.
export function recordNight(s, night) {
  const before = menuFor(s.fame), wasMastered = Object.keys(DISH).filter((id) => s.served[id] >= MASTER);
  s.nights++;
  s.fame += night.coins;
  for (const [id, n] of Object.entries(night.tonight)) if (DISH[id]) s.served[id] = Math.min(1e6, s.served[id] + n);
  const T = s.totals;
  T.tickets += night.servedTickets; T.tips += night.tips; T.waste += night.waste; T.walks += night.walks;
  T.slices += night.stats.slices; T.dices += night.stats.dices; T.eggs += night.stats.eggs; T.vip += night.stats.vip;
  const news = {
    takings: night.coins > s.best.takings && s.nights > 1,
    unlocked: menuFor(s.fame).filter((id) => !before.includes(id)),
    mastered: Object.keys(DISH).filter((id) => s.served[id] >= MASTER && !wasMastered.includes(id)),
  };
  s.best.takings = Math.max(s.best.takings, night.coins);
  s.best.tickets = Math.max(s.best.tickets, night.servedTickets);
  s.best.chain = Math.max(s.best.chain, night.bestChain);
  return news;
}
function store(kind) { try { return globalThis.window ? window[kind] : null; } catch (e) { return null; } }
export function load() {
  try {
    const ls = store('localStorage'), ss = store('sessionStorage');
    return sanitize(JSON.parse((ls && ls.getItem(KEY)) || 'null'), ss && ss.getItem('sliceMasterMuted'));
  } catch (e) { return sanitize(null); }
}
export const SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }

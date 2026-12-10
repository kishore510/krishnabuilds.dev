// Saved progress (localStorage `chompAlleySave`) and the app-wide screen
// state. Validated on load. The first version kept only a per-tab best for
// a different game (sessionStorage `chompAlleyBestScore_classic`), so only
// its mute setting (`chompAlleyMuted`) carries over.
import { BLOCKS, KEEPSAKES, COATS, RANKS } from './data.js';

export const app = { screen: 'title', paused: false };

const KEY = 'chompAlleySave';
function fresh() {
  return {
    best: 0, bestBlocks: 0, reached: 0, haul: 0, nights: 0, keepsakes: {}, coat: 'grey', startAt: 0,
    totals: { crumbs: 0, pinches: 0, hides: 0, blocks: 0 },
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
      s.best = int(v.best, 0, 1e8); s.bestBlocks = int(v.bestBlocks, 0, 1e4);
      s.reached = int(v.reached, 0, BLOCKS.length - 1); s.haul = int(v.haul, 0, 1e10); s.nights = int(v.nights, 0, 1e7);
      for (const k of KEEPSAKES) if (v.keepsakes && v.keepsakes[k.id]) s.keepsakes[k.id] = true;
      const rank = rankOf(s.haul);
      const coat = COATS.find((c) => c.id === v.coat);
      if (coat && coat.rank <= rank) s.coat = coat.id;
      s.startAt = int(v.startAt, 0, s.reached);
      if (v.totals && typeof v.totals === 'object') for (const k of Object.keys(s.totals)) s.totals[k] = int(v.totals[k], 0, 1e9);
      if (Number.isFinite(v.music)) s.music = Math.max(0, Math.min(1, v.music));
      if (Number.isFinite(v.sfx)) s.sfx = Math.max(0, Math.min(1, v.sfx));
      s.reduced = !!v.reduced; s.muted = !!v.muted;
      if (v.hintsSeen && typeof v.hintsSeen === 'object') s.hintsSeen = Object.fromEntries(Object.keys(v.hintsSeen).slice(0, 40).map((k) => [k, true]));
    } else if (ss) {
      s.muted = ss.getItem('chompAlleyMuted') === '1';
    }
  } catch (e) {}
  return s;
}
export function rankOf(haul) { let r = 0; RANKS.forEach((x, i) => { if (haul >= x.at) r = i; }); return r; }
export let SAVE = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} }
export const coatDef = () => COATS.find((c) => c.id === SAVE.coat) || COATS[0];

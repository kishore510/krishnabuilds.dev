// Structures you build on the plot: a second water butt, the shed's
// lean-to, a cold frame, raised edging round a bed. Pure: no DOM.
import { STRUCT, WATER, TRAY, LEANTO_ROOF, RAISED, BEDS, GRID } from './data.js';
import { spend } from './plot.js';

const r2 = (v) => Math.round(v * 100) / 100;
export const buttCap = (S) => WATER.butt * (S.built?.butt2 ? 2 : 1);
export const roofOf = (S) => WATER.roof + (S.built?.leanto ? LEANTO_ROOF : 0);
export const trayMax = (S) => TRAY.max + (S.built?.frame ? 1 : 0) + (S.built?.greenhouse ? 1 : 0);
export const isRaised = (S, bedId) => !!S.raised?.includes(bedId);

// Build one: `bedId` for raised edging. Costs coins, then most of a morning.
export function build(S, id, bedId) {
  const k = STRUCT[id];
  if (!k) return { ok: false, why: 'what' };
  S.built = S.built || {}; S.raised = S.raised || [];
  if (k.perBed) {
    const b = BEDS.find((q) => q.id === bedId);
    if (!b) return { ok: false, why: 'bed' };
    if (S.raised.includes(b.id)) return { ok: false, why: 'already' };
  } else if (S.built[id]) return { ok: false, why: 'already' };
  if (S.coins < k.price) return { ok: false, why: 'coins' };
  if (S.visit.day < k.day * 0.5 || S.visit.energy < k.energy * 0.5) return { ok: false, why: 'tired' };
  S.coins = r2(S.coins - k.price);
  if (k.perBed) {
    const b = BEDS.find((q) => q.id === bedId);
    S.raised.push(b.id);
    for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) { const c = S.cells[y * GRID.W + x]; c.raised = 1; c.struct = Math.max(c.struct, RAISED.struct); }
  } else {
    // the butt's water is a share of what it holds: keep the litres when it grows
    if (id === 'butt2') S.butt = r2(S.butt / 2);
    if (id === 'greenhouse') S.gh = S.gh || { plants: [], water: 1, seed: 0, saved: 0 };
    S.built[id] = { week: S.week, year: S.year };
  }
  spend(S, { day: k.day, energy: k.energy });
  return { ok: true };
}

// Bots for Crate Stack's balance (node --no-warnings scripts/crate-stack-bot.mjs 20).
// Each plans its drop by looking ahead at the trolley, then lets go with a
// human-sized timing error. `sharp` and `good` read the sway and the wind
// and lean crates against a weak joint; `sloppy` aims at where the top is
// now, ignores both, and never counter-balances.
import { newRun, step, drop, predict, joints, stacked, topOf, DT } from '../games/crate-stack/js/tower.js';

export const LEVELS = {
  sharp: { sigma: 0.010, exact: true, balance: true },
  good: { sigma: 0.022, exact: true, balance: true },
  fair: { sigma: 0.035, exact: true, balance: false },
  sloppy: { sigma: 0.05, exact: false, balance: false },
};
function gauss(rng) { let u = 0, v = 0; while (!u) u = rng(); while (!v) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
export function mulberry(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function aim(r, L) {
  if (!L.balance || r.weak.m > 0.5 || r.weak.j === 0) return 0;
  const js = joints(r.crates), J = js[r.weak.j], dir = Math.sign(J.com - (J.L + J.R) / 2);
  return -dir * topOf(r).w * 0.3;
}
export function plan(r, L, rng) {
  const target = aim(r, L), c = structuredClone(r);
  let best = null;
  for (let i = 0; i < 400; i++) {
    let off;
    if (L.exact) { const p = predict(c); off = p ? p.off : 1e9; }
    else off = c.trolley.x - topOf(c).x;
    const d = Math.abs(off - target);
    if (!best || d < best.d) best = { d, i };
    if (d <= 2) break;
    c.events.length = 0; step(c);
  }
  return r.t + Math.max(0.05, best.i * DT + gauss(rng) * L.sigma);
}
// play a run on to `n` crates (for screenshots; the page's own loop then draws it)
export function forward(r, n, level = 'sharp', seed = 1) {
  const L = LEVELS[level], rng = mulberry(seed);
  let at = null;
  while (!r.over && stacked(r) < n && r.t < 2000) {
    if (r.hook && !r.fall && at === null) at = plan(r, L, rng);
    if (at !== null && r.t >= at) { drop(r); at = null; }
    step(r); r.events.length = 0;
  }
  return r;
}
export function play(level, seed, max = 140) {
  const L = LEVELS[level], rng = mulberry(seed * 7 + 3), r = newRun({ seed });
  let at = null;
  while (!r.over && stacked(r) < max && r.t < 900) {
    if (r.hook && !r.fall && at === null) at = plan(r, L, rng);
    if (at !== null && r.t >= at) { drop(r); at = null; }
    step(r); r.events.length = 0;
  }
  return { n: stacked(r), score: r.score, why: r.why, lost: r.stats.lost, snugs: r.stats.snugs, shapes: r.shapes, t: r.t };
}

if (typeof process !== "undefined" && import.meta.url === `file://${process.argv[1]}`) {
  const N = +process.argv[2] || 10, levels = (process.argv[3] || 'sharp,good,fair,sloppy').split(',');
  for (const lv of levels) {
    const res = []; for (let s = 1; s <= N; s++) res.push(play(lv, s));
    const ns = res.map((x) => x.n).sort((a, b) => a - b), why = {};
    res.forEach((x) => (why[x.why || 'cap'] = (why[x.why || 'cap'] || 0) + 1));
    const sh = {}; res.forEach((x) => x.shapes.forEach((s) => (sh[s] = (sh[s] || 0) + 1)));
    console.log(lv.padEnd(7), 'crates median', ns[N >> 1], 'min', ns[0], 'max', ns[N - 1], 'ends', JSON.stringify(why), 'shapes', JSON.stringify(sh));
  }
}

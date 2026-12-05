// Bots that play Plot Defender through its pure rules, for balance and tests.
//   node --no-warnings scripts/plot-defender-bot.mjs [skills] [seeds]
// skills: good (reads each wave and plants the right helper where it covers
// the most beds, upgrades the busiest), mid (right helpers, plainer spots,
// slower to spend), sloppy (random helpers in random spots, never upgrades),
// idle (plants nothing). Prints the share of harvest kept and the ribbon per plot.
import { PLOTS, OPEN_DAY, HELPERS, HELPER_ORDER, PESTS, RIBBONS } from '../games/plot-defender/js/data.js';
import * as R from '../games/plot-defender/js/rules.js';

// helpers open by the time you reach each plot
export function unlockedFor(plotId) {
  const out = [];
  for (const p of PLOTS) { out.push(...p.unlock); if (p.id === plotId) break; }
  if (plotId === OPEN_DAY.id) return HELPER_ORDER.slice();
  return HELPER_ORDER.filter((k) => out.includes(k));
}

// how much of the beds and the path near them a helper would cover from a spot
function coverage(G, s, kind, pre) {
  const r = HELPERS[kind].lv[0].r;
  let v = 0;
  for (const b of G.beds) {
    const d = Math.hypot(b.x - s.x, b.y - s.y); if (d >= r + 20) continue;
    // beds the coming pests like count for more
    let lure = 1; if (pre) for (const [p, n] of Object.entries(pre)) if (PESTS[p].likes.includes(b.crop) && HELPERS[kind].vs[p] >= 0.8) lure += n * 0.15;
    v += (b.veg + 1) * 2.2 * lure;
  }
  if (Math.hypot(G.barrow.x - s.x, G.barrow.y - s.y) < r + 20) v += G.barrow.veg * 1.5;
  for (const rt of G.M.routes) for (let d = 0; d < rt.len; d += 20) { const q = R.pointAt(rt, d); if (Math.hypot(q.x - s.x, q.y - s.y) < r) v += 0.35; }
  return v;
}
function wantKinds(G, pre) {
  const open = G.unlocked, w = {};
  const add = (k, v) => { if (open.includes(k)) w[k] = (w[k] || 0) + v; };
  for (const [p, n] of Object.entries(pre)) {
    const c = n * (PESTS[p].hp / 8);
    if (p === 'pigeon') { add('scarecrow', c * 1.6); add('bees', c * 1.2); }
    if (p === 'slug') { add('hedgehog', c * 1.6); add('tomcat', c * 0.3); }
    if (p === 'mouse') { add('sprinkler', c * 1.2); add('tomcat', c * 1); add('bees', c * 0.5); }
    if (p === 'mole') { add('hedgehog', c * 1.2); add('tomcat', c * 0.8); }
    if (p === 'rabbit') { add('sprinkler', c * 0.9); add('hedgehog', c * 0.8); add('tomcat', c * 1); add('bees', c * 0.6); }
    if (p === 'badger') { add('hedgehog', c * 0.6); add('tomcat', c * 0.6); add('bees', c * 0.4); }
  }
  return w;
}
function countKind(G, k) { return G.spots.filter((s) => s.h && s.h.kind === k).length; }

export function think(G, skill, r) {
  const next = G.phase === 'prep' ? G.wave + 1 : G.wave;
  if (skill === 'idle' || next < 0) return;
  if (skill === 'sloppy') {
    if (G.phase !== 'prep') return;
    for (let tries = 0; tries < 4; tries++) {
      const free = G.spots.filter((s) => !s.h); if (!free.length) return;
      const k = G.unlocked[Math.floor(r() * G.unlocked.length)];
      if (G.compost < R.helperCost(k) + 15) return;
      R.place(G, free[Math.floor(r() * free.length)].i, k);
    }
    return;
  }
  const pre = R.wavePreview(G, Math.min(next, G.waveCount - 1));
  // also look a wave ahead
  if (next + 1 < G.waveCount) for (const [p, n] of Object.entries(R.wavePreview(G, next + 1))) pre[p] = (pre[p] || 0) + n * 0.5;
  const want = wantKinds(G, pre);
  for (let guard = 0; guard < 12; guard++) {
    // pick the kind we are shortest of
    const kinds = Object.keys(want).sort((a, b) => want[b] / (1 + countKind(G, b) * 1.6) - want[a] / (1 + countKind(G, a) * 1.6));
    const k = kinds[0];
    const free = G.spots.filter((s) => !s.h);
    if (k && free.length && G.compost >= R.helperCost(k)) {
      let spot;
      if (skill === 'good') spot = free.reduce((a, s) => (coverage(G, s, k, pre) > coverage(G, a, k, pre) ? s : a), free[0]);
      else spot = free[Math.floor(r() * free.length)];
      R.place(G, spot.i, k);
      continue;
    }
    if (skill === 'mid' && G.phase !== 'prep') return;
    // upgrade the helper covering the most
    const up = G.spots.filter((s) => s.h && R.upgradeCost(s.h) != null && R.upgradeCost(s.h) <= G.compost);
    if (!up.length) return;
    const s = skill === 'good' ? up.reduce((a, b) => (coverage(G, b, b.h.kind) > coverage(G, a, a.h.kind) ? b : a), up[0]) : up[0];
    R.upgrade(G, s.i);
  }
}

export function play(plotId, skill, seed, opts) {
  opts = opts || {};
  const G = R.newGame({ plot: plotId, seed, unlocked: opts.unlocked || unlockedFor(plotId) });
  const r = R.rng(seed * 31 + 7);
  const maxWaves = opts.maxWaves || 60;
  let tick = 0;
  while (!G.over && G.wave < maxWaves) {
    if (tick % 30 === 0) think(G, skill, r);
    if (G.phase === 'prep' && (G.wave < 0 || skill === 'good')) { think(G, skill, r); R.callWave(G); }
    R.step(G); G.events.length = 0; tick++;
    if (tick > 60 * 60 * 40) break;
  }
  return { G, res: R.result(G) };
}

const isMain = typeof process !== 'undefined' && process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (isMain) {
  const skills = (process.argv[2] || 'good,mid,sloppy,idle').split(',');
  const seeds = +(process.argv[3] || 4);
  const rows = [];
  for (const p of PLOTS) {
    const row = { plot: p.name };
    for (const sk of skills) {
      let pct = 0, rib = 0, strip = 0;
      for (let s = 1; s <= seeds; s++) { const { res, G } = play(p.id, sk, s); pct += res.pct; rib += res.ribbon; if (G.over === 'stripped') strip++; }
      row[sk] = `${Math.round((pct / seeds) * 100)}% r${(rib / seeds).toFixed(1)}${strip ? ' x' + strip : ''}`;
    }
    rows.push(row);
  }
  console.table(rows);
  if (skills.includes('good')) { const { res } = play('open', 'good', 1); console.log('Open Day, good bot: waves', res.waves); }
  console.log('Ribbons:', RIBBONS.map((r, i) => `${i}=${r.name}`).join(', '));
}

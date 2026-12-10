// A bot that plays Chomp Alley's rules (games/chomp-alley/js/alley.js) for
// balance checks. Skills differ in how often they think, how wide a berth
// they give the hunters, whether they hide and use the pocket, and how
// often they blunder.
//
//   node --no-warnings scripts/chomp-alley-bot.mjs 8 careful,decent,sloppy
import * as R from '../games/chomp-alley/js/alley.js';
import { STEP, COLS, ROWS } from '../games/chomp-alley/js/data.js';

export const SKILLS = {
  careful: { think: 0.06, berth: 1, hide: true, items: true, blunder: 0.004, magpie: true },
  decent: { think: 0.12, berth: 0.6, hide: true, items: true, blunder: 0.015, magpie: true },
  sloppy: { think: 0.25, berth: 0.3, hide: false, items: false, blunder: 0.05, magpie: false },
};
const key = (r, c) => r * COLS + c;

function near(a) { return a.t > 0.5 ? [a.r + R.DR[a.dir], a.c + R.DC[a.dir]] : [a.r, a.c]; }

// Nib's neighbours, drainpipes included
function nbrs(n, r, c) {
  const out = [];
  for (let d = 0; d < 4; d++) {
    const nr = r + R.DR[d], nc = c + R.DC[d];
    if (R.open(n, nr, nc, 'p')) out.push([nr, nc]);
  }
  const ch = R.tileAt(n.m, r, c);
  if ((ch === 'a' || ch === 'b') && n.m.pipes.a && n.m.pipes.b) out.push(n.m.pipes[ch === 'a' ? 'b' : 'a']);
  return out;
}
// seconds for Nib to reach each tile, and the first step towards it
function nibMap(n, from, ok) {
  const N = ROWS * COLS, d = new Int16Array(N).fill(-1), first = new Int16Array(N).fill(-1);
  const s0 = key(from[0], from[1]); d[s0] = 0;
  const q = [s0];
  for (let i = 0; i < q.length; i++) {
    const k = q[i], r = Math.floor(k / COLS), c = k % COLS;
    if (k !== s0 && R.tileAt(n.m, r, c) === 'B') continue; // a bin is an end
    for (const [nr, nc] of nbrs(n, r, c)) {
      const nk = key(nr, nc); if (d[nk] >= 0) continue;
      if (ok && !ok(nk, d[k] + 1)) continue;
      d[nk] = d[k] + 1; first[nk] = k === s0 ? nk : first[k]; q.push(nk);
    }
  }
  return { d, first };
}
// seconds for the nearest harmful hunter to reach each tile
function hunterTime(n) {
  const N = ROWS * COLS, t = new Float32Array(N).fill(99);
  for (const h of n.hunters) {
    if (h.kind === 'magpie') {
      if (h.state === 'mark' || h.state === 'ground') t[key(h.ty, h.tx)] = Math.min(t[key(h.ty, h.tx)], h.state === 'mark' ? h.stateT : 0);
      continue;
    }
    if (!R.isHarmful(h)) continue;
    const sp = h.state === 'pounce' ? 12 : 5.2;
    const [hr, hc] = near(h);
    const dm = R.distMap(n, hr, hc);
    for (let k = 0; k < N; k++) if (dm[k] >= 0) t[k] = Math.min(t[k], dm[k] / sp + (h.state === 'rest' || h.state === 'tired' ? 0.6 : 0));
    if (h.kind === 'cat' && h.state === 'crouch') {
      let r = h.r, c = h.c;
      for (let i = 0; i < 5; i++) { r += R.DR[h.pounceDir]; c += R.DC[h.pounceDir]; if (R.tileAt(n.m, r, c) === '#') break; t[key(r, c)] = 0; }
    }
  }
  return t;
}
function dirTo(n, from, k) {
  const r = Math.floor(k / COLS), c = k % COLS;
  for (let d = 0; d < 4; d++) if (from[0] + R.DR[d] === r && from[1] + R.DC[d] === c) return d;
  // through a pipe: keep going the way into the edge
  for (let d = 0; d < 4; d++) if (!R.open(n, from[0] + R.DR[d], from[1] + R.DC[d], 'p')) { const ch = R.tileAt(n.m, from[0], from[1]); if (ch === 'a' && d === 3) return 3; if (ch === 'b' && d === 1) return 1; }
  return null;
}

export function think(n, sk, rand) {
  const p = n.p;
  if (n.phase !== 'play') return;
  if (p.hidden) {
    const threat = n.hunters.some((h) => h.kind !== 'magpie' && R.isHarmful(h) && Math.abs(h.r - p.r) + Math.abs(h.c - p.c) <= 4);
    if ((!threat && p.hideT > 1.0) || p.hideT > 5.5) R.setWant(n, p.exitDir);
    return;
  }
  // commit to a way between tiles
  if (p.moving && p.t > 0 && p.t <= 0.5) return;
  const here = near(p);
  if (p.moving && 'BG'.includes(R.tileAt(n.m, here[0], here[1]))) return; // diving into a bin, or out of the gate
  const ht = hunterTime(n);
  const speed = 6.2 * (n.pepperT > 0 ? 1.45 : 1);
  const margin = sk.berth * 0.14;
  const blunder = rand() < sk.blunder * 8;
  // only through tiles Nib reaches well before any hunter
  const nm = nibMap(n, here, (k, d) => blunder || d / speed + margin < ht[k]);
  const safe = (k) => nm.d[k] >= 0;
  // safe all the way: walk back from k
  const N = ROWS * COLS;
  const chased = n.hunters.filter((h) => h.kind !== 'magpie' && R.isHarmful(h) && h.state === 'chase');
  const closest = Math.min(...[...ht].filter((x, i) => true).slice(0, 1), ...n.hunters.filter((h) => h.kind !== 'magpie' && R.isHarmful(h)).map((h) => Math.abs(h.r - here[0]) + Math.abs(h.c - here[1])), 99);
  if (sk.items && n.pocket) {
    if (n.pocket === 'banger' && closest <= 2) R.useItem(n);
    else if (n.pocket === 'pepper' && chased.length && closest <= 4) R.useItem(n);
    else if (n.pocket === 'bait' && n.hunters.some((h) => (h.kind === 'dog' || h.kind === 'cat') && h.state === 'chase')) R.useItem(n);
    else if (n.pocket === 'brolly' && (closest <= 2 || n.hunters.some((h) => h.kind === 'magpie' && h.state === 'mark'))) R.useItem(n);
  }
  // rank every reachable tile
  let best = -1e9, bestK = -1;
  for (let k = 0; k < N; k++) {
    if (nm.d[k] <= 0) continue;
    const r = Math.floor(k / COLS), c = k % COLS, ch = R.tileAt(n.m, r, c);
    // the whole way must be safe-ish: check the first step and the tile
    if (!safe(k) || !safe(nm.first[k])) continue;
    let v = -nm.d[k];
    if (n.gateOpen) { if (ch === 'G') v += 200; }
    else if (n.crumbs[k]) v += 40;
    if (n.keepsake && n.keepsake.r === r && n.keepsake.c === c) v += 50;
    if (sk.items && !n.pocket && n.items.some((i) => i.r === r && i.c === c)) v += 45;
    if (n.hunters.some((h) => h.state === 'stunned' && h.stunT > nm.d[k] / speed + 0.3 && near(h)[0] === r && near(h)[1] === c)) v += 80;
    // a corner feast is worth more with hunters about; scared ones are prey
    if (n.crumbs[k] === 2 && !n.boldT && (closest <= 6 || chased.length)) v += 40;
    if (n.boldT > nm.d[k] / speed + 0.4 && n.hunters.some((h) => h.state === 'scared' && near(h)[0] === r && near(h)[1] === c)) v += 70;
    if (ch === 'B') v += sk.hide && chased.length && ht[k] < 3 ? 60 : -100;
    v += Math.min(ht[k], 3) * 2; // prefer room
    if (v > best) { best = v; bestK = k; }
  }
  if (bestK < 0) {
    // nothing safe: the tile next door with the most time in hand
    let bv = -1e9;
    const all = nibMap(n, here);
    for (let k = 0; k < N; k++) if (all.d[k] === 1) { const v = ht[k] - (blunder ? 0 : rand() * 0.1); if (v > bv) { bv = v; bestK = k; } }
    if (bestK < 0) return;
    const d = dirTo(n, here, bestK); if (d != null) R.setWant(n, d); return;
  }
  const d = dirTo(n, here, nm.first[bestK]);
  if (d != null) R.setWant(n, d);
}

export function play(seed, skill = 'decent', start = 0, maxBlocks = 5, maxTime = 900) {
  const sk = SKILLS[skill];
  const n = R.newNight({ seed, start });
  let a = 0, s = seed * 7 + 3;
  const rand = R.rng(s);
  const log = [];
  for (let i = 0; i < maxTime / STEP && !n.over; i++) {
    a += STEP;
    if (a >= sk.think) { a = 0; think(n, sk, rand); }
    R.step(n);
    for (const e of n.events) if (['caught', 'clear', 'over'].includes(e.type)) log.push({ t: +n.time.toFixed(1), type: e.type, bi: n.bi, kind: e.kind });
    n.events.length = 0;
    if (n.stats.blocks >= maxBlocks) break;
  }
  return { score: n.score, blocks: n.stats.blocks, bi: n.bi, stats: n.stats, lives: n.lives, time: n.time, over: n.over, log, found: n.found };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const runs = +(process.argv[2] || 6), skills = (process.argv[3] || 'careful,decent,sloppy').split(',');
  for (const sk of skills) {
    const res = [];
    for (let i = 1; i <= runs; i++) res.push(play(i * 101, sk, 0, 10));
    const blocks = res.map((r) => r.blocks);
    const caughtBy = {};
    for (const r of res) for (const l of r.log) if (l.type === 'caught') caughtBy[l.kind] = (caughtBy[l.kind] || 0) + 1;
    console.log(`${sk.padEnd(8)} blocks ${blocks.join(' ')}  avg score ${Math.round(res.reduce((s, r) => s + r.score, 0) / runs)}  avg time ${Math.round(res.reduce((s, r) => s + r.time, 0) / runs)}s  caught by ${JSON.stringify(caughtBy)}  pinches ${res.reduce((s, r) => s + r.stats.pinches, 0)} hides ${res.reduce((s, r) => s + r.stats.hides, 0)}`);
  }
}

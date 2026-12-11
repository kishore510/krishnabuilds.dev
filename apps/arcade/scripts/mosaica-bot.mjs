// A headless player for Mosaica's rules, for balance checks and tests.
// `node --no-warnings scripts/mosaica-bot.mjs [firings] [profiles] [kilns]`
// Profiles: good (weighs holes, height and rows, turns pieces, mends wisely),
// mid (any of its three best drops, now and then any legal drop), sloppy
// (often any legal drop without turning, mends only when stuck).
import { newFiring, drop, mend, moves, mendable, turns, landing, tilesIn, quench } from '../games/mosaica/js/rules.js';
import { COLS, ROWS, KILNS } from '../games/mosaica/js/data.js';

export const PROFILES = {
  good: { random: 0, top: 1, mendAt: 5, cap: 2000 },
  mid: { random: 0.06, top: 3, mendAt: 4, cap: 2000 },
  sloppy: { random: 0.3, top: 4, mendAt: 99, cap: 2000 },
};

function place(board, sh, col, y) {
  const b = board.map((r) => r.slice());
  for (const [r, c] of sh.cells) b[y + r][col + c] = 'x';
  let rows = 0;
  for (let r = 0; r < ROWS; r++) if (b[r].every((c) => c)) { rows++; b.splice(r, 1); b.unshift(new Array(COLS).fill('')); }
  return { b, rows };
}
function score(b, rows) {
  let holes = 0, agg = 0, bump = 0, maxH = 0, prev = null, covered = 0;
  for (let c = 0; c < COLS; c++) {
    let top = ROWS;
    for (let r = 0; r < ROWS; r++) if (b[r][c]) { top = r; break; }
    const h = ROWS - top; agg += h; maxH = Math.max(maxH, h);
    for (let r = top + 1; r < ROWS; r++) if (!b[r][c]) { holes++; covered += r - top; }
    if (prev != null) bump += Math.abs(h - prev); prev = h;
  }
  // nearly full rows are worth keeping open for a gold seam
  let near = 0; for (const row of b) { const n = tilesIn(row); if (n >= COLS - 1) near++; }
  return rows * 3.2 - holes * 3.6 - covered * 0.15 - agg * 0.45 - bump * 0.35 - Math.max(0, maxH - 7) * 2.5 + near * 0.3;
}
function ranked(F) {
  return moves(F).map((m) => {
    const p = F.tray[m.slot], sh = turns(p.id)[m.rot];
    const { b, rows } = place(F.board, sh, m.col, m.y);
    return { ...m, s: score(b, rows) };
  }).sort((a, b) => b.s - a.s);
}

export function playFiring(seed, profile = 'good', kiln = 'terracotta') {
  const P = PROFILES[profile], F = newFiring({ seed, kiln });
  let r = seed * 7 + 3;
  const rnd = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
  while (!F.over && F.drops < P.cap) {
    const ms = moves(F);
    // gold: mend a low row once the stack is high, or whenever stuck
    const mr = mendable(F);
    const height = ROWS - F.board.findIndex((row) => row.some((c) => c));
    if (mr.length && (!ms.length || height >= ROWS - (12 - P.mendAt) - 3)) { mend(F, mr[mr.length - 1]); continue; }
    if (!ms.length) break;
    if (rnd() < P.random) {
      const pool = profile === 'sloppy' ? ms.filter((m) => m.rot === F.tray[m.slot].rot) : ms;
      const m = (pool.length ? pool : ms)[Math.floor(rnd() * (pool.length || ms.length))];
      drop(F, m.slot, m.col, m.rot);
    } else { const R = ranked(F), m = R[Math.floor(rnd() * Math.min(P.top, R.length))]; drop(F, m.slot, m.col, m.rot); }
  }
  if (!F.over) quench(F);
  return { score: F.score, rows: F.rows, drops: F.drops, heat: F.heat, why: F.why, stats: F.stats, fired: F.fired };
}

const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const n = +(process.argv[2] || 30), profs = (process.argv[3] || 'good,mid,sloppy').split(','), kilns = (process.argv[4] || KILNS.map((k) => k.id).join(',')).split(',');
  for (const k of kilns) for (const pr of profs) {
    const res = []; for (let i = 1; i <= n; i++) res.push(playFiring(i * 31 + 7, pr, k));
    const rows = res.map((x) => x.rows), sc = res.map((x) => x.score), dr = res.map((x) => x.drops);
    const avg = (a) => Math.round(a.reduce((s, v) => s + v, 0) / a.length);
    const whys = {}; res.forEach((x) => (whys[x.why] = (whys[x.why] || 0) + 1));
    console.log(`${k.padEnd(10)} ${pr.padEnd(6)} rows med ${pct(rows, 0.5)} p10 ${pct(rows, 0.1)} p90 ${pct(rows, 0.9)} | score med ${pct(sc, 0.5)} | drops ${avg(dr)} | heat ${avg(res.map((x) => x.heat))} sets ${avg(res.map((x) => x.stats.sets))} golds ${avg(res.map((x) => x.stats.golds))} ash ${avg(res.map((x) => x.stats.ash))} | ${JSON.stringify(whys)}`);
  }
}

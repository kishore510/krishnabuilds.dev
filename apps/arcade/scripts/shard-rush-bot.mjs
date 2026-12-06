// Shard Rush bots, for balance and the tests. They play through the rules
// only. `good` looks one move ahead (on a copy of the bench with different
// new shards, so it can't peek at what will fall) and picks the move that
// lights the most panes, valuing specials; `mid` does that two moves in
// three and otherwise plays any legal move; `sloppy` always plays any legal
// move.
//   node --no-warnings scripts/shard-rush-bot.mjs good,mid,sloppy 20
import { WINDOWS } from '../games/shard-rush/js/data.js';
import * as R from '../games/shard-rush/js/rules.js';

function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const SPV = { h: 3, v: 3, nova: 4.5, prism: 7 };
export function evalMove(L, move, rnd) {
  const b = R.clone(L.board, Math.floor(rnd() * 1e9));
  const out = R.play(b, move[0], move[1]);
  if (!out.ok) return -1;
  const need = R.needs(L.win).slice();
  let v = 0;
  for (const s of out.steps) {
    for (const g of s.cleared) {
      if (g.c < 0) { v += 0.6; continue; }
      if (need[g.c] > 0) { v += 1; need[g.c]--; } else v += 0.1;
    }
    v += s.melted.length * 0.5;
    for (const m of s.made) v += SPV[m.sp] * (need[m.c] > 0 ? 1 : 0.6);
  }
  // low on the bench sets up more cascades
  v += Math.max(R.rc(move[0])[0], R.rc(move[1])[0]) * 0.05;
  return v;
}
export function chooseMove(L, skill, rnd) {
  const moves = R.findMoves(L.board);
  if (!moves.length) return null;
  const careless = skill === 'sloppy' || (skill === 'mid' && rnd() < 0.34);
  if (careless) return moves[Math.floor(rnd() * moves.length)];
  let best = moves[0], bv = -Infinity;
  for (const m of moves) { const v = evalMove(L, m, rnd); if (v > bv) { bv = v; best = m; } }
  return best;
}
export function playLevel(spec, seed, skill) {
  const L = R.newLevel(spec, seed), rnd = mulberry(seed * 7 + 3);
  let guard = 0;
  while (L.state === 'play' && guard++ < 200) {
    const m = chooseMove(L, skill, rnd);
    if (!m) break;
    R.levelMove(L, m[0], m[1]);
  }
  return { won: L.state === 'won', left: L.moves, panesLeft: L.win.left, total: L.win.total, radiant: R.isRadiant(L) };
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const skills = (process.argv[2] || 'good,mid,sloppy').split(',');
  const runs = +(process.argv[3] || 20);
  console.log('window'.padEnd(12), skills.map((s) => s.padStart(22)).join(''));
  for (const w of WINDOWS) {
    const cols = skills.map((sk) => {
      let won = 0, rad = 0, left = 0, panes = 0;
      for (let s = 1; s <= runs; s++) { const r = playLevel(w, s * 101 + 7, sk); won += r.won; rad += r.radiant; left += r.won ? r.left : 0; panes += r.panesLeft; }
      return `${Math.round((won / runs) * 100)}% r${Math.round((rad / runs) * 100)}% ml${(left / Math.max(1, won)).toFixed(1)} pl${(panes / runs).toFixed(0)}`.padStart(22);
    });
    console.log(w.id.padEnd(12), cols.join(''), ` (${R.newWindow(w.pic).total} panes, ${w.moves} moves)`);
  }
}

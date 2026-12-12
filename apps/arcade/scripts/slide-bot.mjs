// Slide players for balance: how many moves each kind of player takes on the
// bank's scrambles, and which focus that earns.
//   optimal   the shortest line (par)
//   careful   a near-shortest line (weighted search, w 1.4)
//   casual    a looser plan (w 3), as someone who sees the next few moves
//   sloppy    a plan (w 2), but a third of its moves are random slides
//   wander    half its moves random: someone still learning
// `node --no-warnings scripts/slide-bot.mjs [scrambles per size]`
import { fileURLToPath } from 'node:url';
import * as L from '../games/slide/js/logic.js';
import { BANK, decode } from '../games/slide/js/bank.js';
import { FOCUS } from '../games/slide/js/data.js';

export function play(start, kind, rand) {
  const b = start.slice(); let moves = 0, plan = [];
  const noise = kind === 'sloppy' ? 0.33 : kind === 'wander' ? 0.5 : 0;
  const w = kind === 'careful' ? 1.4 : kind === 'casual' ? 3 : 2;
  while (!L.isSolved(b) && moves < 3000) {
    if (noise && rand() < noise) { const nb = L.neighbours(L.sizeOf(b), b.indexOf(0)); L.slide(b, nb[Math.floor(rand() * nb.length)]); moves++; plan = []; continue; }
    if (!plan.length) plan = L.quick(b, w, 300000) || L.quick(b, 5, 600000) || [];
    const cell = plan.shift(); if (cell === undefined) break; L.slide(b, cell); moves++;
  }
  return moves;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const per = +(process.argv[2] || 12), rand = L.rng(42);
  for (const n of [3, 4, 5]) {
    const rows = {};
    for (const kind of ['careful', 'casual', 'sloppy', 'wander']) rows[kind] = { moves: [], f: [0, 0, 0, 0] };
    for (let i = 0; i < Math.min(per, BANK[n].length); i++) {
      const [s, par] = BANK[n][i], b = decode(s);
      for (const kind of Object.keys(rows)) { const m = play(b, kind, rand); rows[kind].moves.push(m / par); rows[kind].f[L.focusFor(m, par, FOCUS[n])]++; }
    }
    console.log(`${n} x ${n}`);
    for (const [kind, r] of Object.entries(rows)) { const ms = r.moves.sort((a, b) => a - b); console.log(`  ${kind.padEnd(8)} median ${ms[ms.length >> 1].toFixed(2)} x par   sharp ${r.f[3]}  clear ${r.f[2]}  soft ${r.f[1]}`); }
  }
}

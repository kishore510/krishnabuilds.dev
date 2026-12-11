// Sudoku players for balance: how far each kind of player gets in each grade.
//   logician  places the solver's next digit each move (earns every bell it needs)
//   scanner   places any cell that is a single right now, in no order;
//             when there is none, the solver's next digit
//   spotter   only ever spots singles; when stuck, guesses a cell with the
//             fewest candidates left (and backs out when it clashes)
// `node --no-warnings scripts/sudoku-bot.mjs [grids per grade]` prints, per
// grade: clues, how much of the grid singles alone fill before the first
// stall, the spotter's wrong digits, and which bells the logician and the
// scanner rang.
import { fileURLToPath } from 'node:url';
import * as L from '../games/sudoku/js/logic.js';
import * as P from '../games/sudoku/js/puzzle.js';
import { BANK } from '../games/sudoku/js/bank.js';

export function playGrid(grade, idx, tf, kind = 'logician', rand = L.rng(tf)) {
  const G = P.newGame(grade, idx, tf);
  let wrong = 0, stall = -1, moves = 0, ms = 0;
  const gaps0 = G.board.filter((d) => !d).length;
  while (!G.done && moves < 400) {
    moves++;
    const t0 = Date.now();
    if (kind === 'scanner') {
      const g = P.correctGrid(G), c = L.candidates(g), ready = [];
      for (let i = 0; i < 81; i++) if (!g[i] && (L.pop(c[i]) === 1 || L.HOUSES_OF[i].some((h) => L.HOUSES[h].every((j) => j === i || !(c[j] & (1 << G.sol[i])))))) ready.push(i);
      const i = ready.length ? ready[Math.floor(rand() * ready.length)] : L.hintFrom(g).place[0];
      P.placeDigit(G, i, G.sol[i]);
    } else if (kind === 'logician') {
      const h = L.hintFrom(P.correctGrid(G)); if (!h) break;
      P.placeDigit(G, h.place[0], h.place[1]);
    } else {
      const s = L.state(G.board);
      const st = L.nextStep(s, 2);
      if (st) { P.placeDigit(G, st.place[0], st.place[1]); }
      else {
        if (stall < 0) stall = 1 - G.board.filter((d) => !d).length / gaps0;
        // guess: the emptiest choice, a random candidate
        let best = -1, bc = 10;
        for (let i = 0; i < 81; i++) if (!G.board[i]) { const k = L.pop(s.c[i]); if (k && k < bc) { bc = k; best = i; } }
        if (best < 0) { // a dead end from an earlier wrong guess: take one back
          const bad = P.wrongCells(G); if (!bad.length) break; P.eraseCell(G, bad[0]); continue;
        }
        const ds = L.digitsOf(s.c[best]), d = ds[Math.floor(rand() * ds.length)];
        const r = P.placeDigit(G, best, d);
        if (!r.right) wrong++;
      }
    }
    ms += Date.now() - t0;
  }
  return { solved: G.done, credits: G.credits, hunches: G.hunches, wrong, stall: stall < 0 ? 1 : stall, moves, ms, givens: 81 - gaps0 };
}

const fmtB = (b, n) => b.map((c, t) => (t && c ? `${t}:${(c / n).toFixed(1)}` : '')).filter(Boolean).join(' ');
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = +(process.argv[2] || 20);
  for (const g of [1, 2, 3, 4, 5]) {
    let giv = 0, stall = 0, wrong = 0, solvedS = 0, ms = 0, moves = 0;
    const bells = Array(10).fill(0), sbells = Array(10).fill(0);
    for (let k = 0; k < n; k++) {
      const a = playGrid(g, k % BANK[g].length, 7 + k, 'logician');
      a.credits.forEach((c, t) => (bells[t] += c)); ms += a.ms; moves += a.moves; giv += a.givens;
      playGrid(g, k % BANK[g].length, 7 + k, 'scanner').credits.forEach((c, t) => (sbells[t] += c));
      const b = playGrid(g, k % BANK[g].length, 7 + k, 'spotter');
      stall += b.stall; wrong += b.wrong; solvedS += b.solved ? 1 : 0;
    }
    console.log(`Grade ${g}: clues ${(giv / n).toFixed(1)} · singles fill ${(100 * stall / n).toFixed(0)}% before a stall · spotter ${(wrong / n).toFixed(1)} wrong digits a grid`
      + ` · logician ${(ms / moves).toFixed(1)} ms a move · bells ${fmtB(bells, n)} · scanner's ${fmtB(sbells, n)}`);
  }
}

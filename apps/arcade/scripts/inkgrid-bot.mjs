// Inkgrid players for balance, on every panel of the scroll, played through
// puzzle.js as the game does (auto-crossing lines that match their clue).
//   logician  works one line at a time from what it has down; never guesses
//   steady    the logician, but every so often inks a square on a hunch
//   sloppy    a hunch on a third of its turns; asks for a hint when stuck
// Prints hints needed and strokes per stretch, with and without the
// neighbours' edges carried in.
// `node --no-warnings scripts/inkgrid-bot.mjs`
import { fileURLToPath } from 'node:url';
import * as L from '../games/inkgrid/js/logic.js';
import * as Pz from '../games/inkgrid/js/puzzle.js';
import { STRETCHES } from '../games/inkgrid/js/scroll.js';

const HUNCH = { logician: 0, steady: 0.06, sloppy: 0.33 };
// one turn's cells, applied as the board would; returns whether it finished
function stroke(G, cells) {
  Pz.apply(G, cells, false);
  for (const ln of Pz.refreshLines(G)) Pz.apply(G, Pz.crossBlanks(G, ln.type, ln.i), true);
  return Pz.isSolved(G);
}
export function play(s, p, kind, rand, carry) {
  const G = Pz.newGame(s, p, carry), n = G.H;
  let hints = 0, strokes = 0;
  while (!Pz.isSolved(G) && strokes < 2000) {
    strokes++;
    if (rand() < HUNCH[kind]) {
      const open = []; for (let i = 0; i < n * n; i++) if (G.cells[i] === 0) open.push(i);
      if (open.length) { if (stroke(G, [{ i: open[Math.floor(rand() * open.length)], v: 1 }])) break; continue; }
    }
    const know = Int8Array.from(G.cells, (v) => (v === 1 ? 1 : v === 2 ? 0 : -1));
    const d = L.nextLine(know, G.clues, n, n);
    if (d && !d.bad) { if (stroke(G, d.cells.map((x) => ({ i: x.idx, v: x.v ? 1 : 2 })))) break; continue; }
    // stuck, or its own squares don't add up: a hint (two taps: see it, do it)
    const h = Pz.hintFrom(G); hints++; G.hinted = true;
    if (stroke(G, h.cells.map((x) => ({ i: x.idx, v: x.v })))) break;
  }
  return { solved: Pz.isSolved(G), hints, strokes };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rand = L.rng(7);
  for (const carried of [false, true]) {
    console.log(carried ? '\nWith both neighbours finished (edges carried in):' : 'Fresh panels (no edges carried):');
    STRETCHES.forEach((st, s) => {
      const out = [];
      for (const kind of ['logician', 'steady', 'sloppy']) {
        let h = 0, k = 0, clean = 0, runs = 0;
        for (let rep = 0; rep < (kind === 'logician' ? 1 : 10); rep++) for (let p = 0; p < 4; p++) {
          const r = play(s, p, kind, rand, carried ? { left: p > 0, right: p < 3 } : null);
          if (!r.solved) throw new Error(`${kind} failed ${st.id} ${p}`);
          h += r.hints; k += r.strokes; runs++; if (!r.hints) clean++;
        }
        out.push(`${kind} ${(h / runs).toFixed(1)} hints, ${(k / runs).toFixed(0)} strokes, ${Math.round((clean / runs) * 100)}% sealed`);
      }
      console.log(`${st.name.padEnd(10)} ${st.rows.length}x${st.rows.length}  ${out.join(' | ')}`);
    });
  }
}

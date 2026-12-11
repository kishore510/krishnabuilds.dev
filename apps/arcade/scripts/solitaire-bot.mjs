// Balance check for Solitaire: plays the game's own winnable deals with
// players of different care, and reports how often each wins and how
// their move counts compare with par.
//   node --no-warnings scripts/solitaire-bot.mjs [deals] [draw]
// Players: `solver` replays the solver's line (par itself); `careful`
// plays greedily by the usual priorities (home, turn a card over, waste to
// the table, draw) and looks one step ahead for a card it frees; `casual`
// takes the first move it sees, and `sloppy` a random legal one, a third
// of the time. Everyone stops after three passes of the stock without a
// table move.
import * as R from '../games/solitaire/js/rules.js';
import { findDeal } from '../games/solitaire/js/feats.js';

export function rand(seed) { return R.rng(seed); }
export function score(s, mv) {
  const p = R.parse(mv);
  if (p.k !== 'M') return -1;
  let v = 0;
  if (p.from[0] === 'f') return -5;
  if (p.to[0] === 'f') {
    if (p.from[0] !== 't') return 50;
    const col = s.tab[+p.from[1]], under = col[col.length - 2];
    return under && !under.up ? 95 : 50;
  }
  if (p.from[0] === 't') {
    const col = s.tab[+p.from[1]], under = col[col.length - p.n - 1];
    if (under && !under.up) v += 40 + col.filter((x) => !x.up).length;
    else if (!under) v += R.rankOf(col[col.length - p.n].c) === 13 ? -50 : 8; // emptying a column
    else if (p.to[0] === 't') v += under.up && R.canFound(s, under.c) ? 30 : -30; // frees a card to go home, or just shuffles runs about
  }
  if (p.from === 'w') v += 20;
  if (p.to[0] === 't' && s.tab[+p.to[1]].length === 0 && p.from[0] === 't' && s.tab[+p.from[1]].length === p.n) v -= 60;
  return v;
}
export function playDeal(seed, draw, kind, line) {
  const g = R.newGame(seed, draw), r = rand(seed ^ 0x9e37);
  if (kind === 'solver') { for (const mv of line) R.play(g, mv); return { won: R.isWon(g.s), moves: g.stats.moves }; }
  let idle = 0, guard = 0;
  while (!R.isWon(g.s) && guard++ < 2000) {
    const moves = R.legalMoves(g.s).filter((m) => m !== 'D' && m !== 'R');
    let pick = null;
    if (kind === 'sloppy' && moves.length && r() < 0.33) pick = moves[Math.floor(r() * moves.length)];
    else {
      let best = 0;
      for (const mv of moves) {
        let v = score(g.s, mv);
        if (kind === 'casual') v = v > 0 ? 1 : v;
        if (v > best) { best = v; pick = mv; }
      }
    }
    if (pick) { R.play(g, pick); idle = 0; continue; }
    const st = g.s.stock.length ? 'D' : g.s.waste.length ? 'R' : null;
    if (!st) break;
    if (st === 'R' && ++idle > 3) break;
    R.play(g, st);
  }
  return { won: R.isWon(g.s), moves: g.stats.moves };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const N = +process.argv[2] || 60, draw = +process.argv[3] || 1;
  const kinds = ['solver', 'careful', 'casual', 'sloppy'];
  const res = Object.fromEntries(kinds.map((k) => [k, { won: 0, under: 0, over: [] }]));
  for (let i = 0; i < N; i++) {
    const d = findDeal(1000 + i * 7, draw);
    for (const k of kinds) {
      const o = playDeal(d.seed, draw, k, d.line), r = res[k];
      if (o.won) { r.won++; if (o.moves <= d.par) r.under++; r.over.push(o.moves - d.par); }
    }
  }
  for (const k of kinds) {
    const r = res[k], o = r.over.sort((a, b) => a - b);
    console.log(`${k.padEnd(8)} wins ${String(Math.round((100 * r.won) / N)).padStart(3)}%  at/under par ${String(Math.round((100 * r.under) / Math.max(1, r.won))).padStart(3)}% of wins  moves vs par: median ${o.length ? (o[o.length >> 1] > 0 ? '+' : '') + o[o.length >> 1] : '-'}`);
  }
}

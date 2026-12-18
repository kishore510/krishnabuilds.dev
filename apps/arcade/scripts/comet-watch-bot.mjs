// Comet Watch bots, for balance: play skies through the pure rules in
// games/comet-watch/js/logic.js the way three kinds of player would.
//   logician: works out every cloud, never guesses (needs no hints)
//   steady:   works it out, but sweeps on a hunch now and then
//   sloppy:   sweeps on a hunch a fifth of the time
// `node scripts/comet-watch-bot.mjs` prints a table for each field.
import * as L from '../games/comet-watch/js/logic.js';
import { FIELDS, FREE } from '../games/comet-watch/js/sky.js';

const STYLES = { logician: 0, steady: 0.04, sloppy: 0.2 };
// Plays one sky; returns { won, cracks, moves }.
export function play(field, seed, style) {
  const r = L.rng(seed * 31 + 7), hunch = STYLES[style] ?? style;
  const G = L.newGame(field, seed, { kind: 'free' });
  let moves = 0;
  while (!G.over && moves < 2000) {
    moves++;
    const hidden = []; for (let i = 0; i < G.st.length; i++) if (G.st[i] === 0) hidden.push(i);
    // a hunch: sweep a cloud next to the open sky without working it out
    if (r() < hunch) {
      const edge = hidden.filter((i) => G.nb[i].some((j) => G.st[j] === 1));
      const pool = edge.length ? edge : hidden;
      L.sweep(G, pool[Math.floor(r() * pool.length)]);
      continue;
    }
    const h = L.hintFor(G);
    if (!h) break;
    if (h.act === 'unmark') L.toggleMark(G, h.cells[0]);
    else if (h.act === 'mark') for (const j of h.cells) L.toggleMark(G, j);
    else for (const j of h.cells) L.sweep(G, j);
  }
  return { won: G.over === 'won', cracks: G.cracks, moves };
}
export function table(n = 60) {
  const out = {};
  for (const f of FREE) {
    out[f] = {};
    for (const st of Object.keys(STYLES)) {
      let won = 0, cracks = 0;
      for (let s = 1; s <= n; s++) { const res = play(FIELDS[f], s * 104729 + 13, st); won += res.won; cracks += res.cracks; }
      out[f][st] = { won: won / n, cracks: cracks / n };
    }
  }
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const t = table(+process.argv[2] || 80);
  for (const f of Object.keys(t)) console.log(f.padEnd(5), Object.entries(t[f]).map(([k, v]) => `${k} ${(v.won * 100).toFixed(0)}% won, ${v.cracks.toFixed(2)} cracks`).join(' | '));
}

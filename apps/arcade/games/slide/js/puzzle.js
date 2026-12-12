// A slide in play: the bank scramble, the tiles, moves, the clock and what
// has lit. Pure; board.js draws it and feeds it taps.
import * as L from './logic.js';
import { BANK, decode } from './bank.js';
import { FOCUS } from './data.js';

export function newGame(n, idx, plate, art) {
  const [s, par] = BANK[n][idx];
  const board = decode(s);
  return { n, idx, par, plate, art: art || plate, board, moves: 0, sec: 0, hinted: false, peeks: 0, done: false, lit: litMask(board) };
}
export function fromSave(g) {
  const par = BANK[g.n][g.idx][1];
  return { n: g.n, idx: g.idx, par, plate: g.plate, art: g.art, board: g.board.slice(), moves: g.moves, sec: g.sec, hinted: g.hinted, peeks: g.peeks, done: false, lit: litMask(g.board) };
}
export const litMask = (b) => b.map((v, i) => v !== 0 && v === i + 1);
// Tap cell i: slide its line toward the gap. Returns { moved: [[from,to],...],
// lit: [cells that just lit], unlit: [cells that went dark], rows, cols, done } or null.
export function tap(G, i) {
  if (G.done) return null;
  const moved = L.slide(G.board, i); if (!moved) return null;
  G.moves += moved.length;
  const before = G.lit, after = litMask(G.board), lit = [], unlit = [];
  for (let k = 0; k < after.length; k++) { if (after[k] && !before[k]) lit.push(k); if (!after[k] && before[k]) unlit.push(k); }
  G.lit = after;
  const rows = [], cols = [], n = G.n;
  // lines that just became complete (every tile of the row / column home)
  const full = (cells) => cells.every((k) => k === n * n - 1 || after[k]);
  for (let r = 0; r < n; r++) { const cells = [...Array(n)].map((_, c) => r * n + c); if (full(cells) && cells.some((k) => lit.includes(k))) rows.push(r); }
  for (let c = 0; c < n; c++) { const cells = [...Array(n)].map((_, r) => r * n + c); if (full(cells) && cells.some((k) => lit.includes(k))) cols.push(c); }
  G.done = L.isSolved(G.board);
  return { moved, lit, unlit, rows, cols, done: G.done };
}
export function focusOf(G) { const f = L.focusFor(G.moves, G.par, FOCUS[G.n]); return G.hinted ? Math.min(2, f) : f; }
// The next cell to tap, from a quick search; slower for big boards, so it
// widens the weight if the first try runs out.
export function hintCell(G) {
  for (const [w, lim] of [[1.4, 60000], [2.2, 120000], [4, 300000]]) { const p = L.quick(G.board, w, lim); if (p && p.length) return p[0]; }
  return -1;
}
export const progress = (G) => G.lit.filter(Boolean).length / (G.n * G.n - 1);
export function toSave(G) { return { plate: G.plate, art: G.art, n: G.n, idx: G.idx, board: G.board.slice(), moves: G.moves, sec: Math.round(G.sec * 10) / 10, hinted: G.hinted, peeks: G.peeks }; }

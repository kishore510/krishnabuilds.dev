// A panel in play, pure and DOM-free. Cells: 0 blank, 1 ink, 2 crossed
// (marked empty). Locked cells are givens from the bank or ink carried over
// from a finished neighbour (the shared edge column), and can't be changed.
import { STRETCHES, panelRows, isInk } from './scroll.js';
import { BANK } from './bank.js';
import * as L from './logic.js';

// carry: { left, right } is whether the neighbour on that side is finished
export function newGame(s, p, carry) {
  const H = STRETCHES[s].rows.length, art = panelRows(s, p), N = H * H;
  const sol = Int8Array.from(art.join(''), (ch) => (isInk(ch) ? 1 : 0));
  const G = {
    s, p, H, art, sol, clues: L.puzzleClues(sol, H, H),
    cells: new Int8Array(N), lock: new Uint8Array(N), // lock: 1 given, 2 carried
    carry: { left: !!(carry && carry.left), right: !!(carry && carry.right) },
    rowDone: new Uint8Array(H), colDone: new Uint8Array(H),
    undo: [], moves: 0, sec: 0, hinted: false, done: false,
  };
  for (const i of BANK[s][p].givens) { G.cells[i] = sol[i] ? 1 : 2; G.lock[i] = 1; }
  const edge = (c) => { for (let r = 0; r < H; r++) { const i = r * H + c; G.cells[i] = sol[i] ? 1 : 2; G.lock[i] = 2; } };
  if (G.carry.left) edge(0);
  if (G.carry.right) edge(H - 1);
  refreshLines(G);
  return G;
}
export const lineCells = (G, type, i) => Array.from({ length: G.H }, (_, x) => (type === 'r' ? i * G.H + x : x * G.H + i));
export function lineMatches(G, type, i) {
  const ink = lineCells(G, type, i).map((k) => (G.cells[k] === 1 ? 1 : 0));
  return L.sameClue(L.cluesOf(ink), type === 'r' ? G.clues.rows[i] : G.clues.cols[i]);
}
// recompute which lines match their clue; returns the lines that just did
export function refreshLines(G) {
  const fresh = [];
  for (const type of ['r', 'c']) {
    const arr = type === 'r' ? G.rowDone : G.colDone;
    for (let i = 0; i < G.H; i++) { const d = lineMatches(G, type, i) ? 1 : 0; if (d && !arr[i]) fresh.push({ type, i }); arr[i] = d; }
  }
  return fresh;
}
// Set cells as one undo step. list: [{ i, v }]; locked cells are skipped.
// Returns the changes [{ i, from, to }].
export function apply(G, list, group) {
  const ch = [];
  for (const { i, v } of list) { if (G.lock[i] || G.cells[i] === v) continue; ch.push({ i, from: G.cells[i], to: v }); G.cells[i] = v; }
  if (ch.length) { if (group && G.undo.length) G.undo[G.undo.length - 1].push(...ch); else G.undo.push(ch); if (G.undo.length > 200) G.undo.shift(); if (!group) G.moves++; }
  return ch;
}
export function undo(G) {
  const ch = G.undo.pop(); if (!ch) return null;
  for (let k = ch.length - 1; k >= 0; k--) G.cells[ch[k].i] = ch[k].from;
  refreshLines(G); return ch;
}
// a line that matches its clue: cross its blank squares
export function crossBlanks(G, type, i) { return lineCells(G, type, i).filter((k) => G.cells[k] === 0).map((k) => ({ i: k, v: 2 })); }
export const isSolved = (G) => G.sol.every((v, i) => (G.cells[i] === 1) === (v === 1));
export function wrongCells(G) { const out = []; for (let i = 0; i < G.sol.length; i++) if ((G.cells[i] === 1 && !G.sol[i]) || (G.cells[i] === 2 && G.sol[i])) out.push(i); return out; }
// share of the picture's ink in place (for the music's layers)
export function progress(G) { let n = 0, k = 0; for (let i = 0; i < G.sol.length; i++) if (G.sol[i]) { n++; if (G.cells[i] === 1) k++; } return n ? k / n : 0; }
// When finished: cross every blank square.
export function finish(G) { for (let i = 0; i < G.sol.length; i++) if (!G.sol[i]) G.cells[i] = 2; G.done = true; refreshLines(G); }

// The next hint: a wrong square first (in reading order, with its row),
// else a line the player's correct squares let them work out.
export function hintFrom(G) {
  const wrong = wrongCells(G);
  if (wrong.length) { const r = Math.floor(wrong[0] / G.H); return { kind: 'wrong', type: 'r', i: r, cells: wrong.filter((k) => Math.floor(k / G.H) === r).map((k) => ({ idx: k, v: 0 })) }; }
  const know = Int8Array.from(G.cells, (v) => (v === 1 ? 1 : v === 2 ? 0 : -1));
  const d = L.nextLine(know, G.clues, G.H, G.H);
  if (d && !d.bad) return { kind: 'line', type: d.type, i: d.i, cells: d.cells.map((x) => ({ idx: x.idx, v: x.v ? 1 : 2 })), why: L.lineWhy(d, d.type === 'r' ? G.clues.rows[d.i] : G.clues.cols[d.i]) };
  // lines alone are stuck on what's down (can't happen from a fresh panel): show one square
  const k = G.sol.findIndex((v, i) => G.cells[i] !== (v ? 1 : 2));
  return k < 0 ? null : { kind: 'cell', type: 'r', i: Math.floor(k / G.H), cells: [{ idx: k, v: G.sol[k] ? 1 : 2 }] };
}

export function toSave(G) {
  return { s: G.s, p: G.p, cells: Array.from(G.cells).join(''), carry: { ...G.carry }, moves: G.moves, sec: Math.round(G.sec * 10) / 10, hinted: G.hinted };
}
export function fromSave(o) {
  const G = newGame(o.s, o.p, o.carry);
  [...o.cells].forEach((ch, i) => { if (!G.lock[i]) G.cells[i] = +ch; });
  G.moves = o.moves; G.sec = o.sec; G.hinted = o.hinted; refreshLines(G);
  return G;
}

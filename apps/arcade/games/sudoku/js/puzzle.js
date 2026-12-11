// A grid in play: the puzzle (a bank grid shuffled by a seed), the digits
// and notes, undo, and what each move does: the credit a placement earns,
// clashes, houses it finishes, the solve. Pure; used by the page, the bot
// and the tests.
import * as L from './logic.js';
import { BANK } from './bank.js';

export function puzzleOf(grade, idx, tf) {
  const base = L.parse(BANK[grade][idx].replace(/0/g, '.'));
  const given = L.applyTransform(base, L.transform(tf));
  const sol = L.solution(given);
  return { given, sol };
}

// `saved` is the save's game record (board and notes), to resume.
export function newGame(grade, idx, tf, saved) {
  const { given, sol } = puzzleOf(grade, idx, tf);
  const P = {
    grade, idx, tf, given, sol, fixed: given.map((d) => d > 0),
    board: given.slice(), notes: Array(81).fill(0), undo: [],
    credits: Array(10).fill(0), mistakes: 0, hints: 0, hunches: 0, sec: 0, done: false,
  };
  if (saved) {
    const b = L.parse(saved.board.replace(/0/g, '.'));
    for (let i = 0; i < 81; i++) if (!P.fixed[i]) { P.board[i] = b[i]; P.notes[i] = b[i] ? 0 : saved.notes[i]; }
    P.credits = saved.credits.slice(); P.mistakes = saved.mistakes; P.hints = saved.hints; P.hunches = saved.hunches || 0; P.sec = saved.sec;
    P.done = L.solvedGrid(P.board, P.sol);
  }
  return P;
}
export function record(P) {
  return { grade: P.grade, idx: P.idx, tf: P.tf, board: P.board.join(''), notes: P.notes.slice(), credits: P.credits.slice(), sec: Math.round(P.sec), mistakes: P.mistakes, hints: P.hints, hunches: P.hunches };
}
// the grid with only the right digits in it: what the logic works from
export function correctGrid(P) { return P.board.map((d, i) => (d && d === P.sol[i] ? d : 0)); }
export const filled = (P) => P.board.filter(Boolean).length;
export function remaining(P, d) { let n = 9; for (const v of P.board) if (v === d) n--; return n; }
export function wrongCells(P) { const out = []; for (let i = 0; i < 81; i++) if (P.board[i] && P.board[i] !== P.sol[i]) out.push(i); return out; }

function snapshot(P, cells) { return cells.map((i) => [i, P.board[i], P.notes[i]]); }

// Put digit d in cell i. Returns what happened:
// { ok, credit (0-9, or -1 if the digit is wrong), clash: [cells], houses: [finished], solved, cleared: [cells whose note lost d] }
export function placeDigit(P, i, d, opts = {}) {
  if (P.done || P.fixed[i]) return { ok: false };
  if (P.board[i] === d) return eraseCell(P, i);
  const before = correctGrid(P);
  const touched = [i, ...(opts.autoClear !== false ? L.PEERS[i].filter((j) => !P.board[j] && P.notes[j] & (1 << d)) : [])];
  P.undo.push(snapshot(P, touched));
  if (P.undo.length > 400) P.undo.shift();
  P.board[i] = d; P.notes[i] = 0;
  const cleared = [];
  for (const j of touched) if (j !== i) { P.notes[j] &= ~(1 << d); cleared.push(j); }
  const clash = L.PEERS[i].filter((j) => P.board[j] === d);
  const right = d === P.sol[i];
  let credit = right ? 0 : -1;
  if (right && !opts.noCredit) { credit = L.creditFor(before, i, d); if (credit) P.credits[credit]++; else P.hunches++; }
  if (clash.length) P.mistakes++;
  const houses = right ? L.HOUSES_OF[i].filter((h) => L.houseDone(P.board, h) && L.HOUSES[h].every((j) => P.board[j] === P.sol[j])) : [];
  P.done = L.solvedGrid(P.board, P.sol);
  return { ok: true, i, d, credit, right, clash: clash.concat(clash.length ? [i] : []), houses, solved: P.done, cleared };
}
export function eraseCell(P, i) {
  if (P.done || P.fixed[i] || (!P.board[i] && !P.notes[i])) return { ok: false };
  P.undo.push(snapshot(P, [i]));
  const had = P.board[i]; P.board[i] = 0; P.notes[i] = 0;
  return { ok: true, i, erased: had };
}
export function toggleNote(P, i, d) {
  if (P.done || P.fixed[i] || P.board[i]) return { ok: false };
  P.undo.push(snapshot(P, [i]));
  P.notes[i] ^= 1 << d;
  return { ok: true, i, on: !!(P.notes[i] & (1 << d)) };
}
// pencil every candidate into every empty cell (from the digits on the grid)
export function fillNotes(P) {
  if (P.done) return { ok: false };
  const c = L.candidates(P.board), cells = [];
  for (let i = 0; i < 81; i++) if (!P.board[i] && P.notes[i] !== c[i]) cells.push(i);
  if (!cells.length) return { ok: false };
  P.undo.push(snapshot(P, cells));
  for (const i of cells) P.notes[i] = c[i];
  return { ok: true, cells };
}
export function undo(P) {
  if (P.done) return null;
  const snap = P.undo.pop(); if (!snap) return null;
  for (const [i, b, n] of snap) { P.board[i] = b; P.notes[i] = n; }
  return snap[0][0];
}

// The hint for here. A wrong digit comes first (it would mislead every
// later step); otherwise the solver's next placement and why.
export function hintFor(P) {
  const wrong = wrongCells(P);
  if (wrong.length) return { wrong: wrong[0], d: P.board[wrong[0]] };
  const h = L.hintFrom(correctGrid(P));
  if (!h) return null;
  return h;
}

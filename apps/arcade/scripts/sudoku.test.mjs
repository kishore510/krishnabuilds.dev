// Sudoku: the grid, the human solver's nine techniques, the bank, shuffles,
// credit, hints, a grid in play, and the save.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../games/sudoku/js/logic.js';
import * as P from '../games/sudoku/js/puzzle.js';
import { BANK } from '../games/sudoku/js/bank.js';
import { TECH, GRADES, tierOf } from '../games/sudoku/js/data.js';
import { sanitize, serialize, fresh, migrate, isOpen } from '../games/sudoku/js/save.js';
import { playGrid } from './sudoku-bot.mjs';

const grid = (s) => L.parse(s.replace(/0/g, '.'));

test('houses and peers', () => {
  assert.equal(L.HOUSES.length, 27);
  for (const h of L.HOUSES) assert.equal(new Set(h).size, 9);
  for (let i = 0; i < 81; i++) { assert.equal(L.PEERS[i].length, 20); assert.equal(L.HOUSES_OF[i].length, 3); for (const h of L.HOUSES_OF[i]) assert.ok(L.HOUSES[h].includes(i)); }
  assert.ok(L.sees(0, 8) && L.sees(0, 72) && L.sees(0, 20) && !L.sees(0, 30) && !L.sees(0, 0));
  assert.equal(L.box(40), 4); assert.equal(L.houseName(22), 'box 5');
});

test('the bank: 60 a grade, unique, symmetric clues, graded by their hardest step, no guessing', () => {
  for (const g of [1, 2, 3, 4, 5]) {
    assert.equal(BANK[g].length, 60);
    assert.equal(new Set(BANK[g]).size, 60);
    for (const s of BANK[g]) {
      const p = grid(s);
      assert.equal(L.countSolutions(p, 2), 1);
      for (let i = 0; i < 81; i++) assert.equal(!!p[i], !!p[80 - i], 'clues in 180-degree symmetry');
      const r = L.humanSolve(p);
      assert.ok(r.solved, 'the nine techniques finish it');
      assert.equal(L.GRADE_OF_TECH[r.top], g);
      if (g === 1) assert.ok(p.filter(Boolean).length >= 32, 'Grade I keeps plenty of clues');
    }
  }
});

test('every step of every bank grid is sound: placements match the solution, eliminations never remove it', () => {
  const seen = Array(10).fill(0);
  for (const g of [1, 2, 3, 4, 5]) for (const s of BANK[g]) {
    const p = grid(s), sol = L.solution(p), st = L.state(p);
    for (;;) {
      if (L.isSolved(st)) break;
      const step = L.nextStep(st); assert.ok(step);
      seen[step.tech]++;
      if (step.place) assert.equal(step.place[1], sol[step.place[0]], `tech ${step.tech} placed right`);
      else { assert.ok(step.elim.length); for (const [i, d] of step.elim) assert.notEqual(d, sol[i], `tech ${step.tech} kept the answer`); }
      L.apply(st, step);
    }
    assert.deepEqual(Array.from(st.g), sol);
  }
  for (let t = 1; t <= 9; t++) assert.ok(seen[t] > 0, `technique ${t} is used somewhere in the bank`);
});

test('each technique on a hand-made position', () => {
  // pointing: in box 1 the 1s sit only on row 1, so 1 leaves the rest of row 1
  const s = L.state(Array(81).fill(0));
  for (const i of [9, 10, 11, 18, 19, 20]) s.c[i] &= ~(1 << 1);
  const pt = L.findStep(s, 3);
  assert.equal(pt.tech, 3); assert.deepEqual(pt.digits, [1]);
  assert.ok(pt.elim.every(([i, d]) => d === 1 && L.row(i) === 0 && L.col(i) >= 3));
  // a naked pair in row 1
  const s2 = L.state(Array(81).fill(0));
  s2.c[0] = (1 << 4) | (1 << 7); s2.c[5] = (1 << 4) | (1 << 7);
  const pr = L.findStep(s2, 5);
  assert.equal(pr.tech, 5); assert.deepEqual(pr.digits, [4, 7]);
  assert.ok(pr.elim.some(([i, d]) => i === 1 && d === 4));
  // an X-Wing on 5: rows 1 and 4, columns 2 and 7
  const s3 = L.state(Array(81).fill(0));
  for (const r of [0, 3]) for (let c = 0; c < 9; c++) if (c !== 1 && c !== 6) s3.c[r * 9 + c] &= ~(1 << 5);
  const xw = L.findStep(s3, 8);
  assert.equal(xw.tech, 8); assert.deepEqual(xw.digits, [5]);
  assert.ok(xw.elim.every(([i, d]) => d === 5 && (L.col(i) === 1 || L.col(i) === 6) && L.row(i) !== 0 && L.row(i) !== 3));
  // a Y-Wing: pivot {1,2} at r1c1, pincers {1,3} at r1c5 and {2,3} at r5c1; 3 leaves r5c5
  const s4 = L.state(Array(81).fill(0));
  for (let i = 0; i < 81; i++) s4.c[i] = (1 << 4) | (1 << 5) | (1 << 6) | (1 << 3);
  s4.c[0] = (1 << 1) | (1 << 2); s4.c[4] = (1 << 1) | (1 << 3); s4.c[36] = (1 << 2) | (1 << 3);
  const yw = L.findStep(s4, 9);
  assert.equal(yw.tech, 9);
  assert.ok(yw.elim.some(([i, d]) => i === 40 && d === 3));
  assert.ok(yw.elim.every(([i, d]) => d === 3 && L.sees(i, 4) && L.sees(i, 36)));
});

test('a shuffle keeps a grid unique and its grade; seeds differ', () => {
  for (const g of [1, 3, 5]) {
    const p = grid(BANK[g][0]);
    const a = L.applyTransform(p, L.transform(1)), b = L.applyTransform(p, L.transform(2));
    assert.notDeepEqual(a, b);
    for (const q of [a, b]) { assert.equal(L.countSolutions(q, 2), 1); assert.equal(L.gradeOf(q), g); assert.equal(q.filter(Boolean).length, p.filter(Boolean).length); }
    assert.deepEqual(L.applyTransform(p, L.transform(7)), L.applyTransform(p, L.transform(7)), 'seeded');
  }
});

test('credit: singles first, and a Y-Wing placement needs the Y-Wing', () => {
  const p = grid(BANK[1][0]), sol = L.solution(p);
  const h = L.hintFrom(p);
  assert.ok(h.place && h.final.tech <= 2);
  assert.equal(L.creditFor(p, h.place[0], h.place[1]), h.final.tech === 1 ? 1 : L.creditFor(p, h.place[0], h.place[1]));
  assert.ok(L.creditFor(p, h.place[0], h.place[1]) <= 2);
  void sol;
  // walk a Grade V grid to the point where only a Y-Wing moves it on
  let checked = 0;
  for (const s of BANK[5].slice(0, 12)) {
    const st = L.state(grid(s));
    for (let n = 0; n < 300 && !L.isSolved(st); n++) {
      const step = L.nextStep(st);
      if (step.tech === 9) {
        const g = Array.from(st.g), hint = L.hintFrom(g);
        assert.equal(hint.key.tech, 9);
        assert.equal(L.creditFor(g, hint.place[0], hint.place[1]), 9);
        checked++; break;
      }
      L.apply(st, step);
    }
  }
  assert.ok(checked >= 3, 'found Y-Wing moments');
});

test('a hint names the next placement and the step that makes it possible', () => {
  for (const g of [2, 4]) {
    const p = grid(BANK[g][3]), sol = L.solution(p), h = L.hintFrom(p);
    assert.equal(h.place[1], sol[h.place[0]]);
    assert.ok(h.steps.length >= 1 && h.steps[h.steps.length - 1] === h.final);
    assert.ok(h.key.tech >= h.final.tech);
  }
});

test('a grid in play: place, clash, finish a house, undo, notes', () => {
  const G = P.newGame(1, 0, 12345);
  const empty = G.board.findIndex((d) => !d);
  const right = G.sol[empty];
  const wrongD = right === 9 ? 1 : right + 1;
  // a wrong digit: no credit; a clash if a peer has it
  let r = P.placeDigit(G, empty, wrongD);
  assert.ok(r.ok); assert.equal(r.right, false); assert.equal(r.credit, -1);
  assert.equal(r.clash.length > 0, L.PEERS[empty].some((j) => G.board[j] === wrongD));
  // undo puts the gap back
  assert.equal(P.undo(G), empty); assert.equal(G.board[empty], 0);
  // notes, and placing clears that digit from the peers' notes
  const peer = L.PEERS[empty].find((j) => !G.board[j]);
  P.toggleNote(G, peer, right); assert.ok(G.notes[peer] & (1 << right));
  r = P.placeDigit(G, empty, right, { autoClear: true });
  assert.ok(r.right); assert.ok(r.credit >= 0);
  assert.equal(G.notes[peer] & (1 << right), 0);
  P.undo(G); assert.ok(G.notes[peer] & (1 << right), 'undo brings the note back');
  // fill the rest of a house: it rings
  const h = L.HOUSES_OF[empty][0];
  let last;
  for (const i of L.HOUSES[h]) if (!G.board[i]) last = P.placeDigit(G, i, G.sol[i]);
  assert.ok(last.houses.includes(h));
  // fillNotes pencils every candidate
  const f = P.fillNotes(G); assert.ok(f.ok);
  const c = L.candidates(G.board);
  for (let i = 0; i < 81; i++) if (!G.board[i]) assert.equal(G.notes[i], c[i]);
  // a wrong digit comes first in a hint
  const gap = G.board.findIndex((d) => !d);
  P.placeDigit(G, gap, G.sol[gap] === 9 ? 1 : G.sol[gap] + 1);
  assert.equal(P.hintFor(G).wrong, gap);
});

test('a saved grid resumes exactly', () => {
  const G = P.newGame(3, 5, 99);
  const gaps = G.board.map((d, i) => (d ? -1 : i)).filter((i) => i >= 0);
  P.placeDigit(G, gaps[0], G.sol[gaps[0]]); P.toggleNote(G, gaps[1], 4); G.sec = 77;
  const rec = sanitize({ game: P.record(G) }).game;
  const H = P.newGame(rec.grade, rec.idx, rec.tf, rec);
  assert.deepEqual(H.board, G.board); assert.deepEqual(H.notes, G.notes); assert.equal(H.sec, 77);
  assert.deepEqual(H.credits, G.credits);
});

test('bots: the logician solves every grade by logic alone and earns its techniques', () => {
  for (const g of [1, 2, 3, 4, 5]) {
    for (const idx of [0, 17, 42]) {
      const r = playGrid(g, idx, 1000 + idx, 'logician');
      assert.ok(r.solved); assert.equal(r.hunches, 0); assert.equal(r.wrong, 0);
      assert.ok(GRADES[g].techs.some((t) => r.credits[t] > 0), `grade ${g} needs its own technique`);
      assert.ok(r.credits.every((n, t) => !n || TECH[t].grade <= g), 'no technique above the grade');
    }
  }
});

test('bells: tiers by uses', () => {
  assert.equal(tierOf(9, 0), 0); assert.equal(tierOf(9, 1), 1); assert.equal(tierOf(9, 5), 2); assert.equal(tierOf(9, 15), 3); assert.equal(tierOf(9, 40), 4); assert.equal(tierOf(9, 1e6), 4);
  for (let t = 1; t <= 9; t++) { const ts = TECH[t].tiers; assert.equal(ts[0], 1); for (let k = 1; k < 4; k++) assert.ok(ts[k] > ts[k - 1]); }
});

test('the save: sanitize, grades opening, the old mute', () => {
  const s = sanitize({ uses: [0, 5, -3, 'x', 1e12], solved: { 1: 3, 2: 'a' }, best: { 1: 61 }, grade: 9, clean: 4, bestClean: 2, colour: false, fresh: [2, 3, 99], game: { grade: 2, idx: 999, tf: 1, board: '0'.repeat(81) } });
  assert.equal(s.uses[1], 5); assert.equal(s.uses[2], 0); assert.equal(s.uses[3], 0); assert.equal(s.uses[4], 1e7);
  assert.equal(s.solved[1], 3); assert.equal(s.solved[2], 0); assert.equal(s.best[1], 61);
  assert.equal(s.grade, 5); assert.equal(s.bestClean, 4); assert.equal(s.colour, false);
  assert.deepEqual(s.fresh, [], 'only bells actually cast can be new');
  assert.equal(s.game, null, 'a bank index out of range is dropped');
  assert.deepEqual(sanitize(JSON.parse(serialize(fresh()))), fresh());
  assert.deepEqual(sanitize(null), fresh());
  assert.ok(isOpen(s, 1) && isOpen(s, 2) && !isOpen(s, 3));
  assert.equal(migrate('1').muted, true); assert.equal(migrate(null).muted, false);
});

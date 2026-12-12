// Slide: rules, the solver, the bank and its par, a slide in play, focus,
// the save, and the programme's tables.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../games/slide/js/logic.js';
import * as Pz from '../games/slide/js/puzzle.js';
import { BANK, decode } from '../games/slide/js/bank.js';
import { SHOWS, PLATES, FOCUS } from '../games/slide/js/data.js';
import { sceneIds } from '../games/slide/js/art.js';
import { sanitize, fresh, migrate, record, isOpen, nextPlate, showDone } from '../games/slide/js/save.js';
import { play } from './slide-bot.mjs';

test('goal, solved and home', () => {
  assert.deepEqual(L.goal(3), [1, 2, 3, 4, 5, 6, 7, 8, 0]);
  assert.ok(L.isSolved(L.goal(4)));
  assert.ok(!L.isSolved([1, 2, 3, 4, 5, 6, 7, 0, 8]));
  assert.equal(L.homeCount([1, 2, 3, 4, 5, 6, 0, 7, 8]), 6);
});
test('solvability', () => {
  assert.ok(L.isSolvable(L.goal(3)) && L.isSolvable(L.goal(4)) && L.isSolvable(L.goal(5)));
  assert.ok(!L.isSolvable([2, 1, 3, 4, 5, 6, 7, 8, 0]));
  assert.ok(!L.isSolvable([2, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0]));
  const r = L.rng(3);
  for (const n of [3, 4, 5]) for (let k = 0; k < 20; k++) assert.ok(L.isSolvable(L.walk(n, 50, r)));
});
test('a tap slides the whole line toward the gap', () => {
  const b = [1, 2, 3, 4, 5, 6, 7, 8, 0]; // gap bottom right
  assert.equal(L.lineFor(b, 0), null); // not on the gap's row or column
  const moves = L.slide(b, 6); // the bottom-left tile: carries 8 then 7
  assert.deepEqual(moves, [[7, 8], [6, 7]]);
  assert.deepEqual(b, [1, 2, 3, 4, 5, 6, 0, 7, 8]);
  const up = L.slide(b, 0); // the column above the gap
  assert.equal(up.length, 2);
  assert.deepEqual(b, [0, 2, 3, 1, 5, 6, 4, 7, 8]);
  assert.equal(L.slide(b, 4), null);
});
test('arrow directions name the tile that moves', () => {
  const b = [1, 2, 3, 4, 0, 5, 6, 7, 8];
  assert.equal(L.cellFor(b, 'up'), 7); assert.equal(L.cellFor(b, 'down'), 1);
  assert.equal(L.cellFor(b, 'left'), 5); assert.equal(L.cellFor(b, 'right'), 3);
  assert.equal(L.cellFor(L.goal(3), 'up'), -1); assert.equal(L.cellFor(L.goal(3), 'left'), -1);
});
test('the heuristic never overestimates, and IDA* is optimal', () => {
  const r = L.rng(11);
  for (let k = 0; k < 25; k++) {
    const b = L.walk(3, 40 + k * 7, r), o = L.optimal(b);
    assert.ok(L.heuristic(b) <= o.len, 'admissible');
    // the path really solves it in that many moves
    const x = b.slice(); for (const cell of o.path) assert.ok(L.slide(x, cell));
    assert.ok(L.isSolved(x)); assert.equal(o.path.length, o.len);
  }
  // a known position: one move from solved
  assert.equal(L.optimal([1, 2, 3, 4, 5, 6, 7, 0, 8]).len, 1);
});
test('the quick solver solves, close to optimal', () => {
  const r = L.rng(5);
  for (const n of [3, 4]) for (let k = 0; k < 4; k++) {
    const b = L.walk(n, 80, r), p = L.quick(b, 1.4), x = b.slice();
    for (const cell of p) assert.ok(L.slide(x, cell));
    assert.ok(L.isSolved(x));
    if (n === 3) assert.ok(p.length <= L.optimal(b).len * 1.4 + 2);
  }
});
test('the bank: valid, solvable scrambles with an exact par', () => {
  for (const n of [3, 4, 5]) {
    assert.ok(BANK[n].length >= 40);
    const seen = new Set();
    for (const [s, par] of BANK[n]) {
      const b = decode(s);
      assert.equal(b.length, n * n); assert.equal(new Set(b).size, n * n);
      assert.ok(L.isSolvable(b) && !L.isSolved(b));
      assert.ok(par >= L.heuristic(b)); assert.ok(!seen.has(s)); seen.add(s);
    }
  }
  // par is exact: IDA* agrees on every 3 x 3 and a sample of 4 x 4
  for (const [s, par] of BANK[3]) assert.equal(L.optimal(decode(s)).len, par);
  for (const [s, par] of BANK[4].slice(0, 3)) { const o = L.optimal(decode(s), 2e7); if (o.len >= 0) assert.equal(o.len, par); }
});
test('a slide in play lights tiles and finishes', () => {
  const G = Pz.newGame(3, 0, 'kite0');
  assert.equal(G.par, BANK[3][0][1]);
  const path = L.optimal(G.board).path; let lit = 0, rows = 0;
  for (const cell of path) { const r = Pz.tap(G, cell); assert.ok(r); lit += r.lit.length; rows += r.rows.length; }
  assert.ok(G.done); assert.equal(G.moves, G.par);
  assert.ok(lit >= 1 && rows >= 1);
  assert.equal(Pz.tap(G, 0), null); // nothing moves once solved
  assert.equal(Pz.focusOf(G), 3);
  G.hinted = true; assert.equal(Pz.focusOf(G), 2);
  // a line slide counts every tile it carries
  const H = Pz.newGame(4, 0, 'light2'), g = H.board.indexOf(0), far = (g % 4 < 2) ? g - (g % 4) + 3 : g - (g % 4);
  const r = Pz.tap(H, far); assert.equal(H.moves, r.moved.length); assert.ok(r.moved.length >= 2);
});
test('hints point at a tile that can move', () => {
  const G = Pz.newGame(4, 5, 'light2'), i = Pz.hintCell(G);
  assert.ok(i >= 0 && L.lineFor(G.board, i));
});
test('focus thresholds', () => {
  const F = FOCUS[4];
  assert.equal(L.focusFor(40, 40, F), 3);
  assert.equal(L.focusFor(Math.ceil(40 * F.sharp) + F.slack, 40, F), 3);
  assert.equal(L.focusFor(Math.ceil(40 * F.sharp) + F.slack + 1, 40, F), 2);
  assert.equal(L.focusFor(Math.ceil(40 * F.clear) + F.slack + 1, 40, F), 1);
});
test('the programme: five shows of four, each with its scene', () => {
  assert.equal(SHOWS.length, 5); assert.equal(PLATES.length, 20);
  const ids = new Set(sceneIds());
  for (const p of PLATES) { assert.ok(ids.has(p.id), p.id); assert.ok(BANK[p.size]); }
  for (const s of SHOWS) { assert.equal(s.slides.length, 4); assert.equal(s.caps.length, 4); }
  // sizes never shrink through the programme
  for (let i = 1; i < PLATES.length; i++) assert.ok(PLATES[i].size >= PLATES[i - 1].size);
});
test('the save: open order, records, sanitize, migrate', () => {
  const s = fresh();
  assert.ok(isOpen(s, 0) && !isOpen(s, 1)); assert.equal(nextPlate(s), 0);
  let r = record(s, 'kite0', 2, 40, 30); assert.equal(r.prev, 0);
  assert.ok(isOpen(s, 1)); assert.equal(nextPlate(s), 1);
  r = record(s, 'kite0', 3, 22, 20); assert.equal(r.prev, 2); assert.equal(s.plates.kite0.focus, 3); assert.equal(s.plates.kite0.best, 22);
  record(s, 'kite0', 1, 90, 90); assert.equal(s.plates.kite0.focus, 3); assert.equal(s.plates.kite0.solves, 3);
  for (const id of ['kite1', 'kite2', 'kite3']) record(s, id, 1, 50, 50);
  assert.ok(showDone(s, 0)); assert.ok(!showDone(s, 1));
  const back = sanitize(JSON.parse(JSON.stringify({ ...s, plates: { ...s.plates, bogus: { focus: 3 } }, game: { plate: 'kite0', n: 3, idx: 0, board: [1, 2, 3, 4, 5, 6, 7, 0, 8], moves: 3 } })));
  assert.equal(back.plates.kite0.focus, 3); assert.ok(!back.plates.bogus);
  assert.equal(back.game.n, 3); assert.equal(back.game.art, 'kite0');
  // a game whose size doesn't match its slide, or a broken board, is dropped
  assert.equal(sanitize({ game: { plate: 'kite0', n: 4, idx: 0, board: L.goal(4) } }).game, null);
  assert.equal(sanitize({ game: { plate: 'kite0', n: 3, idx: 0, board: [1, 1, 3, 4, 5, 6, 7, 0, 8] } }).game, null);
  assert.equal(sanitize({ music: 7, plates: { kite0: { focus: 9, best: -3 } } }).music, 1);
  assert.equal(sanitize(null).played, 0);
  assert.equal(migrate('1').muted, true); assert.equal(migrate(null).muted, false);
});
test('players: planners project sharp, wanderers soft or clear', () => {
  const r = L.rng(8), [s, par] = BANK[3][3], b = decode(s);
  assert.equal(L.focusFor(play(b, 'careful', r), par, FOCUS[3]), 3);
  const wander = [0, 1, 2, 3, 4].map(() => L.focusFor(play(b, 'wander', r), par, FOCUS[3]));
  assert.ok(wander.some((f) => f < 3));
});

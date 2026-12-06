// Shard Rush rules: node --test scripts/shard-rush.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { N, WINDOWS, HALLS, LETTERS, SHARDS, BOOSTERS } from '../games/shard-rush/js/data.js';
import * as R from '../games/shard-rush/js/rules.js';
import { playLevel } from './shard-rush-bot.mjs';

// a bench from rows of colour digits (0-5), `s` slag, `.` an empty cell
function bench(rows, colors = 5) {
  const b = { cells: new Array(N * N).fill(null), colors, rs: 42, nextId: 1 };
  rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    b.cells[R.at(r, c)] = { id: b.nextId++, c: ch === 's' ? -1 : +ch, sp: null, frost: 0 };
  }));
  return b;
}
// a dull filler with no matches and no specials
const FILL = ['01234012', '12340123', '23401234', '34012340', '40123401', '01234012', '12340123', '23401234'];
function withRows(over) { const rows = FILL.slice(); for (const [r, s] of Object.entries(over)) rows[r] = s; return bench(rows); }
const full = (b) => b.cells.every((g) => g);

test('a new bench is full, has no match and has a move', () => {
  for (let seed = 1; seed < 80; seed++) for (const w of WINDOWS) {
    const b = R.newBoard({ seed, colors: w.colors, mask: w.bench });
    assert.ok(full(b));
    assert.equal(R.findRuns(b).length, 0, `${w.id} seed ${seed} starts with a match`);
    assert.ok(R.hasMove(b), `${w.id} seed ${seed} starts with no move`);
  }
});

test('the bench masks put frost and slag where they say', () => {
  const w = WINDOWS.find((x) => x.id === 'lantern');
  const b = R.newBoard({ seed: 3, colors: w.colors, mask: w.bench });
  w.bench.forEach((row, r) => [...row].forEach((ch, c) => {
    const g = b.cells[R.at(r, c)];
    if (ch === 'F') assert.equal(g.frost, 2);
    if (ch === 'f') assert.equal(g.frost, 1);
  }));
});

test('a swap that makes no match is refused and changes nothing', () => {
  const b = bench(FILL);
  const before = R.snap(b);
  const out = R.play(b, R.at(0, 0), R.at(0, 1));
  assert.equal(out.ok, false);
  assert.deepEqual(R.snap(b), before);
  assert.equal(R.play(b, 0, 9).ok, false, 'diagonal');
});

test('three in a row clears, refills and the bench ends settled', () => {
  // row 3: 3 3 _ 3 with a 3 below col 2 -> swap it up
  const b = withRows({ 3: '33013401', 4: '40323401' });
  assert.equal(R.findRuns(b).length, 0);
  const out = R.play(b, R.at(4, 2), R.at(3, 2));
  assert.ok(out.ok);
  assert.ok(out.steps.length >= 1);
  assert.ok(out.steps[0].cleared.length >= 3);
  assert.ok(full(b));
  assert.equal(R.findRuns(b).length, 0, 'cascades run until nothing matches');
  assert.ok(R.hasMove(b), 'a move is left (or the bench reshuffled)');
});

test('four in a row makes a Beam, five a Prism, an L a Nova', () => {
  let b = withRows({ 3: '22421301', 4: '01212301' });
  let out = R.play(b, R.at(4, 2), R.at(3, 2)); // 2 2 2 2 in row 3
  assert.ok(out.ok);
  assert.deepEqual(out.steps[0].made.map((m) => m.sp), ['h']);

  b = withRows({ 3: '22422301', 4: '01213401' });
  out = R.play(b, R.at(4, 2), R.at(3, 2)); // 2 2 2 2 2
  assert.deepEqual(out.steps[0].made.map((m) => m.sp), ['prism']);

  // an L: row 2 cols 0-2 and col 2 rows 2-4, closed by a swap into (2,2)
  b = bench(['01234012', '12040124', '33131234', '40322340', '01323401', '01234012', '12340123', '23401234']);
  assert.equal(R.findRuns(b).length, 0);
  out = R.play(b, R.at(2, 2), R.at(2, 3));
  assert.ok(out.ok);
  assert.deepEqual(out.steps[0].made.map((m) => m.sp), ['nova']);
});

test('a Beam in a match clears its row', () => {
  const b = withRows({ 3: '33013401', 4: '40323401' });
  b.cells[R.at(3, 0)].sp = 'h';
  const out = R.play(b, R.at(4, 2), R.at(3, 2));
  const first = out.steps[0];
  assert.ok(first.beams.some((x) => x.kind === 'h'));
  const rows = new Set(first.cleared.map((g) => R.rc(g.idx)[0]));
  assert.ok(first.cleared.filter((g) => R.rc(g.idx)[0] === 3).length === N, 'all of row 3');
  assert.ok(rows.has(3));
});

test('a Prism swapped with a shard clears every shard of that colour', () => {
  const b = bench(FILL);
  b.cells[R.at(0, 0)].sp = 'prism';
  const target = b.cells[R.at(0, 1)].c;
  const count = b.cells.filter((g) => g.c === target).length;
  const out = R.play(b, R.at(0, 0), R.at(0, 1));
  assert.ok(out.ok);
  assert.equal(out.steps[0].cleared.filter((g) => g.c === target).length, count);
  assert.ok(full(b));
});

test('special combos: two Beams cross, Beam and Nova go wide, two Prisms clear everything', () => {
  let b = bench(FILL);
  b.cells[R.at(3, 3)].sp = 'h'; b.cells[R.at(3, 4)].sp = 'v';
  let out = R.play(b, R.at(3, 3), R.at(3, 4));
  assert.ok(out.ok);
  assert.equal(out.steps[0].beams[0].kind, 'cross');
  assert.ok(out.steps[0].cleared.length >= 2 * N - 1);

  b = bench(FILL);
  b.cells[R.at(3, 3)].sp = 'h'; b.cells[R.at(3, 4)].sp = 'nova';
  out = R.play(b, R.at(3, 3), R.at(3, 4));
  assert.equal(out.steps[0].beams[0].kind, 'wide');

  b = bench(FILL);
  b.cells[R.at(3, 3)].sp = 'prism'; b.cells[R.at(3, 4)].sp = 'prism';
  out = R.play(b, R.at(3, 3), R.at(3, 4));
  assert.equal(out.steps[0].cleared.length, N * N);
});

test('frost: frozen shards will not move, and a match beside them melts a layer', () => {
  const b = withRows({ 3: '33013401', 4: '40323401' });
  b.cells[R.at(2, 1)].frost = 2;
  assert.equal(R.play(b, R.at(2, 1), R.at(2, 2)).ok, false, 'frozen shard stays put');
  const out = R.play(b, R.at(4, 2), R.at(3, 2));
  assert.ok(out.ok);
  assert.ok(out.steps[0].melted.some((m) => m.frost === 1));
});

test('slag never matches, can\'t be moved, and breaks beside a match', () => {
  const b = withRows({ 3: '33013401', 4: '40323401' });
  b.cells[R.at(2, 0)] = { id: 999, c: -1, sp: null, frost: 0 };
  assert.equal(R.play(b, R.at(2, 0), R.at(2, 1)).ok, false);
  const out = R.play(b, R.at(4, 2), R.at(3, 2));
  assert.ok(out.steps[0].cleared.some((g) => g.c === -1));
});

test('a bench with no moves reshuffles itself', () => {
  // a checker of 0/1 with 2s: no three possible anywhere except one swap
  const b = withRows({ 3: '33013401', 4: '40323401' });
  for (let k = 0; k < 40; k++) {
    const m = R.findMoves(b);
    assert.ok(m.length > 0);
    const out = R.play(b, m[0][0], m[0][1]);
    assert.ok(out.ok);
    assert.ok(R.hasMove(b));
  }
});

test('boosters: chisel, tongs and sunbeam', () => {
  let b = bench(FILL); b.cells[R.at(5, 5)].frost = 2;
  let out = R.chisel(b, R.at(5, 5));
  assert.ok(out.steps[0].cleared.some((g) => g.idx === R.at(5, 5)));
  b = bench(FILL);
  out = R.sunbeam(b, 2);
  assert.equal(out.steps[0].cleared.length, N);
  b = withRows({ 3: '33013401', 4: '40323401' });
  const a = b.cells[R.at(0, 0)].id;
  out = R.tongs(b, R.at(0, 0), R.at(0, 1));
  assert.ok(out.ok);
  assert.equal(b.cells[R.at(0, 1)].id, a, 'swapped with no match');
  assert.deepEqual(BOOSTERS.map((x) => x.id), ['chisel', 'tongs', 'sunbeam']);
});

test('every window picture and bench is well formed', () => {
  assert.equal(HALLS.length, 3);
  assert.equal(LETTERS.length, SHARDS.length);
  const ids = new Set();
  for (const w of WINDOWS) {
    assert.ok(!ids.has(w.id)); ids.add(w.id);
    assert.equal(w.pic.length, 9, w.id);
    w.pic.forEach((row) => { assert.equal(row.length, 7, w.id); assert.match(row, /^[.krbgypo]+$/); });
    assert.equal(w.bench.length, N);
    w.bench.forEach((row) => { assert.equal(row.length, N); assert.match(row, /^[.fFs]+$/); });
    // only colours that can fall
    for (const ch of w.pic.join('')) { const k = LETTERS.indexOf(ch); if (k >= 0) assert.ok(k < w.colors, `${w.id} needs ${ch}`); }
    assert.ok(w.radiant > 0 && w.radiant < w.moves);
  }
});

test('the window lights pane by pane as its colour is fed', () => {
  const win = R.newWindow(['..kyk..', '.kyyyk.', 'kyyyyyk', 'yyrrryy', 'rrrrrrr', 'bbbbbbb', 'bkbkbkb', 'kgkgkgk', 'ggggggg'], 2);
  const before = win.left;
  let f = R.feed(win, 3); assert.equal(f.lit, false);
  f = R.feed(win, 3); assert.equal(f.lit, true);
  assert.equal(win.left, before - 1);
  assert.equal(R.feed(win, 4).pane, -1, 'no amethyst in this picture');
  // bottom row first
  assert.equal(win.panes[R.feed(win, 2).pane].r, 8);
});

test('Rush scoring and time back', () => {
  const steps = [{ cleared: [1, 2, 3], made: [{ sp: 'h' }] }, { cleared: [1, 2, 3], made: [] }, { cleared: [1, 2, 3], made: [] }];
  assert.equal(R.rushScore(steps, 2), (3 * 1 + 3 * 2 + 3 * 3) * 10 * 2);
  assert.ok(R.rushTime(steps) > 1.5);
});

test('balance: a good bot lights every window, a sloppy one fails most', () => {
  WINDOWS.forEach((w, k) => {
    let good = 0, sloppy = 0;
    for (let s = 1; s <= 10; s++) { good += playLevel(w, s * 53 + 1, 'good').won; sloppy += playLevel(w, s * 53 + 1, 'sloppy').won; }
    assert.ok(good >= 8, `${w.id}: good bot won ${good}/10`);
    // the first two windows are the lesson, so they forgive
    if (k >= 2) assert.ok(sloppy <= 6, `${w.id}: sloppy bot won ${sloppy}/10`);
  });
});

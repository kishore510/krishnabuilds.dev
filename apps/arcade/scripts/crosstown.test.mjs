// Crosstown's pure rules: the clue bank, building grids, numbering, the
// landmark, the town's neighbourhoods and night shifts, a puzzle in play,
// the save file and the bots. `node --test scripts/crosstown.test.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BANK } from '../games/crosstown/js/bank.js';
import * as X from '../games/crosstown/js/cross.js';
import { QUARTERS, NB, MAX_W, MAX_H, specFor } from '../games/crosstown/js/data.js';
import * as SV from '../games/crosstown/js/save.js';
import { play, BOTS } from './crosstown-bot.mjs';

test('the clue bank: eight quarters of fair, unique words', () => {
  assert.deepEqual(Object.keys(BANK), QUARTERS.map((q) => q.id));
  for (const [q, list] of Object.entries(BANK)) {
    assert.ok(list.length >= 40, q + ' has ' + list.length);
    const seen = new Set();
    for (const { w, clue } of list) {
      assert.match(w, /^[A-Z]{3,9}$/);
      assert.ok(!seen.has(w), q + ' repeats ' + w); seen.add(w);
      assert.ok(clue.length >= 3 && clue.length <= 60, w + ': clue length');
      assert.ok(!clue.toUpperCase().includes(w), w + ' is in its own clue');
    }
  }
});

// every run of two or more letters across or down is exactly one placed word
function checkGrid(p, spec) {
  assert.ok(p.w <= MAX_W && p.h <= MAX_H, 'fits ' + p.w + 'x' + p.h);
  assert.ok(p.words.length >= spec.min && p.words.length <= spec.target, p.words.length + ' words');
  const runs = [];
  for (const dir of ['A', 'D']) {
    const L = dir === 'A' ? p.h : p.w, M = dir === 'A' ? p.w : p.h;
    for (let a = 0; a < L; a++) {
      let cur = [];
      for (let b = 0; b <= M; b++) {
        const i = b < M ? (dir === 'A' ? a * p.w + b : b * p.w + a) : -1;
        if (i >= 0 && p.cells[i]) cur.push(i);
        else { if (cur.length > 1) runs.push(dir + cur.join(',')); cur = []; }
      }
    }
  }
  const placed = p.words.map((W) => W.dir + W.cells.join(','));
  assert.deepEqual(runs.sort(), placed.slice().sort(), 'no stray words');
  // letters agree and answers are unique
  p.words.forEach((W) => W.cells.forEach((i, k) => assert.equal(p.cells[i], W.ans[k])));
  assert.equal(new Set(p.words.map((W) => W.ans)).size, p.words.length);
  // every cell belongs to a word; all words joined in one town
  p.cells.forEach((ch, i) => { if (ch) assert.ok(p.cw[i].length >= 1); });
  const seen = new Set([0]), stack = [0];
  while (stack.length) { const wi = stack.pop(); for (const i of p.words[wi].cells) for (const wj of p.cw[i]) if (!seen.has(wj)) { seen.add(wj); stack.push(wj); } }
  assert.equal(seen.size, p.words.length, 'connected');
  // numbering: in reading order, one per start square
  const starts = [...new Set(p.words.map((W) => W.cells[0]))].sort((a, b) => a - b);
  starts.forEach((idx, k) => assert.equal(p.nums[idx], k + 1));
  p.words.forEach((W) => assert.equal(W.num, p.nums[W.cells[0]]));
  // the landmark: off the grid, its letters on distinct squares, spread out
  const m = p.mys;
  assert.ok(m && m.ans.length >= 4 && m.ans.length <= 7);
  assert.ok(!p.words.some((W) => W.ans === m.ans));
  assert.equal(new Set(m.cells).size, m.ans.length);
  assert.deepEqual(m.cells.map((i) => p.cells[i]).sort(), [...m.ans].sort());
  const streets = new Set(m.cells.flatMap((i) => p.cw[i]));
  assert.ok(streets.size >= 3);
}

test('every neighbourhood of the town is a fair crossword', () => {
  for (let qi = 0; qi < QUARTERS.length; qi++) {
    const mys = new Set();
    for (let n = 0; n < NB; n++) {
      const p = X.neighbourhood(qi, n);
      checkGrid(p, specFor(qi, n));
      assert.ok(!mys.has(p.mys.ans), 'landmark repeats in ' + QUARTERS[qi].id); mys.add(p.mys.ans);
    }
  }
});

test('grids are seeded: the same seed builds the same grid', () => {
  const bank = BANK.park, spec = specFor(2, 1);
  const a = X.buildGrid(bank, 1234, spec), b = X.buildGrid(bank, 1234, spec), c = X.buildGrid(bank, 99, spec);
  assert.deepEqual(a.cells, b.cells);
  assert.notDeepEqual(a.cells, c.cells);
});

test('night shifts: fresh, fair grids from every quarter', () => {
  for (let qi = 0; qi < QUARTERS.length; qi++) for (let s = 1; s <= 12; s++) {
    const p = X.shiftPuzzle(qi, s * 2654435761);
    checkGrid(p, { min: 9, target: 11 });
  }
});

test('a puzzle in play: letters, solved streets, wrong streets and crossings', () => {
  const puz = X.neighbourhood(0, 0), p = X.newPlay(puz), W = puz.words[0];
  W.cells.slice(0, -1).forEach((i) => assert.deepEqual(X.setLetter(p, i, puz.cells[i]), { solved: [], wrong: [] }));
  const last = W.cells[W.cells.length - 1];
  // a wrong last letter: the street is full and wrong
  const bad = puz.cells[last] === 'Z' ? 'Y' : 'Z';
  const ev = X.setLetter(p, last, bad);
  assert.ok(ev.wrong.includes(0)); assert.equal(p.wrongs, 1);
  const ev2 = X.setLetter(p, last, puz.cells[last].toLowerCase());
  assert.ok(ev2.solved.includes(0));
  assert.ok(W.cells.every((i) => X.locked(p, i)));
  assert.equal(X.setLetter(p, W.cells[0], 'Q'), null, 'locked');
  assert.equal(X.setLetter(p, W.cells[0] === 0 ? 1 : 0, '1'), null);
  // a crossing: one letter that finishes two streets
  const p2 = X.newPlay(puz);
  const shared = puz.cells.findIndex((ch, i) => ch && puz.cw[i].length === 2);
  const [a, b] = puz.cw[shared];
  for (const wi of [a, b]) for (const i of puz.words[wi].cells) if (i !== shared) X.setLetter(p2, i, puz.cells[i]);
  const ev3 = X.setLetter(p2, shared, puz.cells[shared]);
  assert.equal(ev3.solved.length, 2); assert.equal(p2.crossings, 1);
});

test('the lantern, the check, and gold streets', () => {
  const puz = X.neighbourhood(1, 2), p = X.newPlay(puz), W = puz.words[1];
  X.setLetter(p, W.cells[0], puz.cells[W.cells[0]] === 'A' ? 'B' : 'A');
  assert.deepEqual(X.check(p, 1), [W.cells[0]]);
  assert.ok(p.help.has(1));
  assert.deepEqual(X.check(p, 2), [], 'nothing typed, nothing checked');
  assert.ok(!p.help.has(2));
  X.lantern(p, puz.words[3].cells[0]);
  assert.ok(puz.cw[puz.words[3].cells[0]].every((wi) => p.help.has(wi)));
  for (const Wd of puz.words) for (const i of Wd.cells) if (!X.locked(p, i)) X.setLetter(p, i, puz.cells[i]);
  assert.ok(p.allLit);
  assert.equal(X.goldCount(p), puz.words.length - p.help.size);
});

test('the landmark: named early, named late, or with its lantern', () => {
  const puz = X.neighbourhood(2, 1);
  const p = X.newPlay(puz);
  assert.equal(X.knownCircles(p).length, 0);
  assert.equal(X.guessMystery(p, 'NOPE'), false); assert.equal(p.mys.guesses, 1);
  assert.equal(X.guessMystery(p, puz.mys.ans.toLowerCase()), true);
  assert.equal(X.landmarkGrade(p), 3);
  const q = X.newPlay(puz);
  for (const W of puz.words) for (const i of W.cells) if (!X.locked(q, i)) X.setLetter(q, i, puz.cells[i]);
  assert.equal(X.knownCircles(q).length, puz.mys.ans.length);
  assert.ok(!X.isDone(q));
  X.guessMystery(q, puz.mys.ans); assert.equal(X.landmarkGrade(q), 2); assert.ok(X.isDone(q));
  const r = X.newPlay(puz);
  for (let k = 0; k < puz.mys.ans.length; k++) X.mysteryLantern(r);
  assert.ok(r.mys.solved); assert.equal(X.landmarkGrade(r), 1);
});

test('saving a puzzle in play and loading it back', () => {
  const puz = X.neighbourhood(3, 0), p = X.newPlay(puz);
  for (const i of puz.words[0].cells) X.setLetter(p, i, puz.cells[i]);
  X.setLetter(p, puz.words[1].cells.find((i) => !X.locked(p, i)), 'Q');
  X.lantern(p, puz.words[2].cells.find((i) => !X.locked(p, i)));
  const g = X.toSave(p), q = X.fromSave(puz, JSON.parse(JSON.stringify(g)));
  assert.deepEqual(q.fill, p.fill); assert.deepEqual([...q.solved].sort(), [...p.solved].sort()); assert.deepEqual([...q.help].sort(), [...p.help].sort());
  assert.equal(X.fromSave(puz, { ...g, fill: g.fill.slice(1) }), null);
  assert.equal(X.fromSave(puz, { ...g, fill: g.fill.replace('#', 'A') }), null);
});

test('the save file: sanitized, migrated, and the town opening in order', () => {
  const s = SV.sanitize({ done: { 'harbour.0': { g: 99, t: 7, w: 'xx', lm: 9, sec: -5 }, 'bogus.1': {} }, music: 7, games: { 'harbour.1': { kind: 'nb', qi: 0, n: 1, fill: '<script>' }, shift: { kind: 'shift', qi: 2, n: 0, seed: 5, fill: 'AB.#AB.#AB' } }, last: 'shift', hintsSeen: { ok: 1, 'BAD!': 1 } });
  assert.deepEqual(s.done['harbour.0'], { g: 7, t: 7, w: '2222222', lm: 3, sec: 1 });
  assert.equal(Object.keys(s.done).length, 1); assert.equal(s.music, 1);
  assert.deepEqual(Object.keys(s.games), ['shift']); assert.equal(s.last, 'shift');
  assert.deepEqual(Object.keys(s.hintsSeen), ['ok']);
  assert.deepEqual(SV.sanitize(null), SV.fresh());
  assert.equal(SV.migrate('1').muted, true);
  const t = SV.fresh();
  assert.deepEqual(SV.nextNb(t), { qi: 0, n: 0 });
  assert.ok(!SV.nbOpen(t, 0, 1) && !SV.quarterOpen(t, 1) && !SV.shiftOpen(t));
  SV.recordNb(t, 0, 0, 5, 7, '2222211', 2, 90);
  const r = SV.recordNb(t, 0, 1, 8, 8, '22222222', 3, 80);
  assert.equal(r.opened, 1); assert.ok(SV.quarterOpen(t, 1));
  assert.deepEqual(SV.nextNb(t), { qi: 0, n: 2 });
  const again = SV.recordNb(t, 0, 0, 7, 7, '2222222', 1, 120);
  assert.ok(again.best && !again.first);
  assert.deepEqual(t.done['harbour.0'], { g: 7, t: 7, w: '2222222', lm: 2, sec: 90 });
  SV.recordNb(t, 0, 2, 1, 9, '211111111', 0, 1); SV.recordNb(t, 0, 3, 1, 9, '211111111', 0, 1);
  assert.ok(SV.shiftOpen(t));
  assert.equal(SV.litCount(t), 4);
});

test('bots: everyone can finish; knowing more answers lights more gold', () => {
  const rate = {};
  for (const b of Object.keys(BOTS)) {
    let gold = 0, total = 0;
    for (let qi = 0; qi < QUARTERS.length; qi++) for (let n = 0; n < NB; n++) {
      const r = play(X.neighbourhood(qi, n), b, qi * 10 + n + 1);
      assert.ok(r.done, b + ' finished'); gold += r.gold; total += r.total;
    }
    rate[b] = gold / total;
  }
  assert.ok(rate.sharp > 0.8 && rate.sharp > rate.steady && rate.steady > rate.sloppy, JSON.stringify(rate));
});

// Inkgrid: the line solver, the scroll's art and bank, a panel in play,
// hints, the save, and the bots. `node --test scripts/inkgrid.test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../games/inkgrid/js/logic.js';
import * as Pz from '../games/inkgrid/js/puzzle.js';
import { BANK } from '../games/inkgrid/js/bank.js';
import { STRETCHES, panelRows, isInk, INK } from '../games/inkgrid/js/scroll.js';
import { PANELS, pid } from '../games/inkgrid/js/data.js';
import { sanitize, fresh, migrate, record, isOpen, nextPanel, carryFor, stretchDone } from '../games/inkgrid/js/save.js';
import { play } from './inkgrid-bot.mjs';

// every line of length n, as arrays of 0 / 1
const allLines = (n) => [...Array(1 << n)].map((_, m) => [...Array(n)].map((_, i) => (m >> i) & 1));

test('clues', () => {
  assert.deepEqual(L.cluesOf([0, 1, 1, 0, 1]), [2, 1]);
  assert.deepEqual(L.cluesOf([0, 0, 0]), [0]);
  assert.deepEqual(L.cluesOf([1, 1, 1]), [3]);
});

test('solveLine matches brute force on every short line and partial knowledge', () => {
  const r = L.rng(3);
  for (const n of [1, 3, 5, 7]) {
    const lines = allLines(n);
    for (let trial = 0; trial < 300; trial++) {
      const sol = lines[Math.floor(r() * lines.length)], clue = L.cluesOf(sol);
      const know = sol.map((v) => (r() < 0.35 ? v : -1));
      // sometimes knowledge that contradicts the clue
      if (r() < 0.2) { const i = Math.floor(r() * n); know[i] = 1 - sol[i]; }
      const fits = lines.filter((l) => L.sameClue(L.cluesOf(l), clue) && l.every((v, i) => know[i] === -1 || know[i] === v));
      const got = L.solveLine(clue, know);
      if (!fits.length) { assert.equal(got, null); continue; }
      const want = know.map((v, i) => (v !== -1 ? v : fits.every((l) => l[i] === 1) ? 1 : fits.every((l) => l[i] === 0) ? 0 : -1));
      assert.deepEqual(got, want, `n ${n} clue ${clue} know ${know}`);
    }
  }
});

test('the scroll: strips are 4H - 3 wide, ink letters have washes, panels share edges', () => {
  assert.equal(STRETCHES.length, 5);
  for (const [s, st] of STRETCHES.entries()) {
    const H = st.rows.length;
    assert.equal(st.panels.length, 4);
    for (const row of st.rows) { assert.equal(row.length, 4 * H - 3); for (const ch of row) assert.ok(isInk(ch) ? INK[ch] : '.~,'.includes(ch), `${st.id}: ${ch}`); }
    for (let p = 0; p < 3; p++) {
      const a = panelRows(s, p), b = panelRows(s, p + 1);
      for (let r = 0; r < H; r++) assert.equal(a[r][H - 1], b[r][0]);
    }
  }
  assert.deepEqual(STRETCHES.map((s) => s.rows.length), [8, 9, 10, 11, 12]);
  assert.equal(PANELS.length, 20);
});

test('bank: every panel has one answer, and lines alone finish it from its givens', () => {
  STRETCHES.forEach((st, s) => {
    const H = st.rows.length;
    for (let p = 0; p < 4; p++) {
      const G = Pz.newGame(s, p), g = new Int8Array(H * H).fill(-1);
      for (const i of BANK[s][p].givens) g[i] = G.sol[i];
      const res = L.lineSolve(G.clues, H, H, g);
      assert.ok(!res.stuck && !res.bad, `${st.id} ${p}`);
      assert.deepEqual(Array.from(res.g), Array.from(G.sol));
      assert.equal(L.countSolutions(G.clues, H, H, g), 1);
      // no given is spare
      for (const k of BANK[s][p].givens) { const h = Int8Array.from(g); h[k] = -1; assert.ok(L.lineSolve(G.clues, H, H, h).stuck, `${st.id} ${p}: given ${k} is spare`); }
    }
  });
});

test('a panel in play: strokes, undo, lines, crosses, the finish', () => {
  const G = Pz.newGame(0, 0), H = G.H;
  assert.equal(G.cells.filter((v) => v).length, BANK[0][0].givens.length);
  // ink the whole bottom-but-one row's answer
  const r = H - 2, cells = Pz.lineCells(G, 'r', r).filter((i) => G.sol[i]).map((i) => ({ i, v: 1 }));
  assert.ok(Pz.apply(G, cells, false).length);
  const fresh = Pz.refreshLines(G);
  assert.ok(fresh.some((x) => x.type === 'r' && x.i === r));
  Pz.apply(G, Pz.crossBlanks(G, 'r', r), true);
  assert.equal(G.undo.length, 1, 'crosses join the stroke');
  Pz.undo(G);
  assert.equal(G.cells.filter((v) => v).length, BANK[0][0].givens.length);
  assert.equal(G.rowDone[r], 0);
  // solve it from the answer
  Pz.apply(G, Array.from(G.sol).map((v, i) => ({ i, v: v ? 1 : 0 })), false);
  assert.ok(Pz.isSolved(G));
  Pz.finish(G); assert.ok(G.done); assert.ok(G.cells.every((v, i) => v === (G.sol[i] ? 1 : 2)));
});

test('carried edges: a finished neighbour locks the shared column', () => {
  const G = Pz.newGame(1, 1, { left: true, right: false }), H = G.H;
  for (let rr = 0; rr < H; rr++) { const i = rr * H; assert.equal(G.lock[i], 2); assert.equal(G.cells[i], G.sol[i] ? 1 : 2); }
  assert.equal(G.lock[H - 1], BANK[1][1].givens.includes(H - 1) ? 1 : 0);
  // locked squares don't change
  assert.equal(Pz.apply(G, [{ i: 0, v: G.cells[0] === 1 ? 0 : 1 }], false).length, 0);
});

test('hints: wrong squares first, then a line that follows from what is down', () => {
  const G = Pz.newGame(2, 1), H = G.H;
  const bad = G.sol.findIndex((v, i) => !v && !G.lock[i]);
  Pz.apply(G, [{ i: bad, v: 1 }], false);
  let h = Pz.hintFrom(G);
  assert.equal(h.kind, 'wrong'); assert.ok(h.cells.some((x) => x.idx === bad));
  Pz.apply(G, h.cells.map((x) => ({ i: x.idx, v: x.v })), false);
  // following hints alone finishes the panel, and every hint is true
  for (let k = 0; k < 400 && !Pz.isSolved(G); k++) {
    h = Pz.hintFrom(G); assert.ok(h);
    for (const x of h.cells) assert.equal(x.v === 1 ? 1 : 0, G.sol[x.idx]);
    if (h.kind === 'line') assert.match(h.why, /row|column/);
    Pz.apply(G, h.cells.map((x) => ({ i: x.idx, v: x.v })), false);
  }
  assert.ok(Pz.isSolved(G));
});

test('save: round trip, resume, validation', () => {
  const G = Pz.newGame(3, 2, { left: true, right: true });
  Pz.apply(G, [{ i: 5, v: 2 }], false); G.sec = 12.3;
  const g = Pz.toSave(G), back = Pz.fromSave(g);
  assert.deepEqual(Array.from(back.cells), Array.from(G.cells));
  const s = fresh(); s.game = g; s.panels.spring0 = { sec: 40, solves: 1, seal: true };
  const t = sanitize(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(t.game.cells, g.cells); assert.deepEqual(t.panels.spring0, { sec: 40, solves: 1, seal: true });
  assert.equal(sanitize({ game: { s: 3, p: 2, cells: '9'.repeat(121) } }).game, null);
  assert.equal(sanitize({ game: { s: 7, p: 0, cells: '' } }).game, null);
  assert.deepEqual(sanitize({ panels: { nope: { solves: 3 }, wood1: { solves: 0 } } }).panels, {});
  assert.equal(sanitize('junk').mode, 1);
  assert.equal(migrate('1').muted, true); assert.equal(migrate(null).muted, false);
});

test('progress: stretches unroll in order, panels open together, edges carry', () => {
  const s = fresh();
  assert.ok(isOpen(s, 0)); assert.ok(!isOpen(s, 1));
  assert.deepEqual(nextPanel(s), { s: 0, p: 0 });
  record(s, pid(0, 2), 30, true);
  // a panel next to a finished one comes first
  assert.deepEqual(nextPanel(s), { s: 0, p: 1 });
  assert.deepEqual(carryFor(s, 0, 1), { left: false, right: true });
  assert.deepEqual(carryFor(s, 0, 3), { left: true, right: false });
  for (const p of [0, 1, 3]) record(s, pid(0, p), 50, false);
  assert.ok(stretchDone(s, 0)); assert.ok(isOpen(s, 1)); assert.deepEqual(nextPanel(s), { s: 1, p: 0 });
  // records: best time and seal kept
  let r = record(s, pid(0, 0), 40, true); assert.ok(r.best && r.newSeal);
  r = record(s, pid(0, 0), 45, false); assert.ok(!r.best && !r.newSeal);
  assert.deepEqual(s.panels.spring0, { sec: 40, solves: 3, seal: true });
});

test('bots: the logician seals every panel; sloppy players always finish with hints', () => {
  const rand = L.rng(11);
  STRETCHES.forEach((st, s) => {
    for (let p = 0; p < 4; p++) {
      for (const carry of [null, { left: p > 0, right: p < 3 }]) {
        const a = play(s, p, 'logician', rand, carry); assert.ok(a.solved && a.hints === 0, `${st.id} ${p}`);
        const b = play(s, p, 'sloppy', rand, carry); assert.ok(b.solved, `${st.id} ${p} sloppy`);
      }
    }
  });
});

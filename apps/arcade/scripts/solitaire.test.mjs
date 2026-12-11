// Solitaire: rules, solver, deals, feats and the save.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../games/solitaire/js/rules.js';
import { solve } from '../games/solitaire/js/solver.js';
import { findDeal, FEATS, FEAT_OF, check, TABLES, BACKS, isOpen, suitDone } from '../games/solitaire/js/feats.js';
import { sanitize, serialize, fresh, migrate } from '../games/solitaire/js/save.js';
import { playDeal } from './solitaire-bot.mjs';

const st = (tab, extra) => ({ tab: tab.map((col) => col.map(([c, up]) => ({ c, up }))), stock: [], waste: [], found: [[], [], [], []], draw: 1, ...extra });
const C = R.cardOf;

test('a deal has every card once: 28 on the table, 7 face up, 24 in the stock', () => {
  for (const seed of [1, 2, 99, 123456789]) {
    const s = R.deal(seed, 1);
    const all = [...s.stock, ...s.tab.flat().map((x) => x.c)];
    assert.equal(new Set(all).size, 52);
    assert.equal(s.stock.length, 24);
    s.tab.forEach((col, i) => { assert.equal(col.length, i + 1); assert.ok(col[i].up); assert.equal(col.filter((x) => x.up).length, 1); });
  }
  assert.deepEqual(R.deal(5, 1).stock, R.deal(5, 1).stock, 'seeded');
});

test('stacking, home, runs and kings to empty columns', () => {
  assert.ok(R.canStack(C(0, 7), C(3, 8)), 'red 7 on a dark 8');
  assert.ok(!R.canStack(C(0, 7), C(1, 8)), 'not red on red');
  assert.ok(!R.canStack(C(0, 7), C(3, 9)));
  const s = st([[[C(3, 9), false], [C(3, 8), true], [C(0, 7), true]], [], [[C(2, 8), true]], [[C(0, 13), true]], [], [], []]);
  assert.equal(R.runLen(s.tab[0]), 2);
  assert.ok(R.isLegal(s, 't0>t2:1'), 'the 7 onto the other 8');
  assert.ok(!R.isLegal(s, 't0>t1:2'), 'only a king to an empty column');
  assert.ok(R.isLegal(s, 't3>t1:1'));
  assert.ok(!R.isLegal(s, 't0>f0:1'), 'a 7 cannot go home on nothing');
  const info = R.applyMove(s, 't0>t2:1');
  assert.equal(info.flipped, -1);
  R.applyMove(s, 't0>t1:1') ; // illegal moves are the caller's to check; this one isn't checked
});

test('moving a run off a face-down card turns it over', () => {
  const s = st([[[C(3, 9), false], [C(3, 8), true], [C(0, 7), true]], [[C(1, 9), true]], [], [], [], [], []]);
  assert.ok(R.isLegal(s, 't0>t1:2'));
  const info = R.applyMove(s, 't0>t1:2');
  assert.equal(info.flipped, 0);
  assert.ok(s.tab[0][0].up);
  assert.deepEqual(s.tab[1].map((x) => x.c), [C(1, 9), C(3, 8), C(0, 7)]);
});

test('the stock: draw 1, draw 3 and turning it over', () => {
  const s = R.deal(7, 3);
  R.applyMove(s, 'D'); assert.equal(s.waste.length, 3); assert.equal(s.stock.length, 21);
  while (s.stock.length) R.applyMove(s, 'D');
  assert.ok(!R.isLegal(s, 'D')); assert.ok(R.isLegal(s, 'R'));
  const before = R.deal(7, 3).stock.slice();
  R.applyMove(s, 'R');
  assert.deepEqual(s.stock, before, 'turning over restores the order');
});

test('undo is the game replayed without its last move', () => {
  const d = findDeal(42, 1);
  const g = R.newGame(d.seed, 1);
  for (const mv of d.line.slice(0, 40)) R.play(g, mv);
  const u = R.undo(g);
  const h = R.replay(d.seed, 1, d.line.slice(0, 39));
  assert.deepEqual(u.s, h.s);
  assert.equal(u.log.length, 39);
});

test('the solver wins the deals it says it wins, on both draws', () => {
  let solved = 0;
  for (let seed = 1; seed <= 40; seed++) for (const draw of [1, 3]) {
    const r = solve(R.deal(seed, draw), { limit: 40000 });
    if (!r.ok) continue;
    solved++;
    const g = R.newGame(seed, draw);
    for (const mv of r.line) { assert.ok(R.isLegal(g.s, mv), `seed ${seed} draw ${draw}: ${mv}`); R.play(g, mv); }
    assert.ok(R.isWon(g.s));
  }
  assert.ok(solved > 45, `solved ${solved} of 80`);
});

test('the solver knows a dead end, and answers mid-game', () => {
  // each queen waits on the other's king, and both jacks are buried under them
  const dead = st([[[C(0, 13), false], [C(3, 11), false], [C(0, 12), true]], [[C(3, 13), false], [C(0, 11), false], [C(3, 12), true]], [], [], [], [], []]);
  for (let s = 0; s < 4; s++) for (let r = 1; r <= (s === 1 || s === 2 ? 13 : 10); r++) dead.found[s].push(C(s, r));
  const r = solve(dead, { limit: 1000 });
  assert.equal(r.ok, false); assert.equal(r.sure, true);
  const d = findDeal(77, 1), g = R.newGame(d.seed, 1);
  for (const mv of d.line.slice(0, 30)) R.play(g, mv);
  assert.ok(solve(g.s).ok, 'still winnable after 30 moves of a winning line');
});

test('every deal handed out can be won, and the deal of the day is the same for everyone', () => {
  for (const draw of [1, 3]) for (let i = 0; i < 12; i++) {
    const d = findDeal(5000 + i * 31, draw);
    assert.ok(d, 'found one');
    assert.equal(d.par % 5, 0);
    assert.ok(d.par >= d.line.length && d.par < d.line.length + 5);
    const g = R.newGame(d.seed, draw);
    for (const mv of d.line) R.play(g, mv);
    assert.ok(R.isWon(g.s));
  }
  const a = findDeal(R.daySeed('2026-12-11'), 1), b = findDeal(R.daySeed('2026-12-11'), 1);
  assert.deepEqual([a.seed, a.par], [b.seed, b.par]);
  assert.notEqual(R.daySeed('2026-12-11'), R.daySeed('2026-12-12'));
});

test('a tap picks home first, then a move that turns a card over', () => {
  const s = st([[[C(0, 1), true]], [[C(3, 9), false], [C(1, 8), true]], [[C(2, 9), true]], [[C(3, 9), true]], [], [], []]);
  assert.equal(R.bestMoveFor(s, 't0', 1), 't0>f0:1');
  const mv = R.bestMoveFor(s, 't1', 1);
  assert.ok(mv === 't1>t2:1' || mv === 't1>t3:1');
  const k = st([[[C(0, 13), true]], [], [], [], [], [], []]);
  assert.equal(R.bestMoveFor(k, 't0', 1), null, 'a lone king never hops between empty columns');
});

test('stats: runs, empty columns, kings, aces, borrowing and the order suits finish', () => {
  const d = findDeal(9, 1), g = R.newGame(d.seed, 1);
  for (const mv of d.line) R.play(g, mv);
  const s = g.stats;
  assert.equal(s.moves, d.line.length);
  assert.equal(s.suitOrder.length, 4);
  assert.ok(s.acesAt > 0 && s.acesAt <= s.moves);
  assert.ok(s.revealAt > 0);
  assert.ok(s.maxRun >= 1);
  // borrowing back from home
  const b = st([[[C(3, 3), true]], [], [], [], [], [], []]);
  b.found[0] = [C(0, 1), C(0, 2)];
  const gb = { seed: 0, draw: 1, log: [], s: b, stats: R.freshStats() };
  R.play(gb, 'f0>t0:1');
  assert.equal(gb.stats.borrowed, 1);
});

test('52 feats, one for every card, and painting counts chain', () => {
  assert.equal(FEATS.length, 52);
  assert.equal(new Set(FEATS.map((f) => f.card)).size, 52);
  for (let c = 0; c < 52; c++) assert.ok(FEAT_OF[c] && FEAT_OF[c].text.length > 5);
  const painted = Array(52).fill(false);
  for (let i = 0; i < 9; i++) painted[[1, 2, 14, 15, 27, 28, 40, 41, 42][i]] = true;
  // a first win at par, no undo, no hints, no Finish, Draw 1, in 2 minutes
  const stats = { ...R.freshStats(), suitOrder: [2, 0, 1, 3] };
  const got = check('win', painted, { st: stats, win: { draw: 1, daily: false, par: 120, moves: 118, sec: 120, undos: 0, hints: 0, auto: false }, tot: { wins: 1, wins3: 0, daily: 0, streak: 1 } });
  const names = got.map(R.cardName);
  for (const n of ['A♥', 'K♥', 'A♠', 'Q♣', '9♦', '10♥']) assert.ok(names.includes(n), n + ' painted');
  assert.ok(!names.includes('Q♥'), 'hearts were not first');
  assert.ok(!names.includes('A♦'), 'not a deal of the day');
  assert.ok(!got.some((c) => painted[c]), 'never repaints');
  // live feats
  const live = check('live', painted, { st: { ...R.freshStats(), emptied: 1, maxRun: 12 } });
  assert.deepEqual(live.map(R.cardName).sort(), ['4♣', '5♣', '6♥', '10♥'].sort(), 'and the tenth painted card paints the 10♥');
});

test('suits painted open tables and backs', () => {
  const p = Array(52).fill(false);
  assert.ok(isOpen(TABLES[0], p) && isOpen(BACKS[0], p));
  assert.ok(!isOpen(TABLES[1], p));
  for (let r = 1; r <= 13; r++) p[C(0, r)] = true;
  assert.ok(suitDone(p, 0) && isOpen(TABLES[1], p) && isOpen(BACKS[1], p) && !isOpen(TABLES[2], p));
  assert.ok(!isOpen(BACKS[5], p));
  assert.ok(isOpen(BACKS[5], Array(52).fill(true)));
});

test('the save: round trip, junk thrown out, a deal in progress kept', () => {
  const s = fresh();
  s.painted[3] = true; s.unseen = [3]; s.wins = 4; s.wins3 = 1; s.daily = 1; s.dailyWon = ['2026-12-11']; s.streak = 2; s.bestStreak = 2; s.table = 'rose'; s.draw = 3;
  s.game = { seed: 99, draw: 1, par: 120, daily: null, log: ['D', 't0>t3:1'], sec: 12.5, undos: 1, hints: 0, auto: false };
  const back = sanitize(JSON.parse(serialize(s)));
  assert.deepEqual(back, s);
  const junk = sanitize({ painted: 'nope', wins: -5, wins3: 9, table: 'disco', back: 1, draw: 7, game: { seed: 'x', log: ['bad'] }, dailyWon: ['yesterday'] });
  assert.equal(junk.painted.filter(Boolean).length, 0);
  assert.equal(junk.wins, 0); assert.equal(junk.wins3, 0);
  assert.equal(junk.table, 'studio'); assert.equal(junk.back, 'lattice'); assert.equal(junk.draw, 1);
  assert.equal(junk.game, null); assert.deepEqual(junk.dailyWon, []);
  assert.equal(sanitize({ game: { seed: 1, log: ['D', 'zz'] } }).game, null);
  assert.equal(sanitize({ unseen: [3], painted: '0'.repeat(52) }).unseen.length, 0, 'only painted cards are new');
  assert.equal(migrate('1').muted, true);
  assert.equal(migrate(null).muted, false);
});

test('a careful player wins most deals and a sloppy one wins far over par', () => {
  let careful = 0, sloppyOver = 0, sloppyWins = 0;
  for (let i = 0; i < 20; i++) {
    const d = findDeal(3000 + i * 13, 1);
    if (playDeal(d.seed, 1, 'careful').won) careful++;
    const o = playDeal(d.seed, 1, 'sloppy');
    if (o.won) { sloppyWins++; sloppyOver += o.moves - d.par; }
  }
  assert.ok(careful >= 8, `careful won ${careful} of 20`);
  assert.ok(!sloppyWins || sloppyOver / sloppyWins > 20, 'sloppy wins are long');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { newLife, step, turn, stepTime, outcome, underRobin } from '../games/garden-snake/js/rules.js';
import { COLS, ROWS, INSTARS, PLANT, PLANTS, BUGS, BUG_ORDER, ROBIN, LEAF_LIFE, FRESH, TWIG_AT, START_LEN, wingsFor, plantsOpen, WINGS } from '../games/garden-snake/js/data.js';
import { sanitize, raise, kindsRaised } from '../games/garden-snake/js/save.js';
import { playLife } from './garden-snake-bot.mjs';

const one = (R) => { R.waiting = false; return step(R, stepTime(R) + 1e-9); }; // exactly one move
const put = (R, kind, x, y, age = 5) => { R.leaves = [{ id: 99, kind, x, y, age }]; };

test('the same seed plays the same life', () => {
  const a = playLife(7, 'good'), b = playLife(7, 'good');
  assert.equal(a.score, b.score); assert.deepEqual(a.stats, b.stats);
});

test('a life starts small, heading right, with its egg plant out', () => {
  const R = newLife({ seed: 2, plant: 'cabbage' });
  assert.equal(R.body.length, START_LEN); assert.deepEqual(R.dir, { x: 1, y: 0 });
  assert.ok(R.leaves.some((l) => l.kind === 'cabbage'));
  assert.equal(R.leaves.length, INSTARS[0].leaves);
});

test('a new life waits, still, for the first swipe', () => {
  const R = newLife({ seed: 1 }); const head = { ...R.body[0] };
  for (let i = 0; i < 100; i++) step(R, 0.05);
  assert.deepEqual(R.body[0], head); assert.ok(R.leaves.every((l) => l.age <= 1), 'leaves wait too');
  assert.equal(turn(R, -1, 0), false, 'not backwards');
  assert.equal(turn(R, 0, -1), true); step(R, 0.001);
  assert.deepEqual(R.body[0], { x: head.x, y: head.y - 1 }, 'it sets off at once');
});

test('turns: no reversing, no repeats, at most two waiting', () => {
  const R = newLife({ seed: 1 }); R.waiting = false;
  assert.equal(turn(R, -1, 0), false); assert.equal(turn(R, 1, 0), false);
  assert.equal(turn(R, 0, -1), true); assert.equal(turn(R, 0, 1), false); // back on the queued turn
  assert.equal(turn(R, -1, 0), true); assert.equal(turn(R, 0, 1), false); // queue full
  R.leaves = []; one(R); assert.deepEqual(R.dir, { x: 0, y: -1 });
});

test('the fence ends a life', () => {
  const R = newLife({ seed: 1 }); R.leaves = []; R.open = []; R.plant = 'nettle';
  let evs = []; while (!R.over) { R.leaves = [{ id: 1, kind: 'nettle', x: 0, y: 0, age: 0 }]; evs = one(R); }
  assert.equal(R.why, 'fence'); assert.ok(evs.some((e) => e.type === 'end'));
});

test('running into yourself ends a life, but chasing your own tail is fine', () => {
  const R = newLife({ seed: 1 });
  R.body = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }]; R.dir = { x: 0, y: -1 };
  put(R, 'nettle', 0, 0); turn(R, 1, 0); one(R);
  assert.equal(R.over, false, 'the tail moves away as the head arrives');
  R.body = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }, { x: 6, y: 4 }]; R.dir = { x: 0, y: -1 }; R.queue = [];
  turn(R, 1, 0); one(R); assert.equal(R.why, 'self');
});

test('eating grows, scores, counts the diet; cabbage grows two', () => {
  const R = newLife({ seed: 1 }); const h = R.body[0];
  put(R, 'cabbage', h.x + 1, h.y);
  const evs = one(R); const e = evs.find((x) => x.type === 'eat');
  assert.equal(e.kind, 'cabbage'); assert.equal(e.pts, PLANT.cabbage.pts); assert.equal(R.diet.cabbage, 1);
  R.leaves = []; one(R); one(R); one(R);
  assert.equal(R.body.length, START_LEN + 2);
});

test('a fresh leaf scores half as much again', () => {
  const R = newLife({ seed: 1 }); const h = R.body[0];
  put(R, 'nettle', h.x + 1, h.y, FRESH / 2);
  const e = one(R).find((x) => x.type === 'eat');
  assert.equal(e.fresh, true); assert.equal(e.pts, 15);
});

test('leaves wither after their life and sprout again; the egg plant always has one out', () => {
  const R = newLife({ seed: 4, plant: 'grass' }); R.waiting = false; R.body = [{ x: 7, y: 20 }, { x: 6, y: 20 }, { x: 5, y: 20 }];
  let wilts = 0; const dt = 1 / 30;
  for (let t = 0; t < LEAF_LIFE + 0.5; t += dt) {
    R.dir = { x: 0, y: 0 }; R.acc = 0; // hold still
    for (const e of step(R, dt)) if (e.type === 'wilt') wilts++;
    assert.ok(R.leaves.some((l) => l.kind === 'grass'));
  }
  assert.ok(wilts >= 2);
});

test('leaves never sprout on the caterpillar or right in front of its head', () => {
  for (let s = 1; s < 40; s++) {
    const R = newLife({ seed: s });
    for (const l of R.leaves) {
      assert.ok(!R.body.some((b) => b.x === l.x && b.y === l.y));
      assert.ok(Math.max(Math.abs(l.x - R.body[0].x), Math.abs(l.y - R.body[0].y)) >= 2);
    }
  }
});

test('molts come at the instar thresholds, step faster, and bring the twig at the 4th', () => {
  const R = newLife({ seed: 3 }); const molts = []; let twig = null;
  for (let i = 0; i < INSTARS[INSTARS.length - 1].at; i++) {
    const h = R.body[0]; put(R, 'nettle', h.x + R.dir.x, h.y + R.dir.y);
    if (h.x + R.dir.x >= COLS - 1) { R.body = [{ x: 3, y: 5 }, { x: 2, y: 5 }, { x: 1, y: 5 }]; R.dir = { x: 1, y: 0 }; R.leaves = [{ id: 9, kind: 'nettle', x: 4, y: 5, age: 5 }]; R.grow = 0; }
    for (const e of one(R)) { if (e.type === 'molt') molts.push(R.eaten); if (e.type === 'twig') twig = e; }
  }
  assert.deepEqual(molts, INSTARS.slice(1).map((x) => x.at));
  for (let i = 1; i < INSTARS.length; i++) assert.ok(INSTARS[i].step < INSTARS[i - 1].step);
  assert.ok(twig); assert.equal(R.instar, INSTARS.length - 1);
  const edge = twig.x === 0 || twig.y === 0 || twig.x === COLS - 1 || twig.y === ROWS - 1;
  assert.ok(edge, 'the twig sits at the bed\'s edge');
});

test('crawling onto the twig pupates: a butterfly by diet, wings by length', () => {
  const R = newLife({ seed: 1, plant: 'nettle' });
  R.instar = TWIG_AT; R.eaten = 10; R.diet = { nettle: 6, cabbage: 4 };
  // a simple straight body hugging the left, head at the top heading up to a twig on the top edge
  R.body = Array.from({ length: 20 }, (_, i) => ({ x: 1, y: 1 + i })).concat(Array.from({ length: 10 }, (_, i) => ({ x: 2 + i, y: 20 })));
  R.dir = { x: 0, y: -1 }; R.twig = { x: 1, y: 0 }; R.leaves = [];
  const evs = one(R);
  assert.ok(evs.some((e) => e.type === 'pupate')); assert.equal(R.why, 'pupa');
  assert.equal(R.result.bug, 'peacock'); assert.equal(R.result.wings, wingsFor(30));
});

test('a mixed diet makes a moth; half or more of one plant makes its butterfly', () => {
  const R = newLife({ seed: 1, plant: 'nettle' });
  R.eaten = 10; R.diet = { nettle: 4, cabbage: 3, grass: 3 }; assert.equal(outcome(R).bug, 'angleshades');
  R.diet = { nettle: 4, cabbage: 5, grass: 1 }; assert.equal(outcome(R).bug, 'largewhite');
  R.diet = { nettle: 5, cabbage: 5 }; assert.equal(outcome(R).bug, 'peacock', 'a tie goes to the egg\'s plant');
});

test('wings by length', () => {
  assert.equal(wingsFor(10), 1); assert.equal(wingsFor(WINGS[1].len), 2); assert.equal(wingsFor(WINGS[2].len), 3);
});

test('the robin: its shadow shows first, never over the head; a peck takes the tail, the head ends the life', () => {
  for (let s = 1; s < 30; s++) {
    const R = newLife({ seed: s }); R.waiting = false; R.instar = ROBIN.from; R.robinT = 0; R.leaves = []; R.open = [];
    R.body = Array.from({ length: 12 }, (_, i) => ({ x: 12 - i, y: 10 })); R.dir = { x: 0, y: 1 };
    const evs = step(R, 0.001); const sh = evs.find((e) => e.type === 'shadow');
    assert.ok(sh, 'a shadow appears');
    assert.ok(!underRobin(R.robin, R.body[0]));
  }
  const R = newLife({ seed: 1 }); R.waiting = false; R.instar = ROBIN.from; R.leaves = []; R.open = [];
  R.body = Array.from({ length: 12 }, (_, i) => ({ x: 12 - i, y: 10 })); R.prev = R.body.map((x) => ({ ...x }));
  R.robin = { x: 6, y: 10, s: 'shadow', t: ROBIN.shadow - 0.001 }; R.acc = -99;
  const evs = step(R, 0.01); const p = evs.find((e) => e.type === 'peck');
  assert.equal(p.head, false); assert.equal(R.body.length, 5, 'pecked from the first segment under it'); assert.equal(p.lost, 7);
  const R2 = newLife({ seed: 1 }); R2.waiting = false; R2.instar = ROBIN.from; R2.leaves = []; R2.open = []; R2.acc = -99;
  R2.body = Array.from({ length: 12 }, (_, i) => ({ x: 12 - i, y: 10 }));
  R2.robin = { x: 11, y: 10, s: 'shadow', t: ROBIN.shadow - 0.001 };
  step(R2, 0.01); assert.equal(R2.why, 'robin');
  const R3 = newLife({ seed: 1 }); R3.waiting = false; R3.instar = ROBIN.from; R3.leaves = []; R3.open = []; R3.acc = -99;
  R3.body = Array.from({ length: 12 }, (_, i) => ({ x: 12 - i, y: 10 }));
  R3.robin = { x: 10, y: 11, s: 'shadow', t: ROBIN.shadow - 0.001 };
  step(R3, 0.01); assert.equal(R3.body.length, ROBIN.keep, 'it always leaves the head and two segments');
});

test('no robin before its instar', () => {
  const R = newLife({ seed: 5 }); R.waiting = false; R.robinT = 0; R.body = Array.from({ length: 12 }, (_, i) => ({ x: 12 - i, y: 10 }));
  for (let i = 0; i < 200; i++) assert.ok(!step(R, 0.05).some((e) => e.type === 'shadow') || R.instar >= ROBIN.from);
});

test('bots: a careful player raises its butterfly, a sloppy one often does not', () => {
  let goodPupa = 0, sloppyPupa = 0, grand = 0;
  for (let s = 1; s <= 12; s++) {
    const g = playLife(s, 'good'); if (g.why === 'pupa' && !g.result.moth) goodPupa++;
    const sl = playLife(s, 'sloppy'); if (sl.why === 'pupa' && !sl.result.moth) sloppyPupa++;
    const sh = playLife(s, 'sharp'); if (sh.result && sh.result.wings === 3) grand++;
  }
  assert.ok(goodPupa >= 10, `good raised ${goodPupa}/12`);
  assert.ok(sloppyPupa <= 8, `sloppy raised ${sloppyPupa}/12`);
  assert.ok(grand >= 8, `sharp grand ${grand}/12`);
});

test('every plant is open by the time it can be, and every butterfly has a plant', () => {
  assert.deepEqual(plantsOpen(0), ['nettle', 'cabbage', 'grass']);
  assert.equal(plantsOpen(BUG_ORDER.length).length, PLANTS.length);
  for (const p of PLANTS) assert.equal(BUGS[p.bug].plant, p.id);
  assert.equal(BUG_ORDER.length, Object.keys(BUGS).length);
});

test('save: sanitize rejects junk, raising opens plants', () => {
  const s = sanitize({ best: -5, raised: { peacock: { n: 2, wings: 9 }, nope: { n: 1 } }, egg: 'carrot', music: 7, recent: ['peacock', 'nope'] }, '1');
  assert.equal(s.best, 0); assert.deepEqual(s.raised, { peacock: { n: 2, wings: 3 } });
  assert.equal(s.egg, 'nettle', 'a plant not yet open falls back'); assert.equal(s.music, 1); assert.equal(s.muted, true);
  assert.deepEqual(s.recent, ['peacock']);
  const t = sanitize(null);
  assert.deepEqual(raise(t, 'peacock', 1), { first: true, bigger: false, opened: ['trefoil'] });
  assert.deepEqual(raise(t, 'peacock', 2), { first: false, bigger: true, opened: [] });
  assert.equal(raise(t, 'angleshades', 1).opened.length, 0, 'the moth opens nothing');
  assert.equal(kindsRaised(t), 1);
});

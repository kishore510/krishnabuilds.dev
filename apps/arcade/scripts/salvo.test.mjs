// Salvo's rules and the admirals' aim (games/salvo/js/battle.js), plus a
// parse check of every module. Run: node --test scripts/salvo.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { N, SHIPS, ORDERS, ORDER_IDS, ADMIRALS, SEAS, LINES, HINTS, pattern, FLEET_CELLS } from '../games/salvo/js/data.js';
import * as R from '../games/salvo/js/battle.js';
import { fight, SKILLS } from './salvo-bot.mjs';

const DIR = new URL('../games/salvo/js/', import.meta.url);
const fixed = [
  { id: 'flag', x: 0, y: 0, dir: 0 }, { id: 'frigate', x: 0, y: 2, dir: 0 }, { id: 'ketch', x: 0, y: 4, dir: 0 },
  { id: 'gunboat', x: 0, y: 6, dir: 0 }, { id: 'skiff', x: 0, y: 8, dir: 0 },
];
const battle = (o) => R.newBattle({ seed: 7, admiral: 0, fleet: fixed, loadout: ['sonar', 'broadside', 'torpedo'], ...o });
// put the enemy on the same fixed layout so moves are predictable
function mirror(B) {
  const own = new Array(N * N).fill(-1);
  B.e.ships.forEach((s, i) => { const p = fixed[i]; s.x = p.x; s.y = p.y; s.dir = 0; s.cells = R.shipCells(p.x, p.y, 0, s.len); s.cells.forEach(([x, y]) => (own[R.idx(x, y)] = i)); });
  B.e.own = own; return B;
}
const pass = (B) => { const mv = R.choose(B, 'e'); assert.ok(R.play(B, 'e', mv)); };

test('every module parses as an ES module', () => {
  for (const f of readdirSync(DIR)) if (f.endsWith('.js')) execFileSync(process.execPath, ['--check', '--input-type=module'], { input: readFileSync(new URL(f, DIR)) });
});

test('the tables hang together', () => {
  assert.equal(FLEET_CELLS, 17);
  assert.deepEqual(SHIPS.map((s) => s.slot).filter((s) => s >= 0).sort(), [0, 1, 2]);
  for (const id of ORDER_IDS) assert.ok(ORDERS[id] && ORDERS[id].charge > 0, id);
  const rewards = ADMIRALS.map((a) => a.reward.order).filter(Boolean);
  assert.deepEqual([...new Set(rewards)].sort(), ['mortar', 'torpedo', 'twin']);
  for (const a of ADMIRALS) {
    assert.ok(SEAS[a.sea], a.id); assert.ok(LINES[a.id], a.id);
    for (const k of ['start', 'theyHit', 'theyMiss', 'youHit', 'youMiss', 'youSink', 'theySink', 'order', 'low', 'win', 'lose']) assert.ok(LINES[a.id][k] && LINES[a.id][k].length, `${a.id}.${k}`);
    for (const o of a.orders) assert.ok(ORDERS[o], o);
  }
  for (const k of ['aim', 'place', 'orders', 'sonar', 'turn', 'silenced', 'sunk', 'low']) assert.ok(HINTS[k], k);
});

test('every placement style makes a legal fleet, and keeps its habit', () => {
  for (const style of ['loose', 'edges', 'spread', 'cluster', 'smart']) {
    for (let s = 1; s <= 60; s++) {
      const f = R.randomFleet(R.rng(s * 31 + style.length), style);
      assert.equal(R.fleetProblems(f), null, `${style} ${s}`);
      if (style === 'spread' || style === 'smart') {
        const cells = f.flatMap((p, i) => R.shipCells(p.x, p.y, p.dir, SHIPS[i].len).map((c) => [i, ...c]));
        for (const [i, x, y] of cells) for (const [j, u, v] of cells) if (i !== j) assert.ok(Math.max(Math.abs(x - u), Math.abs(y - v)) > 1, `${style} ${s}: ships touch`);
      }
    }
  }
  assert.equal(R.fleetProblems([...fixed.slice(0, 4), { id: 'skiff', x: 9, y: 8, dir: 0 }]), 'off the board');
  assert.equal(R.fleetProblems([...fixed.slice(0, 4), { id: 'skiff', x: 0, y: 6, dir: 0 }]), 'overlap');
});

test('a shell misses, hits, sinks and can\'t hit the same water twice', () => {
  const B = mirror(battle());
  let ev = R.act(B, 'p', 'shell', 9, 9, 0);
  assert.equal(ev.find((e) => e.type === 'miss').x, 9);
  assert.equal(B.turn, 'e'); pass(B);
  assert.equal(R.check(B, 'p', 'shell', 9, 9, 0), 'known');
  R.act(B, 'p', 'shell', 0, 8, 0); pass(B);
  ev = R.act(B, 'p', 'shell', 1, 8, 0);
  assert.ok(ev.some((e) => e.type === 'sunk' && e.ship === 4));
  assert.equal(B.e.known[R.idx(0, 8)], R.SUNK);
  assert.equal(B.p.stats.firstSunk, 'skiff');
});

test('orders load turn by turn, fire their patterns, and are silenced with their ship', () => {
  const B = mirror(battle());
  assert.equal(R.check(B, 'p', 'broadside', 5, 5, 0), 'not loaded');
  for (let i = 0; i < 4; i++) { R.act(B, 'p', 'shell', 9, i, 0); pass(B); }
  assert.ok(R.ready(B, 'p', 'broadside'));
  const ev = R.act(B, 'p', 'broadside', 1, 2, 0);
  assert.deepEqual(ev.filter((e) => e.type === 'hit').map((e) => [e.x, e.y]), [[0, 2], [1, 2], [2, 2]]);
  assert.equal(B.p.charge.broadside, 0);
  assert.deepEqual(pattern('broadside', 4, 4, 1), [[4, 3], [4, 4], [4, 5]]);
  assert.equal(pattern('mortar', 4, 4).length, 5);
  // the enemy sinks your flagship: the order it carried is gone
  const C = battle();
  const flag = C.p.ships[0];
  assert.equal(flag.order, 'sonar');
  C.turn = 'e';
  for (const [x, y] of flag.cells) { C.turn = 'e'; R.act(C, 'e', 'shell', x, y, 0); }
  assert.ok(C.p.lost.sonar);
  assert.ok(C.events.some((e) => e.type === 'silenced' && e.order === 'sonar'));
  C.turn = 'p'; C.p.charge.sonar = 9;
  assert.equal(R.check(C, 'p', 'sonar', 5, 5, 0), 'not loaded');
});

test('sonar counts what is still afloat, and a silent ping clears its patch', () => {
  const B = mirror(battle());
  B.p.charge.sonar = 2;
  let ev = R.act(B, 'p', 'sonar', 1, 1, 0);
  assert.equal(ev.find((e) => e.type === 'sonar').n, 6); // flagship row 0 and frigate row 2, columns 0-2
  pass(B); B.p.charge.sonar = 2;
  ev = R.act(B, 'p', 'sonar', 7, 4, 0);
  assert.equal(ev.find((e) => e.type === 'sonar').n, 0);
  for (const [x, y] of pattern('sonar', 7, 4)) assert.equal(B.e.known[R.idx(x, y)], R.CLEAR);
  assert.equal(B.p.stats.shots, 0, 'sonar fires nothing');
});

test('a torpedo runs its line, leaves a wake and strikes the first ship', () => {
  const B = mirror(battle());
  B.p.charge.torpedo = 5;
  // up column 3 from the bottom: clear water until the frigate (x 0-3) at row 2
  const ev = R.act(B, 'p', 'torpedo', 3, 0, 1);
  const t = ev.find((e) => e.type === 'torpedo');
  assert.deepEqual(t.end, [3, 2]);
  assert.deepEqual(t.wake.map(([, y]) => y), [9, 8, 7, 6, 5, 4, 3]);
  assert.ok(ev.some((e) => e.type === 'hit' && e.x === 3 && e.y === 2));
  // across row 9 there is nothing: it runs out and all of it is clear water
  pass(B); B.p.charge.torpedo = 5;
  const ev2 = R.act(B, 'p', 'torpedo', 0, 9, 0);
  assert.equal(ev2.find((e) => e.type === 'torpedo').res, null);
  for (let x = 0; x < N; x++) assert.equal(B.e.known[R.idx(x, 9)], R.CLEAR);
});

test('twin shells take two different open cells', () => {
  const B = mirror(battle({ loadout: ['twin'] }));
  B.p.charge.twin = 3;
  assert.equal(R.check(B, 'p', 'twin', 0, 0, 0, [[1, 1], [1, 1]]), 'same cell');
  const ev = R.act(B, 'p', 'twin', 0, 0, 0, [[0, 0], [5, 5]]);
  assert.equal(ev.filter((e) => e.type === 'hit' || e.type === 'miss').length, 2);
});

test('the admirals only ever make legal moves and never fire at known water', () => {
  for (let ai = 0; ai < ADMIRALS.length; ai++) for (let s = 1; s <= 6; s++) {
    const B = R.newBattle({ seed: s, admiral: ai, fleet: R.randomFleet(R.rng(s), 'loose'), loadout: ['sonar', 'broadside', 'mortar'] });
    let guard = 0;
    while (!B.over && guard++ < 300) {
      const who = B.turn, mv = R.choose(B, who, who === 'p' ? SKILLS.fair : null);
      assert.equal(R.check(B, who, mv.id, mv.x, mv.y, mv.dir, mv.targets), null, JSON.stringify(mv));
      R.play(B, who, mv);
    }
    assert.ok(B.over, 'the battle ends');
    const loser = B.winner === 'p' ? B.e : B.p;
    assert.ok(loser.ships.every((x) => x.sunk));
  }
});

test('the same seed and play give the same battle', () => {
  const a = fight(5, 2, 'fair'), b = fight(5, 2, 'fair');
  assert.equal(a.winner, b.winner); assert.deepEqual(a.p.stats, b.p.stats); assert.deepEqual(a.e.known, b.e.known);
});

test('the ladder gets harder, and a good player can climb it', () => {
  const rate = (ai, sk, n) => { let w = 0; for (let s = 1; s <= n; s++) if (fight(s, ai, sk).winner === 'p') w++; return w / n; };
  assert.ok(rate(0, 'sharp', 30) > 0.8, 'Pebble is for beating');
  assert.ok(rate(0, 'sloppy', 30) > 0.3, 'even a sloppy player can beat Pebble');
  assert.ok(rate(4, 'sharp', 30) > 0.15, 'Bulwark can be beaten');
  assert.ok(rate(4, 'sloppy', 30) < 0.1, 'but not carelessly');
  assert.ok(rate(0, 'fair', 30) > rate(4, 'fair', 30));
});

test('flags open orders and slots; dares are judged on the battle', () => {
  assert.deepEqual(R.unlocks({}), { orders: ['sonar', 'broadside'], slots: 2 });
  const all = Object.fromEntries(ADMIRALS.map((a) => [a.id, true]));
  const u = R.unlocks(all);
  assert.equal(u.slots, 3); assert.deepEqual(u.orders.sort(), ['broadside', 'mortar', 'sonar', 'torpedo', 'twin']);
  assert.equal(R.openAdmirals({}), 1); assert.equal(R.openAdmirals({ pebble: true }), 2); assert.equal(R.openAdmirals(all), 5);
  const B = battle(); B.winner = 'p';
  B.p.ships[0].sunk = true; B.p.ships[1].sunk = true;
  assert.equal(R.dareMet(B), true, 'three afloat');
  B.p.ships[2].sunk = true;
  assert.equal(R.dareMet(B), false);
  B.winner = 'e'; B.p.ships.forEach((s) => (s.sunk = false));
  assert.equal(R.dareMet(B), false, 'only a win meets a dare');
});

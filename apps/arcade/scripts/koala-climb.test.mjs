// Koala Climb's rules (games/koala-climb/js/climb.js): determinism, the
// data tables, swapping and leaping, each hazard's answer, the fairness of
// the tree ahead, and bots that climb it (careful goes far, sloppy doesn't).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../games/koala-climb/js/climb.js';
import { DIFF, BANDS, CRITTERS, FURS, HATS, UPGRADES, HINTS, LEAP, SLIP, NUT, MAGPIE, POSSUM, PX_PER_M, STEP, SWITCH } from '../games/koala-climb/js/data.js';
import { makeBot } from './koala-climb-bot.mjs';

function climb(skill, diff, seed, maxT = 400) {
  const run = R.newRun({ diff, seed, H: 680 });
  const bot = makeBot(skill, seed, R);
  while (!run.over && run.t < maxT) { bot(run); R.step(run); run.events.length = 0; }
  return run;
}
// a run with nothing on the tree, to place things by hand
function bare(opts = {}) {
  const run = R.newRun(Object.assign({ seed: 3, H: 680 }, opts));
  run.objs = []; run.genH = 1e9;
  return run;
}
const put = (run, kind, side, ahead, extra) => { const o = Object.assign({ id: 9000 + run.objs.length, kind, side, at: run.h + ahead }, extra || {}); run.objs.push(o); return o; };
const until = (run, fn, max = 10) => { for (let i = 0; i < max / STEP && !fn(); i++) R.step(run); };

test('the same seed and inputs climb the same', () => {
  const a = climb('mid', 'easy', 11, 60), b = climb('mid', 'easy', 11, 60);
  assert.equal(a.h, b.h); assert.equal(a.bank, b.bank); assert.equal(a.stats.switches, b.stats.switches);
});

test('data tables are consistent', () => {
  for (let i = 1; i < BANDS.length; i++) assert.ok(BANDS[i].from > BANDS[i - 1].from);
  for (const c of CRITTERS) assert.ok(BANDS[c.band], c.id);
  for (let i = 0; i < BANDS.length; i++) assert.equal(CRITTERS.filter((c) => c.band === i).length, 2);
  assert.equal(FURS[0].cost, 0); assert.equal(HATS[0].cost, 0);
  for (const list of [FURS, HATS, UPGRADES, CRITTERS]) assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  for (const b of BANDS) for (const k of Object.keys(b.mix)) assert.ok(['branch', 'zig', 'leafrun', 'bait', 'nut', 'blossom', 'hollow', 'magpie', 'gust'].includes(k), k);
  for (const k of ['branch', 'leaf', 'nut', 'hollow', 'magpie', 'gust', 'blossom', 'critter', 'leap']) assert.ok(HINTS[k], k);
  for (const d of Object.values(DIFF)) assert.ok(d.vMax > d.v0 && d.react > 0.3);
});

test('speed rises with height and never passes the cap', () => {
  for (const d of Object.values(DIFF)) {
    assert.equal(R.speedAt(d, 0), d.v0);
    assert.ok(R.speedAt(d, 300 * PX_PER_M) > d.v0);
    assert.equal(R.speedAt(d, 1e7), d.vMax);
  }
});

test('a tap on the other side swaps; a tap on your own side leaps and costs a spring', () => {
  const run = bare();
  R.tap(run, 1); assert.equal(run.side, 1);
  assert.equal(R.effSide(run), 0, 'still on the old side for the first half of the swap');
  until(run, () => run.switchT >= SWITCH.t / 2, 1);
  assert.equal(R.effSide(run), 1);
  assert.equal(run.springs, 1);
  R.tap(run, 1); assert.ok(run.air > 0); assert.equal(run.springs, 0);
  until(run, () => run.air <= 0, 2);
  R.tap(run, 1); assert.equal(run.air, 0, 'no spring, no leap');
  assert.ok(run.events.some((e) => e.type === 'noSpring'));
});

test('a branch on your side costs a paw; on the other side it passes', () => {
  const run = bare();
  put(run, 'branch', 0, 40);
  until(run, () => run.events.some((e) => e.type === 'slip'), 2);
  assert.equal(run.lives, run.maxLives - 1);
  assert.ok(run.invuln > 0 && run.slowT > 0);
  const r2 = bare(); put(r2, 'branch', 1, 40);
  until(r2, () => r2.objs[0].done, 2);
  assert.equal(r2.lives, r2.maxLives); assert.equal(r2.stats.dodged, 1);
});

test('a leap carries you over a branch on your side', () => {
  const run = bare(); put(run, 'branch', 0, 40);
  R.leap(run);
  until(run, () => run.objs[0].done, 2);
  assert.equal(run.lives, run.maxLives); assert.equal(run.stats.hops, 1);
});

test('a possum only bites while it is out of its hollow', () => {
  // ducked in: sneak past
  const run = bare();
  const o = put(run, 'hollow', 0, 20, { phase: 0 });
  run.t = 0; // possum in for POSSUM.inT
  until(run, () => o.done, 1);
  assert.ok(!R.possumOut(run.t, 0));
  assert.equal(run.stats.sneaks, 1); assert.equal(run.lives, run.maxLives);
  // out: bites
  const r2 = bare(); r2.t = POSSUM.inT + 0.05;
  const o2 = put(r2, 'hollow', 0, 10, { phase: 0 });
  until(r2, () => o2.done, 1);
  assert.equal(r2.lives, r2.maxLives - 1);
});

test('a gumnut warns, falls on its side, and a leap does not dodge it', () => {
  const run = bare();
  const nut = put(run, 'nut', 0, NUT.trig + 30, { state: 'hang', st: 0 });
  until(run, () => nut.state === 'shake', 2);
  const tShake = run.t;
  R.leap(run);
  until(run, () => nut.done, 3);
  assert.ok(run.t - tShake >= NUT.shake, 'it shook before it fell');
  assert.equal(run.lives, run.maxLives - 1);
  // swap away during the warning and it misses
  const r2 = bare(); const n2 = put(r2, 'nut', 0, NUT.trig + 30, { state: 'hang', st: 0 });
  until(r2, () => n2.state === 'shake', 2);
  R.switchTo(r2, 1);
  until(r2, () => n2.done, 3);
  assert.equal(r2.lives, r2.maxLives);
});

test('a magpie picks your side when it calls; swapping or leaping answers it', () => {
  for (const answer of ['swap', 'leap', 'none']) {
    const run = bare(); run.side = run.prevSide = 1;
    const m = put(run, 'magpie', -1, R.speedAt(run.d, run.h) * MAGPIE.warn + 60);
    until(run, () => m.state === 'warn', 3);
    assert.equal(m.target, 1);
    if (answer === 'swap') R.switchTo(run, 0);
    until(run, () => m.done || (answer === 'leap' && m.at - run.h < 40), 3);
    if (answer === 'leap') { R.leap(run); until(run, () => m.done, 1); }
    assert.equal(run.lives, answer === 'none' ? run.maxLives - 1 : run.maxLives, answer);
  }
});

test('a gust shoves you to the far side unless you are mid-leap', () => {
  const run = bare(); const g = put(run, 'gust', -1, 20, { from: 0 });
  until(run, () => g.done, 1);
  assert.equal(run.side, 1);
  const r2 = bare(); const g2 = put(r2, 'gust', -1, 20, { from: 0 });
  R.leap(r2); until(r2, () => g2.done, 1);
  assert.equal(r2.side, 0);
});

test('leaves fill springs, and a quick streak multiplies the leaves banked', () => {
  const run = bare(); run.springs = 0;
  for (let i = 0; i < 12; i++) put(run, 'leaf', 0, 20 + i * 30);
  until(run, () => run.objs.every((o) => o.done), 5);
  assert.equal(run.leaves, 12);
  assert.equal(run.springs, 1, `${LEAP.leavesPerSpring} leaves fill a spring`);
  assert.ok(run.bank > 12, 'later leaves in the streak count double');
  assert.equal(run.stats.maxStreak, 12);
});

test('upgrades change the start of a climb', () => {
  const run = R.newRun({ seed: 1, upgrades: { paw: true, spring: true, appetite: true } });
  assert.equal(run.lives, 4); assert.equal(run.springs, 2); assert.equal(run.need, 6);
});

test('meeting a friend of the tree', () => {
  const run = bare(); put(run, 'critter', 0, 20, { cid: 'wren' });
  until(run, () => run.objs[0].done, 1);
  assert.deepEqual(run.metNow, ['wren']); assert.ok(run.met.wren);
});

test('the tree ahead is fair: one side always open, swaps always reachable', () => {
  for (const diff of Object.keys(DIFF)) for (let seed = 1; seed <= 6; seed++) {
    // a stage as tall as the tree generates the whole climb up front
    const run = R.newRun({ diff, seed, H: 1200 * PX_PER_M });
    const all = run.objs;
    const side = all.filter((o) => o.kind === 'branch' || o.kind === 'hollow').sort((a, b) => a.at - b.at);
    for (let i = 1; i < side.length; i++) {
      const a = side[i - 1], b = side[i];
      if (a.side !== b.side) assert.ok(b.at - a.at >= R.speedAt(run.d, b.at) * run.d.react * 0.98, `${diff}/${seed}: swap from ${Math.round(a.at)} to ${Math.round(b.at)} is too tight`);
    }
    // nothing blocks the open side while a nut, magpie or gust is in play
    for (const t of all.filter((o) => o.kind === 'nut' || o.kind === 'magpie')) {
      const from = t.kind === 'nut' ? t.at - NUT.trig : t.at - R.speedAt(run.d, t.at) * MAGPIE.warn;
      const clash = side.filter((o) => o.at > from - 1 && o.at < t.at + 1 && (t.kind === 'magpie' || o.side !== t.side));
      assert.equal(clash.length, 0, `${diff}/${seed}: ${t.kind} at ${Math.round(t.at)} has company`);
    }
    // a gust's far side is clear long enough to swap back
    for (const g of all.filter((o) => o.kind === 'gust')) {
      const down = 1 - g.from;
      const clash = side.filter((o) => o.side === down && o.at >= g.at - 1 && o.at < g.at + R.speedAt(run.d, g.at) * run.d.react * 0.98);
      assert.equal(clash.length, 0, `${diff}/${seed}: gust at ${Math.round(g.at)}`);
    }
  }
});

test('bots: a careful climber goes far, a sloppy one falls in the middle bands, doing nothing falls at once', () => {
  for (const diff of Object.keys(DIFF)) {
    const good = [], sloppy = [], idle = [];
    for (let seed = 1; seed <= 4; seed++) {
      good.push(R.metres(climb('good', diff, seed, 240)));
      sloppy.push(R.metres(climb('sloppy', diff, seed)));
      idle.push(R.metres(climb('idle', diff, seed)));
    }
    for (const m of good) assert.ok(m >= BANDS[4].from, `${diff}: careful bot reached ${m} m`);
    const med = sloppy.sort((a, b) => a - b)[2];
    assert.ok(med >= BANDS[1].from && med < 1500, `${diff}: sloppy bot median ${med} m`);
    for (const m of idle) assert.ok(m < BANDS[1].from, `${diff}: idle bot ${m} m`);
  }
});

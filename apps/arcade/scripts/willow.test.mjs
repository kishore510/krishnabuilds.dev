// Willow's rules (games/willow/js/rules.js): determinism, the tables, a
// delivery's flight, timing tiers, scoring, stamps and the end of a chase,
// the daily Super Over, and bots (a good batter wins the early fixtures, a
// sloppy one loses the final).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../games/willow/js/rules.js';
import { FIXTURES, BOWLERS, STAMPS, HINTS, TIMING, CONTACT_Z, STUMPS, SUPER } from '../games/willow/js/data.js';
import { playMatch, SKILLS } from './willow-bot.mjs';

test('tables are consistent', () => {
  assert.equal(FIXTURES.length, 7);
  assert.ok(FIXTURES.at(-1).final && FIXTURES.at(-1).ring === 0, 'the final has no pitching ring');
  for (const f of FIXTURES) {
    assert.ok(f.need > 0 && f.balls >= f.need / 3 && f.wkts >= 1 && f.wkts <= 10, f.id);
    for (const b of f.bowlers) assert.ok(BOWLERS[b], `${f.id}: bowler ${b}`);
  }
  for (const b of SUPER.pool) assert.ok(BOWLERS[b], b);
  assert.equal(new Set(STAMPS.map((s) => s.id)).size, STAMPS.length);
  for (const k of Object.keys(HINTS)) assert.ok(HINTS[k].length > 10, k);
  // the fixtures ramp: the pitching ring fades, wickets never grow, and the
  // final asks the most per ball
  for (let i = 1; i < FIXTURES.length; i++) {
    assert.ok(FIXTURES[i].ring <= FIXTURES[i - 1].ring, `${FIXTURES[i].id} ring`);
    assert.ok(FIXTURES[i].wkts <= FIXTURES[i - 1].wkts, `${FIXTURES[i].id} wickets`);
  }
  const rate = (f) => f.need / f.balls;
  for (const f of FIXTURES.slice(0, -1)) assert.ok(rate(FIXTURES.at(-1)) >= rate(f) - 0.3, f.id);
});

test('a match is the same for the same seed', () => {
  const a = playMatch(3, SKILLS.good, 77), b = playMatch(3, SKILLS.good, 77);
  assert.deepEqual(a, b);
});

test('every delivery reaches the bat on its line and bounces first', () => {
  const r = R.rng(5);
  for (const id of Object.keys(BOWLERS)) {
    for (let i = 0; i < 60; i++) {
      const d = R.makeDelivery(r, BOWLERS[id]);
      const fl = R.flight(d);
      assert.ok(fl.tb > 0 && fl.tb < fl.tA && fl.tA < fl.tS, `${id} times`);
      assert.ok(Math.abs(fl.at.x - d.line) < 1e-6, `${id} line`);
      assert.ok(Math.abs(fl.at.z - CONTACT_Z) < 1e-6, `${id} at the bat`);
      assert.ok(Math.abs(fl.at.y - d.hB) < 0.05, `${id} height at the bat`);
      assert.ok(fl.tA > 0.3 && fl.tA < 1.4, `${id} reaction time ${fl.tA}`);
      // stumps: hitting them means the ball passes inside them below the bails
      const s = fl.pos(fl.tS);
      assert.equal(fl.hitsStumps, Math.abs(s.x) < STUMPS.half && s.y < STUMPS.top);
    }
  }
});

test('timing tiers widen for spin and narrow for yorkers', () => {
  const base = { kind: 'good', spin: false, slower: false };
  assert.equal(R.judge(0, base).tier, 'perfect');
  assert.equal(R.judge(TIMING.perfect + 0.01, base).tier, 'good');
  assert.equal(R.judge(TIMING.good + 0.01, base).tier, 'edge');
  assert.equal(R.judge(TIMING.edge + 0.01, base).tier, 'miss');
  assert.ok(R.windowScale({ ...base, spin: true }) > 1);
  assert.ok(R.windowScale({ ...base, kind: 'yorker' }) < 1);
});

test('scoring, the over, wickets and the end of a chase', () => {
  const m = R.newMatch({ fixture: 0, seed: 1 });
  R.nextBall(m);
  const o = { tier: 'perfect', swung: true, contact: true, runs: 6, out: null, angle: 0, path: { kind: 'air', six: true } };
  R.apply(m, o);
  assert.equal(m.runs, 6); assert.equal(m.balls, 1); assert.deepEqual(m.over, ['6']);
  assert.ok(o.stamps.includes('six'));
  R.nextBall(m); R.apply(m, { tier: 'miss', swung: true, contact: false, runs: 0, out: 'bowled', how: 'bowled' });
  assert.equal(m.wkts, 1); assert.equal(m.cur, 1); assert.equal(m.bat[0].out, 'bowled');
  while (m.balls < 6) { R.nextBall(m); R.apply(m, { tier: 'leave', swung: false, runs: 0, out: null }); }
  assert.equal(m.overs.length, 1); assert.equal(m.over.length, 0);
  assert.equal(m.bowlerIdx, 1);
  while (!m.done) { R.nextBall(m); R.apply(m, { tier: 'good', swung: true, contact: true, runs: 4, out: null, angle: 0 }); }
  assert.equal(m.done, 'won');
  assert.ok(m.runs >= m.target);
});

test('the daily Super Over is the same for everyone on a day', () => {
  const a = R.dailyFixture('2026-12-11'), b = R.dailyFixture('2026-12-11'), c = R.dailyFixture('2026-12-12');
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.equal(a.balls, SUPER.balls); assert.equal(a.wkts, SUPER.wkts);
  assert.ok(a.need >= SUPER.need[0] && a.need <= SUPER.need[1]);
});

test('bots: a good batter wins the early fixtures, a sloppy one loses the final', () => {
  const rate = (fi, skill, n = 40) => { let w = 0; for (let g = 0; g < n; g++) if (playMatch(fi, SKILLS[skill], 2000 + g).won) w++; return w / n; };
  assert.ok(rate(0, 'good') > 0.9, 'good wins Thistlecombe');
  assert.ok(rate(2, 'good') > 0.85, 'good wins Brackwater');
  assert.ok(rate(6, 'sharp') > 0.85, 'sharp wins the final');
  assert.ok(rate(6, 'sloppy') < 0.3, 'sloppy loses the final');
  assert.ok(rate(6, 'fair') < rate(0, 'fair'), 'the final is harder than the first fixture');
});

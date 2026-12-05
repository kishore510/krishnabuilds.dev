// Regatta's race rules (games/regatta/js/race.js) and balance.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../games/regatta/js/race.js';
import { VENUES, WINDS, SEASONS, SAILS, NOGO, MARK_R, BOAT } from '../games/regatta/js/data.js';
import { sail, season } from './regatta-bot.mjs';

const D2R = Math.PI / 180;
const run = (race, sec) => { for (let i = 0; i < sec * 60; i++) { R.step(race); race.events.length = 0; } };
const go = (race) => { while (race.phase === 'count') R.step(race); race.events.length = 0; };

test('polar: no speed in irons, best upwind angle about 45 degrees, fastest on a reach', () => {
  assert.equal(R.polar(0), 0);
  assert.ok(R.polar(NOGO - 1) < 0.15, 'barely moving inside the no-go zone');
  assert.ok(R.UPWIND >= 40 && R.UPWIND <= 50, `UPWIND ${R.UPWIND}`);
  assert.ok(R.polar(100) > R.polar(45) && R.polar(100) > R.polar(180));
  for (let a = 0; a <= 180; a += 5) assert.ok(R.polar(a) >= 0 && R.polar(a) <= 1.2);
});

test('a tack swings to the same angle on the other side of the wind', () => {
  const race = R.newRace(R.seasonSpec(0, 1, 5)); go(race);
  const b = race.boats[0];
  b.h = race.wind.dir + 45 * D2R; b.man = null;
  assert.ok(R.tack(race, b));
  assert.equal(b.man.kind, 'tack');
  assert.ok(Math.abs(R.angDiff(b.man.to, race.wind.dir) / D2R + 45) < 0.01);
  assert.equal(R.tack(race, b), false, 'no second tack while turning');
  // downwind is a gybe
  const c = race.boats[1]; c.man = null; c.h = race.wind.dir + 150 * D2R;
  R.tack(race, c); assert.equal(c.man.kind, 'gybe');
});

test('no tacking before the gun', () => {
  const race = R.newRace(R.seasonSpec(0, 0, 3));
  assert.equal(race.phase, 'count');
  assert.equal(R.tack(race), false);
});

test('a boat upwind casts a wind shadow, which slows the boat behind', () => {
  const race = R.newRace(R.seasonSpec(0, 0, 9)); go(race);
  const [a, b] = race.boats, to = R.windTo(race);
  for (const o of race.boats.slice(2)) o.done = true;
  a.x = 0; a.y = 0; b.x = Math.cos(to) * 80; b.y = Math.sin(to) * 80;
  assert.ok(R.shadeOn(race, b) > 0.5, 'right behind: deep shadow');
  assert.equal(R.shadeOn(race, a), 0, 'the boat upwind is clear');
  b.x = Math.cos(to + Math.PI / 2) * 200; b.y = Math.sin(to + Math.PI / 2) * 200;
  assert.equal(R.shadeOn(race, b), 0, 'off to the side: clear');
});

test('every venue: marks and start slots clear of land, inside the bounds', () => {
  for (const [id, V] of Object.entries(VENUES)) {
    const race = R.newRace({ venue: id, wind: 'breeze', seed: 1 });
    const [x0, y0, x1, y1] = V.bounds;
    for (const m of race.marks) {
      assert.ok(m.x > x0 && m.x < x1 && m.y > y0 && m.y < y1, `${id} mark in bounds`);
      for (const l of race.land) assert.ok(Math.hypot(m.x - l.x, m.y - l.y) > l.r + MARK_R + 40, `${id}: mark clear of land`);
    }
    for (const b of race.boats) for (const l of race.land) assert.ok(Math.hypot(b.x - l.x, b.y - l.y) > l.r + BOAT.r, `${id}: start slot clear`);
  }
});

test('every venue and wind: no boat stalls or keeps running aground', () => {
  for (const id of Object.keys(VENUES)) for (const w of Object.keys(WINDS)) for (const seed of [1, 2, 3]) {
    const { race, stall, aground } = sail({ venue: id, wind: w, seed, skill: SEASONS[1].skill }, 1);
    assert.ok(race.results.find((r) => r.i === 0).t > 0, `${id}/${w}/${seed}: you finish`);
    assert.ok(stall < 25, `${id}/${w}/${seed}: a boat made no headway for ${stall.toFixed(1)} s`);
    assert.ok(aground <= 2, `${id}/${w}/${seed}: ran aground ${aground} times`);
    assert.ok(race.t < 200, `${id}/${w}/${seed}: took ${race.t | 0} s`);
  }
});

test('results: places 1-4 in finishing order with points', () => {
  const { race } = sail(R.seasonSpec(1, 2, 44), 1);
  const res = [...race.results].sort((a, b) => a.place - b.place);
  assert.deepEqual(res.map((r) => r.place), [1, 2, 3, 4]);
  const fin = res.filter((r) => r.t > 0);
  assert.ok(fin.length >= 1 && res.slice(0, fin.length).every((r) => r.t > 0), 'finishers first, then boats still sailing');
  for (let i = 1; i < fin.length; i++) assert.ok(fin[i].t >= fin[i - 1].t);
  assert.deepEqual(res.map((r) => r.pts), [10, 7, 5, 3]);
});

test('rounding: a boat counts a mark only when it goes round it', () => {
  const race = R.newRace(R.seasonSpec(0, 0, 2)); go(race);
  const b = race.boats[0];
  R.autopilot(race, 1);
  let rounded = -1;
  for (let i = 0; i < 60 * 120 && rounded < 0; i++) { R.step(race); for (const e of race.events) if (e.type === 'mark' && e.b === 0) rounded = e.mark; race.events.length = 0; }
  assert.equal(rounded, 0, 'the first mark is rounded first');
  assert.equal(b.leg, 1);
});

test('same seed, same race', () => {
  const a = sail(R.seasonSpec(2, 3, 77), 0.8), b = sail(R.seasonSpec(2, 3, 77), 0.8);
  assert.deepEqual(a.places, b.places);
  assert.equal(a.t, b.t);
});

test('daily race: the same for everyone on a date, different the next day', () => {
  assert.deepEqual(R.dailySpec('2026-12-05'), R.dailySpec('2026-12-05'));
  assert.notEqual(R.dailySpec('2026-12-05').seed, R.dailySpec('2026-12-06').seed);
});

test('balance: a sharp sailor wins most seasons and is always on the podium; a sloppy one never wins Winter', () => {
  const seeds = [1, 2, 3, 4, 5, 6];
  for (let si = 0; si < SEASONS.length; si++) {
    const ranks = seeds.map((s) => season(si, 1, s).rank);
    assert.ok(ranks.filter((r) => r === 1).length >= 4 && ranks.every((r) => r <= 3), `${SEASONS[si].id}: sharp ranks ${ranks}`);
  }
  const summer = seeds.map((s) => season(0, 0.5, s).rank), winter = seeds.map((s) => season(2, 0.5, s).rank);
  assert.ok(summer.filter((r) => r <= 3).length >= 4, `sloppy can still learn in Summer: ${summer}`);
  assert.ok(winter.every((r) => r > 1), `sloppy never wins Winter: ${winter}`);
});

test('sails: every design has a name, colours and an unlock line', () => {
  assert.equal(new Set(SAILS.map((s) => s.id)).size, SAILS.length);
  for (const s of SAILS) assert.ok(s.name && /^#[0-9a-f]{6}$/i.test(s.base) && s.how);
});

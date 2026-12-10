import test from 'node:test';
import assert from 'node:assert/strict';
import { newRound, step, bash, hitTest, multFor, pace, phaseAt, accuracy } from '../games/burrow-bash/js/rules.js';
import { HOLES, NEIGHBOURS, DAY, ROUND, TELE, RISE, QUICK, CRITTERS, PACE, COMBO, turnipsFor, MALLETS, ORNAMENTS, CAUGHT_BONUS } from '../games/burrow-bash/js/data.js';
import { sanitize } from '../games/burrow-bash/js/save.js';
import { playRound } from './burrow-bash-bot.mjs';

const dt = 1 / 60;
// put critter k up on hole i, as if it had just popped
function plant(R, i, k, extra) { Object.assign(R.holes[i], { s: 'up', k, t: 0.05, dur: 1, from: -1, hp: CRITTERS[k].hp, hopped: false }, extra || {}); }

test('the same seed plays the same round', () => {
  const a = playRound(42, 'good'), b = playRound(42, 'good');
  assert.equal(a.score, b.score);
  assert.deepEqual(a.stats, b.stats);
});

test('a round lasts the day and ends once', () => {
  const R = newRound({ seed: 3 }); let ends = 0, t = 0;
  while (t < ROUND + 2) { for (const e of step(R, dt)) if (e.type === 'end') ends++; t += dt; }
  assert.equal(ends, 1); assert.ok(R.over); assert.ok(R.t >= ROUND && R.t < ROUND + 0.05);
});

test('the day passes through every part in order, each with only its own critters', () => {
  const R = newRound({ seed: 11 }); const phases = []; const bad = [];
  while (!R.over) for (const e of step(R, dt)) {
    if (e.type === 'phase') phases.push(e.id);
    if (e.type === 'tunnel' && !(e.k in DAY[R.phase].mix)) bad.push(e);
  }
  assert.deepEqual(phases, DAY.slice(1).map((d) => d.id));
  assert.deepEqual(bad, []);
});

test('every critter starts with a soil bump from a neighbouring hole', () => {
  const R = newRound({ seed: 5 }); let n = 0;
  while (!R.over) for (const e of step(R, dt)) if (e.type === 'tunnel') { n++; assert.ok(NEIGHBOURS[e.i].includes(e.from)); }
  assert.ok(n > 40);
});

test('the bump runs TELE seconds before the pop, and a tap on it does nothing', () => {
  const R = newRound({ seed: 8 }); let tun = null;
  while (!tun) for (const e of step(R, dt)) if (e.type === 'tunnel') tun = { ...e, at: R.t };
  assert.deepEqual(bash(R, tun.i).map((e) => e.type), ['early']);
  assert.equal(R.stats.whiffs, 0);
  let pop = null;
  while (!pop) for (const e of step(R, dt)) if (e.type === 'pop' && e.i === tun.i) pop = R.t;
  assert.ok(Math.abs(pop - tun.at - TELE) < 2 * dt);
});

test('a bonk scores, builds the combo and the multiplier', () => {
  const R = newRound({ seed: 1 });
  for (let n = 1; n <= 6; n++) {
    plant(R, 4, 'dig', { t: 1 }); const [e] = bash(R, 4);
    assert.equal(e.type, 'bonk'); assert.equal(e.combo, n); assert.equal(e.mult, multFor(n));
    R.holes[4].s = 'empty';
  }
  assert.equal(R.mult, 2);
  assert.equal(R.score, 10 * 4 + 20 * 2);
});

test('a quick bonk is worth half as much again', () => {
  const R = newRound({ seed: 1 });
  plant(R, 0, 'dig', { t: RISE + QUICK - 0.01 }); assert.equal(bash(R, 0)[0].pts, 15);
  plant(R, 1, 'dig', { t: RISE + QUICK + 0.05 }); assert.equal(bash(R, 1)[0].pts, 10);
});

test('a whiff on an empty hole ends the combo', () => {
  const R = newRound({ seed: 1 });
  plant(R, 0, 'dig', { t: 1 }); bash(R, 0);
  const [e] = bash(R, 2); assert.equal(e.type, 'whiff'); assert.equal(e.lost, 1);
  assert.equal(R.combo, 0); assert.equal(R.stats.whiffs, 1);
  // tapping a critter you just bonked again is no whiff
  plant(R, 3, 'dig', { t: 1 }); bash(R, 3); assert.equal(bash(R, 3)[0].type, 'early'); assert.equal(R.combo, 1);
});

test('Tinhat takes two bonks and stays up for the second', () => {
  const R = newRound({ seed: 1 });
  plant(R, 4, 'tin', { t: 0.9, dur: 1 });
  assert.equal(bash(R, 4)[0].type, 'clang');
  assert.ok(R.holes[4].dur >= 0.9 + 0.5);
  const [e] = bash(R, 4); assert.equal(e.type, 'bonk'); assert.equal(e.base, 25);
});

test('bonking Prickle stings: the combo ends and the mallet sticks', () => {
  const R = newRound({ seed: 1 });
  plant(R, 0, 'dig', { t: 1 }); bash(R, 0);
  plant(R, 1, 'prickle'); const [e] = bash(R, 1);
  assert.equal(e.type, 'ouch'); assert.equal(R.combo, 0); assert.ok(R.stun > 0);
  plant(R, 2, 'dig'); assert.equal(bash(R, 2)[0].type, 'stuck');
  for (let t = 0; t < 1; t += dt) step(R, dt);
  plant(R, 2, 'dig'); assert.equal(bash(R, 2)[0].type, 'bonk');
});

test('leaving Prickle alone costs nothing', () => {
  const R = newRound({ seed: 1 }); R.next = 99;
  plant(R, 0, 'dig', { t: 1 }); bash(R, 0); R.holes[0].s = 'empty';
  plant(R, 4, 'prickle', { t: 0, dur: 0.2 });
  const evs = []; for (let t = 0; t < 0.5; t += dt) evs.push(...step(R, dt));
  assert.ok(evs.some((e) => e.type === 'spared')); assert.equal(R.combo, 1); assert.equal(R.stats.escapes, 0);
});

test('Skip hops to a free neighbour once, and catching it there pays a bonus', () => {
  const R = newRound({ seed: 1 }); R.next = 99;
  plant(R, 4, 'skip', { t: 0, dur: 0.1 });
  let hop = null; for (let t = 0; t < 1.2 && !hop; t += dt) for (const e of step(R, dt)) if (e.type === 'hop') hop = e;
  assert.ok(hop && NEIGHBOURS[4].includes(hop.j));
  let land = false; for (let t = 0; t < 1 && !land; t += dt) for (const e of step(R, dt)) if (e.type === 'land') land = true;
  assert.ok(land);
  const [e] = bash(R, hop.j); assert.equal(e.type, 'bonk'); assert.ok(e.caught); assert.equal(e.base % 10, 0); assert.ok(e.base >= CRITTERS.skip.pts + CAUGHT_BONUS);
  // after one hop it escapes for real
  const R2 = newRound({ seed: 1 }); R2.next = 99; plant(R2, 4, 'skip', { t: 0, dur: 0.1, hopped: true });
  const evs = []; for (let t = 0; t < 0.4; t += dt) evs.push(...step(R2, dt));
  assert.ok(evs.some((e) => e.type === 'escape'));
});

test('an escape ends the combo', () => {
  const R = newRound({ seed: 1 }); R.next = 99;
  plant(R, 0, 'dig', { t: 1 }); bash(R, 0); R.holes[0].s = 'empty';
  plant(R, 5, 'dig', { t: 0, dur: 0.1 });
  const evs = []; for (let t = 0; t < 0.3; t += dt) evs.push(...step(R, dt));
  assert.equal(evs.find((e) => e.type === 'escape').lost, 1); assert.equal(R.combo, 0);
});

test('the pace ramps but is capped, and never asks for more than the garden holds', () => {
  let prev = pace(0);
  for (let t = 0; t <= ROUND; t += 0.5) {
    const p = pace(t);
    assert.ok(p.interval >= PACE.rushInterval - 1e-9 && p.interval <= PACE.interval[0] + 1e-9);
    assert.ok(p.maxUp <= PACE.maxUp[1] && p.maxUp < HOLES.length);
    assert.ok(p.interval <= prev.interval + 1e-9 && p.stay <= prev.stay + 1e-9);
    prev = p;
  }
  assert.equal(phaseAt(0), 0); assert.equal(phaseAt(ROUND - 0.1), DAY.length - 1);
});

test('the multiplier tiers', () => {
  assert.equal(multFor(0), 1);
  for (const c of COMBO) { assert.equal(multFor(c.at), c.mult); if (c.at) assert.ok(multFor(c.at - 1) < c.mult); }
});

test('a tap finds the hole whose critter it touches', () => {
  HOLES.forEach((p, i) => { assert.equal(hitTest(p.x, p.y), i); assert.equal(hitTest(p.x, p.y - 60), i); assert.equal(hitTest(p.x + 30, p.y - 20), i); });
  assert.equal(hitTest(180, 20), -1); assert.equal(hitTest(180, 520), -1);
});

test('better players score more, and nobody is shut out', () => {
  const avg = (s) => { let t = 0; for (let i = 1; i <= 12; i++) t += playRound(i * 131, s).score; return t / 12; };
  const sharp = avg('sharp'), good = avg('good'), fair = avg('fair'), sloppy = avg('sloppy');
  assert.ok(sharp > good && good > fair && fair > sloppy, `${sharp} ${good} ${fair} ${sloppy}`);
  // a careless player still banks enough for the cheapest thing in the Shed
  const cheapest = Math.min(...[...MALLETS, ...ORNAMENTS].filter((x) => x.cost).map((x) => x.cost));
  assert.ok(turnipsFor(sloppy) >= cheapest * 0.6);
  const R = playRound(7, 'sloppy'); assert.ok(accuracy(R.stats) > 0.3 && accuracy(R.stats) < 1);
});

test('a save is validated, and the old mute setting carries over', () => {
  const s = sanitize({ turnips: -5, banked: 1e12, best: 'lots', mallet: 'chainsaw', owned: { pan: true, nope: true }, placed: { gnome: 1 }, music: 3, hintsSeen: { tin: 1 } });
  assert.equal(s.turnips, 0); assert.equal(s.best, 0); assert.equal(s.mallet, 'mallet');
  assert.deepEqual(Object.keys(s.owned).sort(), ['mallet', 'pan']); assert.deepEqual(s.placed, { gnome: true });
  assert.equal(s.music, 1); assert.deepEqual(s.hintsSeen, { tin: true });
  assert.equal(sanitize(null, '1').muted, true);
  assert.equal(sanitize({ mallet: 'pan', owned: { pan: true } }).mallet, 'pan');
  assert.equal(sanitize({ mallet: 'pan', owned: {} }).mallet, 'mallet');
});

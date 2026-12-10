// Hoops' rules (games/hoops/js/shot.js): determinism, the data tables, the
// flick, spots, streaks, calls, the buzzer, the moving hoop and the wind,
// that every spot can score on every court, and bots that play the tour
// (sharp opens every court, sloppy is stopped by the later keys).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../games/hoops/js/shot.js';
import { COURTS, STICKERS, CALLS, HINTS, SPOTS, STEP, CALL_BONUS, CALL_SHOTS, MOVE_AFTER, TIME, RETURN, FLICK } from '../games/hoops/js/data.js';
import { play, pickFlick } from './hoops-bot.mjs';

// step until fn() or max seconds
const until = (g, fn, max = 10) => { for (let i = 0; i < max / STEP && !fn(); i++) R.step(g); };
const ready = (g) => until(g, () => R.canShoot(g), 3);
// shoot one flick and return the make/miss event
function shoot(g, dx, dy) {
  ready(g);
  assert.ok(R.flick(g, dx, dy), 'flick taken');
  let out = null;
  until(g, () => { out = g.events.find((e) => e.type === 'make' || e.type === 'miss'); return !!out; }, 6);
  g.events.length = 0;
  return out;
}
const centre = (g) => { ready(g); const f = pickFlick(g); return shoot(g, f.dx, f.dy); };

test('the same seed and flicks play the same', () => {
  const a = play(2, 'fair', 5), b = play(2, 'fair', 5);
  assert.equal(a.score, b.score); assert.equal(a.stats.shots, b.stats.shots); assert.equal(a.stats.makes, b.stats.makes);
});

test('data tables are consistent', () => {
  assert.equal(COURTS.length, 5);
  for (let i = 1; i < COURTS.length - 1; i++) assert.ok(COURTS[i].key > COURTS[i - 1].key, 'keys rise');
  assert.equal(COURTS[COURTS.length - 1].key, 0, 'the last court has no key');
  for (const list of [COURTS, STICKERS]) assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  assert.equal(STICKERS.length, 12);
  for (const k of ['flick', 'short', 'wide', 'call', 'spot', 'streak', 'wind', 'move']) assert.ok(HINTS[k], k);
  for (const c of Object.values(CALLS)) assert.ok(c.name && c.how && c.w > 0);
  assert.equal(SPOTS.length, 5);
  assert.ok(SPOTS.filter((s) => s.corner).every((s) => s.pts === 3));
});

test('a straight flick from the top of the key swishes; a tiny or downward one is no shot', () => {
  const g = R.newGame({ ci: 0, seed: 1 });
  ready(g);
  assert.equal(R.flick(g, 0, -10), false, 'too short to count');
  assert.equal(R.flick(g, 30, 40), false, 'downward');
  const e = shoot(g, 0, -FLICK.ref);
  assert.equal(e.type, 'make'); assert.ok(e.swish); assert.equal(e.pts, 3, '2 points and a swish');
});

test('a weak flick falls short and says so', () => {
  const g = R.newGame({ ci: 0, seed: 1 });
  const e = shoot(g, 0, -60);
  assert.equal(e.type, 'miss'); assert.ok(e.short);
});

test('a make moves you on to the next spot, back and forth; a miss keeps you there', () => {
  const g = R.newGame({ ci: 0, seed: 2 });
  const seen = [g.spot];
  for (let i = 0; i < 6; i++) { assert.equal(centre(g).type, 'make'); seen.push(g.spot); }
  assert.deepEqual(seen, [2, 3, 4, 3, 2, 1, 0]);
  shoot(g, 0, -60); assert.equal(g.spot, 0);
});

test('the streak multiplies points (x2 from the third, x3 from the sixth) and a miss ends it', () => {
  const g = R.newGame({ ci: 0, seed: 3 });
  const mults = [];
  for (let i = 0; i < 7; i++) mults.push(centre(g).mult);
  assert.deepEqual(mults, [1, 1, 2, 2, 2, 3, 3]);
  const m = shoot(g, 0, -60); assert.ok(m.lostMult); assert.equal(g.mult, 1); assert.equal(g.streak, 0);
});

test('a call comes after the second shot, pays a bonus when landed and runs out after its shots', () => {
  const g = R.newGame({ ci: 0, seed: 4 });
  shoot(g, 0, -60); assert.equal(g.call, null);
  shoot(g, 0, -60); assert.ok(g.call, 'a call after the second shot');
  const id = g.call.id;
  for (let i = 0; i < CALL_SHOTS - 1; i++) shoot(g, 0, -60);
  assert.equal(g.call.id, id);
  shoot(g, 0, -60); assert.notEqual(g.call.id, id, 'a new call once its shots run out');
  // land one: the bot prefers flicks that land the call
  let landed = null;
  for (let i = 0; i < 30 && !landed; i++) { const e = centre(g); if (e.called) landed = e; }
  assert.ok(landed, 'a call can be landed');
  const sp = SPOTS[landed.spot];
  assert.equal(landed.pts, (sp.pts + (landed.swish ? 1 : 0)) * landed.mult + CALL_BONUS * landed.mult);
});

test('the buzzer lets a ball in the air finish: a make is a Buzzer Beater, then the game ends', () => {
  const g = R.newGame({ ci: 0, seed: 5 });
  ready(g); g.timeLeft = 0.3;
  R.flick(g, 0, -FLICK.ref);
  const ev = []; until(g, () => { ev.push(...g.events); g.events.length = 0; return g.over; }, 5);
  const buzz = ev.find((e) => e.type === 'buzzer'), make = ev.find((e) => e.type === 'make');
  assert.ok(buzz && buzz.inAir); assert.ok(make && make.tricks.includes('buzzer'));
  assert.ok(ev.some((e) => e.type === 'sticker' && e.id === 'buzzer'));
  assert.ok(g.over);
  const g2 = R.newGame({ ci: 0, seed: 5 }); until(g2, () => g2.over, TIME + 2);
  assert.ok(g2.over && g2.t <= TIME + 0.05, 'no ball in the air: over at the buzzer');
});

test('the hoop stays still until a few makes, then eases into motion without a jump', () => {
  for (const ci of [2, 3, 4]) {
    const g = R.newGame({ ci, seed: 6 });
    let maxStep = 0;
    for (let i = 0; i < 40 && g.makesHere < MOVE_AFTER + 8; i++) {
      const before = { x: g.hoop.x, y: g.hoop.y };
      const e = centre(g);
      if (g.makesHere <= MOVE_AFTER && e.type === 'make' && g.makesHere < MOVE_AFTER) assert.equal(before.x, 180, 'still before it starts');
      maxStep = Math.max(maxStep, Math.abs(g.hoop.vx) * STEP, Math.abs(g.hoop.vy) * STEP);
    }
    assert.ok(g.makesHere > MOVE_AFTER, COURTS[ci].name);
    assert.ok(maxStep < 3, `${COURTS[ci].name}: hoop moves smoothly (${maxStep.toFixed(2)} px/step)`);
  }
  const still = R.newGame({ ci: 1, seed: 6 });
  for (let i = 0; i < 8; i++) centre(still);
  assert.equal(still.hoop.x, 180); assert.equal(still.hoop.y, 220);
});

test('wind only where the court has it, never above its cap, a new one for each ball', () => {
  for (const c of COURTS) {
    const g = R.newGame({ ci: COURTS.indexOf(c), seed: 9 });
    const winds = new Set();
    for (let i = 0; i < 12; i++) { ready(g); winds.add(g.wind); assert.ok(Math.abs(g.wind) <= c.wind); shoot(g, 0, -60); }
    if (c.wind) assert.ok(winds.size > 3, c.name); else assert.deepEqual([...winds], [0], c.name);
  }
});

test('every spot can score on every court, even with the hoop at full swing', () => {
  for (let ci = 0; ci < COURTS.length; ci++) {
    for (const mk of [0, 30]) {
      const g = R.newGame({ ci, seed: 10 + ci });
      g.makesHere = mk; g.hoop.ax = COURTS[ci].move ? COURTS[ci].move.ax1 : 0; g.hoop.ay = COURTS[ci].move ? COURTS[ci].move.ay1 : 0;
      for (let s = 0; s < SPOTS.length; s++) {
        g.spot = s; ready(g);
        for (let k = 0; k < 3; k++) { // at a few moments of the hoop's swing
          until(g, () => false, 0.37);
          const f = pickFlick(g), e = R.trial(g, f.dx, f.dy);
          assert.ok(e && e.type === 'make', `${COURTS[ci].name}, ${SPOTS[s].name}, swing ${mk}, try ${k}`);
        }
      }
    }
  }
});

test('the ball comes back after a shot', () => {
  const g = R.newGame({ ci: 0, seed: 11 });
  shoot(g, 0, -60);
  assert.equal(R.canShoot(g), false);
  until(g, () => R.canShoot(g), RETURN + 0.1);
  assert.ok(R.canShoot(g));
});

test('bots: a sharp one opens every court, a sloppy one is stopped by the later keys', () => {
  for (let ci = 0; ci < COURTS.length - 1; ci++) {
    const key = COURTS[ci].key;
    for (const seed of [1, 2]) assert.ok(play(ci, 'sharp', seed).score >= key * 3, `sharp on ${COURTS[ci].name}`);
    const fair = [1, 2, 3].map((s) => play(ci, 'fair', s).score);
    assert.ok(fair.filter((x) => x >= key).length >= 2, `fair usually opens ${COURTS[ci].name}: ${fair}`);
    if (ci >= 1) {
      const sloppy = [1, 2, 3].map((s) => play(ci, 'sloppy', s).score);
      assert.ok(sloppy.filter((x) => x >= key).length <= 1, `sloppy rarely opens ${COURTS[ci].name}: ${sloppy}`);
    }
  }
});

test('stickers are won once: one you already have is not awarded again', () => {
  const g = R.newGame({ ci: 0, seed: 12, have: { swish: true } });
  const e = shoot(g, 0, -FLICK.ref);
  assert.ok(e.swish);
  assert.ok(!g.stickers.includes('swish'));
  const g2 = R.newGame({ ci: 0, seed: 12 });
  shoot(g2, 0, -FLICK.ref);
  assert.ok(g2.stickers.includes('swish'));
});

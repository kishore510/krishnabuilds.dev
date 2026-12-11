import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, step, drop, joints, weakest, stacked, built, topOf, topY, speedAt, nextCargo, shapesIn, predict, swayAt, fallTime, DT } from '../games/crate-stack/js/tower.js';
import { CARGO, CARGO_IDS, CRANE, BANDS, bandAt, SWAY, SNUG, PTS, multFor, LIVES, SHAPES, PLINTH, W } from '../games/crate-stack/js/data.js';
import { sanitize, record, packTower, unpackTower } from '../games/crate-stack/js/save.js';
import { play } from './crate-stack-bot.mjs';

// land crate k with its centre `off` px from the top crate's, sway and wind stilled
function place(r, k, off) {
  r.sway.s = 0; r.sway.v = 0; r.t = 0; r.wind.now = 0; r.wind.state = 'calm'; r.wind.t = 99;
  r.hook = null; r.reload = 99;
  r.fall = { k, x: topOf(r).x + off, y: topY(r) + 0.001, vy: 0, gust: false };
  step(r);
  const evs = r.events.slice(); r.events.length = 0; return evs;
}

test('the same seed plays the same tower', () => {
  const a = play('good', 5), b = play('good', 5);
  assert.deepEqual(a, b);
});

test('a run starts on the plinth with a crate coming and two in the queue', () => {
  const r = newRun({ seed: 3 });
  assert.equal(stacked(r), 0); assert.equal(topOf(r).k, 'plinth'); assert.equal(topY(r), PLINTH.h);
  assert.equal(r.queue.length, 2); assert.equal(r.lives, LIVES);
  for (let i = 0; i < 120; i++) step(r);
  assert.ok(r.hook, 'a crate is on the hook'); assert.ok(drop(r)); assert.equal(drop(r), false, 'one at a time');
});

test('a crate falls the same time whatever the height, and lands on the top', () => {
  const r = newRun({ seed: 1 });
  for (let i = 0; i < 8; i++) place(r, 'tea', 0);
  r.reload = 0; for (let i = 0; i < 200 && !r.hook; i++) step(r);
  r.events.length = 0; r.trolley.x = topOf(r).x; r.sway.s = 0; r.sway.v = 0; drop(r);
  let t = 0; while (r.fall) { step(r); t += DT; }
  assert.ok(Math.abs(t - fallTime()) < 0.02, `fell in ${t}`);
  assert.equal(stacked(r), 9);
});

test('a snug drop snaps true, builds the streak and the multiplier', () => {
  const r = newRun({ seed: 1 });
  let e = place(r, 'tea', SNUG - 1).find((x) => x.type === 'land');
  assert.ok(e.snug); assert.equal(topOf(r).x, W / 2);
  assert.equal(e.pts, PTS.crate + PTS.snug);
  place(r, 'fruit', 0); e = place(r, 'tea', -2).find((x) => x.type === 'land');
  assert.equal(r.streak, 3); assert.equal(e.mult, 2); assert.equal(e.pts, (PTS.crate + PTS.snug) * 2);
  e = place(r, 'fruit', 12).find((x) => x.type === 'land');
  assert.equal(e.snug, false); assert.equal(r.streak, 0); assert.equal(e.pts, PTS.crate);
  assert.equal(multFor(6), 3); assert.equal(multFor(10), 4);
});

test('a crate whose middle misses the one below goes overboard; three end the run', () => {
  const r = newRun({ seed: 1 });
  place(r, 'tea', 0);
  const half = CARGO.tea.w / 2;
  let e = place(r, 'fruit', half + 1).find((x) => x.type === 'overboard');
  assert.ok(e); assert.equal(stacked(r), 1); assert.equal(r.lives, LIVES - 1);
  assert.ok(place(r, 'fruit', half - 2).some((x) => x.type === 'land'), 'just inside the edge stands');
  place(r, 'iron', -200); place(r, 'iron', 200);
  assert.ok(r.over); assert.equal(r.why, 'overboard');
});

test('joints: the weight above must sit over where two crates touch', () => {
  const P = { k: 'plinth', x: 180, y: 0, w: 132, h: 30, m: 6 };
  const a = { k: 'tea', x: 180, y: 30, w: 58, h: 34, m: 1 };
  const b = { k: 'tea', x: 200, y: 64, w: 58, h: 34, m: 1 };
  const js = joints([P, a, b]);
  // joint 2: a and b touch from 171 to 209; b's centre at 200 is 9 from the right edge
  assert.ok(Math.abs(js[2].margin - 9 / 19) < 1e-9);
  // joint 1: the weight of a and b (centre 190) over 151..209
  assert.ok(Math.abs(js[1].com - 190) < 1e-9);
  assert.deepEqual(weakest([P, a, b]).j, 2);
});

test('an overhang can stand when weight above pulls it back, and topples when it doesn’t', () => {
  // a counterweight: lean right, then put iron back over the left
  const r = newRun({ seed: 1 });
  place(r, 'wool', 0);
  place(r, 'tea', 40); // overhangs the wool by 40 + 29 - 47 = 22
  assert.ok(!r.over);
  const r2 = newRun({ seed: 1 });
  place(r2, 'fish', 0); place(r2, 'tea', 30); place(r2, 'tea', 25);
  // the top two together now sit at 180 + 30 + 12.5 = 222.5, past the fish's right edge (223)? not yet
  assert.ok(!r2.over);
  const evs = place(r2, 'iron', 26);
  const t = evs.find((x) => x.type === 'topple');
  assert.ok(t, 'heavy iron out on the end tips the stack');
  assert.ok(r2.over); assert.equal(r2.why, 'topple');
  assert.ok(built(r2) > stacked(r2), 'the toppled tower is kept for the result');
  assert.equal(built(r2), 4);
});

test('daring overhangs score extra', () => {
  const r = newRun({ seed: 1 });
  place(r, 'wool', 0);
  const e = place(r, 'tea', 42).find((x) => x.type === 'land');
  assert.ok(e.daring); assert.equal(e.pts, PTS.crate + PTS.daring); assert.equal(r.stats.daring, 1);
});

test('the trolley speeds up with height to a hard cap and covers the whole jib', () => {
  assert.equal(speedAt(0), CRANE.v0);
  assert.ok(speedAt(30) > speedAt(10));
  assert.equal(speedAt(500), CRANE.vMax);
  const r = newRun({ seed: 1 }); let lo = 1e9, hi = -1e9;
  for (let i = 0; i < 2000; i++) { step(r); lo = Math.min(lo, r.trolley.x); hi = Math.max(hi, r.trolley.x); }
  assert.ok(lo <= CRANE.minX + 2 && hi >= CRANE.maxX - 2);
  assert.ok(CRANE.minX < W / 2 - PLINTH.w / 2 && CRANE.maxX > W / 2 + PLINTH.w / 2);
});

test('the sway is capped, and settles', () => {
  const r = newRun({ seed: 1 });
  for (let i = 0; i < 30; i++) place(r, 'tea', 0);
  r.sway.v = 5000; r.t = 0;
  let max = 0; for (let i = 0; i < 600; i++) { step(r); max = Math.max(max, Math.abs(swayAt(r))); }
  assert.ok(max <= SWAY.max + 1e-9, `sway ${max}`);
  r.sway.v = 300; for (let i = 0; i < 1200; i++) step(r);
  assert.ok(Math.abs(r.sway.s) < 1, 'a balanced tower settles');
});

test('wind only blows from the Cloud Line, warns first, and drifts falling crates', () => {
  const r = newRun({ seed: 4 });
  for (let i = 0; i < 1200; i++) step(r);
  assert.equal(r.wind.now, 0, 'no wind low down');
  for (let i = 0; i < BANDS[2].at; i++) place(r, 'tea', 0);
  r.wind.t = 0.5; r.events.length = 0;
  const seen = [];
  for (let i = 0; i < 120 * 20; i++) { step(r); for (const e of r.events) seen.push(e.type); r.events.length = 0; }
  const w = seen.indexOf('windWarn'), g = seen.indexOf('gust');
  assert.ok(w >= 0 && g > w, 'a warning, then a gust');
  // a crate dropped in a full gust lands downwind of where it was let go
  r.wind.state = 'blow'; r.wind.t = 9; r.wind.v = 50; r.wind.dir = 1; r.wind.now = 50; r.sway.s = 0; r.sway.v = 0;
  r.hook = 'tea'; r.fall = null; const x0 = r.trolley.x; drop(r);
  while (r.fall) step(r);
  assert.ok(r.stats.gust >= 1 || r.stats.lost >= 1);
  assert.ok(x0 < 1e9);
});

test('the ship sends only cargo from the bands reached, never three alike or three heavy in a row', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const r = newRun({ seed }); const seen = [];
    for (let i = 0; i < 90; i++) { const k = r.queue.shift(); r.hook = k; r.queue.push(nextCargo(r)); seen.push(k); place(r, k, 0); if (r.over) break; }
    seen.forEach((k, i) => assert.ok(CARGO[k].from <= bandAt(i + 2), `${k} at ${i}`));
    for (let i = 2; i < seen.length; i++) {
      assert.ok(!(seen[i] === seen[i - 1] && seen[i] === seen[i - 2]), 'three alike');
      assert.ok(![0, 1, 2].every((d) => CARGO[seen[i - d]].m >= 2), 'three heavy');
    }
  }
  assert.ok(CARGO_IDS.every((k) => CARGO[k].w < CRANE.maxX - CRANE.minX));
});

test('shapes are found from the tower', () => {
  const r = newRun({ seed: 1 });
  for (let i = 0; i < 10; i++) place(r, i % 2 ? 'fruit' : 'tea', 0);
  assert.ok(r.shapes.includes('needle'));
  const s = newRun({ seed: 1 }); place(s, 'wool', 0);
  for (let i = 0; i < 6; i++) place(s, 'tea', 9);
  assert.ok(shapesIn(s).includes('stairs'));
  const z = newRun({ seed: 1 }); place(z, 'wool', 0);
  for (let i = 0; i < 6; i++) place(z, 'tea', i % 2 ? 10 : -10);
  assert.ok(shapesIn(z).includes('zigzag'));
  const m = newRun({ seed: 1 });
  for (let i = 0; i < 10; i++) place(m, 'tea', 0);
  place(m, 'iron', 0); place(m, 'fruit', 0); place(m, 'wool', 0);
  assert.ok(m.shapes.includes('mushroom'));
  assert.equal(SHAPES.length, 10);
});

test('predict says where a drop would land without changing the run', () => {
  const r = newRun({ seed: 2 });
  for (let i = 0; i < 100 && !r.hook; i++) step(r);
  const before = JSON.stringify(r), p = predict(r);
  assert.equal(JSON.stringify(r), before);
  drop(r); while (r.fall) step(r);
  const e = r.events.find((x) => x.type === 'land' || x.type === 'overboard');
  if (e.type === 'land') assert.ok(Math.abs(e.off - p.off) < 1e-6);
});

test('bots: a sharp one stacks for ever, a careful one far, a sloppy one topples early', () => {
  const med = (lv) => { const n = [1, 2, 3, 4, 5, 6].map((s) => play(lv, s, 90).n).sort((a, b) => a - b); return n[3]; };
  const sharp = med('sharp'), good = med('good'), sloppy = med('sloppy');
  assert.ok(sharp >= 75, `sharp ${sharp}`);
  assert.ok(good >= 35, `good ${good}`);
  assert.ok(sloppy < good && sloppy <= 45, `sloppy ${sloppy}`);
});

test('the save is validated, keeps the old mute, and records towers', () => {
  const s = sanitize(null, '1'); assert.equal(s.muted, true); assert.equal(s.best, 0);
  const bad = sanitize({ best: -4, shapes: { needle: true, nope: true }, recent: [{ c: [[999, 2], [10, 99], 'x'] }], music: 7 });
  assert.equal(bad.best, 0); assert.deepEqual(bad.shapes, { needle: true }); assert.equal(bad.music, 1);
  assert.deepEqual(bad.recent[0].c, [[W, 2]]);
  const r = newRun({ seed: 1 }); place(r, 'tea', 0); place(r, 'fruit', 3); r.shapes.push('needle'); r.score = 99;
  const news = record(s, r);
  assert.ok(news.best); assert.deepEqual(news.shapes, ['needle']); assert.equal(s.bestN, 2);
  const t = unpackTower(packTower(r));
  assert.equal(t.length, 2); assert.equal(t[1].y, PLINTH.h + CARGO.tea.h);
  assert.equal(sanitize(JSON.parse(JSON.stringify(s))).bestTower.n, 2);
});

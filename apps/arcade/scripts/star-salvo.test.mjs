// Star Salvo's rules (games/star-salvo/js/sim.js): determinism, the data
// tables, grazing, the salvo, pods, fairness caps, and bots that play whole
// runs (the good pilot wins, the sloppy one doesn't get far).
import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, step, advance, fireSalvo, grazeR } from '../games/star-salvo/js/sim.js';
import { W, SHIP, SECTORS, ETYPES, BOSSES, MEDALS, PERKS, PODS, WEAPONS, ATTACK, FORM, SALVO, DIFF } from '../games/star-salvo/js/data.js';
import { makeBot } from './star-salvo-bot.mjs';

function play(skill, diff, seed, opts = {}) {
  const run = newRun({ H: opts.H || 680, seed, diff, perk: opts.perk, sector: opts.sector });
  const bot = makeBot(skill, seed);
  let maxV = 0, maxShots = 0, chargeShort = 0;
  while (run.phase !== 'over' && run.heat < 1 && run.t < 1200) {
    bot(run); step(run);
    for (const b of run.bullets) maxV = Math.max(maxV, Math.hypot(b.vx, b.vy));
    maxShots = Math.max(maxShots, run.bullets.length);
    for (const b of run.beams) if (!b.lane && b.charge < 0.9) chargeShort++;
    run.events.length = 0;
  }
  return { run, won: run.heat >= 1, sector: run.heat >= 1 ? 4 : run.sector, maxV, maxShots, chargeShort };
}
function bare(opts = {}) {
  const run = newRun(Object.assign({ H: 680, seed: 5 }, opts));
  run.phase = 'test'; run.enemies = []; run.carriersDue = [];
  run.ship.invuln = 0;
  return run;
}

test('the same seed and inputs play out the same', () => {
  const a = newRun({ seed: 42, H: 700 }), b = newRun({ seed: 42, H: 700 });
  const ba = makeBot('mid', 1), bb = makeBot('mid', 1);
  for (let i = 0; i < 120 * 40; i++) { ba(a); step(a); bb(b); step(b); }
  assert.equal(a.score, b.score);
  assert.equal(a.stats.grazes, b.stats.grazes);
  assert.deepEqual([a.ship.x, a.ship.y], [b.ship.x, b.ship.y]);
});

test('data tables are consistent', () => {
  for (const s of SECTORS) {
    assert.ok(BOSSES[s.boss], s.boss);
    for (const p of s.pods) assert.ok(PODS[p], p);
    for (const w of s.waves) for (const r of w.rows) {
      const [type, n] = r.split(':');
      assert.ok(ETYPES[type], type);
      assert.ok((+n - 1) * FORM.colGap * 1.04 + FORM.drift * 2 + 30 < W, `row ${r} fits across`);
    }
  }
  for (const m of MEDALS) assert.ok(PERKS[m.perk], m.perk);
  for (const id of Object.keys(BOSSES)) assert.equal(BOSSES[id].phases[0].at, 1);
  for (const w of Object.values(WEAPONS)) assert.equal(w.levels.length, 3);
});

test('a shot that brushes past grazes once and charges the salvo', () => {
  const run = bare();
  const s = run.ship;
  run.bullets.push({ x: s.x + SHIP.coreR + 4.5 + 6, y: s.y - 60, vx: 0, vy: 150, r: 4.5, kind: 'dot', g: false, t: 0 });
  for (let i = 0; i < 120; i++) step(run);
  assert.equal(run.stats.grazes, 1);
  assert.equal(run.stats.hits, 0);
  assert.ok(run.meter > 0 && run.meter < 1);
});

test('a shot on the core costs a ship and a weapon level, and clears nearby shots', () => {
  const run = bare();
  run.ship.level = 2; const lives = run.lives;
  run.bullets.push({ x: run.ship.x, y: run.ship.y - 20, vx: 0, vy: 150, r: 4.5, kind: 'dot', g: false, t: 0 });
  run.bullets.push({ x: run.ship.x + 40, y: run.ship.y - 40, vx: 0, vy: 0, r: 4.5, kind: 'dot', g: false, t: 0 });
  for (let i = 0; i < 40; i++) step(run);
  assert.equal(run.lives, lives - 1);
  assert.equal(run.ship.level, 1);
  assert.equal(run.bullets.length, 0);
  assert.ok(run.ship.invuln > 1);
});

test('the salvo turns every shot to stardust and only fires when full', () => {
  const run = bare();
  for (let i = 0; i < 30; i++) run.bullets.push({ x: 20 + i * 10, y: 100, vx: 0, vy: 10, r: 4.5, kind: 'dot', g: false, t: 0 });
  assert.equal(fireSalvo(run), false);
  run.meter = 1; const before = run.score;
  assert.equal(fireSalvo(run), true);
  assert.equal(run.bullets.length, 0);
  assert.equal(run.meter, 0);
  assert.equal(run.score - before, 30 * SALVO.dustPts);
  assert.equal(run.stats.dustBest, 30);
});

test('pods: the same weapon levels up, another swaps at the same level', () => {
  const run = bare();
  run.pods.push({ kind: 'pulse', x: run.ship.x, y: run.ship.y, t: 0, x0: run.ship.x });
  step(run);
  assert.equal(run.ship.level, 2);
  run.pods.push({ kind: 'lance', x: run.ship.x, y: run.ship.y, t: 0, x0: run.ship.x });
  step(run);
  assert.equal(run.ship.weapon, 'lance'); assert.equal(run.ship.level, 2);
  run.pods.push({ kind: 'shield', x: run.ship.x, y: run.ship.y, t: 0, x0: run.ship.x });
  step(run);
  assert.equal(run.ship.shield, 1);
});

test('perks change the start', () => {
  assert.equal(newRun({ perk: 'hull' }).lives, DIFF.cadet.lives + 1);
  assert.equal(newRun({ perk: 'static' }).meter, 0.5);
  assert.equal(newRun({ perk: 'fanstart' }).ship.weapon, 'fan');
  assert.ok(grazeR(newRun({ perk: 'wide' })) > grazeR(newRun({})));
  assert.equal(newRun({ sector: 3 }).ship.level, 3);
});

test('a good pilot clears all four sectors on Cadet, within the fairness caps', () => {
  for (const seed of [1, 2, 3]) {
    const r = play('good', 'cadet', seed * 17);
    assert.ok(r.won, `seed ${seed}: ended in sector ${r.sector + 1}`);
    assert.ok(r.maxV <= ATTACK.maxShotV + 0.01, `shot speed ${r.maxV}`);
    assert.ok(r.maxShots <= ATTACK.maxShots);
    assert.equal(r.chargeShort, 0, 'every beam is marked for at least 0.9 s');
  }
});

test('a good pilot clears Ace too, on a short screen', () => {
  for (const seed of [4, 5]) assert.ok(play('good', 'ace', seed * 17, { H: 560 }).won);
});

test('a sloppy pilot does not get far', () => {
  const ends = [1, 2, 3, 4].map((s) => play('sloppy', 'cadet', s * 23).sector);
  assert.ok(ends.every((s) => s < 4), `ended in ${ends}`);
  assert.ok(ends.filter((s) => s <= 1).length >= 3, `ended in ${ends}`);
});

test('a middling pilot clears Cinder Reach on Cadet', () => {
  for (const seed of [6, 7, 8]) assert.ok(play('mid', 'cadet', seed * 29).sector >= 1);
});

test('a warp start begins at that sector and runs on to the end', () => {
  const r = play('good', 'cadet', 99, { sector: 2 });
  assert.equal(r.run.startSector, 2);
  assert.ok(r.won);
});

test('advance() steps at the fixed rate, and a long stall skips instead of catching up', () => {
  const run = newRun({ seed: 3 });
  for (let i = 0; i < 60; i++) advance(run, 1 / 60);
  assert.ok(Math.abs(run.t - 1) < 0.01);
  advance(run, 5);
  assert.ok(run.t < 1.3);
});

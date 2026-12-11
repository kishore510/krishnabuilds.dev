// Air Hockey's pure rules: the puck, mallets, curl, twists, the clock, the
// AI and the league. `node --test scripts/air-hockey.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../games/air-hockey/js/rules.js';
import * as Lg from '../games/air-hockey/js/league.js';
import { sanitize, cleanSeason, recordMatch, closeSeason } from '../games/air-hockey/js/save.js';
import { TW, TH, DT, PUCK, MALLET, GOAL, CURL, RIVALS, TIERS, TABLES, AI_CAP, MATCH_TIME, aiFor } from '../games/air-hockey/js/data.js';
import { play, BOTS } from './air-hockey-bot.mjs';

const run = (m, sec) => { for (let i = 0; i < sec / DT && !m.over; i++) R.step(m); };

test('the puck stays on the table and is never wedged', () => {
  for (const table of Object.keys(TABLES)) {
    const m = R.newMatch({ table, seed: 4, time: 0, ai: [aiFor('vex', 3), aiFor('bruno', 3)] });
    for (let i = 0; i < 240 * 90; i++) {
      R.step(m); m.events.length = 0;
      const p = m.puck;
      if (m.state === 'play') {
        assert.ok(p.x >= PUCK.r - 0.01 && p.x <= TW - PUCK.r + 0.01, `x ${p.x} on ${table}`);
        const inMouth = p.x > GOAL.x0 && p.x < GOAL.x1;
        if (!inMouth) assert.ok(p.y >= PUCK.r - 0.01 && p.y <= TH - PUCK.r + 0.01, `y ${p.y} on ${table}`);
        assert.ok(Math.hypot(p.vx, p.vy) <= PUCK.max + 1e-6);
      }
      for (let k = 0; k < 2; k++) { const z = R.zone(k), M = m.mal[k]; assert.ok(M.x >= z.x0 && M.x <= z.x1 && M.y >= z.y0 && M.y <= z.y1); }
    }
    // goals keep coming: nobody sits on a dead puck
    assert.ok(m.score[0] + m.score[1] >= 1, `${table}: ${m.score}`);
  }
});

test('you cannot cross the centre line', () => {
  const m = R.newMatch({ seed: 1 });
  R.setTarget(m, 160, 10);
  run(m, 0.5);
  assert.ok(m.mal[0].y >= TH / 2 + MALLET.r - 1e-9);
});

test('a hit sends the puck away, and a glancing swipe curls it', () => {
  const m = R.newMatch({ seed: 2, time: 0 });
  // straight through: little spin
  m.puck.x = 160; m.puck.y = 340; m.mal[0].x = 160; m.mal[0].y = 400;
  R.setTarget(m, 160, 300);
  for (let i = 0; i < 60 && m.puck.hitter === -1; i++) R.step(m);
  assert.equal(m.puck.hitter, 0);
  assert.ok(m.puck.vy < -300, 'up the table');
  assert.ok(Math.abs(m.puck.spin) < 0.5, 'a straight hit barely spins');
  // across the puck: spin, and the path bends
  const n = R.newMatch({ seed: 2, time: 0 });
  n.puck.x = 160; n.puck.y = 340; n.mal[0].x = 120; n.mal[0].y = 368;
  R.setTarget(n, 220, 360);
  for (let i = 0; i < 60 && n.puck.hitter === -1; i++) R.step(n);
  assert.equal(n.puck.hitter, 0);
  assert.ok(Math.abs(n.puck.spin) > 0.6, `spin ${n.puck.spin}`);
  const a0 = Math.atan2(n.puck.vy, n.puck.vx);
  R.setTarget(n, 160, 480);
  for (let i = 0; i < 40; i++) R.step(n);
  assert.ok(Math.abs(Math.atan2(n.puck.vy, n.puck.vx) - a0) > 0.1, 'it curls');
  assert.ok(Math.abs(n.puck.spin) <= CURL.max);
});

test('a goal scores, the conceder serves, and the clock ends the match', () => {
  const m = R.newMatch({ seed: 3, ai: [null, null] });
  m.puck.x = TW / 2; m.puck.y = 40; m.puck.vy = -800; m.puck.hitter = 0;
  let goal = null;
  for (let i = 0; i < 240 && !goal; i++) { R.step(m); goal = m.events.find((e) => e.type === 'goal'); }
  assert.ok(goal && goal.who === 0);
  assert.deepEqual(m.score, [1, 0]);
  run(m, 2);
  assert.equal(m.server, 1);
  assert.ok(m.puck.y < TH / 2, 'served on their half');
  m.clock = MATCH_TIME - 0.5;
  run(m, 1);
  assert.ok(m.over);
  assert.equal(m.winner, 0);
  const d = R.newMatch({ seed: 3 });
  d.clock = MATCH_TIME - 0.1; run(d, 1);
  assert.equal(d.winner, -1, 'a draw');
});

test('the posts, bollards, gates and turntable act on the puck', () => {
  const b = R.newMatch({ table: 'dock', seed: 1, time: 0 });
  b.puck.x = 62; b.puck.y = 320; b.puck.vy = -600;
  let bump = false;
  for (let i = 0; i < 240 && !bump; i++) { R.step(b); bump = b.events.some((e) => e.type === 'bump'); }
  assert.ok(bump && b.puck.vy > 0);
  const t = R.newMatch({ table: 'tent', seed: 1, time: 0 });
  t.puck.x = 100; t.puck.y = 250; t.puck.vx = 300;
  for (let i = 0; i < 60; i++) R.step(t);
  assert.ok(Math.abs(t.puck.spin) > 0.2, 'the turntable spins it');
  const g = R.newMatch({ table: 'loft', seed: 1, time: 0 });
  const span = [];
  for (let i = 0; i < 240 * 4; i++) { R.step(g); span.push(R.gateX(g, 0)); }
  assert.ok(Math.min(...span) >= GOAL.x0 + 15 && Math.max(...span) <= GOAL.x1 - 15, 'gates stay in the mouth');
});

test('tiers sharpen the rivals but never past the caps', () => {
  for (const r of RIVALS) {
    let prev = null;
    for (let t = 0; t < TIERS.length; t++) {
      const a = aiFor(r.id, t);
      assert.ok(a.speed <= AI_CAP.speed && a.react >= AI_CAP.react);
      if (prev) { assert.ok(a.react <= prev.react && a.jitter <= prev.jitter && a.speed >= prev.speed); }
      prev = a;
    }
  }
});

test('the league: everyone plays everyone once, you meet the rivals in order', () => {
  const f = Lg.fixtures();
  assert.equal(f.length, 5);
  const seen = new Set();
  f.forEach((games, i) => {
    assert.equal(games.length, 3);
    assert.deepEqual(games[0], ['you', RIVALS[i].id]);
    const sides = games.flat();
    assert.equal(new Set(sides).size, 6, 'everyone plays once a round');
    for (const [a, b] of games) { const k = [a, b].sort().join('-'); assert.ok(!seen.has(k)); seen.add(k); }
  });
  assert.equal(seen.size, 15);
  const se = Lg.newSeason(0, 9);
  Lg.playRound(se, 3, 1); Lg.playRound(se, 2, 2);
  assert.equal(se.table.you.pts, 4);
  assert.equal(se.round, 2);
  const total = Object.values(se.table).reduce((a, r) => a + r.p, 0);
  assert.equal(total, 12);
  for (let i = 0; i < 3; i++) Lg.playRound(se, 4, 0);
  assert.ok(Lg.finished(se));
  assert.equal(Lg.position(se), 1);
});

test('the save is validated, and a won season moves you up', () => {
  const s = sanitize({ tier: 9, cups: [1, 'x'], totals: { goals: -4 }, season: { table: {}, round: 3 }, music: 7 }, '1');
  assert.equal(s.tier, TIERS.length - 1);
  assert.deepEqual(s.cups, [1, 0, 0, 0]);
  assert.equal(s.totals.goals, 0);
  assert.equal(s.season, null);
  assert.equal(s.music, 1, 'clamped');
  assert.equal(s.muted, true);
  const f = sanitize(null);
  f.season = Lg.newSeason(0, 5);
  for (let i = 0; i < 5; i++) Lg.playRound(f.season, 5, 0);
  assert.deepEqual(cleanSeason(JSON.parse(JSON.stringify(f.season))).table.you, f.season.table.you);
  const m = { score: [5, 0], stats: { curlers: [1, 0], smashes: [0, 0], banks: [0, 0], saves: [2, 0], top: 900, rally: 7 } };
  recordMatch(f, 'dot', m);
  assert.equal(f.h2h.dot.w, 1);
  const r = closeSeason(f);
  assert.ok(r.won && r.up);
  assert.equal(f.tier, 1);
  assert.equal(f.cups[0], 1);
  assert.equal(f.season, null);
});

test('balance: a good player wins the Bronze League, a sloppy one struggles in the Diamond', () => {
  const good = play('good', 0, 1), sloppy = play('sloppy', 3, 1);
  assert.ok(good.pos <= 2, `good bot finished ${good.pos} in Bronze`);
  assert.ok(sloppy.pts < good.pts, 'sloppy in Diamond scores fewer points than good in Bronze');
  assert.ok(BOTS.sharp.react < BOTS.sloppy.react);
});

// Castle Hold's rules (games/castle-hold/js/siege.js): a deterministic night,
// fair warnings before every heavy blow, the day's purchases, the save, and
// bots that play whole sieges.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../games/castle-hold/js/siege.js';
import { FIELD, FOES, NIGHTS, SEASONS, UNITS, START, TREE, KEEP } from '../games/castle-hold/js/data.js';
import { playSiege, makeBot, day, SKILLS } from './castle-hold-bot.mjs';

const FULL_KEEP = Object.fromEntries(KEEP.map((k) => [k.id, k.cost.length]));

function playNight(s, skill, { onEvent } = {}) {
  const run = G.beginNight(s), bot = skill ? makeBot(skill) : null;
  while (!run.done && run.t < 600) {
    if (bot) bot(run);
    G.step(run);
    if (onEvent) for (const e of run.events) onEvent(e, run);
    run.events.length = 0;
  }
  return run;
}

test('a night plays the same way from the same seed', () => {
  const a = playSiege('mid', { seed: 42, maxNights: 3 }), b = playSiege('mid', { seed: 42, maxNights: 3 });
  assert.deepEqual(a.nights, b.nights);
  assert.equal(a.s.gold, b.s.gold);
});

test('every heavy blow is telegraphed long enough to answer', () => {
  assert.ok(FOES.ladder.ladder.rise >= 1.5, 'ladder rise');
  assert.ok(FOES.ram.ram.wind >= 1.2, 'ram wind-up');
  assert.ok(FOES.bombard.bombard.fuse >= 1, 'bombard fuse');
  assert.ok(FOES.warlord.warlord.wind >= 1.2, 'war horn');
  assert.ok(FOES.warlord.warlord.smashWind >= 1.2, 'smash');
  assert.ok(FOES.outrider.charge.wind >= 0.6, 'lance');
  // and in play: a ram's first blow lands no sooner than its wind-up after the warning
  const s = G.newSiege({ seed: 3 }); s.night = 3; s.wall = 1e5; // nobody defends: let the ram arrive
  let warned = null, gap = null;
  playNight(s, null, { onEvent: (e, run) => {
    if (e.e === 'ramWind' && warned == null) warned = run.t;
    if (e.e === 'wall' && e.kind === 'ram' && gap == null && warned != null) gap = run.t - warned;
  } });
  assert.ok(gap != null, 'a ram reached the wall');
  assert.ok(gap >= FOES.ram.ram.wind - 0.02, `ram hit ${gap.toFixed(2)}s after warning`);
});

test('a ladder shoved while it rises never lets a climber over', () => {
  const s = G.newSiege({ seed: 5 }); s.night = 2; s.gold = 0;
  let overs = 0, shoves = 0;
  const run = G.beginNight(s);
  const seen = new Map();
  while (!run.done && run.t < 600) {
    run.ladders.forEach((L, i) => {
      if (!L) { seen.delete(i); return; }
      if (!seen.has(i)) seen.set(i, run.t);
      if (run.t - seen.get(i) >= FOES.ladder.ladder.rise * 0.6 && G.shove(run, i)) shoves++;
    });
    G.step(run);
    for (const e of run.events) if (e.e === 'over') overs++;
    run.events.length = 0;
  }
  assert.ok(shoves > 0, 'ladders went up');
  assert.equal(overs, 0);
});

test('placing, levelling up and selling defenders', () => {
  const s = G.newSiege({ seed: 1 });
  assert.equal(s.gold, START.gold);
  assert.ok(G.place(s, null, 'b0', 'archer'));
  assert.equal(s.gold, START.gold - UNITS.archer.cost);
  assert.ok(!G.place(s, null, 'b0', 'archer'), 'post taken');
  assert.ok(!G.place(s, null, 'y0', 'archer'), 'archers stand on the wall, not in the yard');
  assert.ok(!G.place(s, null, 'y0', 'rider'), 'riders need stables');
  s.gold = 1000;
  assert.ok(G.upgrade(s, null, 'b0'));
  assert.equal(s.posts.b0.lvl, 2);
  assert.ok(G.stats(s, 'archer', 2).dmg > G.stats(s, 'archer', 1).dmg);
  const back = G.sellValue(s.posts.b0), before = s.gold;
  G.sell(s, null, 'b0');
  assert.equal(s.gold, before + back);
  assert.equal(s.posts.b0, null);
});

test('the day: walls, archery and garrison, and mending', () => {
  const s = G.newSiege({ seed: 1 }); s.gold = 2000;
  const w0 = G.wallMax(s);
  assert.ok(G.buyTree(s, 'walls'));
  assert.equal(G.wallMax(s), w0 + 40);
  assert.ok(G.buyTree(s, 'garrison'));
  assert.ok(G.unlocked(s, 'rider'));
  for (let i = 0; i < 3; i++) G.buyTree(s, 'archery');
  assert.equal(s.tree.archery, 3);
  assert.equal(G.treeNext(s, 'archery'), null);
  assert.ok(!G.buyTree(s, 'archery'));
  assert.ok(G.volleyEvery(s) < G.volleyEvery(G.newSiege({})));
  s.wall = 100;
  const g = s.gold; assert.ok(G.repair(s)); assert.ok(s.gold < g); assert.ok(s.wall > 100);
  assert.equal(TREE.walls.length, 3);
});

test('the keep carries into every new siege', () => {
  const s = G.newSiege({ keep: FULL_KEEP, seed: 1 });
  assert.ok(s.gold > START.gold, 'war chest');
  assert.ok(G.wallMax(s) > START.wall, "mason's lodge");
  assert.ok('b3' in s.posts, 'turret post');
  assert.equal(s.posts.b0.type, 'archer', 'old guard');
});

test('a siege survives a save and reload', () => {
  const s = G.newSiege({ season: 1, seed: 9 }); s.gold = 900;
  day(s, 'good');
  playNight(s, 'good');
  const back = G.reviveSiege(JSON.parse(JSON.stringify(G.saveable(s))));
  assert.deepEqual(G.saveable(back), G.saveable(s));
  assert.equal(G.reviveSiege({ v: 2 }), null);
  assert.equal(G.reviveSiege(null), null);
  const bad = G.reviveSiege({ v: 1, season: 99, night: -4, gold: 'lots', posts: { b0: { type: 'cannon', lvl: 9 } } });
  assert.equal(bad.season, SEASONS.length - 1);
  assert.equal(bad.night, 0);
  assert.equal(bad.gold, 0);
  assert.equal(bad.posts.b0, null, 'cannons do not stand on the battlement');
});

test('a dawn mends the wall, pays gold and moves to the next night', () => {
  const s = G.newSiege({ seed: 2 });
  day(s, 'good');
  const run = playNight(s, 'good');
  assert.equal(run.done, 'dawn');
  assert.equal(s.night, 1);
  assert.ok(run.dawnGold > 0);
});

test('bots: a good commander breaks the Spring siege, a sloppy one falls', () => {
  for (const seed of [1, 2, 3]) {
    const good = playSiege('good', { seed });
    assert.ok(good.s.won, `good bot, seed ${seed}: ${JSON.stringify(good.nights.at(-1))}`);
    assert.ok(good.renown > 0);
  }
  let falls = 0;
  for (const seed of [1, 2, 3]) if (!playSiege('sloppy', { seed }).s.won) falls++;
  assert.ok(falls >= 2, `sloppy bot won ${3 - falls} of 3`);
});

test('the Blood Moon is hard even with a full keep, but can be broken', () => {
  let wins = 0;
  for (const seed of [1, 2, 3, 4]) if (playSiege('good', { season: 4, keep: FULL_KEEP, seed }).s.won) wins++;
  assert.ok(wins >= 1, 'the good bot can break it');
  const mid = playSiege('mid', { season: 4, seed: 1 });
  assert.ok(!mid.s.won, 'not without the keep');
  assert.equal(NIGHTS.length, 7);
  assert.ok(FIELD.dt > 0);
});

// Chop Stall's pure rules: tickets, cutting, dicing, eggs, waste, pay, the
// end of a night, the save and the balance. `node --test scripts/chop-stall.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../games/chop-stall/js/rules.js';
import { DT, ING, DISHES, DISH, CUTS, NIGHT, PAY, MASTER, APEX_MIN, menuFor, nextDish } from '../games/chop-stall/js/data.js';
import { sanitize, recordNight } from '../games/chop-stall/js/save.js';
import { play, BOTS } from './chop-stall-bot.mjs';

const START = menuFor(0);
// put one ingredient in the air, at rest at the top of its arc
function hold(s, ing, x = 180, y = 360) {
  s.items.length = 0;
  s.queue.push({ at: s.t, ing, x, apex: y });
  R.step(s); s.events.length = 0;
  const p = s.items[s.items.length - 1]; p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.a = 0;
  return p;
}
const swipe = (s, x, y, len = 80) => { R.beginSwipe(s); for (let i = 0; i < 8; i++) R.cutSegment(s, x - len / 2 + (len * i) / 8, y, x - len / 2 + (len * (i + 1)) / 8, y + 0.01, 0.004); };
function withTicket(s, lines) {
  const tk = { id: 99, dish: 'salsa', name: 'Test', vip: false, slot: 0, state: 'wait', outT: 0, mood: '', mastered: false,
    lines: lines.map(([ing, cut, qty]) => ({ ing, cut, qty, done: 0, res: 0 })), patience: 20, left: 20 };
  s.tickets = [tk]; s.nextTicket = 999; s.nextVolley = 999;
  return tk;
}
const settle = (s, sec = 1) => { for (let i = 0; i < sec / DT; i++) R.step(s); };

test('every dish fits a ticket and uses known ingredients and cuts', () => {
  for (const d of DISHES) {
    assert.ok(d.lines.length >= 2 && d.lines.length <= 3, d.id);
    for (const [ing, cut, q] of d.lines) { assert.ok(ING[ing], ing); assert.ok(CUTS[cut], cut); assert.ok(q >= 1 && q <= 2); }
  }
  assert.equal(START.length, 3);
  assert.ok(DISHES.every((d, i) => i === 0 || d.fame >= DISHES[i - 1].fame), 'the menu grows in order');
  assert.equal(menuFor(1e9).length, DISHES.length);
  assert.equal(nextDish(0).id, 'skewers');
});

test('a slow drag does not cut; a swipe splits along its own line', () => {
  const s = R.newNight({ menu: START, seed: 3 });
  withTicket(s, [['tomato', 'slice', 1]]);
  const p = hold(s, 'tomato');
  R.cutSegment(s, 140, 360, 220, 360, 1); // 80 px in a second
  assert.equal(s.items.length, 1);
  swipe(s, 180, 360);
  const kids = s.items.filter((q) => q.lot === p.lot);
  assert.equal(kids.length, 2);
  // a horizontal cut leaves one piece above and one below
  assert.ok(kids.some((q) => q.y < 360) && kids.some((q) => q.y > 360));
  for (const k of kids) assert.ok(k.frac > 0.25 && k.frac < 0.75, `${k.frac}`);
});

test('a SLICE line is served by one cut, flies to its ticket and pays', () => {
  const s = R.newNight({ menu: START, seed: 4 });
  const tk = withTicket(s, [['lime', 'slice', 1]]);
  hold(s, 'lime');
  swipe(s, 180, 360);
  assert.ok(s.items.every((q) => q.mode === 'fly'));
  settle(s, 0.8);
  assert.equal(tk.lines[0].done, 1);
  assert.equal(tk.state, 'out');
  assert.equal(s.servedTickets, 1);
  assert.equal(s.coins, CUTS.slice.pay + Math.ceil(PAY.tipMax * tk.left / tk.patience));
});

test('DICE needs three cuts before it lands, and time slows on it', () => {
  const s = R.newNight({ menu: START, seed: 5 });
  const tk = withTicket(s, [['onion', 'dice', 1]]);
  const p = hold(s, 'onion');
  swipe(s, 180, 360);
  assert.equal(p.lot.cuts, 1); assert.ok(!p.lot.served);
  assert.ok(s.items.every((q) => q.hang > 0), 'slowed');
  for (let k = 0; k < 4 && !p.lot.served; k++) {
    settle(s, 0.15);
    const q = s.items.filter((i) => i.lot === p.lot && i.mode === 'air').sort((a, b) => b.frac - a.frac)[0];
    R.beginSwipe(s); for (let i = 0; i < 8; i++) R.cutSegment(s, q.x, q.y - 40 + i * 10, q.x + 0.01, q.y - 30 + i * 10, 0.004);
  }
  assert.ok(p.lot.cuts >= 3); assert.ok(p.lot.served);
  settle(s, 0.8);
  assert.equal(tk.lines[0].done, 1);
  assert.ok(s.stats.dices === 1);
});

test('a dice cut short lets the line go back to waiting', () => {
  const s = R.newNight({ menu: START, seed: 6 });
  const tk = withTicket(s, [['onion', 'dice', 1]]);
  hold(s, 'onion'); swipe(s, 180, 360);
  assert.equal(tk.lines[0].res, 1);
  tk.patience = tk.left = 999;
  settle(s, 6);
  assert.equal(tk.lines[0].res, 0); assert.equal(tk.lines[0].done, 0);
});

test('chopping what nobody ordered wastes it and costs coins', () => {
  const s = R.newNight({ menu: START, seed: 7 });
  withTicket(s, [['lime', 'slice', 1]]);
  s.coins = 10;
  hold(s, 'pepper'); swipe(s, 180, 360);
  assert.equal(s.waste, 1); assert.equal(s.coins, 10 - PAY.waste);
  assert.ok(s.items.every((q) => q.mode === 'air'), 'nothing flies to a ticket');
});

test('eggs are caught whole with a tap; cutting one cracks it', () => {
  const s = R.newNight({ menu: menuFor(1e9), seed: 8 });
  const tk = withTicket(s, [['egg', 'whole', 2]]);
  hold(s, 'egg');
  assert.ok(!R.tap(s, 20, 20), 'a tap away from it misses');
  assert.ok(R.tap(s, 182, 362));
  settle(s, 0.8);
  assert.equal(tk.lines[0].done, 1);
  hold(s, 'egg'); swipe(s, 180, 360);
  assert.equal(s.stats.cracked, 1); assert.equal(s.waste, 1);
  assert.equal(tk.lines[0].done, 1);
});

test('a chain of good cuts in one swipe pays a bonus', () => {
  const s = R.newNight({ menu: START, seed: 9 });
  withTicket(s, [['tomato', 'slice', 2], ['lime', 'slice', 1]]);
  s.items.length = 0;
  hold(s, 'tomato', 100, 360); const keep = s.items[0];
  hold(s, 'lime', 200, 360); s.items.unshift(keep);
  R.beginSwipe(s); for (let i = 0; i < 20; i++) R.cutSegment(s, 60 + i * 10, 360, 70 + i * 10, 360.01, 0.004);
  assert.equal(s.swipe.chain, 2); assert.equal(s.bestChain, 2);
  assert.equal(s.coins, PAY.chain[2]);
});

test('tickets ease in, walk off when ignored, and three walk-offs shut the stall', () => {
  const s = R.newNight({ menu: menuFor(1e9), seed: 10 });
  R.run(s, NIGHT.slicesOnly - 1);
  assert.ok(s.tickets.length >= 1);
  for (const tk of s.tickets) assert.ok(tk.lines.every((l) => l.cut === 'slice'), 'slices only at first');
  R.run(s, 120);
  assert.ok(s.over); assert.equal(s.why, 'walked'); assert.equal(s.walks, NIGHT.walkOffs);
});

test('a night closes at last orders, and never throws anything into the tickets', () => {
  const s = R.newNight({ menu: START, seed: 11, H: 640 });
  let maxTickets = 0;
  while (!s.over) {
    R.step(s); s.events.length = 0;
    for (const tk of s.tickets) tk.left = tk.patience; // a patient queue
    maxTickets = Math.max(maxTickets, s.tickets.filter((t) => t.state === 'wait').length);
    for (const p of s.items) if (p.mode === 'air' && p.planes.length === 0 && p.vy >= 0 && p.vy < 8) assert.ok(p.y >= APEX_MIN - 2, `apex ${p.y}`);
  }
  assert.equal(s.why, 'closed'); assert.ok(s.t >= NIGHT.len && s.t < NIGHT.len + 2);
  assert.ok(maxTickets <= 3);
});

test('the same seed plays the same night', () => {
  const a = play(BOTS.good, { menu: START, seed: 5 }), b = play(BOTS.good, { menu: START, seed: 5 });
  assert.deepEqual(a, b);
});

test('balance: good players do well, careless ones struggle on a big menu', () => {
  const avg = (bot, menu) => { const rs = [1, 2, 3, 4].map((seed) => play(BOTS[bot], { menu, seed })); return { coins: rs.reduce((x, r) => x + r.coins, 0) / rs.length, early: rs.filter((r) => r.why === 'walked').length }; };
  const full = menuFor(1e9);
  const good = avg('good', START), fair = avg('fair', full), sloppy = avg('sloppy', full);
  assert.ok(good.coins > 450, `good ${good.coins}`);
  assert.equal(good.early, 0);
  assert.ok(fair.coins > 350, `fair ${fair.coins}`);
  assert.ok(sloppy.coins < fair.coins * 0.6, `sloppy ${sloppy.coins}`);
  // and the first new dish comes after a night or two, not ten
  assert.ok(DISHES.find((d) => d.fame > 0).fame < good.coins);
});

test('the save is validated, and a night adds fame, dishes and mastery', () => {
  const s = sanitize({ fame: -4, served: { salsa: 'x', tacos: 27 }, music: 4, junk: 1 }, '1');
  assert.equal(s.fame, 0); assert.equal(s.served.salsa, 0); assert.equal(s.served.tacos, 27); assert.equal(s.music, 1); assert.equal(s.muted, true);
  assert.equal(sanitize(null).served.special, 0);
  const night = { coins: 200, tonight: { tacos: 3 }, servedTickets: 9, tips: 40, waste: 1, walks: 0, bestChain: 3, stats: { slices: 10, dices: 2, eggs: 0, vip: 1 } };
  const news = recordNight(s, night);
  assert.equal(s.fame, 200); assert.equal(s.served.tacos, 30);
  assert.deepEqual(news.unlocked, ['skewers']);
  assert.deepEqual(news.mastered, ['tacos']);
  assert.ok(s.served.tacos >= MASTER);
  assert.equal(s.best.takings, 200);
});

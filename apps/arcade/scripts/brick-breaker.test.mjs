import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../games/brick-breaker/js/rules.js';
import { W, HUD_H, FRAME, COLS, WALLS, CRATES, EMBER, BOARD, HEAT, LIVES, MAX_LIVES, CHARMS, LAST, FUSE_DELAY, GIFT, heatLevel } from '../games/brick-breaker/js/data.js';
import { sanitize, record, unlocked, keepNight, GIFT_FEAT } from '../games/brick-breaker/js/save.js';
import { play, landingX } from './brick-breaker-bot.mjs';

const run = (o) => { const r = R.newRun({ seed: 7, H: 640, ...o }); r.events.length = 0; return r; };
const steps = (r, n) => { for (let i = 0; i < n; i++) R.step(r); };
const evs = (r, type) => r.events.filter((e) => e.type === type);
// an empty wall with crates placed by hand: { 'row,col': key }
function wallOf(r, cells) {
  r.grid = Array.from({ length: 12 }, () => Array(COLS).fill(null)); r.left = 0;
  for (const [k, ch] of Object.entries(cells)) {
    const [row, c] = k.split(',').map(Number);
    r.grid[row][c] = { c, row, x: R.cellX(c), y: R.cellY(row), w: (W - FRAME * 2 - 3 * (COLS - 1)) / COLS, h: 16, k: ch, hp: CRATES[ch].hp, max: CRATES[ch].hp, hitT: 0 };
    if (!CRATES[ch].iron) r.left++;
  }
}
// fire a free ember from (x, y) with velocity (vx, vy)
function fire(r, x, y, vx, vy) { r.embers = [{ x, y, vx, vy, held: false, off: 0, heldT: 0 }]; r.state = 'play'; }

test('every wall is nine wide, uses known crates, and has something to break', () => {
  assert.equal(WALLS.length, 20);
  for (const w of WALLS) {
    assert.ok(w.rows.length <= 12, w.name);
    for (const row of w.rows) { assert.equal(row.length, COLS, `${w.name}: ${row}`); for (const ch of row) assert.ok(ch === '.' || CRATES[ch], `${w.name}: ${ch}`); }
    assert.ok(w.rows.join('').match(/[pdkfg]/), w.name);
  }
});

test('a night starts with an ember on the board, and letting go launches it upwards', () => {
  const r = run();
  assert.equal(r.lives, LIVES); assert.equal(r.state, 'serve'); assert.equal(r.embers.length, 1); assert.ok(r.embers[0].held);
  steps(r, 60);
  assert.ok(r.embers[0].held, 'it waits for you');
  assert.ok(R.launch(r)); assert.equal(r.state, 'play');
  const e = r.embers[0]; assert.ok(e.vy < 0); assert.ok(Math.abs(Math.hypot(e.vx, e.vy) - EMBER.speed0) < 1e-6);
});

test('the same seed and inputs play the same night', () => {
  const a = R.newRun({ seed: 99, H: 640 }), b = R.newRun({ seed: 99, H: 640 });
  const ra = play(a, 'good', R.rng(3), 120), rb = play(b, 'good', R.rng(3), 120);
  assert.deepEqual(ra, rb);
});

test('the ember never runs flatter than the minimum angle, and never faster than the cap', () => {
  const r = run(); wallOf(r, { '0,0': 'p' });
  fire(r, 100, 400, 500, -2);
  steps(r, 2000);
  for (const e of r.embers) {
    const s = Math.hypot(e.vx, e.vy);
    assert.ok(Math.abs(e.vy) >= s * Math.sin(EMBER.minAngle) - 1e-6);
    assert.ok(s <= EMBER.cap + 1e-6);
  }
  r.rally = 9999; r.speed = 9999; assert.equal(R.speedOf(r), EMBER.cap);
});

test('off the board: the middle sends it straight up, the edges send it out at an angle', () => {
  const r = run(); wallOf(r, { '0,0': 'k' });
  const B = r.board;
  fire(r, B.x, B.y - 20, 0, 300); steps(r, 10);
  assert.ok(evs(r, 'board').length); assert.ok(Math.abs(r.embers[0].vx) < 1); assert.ok(r.embers[0].vy < 0);
  r.events.length = 0;
  fire(r, B.x + B.w / 2, B.y - 20, 0, 300); steps(r, 10);
  const e = r.embers[0], a = Math.atan2(e.vx, -e.vy);
  assert.ok(a > 0.8 && a <= EMBER.maxBounce + 1e-6, `angle ${a}`);
});

test('a paper crate breaks in one hit, twine in two, a pot in three; iron shrugs the ember off', () => {
  const r = run(); wallOf(r, { '5,4': 'p', '5,0': 'd', '5,8': 'k', '2,4': 'p' });
  const hitFromBelow = (c) => { const b = r.grid[5][c]; fire(r, b.x + b.w / 2, b.y + b.h + 30, 0, -300); for (let i = 0; i < 40 && !r.events.some((e) => e.type === 'hit' || e.type === 'break' || e.type === 'clank'); i++) R.step(r); const out = r.events.slice(); r.events.length = 0; return out; };
  assert.ok(hitFromBelow(4).some((e) => e.type === 'break' && e.k === 'p'));
  assert.ok(hitFromBelow(0).some((e) => e.type === 'hit')); assert.ok(hitFromBelow(0).some((e) => e.type === 'break' && e.k === 'd'));
  hitFromBelow(8); hitFromBelow(8); assert.ok(hitFromBelow(8).some((e) => e.type === 'break' && e.k === 'k'));
  r.grid[5][4] = { ...r.grid[2][4], row: 5, y: R.cellY(5), k: '#', hp: 1, max: 1 };
  assert.ok(hitFromBelow(4).some((e) => e.type === 'clank')); assert.ok(r.grid[5][4], 'the iron is still there');
});

test('a fuse crate blasts its neighbours, chains into other fuses, and breaks iron', () => {
  const r = run(); wallOf(r, { '3,1': 'f', '3,2': 'f', '3,3': 'f', '2,3': '#', '4,1': 'd', '3,5': 'p', '0,8': 'p' });
  const b = r.grid[3][3];
  fire(r, b.x + b.w / 2, b.y + b.h + 20, 0, -300);
  steps(r, Math.ceil((FUSE_DELAY * 3 + 0.3) / (1 / 120)));
  assert.equal(r.grid[3][2], null); assert.equal(r.grid[3][1], null, 'the chain ran along the fuses');
  assert.equal(r.grid[2][3], null, 'iron beside a fuse is blasted');
  assert.equal(r.grid[4][1].hp, 1, 'a twine crate beside the first fuse took one hit');
  assert.ok(r.grid[3][5], 'a crate two away is untouched');
  assert.equal(r.stats.bestChain, 3); assert.equal(r.stats.iron, 1);
  // Star Fuse reaches the corners too
  const s = run({ charms: { star: 1 } }); wallOf(s, { '3,3': 'f', '2,2': 'p', '4,4': 'p', '0,8': 'p' });
  const f = s.grid[3][3]; fire(s, f.x + f.w / 2, f.y + f.h + 20, 0, -300); steps(s, 80);
  assert.equal(s.grid[2][2], null); assert.equal(s.grid[4][4], null);
});

test('heat: each break heats the ember, the board cools it, Hot doubles and Blaze trebles and pierces', () => {
  const r = run(); wallOf(r, Object.fromEntries(Array.from({ length: 9 }, (_, c) => [`6,${c}`, 'p'])));
  assert.equal(R.mult(r), 1);
  r.heat = HEAT.hot; assert.equal(heatLevel(r.heat), 1); assert.equal(R.mult(r), 2);
  r.heat = HEAT.blaze; assert.equal(R.mult(r), 3);
  // blazing straight up a column of one-hit crates: it burns through without turning back
  const r2 = run(); wallOf(r2, { '6,4': 'p', '5,4': 'p', '4,4': 'p', '0,0': 'k' }); r2.heat = HEAT.blaze + 3;
  const b = r2.grid[6][4]; fire(r2, b.x + b.w / 2, b.y + b.h + 10, 0, -400); steps(r2, 40);
  assert.equal(r2.grid[4][4], null); assert.ok(r2.embers[0].vy < 0, 'still climbing');
  // the board keeps half the heat (more with Warm Hands)
  const r3 = run(); wallOf(r3, { '0,0': 'p' }); r3.heat = 10; fire(r3, r3.board.x, r3.board.y - 20, 0, 300); steps(r3, 10);
  assert.equal(r3.heat, 10 * HEAT.keep);
  const r4 = run({ charms: { hands: 1 } }); wallOf(r4, { '0,0': 'p' }); r4.heat = 10; fire(r4, r4.board.x, r4.board.y - 20, 0, 300); steps(r4, 10);
  assert.equal(r4.heat, 10 * HEAT.keepHands);
});

test('gifts fall from gift crates, are caught on the board and do their thing', () => {
  const r = run(); wallOf(r, { '5,4': 'g', '0,0': 'p' });
  const b = r.grid[5][4]; fire(r, b.x + b.w / 2, b.y + b.h + 20, 0, -300); steps(r, 10);
  assert.equal(r.gifts.length, 1);
  r.board.tx = r.gifts[0].x; r.embers[0].y = 200; r.embers[0].vy = -100;
  for (let i = 0; i < 600 && r.gifts.length; i++) R.step(r);
  assert.equal(r.stats.gifts, 1);
  const t = run(); wallOf(t, { '0,0': 'p' }); fire(t, 100, 300, 100, -200);
  R.applyGift(t, 'twin'); assert.equal(t.embers.length, 3);
  for (let i = 0; i < 5; i++) R.applyGift(t, 'twin'); assert.equal(t.embers.length, EMBER.maxEmbers);
  R.applyGift(t, 'wide'); steps(t, 120); assert.ok(t.board.w > BOARD.w + 20);
  t.lives = MAX_LIVES; R.applyGift(t, 'life'); assert.equal(t.lives, MAX_LIVES);
});

test('a sticky board holds the ember until you let go (or it gets tired)', () => {
  const r = run(); wallOf(r, { '0,0': 'p' }); R.applyGift(r, 'catch');
  fire(r, r.board.x + 10, r.board.y - 20, 0, 300); steps(r, 10);
  assert.ok(r.embers[0].held); assert.ok(evs(r, 'stick').length);
  steps(r, Math.ceil(BOARD.catchHold * 120) + 2);
  assert.ok(!r.embers[0].held, 'released on its own'); assert.ok(r.embers[0].vy < 0);
});

test('losing every ember costs a life and serves again; the last one ends the night', () => {
  const r = run(); wallOf(r, { '0,0': 'p' });
  fire(r, 50, r.H - 10, 0, 300); steps(r, 30);
  assert.equal(r.lives, LIVES - 1); assert.equal(r.state, 'serve'); assert.ok(r.embers[0].held);
  r.lives = 1; fire(r, 50, r.H - 10, 0, 300); steps(r, 30);
  assert.ok(r.over); assert.equal(r.won, false); assert.ok(evs(r, 'end').length);
  // a Safety Net catches one ember a wall
  const n = run({ charms: { net: 1 } }); wallOf(n, { '0,0': 'p' });
  fire(n, 50, n.H - 10, 0, 300); steps(n, 30);
  assert.equal(n.lives, LIVES); assert.ok(n.netUsed);
});

test('the last few crates light a wick; when it burns down they go up on their own', () => {
  const r = run(); wallOf(r, { '0,0': 'p', '0,8': 'p', '3,4': '#' });
  fire(r, 180, 400, 0, -1); r.embers[0].vy = -0.0001; r.embers[0].x = 180; r.embers[0].y = 450;
  r.embers[0].vy = 0; r.embers[0].vx = 0;
  steps(r, 10); assert.ok(evs(r, 'wick').length); assert.ok(r.wick > 0);
  steps(r, Math.ceil(LAST.t * 120) + 5);
  assert.equal(r.state, 'clear', 'cleared; iron need not go');
});

test('clearing a wall pays a bonus (more if flawless), and every second wall opens the stall', () => {
  const r = run(); wallOf(r, { '4,4': 'p' });
  const b = r.grid[4][4], before = r.score; fire(r, b.x + b.w / 2, b.y + b.h + 20, 0, -300); steps(r, 10);
  const e = evs(r, 'clear')[0];
  assert.ok(e && e.flawless); assert.equal(e.stall, false); assert.ok(r.score > before + 500);
  R.nextWall(r); assert.equal(r.wall, 1); assert.equal(r.state, 'serve');
  assert.equal(R.stallAfter(1), true); assert.equal(R.stallAfter(2), false);
  const offer = R.charmsOffered(r, Object.fromEntries(CHARMS.map((c) => [c.id, !c.feat])));
  assert.equal(offer.length, 3); assert.equal(new Set(offer).size, 3);
  assert.ok(offer.every((id) => !CHARMS.find((c) => c.id === id).feat), 'locked charms are not offered');
  assert.ok(R.pickCharm(r, 'spare')); assert.equal(r.lives, LIVES + 1);
  assert.ok(R.pickCharm(r, 'star')); assert.equal(R.pickCharm(r, 'star'), false, 'one Star Fuse at most');
});

test('the night ends after the twentieth wall; the Encore night mirrors the walls', () => {
  const r = run({ wall: 19 }); wallOf(r, { '4,4': 'p' });
  const b = r.grid[4][4]; fire(r, b.x + b.w / 2, b.y + b.h + 20, 0, -300); steps(r, 10);
  assert.ok(evs(r, 'clear')[0].last); R.nextWall(r);
  assert.ok(r.over && r.won); assert.ok(r.feats.night);
  const enc = R.newRun({ seed: 1, encore: true });
  assert.equal(enc.wall, 20); assert.equal(enc.end, 40);
  assert.equal(R.layout(21)[0], WALLS[1].rows[0].split('').reverse().join('').split('').map((ch, c) => (ch === 'p' && c % 3 === 0 ? 'd' : ch)).join(''));
  assert.ok(enc.speed > R.newRun({ seed: 1 }).speed);
});

test('bots: a good one clears the first town, a sloppy one rarely does; no wall leaves an ember stranded', () => {
  let good = 0, sloppy = 0;
  for (let i = 0; i < 3; i++) {
    const g = play(R.newRun({ seed: 11 + i, H: 640 }), 'good', R.rng(i + 1), 500); if (g.wall >= 5) good++;
    assert.equal(g.stuck, undefined);
    const s = play(R.newRun({ seed: 11 + i, H: 640 }), 'sloppy', R.rng(i + 1), 500); if (s.wall >= 5) sloppy++;
  }
  assert.ok(good >= 2, `good cleared the harbour ${good}/3`); assert.ok(sloppy <= 1, `sloppy cleared the harbour ${sloppy}/3`);
});

test('landingX folds the path off the side rails', () => {
  const r = run(); const e = { x: 180, y: r.board.y - EMBER.r - 100, vx: 100, vy: 100 };
  assert.equal(Math.round(landingX(r, e)), 280);
  e.vx = 400; const lx = landingX(r, e); assert.ok(lx >= FRAME && lx <= W - FRAME);
});

test('the save is validated, keeps a night in progress, and feats unlock charms', () => {
  const s = sanitize({ best: 'x', furthest: 99, night: { wall: 999, lives: 9, charms: { long: 7, bogus: 1 }, seed: 5 }, feats: { lane: 1, hack: 1 }, music: 3 });
  assert.equal(s.best, 0); assert.equal(s.furthest, 40); assert.equal(s.music, 1);
  assert.equal(s.night.wall, 19); assert.equal(s.night.lives, MAX_LIVES); assert.equal(s.night.charms.long, 2); assert.ok(!('bogus' in s.night.charms));
  assert.deepEqual(Object.keys(s.feats), ['lane']);
  assert.equal(sanitize(null, '1').muted, true);
  const u = unlocked(s); assert.ok(u.heavy); assert.ok(!u.net); assert.ok(!u.magnet);
  s.gifts = GIFT_FEAT; assert.ok(unlocked(s).magnet);
  const r = R.newRun({ seed: 5 }); r.score = 1234; r.wall = 6; keepNight(s, r); assert.equal(s.night.score, 1234); assert.equal(s.night.wall, 6);
  r.feats.flawless = true; r.stats.bricks = 50; r.over = true;
  const news = record(s, r);
  assert.ok(news.best); assert.deepEqual(news.charms, ['net']); assert.equal(s.night, null); assert.equal(s.best, 1234);
});

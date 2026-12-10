// Chomp Alley's rules (games/chomp-alley/js/alley.js): the mazes, movement,
// crumbs and the munch chain, bins, sight, the pocket items, the gate, the
// magpie, and bots that play whole nights (careful gets further than sloppy).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../games/chomp-alley/js/alley.js';
import { BLOCKS, HUNTERS, ITEMS, KEEPSAKES, COATS, RANKS, HINTS, TUNE, STEP, COLS, ROWS, CHASE_CAP } from '../games/chomp-alley/js/data.js';
import { play } from './chomp-alley-bot.mjs';

const run = (n, sec, fn) => { for (let i = 0; i < sec / STEP; i++) { if (fn && fn()) return true; R.step(n); } return false; };
const toPlay = (n) => run(n, 3, () => n.phase === 'play');
// a night with no hunters, for movement checks
function empty(bi = 0) { const n = R.newNight({ seed: 3, start: bi }); n.hunters = []; toPlay(n); n.events.length = 0; return n; }

test('the mazes are sound', () => {
  assert.equal(BLOCKS.length, 5);
  assert.equal(new Set(BLOCKS.map((b) => b.id)).size, 5);
  for (const b of BLOCKS) {
    assert.equal(b.map.length, ROWS, b.id);
    const open = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < COLS && b.map[r][c] !== '#';
    let tiles = 0, first = null;
    const pipes = {};
    for (let r = 0; r < ROWS; r++) {
      assert.equal(b.map[r].length, COLS, `${b.id} row ${r}`);
      assert.match(b.map[r], /^[#.oBabG]+$/, `${b.id} row ${r}`);
      for (let c = 0; c < COLS; c++) {
        if (!open(r, c)) continue;
        tiles++; first = first || [r, c];
        const ch = b.map[r][c], k = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dr, dc]) => open(r + dr, c + dc)).length;
        if (ch === 'a' || ch === 'b') pipes[ch] = [r, c];
        if (ch === 'B') assert.equal(k, 1, `${b.id}: a bin is a nook (${r},${c})`);
        else if (!'Gab'.includes(ch)) assert.ok(k >= 2, `${b.id}: no dead end at ${r},${c}`);
      }
    }
    assert.equal(b.map.join('').split('G').length - 1, 1, `${b.id}: one gate`);
    assert.ok(pipes.a && pipes.b, `${b.id}: a pipe pair`);
    // all connected, pipes included
    const seen = new Set([first.join()]), q = [first];
    while (q.length) {
      const [r, c] = q.shift(), nx = [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]].filter(([a, d]) => open(a, d));
      if (b.map[r][c] === 'a') nx.push(pipes.b); if (b.map[r][c] === 'b') nx.push(pipes.a);
      for (const p of nx) if (!seen.has(p.join())) { seen.add(p.join()); q.push(p); }
    }
    assert.equal(seen.size, tiles, `${b.id}: connected`);
    const lane = ([r, c]) => open(r, c) && !'BGab'.includes(b.map[r][c]);
    assert.ok(lane(b.start), `${b.id}: start`);
    assert.ok(lane(b.keepsake), `${b.id}: keepsake`);
    for (const it of b.items) assert.ok(lane(it), `${b.id}: item spot`);
    for (const [kind, r, c] of b.hunters) { assert.ok(HUNTERS[kind]); if (kind !== 'magpie') assert.ok(lane([r, c]), `${b.id}: ${kind} post`); }
    for (const k of b.kinds) assert.ok(ITEMS[k]);
    assert.ok(KEEPSAKES.some((k) => k.block === b.id));
  }
  assert.equal(COATS.length, RANKS.length);
  for (const k of ['swipe', 'seen', 'bin', 'item', 'stun', 'dog', 'warden', 'cat', 'magpie', 'gate', 'pipe', 'keepsake']) assert.ok(HINTS[k], k);
});

test('chasers never outrun Nib', () => {
  // chase speed is capped at pSpeed * CHASE_CAP whatever the heat
  assert.ok(CHASE_CAP < 1);
  for (const [kind, h] of Object.entries(HUNTERS)) if (h.speed) assert.ok(h.speed.chase < TUNE.pSpeed, kind);
});

test('the same seed and play give the same night', () => {
  const a = play(11, 'decent', 0, 2, 120), b = play(11, 'decent', 0, 2, 120);
  assert.equal(a.score, b.score); assert.equal(a.time, b.time); assert.deepEqual(a.stats, b.stats);
});

test('Nib moves, remembers a turn, reverses at once, and stops at walls', () => {
  const n = empty();
  const [sr, sc] = BLOCKS[0].start;
  R.setWant(n, 3); run(n, 0.5);
  assert.ok(n.p.c < sc, 'moved left');
  R.setWant(n, 1); R.step(n);
  assert.equal(n.p.dir, 1, 'reversed straight away');
  // a turn asked for early is taken at the next opening
  const m = empty(); R.setWant(m, 3); run(m, 0.05); R.setWant(m, 0);
  run(m, 1, () => m.p.dir === 0);
  assert.equal(m.p.dir, 0, 'turned up at the next junction');
  // and he stops against a wall
  run(m, 3);
  assert.equal(m.p.moving, false);
  assert.equal(R.tileAt(m.m, m.p.r + R.DR[m.p.dir], m.p.c + R.DC[m.p.dir]) === '#' || !R.canGo(m, m.p.r, m.p.c, m.p.dir, 'p'), true);
});

test('crumbs score, and the munch chain doubles them', () => {
  const n = empty();
  const left = n.left;
  R.setWant(n, 1); run(n, 1.5);
  assert.ok(n.left < left);
  const crumbs = n.events.filter((e) => e.type === 'crumb');
  assert.ok(crumbs.length >= 5);
  assert.ok(crumbs.at(-1).chain > 1, 'a chain while munching along');
  // chain thresholds
  n.chain = TUNE.chainX2 - 1; n.chainT = 0;
  const k = n.crumbs.findIndex((v) => v === 1); const r = Math.floor(k / COLS), c = k % COLS;
  n.p.r = r; n.p.c = c - 1; n.p.dir = 1; n.p.t = 0.99; n.p.moving = true; n.events.length = 0; n.chainT = 0;
  const s0 = n.score; R.step(n);
  const e = n.events.find((x) => x.type === 'crumb');
  if (e) { assert.equal(e.mult, 2); assert.equal(n.score - s0, TUNE.crumb * 2); }
});

test('a bin hides Nib from every eye, then stinks him out', () => {
  const n = R.newNight({ seed: 5 }); toPlay(n);
  const [br, bc] = R.parseBlock(BLOCKS[0]).bins[0];
  // walk him into the bin
  n.p.r = br; n.p.c = bc + 1; n.p.dir = 3; n.p.moving = true; n.p.t = 0.98; n.events.length = 0;
  const dog = n.hunters.find((h) => h.kind === 'dog');
  R.step(n);
  assert.ok(n.p.hidden, 'hidden');
  dog.r = br; dog.c = bc + 2; dog.t = 0;
  assert.equal(R.canSee(n, dog), false, 'not seen in a bin');
  assert.equal(R.open(n, br, bc, 'h'), false, 'hunters cannot get in');
  run(n, TUNE.hideMax + 0.2, () => !n.p.hidden);
  assert.equal(n.p.hidden, false, 'out he pops');
  assert.ok(n.events.some((e) => e.type === 'unhide' && e.pew));
  assert.equal(R.open(n, br, bc, 'p'), false, 'and the lid stays off a while');
});

test('the warden sees only along his lantern; the dog sees all round', () => {
  const n = R.newNight({ seed: 5 }); toPlay(n);
  const w = n.hunters.find((h) => h.kind === 'warden'), d = n.hunters.find((h) => h.kind === 'dog');
  // row 12 of Fish Row is one long lane
  n.p.r = 12; n.p.c = 5; n.p.t = 0; n.p.moving = false;
  for (const h of [w, d]) { h.r = 12; h.c = 10; h.t = 0; }
  w.dir = 1; assert.equal(R.canSee(n, w), false, 'back turned');
  w.dir = 3; assert.equal(R.canSee(n, w), true, 'in the light');
  d.dir = 1; assert.equal(R.canSee(n, d), true);
  n.p.r = 10; assert.equal(R.canSee(n, d), false, 'round a corner');
});

test('a banger dazes nearby hunters, and bumping one pinches its hat', () => {
  const n = R.newNight({ seed: 5 }); toPlay(n);
  const d = n.hunters.find((h) => h.kind === 'dog');
  n.p.r = 12; n.p.c = 5; n.p.t = 0; n.p.moving = false;
  d.r = 12; d.c = 7; d.t = 0; d.state = 'rest'; d.stateT = 9;
  for (const h of n.hunters) if (h !== d) h.state = 'home';
  n.pocket = 'banger'; assert.ok(R.useItem(n));
  run(n, TUNE.bangFuse + 0.05, () => d.state === 'stunned');
  assert.equal(d.state, 'stunned');
  const s0 = n.score;
  R.setWant(n, 1); run(n, 1, () => d.state === 'home');
  assert.equal(d.state, 'home'); assert.ok(d.hatless);
  assert.equal(n.score - s0 >= TUNE.pinch[0], true);
  assert.equal(n.phase, 'play', 'not caught');
});

test('a corner feast makes Nib bold: the hunters run, and a bump pinches a hat', () => {
  const n = R.newNight({ seed: 5 }); toPlay(n);
  const d = n.hunters.find((h) => h.kind === 'dog'), w = n.hunters.find((h) => h.kind === 'warden');
  for (const h of [d, w]) { h.state = 'patrol'; h.stateT = 0; }
  // walk Nib onto the corner feast at (1, 1) in Fish Row
  assert.equal(n.crumbs[1 * COLS + 1], 2);
  n.p.r = 1; n.p.c = 2; n.p.dir = 3; n.p.moving = true; n.p.t = 0.98; n.events.length = 0;
  R.step(n);
  assert.ok(n.boldT > 0, 'bold');
  assert.ok(n.events.some((e) => e.type === 'feast'));
  assert.equal(d.state, 'scared'); assert.equal(w.state, 'scared');
  assert.equal(R.isHarmful(d), false);
  // a scared hunter runs away from Nib
  d.r = 12; d.c = 6; d.t = 0; d.moving = false; d.dir = 1;
  n.p.r = 12; n.p.c = 4; n.p.t = 0; n.p.moving = false; n.p.want = null;
  run(n, 0.3);
  { const q = R.pos(d); assert.ok(Math.abs(q.x - 4) + Math.abs(q.y - 12) > 2, 'ran further off'); }
  // a bump pinches the hat and sends it home
  const s0 = n.score; n.invulnT = 0;
  d.r = n.p.r; d.c = n.p.c; d.t = 0; d.moving = false;
  R.step(n);
  assert.equal(d.state, 'home'); assert.ok(d.hatless); assert.ok(n.score - s0 >= TUNE.pinch[0]);
  assert.equal(n.phase, 'play');
  // the feast runs out and they are hunters again
  run(n, R.boldTime(n) + 0.2, () => n.boldT <= 0);
  assert.equal(n.boldT <= 0, true);
  assert.ok(n.events.some((e) => e.type === 'feastEnd'));
  assert.ok(!n.hunters.some((h) => h.state === 'scared'));
  // and it never lasts less than feastMin, however hot the Encore
  n.heat = 1.3; assert.ok(R.boldTime(n) >= TUNE.feastMin);
});

test('the gate opens when the crumbs are gone, and leads to the next block', () => {
  const n = empty();
  for (let k = 0; k < n.crumbs.length; k++) if (n.crumbs[k]) { n.crumbs[k] = 0; n.left--; }
  // eat one last crumb
  n.crumbs[n.p.r * COLS + n.p.c - 1] = 1; n.left = 1;
  R.setWant(n, 3); run(n, 0.5, () => n.gateOpen);
  assert.ok(n.gateOpen);
  const [gr, gc] = n.m.gate;
  n.p.r = gr + 1; n.p.c = gc; n.p.dir = 0; n.p.t = 0.98; n.p.moving = true;
  const lives = n.lives; R.step(n);
  assert.equal(n.phase, 'clear');
  assert.equal(n.lives, Math.min(TUNE.maxLives, lives + 1));
  run(n, TUNE.clearT + 0.1);
  assert.equal(n.bi, 1); assert.equal(R.blockDef(n).id, 'bakery');
});

test('the magpie marks a spot ahead and dives onto it', () => {
  const n = R.newNight({ seed: 9, start: 2 }); toPlay(n);
  n.hunters = n.hunters.filter((h) => h.kind === 'magpie');
  const m = n.hunters[0]; m.stateT = 0; n.invulnT = 0;
  n.p.moving = false; n.p.want = null;
  run(n, 0.1);
  assert.equal(m.state, 'mark');
  // standing still under the mark: caught
  m.tx = n.p.c; m.ty = n.p.r;
  run(n, 2, () => n.phase !== 'play');
  assert.equal(n.phase, 'caught');
  assert.ok(n.events.some((e) => e.type === 'caught' && e.kind === 'magpie'));
});

test('careful bots get further than sloppy ones', () => {
  const avg = (sk) => { let s = 0; for (let i = 1; i <= 4; i++) s += play(i * 101, sk, 0, 5, 400).blocks; return s / 4; };
  const careful = avg('careful'), sloppy = avg('sloppy');
  assert.ok(careful >= 1, `careful clears blocks (${careful})`);
  assert.ok(careful > sloppy, `careful ${careful} > sloppy ${sloppy}`);
});

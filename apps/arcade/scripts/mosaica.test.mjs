import test from 'node:test';
import assert from 'node:assert/strict';
import { newFiring, drop, rotate, mend, canMend, mendable, moves, landing, turns, shapeOf, setGlaze, ashEvery, quench } from '../games/mosaica/js/rules.js';
import { COLS, ROWS, SHAPES, POOLS, GLAZES, KILNS, KILN, ROOMS, COURT_ROWS, GOLD, HEAT, ASH_EVERY, LINES, SET_PTS, roomAt, roomsDone, kilnsOpen, ringOrder } from '../games/mosaica/js/data.js';
import { sanitize, layRows } from '../games/mosaica/js/save.js';
import { playFiring } from './mosaica-bot.mjs';

const row = (s) => s.split('').map((c) => (c === '.' ? '' : c));
const board = (lines) => { const b = Array.from({ length: ROWS }, () => new Array(COLS).fill('')); lines.forEach((l, i) => { b[ROWS - lines.length + i] = row(l); }); return b; };
const piece = (id, glaze = 'r', rot = 0) => ({ id, glaze, rot });

test('the same seed plays the same firing', () => {
  const a = playFiring(5, 'good'), b = playFiring(5, 'good');
  assert.equal(a.score, b.score); assert.deepEqual(a.fired, b.fired);
});

test('shapes have their distinct turns', () => {
  assert.equal(turns('o4').length, 1); assert.equal(turns('i4').length, 2); assert.equal(turns('s4').length, 2);
  assert.equal(turns('t4').length, 4); assert.equal(turns('l3').length, 4); assert.equal(turns('d2').length, 2);
  for (const id of Object.keys(SHAPES)) for (const t of turns(id)) assert.equal(t.cells.length, SHAPES[id].length);
  for (const k of KILNS) for (const id of POOLS[k.pool]) assert.ok(SHAPES[id], id);
  for (const k of KILNS) for (const g of k.glazes) assert.ok(GLAZES[g], g);
});

test('a piece drops straight down and rests on the stack', () => {
  const F = newFiring({ seed: 1 });
  F.board = board(['..r.....']);
  const flat = turns('i3')[0];
  assert.equal(landing(F.board, flat, 0), ROWS - 2, 'it stops on the tile in column 2');
  assert.equal(landing(F.board, flat, 3), ROWS - 1);
  assert.equal(landing(F.board, flat, 6), -1, 'off the side');
  F.tray[0] = piece('i3', 'o', 0);
  const ev = drop(F, 0, 0);
  assert.equal(ev[0].type, 'land');
  assert.deepEqual(F.board[ROWS - 2].slice(0, 3), ['o', 'o', 'o']);
  assert.ok(F.tray[0], 'the slot is dealt a new piece');
});

test('a piece that would stick out of the top is refused', () => {
  const F = newFiring({ seed: 1 });
  for (let r = 1; r < ROWS; r++) F.board[r][0] = 'k';
  F.tray[0] = piece('i4', 'r', 1); // upright
  assert.equal(drop(F, 0, 0), null);
  assert.ok(moves(F).length > 0);
});

test('a full row fires, scores and drops the rows above', () => {
  const F = newFiring({ seed: 1 });
  F.board = board(['r.......', 'rrrr.ooo']);
  F.tray[0] = piece('d2', 'c', 1); // upright
  const ev = drop(F, 0, 4);
  const fire = ev.find((e) => e.type === 'fire');
  assert.ok(fire); assert.deepEqual(fire.rows, [ROWS - 1]); assert.deepEqual(fire.strings, ['rrrrcooo']);
  assert.equal(fire.pts, LINES[1]);
  assert.deepEqual(F.board[ROWS - 1], row('r...c...'), 'what was above has dropped');
  assert.equal(F.rows, 1); assert.deepEqual(F.fired, ['rrrrcooo']); assert.equal(F.streak, 1);
});

test('two rows at once score more, and a Set scores extra', () => {
  const F = newFiring({ seed: 1 });
  F.board = board(['rrrrrrr.', 'ooooooo.']);
  F.tray[0] = piece('d2', 'c', 1);
  const fire = drop(F, 0, 7).find((e) => e.type === 'fire');
  assert.equal(fire.rows.length, 2); assert.deepEqual(fire.sets, ['r', 'o']);
  assert.equal(fire.pts, LINES[2] + 2 * SET_PTS);
  assert.equal(setGlaze(row('rrrrrcoo')), null); assert.equal(setGlaze(row('rrrrrrco')), 'r');
  assert.equal(setGlaze(row('kkkkkkkr')), null, 'ash is no glaze');
});

test('a streak builds with each drop that fires, and breaks on one that does not', () => {
  const F = newFiring({ seed: 1 });
  F.board = board(['rrrrrrr.']); F.tray[0] = piece('d2', 'c', 0);
  F.tray[0] = piece('i3', 'c', 1); // upright, column 7: fires the bottom row
  drop(F, 0, 7); assert.equal(F.streak, 1);
  F.board = board(['rrrrrrr.']); F.tray[1] = piece('d2', 'c', 1);
  const f2 = drop(F, 1, 7).find((e) => e.type === 'fire');
  assert.equal(F.streak, 2); assert.ok(f2.pts > LINES[1]);
  F.tray[2] = piece('d2', 'c', 0); drop(F, 2, 0); assert.equal(F.streak, 0);
});

test('heat rises with rows fired and multiplies points', () => {
  const F = newFiring({ seed: 1 });
  F.rows = KILN.terracotta.heatEvery - 1;
  F.board = board(['rrrrrrr.']); F.tray[0] = piece('d2', 'c', 1);
  const ev = drop(F, 0, 7);
  assert.ok(ev.some((e) => e.type === 'heat' && e.heat === 1)); assert.equal(F.heat, 1);
  F.board = board(['rrrroo.o']); F.tray[0] = piece('d2', 'c', 1); F.streak = 0;
  const fire = drop(F, 0, 6).find((e) => e.type === 'fire');
  assert.equal(fire.pts, Math.round(LINES[1] * HEAT[1].mult));
});

test('ash starts at its kiln’s heat, then rises on a count, pushing the stack up', () => {
  const F = newFiring({ seed: 3 });
  assert.equal(F.ashOn, false, 'Terracotta has no ash at first');
  const E = newFiring({ seed: 3, kiln: 'ember' });
  assert.equal(E.ashOn, true); assert.equal(E.ashIn, ASH_EVERY[0]);
  E.board = board(['c.......']); E.ashIn = 1; E.tray[0] = piece('d2', 'o', 0);
  const ev = drop(E, 0, 5), ash = ev.find((e) => e.type === 'ash');
  assert.ok(ash); assert.equal(ash.gaps.length, 1);
  assert.equal(E.board[ROWS - 1].filter((c) => c === 'k').length, COLS - 1);
  assert.equal(E.board[ROWS - 2][0], 'c', 'the stack moved up a row');
  assert.equal(E.ashIn, ashEvery(E));
});

test('ash keeps building past Blaze, never below two drops', () => {
  const F = newFiring({ seed: 1 });
  F.heat = HEAT.length - 1;
  F.rows = F.K.heatEvery * 4; assert.equal(ashEvery(F), ASH_EVERY[4]);
  F.rows = F.K.heatEvery * 7; assert.equal(ashEvery(F), ASH_EVERY[4] - 3);
  F.rows = F.K.heatEvery * 40; assert.equal(ashEvery(F), 2);
});

test('ash pushing a tile out of the top ends the firing', () => {
  const F = newFiring({ seed: 1, kiln: 'ember' });
  F.board[0][3] = 'r'; for (let r = 1; r < ROWS; r++) F.board[r][3] = 'r';
  F.ashIn = 1; F.tray[0] = piece('d2', 'o', 0);
  const ev = drop(F, 0, 0);
  assert.ok(ev.some((e) => e.type === 'ash' && e.spilled));
  assert.equal(F.over, true); assert.equal(F.why, 'overflow');
});

test('a gold seam fills a row’s gaps with gold and fires it', () => {
  const F = newFiring({ seed: 1 });
  F.board = board(['r.rr.rr.']);
  assert.equal(F.gold, GOLD.start);
  assert.equal(canMend(F, ROWS - 1), true);
  assert.equal(canMend(F, ROWS - 2), false, 'an empty row');
  const ev = mend(F, ROWS - 1);
  assert.equal(ev[0].type, 'mend'); assert.deepEqual(ev[0].gaps, [1, 4, 7]);
  const fire = ev.find((e) => e.type === 'fire');
  assert.deepEqual(fire.strings, ['rgrrgrrg']); assert.equal(fire.gold, 3);
  assert.equal(F.gold, GOLD.start - 1); assert.equal(mend(F, ROWS - 1), null, 'no gold left');
  F.gold = 1; F.board = board(['r....rrr']);
  assert.equal(canMend(F, ROWS - 1), false, 'too many gaps');
});

test('fired rows earn gold flakes, up to the most you can hold', () => {
  const F = newFiring({ seed: 1 });
  F.gold = 0; F.flakes = GOLD.flakes - 1;
  F.board = board(['rrrrrrr.']); F.tray[0] = piece('d2', 'c', 1);
  const ev = drop(F, 0, 7);
  assert.ok(ev.some((e) => e.type === 'gold')); assert.equal(F.gold, 1);
  F.gold = GOLD.max; F.flakes = GOLD.flakes - 1; F.board = board(['rrrrrrr.']); F.tray[0] = piece('d2', 'c', 1);
  drop(F, 0, 7); assert.equal(F.gold, GOLD.max);
});

function nearlyFull(gold) {
  const F = newFiring({ seed: 1 });
  F.gold = gold;
  F.board[0] = row('r.r.r...'); F.board[1] = row('rrrrr.rr');
  for (let r = 2; r < ROWS; r++) F.board[r] = row('rrrrrrr.');
  F.tray = [piece('d2', 'o', 0), piece('i4', 'r', 0), piece('o4', 'r', 0)];
  F.bag = ['o4']; // the next piece dealt
  return F;
}
test('the firing ends when nothing fits and no gold seam can help', () => {
  const F = nearlyFull(0);
  const ev = drop(F, 0, 6);
  assert.deepEqual(F.board[0], row('r.r.r.oo'));
  assert.equal(moves(F).length, 0);
  assert.ok(ev.some((e) => e.type === 'end' && e.why === 'stuck')); assert.equal(F.why, 'stuck');
});
test('with a gold seam to mend a row, a stuck tray is not the end', () => {
  const F = nearlyFull(1);
  const ev = drop(F, 0, 6);
  assert.ok(ev.some((e) => e.type === 'stuck' && e.mend)); assert.equal(F.over, false);
  assert.ok(mendable(F).includes(0));
  mend(F, 0); assert.equal(F.over, false, 'mending frees room');
  assert.ok(moves(F).length > 0);
});

test('rotate turns a tray piece, and quench ends the firing', () => {
  const F = newFiring({ seed: 2 });
  F.tray[0] = piece('t4', 'r', 0);
  assert.equal(rotate(F, 0), true); assert.equal(F.tray[0].rot, 1);
  F.tray[1] = piece('o4', 'r', 0); assert.equal(rotate(F, 1), false);
  assert.equal(shapeOf(F.tray[0]).h, 3);
  quench(F); assert.equal(F.over, true); assert.equal(F.why, 'quench');
});

test('the Courtyard: rooms fill in order, ring by ring, and open kilns', () => {
  for (const r of ROOMS) assert.equal(r.rows * 8, r.w * r.h, r.id);
  for (const r of ROOMS) { const o = ringOrder(r.w, r.h); assert.equal(o.length, r.w * r.h); assert.equal(new Set(o.map((p) => p.join())).size, o.length); }
  assert.deepEqual(roomAt(0), { room: 0, at: 0 });
  assert.deepEqual(roomAt(ROOMS[0].rows), { room: 1, at: 0 });
  assert.equal(roomAt(COURT_ROWS), null);
  assert.deepEqual(kilnsOpen(0), ['terracotta']);
  assert.equal(roomsDone(ROOMS[0].rows), 1);
  assert.deepEqual(kilnsOpen(ROOMS[0].rows), ['terracotta', 'harbour']);
  assert.equal(kilnsOpen(COURT_ROWS).length, KILNS.length);
});

test('save: sanitize keeps good data, drops bad, and layRows reports new rooms', () => {
  const s = sanitize({ best: { terracotta: 500, nope: 4, harbour: -3 }, court: ['rrrrrrrr', 'bad!', 'rgrrgrrg', 42], kiln: 'moon', music: 3, hintsSeen: { drag: 1 } }, '1', '1200');
  assert.deepEqual(s.best, { terracotta: 1200 }, 'the old per-tab best carries over when higher');
  assert.deepEqual(s.court, ['rrrrrrrr', 'rgrrgrrg']);
  assert.equal(s.kiln, 'terracotta', 'a locked kiln falls back'); assert.equal(s.music, 1); assert.equal(s.muted, true);
  assert.deepEqual(sanitize(null).court, []);
  const t = sanitize(null);
  const res = layRows(t, Array(ROOMS[0].rows + 2).fill('rrrroooo'));
  assert.deepEqual(res.rooms, [0]); assert.deepEqual(res.opened, ['harbour']);
  assert.equal(t.court.length, ROOMS[0].rows + 2);
  const full = sanitize(null); layRows(full, Array(COURT_ROWS + 9).fill('rrrroooo'));
  assert.equal(full.court.length, COURT_ROWS, 'the Courtyard holds what fits'); assert.equal(full.extra, 9);
});

test('balance: a careful player goes far, a sloppy one does not', () => {
  const good = [], sloppy = [];
  for (let i = 1; i <= 6; i++) { good.push(playFiring(i * 31 + 7, 'good').rows); sloppy.push(playFiring(i * 31 + 7, 'sloppy').rows); }
  const med = (a) => a.slice().sort((x, y) => x - y)[3];
  assert.ok(med(good) >= 60, `good ${good}`);
  assert.ok(med(sloppy) <= 25, `sloppy ${sloppy}`);
  assert.ok(good.every((r) => r < 400), 'and nobody plays for ever');
});

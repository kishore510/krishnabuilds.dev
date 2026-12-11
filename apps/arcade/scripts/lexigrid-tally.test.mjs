// Lexigrid's everyone-today tally (src/lexigrid-tally.js).
// Run from apps/arcade: node --test scripts/lexigrid-tally.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/lexigrid-tally.js';
import { answerFor } from '../games/lexigrid/js/rules.js';

const noon = Date.UTC(2026, 11, 11, 12); // day 1076
const day = T.serverDay(noon), answer = answerFor(day);
const misses = ['arise', 'mount', 'lucky', 'fjord', 'swept', 'chimp', 'blank'].filter((w) => w !== answer);

test('the server day matches the game\'s day for that date', () => {
  assert.equal(day, 1076);
  assert.equal(T.serverDay(Date.UTC(2024, 0, 1)), 1);
});

test('a real finished sheet counts, with its number of tries', () => {
  assert.deepEqual(T.check({ day, g: [answer] }, noon), { ok: true, day, tries: 1 });
  assert.deepEqual(T.check({ day, g: [...misses.slice(0, 3), answer] }, noon), { ok: true, day, tries: 4 });
  assert.deepEqual(T.check({ day, g: misses.slice(0, 6) }, noon), { ok: true, day, tries: 0 });
  // a player a day ahead or behind (time zones) still counts
  assert.ok(T.check({ day: day + 1, g: [answerFor(day + 1)] }, noon).ok);
  assert.ok(T.check({ day: day - 1, g: [answerFor(day - 1)] }, noon).ok);
});

test('anything else is refused', () => {
  const no = (b) => assert.equal(T.check(b, noon).ok, false, JSON.stringify(b));
  no(null); no({}); no({ day, g: [] });
  no({ day: day + 2, g: [answerFor(day + 2)] });
  no({ day: day - 2, g: [answerFor(day - 2)] });
  no({ day: String(day), g: [answer] });
  no({ day, g: misses.slice(0, 3) }); // unfinished
  no({ day, g: [answer, misses[0]] }); // went on after the answer
  no({ day, g: [misses[0], misses[0], answer] }); // a repeat
  no({ day, g: ['zzzzz', answer] }); // not a word
  no({ day, g: ['ARISE', answer] });
  no({ day, g: [...misses.slice(0, 6), answer] }); // seven rows
});

test('the tally object counts real sheets, a few per IP a day, and keeps no IP', async () => {
  const store = new Map();
  const ctx = {
    storage: { get: async (k) => structuredClone(store.get(k)), put: async (k, v) => { store.set(k, structuredClone(v)); } },
    blockConcurrencyWhile: (f) => f(),
  };
  const obj = new T.LexigridTally(ctx, {});
  const ip = '198.51.100.23';
  const r1 = await obj.add({ day, g: [misses[0], answer] }, ip, noon);
  assert.equal(r1.counted, true);
  assert.deepEqual(r1.tally, { players: 1, dist: [0, 1, 0, 0, 0, 0], lost: 0 });
  await obj.add({ day, g: misses.slice(0, 6) }, '203.0.113.9', noon);
  for (let i = 1; i < T.PER_IP_PER_DAY; i++) assert.equal((await obj.add({ day, g: [answer] }, ip, noon)).counted, true);
  const over = await obj.add({ day, g: [answer] }, ip, noon);
  assert.equal(over.counted, false);
  assert.equal(over.tally.players, T.PER_IP_PER_DAY + 1);
  assert.equal((await obj.add({ day, g: ['zzzzz'] }, ip, noon)).error, 'sheet');
  assert.equal((await obj.read(day)).lost, 1);
  assert.ok(![...store.values()].some((v) => JSON.stringify(v).includes(ip)), 'the IP is never stored');
  // the next UTC day: a new salt, and the IP may send again
  const salt = obj.rec.salt;
  assert.equal((await obj.add({ day: day + 1, g: [answerFor(day + 1)] }, ip, noon + 864e5)).counted, true);
  assert.notEqual(obj.rec.salt, salt);
});

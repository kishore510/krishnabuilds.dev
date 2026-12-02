// Drumfront's call-and-response rules (games/drumfront/js/rhythm.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRhythm, hit, tick, candidates, judgeOffset } from '../games/drumfront/js/rhythm.js';
import { CMDS, CMD_ORDER, BEAT } from '../games/drumfront/js/data.js';

const ALL = { unlocked: CMD_ORDER, frenzyAt: 6 };
const types = (ev) => ev.map((e) => e.type);
function play(st, cmd, start, opts = ALL, jitter = 0) {
  let out = [];
  CMDS[cmd].seq.forEach((d, i) => { tick(st, start + i - 0.2); out = out.concat(hit(st, d, start + i + jitter, opts)); });
  return out;
}

test('every command is unique by its first two drums', () => {
  const firstTwo = CMD_ORDER.map((c) => CMDS[c].seq.slice(0, 2).join());
  assert.equal(new Set(firstTwo).size, CMD_ORDER.length);
  for (const c of CMD_ORDER) assert.deepEqual(candidates(CMDS[c].seq, CMD_ORDER), [c]);
});

test('timing windows', () => {
  assert.equal(judgeOffset(0), 2);
  assert.equal(judgeOffset(0.069), 2);
  assert.equal(judgeOffset(-0.1), 1);
  assert.equal(judgeOffset(0.2), 0);
});

test('four on-beat drums execute the command and the tribe answers next', () => {
  const st = createRhythm();
  const ev = play(st, 'march', 10);
  const ex = ev.find((e) => e.type === 'execute');
  assert.equal(ex.cmd, 'march');
  assert.equal(ex.respStart, 14);
  assert.equal(ex.quality, 4);
  assert.equal(st.mode, 'resp');
  assert.equal(st.combo, 1);
});

test('starting right after the chant chains the combo; waiting breaks it', () => {
  const st = createRhythm();
  play(st, 'march', 0);
  play(st, 'strike', 8);
  assert.equal(st.combo, 2);
  // next call due at beat 16: skip it
  tick(st, 16.5);
  assert.equal(st.combo, 0);
  assert.equal(st.mode, 'idle');
});

test('drumming during the chant breaks the combo but the command still runs', () => {
  const st = createRhythm();
  play(st, 'march', 0); play(st, 'march', 8);
  assert.equal(st.combo, 2);
  const ev = hit(st, 'dum', 13, ALL);
  assert.ok(types(ev).includes('comboLost'));
  assert.equal(st.combo, 0);
  assert.equal(st.mode, 'resp');
});

test('a slightly early first drum of the next command still counts', () => {
  const st = createRhythm();
  play(st, 'march', 0);
  const ev = hit(st, 'tak', 8 - 0.1 / BEAT, ALL);
  assert.equal(ev[0].text, 'GOOD');
  assert.equal(st.mode, 'call');
  assert.equal(st.hits.length, 1);
});

test('a missed beat mid-command fails it', () => {
  const st = createRhythm();
  hit(st, 'dum', 4, ALL); hit(st, 'tak', 5, ALL);
  const ev = tick(st, 6.5);
  assert.ok(types(ev).includes('huh'));
  assert.equal(st.mode, 'idle');
});

test('a wrong drum restarts as a new command, so RING braces at once', () => {
  const st = createRhythm();
  play(st, 'march', 0);
  hit(st, 'tak', 8, ALL);
  const ev = hit(st, 'ring', 9, ALL); // tak-ring is RALLY, still valid
  assert.ok(!types(ev).includes('huh'));
  const st2 = createRhythm();
  play(st2, 'march', 0);
  hit(st2, 'dum', 8, ALL);
  const ev2 = hit(st2, 'ring', 9, ALL); // dum-ring is nothing: start over with RING
  assert.ok(types(ev2).includes('brace'));
  assert.equal(st2.callStart, 9);
  assert.equal(st2.combo, 0);
});

test('GUARD braces on its first drum and stays braced through the next call', () => {
  const st = createRhythm();
  const ev = hit(st, 'ring', 0, ALL);
  assert.ok(types(ev).includes('brace'));
  play(st, 'guard', 0 + 0); // replays from beat 0: first hit restarts cleanly
  assert.equal(st.braced, true);
  const ev2 = play(st, 'march', 8);
  assert.ok(types(ev2).includes('unbrace'));
  assert.equal(st.braced, false);
});

test('locked commands are not recognised', () => {
  const st = createRhythm();
  const opts = { unlocked: ['march', 'strike'], frenzyAt: 6 };
  const ev = hit(st, 'ring', 0, opts);
  assert.ok(types(ev).includes('confused'));
  assert.equal(st.mode, 'idle');
});

test('FRENZY lights at the combo threshold, or after three near-perfect commands', () => {
  const st = createRhythm();
  for (let i = 0; i < 5; i++) play(st, 'march', i * 8, ALL, 0.1 / BEAT); // all GOOD, not PERFECT
  assert.equal(st.frenzy, false);
  play(st, 'march', 40, ALL, 0.1 / BEAT);
  assert.equal(st.frenzy, true);
  const st2 = createRhythm();
  for (let i = 0; i < 3; i++) play(st2, 'strike', i * 8);
  assert.equal(st2.frenzy, true);
});

test('DUM-DUM leaps at once, so RETREAT can dodge a hit landing mid-turn', () => {
  const st = createRhythm();
  hit(st, 'dum', 0, ALL);
  const ev = hit(st, 'dum', 1, ALL);
  const leap = ev.find((e) => e.type === 'leap');
  assert.ok(leap);
  assert.equal(leap.until, 4);
});

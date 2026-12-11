// Lexigrid's rules (games/lexigrid/js/rules.js), its words and its save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../games/lexigrid/js/rules.js';
import { ANSWERS, VALID } from '../games/lexigrid/js/words.js';
import { sanitize, migrate } from '../games/lexigrid/js/save.js';
import { FINISHES, WEEK } from '../games/lexigrid/js/data.js';

test('the answer list is frozen: same size, sorted, unique, all guessable', () => {
  // Changing ANSWERS reshuffles every future day. If this fails, put it back.
  assert.equal(ANSWERS.length, 892);
  assert.deepEqual([...ANSWERS].sort(), ANSWERS);
  assert.equal(new Set(ANSWERS).size, ANSWERS.length);
  for (const w of ANSWERS) { assert.match(w, /^[a-z]{5}$/); assert.ok(VALID.has(w), w); }
  assert.ok(VALID.size > 4500);
  for (const w of ['clvii', 'xviii', 'xxiii']) assert.ok(!VALID.has(w), `${w} is a Roman numeral`);
  for (const w of ['areas', 'acted', 'baked']) assert.ok(!ANSWERS.includes(w), `${w} is a plural or past tense`);
});

test('day numbers follow the local calendar from 1 January 2024', () => {
  assert.equal(R.dayNumber(new Date(2024, 0, 1)), 1);
  assert.equal(R.dayNumber(new Date(2024, 0, 1, 23, 59)), 1);
  assert.equal(R.dayNumber(new Date(2024, 0, 2, 0, 1)), 2);
  assert.equal(R.dayNumber(new Date(2026, 11, 11)), 1076);
  // every day of a year with two clock changes is one day long
  for (let d = 0; d < 366; d++) {
    const date = new Date(2026, 0, 1 + d);
    assert.equal(R.dayNumber(date), R.dayNumber(new Date(2026, 0, 1)) + d);
    assert.equal(R.dayNumber(R.dateOf(R.dayNumber(date))), R.dayNumber(date));
  }
  assert.ok(R.msToMidnight(new Date(2026, 11, 11, 23, 0)) === 36e5);
});

test('the daily order is shuffled, not alphabetical, and pinned', () => {
  const n = ANSWERS.length, lap = Array.from({ length: n }, (_, i) => R.answerFor(i + 1));
  assert.equal(new Set(lap).size, n, 'one lap uses every word once');
  let up = 0; for (let i = 1; i < n; i++) if (lap[i] > lap[i - 1]) up++;
  assert.ok(up / (n - 1) > 0.4 && up / (n - 1) < 0.6, `about half the next days come later in the alphabet (${up})`);
  // knowing today's word says nothing about tomorrow's first letter
  let same = 0; for (let i = 1; i < n; i++) if (lap[i][0] === lap[i - 1][0]) same++;
  assert.ok(same / n < 0.12, `consecutive days rarely share a first letter (${same})`);
  // the next lap is shuffled afresh, and never repeats a word across the seam
  const next = Array.from({ length: n }, (_, i) => R.answerFor(n + i + 1));
  assert.equal(new Set(next).size, n);
  assert.notDeepEqual(next.slice(0, 20), lap.slice(0, 20));
  for (let k = 1; k < 6; k++) assert.notEqual(R.answerFor(k * n), R.answerFor(k * n + 1));
  // pins: if these change, every player's past and future words changed
  assert.deepEqual([1, 2, 3, n, n + 1, 2000].map(R.answerFor), ['prize', 'scope', 'witch', 'abide', 'agony', 'digit']);
});

test('scoring marks hits first, then nears, each answer letter once', () => {
  const s = (g, t) => R.score(g, t).map((x) => x[0]).join('');
  assert.equal(s('crane', 'crane'), 'hhhhh');
  assert.equal(s('stone', 'crane'), 'mmmhh');
  assert.equal(s('speed', 'abide'), 'mmnmn');
  // duplicates: only as many nears as the answer has spare letters
  assert.equal(s('llama', 'hello'), 'nnmmm');
  assert.deepEqual(R.score('allot', 'hello'), ['miss', 'near', 'hit', 'near', 'miss']);
  assert.deepEqual(R.score('sassy', 'basis'), ['near', 'hit', 'hit', 'miss', 'miss']);
  assert.deepEqual(R.score('abbey', 'babes'), ['near', 'near', 'hit', 'hit', 'miss']);
});

test('the keyboard keeps the best mark per letter', () => {
  const k = R.keyState(['stone', 'crane'], 'crane');
  assert.equal(k.n, 'hit'); assert.equal(k.s, 'miss'); assert.equal(k.c, 'hit');
  const k2 = R.keyState(['nacre'], 'crane');
  assert.equal(k2.n, 'near'); assert.equal(k2.e, 'hit');
});

test('refusals, Strict press and the status', () => {
  assert.equal(R.refuse('cran', [], 'crane', false), 'Five letters, please');
  assert.equal(R.refuse('qzxvb', [], 'crane', false), 'Not in the word list');
  assert.equal(R.refuse('stone', [], 'crane', false), null);
  // after STONE against CRANE: N and E are hits
  assert.equal(R.refuse('plumb', ['stone'], 'crane', true), '4th letter must be N');
  assert.equal(R.refuse('plumb', ['stone'], 'crane', false), null);
  assert.equal(R.refuse('crane', ['stone'], 'crane', true), null);
  // a near must be used again
  assert.equal(R.refuse('build', ['allot'], 'hello', true), '3rd letter must be L');
  assert.equal(R.refuse('slump', ['acorn'], 'hello', true), 'Use the O');
  assert.equal(R.status([], 'crane'), 'playing');
  assert.equal(R.status(['stone', 'crane'], 'crane'), 'won');
  assert.equal(R.status(Array(6).fill('stone'), 'crane'), 'lost');
});

test('progress for the music grows as the word comes together', () => {
  assert.equal(R.progress([], 'crane'), 0);
  assert.equal(R.progress(['plumb'], 'crane'), 0);
  assert.equal(R.progress(['stone'], 'crane'), 2);
  assert.equal(R.progress(['nacre'], 'crane'), 1 + 2);
  assert.equal(R.progress(['crane'], 'crane'), 5);
});

test('stats: streaks only count days won on the day, and join the old streak', () => {
  const won = (n, late) => ({ w: 'crane', g: ['stone', 'crane'].slice(2 - n), st: 'won', late });
  const days = { 10: won(2), 11: won(1), 12: { w: 'crane', g: Array(6).fill('stone'), st: 'lost' }, 13: won(2), 14: won(2, true), 15: won(2) };
  let s = R.stats(days, 15);
  assert.equal(s.played, 6); assert.equal(s.won, 5); assert.equal(s.late, 1); assert.equal(s.pct, 83);
  assert.deepEqual(s.dist, [1, 4, 0, 0, 0, 0]);
  assert.equal(s.current, 1, 'a late edition breaks the run'); assert.equal(s.best, 2);
  s = R.stats({ 20: won(2) }, 21);
  assert.equal(s.current, 1, 'today not played yet: yesterday still counts');
  s = R.stats({ 20: won(2) }, 22);
  assert.equal(s.current, 0);
  // the old game's streak of 7 ending on day 19 carries on
  s = R.stats({ 20: won(2), 21: won(2) }, 21, { streak: 7, last: 19, max: 9 });
  assert.equal(s.current, 9); assert.equal(s.best, 9);
  s = R.stats({ 21: won(2) }, 21, { streak: 7, last: 19, max: 7 });
  assert.equal(s.current, 1, 'a missed day ends the old streak too'); assert.equal(s.best, 7);
  s = R.stats({ 5: { w: 'crane', g: ['stone'], st: 'playing' } }, 5);
  assert.equal(s.played, 0);
});

test('the share card has squares and no letters', () => {
  const t = R.shareText(1076, { w: 'crane', g: ['stone', 'crane'], st: 'won', strict: true });
  assert.equal(t.split('\n')[0], 'Lexigrid No. 1076 2/6*');
  assert.equal(t.split('\n')[1], '⬛⬛⬛🟦🟦');
  assert.ok(!/crane|stone/i.test(t.split('\n').slice(1, 3).join('')));
  const lost = R.shareText(5, { w: 'crane', g: Array(6).fill('stone'), st: 'lost', late: true });
  assert.match(lost, /^Lexigrid No\. 5 X\/6 \(late edition\)/);
});

test('the save is validated and the old game carries over', () => {
  const s = sanitize({ days: { 3: { w: 'crane', g: ['stone', 'crane', 'bad!'], st: 'lost' }, x: {}, 4: { w: 'no', g: [] } }, finish: 'gold', music: 4, strict: 1 });
  assert.deepEqual(Object.keys(s.days), ['3']);
  assert.equal(s.days[3].st, 'won', 'status worked out again from the guesses');
  assert.equal(s.finish, 'maple'); assert.equal(s.music, 1); assert.equal(s.strict, true);
  assert.deepEqual(sanitize(null).days, {});
  // old: streak of 4 including today, today won in three
  const old = { dayNumber: 1076, guesses: [{ word: 'STONE', result: ['gray', 'gray', 'gray', 'green', 'green'] }, { word: 'PLANE', result: ['gray', 'gray', 'green', 'green', 'green'] }, { word: 'CRANE', result: Array(5).fill('green') }], status: 'won' };
  const m = migrate({ currentStreak: 4, maxStreak: 6, lastPlayedDayNumber: 1076 }, old, 1076);
  assert.deepEqual(m.days[1076], { w: 'crane', g: ['stone', 'plane', 'crane'], st: 'won' });
  assert.deepEqual(m.legacy, { streak: 3, last: 1075, max: 6 });
  assert.equal(R.stats(m.days, 1076, m.legacy).current, 4);
  // an unfinished or lost old sheet is dropped: today's new word is played instead
  const m2 = migrate({ currentStreak: 0, maxStreak: 2, lastPlayedDayNumber: 1076 }, { dayNumber: 1076, guesses: [{ word: 'STONE', result: Array(5).fill('gray') }], status: 'playing' }, 1076);
  assert.deepEqual(m2.days, {});
  assert.deepEqual(migrate(null, null, 5), sanitize({}));
});

test('tables: finishes open in order, seven days of ink', () => {
  assert.equal(FINISHES[0].need, 0);
  for (let i = 1; i < FINISHES.length; i++) assert.ok(FINISHES[i].need > FINISHES[i - 1].need);
  assert.equal(WEEK.length, 7);
});

// Bots: a sharp one guesses only words that fit what it has been told; a
// sloppy one picks any real word that fits (often obscure).
function play(target, pool, first, rnd) {
  const g = [first];
  while (g[g.length - 1] !== target && g.length < R.ROWS) {
    const c = R.candidates(pool, g, target);
    g.push(c[Math.floor(rnd() * c.length)]);
  }
  return g[g.length - 1] === target ? g.length : 0;
}
test('bots: a sharp player nearly always prints the word; every answer can be solved', () => {
  let seed = 9; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sharp = ANSWERS.map((w) => play(w, ANSWERS, 'slate', rnd));
  const rate = sharp.filter(Boolean).length / sharp.length;
  assert.ok(rate > 0.96, `sharp bot wins ${Math.round(rate * 100)}%`);
  const sample = ANSWERS.filter((_, i) => i % 6 === 0), vlist = [...VALID];
  const sloppy = sample.map((w) => play(w, vlist, 'adieu', rnd));
  const srate = sloppy.filter(Boolean).length / sloppy.length;
  assert.ok(srate < rate, `sloppy bot wins less (${Math.round(srate * 100)}%)`);
});

test('the Proofreader: codes match the marks, the opener is the best, notes add up', () => {
  const val = { hit: 2, near: 1, miss: 0 };
  for (const [g, t] of [['allot', 'hello'], ['sassy', 'basis'], ['abbey', 'babes'], ['crane', 'crane'], ['speed', 'abide']]) {
    assert.equal(R.code(g, t), R.score(g, t).reduce((s, m) => s * 3 + val[m], 0));
  }
  assert.equal(R.code('crane', 'crane'), R.ALL_HIT);
  // ARISE is the best first guess among the answers (checked against all of them)
  let best = Infinity;
  for (const g of ANSWERS) best = Math.min(best, R.expected(g, ANSWERS));
  assert.equal(Math.round(best * 100) / 100, R.OPENER.e);
  assert.equal(Math.round(R.expected(R.OPENER.word, ANSWERS) * 100) / 100, R.OPENER.e);
  const an = R.analyse({ w: 'crane', g: ['arise', 'crate', 'crane'], st: 'won' });
  assert.equal(an.rows.length, 3);
  assert.equal(an.rows[0].before, ANSWERS.length);
  assert.equal(an.rows[0].skill, 99, 'the best opener scores full skill');
  for (let i = 1; i < 3; i++) assert.equal(an.rows[i].before, an.rows[i - 1].after);
  assert.equal(an.rows[2].after, 0);
  for (const r of an.rows) { assert.ok(r.skill >= 0 && r.skill <= 99); assert.ok(r.luck >= 0 && r.luck <= 99); }
  // with one word left, guessing anything else is a skill of 0
  const lost = R.analyse({ w: 'reply', g: ['crane', 'moist', 'plumb', 'fight', 'dwelt', 'jazzy'], st: 'lost' });
  assert.equal(lost.rows[3].before, 1); assert.equal(lost.rows[3].skill, 0); assert.equal(lost.rows[3].best, 'reply');
  assert.equal(R.refuse('stone', ['stone'], 'crane', false), 'Already set that one');
});

test('practice sheets are kept apart from the days', () => {
  const s = sanitize({ practice: { w: 'crane', g: ['stone'], st: 'playing' }, pstats: { played: 3, won: 2, dist: [0, 1, 1] } });
  assert.equal(s.practice.practice, true); assert.deepEqual(s.days, {});
  assert.deepEqual(s.pstats, { played: 3, won: 2, dist: [0, 1, 1, 0, 0, 0] });
});

test('everyone\'s tally: average, share solved, and who you beat', () => {
  const t = { players: 11, dist: [1, 2, 3, 2, 1, 1], lost: 1 };
  const c = R.compare(t, 3);
  assert.equal(c.won, 10);
  assert.equal(c.avg, (1 + 4 + 9 + 8 + 5 + 6) / 10);
  assert.equal(c.solved, 91);
  assert.equal(c.beat, 50, 'beat 2 + 1 + 1 + 1 lost of 10 others');
  assert.equal(R.compare(t, 1).beat, 100);
  assert.equal(R.compare(t, 0).beat, 0);
  assert.equal(R.compare({ players: 1, dist: [0, 0, 1, 0, 0, 0], lost: 0 }, 3).beat, null, 'first to print it');
});

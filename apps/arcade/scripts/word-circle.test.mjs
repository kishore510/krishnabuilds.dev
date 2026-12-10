// Word Circle's rules (games/word-circle/js/circle.js) and its dictionary.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../games/word-circle/js/circle.js';
import { FAMILIAR, EXTRA } from '../games/word-circle/js/words.js';
import { specFor, DAILY_SPEC, H_MIN, W, placeFor, PLACES, STOP_LEN } from '../games/word-circle/js/data.js';

const sorted = (w) => [...w].sort().join('');
const canSpell = (w, letters) => { const pool = [...letters]; for (const ch of w) { const i = pool.indexOf(ch); if (i < 0) return false; pool.splice(i, 1); } return true; };
// The smallest board: the shortest screen, less the HUD, circle and padding.
const BOARD_W = W - 36, BOARD_H = H_MIN - 318 - 50 - 18;

test('the dictionary is clean, lower case and in two separate tiers', () => {
  const fam = FAMILIAR.split(' '), ext = EXTRA.split(' ');
  assert.ok(fam.length > 5000, 'thousands of everyday words');
  assert.ok(ext.length > 15000, 'and many more bonus words');
  for (const w of [...fam, ...ext]) assert.match(w, /^[a-z]{3,7}$/);
  const famSet = new Set(fam);
  for (const w of ext) assert.ok(!famSet.has(w), `${w} is in both tiers`);
  // a sample of the blocklist (rot13, as in scripts/word-circle-words.mjs)
  const rot = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
  for (const w of rot('shpx fuvg phag avttre ovgpu juber fyhg gjng pbpx qvpx cvff nefr cravf ergneq fcnfgvp wrj').split(' ')) assert.ok(!C.isWord(w), 'blocked word in the list');
});

test('the road never repeats a circle and every circle is fair', () => {
  for (const seed of [1, 777, 123456789]) {
    let cur = {};
    const seen = new Set();
    for (let n = 0; n < 240; n++) {
      const r = C.roadCircle(n, seed, cur); cur = r.cursor;
      const { circle, spec } = r;
      assert.equal(spec.L, specFor(n).L);
      assert.equal(circle.letters.length, spec.L);
      assert.equal(sorted(circle.letters.join('')), sorted(circle.root));
      assert.notEqual(circle.letters.join(''), circle.root, 'letters are shuffled');
      const k = sorted(circle.root);
      assert.ok(!seen.has(k), `seed ${seed}: ${circle.root} again at circle ${n}`);
      seen.add(k);
      assert.ok(circle.words.length >= spec.min && circle.words.length <= spec.max, `${circle.root}: ${circle.words.length} words`);
      assert.ok(circle.words.includes(circle.root));
      assert.equal(new Set(circle.words).size, circle.words.length);
      for (const w of circle.words) {
        assert.ok(C.FAM.has(w), `${w} is an everyday word`);
        assert.ok(w.length >= spec.minLen && canSpell(w, circle.letters), `${w} from ${circle.root}`);
        assert.ok(!circle.bonus.has(w));
      }
      for (const w of circle.bonus) assert.ok(canSpell(w, circle.letters) && C.isWord(w));
      assert.ok(!(circle.root.endsWith('s') && C.FAM.has(circle.root.slice(0, -1))), 'no plural roots');
    }
  }
});

test('two players get different roads; one player gets the same road back', () => {
  const road = (seed) => { let cur = {}; const out = []; for (let n = 0; n < 30; n++) { const r = C.roadCircle(n, seed, cur); cur = r.cursor; out.push(r.circle.root); } return out; };
  assert.deepEqual(road(42), road(42));
  const a = road(42), b = road(43);
  assert.ok(a.filter((w, i) => w === b[i]).length < 5);
  // a saved circle rebuilds the same board from its root
  const r = C.roadCircle(20, 42, {});
  const again = C.makeCircle(r.circle.root, specFor(20), 42 + 20);
  assert.deepEqual(again.words, r.circle.words);
  assert.deepEqual(again.letters, r.circle.letters);
});

test('the daily circle is the same for a date and changes day to day', () => {
  const days = [];
  for (let d = 1; d <= 30; d++) {
    const date = `2027-01-${String(d).padStart(2, '0')}`;
    const c = C.dailyCircle(date);
    assert.deepEqual(C.dailyCircle(date).words, c.words);
    assert.equal(c.letters.length, DAILY_SPEC.L);
    assert.ok(c.words.length >= DAILY_SPEC.min && c.words.length <= DAILY_SPEC.max);
    days.push(sorted(c.root));
  }
  assert.equal(new Set(days).size, days.length, 'a month of different dailies');
});

test('every board fits the smallest screen with readable boxes', () => {
  const check = (words) => {
    const L = C.layoutBoard(words, BOARD_W, BOARD_H, 40);
    assert.ok(L.s >= 15, `boxes ${L.s.toFixed(1)} px for ${words.length} words`);
    for (const it of L.items) {
      const w = it.word.length * L.s + (it.word.length - 1) * L.g;
      assert.ok(it.x >= -0.01 && it.x + w <= BOARD_W + 0.01 && it.y >= -0.01 && it.y + L.s <= BOARD_H + 0.01, it.word);
    }
    // no two words overlap
    for (let i = 0; i < L.items.length; i++) for (let j = i + 1; j < L.items.length; j++) {
      const a = L.items[i], b = L.items[j], aw = a.word.length * L.s + (a.word.length - 1) * L.g, bw = b.word.length * L.s + (b.word.length - 1) * L.g;
      assert.ok(a.x + aw <= b.x + 0.01 || b.x + bw <= a.x + 0.01 || a.y + L.s <= b.y + 0.01 || b.y + L.s <= a.y + 0.01, `${a.word} / ${b.word}`);
    }
  };
  let cur = {};
  for (let n = 0; n < 120; n++) { const r = C.roadCircle(n, 9, cur); cur = r.cursor; check(r.circle.words); }
  for (let d = 1; d <= 28; d++) check(C.dailyCircle(`2027-02-${String(d).padStart(2, '0')}`).words);
});

test('playing a circle: words, bonus words, repeats, hints and the lens', () => {
  const circle = C.makeCircle('garden', specFor(20), 5);
  const p = C.newPlay(circle);
  const [first] = circle.words;
  assert.equal(C.submit(p, 'ga').kind, 'short');
  assert.equal(C.submit(p, 'zzz').kind, 'no');
  assert.equal(C.submit(p, first).kind, 'word');
  assert.equal(C.submit(p, first).kind, 'again');
  const bonus = [...circle.bonus][0];
  if (bonus) { const r = C.submit(p, bonus); assert.equal(r.kind, 'bonus'); assert.equal(r.rare, circle.rare.has(bonus)); assert.equal(C.submit(p, bonus).kind, 'againBonus'); }
  // hints go to the picked word, a letter at a time; the last letter finds it
  const target = circle.words.find((w) => !p.found.has(w));
  for (let i = 0; i < target.length - 1; i++) { const r = C.reveal(p, target); assert.equal(r.word, target); assert.equal(r.i, i); assert.equal(r.done, false); }
  assert.equal(C.reveal(p, target).done, true);
  assert.ok(p.found.has(target));
  // the lens finds whole words until the circle is solved
  let r;
  while (!C.solved(p)) r = C.lens(p);
  assert.equal(r.solved, true);
  assert.equal(C.lens(p), null);
  // a snapshot round-trips
  const q = C.newPlay(circle, JSON.parse(JSON.stringify(C.playSnapshot(p))));
  assert.ok(C.solved(q));
});

test('the road walks through every stop in turn', () => {
  assert.equal(placeFor(0).place.id, PLACES[0].id);
  assert.equal(placeFor(STOP_LEN).place.id, PLACES[1].id);
  const lap = placeFor(STOP_LEN * PLACES.length);
  assert.equal(lap.place.id, PLACES[0].id); assert.equal(lap.lap, 1);
  for (let n = 1; n < 34; n++) assert.ok(specFor(n).L >= specFor(n - 1).L, 'circles grow from four letters');
  for (let n = 60; n < 200; n++) assert.ok(specFor(n).L >= 6);
});

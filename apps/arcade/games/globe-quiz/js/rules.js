// Globe Quiz's rules, pure and DOM-free (tested by scripts/globe-quiz.test.mjs).
// A flight is one run: questions until three misses. Each right answer is a
// stop: the plane flies there and the country is painted in the Atlas, with
// a stamp for the kind of question (capital, flag or place). Countries get
// less familiar as the flight goes on, and the wrong answers come from
// closer to home.
import { COUNTRIES, BY_CODE, CONT_ORDER } from './countries.js';

export const KINDS = ['capital', 'flag', 'place'];
export const STAMP = { capital: 1, flag: 2, place: 4 };
export const DECKS = {
  capitals: { name: 'Capitals', kinds: ['capital'], song: 'capitals', blurb: 'Name the capital city' },
  flags: { name: 'Flags', kinds: ['flag'], song: 'flags', blurb: 'Name the country from its flag' },
  places: { name: 'Places', kinds: ['place'], song: 'places', blurb: 'Name the country the globe lights up' },
  tour: { name: 'Grand Tour', kinds: KINDS, song: 'tour', blurb: 'All three, mixed', unlock: 25 },
};
export const DECK_ORDER = ['capitals', 'flags', 'places', 'tour'];
export const LIVES = 3;
export const OPTIONS = 4;

// ---------- randomness ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(arr, rand) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- the ramp ----------
// How likely each tier is at question n (0-based): the first five are all
// well known, then middling ones come in, then the rarely asked.
export function tierWeights(n) {
  if (n < 5) return [1, 0, 0];
  if (n < 10) return [0.55, 0.45, 0];
  if (n < 16) return [0.25, 0.5, 0.25];
  if (n < 24) return [0.12, 0.43, 0.45];
  return [0.08, 0.32, 0.6];
}
// Seconds to answer: 12 at first, down to a floor of 7.
export const timeFor = (n) => Math.max(7, 12 - n * 0.2);
// From question 8 on, wrong answers come from the same continent.
export const nearFrom = 8;
// The score multiplier for a streak of right answers in a row.
export const multFor = (streak) => (streak >= 10 ? 4 : streak >= 6 ? 3 : streak >= 3 ? 2 : 1);

export function canAsk(c, kind) { return kind !== 'capital' || !!c.capital; }
export function answerOf(c, kind) { return kind === 'capital' ? c.capital : c.name; }

// ---------- a flight ----------
export function newRun(deck, seed) {
  return { deck, seed: seed >>> 0, rand: rng(seed), n: 0, score: 0, streak: 0, bestStreak: 0, lives: LIVES, right: 0, stops: [], km: 0, asked: [], log: [], q: null, over: false };
}

// The next question: { kind, code, options: [labels], answer, time, near }.
export function nextQuestion(run) {
  const deck = DECKS[run.deck], rand = run.rand, n = run.n;
  const kind = deck.kinds[Math.floor(rand() * deck.kinds.length)];
  const w = tierWeights(n);
  let pick = null;
  for (let tries = 0; tries < 6 && !pick; tries++) {
    let roll = rand() * (w[0] + w[1] + w[2]), tier = 1;
    if ((roll -= w[0]) > 0) tier = (roll -= w[1]) > 0 ? 3 : 2;
    const pool = COUNTRIES.filter((c) => c.tier === tier && canAsk(c, kind) && !run.asked.includes(c.code));
    if (pool.length) pick = pool[Math.floor(rand() * pool.length)];
  }
  if (!pick) { // every country asked: start again from the least recently asked
    const pool = COUNTRIES.filter((c) => canAsk(c, kind) && !run.asked.slice(-60).includes(c.code));
    pick = pool[Math.floor(rand() * pool.length)];
  }
  const near = n >= nearFrom;
  const options = [answerOf(pick, kind), ...distractors(pick, kind, near, n, rand)];
  const q = { kind, code: pick.code, options: shuffle(options, rand), answer: answerOf(pick, kind), time: timeFor(n), near };
  run.asked.push(pick.code); run.q = q;
  return q;
}

// Three wrong answers: early on from countries about as familiar; later
// from the same continent, so a guess by region no longer works.
export function distractors(pick, kind, near, n, rand) {
  const maxTier = n < 5 ? 1 : n < 10 ? 2 : 3;
  const ok = (c) => c.code !== pick.code && canAsk(c, kind) && answerOf(c, kind) !== answerOf(pick, kind);
  let pool = COUNTRIES.filter((c) => ok(c) && (near ? c.cont === pick.cont : c.tier <= Math.max(maxTier, pick.tier)));
  if (pool.length < OPTIONS - 1) pool = COUNTRIES.filter((c) => ok(c) && c.tier <= Math.max(2, pick.tier));
  const labels = [];
  for (const c of shuffle(pool, rand)) { const l = answerOf(c, kind); if (!labels.includes(l)) labels.push(l); if (labels.length === OPTIONS - 1) break; }
  return labels;
}

// Answer the current question with an option label (null for time up) and
// `left`, the fraction of the time still on the clock. Returns what happened.
export function answer(run, choice, left) {
  const q = run.q; if (!q || run.over) return null;
  const right = choice === q.answer, c = BY_CODE[q.code];
  const res = { right, code: q.code, kind: q.kind, answer: q.answer, choice, points: 0, km: 0, mult: 1, from: null };
  if (right) {
    run.streak++; run.bestStreak = Math.max(run.bestStreak, run.streak); run.right++;
    res.mult = multFor(run.streak);
    res.points = (100 + Math.round(50 * Math.max(0, Math.min(1, left || 0)))) * res.mult;
    run.score += res.points;
    const prev = run.stops[run.stops.length - 1];
    if (prev) { res.from = prev; res.km = Math.round(legKm(prev, q.code)); run.km += res.km; }
    run.stops.push(q.code);
  } else {
    run.streak = 0; run.lives--;
    if (run.lives <= 0) run.over = true;
  }
  run.log.push({ code: q.code, kind: q.kind, right, choice });
  run.n++; run.q = null;
  return res;
}

// Country centres are filled in by the game from the map (setCentres); the
// tests use the marker positions and a few fixed points.
export const CENTRES = {};
export function setCentres(map) { Object.assign(CENTRES, map); }
export function centreOf(code) { const c = BY_CODE[code]; return CENTRES[code] || (c && c.dot ? [c.lon, c.lat] : [0, 0]); }
export function legKm(a, b) {
  const p = centreOf(a), q = centreOf(b), R = Math.PI / 180;
  const u = [Math.cos(p[1] * R) * Math.cos(p[0] * R), Math.cos(p[1] * R) * Math.sin(p[0] * R), Math.sin(p[1] * R)];
  const v = [Math.cos(q[1] * R) * Math.cos(q[0] * R), Math.cos(q[1] * R) * Math.sin(q[0] * R), Math.sin(q[1] * R)];
  return Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))) * 6371;
}

// ---------- the Atlas ----------
// stamps: { code: bitmask of STAMP }. A country is painted with any stamp
// and complete with every stamp it can take (Israel has no capital stamp).
export function fullMask(c) { return (c.capital ? 1 : 0) | 2 | 4; }
export function stampFor(stamps, code, kind) {
  const had = stamps[code] || 0, now = had | STAMP[kind];
  stamps[code] = now;
  return { fresh: !had, newStamp: now !== had, complete: now === fullMask(BY_CODE[code]) && now !== had };
}
export function atlasStats(stamps) {
  const conts = {}; CONT_ORDER.forEach((k) => (conts[k] = { painted: 0, complete: 0, total: 0 }));
  let painted = 0, complete = 0, nStamps = 0;
  for (const c of COUNTRIES) {
    const m = stamps[c.code] || 0, k = conts[c.cont]; k.total++;
    if (m) { painted++; k.painted++; }
    if (m === fullMask(c)) { complete++; k.complete++; }
    nStamps += (m & 1 ? 1 : 0) + (m & 2 ? 1 : 0) + (m & 4 ? 1 : 0);
  }
  return { painted, complete, stamps: nStamps, total: COUNTRIES.length, maxStamps: COUNTRIES.reduce((s, c) => s + (c.capital ? 3 : 2), 0), conts };
}
export const deckOpen = (deck, stamps) => !DECKS[deck].unlock || atlasStats(stamps).painted >= DECKS[deck].unlock;

// The music's level: how hot the flight is running.
export const musicLevel = (run) => (!run ? 0 : run.streak >= 6 ? 3 : run.streak >= 3 ? 2 : run.streak >= 1 ? 1 : 0);

// A word for the result card.
export function verdict(run) {
  const s = run.right;
  if (s >= 30) return 'Round the world!';
  if (s >= 20) return 'Seasoned traveller';
  if (s >= 12) return 'Frequent flyer';
  if (s >= 6) return 'Good trip';
  if (s >= 1) return 'A short hop';
  return 'Grounded';
}

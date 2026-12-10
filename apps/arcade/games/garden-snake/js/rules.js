// A caterpillar's life, pure (no DOM): the bed, steering, leaves, molts, the
// robin, the twig and what it becomes. `newLife`, then `turn` and `step`,
// which return events for the world to show and play.
import { COLS, ROWS, INSTARS, START_LEN, MOLT_BONUS, TWIG_AT, QUEUE, LEAF_LIFE, FRESH, HOST_SHARE, PLANT, ROBIN, PUPA_PER_SEG, TRUE_BONUS, wingsFor } from './data.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const same = (a, b) => a.x === b.x && a.y === b.y;

// plant: the egg's plant (always has a leaf out). open: plant ids that sprout.
export function newLife({ seed = 1, plant = 'nettle', open = ['nettle', 'cabbage', 'grass'] } = {}) {
  const y = Math.floor(ROWS * 0.62), body = [];
  for (let i = 0; i < START_LEN; i++) body.push({ x: 4 - i, y });
  const R = {
    rand: rng(seed), plant, open: open.includes(plant) ? open.slice() : [plant, ...open],
    body, prev: body.map((s) => ({ ...s })), dir: { x: 1, y: 0 }, queue: [], acc: 0, t: 0,
    leaves: [], twig: null, robin: null, robinT: 0, instar: 0, eaten: 0, grow: 0, diet: {},
    score: 0, over: false, why: null, ate: false, id: 0, waiting: true,
    stats: { leaves: 0, fresh: 0, pecks: 0, lost: 0, steps: 0, maxLen: START_LEN },
  };
  fillLeaves(R, []);
  return R;
}
export const stepTime = (R) => INSTARS[R.instar].step;
export const len = (R) => R.body.length;

// A turn waits for the next step. A turn back on yourself, or the way you're
// already going, is dropped.
// The caterpillar waits, still, for the first turn (any way but back).
export function turn(R, x, y) {
  if (R.over) return false;
  if (R.waiting) { if (x === -R.dir.x && y === -R.dir.y) return false; R.waiting = false; R.acc = stepTime(R); if (x !== R.dir.x || y !== R.dir.y) R.queue.push({ x, y }); return true; }
  const last = R.queue.length ? R.queue[R.queue.length - 1] : R.dir;
  if ((last.x === x && last.y === y) || (last.x === -x && last.y === -y)) return false;
  if (R.queue.length >= QUEUE) return false;
  R.queue.push({ x, y });
  return true;
}

function occupied(R, c, opts) {
  if (R.body.some((s) => same(s, c))) return true;
  if (R.leaves.some((l) => same(l, c))) return true;
  if (R.twig && same(R.twig, c)) return true;
  if (opts && opts.headGap && cheb(c, R.body[0]) < opts.headGap) return true;
  return false;
}
function freeCell(R, test, headGap) {
  for (let n = 0; n < 400; n++) {
    const c = { x: Math.floor(R.rand() * COLS), y: Math.floor(R.rand() * ROWS) };
    if (test && !test(c)) continue;
    if (!occupied(R, c, { headGap })) return c;
  }
  return null;
}
function sprout(R, kind, evs) {
  const c = freeCell(R, null, 3) || freeCell(R, null, 1); if (!c) return;
  const l = { id: ++R.id, kind, x: c.x, y: c.y, age: 0 };
  R.leaves.push(l); evs.push({ type: 'sprout', kind, x: c.x, y: c.y, host: kind === R.plant });
}
// keep the instar's number of leaves out: one of the egg's plant, the rest
// other open plants (different kinds where there are enough)
function fillLeaves(R, evs) {
  const want = INSTARS[R.instar].leaves;
  if (!R.leaves.some((l) => l.kind === R.plant)) sprout(R, R.plant, evs);
  const others = R.open.filter((k) => k !== R.plant);
  while (R.leaves.length < want && others.length) {
    const fresh = others.filter((k) => !R.leaves.some((l) => l.kind === k));
    const pool = fresh.length ? fresh : others;
    sprout(R, pool[Math.floor(R.rand() * pool.length)], evs);
    if (R.leaves.length >= want) break;
  }
}

function placeTwig(R) {
  // on the bed's edge, not a corner, away from the head
  const edge = (c) => (c.x === 0 || c.x === COLS - 1 || c.y === 0 || c.y === ROWS - 1) && !((c.x === 0 || c.x === COLS - 1) && (c.y === 0 || c.y === ROWS - 1));
  return freeCell(R, edge, 6) || freeCell(R, edge, 3) || freeCell(R, edge, 1);
}

// the robin picks a patch around a body segment, away from the head
function placeRobin(R) {
  const B = R.body;
  if (B.length < ROBIN.minLen) return null;
  const mid = Math.max(3, Math.floor(B.length / 2));
  const order = [];
  for (let i = mid; i < B.length; i++) order.push(i);
  for (let i = mid - 1; i >= 3; i--) order.push(i);
  for (const i of order) {
    const c = { x: Math.min(COLS - 2, Math.max(1, B[i].x)), y: Math.min(ROWS - 2, Math.max(1, B[i].y)) };
    if (cheb(c, B[0]) >= 3) return c;
  }
  return null;
}
const robinGap = (R) => { const g = ROBIN.gap[R.instar]; return g[0] + R.rand() * (g[1] - g[0]); };
export const underRobin = (r, c) => Math.abs(c.x - r.x) <= 1 && Math.abs(c.y - r.y) <= 1;

function end(R, why, evs) {
  R.over = true; R.why = why;
  if (why === 'pupa') {
    const o = outcome(R);
    R.result = o;
    const bonus = len(R) * PUPA_PER_SEG + (o.moth ? 0 : TRUE_BONUS);
    R.score += bonus; o.bonus = bonus;
  }
  evs.push({ type: 'end', why, x: R.body[0].x, y: R.body[0].y });
}

// What a pupating caterpillar becomes: the butterfly of the plant it ate at
// least half of, or a moth for a mixed diet.
export function outcome(R) {
  let top = null, n = 0;
  for (const k of Object.keys(R.diet)) if (R.diet[k] > n || (R.diet[k] === n && k === R.plant)) { top = k; n = R.diet[k]; }
  const share = R.eaten ? n / R.eaten : 0;
  const moth = !top || share < HOST_SHARE;
  return { bug: moth ? 'angleshades' : PLANT[top].bug, plant: moth ? null : top, share, moth, len: len(R), wings: wingsFor(len(R)) };
}
// the share of each plant eaten so far, biggest first
export function dietShares(R) {
  return Object.entries(R.diet).map(([k, v]) => ({ kind: k, share: R.eaten ? v / R.eaten : 0 })).sort((a, b) => b.share - a.share);
}

function move(R, evs) {
  const B = R.body, oldLen = B.length;
  if (R.queue.length) R.dir = R.queue.shift();
  const h = { x: B[0].x + R.dir.x, y: B[0].y + R.dir.y };
  R.stats.steps++;
  R.prev = B.map((s) => ({ ...s }));
  if (R.twig && same(h, R.twig)) {
    R.body = [h, ...B.slice(0, oldLen - 1)];
    R.prev = R.body.map((_, i) => ({ ...B[Math.min(i, oldLen - 1)] }));
    evs.push({ type: 'pupate', x: h.x, y: h.y }); end(R, 'pupa', evs); return;
  }
  if (h.x < 0 || h.x >= COLS || h.y < 0 || h.y >= ROWS) { end(R, 'fence', evs); return; }
  const growing = R.grow > 0;
  const hit = (growing ? B : B.slice(0, -1)).some((s) => same(s, h));
  if (hit) { end(R, 'self', evs); return; }
  R.body = growing ? [h, ...B] : [h, ...B.slice(0, oldLen - 1)];
  if (growing) R.grow--;
  // where each segment was a step ago (a new tail appears where the old one sat)
  R.prev = R.body.map((_, i) => ({ ...B[Math.min(i, oldLen - 1)] }));
  R.stats.maxLen = Math.max(R.stats.maxLen, R.body.length);
  const li = R.leaves.findIndex((l) => same(l, h));
  R.ate = li >= 0;
  if (li >= 0) eat(R, R.leaves[li], li, evs);
}

function eat(R, l, li, evs) {
  const P = PLANT[l.kind], fresh = l.age < FRESH;
  R.leaves.splice(li, 1);
  const pts = Math.round(P.pts * (fresh ? 1.5 : 1));
  R.score += pts; R.grow += P.grow; R.eaten++; R.diet[l.kind] = (R.diet[l.kind] || 0) + 1;
  R.stats.leaves++; if (fresh) R.stats.fresh++;
  evs.push({ type: 'eat', kind: l.kind, x: l.x, y: l.y, pts, fresh, host: l.kind === R.plant, eaten: R.eaten });
  const next = INSTARS[R.instar + 1];
  if (next && R.eaten >= next.at) {
    R.instar++;
    const bonus = MOLT_BONUS * R.instar; R.score += bonus;
    evs.push({ type: 'molt', instar: R.instar, bonus, x: R.body[R.body.length - 1].x, y: R.body[R.body.length - 1].y });
    if (R.instar === ROBIN.from) R.robinT = 3;
    if (R.instar === TWIG_AT && !R.twig) { R.twig = placeTwig(R); if (R.twig) evs.push({ type: 'twig', x: R.twig.x, y: R.twig.y }); }
  }
  fillLeaves(R, evs);
}

function robinTick(R, dt, evs) {
  if (R.instar < ROBIN.from) return;
  const r = R.robin;
  if (!r) {
    R.robinT -= dt;
    if (R.robinT <= 0) {
      const c = placeRobin(R);
      if (c) { R.robin = { x: c.x, y: c.y, s: 'shadow', t: 0 }; evs.push({ type: 'shadow', x: c.x, y: c.y }); }
      else R.robinT = 1;
    }
    return;
  }
  r.t += dt;
  if (r.s === 'shadow' && r.t >= ROBIN.shadow) {
    r.s = 'land'; r.t = 0;
    const B = R.body;
    if (underRobin(r, B[0])) { evs.push({ type: 'peck', x: r.x, y: r.y, head: true, lost: 0 }); end(R, 'robin', evs); return; }
    const i = B.findIndex((s) => underRobin(r, s));
    if (i >= 0) {
      const cut = Math.max(i, ROBIN.keep), lost = Math.max(0, B.length - cut);
      if (lost) { R.body = B.slice(0, cut); R.prev = R.prev.slice(0, cut); R.stats.pecks++; R.stats.lost += lost; }
      evs.push({ type: 'peck', x: r.x, y: r.y, head: false, lost, at: B[cut] ? { x: B[cut].x, y: B[cut].y } : null });
    } else evs.push({ type: 'peck', x: r.x, y: r.y, head: false, lost: 0, missed: true });
  } else if (r.s === 'land' && r.t >= ROBIN.land) { r.s = 'leave'; r.t = 0; evs.push({ type: 'flyoff', x: r.x, y: r.y }); }
  else if (r.s === 'leave' && r.t >= ROBIN.leave) { R.robin = null; R.robinT = robinGap(R); }
}

export function step(R, dt) {
  const evs = [];
  if (R.over) return evs;
  R.t += dt;
  // leaves age, brown and wither
  for (let i = R.leaves.length - 1; i >= 0; i--) {
    const l = R.leaves[i]; l.age += dt;
    if (l.age >= LEAF_LIFE) { R.leaves.splice(i, 1); evs.push({ type: 'wilt', kind: l.kind, x: l.x, y: l.y }); }
  }
  if (R.leaves.length < INSTARS[R.instar].leaves || !R.leaves.some((l) => l.kind === R.plant)) fillLeaves(R, evs);
  if (R.waiting) { for (const l of R.leaves) l.age = Math.min(l.age, 1); return evs; }
  robinTick(R, dt, evs);
  if (R.over) return evs;
  R.acc += dt;
  const st = stepTime(R);
  while (R.acc >= st && !R.over) { R.acc -= st; move(R, evs); }
  return evs;
}

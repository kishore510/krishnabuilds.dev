// The rules of a tower, pure (no DOM), so headless tests and bots can play.
// `newRun({seed})`, then `drop(r)` and `step(r)` (a fixed 1/120 s step);
// read and clear `r.events`.
//
// Balance is real statics: crate 0 is the stone plinth; every other crate
// rests on the one below it, and the joint between crate j and crate j-1
// holds while the centre of mass of crates j..top lies over the part where
// the two touch. A new crate whose own middle misses the crate below goes
// overboard (one of three lives); a new crate that leaves any lower joint
// with its weight past the edge topples the tower and ends the run.
// Distances are logical px; x is a crate's centre at rest, y its bottom
// above the quay.
import { CRANE, GRAVITY, CARGO, CARGO_IDS, PLINTH, BANDS, bandAt, WIND_WARN, SWAY, SNUG, DARING, PTS, multFor, LIVES, CREAK, W, DT } from './data.js';

export { DT };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// seeded random numbers kept as a plain number, so a run can be cloned
function rand(r) {
  r.rs = (r.rs + 0x6d2b79f5) | 0;
  let t = r.rs;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const range = (r, [a, b]) => a + rand(r) * (b - a);

export const stacked = (r) => r.crates.length - 1;           // crates on the plinth
export const built = (r) => (r.toppled || r.crates).length - 1; // the most it held (counting the crate that toppled it)
export const topOf = (r) => r.crates[r.crates.length - 1];
export const topY = (r) => { const t = topOf(r); return t.y + t.h; };
export const speedAt = (n) => Math.min(CRANE.vMax, CRANE.v0 + CRANE.perCrate * n);
export const fallTime = () => Math.sqrt((2 * CRANE.gap) / GRAVITY);

export function newRun({ seed = 1 } = {}) {
  const r = {
    rs: seed | 0, t: 0, over: false, why: null,
    crates: [{ k: 'plinth', x: W / 2, y: 0, w: PLINTH.w, h: PLINTH.h, m: PLINTH.m }],
    hook: null, queue: [], reload: 0.6,
    trolley: { x: CRANE.minX + 20, dir: 1 },
    fall: null,
    sway: { s: 0, v: 0 },
    wind: { state: 'calm', t: 0, dir: 1, v: 0, now: 0 },
    lives: LIVES, score: 0, streak: 0, bestStreak: 0, band: 0,
    weak: { j: 0, m: 1 },
    stats: { snugs: 0, daring: 0, lost: 0, gust: 0, knife: 0, drops: 0 },
    shapes: [], events: [],
  };
  r.queue.push(nextCargo(r), nextCargo(r));
  return r;
}

// the ship's next crate: weighted by how common it is, only from the bands
// reached, never three of a kind or three heavy ones in a row
export function nextCargo(r) {
  const band = bandAt(stacked(r) + r.queue.length);
  // what comes before it: the tower's top, the crate falling or on the hook, then the queue
  const recent = [...r.crates.slice(-2).map((c) => c.k), r.fall && r.fall.k, r.hook, ...r.queue].filter(Boolean).slice(-2);
  const ok = CARGO_IDS.filter((id) => {
    const C = CARGO[id];
    if (C.from > band) return false;
    if (recent.length === 2 && recent.every((k) => k === id)) return false;
    if (C.m >= 2 && recent.length === 2 && recent.every((k) => CARGO[k] && CARGO[k].m >= 2)) return false;
    return true;
  });
  let tot = ok.reduce((s, id) => s + CARGO[id].n, 0), x = rand(r) * tot;
  for (const id of ok) { x -= CARGO[id].n; if (x <= 0) return id; }
  return ok[ok.length - 1];
}

// the tower's sway at the top: the spring plus a gentle idle lean on tall towers
export function swayAt(r) {
  const idle = Math.min(SWAY.idleMax, stacked(r) * SWAY.idlePerCrate) * Math.sin(r.t * 2.1);
  return clamp(r.sway.s + idle, -SWAY.max, SWAY.max);
}
// how far a crate at height y is pushed by the sway (the base stays put)
export function swayOffset(r, y) { const T = topY(r); return T > 0 ? swayAt(r) * Math.pow(clamp(y / T, 0, 1), 1.5) : 0; }

// every joint's margin: 1 is the weight right over the middle of where two
// crates touch, 0 is on the edge, below 0 it tips
export function joints(crates) {
  const out = [];
  let m = 0, mx = 0;
  for (let j = crates.length - 1; j >= 1; j--) {
    const c = crates[j], b = crates[j - 1];
    m += c.m; mx += c.m * c.x;
    const com = mx / m;
    const L = Math.max(c.x - c.w / 2, b.x - b.w / 2), R = Math.min(c.x + c.w / 2, b.x + b.w / 2);
    const half = (R - L) / 2;
    const margin = half > 0 ? Math.min(com - L, R - com) / half : -1;
    out[j] = { margin, com, L, R };
  }
  return out;
}
export function weakest(crates) {
  const js = joints(crates); let w = { j: 0, m: 1 };
  for (let j = 1; j < crates.length; j++) if (js[j].margin < w.m) w = { j, m: js[j].margin };
  return w;
}

export function drop(r) {
  if (r.over || !r.hook || r.fall) return false;
  r.fall = { k: r.hook, x: r.trolley.x, y: topY(r) + CRANE.gap, vy: 0, gust: r.wind.now !== 0 };
  r.hook = null; r.reload = CRANE.reload; r.stats.drops++;
  r.events.push({ type: 'drop', k: r.fall.k, x: r.fall.x });
  return true;
}

function windStep(r, dt) {
  const B = BANDS[bandAt(stacked(r))].wind, w = r.wind;
  if (!B) { w.state = 'calm'; w.now *= Math.exp(-3 * dt); if (Math.abs(w.now) < 0.5) w.now = 0; return; }
  w.t -= dt;
  if (w.t <= 0) {
    if (w.state === 'calm') { w.state = 'warn'; w.t = WIND_WARN; w.dir = rand(r) < 0.5 ? -1 : 1; w.v = range(r, B.v); r.events.push({ type: 'windWarn', dir: w.dir }); }
    else if (w.state === 'warn') { w.state = 'blow'; w.t = range(r, B.blow); r.events.push({ type: 'gust', dir: w.dir, v: w.v }); }
    else { w.state = 'calm'; w.t = range(r, B.calm); r.events.push({ type: 'calm' }); }
  }
  const target = w.state === 'blow' ? w.dir * w.v : 0;
  w.now += (target - w.now) * (1 - Math.exp(-6 * dt));
  if (w.state !== 'blow' && Math.abs(w.now) < 0.5) w.now = 0;
}

export function step(r, dt = DT) {
  if (r.over) return r.events;
  r.t += dt;
  windStep(r, dt);
  // the trolley runs along the jib and turns at the ends
  const T = r.trolley, v = speedAt(stacked(r));
  T.x += T.dir * v * dt;
  if (T.x > CRANE.maxX) { T.x = CRANE.maxX - (T.x - CRANE.maxX); T.dir = -1; }
  if (T.x < CRANE.minX) { T.x = CRANE.minX + (CRANE.minX - T.x); T.dir = 1; }
  // the next crate onto the hook
  if (!r.hook && !r.fall) { r.reload -= dt; if (r.reload <= 0) { r.hook = r.queue.shift(); r.queue.push(nextCargo(r)); r.events.push({ type: 'hook', k: r.hook }); } }
  // the sway: a damped spring, looser when the tower is close to tipping
  const S = r.sway, weakM = clamp(r.weak.m / 0.5, 0, 1);
  const damp = SWAY.dampLow + (SWAY.damp - SWAY.dampLow) * weakM;
  const hf = Math.min(1, stacked(r) / 25);
  S.v += (-SWAY.k * S.s - damp * S.v + r.wind.now * SWAY.wind * hf) * dt;
  S.s += S.v * dt;
  if (Math.abs(S.s) > SWAY.max) { S.s = Math.sign(S.s) * SWAY.max; S.v *= -0.3; }
  // a falling crate, pushed by a gust
  const F = r.fall;
  if (F) {
    F.vy -= GRAVITY * dt; F.y += F.vy * dt; F.x += r.wind.now * dt;
    if (r.wind.now) F.gust = true;
    if (F.y <= topY(r)) land(r);
  }
  return r.events;
}

function land(r) {
  const F = r.fall, C = CARGO[F.k], top = topOf(r);
  r.fall = null;
  const s = swayAt(r);
  let x = F.x - s;
  const off = x - top.x;
  // its own middle has to be over the crate below
  if (Math.abs(off) > top.w / 2) {
    r.lives--; r.streak = 0; r.stats.lost++;
    r.events.push({ type: 'overboard', k: F.k, x: F.x, y: topY(r), side: Math.sign(off) || 1, lives: r.lives });
    if (r.lives <= 0) end(r, 'overboard');
    return;
  }
  const snug = Math.abs(off) <= SNUG;
  if (snug) x = top.x;
  const c = { k: F.k, x, y: topY(r), w: C.w, h: C.h, m: C.m };
  r.crates.push(c);
  const js = joints(r.crates);
  for (let j = 1; j < r.crates.length; j++) {
    if (js[j].margin < 0) {
      const fallen = r.crates.slice(j), pivot = js[j];
      r.toppled = r.crates; // the tower as it stood, for the result and the skyline
      r.crates = r.crates.slice(0, j);
      r.weak = weakest(r.crates);
      r.events.push({ type: 'topple', j, fallen, dir: pivot.com > (pivot.L + pivot.R) / 2 ? 1 : -1, sway: s });
      end(r, 'topple');
      return;
    }
  }
  r.weak = weakest(r.crates);
  // score: a snug streak multiplies everything
  if (snug) { r.streak++; r.stats.snugs++; r.bestStreak = Math.max(r.bestStreak, r.streak); } else r.streak = 0;
  const mult = multFor(r.streak);
  const over = Math.max(0, (x + C.w / 2) - (top.x + top.w / 2), (top.x - top.w / 2) - (x - C.w / 2));
  const daring = !snug && over >= DARING * C.w;
  let pts = (PTS.crate + (snug ? PTS.snug : 0)) * mult;
  if (daring) { pts += PTS.daring * mult; r.stats.daring++; }
  if (r.weak.m < CREAK * 0.75) r.stats.knife++;
  if (F.gust) r.stats.gust++;
  r.score += pts;
  // the landing kicks the sway: harder for heavy crates and big offsets
  r.sway.v += clamp(off, -40, 40) * C.m * SWAY.kick + (snug ? 0 : Math.sign(off) * 6);
  const n = stacked(r), b = bandAt(n);
  r.events.push({ type: 'land', k: F.k, x, y: c.y, snug, daring, pts, mult, streak: r.streak, off, weak: r.weak.m, joint: r.weak.j, creak: r.weak.m < CREAK, n });
  if (b > r.band) { r.band = b; r.score += PTS.band; r.events.push({ type: 'band', band: b, pts: PTS.band }); }
  for (const id of shapesIn(r)) if (!r.shapes.includes(id)) { r.shapes.push(id); r.events.push({ type: 'shape', id }); }
}

function end(r, why) { r.over = true; r.why = why; r.hook = null; r.fall = null; r.events.push({ type: 'end', why }); }

// the shapes the tower makes right now (see SHAPES in data.js)
export function shapesIn(r) {
  const cs = r.crates.slice(1), n = cs.length, out = [];
  if (!n) return out;
  const top = cs[n - 1];
  if (r.streak >= 10) out.push('needle');
  if (n >= 6) {
    const d = []; for (let i = n - 5; i < n; i++) d.push(cs[i].x - cs[i - 1].x);
    if (d.every((v) => Math.abs(v) >= 8) && (d.every((v) => v > 0) || d.every((v) => v < 0))) out.push('stairs');
    if (d.every((v) => Math.abs(v) >= 8) && d.every((v, i) => i === 0 || Math.sign(v) === -Math.sign(d[i - 1]))) out.push('zigzag');
  }
  if (Math.abs(top.x - W / 2) >= 70) out.push('lean');
  if (r.stats.daring >= 3) out.push('ledge');
  if (n >= 12 && cs[n - 3].w <= 48 && cs[n - 2].w > cs[n - 3].w && top.w > cs[n - 2].w) out.push('mushroom');
  if (top.k === 'piano' && n >= 45) out.push('piano');
  if (r.stats.knife >= 5) out.push('knife');
  if (r.stats.gust >= 8) out.push('storm');
  if (n >= 75) out.push('stars');
  return out;
}

// For bots and tests: where a crate dropped now would land, relative to the
// top crate's centre (null if nothing is on the hook).
export function predict(r) {
  if (!r.hook || r.fall || r.over) return null;
  const c = structuredClone(r); c.events = [];
  const top = topOf(c);
  drop(c);
  let guard = 400;
  while (c.fall && guard-- > 0) step(c);
  const e = c.events.find((ev) => ev.type === 'land' || ev.type === 'overboard' || ev.type === 'topple');
  if (!e) return null;
  if (e.type === 'land') return { off: e.off, landed: true, snug: e.snug, toppled: false, weak: e.weak };
  if (e.type === 'topple') return { off: e.fallen[e.fallen.length - 1].x - top.x, landed: true, toppled: true };
  return { off: e.x - swayAt(c) - top.x, landed: false };
}

// Willow's rules, pure (no DOM): bowling a ball, its flight, judging a
// swipe, where the shot goes, the fielders, catches, runs, wickets, the
// chase and the scorebook's stamps. Tested by scripts/willow.test.mjs and
// played by scripts/willow-bot.mjs.
//
// Field coordinates: z runs from the striker's stumps (0) down the pitch to
// the bowler (+), x across it (+ is the off side). A shot's angle is from
// straight down the ground (0) towards the off side (+); behind the
// striker is +-PI.
import {
  RELEASE_Z, RELEASE_Y, CONTACT_Z, STUMPS, BOUNDARY, GRAVITY as G,
  TIMING, WINDOW_SCALE, TIMING_TURN, SHOT, LENGTHS, BOWLERS, FIELDS,
  FIXTURES, SUPER, BATTERS,
} from './data.js';

// ---------- randomness ----------
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const span = (r, [a, b]) => a + (b - a) * r();
function gauss(r) { let u = 0; for (let i = 0; i < 4; i++) u += r(); return (u - 2) / 0.577; }
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function pickW(r, mix) {
  const ks = Object.keys(mix), tot = ks.reduce((s, k) => s + mix[k], 0);
  let x = r() * tot;
  for (const k of ks) { x -= mix[k]; if (x < 0) return k; }
  return ks[ks.length - 1];
}
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export const isSpin = (style) => style === 'offspin' || style === 'legspin';

// ---------- a delivery ----------
// tell: what the bowler's hand shows in the run-up (out / in swing, off /
// leg spin, slower, or straight).
export function makeDelivery(r, bowler) {
  const spin = isSpin(bowler.style);
  let kind = pickW(r, bowler.mix), slower = false;
  if (kind === 'slower') { slower = true; kind = r() < 0.55 ? 'good' : 'full'; }
  const L = LENGTHS[kind];
  const zB = span(r, spin ? L.spin : L.pace);
  const hB = span(r, spin && kind === 'short' ? L.spinH : L.h);
  let kmh = span(r, bowler.kmh);
  if (slower) kmh *= 0.76;
  const line = clamp(0.1 + gauss(r) * bowler.acc, -0.45, 0.7);
  let swing = 0, turn = 0, tell = 'straight';
  if (bowler.style === 'swing') {
    const out = r() < 0.6;
    swing = (out ? 1 : -1) * bowler.swing * span(r, [0.7, 1]);
    tell = out ? 'out' : 'in';
  } else if (bowler.style === 'offspin') { turn = -bowler.spin * span(r, [0.6, 1]); tell = 'off'; }
  else if (bowler.style === 'legspin') { turn = bowler.spin * span(r, [0.6, 1]); tell = 'leg'; }
  if (slower) tell = 'slower';
  return { kind, slower, zB, hB, kmh: Math.round(kmh), v: kmh / 3.6, line, swing, turn, tell, spin, style: bowler.style };
}

// ---------- its flight ----------
// Before the bounce: straight on in z, gravity in y, swing as a sideways
// push. After it: a little slower, rising to hB at the bat, turning by
// `turn`. Aimed so it passes the bat at `line`.
export function flight(d) {
  const v1 = d.v, tb = (RELEASE_Z - d.zB) / v1;
  const vy1 = (0.5 * G * tb * tb - RELEASE_Y) / tb;
  const v2 = v1 * (d.spin ? 0.8 : 0.9);
  const t2 = (d.zB - CONTACT_Z) / v2;
  const vy2 = (d.hB + 0.5 * G * t2 * t2) / t2;
  const tA = tb + t2;
  const x0 = 0.32; // right-arm over the wicket, from the screen's right
  const sw = d.swing, tu = d.turn;
  const vx = (d.line - x0 - 0.5 * sw * tb * tb - (sw * tb + tu) * t2) / (tb + t2);
  const xb = x0 + vx * tb + 0.5 * sw * tb * tb, vxb = vx + sw * tb + tu;
  function pos(t) {
    if (t <= tb) return { x: x0 + vx * t + 0.5 * sw * t * t, y: RELEASE_Y + vy1 * t - 0.5 * G * t * t, z: RELEASE_Z - v1 * t };
    const u = t - tb;
    return { x: xb + vxb * u, y: Math.max(0.035, vy2 * u - 0.5 * G * u * u), z: d.zB - v2 * u };
  }
  const tS = tb + d.zB / v2; // at the stumps
  const s = pos(tS);
  const hitsStumps = Math.abs(s.x) < STUMPS.half && s.y < STUMPS.top;
  return { tb, tA, tS, pos, hitsStumps, bounce: { x: xb, z: d.zB }, at: pos(tA) };
}

// ---------- a match ----------
function fieldFor(bowler, fx) {
  const set = fx && fx.final && !isSpin(bowler.style) ? FIELDS.final : FIELDS[bowler.style];
  return set.map(([deg, r]) => { const a = (deg * Math.PI) / 180; return { a, r, x: r * Math.sin(a), z: r * Math.cos(a) }; });
}
export function dailyFixture(date) {
  const r = rng(hashStr('willow-super-' + date));
  const need = Math.round(span(r, [SUPER.need[0], SUPER.need[1] + 0.99]) - 0.49);
  const pool = SUPER.pool.slice();
  const a = pool.splice(Math.floor(r() * pool.length), 1)[0];
  return { id: 'super', daily: true, date, club: 'Super Over', ground: 'Mapledean Green', need, balls: SUPER.balls, wkts: SUPER.wkts, bowlers: [a], ring: SUPER.ring, kit: '#3a3a6e', sky: 'golden', seed: hashStr(date), note: 'Six balls. Two wickets. Same for everyone today.' };
}
export function newMatch({ fixture, seed, have }) {
  const fx = typeof fixture === 'number' ? FIXTURES[fixture] : fixture;
  const set = fx.set || 120 + fx.need; // their total
  const m = {
    fx, seed: seed >>> 0, rand: rng(seed), shotRand: rng((seed ^ 0x9e3779b9) >>> 0),
    target: fx.need, runs: 0, balls: 0, ballsMax: fx.balls, wktsMax: fx.wkts, wkts: 0,
    base: { runs: set - fx.need, wkts: 10 - fx.wkts, set },
    bat: BATTERS.map((b) => ({ ...b, runs: 0, balls: 0, fours: 0, sixes: 0, out: null })), cur: 0,
    over: [], overs: [], bowlerIdx: 0, bowler: null, field: [],
    ball: null, last: [], perfect: 0, stamps: [], have: have || {}, done: null, log: [],
  };
  setBowler(m);
  return m;
}
function setBowler(m) {
  const id = m.fx.bowlers[m.bowlerIdx % m.fx.bowlers.length];
  m.bowler = { id, ...BOWLERS[id] };
  m.field = fieldFor(m.bowler, m.fx);
}
export const needRuns = (m) => Math.max(0, m.target - m.runs);
export const ballsLeft = (m) => m.ballsMax - m.balls;
export const striker = (m) => m.bat[m.cur];

// the next ball: its delivery and flight
export function nextBall(m) {
  if (m.done) return null;
  const d = makeDelivery(m.rand, m.bowler);
  m.ball = { d, fl: flight(d), n: m.balls };
  return m.ball;
}

// ---------- judging a swipe ----------
export function windowScale(d) {
  let s = 1;
  if (d.kind === 'yorker') s *= WINDOW_SCALE.yorker;
  if (d.spin) s *= WINDOW_SCALE.spin;
  if (d.slower) s *= WINDOW_SCALE.slower;
  return s;
}
export function judge(err, d) {
  const s = windowScale(d), a = Math.abs(err), P = TIMING.perfect * s, Gd = TIMING.good * s;
  if (a <= P) return { tier: 'perfect', q: 1 };
  if (a <= Gd) return { tier: 'good', q: 0.86 - (0.16 * (a - P)) / (Gd - P) };
  if (a <= TIMING.edge * s) return { tier: 'edge', q: 0.42 };
  return { tier: 'miss', q: 0 };
}
// how well a shot in direction `a` suits this ball (line and length)
export function shotFit(d, a, loft) {
  const pref = clamp(d.line * 3.5, -1.3, 1.3);
  const fit = 1 - Math.min(0.45, Math.max(0, Math.abs(a - pref) - 0.6) * 0.3);
  const square = Math.abs(a) >= 0.95;
  let lf;
  if (d.kind === 'short') lf = square ? 1.05 : 0.6;
  else if (d.kind === 'yorker') lf = loft ? 0.55 : Math.abs(a) < 0.7 ? 0.95 : 0.72;
  else if (d.kind === 'full') lf = Math.abs(a) < 1.1 ? 1.05 : 0.88;
  else lf = loft ? 0.88 : 0.95;
  return fit * lf;
}

// ---------- where it goes ----------
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const polar = (a, r) => ({ x: r * Math.sin(a), z: r * Math.cos(a) });
function runsFor(m, dist, at, tBall) {
  // the nearest fielder runs to where the ball stopped; the batters run meanwhile
  let best = 1e9;
  for (const f of m.field) best = Math.min(best, Math.hypot(f.x - at.x, f.z - at.z));
  const tF = SHOT.react + best / SHOT.runSpeed;
  const total = Math.max(tBall, tF) + dist / 32; // and the throw back
  return clamp(Math.floor(total / SHOT.runTime), dist > 14 ? 1 : 0, 3);
}
// a ball along the ground at angle a with speed v
export function groundBall(m, a, v, p, rnd) {
  const dec = SHOT.groundDecel, D = (v * v) / (2 * dec);
  let hit = null;
  m.field.forEach((f, i) => {
    const dd = angDiff(f.a, a), s = f.r * Math.cos(dd), perp = Math.abs(f.r * Math.sin(dd));
    if (s <= 1 || s > Math.min(D, BOUNDARY) + 1) return;
    const disc = v * v - 2 * dec * Math.min(s, D);
    const t = (v - Math.sqrt(Math.max(0, disc))) / dec;
    const reach = SHOT.dive + SHOT.runSpeed * Math.max(0, t - SHOT.react);
    if (perp > reach) return;
    if (p > 0.85 && perp > reach * 0.55 && rnd() < SHOT.misfield) return; // beats the dive
    if (!hit || t < hit.t) hit = { i, t, s, perp };
  });
  if (hit) {
    const runs = hit.s > 50 && hit.perp > 5 ? 2 : hit.s > 34 ? 1 : 0;
    return { kind: 'ground', a, v, stop: hit.s, t: hit.t, fielder: hit.i, runs, four: false, out: null };
  }
  if (D >= BOUNDARY) {
    const t = (v - Math.sqrt(v * v - 2 * dec * BOUNDARY)) / dec;
    return { kind: 'ground', a, v, stop: BOUNDARY, t, fielder: -1, runs: 4, four: true, out: null };
  }
  const at = polar(a, D), t = v / dec;
  return { kind: 'ground', a, v, stop: D, t, fielder: -1, runs: runsFor(m, D, at, t), four: false, out: null };
}
// a ball in the air at angle a carrying `carry` metres
export function airBall(m, a, carry, rnd) {
  const T = 0.8 + carry / 40;
  const land = polar(a, carry);
  if (carry >= BOUNDARY) return { kind: 'air', a, carry, T, catcher: -1, caught: false, dropped: false, runs: 6, six: true, out: null, roll: 0 };
  let best = null;
  m.field.forEach((f, i) => {
    const dl = Math.hypot(f.x - land.x, f.z - land.z);
    const reach = SHOT.dive + SHOT.runSpeed * 0.75 * Math.max(0, T - SHOT.react);
    if (dl > reach) return;
    if (!best || dl < best.dl) best = { i, dl, reach };
  });
  if (best) {
    const c = best.dl < 2.5 ? 0.95 : 0.95 - (0.8 * (best.dl - 2.5)) / Math.max(1, best.reach - 2.5);
    if (rnd() < c) return { kind: 'air', a, carry, T, catcher: best.i, caught: true, dropped: false, runs: 0, six: false, out: 'caught', roll: 0 };
    return { kind: 'air', a, carry, T, catcher: best.i, caught: false, dropped: true, runs: carry > 40 ? 2 : 1, six: false, out: null, roll: 0 };
  }
  const roll = carry * 0.28;
  if (carry + roll >= BOUNDARY) return { kind: 'air', a, carry, T, catcher: -1, caught: false, dropped: false, runs: 4, four: true, six: false, out: null, roll: BOUNDARY - carry };
  const at = polar(a, carry + roll);
  return { kind: 'air', a, carry, T, catcher: -1, caught: false, dropped: false, runs: runsFor(m, carry + roll, at, T + 1.2), six: false, out: null, roll };
}

// ---------- a stroke ----------
// input: { err (s, swipe minus arrival), angle, loft }. Returns what
// happened, without changing the match (apply() does that).
export function evalShot(m, input, rnd) {
  const { d, fl } = m.ball;
  const J = judge(input.err, d);
  const base = { tier: J.tier, err: input.err, early: input.err < 0, swung: true, loft: !!input.loft, kind: d.kind };
  if (J.tier === 'miss') return { ...missOutcome(m), ...base, swung: true, contact: false };
  const a = clamp(input.angle + input.err * TIMING_TURN, -Math.PI, Math.PI);
  const fit = shotFit(d, a, input.loft);
  const p = clamp(J.q * fit, 0, 1.1);
  const topEdge = d.kind === 'short' && input.loft && Math.abs(a) < 0.95 && rnd() < 0.5;
  if (J.tier === 'edge' || topEdge) return { ...edgeOutcome(m, a, input, rnd, topEdge, fl), ...base, contact: true, p };
  const path = input.loft ? airBall(m, a, SHOT.carry[0] + SHOT.carry[1] * p, rnd) : groundBall(m, a, SHOT.groundV[0] + SHOT.groundV[1] * p, p, rnd);
  return { ...base, contact: true, p, angle: a, path, runs: path.runs, out: path.out, how: path.out ? 'caught' : null, catcher: path.catcher };
}
function edgeOutcome(m, a, input, rnd, top, fl) {
  if (top) { // skied off a short ball
    const path = airBall(m, a + (rnd() - 0.5) * 0.6, 18 + rnd() * 16, rnd);
    return { edge: 'top', angle: path.a, path, runs: path.runs, out: path.out, how: path.out ? 'caught' : null, catcher: path.catcher };
  }
  if (input.err >= 0) { // late: off the outside edge, behind on the off side
    const ea = 2.55 + rnd() * 0.45;
    const pace = !isSpin(m.bowler.style);
    const slip = m.field.findIndex((f) => Math.abs(angDiff(f.a, ea)) < 0.3 && f.r < 22);
    const c = slip >= 0 ? 0.5 : pace ? 0.32 : 0.18;
    if (rnd() < c) return { edge: 'outside', angle: ea, path: { kind: 'air', a: ea, carry: slip >= 0 ? m.field[slip].r : 12, T: 0.5, catcher: slip, keeper: slip < 0, caught: true, runs: 0, out: 'caught' }, runs: 0, out: 'caught', how: slip >= 0 ? 'caught at slip' : 'caught behind', catcher: slip };
    const path = groundBall(m, ea, 14 + rnd() * 16, 0.5, rnd);
    return { edge: 'outside', angle: ea, path, runs: path.runs, out: null, how: null };
  }
  // early: inside edge, past the leg stump, or onto the stumps
  if (fl.hitsStumps && rnd() < 0.45) return { edge: 'inside', angle: Math.PI, path: null, runs: 0, out: 'bowled', how: 'played on' };
  const ea = -2.4 - rnd() * 0.5;
  const path = groundBall(m, ea, 12 + rnd() * 16, 0.5, rnd);
  return { edge: 'inside', angle: ea, path, runs: path.runs, out: null, how: null };
}
function missOutcome(m) {
  const { fl } = m.ball;
  if (fl.hitsStumps) return { contact: false, path: null, runs: 0, out: 'bowled', how: 'bowled' };
  return { contact: false, path: null, runs: 0, out: null, how: null };
}
// no swipe at all
export function evalLeave(m) {
  const { d } = m.ball;
  return { ...missOutcome(m), tier: 'leave', swung: false, kind: d.kind, err: 0 };
}

// ---------- applying a result ----------
export function playShot(m, input) { const o = evalShot(m, input, m.shotRand); apply(m, o); return o; }
export function leave(m) { const o = evalLeave(m); apply(m, o); return o; }
export function apply(m, o) {
  const { d, fl } = m.ball, b = striker(m);
  m.balls++; b.balls++;
  o.ballNo = m.balls;
  if (o.tier === 'perfect') m.perfect++;
  const boundary = o.runs === 4 || o.runs === 6;
  if (o.runs) { m.runs += o.runs; b.runs += o.runs; }
  if (o.runs === 4) b.fours++;
  if (o.runs === 6) b.sixes++;
  m.over.push(o.out ? 'W' : o.runs ? String(o.runs) : '•');
  m.last.push(boundary ? 'B' : o.out ? 'W' : 'x'); if (m.last.length > 3) m.last.shift();
  if (o.out) { b.out = o.how || o.out; m.wkts++; if (m.wkts < m.wktsMax) m.cur = Math.min(m.cur + 1, m.bat.length - 1); }
  // stamps
  const st = [];
  const want = (id, cond) => { if (cond && !m.have[id] && !m.stamps.includes(id) && !st.includes(id)) st.push(id); };
  const a = o.angle || 0, ground = o.path && o.path.kind === 'ground';
  want('four', o.runs === 4);
  want('six', o.runs === 6);
  want('drive', o.runs === 4 && ground && d.kind === 'full' && a > 0.2 && a < 1.45 && !o.edge);
  want('hook', boundary && d.kind === 'short' && a < -0.6 && !o.edge);
  want('yorker', d.kind === 'yorker' && o.runs > 0 && o.contact);
  want('sweep', boundary && d.spin && a < -1.6 && !o.edge);
  want('leave', o.tier === 'leave' && d.swing !== 0 && !fl.hitsStumps);
  want('three', m.last.length === 3 && m.last.every((x) => x === 'B'));
  want('sweet', m.perfect >= 5);
  want('fifty', b.runs >= 50);
  // the end
  if (m.runs >= m.target) m.done = 'won';
  else if (m.wkts >= m.wktsMax) m.done = 'lost';
  else if (m.balls >= m.ballsMax) m.done = 'lost';
  if (m.done === 'won') {
    want('lastball', m.balls === m.ballsMax);
    want('spare', m.ballsMax - m.balls >= 6);
    want('nowicket', m.wkts === 0 && !m.fx.daily);
    want('super', !!m.fx.daily);
    want('cup', !!m.fx.final);
  }
  o.stamps = st; m.stamps.push(...st);
  o.done = m.done;
  // a new over: next bowler, new field
  o.overUp = false;
  if (!m.done && m.balls % 6 === 0) { m.overs.push(m.over); m.over = []; m.bowlerIdx++; setBowler(m); o.overUp = true; }
  m.log.push({ kind: d.kind, runs: o.runs, out: o.out, tier: o.tier });
  m.ball = null;
  return o;
}

// ---------- a player that plays itself (bots, tests, the title's demo) ----------
// Looks at the field like a batter would: tries each direction and both
// heights on a fixed stand-in for luck, keeps the best runs for the risk.
// skill.sd: spread of its timing (s); skill.read: 0-1 how well it reads
// line and length (a poor reader aims as if every ball were full and
// straight).
export function choose(m, skill) {
  const { d } = m.ball;
  const need = needRuns(m), left = ballsLeft(m), rate = need / Math.max(1, left);
  const half = () => 0.5;
  let best = null;
  const seen = skill.read >= 1 ? d : { ...d, kind: d.kind === 'short' && skill.read < 0.5 ? 'full' : d.kind, line: d.line * skill.read };
  for (let a = -2.4; a <= 2.41; a += 0.15) {
    for (const loft of [false, true]) {
      const p = 0.9 * shotFit(seen, a, loft);
      const path = loft ? airBall(m, a, SHOT.carry[0] + SHOT.carry[1] * p, half) : groundBall(m, a, SHOT.groundV[0] + SHOT.groundV[1] * p, p, half);
      const risk = path.out ? (rate > 2.2 ? 3 : 8) : 0;
      const val = path.runs - risk + (loft ? -0.15 : 0);
      if (!best || val > best.val) best = { a, loft, val };
    }
  }
  return best;
}
export function botInput(m, skill, r) {
  const c = choose(m, skill);
  const wobble = (r() - 0.5) * (skill.aim || 0.2);
  return { err: gauss(r) * skill.sd + (skill.bias || 0), angle: c.a + wobble, loft: c.loft };
}

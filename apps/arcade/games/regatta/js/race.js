// Regatta's rules, pure and DOM-free (tested by scripts/regatta.test.mjs):
// the wind (shifts, gusts, lulls, wind shadows), the boats (polar speed,
// steering, tacks and gybes, collisions), the course (marks, finish line,
// places) and the rival skippers' AI.
//
// newRace(spec) -> race; then setHelm(race, -1..1) and tack(race) for the
// player, step(race) at STEP, and read race.events.
import { STEP, PXKN, KN_FACTOR, NOGO, POLAR, BOAT, MAN, ROUND_R, MARK_R, SHADOW, BUMP, GROUND, GUST, END, POINTS,
  SKIPPERS, VENUES, WINDS, SEASONS, DAILY_SKILL, VENUE_ORDER } from './data.js';

export { STEP };
const D2R = Math.PI / 180;
export const TAU = Math.PI * 2;
export function angDiff(a, b) { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// share of best speed at an angle off the wind (degrees, 0-180)
export function polar(deg) {
  const a = Math.abs(deg);
  if (a < NOGO) return 0;
  for (let i = 1; i < POLAR.length; i++) {
    const [a1, v1] = POLAR[i];
    if (a <= a1) { const [a0, v0] = POLAR[i - 1]; return v0 + (v1 - v0) * (a - a0) / (a1 - a0); }
  }
  return POLAR[POLAR.length - 1][1];
}
// the best angle to sail upwind (most speed made good toward the wind)
export const UPWIND = (() => { let best = 0, ba = 45; for (let a = 32; a <= 70; a += 0.5) { const v = polar(a) * Math.cos(a * D2R); if (v > best) { best = v; ba = a; } } return ba; })();
export const fullSpeed = (kn) => kn * KN_FACTOR * PXKN; // px/s on a beam reach

// ---------- building a race ----------
// spec: { venue, wind, skill, seed, mode, label }
export function seasonSpec(si, ri, seed) {
  const s = SEASONS[si], [venue, wind] = s.races[ri];
  return { mode: 'season', season: si, race: ri, venue, wind, skill: s.skill, seed: seed ?? (si * 100 + ri + 1) * 7919 };
}
export function dailySeed(date) { let h = 2166136261; for (const ch of date) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function dailySpec(date) {
  const seed = dailySeed(date), r = rng(seed);
  const venue = VENUE_ORDER[1 + Math.floor(r() * (VENUE_ORDER.length - 1))];
  const wind = ['gusty', 'shifty', 'fresh', 'storm'][Math.floor(r() * 4)];
  return { mode: 'daily', venue, wind, skill: DAILY_SKILL, seed, date };
}

export function newRace(spec) {
  const V = VENUES[spec.venue], W = WINDS[spec.wind], r = rng(spec.seed || 1);
  const dir0 = V.dir * D2R;
  const race = {
    spec, V, W, r, t: 0, phase: 'count', count: 3, events: [], over: false, endT: null, youDoneT: null, allDoneT: null,
    wind: { dir0, dir: dir0, kn: W.kn, ph1: r() * TAU, ph2: r() * TAU, lastSaid: dir0 },
    gusts: [], marks: V.marks.map(([x, y]) => ({ x, y })), line: { a: { x: V.line[0][0], y: V.line[0][1] }, b: { x: V.line[1][0], y: V.line[1][1] } },
    land: [...V.land.map((l) => ({ x: l.x, y: l.y, r: l.r })), ...V.rocks.map((l) => ({ x: l.x, y: l.y, r: l.r, rock: true }))],
    boats: [], finished: [], helm: 0, order: [],
  };
  race.avoid = avoidCircles(race.land);
  // the route: each mark in turn, then the finish line
  race.route = race.marks.map((m, i) => i);
  race.route.push(-1);
  // distance along the course, for places mid-race
  const pts = [{ x: 0, y: 0 }, ...race.route.map((i) => (i < 0 ? mid(race.line) : race.marks[i]))];
  race.cum = [0]; for (let i = 1; i < pts.length; i++) race.cum.push(race.cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  race.legFrom = pts;
  // gusts and lulls, spread over the water
  const [bx0, by0, bx1, by1] = V.bounds;
  for (let i = 0; i < W.gusts; i++) {
    const lull = r() < 0.4;
    race.gusts.push({ x: bx0 + r() * (bx1 - bx0), y: by0 + r() * (by1 - by0), r: 120 + r() * 90, k: lull ? W.gk[0] * (0.75 + r() * 0.25) : W.gk[1] * (0.75 + r() * 0.25), id: i, rot: r() * TAU });
  }
  // the fleet, in a row behind the line
  const slots = [0.18, 0.4, 0.62, 0.84];
  for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
  const sk = spec.skill || SEASONS[0].skill;
  SKIPPERS.forEach((S, i) => {
    const L = race.line, k = slots[i];
    const x = L.a.x + (L.b.x - L.a.x) * k, y = L.a.y + (L.b.y - L.a.y) * k + 46;
    const b = { i, id: S.id, S, x, y, px: x, py: y, h: 0, v: 0, turn: 0, man: null, leg: 0, done: false, place: 0, finishT: 0,
      ws: W.kn, twa: 0, shade: 0, gust: 0, tacks: 0, gybes: 0, bumps: {}, groundCD: 0, markCD: 0, progress: 0, irons: false, you: i === 0,
      eff: 1, ai: null, rounded: 0 };
    if (!b.you) {
      const A = S.ai;
      b.eff = clamp(sk.eff + A.eff, 0.6, 1.02);
      b.ai = { ...A, err: sk.err * A.err, react: sk.react, tackLoss: sk.tackLoss, errNow: 0, errT: 0, thinkT: r() * 0.3, lastTack: -10, want: 0, wantT: 0, desired: 0 };
    }
    race.boats.push(b);
  });
  race.boats.forEach((b) => { b.h = startHeading(race, b); });
  updateWind(race, 0);
  race.boats.forEach((b) => localWind(race, b));
  return race;
}
// Circles the AI steers round: islands made of a few small circles, and rocks
// with too narrow a gap to beat through, count as one; big coastlines stay as
// their parts.
function avoidCircles(land) {
  const used = new Set(), out = [];
  land.forEach((l, i) => {
    if (used.has(i)) return;
    const group = [l]; used.add(i);
    for (let k = 0; k < group.length; k++) land.forEach((m, j) => { if (!used.has(j) && Math.hypot(m.x - group[k].x, m.y - group[k].y) < m.r + group[k].r + 130) { group.push(m); used.add(j); } });
    const cx = group.reduce((a, g) => a + g.x, 0) / group.length, cy = group.reduce((a, g) => a + g.y, 0) / group.length;
    const R = Math.max(...group.map((g) => Math.hypot(g.x - cx, g.y - cy) + g.r));
    if (group.length > 1 && R < 320) out.push({ x: cx, y: cy, r: R });
    else group.forEach((g) => out.push(g));
  });
  return out;
}
function mid(L) { return { x: (L.a.x + L.b.x) / 2, y: (L.a.y + L.b.y) / 2 }; }
function startHeading(race, b) {
  const t = targetPoint(race, b), brg = Math.atan2(t.y - b.y, t.x - b.x), r = angDiff(brg, race.wind.dir);
  if (Math.abs(r) >= UPWIND * D2R) return brg;
  return race.wind.dir + (b.x > 0 ? -1 : 1) * UPWIND * D2R; // start on the tack that heads for the middle
}

// ---------- wind ----------
export const windTo = (race) => race.wind.dir + Math.PI;
function updateWind(race, dt) {
  const W = race.W, w = race.wind;
  w.dir = w.dir0 + (W.shift * D2R) * (Math.sin(TAU * race.t / W.per + w.ph1) * 0.8 + Math.sin(TAU * race.t / (W.per * 0.41) + w.ph2) * 0.3);
  const to = windTo(race), vx = Math.cos(to) * GUST.drift, vy = Math.sin(to) * GUST.drift;
  const [bx0, by0, bx1, by1] = race.V.bounds, cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, ext = Math.max(bx1 - bx0, by1 - by0) / 2 + 200;
  for (const g of race.gusts) {
    g.x += vx * dt; g.y += vy * dt;
    const along = (g.x - cx) * Math.cos(to) + (g.y - cy) * Math.sin(to);
    if (along > ext) { // blown off the course: a new one comes in upwind
      const cross = (race.r() * 2 - 1) * ext;
      g.x = cx - Math.cos(to) * ext - Math.sin(to) * cross; g.y = cy - Math.sin(to) * ext + Math.cos(to) * cross;
      g.r = 120 + race.r() * 90;
    }
  }
  // tell the player when the wind has swung a noticeable amount
  const d = angDiff(w.dir, w.lastSaid);
  if (Math.abs(d) > 6 * D2R && race.phase === 'race') { w.lastSaid = w.dir; race.events.push({ type: 'shift', dir: d > 0 ? 'right' : 'left' }); }
}
// gusts and lulls at a point: a factor on the wind speed
export function gustAt(race, x, y) {
  let f = 0;
  for (const g of race.gusts) {
    const d2 = ((x - g.x) ** 2 + (y - g.y) ** 2) / (g.r * g.r);
    if (d2 < 1) { const k = 1 - d2; f += g.k * k * k; }
  }
  return clamp(f, -0.55, 0.6);
}
// how much of the wind boat b loses to boats upwind of it (0-1)
export function shadeOn(race, b) {
  const to = windTo(race), cx = Math.cos(to), cy = Math.sin(to);
  let s = 0;
  for (const o of race.boats) {
    if (o === b || o.done) continue;
    const dx = b.x - o.x, dy = b.y - o.y, along = dx * cx + dy * cy;
    if (along <= 10 || along > SHADOW.len) continue;
    const lat = Math.abs(dx * cy - dy * cx), wdt = SHADOW.width + along * SHADOW.spread;
    if (lat < wdt) s = Math.max(s, (1 - along / SHADOW.len) * (1 - (lat / wdt) ** 2));
  }
  return s;
}
function localWind(race, b) {
  b.gust = gustAt(race, b.x, b.y);
  b.shade = shadeOn(race, b);
  b.ws = race.wind.kn * (1 + b.gust) * (1 - SHADOW.cut * b.shade);
  b.twa = angDiff(b.h, race.wind.dir) / D2R; // signed: + means wind on the left (port tack)
}

// ---------- the course ----------
export function targetPoint(race, b) {
  const ri = race.route[Math.min(b.leg, race.route.length - 1)];
  if (ri >= 0) return race.marks[ri];
  // aim for the nearest point of the middle of the finish line
  const L = race.line, ax = L.a.x, ay = L.a.y, ex = L.b.x - ax, ey = L.b.y - ay;
  const k = clamp(((b.x - ax) * ex + (b.y - ay) * ey) / (ex * ex + ey * ey), 0.25, 0.75);
  return { x: ax + ex * k, y: ay + ey * k };
}
export const onFinishLeg = (race, b) => race.route[b.leg] === -1;
function crossesLine(L, x0, y0, x1, y1) {
  const d = (x1 - x0) * (L.b.y - L.a.y) - (y1 - y0) * (L.b.x - L.a.x);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((L.a.x - x0) * (L.b.y - L.a.y) - (L.a.y - y0) * (L.b.x - L.a.x)) / d;
  const u = ((L.a.x - x0) * (y1 - y0) - (L.a.y - y0) * (x1 - x0)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}
export function progressOf(race, b) {
  if (b.done) return 1e7 - b.place;
  const t = targetPoint(race, b), leg = Math.min(b.leg, race.route.length - 1);
  const len = race.cum[leg + 1] - race.cum[leg];
  return race.cum[leg] + Math.max(-200, len - Math.hypot(t.x - b.x, t.y - b.y));
}

// ---------- controls ----------
export function setHelm(race, v) { race.helm = clamp(v, -1, 1); }
// tack (upwind) or gybe (downwind) across to the same angle on the other side
export function tack(race, b) {
  b = b || race.boats[0];
  if (b.man || b.done || race.phase !== 'race') return false;
  const r = angDiff(b.h, race.wind.dir), upwind = Math.abs(r) < Math.PI / 2;
  let rr = -r;
  if (upwind && Math.abs(rr) < MAN.minAngle * D2R) rr = (r > 0 ? -1 : 1) * UPWIND * D2R;
  b.man = { to: race.wind.dir + rr, dir: upwind ? -Math.sign(r || 1) : Math.sign(r || 1), kind: upwind ? 'tack' : 'gybe', t: 0 };
  if (upwind) b.tacks++; else b.gybes++;
  race.events.push({ type: b.man.kind, b: b.i });
  return true;
}

// ---------- the AI ----------
// where to head: the target, or a point beside an island in the way
export function aiTarget(race, b) {
  let t = targetPoint(race, b);
  for (let pass = 0; pass < 3; pass++) {
    let best = null, bd = Infinity;
    const ex = t.x - b.x, ey = t.y - b.y, L = Math.hypot(ex, ey) || 1;
    for (const l of race.avoid) {
      const R = l.r + 45, u = ((l.x - b.x) * ex + (l.y - b.y) * ey) / (L * L);
      if (u <= 0 || u >= 1) continue;
      const cx = b.x + ex * u, cy = b.y + ey * u, d = Math.hypot(l.x - cx, l.y - cy);
      if (d < R && u * L < bd) { bd = u * L; best = { l, cx, cy }; }
    }
    if (!best) return t;
    let nx = best.cx - best.l.x, ny = best.cy - best.l.y, nl = Math.hypot(nx, ny);
    if (nl < 1) { nx = -ey; ny = ex; nl = L; }
    t = { x: best.l.x + nx / nl * (best.l.r + 90), y: best.l.y + ny / nl * (best.l.r + 90) };
  }
  return t;
}
function aiThink(race, b) {
  const A = b.ai, w = race.wind.dir, up = UPWIND * D2R;
  if (race.t > A.errT) { A.errT = race.t + 2 + race.r() * 2; A.errNow = (race.r() * 2 - 1) * A.err * D2R; }
  const t = aiTarget(race, b), brg = Math.atan2(t.y - b.y, t.x - b.x), r = angDiff(brg, w);
  const side = Math.sign(angDiff(b.h, w)) || 1;
  const canTack = race.t - A.lastTack > 3.5 && !b.man;
  let desired;
  if (Math.abs(r) >= up + 3 * D2R) {
    desired = brg; // can sail straight there
  } else {
    // beating: hold this tack's best angle until it's time to tack
    desired = w + side * up;
    const rr = side * r; // >0: the mark is on this side of the wind
    let go = false;
    if (rr < -(up - A.lay * D2R)) go = true;                                   // reached the layline
    const from = race.legFrom[Math.min(b.leg, race.legFrom.length - 1)];
    const lx = t.x - from.x, ly = t.y - from.y, ll = Math.hypot(lx, ly) || 1;
    const off = ((b.x - from.x) * ly - (b.y - from.y) * lx) / ll;            // signed distance off the straight line
    const hx = Math.cos(b.h), hy = Math.sin(b.h), away = (hx * ly - hy * lx) / ll;
    if (Math.abs(off) > A.corridor && Math.sign(off) === Math.sign(away)) go = true; // too far out to one side
    const here = Math.abs(angDiff(w + side * up, brg)), there = Math.abs(angDiff(w - side * up, brg));
    if (here - there > A.shift * D2R) go = true;                               // a shift favours the other tack
    if (A.gusty) {
      const look = 260, g1 = gustAt(race, b.x + Math.cos(w + side * up) * look, b.y + Math.sin(w + side * up) * look);
      const g2 = gustAt(race, b.x + Math.cos(w - side * up) * look, b.y + Math.sin(w - side * up) * look);
      if (g2 - g1 > 0.18 && here - there > -25 * D2R) go = true;
    }
    if (go && canTack) { A.want = 1; A.wantT = race.t + A.react; }
  }
  // keep off land, rocks and marks we are not rounding
  const block = blockedAhead(race, b, b.h);
  if (block) {
    const r2 = angDiff(b.h, w);
    if (Math.abs(r2) < up + 12 * D2R) { if (!b.man && race.t - A.lastTack > 1.2) { A.want = 1; A.wantT = race.t; } }
    else desired = b.h + (angDiff(Math.atan2(block.y - b.y, block.x - b.x), b.h) > 0 ? -0.9 : 0.9);
  }
  // a boat right ahead: ease round it
  for (const o of race.boats) {
    if (o === b || o.done) continue;
    const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy);
    if (d < 60 && Math.abs(angDiff(Math.atan2(dy, dx), b.h)) < 0.5) { desired += angDiff(Math.atan2(dy, dx), b.h) > 0 ? -0.35 : 0.35; break; }
  }
  A.desired = desired + A.errNow;
  if (A.want && race.t >= A.wantT && !b.man && race.t - A.lastTack > 1.2) {
    A.want = 0;
    if (tack(race, b)) A.lastTack = race.t;
  }
}
function blockedAhead(race, b, h) {
  for (const k of [45, 100, 160, 220]) {
    const x = b.x + Math.cos(h) * k, y = b.y + Math.sin(h) * k, [x0, y0, x1, y1] = race.V.bounds;
    if (x < x0 + 20 || x > x1 - 20 || y < y0 + 20 || y > y1 - 20) return { x, y }; // the edge of the course
    for (const l of race.land) if ((x - l.x) ** 2 + (y - l.y) ** 2 < (l.r + 26) ** 2) return l;
    const ri = race.route[b.leg], prev = b.leg > 0 ? race.marks[race.route[b.leg - 1]] : null;
    for (let i = 0; i < race.marks.length; i++) {
      if (i === ri) continue;
      const m = race.marks[i];
      if (prev && Math.hypot(m.x - prev.x, m.y - prev.y) < 5) continue; // the mark just rounded (or one on the same spot)
      if ((x - m.x) ** 2 + (y - m.y) ** 2 < 30 * 30) return m;
    }
  }
  return null;
}
function aiHelm(race, b) {
  const A = b.ai, w = race.wind.dir, diff = angDiff(A.desired, b.h);
  // a desired heading across the wind needs a tack, not the helm
  const sNow = Math.sign(angDiff(b.h, w)), sWant = Math.sign(angDiff(A.desired, w));
  if (sNow !== sWant && Math.abs(angDiff(b.h, w)) < Math.PI / 2 && Math.abs(angDiff(A.desired, w)) < Math.PI / 2) {
    if (race.t - A.lastTack > 1.2 && tack(race, b)) A.lastTack = race.t;
    return 0;
  }
  // the short way round would steer head to wind (and stall there): tack
  // across instead, or bear away while the last tack settles
  const toWind = angDiff(w, b.h);
  if (Math.sign(toWind) === Math.sign(diff) && Math.abs(toWind) < Math.abs(diff)) {
    if (!b.man && race.t - A.lastTack > 1.2 && tack(race, b)) { A.lastTack = race.t; return 0; }
    if (Math.abs(toWind) < (NOGO + 15) * D2R) return -Math.sign(toWind);
  }
  return clamp(diff * 2.6, -1, 1);
}

// ---------- one step ----------
export function step(race, dt = STEP) {
  race.t += dt;
  updateWind(race, dt);
  if (race.phase === 'count') {
    const before = Math.ceil(race.count);
    race.count -= dt;
    if (Math.ceil(race.count) !== before && race.count > 0) race.events.push({ type: 'count', n: Math.ceil(race.count) });
    race.boats.forEach((b) => localWind(race, b));
    if (race.count <= 0) { race.phase = 'race'; race.events.push({ type: 'gun' }); race.wind.lastSaid = race.wind.dir; }
    return;
  }
  if (race.phase !== 'race') return;
  for (const b of race.boats) {
    b.px = b.x; b.py = b.y;
    localWind(race, b);
    if (b.done) { b.v *= Math.pow(0.4, dt); b.h += 0.3 * dt; b.x += Math.cos(b.h) * b.v * dt; b.y += Math.sin(b.h) * b.v * dt; continue; }
    if (b.ai) { b.ai.thinkT -= dt; if (b.ai.thinkT <= 0) { b.ai.thinkT = 0.2; aiThink(race, b); } }
    // helm or maneuver
    let turnRate = 0;
    const steer = BOAT.turn * (BOAT.steerMin + (1 - BOAT.steerMin) * clamp(b.v / (fullSpeed(race.wind.kn) * 0.6), 0, 1));
    if (b.man) {
      b.man.t += dt;
      const before = angDiff(b.man.to, b.h);
      b.h += b.man.dir * MAN.rate * dt;
      const after = angDiff(b.man.to, b.h);
      if (Math.sign(before) !== Math.sign(after) && Math.abs(before) < 1.5 || b.man.t > 2.5) {
        b.h = b.man.to;
        const loss = b.man.kind === 'tack' ? MAN.tackLoss * (b.ai ? b.ai.tackLoss : 1) : MAN.gybeLoss;
        b.v *= 1 - loss; b.man = null;
      }
      turnRate = MAN.rate;
      b.turn = 0;
    } else {
      b.turn = b.ai ? aiHelm(race, b) : race.helm;
      b.h += b.turn * steer * dt;
      turnRate = Math.abs(b.turn) * steer;
    }
    b.h = angDiff(b.h, 0);
    b.twa = angDiff(b.h, race.wind.dir) / D2R;
    // speed
    const target = b.ws * KN_FACTOR * PXKN * polar(b.twa) * b.eff;
    b.v += (target - b.v) * (target > b.v ? BOAT.accUp : BOAT.accDn) * dt;
    const inIrons = Math.abs(b.twa) < NOGO;
    if (inIrons) b.v = Math.max(0, b.v - BOAT.irons * dt);
    b.v = Math.max(0, b.v - b.v * BOAT.turnDrag * (turnRate / BOAT.turn) * dt);
    if (b.you && inIrons && !b.man && b.v < 25 && !b.irons) race.events.push({ type: 'irons' });
    b.irons = inIrons && !b.man;
    b.x += Math.cos(b.h) * b.v * dt; b.y += Math.sin(b.h) * b.v * dt;
    collide(race, b, dt);
    // rounding marks, then the finish
    const ri = race.route[b.leg];
    if (ri >= 0) {
      const m = race.marks[ri];
      if ((b.x - m.x) ** 2 + (b.y - m.y) ** 2 < ROUND_R * ROUND_R) {
        b.leg++; b.rounded++;
        race.events.push({ type: 'mark', b: b.i, mark: ri, finishNext: race.route[b.leg] === -1 });
      }
    } else if (crossesLine(race.line, b.px, b.py, b.x, b.y)) {
      b.done = true; b.finishT = race.t; race.finished.push(b); b.place = race.finished.length;
      race.events.push({ type: 'finish', b: b.i, place: b.place });
      if (b.you) race.youDoneT = race.t;
    }
  }
  bumpBoats(race, dt);
  // places
  const prev = race.order.slice();
  race.boats.forEach((b) => { b.progress = progressOf(race, b); });
  race.order = race.boats.slice().sort((a, b) => b.progress - a.progress).map((b) => b.i);
  const you = race.order.indexOf(0), was = prev.indexOf(0);
  if (was >= 0 && you !== was && race.t > 5) race.events.push({ type: you < was ? 'pass' : 'passed', place: you + 1 });
  // the end: soon after you finish, or a while after everyone else has
  if (!race.allDoneT && race.boats.every((b) => b.done || b.you)) race.allDoneT = race.t;
  if ((race.youDoneT !== null && (race.t - race.youDoneT > END.afterYou || race.boats.every((b) => b.done)))
    || (race.allDoneT && !race.boats[0].done && race.t - race.allDoneT > END.afterAll) || race.t > END.maxT) finishRace(race);
}

function collide(race, b, dt) {
  b.groundCD = Math.max(0, b.groundCD - dt); b.markCD = Math.max(0, b.markCD - dt);
  for (const l of race.land) {
    const dx = b.x - l.x, dy = b.y - l.y, d = Math.hypot(dx, dy), min = l.r + BOAT.r;
    if (d < min) {
      const nx = dx / (d || 1), ny = dy / (d || 1);
      b.x = l.x + nx * min; b.y = l.y + ny * min;
      b.v = Math.min(b.v, GROUND.slow);
      if (!b.groundCD) { b.groundCD = GROUND.cd; race.events.push({ type: 'aground', b: b.i, x: b.x - nx * BOAT.r, y: b.y - ny * BOAT.r, rock: !!l.rock }); }
    }
  }
  for (const m of race.marks) {
    const dx = b.x - m.x, dy = b.y - m.y, d = Math.hypot(dx, dy), min = MARK_R + BOAT.r;
    if (d < min) {
      b.x = m.x + dx / (d || 1) * min; b.y = m.y + dy / (d || 1) * min;
      if (!b.markCD) { b.markCD = 0.8; b.v *= 0.6; race.events.push({ type: 'markHit', b: b.i, x: m.x, y: m.y }); }
    }
  }
  const [bx0, by0, bx1, by1] = race.V.bounds;
  if (b.x < bx0) b.x += (bx0 - b.x) * Math.min(1, dt * 3); if (b.x > bx1) b.x -= (b.x - bx1) * Math.min(1, dt * 3);
  if (b.y < by0) b.y += (by0 - b.y) * Math.min(1, dt * 3); if (b.y > by1) b.y -= (b.y - by1) * Math.min(1, dt * 3);
}
// boats bounce apart; a pair is immune to each other for a moment after a
// hit so a bump can't repeat every frame (see apps/arcade/CLAUDE.md)
function bumpBoats(race, dt) {
  const B = race.boats;
  for (const b of B) for (const k in b.bumps) { b.bumps[k] -= dt; if (b.bumps[k] <= 0) delete b.bumps[k]; }
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i], b = B[j];
    if (a.done || b.done) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = BOAT.r * 2;
    if (d >= min) continue;
    const nx = dx / (d || 1), ny = dy / (d || 1), push = (min - d) / 2;
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    if (!a.bumps[b.i]) {
      a.bumps[b.i] = BUMP.cd; b.bumps[a.i] = BUMP.cd;
      a.v *= BUMP.keep; b.v *= BUMP.keep;
      race.events.push({ type: 'bump', a: a.i, b: b.i, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

function finishRace(race) {
  if (race.over) return;
  race.over = true; race.phase = 'done';
  // boats still sailing are placed by how far round the course they got
  const rest = race.boats.filter((b) => !b.done).sort((a, b) => progressOf(race, b) - progressOf(race, a));
  rest.forEach((b) => { b.place = race.finished.length + 1; race.finished.push(b); b.dnf = true; });
  race.results = race.finished.map((b) => ({ i: b.i, id: b.id, place: b.place, t: b.dnf ? null : b.finishT, pts: POINTS[b.place - 1] }));
  race.events.push({ type: 'over' });
}

// ---------- reading the state ----------
export const youOf = (race) => race.boats[0];
export function placeOf(race, i) { return race.order.indexOf(i) + 1; }
// a word for how the boat is sailing
export function trimWord(b) {
  const a = Math.abs(b.twa);
  if (b.man) return b.man.kind === 'tack' ? 'Tacking' : 'Gybing';
  if (a < NOGO) return 'In irons!';
  if (a < 39) return 'Pinching';
  if (a <= 54) return 'In the groove';
  if (a < 75) return 'Close reach';
  if (a < 120) return 'Beam reach';
  if (a < 160) return 'Broad reach';
  return 'Running';
}
export const knots = (v) => v / PXKN;
export { D2R };

// Bots (tests, the balance script and the title screen) sail the player's
// boat with the rivals' AI. `skill` 1 sails like a sharp player; lower is
// sloppier (wobblier helm, slow to tack, poor angles).
export function autopilot(race, skill = 1, style = { shift: 8, lay: 2, corridor: 340, gusty: 1 }) {
  const b = race.boats[0];
  b.ai = { ...style, err: (1 - skill) * 22 + 1.5, react: 0.15 + (1 - skill) * 1.6, tackLoss: 1 + (1 - skill) * 0.8,
    errNow: 0, errT: 0, thinkT: 0, lastTack: -10, want: 0, wantT: 0, desired: b.h };
  b.eff = 1 - (1 - skill) * 0.16;
  return b;
}

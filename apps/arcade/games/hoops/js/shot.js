// Hoops' rules, pure (no DOM): a shootaround on one court. Front-on 2D: the
// ball is a real projectile (gravity, the flick's launch speed, the court's
// wind), the rim is two small round points with open air between them, and
// the board is solid only outside the rim's opening. A basket is a downward
// crossing of the rim line inside the gap, not a touch.
//
// newGame({ ci, seed, have }) -> game; flick(game, dx, dy); step(game);
// read and clear game.events. Fixed step STEP. Deterministic for a seed and
// the same flicks at the same steps.
import {
  W, STEP, GRAVITY, BALL_Y, FLOOR_Y, HOOP_X, HOOP_Y, BALL_R, RIM, BOARD, FLICK, PERFECT_VY,
  TIME, RETURN, SPOTS, MULT, SWISH_BONUS, CALL_BONUS, TRICK, CALLS, CALL_SHOTS,
  COURTS, MOVE_RAMP, MOVE_AFTER,
} from './data.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// seeded random, its state kept in the game so a game can be cloned
function rand(g) {
  let t = (g.rs = (g.rs + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function newGame({ ci = 0, seed = 1, have = {} } = {}) {
  const court = COURTS[ci];
  const g = {
    ci, rs: seed | 0, t: 0, timeLeft: TIME, buzzer: false, over: false,
    score: 0, streak: 0, mult: 1, swishRun: 0, world: [],
    spot: 2, dir: 1, ready: false, returnT: 0.6,
    ball: null, loose: [],
    hoop: { x: HOOP_X, y: HOOP_Y, vx: 0, vy: 0, px: 0, py: 0, ax: 0, ay: 0 },
    makesHere: 0, wind: 0, call: null, calls: 0,
    stats: { shots: 0, makes: 0, swishes: 0, bestStreak: 0, calls: 0, tricks: {} },
    have: Object.assign({}, have), stickers: [],
    events: [],
  };
  g.court = court;
  return g;
}

export function multFor(streak) { let m = 1; for (const s of MULT) if (streak >= s.at) m = s.m; return m; }

// The launch velocity for a flick of (dx, dy) screen px in the frame.
export function launchVelocity(dx, dy) {
  const up = Math.max(-dy, 0);
  const ratio = clamp(up / FLICK.ref, FLICK.minRatio, FLICK.maxRatio);
  return { vx: clamp(dx * FLICK.sensX, -FLICK.maxVX, FLICK.maxVX), vy: -Math.sqrt(ratio) * PERFECT_VY, ratio };
}
export function isFlick(dx, dy) { return Math.hypot(dx, dy) >= FLICK.min && dy < -6; }

export function canShoot(g) { return g.ready && !g.ball && !g.over && !g.buzzer; }

export function flick(g, dx, dy) {
  if (!canShoot(g) || !isFlick(dx, dy)) return false;
  const v = launchVelocity(dx, dy), sp = SPOTS[g.spot];
  g.ball = {
    x: sp.x, y: BALL_Y, vx: v.vx, vy: v.vy, age: 0, spin: 0, prevY: BALL_Y,
    rimHits: 0, board: false, apexY: BALL_Y, scored: false, sinkT: 0, reachedRim: false,
    spot: g.spot, wind: g.wind, rimCool: 0,
  };
  g.ready = false;
  g.events.push({ type: 'launch', ratio: v.ratio, x: sp.x });
  return true;
}

function pickCall(g) {
  const list = Object.entries(CALLS).filter(([id, c]) => {
    if (c.need === 'move' && !g.court.move) return false;
    if (c.need === 'wind' && !g.court.wind) return false;
    return !g.call || g.call.id !== id;
  });
  let r = rand(g) * list.reduce((s, [, c]) => s + c.w, 0);
  for (const [id, c] of list) { r -= c.w; if (r <= 0) return id; }
  return list[list.length - 1][0];
}
function newCall(g) {
  g.call = { id: pickCall(g), left: CALL_SHOTS };
  g.events.push({ type: 'call', id: g.call.id });
}

function newWind(g) {
  if (!g.court.wind) { g.wind = 0; return; }
  const s = rand(g) < 0.5 ? -1 : 1;
  // never quite calm, sometimes strong
  g.wind = Math.round(s * lerp(0.2, 1, rand(g)) * g.court.wind);
  g.events.push({ type: 'wind', wind: g.wind });
}

function updateHoop(g) {
  const h = g.hoop, m = g.court.move, ox = h.x, oy = h.y;
  if (m && g.makesHere >= MOVE_AFTER) {
    const k = clamp((g.makesHere - MOVE_AFTER) / MOVE_RAMP, 0, 1);
    // ease the amplitude so a make never makes the hoop jump
    h.ax += (lerp(m.ax, m.ax1, k) - h.ax) * Math.min(1, STEP * 1.5);
    h.ay += (lerp(m.ay, m.ay1, k) - h.ay) * Math.min(1, STEP * 1.5);
    h.px += lerp(m.sx, m.sx1, k) * STEP;
    if (m.ay) h.py += lerp(m.sy, m.sy1, k) * STEP;
    h.x = HOOP_X + Math.sin(h.px) * h.ax;
    h.y = HOOP_Y + Math.sin(h.py) * h.ay;
  }
  h.vx = (h.x - ox) / STEP; h.vy = (h.y - oy) / STEP;
}

export function rimPoints(g) { return [{ x: g.hoop.x - RIM.half, y: g.hoop.y }, { x: g.hoop.x + RIM.half, y: g.hoop.y }]; }
export const boardBottom = (g) => g.hoop.y - BOARD.gap;
export const boardTop = (g) => boardBottom(g) - BOARD.h;

function rimCollide(g, b, pt, rest) {
  const dx = b.x - pt.x, dy = b.y - pt.y, min = BALL_R + RIM.pointR, d = Math.hypot(dx, dy);
  if (d >= min || d < 1e-4) return false;
  const nx = dx / d, ny = dy / d;
  b.x += nx * (min - d); b.y += ny * (min - d);
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) { b.vx -= (1 + rest) * vn * nx; b.vy -= (1 + rest) * vn * ny; }
  // a little energy bleeds off every touch, so a grazing shot can catch,
  // wobble and drop in or roll off, not carom cleanly every time
  b.vx *= 0.94; b.vy *= 0.985;
  return true;
}
// The board stands behind the rim: only its wings outside the rim's opening
// are solid, so a shot dropping through the gap never touches it.
function boardCollide(g, b) {
  if (Math.abs(b.x - g.hoop.x) < BOARD.corridor) return false;
  const l = g.hoop.x - BOARD.half, r = g.hoop.x + BOARD.half, t = boardTop(g), bt = boardBottom(g);
  const cx = clamp(b.x, l, r), cy = clamp(b.y, t, bt), dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
  if (d >= BALL_R || d < 1e-4) return false;
  const nx = dx / d, ny = dy / d;
  b.x += nx * (BALL_R - d); b.y += ny * (BALL_R - d);
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) { b.vx -= (1 + BOARD.rest) * vn * nx; b.vy -= (1 + BOARD.rest) * vn * ny; }
  return true;
}

function stepBall(g) {
  const b = g.ball;
  if (b.scored) {
    b.sinkT += STEP; b.y += 110 * STEP; b.x += (g.hoop.x - b.x) * Math.min(1, STEP * 10); b.spin += 3 * STEP;
    if (b.sinkT > 0.18) resolve(g, true);
    return;
  }
  b.prevY = b.y; b.age += STEP;
  b.vx += b.wind * STEP;
  b.vy += GRAVITY * STEP;
  b.x += b.vx * STEP; b.y += b.vy * STEP;
  b.spin += b.vx * STEP * 0.05;
  if (b.y < b.apexY) b.apexY = b.y;
  if (b.y <= g.hoop.y) b.reachedRim = true;
  if (b.rimCool > 0) b.rimCool -= STEP;
  // Only on the way down: rising, the ball is still in front of the hoop.
  if (b.vy >= 0) {
    const speed = Math.hypot(b.vx, b.vy);
    const rest = clamp(RIM.rest * (0.4 + speed / 600), 0.18, RIM.rest);
    for (const pt of rimPoints(g)) {
      if (rimCollide(g, b, pt, rest)) {
        // count separate touches, not every frame of one contact
        if (b.rimCool <= 0) { b.rimHits++; g.events.push({ type: 'rim', x: pt.x, y: pt.y, speed }); }
        b.rimCool = 0.12;
        break;
      }
    }
    if (boardCollide(g, b)) { if (!b.board) g.events.push({ type: 'board', x: b.x, y: b.y }); b.board = true; }
  }
  const h = g.hoop, gl = h.x - RIM.half + BALL_R, gr = h.x + RIM.half - BALL_R;
  if (b.prevY < h.y && b.y >= h.y && b.x > gl && b.x < gr) { b.scored = true; b.sinkT = 0; g.events.push({ type: 'net', x: b.x, y: h.y }); return; }
  if ((b.vy > 0 && b.y > h.y + BALL_R + 30) || b.x < -40 || b.x > W + 40 || b.age > 4) resolve(g, false);
}

function award(g, id) {
  if (g.have[id]) return;
  g.have[id] = true; g.stickers.push(id);
  g.events.push({ type: 'sticker', id });
}

function resolve(g, made) {
  const b = g.ball, sp = SPOTS[b.spot], h = g.hoop;
  g.ball = null; g.stats.shots++;
  g.loose.push({ x: b.x, y: b.y, vx: made ? h.vx * 0.3 : b.vx, vy: made ? 160 : b.vy, spin: b.spin, t: 0, made });
  const above = h.y - b.apexY;
  let called = false;
  if (made) {
    const swish = !b.rimHits && !b.board, tricks = [];
    if (swish) tricks.push('swish');
    if (above >= TRICK.rainbow) tricks.push('rainbow');
    if (above <= TRICK.laser) tricks.push('laser');
    if (b.rimHits >= 1) tricks.push('rattler');
    if (sp.corner && swish) tricks.push('corner');
    if (g.court.move && Math.abs(h.vx) >= TRICK.moving) tricks.push('moving');
    if (Math.abs(b.wind) >= TRICK.wind) tricks.push('wind');
    if (g.buzzer) tricks.push('buzzer');
    g.streak++; g.stats.makes++; g.makesHere++;
    if (swish) { g.swishRun++; g.stats.swishes++; } else g.swishRun = 0;
    if (!g.world.includes(b.spot)) g.world.push(b.spot);
    g.stats.bestStreak = Math.max(g.stats.bestStreak, g.streak);
    const was = g.mult; g.mult = multFor(g.streak);
    let pts = (sp.pts + (swish ? SWISH_BONUS : 0)) * g.mult;
    called = !!(g.call && tricks.includes(g.call.id));
    if (called) { pts += CALL_BONUS * g.mult; g.calls++; g.stats.calls++; }
    g.score += pts;
    for (const t of tricks) g.stats.tricks[t] = (g.stats.tricks[t] || 0) + 1;
    g.events.push({ type: 'make', pts, tricks, swish, called, callId: called ? g.call.id : null, mult: g.mult, multUp: g.mult > was, streak: g.streak, spot: b.spot, x: h.x, y: h.y, rimHits: b.rimHits, board: b.board });
    for (const t of ['swish', 'rainbow', 'laser', 'corner', 'moving', 'wind', 'buzzer']) if (tricks.includes(t)) award(g, t);
    if (b.rimHits >= 2) award(g, 'rattler');
    if (g.swishRun >= 3) award(g, 'trio');
    if (g.world.length >= SPOTS.length) award(g, 'world');
    if (g.calls >= 5) award(g, 'called');
    if (g.streak >= 10) award(g, 'ten');
    // on to the next spot, back and forth
    if (g.spot + g.dir < 0 || g.spot + g.dir >= SPOTS.length) g.dir = -g.dir;
    g.spot += g.dir;
  } else {
    const lostMult = g.mult > 1;
    const short = above < BALL_R * 0.5;
    const side = Math.sign(b.x - h.x);
    g.streak = 0; g.swishRun = 0; g.world = []; g.mult = 1;
    g.events.push({ type: 'miss', short, side, lostMult, rimHits: b.rimHits, board: b.board, x: b.x });
  }
  // the chalkboard: a new call after the second shot, then whenever one is
  // landed or its shots run out
  if (g.call) {
    if (called) newCall(g);
    else if (--g.call.left <= 0) { g.events.push({ type: 'callGone', id: g.call.id }); newCall(g); }
  } else if (g.stats.shots >= 2) newCall(g);
  if (g.buzzer) { finish(g); return; }
  g.returnT = RETURN;
}

function finish(g) {
  if (g.over) return;
  g.over = true;
  g.events.push({ type: 'over', score: g.score });
}

function stepLoose(g) {
  for (let i = g.loose.length - 1; i >= 0; i--) {
    const l = g.loose[i];
    l.t += STEP; l.vy += GRAVITY * STEP; l.x += l.vx * STEP; l.y += l.vy * STEP; l.spin += l.vx * STEP * 0.05;
    if (l.y > FLOOR_Y - BALL_R && l.vy > 0) {
      l.y = FLOOR_Y - BALL_R;
      if (l.vy > 140) g.events.push({ type: 'bounce', x: l.x, v: l.vy });
      l.vy = -l.vy * 0.55; l.vx *= 0.9;
      if (Math.abs(l.vy) < 60) l.vy = 0;
      // a ball that has stopped bouncing rolls off the nearer side
      if (l.vy === 0 && Math.abs(l.vx) < 200) l.vx = (l.x < W / 2 ? -1 : 1) * 260;
    }
    if (l.t > 2.2 || l.x < -60 || l.x > W + 60) g.loose.splice(i, 1);
  }
}

export function step(g) {
  if (g.over) return;
  g.t += STEP;
  if (!g.buzzer) {
    g.timeLeft -= STEP;
    if (g.timeLeft <= 0) {
      g.timeLeft = 0; g.buzzer = true; g.ready = false;
      g.events.push({ type: 'buzzer', inAir: !!g.ball });
      if (!g.ball) { finish(g); return; }
    }
  }
  updateHoop(g);
  if (!g.ball && !g.ready && !g.buzzer) {
    g.returnT -= STEP;
    if (g.returnT <= 0) { g.ready = true; newWind(g); g.events.push({ type: 'ready', spot: g.spot }); }
  }
  if (g.ball) stepBall(g);
  stepLoose(g);
}

// Plays a flick forward on a copy of the game and reports how it ends: for
// the bots and the tests, never the game itself.
export function trial(g, dx, dy) {
  const c = structuredClone(g); c.events = []; c.court = g.court;
  if (!flick(c, dx, dy)) return null;
  for (let i = 0; i < 6 / STEP && (c.ball || c.events.every((e) => e.type !== 'make' && e.type !== 'miss')); i++) {
    step(c);
    const e = c.events.find((x) => x.type === 'make' || x.type === 'miss');
    if (e) return e;
  }
  return null;
}

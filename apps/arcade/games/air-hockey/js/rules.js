// The rules of a match, pure (no DOM): the puck, the mallets, rails, goals,
// curl, each home table's twist, serving and scoring, and the rivals' AI.
// A match is played to a clock (two minutes, `time: 0` for none). Fixed step (DT). Index 0 is you at the bottom, index 1 the rival at the top.
// `newMatch`, then `setTarget(m, x, y)` for your mallet and `step(m)`; read and
// clear `m.events`.
import { DT, TW, TH, PUCK, MALLET, GOAL, MATCH_TIME, HIT, CURL, SMASH, SERVE_WAIT, GOAL_PAUSE, TABLES, BUMPERS, BUMP, SPRING, TURN, GATE } from './data.js';

export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const RS = MALLET.r + PUCK.r;
const HALF = TH / 2;
const HIST = 160;


// the zone a mallet may move in
export function zone(i) {
  const r = MALLET.r;
  return i === 0 ? { x0: r, x1: TW - r, y0: HALF + r, y1: TH - r } : { x0: r, x1: TW - r, y0: r, y1: HALF - r };
}
export function home(i) { return i === 0 ? { x: TW / 2, y: TH - 70 } : { x: TW / 2, y: 70 }; }

// opts: { table, ai: [aiForYou|null, aiForRival|null], seed, toWin, serve }
export function newMatch(opts) {
  const o = opts || {};
  const tb = TABLES[o.table] ? o.table : 'pier';
  const m = {
    table: tb, twist: TABLES[tb].twist, seed: o.seed || 1, rand: rng(o.seed || 1), t: 0,
    time: o.time === 0 ? 0 : o.time || MATCH_TIME, clock: 0, state: 'play', over: false, winner: -1, score: [0, 0], goalT: 0, server: -1, serveT: 0,
    puck: { x: TW / 2, y: TH / 2, vx: 0, vy: 0, spin: 0, turn: 0, banks: 0, hitter: -1, hitSpeed: 0, inNet: 0 },
    mal: [0, 1].map((i) => { const h = home(i); return { x: h.x, y: h.y, vx: 0, vy: 0, tx: h.x, ty: h.y, cool: 0, max: MALLET.player }; }),
    ai: [o.ai && o.ai[0] ? { ...o.ai[0] } : null, o.ai && o.ai[1] ? { ...o.ai[1] } : null],
    aiS: [newAiState(), newAiState()],
    hist: [], rally: 0, slowT: 0, gate: 0, events: [],
    stats: { hits: [0, 0], shots: [0, 0], curlers: [0, 0], smashes: [0, 0], banks: [0, 0], saves: [0, 0], rally: 0, top: 0 },
  };
  for (let i = 0; i < 2; i++) if (m.ai[i]) m.mal[i].max = m.ai[i].speed;
  serve(m, o.serve === 1 ? 1 : 0);
  return m;
}
function newAiState() { return { phase: 'idle', t: 0, jx: 0, jT: 0, shot: null, aimX: 0, sgn: 1, wait: 0, slowT: 0, stuck: 0 }; }

// the puck is placed on the server's half, still
export function serve(m, who) {
  const p = m.puck;
  Object.assign(p, { x: TW / 2, y: who === 0 ? TH * 0.72 : TH * 0.28, vx: 0, vy: 0, spin: 0, turn: 0, banks: 0, hitter: -1, hitSpeed: 0, inNet: 0, deflect: false });
  m.server = who; m.serveT = 0; m.state = 'play'; m.rally = 0; m.slowT = 0; m.hist.length = 0;
  m.aiS = [newAiState(), newAiState()];
  m.events.push({ type: 'serve', who });
}

// your mallet's target, in table coordinates (clamped to your half)
export function setTarget(m, x, y, i = 0) {
  const z = zone(i), M = m.mal[i];
  M.tx = clamp(x, z.x0, z.x1); M.ty = clamp(y, z.y0, z.y1);
}

export function speedOf(p) { return Math.hypot(p.vx, p.vy); }
// where the gates are (Lighthouse Loft): x of each gate's middle
export function gateX(m, i) {
  const span = (GOAL.w - GATE.w) / 2, ph = (m.gate / GATE.period) * Math.PI * 2 + (i ? Math.PI : 0);
  return TW / 2 + Math.sin(ph) * span;
}
export function turnDir(m) { return Math.floor(m.t / TURN.period) % 2 ? -1 : 1; }

export function step(m) {
  if (m.over) return;
  m.t += DT; m.gate += DT;
  // the clock runs while the puck is in play; at zero the match ends (after a goal's cheer)
  if (m.time && m.state === 'play') {
    const before = Math.ceil(m.time - m.clock);
    m.clock += DT;
    const left = Math.ceil(m.time - m.clock);
    if (left !== before && left <= 10 && left >= 0) m.events.push({ type: 'tick', left });
    if (m.clock >= m.time) { finish(m); return; }
  }
  for (let i = 0; i < 2; i++) if (m.ai[i]) aiThink(m, i);
  for (let i = 0; i < 2; i++) moveMallet(m, i);
  if (m.state === 'goal') {
    m.goalT -= DT; m.puck.inNet += DT;
    if (m.goalT <= 0) { if (m.time && m.clock >= m.time) finish(m); else serve(m, m.server); }
    return;
  }
  const p = m.puck;
  // curl: the path bends while the puck spins; the spin fades
  if (p.spin) {
    const a = p.spin * DT, c = Math.cos(a), s = Math.sin(a), vx = p.vx;
    p.vx = vx * c - p.vy * s; p.vy = vx * s + p.vy * c;
    p.turn += Math.abs(a);
    p.spin *= Math.exp(-CURL.fade * DT);
    if (Math.abs(p.spin) < 0.004) p.spin = 0;
  }
  if (m.twist === 'turntable' && Math.hypot(p.x - TURN.x, p.y - TURN.y) < TURN.r && speedOf(p) > 30) {
    p.spin = clamp(p.spin + turnDir(m) * TURN.spin * DT, -CURL.max, CURL.max);
  }
  const dr = Math.exp(-PUCK.drag * DT); p.vx *= dr; p.vy *= dr;
  p.x += p.vx * DT; p.y += p.vy * DT;
  rails(m);
  if (m.state !== 'play') return;
  if (m.twist === 'bumpers') for (const b of BUMPERS) bumper(m, b);
  if (m.twist === 'gates') { gate(m, 0); gate(m, 1); }
  for (let i = 0; i < 2; i++) hitMallet(m, i);
  const sp = speedOf(p);
  if (sp > PUCK.max) { p.vx *= PUCK.max / sp; p.vy *= PUCK.max / sp; }
  m.hist.push({ x: p.x, y: p.y, vx: p.vx, vy: p.vy });
  if (m.hist.length > HIST) m.hist.shift();
  // a puck at rest in a goal mouth trickles in
  if (sp < 30 && (p.y < PUCK.r || p.y > TH - PUCK.r) && p.x > GOAL.x0 && p.x < GOAL.x1) p.vy += (p.y < HALF ? -60 : 60) * DT * 10;
  m.slowT = sp < PUCK.slow ? m.slowT + DT : 0;
  m.serveT += DT;
}

function moveMallet(m, i) {
  const M = m.mal[i], z = zone(i), A = m.ai[i];
  let max = M.max;
  if (A && m.aiS[i].phase === 'strike') max = Math.max(A.speed, A.strike);
  const dx = M.tx - M.x, dy = M.ty - M.y, d = Math.hypot(dx, dy), s = max * DT;
  const k = d > s ? s / d : 1;
  const nx = clamp(M.x + dx * k, z.x0, z.x1), ny = clamp(M.y + dy * k, z.y0, z.y1);
  M.vx = (nx - M.x) / DT; M.vy = (ny - M.y) / DT; M.x = nx; M.y = ny;
  if (M.cool > 0) M.cool -= DT;
}

function wallHit(m, sp) { if (sp > 60) m.events.push({ type: 'wall', x: m.puck.x, y: m.puck.y, speed: sp }); }
function rails(m) {
  const p = m.puck, r = PUCK.r, e = m.twist === 'springs' ? SPRING : PUCK.wall;
  if (p.x < r) { p.x = r; wallHit(m, Math.abs(p.vx)); p.vx = Math.abs(p.vx) * e; p.spin *= CURL.wall; p.banks++; }
  else if (p.x > TW - r) { p.x = TW - r; wallHit(m, Math.abs(p.vx)); p.vx = -Math.abs(p.vx) * e; p.spin *= CURL.wall; p.banks++; }
  const inMouth = p.x > GOAL.x0 && p.x < GOAL.x1;
  // the posts are round
  for (const py of [0, TH]) for (const px of [GOAL.x0, GOAL.x1]) {
    const dx = p.x - px, dy = p.y - py, d = Math.hypot(dx, dy);
    if (d < r && d > 0) {
      const nx = dx / d, ny = dy / d, vn = p.vx * nx + p.vy * ny;
      p.x = px + nx * r; p.y = py + ny * r;
      if (vn < 0) { p.vx -= 1.8 * vn * nx; p.vy -= 1.8 * vn * ny; m.events.push({ type: 'post', x: px, y: py, speed: -vn }); }
    }
  }
  if (!inMouth) {
    if (p.y < r) { p.y = r; wallHit(m, Math.abs(p.vy)); p.vy = Math.abs(p.vy) * PUCK.wall; p.spin *= CURL.wall; p.banks++; }
    else if (p.y > TH - r) { p.y = TH - r; wallHit(m, Math.abs(p.vy)); p.vy = -Math.abs(p.vy) * PUCK.wall; p.spin *= CURL.wall; p.banks++; }
  } else if (m.state === 'play') {
    if (p.y < -r) goal(m, 0);
    else if (p.y > TH + r) goal(m, 1);
  }
}

function goal(m, who) {
  const p = m.puck;
  m.score[who]++;
  // a defender's touch on a puck already heading in is a deflection: the goal is the shooter's
  const by = p.hitter === 1 - who && p.deflect ? who : p.hitter;
  const curl = p.turn > CURL.goal, smash = p.hitSpeed >= SMASH, bank = p.banks > 0 && by === who, own = by === 1 - who && p.banks === 0;
  if (by === who) { if (curl) m.stats.curlers[who]++; if (smash) m.stats.smashes[who]++; if (bank) m.stats.banks[who]++; }
  m.events.push({ type: 'goal', who, x: p.x, curl: curl && !own, smash: smash && !own, bank: bank && !own, own, speed: speedOf(p), score: [...m.score] });
  m.state = 'goal'; m.goalT = GOAL_PAUSE; m.server = 1 - who; p.inNet = 0;
}
function finish(m) {
  m.over = true; m.state = 'over';
  m.winner = m.score[0] > m.score[1] ? 0 : m.score[1] > m.score[0] ? 1 : -1;
  m.events.push({ type: 'over', winner: m.winner, score: [...m.score] });
}
export function timeLeft(m) { return m.time ? Math.max(0, m.time - m.clock) : 0; }

function bumper(m, b) {
  const p = m.puck, dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy), R = b.r + PUCK.r;
  if (d >= R || d === 0) return;
  const nx = dx / d, ny = dy / d, vn = p.vx * nx + p.vy * ny;
  p.x = b.x + nx * R; p.y = b.y + ny * R;
  if (vn < 0) { p.vx -= (1 + BUMP.e) * vn * nx; p.vy -= (1 + BUMP.e) * vn * ny; }
  p.vx += nx * BUMP.kick; p.vy += ny * BUMP.kick; p.banks++;
  m.events.push({ type: 'bump', x: b.x, y: b.y, speed: Math.abs(vn) });
}
// a gate: a short bar sliding along the goal line
function gate(m, i) {
  const p = m.puck, gx = gateX(m, i), gy = i ? TH : 0, half = GATE.w / 2, R = PUCK.r + GATE.h / 2;
  const cx = clamp(p.x, gx - half, gx + half), dx = p.x - cx, dy = p.y - gy, d = Math.hypot(dx, dy);
  if (d >= R) return;
  let nx, ny;
  if (d > 0.001) { nx = dx / d; ny = dy / d; } else { nx = 0; ny = i ? -1 : 1; }
  p.x = cx + nx * R; p.y = gy + ny * R;
  const vn = p.vx * nx + p.vy * ny;
  if (vn < 0) { p.vx -= 1.85 * vn * nx; p.vy -= 1.85 * vn * ny; m.events.push({ type: 'gate', x: cx, y: gy, speed: -vn, i }); }
  p.banks++;
}

function hitMallet(m, i) {
  const M = m.mal[i], p = m.puck;
  if (M.cool > 0) return;
  const dx = p.x - M.x, dy = p.y - M.y, d = Math.hypot(dx, dy);
  if (d >= RS) return;
  let nx, ny;
  if (d > 0.001) { nx = dx / d; ny = dy / d; } else { nx = 0; ny = i ? 1 : -1; }
  const bvx = p.vx, bvy = p.vy;
  p.x = M.x + nx * RS; p.y = M.y + ny * RS;
  // a puck pinned against a rail: keep it on the table and move the mallet back instead
  const r = PUCK.r, inMouth = p.x > GOAL.x0 && p.x < GOAL.x1;
  p.x = clamp(p.x, r, TW - r);
  if (!inMouth) p.y = clamp(p.y, r, TH - r);
  if (Math.hypot(p.x - M.x, p.y - M.y) < RS - 0.5) { const z = zone(i); M.x = clamp(p.x - nx * RS, z.x0, z.x1); M.y = clamp(p.y - ny * RS, z.y0, z.y1); }
  const vn = (p.vx - M.vx) * nx + (p.vy - M.vy) * ny;
  if (vn < 0) { p.vx -= (1 + HIT.e) * vn * nx; p.vy -= (1 + HIT.e) * vn * ny; }
  let sp = speedOf(p);
  if (sp < PUCK.minHit) { p.vx = nx * PUCK.minHit; p.vy = ny * PUCK.minHit; sp = PUCK.minHit; }
  if (sp > PUCK.max) { p.vx *= PUCK.max / sp; p.vy *= PUCK.max / sp; sp = PUCK.max; }
  // curl: the part of the mallet's motion across the puck sets it spinning
  const tx = -ny, ty = nx, vt = (M.vx - bvx) * tx + (M.vy - bvy) * ty;
  p.spin = clamp(vt * CURL.gain * Math.min(1, Math.abs(vn) / 300 + 0.3), -CURL.max, CURL.max);
  if (Math.abs(p.spin) < 0.25) p.spin = 0;
  // a save: the puck was coming fast at your own goal
  const toward = i === 0 ? bvy > 0 : bvy < 0, near = i === 0 ? p.y > TH - 150 : p.y < 150;
  const save = toward && near && Math.hypot(bvx, bvy) > 520 && p.hitter !== i;
  if (save) m.stats.saves[i]++;
  if (p.hitter !== i && p.hitter !== -1) { m.rally++; m.stats.rally = Math.max(m.stats.rally, m.rally); }
  const shot = (i === 0 ? p.vy < -300 : p.vy > 300);
  if (shot) m.stats.shots[i]++;
  m.stats.hits[i]++;
  if (i === 0) m.stats.top = Math.max(m.stats.top, sp);
  // still heading at our own goal after our touch: a deflection
  p.deflect = p.hitter === 1 - i && (i === 0 ? bvy > 0 && p.vy > 0 : bvy < 0 && p.vy < 0);
  if (!p.deflect) { p.hitSpeed = sp; p.turn = 0; p.banks = 0; }
  p.hitter = i;
  M.cool = HIT.cool;
  m.events.push({ type: 'hit', who: i, x: p.x - nx * r, y: p.y - ny * r, speed: sp, spin: p.spin, smash: sp >= SMASH, save, rally: m.rally });
}

// ---------- the AI ----------
// It sees the puck as it was `react` seconds ago, guesses ahead `predict`
// seconds (reflecting off the side rails, ignoring curl and drag), adds an aim
// jitter it re-rolls now and then, and plays by its personality: where it
// stands (`home`), how far forward it comes (`reach` of its half), how hard
// it strikes, and which shots it likes (`style`: straight, bank, curl).
// It works in its own view, with its goal at y = 0, so both ends share it.
export function sample(m, delay) {
  const n = Math.round(delay / DT), h = m.hist;
  if (!h.length) { const p = m.puck; return { x: p.x, y: p.y, vx: p.vx, vy: p.vy }; }
  return h[Math.max(0, h.length - 1 - n)];
}
export function reflectX(x, banks = 9) {
  const lo = PUCK.r, span = TW - 2 * PUCK.r;
  if (x >= lo && x <= lo + span) return x;
  // past more rails than this side can read: it guesses the puck stops at the rail
  if (banks <= 0) return clamp(x, lo, lo + span);
  if (banks === 1 && (x < lo - span || x > lo + 2 * span)) return x < lo ? lo + span : lo;
  let v = (x - lo) % (2 * span); if (v < 0) v += 2 * span;
  return lo + (v > span ? 2 * span - v : v);
}
function pick(rand, w) {
  let tot = 0; for (const k in w) tot += w[k];
  let r = rand() * tot; for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'straight';
}
function aiThink(m, i) {
  const A = m.ai[i], st = m.aiS[i], M = m.mal[i], rand = m.rand, top = i === 1;
  const vy = (y) => (top ? y : TH - y);
  const z = zone(1); // this side's zone, in its own view
  // Every move but a strike keeps clear of the puck when the puck is nearer
  // our goal than the mallet: sweeping through it would knock it in.
  const setT = (x, y) => {
    const p = m.puck, qx = p.x, qy = vy(p.y), mx0 = M.x, my0 = vy(M.y);
    if (qy < my0 + 6) {
      const ux = x - mx0, uy = y - my0, L2 = ux * ux + uy * uy || 1;
      const t = clamp(((qx - mx0) * ux + (qy - my0) * uy) / L2, 0, 1);
      if (Math.hypot(mx0 + ux * t - qx, my0 + uy * t - qy) < RS + 8) {
        let sd = Math.sign(mx0 - qx) || (qx < TW / 2 ? 1 : -1);
        if (qx + sd * (RS + 22) < z.x0 || qx + sd * (RS + 22) > z.x1) sd = -sd;
        x = qx + sd * (RS + 22); y = Math.max(my0, qy + 4);
      }
    }
    setTarget(m, x, top ? y : TH - y, i);
  };
  const G = { x: TW / 2, y: 0 };
  if (m.state !== 'play') { st.phase = 'idle'; st.shot = null; setT(TW / 2, A.home); return; }
  st.jT -= DT;
  if (st.jT <= 0) { st.jT = 0.35; st.jx = (rand() * 2 - 1) * A.jitter; }
  const s = sample(m, A.react);
  // the puck as this side sees it (late), and where it guesses it will be
  const sx = s.x, sy = vy(s.y), svx = s.vx, svy = top ? s.vy : -s.vy;
  const px = reflectX(sx + svx * A.predict, A.banks), py = clamp(sy + svy * A.predict, PUCK.r, TH - PUCK.r);
  const mx = M.x, my = vy(M.y), sp = Math.hypot(svx, svy);
  const mine = py < HALF + 4, coming = svy < -60;
  st.slowT = mine && sp < 140 ? st.slowT + DT : 0;
  if (st.phase === 'strike') {
    st.t -= DT;
    if (st.t > 0 && !(m.puck.hitter === i && M.cool > 0)) return;
    st.phase = 'idle'; st.shot = null;
  }
  const dP = Math.hypot(px - G.x, py - G.y), dM = Math.hypot(mx - G.x, my - G.y);
  const between = dM < dP - 8;
  // strike a puck on our side that is slow, or not flying at us, when we are
  // between it and our goal; a puck flying across is met, not chased
  const across = Math.abs(svx) > 380 && Math.abs(svx) > Math.abs(svy) * 1.2;
  const reachOk = py < A.reach * HALF + PUCK.r || st.slowT > 1.2;
  if (mine && reachOk && !across && (!coming || sp < 480) && between) { attack(m, i, A, st, px, py, mx, my, setT); return; }
  st.shot = null;
  // a puck too near our goal to get between: clear it out sideways, from the middle's side
  if (mine && dP < RS + 30 && !coming) {
    const out = px < TW / 2 ? -1 : 1, sx0 = px - out * (RS + 6), sy0 = Math.max(z.y0, py);
    if (Math.hypot(sx0 - mx, sy0 - my) < 10) { st.phase = 'strike'; st.t = 0.2; setTarget(m, px + out * 70, top ? sy0 : TH - sy0, i); }
    else setT(sx0, sy0);
    return;
  }
  // otherwise guard: stand on an arc round our goal, on the line from the
  // goal's middle to where the puck will be when it gets here
  let gx = px, gy = py;
  if (coming) {
    const tt = clamp((sy - A.home) / -svy, 0, 0.9);
    gx = reflectX(sx + svx * tt, A.banks); gy = Math.max(PUCK.r, sy + svy * tt);
  }
  const D = Math.min(A.home, Math.max(z.y0 + 4, Math.hypot(gx - G.x, gy - G.y) - RS - 6));
  const dl = Math.hypot(gx - G.x, gy - G.y) || 1;
  // `cover`: how well it keeps to the line to its goal's middle; a weaker
  // side drifts after the puck and leaves the far post open. A fast puck
  // is harder to read.
  const cov = A.cover === undefined ? 0.8 : A.cover;
  const lineX = G.x + ((gx - G.x) / dl) * D, driftX = clamp(gx, GOAL.x0, GOAL.x1);
  setT(lineX * cov + driftX * (1 - cov) + st.jx * (0.5 + sp / 1100), Math.max(z.y0, G.y + ((gy - G.y) / dl) * D));
}
function attack(m, i, A, st, px, py, mx, my, setT) {
  const rand = m.rand, top = i === 1;
  if (!st.shot) {
    st.shot = pick(rand, A.style);
    st.aimX = GOAL.x0 + 14 + rand() * (GOAL.w - 28);
    st.sgn = rand() < 0.5 ? -1 : 1;
    st.wait = rand() * A.wait;
    st.stuck = 0;
  }
  // where to send it: in this side's view the far goal is at y = TH
  let gx = st.aimX + st.jx * 0.5;
  const gy = TH + 10;
  if (st.shot === 'bank') { const left = px < TW / 2; gx = left ? 2 * PUCK.r - gx : 2 * (TW - PUCK.r) - gx; }
  let dx = gx - px, dy = gy - py;
  const dl = Math.hypot(dx, dy) || 1;
  dx /= dl; dy /= dl;
  if (st.shot === 'curl') { const a = -st.sgn * 0.28, c = Math.cos(a), s = Math.sin(a); const ndx = dx * c - dy * s; dy = dx * s + dy * c; dx = ndx; }
  const ax = px - dx * (RS + 8), ay = Math.max(MALLET.r, py - dy * (RS + 8));
  st.stuck += DT;
  if (Math.hypot(ax - mx, ay - my) > 9 && st.stuck < 1.6) { setT(ax, ay); return; }
  if (st.wait > 0 && st.stuck < 1.6) { st.wait -= DT; setT(ax + Math.sin(m.t * 18) * 6, ay); return; }
  // strike through the puck
  st.phase = 'strike'; st.t = 0.24; st.stuck = 0;
  const perpX = -dy, perpY = dx, curl = st.shot === 'curl' ? 46 * st.sgn : 0;
  let tx = px + dx * 70 + perpX * curl, ty = py + dy * 70 + perpY * curl;
  // off the approach line (a puck that moved): drive from where we are, through it
  if (Math.hypot(ax - mx, ay - my) > 9) { const ux = px - mx, uy = py - my, ul = Math.hypot(ux, uy) || 1; tx = px + (ux / ul) * 70; ty = py + (uy / ul) * 70; }
  setTarget(m, tx, top ? ty : TH - ty, i);
}

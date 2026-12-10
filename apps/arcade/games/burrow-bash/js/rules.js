// The rules of a round, pure (no DOM, no time source): the day's schedule,
// each hole's critter, bonks, combos and the score. `newRound`, then
// `step(R, dt)` and `bash(R, i)`, which both return events for the page.
import { HOLES, NEIGHBOURS, CRITTERS, DAY, PACE, COMBO, ROUND, TELE, RISE, DUCK, BONKED, HOP, QUICK, STUN, CLANG_GRACE, CAUGHT_BONUS } from './data.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function phaseAt(t) { let p = 0; for (let i = 0; i < DAY.length; i++) if (t >= DAY[i].at) p = i; return p; }
export function multFor(combo) { let m = 1; for (const c of COMBO) if (combo >= c.at) m = c.mult; return m; }
// the pace at time t: seconds between critters, how many out at once, stay multiplier
export function pace(t) {
  const rush = DAY[phaseAt(t)].rush, k = clamp01(t / DAY[DAY.length - 1].at);
  return {
    interval: rush ? PACE.rushInterval : lerp(PACE.interval[0], PACE.interval[1], k),
    maxUp: rush ? PACE.maxUp[1] : Math.round(lerp(PACE.maxUp[0], PACE.maxUp[1] - 0.6, k)),
    stay: rush ? PACE.stay[1] : lerp(PACE.stay[0], PACE.stay[1], k),
  };
}

const empty = () => ({ s: 'empty', k: null, t: 0, dur: 0, from: -1, hp: 0, hopped: false });

export function newRound(opts) {
  opts = opts || {};
  const R = {
    seed: opts.seed >>> 0, rand: rng(opts.seed || 1), t: 0, len: opts.len || ROUND,
    holes: HOLES.map(empty), next: 1.0, phase: 0, over: false, stun: 0,
    score: 0, combo: 0, mult: 1, seen: {},
    stats: { bonks: 0, whiffs: 0, escapes: 0, ouches: 0, quick: 0, caught: 0, bestCombo: 0, spared: 0, by: {} },
  };
  return R;
}

export function active(R) { return R.holes.filter((h) => h.s !== 'empty').length; }
// can a tap on this hole land on a critter now?
export const hittable = (h) => h.s === 'up';

function pickKind(R) {
  const mix = DAY[R.phase].mix, gold = R.holes.some((h) => h.k === 'gilt' && h.s !== 'empty');
  let tot = 0; const opts = [];
  for (const k in mix) { if (k === 'gilt' && gold) continue; tot += mix[k]; opts.push([k, tot]); }
  const r = R.rand() * tot;
  for (const [k, c] of opts) if (r < c) return k;
  return 'dig';
}

function breakCombo(R) { R.combo = 0; R.mult = 1; }

function spawn(R, ev) {
  const free = [];
  R.holes.forEach((h, i) => { if (h.s === 'empty') free.push(i); });
  if (!free.length) return;
  const i = free[Math.floor(R.rand() * free.length)], nb = NEIGHBOURS[i];
  const k = pickKind(R), h = R.holes[i];
  Object.assign(h, empty(), { s: 'tunnel', k, from: nb[Math.floor(R.rand() * nb.length)], hp: CRITTERS[k].hp });
  ev.push({ type: 'tunnel', i, k, from: h.from });
}

export function step(R, dt) {
  const ev = [];
  if (R.over) return ev;
  R.t += dt;
  if (R.stun > 0) R.stun = Math.max(0, R.stun - dt);
  const ph = phaseAt(R.t);
  if (ph !== R.phase) { R.phase = ph; ev.push({ type: 'phase', phase: ph, id: DAY[ph].id, rush: !!DAY[ph].rush }); }
  const P = pace(R.t);
  R.holes.forEach((h, i) => {
    if (h.s === 'empty') return;
    h.t += dt;
    if (h.s === 'tunnel' && h.t >= TELE) {
      h.s = 'up'; h.t = 0; h.dur = CRITTERS[h.k].stay * P.stay;
      ev.push({ type: 'pop', i, k: h.k, first: !R.seen[h.k] }); R.seen[h.k] = true;
    } else if (h.s === 'hop' && h.t >= HOP) {
      h.s = 'up'; h.t = 0; h.dur = CRITTERS.skip.stay * P.stay * 0.85;
      ev.push({ type: 'land', i, k: h.k });
    } else if (h.s === 'up' && h.t >= h.dur) {
      const c = CRITTERS[h.k];
      if (c.bad) { h.s = 'duck'; h.t = 0; R.stats.spared++; ev.push({ type: 'spared', i, k: h.k }); return; }
      if (c.hops && !h.hopped) {
        const to = NEIGHBOURS[i].filter((j) => R.holes[j].s === 'empty');
        if (to.length) {
          const j = to[Math.floor(R.rand() * to.length)];
          Object.assign(R.holes[j], empty(), { s: 'hop', k: h.k, from: i, hp: 1, hopped: true });
          Object.assign(h, empty());
          ev.push({ type: 'hop', i, j, k: 'skip' });
          return;
        }
      }
      h.s = 'duck'; h.t = 0; R.stats.escapes++;
      const lost = R.combo;
      breakCombo(R);
      ev.push({ type: 'escape', i, k: h.k, lost });
    } else if ((h.s === 'duck' && h.t >= DUCK) || (h.s === 'bonked' && h.t >= BONKED)) {
      Object.assign(h, empty());
    }
  });
  if (R.t < R.len) {
    R.next -= dt;
    if (R.next <= 0) {
      if (active(R) < P.maxUp) spawn(R, ev);
      R.next += P.interval * (0.75 + 0.5 * R.rand());
    }
  } else {
    R.over = true;
    ev.push({ type: 'end', score: R.score });
  }
  return ev;
}

// A tap on hole i (or -1 for a tap that hit no hole).
export function bash(R, i) {
  const ev = [];
  if (R.over || i < 0) return ev;
  if (R.stun > 0) { ev.push({ type: 'stuck', i }); return ev; }
  const h = R.holes[i];
  if (h.s === 'up') {
    const c = CRITTERS[h.k];
    if (c.bad) {
      const lost = R.combo; breakCombo(R); R.stun = STUN; R.stats.ouches++;
      h.s = 'duck'; h.t = 0;
      ev.push({ type: 'ouch', i, k: h.k, lost });
      return ev;
    }
    if (h.hp > 1) {
      h.hp--; h.dur = Math.max(h.dur, h.t + CLANG_GRACE);
      ev.push({ type: 'clang', i, k: h.k });
      return ev;
    }
    const quick = h.t <= QUICK + RISE, caught = h.k === 'skip' && h.hopped;
    R.combo++; const prev = R.mult; R.mult = multFor(R.combo);
    const base = Math.round(c.pts * (quick ? 1.5 : 1)) + (caught ? CAUGHT_BONUS : 0);
    const pts = base * R.mult;
    R.score += pts;
    const S = R.stats; S.bonks++; S.by[h.k] = (S.by[h.k] || 0) + 1; if (quick) S.quick++; if (caught) S.caught++;
    S.bestCombo = Math.max(S.bestCombo, R.combo);
    h.s = 'bonked'; h.t = 0;
    ev.push({ type: 'bonk', i, k: h.k, pts, base, mult: R.mult, quick, caught, combo: R.combo, multUp: R.mult > prev });
    return ev;
  }
  if (h.s === 'tunnel' || h.s === 'hop' || h.s === 'bonked') { ev.push({ type: 'early', i }); return ev; }
  // an empty hole, or one ducking away: a whiff
  const lost = R.combo; breakCombo(R); R.stats.whiffs++;
  ev.push({ type: 'whiff', i, lost, late: h.s === 'duck' });
  return ev;
}

// Which hole a tap at (x, y) in frame coordinates is aimed at, or -1. The
// target covers the critter above the hole and a little of the mound.
export function hitTest(x, y) {
  let best = -1, bd = Infinity;
  HOLES.forEach((p, i) => {
    const dx = x - p.x, dy = y - p.y;
    if (Math.abs(dx) > 52 || dy < -96 || dy > 28) return;
    const d = dx * dx + (dy + 30) * (dy + 30);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

// accuracy: bonks over everything that could have gone better
export function accuracy(S) { const n = S.bonks + S.whiffs + S.escapes + S.ouches; return n ? S.bonks / n : 0; }

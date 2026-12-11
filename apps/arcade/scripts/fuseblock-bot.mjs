// Bots that play Fuseblock through its rules, to check the difficulty.
// Each bot looks every `react` seconds: it works out where fire is coming
// (rules.danger), runs to safety if it is standing in it, drops a charge when
// a critter, the boss or rubble is in reach and it can see a way out in time,
// and otherwise walks to pickups, the lift, a spot to hit a critter from, or
// rubble to dig. Skill is how often it looks, its margin for fire, how wide a
// berth it gives critters, and lapses.
//   node --no-warnings scripts/fuseblock-bot.mjs [runs] [bot] [seam]
import * as R from '../games/fuseblock/js/rules.js';
import { COLS, ROWS, DT, PIP, CHARGE, CHAMBERS } from '../games/fuseblock/js/data.js';

export const BOTS = {
  sharp: { react: 0.05, margin: 0.35, berth: 2, lapse: 0, look: 1 },
  good: { react: 0.1, margin: 0.28, berth: 1, lapse: 0.01, look: 1 },
  fair: { react: 0.18, margin: 0.18, berth: 1, lapse: 0.05, look: 0.6 },
  sloppy: { react: 0.3, margin: 0.05, berth: 0, lapse: 0.14, look: 0.3 },
};
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const K = (c, y) => y * COLS + c;

function avoidSet(r, berth) {
  const A = new Set(), core = new Set();
  A.core = core;
  for (const k of r.critters) {
    if (k.dead) continue;
    core.add(K(Math.round(k.x), Math.round(k.y)));
    // the berth counts steps the critter could actually take (a grubble shut in by rubble can't come out)
    const open = (c, y) => R.inside(c, y) && (k.k === 'm' ? true : R.cell(r, c, y) === R.FLOOR || (k.k === 'b' && R.cell(r, c, y) === R.RUBBLE));
    for (const [c, y] of [[Math.round(k.x), Math.round(k.y)], [k.tc, k.tr]]) {
      const seen = new Map([[K(c, y), 0]]), q = [[c, y]];
      while (q.length) { const [x, yy] = q.shift(), n = seen.get(K(x, yy)); A.add(K(x, yy)); if (n >= berth) continue; for (const [dx, dy] of DIRS) { const nx = x + dx, ny = yy + dy; if (!seen.has(K(nx, ny)) && open(nx, ny)) { seen.set(K(nx, ny), n + 1); q.push([nx, ny]); } } }
    }
    if (k.k === 's' && (k.st === 'rear' || k.st === 'dash')) for (let i = 1; i < 8; i++) A.add(K(k.c + k.dir[0] * i, k.r + k.dir[1] * i));
  }
  const b = r.boss;
  if (b && !b.dead && !(b.kind === 'mole' && b.st === 'under')) {
    const bx = Math.round(b.x), by = Math.round(b.y);
    for (let y = by - 1; y <= by + 2; y++) for (let x = bx - 1; x <= bx + 2; x++) A.add(K(x, y));
    if (!(b.kind === 'mole' && b.st === 'warn')) for (let y = by; y <= by + 1; y++) for (let x = bx; x <= bx + 1; x++) core.add(K(x, y));
  }
  return A;
}
// breadth-first from Pip: arrival time per cell, through cells that aren't on fire by then
function bfs(r, D, avoid, margin) {
  const speed = PIP.speed + r.gear.boots * PIP.bootStep;
  const [pc, py] = R.pipCell(r);
  const T = new Map(), prev = new Map(), q = [[pc, py]];
  // already inside a berth (a boss surfacing under us): only the bodies themselves block the way out
  if (avoid.has(K(pc, py))) avoid = avoid.core;
  const off = Math.abs(r.pip.x - pc) + Math.abs(r.pip.y - py);
  T.set(K(pc, py), off / speed);
  while (q.length) {
    const [c, y] = q.shift(), t = T.get(K(c, y));
    for (const [dx, dy] of DIRS) {
      const x = c + dx, yy = y + dy, k = K(x, yy);
      if (T.has(k) || !R.pipPass(r, x, yy) || avoid.has(k)) continue;
      const ta = t + 1 / speed, enter = t + 0.5 / speed, leave = ta + 0.5 / speed;
      const d = D[k];
      if (d < Infinity && d - margin < leave && d + CHARGE.flame + margin > enter) continue; // fire there while we pass
      T.set(k, ta); prev.set(k, K(c, y)); q.push([x, yy]);
    }
  }
  return { T, prev };
}
function pathTo(prev, k, start) { const path = []; let cur = k; while (cur !== undefined && cur !== start) { path.unshift(cur); cur = prev.get(cur); } return path; }
function steer(r, k) {
  if (k === undefined) { R.setInput(r, 0, 0); return; }
  const c = k % COLS, y = Math.floor(k / COLS);
  const dx = c - r.pip.x, dy = y - r.pip.y;
  if (Math.abs(dx) < 0.02 && Math.abs(dy) < 0.02) { R.setInput(r, 0, 0); return; }
  R.setInput(r, Math.abs(dx) > 0.02 ? dx : 0, Math.abs(dy) > 0.02 ? dy : 0);
}
// would a charge here hit something worth hitting?
// where a critter may be over the next couple of seconds: on along its way
function ahead(r, k) {
  const out = [[Math.round(k.x), Math.round(k.y)], [k.tc, k.tr]];
  let c = k.tc, y = k.tr;
  for (let i = 0; i < 3; i++) { c += k.dir[0]; y += k.dir[1]; if (R.cell(r, c, y) !== R.FLOOR && k.k !== 'm' && !(k.k === 'b' && R.cell(r, c, y) === R.RUBBLE)) break; out.push([c, y]); }
  return out;
}
let liftShut = false; // the lift is open but rubble or a boulder is in the way
function worth(r, c, y) {
  const { cells } = R.blastReach(r, c, y, r.gear.range);
  let v = 0;
  const paths = r.critters.filter((k) => !k.dead).map((k) => ahead(r, k));
  for (const [x, yy, , , i] of cells) {
    if (i && R.cell(r, x, yy) === R.RUBBLE) v += 1;
    for (const pth of paths) pth.forEach(([px, py], j) => { if (px === x && py === yy) v += j < 2 ? 6 : 2; });
    const b = r.boss;
    if (b && !b.dead && !(b.kind === 'mole' && (b.st === 'under' || b.st === 'warn')) && !(b.kind === 'drill' && b.st !== 'stun')) {
      const bx = Math.round(b.x), by = Math.round(b.y);
      if (x >= bx && x <= bx + 1 && yy >= by && yy <= by + 1) v += 8;
    }
  }
  // a boulder that rolls opens the way; one that can't cracks, then breaks
  for (const [b, dx, dy] of R.blastReach(r, c, y, r.gear.range).pushes) { const nx = Math.round(b.x) + dx, ny = Math.round(b.y) + dy; if (R.cell(r, nx, ny) === R.FLOOR && !R.boulderAt(r, nx, ny) && !R.chargeAt(r, nx, ny)) v += 1; else v += 1; }
  // once the lift is open only a miner still in the rubble is worth a blast
  if (r.liftOpen && !liftShut && !(r.crew && r.crew.state === 'hidden')) return 0;
  return v;
}

// is there a cell out of reach of a charge dropped at (c, y) that Pip can get to in time?
function escape(r, D, avoid, S, c, y, now, delay) {
  const fuse = r.has.ash ? CHARGE.quickFuse : CHARGE.fuse;
  const fake = { ...r, charges: [...r.charges, { id: -1, x: c, y, c, r: y, range: r.gear.range, fuse, held: false, chainT: -1, owner: 'pip' }] };
  const D2 = R.danger(fake);
  if (now) {
    const g = bfs(r, D2, avoid, S.margin), here = K(c, y);
    let best = null, bt = Infinity;
    for (const [k, t] of g.T) if (D2[k] === Infinity && !avoid.has(k) && t < fuse - S.margin && t < bt) { bt = t; best = k; }
    return best !== null ? pathTo(g.prev, best, here) : null;
  }
  // from a cell we're not at yet: a short search from there, ignoring time already spent
  const seen = new Set([K(c, y)]), q = [[c, y, 0]];
  while (q.length) {
    const [x, yy, n] = q.shift();
    if (n > 0 && D2[K(x, yy)] === Infinity && !avoid.has(K(x, yy))) return true;
    if (n >= 5) continue;
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = yy + dy, k = K(nx, ny); if (seen.has(k) || !R.pipPass(r, nx, ny) || avoid.has(k) || D[k] < (delay || 0) + 2) continue; seen.add(k); q.push([nx, ny, n + 1]); }
  }
  return false;
}

export function makeBot(name, seed) {
  const S = BOTS[name], st = { t: 0, plan: null, wait: 0 }, rand = R.rng(((seed || 1) ^ 0x5bd1e995) >>> 0);
  return function think(r) {
    st.t -= DT;
    if (st.t > 0) { if (st.plan && st.plan.length) follow(r, st); return; }
    st.t = S.react;
    if (r.state !== 'play' || r.pip.dying) { R.setInput(r, 0, 0); return; }
    const lapse = rand() < S.lapse;
    const D = R.danger(r);
    // held plunger charges: treat them as going now when judging safety
    const held = R.heldCount(r);
    const avoid = avoidSet(r, S.berth);
    const { T, prev } = bfs(r, D, avoid, S.margin);
    const [pc, py] = R.pipCell(r), here = K(pc, py);
    liftShut = r.liftOpen && !bfs(r, new Float32Array(COLS * ROWS).fill(Infinity), new Set(), 0).T.has(K(r.lift.c, r.lift.r));
    const safeCell = (k) => D[k] === Infinity && !avoid.has(k);
    // 1. in danger: run to the nearest safe cell
    if (!safeCell(here) && !lapse) {
      let best = null, bt = Infinity;
      for (const [k, t] of T) if (safeCell(k) && t < bt) { bt = t; best = k; }
      st.plan = best !== null ? pathTo(prev, best, here) : null;
      for (const m of [0, -0.12]) { // nothing safe in time with our margin: cut it finer
        if (st.plan && st.plan.length) break;
        const g = bfs(r, D, avoid, m);
        let alt = null, at = Infinity; for (const [k, t] of g.T) if (safeCell(k) && t < at) { at = t; alt = k; }
        st.plan = alt !== null ? pathTo(g.prev, alt, here) : null;
      }
      follow(r, st); return;
    }
    // plunger: set them off once we're clear of where they'll blow
    if (held) {
      const D2 = R.danger({ ...r, charges: r.charges.map((ch) => (ch.held ? { ...ch, held: false, fuse: 0.05 } : ch)) });
      const body = [[Math.floor(r.pip.x), Math.floor(r.pip.y)], [Math.ceil(r.pip.x), Math.ceil(r.pip.y)]];
      if (body.every(([c, y]) => D2[K(c, y)] === Infinity) && !lapse) { R.detonate(r); st.t = 0.15; st.plan = []; R.setInput(r, 0, 0); return; }
    }
    // 2. drop a charge if it's worth it and there's a way out
    const mine = r.charges.filter((ch) => ch.owner === 'pip').length;
    const canDrop = mine < r.gear.charge;
    if (canDrop && !R.chargeAt(r, pc, py) && Math.abs(r.pip.x - pc) < 0.2 && Math.abs(r.pip.y - py) < 0.2 && !lapse && worth(r, pc, py) >= 1) {
      const out = escape(r, D, avoid, S, pc, py, true);
      if (out) { R.place(r); st.plan = out; follow(r, st); return; }
    }
    // 3. somewhere to go
    let goal = null, gt = Infinity;
    const consider = (k, bonus) => { const t = T.get(k); if (t !== undefined && safeCell(k) && t - bonus < gt) { gt = t - bonus; goal = k; } };
    for (const q of r.pickups) consider(K(q.c, q.r), q.kind === 'gear' ? 3 : 1);
    if (r.crew && r.crew.state === 'free') consider(K(r.crew.c, r.crew.r), 4);
    if (r.liftOpen) consider(K(r.lift.c, r.lift.r), 6);
    if ((goal === null || gt > 2) && canDrop) {
      const cand = [];
      for (const [k, t] of T) { if (!safeCell(k) || R.chargeAt(r, k % COLS, Math.floor(k / COLS))) continue; const v = worth(r, k % COLS, Math.floor(k / COLS)); if (v >= 1) cand.push([k, t - Math.min(3, v * 0.25) * S.look]); }
      cand.sort((a, b) => a[1] - b[1]);
      for (const [k, score] of cand.slice(0, 10)) if (score < gt && escape(r, D, avoid, S, k % COLS, Math.floor(k / COLS), false, T.get(k))) { goal = k; gt = score; break; }
    }
    if (goal === null) { // nothing to do here: close in on the nearest critter (or the boss), keeping a little way off
      const tg = r.critters.filter((k) => !k.dead).map((k) => [k.tc, k.tr]);
      if (r.boss && !r.boss.dead) tg.push([Math.round(r.boss.x), Math.round(r.boss.y)]);
      let bt = Infinity;
      for (const [k, t] of T) { if (!safeCell(k)) continue; const c = k % COLS, y = Math.floor(k / COLS); for (const [x, yy] of tg) { const d = Math.abs(x - c) + Math.abs(yy - y); if (d >= 3 && d <= 4 && t < bt) { bt = t; goal = k; } } }
    }
    if (st.goal !== undefined && st.goal !== goal && T.has(st.goal) && safeCell(st.goal) && T.get(st.goal) < gt + 0.6 && st.goal !== here) goal = st.goal;
    if (lapse) { const keys = [...T.keys()]; goal = keys[Math.floor(rand() * keys.length)]; }
    st.goal = goal;
    st.plan = goal !== null ? pathTo(prev, goal, here) : [];
    follow(r, st);
  };
}
function follow(r, st) {
  while (st.plan && st.plan.length) {
    const k = st.plan[0], c = k % COLS, y = Math.floor(k / COLS);
    if (Math.abs(r.pip.x - c) < 0.04 && Math.abs(r.pip.y - y) < 0.04) { st.plan.shift(); continue; }
    break;
  }
  if (st.plan && st.plan.length) steer(r, st.plan[0]);
  else { const [c, y] = R.pipCell(r); steer(r, K(c, y)); }
}

// play one descent; stops after `maxChamber` or the time limit
export function playRun(name, opts) {
  const o = opts || {};
  const r = R.newRun({ seed: o.seed || 1, seam: o.seam || 0, kit: o.kit || [], rescued: o.rescued || [] });
  const think = makeBot(name, o.seed || 1);
  const log = []; let cur = { i: r.chamber, t: 0, lost: 0 };
  const limit = (o.minutes || 30) * 60 / DT, stopAt = o.stopAt ?? CHAMBERS.length + 4;
  for (let n = 0; n < limit && !r.over; n++) {
    think(r); R.step(r);
    for (const e of r.events) {
      if (e.type === 'hurt') { cur.lost++; (cur.why = cur.why || []).push(e.cause); }
      if (e.type === 'chamber') { if (cur.i !== e.i) { log.push(cur); cur = { i: e.i, t: 0, lost: 0 }; } }
    }
    r.events.length = 0; cur.t += DT;
    if (r.chamber >= stopAt) break;
    if (cur.t > 360) { cur.stuck = true; break; }
  }
  log.push(cur);
  return { r, log, reached: r.chamber, won: r.won };
}

if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('fuseblock-bot.mjs')) {
  const runs = +(process.argv[2] || 6), who = process.argv[3] ? [process.argv[3]] : Object.keys(BOTS), seam = +(process.argv[4] || 0);
  for (const name of who) {
    const res = [];
    for (let i = 0; i < runs; i++) {
      const { r, log, won } = playRun(name, { seed: 1000 + i * 77, seam });
      res.push({ reached: r.chamber, won, score: r.score, stuck: log.some((l) => l.stuck), lost: log.map((l) => `${l.i}:${l.lost}${l.why ? '(' + l.why.join(',') + ')' : ''}${l.stuck ? '!' : ''}`).join(' '), mins: (log.reduce((a, l) => a + l.t, 0) / 60).toFixed(1) });
    }
    console.log(`${name.padEnd(7)} reached ${res.map((x) => x.reached).join(',')}  won ${res.filter((x) => x.won).length}/${runs}  score ~${Math.round(res.reduce((a, x) => a + x.score, 0) / runs)}`);
    for (const x of res) console.log('   ', x.mins + 'm', x.lost);
  }
}

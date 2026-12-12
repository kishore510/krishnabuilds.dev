// Chop Stall's pure rules: one night of service. Tickets come onto the rail
// from the dishes on your menu; ingredients are thrown up from behind the
// counter; a swipe cuts along its own line (pieces really split, and can be
// cut again); what a ticket needs flies up to it, and a full ticket pays.
// No DOM, seeded, fixed step: `node --test scripts/chop-stall.test.mjs`.
import {
  W, DT, G, ING, ING_KEYS, CUTS, DISH, NIGHT, PAY, CHAIN_WORDS, MASTER,
  APEX_MIN, COUNTER, slotX, lineY,
} from './data.js';

export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (s, a, b) => a + s.rng() * (b - a);
const pick = (s, arr) => arr[Math.floor(s.rng() * arr.length)];

// ---------- a night ----------
// menu: dish ids; served: { dishId: times served before tonight } (for mastery)
export function newNight({ menu, served = {}, seed = 1, H = 700, len = NIGHT.len }) {
  const s = {
    H, t: 0, len, rng: rng(seed), menu: menu.filter((id) => DISH[id]), served: { ...served },
    items: [], queue: [], tickets: [], seq: 0, lotSeq: 0, pieceSeq: 0,
    nextTicket: NIGHT.firstTicket, nextVolley: 1.2,
    coins: 0, tips: 0, servedTickets: 0, waste: 0, walks: 0, bestChain: 0,
    swipe: { chain: 0, said: 1 }, rush: false, closing: false, over: false, why: '',
    tonight: {}, firsts: {}, events: [],
    stats: { slices: 0, dices: 0, eggs: 0, cracked: 0, vip: 0, perfect: 0 },
  };
  if (!s.menu.length) s.menu = ['salsa'];
  return s;
}
const emit = (s, type, o) => s.events.push({ type, ...o });
const ingredientsOf = (s) => [...new Set(s.menu.flatMap((id) => DISH[id].lines.map((l) => l[0])))];
const mastered = (s, id) => (s.served[id] || 0) >= MASTER;

// ---------- tickets ----------
function makeTicket(s, slot) {
  const early = s.t < NIGHT.slicesOnly;
  const onRail = new Set(s.tickets.filter((t) => t.state === 'wait').map((t) => t.dish));
  let pool = s.menu.filter((id) => !onRail.has(id));
  if (!pool.length) pool = s.menu.slice();
  let dish = pick(s, pool), lines = DISH[dish].lines;
  if (early) {
    // the first tickets of a night ask for slices only, so the night eases in
    const sl = pool.filter((id) => DISH[id].lines.some((l) => l[1] === 'slice'));
    if (sl.length) { dish = pick(s, sl); lines = DISH[dish].lines.filter((l) => l[1] === 'slice'); }
  }
  const vip = s.t > NIGHT.vipAfter && !s.tickets.some((t) => t.vip && t.state === 'wait') && s.rng() < NIGHT.vipChance;
  let patience = NIGHT.patience(s.t) + lines.length * NIGHT.perLine;
  if (vip) patience *= NIGHT.vipPatience;
  const tk = {
    id: ++s.seq, dish, name: DISH[dish].name, vip, slot, state: 'wait', outT: 0, mood: '',
    lines: lines.map(([ing, cut, qty]) => ({ ing, cut, qty: early ? Math.min(qty, 1 + (s.t > 6 ? 1 : 0)) : qty, done: 0, res: 0 })),
    patience, left: patience, mastered: mastered(s, dish),
  };
  s.tickets.push(tk);
  emit(s, 'ticket', { tk });
  for (const l of tk.lines) if (l.cut !== 'slice' && !s.firsts[l.cut]) { s.firsts[l.cut] = true; emit(s, 'hint', { key: l.cut }); }
  if (vip && !s.firsts.vip) { s.firsts.vip = true; emit(s, 'hint', { key: 'vip' }); }
  return tk;
}
export function openLine(s, ing, whole) {
  const tks = s.tickets.filter((t) => t.state === 'wait').sort((a, b) => a.left - b.left);
  for (const tk of tks) for (const l of tk.lines) if (l.ing === ing && (l.cut === 'whole') === !!whole && l.done + l.res < l.qty) return { tk, l };
  return null;
}
export const wanted = (s, ing) => !!(openLine(s, ing, false) || openLine(s, ing, true));
// what the tickets still need, one entry per piece of stock
export function needs(s) {
  const out = [];
  for (const tk of s.tickets) if (tk.state === 'wait') for (const l of tk.lines) for (let k = l.done + l.res; k < l.qty; k++) out.push(l.ing);
  return out;
}
function stepTickets(s, dt) {
  s.nextTicket -= dt;
  if (s.nextTicket <= 0 && s.t < s.len - NIGHT.lastOrders) {
    const used = new Set(s.tickets.map((t) => t.slot));
    const free = [0, 1, 2].find((i) => !used.has(i));
    if (free !== undefined) { makeTicket(s, free); s.nextTicket = s.t < 10 ? 2.5 : rnd(s, ...NIGHT.ticketGap); }
    else s.nextTicket = 0.3;
  }
  for (const tk of s.tickets) {
    if (tk.state === 'wait') {
      tk.left -= dt;
      if (tk.left <= 0) {
        tk.left = 0; tk.state = 'out'; tk.mood = 'walk'; s.walks++;
        for (const l of tk.lines) l.res = 0;
        emit(s, 'walk', { tk });
        if (!s.firsts.walk) { s.firsts.walk = true; emit(s, 'hint', { key: 'walk' }); }
        if (s.walks >= NIGHT.walkOffs) finish(s, 'walked');
      }
    } else tk.outT += dt;
  }
  s.tickets = s.tickets.filter((t) => t.state === 'wait' || t.outT < 0.9);
}

// ---------- throwing ----------
function launch(s, ing, x, apex) {
  const d = ING[ing], r = d.r, y = s.H + r + 4;
  const vy = -Math.sqrt(2 * G * (y - apex)), flight = -vy / G;
  const tx = clamp(x + rnd(s, -90, 90), 50, W - 50);
  const lot = { id: ++s.lotSeq, ing, cuts: 0, target: null, served: false, wasted: false, pieces: 1, hang: 0, flyLeft: 0 };
  const rad = r * Math.max(d.ext[0], d.ext[1]) * 1.02;
  s.items.push({ id: ++s.pieceSeq, lot, ing, r, x, y, vx: (tx - x) / (flight * 1.6), vy, a: rnd(s, 0, 6.28), va: rnd(s, -1, 1) * d.spin, planes: [], cx: 0, cy: 0, rad, frac: 1, cool: 0, hang: 0, mode: 'air', scale: 1 });
}
function volley(s) {
  const rush = s.rush, n = pick(s, NIGHT.volleySize(s.t, rush));
  const need = needs(s), pool = ingredientsOf(s), xs = [];
  let at = 0;
  for (let i = 0; i < n; i++) {
    const ing = need.length && s.rng() < NIGHT.wanted ? pick(s, need) : pick(s, pool);
    let x = rnd(s, 50, W - 50);
    for (let k = 0; k < 12 && xs.some((v) => Math.abs(v - x) < 52); k++) x = rnd(s, 50, W - 50);
    xs.push(x);
    s.queue.push({ at: s.t + at, ing, x, apex: rnd(s, APEX_MIN, Math.max(APEX_MIN + 40, s.H * 0.47)) });
    at += rnd(s, ...NIGHT.stagger);
  }
  emit(s, 'throw', { n });
  const g = NIGHT.volleyGap(s.t, rush);
  s.nextVolley = rnd(s, g[0], g[1]);
}

// ---------- cutting ----------
const rot = (x, y, a) => { const c = Math.cos(a), sn = Math.sin(a); return [x * c - y * sn, x * sn + y * c]; };
const SAMPLES = (() => { const o = []; for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) { const x = (i - 5) / 5, y = (j - 5) / 5; if (x * x + y * y <= 1) o.push([x, y]); } return o; })();
// a piece is the ingredient's outline cut by half-planes [nx, ny, d] in its own space
export function pieceGeom(planes, ing) {
  const { r, ext } = ING[ing];
  let n = 0, cx = 0, cy = 0; const pts = [];
  for (const [sx, sy] of SAMPLES) {
    const x = sx * r * ext[0], y = sy * r * ext[1];
    if (planes.every((p) => x * p[0] + y * p[1] >= p[2])) { n++; cx += x; cy += y; pts.push([x, y]); }
  }
  if (!n) return { frac: 0, cx: 0, cy: 0, rad: 0 };
  cx /= n; cy /= n; let rad = 0;
  for (const [x, y] of pts) rad = Math.max(rad, Math.hypot(x - cx, y - cy));
  return { frac: n / SAMPLES.length, cx, cy, rad: rad + r * 0.12 };
}
function split(s, p, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const tt = clamp(((p.x - x1) * dx + (p.y - y1) * dy) / (L * L), 0, 1), qx = x1 + dx * tt, qy = y1 + dy * tt;
  const [lnx, lny] = rot(nx, ny, -p.a), [lqx, lqy] = rot(qx - p.x, qy - p.y, -p.a);
  const cd = p.cx * lnx + p.cy * lny;
  // keep the cut off the very edge, so both halves are worth having
  const d = clamp((lqx + p.cx) * lnx + (lqy + p.cy) * lny, cd - p.rad * 0.35, cd + p.rad * 0.35);
  const push = p.lot.target && p.lot.target.l.cut === 'dice' ? 45 : 110;
  const kids = [];
  for (const sg of [1, -1]) {
    const planes = p.planes.concat([[lnx * sg, lny * sg, d * sg]]);
    const gm = pieceGeom(planes, p.ing);
    if (gm.frac < 0.02) continue;
    const [ox, oy] = rot(gm.cx - p.cx, gm.cy - p.cy, p.a);
    kids.push({ ...p, id: ++s.pieceSeq, planes, cx: gm.cx, cy: gm.cy, rad: gm.rad, frac: gm.frac, x: p.x + ox, y: p.y + oy,
      vx: p.vx + nx * sg * push + rnd(s, -10, 10), vy: Math.min(p.vy, 0) * 0.5 + ny * sg * push - 60, va: p.va + sg * rnd(s, 2, 5), cool: 0.12 });
  }
  return kids;
}
const segDist = (p, x1, y1, x2, y2) => {
  const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1, tt = clamp(((p.x - x1) * dx + (p.y - y1) * dy) / L2, 0, 1);
  return Math.hypot(x1 + dx * tt - p.x, y1 + dy * tt - p.y);
};
export const MIN_SPEED = 380; // a swipe slower than this (px/s) doesn't cut
export function beginSwipe(s) { s.swipe = { chain: 0, said: 1 }; }
// one segment of a swipe, dt seconds long
export function cutSegment(s, x1, y1, x2, y2, dt) {
  if (s.over || Math.hypot(x2 - x1, y2 - y1) / Math.max(dt, 0.001) < MIN_SPEED) return 0;
  const add = [], gone = new Set(); let hits = 0;
  for (const p of s.items) {
    if (p.mode !== 'air' || p.cool > 0 || p.frac < 0.1 || p.lot.served) continue;
    if (segDist(p, x1, y1, x2, y2) > p.rad * 0.9) continue;
    const lot = p.lot;
    if (lot.cuts === 0) {
      const ol = openLine(s, lot.ing, false);
      if (ol) { lot.target = ol; ol.l.res++; } else lot.wasted = true;
    }
    lot.cuts++; hits++;
    const kids = split(s, p, x1, y1, x2, y2);
    gone.add(p); add.push(...kids); lot.pieces += kids.length - 1;
    emit(s, 'cut', { x: p.x, y: p.y, ing: lot.ing, dx: x2 - x1, dy: y2 - y1, frac: p.frac });
    if (lot.wasted) {
      if (lot.cuts === 1) waste(s, p, lot.ing === 'egg' ? 'cracked' : 'unordered');
    } else if (lot.target.l.cut === 'slice') {
      serve(s, lot, add, gone, p);
    } else {
      if (lot.cuts === 1) lot.hang = NIGHT.hang;
      if (lot.cuts >= CUTS.dice.cuts) serve(s, lot, add, gone, p, true);
      else emit(s, 'dicecut', { x: p.x, y: p.y, n: lot.cuts });
    }
  }
  if (gone.size) {
    s.items = s.items.filter((p) => !gone.has(p)).concat(add);
    for (const p of add) if (p.lot.hang && !p.lot.served) p.hang = p.lot.hang;
  }
  return hits;
}
// a tap: catch an egg whole
export function tap(s, x, y) {
  if (s.over) return false;
  const p = s.items.filter((q) => q.mode === 'air' && q.planes.length === 0 && q.ing === 'egg' && Math.hypot(q.x - x, q.y - y) < q.rad * 1.25)
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  if (!p) return false;
  const lot = p.lot, ol = openLine(s, lot.ing, true);
  if (!ol) { lot.wasted = true; lot.cuts = 1; waste(s, p, 'unordered'); p.mode = 'drop'; p.vy = Math.max(p.vy, 120); return true; }
  lot.target = ol; ol.l.res++;
  s.stats.eggs++;
  serve(s, lot, [], new Set(), p);
  return true;
}
function waste(s, p, kind) {
  s.waste++; s.coins = Math.max(0, s.coins - PAY.waste); s.swipe.chain = 0;
  if (kind === 'cracked') s.stats.cracked++;
  emit(s, 'waste', { x: p.x, y: p.y, ing: p.ing, kind });
  if (!s.firsts.waste) { s.firsts.waste = true; emit(s, 'hint', { key: 'waste' }); }
}
function serve(s, lot, add, gone, at, diced) {
  lot.served = true;
  const { tk, l } = lot.target;
  const pieces = s.items.concat(add).filter((q) => q.lot === lot && !gone.has(q) && q.mode === 'air');
  const i = tk.lines.indexOf(l), dst = { x: slotX(tk.slot) - 40, y: lineY(i) };
  pieces.forEach((q, k) => { q.mode = 'fly'; q.fx0 = q.x; q.fy0 = q.y; q.ft = -k * 0.04; q.dst = dst; q.hang = 0; });
  lot.flyLeft = pieces.length;
  if (l.cut === 'slice') s.stats.slices++; else if (l.cut === 'dice') s.stats.dices++;
  const sw = s.swipe; sw.chain++;
  emit(s, 'served', { x: at.x, y: at.y, ing: lot.ing, cut: l.cut, diced: !!diced, tk });
  if (sw.chain >= 2 && sw.chain > sw.said) {
    const n = Math.min(sw.chain, PAY.chain.length - 1), bonus = PAY.chain[n] - PAY.chain[n - 1];
    sw.said = sw.chain; s.coins += bonus;
    emit(s, 'chain', { n: sw.chain, bonus, word: CHAIN_WORDS[n], x: at.x, y: at.y });
  }
  s.bestChain = Math.max(s.bestChain, sw.chain);
}
function landed(s, lot) {
  if (--lot.flyLeft > 0) return;
  const { tk, l } = lot.target;
  l.res = Math.max(0, l.res - 1);
  if (tk.state !== 'wait') return; // they walked off while it was flying
  l.done++;
  emit(s, 'land', { tk, l });
  if (tk.lines.every((q) => q.done >= q.qty)) {
    tk.state = 'out'; tk.mood = 'happy';
    const base = Math.round(tk.lines.reduce((a, q) => a + q.qty * CUTS[q.cut].pay, 0) * (tk.mastered ? PAY.master : 1));
    const tip = Math.ceil(PAY.tipMax * tk.left / tk.patience) * (tk.vip ? NIGHT.vipTip : 1);
    s.coins += base + tip; s.tips += tip; s.servedTickets++;
    s.tonight[tk.dish] = (s.tonight[tk.dish] || 0) + 1;
    if (tk.vip) s.stats.vip++;
    if (tk.left / tk.patience > 0.6) s.stats.perfect++;
    emit(s, 'done', { tk, base, tip });
  }
}

// ---------- the step ----------
function finish(s, why) { if (s.over) return; s.over = true; s.why = why; emit(s, 'over', { why }); }
export function step(s) {
  if (s.over) return;
  const dt = DT;
  s.t += dt;
  if (!s.rush && s.t >= s.len - NIGHT.rushAt) { s.rush = true; emit(s, 'rush', {}); emit(s, 'hint', { key: 'rush' }); }
  if (s.t >= s.len && !s.closing) { s.closing = true; s.queue.length = 0; emit(s, 'closing', {}); }
  if (!s.closing) {
    stepTickets(s, dt);
    s.nextVolley -= dt; if (s.nextVolley <= 0) volley(s);
    while (s.queue.length && s.queue[0].at <= s.t) { const q = s.queue.shift(); launch(s, q.ing, q.x, q.apex); }
  } else {
    for (const tk of s.tickets) if (tk.state !== 'wait') tk.outT += dt;
  }
  const H = s.H;
  for (const p of s.items) {
    p.cool = Math.max(0, p.cool - dt);
    if (p.mode === 'air' || p.mode === 'drop') {
      const slow = p.hang > 0; p.hang = Math.max(0, p.hang - dt);
      if (slow) { p.vx *= 0.995; p.vy *= 0.995; }
      p.vy += G * (slow ? NIGHT.hangG : 1) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt * (slow ? 0.4 : 1);
      if ((p.x < p.rad && p.vx < 0) || (p.x > W - p.rad && p.vx > 0)) p.vx *= -0.6;
      if (p.y > H + 60 && p.vy > 0) {
        p.dead = true; const lot = p.lot; lot.pieces--;
        if (lot.pieces <= 0 && lot.target && !lot.served) { lot.target.l.res = Math.max(0, lot.target.l.res - 1); emit(s, 'notdiced', { x: p.x }); }
      }
    } else if (p.mode === 'fly') {
      p.ft += dt; const k = clamp(p.ft / 0.5, 0, 1), e = 1 - Math.pow(1 - k, 3);
      p.x = p.fx0 + (p.dst.x - p.fx0) * e; p.y = p.fy0 + (p.dst.y - p.fy0) * e - Math.sin(k * Math.PI) * 60;
      p.scale = 1 - 0.65 * e; p.a += 8 * dt;
      if (k >= 1) { p.dead = true; landed(s, p.lot); }
    }
  }
  s.items = s.items.filter((p) => !p.dead);
  if (s.closing && (!s.items.some((p) => p.mode === 'fly') || s.t > s.len + 1.5)) finish(s, 'closed');
}
export function run(s, sec) { for (let i = 0; i < sec / DT && !s.over; i++) step(s); }
// the counter's top edge: anything below it is behind the counter
export const counterY = (s) => s.H - COUNTER;
export { ING_KEYS };

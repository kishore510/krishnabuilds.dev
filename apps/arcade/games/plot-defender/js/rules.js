// The rules of Plot Defender. Pure: no DOM, no canvas, no audio. The page and
// the tests both drive it the same way:
//   const G = newGame({ plot, seed, unlocked })
//   place(G, spot, kind) / upgrade(G, spot) / sell(G, spot) / callWave(G)
//   step(G)   (one fixed 1/60 s tick), then read and clear G.events
// G.over is null, 'done' (every wave seen off) or 'stripped' (nothing left).
import {
  CELL, COLS, ROWS, DT, CROPS, PESTS, HELPERS, UPGRADE_MULT, SELL_BACK, CARRY_SLOW,
  PREP_TIME, EARLY_BONUS, WAVE_BONUS, RIBBONS, PLOTS, OPEN_DAY, ENDLESS, BARROW_ID,
} from './data.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const cx = (c) => c * CELL + CELL / 2, cy = (r) => r * CELL + CELL / 2;
const hyp = Math.hypot;

export function plotById(id) { return id === OPEN_DAY.id ? OPEN_DAY : PLOTS.find((p) => p.id === id); }

// ---------- reading a plot's map ----------
// BFS over path cells from each gate to the barrow gives each gate's route.
export function parseMap(plot) {
  const m = plot.map, at = (r, c) => (r >= 0 && r < ROWS && c >= 0 && c < COLS ? m[r][c] : ' ');
  const gates = [], beds = [], spots = [], decor = [];
  let barrow = null;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = at(r, c);
    if (ch === 'E') gates.push({ r, c });
    else if (ch === 'X') barrow = { r, c };
    else if (ch === 'o') spots.push({ r, c, x: cx(c), y: cy(r) });
    else if (CROPS[ch]) beds.push({ r, c, x: cx(c), y: cy(r), crop: CROPS[ch].id, key: ch });
    else if (ch === 't' || ch === 'w' || ch === 'f') decor.push({ r, c, x: cx(c), y: cy(r), kind: ch });
  }
  const walk = (ch) => ch === '#' || ch === 'E' || ch === 'X';
  const routes = gates.map((gt) => {
    const prev = new Map(), key = (r, c) => r * 100 + c, q = [[gt.r, gt.c]];
    prev.set(key(gt.r, gt.c), null);
    while (q.length) {
      const [r, c] = q.shift();
      if (r === barrow.r && c === barrow.c) break;
      for (const [dr, dc] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) {
        const nr = r + dr, nc = c + dc;
        if (!walk(at(nr, nc)) || prev.has(key(nr, nc))) continue;
        prev.set(key(nr, nc), [r, c]); q.push([nr, nc]);
      }
    }
    const cells = [];
    for (let p = [barrow.r, barrow.c]; p; p = prev.get(key(p[0], p[1]))) cells.unshift(p);
    if (cells[0][0] !== gt.r || cells[0][1] !== gt.c) throw new Error(`${plot.id}: gate ${gt.r},${gt.c} has no way to the barrow`);
    // start off the edge the gate sits on
    const off = gt.r === 0 ? [-1, 0] : gt.r === ROWS - 1 ? [1, 0] : gt.c === 0 ? [0, -1] : [0, 1];
    const pts = [{ x: cx(gt.c) + off[1] * CELL * 1.2, y: cy(gt.r) + off[0] * CELL * 1.2 }];
    cells.forEach(([r, c]) => pts.push({ x: cx(c), y: cy(r) }));
    // keep only the corners
    const wp = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = wp[wp.length - 1], b = pts[i], n = pts[i + 1];
      if (Math.sign(b.x - a.x) !== Math.sign(n.x - b.x) || Math.sign(b.y - a.y) !== Math.sign(n.y - b.y)) wp.push(b);
    }
    wp.push(pts[pts.length - 1]);
    const route = makeRoute(wp);
    route.cells = cells;
    return route;
  });
  // each bed's stop on each route: the path cell next to it, as a distance
  for (const b of beds) {
    b.stops = routes.map((rt) => {
      let best = null;
      rt.cells.forEach(([r, c]) => {
        if (Math.abs(r - b.r) + Math.abs(c - b.c) !== 1) return;
        const d = distOnRoute(rt, cx(c), cy(r));
        if (best == null || d < best) best = d;
      });
      return best;
    });
  }
  const bar = { x: cx(barrow.c), y: cy(barrow.r), r: barrow.r, c: barrow.c };
  return { gates, routes, beds, spots, decor, barrow: bar };
}
function makeRoute(wp) {
  const seg = [], cum = [0];
  for (let i = 0; i < wp.length - 1; i++) { const l = hyp(wp[i + 1].x - wp[i].x, wp[i + 1].y - wp[i].y); seg.push(l); cum.push(cum[i] + l); }
  return { wp, seg, cum, len: cum[cum.length - 1] };
}
function distOnRoute(rt, x, y) {
  for (let i = 0; i < rt.seg.length; i++) {
    const a = rt.wp[i], b = rt.wp[i + 1];
    const t = ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (rt.seg[i] * rt.seg[i] || 1);
    if (t >= -0.001 && t <= 1.001) { const px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t; if (hyp(px - x, py - y) < 1) return rt.cum[i] + rt.seg[i] * t; }
  }
  return null;
}
export function pointAt(rt, d) {
  d = Math.max(0, Math.min(rt.len, d));
  let i = 0; while (i < rt.seg.length - 1 && rt.cum[i + 1] < d) i++;
  const a = rt.wp[i], b = rt.wp[i + 1], t = rt.seg[i] ? (d - rt.cum[i]) / rt.seg[i] : 0;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, ang: Math.atan2(b.y - a.y, b.x - a.x) };
}

// ---------- a game ----------
export function newGame(opts) {
  const plot = typeof opts.plot === 'string' ? plotById(opts.plot) : opts.plot;
  const M = parseMap(plot);
  const r = rng(opts.seed == null ? 1 : opts.seed);
  const bedVeg = opts.bedVeg || 5;
  const beds = M.beds.map((b, i) => ({ ...b, i, veg: bedVeg, start: bedVeg, wob: 0 }));
  const G = {
    plot, M, rand: r, t: 0, beds,
    barrow: { ...M.barrow, veg: plot.barrow, start: plot.barrow, i: BARROW_ID, crop: BARROW_ID },
    spots: M.spots.map((s, i) => ({ ...s, i, h: null })),
    pests: [], nextId: 1,
    compost: plot.compost, wave: -1, phase: 'prep', prepT: 0, queue: [], waveT: 0,
    endless: plot.id === OPEN_DAY.id,
    total: 0, over: null, events: [],
    unlocked: opts.unlocked || Object.keys(HELPERS),
    stats: { knocked: 0, saved: 0, lost: 0, spent: 0, waves: 0, earlyCalls: 0, builtKinds: {} },
  };
  G.total = beds.reduce((a, b) => a + b.veg, 0) + G.barrow.veg;
  G.waveCount = G.endless ? Infinity : plot.waves.length;
  return G;
}
export const vegHome = (G) => G.beds.reduce((a, b) => a + b.veg, 0) + G.barrow.veg;
export const vegCarried = (G) => G.pests.reduce((a, p) => a + (p.carry || 0), 0);
export function result(G) {
  const kept = vegHome(G), pct = G.total ? kept / G.total : 0;
  let ribbon = 0;
  if (G.over === 'done') for (let i = RIBBONS.length - 1; i > 0; i--) if (pct >= RIBBONS[i].min - 1e-9) { ribbon = i; break; }
  return { kept, total: G.total, pct, ribbon, waves: G.stats.waves };
}

// ---------- helpers: plant, upgrade, dig up ----------
export const helperCost = (kind) => HELPERS[kind].cost;
export function upgradeCost(h) { return h.lv >= 3 ? null : Math.round(HELPERS[h.kind].cost * UPGRADE_MULT[h.lv - 1]); }
export function sellValue(h) { return Math.floor(h.spent * SELL_BACK); }
export function canPlace(G, spot, kind) {
  const s = G.spots[spot];
  return !!(s && !s.h && HELPERS[kind] && G.unlocked.includes(kind) && G.compost >= helperCost(kind) && !G.over);
}
export function place(G, spot, kind) {
  if (!canPlace(G, spot, kind)) return false;
  const s = G.spots[spot], cost = helperCost(kind);
  G.compost -= cost; G.stats.spent += cost; G.stats.builtKinds[kind] = true;
  s.h = { kind, lv: 1, spent: cost, cd: 0.2, x: s.x, y: s.y, hx: s.x, hy: s.y, target: null, anim: 0, face: 1, busy: 0 };
  G.events.push({ e: 'place', spot, kind, x: s.x, y: s.y });
  return true;
}
export function upgrade(G, spot) {
  const s = G.spots[spot]; if (!s || !s.h || G.over) return false;
  const c = upgradeCost(s.h); if (c == null || G.compost < c) return false;
  G.compost -= c; G.stats.spent += c; s.h.lv++; s.h.spent += c;
  G.events.push({ e: 'upgrade', spot, kind: s.h.kind, lv: s.h.lv, x: s.x, y: s.y });
  return true;
}
export function sell(G, spot) {
  const s = G.spots[spot]; if (!s || !s.h || G.over) return false;
  const v = sellValue(s.h); G.compost += v;
  G.events.push({ e: 'sell', spot, kind: s.h.kind, x: s.x, y: s.y, value: v });
  s.h = null; return true;
}

// ---------- waves ----------
export function waveGroups(G, i) {
  if (!G.endless) return G.plot.waves[i] || [];
  // endless: spend a budget on the pests open so far
  const r = rng(9001 + i * 7919), pool = ENDLESS.pool(i), groups = [];
  let budget = ENDLESS.budget(i), at = 0;
  if (i > 0 && (i + 1) % ENDLESS.bossEvery === 0) { groups.push({ p: 'badger', n: 1, gap: 1, at: 3, g: 0 }); budget -= ENDLESS.costs.badger * 0.6; }
  while (budget > 0.5 && groups.length < 6) {
    const p = pool[Math.floor(r() * pool.length)], c = ENDLESS.costs[p];
    const n = Math.max(1, Math.min(p === 'mouse' ? 12 : 10, Math.round((budget * (0.35 + r() * 0.4)) / c)));
    groups.push({ p, n, gap: p === 'mouse' ? 0.3 : Math.max(0.55, 1.6 - i * 0.05), at, g: 0 });
    budget -= n * c; at += 1.5 + r() * 3;
  }
  return groups;
}
export function wavePreview(G, i) {
  const out = {};
  for (const gr of waveGroups(G, i)) out[gr.p] = (out[gr.p] || 0) + gr.n;
  return out;
}
export function callWave(G) {
  if (G.over || G.phase !== 'prep') return false;
  const next = G.wave + 1;
  if (next >= G.waveCount) return false;
  if (G.wave >= 0 && G.prepT > 0) { const b = Math.floor(G.prepT * EARLY_BONUS); if (b > 0) { G.compost += b; G.events.push({ e: 'early', bonus: b }); } G.stats.earlyCalls++; }
  G.wave = next; G.phase = 'wave'; G.waveT = 0;
  const groups = waveGroups(G, next), nGates = G.M.routes.length;
  G.queue = [];
  let alt = 0;
  for (const gr of groups) for (let k = 0; k < gr.n; k++) {
    const gate = gr.g === -1 ? (alt++ % nGates) : Math.min(gr.g, nGates - 1);
    G.queue.push({ t: gr.at + k * gr.gap, p: gr.p, gate });
  }
  G.queue.sort((a, b) => a.t - b.t);
  G.events.push({ e: 'wave', i: next, boss: groups.some((gr) => PESTS[gr.p].boss) });
  return true;
}
function hpMult(G) { return G.endless ? G.plot.hp * ENDLESS.hp(G.wave) : G.plot.hp; }

// ---------- pests ----------
function likes(p, crop) { return crop === BARROW_ID || PESTS[p.type].likes.includes(crop); }
// the bed this pest heads for: a random liked bed with veg left, ahead of it
function pickTarget(G, p) {
  const def = PESTS[p.type], fly = def.mode === 'fly';
  const opts = G.beds.filter((b) => b.veg > 0 && likes(p, b.crop) && (fly || (b.stops[p.route] != null && b.stops[p.route] >= p.d - 2)));
  if (opts.length) {
    // bigger beds and nearer beds are a little more tempting
    let tot = 0; const w = opts.map((b) => { const v = 1 + b.veg * 0.25; tot += v; return v; });
    let x = G.rand() * tot;
    for (let i = 0; i < opts.length; i++) { x -= w[i]; if (x <= 0) return opts[i]; }
    return opts[opts.length - 1];
  }
  return G.barrow.veg > 0 ? G.barrow : null;
}
function stopOf(G, p, bed) { return bed === G.barrow ? G.M.routes[p.route].len : bed.stops[p.route]; }

function spawn(G, type, gate) {
  const def = PESTS[type], route = Math.min(gate, G.M.routes.length - 1), rt = G.M.routes[route];
  const hp = def.hp * hpMult(G);
  const p = { id: G.nextId++, type, route, d: 0, hp, max: hp, state: def.mode === 'dig' ? 'dig' : def.mode === 'fly' ? 'fly' : 'walk',
    speedJ: 0.92 + G.rand() * 0.16, slowT: 0, slowF: 0, carry: 0, eatT: 0, bed: null, x: 0, y: 0, ang: 0, hitT: 0, seed: G.rand() * 1000, src: null };
  if (def.mode === 'fly') {
    // from a point along the top or side edges, not over the gate
    const side = G.rand();
    p.sx = side < 0.6 ? 20 + G.rand() * 320 : side < 0.8 ? -24 : 384;
    p.sy = side < 0.6 ? -26 : 40 + G.rand() * 200;
    p.x = p.sx; p.y = p.sy; p.f = 0;
  } else { const q = pointAt(rt, 0); p.x = q.x; p.y = q.y; }
  p.bed = pickTarget(G, p);
  if (def.mode === 'fly' && p.bed) { p.tx = p.bed.x + (G.rand() - 0.5) * 14; p.ty = p.bed.y + (G.rand() - 0.5) * 10; p.flen = hyp(p.tx - p.sx, p.ty - p.sy); }
  G.pests.push(p);
  G.events.push({ e: 'spawn', type, id: p.id, x: p.x, y: p.y, boss: !!def.boss });
  return p;
}
export const airborne = (p) => p.state === 'fly' || p.state === 'flyoff';
export const hidden = (p) => p.state === 'dig' || p.state === 'gone';
function speedOf(p) {
  const def = PESTS[p.type];
  let s = def.speed * p.speedJ;
  if (p.slowT > 0) s *= 1 - p.slowF * (def.boss ? 0.5 : 1);
  if (p.carry) s *= CARRY_SLOW;
  return s;
}
function stepPest(G, p) {
  const def = PESTS[p.type], rt = G.M.routes[p.route];
  if (p.slowT > 0) p.slowT -= DT;
  if (p.hitT > 0) p.hitT -= DT;
  if (p.state === 'walk' || p.state === 'dig') {
    // the bed went empty before we got there: think again
    if (p.bed && p.bed.veg <= 0) p.bed = pickTarget(G, p);
    if (!p.bed) { p.state = 'flee'; return; }
    const stop = stopOf(G, p, p.bed);
    p.d = Math.min(stop, p.d + speedOf(p) * DT);
    const q = pointAt(rt, p.d); p.x = q.x; p.y = q.y; p.ang = q.ang;
    if (p.d >= stop - 0.01) {
      p.state = 'eat'; p.eatT = def.eat; p.surfaced = def.mode === 'dig';
      // sit at the bed's edge, between the path and the bed
      p.ex = p.x + (p.bed.x - p.x) * 0.38; p.ey = p.y + (p.bed.y - p.y) * 0.38;
      G.events.push({ e: 'munch', id: p.id, type: p.type, x: p.ex, y: p.ey, bed: p.bed.i });
    }
  } else if (p.state === 'eat') {
    p.x = p.ex; p.y = p.ey;
    if (p.bed.veg <= 0) {
      // someone else finished this bed first: find another
      if (def.mode === 'fly') { p.state = 'fly'; p.bed = null; return; }
      p.state = def.mode === 'dig' ? 'dig' : 'walk'; p.bed = pickTarget(G, p);
      if (!p.bed) { if (def.mode === 'dig') { lose(G, p); p.state = 'gone'; } else p.state = 'flee'; }
      return;
    }
    p.eatT -= DT;
    if (p.eatT <= 0) {
      const n = Math.min(def.bites, p.bed.veg);
      p.bed.veg -= n; p.carry = n; p.src = p.bed; p.bed.wob = 1;
      G.events.push({ e: 'grab', id: p.id, type: p.type, n, x: p.x, y: p.y, bed: p.bed.i, crop: p.bed.crop });
      if (def.mode === 'dig') { lose(G, p); p.state = 'gone'; G.events.push({ e: 'dive', id: p.id, x: p.x, y: p.y }); }
      else if (def.mode === 'fly') { p.state = 'flyoff'; p.f = 0; p.fx0 = p.x; p.fy0 = p.y; p.flen = hyp(p.sx - p.x, p.sy - p.y); }
      else { p.state = 'flee'; }
    }
  } else if (p.state === 'flee') {
    p.d -= speedOf(p) * DT;
    const q = pointAt(rt, p.d); p.x = q.x; p.y = q.y; p.ang = q.ang + Math.PI;
    if (p.d <= 0) { lose(G, p); p.state = 'gone'; }
  } else if (p.state === 'fly') {
    if (!p.bed || p.bed.veg <= 0) {
      p.bed = pickTarget(G, p);
      if (!p.bed) { p.state = 'flyoff'; p.f = 0; p.fx0 = p.x; p.fy0 = p.y; p.flen = hyp(p.sx - p.x, p.sy - p.y); return; }
      p.sx0 = p.x; p.sy0 = p.y; p.tx = p.bed.x; p.ty = p.bed.y; p.f = 0; p.flen = hyp(p.tx - p.x, p.ty - p.y); p.retarget = true;
    }
    const x0 = p.retarget ? p.sx0 : p.sx, y0 = p.retarget ? p.sy0 : p.sy;
    p.f = Math.min(p.flen, p.f + speedOf(p) * DT);
    const t = p.flen ? p.f / p.flen : 1;
    p.x = x0 + (p.tx - x0) * t; p.y = y0 + (p.ty - y0) * t; p.ang = Math.atan2(p.ty - y0, p.tx - x0);
    if (t >= 1) { p.state = 'eat'; p.eatT = def.eat; p.ex = p.x; p.ey = p.y; G.events.push({ e: 'munch', id: p.id, type: p.type, x: p.x, y: p.y, bed: p.bed.i }); }
  } else if (p.state === 'flyoff') {
    p.f = Math.min(p.flen, p.f + speedOf(p) * DT);
    const t = p.flen ? p.f / p.flen : 1;
    p.x = p.fx0 + (p.sx - p.fx0) * t; p.y = p.fy0 + (p.sy - p.fy0) * t; p.ang = Math.atan2(p.sy - p.fy0, p.sx - p.fx0);
    if (t >= 1) { lose(G, p); p.state = 'gone'; }
  }
}
function lose(G, p) {
  if (p.carry) { G.stats.lost += p.carry; G.events.push({ e: 'lost', id: p.id, n: p.carry, type: p.type, x: p.x, y: p.y }); p.carry = 0; }
  else G.events.push({ e: 'left', id: p.id, type: p.type });
}
// push a flying pigeon back along its line (the scarecrow's flap)
function pushBack(p, px) {
  if (p.state === 'fly') p.f = Math.max(0, p.f - px);
  else { p.slowT = Math.max(p.slowT, 0.8); p.slowF = Math.max(p.slowF, 0.5); } // a thief flapped at loses its nerve
}
export function damage(G, p, amt, from) {
  if (p.state === 'gone' || p.hp <= 0 || amt <= 0) return false;
  p.hp -= amt; p.hitT = 0.12;
  G.events.push({ e: 'hit', id: p.id, type: p.type, x: p.x, y: p.y, amt, from });
  if (p.hp > 0) return false;
  const def = PESTS[p.type];
  G.compost += def.reward; G.stats.knocked++;
  G.events.push({ e: 'pop', id: p.id, type: p.type, x: p.x, y: p.y, reward: def.reward, boss: !!def.boss, carried: p.carry });
  if (p.carry) {
    const home = p.src || G.barrow;
    home.veg += p.carry; G.stats.saved += p.carry;
    G.events.push({ e: 'saved', n: p.carry, x: p.x, y: p.y, tx: home.x, ty: home.y, bed: home.i, crop: home.crop });
    p.carry = 0;
  }
  p.state = 'gone';
  return true;
}

// ---------- helpers at work ----------
function canHit(kind, p) {
  if (p.state === 'gone' || hidden(p)) return false;
  const h = HELPERS[kind].hits;
  return airborne(p) ? !!h.air : !!h.ground;
}
// thieves first, then the ones eating, then the furthest along
function threat(p) { return (p.carry ? 1000 : 0) + (p.state === 'eat' ? 500 - p.eatT * 50 : 0) + (p.d || p.f || 0); }
function inRange(G, kind, x, y, r) {
  const out = [];
  for (const p of G.pests) if (canHit(kind, p) && hyp(p.x - x, p.y - y) <= r + PESTS[p.type].r * 0.5) out.push(p);
  return out;
}
function best(list) { let b = null, bt = -1; for (const p of list) { const t = threat(p); if (t > bt) { bt = t; b = p; } } return b; }

function stepHelper(G, s) {
  const h = s.h, def = HELPERS[h.kind], L = def.lv[h.lv - 1];
  h.cd -= DT; if (h.anim > 0) h.anim -= DT;
  if (def.kind === 'roam') {
    // the hedgehog: trot to the best target within reach of home, nibble, come back
    let tgt = h.target && G.pests.includes(h.target) && canHit(h.kind, h.target) && hyp(h.target.x - s.x, h.target.y - s.y) <= L.r + 10 ? h.target : null;
    if (!tgt) tgt = best(inRange(G, h.kind, s.x, s.y, L.r));
    h.target = tgt;
    const gx = tgt ? tgt.x : s.x, gy = tgt ? tgt.y : s.y;
    const dx = gx - h.hx, dy = gy - h.hy, dist = hyp(dx, dy), reach = tgt ? 10 + PESTS[tgt.type].r * 0.6 : 0.5;
    if (dist > reach) {
      const mv = Math.min(dist - reach, L.speed * DT);
      h.hx += (dx / dist) * mv; h.hy += (dy / dist) * mv; if (Math.abs(dx) > 0.5) h.face = dx > 0 ? 1 : -1;
      h.busy = 1;
    } else h.busy = tgt ? 2 : 0;
    if (tgt && dist <= reach + 2 && h.cd <= 0) {
      h.cd = L.every; h.anim = 0.25;
      damage(G, tgt, L.dmg * def.vs[tgt.type], h.kind);
      G.events.push({ e: 'nibble', x: tgt.x, y: tgt.y, spot: s.i });
    }
    return;
  }
  if (h.cd > 0) return;
  const list = inRange(G, h.kind, s.x, s.y, L.r);
  if (!list.length) return;
  if (def.kind === 'pulse') {
    h.cd = L.every; h.anim = 0.45;
    G.events.push({ e: 'spray', spot: s.i, x: s.x, y: s.y, r: L.r });
    for (const p of list) { p.slowT = Math.max(p.slowT, L.slowT); p.slowF = Math.max(p.slowT > 0 ? p.slowF : 0, L.slow * (p.type === 'slug' ? 0.3 : 1)); damage(G, p, L.dmg * def.vs[p.type], h.kind); }
  } else if (def.kind === 'flap') {
    h.cd = L.every; h.anim = 0.5;
    G.events.push({ e: 'flap', spot: s.i, x: s.x, y: s.y, r: L.r, birds: list.some(airborne) });
    for (const p of list) { if (airborne(p)) pushBack(p, L.push); damage(G, p, L.dmg * def.vs[p.type], h.kind); }
  } else if (def.kind === 'pounce') {
    const tgt = best(list); h.cd = L.every; h.anim = 0.45; h.tx = tgt.x; h.ty = tgt.y; h.face = tgt.x >= s.x ? 1 : -1;
    G.events.push({ e: 'pounce', spot: s.i, x: s.x, y: s.y, tx: tgt.x, ty: tgt.y });
    damage(G, tgt, L.dmg * def.vs[tgt.type], h.kind);
  } else if (def.kind === 'swarm') {
    h.cd = L.every; h.anim = 0.3;
    const sorted = list.slice().sort((a, b) => threat(b) - threat(a)).slice(0, L.n);
    for (const p of sorted) { damage(G, p, L.dmg * def.vs[p.type], h.kind); G.events.push({ e: 'sting', spot: s.i, x: p.x, y: p.y }); }
  }
}

// ---------- the tick ----------
export function step(G) {
  if (G.over) return;
  G.t += DT;
  for (const b of G.beds) if (b.wob > 0) b.wob = Math.max(0, b.wob - DT * 2);
  if (G.phase === 'prep') {
    if (G.wave >= 0) { G.prepT -= DT; if (G.prepT <= 0) callWave(G); }
  } else if (G.phase === 'wave') {
    G.waveT += DT;
    while (G.queue.length && G.queue[0].t <= G.waveT) { const q = G.queue.shift(); spawn(G, q.p, q.gate); }
  }
  for (const p of G.pests) stepPest(G, p);
  for (const s of G.spots) if (s.h) stepHelper(G, s);
  G.pests = G.pests.filter((p) => p.state !== 'gone');
  // the plot is stripped bare
  if (vegHome(G) + vegCarried(G) <= 0) { G.over = 'stripped'; G.events.push({ e: 'over', how: 'stripped' }); return; }
  if (G.phase === 'wave' && !G.queue.length && !G.pests.length) {
    G.stats.waves = G.wave + 1;
    const bonus = WAVE_BONUS(G.wave); G.compost += bonus;
    G.events.push({ e: 'cleared', i: G.wave, bonus });
    if (G.endless && (G.wave + 1) % OPEN_DAY.regrow === 0) {
      for (const b of G.beds) if (b.veg < b.start) { b.veg++; b.wob = 1; G.events.push({ e: 'regrow', bed: b.i, x: b.x, y: b.y }); }
    }
    if (G.wave + 1 >= G.waveCount) { G.over = 'done'; G.events.push({ e: 'over', how: 'done' }); return; }
    G.phase = 'prep'; G.prepT = PREP_TIME;
  }
}
// run until the current wave is over (bots and tests)
export function runWave(G, maxS) {
  const end = G.t + (maxS || 600);
  while (!G.over && G.phase === 'wave' && G.t < end) step(G);
}

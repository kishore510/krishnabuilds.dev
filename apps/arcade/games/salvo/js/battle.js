// The rules of a battle and the admirals' aim. Pure: no DOM, no clock.
// A battle is two sides, `p` (you) and `e` (the admiral). Each side's
// `known` grid is what the OTHER side has learned about its waters:
// 0 unknown, 1 clear (a miss, a wake, a silent sonar), 2 hit, 3 part of a
// sunk ship. Everything random comes from the battle's own seeded stream,
// so a seed and the same moves give the same battle.
import { N, SHIPS, ORDERS, ADMIRALS, pattern } from './data.js';

export const UNKNOWN = 0, CLEAR = 1, HIT = 2, SUNK = 3;
export const idx = (x, y) => y * N + x;
export const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

// ---------- fleets ----------
export function shipCells(x, y, dir, len) { const out = []; for (let i = 0; i < len; i++) out.push(dir ? [x, y + i] : [x + i, y]); return out; }
// A placement list is [{id, x, y, dir}] in SHIPS order.
export function fleetProblems(list) {
  if (!Array.isArray(list) || list.length !== SHIPS.length) return 'wrong ships';
  const taken = new Set();
  for (let i = 0; i < SHIPS.length; i++) {
    const s = list[i];
    if (!s || s.id !== SHIPS[i].id) return 'wrong ships';
    for (const [x, y] of shipCells(s.x, s.y, s.dir ? 1 : 0, SHIPS[i].len)) {
      if (!inside(x, y)) return 'off the board';
      if (taken.has(idx(x, y))) return 'overlap';
      taken.add(idx(x, y));
    }
  }
  return null;
}
function touches(taken, cells) {
  for (const [x, y] of cells) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (taken.has(idx(x + i, y + j)) && inside(x + i, y + j)) return true;
  return false;
}
const onRim = (cells) => cells.some(([x, y]) => x === 0 || y === 0 || x === N - 1 || y === N - 1);
const allOnRim = (cells) => cells.every(([x, y]) => x === 0 || y === 0 || x === N - 1 || y === N - 1);
// how busy a cell is for a hunter with no information (the middle is busiest)
function busy(x, y) { const dx = Math.min(x, N - 1 - x), dy = Math.min(y, N - 1 - y); return Math.min(dx, 2) + Math.min(dy, 2); }

function tryFleet(r, style) {
  const taken = new Set(), list = [];
  const half = Math.floor(r() * 4); // cluster: 0 left, 1 right, 2 top, 3 bottom
  for (const def of SHIPS) {
    let ok = false;
    for (let t = 0; t < 400 && !ok; t++) {
      const dir = r() < 0.5 ? 0 : 1;
      const x = Math.floor(r() * (dir ? N : N - def.len + 1)), y = Math.floor(r() * (dir ? N - def.len + 1 : N));
      const cells = shipCells(x, y, dir, def.len);
      if (cells.some(([cx, cy]) => taken.has(idx(cx, cy)))) continue;
      const late = t > 300; // relax the habit rather than fail
      if ((style === 'spread' || style === 'smart') && !late && touches(taken, cells)) continue;
      if (style === 'edges' && !late && !(def.len <= 3 ? allOnRim(cells) : onRim(cells))) continue;
      if (style === 'cluster' && !late && !cells.every(([cx, cy]) => [cx < 5, cx >= 5, cy < 5, cy >= 5][half])) continue;
      cells.forEach(([cx, cy]) => taken.add(idx(cx, cy)));
      list.push({ id: def.id, x, y, dir }); ok = true;
    }
    if (!ok) return null;
  }
  return list;
}
export function randomFleet(r, style) {
  if (style === 'smart') {
    // several spread fleets; keep the one that sits furthest from busy water
    let best = null, bestScore = 1e9;
    for (let k = 0; k < 24; k++) {
      const f = tryFleet(r, 'spread'); if (!f) continue;
      let sc = 0; f.forEach((s, i) => shipCells(s.x, s.y, s.dir, SHIPS[i].len).forEach(([x, y]) => (sc += busy(x, y))));
      sc += r() * 6;
      if (sc < bestScore) { bestScore = sc; best = f; }
    }
    if (best) return best;
  }
  for (let k = 0; k < 50; k++) { const f = tryFleet(r, style || 'loose'); if (f) return f; }
  return tryFleet(r, 'loose');
}

function makeSide(list, orders, chargeBonus) {
  const own = new Array(N * N).fill(-1);
  const ships = list.map((p, i) => {
    const def = SHIPS[i], cells = shipCells(p.x, p.y, p.dir ? 1 : 0, def.len);
    cells.forEach(([x, y]) => (own[idx(x, y)] = i));
    return { id: def.id, name: def.name, len: def.len, x: p.x, y: p.y, dir: p.dir ? 1 : 0, cells, hit: cells.map(() => false), sunk: false, order: def.slot >= 0 && orders[def.slot] ? orders[def.slot] : null, sunkAt: -1 };
  });
  const charge = {}, need = {};
  for (const s of ships) if (s.order) { charge[s.order] = 0; need[s.order] = Math.max(1, ORDERS[s.order].charge - (chargeBonus || 0)); }
  return { ships, own, known: new Array(N * N).fill(UNKNOWN), sonar: [], charge, need, lost: {}, dir: {}, stats: { turns: 0, shots: 0, hits: 0, sunk: 0, firstSunk: null, orders: 0 } };
}

// newBattle({ seed, admiral (index), fleet (placement list), loadout (order ids) })
export function newBattle(o) {
  const adm = ADMIRALS[o.admiral || 0], r = rng(o.seed >>> 0);
  const fleet = o.fleet && !fleetProblems(o.fleet) ? o.fleet : randomFleet(r, 'loose');
  const eFleet = randomFleet(r, adm.place);
  const B = { seed: o.seed >>> 0, r, ai: 0, adm, ai_i: o.admiral || 0, turn: 'p', over: false, winner: null, n: 0, events: [] };
  B.p = makeSide(fleet, (o.loadout || []).filter((id) => ORDERS[id] && id !== 'shell'), 0);
  B.e = makeSide(eFleet, adm.orders, adm.charge);
  return B;
}

export const other = (who) => (who === 'p' ? 'e' : 'p');
// Is `who`'s order loaded and carried by a ship still afloat?
export function ready(B, who, id) {
  if (id === 'shell') return true;
  const s = B[who];
  return id in s.charge && !s.lost[id] && s.charge[id] >= s.need[id];
}
export function carried(B, who) { return Object.keys(B[who].charge); }

function strike(B, who, x, y, ev) {
  const T = B[other(who)], A = B[who], k = idx(x, y);
  if (!inside(x, y) || T.known[k] !== UNKNOWN) return null;
  A.stats.shots++;
  const si = T.own[k];
  if (si < 0) { T.known[k] = CLEAR; ev.push({ type: 'miss', who, x, y }); return 'miss'; }
  const ship = T.ships[si]; ship.hit[ship.cells.findIndex(([cx, cy]) => cx === x && cy === y)] = true;
  T.known[k] = HIT; A.stats.hits++;
  if (ship.hit.every(Boolean)) {
    ship.sunk = true; ship.sunkAt = B.n; A.stats.sunk++;
    if (!A.stats.firstSunk) A.stats.firstSunk = ship.id;
    ship.cells.forEach(([cx, cy]) => (T.known[idx(cx, cy)] = SUNK));
    ev.push({ type: 'sunk', who, x, y, ship: si });
    if (ship.order && !T.lost[ship.order]) { T.lost[ship.order] = true; ev.push({ type: 'silenced', who, order: ship.order, ship: si }); }
    return 'sunk';
  }
  ev.push({ type: 'hit', who, x, y, ship: si });
  return 'hit';
}

// Is this a move `who` may make now? Targets: [[x, y], ...] for twin,
// otherwise x, y. Returns null when fine, or the reason.
export function check(B, who, id, x, y, dir, targets) {
  if (B.over) return 'over';
  if (B.turn !== who) return 'not your turn';
  if (!ORDERS[id]) return 'no such order';
  if (!ready(B, who, id)) return 'not loaded';
  const T = B[other(who)];
  if (id === 'twin') {
    if (!Array.isArray(targets) || !targets.length || targets.length > 2) return 'two targets';
    const open = T.known.filter((v) => v === UNKNOWN).length;
    if (targets.length < Math.min(2, open)) return 'two targets';
    if (targets.length === 2 && targets[0][0] === targets[1][0] && targets[0][1] === targets[1][1]) return 'same cell';
    for (const [tx, ty] of targets) if (!inside(tx, ty) || T.known[idx(tx, ty)] !== UNKNOWN) return 'known';
    return null;
  }
  if (!inside(x, y)) return 'off the board';
  if (id === 'shell' && T.known[idx(x, y)] !== UNKNOWN) return 'known';
  if (id === 'broadside' || id === 'mortar') {
    if (!pattern(id, x, y, dir).some(([cx, cy]) => inside(cx, cy) && T.known[idx(cx, cy)] === UNKNOWN)) return 'known';
  }
  if (id === 'torpedo' && !torpedoPath(x, y, dir).some(([cx, cy]) => T.known[idx(cx, cy)] === UNKNOWN)) return 'known';
  if (id === 'sonar' && T.sonar.some((s) => s.x === x && s.y === y)) return 'known';
  return null;
}
// a torpedo runs across row y from the left (dir 0) or up column x from the bottom (dir 1)
export function torpedoPath(x, y, dir) { const out = []; for (let i = 0; i < N; i++) out.push(dir ? [x, N - 1 - i] : [i, y]); return out; }

// Make a move. Returns false (and changes nothing) if `check` objects.
// The events of the move are appended to B.events.
export function act(B, who, id, x, y, dir, targets) {
  if (check(B, who, id, x, y, dir, targets)) return false;
  const A = B[who], T = B[other(who)], ev = [];
  B.n++;
  ev.push({ type: 'order', who, id, x, y, dir: dir ? 1 : 0, targets: targets ? targets.map((t) => t.slice()) : null });
  if (id === 'shell') strike(B, who, x, y, ev);
  else if (id === 'twin') targets.forEach(([tx, ty]) => strike(B, who, tx, ty, ev));
  else if (id === 'broadside' || id === 'mortar') pattern(id, x, y, dir).forEach(([cx, cy]) => strike(B, who, cx, cy, ev));
  else if (id === 'torpedo') {
    const path = torpedoPath(x, y, dir), wake = [];
    let end = path[path.length - 1], res = null;
    for (const [cx, cy] of path) {
      const k = idx(cx, cy);
      if (T.known[k] !== UNKNOWN) continue; // runs over wrecks and old splashes
      if (T.own[k] >= 0) { end = [cx, cy]; res = strike(B, who, cx, cy, ev); break; }
      T.known[k] = CLEAR; wake.push([cx, cy]);
    }
    ev.splice(1, 0, { type: 'torpedo', who, x, y, dir: dir ? 1 : 0, wake, end, res });
  } else if (id === 'sonar') {
    let n = 0; const zone = pattern('sonar', x, y).filter(([cx, cy]) => inside(cx, cy));
    for (const [cx, cy] of zone) { const si = T.own[idx(cx, cy)]; if (si >= 0 && T.known[idx(cx, cy)] !== HIT && T.known[idx(cx, cy)] !== SUNK) n++; }
    T.sonar.push({ x, y, n, at: B.n });
    if (n === 0) for (const [cx, cy] of zone) if (T.known[idx(cx, cy)] === UNKNOWN) T.known[idx(cx, cy)] = CLEAR;
    ev.push({ type: 'sonar', who, x, y, n });
  }
  // load every carried order a turn; the one just used starts again
  A.stats.turns++;
  if (id !== 'shell') A.stats.orders++;
  for (const o of Object.keys(A.charge)) {
    if (A.lost[o]) continue;
    const was = A.charge[o] >= A.need[o];
    A.charge[o] = o === id ? 0 : Math.min(A.need[o], A.charge[o] + 1);
    if (!was && A.charge[o] >= A.need[o] && o !== id) ev.push({ type: 'loaded', who, order: o });
  }
  if (T.ships.every((s) => s.sunk)) { B.over = true; B.winner = who; ev.push({ type: 'win', who }); }
  else B.turn = other(who);
  B.events.push(...ev);
  return ev;
}

// ---------- reading the board ----------
// For every unknown cell on `side`'s waters: how many ways the ships still
// afloat could cover it, given what's known. Placements over clear water or
// a sunk wreck are impossible; placements over a hit count many times
// over; sonar readings weight their patches.
export function density(side, forHits) {
  const d = new Array(N * N).fill(0), K = side.known;
  const left = side.ships.filter((s) => !s.sunk).map((s) => s.len);
  for (const len of left) {
    for (let dir = 0; dir < 2; dir++) {
      for (let y = 0; y < (dir ? N - len + 1 : N); y++) for (let x = 0; x < (dir ? N : N - len + 1); x++) {
        let ok = true, hits = 0;
        for (let i = 0; i < len; i++) { const v = K[idx(dir ? x : x + i, dir ? y + i : y)]; if (v === CLEAR || v === SUNK) { ok = false; break; } if (v === HIT) hits++; }
        if (!ok || (forHits && !hits)) continue;
        const w = forHits ? 1 + hits * 20 : 1;
        for (let i = 0; i < len; i++) { const k = idx(dir ? x : x + i, dir ? y + i : y); if (K[k] === UNKNOWN) d[k] += w; }
      }
    }
  }
  // sonar: a patch that still has parts afloat pulls the eye
  for (const s of side.sonar) {
    if (!s.n) continue;
    const zone = pattern('sonar', s.x, s.y).filter(([x, y]) => inside(x, y));
    const open = zone.filter(([x, y]) => K[idx(x, y)] === UNKNOWN);
    const found = zone.filter(([x, y]) => K[idx(x, y)] === HIT).length; // hits made after the reading
    const rest = Math.max(0, s.n - found);
    if (!open.length) continue;
    const m = 1 + (2.5 * rest) / open.length;
    for (const [x, y] of open) d[idx(x, y)] *= rest ? m : 0.35;
  }
  return d;
}
function unknownCells(side) { const out = []; for (let k = 0; k < N * N; k++) if (side.known[k] === UNKNOWN) out.push(k); return out; }
function argmax(r, cells, score) {
  let best = [], bs = -Infinity;
  for (const c of cells) { const s = score(c); if (s > bs + 1e-9) { bs = s; best = [c]; } else if (Math.abs(s - bs) <= 1e-9) best.push(c); }
  return best.length ? pick(r, best) : null;
}
const sumOver = (d, side, cells) => cells.reduce((a, [x, y]) => a + (inside(x, y) && side.known[idx(x, y)] === UNKNOWN ? d[idx(x, y)] : 0), 0);

// Choose a move for `who`. `skill` defaults to the admiral's own aim:
// { hunt, follow, jitter, orders: true|false }. Returns
// { id, x, y, dir, targets }, always a legal move.
export function choose(B, who, skill) {
  const sk = skill || B.adm, r = B.r, T = B[other(who)];
  const open = unknownCells(T);
  const hasHits = T.known.some((v) => v === HIT);
  const chasing = hasHits && r() < sk.follow;
  const wild = !chasing && r() < sk.jitter;
  const d = chasing ? density(T, true) : density(T, false);
  const cell = (k) => [k % N, Math.floor(k / N)];
  let huntPool = open;
  if (!chasing && sk.hunt === 'parity') { const par = open.filter((k) => (k % N + Math.floor(k / N)) % 2 === 0 && d[k] > 0); if (par.length) huntPool = par; }
  const best = () => {
    if (wild || (!chasing && sk.hunt === 'random')) { const live = open.filter((k) => d[k] > 0); return pick(r, live.length ? live : open); }
    if (!chasing && sk.hunt === 'parity') return pick(r, huntPool);
    return argmax(r, open, (k) => d[k]);
  };
  // orders first, if loaded and worth it
  const useOrders = sk.orders !== false && !wild;
  if (useOrders) {
    const loaded = carried(B, who).filter((id) => ready(B, who, id));
    const want = (id) => loaded.includes(id);
    if (want('mortar') || want('broadside')) {
      const id = want('mortar') && (chasing || !want('broadside')) ? 'mortar' : 'broadside';
      let bc = null, bs = -1, bd = 0;
      for (const k of open) {
        const [x, y] = cell(k);
        for (let dir = 0; dir < (id === 'broadside' ? 2 : 1); dir++) { const s = sumOver(d, T, pattern(id, x, y, dir)); if (s > bs) { bs = s; bc = [x, y]; bd = dir; } }
      }
      if (bc && bs > 0) return { id, x: bc[0], y: bc[1], dir: bd };
    }
    if (want('twin') && open.length >= 2) {
      const a = best();
      const rest = open.filter((k) => k !== a);
      const b = chasing || sk.hunt === 'density' ? argmax(r, rest, (k) => d[k]) : pick(r, rest);
      return { id: 'twin', targets: [cell(a), cell(b)] };
    }
    if (want('torpedo') && !chasing) {
      let bl = null, bs = -1;
      for (let dir = 0; dir < 2; dir++) for (let i = 0; i < N; i++) {
        const path = torpedoPath(i, i, dir), s = sumOver(d, T, path);
        if (s > bs && path.some(([x, y]) => T.known[idx(x, y)] === UNKNOWN)) { bs = s; bl = { x: i, y: i, dir }; }
      }
      if (bl) return { id: 'torpedo', ...bl };
    }
    if (want('sonar') && !chasing && open.length > 12) {
      let bc = null, bs = -1;
      for (const k of open) {
        const [x, y] = cell(k);
        if (T.sonar.some((s) => s.x === x && s.y === y)) continue;
        const z = pattern('sonar', x, y), u = z.filter(([zx, zy]) => inside(zx, zy) && T.known[idx(zx, zy)] === UNKNOWN).length;
        const s = sk.hunt === 'random' ? r() : sumOver(d, T, z) * (u >= 6 ? 1 : 0.5);
        if (s > bs) { bs = s; bc = [x, y]; }
      }
      if (bc) return { id: 'sonar', x: bc[0], y: bc[1], dir: 0 };
    }
  }
  const k = best();
  const [x, y] = cell(k);
  return { id: 'shell', x, y, dir: 0 };
}
export function play(B, who, mv) { return act(B, who, mv.id, mv.x, mv.y, mv.dir, mv.targets); }

// ---------- after a battle ----------
export function accuracy(st) { return st.shots ? st.hits / st.shots : 0; }
export function afloat(side) { return side.ships.filter((s) => !s.sunk).length; }
// Did the player meet the admiral's dare? (Only a win can.)
export function dareMet(B) {
  if (B.winner !== 'p') return false;
  const d = B.adm.dare, st = B.p.stats;
  if (d.id === 'afloat3') return afloat(B.p) >= 3;
  if (d.id === 'flagFirst') return st.firstSunk === 'flag';
  if (d.id === 'quick') return st.turns <= d.turns;
  if (d.id === 'sharp') return accuracy(st) >= d.acc;
  if (d.id === 'afloat2') return afloat(B.p) >= 2;
  return false;
}
// What a player's flags have opened: the orders they may bring and how many.
export function unlocks(beaten) {
  const orders = ['sonar', 'broadside'];
  let slots = 2;
  ADMIRALS.forEach((a) => { if (beaten[a.id]) { if (a.reward.order) orders.push(a.reward.order); if (a.reward.slot) slots = a.reward.slot; } });
  return { orders, slots };
}
// The admirals open one by one: the first, then each after one you've beaten.
export function openAdmirals(beaten) { let n = 1; for (let i = 0; i < ADMIRALS.length - 1; i++) if (beaten[ADMIRALS[i].id]) n = i + 2; return Math.min(ADMIRALS.length, n); }

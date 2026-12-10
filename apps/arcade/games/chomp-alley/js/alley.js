// Chomp Alley's rules: one night out across the blocks. Pure (no DOM).
//
//   const n = newNight({ seed, start });   // start: block index
//   setWant(n, dir);                      // 0 up, 1 right, 2 down, 3 left
//   useItem(n);                           // the pocket
//   step(n);                              // one fixed STEP; read and clear n.events
//
// Grid movement: an actor stands on tile (r, c) and is `t` (0..1) of the
// way to the next tile along `dir`. Hunters choose a way at each tile by a
// breadth-first distance map to their target. They only know where Nib is
// when they see him (a straight clear line within their sight; the
// warden's only along his lantern) or (the dog) smell a fresh trail. Out
// of sight they search where he was last seen. A corner feast turns the
// tables for a few seconds: the hunters run, and a bump pinches a hat.
import { STEP, COLS, ROWS, TUNE, HUNTERS, BLOCKS, ITEMS, KEEPSAKES, ENCORE_HEAT, HEAT_CAP, CHASE_CAP } from './data.js';

export const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
export const opp = (d) => (d + 2) % 4;
const key = (r, c) => r * COLS + c;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- the maze ----------
export function parseBlock(def) {
  const grid = def.map.map((row) => [...row]);
  const pipes = {}, bins = [];
  let gate = null;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = grid[r][c];
    if (ch === 'a' || ch === 'b') pipes[ch] = [r, c];
    if (ch === 'B') bins.push([r, c]);
    if (ch === 'G') gate = [r, c];
  }
  return { def, grid, pipes, bins, gate };
}
export const tileAt = (m, r, c) => (r < 0 || r >= ROWS || c < 0 || c >= COLS ? '#' : m.grid[r][c]);
// who: 'p' for Nib, 'h' for a hunter
export function open(n, r, c, who) {
  const ch = tileAt(n.m, r, c);
  if (ch === '#') return false;
  if (ch === 'G') return who === 'p' && n.gateOpen;
  if (ch === 'B') return who === 'p' && !(n.binCool[key(r, c)] > 0);
  return true;
}
export const canGo = (n, r, c, d, who) => open(n, r + DR[d], c + DC[d], who);

// distances from (r, c) over hunter tiles (Nib's bins and the gate are off limits)
export function distMap(n, r, c) {
  const d = new Int16Array(ROWS * COLS).fill(-1);
  const q = [key(r, c)]; d[q[0]] = 0;
  for (let i = 0; i < q.length; i++) {
    const k = q[i], kr = Math.floor(k / COLS), kc = k % COLS;
    for (let dir = 0; dir < 4; dir++) {
      const nr = kr + DR[dir], nc = kc + DC[dir];
      if (!open(n, nr, nc, 'h')) continue;
      const nk = key(nr, nc); if (d[nk] >= 0) continue;
      d[nk] = d[k] + 1; q.push(nk);
    }
  }
  return d;
}

// ---------- a night ----------
export function newNight(opts = {}) {
  const n = {
    seed: opts.seed || 1, rand: rng(opts.seed || 1), start: opts.start || 0,
    bi: opts.start || 0, score: 0, lives: TUNE.lives, time: 0,
    have: Object.assign({}, opts.have || {}), found: [],
    stats: { crumbs: 0, snacks: 0, pinches: 0, hides: 0, spotted: 0, blocks: 0, caught: 0, bestChain: 0, items: 0 },
    events: [], over: false,
  };
  setupBlock(n);
  return n;
}
export const blockDef = (n) => BLOCKS[n.bi % BLOCKS.length];
export const loopOf = (n) => Math.floor(n.bi / BLOCKS.length);
export function heatOf(n) { return Math.min(HEAT_CAP, blockDef(n).heat + loopOf(n) * ENCORE_HEAT); }

function setupBlock(n) {
  const def = blockDef(n);
  n.m = parseBlock(def); n.heat = heatOf(n);
  n.gateOpen = false; n.binCool = {}; n.scent = new Float32Array(ROWS * COLS).fill(-99);
  n.crumbs = new Uint8Array(ROWS * COLS); n.total = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = n.m.grid[r][c];
    if (ch === '.') { n.crumbs[key(r, c)] = 1; n.total++; }
    if (ch === 'o') { n.crumbs[key(r, c)] = 2; n.total++; }
  }
  const [sr, sc] = def.start;
  if (n.crumbs[key(sr, sc)]) { n.crumbs[key(sr, sc)] = 0; n.total--; }
  n.left = n.total;
  n.items = []; n.itemT = TUNE.itemFirst; n.itemSpot = 0; n.pocket = null;
  n.keepsake = null; n.keepsakeShown = false;
  n.blockScore = 0; n.blockSpotted = 0;
  n.pinchChain = 0;
  resetActors(n);
  n.phase = 'ready'; n.phaseT = TUNE.readyT;
  n.events.push({ type: 'block', bi: n.bi, def });
}

function resetActors(n) {
  const def = blockDef(n), [sr, sc] = def.start;
  n.p = { r: sr, c: sc, dir: 3, t: 0, moving: false, want: null, wantT: 0, hidden: false, hideT: 0, exitDir: 0, face: 3 };
  n.hunters = def.hunters.map(([kind, r, c], i) => newHunter(n, kind, r, c, i));
  n.chain = 0; n.chainT = 99; n.invulnT = TUNE.invuln;
  n.pepperT = 0; n.brollyT = 0; n.boldT = 0; n.bang = null; n.bait = null;
  n.scent.fill(-99);
}
// hunters wait a moment before setting off, the later ones longer
const WAIT = { dog: 0.6, warden: 0, cat: 3, magpie: 0 };
function newHunter(n, kind, r, c, i) {
  const h = { id: i, kind, r, c, post: [r, c], dir: i % 2 ? 1 : 3, t: 0, state: 'wait', stateT: WAIT[kind] + (i >= 4 ? 5 : 0),
    lastSeen: null, lostT: 0, sees: false, sprintT: 0, pounceDir: 0, pounceLeft: 0, stunT: 0, sawHide: false, wanderT: 0, beat: null, homeT: 0 };
  if (kind === 'magpie') Object.assign(h, { x: c, y: -0.9, perch: c, tx: c, ty: 0, state: 'perch', stateT: 6 + n.rand() * 2, markT: 0 });
  return h;
}

// ---------- input ----------
export function setWant(n, d) { n.p.want = d; n.p.wantT = TUNE.wantKeep; }
export function useItem(n) {
  if (!n.pocket || n.phase !== 'play') return false;
  const kind = n.pocket, p = n.p; n.pocket = null; n.stats.items++;
  if (kind === 'banger') n.bang = { r: p.r, c: p.c, x: pos(p).x, y: pos(p).y, t: TUNE.bangFuse };
  if (kind === 'pepper') n.pepperT = TUNE.pepperT;
  if (kind === 'brolly') n.brollyT = TUNE.brollyT;
  if (kind === 'bait') {
    n.bait = { r: p.r, c: p.c, eatT: TUNE.baitEat };
    const dm = distMap(n, p.r, p.c);
    for (const h of n.hunters) {
      if ((h.kind !== 'dog' && h.kind !== 'cat') || !harmful(h) || h.state === 'wait') continue;
      const d = dm[key(h.r, h.c)];
      if (d >= 0 && d <= TUNE.baitRange) { setState(h, 'bait'); h.target = [p.r, p.c]; }
    }
  }
  n.events.push({ type: 'use', item: kind });
  return true;
}

// ---------- positions ----------
export function pos(a) { return { x: a.c + DC[a.dir] * a.t, y: a.r + DR[a.dir] * a.t }; }
// the tile an actor is mostly on
const near = (a) => (a.t > 0.5 ? [a.r + DR[a.dir], a.c + DC[a.dir]] : [a.r, a.c]);
const harmful = (h) => !['stunned', 'home', 'eat', 'scared'].includes(h.state);
export function isHarmful(h) { return h.kind === 'magpie' ? h.state === 'ground' : harmful(h); }

// ---------- sight ----------
// a straight clear line along a row or column, within `range`
export function lineClear(n, r1, c1, r2, c2, range) {
  if (r1 !== r2 && c1 !== c2) return false;
  const d = Math.abs(r1 - r2) + Math.abs(c1 - c2);
  if (d > range) return false;
  const dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1);
  for (let i = 1; i < d; i++) { const ch = tileAt(n.m, r1 + dr * i, c1 + dc * i); if (ch === '#') return false; }
  return true;
}
export function canSee(n, h) {
  const p = n.p;
  if (p.hidden || h.kind === 'magpie') return false;
  const [hr, hc] = near(h), [pr, pc] = near(p);
  const a = pos(h), b = pos(p);
  if (Math.hypot(a.x - b.x, a.y - b.y) <= 1.3) return true; // right next to him
  const def = HUNTERS[h.kind];
  if (!lineClear(n, hr, hc, pr, pc, def.sight)) return false;
  if (h.kind === 'warden') {
    // only what the lantern lights: straight ahead
    const dir = pr < hr ? 0 : pc > hc ? 1 : pr > hr ? 2 : 3;
    return dir === h.dir;
  }
  return true;
}

function setState(h, s, t) { h.state = s; h.stateT = t || 0; h.lostT = 0; h.searchClock = 0; if (s !== 'chase') h.sprintT = 0; if (s !== 'search') h.searching = false; }
// a tile a hunter can stand on: a bin or the gate counts as the lane beside it
function huntTile(n, [r, c]) {
  if (open(n, r, c, 'h')) return [r, c];
  for (let d = 0; d < 4; d++) if (open(n, r + DR[d], c + DC[d], 'h')) return [r + DR[d], c + DC[d]];
  return [r, c];
}

// ---------- one step ----------
export function step(n, dt = STEP) {
  if (n.over) return;
  n.time += dt;
  if (n.phase === 'ready') {
    n.phaseT -= dt;
    if (n.phaseT <= 0) { n.phase = 'play'; n.events.push({ type: 'go' }); }
    return;
  }
  if (n.phase === 'caught') {
    n.phaseT -= dt;
    if (n.phaseT <= 0) {
      if (n.lives <= 0) { n.over = true; n.phase = 'over'; n.events.push({ type: 'over' }); }
      else { resetActors(n); n.phase = 'ready'; n.phaseT = TUNE.readyT; n.events.push({ type: 'ready' }); }
    }
    return;
  }
  if (n.phase === 'clear') {
    n.phaseT -= dt;
    if (n.phaseT <= 0) { n.bi++; setupBlock(n); }
    return;
  }
  // play
  for (const k in n.binCool) if ((n.binCool[k] -= dt) <= 0) delete n.binCool[k];
  if (n.invulnT > 0) n.invulnT -= dt;
  if (n.pepperT > 0) n.pepperT -= dt;
  if (n.brollyT > 0) n.brollyT -= dt;
  if (n.boldT > 0) { n.boldT -= dt; if (n.boldT <= 0) endFeast(n); }
  n.chainT += dt;
  if (n.chainT > TUNE.chainGap && n.chain) { n.chain = 0; }
  stepItems(n, dt);
  movePlayer(n, dt);
  if (n.phase !== 'play') return;
  stepBang(n, dt);
  stepBait(n, dt);
  for (const h of n.hunters) { if (h.kind === 'magpie') stepMagpie(n, h, dt); else stepHunter(n, h, dt); if (n.phase !== 'play') return; }
  checkContact(n);
}

// ---------- Nib ----------
function movePlayer(n, dt) {
  const p = n.p;
  if (p.wantT > 0) { p.wantT -= dt; if (p.wantT <= 0) p.want = null; }
  if (p.hidden) {
    p.hideT += dt;
    if (p.hideT >= TUNE.hideMax) { leaveBin(n, true); }
    else if (p.want === p.exitDir) leaveBin(n, false);
    return;
  }
  if (!p.moving) {
    if (p.want != null && canGo(n, p.r, p.c, p.want, 'p')) { p.dir = p.want; p.face = p.dir; p.moving = true; p.t = 0; }
    else return;
  }
  if (p.want != null && p.want === opp(p.dir) && p.t > 0) { p.r += DR[p.dir]; p.c += DC[p.dir]; p.dir = opp(p.dir); p.face = p.dir; p.t = 1 - p.t; }
  p.t += TUNE.pSpeed * (n.pepperT > 0 ? TUNE.pepperMult : 1) * dt;
  while (p.t >= 1) {
    p.t -= 1; p.r += DR[p.dir]; p.c += DC[p.dir];
    arrive(n);
    if (p.hidden || n.phase !== 'play') { p.t = 0; p.moving = false; return; }
    if (p.want != null && p.want !== p.dir && canGo(n, p.r, p.c, p.want, 'p')) { p.dir = p.want; p.face = p.dir; }
    if (!canGo(n, p.r, p.c, p.dir, 'p')) { p.t = 0; p.moving = false; return; }
  }
}

function arrive(n) {
  const p = n.p, k = key(p.r, p.c), ch = tileAt(n.m, p.r, p.c);
  n.scent[k] = n.time;
  // crumbs and snacks
  const cr = n.crumbs[k];
  if (cr) {
    n.crumbs[k] = 0; n.left--;
    if (cr === 1) {
      n.chain = n.chainT <= TUNE.chainGap ? n.chain + 1 : 1; n.chainT = 0;
      n.stats.bestChain = Math.max(n.stats.bestChain, n.chain);
      const mult = n.chain >= TUNE.chainX3 ? 3 : n.chain >= TUNE.chainX2 ? 2 : 1;
      add(n, TUNE.crumb * mult); n.stats.crumbs++;
      n.events.push({ type: 'crumb', r: p.r, c: p.c, chain: n.chain, mult, up: n.chain === TUNE.chainX2 || n.chain === TUNE.chainX3 });
    } else {
      const pts = Math.round(TUNE.snack * n.heat / 10) * 10; add(n, pts); n.stats.snacks++;
      n.events.push({ type: 'snack', r: p.r, c: p.c, pts });
      feast(n);
    }
    if (!n.keepsakeShown && n.left <= n.total / 2) {
      n.keepsakeShown = true;
      const [kr, kc] = blockDef(n).keepsake;
      n.keepsake = { r: kr, c: kc };
      n.events.push({ type: 'keepsakeShow', r: kr, c: kc });
    }
    if (n.left <= 0 && !n.gateOpen) {
      n.gateOpen = true; n.events.push({ type: 'gate', r: n.m.gate[0], c: n.m.gate[1] });
      // the whole alley hears the gate creak
      for (const h of n.hunters) if (h.kind !== 'magpie' && harmful(h) && !['chase', 'crouch', 'pounce', 'wait', 'rest'].includes(h.state)) { setState(h, 'search'); h.lastSeen = huntTile(n, [p.r, p.c]); }
    }
  }
  // the pocket and the keepsake
  const it = n.items.findIndex((i) => i.r === p.r && i.c === p.c);
  if (it >= 0 && !n.pocket) {
    n.pocket = n.items[it].kind; n.items.splice(it, 1); n.itemT = TUNE.itemRespawn;
    n.events.push({ type: 'item', item: n.pocket, r: p.r, c: p.c });
  }
  if (n.keepsake && n.keepsake.r === p.r && n.keepsake.c === p.c) {
    const ks = KEEPSAKES.find((x) => x.block === blockDef(n).id);
    const first = !n.have[ks.id];
    n.have[ks.id] = true; if (first) n.found.push(ks.id);
    add(n, TUNE.keepsake); n.keepsake = null;
    n.events.push({ type: 'keepsake', id: ks.id, first, r: p.r, c: p.c });
  }
  // a drainpipe: in at the edge, out of its partner
  if ((ch === 'a' || ch === 'b') && !canGo(n, p.r, p.c, p.dir, 'p')) {
    const to = n.m.pipes[ch === 'a' ? 'b' : 'a'];
    if (to) { n.events.push({ type: 'pipe', from: [p.r, p.c], to: to.slice() }); p.r = to[0]; p.c = to[1]; n.scent[key(p.r, p.c)] = n.time; }
  }
  if (ch === 'B') enterBin(n);
  if (ch === 'G') clearBlock(n);
}

function enterBin(n) {
  const p = n.p;
  p.hidden = true; p.hideT = 0; p.moving = false; p.t = 0; p.want = null;
  for (let d = 0; d < 4; d++) if (open(n, p.r + DR[d], p.c + DC[d], 'h')) p.exitDir = d;
  n.stats.hides++;
  // the bin's stink covers the trail
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (Math.abs(r - p.r) + Math.abs(c - p.c) <= 5) n.scent[key(r, c)] = -99;
  let seen = false;
  const mouth = [p.r + DR[p.exitDir], p.c + DC[p.exitDir]];
  for (const h of n.hunters) {
    if (h.kind === 'magpie') continue;
    if (h.state === 'chase' && h.sees) { seen = true; setState(h, 'search'); h.lastSeen = mouth; h.camp = true; }
    else if (h.state === 'chase') { setState(h, 'search'); h.lastSeen = h.lastSeen || mouth; }
    h.sees = false;
  }
  n.events.push({ type: 'hide', r: p.r, c: p.c, seen });
}
function leaveBin(n, pew) {
  const p = n.p;
  p.hidden = false; n.binCool[key(p.r, p.c)] = TUNE.binCool;
  p.dir = p.exitDir; p.face = p.dir; p.moving = true; p.t = 0; p.want = null;
  n.events.push({ type: 'unhide', pew, r: p.r, c: p.c });
}

function clearBlock(n) {
  const bonus = Math.round((TUNE.gateBonus * n.heat) / 10) * 10 + n.lives * TUNE.lifeBonus;
  add(n, bonus); n.stats.blocks++;
  n.lives = Math.min(TUNE.maxLives, n.lives + 1);
  n.phase = 'clear'; n.phaseT = TUNE.clearT;
  n.events.push({ type: 'clear', bonus, bi: n.bi, unseen: n.blockSpotted === 0 });
}

function add(n, pts) { n.score += pts; n.blockScore += pts; }

// a corner feast: Nib goes bold, and every hunter on the ground runs
export function boldTime(n) { return Math.max(TUNE.feastMin, TUNE.feastT / Math.max(1, n.heat)); }
function feast(n) {
  n.boldT = boldTime(n); n.pinchChain = 0;
  for (const h of n.hunters) {
    if (h.kind === 'magpie') { if (h.state === 'mark' || h.state === 'ground') { h.state = 'leave'; h.stateT = 0.5; } continue; }
    if (['home', 'wait', 'stunned', 'eat'].includes(h.state)) continue;
    setState(h, 'scared'); h.lastSeen = null;
    // turn tail at once
    if (h.t > 0 && h.moving) { h.r += DR[h.dir]; h.c += DC[h.dir]; h.dir = opp(h.dir); h.t = 1 - h.t; }
  }
  n.events.push({ type: 'feast', t: n.boldT });
}
function endFeast(n) {
  n.boldT = 0;
  for (const h of n.hunters) if (h.state === 'scared') setState(h, 'patrol');
  n.events.push({ type: 'feastEnd' });
}

// ---------- items on the ground ----------
function stepItems(n, dt) {
  if (n.items.length || n.pocket) { if (!n.items.length && n.pocket) n.itemT = Math.max(n.itemT, 3); return; }
  n.itemT -= dt;
  if (n.itemT > 0) return;
  const def = blockDef(n), spots = def.items;
  let spot = spots[n.itemSpot % spots.length]; n.itemSpot++;
  if (spot[0] === n.p.r && spot[1] === n.p.c) { spot = spots[n.itemSpot % spots.length]; n.itemSpot++; }
  const kind = def.kinds[Math.floor(n.rand() * def.kinds.length)];
  n.items.push({ r: spot[0], c: spot[1], kind });
  n.events.push({ type: 'itemShow', item: kind, r: spot[0], c: spot[1] });
}

function stepBang(n, dt) {
  if (!n.bang) return;
  n.bang.t -= dt;
  if (n.bang.t > 0) return;
  const b = n.bang; n.bang = null; n.pinchChain = 0;
  const hit = [];
  for (const h of n.hunters) {
    if (h.kind === 'magpie') {
      if (h.state !== 'perch') { h.state = 'leave'; h.stateT = 0.5; }
      h.coolT = 9; hit.push(h.id); continue;
    }
    if (['home', 'wait'].includes(h.state)) continue;
    const a = pos(h);
    if (Math.hypot(a.x - b.x, a.y - b.y) <= TUNE.bangRadius) { setState(h, 'stunned'); h.stunT = TUNE.stunT; hit.push(h.id); }
  }
  n.events.push({ type: 'bang', x: b.x, y: b.y, hit });
}
function stepBait(n, dt) {
  if (!n.bait) return;
  const eaters = n.hunters.filter((h) => h.state === 'eat');
  if (eaters.length) { n.bait.eatT -= dt; if (n.bait.eatT <= 0) { n.bait = null; for (const h of eaters) setState(h, 'patrol'); n.events.push({ type: 'baitGone' }); } }
  else if (!n.hunters.some((h) => h.state === 'bait')) { n.bait.idleT = (n.bait.idleT || 0) + dt; if (n.bait.idleT > 12) n.bait = null; }
}

// ---------- the hunters ----------
function speedOf(n, h) {
  const def = HUNTERS[h.kind];
  let s = h.state === 'scared' ? TUNE.scaredSpeed : def.speed[h.state] || def.speed.patrol;
  s *= n.heat;
  if (h.state === 'chase' || h.state === 'sniff') s = Math.min(s, TUNE.pSpeed * CHASE_CAP);
  return s;
}

function stepHunter(n, h, dt) {
  const def = HUNTERS[h.kind];
  if (h.state === 'wait') { h.stateT -= dt; if (h.stateT <= 0) setState(h, 'patrol'); return; }
  if (h.state === 'stunned') { h.stunT -= dt; if (h.stunT <= 0) { setState(h, 'search'); h.lastSeen = huntTile(n, near(n.p)); n.events.push({ type: 'unstun', id: h.id }); } return; }
  if (h.state === 'rest') { h.stateT -= dt; if (h.stateT <= 0) { setState(h, h.lastSeen ? 'search' : 'patrol'); } return; }
  if (h.state === 'crouch') {
    h.stateT -= dt;
    if (h.stateT <= 0) { setState(h, 'pounce'); h.dir = h.pounceDir; h.pounceLeft = def.pounceMax; n.events.push({ type: 'pounce', id: h.id }); }
    return;
  }
  if (h.state === 'eat') return;

  // sight
  const sees = !['home', 'pounce', 'bait', 'scared'].includes(h.state) && canSee(n, h);
  if (sees) {
    h.lastSeen = huntTile(n, near(n.p)); h.lostT = 0;
    if (h.state !== 'chase' && h.state !== 'tired') {
      const first = !h.sees;
      setState(h, 'chase'); h.camp = false;
      if (first) { n.stats.spotted++; n.blockSpotted++; n.events.push({ type: 'spot', id: h.id, kind: h.kind }); }
    }
  } else if (h.state === 'chase') {
    h.lostT += dt;
    if (h.lostT > def.lose) { setState(h, 'search'); n.events.push({ type: 'lost', id: h.id }); }
  }
  h.sees = sees;
  if (h.state === 'chase' && h.kind === 'dog') {
    h.sprintT += dt;
    if (h.sprintT > def.sprint) { setState(h, 'tired', def.tired); n.events.push({ type: 'tired', id: h.id }); }
  }
  if (h.state === 'tired') { h.stateT -= dt; if (h.stateT <= 0) setState(h, 'search'); }
  if (h.state === 'search' && !h.searching) { h.searchClock += dt; if (h.searchClock > 9 || !h.lastSeen) { h.lastSeen = null; setState(h, 'patrol'); } }
  if (h.state === 'search' && h.searching) { h.stateT -= dt; if (h.stateT <= 0) { h.searching = false; h.lastSeen = null; h.camp = false; setState(h, 'patrol'); } }

  // move
  let sp = speedOf(n, h);
  if (h.state === 'pounce') sp = def.pounce * Math.min(1.15, n.heat);
  if (h.t === 0 && !h.moving) { decide(n, h); if (!h.moving) return; }
  h.t += sp * dt;
  while (h.t >= 1) {
    h.t -= 1; h.r += DR[h.dir]; h.c += DC[h.dir];
    if (h.state === 'pounce') {
      h.pounceLeft--;
      if (h.pounceLeft <= 0 || !canGo(n, h.r, h.c, h.dir, 'h')) { h.t = 0; h.moving = false; setState(h, 'rest', def.rest); return; }
      continue;
    }
    arriveHunter(n, h);
    decide(n, h);
    if (!h.moving) { h.t = 0; return; }
  }
}

function arriveHunter(n, h) {
  const def = HUNTERS[h.kind];
  if (h.state === 'home' && h.r === h.post[0] && h.c === h.post[1]) { setState(h, 'rest', Math.max(1.5, n.boldT + 0.5)); h.lastSeen = null; h.moving = false; }
  if (h.state === 'bait' && n.bait && h.r === n.bait.r && h.c === n.bait.c) { setState(h, 'eat'); h.moving = false; n.events.push({ type: 'eat', id: h.id }); }
  if (h.state === 'bait' && !n.bait) setState(h, 'patrol');
  if (h.state === 'search' && !h.searching && h.lastSeen && h.r === h.lastSeen[0] && h.c === h.lastSeen[1]) {
    h.searching = true; h.stateT = def.search * (h.camp ? 1.3 : 1);
  }
  // the cat: crouch, then pounce along a straight line
  if (h.kind === 'cat' && (h.state === 'chase' || h.state === 'patrol' || h.state === 'search') && !n.p.hidden) {
    const [pr, pc] = near(n.p);
    if (lineClear(n, h.r, h.c, pr, pc, def.pounceRange) && (h.r !== pr || h.c !== pc)) {
      h.pounceDir = pr < h.r ? 0 : pc > h.c ? 1 : pr > h.r ? 2 : 3;
      if (canGo(n, h.r, h.c, h.pounceDir, 'h')) { setState(h, 'crouch', def.crouch / Math.min(1.2, n.heat)); h.moving = false; h.dir = h.pounceDir; n.events.push({ type: 'crouch', id: h.id }); }
    }
  }
}

// choose a way at a tile
function decide(n, h) {
  if (['rest', 'eat', 'crouch', 'stunned', 'wait'].includes(h.state)) { h.moving = false; return; }
  if (h.state === 'pounce') { h.dir = h.pounceDir; h.moving = canGo(n, h.r, h.c, h.dir, 'h'); if (!h.moving) setState(h, 'rest', HUNTERS.cat.rest); return; }
  const opts = [];
  for (let d = 0; d < 4; d++) if (canGo(n, h.r, h.c, d, 'h')) opts.push(d);
  if (!opts.length) { h.moving = false; return; }
  const fwd = opts.filter((d) => d !== opp(h.dir));
  const choices = fwd.length ? fwd : opts;
  let target = null, dir;
  const s = h.state;
  if (s === 'chase') {
    target = near(n.p);
    if (n.p.hidden) target = h.lastSeen;
  } else if (s === 'search') {
    if (!h.searching && h.lastSeen) target = h.lastSeen;
  } else if (s === 'home') target = h.post;
  else if (s === 'bait' && n.bait) target = [n.bait.r, n.bait.c];
  else if (s === 'patrol' || s === 'sniff') target = patrolTarget(n, h, choices);
  else if (s === 'scared') {
    // run: the way that leaves the most path between it and Nib
    const [pr, pc] = near(n.p), dm = distMap(n, pr, pc);
    let best = -1;
    for (const d of choices) { const v = dm[key(h.r + DR[d], h.c + DC[d])] + n.rand() * 0.5; if (v > best) { best = v; dir = d; } }
    h.dir = dir; h.moving = true; return;
  }
  if (target === 'picked') { h.moving = true; return; }
  if (target) {
    const dm = distMap(n, target[0], target[1]);
    let best = 1e9;
    // shortest way; when the target is right here, keep going
    for (const d of choices) {
      const v = dm[key(h.r + DR[d], h.c + DC[d])];
      const score = (v < 0 ? 999 : v) + n.rand() * 0.5;
      if (score < best) { best = score; dir = d; }
    }
    if (h.r === target[0] && h.c === target[1] && s === 'patrol') h.beat = null;
  } else {
    dir = choices[Math.floor(n.rand() * choices.length)];
  }
  h.dir = dir; h.moving = true;
}

function patrolTarget(n, h, choices) {
  const p = n.p;
  if (h.kind === 'dog') {
    // nose down: follow the freshest scent next door
    let best = -1, bd = -1;
    for (const d of choices) {
      const s = n.scent[key(h.r + DR[d], h.c + DC[d])];
      if (n.time - s < TUNE.scentLife && s > best) { best = s; bd = d; }
    }
    if (bd >= 0) { if (h.state !== 'sniff') { h.state = 'sniff'; n.events.push({ type: 'sniff', id: h.id }); } h.dir = bd; return 'picked'; }
    if (h.state === 'sniff') h.state = 'patrol';
    // otherwise wander, drifting towards Nib now and then
    if (n.rand() < 0.3) return near(p);
    return null;
  }
  if (h.kind === 'warden') {
    // a beat around his post
    if (!h.beat || (h.r === h.beat[0] && h.c === h.beat[1])) h.beat = pickNear(n, h.post, 7);
    return h.beat;
  }
  if (h.kind === 'cat') {
    // prowls the part of the alley Nib is in
    if (!h.beat || (h.r === h.beat[0] && h.c === h.beat[1]) || n.rand() < 0.05) h.beat = pickNear(n, near(p), 5);
    return h.beat;
  }
  return null;
}
function pickNear(n, [r0, c0], rad) {
  for (let i = 0; i < 30; i++) {
    const r = r0 + Math.floor(n.rand() * (rad * 2 + 1)) - rad, c = c0 + Math.floor(n.rand() * (rad * 2 + 1)) - rad;
    if (r >= 0 && r < ROWS && c >= 0 && c < COLS && open(n, r, c, 'h') && tileAt(n.m, r, c) !== 'a' && tileAt(n.m, r, c) !== 'b') return [r, c];
  }
  return [r0, c0];
}

// ---------- Jinx the magpie ----------
// Perched above the alley; now and then she marks a spot just ahead of
// Nib, then dives onto it. She never walks the lanes.
function stepMagpie(n, h, dt) {
  const def = HUNTERS.magpie, p = n.p;
  h.stateT -= dt;
  if (h.state === 'perch') {
    h.x += (h.perch - h.x) * Math.min(1, dt * 3); h.y += (-0.9 - h.y) * Math.min(1, dt * 3);
    if (h.coolT > 0) { h.coolT -= dt; return; }
    if (h.stateT > 0 || p.hidden || n.invulnT > 0 || n.boldT > 0) return;
    // a spot two tiles ahead of Nib, never in a bin or the gate
    let r = p.r, c = p.c;
    const d = p.moving ? p.dir : p.face;
    for (let i = 0; i < 2; i++) { if (canGo(n, r, c, d, 'h')) { r += DR[d]; c += DC[d]; } }
    h.tx = c; h.ty = r; h.state = 'mark'; h.stateT = def.warn / Math.min(1.25, n.heat);
    n.events.push({ type: 'mark', id: h.id, r, c });
  } else if (h.state === 'mark') {
    h.x += (h.tx - h.x) * Math.min(1, dt * 4); h.y += (h.ty - 1.8 - h.y) * Math.min(1, dt * 4);
    if (h.stateT <= 0) {
      h.x = h.tx; h.y = h.ty; h.state = 'ground'; h.stateT = def.ground;
      n.events.push({ type: 'land', id: h.id, r: h.ty, c: h.tx });
    }
  } else if (h.state === 'ground') {
    if (h.stateT <= 0) { h.state = 'leave'; h.stateT = 0.5; }
  } else if (h.state === 'leave') {
    h.y -= dt * 8;
    if (h.stateT <= 0) {
      h.state = 'perch'; h.perch = 1 + Math.floor(n.rand() * (COLS - 2));
      h.stateT = def.cool[0] + n.rand() * (def.cool[1] - def.cool[0]);
      h.stateT /= n.heat;
    }
  }
}

// ---------- contact ----------
function checkContact(n) {
  const p = n.p;
  if (p.hidden) return;
  const a = pos(p);
  for (const h of n.hunters) {
    const b = h.kind === 'magpie' ? { x: h.x, y: h.y } : pos(h);
    if (Math.hypot(a.x - b.x, a.y - b.y) >= TUNE.catchDist) continue;
    if (h.kind !== 'magpie' && (h.state === 'stunned' || h.state === 'scared')) { pinch(n, h); continue; }
    if (!isHarmful(h) || n.invulnT > 0) continue;
    if (n.brollyT > 0) {
      n.brollyT = 0; n.invulnT = 1;
      if (h.kind === 'magpie') { h.state = 'leave'; h.stateT = 0.5; }
      else { setState(h, 'stunned'); h.stunT = 1.5; }
      n.events.push({ type: 'brollyPop', id: h.id });
      continue;
    }
    caught(n, h);
    return;
  }
}
function pinch(n, h) {
  const pts = TUNE.pinch[Math.min(n.pinchChain, TUNE.pinch.length - 1)];
  n.pinchChain++; add(n, pts); n.stats.pinches++;
  setState(h, 'home'); h.lastSeen = null; h.hatless = true;
  const at = pos(h);
  n.events.push({ type: 'pinch', id: h.id, kind: h.kind, pts, x: at.x, y: at.y });
}
function caught(n, h) {
  n.lives--; n.stats.caught++;
  n.phase = 'caught'; n.phaseT = TUNE.caughtT; n.chain = 0;
  n.events.push({ type: 'caught', id: h.id, kind: h.kind, last: n.lives <= 0 });
}

// For tests and the bot: crumbs left, open tiles and the like.
export function crumbsLeft(n) { return n.left; }
export { ITEMS };

// The rules of Castle Hold: a siege of seven nights. Pure (no DOM, no canvas),
// so node:test drives it headless (scripts/castle-hold.test.mjs) and the page
// only turns its `run.events` into sound and pictures.
//
//   const s = newSiege({ season, keep, seed })   // the siege, saved at every dawn
//   const run = beginNight(s)                    // one night's battle
//   place(s, run, 'b0', 'archer'); shove(run, i); volley(run, x); pour(run)
//   step(run)                                    // one FIELD.dt; read run.events
//   run.done === 'dawn' | 'fall'                 // then the day: buyTree, repair
import { FIELD, POSTS, POST_KINDS, UNITS, MAX_LVL, LEVEL, SELL_BACK, FOES, MATCH, VOLLEY, OIL, SHOVE, TREE, BRANCHES, REPAIR, DAWN, KEEP, RENOWN, SEASONS, NIGHTS, START, WARN } from './data.js';

export function rng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Ladders lean on the wall face: foot on the ground, top at the battlement.
export const LADDERS = [
  { foot: FIELD.wallX + 46, top: 196 },
  { foot: FIELD.wallX + 66, top: 202 },
  { foot: FIELD.wallX + 86, top: 208 },
];
export function ladderPoint(i, k) {
  const L = LADDERS[i];
  return { x: L.foot + (FIELD.wallX - L.foot) * k, y: FIELD.ground + (L.top - FIELD.ground) * k };
}

// ---------- the siege (what is saved between nights and visits) ----------
export function keepLvl(s, id) { return (s.keep && s.keep[id]) || 0; }
export function wallMax(s) { return START.wall + 20 * keepLvl(s, 'mason') + (s.tree.walls >= 1 ? 40 : 0); }
export function activePosts(s) { return POSTS.filter((p) => !p.keep || keepLvl(s, p.keep) > 0); }
export function newSiege({ season = 0, keep = {}, seed = 1 } = {}) {
  const s = {
    v: 1, season: clamp(season | 0, 0, SEASONS.length - 1), seed: seed >>> 0, night: 0,
    keep: Object.fromEntries(KEEP.map((k) => [k.id, clamp(keep[k.id] | 0, 0, k.cost.length)])),
    tree: { walls: 0, archery: 0, garrison: 0 }, posts: {}, fallen: [],
    gold: 0, wall: 0, kills: 0, flawless: 0, over: false, won: false,
  };
  s.gold = START.gold + 30 * keepLvl(s, 'chest');
  s.wall = wallMax(s);
  for (const p of activePosts(s)) s.posts[p.id] = null;
  if (keepLvl(s, 'veteran')) s.posts.b0 = { type: 'archer', lvl: 2, spent: UNITS.archer.cost };
  return s;
}
// a saved siege comes back from JSON: keep only what is valid
export function reviveSiege(v) {
  if (!v || typeof v !== 'object' || v.v !== 1) return null;
  const s = newSiege({ season: v.season, keep: v.keep || {}, seed: v.seed });
  s.night = clamp(v.night | 0, 0, NIGHTS.length - 1);
  for (const [b] of BRANCHES) s.tree[b] = clamp((v.tree && v.tree[b]) | 0, 0, 3);
  s.gold = clamp(Math.floor(+v.gold || 0), 0, 1e6);
  s.kills = clamp(v.kills | 0, 0, 1e6); s.flawless = clamp(v.flawless | 0, 0, NIGHTS.length);
  for (const p of activePosts(s)) {
    const u = v.posts && v.posts[p.id];
    s.posts[p.id] = u && POST_KINDS[p.kind].includes(u.type) ? { type: u.type, lvl: clamp(u.lvl | 0, 1, MAX_LVL), spent: clamp(u.spent | 0, 0, 1e5), hp: u.hp > 0 ? +u.hp : undefined } : null;
  }
  if (Array.isArray(v.fallen)) s.fallen = v.fallen.filter((f) => f && UNITS[f.type] && s.posts[f.id] === null).slice(0, 4).map((f) => ({ id: f.id, type: f.type, lvl: clamp(f.lvl | 0, 1, MAX_LVL), spent: f.spent | 0 }));
  s.wall = clamp(+v.wall || 0, 1, wallMax(s));
  return s;
}
export function saveable(s) {
  const posts = {};
  for (const id in s.posts) { const u = s.posts[id]; posts[id] = u ? { type: u.type, lvl: u.lvl, spent: u.spent, hp: u.hp } : null; }
  return { v: 1, season: s.season, seed: s.seed, night: s.night, keep: s.keep, tree: s.tree, posts, fallen: s.fallen, gold: s.gold, wall: s.wall, kills: s.kills, flawless: s.flawless };
}

// ---------- defenders ----------
export function stats(s, type, lvl) {
  const u = UNITS[type], k = lvl - 1, o = Object.assign({}, u);
  o.dmg = u.dmg * (1 + LEVEL.dmg * k);
  if (u.kind === 'ranged') {
    o.range = u.range * (1 + LEVEL.range * k) * (type === 'archer' && s.tree.archery >= 1 ? 1.2 : 1);
    o.every = u.every * (1 - LEVEL.every * k);
  } else o.hp = Math.round(u.hp * (1 + LEVEL.hp * k) * (s.tree.garrison >= 2 ? 1.4 : 1));
  return o;
}
export function unlocked(s, type) { const n = UNITS[type].need; return !n || Object.keys(n).every((b) => s.tree[b] >= n[b]); }
export function upgradeCost(type, lvl) { return lvl >= MAX_LVL ? 0 : Math.round(UNITS[type].cost * LEVEL.cost[lvl - 1]); }
export function sellValue(u) { return Math.round(u.spent * SELL_BACK); }
const postById = (id) => POSTS.find((p) => p.id === id);

export function place(s, run, id, type) {
  const p = postById(id);
  if (!p || !(id in s.posts) || s.posts[id] || !POST_KINDS[p.kind].includes(type) || !unlocked(s, type)) return false;
  const cost = UNITS[type].cost;
  if (s.gold < cost) { run && ev(run, 'broke', { id }); return false; }
  s.gold -= cost;
  s.posts[id] = { type, lvl: 1, spent: cost };
  if (UNITS[type].kind === 'melee') s.posts[id].hp = stats(s, type, 1).hp;
  s.fallen = s.fallen.filter((f) => f.id !== id);
  if (run) { run.units[id] = null; ev(run, 'place', { id, type }); }
  return true;
}
export function upgrade(s, run, id) {
  const u = s.posts[id];
  if (!u || u.lvl >= MAX_LVL) return false;
  const cost = upgradeCost(u.type, u.lvl);
  if (s.gold < cost) { run && ev(run, 'broke', { id }); return false; }
  s.gold -= cost; u.spent += cost; u.lvl++;
  if (UNITS[u.type].kind === 'melee') u.hp = stats(s, u.type, u.lvl).hp;
  if (run && run.units[id]) run.units[id].st = stats(s, u.type, u.lvl);
  run && ev(run, 'upgrade', { id, lvl: u.lvl });
  return true;
}
export function sell(s, run, id) {
  const u = s.posts[id];
  if (!u) return false;
  s.gold += sellValue(u); s.posts[id] = null;
  if (run) { const ru = run.units[id]; if (ru && ru.target) ru.target.engaged = null; delete run.units[id]; ev(run, 'sell', { id }); }
  return true;
}

// ---------- the day ----------
export function treeNext(s, branch) { return TREE[branch][s.tree[branch]] || null; }
export function buyTree(s, branch) {
  const n = treeNext(s, branch);
  if (!n || s.gold < n.cost) return false;
  const before = wallMax(s);
  s.gold -= n.cost; s.tree[branch]++;
  if (branch === 'walls') s.wall += wallMax(s) - before;
  if (branch === 'garrison' && s.tree.garrison === 2) for (const id in s.posts) { const u = s.posts[id]; if (u && UNITS[u.type].kind === 'melee') u.hp = stats(s, u.type, u.lvl).hp; }
  return true;
}
export function repairCost(s) { return s.wall >= wallMax(s) ? 0 : Math.ceil(REPAIR.cost * Math.min(1, (wallMax(s) - s.wall) / REPAIR.amount)); }
export function repair(s) {
  const c = repairCost(s);
  if (!c || s.gold < c) return false;
  s.gold -= c; s.wall = Math.min(wallMax(s), s.wall + REPAIR.amount);
  return true;
}
export function renownFor(s) {
  const se = SEASONS[s.season];
  return Math.round((s.night * RENOWN.perNight + (s.won ? RENOWN.win : 0) + s.flawless * RENOWN.flawless) * se.renown);
}

// ---------- a night ----------
function ev(run, e, o) { run.events.push(Object.assign({ e }, o)); }
export function nightQueue(s) {
  const N = NIGHTS[s.night], se = SEASONS[s.season], q = [];
  const groups = N.groups.concat((N.extra || []).filter(([from]) => s.season >= from).map(([, g]) => g));
  for (const [t0, type, n, gap] of groups) {
    const count = type === 'warlord' || type === 'tower' ? n : Math.max(1, Math.round(n * se.count));
    const g = gap * Math.min(1, n / count);
    for (let i = 0; i < count; i++) q.push({ t: t0 + i * g, type });
  }
  return q.sort((a, b) => a.t - b.t);
}
export function beginNight(s) {
  const run = {
    s, t: 0, rng: rng(s.seed + s.night * 7919 + s.season * 104729), queue: nightQueue(s), qi: 0,
    enemies: [], shots: [], shells: [], ladders: [null, null, null], pending: [], units: {},
    volley: { cd: keepLvl(s, 'bell') ? 0 : VOLLEY.every * 0.5 }, oil: { cd: 0 },
    rally: 0, events: [], done: null, wallStart: s.wall, killsNight: 0, goldNight: 0, nextId: 1, seenFoe: {},
  };
  run.total = run.queue.length;
  return run;
}
export function volleyEvery(s) { return VOLLEY.every * (s.tree.archery >= 3 ? 2 / 3 : 1) * (keepLvl(s, 'bell') ? 0.8 : 1); }
export function oilReady(run) { return run.s.tree.walls >= 2 && run.oil.cd <= 0; }
export function left(run) { return run.total - run.qi + run.enemies.filter((e) => !e.dead && !e.spent && e.type !== 'climber').length; }

function spawn(run, type, x, state) {
  const f = FOES[type], se = SEASONS[run.s.season];
  const hp = Math.round(f.hp * se.hp);
  const e = { id: run.nextId++, type, x: x != null ? x : FIELD.spawnX + run.rng() * 30, y: FIELD.ground, z: run.rng(), hp, max: hp,
    speed: f.speed * se.speed * (0.92 + run.rng() * 0.16), state: state || 'walk', cd: 0.5 + run.rng() * 0.5, wind: 0, t: 0, flash: 0, engaged: null, charged: false };
  if (type === 'bombard') e.stop = FIELD.bombardX + run.rng() * 70;
  if (type === 'warlord') e.horn = 6;
  run.enemies.push(e);
  if (!run.seenFoe[type] && type !== 'climber') { run.seenFoe[type] = true; ev(run, 'newFoe', { type }); }
  if (WARN[type] && !run['warned' + type]) { run['warned' + type] = true; ev(run, 'warn', { text: WARN[type], type }); }
  return e;
}
function stopX(e) { return FIELD.wallX + FOES[e.type].r * 0.7 + e.z * 10; }

export function hurt(run, e, dmg, src, from) {
  if (e.dead || e.spent) return;
  const f = FOES[e.type], a = f.armor || {};
  let m = a[src] != null ? a[src] : 1;
  if (src === 'arrow' && run.s.tree.archery >= 2) m = a.fire != null ? a.fire : Math.max(m, 0.85);
  if (src === 'melee' && from && MATCH[from] && MATCH[from][e.type]) m *= MATCH[from][e.type];
  if (run.rally > 0) m *= FOES.warlord.warlord.guard;
  const d = dmg * m;
  e.hp -= d; e.flash = 0.12;
  ev(run, 'hit', { id: e.id, x: e.x, y: e.y - FOES[e.type].r, dmg: d, src, weak: m < 0.6, strong: m >= 1.4 });
  if (e.hp <= 0) kill(run, e, src);
}
function kill(run, e, src) {
  e.dead = true;
  const s = run.s, g = Math.round(FOES[e.type].gold * SEASONS[s.season].gold * (keepLvl(s, 'banners') ? 1.1 : 1));
  s.gold += g; run.goldNight += g; s.kills++; run.killsNight++;
  if (e.engaged) { const u = e.engaged; if (u.target === e) { u.target = null; u.state = 'returning'; } e.engaged = null; }
  if (e.ladder != null && e.state === 'raise') { const L = run.ladders[e.ladder]; if (L && L.state === 'rise') { L.state = 'fall'; L.t = 0; ev(run, 'ladderDrop', { i: e.ladder }); } }
  ev(run, 'kill', { id: e.id, type: e.type, x: e.x, y: e.y - FOES[e.type].r, gold: g, src });
}
function wallHit(run, dmg, x, y, kind) {
  const s = run.s;
  s.wall -= dmg;
  ev(run, 'wall', { dmg, x, y, kind });
  if (s.wall <= 0 && !run.done) { s.wall = 0; run.done = 'fall'; s.over = true; s.won = false; ev(run, 'fall', {}); }
}

// ---------- your tricks ----------
export function shove(run, i) {
  const L = run.ladders[i];
  if (!L || (L.state !== 'rise' && L.state !== 'up')) return false;
  L.state = 'shove'; L.t = 0;
  ev(run, 'shove', { i });
  return true;
}
export function volley(run, x) {
  if (run.volley.cd > 0 || run.done) return false;
  run.volley.cd = volleyEvery(run.s);
  x = clamp(x, FIELD.wallX + 20, FIELD.W - 10);
  run.pending.push({ kind: 'volley', x, t: VOLLEY.delay });
  ev(run, 'volley', { x });
  return true;
}
export function pour(run) {
  if (!oilReady(run) || run.done) return false;
  run.oil.cd = OIL.every;
  run.pending.push({ kind: 'oil', t: OIL.delay });
  ev(run, 'pour', {});
  return true;
}

// ---------- one step ----------
export function step(run) {
  const dt = FIELD.dt, s = run.s;
  if (run.done) return;
  run.t += dt;
  while (run.qi < run.queue.length && run.queue[run.qi].t <= run.t) spawn(run, run.queue[run.qi++].type);
  if (run.volley.cd > 0) run.volley.cd = Math.max(0, run.volley.cd - dt);
  if (run.oil.cd > 0) run.oil.cd = Math.max(0, run.oil.cd - dt);
  if (run.rally > 0) run.rally = Math.max(0, run.rally - dt);
  stepEnemies(run, dt);
  if (run.done) return;
  stepLadders(run, dt);
  stepUnits(run, dt);
  stepShots(run, dt);
  stepShells(run, dt);
  stepPending(run, dt);
  if (run.done) return;
  run.enemies = run.enemies.filter((e) => !e.dead && !(e.spent && e.t > 1.2));
  if (run.qi >= run.queue.length && !run.enemies.some((e) => !e.spent) && !run.shells.length && !run.ladders.some((L) => L && L.state !== 'fall')) dawn(run);
}

function stepEnemies(run, dt) {
  const s = run.s, iron = s.tree.walls >= 3 ? 0.6 : 1;
  for (const e of run.enemies) {
    if (e.dead) continue;
    e.t += dt; if (e.flash > 0) e.flash -= dt;
    const f = FOES[e.type], sp = e.speed * (run.rally > 0 ? FOES.warlord.warlord.speed : 1);
    if (e.spent) continue;
    if (e.type === 'warlord') stepWarlord(run, e, dt);
    if (e.type === 'climber') { stepClimber(run, e, dt); continue; }
    switch (e.state) {
      case 'walk': {
        if (e.hornWind > 0) break;
        if (f.charge && !e.charged) {
          const u = nearestUnitAhead(run, e, f.charge.range);
          if (u) { e.state = 'aim'; e.wind = f.charge.wind; e.foe = u; ev(run, 'charge', { id: e.id, x: e.x }); break; }
        }
        if (e.type === 'bombard' && e.x <= e.stop) { e.state = 'gun'; e.cd = 1.5 + run.rng(); break; }
        e.x -= sp * dt;
        if (e.x <= stopX(e)) {
          e.x = stopX(e);
          if (e.type === 'ladder') plantLadder(run, e);
          else if (e.type === 'ram') { e.state = 'ram'; e.wind = f.ram.wind; ev(run, 'ramWind', { id: e.id }); }
          else if (e.type === 'tower') { e.state = 'bridge'; e.wind = f.tower.bridge; ev(run, 'bridge', { id: e.id }); }
          else if (e.type === 'warlord') { e.state = 'smash'; e.wind = f.warlord.smashWind; ev(run, 'smashWind', { id: e.id }); }
          else e.state = 'wall';
        }
        break;
      }
      case 'aim': { // an outrider lowers its lance
        e.wind -= dt;
        if (!e.foe || !e.foe.alive) { e.state = 'walk'; e.charged = true; break; }
        if (e.wind <= 0) { e.state = 'charge'; ev(run, 'chargeGo', { id: e.id }); }
        break;
      }
      case 'charge': {
        const u = e.foe;
        if (!u || !u.alive) { e.state = 'walk'; e.charged = true; break; }
        e.x -= sp * 3.2 * dt;
        if (e.x - u.ux <= 16) {
          e.charged = true; e.x = u.ux + 16;
          const brace = u.type === 'spear' ? 1 / UNITS.spear.brace : 1;
          hitUnit(run, u, f.charge.dmg * brace, e);
          ev(run, 'impact', { x: u.ux + 8, y: FIELD.ground - 20, braced: brace < 1 });
          if (u.alive) { if (u.target && u.target !== e) u.target.engaged = null; u.target = e; u.state = 'fighting'; e.engaged = u; e.state = 'fight'; }
          else e.state = 'walk';
        }
        break;
      }
      case 'fight': {
        const u = e.engaged;
        if (!u || !u.alive) { e.engaged = null; e.state = 'walk'; break; }
        e.cd -= dt;
        if (e.cd <= 0) { e.cd = f.every; e.swing = 0.25; hitUnit(run, u, f.melee, e); }
        break;
      }
      case 'wall': {
        e.cd -= dt;
        if (e.cd <= 0) { e.cd = 1; e.swing = 0.25; wallHit(run, f.wallDps, FIELD.wallX, e.y - 14, 'chop'); }
        break;
      }
      case 'ram': {
        e.wind -= dt;
        if (e.wind <= 0) { wallHit(run, f.ram.dmg * iron, FIELD.wallX, FIELD.ground - 20, 'ram'); e.wind = f.ram.wind + 0.8; e.swing = 0.3; ev(run, 'ramWind', { id: e.id, after: 0.8 }); }
        break;
      }
      case 'bridge': {
        e.wind -= dt;
        if (e.wind <= 0) {
          wallHit(run, f.tower.dmg * iron, FIELD.wallX, 200, 'tower');
          for (let i = 0; i < f.tower.raiders; i++) spawn(run, 'raider', FIELD.wallX + 30 + i * 12, 'walk');
          e.spent = true; e.t = 0; ev(run, 'unload', { id: e.id, x: e.x });
        }
        break;
      }
      case 'gun': { // a bombard: wait, light the fuse, fire
        e.cd -= dt;
        if (e.cd <= 0 && !e.fuse) { e.fuse = f.bombard.fuse; ev(run, 'fuse', { id: e.id, x: e.x }); }
        if (e.fuse) {
          e.fuse -= dt;
          if (e.fuse <= 0) {
            e.fuse = 0; e.cd = f.bombard.every - f.bombard.fuse; e.swing = 0.35;
            const tx = FIELD.wallX - 20 - run.rng() * 120, ty = 150 + run.rng() * 160;
            run.shells.push({ x0: e.x - 14, y0: e.y - 34, x1: tx, y1: ty, t: 0, T: f.bombard.flight, dmg: f.bombard.dmg });
            ev(run, 'boom', { id: e.id, x: e.x - 14, y: e.y - 34 });
          }
        }
        break;
      }
      case 'smash': {
        e.wind -= dt;
        if (e.wind <= 0) { wallHit(run, f.warlord.smash * iron, FIELD.wallX, FIELD.ground - 40, 'smash'); e.wind = f.warlord.smashWind + 0.6; e.swing = 0.4; ev(run, 'smashWind', { id: e.id, after: 0.6 }); }
        break;
      }
      case 'raise': break; // a ladder crew steadying its ladder (stepLadders moves it on)
    }
    if (e.swing > 0) e.swing -= dt;
    if (run.done) return;
  }
}
function stepWarlord(run, e, dt) {
  const W = FOES.warlord.warlord;
  if (e.hornWind > 0) {
    e.hornWind -= dt;
    if (e.hornWind <= 0) { run.rally = W.rally; ev(run, 'horn', { x: e.x }); e.horn = W.horn; }
    return;
  }
  e.horn -= dt;
  if (e.horn <= 0) { e.hornWind = W.wind; ev(run, 'hornWind', { id: e.id, x: e.x }); }
}
function nearestUnitAhead(run, e, range) {
  let best = null, bd = range;
  for (const id in run.units) { const u = run.units[id]; if (!u || !u.alive || u.kind !== 'melee') continue; const d = e.x - u.ux; if (d > 0 && d < bd) { bd = d; best = u; } }
  return best;
}

// ---------- ladders and climbers ----------
function plantLadder(run, e) {
  const free = run.ladders.map((L, i) => (L ? -1 : i)).filter((i) => i >= 0);
  if (!free.length) { e.state = 'wall'; return; } // no room: hack at the wall instead
  const i = free[Math.floor(run.rng() * free.length)], f = FOES.ladder.ladder;
  run.ladders[i] = { i, state: 'rise', t: 0, rise: f.rise, left: f.climbers - 1, next: 0, crew: e.id };
  e.state = 'raise'; e.ladder = i; e.x = LADDERS[i].foot + 10;
  ev(run, 'ladder', { i });
}
function stepLadders(run, dt) {
  const f = FOES.ladder.ladder;
  run.ladders.forEach((L, i) => {
    if (!L) return;
    L.t += dt;
    if (L.state === 'rise' && L.t >= L.rise) {
      L.state = 'up'; L.t = 0;
      const crew = run.enemies.find((e) => e.id === L.crew && !e.dead);
      if (crew) { crew.type = 'climber'; crew.state = 'climb'; crew.k = 0; crew.hp = Math.min(crew.hp, Math.round(FOES.climber.hp * SEASONS[run.s.season].hp)); crew.max = crew.hp; }
      else if (L.left <= 0) { L.state = 'fall'; L.t = 0; }
      L.next = f.every;
      ev(run, 'ladderUp', { i });
    } else if (L.state === 'up') {
      if (L.left > 0) {
        L.next -= dt;
        if (L.next <= 0) { L.left--; L.next = f.every; const c = spawn(run, 'climber', LADDERS[i].foot, 'climb'); c.ladder = i; c.k = 0; }
      } else if (!run.enemies.some((e) => e.type === 'climber' && e.ladder === i && !e.dead)) { L.state = 'fall'; L.t = 0; L.empty = true; }
    } else if (L.state === 'shove' && L.t >= SHOVE.time) {
      L.state = 'fall'; L.t = 0;
      for (const e of run.enemies) if (!e.dead && e.ladder === i && (e.type === 'climber' || e.state === 'raise')) { e.ladder = null; kill(run, e, 'fall'); }
      ev(run, 'topple', { i });
    } else if (L.state === 'fall' && L.t >= 0.8) run.ladders[i] = null;
  });
}
function stepClimber(run, e, dt) {
  const L = run.ladders[e.ladder];
  if (!L || L.state === 'fall') { kill(run, e, 'fall'); return; }
  if (L.state === 'shove') return; // clinging on
  e.k += dt / FOES.ladder.ladder.climb;
  const p = ladderPoint(e.ladder, Math.min(1, e.k));
  e.x = p.x; e.y = p.y + 4;
  if (e.k >= 1) {
    e.dead = true;
    wallHit(run, FOES.ladder.ladder.dmg, FIELD.wallX - 10, e.y - 10, 'over');
    ev(run, 'over', { x: FIELD.wallX - 10, y: e.y - 10 });
  }
}

// ---------- defenders at their posts ----------
function unitFor(run, id) {
  const s = run.s, u = s.posts[id];
  if (!u) { delete run.units[id]; return null; }
  let r = run.units[id];
  if (!r || r.type !== u.type) {
    const p = postById(id), st = stats(s, u.type, u.lvl);
    r = run.units[id] = { id, type: u.type, kind: UNITS[u.type].kind, post: p, st, cd: 0.3 + run.rng() * 0.4, anim: 0, alive: true,
      ux: p.x, state: 'home', target: null, hunting: false };
    if (r.kind === 'melee' && !(u.hp > 0)) u.hp = st.hp;
  }
  return r;
}
function stepUnits(run, dt) {
  const s = run.s;
  for (const p of activePosts(s)) {
    const u = unitFor(run, p.id);
    if (!u) continue;
    if (u.anim > 0) u.anim -= dt;
    if (u.kind === 'ranged') stepRanged(run, u, dt);
    else stepMelee(run, u, dt);
  }
}
function stepRanged(run, u, dt) {
  u.cd -= dt;
  if (u.cd > 0) return;
  const st = u.st, p = u.post;
  let best = null, bx = Infinity;
  for (const e of run.enemies) {
    if (e.dead || e.spent || e.x > FIELD.W - 6) continue;
    if (u.type === 'cannon' && e.type === 'climber') continue;
    const dx = e.x - p.x, dy = e.y - p.y;
    if (dx < (st.minRange || 0)) continue;
    if (dx * dx + dy * dy > st.range * st.range) continue;
    const score = e.x - (e.type === 'climber' ? 400 * e.k : 0) - (e.state === 'raise' ? 150 : 0);
    if (score < bx) { bx = score; best = e; }
  }
  if (!best) { u.cd = 0.1; return; }
  u.cd = st.every; u.anim = 0.3;
  const dist = Math.hypot(best.x - p.x, best.y - p.y);
  run.shots.push({ kind: st.shot, src: st.shot, from: u.type, fire: u.type === 'archer' && run.s.tree.archery >= 2, x0: p.x + 10, y0: p.y - 8, target: best, tx: best.x, ty: best.y - FOES[best.type].r, t: 0, T: Math.max(0.12, dist / st.speed), dmg: st.dmg, splash: st.splash || 0 });
  ev(run, 'shoot', { id: u.id, type: u.type, x: p.x, y: p.y, tx: best.x, ty: best.y - FOES[best.type].r, fire: u.type === 'archer' && run.s.tree.archery >= 2 });
}
function stepShots(run, dt) {
  for (const sh of run.shots) {
    sh.t += dt;
    const e = sh.target;
    if (e && !e.dead && !e.spent) { sh.tx = e.x; sh.ty = e.y - FOES[e.type].r * 0.8; }
    if (sh.t < sh.T) continue;
    sh.done = true;
    if (sh.splash) {
      let any = false;
      for (const o of run.enemies) if (!o.dead && !o.spent && o.type !== 'climber' && Math.abs(o.x - sh.tx) <= sh.splash + FOES[o.type].r * 0.5) { hurt(run, o, sh.dmg, 'shell'); any = true; }
      ev(run, 'blast', { x: sh.tx, y: FIELD.ground - 6, any });
    } else if (e && !e.dead && !e.spent) hurt(run, e, sh.dmg, sh.src, sh.from);
    else ev(run, 'miss', { x: sh.tx, y: sh.ty, kind: sh.kind });
  }
  run.shots = run.shots.filter((x) => !x.done);
}
function stepShells(run, dt) {
  for (const sh of run.shells) {
    sh.t += dt;
    if (sh.t >= sh.T) { sh.done = true; wallHit(run, sh.dmg, sh.x1, sh.y1, 'shell'); if (run.done) return; }
  }
  run.shells = run.shells.filter((x) => !x.done);
}
function stepPending(run, dt) {
  for (const p of run.pending) {
    p.t -= dt;
    if (p.t > 0) continue;
    p.done = true;
    if (p.kind === 'volley') {
      const dmg = VOLLEY.dmg * (run.s.tree.archery >= 3 ? 1.5 : 1);
      let n = 0;
      for (const e of run.enemies) if (!e.dead && !e.spent && Math.abs(e.x - p.x) <= VOLLEY.radius + FOES[e.type].r * 0.5) { hurt(run, e, dmg, 'volley'); n++; }
      ev(run, 'volleyLand', { x: p.x, n });
    } else {
      let n = 0;
      for (const e of run.enemies) if (!e.dead && !e.spent && e.x >= OIL.from - 20 && e.x <= OIL.to) { hurt(run, e, OIL.dmg, 'oil'); n++; }
      ev(run, 'oil', { n });
    }
  }
  run.pending = run.pending.filter((x) => !x.done);
}

function stepMelee(run, u, dt) {
  const st = u.st, home = u.post.x;
  if (u.state === 'fighting') {
    const e = u.target;
    if (!e || e.dead || e.spent || e.type === 'climber') { u.state = 'returning'; u.target = null; return; }
    if (e.state !== 'charge' && e.state !== 'aim') { e.engaged = u; if (e.state === 'walk' || e.state === 'wall' || e.state === 'gun') e.state = 'fight'; }
    if (Math.abs(e.x - u.ux) > 22) { u.ux += Math.sign(e.x - u.ux) * st.speed * dt; return; }
    u.cd -= dt;
    if (u.cd <= 0) { u.cd = st.every; u.anim = 0.25; hurt(run, e, st.dmg, 'melee', u.type); ev(run, 'clash', { x: (u.ux + e.x) / 2, y: FIELD.ground - 20, type: u.type }); }
    return;
  }
  if (u.state === 'advancing') {
    const e = u.target;
    if (!e || e.dead || e.spent || e.type === 'climber' || (e.engaged && e.engaged !== u)) { u.state = 'returning'; u.target = null; u.hunting = false; return; }
    const cap = u.hunting ? st.huntReach : st.reach;
    if (Math.abs(e.x - u.ux) <= 22) {
      u.state = 'fighting'; u.cd = st.every * 0.4; e.engaged = u;
      if (e.state === 'walk' || e.state === 'wall' || e.state === 'gun') e.state = 'fight';
      return;
    }
    if (e.x > u.ux && u.ux < home + cap) u.ux = Math.min(u.ux + st.speed * dt, home + cap);
    else if (e.x < u.ux) u.ux = Math.max(u.ux - st.speed * dt, FIELD.wallX + 12);
    else { u.state = 'returning'; u.target = null; }
    return;
  }
  if (u.state === 'returning') {
    if (Math.abs(u.ux - home) > 1) { u.ux += Math.sign(home - u.ux) * Math.min(Math.abs(home - u.ux), st.speed * dt); }
    else { u.ux = home; u.state = 'home'; }
  }
  // look for the nearest thing to fight; riders also hunt the guns
  let best = null, bd = st.reach + 30;
  for (const e of run.enemies) {
    if (e.dead || e.spent || e.engaged || e.type === 'climber' || FOES[e.type].unstoppable || e.x > FIELD.W - 6) continue;
    if (e.state === 'aim' || e.state === 'charge') continue;
    const d = Math.abs(e.x - u.ux);
    if (e.x >= FIELD.wallX - 4 && d < bd) { bd = d; best = e; }
  }
  u.hunting = false;
  if (!best && st.hunt) {
    let hd = st.huntReach;
    for (const e of run.enemies) {
      if (e.dead || e.engaged || !st.hunt.includes(e.type)) continue;
      const d = e.x - u.ux;
      if (d > 0 && d < hd) { hd = d; best = e; }
    }
    if (best) u.hunting = true;
  }
  if (best) { u.target = best; u.state = 'advancing'; }
}
function hitUnit(run, u, dmg, e) {
  const s = run.s, saved = s.posts[u.id];
  if (!saved || !u.alive) return;
  saved.hp -= dmg;
  ev(run, 'hurtUnit', { id: u.id, x: u.ux, y: FIELD.ground - 24, dmg });
  if (saved.hp <= 0) {
    u.alive = false;
    if (u.target) u.target.engaged = null;
    if (e) { e.engaged = null; if (e.state === 'fight') e.state = 'walk'; }
    if (s.tree.garrison >= 3) s.fallen.push({ id: u.id, type: saved.type, lvl: saved.lvl, spent: saved.spent });
    s.posts[u.id] = null; delete run.units[u.id];
    ev(run, 'unitFall', { id: u.id, type: saved.type, x: u.ux });
  }
}
export function unitHp(run, id) { const u = run.s.posts[id]; if (!u || u.hp == null) return null; return { hp: Math.max(0, u.hp), max: stats(run.s, u.type, u.lvl).hp }; }

// ---------- dawn ----------
function dawn(run) {
  const s = run.s;
  run.done = 'dawn';
  run.flawless = run.wallStart - s.wall < 0.5;
  if (run.flawless) s.flawless++;
  s.night++;
  const bonus = DAWN.gold + DAWN.perNight * s.night;
  s.gold += bonus; run.dawnGold = bonus;
  const mend = DAWN.mend + (s.tree.walls >= 1 ? 10 : 0);
  run.mended = Math.min(wallMax(s) - s.wall, mend); s.wall += run.mended;
  for (const id in s.posts) { const u = s.posts[id]; if (u && UNITS[u.type].kind === 'melee' && s.tree.garrison >= 3) u.hp = stats(s, u.type, u.lvl).hp; }
  run.returned = 0;
  if (s.tree.garrison >= 3) for (const f of s.fallen) if (s.posts[f.id] === null) { s.posts[f.id] = { type: f.type, lvl: f.lvl, spent: f.spent, hp: stats(s, f.type, f.lvl).hp }; run.returned++; }
  s.fallen = [];
  if (s.night >= NIGHTS.length) { s.over = true; s.won = true; }
  ev(run, 'dawn', { won: s.won });
}

// ---------- a quick summary for the HUD ----------
export function threat(run) {
  // what the next unanswered danger is, for the coach line
  for (const L of run.ladders) if (L && (L.state === 'rise' || L.state === 'up')) return 'ladder';
  return null;
}

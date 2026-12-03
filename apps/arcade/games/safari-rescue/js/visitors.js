// Visitors: they arrive at the gate in small groups, pay (or balk at the
// price), walk the trails, stop where they can see animals, eat, drink,
// rest and find the loo, think out loud, and leave a review on the way out.
// Pure: no DOM. The page draws them and turns `crowd.events` into sound
// and sparkle.
import { TILE, SPECIES, SPECIES_ORDER, VISITORS, APPEAL, SHOP, HOURS, DAY_SECONDS, B, SC } from './data.js';
import { rng } from './grid.js';
import { moodScore } from './animals.js';
import { trailNet, field, neighbours, downhill, stepWalk, tileCentre } from './trails.js';
import { book, stars, review, fairTicket } from './economy.js';

const FIRST = ['Ada', 'Ben', 'Chloe', 'Dev', 'Ema', 'Finn', 'Grace', 'Hugo', 'Iris', 'Jon', 'Kemi', 'Leo', 'Maya', 'Nico', 'Omar', 'Priya', 'Rosa', 'Sam', 'Tara', 'Uma', 'Vik', 'Wren', 'Yusuf', 'Zoe', 'Amir', 'Bea', 'Cal', 'Dina', 'Eli', 'Fatma'];
const SHIRTS = ['#e0533d', '#3f8fd2', '#7a4fc2', '#2f9e6b', '#f08a2c', '#e85fa0', '#f6cf6a', '#2fb5b0', '#fff6df', '#8a5a32'];
const SKINS = ['#f2c9a0', '#e0ac7e', '#c68a5c', '#a46a42', '#7a4a2a', '#5a3620'];
const HAIR = ['#2a1a14', '#5a3a1e', '#a8743f', '#e0c070', '#1a1a1a', '#8a2a1a'];
const HATS = [null, null, '#f6e7b0', '#e8d8b0', '#3f6b3a', '#e0533d', '#fff6df'];
// what visitors say about what they see an animal do
const ACT_TEXT = { spray: 'Splash!', groom: 'So sweet!', neck: 'Necking!', dust: 'Dust bath!', wallow: 'Mud bath!', run: 'Look at them go!', nurse: 'Aww, feeding!', rub: 'Horn rub!', feed: 'Feeding time!' };
const SPECIAL = { groom: 1.7, neck: 1.8, spray: 1.9, dust: 1.6, wallow: 1.5, run: 1.6, nurse: 1.7, rub: 1.4, graze: 1.15, drink: 1.25, browse: 1.3, feed: 1.4, dig: 1.2 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export function makeCrowd(seed = 5) {
  return { list: [], r: rng(seed), nextId: 1, carry: 0, events: [], queue: new Map(), served: new Map(), use: new Map(), t: 0 };
}
const emit = (crowd, e) => { crowd.events.push(e); if (crowd.events.length > 200) crowd.events.shift(); };
export function think(v, text, good = true, t = 2.6) { v.thought = { text, good, t }; }

// How many a day would come now.
export function dailyArrivals(park, zoo, econ, sky) {
  let appeal = 0;
  for (const a of zoo.animals) if (a.region >= 0 && !park.regions.open[a.region]) appeal += (APPEAL[SPECIES[a.species].appeal] || 1) * (a.calf ? 1.2 : 1);
  const st = stars(econ), [lo, hi] = VISITORS.stars;
  const starF = lo + ((st - 1) / 4) * (hi - lo);
  const attract = clamp(0.5 + appeal / 12, 0.5, 2.2);
  return VISITORS.base * starF * attract * (sky.wet ? VISITORS.season.wet : VISITORS.season.dry);
}
export const capacity = (park) => Math.min(VISITORS.max, Math.round(trailNet(park).tiles.length * VISITORS.perTrail));
export const inPark = (crowd) => crowd.list.filter((v) => v.state !== 'gone' && v.state !== 'balk' && v.paid).length;

function makeVisitor(crowd, o) {
  const r = crowd.r;
  const v = {
    id: crowd.nextId++, name: `${FIRST[(r() * FIRST.length) | 0]} ${String.fromCharCode(65 + ((r() * 26) | 0))}.`,
    kid: !!o.kid, lead: o.lead || 0, group: o.group, x: o.x, y: o.y, face: 1, speed: 0, gait: r(), lane: o.lane,
    ti: -1, tn: -1, prev: -1, goal: null, state: 'enter', st: 0, dur: 0, then: null, use: 0,
    money: VISITORS.money[0] + r() * (VISITORS.money[1] - VISITORS.money[0]), spent: 0, paid: false,
    hunger: r() * 0.35, thirst: r() * 0.35, bladder: r() * 0.3, energy: 0.85 + r() * 0.15,
    happy: 0.6, fun: 0, sightings: 0, seen: new Map(), species: new Set(), best: null, wishes: [], lack: {}, notes: {},
    visits: new Map(), aim: -1, roam: 0, been: new Set(), scanT: r() * 0.7, seekCd: 0, thought: null, pose: null, poseT: 0, watch: 0, hidden: false, guided: false, learned: false, read: new Set(), deck: false,
    look: { shirt: SHIRTS[(r() * SHIRTS.length) | 0], skin: SKINS[(r() * SKINS.length) | 0], hair: HAIR[(r() * HAIR.length) | 0], hat: HATS[(r() * HATS.length) | 0], bag: r() < 0.35, camera: r() < 0.45, shorts: r() < 0.5, legs: r() < 0.5 ? '#3a4a6a' : '#c9a66b' },
  };
  return v;
}
function wishesFor(crowd, zoo) {
  const r = crowd.r, out = [];
  const present = [...new Set(zoo.animals.map((a) => a.species))];
  const pool = present.length && r() < 0.75 ? present : SPECIES_ORDER;
  const w = pool.map((s) => APPEAL[SPECIES[s].appeal]), tot = w.reduce((s, x) => s + x, 0);
  let k = r() * tot, pick = pool[0];
  for (let i = 0; i < pool.length; i++) { k -= w[i]; if (k < 0) { pick = pool[i]; break; } }
  out.push({ kind: 'species', id: pick, done: false });
  if (r() < 0.3) out.push({ kind: 'calf', done: false });
  else if (r() < 0.25) out.push({ kind: 'feeding', done: false });
  return out;
}
function spawnGroup(crowd, park, zoo) {
  const r = crowd.r, net = trailNet(park), g = tileCentre(net, net.gate);
  const roll = r(), size = roll < 0.4 ? 1 : roll < 0.75 ? 2 : roll < 0.95 ? 3 : 4;
  const lane = (r() - 0.5) * 14, group = crowd.nextId;
  const lead = makeVisitor(crowd, { x: -TILE * 0.7, y: g.y + lane * 0.45, lane, group });
  lead.wishes = wishesFor(crowd, zoo);
  crowd.list.push(lead);
  for (let k = 1; k < size; k++) {
    const f = makeVisitor(crowd, { x: -TILE * 0.7 - k * 12, y: g.y + lane * 0.45 + (k % 2 ? 5 : -4), lane, group, lead: lead.id, kid: k >= 2 || (size === 2 && r() < 0.25) });
    crowd.list.push(f);
  }
}

// ---------- seeing animals ----------
function sighting(v, zoo, crew, park, net) {
  const R = (VISITORS.view + (v.deck ? 2 : 0)) * TILE;
  let best = null;
  for (const a of zoo.animals) {
    if (a.region < 0 || park.regions.open[a.region]) continue;
    const d = Math.hypot(a.x - v.x, a.y - v.y);
    if (d > R) continue;
    const sp = SPECIES[a.species];
    const last = v.seen.get(a.id);
    const fresh = last == null;
    const act = SPECIAL[a.state] || (a.state === 'rest' && a.lie ? 0.8 : 1);
    if (!fresh && act < 1.4) continue;
    if (!fresh && v.notes[`${a.id}:${a.state}`]) continue;
    let s = (APPEAL[sp.appeal] || 1) * (d < 3 * TILE ? 1 : 1 - 0.5 * (d - 3 * TILE) / Math.max(1, R - 3 * TILE)) * (0.45 + 0.55 * moodScore(a)) * act * (a.calf ? 1.3 : 1);
    if (!fresh) s *= 0.45;
    if (!best || s > best.s) best = { a, s, fresh, act };
  }
  // a keeper filling a feeder counts as a feeding
  if (crew) for (const p of crew.list) if (p.kind === 'keeper' && p.state === 'work' && p.job?.type === 'refill' && Math.hypot(p.x - v.x, p.y - v.y) < R && !v.notes.keeperFeed) {
    const s = 1.6;
    if (!best || s > best.s) best = { keeper: p, s, fresh: true };
  }
  return best;
}
function boost(v, crew) {
  let k = 1;
  if (v.deck) k *= 1.6;
  if (v.learned) k *= 1.15;
  if (crew && crew.list.some((p) => p.kind === 'guide' && Math.hypot(p.x - v.x, p.y - v.y) < 3 * TILE)) { k *= 1.35; v.guided = true; }
  return k;
}
function watch(crowd, v, b, crew) {
  const r = crowd.r;
  const s = b.s * boost(v, crew);
  v.state = 'watch'; v.st = 0; v.dur = 2.2 + r() * 2.8 + (s > 2 ? 1.5 : 0);
  v.watch = b.a ? b.a.id : 0; v.lookAt = b.a ? { x: b.a.x, y: b.a.y } : { x: b.keeper.x, y: b.keeper.y };
  v.face = v.lookAt.x >= v.x ? 1 : -1;
  v.fun += s; v.sightings++;
  v.happy = clamp(v.happy + 0.045 * Math.min(s, 3) * (b.fresh ? 1 : 0.4), 0, 1);
  let text;
  if (b.keeper) { v.notes.keeperFeed = 1; text = 'Feeding time!'; markWish(v, 'feeding'); }
  else {
    const a = b.a, sp = SPECIES[a.species];
    v.seen.set(a.id, crowd.t); v.species.add(a.species);
    v.notes[`${a.id}:${a.state}`] = 1;
    if (moodScore(a) < 0.35) { v.happy = clamp(v.happy - 0.05, 0, 1); v.lack.sad = 1; think(v, 'That one looks sad', false); v.pose = 'point'; v.poseT = v.dur; return; }
    if (a.calf) { text = `A baby ${sp.young}!`; markWish(v, 'calf'); }
    else if (ACT_TEXT[a.state]) text = ACT_TEXT[a.state];
    else text = `${cap(sp.plural)}!`;
    if (a.state === 'feed') markWish(v, 'feeding');
    const wish = v.wishes.find((w) => w.kind === 'species' && w.id === a.species && !w.done);
    if (wish) { wish.done = true; v.happy = clamp(v.happy + 0.1, 0, 1); text = `Saw the ${sp.plural}!`; }
    if (!v.best || s > v.best.s) v.best = { s, text: praiseFor(a) };
  }
  const roll = r();
  v.pose = s > 2.2 && b.fresh ? 'cheer' : v.look.camera && roll < 0.55 ? 'photo' : 'point';
  v.poseT = v.dur;
  if (v.pose === 'photo') emit(crowd, { kind: 'photo', x: v.x, y: v.y - 16, id: v.id });
  if (v.pose === 'cheer') emit(crowd, { kind: 'cheer', x: v.x, y: v.y - 20 });
  think(v, text, true);
}
function markWish(v, kind) {
  const w = v.wishes.find((x) => x.kind === kind && !x.done);
  if (w) { w.done = true; v.happy = clamp(v.happy + 0.1, 0, 1); }
}
function praiseFor(a) {
  const sp = SPECIES[a.species];
  if (a.calf) return `We saw a ${sp.young} with its mum!`;
  const doing = { spray: 'spraying water', groom: 'grooming each other', neck: 'necking', dust: 'having a dust bath', wallow: 'wallowing in mud', run: 'running', nurse: 'feeding their young', rub: 'rubbing horns on the rocks' }[a.state];
  return doing ? `Saw ${sp.plural} ${doing}!` : `Loved the ${sp.plural}.`;
}

// ---------- walking the trails ----------
function wander(crowd, v, net) {
  const r = crowd.r, opts = neighbours(net, v.ti);
  let list = opts.filter((j) => j !== v.prev);
  if (!list.length) list = opts;
  if (!list.length) return -1;
  const ahead = v.prev >= 0 ? v.ti + (v.ti - v.prev) : -1;
  const w = list.map((j) => (1 / (1 + (v.visits.get(j) || 0) * 2)) * (net.ok[j] === 2 ? 3 : 1) * (j === ahead ? 1.6 : 1));
  let k = r() * w.reduce((s, x) => s + x, 0);
  for (let i = 0; i < list.length; i++) { k -= w[i]; if (k < 0) return list[i]; }
  return list[list.length - 1];
}
// a building of this kind they can get to; `far` lets them walk any distance
const reach = (net, kind, i, far = false) => { const d = i >= 0 ? field(net, kind)[i] : -1; return d >= 0 && (far || d <= VISITORS.detour); };
function nextTile(crowd, v, net, econ, sky) {
  const r = crowd.r;
  v.visits.set(v.ti, (v.visits.get(v.ti) || 0) + 1);
  v.deck = net.ok[v.ti] === 2;
  // where to?
  const closing = sky.tod >= HOURS.closing || sky.tod < HOURS.open - 0.02;
  if (!v.leaving && (closing || v.energy < 0.12 || v.done)) { v.leaving = true; if (closing) think(v, 'Closing time', true, 1.6); }
  if (!v.leaving) {
    v.seek = null;
    const want = VISITORS.want;
    if (v.seekCd <= 0) {
      if (v.bladder > want) { if (reach(net, 'toilets', v.ti, v.bladder > 0.85)) v.seek = 'toilets'; else if (v.bladder <= 0.85 && reach(net, 'toilets', v.ti, true)) farOff(v, net, 'toilets'); else { v.lack.loo = 1; if (!v.notes.noloo) { v.notes.noloo = 1; v.happy = clamp(v.happy - 0.08, 0, 1); think(v, 'Need a loo!', false); } } }
      if (!v.seek && (v.hunger > want || v.thirst > want)) {
        const cheapest = Math.min(econ.prices.snack, econ.prices.drink);
        if (reach(net, 'kiosk', v.ti, v.hunger > 0.85 || v.thirst > 0.85) && v.money >= cheapest) v.seek = 'kiosk';
        else if (v.hunger <= 0.85 && v.thirst <= 0.85 && reach(net, 'kiosk', v.ti, true)) farOff(v, net, 'kiosk');
        else { v.lack.food = 1; if (!v.notes.nofood) { v.notes.nofood = 1; v.happy = clamp(v.happy - 0.08, 0, 1); think(v, v.thirst > v.hunger ? 'So thirsty…' : 'I\'m starving', false); } }
      }
      if (!v.seek && v.energy < 0.4) { if (reach(net, 'bench', v.ti, v.energy < 0.25)) v.seek = 'bench'; else if (v.energy < 0.25) { v.lack.seat = 1; if (!v.notes.noseat) { v.notes.noseat = 1; think(v, 'My feet hurt', false); } } }
    }
    if (v.bladder >= 1 && !v.seek) { v.leaving = true; v.happy = clamp(v.happy - 0.1, 0, 1); }
  }
  if (v.leaving) {
    // a snack or a drink on the way out, from a kiosk close by
    if (!v.notes.outBuy && v.paid && !v.seek && (v.hunger > 0.3 || v.thirst > 0.3) && v.money >= Math.min(econ.prices.snack, econ.prices.drink) && field(net, 'kiosk')[v.ti] >= 0 && field(net, 'kiosk')[v.ti] <= 6) { v.notes.outBuy = 1; v.seek = 'kiosk'; }
    if (v.seek === 'kiosk') {
      const fk = field(net, 'kiosk');
      if (fk[v.ti] === 0) { arrive(crowd, v, net, econ); return; }
      const n = downhill(net, fk, v.ti, r);
      if (n >= 0) { v.prev = v.ti; v.tn = n; return; }
      v.seek = null;
    }
    const f = field(net, 'gate');
    if (v.ti === net.gate) { v.state = 'exit'; v.goal = { x: -TILE * 0.8, y: v.y }; return; }
    const n = downhill(net, f, v.ti, r);
    v.prev = v.ti; v.tn = n >= 0 ? n : wander(crowd, v, net);
    return;
  }
  if (v.seek) {
    const f = field(net, v.seek);
    if (f[v.ti] === 0) { arrive(crowd, v, net, econ); return; }
    const n = downhill(net, f, v.ti, r);
    if (n >= 0) { v.prev = v.ti; v.tn = n; return; }
  }
  // a sign beside the trail: stop and read it
  for (const id of net.byKind.sign || []) {
    if (v.read.has(id)) continue;
    const a = net.access.get(id);
    if (a && a.tile === v.ti) { v.read.add(id); v.learned = true; v.happy = clamp(v.happy + 0.02, 0, 1); v.state = 'read'; v.st = 0; v.dur = 1.6; v.lookAt = null; return; }
  }
  // head for a sight: a habitat or a deck they haven't been to yet
  if (v.aim >= 0 && (v.ti === v.aim || !net.ok[v.aim])) { if (v.ti === v.aim) { v.been.add(v.aim); v.roam = 2 + ((r() * 4) | 0); } v.aim = -1; }
  if (v.roam > 0) v.roam--;
  else {
    if (v.aim < 0) v.aim = pickAim(crowd, v, net, sky);
    if (v.aim >= 0) {
      const n = downhill(net, field(net, `tile:${v.aim}`), v.ti, r);
      if (n >= 0) { v.prev = v.ti; v.tn = n; return; }
      v.aim = -1;
    }
  }
  v.prev = v.ti; v.tn = wander(crowd, v, net);
}
// The places worth walking to: the trail beside each habitat with animals
// (nearest its middle, within sight of it) and every deck. Cached on the
// trail network until the animals move house.
export function sights(park, zoo, net) {
  const held = [...new Set(zoo.animals.filter((a) => a.region >= 0 && !park.regions.open[a.region]).map((a) => a.region))].sort((a, b) => a - b);
  const key = held.join(',');
  if (net.sights && net.sights.key === key) return net.sights.list;
  const list = [], id = park.regions.id, w = net.w;
  for (const g of held) {
    let sx = 0, sy = 0, n = 0;
    for (let i = 0; i < id.length; i++) if (id[i] === g) { sx += i % w; sy += (i / w) | 0; n++; }
    if (!n) continue;
    const cx = sx / n, cy = sy / n;
    let best = -1, bd = 1e9;
    for (const t of net.tiles) {
      const x = t % w, y = (t / w) | 0;
      let near = 1e9; // distance to the habitat's nearest tile
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= net.h || id[ny * w + nx] !== g) continue;
        near = Math.min(near, Math.hypot(dx, dy));
      }
      if (near > 4) continue;
      const d = Math.hypot(x - cx, y - cy) + near * 2 - (net.ok[t] === 2 ? 3 : 0);
      if (d < bd) { bd = d; best = t; }
    }
    if (best >= 0) list.push({ tile: best, region: g });
  }
  for (const did of net.byKind.deck || []) {
    const t = net.access.get(did)?.tile;
    if (t >= 0 && net.ok[t] && !list.some((s) => Math.abs((s.tile % w) - (t % w)) + Math.abs(((s.tile / w) | 0) - ((t / w) | 0)) < 3)) list.push({ tile: t, region: -1, deck: true });
  }
  net.sights = { key, list };
  return list;
}
// pick the next sight: one not yet visited that they can reach before closing,
// a little keener on the far ones so the crowd spreads out
function pickAim(crowd, v, net, sky) {
  const list = net.sights?.list || [];
  const left = Math.max(0, (HOURS.closing - sky.tod) * DAY_SECONDS);
  const reach = (left * VISITORS.walk * 0.8) / TILE; // tiles, leaving a little time to stop and look
  const opts = [], w = [];
  for (const s of list) {
    if (v.been.has(s.tile) || s.tile === v.ti) continue;
    const d = field(net, `tile:${s.tile}`)[v.ti];
    if (d < 0 || d > reach) continue;
    opts.push(s.tile);
    w.push((0.5 + Math.min(1, d / 25)) * (s.deck ? 1.2 : 1));
  }
  if (!opts.length) { if (list.length && v.been.size >= list.length) v.done = true; return -1; }
  let k = crowd.r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < opts.length; i++) { k -= w[i]; if (k < 0) return opts[i]; }
  return opts[opts.length - 1];
}
// wanted one, but the nearest is a long walk back: a small grumble, once
function farOff(v, net, kind) {
  if (v.notes.far || field(net, kind)[v.ti] < 0) return;
  v.notes.far = 1; v.lack.far = 1; v.happy = clamp(v.happy - 0.03, 0, 1);
  think(v, kind === 'kiosk' ? 'No kiosk out here…' : 'No loo out here…', false);
}
// reached the trail tile a building is used from
function arrive(crowd, v, net, econ) {
  const kind = v.seek, ids = (net.byKind[kind] || []).filter((id) => net.access.get(id)?.tiles.includes(v.ti));
  const id = ids[0];
  v.seek = null;
  if (!id) { v.seekCd = 4; return; }
  v.use = id;
  if (kind === 'kiosk') { const q = crowd.queue.get(id) || []; q.push(v.id); crowd.queue.set(id, q); v.state = 'queue'; v.st = 0; if (q.length > 5) { v.lack.queue = 1; think(v, 'Long queue…', false); } return; }
  if (kind === 'toilets') { const n = crowd.use.get(id) || 0; if (n >= 2) { const q = crowd.queue.get(id) || []; q.push(v.id); crowd.queue.set(id, q); v.state = 'queue'; v.st = 0; return; } enterLoo(crowd, v, id); return; }
  if (kind === 'bench') {
    const n = crowd.use.get(id) || 0;
    if (n >= 2) { v.seekCd = 6; return; }
    crowd.use.set(id, n + 1);
    v.seat = n; v.state = 'go'; v.then = 'sit'; v.st = 0;
    v.goal = { id, seat: n };
  }
}
function enterLoo(crowd, v, id) { crowd.use.set(id, (crowd.use.get(id) || 0) + 1); v.state = 'go'; v.then = 'loo'; v.goal = { id }; v.st = 0; }
function goalPoint(park, v) {
  const o = park.objects.get(v.goal.id);
  if (!o) return null;
  if (v.then === 'sit') return { x: (o.x + 0.3 + v.goal.seat * 0.4) * TILE, y: (o.y + 0.62) * TILE };
  return { x: (o.x + o.w / 2) * TILE, y: (o.y + o.h - 0.15) * TILE };
}
function leaveUse(crowd, v, net) {
  if (v.use) { const n = crowd.use.get(v.use) || 0; crowd.use.set(v.use, Math.max(0, n - 1)); }
  v.use = 0; v.hidden = false; v.goal = null; v.state = 'walk'; v.seekCd = 3;
  // step back onto the trail tile and carry on from there
  v.tn = v.ti;
}
function serveKiosk(crowd, park, v, econ) {
  const r = crowd.r;
  let bought = 0, balked = false;
  for (const k of ['snack', 'drink']) {
    const need = k === 'snack' ? v.hunger : v.thirst;
    if (need < 0.35) continue;
    const price = econ.prices[k], tol = SHOP[k].price * (1.5 + r() * 0.8);
    if (price > tol) { balked = true; continue; }
    if (v.money < price) continue;
    v.money -= price; v.spent += price; bought += price;
    book(econ, park, 'kiosk', price); book(econ, park, 'stock', -SHOP[k].price * SHOP[k].cost);
    if (k === 'snack') v.hunger = 0.05; else v.thirst = 0.05;
  }
  if (bought) { v.happy = clamp(v.happy + 0.04, 0, 1); think(v, r() < 0.5 ? 'Yum!' : 'Lovely and cold', true, 1.8); emit(crowd, { kind: 'coin', x: v.x, y: v.y - 14, amt: bought, obj: v.use }); }
  if (balked) { v.happy = clamp(v.happy - 0.05, 0, 1); v.lack.pricey = 1; think(v, 'Too pricey!', false); v.hunger = Math.min(v.hunger, 0.5); v.thirst = Math.min(v.thirst, 0.5); }
}

// ---------- reviews ----------
function reviewText(v) {
  const missed = v.wishes.find((w) => w.kind === 'species' && !w.done);
  const complaints = [
    [v.lack.loo, 'Couldn\'t find a loo anywhere!'], [v.lack.food, 'Nothing to eat or drink.'], [v.lack.ticket, 'Tickets cost far too much.'],
    [v.lack.pricey, 'The kiosk prices are a rip-off.'], [v.lack.queue, 'We queued for ages.'], [v.lack.sad, 'Some of the animals looked unhappy.'],
    [v.sightings < 2, 'We hardly saw any animals.'], [v.lack.far, 'The kiosk and loos are all back by the gate.'], [v.lack.seat, 'Nowhere to sit down.'], [missed, missed ? `No ${SPECIES[missed.id].plural} to see!` : ''],
  ];
  const praise = [[v.guided, 'Our guide was brilliant!'], [v.notes.deckSeen, 'The viewing deck was amazing!'], [v.best, v.best?.text]];
  return { bad: complaints.find(([c]) => c)?.[1], good: praise.find(([c]) => c)?.[1] };
}
function leaveReview(crowd, v, econ, lead) {
  if (v.kid) return;
  const r = crowd.r, h = lead ? clamp(lead.happy + (r() - 0.5) * 0.1, 0, 1) : v.happy, src = lead || v;
  const s = clamp(Math.round(1 + h * 4 + (r() - 0.5) * 0.6), 1, 5);
  const t = reviewText(src);
  review(econ, s, s >= 4 ? t.good || 'A lovely day out.' : s <= 2 ? t.bad || 'Not worth the trip.' : t.good && r() < 0.5 ? t.good : t.bad || 'Nice enough.', v.name);
  emit(crowd, { kind: 'review', stars: s });
}

// ---------- the step ----------
export function stepCrowd(park, zoo, crowd, crew, econ, dt, sky) {
  const net = trailNet(park), r = crowd.r;
  sights(park, zoo, net);
  crowd.t += dt;
  if (crowd.rev !== park.rev) {
    crowd.rev = park.rev;
    // buildings removed: let go of their queues and seats
    for (const id of [...crowd.queue.keys()]) if (!park.objects.has(id)) crowd.queue.delete(id);
    for (const v of crowd.list) {
      if (v.use && !park.objects.has(v.use)) { v.use = 0; v.hidden = false; v.goal = null; if (v.state !== 'enter' && v.state !== 'exit' && v.state !== 'balk') { v.state = 'walk'; v.tn = v.ti; } }
      if (v.ti >= 0 && !net.ok[v.ti] && v.state !== 'enter' && v.state !== 'exit' && v.state !== 'balk') {
        // the trail under them was taken up: hop to the nearest trail
        let best = -1, bd = 1e9;
        for (const i of net.tiles) { const c = tileCentre(net, i), d = Math.hypot(c.x - v.x, c.y - v.y); if (d < bd) { bd = d; best = i; } }
        if (best < 0) { v.state = 'gone'; continue; }
        const c = tileCentre(net, best); v.x = c.x; v.y = c.y; v.ti = best; v.tn = best; v.prev = -1; if (v.state === 'queue') v.state = 'walk';
      }
    }
  }
  // arrivals
  if (net.gate >= 0 && sky.tod >= HOURS.open && sky.tod < HOURS.lastIn && inPark(crowd) < capacity(park)) {
    // most come in the morning: the rate falls from 1.6x to 0.4x of the mean through the day
    const frac = (sky.tod - HOURS.open) / (HOURS.lastIn - HOURS.open);
    const perSec = (dailyArrivals(park, zoo, econ, sky) * (1.6 - 1.2 * frac)) / ((HOURS.lastIn - HOURS.open) * DAY_SECONDS);
    crowd.carry += perSec * dt / 2.1; // groups average 2.1 people
    if (crowd.carry >= 1) { crowd.carry -= 1 + (r() - 0.5) * 0.6; spawnGroup(crowd, park, zoo); }
  }
  // kiosks serve the front of their queue; toilets let the next one in
  for (const [id, q] of crowd.queue) {
    while (q.length && !crowd.list.some((v) => v.id === q[0] && v.state === 'queue')) q.shift();
    if (!q.length) continue;
    const o = park.objects.get(id);
    if (!o) continue;
    if (o.kind === 'kiosk') {
      const t = (crowd.served.get(id) || 0) + dt;
      if (t >= 1.3) { crowd.served.set(id, 0); const vid = q.shift(), v = crowd.list.find((x) => x.id === vid); if (v) { serveKiosk(crowd, park, v, econ); leaveUse(crowd, v, net); } }
      else crowd.served.set(id, t);
    } else if ((crowd.use.get(id) || 0) < 2) { const vid = q.shift(), v = crowd.list.find((x) => x.id === vid); if (v) enterLoo(crowd, v, id); }
  }
  const byId = new Map(crowd.list.map((v) => [v.id, v]));
  const night = sky.tod >= HOURS.close + 0.05 || sky.tod < HOURS.open - 0.06;
  for (const v of crowd.list) {
    if (v.state === 'gone') continue;
    v.st += dt;
    if (v.thought) { v.thought.t -= dt; if (v.thought.t <= 0) v.thought = null; }
    if (v.poseT > 0) { v.poseT -= dt; if (v.poseT <= 0) v.pose = null; }
    v.speed = 0;
    // everyone is home by nightfall
    if (night && v.state !== 'balk') { if (v.paid && !v.lead) { leaveReview(crowd, v, econ); for (const f of crowd.list) if (f.lead === v.id) leaveReview(crowd, f, econ, v); } v.state = 'gone'; continue; }
    if (v.lead) { follow(v, byId.get(v.lead), dt); continue; }
    if (v.paid) {
      const R = VISITORS.rates;
      v.hunger = clamp(v.hunger + R.hunger * dt, 0, 1); v.thirst = clamp(v.thirst + R.thirst * dt * (1 + sky.heat * 0.4), 0, 1);
      v.bladder = clamp(v.bladder + R.bladder * dt, 0, 1);
      if (v.state !== 'sit') v.energy = clamp(v.energy - R.energy * dt * (v.kid ? 0.8 : 1), 0, 1);
      if (v.lack.food && (v.hunger > 0.85 || v.thirst > 0.85)) v.happy -= 0.006 * dt;
      if (v.lack.loo && v.bladder > 0.85) v.happy -= 0.008 * dt;
      if (sky.rain > 0.4 && !v.notes.rain) { v.notes.rain = 1; think(v, 'It\'s pouring!', false, 2); v.happy -= 0.03; }
      v.happy = clamp(v.happy, 0, 1);
      v.seekCd -= dt;
    }
    const sp = VISITORS.walk * (v.leaving ? 1.2 : 1) * (0.9 + (v.id % 5) * 0.04);
    switch (v.state) {
      case 'enter': {
        const g = tileCentre(net, net.gate >= 0 ? net.gate : 0);
        v.goal = { x: g.x, y: g.y + v.lane * 0.45 };
        if (stepWalk(v, dt, sp, net)) { v.goal = null; v.ti = net.gate; atGate(crowd, park, v, econ, byId); }
        break;
      }
      case 'balk': case 'exit':
        if (stepWalk(v, dt, sp, net)) {
          if (v.state === 'exit') { leaveReview(crowd, v, econ); for (const f of crowd.list) if (f.lead === v.id) leaveReview(crowd, f, econ, v); }
          v.state = 'gone';
        }
        break;
      case 'walk': {
        if (v.tn < 0 || !net.ok[v.tn]) nextTile(crowd, v, net, econ, sky);
        if (v.state !== 'walk' || v.tn < 0) break;
        if (stepWalk(v, dt, sp, net)) { v.ti = v.tn; v.tn = -1; nextTile(crowd, v, net, econ, sky); }
        v.scanT -= dt;
        if (v.scanT <= 0 && !v.leaving && v.state === 'walk') {
          v.scanT = 0.7;
          const b = sighting(v, zoo, crew, park, net);
          if (b && b.s * boost(v, null) >= 0.6) { if (v.deck) v.notes.deckSeen = 1; watch(crowd, v, b, crew); }
        }
        break;
      }
      case 'watch': case 'read':
        if (v.lookAt) { const a = v.watch && zoo.animals.find((x) => x.id === v.watch); if (a) v.lookAt = { x: a.x, y: a.y }; v.face = v.lookAt.x >= v.x ? 1 : -1; }
        if (v.st > v.dur) { v.state = 'walk'; v.pose = null; v.scanT = 1.2; }
        break;
      case 'queue': {
        const q = crowd.queue.get(v.use) || [], pos = Math.max(0, q.indexOf(v.id));
        const c = tileCentre(net, v.ti), o = park.objects.get(v.use);
        const away = o ? Math.sign(c.x - (o.x + o.w / 2) * TILE) || 1 : 1;
        v.goal = { x: c.x + away * pos * 9, y: c.y + 6 + (pos % 2) * 3 };
        stepWalk(v, dt, sp * 0.7, net); v.goal = null;
        if (v.st > 1.2 && v.st % 6 < dt && q.length > 5) v.happy = clamp(v.happy - 0.02, 0, 1);
        if (v.st > 40) { // gave up
          crowd.queue.set(v.use, q.filter((x) => x !== v.id)); v.use = 0; v.state = 'walk'; v.tn = v.ti; v.seekCd = 10; v.lack.queue = 1; think(v, 'Forget it!', false);
        }
        break;
      }
      case 'go': {
        const p = goalPoint(park, v);
        if (!p) { leaveUse(crowd, v, net); break; }
        const keep = v.goal; v.goal = p;
        const there = stepWalk(v, dt, sp * 0.8, net); v.goal = keep;
        if (there) {
          v.st = 0;
          if (v.then === 'sit') { v.state = 'sit'; v.dur = 5 + r() * 4; v.face = r() < 0.5 ? 1 : -1; }
          else { v.state = 'use'; v.dur = 3; v.hidden = true; }
        }
        break;
      }
      case 'sit':
        v.energy = clamp(v.energy + 0.07 * dt, 0, 1);
        if (v.st > v.dur) {
          const o = park.objects.get(v.use);
          if (o && treeBeside(park, o)) { v.happy = clamp(v.happy + 0.03, 0, 1); think(v, 'Lovely shade', true, 1.8); }
          else v.happy = clamp(v.happy + 0.015, 0, 1);
          leaveUse(crowd, v, net);
        }
        break;
      case 'use':
        if (v.st > v.dur) { v.bladder = 0; v.happy = clamp(v.happy + 0.02, 0, 1); leaveUse(crowd, v, net); }
        break;
    }
  }
  // tidy away those who have gone
  if (crowd.list.some((v) => v.state === 'gone')) {
    for (const v of crowd.list) if (v.state === 'gone' && v.use) { const n = crowd.use.get(v.use) || 0; crowd.use.set(v.use, Math.max(0, n - 1)); }
    crowd.list = crowd.list.filter((v) => v.state !== 'gone');
  }
}
function treeBeside(park, o) {
  for (let y = o.y - 1; y <= o.y + o.h; y++) for (let x = o.x - 1; x <= o.x + o.w; x++) {
    if (x < 0 || y < 0 || x >= park.w || y >= park.h) continue;
    const i = y * park.w + x;
    if (park.scen[i] === SC.TREE || park.build[i] === B.TREE) return true;
  }
  return false;
}
function atGate(crowd, park, v, econ, byId) {
  const r = crowd.r, fair = fairTicket(econ), price = econ.ticket;
  const group = crowd.list.filter((f) => f.lead === v.id);
  const tol = fair * (1.08 + r() * 0.35);
  if (price > tol) {
    v.state = 'balk'; v.goal = { x: -TILE * 0.8, y: v.y }; think(v, 'Too pricey!', false);
    for (const f of group) f.state = 'gone';
    econ.turnedToday += 1 + group.length;
    emit(crowd, { kind: 'balk', x: v.x, y: v.y });
    return;
  }
  let paid = 0;
  for (const p of [v, ...group]) { p.paid = true; paid += p.kid ? Math.round(price / 2) : price; }
  book(econ, park, 'tickets', paid);
  econ.visitorsToday += 1 + group.length; econ.visitorsTotal += 1 + group.length;
  v.happy = clamp(0.62 - Math.max(0, price - fair) / 40 - (price > VISITORS.grumble ? 0.06 : 0), 0, 1);
  if (price > fair + 3 || price > VISITORS.grumble) { v.lack.ticket = 1; think(v, 'Pricey tickets…', false, 2); }
  emit(crowd, { kind: 'coin', x: v.x, y: v.y - 16, amt: paid, gate: true });
  v.state = 'walk'; v.prev = -1; v.tn = -1;
}
function follow(v, lead, dt) {
  if (!lead || lead.state === 'gone') { v.state = 'gone'; return; }
  v.state = lead.state === 'use' || lead.state === 'sit' || lead.state === 'queue' ? 'wait' : lead.state;
  v.hidden = false; v.paid = lead.paid;
  const k = (v.id - lead.id);
  const tx = lead.x - lead.face * (10 + k * 7), ty = lead.y + (k % 2 ? 6 : -3);
  const dx = tx - v.x, dy = ty - v.y, d = Math.hypot(dx, dy);
  const sp = VISITORS.walk * 1.25 * (d > 30 ? 1.6 : 1);
  if (d > 3) { const s = Math.min(d, sp * dt); v.x += (dx / d) * s; v.y += (dy / d) * s; v.speed = sp; v.gait = (v.gait + s / (v.kid ? 10 : 14)) % 1; if (Math.abs(dx) > 1.5) v.face = dx > 0 ? 1 : -1; }
  else if (lead.lookAt) v.face = lead.lookAt.x >= v.x ? 1 : -1;
  else v.face = lead.face;
  if (lead.pose && !v.pose) { v.pose = v.kid ? 'cheer' : v.look.camera ? 'photo' : 'point'; v.poseT = lead.poseT; }
  if (!lead.pose) v.pose = null;
}

// what visitors are thinking, most common first (for the Visitors tab)
export function moodSummary(crowd) {
  const n = { food: 0, loo: 0, seat: 0, pricey: 0, queue: 0, sad: 0, ticket: 0, far: 0 };
  let happy = 0, cnt = 0;
  for (const v of crowd.list) {
    if (v.lead || !v.paid || v.state === 'gone') continue;
    cnt++; happy += v.happy;
    for (const k of Object.keys(n)) if (v.lack[k]) n[k]++;
  }
  return { count: cnt, happy: cnt ? happy / cnt : 0, lack: n };
}

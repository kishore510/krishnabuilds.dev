// Every animal in the park: needs, what they do about them, herding, calves
// at heel, startles, and the problems worth a pin. Species-driven (the
// SPECIES table in data.js). Pure: no DOM. The rigs read each animal's
// state, speed, gait phase and moods.
//
// Needs (0..1, 1 = met): hunger, thirst, shade (cool enough), space,
// company (enough of its own kind), health. Mood is the weakest two.
// Behaviour is the readout: thirsty animals walk to water, hot ones rest in
// shade or wallow, stressed ones pace the fence with their ears back and
// bunch up, sick ones droop and lag, and at night most lie down.
import { TILE, SPECIES, NEEDS, DAY_SECONDS, MAX_ANIMALS, WEAR } from './data.js';
import { rng, walkable, tileOf, habitatInfo, idx, center, growth, inMap, barrier } from './grid.js';

export const ACT_LEN = { flick: 0.9, toss: 1.1, twitch: 0.5, shift: 3.5, shake: 0.9, look: 2.6, flap: 2.6, sniff: 1.8, groom: 4, neck: 5, dust: 4.5, rub: 4 };
const IDLES = {
  zebra: ['flick', 'toss', 'twitch', 'shift', 'shake', 'look'],
  elephant: ['flap', 'flap', 'flick', 'shift', 'sniff', 'look'],
  giraffe: ['flick', 'twitch', 'look', 'shift', 'shake'],
  warthog: ['flick', 'twitch', 'shake', 'look'],
  rhino: ['flick', 'twitch', 'shift', 'look', 'shake'],
};
// how likely each lies down (rather than dozing on its feet) to rest
const LIE = { zebra: 0.3, elephant: 0.25, giraffe: 0.12, warthog: 0.85, rhino: 0.75 };
const NEED_KEYS = ['hunger', 'thirst', 'shade', 'space', 'company'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function makeZoo(seed = 3) {
  return { animals: [], r: rng(seed), nextId: 1, t: 0, rev: -1, hab: new Map(), lowT: {}, dirty: true };
}

// ---------- adding animals ----------
function pickName(zoo, sp, r) {
  const used = new Set(zoo.animals.map((a) => a.name));
  const free = sp.names.filter((n) => !used.has(n));
  if (free.length) return free[(r() * free.length) | 0];
  return sp.names[(r() * sp.names.length) | 0] + ' ' + (2 + ((r() * 8) | 0));
}
export function newAnimal(zoo, o) {
  const r = zoo.r, sp = SPECIES[o.species];
  const a = {
    id: o.id || zoo.nextId++, species: sp.id, name: o.name || pickName(zoo, sp, r), calf: !!o.calf, sex: o.sex || (r() < 0.5 ? 'f' : 'm'),
    age: o.age ?? (o.calf ? sp.ageCalf : sp.ageAdult[0] + ((r() * (sp.ageAdult[1] - sp.ageAdult[0])) | 0)), mum: o.mum || 0, origin: o.origin || 'arrival',
    x: o.x, y: o.y, face: r() < 0.5 ? -1 : 1, state: 'idle', st: 0, dur: 1 + r() * 3,
    target: null, then: null, speed: 0, gait: r(), alert: 0, region: o.region ?? -1,
    hunger: o.hunger ?? 0.75 + r() * 0.25, thirst: o.thirst ?? 0.65 + r() * 0.35, shade: o.shade ?? 0.85 + r() * 0.15,
    space: o.space ?? 1, company: o.company ?? 1, health: o.health ?? 1,
    act: null, actT: 0, nextAct: 1 + r() * 4, blink: r() * 4, seed: (r() * 1e9) | 0,
    spot: null, lie: false, stress: 0, spook: 0, cool: false, partner: 0,
  };
  if (a.id >= zoo.nextId) zoo.nextId = a.id + 1;
  return a;
}

// A group arrives in a habitat: adults (the first one a mother) and calves.
export function arrive(park, zoo, species, region, opts = {}) {
  const sp = SPECIES[species], r = zoo.r;
  const info = habitatInfo(park, region);
  if (!info.tiles.length) return [];
  const [na, nc] = opts.size || sp.arrive;
  const room = MAX_ANIMALS - zoo.animals.length;
  if (room <= 0) return [];
  const anchor = opts.at != null && info.tiles.includes(opts.at) ? opts.at : info.tiles[(r() * info.tiles.length) | 0];
  const ax = anchor % park.w, ay = (anchor / park.w) | 0;
  const near = info.tiles.filter((i) => Math.hypot((i % park.w) - ax, ((i / park.w) | 0) - ay) < 3.5);
  const spots = near.length ? near : info.tiles;
  const made = [];
  for (let k = 0; k < na + nc && made.length < room; k++) {
    const calf = k >= na, i = spots[(r() * spots.length) | 0], c = center(i % park.w, (i / park.w) | 0);
    const a = newAnimal(zoo, { species, calf, sex: k === 0 ? 'f' : calf ? undefined : k % 2 ? 'm' : 'f', x: c.x + (r() - 0.5) * 14, y: c.y + (r() - 0.5) * 14, region, origin: opts.origin });
    zoo.animals.push(a); made.push(a);
  }
  const mum = made.find((a) => !a.calf && a.sex === 'f') || made.find((a) => !a.calf);
  for (const a of made) if (a.calf && mum) a.mum = mum.id;
  zoo.dirty = true;
  return made;
}

// The starting herd: five zebras and a foal.
export function startHerd(park, zoo, region, count = 6) {
  const made = arrive(park, zoo, 'zebra', region, { size: [count - 1, 1], origin: 'founder' });
  made.forEach((a, k) => { if (!a.calf) a.sex = k % 3 === 0 ? 'm' : 'f'; });
  const mum = made.find((a) => !a.calf && a.sex === 'f');
  for (const a of made) if (a.calf) a.mum = mum ? mum.id : 0;
  return made;
}

// Move an animal (and a calf at its heel) to another habitat.
export function moveTo(park, zoo, a, region) {
  const info = habitatInfo(park, region);
  if (!info.tiles.length) return false;
  const r = zoo.r, i = info.tiles[(r() * info.tiles.length) | 0];
  const group = [a, ...zoo.animals.filter((b) => b.calf && b.mum === a.id)];
  const near = info.tiles.filter((j) => Math.hypot((j % park.w) - (i % park.w), ((j / park.w) | 0) - ((i / park.w) | 0)) < 2.5);
  for (const b of group) {
    const j = near[(r() * near.length) | 0], c = center(j % park.w, (j / park.w) | 0);
    b.x = c.x + (r() - 0.5) * 10; b.y = c.y + (r() - 0.5) * 10; b.region = region;
    b.target = null; b.spot = null; b.speed = 0; setState(b, 'alert', 2); b.alert = 3;
  }
  zoo.dirty = true;
  return group;
}

// ---------- the habitats the animals live in ----------
export function sync(park, zoo) {
  if (zoo.rev === park.rev && !zoo.dirty) return;
  const changed = zoo.rev !== park.rev;
  zoo.rev = park.rev; zoo.dirty = false;
  if (changed) for (const a of zoo.animals) {
    // regions are relabelled when the park changes: find each animal's again
    const t = tileOf(a.x, a.y);
    let i = idx(park, t.x, t.y);
    if (!walkable(park, t.x, t.y)) {
      const s = nearestWalkable(park, t.x, t.y);
      if (s) { i = idx(park, s.x, s.y); const c = center(s.x, s.y); a.x = c.x; a.y = c.y; a.target = null; setState(a, 'idle', 1); }
    }
    a.region = park.regions.id[i];
  }
  zoo.hab = new Map();
  for (const a of zoo.animals) {
    let h = zoo.hab.get(a.region);
    if (!h) { h = habitatInfo(park, a.region); h.open = park.regions.open[a.region]; h.count = {}; h.spaceNeed = 0; h.grazers = 0; h.browsers = 0; zoo.hab.set(a.region, h); }
    const sp = SPECIES[a.species];
    h.count[a.species] = (h.count[a.species] || 0) + 1;
    h.spaceNeed += sp.space * (a.calf ? 0.4 : 1);
    if (sp.food.includes('graze')) h.grazers += sp.hunger;
    if (sp.food.includes('browse')) h.browsers += sp.hunger * (sp.food.includes('graze') ? 0.4 : 1);
  }
  for (const h of zoo.hab.values()) {
    h.worn = h.fenceTiles.filter((i) => park.wear[i] >= WEAR.worn).length;
    h.shadeSet = new Set(h.shade.map((s) => s.i));
    h.wallowSet = new Set(h.wallow.map((s) => s.i));
    h.edge = h.tiles.filter((i) => { const x = i % park.w, y = (i / park.w) | 0; return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inMap(park, x + dx, y + dy) && barrier(park, idx(park, x + dx, y + dy))); });
  }
}
function nearestWalkable(park, x, y) {
  for (let r = 1; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (walkable(park, x + dx, y + dy)) return { x: x + dx, y: y + dy };
  return null;
}

// Is a fence round this habitat too weak for the species (or worn)?
export function fenceOk(h, species) {
  if (h.worn) return false;
  const need = SPECIES[species].fence, f = h.fence;
  if (need === 'strong') return !f.standard && !f.tall;
  if (need === 'tall') return !f.standard;
  return true;
}
// Food a habitat's grass gives against what its grazers want, 0..1
export function grassFactor(h, sky) {
  if (!h.grazers) return 1;
  const y = NEEDS.grassYield[sky && sky.wet ? 'wet' : 'dry'] * (1 + (sky ? sky.green : 0) * 0.4);
  return clamp((h.grass * y) / h.grazers, 0.12, 1);
}
const shadeLive = (park, s) => !s.id || s.src === 'shelter' || growth(park.objects.get(s.id), park.time, DAY_SECONDS) >= 0.5;
const browseLive = (park, s) => {
  if (!s.id) return true;
  const o = park.objects.get(s.id);
  if (!o) return false;
  return o.kind === 'browse' ? o.fill > 0.04 : growth(o, park.time, DAY_SECONDS) >= 0.6;
};
export function browseFactor(park, h) {
  if (!h.browsers) return 1;
  const trees = new Set(h.browse.filter((s) => s.src === 'tree' && browseLive(park, s)).map((s) => s.id || `${s.i + s.dx + s.dy * park.w}`)).size;
  return clamp((trees * NEEDS.browseYield) / h.browsers, 0.15, 1);
}

// ---------- moving about ----------
const okAt = (park, a, x, y) => { const t = tileOf(x, y); return walkable(park, t.x, t.y, a.region); };
export function clearLine(park, a, x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 6);
  for (let k = 1; k <= n; k++) { const f = k / n; if (!okAt(park, a, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f)) return false; }
  return true;
}
function spotNear(park, zoo, a, cx, cy, rad, tries = 14) {
  const r = zoo.r;
  for (let k = 0; k < tries; k++) {
    const ang = r() * Math.PI * 2, d = Math.sqrt(r()) * rad;
    const x = cx + Math.cos(ang) * d, y = cy + Math.sin(ang) * d;
    if (okAt(park, a, x, y) && clearLine(park, a, a.x, a.y, x, y)) return { x, y };
  }
  return null;
}
function setState(a, state, dur) { a.state = state; a.st = 0; a.dur = dur; if (state !== 'rest' && state !== 'wallow') a.lie = false; }
function walkTo(a, p, then, run) { a.target = p; a.then = then; setState(a, run ? 'run' : 'walk', 30); }

// Walk to the nearest free spot of a list (drink, shade, browse...), stand
// facing what it serves. `reach` is how far from the tile's centre to stand.
function goToSpot(park, zoo, a, spots, then, reach = 8, filter) {
  const r = zoo.r;
  let list = filter ? spots.filter(filter) : spots;
  if (!list.length) return false;
  list = list.map((s) => ({ s, c: center(s.i % park.w, (s.i / park.w) | 0) }))
    .sort((p, q) => Math.hypot(p.c.x - a.x, p.c.y - a.y) - Math.hypot(q.c.x - a.x, q.c.y - a.y)).slice(0, 12);
  for (let k = 0; k < list.length; k++) {
    const { s, c } = list[(k + ((r() * 3) | 0)) % list.length];
    const p = { x: c.x + s.dx * reach + (r() - 0.5) * 8 * Math.abs(s.dy || (s.dx ? 0 : 1)), y: c.y + s.dy * reach * 0.75 + (r() - 0.5) * 8 * Math.abs(s.dx || (s.dy ? 0 : 1)) };
    if (!okAt(park, a, p.x, p.y)) continue;
    if (zoo.animals.some((b) => b !== a && ((b.target && Math.hypot(b.target.x - p.x, b.target.y - p.y) < 16) || (b.spot && b.state === then && Math.hypot(b.x - p.x, b.y - p.y) < 16)))) continue;
    if (clearLine(park, a, a.x, a.y, p.x, p.y)) { a.spot = s; walkTo(a, p, then); return true; }
  }
  // no straight route: head that way and try again soon
  const { c } = list[0];
  const w = spotNear(park, zoo, a, (a.x + c.x) / 2, (a.y + c.y) / 2, 2 * TILE);
  if (w) { a.spot = null; walkTo(a, w, 'idle'); return true; }
  return false;
}

function kin(zoo, a) { return zoo.animals.filter((b) => b.species === a.species && b.region === a.region); }
function centreOf(list) { let x = 0, y = 0; for (const b of list) { x += b.x; y += b.y; } return { x: x / list.length, y: y / list.length }; }

function rest(park, zoo, a, long) {
  const r = zoo.r;
  a.lie = r() < LIE[a.species] * (long ? 1.6 : 1) || a.health < NEEDS.veryIll;
  setState(a, 'rest', (long ? 14 : 6) + r() * 10);
}

function choose(park, zoo, a, sky) {
  const r = zoo.r, sp = SPECIES[a.species], h = zoo.hab.get(a.region);
  a.spot = null;
  if (!h) { setState(a, 'idle', 2); return; }
  const heat = sky ? sky.heat : 0.5, night = sky ? sky.night : 0;
  // very ill: lie down, in shade if there is any
  if (a.health < NEEDS.veryIll) {
    if (!h.shadeSet.has(cell(park, a)) && r() < 0.5 && goToSpot(park, zoo, a, h.shade, 'rest', 6, (s) => shadeLive(park, s))) return;
    a.lie = true; setState(a, 'rest', 12 + r() * 8); return;
  }
  // calves stay at heel, and nurse while mum eats, drinks or rests; a
  // thirsty or hungry calf, or one that has lost sight of her, sees to itself
  if (a.calf) {
    const m = zoo.animals.find((b) => b.id === a.mum && b.region === a.region);
    const needy = a.thirst < NEEDS.thirsty * 0.8 || a.hunger < NEEDS.hungry * 0.6;
    if (m && !needy) {
      const ahead = a.species === 'rhino' ? 1 : -1; // a rhino calf walks in front of its mother
      const side = a.id % 2 ? 1 : -1;
      const p = { x: m.x + m.face * ahead * (a.species === 'elephant' ? 6 : 14) + side * 3, y: m.y + (a.species === 'elephant' ? 3 : 7) };
      const d = Math.hypot(p.x - a.x, p.y - a.y);
      if (d > 20 && okAt(park, a, p.x, p.y) && clearLine(park, a, a.x, a.y, p.x, p.y)) { walkTo(a, p, 'idle', d > 70 || m.state === 'run'); return; }
      if (d > 20) { const s = spotNear(park, zoo, a, m.x, m.y, 30); if (s) { walkTo(a, s, 'idle', d > 70); return; } }
      if (d <= 20 && (m.state === 'rest' || m.state === 'wallow')) { a.lie = m.lie || r() < 0.6; setState(a, m.state === 'wallow' && h.wallowSet.has(cell(park, a)) ? 'wallow' : 'rest', 4 + r() * 5); return; }
      if (d <= 20 && (m.state === 'graze' || m.state === 'drink' || m.state === 'browse')) { setState(a, sp.food.includes('graze') && r() < 0.5 ? 'graze' : 'nurse', 3 + r() * 4); return; }
      if (r() < 0.25) { const s = spotNear(park, zoo, a, m.x, m.y, 46); if (s) { walkTo(a, s, 'idle', r() < 0.5); return; } } // a little frolic
      if (d <= 20) { setState(a, 'idle', 1.5 + r() * 2.5); return; }
    }
  }
  // thirst first
  if (a.thirst < NEEDS.thirsty && h.drink.length && goToSpot(park, zoo, a, h.drink, 'drink', a.species === 'giraffe' ? 10 : 8)) return;
  // then heat: wallow, pool, shade
  if (a.shade < NEEDS.hot && heat > 0.25) {
    for (const how of sp.cool) {
      if (how === 'wallow' && h.wallow.length && goToSpot(park, zoo, a, h.wallow, 'wallow', 0)) return;
      if (how === 'pool' && h.pool.length && goToSpot(park, zoo, a, h.pool, 'spray', 9)) return;
      if (how === 'shade' && h.shade.length && goToSpot(park, zoo, a, h.shade, 'rest', 4, (s) => shadeLive(park, s))) return;
    }
  }
  // then food
  if (a.hunger < NEEDS.hungry || (a.hunger < 0.85 && r() < 0.45)) {
    if (eat(park, zoo, a, sky, h)) return;
  }
  // stressed: pace the fence, ears back
  if (a.stress > 0.5 && h.edge.length && r() < 0.6) {
    const e = h.edge.map((i) => center(i % park.w, (i / park.w) | 0)).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y)).slice(0, 8);
    const p = e[(r() * e.length) | 0];
    if (p && clearLine(park, a, a.x, a.y, p.x, p.y)) { walkTo(a, p, 'pace'); return; }
  }
  // night: most lie down near the others
  const group = kin(zoo, a), c = centreOf(group);
  const herdR = (a.stress > 0.5 ? 2.5 : 4.5) * TILE * (a.species === 'elephant' ? 1.3 : 1);
  if (night > 0.6 && r() < 0.75) {
    if (Math.hypot(c.x - a.x, c.y - a.y) > herdR * 0.7) { const s = spotNear(park, zoo, a, c.x, c.y, herdR * 0.5); if (s) { walkTo(a, s, 'rest'); return; } }
    rest(park, zoo, a, true); return;
  }
  // keep with the group
  if (Math.hypot(c.x - a.x, c.y - a.y) > herdR) { const s = spotNear(park, zoo, a, c.x, c.y, 2 * TILE); if (s) { walkTo(a, s, sp.food.includes('graze') && a.hunger < 0.8 ? 'graze' : 'idle'); return; } }
  const roll = r();
  // each species' own pastimes
  if (roll < 0.14 && social(park, zoo, a, h)) return;
  if (roll < 0.4 && eat(park, zoo, a, sky, h)) return;
  if (roll < 0.62) { const s = spotNear(park, zoo, a, c.x, c.y, herdR); if (s) { walkTo(a, s, 'idle'); return; } }
  if (roll < 0.7 && heat > 0.5 && h.shade.length && goToSpot(park, zoo, a, h.shade, 'rest', 4, (s) => shadeLive(park, s))) return;
  setState(a, 'idle', 2.5 + r() * 5);
}
const cell = (park, a) => { const t = tileOf(a.x, a.y); return idx(park, t.x, t.y); };

function eat(park, zoo, a, sky, h) {
  const r = zoo.r, sp = SPECIES[a.species];
  const opts = [];
  if (sp.food.includes('graze') && grassFactor(h, sky) > 0.3) opts.push('graze');
  if (sp.food.includes('browse') && h.browse.some((s) => browseLive(park, s))) opts.push('browse');
  if (sp.food.includes('feeder') && h.feeder.some((s) => park.objects.get(s.id)?.fill > 0.04)) opts.push('feeder');
  if (sp.food.includes('dig')) opts.push('dig');
  if (!opts.length) { if (sp.food.includes('graze')) { setState(a, 'graze', 4 + r() * 4); return true; } return false; }
  // prefer the first that the table lists, with some variety
  let pick = opts[0];
  if (opts.length > 1 && r() < 0.4) pick = opts[1 + ((r() * (opts.length - 1)) | 0)];
  // a hungry grazer in a bare habitat goes to the feeder first
  if (opts.includes('feeder') && a.hunger < NEEDS.hungry && grassFactor(h, sky) < 0.6) pick = 'feeder';
  if (pick === 'graze') {
    if (r() < 0.55) { setState(a, 'graze', 6 + r() * 10); return true; }
    const c = centreOf(kin(zoo, a)), s = spotNear(park, zoo, a, c.x, c.y, 4 * TILE);
    if (s) { walkTo(a, s, 'graze'); return true; }
    setState(a, 'graze', 6 + r() * 8); return true;
  }
  if (pick === 'browse') return goToSpot(park, zoo, a, h.browse, 'browse', a.species === 'giraffe' ? 12 : 9, (s) => browseLive(park, s));
  if (pick === 'feeder') return goToSpot(park, zoo, a, h.feeder, 'feed', 9, (s) => park.objects.get(s.id)?.fill > 0.04);
  if (pick === 'dig') { const s = spotNear(park, zoo, a, a.x, a.y, 2 * TILE); if (s) walkTo(a, s, 'dig'); else setState(a, 'dig', 5 + r() * 5); return true; }
  return false;
}

function social(park, zoo, a, h) {
  const r = zoo.r, sp = SPECIES[a.species];
  if (a.calf || a.stress > 0.5) return false;
  if (sp.social === 'groom' || sp.social === 'neck') {
    // stand beside a friend: zebras groom withers, giraffes swing necks
    const b = zoo.animals.find((o) => o !== a && o.species === a.species && o.region === a.region && !o.calf && (o.state === 'idle' || o.state === 'graze') && Math.hypot(o.x - a.x, o.y - a.y) < 90);
    if (b) {
      const p = sp.social === 'groom' ? { x: b.x - b.face * 14, y: b.y + 3 } : { x: b.x + (r() < 0.5 ? -1 : 1) * 4, y: b.y + 9 };
      if (okAt(park, a, p.x, p.y) && clearLine(park, a, a.x, a.y, p.x, p.y)) {
        a.partner = b.id; walkTo(a, p, sp.social === 'groom' ? 'groom' : 'neck');
        if (sp.social === 'neck') { b.partner = a.id; b.target = null; b.face = a.x < b.x ? -1 : 1; setState(b, 'neck', ACT_LEN.neck); }
        return true;
      }
    }
    return false;
  }
  if (sp.social === 'dust') { setState(a, 'dust', ACT_LEN.dust); return true; }       // elephants throw dust over their backs
  if (sp.social === 'kneel') { setState(a, 'graze', 5 + r() * 6); return true; }      // warthogs graze on their knees
  if (sp.social === 'rub') return h.rub.length ? goToSpot(park, zoo, a, h.rub, 'rub', 9) : false; // rhinos rub their horns on rocks
  return false;
}

// Make the animals near (x, y) bolt away: those close first, the rest a beat
// later. Returns false, or the species of one that bolted.
export function startle(park, zoo, x, y, rad = 4 * TILE) {
  sync(park, zoo);
  let any = false;
  for (const a of zoo.animals) {
    const d = Math.hypot(a.x - x, a.y - y);
    if (d > rad * 2.2 || a.health < NEEDS.veryIll) continue;
    any = any || a.species; // the first one's species, for its call
    a.spook = d < rad ? 0.01 : 0.25 + (d / rad) * 0.2;
    a.from = { x, y };
  }
  return any;
}
// The first rain of the wet season: everyone kicks up their heels, running
// a little way in a direction of their own, a beat apart.
export function frolic(park, zoo) {
  sync(park, zoo);
  const r = zoo.r;
  let n = 0;
  for (const a of zoo.animals) {
    if (a.health < NEEDS.sick || a.state === 'rest' && a.lie && a.health < 0.6) continue;
    const ang = r() * Math.PI * 2;
    a.from = { x: a.x - Math.cos(ang) * TILE, y: a.y - Math.sin(ang) * TILE };
    a.spook = 0.05 + r() * 1.5; n++;
  }
  return n;
}
function bolt(park, zoo, a) {
  const r = zoo.r;
  const dx = a.x - a.from.x, dy = a.y - a.from.y;
  a.lie = false;
  for (let k = 0; k < 12; k++) {
    const ang = Math.atan2(dy, dx) + (r() - 0.5) * (0.6 + k * 0.25);
    const dist = (3.5 + r() * 3) * TILE * (1 - k * 0.05) * (a.species === 'warthog' ? 0.7 : 1);
    const p = { x: a.x + Math.cos(ang) * dist, y: a.y + Math.sin(ang) * dist };
    if (okAt(park, a, p.x, p.y) && clearLine(park, a, a.x, a.y, p.x, p.y)) { a.alert = 6; walkTo(a, p, 'alert', true); return; }
  }
  a.alert = 6; setState(a, 'alert', 3);
}

// ---------- the step ----------
// sky: from sky.js (heat, night, rain, wet, green); park.time should be set.
export function stepZoo(park, zoo, dt, sky) {
  sync(park, zoo);
  zoo.t += dt;
  const r = zoo.r, d = dt / DAY_SECONDS;
  const heat = sky ? sky.heat : 0.5, night = sky ? sky.night : 0, rain = sky ? sky.rain : 0;
  const factors = new Map();
  for (const [reg, h] of zoo.hab) factors.set(reg, { grass: grassFactor(h, sky), browse: browseFactor(park, h) });
  for (const a of zoo.animals) {
    const sp = SPECIES[a.species], h = zoo.hab.get(a.region), f = factors.get(a.region) || { grass: 1, browse: 1 };
    a.st += dt; a.blink -= dt; a.alert = Math.max(0, a.alert - dt);
    if (a.blink < -0.14) a.blink = (a.state === 'rest' ? 0.8 : 1.5) + r() * 4;
    // ---- needs ----
    const moving = a.state === 'run' ? 2 : 1;
    a.hunger -= sp.hunger * d * (a.calf ? 0.7 : 1);
    a.thirst -= sp.thirst * d * (1 + heat * 0.4) * moving * (a.calf ? 0.7 : 1);
    // cool in shade (planted trees once half grown), in mud, spraying, or near a cooling mother
    const here = h ? cell(park, a) : -1;
    let cool = !!h && h.shadeSet.has(here) && h.shade.some((s) => s.i === here && shadeLive(park, s));
    if (a.state === 'wallow' || a.state === 'spray') cool = true;
    if (a.calf) { const m = zoo.animals.find((b) => b.id === a.mum); if (m && m.cool && Math.hypot(m.x - a.x, m.y - a.y) < 40) cool = true; }
    a.cool = cool;
    if (cool) a.shade += NEEDS.coolGain * dt * (a.state === 'rest' || a.state === 'wallow' || a.state === 'spray' ? 1 : 0.5);
    else a.shade -= sp.heat * heat * d * moving;
    if (heat < 0.15) a.shade += NEEDS.nightCool * dt;
    a.shade += rain * 0.02 * dt;
    // space and company drift towards what the habitat gives
    if (h) {
      const ratio = h.tiles.length / Math.max(1, h.spaceNeed);
      let sT = ratio >= 1 ? 1 : ratio >= 0.5 ? 0.3 + 0.7 * (ratio - 0.5) / 0.5 : 0.3 * ratio / 0.5;
      if (!fenceOk(h, a.species)) sT = Math.min(sT, 0.35); // a weak fence feels unsafe
      if (h.open) sT = Math.min(sT, 0.3);
      const n = h.count[a.species] || 1, [lo, hi] = sp.company;
      let cT = n >= lo ? (n > hi ? 0.65 : 1) : 0.2 + 0.8 * (n - 1) / Math.max(1, lo - 1);
      if (a.calf && zoo.animals.some((b) => b.id === a.mum && b.region === a.region)) cT = Math.max(cT, 0.85);
      a.space += clamp(sT - a.space, -NEEDS.settle * d, NEEDS.settle * d * 3);
      a.company += clamp(cT - a.company, -NEEDS.settle * d, NEEDS.settle * d * 3);
      a.stress = Math.max(0, Math.max(0.45 - a.space, 0.45 - a.company) / 0.45 * 1.2 + (fenceOk(h, a.species) ? 0 : 0.6));
    }
    // ---- eating and drinking ----
    const eatG = sp.eat * dt;
    if (a.state === 'graze') a.hunger += eatG * f.grass;
    else if (a.state === 'dig') a.hunger += eatG * 0.7;
    else if (a.state === 'nurse') { a.hunger += eatG * 1.2; a.thirst += sp.drink * dt * 0.25; }
    else if ((a.state === 'browse' || a.state === 'feed') && a.spot) {
      const o = a.spot.id ? park.objects.get(a.spot.id) : null;
      if (o && (o.kind === 'hay' || o.kind === 'browse')) {
        if (o.fill > 0) { a.hunger += eatG * 1.3; o.fill = Math.max(0, o.fill - NEEDS.feederMeal * dt); } else setState(a, 'idle', 1);
      } else a.hunger += eatG * f.browse;
    }
    if (a.state === 'drink') a.thirst += sp.drink * dt;
    if (a.state === 'spray') a.thirst += sp.drink * dt * 0.3;
    for (const k of NEED_KEYS) a[k] = clamp(a[k], 0, 1);
    // ---- health ----
    const v = NEED_KEYS.map((k) => a[k]).sort((p, q) => p - q);
    if (v[0] < NEEDS.low) a.health -= NEEDS.healthLoss * d * (NEEDS.low - v[0]) / NEEDS.low;
    else if ((v[0] + v[1]) / 2 > NEEDS.well) a.health += NEEDS.healthGain * d * (a.cool && a.state === 'rest' ? 1.5 : 1);
    a.health = clamp(a.health, NEEDS.floor, 1);
    // ---- standing on something just built: step off ----
    if (!okAt(park, a, a.x, a.y)) {
      const s = spotNear(park, zoo, { x: a.x, y: a.y, region: a.region }, a.x, a.y, TILE * 1.5, 30);
      if (s) { a.x = s.x; a.y = s.y; } else if (h && h.tiles.length) { const c = center(h.tiles[0] % park.w, (h.tiles[0] / park.w) | 0); a.x = c.x; a.y = c.y; }
      a.target = null; setState(a, 'idle', 1);
    }
    if (a.spook > 0) { a.spook -= dt; if (a.spook <= 0) { a.spook = 0; a.act = null; bolt(park, zoo, a); } }
    // ---- movement ----
    let want = 0;
    const sick = a.health < NEEDS.sick ? 0.55 + a.health : 1;
    if ((a.state === 'walk' || a.state === 'run') && a.target) {
      const dx = a.target.x - a.x, dy = a.target.y - a.y, dd = Math.hypot(dx, dy);
      want = a.state === 'run' ? (a.calf ? sp.calfRun : sp.run) * (dd < 40 ? 0.45 + dd / 72 : 1) * Math.max(0.6, sick) : sp.walk * (a.calf ? 1.15 : 1) * sick * (a.then === 'pace' ? 1.25 : 1);
      if (a.calf && a.state === 'walk') { const m = zoo.animals.find((b) => b.id === a.mum); if (m && m.speed > sp.walk * 1.5) a.state = 'run'; }
      if (dd < 5 || a.st > 25) {
        a.target = null;
        const then = a.then || 'idle';
        const faceSpot = () => { if (a.spot && a.spot.dx) a.face = a.spot.dx; };
        if (then === 'drink') { faceSpot(); setState(a, 'drink', 99); }
        else if (then === 'browse' || then === 'feed') { faceSpot(); setState(a, then, 8 + r() * 8); }
        else if (then === 'spray') { faceSpot(); setState(a, 'spray', 7 + r() * 5); }
        else if (then === 'wallow') { a.lie = true; setState(a, 'wallow', 10 + r() * 10); a.lie = true; }
        else if (then === 'rest') rest(park, zoo, a, night > 0.6);
        else if (then === 'rub') { faceSpot(); setState(a, 'rub', ACT_LEN.rub); }
        else if (then === 'graze') setState(a, 'graze', 6 + r() * 10);
        else if (then === 'dig') setState(a, 'dig', 5 + r() * 6);
        else if (then === 'groom') setState(a, 'groom', ACT_LEN.groom);
        else if (then === 'neck') { const b = zoo.animals.find((o) => o.id === a.partner); if (b) a.face = b.x > a.x ? 1 : -1; setState(a, 'neck', ACT_LEN.neck); }
        else if (then === 'alert') setState(a, 'alert', 2.5 + r() * 2);
        else if (then === 'pace') { setState(a, 'idle', 0.6 + r()); a.face = -a.face; }
        else setState(a, 'idle', 1.5 + r() * 4);
      } else if (Math.abs(dx) > 2) a.face = dx > 0 ? 1 : -1;
    }
    const acc = a.state === 'run' ? 140 : 50;
    a.speed += Math.max(-acc * dt, Math.min(acc * dt, want - a.speed));
    if (a.speed > 0.1 && a.target) {
      const dx = a.target.x - a.x, dy = a.target.y - a.y, dd = Math.hypot(dx, dy) || 1;
      const step = Math.min(dd, a.speed * dt);
      const nx = a.x + (dx / dd) * step, ny = a.y + (dy / dd) * step;
      if (okAt(park, a, nx, ny)) { a.x = nx; a.y = ny; } else { a.target = null; setState(a, 'idle', 1); }
    } else if (!a.target && a.speed > 0.1) {
      a.x += a.face * a.speed * dt * 0.5; if (!okAt(park, a, a.x, a.y)) a.x -= a.face * a.speed * dt * 0.5;
    }
    const stride = (a.speed > sp.walk * 1.6 ? sp.runStride : sp.stride) * (a.calf ? 0.72 : 1);
    a.gait = (a.gait + (a.speed * dt) / stride) % 1;
    if ((a.state === 'graze' || a.state === 'dig') && a.st > 1.5 && r() < dt * 0.25) a.speed = 6; // a step forward while grazing
    if ((a.state === 'graze' || a.state === 'dig') && a.speed > 0 && !a.target) a.speed = Math.max(0, a.speed - dt * 8);
    if (a.state === 'drink' && a.thirst >= 0.99) setState(a, 'idle', 1 + r() * 2);
    if ((a.state === 'rest' || a.state === 'wallow') && a.shade > 0.98 && heat > 0.3 && a.st > 4 && night < 0.5 && a.health > NEEDS.veryIll) a.dur = Math.min(a.dur, a.st + 1);
    // ---- idle one-shots ----
    if (a.act) { a.actT += dt; if (a.actT > ACT_LEN[a.act]) a.act = null; }
    a.nextAct -= dt;
    if (!a.act && a.nextAct <= 0 && ['idle', 'graze', 'alert', 'rest', 'browse', 'feed'].includes(a.state) && !(a.state === 'rest' && a.lie && r() < 0.6)) {
      const list = a.state === 'graze' ? ['flick', 'twitch', 'flick'] : IDLES[a.species];
      a.act = heat > 0.6 && a.species === 'elephant' ? 'flap' : list[(r() * list.length) | 0];
      a.actT = 0; a.nextAct = 2 + r() * 5;
    }
    if (a.state !== 'walk' && a.state !== 'run' && a.st > a.dur) choose(park, zoo, a, sky);
  }
  wearFences(park, zoo, dt);
  // keep a little space between bodies
  const as = zoo.animals;
  for (let i = 0; i < as.length; i++) for (let j = i + 1; j < as.length; j++) {
    const a = as[i], b = as[j];
    if (a.region !== b.region || a.state === 'groom' || b.state === 'groom' || a.state === 'neck' || b.state === 'neck') continue;
    if ((a.calf && b.id === a.mum) || (b.calf && a.id === b.mum)) continue;
    const dx = b.x - a.x, dy = (b.y - a.y) * 2.2, dd = Math.hypot(dx, dy);
    const min = (SPECIES[a.species].box.w * (a.calf ? 0.6 : 1) + SPECIES[b.species].box.w * (b.calf ? 0.6 : 1)) * 0.22;
    if (dd < min && dd > 0.01) {
      const push = ((min - dd) / dd) * 0.25;
      const ax = a.x - dx * push, ay = a.y - (dy / 2.2) * push, bx = b.x + dx * push, by = b.y + (dy / 2.2) * push;
      if (okAt(park, a, ax, ay)) { a.x = ax; a.y = ay; }
      if (okAt(park, b, bx, by)) { b.x = bx; b.y = by; }
    }
  }
}

// Fences round lived-in habitats wear down: faster with elephants or rhinos
// leaning on them, or stressed animals pacing. A worn fence feels unsafe
// (fenceOk fails) until a ranger mends it, or you do from its card.
function wearFences(park, zoo, dt) {
  const d = dt / DAY_SECONDS;
  for (const h of zoo.hab.values()) {
    if (h.open || !h.fenceTiles.length) continue;
    const as = zoo.animals.filter((a) => a.region === h.region);
    if (!as.length) continue;
    const heavy = as.some((a) => !a.calf && (a.species === 'elephant' || a.species === 'rhino'));
    const stress = as.reduce((s, a) => s + Math.min(1, a.stress), 0) / as.length;
    const rate = (WEAR.base + (heavy ? WEAR.heavy : 0) + WEAR.stress * stress) * d;
    let worn = 0;
    for (const i of h.fenceTiles) {
      const k = 0.5 + ((Math.imul(i, 2654435761) >>> 0) % 1000) / 1000; // some stretches wear first
      park.wear[i] = Math.min(1, park.wear[i] + rate * k);
      if (park.wear[i] >= WEAR.worn) worn++;
    }
    h.worn = worn;
  }
}
// Mend the fence at tile i and the worn stretch joined to it; returns tiles mended.
export function mend(park, i, min = 0.2) {
  const q = [i], seen = new Set(q);
  let n = 0;
  while (q.length) {
    const j = q.pop(), x = j % park.w, y = (j / park.w) | 0;
    if (park.wear[j] > 0) { park.wear[j] = 0; n++; }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const k = idx(park, x + dx, y + dy);
      if (!inMap(park, x + dx, y + dy) || seen.has(k)) continue;
      seen.add(k);
      if (park.wear[k] >= min && barrier(park, k) && park.terrain[k] !== 3) q.push(k);
    }
  }
  return n;
}

// ---------- reading the animals ----------
export const moodScore = (a) => { const v = NEED_KEYS.map((k) => a[k]).sort((p, q) => p - q); return Math.min((v[0] + v[1]) / 2, a.health); };
const WORD = { hunger: 'Hungry', thirst: 'Thirsty', shade: 'Too hot', space: 'Cramped', company: 'Lonely' };
export function mood(a) {
  if (a.alert > 0 || a.state === 'run') return { word: 'Startled', tone: 'bad' };
  if (a.health < NEEDS.veryIll) return { word: 'Very ill', tone: 'bad' };
  if (a.health < NEEDS.sick) return { word: 'Unwell', tone: 'bad' };
  let worst = null;
  for (const k of NEED_KEYS) if (a[k] < 0.35 && (!worst || a[k] < a[worst])) worst = k;
  if (worst) return { word: WORD[worst], tone: 'warn' };
  if (a.stress > 0.5) return { word: 'Stressed', tone: 'warn' };
  return moodScore(a) > 0.8 ? { word: 'Happy', tone: 'good' } : { word: 'Content', tone: 'good' };
}

// What would help this animal, in a line for its card.
export function advice(park, zoo, a, sky) {
  const h = zoo.hab.get(a.region), sp = SPECIES[a.species];
  if (!h) return '';
  if (h.open) return 'This ground is open: close the fence ring.';
  if (h.worn) return 'A fence here is worn: a ranger mends it, or tap the fence to repair it.';
  if (!fenceOk(h, a.species)) return `${cap(sp.plural)} need ${sp.fence === 'strong' ? 'strong' : 'tall'} fence all round.`;
  if (!h.drink.length) return 'No water here: build a trough or pool.';
  if (sp.food.includes('browse') && !sp.food.includes('graze') && !h.browse.some((s) => browseLive(park, s))) return 'Nothing to browse: plant trees or a browse feeder.';
  if (a.hunger < 0.4 && sp.food.includes('graze') && grassFactor(h, sky) < 0.6 && !h.feeder.some((s) => park.objects.get(s.id)?.fill > 0.04)) return 'The grass is grazed thin: add a hay feeder.';
  if (h.feeder.length && h.feeder.every((s) => (park.objects.get(s.id)?.fill ?? 1) < 0.1)) return 'The feeder is empty: tap it to refill.';
  if (a.shade < 0.4) return sp.cool.includes('wallow') ? 'Too hot: a mud wallow or shade would help.' : sp.cool.includes('pool') ? 'Too hot: a pool or more shade would help.' : 'Too hot: plant shade trees or build a shelter.';
  if (a.space < 0.45) return `Too crowded: ${cap(sp.plural)} need about ${sp.space} tiles each.`;
  if (a.company < 0.45) return `Lonely: ${sp.plural} want ${sp.company[0]} or more together.`;
  if (a.health < NEEDS.sick) return 'Recovering: keep every need met and it will mend.';
  return '';
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// Problems that have lasted long enough to pin on the map. Call it a few
// times a second; it keeps its own timers.
export function problems(park, zoo, dt, sky) {
  sync(park, zoo);
  const out = [], seen = new Set();
  const PIN = {
    thirst: { col: 'water', label: 'thirsty', glyph: 'drop' }, hunger: { col: 'food', label: 'hungry', glyph: 'leaf' },
    shade: { col: 'heat', label: 'too hot', glyph: 'sun' }, space: { col: 'social', label: 'cramped', glyph: 'squeeze' },
    company: { col: 'social', label: 'lonely', glyph: 'heart' }, health: { col: 'bad', label: 'unwell', glyph: 'cross' },
  };
  for (const [reg, h] of zoo.hab) {
    for (const species of Object.keys(h.count)) {
      const group = zoo.animals.filter((a) => a.region === reg && a.species === species);
      const sp = SPECIES[species], name = group.length > 1 ? cap(sp.plural) : group[0].name;
      const raise = (key, bad, pin) => {
        const id = `${reg}:${species}:${key}`;
        zoo.lowT[id] = bad ? (zoo.lowT[id] || 0) + dt : 0;
        seen.add(id);
        if (zoo.lowT[id] >= NEEDS.pinAfter) out.push({ id, a: pin.a, col: pin.col, glyph: pin.glyph, label: pin.label, key });
      };
      const worstOf = (k) => group.reduce((m, a) => (a[k] < m[k] ? a : m), group[0]);
      const avg = (k) => group.reduce((s, a) => s + a[k], 0) / group.length;
      raise('nowater', !h.drink.length, { a: group[0], col: 'bad', glyph: 'drop', label: 'No water!' });
      raise('fence', !fenceOk(h, species), h.worn ? { a: group[0], col: 'bad', glyph: 'fence', label: 'Fence worn' } : { a: group[0], col: 'story', glyph: 'fence', label: `${sp.fence === 'tall' ? 'Tall' : 'Strong'} fence needed` });
      const health = worstOf('health');
      raise('health', health.health < NEEDS.sick, { a: health, ...PIN.health, label: `${health.name} unwell` });
      for (const k of ['thirst', 'hunger', 'shade', 'space', 'company']) {
        const thr = k === 'thirst' ? 0.35 : k === 'hunger' ? 0.33 : 0.32;
        raise(k, avg(k) < thr, { a: worstOf(k), ...PIN[k], label: `${name} ${PIN[k].label}` });
      }
    }
    for (const s of h.feeder) {
      const o = park.objects.get(s.id), id = `feeder:${s.id}`;
      if (seen.has(id) || !o) continue;
      seen.add(id);
      if (o.fill < 0.08) out.push({ id, obj: o, col: 'food', glyph: 'leaf', label: 'Feeder empty', key: 'feeder' });
    }
  }
  for (const k of Object.keys(zoo.lowT)) if (!seen.has(k)) delete zoo.lowT[k];
  // the worst first, and only one pin per habitat and species for needs
  const order = ['nowater', 'fence', 'health', 'thirst', 'hunger', 'shade', 'feeder', 'company', 'space'];
  out.sort((p, q) => order.indexOf(p.key) - order.indexOf(q.key));
  const one = new Set(), res = [];
  for (const p of out) { const g = p.a ? `${p.a.region}:${p.a.species}` : p.id; if (one.has(g)) continue; one.add(g); res.push(p); }
  return res;
}

// ---------- saving ----------
export function zooToSave(zoo) {
  const n = (v) => +v.toFixed(3);
  return zoo.animals.map((a) => ({ id: a.id, species: a.species, name: a.name, calf: a.calf, sex: a.sex, age: a.age, mum: a.mum, origin: a.origin, x: Math.round(a.x), y: Math.round(a.y), hunger: n(a.hunger), thirst: n(a.thirst), shade: n(a.shade), space: n(a.space), company: n(a.company), health: n(a.health) }));
}
export function zooFromSave(list, seed = 3) {
  const zoo = makeZoo(seed);
  for (const o of list) {
    if (!SPECIES[o.species]) continue;
    const a = newAnimal(zoo, o);
    a.id = o.id; a.mum = o.mum || 0;
    zoo.nextId = Math.max(zoo.nextId, a.id + 1);
    zoo.animals.push(a);
  }
  zoo.rev = -1;
  return zoo;
}

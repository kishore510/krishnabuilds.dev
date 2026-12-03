// Staff: keepers fill feeders and keep lonely or stressed animals company,
// vets treat animals that are unwell, rangers mend worn fences, guides walk
// the trails with visitors. They walk the trails to the trail tile nearest
// their job, then step off it (through the keepers' gate) to do the work.
// Pure: no DOM.
import { TILE, STAFF, STAFF_NAMES, MAX_STAFF, FEEDER, NEEDS, WEAR, isFenceCode } from './data.js';
import { rng, START } from './grid.js';
import { mend, sync } from './animals.js';
import { trailNet, field, neighbours, downhill, stepWalk, tileCentre, nearestTrail, tileAt } from './trails.js';
import { book } from './economy.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const SPEED = { keeper: 30, vet: 32, ranger: 30, guide: 19 };

export function makeCrew(seed = 9) { return { list: [], r: rng(seed), nextId: 1, events: [] }; }
const emit = (crew, e) => { crew.events.push(e); if (crew.events.length > 100) crew.events.shift(); };

export function hire(crew, park, kind, name) {
  if (!STAFF[kind] || crew.list.length >= MAX_STAFF) return null;
  const r = crew.r, net = trailNet(park);
  const used = new Set(crew.list.map((p) => p.name));
  const free = STAFF_NAMES.filter((n) => !used.has(n));
  const start = startTile(park, net);
  const c = start >= 0 ? tileCentre(net, start) : { x: (START.gate.x + 0.5) * TILE, y: (START.gate.y + 0.5) * TILE };
  const p = {
    id: crew.nextId++, kind, name: name || free[(r() * free.length) | 0] || STAFF_NAMES[0], x: c.x, y: c.y, ti: start, tn: -1, prev: -1,
    lane: (r() - 0.5) * 10, face: 1, speed: 0, gait: r(), state: 'walk', st: 0, dur: 0, job: null, scanT: r(), goal: null, thought: null,
    look: { skin: ['#e0ac7e', '#c68a5c', '#a46a42', '#7a4a2a', '#5a3620'][(r() * 5) | 0], hair: '#2a1a14' }, done: 0,
  };
  crew.list.push(p);
  return p;
}
export function fire(crew, kind) {
  for (let k = crew.list.length - 1; k >= 0; k--) if (crew.list[k].kind === kind) { const [p] = crew.list.splice(k, 1); return p; }
  return null;
}
function startTile(park, net) {
  for (const id of net.byKind.lodge || []) { const a = net.access.get(id); if (a) return a.tile; }
  return net.gate;
}

// ---------- finding work ----------
const claimed = (crew, key) => crew.list.some((p) => p.job && p.job.key === key);
function findJob(park, zoo, crew, p) {
  const near = (x, y) => Math.hypot(x - p.x, y - p.y);
  let best = null;
  const offer = (job) => { const d = near(job.x, job.y) / (job.pri || 1); if (!claimed(crew, job.key) && (!best || d < best.d)) best = { ...job, d }; };
  if (p.kind === 'keeper') {
    for (const o of park.objects.values()) if ((o.kind === 'hay' || o.kind === 'browse') && o.fill < 0.5 && inHabitat(park, zoo, o.x, o.y)) {
      offer({ type: 'refill', key: `o${o.id}`, id: o.id, x: (o.x + 0.5) * TILE, y: (o.y + 1.15) * TILE, pri: o.fill < 0.15 ? 3 : 1.5 });
    }
    if (!best) {
      sync(park, zoo);
      for (const [reg, h] of zoo.hab) {
        if (h.open) continue;
        const as = zoo.animals.filter((a) => a.region === reg);
        const lonely = as.filter((a) => a.company < 0.55 || a.stress > 0.5);
        if (!lonely.length) continue;
        const a = lonely[0];
        offer({ type: 'visit', key: `h${reg}`, region: reg, aid: a.id, x: a.x, y: a.y + 10 });
      }
    }
  } else if (p.kind === 'vet') {
    for (const a of zoo.animals) if (a.health < NEEDS.sick) offer({ type: 'treat', key: `a${a.id}`, aid: a.id, x: a.x, y: a.y + 8, pri: a.health < NEEDS.veryIll ? 3 : 1 });
  } else if (p.kind === 'ranger') {
    for (let i = 0; i < park.wear.length; i++) if (park.wear[i] >= WEAR.fix && isFenceCode(park.build[i])) {
      offer({ type: 'mend', key: `f${i}`, tile: i, x: (i % park.w + 0.5) * TILE, y: ((i / park.w | 0) + 1.05) * TILE, pri: park.wear[i] >= WEAR.worn ? 3 : 1 });
    }
  }
  if (!best) return null;
  const net = trailNet(park);
  best.via = nearestTrail(net, best.x, best.y);
  return best;
}
function inHabitat(park, zoo, x, y) {
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
    const tx = x + dx, ty = y + dy;
    if (tx < 0 || ty < 0 || tx >= park.w || ty >= park.h) continue;
    const reg = park.regions.id[ty * park.w + tx];
    if (reg >= 0 && !park.regions.open[reg] && zoo.animals.some((a) => a.region === reg)) return true;
  }
  return false;
}
function jobValid(park, zoo, job) {
  if (job.type === 'refill') { const o = park.objects.get(job.id); return !!o && o.fill < 0.95; }
  if (job.type === 'treat' || job.type === 'visit') return zoo.animals.some((a) => a.id === job.aid);
  if (job.type === 'mend') return park.wear[job.tile] > 0.05 && isFenceCode(park.build[job.tile]);
  return true;
}
function jobPoint(zoo, job) {
  if (job.type === 'treat' || job.type === 'visit') { const a = zoo.animals.find((b) => b.id === job.aid); if (a) return { x: a.x - 12, y: a.y + 8 }; }
  return { x: job.x, y: job.y };
}

// ---------- the step ----------
export function stepCrew(park, zoo, crew, econ, dt, sky) {
  const net = trailNet(park), r = crew.r;
  for (const p of crew.list) {
    p.st += dt; p.speed = 0;
    if (p.thought) { p.thought.t -= dt; if (p.thought.t <= 0) p.thought = null; }
    const sp = SPEED[p.kind];
    // the trail they stood on was taken up: back to the nearest one
    if (p.state === 'walk' && p.ti >= 0 && !net.ok[p.ti]) { p.ti = nearestTrail(net, p.x, p.y); p.tn = p.ti; p.prev = -1; }
    if (p.state === 'walk' && p.ti < 0 && net.tiles.length) { p.ti = nearestTrail(net, p.x, p.y); p.tn = p.ti; }
    if (p.job && !jobValid(park, zoo, p.job) && p.state !== 'back') { p.job = null; if (p.state !== 'walk') goBack(p, net); }
    switch (p.state) {
      case 'walk': {
        p.scanT -= dt;
        if (!p.job && p.scanT <= 0 && p.kind !== 'guide') { p.scanT = 1.5; p.job = findJob(park, zoo, crew, p); }
        if (p.tn < 0 || !net.ok[p.tn]) p.tn = next(p, net, r);
        if (p.tn < 0) { // nowhere to walk: go straight to the job
          if (p.job) { p.state = 'go'; p.st = 0; }
          break;
        }
        if (stepWalk(p, dt, sp, net)) { p.prev = p.ti; p.ti = p.tn; p.tn = -1; if (p.job && p.ti === p.job.via) { p.state = 'go'; p.st = 0; } else p.tn = next(p, net, r); }
        if (p.kind === 'guide' && r() < dt * 0.06) p.thought = { text: ['This way, folks!', 'Look, over there!', 'Quiet now…', 'Did you know…?'][(r() * 4) | 0], good: true, t: 2.4 };
        break;
      }
      case 'go': {
        p.goal = jobPoint(zoo, p.job);
        const there = stepWalk(p, dt, sp * 0.85, net);
        if (there || p.st > 25) { p.state = 'work'; p.st = 0; p.dur = p.job.type === 'visit' ? 7 : p.job.type === 'treat' ? 4 : 3; p.goal = null; }
        break;
      }
      case 'work': {
        const job = p.job;
        if (job.type === 'treat' || job.type === 'visit') { const a = zoo.animals.find((b) => b.id === job.aid); if (a) p.face = a.x >= p.x ? 1 : -1; }
        if (job.type === 'visit') for (const a of zoo.animals) if (a.region === job.region && Math.hypot(a.x - p.x, a.y - p.y) < 4 * TILE) a.company = clamp(a.company + 0.06 * dt, 0, 1);
        if (p.st > p.dur) {
          if (job.type === 'refill') {
            const o = park.objects.get(job.id);
            if (o) { book(econ, park, 'feed', -FEEDER.refillCost[o.kind]); o.fill = 1; emit(crew, { kind: 'refill', x: (o.x + 0.5) * TILE, y: o.y * TILE, cost: FEEDER.refillCost[o.kind] }); }
          } else if (job.type === 'treat') {
            const a = zoo.animals.find((b) => b.id === job.aid);
            if (a) { a.health = clamp(a.health + NEEDS.vetCure, 0, 1); emit(crew, { kind: 'heal', x: a.x, y: a.y - 20 }); }
          } else if (job.type === 'mend') {
            const n = mend(park, job.tile, WEAR.fix * 0.5);
            emit(crew, { kind: 'mend', x: (job.tile % park.w + 0.5) * TILE, y: ((job.tile / park.w) | 0) * TILE, n });
          } else if (job.type === 'visit') emit(crew, { kind: 'company', x: p.x, y: p.y - 24 });
          p.done++;
          p.job = null; goBack(p, net);
        }
        break;
      }
      case 'back': {
        if (stepWalk(p, dt, sp, net)) { p.goal = null; p.state = 'walk'; p.ti = tileAt(net, p.x, p.y); if (p.ti >= 0 && !net.ok[p.ti]) p.ti = nearestTrail(net, p.x, p.y); p.tn = -1; p.scanT = 0.3; }
        break;
      }
    }
  }
}
function goBack(p, net) {
  const t = nearestTrail(net, p.x, p.y);
  p.state = 'back'; p.st = 0;
  p.goal = t >= 0 ? tileCentre(net, t) : { x: p.x, y: p.y };
}
// the next trail tile: towards the job, or a wander
function next(p, net, r) {
  if (p.ti < 0) return -1;
  if (p.job && p.job.via >= 0) {
    if (p.ti === p.job.via) return -1;
    const f = field(net, `tile:${p.job.via}`);
    if (f[p.ti] > 0) return downhill(net, f, p.ti, r);
    return -1; // not joined up by trail: walk across
  }
  const opts = neighbours(net, p.ti);
  let list = opts.filter((j) => j !== p.prev);
  if (!list.length) list = opts;
  return list.length ? list[(r() * list.length) | 0] : -1;
}

// ---------- saving: who works here ----------
export const crewToSave = (crew) => crew.list.map((p) => ({ kind: p.kind, name: p.name }));
export function crewFromSave(list, park, seed = 9) {
  const crew = makeCrew(seed);
  for (const s of Array.isArray(list) ? list.slice(0, MAX_STAFF) : []) if (s && STAFF[s.kind]) hire(crew, park, s.kind, typeof s.name === 'string' ? s.name.slice(0, 20) : undefined);
  return crew;
}

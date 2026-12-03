// The zebra herd's behaviour: needs, wandering, grazing, drinking, resting
// idles, foals at heel and the whole herd startling together. Pure: no DOM.
// The rig (zebra.js) reads each animal's state, speed and gait phase.
import { TILE, ZEBRA, ZEBRA_NAMES } from './data.js';
import { rng, walkable, tileOf, habitatInfo, idx, center } from './grid.js';

const IDLE_ACTS = ['flick', 'toss', 'twitch', 'shift', 'shake', 'look'];
export const ACT_LEN = { flick: 0.9, toss: 1.1, twitch: 0.5, shift: 3.5, shake: 0.9, look: 2.6, groom: 4 };

export function makeHerd(park, region, seed = 3, count = 6) {
  const r = rng(seed);
  const info = habitatInfo(park, region);
  const herd = { region, animals: [], r, info, rev: park.rev, nextId: 1, t: 0 };
  const names = ZEBRA_NAMES.slice();
  const pickName = () => names.splice((r() * names.length) | 0, 1)[0] || 'Zebra';
  // start them grouped round one spot
  const anchor = info.tiles[(r() * info.tiles.length) | 0];
  const near = info.tiles.filter((i) => Math.hypot((i % park.w) - (anchor % park.w), ((i / park.w) | 0) - ((anchor / park.w) | 0)) < 4);
  for (let k = 0; k < count; k++) {
    const foal = k === count - 1;
    const i = near[(r() * near.length) | 0];
    const c = center(i % park.w, (i / park.w) | 0);
    herd.animals.push(newZebra(herd, {
      name: pickName(), x: c.x + (r() - 0.5) * 16, y: c.y + (r() - 0.5) * 16,
      foal, sex: k % 3 === 0 ? 'm' : 'f', age: foal ? 0.4 : 3 + ((r() * 9) | 0),
    }));
  }
  const mums = herd.animals.filter((a) => !a.foal && a.sex === 'f');
  for (const a of herd.animals) if (a.foal && mums.length) a.mum = mums[0].id;
  return herd;
}

function newZebra(herd, o) {
  const r = herd.r;
  return {
    id: herd.nextId++, species: 'zebra', name: o.name, foal: !!o.foal, sex: o.sex, age: o.age, mum: o.mum || 0,
    x: o.x, y: o.y, face: r() < 0.5 ? -1 : 1, state: 'idle', st: 0, dur: 1 + r() * 3,
    target: null, then: null, speed: 0, want: 0, gait: r(), alert: 0,
    hunger: o.hunger ?? 0.7 + r() * 0.3, thirst: o.thirst ?? 0.6 + r() * 0.4,
    act: null, actT: 0, nextAct: 1 + r() * 4, blink: r() * 4, seed: (r() * 1e9) | 0,
    drinkAt: null, lie: 0, stress: 0, spook: 0,
  };
}

// Refresh the habitat's tile lists after the park changed.
function sync(park, herd) {
  if (herd.rev === park.rev) return;
  herd.rev = park.rev;
  const i0 = herd.animals.length ? idx(park, ...xy(tileOf(herd.animals[0].x, herd.animals[0].y))) : -1;
  if (i0 >= 0 && park.regions.id[i0] >= 0) herd.region = park.regions.id[i0];
  herd.info = habitatInfo(park, herd.region);
}
const xy = (t) => [t.x, t.y];

const okAt = (park, herd, x, y) => { const t = tileOf(x, y); return walkable(park, t.x, t.y, herd.region); };
// a straight walk is clear if every sample along it is walkable
export function clearLine(park, herd, x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 6);
  for (let k = 1; k <= n; k++) { const f = k / n; if (!okAt(park, herd, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f)) return false; }
  return true;
}

function herdCentre(herd) {
  let x = 0, y = 0;
  for (const a of herd.animals) { x += a.x; y += a.y; }
  return { x: x / herd.animals.length, y: y / herd.animals.length };
}

// pick a random clear spot within `rad` of (cx, cy), reachable in a straight line
function spotNear(park, herd, a, cx, cy, rad, tries = 14) {
  const r = herd.r;
  for (let k = 0; k < tries; k++) {
    const ang = r() * Math.PI * 2, d = Math.sqrt(r()) * rad;
    const x = cx + Math.cos(ang) * d, y = cy + Math.sin(ang) * d;
    if (okAt(park, herd, x, y) && clearLine(park, herd, a.x, a.y, x, y)) return { x, y };
  }
  return null;
}

function setState(a, state, dur) { a.state = state; a.st = 0; a.dur = dur; }
function walkTo(a, p, then, run) { a.target = p; a.then = then; setState(a, run ? 'run' : 'walk', 30); }

function choose(park, herd, a) {
  const r = herd.r, Z = ZEBRA;
  a.drinkAt = null;
  if (a.foal && a.thirst >= Z.thirsty) {
    const m = herd.animals.find((b) => b.id === a.mum);
    if (m) {
      const side = (a.id % 2 ? 1 : -1);
      const p = { x: m.x - m.face * 10 + side * 4, y: m.y + 7 };
      if (Math.hypot(p.x - a.x, p.y - a.y) > 18 && okAt(park, herd, p.x, p.y) && clearLine(park, herd, a.x, a.y, p.x, p.y)) { walkTo(a, p, 'idle', Math.hypot(p.x - a.x, p.y - a.y) > 70); return; }
      if (m.state === 'drink' || m.state === 'graze') { setState(a, r() < 0.5 ? 'graze' : 'idle', 3 + r() * 4); return; }
      if (r() < 0.25) { const s = spotNear(park, herd, a, m.x, m.y, 50); if (s) { walkTo(a, s, 'idle', r() < 0.4); return; } } // a little frolic
    }
    setState(a, 'idle', 2 + r() * 3); return;
  }
  if (a.thirst < Z.thirsty && herd.info.drink.length) {
    // nearest few drinking spots, then a reachable one
    const spots = herd.info.drink.map((d) => ({ d, c: center(d.i % park.w, (d.i / park.w) | 0) }))
      .sort((p, q) => Math.hypot(p.c.x - a.x, p.c.y - a.y) - Math.hypot(q.c.x - a.x, q.c.y - a.y)).slice(0, 10);
    for (let k = 0; k < spots.length; k++) {
      const s = spots[(k + ((r() * 3) | 0)) % spots.length];
      const p = { x: s.c.x + s.d.dx * 8 + (r() - 0.5) * 8 * Math.abs(s.d.dy), y: s.c.y + s.d.dy * 6 + (r() - 0.5) * 8 * Math.abs(s.d.dx) };
      if (herd.animals.some((b) => b !== a && ((b.target && Math.hypot(b.target.x - p.x, b.target.y - p.y) < 18) || (b.state === 'drink' && Math.hypot(b.x - p.x, b.y - p.y) < 18)))) continue;
      if (clearLine(park, herd, a.x, a.y, p.x, p.y)) { a.drinkAt = s.d; walkTo(a, p, 'drink'); return; }
    }
    // no straight route: wander towards the nearest and try again later
    const s = spots[0];
    const w = spotNear(park, herd, a, (a.x + s.c.x) / 2, (a.y + s.c.y) / 2, 2 * TILE);
    if (w) { walkTo(a, w, 'idle'); return; }
  }
  const c = herdCentre(herd);
  const far = Math.hypot(c.x - a.x, c.y - a.y) > Z.herdRadius;
  if (far) { const s = spotNear(park, herd, a, c.x, c.y, 2 * TILE); if (s) { walkTo(a, s, a.hunger < Z.hungry ? 'graze' : 'idle'); return; } }
  const roll = r();
  if (a.hunger < Z.hungry || roll < 0.45) {
    if (r() < 0.55) { setState(a, 'graze', 6 + r() * 10); return; }
    const s = spotNear(park, herd, a, c.x, c.y, Z.herdRadius); if (s) { walkTo(a, s, 'graze'); return; }
  }
  if (roll < 0.62) { const s = spotNear(park, herd, a, c.x, c.y, Z.herdRadius); if (s) { walkTo(a, s, 'idle'); return; } }
  if (roll < 0.7) {
    // groom a neighbour: stand beside it, head to its withers
    const b = herd.animals.find((o) => o !== a && !o.foal && o.state !== 'run' && Math.hypot(o.x - a.x, o.y - a.y) < 70);
    if (b) { const p = { x: b.x - b.face * 14, y: b.y + 3 }; if (okAt(park, herd, p.x, p.y) && clearLine(park, herd, a.x, a.y, p.x, p.y)) { a.groom = b.id; walkTo(a, p, 'groom'); return; } }
  }
  setState(a, 'idle', 2.5 + r() * 5);
}

// Make the herd bolt away from (x, y): those near it first, the rest a beat later.
export function startle(park, herd, x, y, rad = ZEBRA.startleRadius) {
  sync(park, herd);
  let any = false;
  for (const a of herd.animals) {
    const d = Math.hypot(a.x - x, a.y - y);
    if (d > rad * 2.2) continue;
    any = true;
    a.spook = d < rad ? 0.01 : 0.25 + (d / rad) * 0.2;
    a.from = { x, y };
  }
  return any;
}
function bolt(park, herd, a) {
  const r = herd.r;
  const dx = a.x - a.from.x, dy = a.y - a.from.y, d = Math.hypot(dx, dy) || 1;
  for (let k = 0; k < 12; k++) {
    const ang = Math.atan2(dy, dx) + (r() - 0.5) * (0.6 + k * 0.25);
    const dist = (4 + r() * 3) * TILE * (1 - k * 0.05);
    const p = { x: a.x + Math.cos(ang) * dist, y: a.y + Math.sin(ang) * dist };
    if (okAt(park, herd, p.x, p.y) && clearLine(park, herd, a.x, a.y, p.x, p.y)) { a.alert = 6; walkTo(a, p, 'alert', true); return; }
  }
  a.alert = 6; setState(a, 'alert', 3);
}

export function stepHerd(park, herd, dt) {
  sync(park, herd);
  herd.t += dt;
  const Z = ZEBRA, r = herd.r;
  for (const a of herd.animals) {
    a.st += dt; a.blink -= dt; a.alert = Math.max(0, a.alert - dt);
    if (a.blink < -0.14) a.blink = 1.5 + r() * 4;
    // needs
    a.hunger = Math.max(0, a.hunger - Z.hungerRate * dt * (a.foal ? 0.5 : 1));
    a.thirst = Math.max(0, a.thirst - Z.thirstRate * dt * (a.state === 'run' ? 2 : 1));
    if (a.state === 'graze') a.hunger = Math.min(1, a.hunger + Z.grazeGain * dt);
    if (a.state === 'drink') a.thirst = Math.min(1, a.thirst + Z.drinkGain * dt);
    // stuck on something just built: step to the nearest open ground
    if (!okAt(park, herd, a.x, a.y)) {
      const s = spotNear(park, herd, { x: a.x, y: a.y }, a.x, a.y, TILE * 1.5, 30);
      if (s) { a.x = s.x; a.y = s.y; } else { const t = herd.info.tiles[0]; if (t != null) { const c = center(t % park.w, (t / park.w) | 0); a.x = c.x; a.y = c.y; } }
      a.target = null; setState(a, 'idle', 1);
    }
    if (a.spook > 0) { a.spook -= dt; if (a.spook <= 0) { a.spook = 0; a.act = null; bolt(park, herd, a); } }
    // movement
    let want = 0;
    if ((a.state === 'walk' || a.state === 'run') && a.target) {
      const dx = a.target.x - a.x, dy = a.target.y - a.y, d = Math.hypot(dx, dy);
      want = a.state === 'run' ? (a.foal ? Z.foalRun : Z.run) * (d < 40 ? 0.45 + d / 72 : 1) : Z.walk * (a.foal ? 1.15 : 1);
      if (a.foal && a.state === 'walk') { const m = herd.animals.find((b) => b.id === a.mum); if (m && m.speed > Z.walk * 1.5) { a.state = 'run'; } }
      if (d < 5 || a.st > 25) {
        a.target = null;
        const then = a.then || 'idle';
        if (then === 'drink' && a.drinkAt) { a.face = a.drinkAt.dx ? a.drinkAt.dx : a.face; setState(a, 'drink', 99); }
        else if (then === 'graze') setState(a, 'graze', 6 + r() * 10);
        else if (then === 'groom') setState(a, 'groom', ACT_LEN.groom);
        else if (then === 'alert') setState(a, 'alert', 2.5 + r() * 2);
        else setState(a, 'idle', 1.5 + r() * 4);
      } else {
        if (Math.abs(dx) > 2) a.face = dx > 0 ? 1 : -1;
      }
    }
    // ease the speed (so gaits blend), then move along the target line
    const acc = a.state === 'run' ? 140 : 50;
    a.speed += Math.max(-acc * dt, Math.min(acc * dt, want - a.speed));
    if (a.speed > 0.1 && a.target) {
      const dx = a.target.x - a.x, dy = a.target.y - a.y, d = Math.hypot(dx, dy) || 1;
      const step = Math.min(d, a.speed * dt);
      const nx = a.x + (dx / d) * step, ny = a.y + (dy / d) * step;
      if (okAt(park, herd, nx, ny)) { a.x = nx; a.y = ny; } else { a.target = null; setState(a, 'idle', 1); }
    } else if (!a.target && a.speed > 0.1) {
      a.x += a.face * a.speed * dt * 0.5; if (!okAt(park, herd, a.x, a.y)) a.x -= a.face * a.speed * dt * 0.5;
    }
    // gait phase advances with distance, so hooves stay planted
    const stride = a.speed > Z.walk * 1.6 ? Z.runStride : Z.stride;
    a.gait = (a.gait + (a.speed * dt) / (stride * (a.foal ? 0.72 : 1))) % 1;
    if (a.state === 'graze' && a.st > 1.5 && r() < dt * 0.25) { a.speed = 6; } // a step forward while grazing
    if (a.state === 'graze' && a.speed > 0 && !a.target) a.speed = Math.max(0, a.speed - dt * 8);
    // drinking ends when full
    if (a.state === 'drink' && a.thirst >= 0.99) setState(a, 'idle', 1 + r() * 2);
    // idle one-shots
    if (a.act) { a.actT += dt; if (a.actT > ACT_LEN[a.act]) a.act = null; }
    a.nextAct -= dt;
    if (!a.act && a.nextAct <= 0 && (a.state === 'idle' || a.state === 'graze' || a.state === 'alert')) {
      a.act = a.state === 'graze' ? ['flick', 'twitch', 'flick'][(r() * 3) | 0] : IDLE_ACTS[(r() * IDLE_ACTS.length) | 0];
      a.actT = 0; a.nextAct = 2 + r() * 5;
    }
    if (a.state !== 'walk' && a.state !== 'run' && a.st > a.dur) choose(park, herd, a);
  }
  // keep a little space between bodies
  const as = herd.animals;
  for (let i = 0; i < as.length; i++) for (let j = i + 1; j < as.length; j++) {
    const a = as[i], b = as[j];
    if (a.state === 'groom' || b.state === 'groom') continue;
    const dx = b.x - a.x, dy = (b.y - a.y) * 2.2, d = Math.hypot(dx, dy);
    const min = a.foal || b.foal ? 12 : 20;
    if (d < min && d > 0.01) {
      const push = ((min - d) / d) * 0.25;
      const ax = a.x - dx * push, ay = a.y - (dy / 2.2) * push, bx = b.x + dx * push, by = b.y + (dy / 2.2) * push;
      if (okAt(park, herd, ax, ay)) { a.x = ax; a.y = ay; }
      if (okAt(park, herd, bx, by)) { b.x = bx; b.y = by; }
    }
  }
}

// mood line for the card
export function mood(a) {
  if (a.alert > 0 || a.state === 'run') return { word: 'Startled', tone: 'bad' };
  if (a.thirst < ZEBRA.thirsty) return { word: 'Thirsty', tone: 'warn' };
  if (a.hunger < ZEBRA.hungry * 0.6) return { word: 'Hungry', tone: 'warn' };
  return { word: 'Content', tone: 'good' };
}

export function herdToSave(herd) {
  return herd.animals.map((a) => ({ id: a.id, name: a.name, foal: a.foal, sex: a.sex, age: a.age, mum: a.mum, x: Math.round(a.x), y: Math.round(a.y), hunger: +a.hunger.toFixed(3), thirst: +a.thirst.toFixed(3) }));
}
export function herdFromSave(park, list, seed = 3) {
  const herd = makeHerd(park, 0, seed, 0);
  herd.animals = [];
  for (const o of list) {
    const a = newZebra(herd, o);
    a.id = o.id; a.mum = o.mum || 0;
    herd.nextId = Math.max(herd.nextId, a.id + 1);
    herd.animals.push(a);
  }
  herd.rev = -1;
  return herd;
}

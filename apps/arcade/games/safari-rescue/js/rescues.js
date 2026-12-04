// Rescues: the calls that come in, going out (paid for), what comes home,
// the vet hut's patients and their recovery, moving them into a habitat or
// releasing them to the wild, and the rescue story book (one page per
// animal brought home). Pure: no DOM. The missions themselves are in
// mission.js.
import { RESCUE, MISSIONS, PLACES, STORY_CALLS, SPECIES, DAY_SECONDS, START_TOD, MAX_ANIMALS, DAILY } from './data.js';
import { rng, habitatInfo, center } from './grid.js';
import { newAnimal } from './animals.js';
import { book, addFame, stars } from './economy.js';

const DAY = DAY_SECONDS;
// the sim time at a day (1-based) and time of day
export const timeAt = (day, tod) => (day - 1 + tod - START_TOD) * DAY;
const todOf = (time) => { const c = time / DAY + START_TOD; return c - Math.floor(c); };
const dayOf = (time) => Math.floor(time / DAY + START_TOD) + 1;

export function makeRescue(seed = 7, time = 0) {
  // storyMode: story.js offers the story's calls (random ones only once
  // `random` is set); allow: the species random calls may be about
  const R = { seed, r: rng(seed), next: 0, call: null, active: null, ward: [], book: [], seq: 0, calls: 0, saved: 0, released: 0, events: [], readyIds: new Set(), storyMode: false, random: true, allow: null };
  // the first call comes the first morning (or soon, in a park already going)
  const d = dayOf(time), first = timeAt(d, RESCUE.first);
  R.next = first > time ? first : time + DAY * 0.15;
  return R;
}

// ---------- what the park has ----------
export const hasKind = (park, kind) => { for (const o of park.objects.values()) if (o.kind === kind) return o; return null; };
export const vetHut = (park) => hasKind(park, 'vet');
export const rangerPost = (park) => hasKind(park, 'ranger');
// how many more animals the park (habitats and vet hut together) can take
export const room = (zoo, R) => MAX_ANIMALS - zoo.animals.length - R.ward.length;

// ---------- calls ----------
const pick = (r, list) => list[(r() * list.length) | 0];
// a random call's kind and species, from the species the park may meet
export function randomCall(r, allow, type) {
  const ok = (t) => MISSIONS[t].species.filter((sp) => !allow || allow.includes(sp));
  const types = Object.keys(MISSIONS).filter((t) => ok(t).length);
  if (!types.includes(type)) type = pick(r, types.length ? types : Object.keys(MISSIONS));
  const list = ok(type).length ? ok(type) : MISSIONS[type].species;
  const species = pick(r, list), place = pick(r, PLACES);
  return { type, species, place, far: r() < 0.4, text: callText(type, species, place, r) };
}
function makeCall(R, time) {
  const r = R.r, n = R.calls;
  const c = !R.storyMode && n < STORY_CALLS.length ? { ...STORY_CALLS[n], story: true } : randomCall(r, R.allow);
  return dressCall(R, c, time);
}
// cost, id, expiry and a seed for a call
function dressCall(R, c, time) {
  const r = R.r;
  const [lo, hi] = RESCUE.cost[c.far ? 'far' : 'near'];
  return {
    id: ++R.seq, ...c, cost: Math.round((lo + r() * (hi - lo)) / 10) * 10, made: time,
    expires: c.story || c.daily ? Infinity : time + RESCUE.expires * DAY, seed: (r() * 1e9) | 0,
  };
}
// ---------- the daily call ----------
// One call a real day, the same for everyone: its kind follows the weekday
// and the rest comes from the date. dateKey is 'YYYY-MM-DD'.
export function dateSeed(dateKey) { let h = 2166136261; for (const ch of dateKey) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function dailyCall(dateKey, allow) {
  const seed = dateSeed(dateKey), r = rng(seed);
  const [y, m, d] = dateKey.split('-').map(Number), weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const c = randomCall(r, allow, DAILY.types[weekday]);
  return { ...c, daily: dateKey, seed: (seed % 1e9) | 0, text: c.text };
}
// a streak of days answered: yesterday's keeps it going
export function dailyDone(daily, dateKey) {
  const prev = new Date(Date.parse(dateKey + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
  if (daily.last === dateKey) return daily;
  daily.streak = daily.last === prev ? daily.streak + 1 : 1;
  daily.best = Math.max(daily.best || 0, daily.streak); daily.last = dateKey;
  return daily;
}
// The story (story.js) or the daily call puts its own call on the radio.
export function offerCall(R, c, time) {
  if (R.call || R.active) return null;
  R.call = dressCall(R, c, time);
  if (c.seed) R.call.seed = c.seed;
  R.calls++;
  R.events.push({ kind: 'call', call: R.call });
  return R.call;
}
function callText(type, species, place, r) {
  const sp = SPECIES[species];
  if (type === 'fire') return `A grass fire is running across ${place}, and a ${sp.group} of ${sp.plural} is in its path.`;
  if (type === 'mud') return `A ${sp.name.split(' ').pop().toLowerCase()} ${sp.young} is stuck fast in the drying mud at ${place}.`;
  return pick(r, [`Rangers found the trail of an injured ${sp.name.split(' ').pop().toLowerCase()} near ${place}.`, `A limping ${sp.name.split(' ').pop().toLowerCase()} was seen at ${place}, heading into thick bush.`]);
}
// Why you cannot go (or '' if you can). The vet hut comes first.
export function blocked(R, park, zoo, call) {
  if (!vetHut(park)) return 'vet';
  if (call.far && !rangerPost(park)) return 'ranger';
  if (park.money < call.cost) return 'money';
  if (room(zoo, R) < homeSize(call)) return 'room';
  return '';
}
export const BLOCKED = {
  vet: 'Build a vet hut first: rescued animals recover there.',
  ranger: 'This one is far out: it needs a ranger post.',
  money: 'Not enough money for the fuel and supplies.',
  room: 'The park is full: no room for more animals.',
};
// how many come home from a call (at most)
export const homeSize = (call) => (call.type === 'fire' ? 3 : 1);

// Call every step (park time). Calls come in during open hours and wait a
// while; the vet hut's patients recover; very sick animals in the park are
// taken in. Events: { kind: 'call' | 'expired' | 'ready' | 'admit', ... }.
export function stepRescue(R, park, zoo, crew, econ, dt, time) {
  if (!R.call && !R.active && time >= R.next && (!R.storyMode || R.random)) {
    const tod = todOf(time);
    if (tod >= RESCUE.hours[0] && tod <= RESCUE.hours[1]) { R.call = makeCall(R, time); R.calls++; R.events.push({ kind: 'call', call: R.call }); }
    else R.next = time + Math.min(DAY * 0.1, DAY * ((RESCUE.hours[0] - tod + 1) % 1));
  }
  if (R.call && time > R.call.expires) {
    R.events.push({ kind: 'expired', call: R.call });
    R.call = null; R.next = time + gap(R);
  }
  // recovery: a vet on staff makes it twice as quick
  const vets = crew ? crew.list.filter((p) => p.kind === 'vet').length : 0;
  for (const a of R.ward) {
    if (a.ward.heal >= 1) continue;
    a.ward.heal = Math.min(1, a.ward.heal + (dt / (a.ward.need * DAY)) * (vets ? 1 : 0.5));
    a.health = Math.max(a.health, 0.3 + a.ward.heal * 0.7);
    for (const k of ['hunger', 'thirst', 'shade', 'space']) a[k] = 1;
    if (a.ward.heal >= 1 && !R.readyIds.has(a.id)) { R.readyIds.add(a.id); R.events.push({ kind: 'ready', a }); }
  }
  // an animal that has sunk this low in the park goes to the vet hut
  if (vetHut(park) && R.ward.length < RESCUE.ward) {
    for (const a of zoo.animals) {
      if (a.health > RESCUE.admit || a.calf) continue;
      admit(R, zoo, a, time);
      addFame(econ, RESCUE.fame.admit);
      R.events.push({ kind: 'admit', a });
      break;
    }
  }
}
const gap = (R) => DAY * (RESCUE.gap[0] + R.r() * (RESCUE.gap[1] - RESCUE.gap[0]));

// Take an animal (and any calf at its heel) out of the park into the vet hut.
export function admit(R, zoo, a, time) {
  const group = [a, ...zoo.animals.filter((b) => b.calf && b.mum === a.id)];
  for (const b of group) {
    zoo.animals.splice(zoo.animals.indexOf(b), 1);
    b.ward = { heal: b === a ? 0 : 1, need: RESCUE.heal.sick, page: 0, since: time };
    b.state = 'rest'; b.lie = b === a; b.target = null; b.speed = 0;
    R.ward.push(b);
  }
  zoo.dirty = true;
  return group;
}

// Accept the open call: pay for it and start the mission.
export function accept(R, park, zoo, econ) {
  const c = R.call;
  if (!c || blocked(R, park, zoo, c)) return null;
  book(econ, park, 'rescue', -c.cost);
  R.active = c; R.call = null;
  return c;
}
export function decline(R, time) {
  const c = R.call; if (!c) return;
  if (c.story || c.daily) { c.expires = Infinity; return; } // a story call (or today's) stays until you go
  R.call = null; R.next = time + gap(R);
}

// The mission is over. `out` from mission.js: { ok, home: [{ species, calf,
// sex, mum }], line, saved, total, quality }. Puts the animals that came home
// in the vet hut, writes their page, books the donations and lifts the
// rating. Returns { patients, donation, page }.
export function finish(R, zoo, econ, park, out, time) {
  const c = R.active || out.call;
  R.active = null; R.next = time + gap(R);
  if (!out.ok) return { patients: [], donation: 0, page: null };
  R.saved++;
  const st = stars(econ);
  const q = Math.max(0, Math.min(1, out.quality ?? 1));
  const [lo, hi] = RESCUE.donation;
  const donation = Math.round((lo + (hi - lo) * ((st - 1) / 4) * (0.5 + q * 0.5)) / 10) * 10;
  book(econ, park, 'donations', donation);
  addFame(econ, RESCUE.fame.rescue);
  const page = { id: R.book.length + 1, storyId: c.storyId || '', daily: !!c.daily, type: c.type, place: c.place, species: c.species, day: dayOf(time), line: out.line || '', ids: [], names: [], status: 'ward', note: '' };
  const patients = [];
  let mum = null;
  for (const h of out.home.slice(0, Math.max(0, room(zoo, R)))) {
    const a = newAnimal(zoo, { species: h.species, calf: h.calf, sex: h.sex, name: !patients.length && c.name ? c.name : undefined, origin: 'rescue', x: 0, y: 0, health: h.calf ? 0.5 : 0.4 });
    // keep names unique against the vet hut as well as the park
    if (!c.name || patients.length) while (R.ward.some((b) => b.name === a.name)) a.name = SPECIES[a.species].names[(R.r() * SPECIES[a.species].names.length) | 0] + ' ' + (2 + ((R.r() * 8) | 0));
    a.orphan = !!h.calf && !out.home.some((x) => !x.calf);
    if (!h.calf) mum = mum || a; else if (mum) a.mum = mum.id;
    a.ward = { heal: 0, need: RESCUE.heal[c.type] || 2, page: page.id, since: time };
    a.state = 'rest'; a.lie = !h.calf;
    R.ward.push(a); patients.push(a);
    page.ids.push(a.id); page.names.push(a.name);
  }
  page.calf = patients.length === 1 && patients[0].calf;
  R.book.push(page);
  return { patients, donation, page };
}

// ---------- after the vet hut ----------
export const pageOf = (R, a) => R.book.find((p) => p.ids.includes(a.id)) || null;
const setStatus = (R, a, status, note) => { const p = pageOf(R, a); if (p) { p.status = status; if (note) p.note = note; } };
// Can this animal go back to the wild? '' if so, otherwise why not.
export function cannotRelease(a, R) {
  if (a.orphan || (a.calf && !a.mum)) return 'Too young to live wild: an orphan needs a home here.';
  if (a.species === 'rhino') return 'Rhinos are too precious to risk: this one stays safe with you.';
  if (a.calf) return 'Calves go with their mothers.';
  if (a.ward && a.ward.heal < 1) return 'Still recovering.';
  if (!a.ward && a.health < 0.7) return 'Not well enough yet.';
  if (a.origin !== 'rescue') return 'Born or raised in the park: it has never lived wild.';
  return '';
}
const withCalves = (list, a) => [a, ...list.filter((b) => b.calf && b.mum === a.id)];

// Move a patient (and its calves in the vet hut) into a closed habitat.
export function placePatient(R, zoo, park, a, region, time) {
  const info = habitatInfo(park, region);
  if (!info.tiles.length || park.regions.open[region]) return null;
  const r = R.r, i = info.tiles[(r() * info.tiles.length) | 0];
  const near = info.tiles.filter((j) => Math.hypot((j % park.w) - (i % park.w), ((j / park.w) | 0) - ((i / park.w) | 0)) < 2.5);
  const group = withCalves(R.ward, a);
  for (const b of group) {
    const j = near[(r() * near.length) | 0], c = center(j % park.w, (j / park.w) | 0);
    R.ward.splice(R.ward.indexOf(b), 1);
    delete b.ward; R.readyIds.delete(b.id);
    Object.assign(b, { x: c.x + (r() - 0.5) * 10, y: c.y + (r() - 0.5) * 10, region, target: null, spot: null, speed: 0, state: 'alert', st: 0, dur: 2, alert: 3, lie: false, homeAt: time });
    b.health = Math.max(b.health, 0.85);
    zoo.animals.push(b);
    setStatus(R, b, 'home');
  }
  zoo.dirty = true;
  return group;
}
// Release to the wild: from the vet hut or a habitat, with any calves.
// `force`: the story lets an orphan go with a wild family (Tembo's choice)
export function release(R, zoo, econ, a, day, force = false) {
  if (!force && cannotRelease(a, R)) return null;
  const from = a.ward ? R.ward : zoo.animals;
  const group = withCalves(from, a);
  for (const b of group) {
    from.splice(from.indexOf(b), 1);
    R.readyIds.delete(b.id);
    setStatus(R, b, 'released', `Released on day ${day}`);
  }
  zoo.dirty = true;
  R.released++;
  addFame(econ, RESCUE.fame.release);
  return group;
}

// ---------- saving ----------
const n3 = (v) => +(+v).toFixed(3);
function animalToSave(a) {
  return { id: a.id, species: a.species, name: a.name, calf: a.calf, sex: a.sex, age: a.age, mum: a.mum, origin: a.origin, orphan: !!a.orphan, health: n3(a.health), ward: { heal: n3(a.ward.heal), need: a.ward.need, page: a.ward.page, since: Math.round(a.ward.since) } };
}
const callToSave = (c) => (c ? { ...c, expires: Number.isFinite(c.expires) ? Math.round(c.expires) : -1 } : null);
export function rescueToSave(R) {
  return {
    // a call out on a mission when the page closed comes back as a waiting call
    seed: R.seed, next: Math.round(R.next), call: callToSave(R.call || R.active),
    ward: R.ward.map(animalToSave), book: R.book.map((p) => ({ ...p })), seq: R.seq, calls: R.calls, saved: R.saved, released: R.released,
    storyMode: R.storyMode, random: R.random, allow: R.allow,
  };
}
const num = (v, d, lo = -1e12, hi = 1e12) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
// `zoo` gives out ids, so patients never clash with the park's animals
export function rescueFromSave(s, zoo, time = 0) {
  if (!s || typeof s !== 'object') return makeRescue(7, time);
  const R = makeRescue(num(s.seed, 7) | 0, time);
  R.next = num(s.next, R.next);
  R.seq = num(s.seq, 0, 0, 1e9) | 0; R.calls = num(s.calls, 0, 0, 1e6) | 0;
  R.r = rng(R.seed + R.calls * 7919 + 1); // carry on with fresh calls
  R.saved = num(s.saved, 0, 0, 1e6) | 0; R.released = num(s.released, 0, 0, 1e6) | 0;
  R.storyMode = !!s.storyMode; R.random = s.random !== false;
  R.allow = Array.isArray(s.allow) ? s.allow.filter((sp) => SPECIES[sp]) : null;
  const c = s.call;
  if (c && MISSIONS[c.type] && SPECIES[c.species] && typeof c.place === 'string') {
    R.call = { id: num(c.id, ++R.seq) | 0, type: c.type, species: c.species, place: c.place.slice(0, 30), far: !!c.far, story: !!c.story, daily: typeof c.daily === 'string' ? c.daily.slice(0, 12) : undefined, storyId: typeof c.storyId === 'string' ? c.storyId.slice(0, 20) : undefined, name: typeof c.name === 'string' ? c.name.slice(0, 20) : undefined, text: String(c.text || '').slice(0, 200), cost: num(c.cost, 200, 0, 5000), made: num(c.made, time), expires: c.expires === -1 || c.story || c.daily ? Infinity : num(c.expires, time + DAY / 2), seed: num(c.seed, 1) | 0 };
  }
  R.book = Array.isArray(s.book) ? s.book.filter((p) => p && MISSIONS[p.type] && SPECIES[p.species]).slice(0, 200).map((p, k) => ({
    id: num(p.id, k + 1) | 0, storyId: typeof p.storyId === 'string' ? p.storyId.slice(0, 20) : '', daily: !!p.daily, type: p.type, place: String(p.place || '').slice(0, 30), species: p.species, day: num(p.day, 1, 1, 1e6) | 0, line: String(p.line || '').slice(0, 200),
    ids: Array.isArray(p.ids) ? p.ids.filter(Number.isInteger) : [], names: Array.isArray(p.names) ? p.names.map((x) => String(x).slice(0, 20)) : [],
    status: ['ward', 'home', 'released', 'gone'].includes(p.status) ? p.status : 'home', note: String(p.note || '').slice(0, 60), calf: !!p.calf,
  })) : [];
  const ids = new Set(zoo.animals.map((a) => a.id));
  for (const o of Array.isArray(s.ward) ? s.ward.slice(0, RESCUE.ward + 3) : []) {
    if (!o || !SPECIES[o.species] || !Number.isInteger(o.id) || typeof o.name !== 'string' || ids.has(o.id)) continue;
    const a = newAnimal(zoo, { ...o, x: 0, y: 0, origin: o.origin || 'rescue' });
    a.id = o.id; a.mum = o.mum || 0; a.orphan = !!o.orphan; a.health = num(o.health, 0.5, 0, 1);
    zoo.nextId = Math.max(zoo.nextId, a.id + 1);
    const w = o.ward || {};
    a.ward = { heal: num(w.heal, 0, 0, 1), need: num(w.need, 2, 0.5, 10), page: num(w.page, 0) | 0, since: num(w.since, time) };
    a.state = 'rest'; a.lie = a.ward.heal < 0.5 && !a.calf;
    if (a.ward.heal >= 1) R.readyIds.add(a.id);
    R.ward.push(a); ids.add(a.id);
  }
  return R;
}
// pages whose animals left in some other way (a removed habitat's animals still live; this only tidies the book)
export function tidyBook(R, zoo) {
  const here = new Set([...zoo.animals, ...R.ward].map((a) => a.id));
  for (const p of R.book) if (p.status !== 'released' && p.ids.length && !p.ids.some((id) => here.has(id))) p.status = 'gone';
}

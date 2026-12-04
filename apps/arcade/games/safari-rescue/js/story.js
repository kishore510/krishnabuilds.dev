// The story: two chapters, each with a briefing, goals and the rescues that
// tell it, and the people of Kopje Springs who tell it with you. Pure: no
// DOM. main.js shows what stepStory() reports (briefings, goals met, lines
// spoken, the chapter's end) and offers the story's calls on the radio.
import { DAY_SECONDS, RESCUE, PLOTS } from './data.js';
import { offerCall, vetHut, rangerPost } from './rescues.js';
import { book, stars } from './economy.js';
import { fenceOk, sync } from './animals.js';
import { barrier, idx, inMap } from './grid.js';

const DAY = DAY_SECONDS;
// ---------- the people ----------
// look: for drawing them (people.js); uniform: a staff role's clothes
export const CAST = {
  neema: { id: 'neema', name: 'Neema', role: 'Head ranger', uniform: 'ranger', look: { skin: '#7a4a2a', hair: '#1a1a1a' } },
  amani: { id: 'amani', name: 'Dr. Amani Otieno', role: 'Vet', uniform: 'vet', look: { skin: '#a46a42', hair: '#2a1a14' } },
  joseph: { id: 'joseph', name: 'Old Joseph', role: 'Founder of Kopje Springs', uniform: null, look: { skin: '#5a3620', hair: '#e4e0d6', shirt: '#c9935a', legs: '#5a4a3a', hat: '#e8d8b0' } },
};

// ---------- what the goals look at ----------
const count = (park, kind) => { let n = 0; for (const o of park.objects.values()) if (o.kind === kind) n++; return n; };
const rescued = (R, id, call) => R.book.some((p) => p.storyId === id || (!p.storyId && call && p.place === call.place && p.type === call.type));
const tembo = (zoo) => zoo.animals.find((a) => a.species === 'elephant' && a.name === 'Tembo') || zoo.animals.find((a) => a.species === 'elephant');
function elephantHome(ctx) {
  const a = tembo(ctx.zoo); if (!a) return false;
  sync(ctx.park, ctx.zoo);
  const h = ctx.zoo.hab.get(a.region);
  return !!h && !ctx.park.regions.open[a.region] && fenceOk(h, 'elephant') && h.drink.length > 0 && h.shade.length > 0;
}

// ---------- the chapters ----------
// A goal: { id, text, check(ctx, st), grant, say: [who, line] } or, for a
// story rescue, { id, text, call, after: [goal ids], say }. A rescue goal
// is met once its animals come home (a page in the story book).
export const CHAPTERS = [
  {
    no: 1, title: 'The Dry Year',
    brief: [
      ['joseph', 'A note on the lodge desk, in shaky pencil: "Kopje Springs is yours now. The zebras know the way to water, the roof leaks over the till, and the rains are late. Look after them. — J."'],
      ['neema', 'I\'m Neema, head ranger. Six zebras, one waterhole and a lot of dust. The waterhole shrinks every dry season, and this one is the worst I remember. Let\'s get ready.'],
    ],
    goals: [
      { id: 'trough', text: 'Build a second water trough before the waterhole dries', check: (c) => count(c.park, 'trough') >= 2 || count(c.park, 'pool') >= 1, grant: 400, say: ['neema', 'Good. When the waterhole goes, that trough will be the only water for miles.'] },
      { id: 'visitors', text: 'Welcome 25 visitors through the gate', check: (c) => c.econ.visitorsTotal >= 25, grant: 300, say: ['joseph', 'Another note, tucked in the till: "Visitors are the rain this place lives on. Keep them smiling and the zebras fed."'] },
      { id: 'vet', text: 'Build a vet hut beside a trail', check: (c) => !!vetHut(c.park), grant: 500, say: ['amani', 'A real clinic at last! I\'m Dr. Amani. Keep the radio on: if anything out there needs help, we can bring it home now.'] },
      { id: 'redridge', text: 'Answer the call from Red Ridge', after: ['vet'], call: { type: 'fire', species: 'warthog', place: 'Red Ridge', far: false, text: 'A grass fire is sweeping Red Ridge, and a sounder of warthogs is caught in front of it. Neema is already in the jeep.' }, say: ['neema', 'Tails straight up, all of them, running for their lives. Funniest thing I ever saw on a bad day. Well driven.'] },
      { id: 'thorn', text: 'Find the limping mare at Thorn Gully', after: ['redridge'], call: { type: 'track', species: 'zebra', place: 'Thorn Gully', far: false, text: 'A herder saw a limping zebra mare near Thorn Gully. She has gone into the thorn scrub alone, and her trail is fading in the wind.' }, say: ['amani', 'A thorn deep in the hoof. She\'ll mend. Read her trail like a book, didn\'t you?'] },
      { id: 'kito', text: 'Save the calf stuck at Kito Pan', after: ['thorn'], call: { type: 'mud', species: 'elephant', place: 'Kito Pan', far: false, name: 'Tembo', text: 'The pan at Kito has dried to a skin of mud, and an elephant calf is stuck fast in it with no herd in sight. He won\'t last the afternoon.' }, say: ['amani', 'An orphan, and so small. I\'ve called him Tembo. He\'ll need us for a long while.'] },
      { id: 'rains', text: 'See the dry season through to the first rains', check: (c) => c.sky.wet, grant: 500, say: ['neema', 'Smell that? Rain! Look at the zebras go.'] },
    ],
    end: [
      ['joseph', 'A last note, found under the leaking roof: "If you are reading this in the wet, you made it through the dry. I knew you would. The land over the river was always meant to be part of this. — J."'],
      ['amani', 'Tembo is drinking on his own now. He follows the keepers everywhere. Let\'s give him a proper home.'],
    ],
  },
  {
    no: 2, title: 'After the Rains',
    brief: [
      ['neema', 'The rains have turned everything green, and the herds are on the move: a migration passes the park\'s edge in the wet. Visitors come from all over to see it.'],
      ['neema', 'But I found wire on the boundary this morning. Snares. We need a ranger post, and someone to walk the fence line.'],
    ],
    goals: [
      { id: 'tembo', text: 'Give Tembo a home: strong fence, water and shade', check: elephantHome, grant: 600, say: ['amani', 'Look at him, spraying himself silly. That\'s a happy calf.'] },
      { id: 'stars', text: 'Reach 3.5 stars', check: (c) => stars(c.econ) >= 3.5, grant: 400, say: ['joseph', 'A postcard, addressed to the lodge: "Heard the reviews are good. Proud of you. — J."'] },
      { id: 'ranger', text: 'Build a ranger post and hire a ranger', check: (c) => !!rangerPost(c.park) && c.crew.list.some((p) => p.kind === 'ranger'), grant: 500, say: ['neema', 'Now we can watch the boundary. I\'ve marked three snares on the map: tap each one and we\'ll clear it.'] },
      { id: 'snares', text: 'Clear the snares Neema found', after: ['ranger'], check: (c, st) => st.snares.length > 0 && st.snares.every((s) => s.cleared), grant: 600, say: ['neema', 'Three wires in the bin. The animals on that side can breathe easy.'] },
      { id: 'woods', text: 'Buy Riverbank Woods across the river', check: (c) => c.park.land.has('woods'), grant: 1000, say: ['neema', 'Fever trees, figs, deep shade. Giraffe country. The wildlife fund sent a grant to help.'] },
      { id: 'giraffe', text: 'Help the giraffe in the woods', after: ['woods'], call: { type: 'track', species: 'giraffe', place: 'Fig Tree Bend', far: false, text: 'A young giraffe was seen limping along the far bank, a loop of old wire round one leg. She is heading deeper into the woods.' }, say: ['amani', 'The wire came off clean. She can stay in the woods, or go back to her tower when she\'s well. Your choice.'] },
      { id: 'rhino', text: 'Save the rhino calf at Mbuni Plain', after: ['giraffe', 'snares'], call: { type: 'mud', species: 'rhino', place: 'Mbuni Plain', far: true, name: 'Shaba', text: 'Rangers at Mbuni Plain found a rhino calf alone in a drying wallow. Her mother is gone. The mud is setting, and it is far out.' }, say: ['amani', 'Shaba. She\'s tiny, and she\'s furious, which is a good sign. She stays with us: she\'s too precious to risk.'] },
    ],
    end: [
      ['neema', 'A wild elephant family is crossing the river below the woods. Tembo has been at the fence all morning, rumbling to them.'],
      ['amani', 'He\'s grown. He could go with them, if you think he\'s ready. Or he stays here, safe, and the visitors keep loving him. There\'s no wrong answer.'],
    ],
    choice: { id: 'tembo', yes: 'Let Tembo go with them', no: 'Tembo stays home' },
  },
];
export const FREE_PLAY = [['neema', 'That\'s the story so far. The radio keeps calling, the seasons keep turning, and there\'s a new call every day. More chapters are coming.']];

// The snares, near the park's north and east edges on open ground.
function placeSnares(park) {
  const want = [[58, 3], [62, 14], [44, 2], [61, 37], [30, 1], [62, 22]], out = [];
  for (const [x0, y0] of want) {
    let best = null;
    for (let r = 0; r < 4 && !best; r++) for (let dy = -r; dy <= r && !best; dy++) for (let dx = -r; dx <= r && !best; dx++) {
      const x = x0 + dx, y = y0 + dy;
      if (!inMap(park, x, y)) continue;
      const i = idx(park, x, y);
      if (!barrier(park, i) && !park.build[i] && !park.scen[i] && park.regions.open[park.regions.id[i]]) best = { x, y, cleared: false };
    }
    if (best) out.push(best);
    if (out.length === 3) break;
  }
  return out;
}

// ---------- the state ----------
export function makeStory() {
  return { ch: 0, done: {}, briefed: -1, ended: -1, choice: null, snares: [], out: null, retryAt: 0, t: 0, events: [] };
}
export const chapter = (st) => CHAPTERS[st.ch] || null;
const goalDone = (st, id) => !!st.done[id];
export const isOpen = (st, g) => !(g.after || []).some((id) => !goalDone(st, id));
// The goals still to do in this chapter, the first few showing
export function goalsOf(st) {
  const C = chapter(st); if (!C) return [];
  // once Tembo has gone back to the wild, his old goal says so
  const text = (g) => (g.id === 'tembo' && st.choice === 'yes' ? 'Gave Tembo a home, until he went back to the wild' : g.text);
  return C.goals.map((g) => ({ id: g.id, text: text(g), done: goalDone(st, g.id), open: isOpen(st, g), call: !!g.call }));
}
// The species random calls may be about, as the story opens them up.
export function allowed(st, park) {
  if (st.ch >= CHAPTERS.length) return null;
  const list = ['zebra', 'warthog'];
  if (st.done.kito) list.push('elephant');
  if (park.land.has('woods')) list.push('giraffe');
  if (st.done.rhino) list.push('rhino');
  return list;
}
function check(st, g, ctx) {
  if (!isOpen(st, g)) return false;
  if (g.call) return rescued(ctx.R, g.id, g.call);
  return !!g.check(ctx, st);
}

// Call every sim step. ctx: { park, zoo, R, econ, crew, sky }. Events:
// { kind: 'brief', ch } · { kind: 'goal', goal, grant } · { kind: 'say', who, text }
// · { kind: 'snares' } · { kind: 'retry', goal } · { kind: 'end', ch, choice }.
export function stepStory(st, ctx, dt, time) {
  const R = ctx.R;
  R.storyMode = true;
  R.allow = allowed(st, ctx.park);
  R.random = st.ch >= CHAPTERS.length || !!st.done.redridge;
  const C = chapter(st);
  if (!C) return;
  if (st.briefed !== st.ch) { st.briefed = st.ch; st.events.push({ kind: 'brief', ch: st.ch }); }
  if (st.ended === st.ch) return; // waiting for the chapter's end to be read (and any choice made)
  st.t += dt;
  if (st.t < 1) return;
  st.t = 0;
  for (const g of C.goals) {
    if (goalDone(st, g.id) || !check(st, g, ctx)) continue;
    st.done[g.id] = true;
    const grant = g.grant || 0;
    if (grant) book(ctx.econ, ctx.park, 'grants', grant);
    st.events.push({ kind: 'goal', goal: g, grant });
    if (g.say) st.events.push({ kind: 'say', who: g.say[0], text: g.say[1] });
    if (g.id === 'ranger' && !st.snares.length) { st.snares = placeSnares(ctx.park); st.events.push({ kind: 'snares' }); }
  }
  // a story call that went out and did not come home is offered again later
  if (st.out && !R.call && !R.active) {
    if (!goalDone(st, st.out)) { st.retryAt = time + DAY * 0.4; st.events.push({ kind: 'retry', goal: C.goals.find((g) => g.id === st.out) }); }
    else st.retryAt = time + DAY * RESCUE.storyGap; // a breather before the next story call
    st.out = null;
  }
  if (R.call && R.call.storyId) st.out = R.call.storyId;
  if (R.active && R.active.storyId) st.out = R.active.storyId;
  // the next story call, in open hours
  const tod = ((time / DAY + 0.3) % 1 + 1) % 1;
  if (!R.call && !R.active && time >= st.retryAt && tod >= RESCUE.hours[0] && tod <= RESCUE.hours[1]) {
    const g = C.goals.find((x) => x.call && !goalDone(st, x.id) && isOpen(st, x));
    if (g) { offerCall(R, { ...g.call, story: true, storyId: g.id }, time); st.out = g.id; }
  }
  if (C.goals.every((g) => goalDone(st, g.id))) { st.ended = st.ch; st.events.push({ kind: 'end', ch: st.ch, choice: C.choice || null }); }
}
// After the chapter's end has been read: on to the next one.
export function nextChapter(st, choice) {
  if (st.ended !== st.ch) return;
  if (choice) st.choice = choice;
  st.ch++;
  if (st.ch >= CHAPTERS.length) st.events.push({ kind: 'free' });
}
// Clear a snare (a ranger walks out to it).
export function clearSnare(st, k) {
  const s = st.snares[k]; if (!s || s.cleared) return false;
  s.cleared = true; return true;
}
// A park from before the story (an older save): tick off, quietly, what it
// has already done.
export function catchUp(st, ctx) {
  for (let pass = 0; pass < 3; pass++) for (const g of CHAPTERS[0].goals) if (!st.done[g.id] && check(st, g, ctx)) st.done[g.id] = true;
  if (CHAPTERS[0].goals.every((g) => st.done[g.id])) { st.ch = 1; st.briefed = 0; }
  return st;
}

export function storyToSave(st) {
  return { ch: st.ch, done: Object.keys(st.done).filter((k) => st.done[k]), briefed: st.briefed, ended: st.ended, choice: st.choice, snares: st.snares.map((s) => [s.x, s.y, s.cleared ? 1 : 0]), retryAt: Math.round(st.retryAt) };
}
export function storyFromSave(s) {
  const st = makeStory();
  if (!s || typeof s !== 'object') return st;
  const ids = new Set(CHAPTERS.flatMap((C) => C.goals.map((g) => g.id)));
  st.ch = Number.isInteger(s.ch) ? Math.max(0, Math.min(CHAPTERS.length, s.ch)) : 0;
  for (const id of Array.isArray(s.done) ? s.done : []) if (ids.has(id)) st.done[id] = true;
  st.briefed = Number.isInteger(s.briefed) ? s.briefed : -1;
  st.ended = Number.isInteger(s.ended) ? s.ended : -1;
  st.choice = s.choice === 'yes' || s.choice === 'no' ? s.choice : null;
  st.snares = Array.isArray(s.snares) ? s.snares.filter((a) => Array.isArray(a) && Number.isInteger(a[0]) && Number.isInteger(a[1])).slice(0, 3).map(([x, y, c]) => ({ x, y, cleared: !!c })) : [];
  st.retryAt = Number.isFinite(s.retryAt) ? s.retryAt : 0;
  return st;
}

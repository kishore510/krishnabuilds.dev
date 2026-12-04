// The tutorial: one hint at a time, taught in play. Each hint waits for
// the moment it is about (`when`) and goes once its job is done (`done`)
// or the player puts it away. Pure: no DOM. ctx: { park, zoo, R, econ,
// crew, sky, story, ui: { did } }: did holds what the player has done
// so far (tapped an animal, opened a tab, sped up and so on).
const count = (park, kind) => { let n = 0; for (const o of park.objects.values()) if (o.kind === kind) n++; return n; };
export const HINTS = [
  { id: 'look', who: 'neema', text: 'Drag to look round, pinch (or +/−) to zoom. Tap a zebra to see how it is doing.', when: () => true, done: (c) => c.ui.did.animal },
  { id: 'trough', who: 'neema', text: 'Water first. Open Build, then drag a water trough into the zebras\' habitat.', when: (c) => count(c.park, 'trough') < 2, done: (c) => count(c.park, 'trough') >= 2 || count(c.park, 'pool') >= 1, point: 'build' },
  { id: 'speed', who: 'neema', text: 'Time only runs while you play. Try ▶▶ up top to hurry the day along.', when: () => true, done: (c) => c.ui.did.fast, point: 'speed' },
  { id: 'ticket', who: 'joseph', text: 'Visitors pay for everything. Tap the lodge by the gate to set the ticket price.', when: (c) => c.econ.visitorsTotal >= 3, done: (c) => c.ui.did.lodge || c.ui.did.visitorsTab },
  { id: 'vet', who: 'amani', text: 'Rescues need a vet hut. It is on the Rescue page of Build, and it must touch a trail.', when: (c) => !count(c.park, 'vet'), done: (c) => count(c.park, 'vet') > 0, point: 'build' },
  { id: 'call', who: 'neema', text: 'The radio! Tap the purple banner to hear the call.', when: (c) => !!c.R.call, done: (c) => c.ui.did.brief || !c.R.call },
  { id: 'ready', who: 'amani', text: 'A patient is well again. Tap the vet hut: give them a habitat, or a send-off to the wild.', when: (c) => c.R.ward.some((a) => a.ward.heal >= 1), done: (c) => !c.R.ward.some((a) => a.ward.heal >= 1) },
  { id: 'goals', who: 'neema', text: 'Your chapter\'s goals sit under the money. Tap them any time.', when: (c) => c.story && c.story.done.trough, done: (c) => c.ui.did.goals },
  { id: 'land', who: 'neema', text: 'The land over the river is for sale. Tap a For sale board to see it.', when: (c) => c.story && c.story.ch >= 1 && !c.park.land.has('woods'), done: (c) => c.ui.did.plot || c.park.land.has('woods') },
  { id: 'staff', who: 'amani', text: 'Hire keepers and a vet in the Money tab: they feed the animals and nurse the sick.', when: (c) => c.zoo.animals.length >= 9 && !c.crew.list.length, done: (c) => c.crew.list.length > 0 || c.ui.did.moneyTab },
];
// The hint to show now (or null). seen: { id: 1 } for those done or put away.
export function nextHint(seen, ctx) {
  for (const h of HINTS) {
    if (seen[h.id]) continue;
    if (h.done(ctx)) { seen[h.id] = 1; continue; }
    if (h.when(ctx)) return h;
  }
  return null;
}

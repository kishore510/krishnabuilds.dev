// The tutorial, taught in play one hint at a time and voiced by Ada. A step
// shows when its moment comes and goes when you have done it. Pure: no DOM.
import { CROPS, WATER } from './data.js';
import { stageIndex } from './crops.js';
import { weedStageIndex } from './weeds.js';
import { harvestable } from './harvest.js';

const wilting = (S) => S.plants.some((p) => stageIndex(p) >= 2 && p.stage !== 'over' && S.cells[p.y * 50 + Math.floor(p.x)].moist < WATER.wiltAt + ((CROPS[p.crop].thirst || 1) - 1) * 0.08);
const loosePull = (S) => S.couch.some((k) => k.shoots.some((s) => S.cells[k.y * 50 + Math.floor(s)]?.loose > 0));
export const STEPS = [
  { id: 'plan', say: 'Tap a bed in the plan to pick a row, then Side view to get down to it.' },
  { id: 'fork', say: 'That is turf. Take the Fork: drag down to push it in, then up to lever the soil over.' },
  { id: 'couch', say: 'See the white roots the fork lifted? That is couch. Pull tool: hold one and pull up slowly, and it comes out whole.', when: loosePull },
  { id: 'sow', say: 'Dug soil is ready for seed. Sow tool: drag along the row for a drill, then drag again to drop the seed.' },
  { id: 'home', say: 'When the light goes or your legs do, Go home. The week does the rest.' },
  { id: 'seeds', say: 'The trading hut sells seed: open the Seed tin. Onion sets and early potatoes go in about now.', when: (S) => S.week >= 10 || S.year > 1 },
  { id: 'water', say: 'Your plants are drooping: it is dry. Can tool: hold to pour along the row. It fills at the butt.', when: wilting },
  { id: 'hoe', say: 'Weed seedlings coming up. Hoe tool: skim it along the row just under the surface.', when: (S) => S.weeds.filter((w) => w.top && weedStageIndex(w) <= 1 && S.cells[w.y * 50 + Math.floor(w.x)].state !== 'turf').length >= 4 },
  { id: 'harvest', say: 'Something is ready! Harvest tool: tap a plant to pick it, or pull a root up slowly.', when: (S) => S.plants.some((p) => harvestable(S, p).ok && p.stage === 'ready') },
  { id: 'kitchen', say: 'Open the Kitchen: put what keeps in store and the rest on the swap table at the gate.', when: (S) => (S.basket?.length || 0) + (S.larder?.length || 0) > 0 },
];
// what a game event ticks off
const EVENTS = { goSide: 'plan', fork: 'fork', couch: 'couch', sow: 'sow', home: 'home', buy: 'seeds', pour: 'water', hoe: 'hoe', harvest: 'harvest', kitchen: 'kitchen' };
export function tutStep(S) {
  if (!S.tut || S.tut.off) return null;
  for (const st of STEPS) { if (S.tut.done[st.id]) continue; if (!st.when || st.when(S)) return st; }
  return null;
}
export function tutEvent(S, ev) {
  const id = EVENTS[ev];
  if (!id || !S.tut || S.tut.done[id]) return false;
  S.tut.done[id] = 1;
  return true;
}
export const tutLeft = (S) => STEPS.filter((s) => !S.tut?.done[s.id]).length;

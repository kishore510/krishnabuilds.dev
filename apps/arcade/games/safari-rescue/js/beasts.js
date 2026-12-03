// One door to every species' art: draw an animal, draw its portrait, and
// build the sprites up front so the first frame does not stutter.
import { drawRig, drawPortraitRig } from './rig.js';
import { ART as zebra } from './zebra.js';
import { ART as elephant } from './elephant.js';
import { ART as giraffe } from './giraffe.js';
import { ART as warthog } from './warthog.js';
import { ART as rhino } from './rhino.js';

export const ARTS = { zebra, elephant, giraffe, warthog, rhino };

export function drawAnimal(c, a, t, dt) { drawRig(c, a, ARTS[a.species] || zebra, t, dt); }
export function drawPortrait(c, a, w, h, t = 0) { drawPortraitRig(c, a, ARTS[a.species] || zebra, w, h, t); }
export function warmSprites() { for (const A of Object.values(ARTS)) { A.sprites('adult'); A.sprites('calf'); } }

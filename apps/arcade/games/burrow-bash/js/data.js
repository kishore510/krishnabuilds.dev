// Every tuning table for Burrow Bash, pure (no DOM): the garden's holes and
// tunnels, the critters, the day, the combo, the Shed.
export const W = 360, H_MIN = 600, H_MAX = 780;
// The play frame (fence band, then the holes, then the soil strip) is
// FRAME_H tall and sits at the bottom of the stage; taller phones get more sky.
export const FRAME_H = 540;
export const ROUND = 60; // a whole day, dawn to night, in seconds

// Nine holes, slightly staggered so the garden doesn't look like a grid.
export const HOLES = [
  { x: 70, y: 210 }, { x: 180, y: 196 }, { x: 290, y: 210 },
  { x: 62, y: 330 }, { x: 180, y: 318 }, { x: 298, y: 330 },
  { x: 72, y: 452 }, { x: 180, y: 440 }, { x: 288, y: 452 },
];
// Tunnels between neighbouring holes. A critter on its way runs along one,
// as a bump in the soil, before it pops up.
export const LINKS = [[0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [0, 3], [3, 6], [1, 4], [4, 7], [2, 5], [5, 8]];
export const NEIGHBOURS = HOLES.map((_, i) => LINKS.filter((l) => l.includes(i)).map((l) => (l[0] === i ? l[1] : l[0])));

// Timings, seconds.
export const TELE = 0.42; // the soil bump's run along the tunnel
export const RISE = 0.12; // popping up
export const DUCK = 0.16; // ducking back down
export const BONKED = 0.42; // seeing stars before sinking away
export const HOP = 0.5; // Skip's hop through the air to the next hole
export const QUICK = 0.36; // a bonk this soon after the pop is Quick (+50%)
export const STUN = 0.6; // after bonking Prickle, the mallet is stuck this long
export const CLANG_GRACE = 0.6; // after Tinhat's bucket flies, it stays up at least this long

export const CRITTERS = {
  dig: { name: 'Dig', pts: 10, stay: 1.25, hp: 1, how: 'One bonk.' },
  tin: { name: 'Tinhat', pts: 25, stay: 1.55, hp: 2, how: 'Two bonks: the bucket, then Tinhat.' },
  prickle: { name: 'Prickle', pts: 0, stay: 1.35, hp: 1, bad: true, how: 'Leave Prickle alone. Ouch!' },
  skip: { name: 'Skip', pts: 20, stay: 0.95, hp: 1, hops: true, how: 'Miss Skip and it hops to the next hole.' },
  gilt: { name: 'Gilt', pts: 60, stay: 0.72, hp: 1, how: 'Rare and quick. Worth six Digs.' },
};
export const KINDS = Object.keys(CRITTERS);
export const CAUGHT_BONUS = 10; // bonking Skip after its hop

// The day. Each part brings new critters; the spawn interval, the number up
// at once and how long they stay all ramp across the round and are capped.
export const DAY = [
  { id: 'dawn', name: 'Dawn', at: 0, mix: { dig: 1 } },
  { id: 'morning', name: 'Morning', at: 9, mix: { dig: 3, tin: 1.3 } },
  { id: 'noon', name: 'Noon', at: 21, mix: { dig: 3, tin: 1.2, prickle: 1.1, gilt: 0.22 } },
  { id: 'dusk', name: 'Dusk', at: 34, mix: { dig: 2.6, tin: 1.1, prickle: 1.2, skip: 1.4, gilt: 0.26 } },
  { id: 'night', name: 'Night', at: 47, mix: { dig: 2.4, tin: 1.1, prickle: 1.3, skip: 1.4, gilt: 0.4 }, rush: true },
];
export const PACE = {
  interval: [0.85, 0.44], // seconds between critters, dawn → dusk's end
  rushInterval: 0.32, // at night
  maxUp: [2, 5], // critters out at once
  stay: [1, 0.72], // stay multiplier
};

// The combo: bonks in a row. A whiff, a critter getting away or bonking
// Prickle ends it.
export const COMBO = [{ at: 0, mult: 1 }, { at: 5, mult: 2 }, { at: 12, mult: 3 }, { at: 22, mult: 4 }];

// Turnips banked from a round, spent in the Shed.
export const TURNIP_PER = 40; // points per turnip
export const turnipsFor = (score) => Math.floor(score / TURNIP_PER);

// The Shed: mallets (each its own look, sound and word) and ornaments for
// the garden you play in. Ornament positions are in frame coordinates
// (fence band, y 0-120) or sky coordinates (`sky: true`, from the top).
export const MALLETS = [
  { id: 'mallet', name: 'Garden Mallet', cost: 0, word: 'BONK!', head: '#c98b4a', handle: '#8a5a2b', note: 'Good old wood.' },
  { id: 'pan', name: 'Frying Pan', cost: 60, word: 'PANG!', head: '#3b3f4a', handle: '#6b4a2b', note: 'Rings like a bell.' },
  { id: 'squeak', name: 'Squeaky Hammer', cost: 140, word: 'SQUEAK!', head: '#ff5d8f', handle: '#ffd166', note: 'For the kind-hearted.' },
  { id: 'boot', name: 'Welly Boot', cost: 240, word: 'THWUMP!', head: '#3fa34d', handle: '#2f7a3a', note: 'Muddy and proud.' },
  { id: 'marrow', name: 'Prize Marrow', cost: 380, word: 'SPLOT!', head: '#7cc36a', handle: '#4f8a3c', note: 'Grown for the show.' },
  { id: 'gong', name: 'Gong Beater', cost: 560, word: 'BWONG!', head: '#ffcf5a', handle: '#7a4b9a', note: 'The loudest in the lane.' },
];
export const ORNAMENTS = [
  { id: 'sunflowers', name: 'Sunflowers', cost: 30, note: 'They turn to the sun.' },
  { id: 'gnome', name: 'Gnome', cost: 70, note: 'Keeps an eye on the holes.' },
  { id: 'birdbath', name: 'Bird Bath', cost: 110, note: 'A robin drops by.' },
  { id: 'bunting', name: 'Bunting', cost: 150, note: 'Across the sky.' },
  { id: 'scarecrow', name: 'Scarecrow', cost: 200, note: 'Waves at every combo.' },
  { id: 'beehive', name: 'Beehive', cost: 260, note: 'Bees in the daytime.' },
  { id: 'windmill', name: 'Windmill', cost: 330, note: 'Turns faster in the rush.' },
  { id: 'lanterns', name: 'Lanterns', cost: 420, note: 'Light the night.' },
];

export const HINTS = {
  first: 'Watch the soil: a bump runs to the hole a critter will pop from.',
  tin: 'Tinhat! Two bonks: one for the bucket, one for Tinhat.',
  prickle: 'Prickle the hedgehog. Leave it alone!',
  skip: 'Skip hops to the next hole if you miss. Catch it there for a bonus.',
  gilt: 'Gilt! Rare and quick. Worth six Digs.',
  combo: 'Five in a row: points x2. A miss or an escape ends the combo.',
  ouch: 'Ouch! Prickle stings, and your mallet is stuck for a moment.',
  whiff: 'An empty hole ends the combo. Wait for the bump to arrive.',
  night: 'Night falls: the rush! Everything is out.',
};

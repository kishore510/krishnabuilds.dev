// Every tuning table for Garden Snake, pure (no DOM): the bed, the pace of
// each instar, the food plants and the butterflies they raise, the robin,
// scoring and wingspans, the hints.
export const W = 360, H_MIN = 600, H_MAX = 780;
// The play frame (the hedge's foot, the bed, the soil strip) is FRAME_H tall
// and sits at the bottom of the stage; taller phones get more sky and hedge.
export const FRAME_H = 540;
// The bed: 15 x 21 cells of 22 px, inside the fence.
export const COLS = 15, ROWS = 21, CELL = 22;
export const BX = (W - COLS * CELL) / 2, BY = 22; // the bed's top left, in frame px
export const SOIL_TOP = BY + ROWS * CELL + 8; // the strip under the bed

// Five instars (skins). A molt comes after `at` leaves eaten in all; each one
// steps faster (seconds per cell), and the pace is capped at the last.
export const INSTARS = [
  { at: 0, step: 0.19, leaves: 2 },
  { at: 6, step: 0.17, leaves: 2 },
  { at: 13, step: 0.152, leaves: 3 },
  { at: 21, step: 0.138, leaves: 3 },
  { at: 30, step: 0.126, leaves: 3 },
];
export const START_LEN = 3;
export const MOLT_BONUS = 50; // x the new instar
export const TWIG_AT = 3; // the twig appears with the 4th instar (index 3)
export const QUEUE = 2; // turns that can wait for the next step

// Leaves: each lasts LEAF_LIFE seconds, browning over the last WILT, then
// withers and sprouts again elsewhere. A leaf eaten within FRESH of sprouting
// scores half as much again.
export const LEAF_LIFE = 15, WILT = 4, FRESH = 3.5;
export const HOST_SHARE = 0.5; // the egg's plant must be at least this share of the diet

// The food plants, in the order the Meadow opens them, each with the
// butterfly whose caterpillars eat it (real British pairs). `open` is how many
// kinds of butterfly you must have raised first. Cabbage leaves are big: +2.
export const PLANTS = [
  { id: 'nettle', name: 'Nettle', open: 0, pts: 10, grow: 1, bug: 'peacock' },
  { id: 'cabbage', name: 'Cabbage', open: 0, pts: 10, grow: 2, bug: 'largewhite' },
  { id: 'grass', name: 'Meadow grass', open: 0, pts: 10, grow: 1, bug: 'meadowbrown' },
  { id: 'trefoil', name: "Bird's-foot trefoil", open: 1, pts: 15, grow: 1, bug: 'commonblue' },
  { id: 'garlic', name: 'Garlic mustard', open: 2, pts: 15, grow: 1, bug: 'orangetip' },
  { id: 'holly', name: 'Holly', open: 3, pts: 20, grow: 1, bug: 'hollyblue' },
  { id: 'thistle', name: 'Thistle', open: 4, pts: 20, grow: 1, bug: 'paintedlady' },
  { id: 'buckthorn', name: 'Buckthorn', open: 5, pts: 25, grow: 1, bug: 'brimstone' },
  { id: 'carrot', name: 'Wild carrot', open: 6, pts: 25, grow: 1, bug: 'swallowtail' },
];
export const PLANT = Object.fromEntries(PLANTS.map((p) => [p.id, p]));
// The butterflies (and the moth a mixed diet makes), with the colours the art
// uses: wing ground, markings, and the caterpillar's own skin and spots.
export const BUGS = {
  peacock: { name: 'Peacock', plant: 'nettle', note: 'Eyes on every wing to startle birds.', wing: '#c8282e', mark: '#1f5fbf', edge: '#3a1a14', cat: '#2a2230', spot: '#e8e8f0', spiny: true },
  largewhite: { name: 'Large White', plant: 'cabbage', note: 'The cabbage patch’s oldest guest.', wing: '#f6f3ea', mark: '#2a2a2a', edge: '#b9b6ad', cat: '#c9d86a', spot: '#2a2a2a' },
  meadowbrown: { name: 'Meadow Brown', plant: 'grass', note: 'Flies even on grey summer days.', wing: '#8a5a34', mark: '#e8973a', edge: '#4a2f1c', cat: '#7cbf5a', spot: '#d8f0b0' },
  commonblue: { name: 'Common Blue', plant: 'trefoil', note: 'Sky blue above, freckled below.', wing: '#5b8ff0', mark: '#ffffff', edge: '#2a3f8a', cat: '#8fcf5a', spot: '#e2f7b8' },
  orangetip: { name: 'Orange-tip', plant: 'garlic', note: 'A first sign of spring.', wing: '#f7f4ec', mark: '#f28a1e', edge: '#6a7a5a', cat: '#7fb8a0', spot: '#f4f8f0' },
  hollyblue: { name: 'Holly Blue', plant: 'holly', note: 'Flutters high round hedges.', wing: '#a7b8f5', mark: '#4a5ab8', edge: '#3a3f70', cat: '#9ad15a', spot: '#e0f5b0' },
  paintedlady: { name: 'Painted Lady', plant: 'thistle', note: 'Flies here all the way from Africa.', wing: '#f08a3a', mark: '#2a1a14', edge: '#fff3e0', cat: '#3a3030', spot: '#f5d24a', spiny: true },
  brimstone: { name: 'Brimstone', plant: 'buckthorn', note: 'Wings shaped like a leaf.', wing: '#f5e04a', mark: '#f09a3a', edge: '#b8a030', cat: '#6fbf4a', spot: '#eaf7c8' },
  swallowtail: { name: 'Swallowtail', plant: 'carrot', note: 'Britain’s biggest, from the fens.', wing: '#f3d64a', mark: '#1f1a14', edge: '#3a8ad8', cat: '#9ad86a', spot: '#f07a1a', bands: true },
  angleshades: { name: 'Angle Shades', plant: null, note: 'A moth that eats almost anything.', wing: '#b89a7a', mark: '#5a8a5a', edge: '#5a3f2a', cat: '#8ab85a', spot: '#d8eab0', moth: true },
};
export const BUG_ORDER = ['peacock', 'largewhite', 'meadowbrown', 'commonblue', 'orangetip', 'hollyblue', 'paintedlady', 'brimstone', 'swallowtail', 'angleshades'];
export const plantsOpen = (raisedKinds) => PLANTS.filter((p) => p.open <= raisedKinds).map((p) => p.id);

// Wingspan from the caterpillar's length when it pupates.
export const WINGS = [{ len: 0, name: 'Small' }, { len: 28, name: 'Fine' }, { len: 36, name: 'Grand' }];
export const wingsFor = (len) => (len >= WINGS[2].len ? 3 : len >= WINGS[1].len ? 2 : 1);
export const PUPA_PER_SEG = 10; // pupating scores this per segment
export const TRUE_BONUS = 200; // ...and this if it became its egg's butterfly

// The robin: from the 3rd instar it lands somewhere on your body. Its shadow
// (a 3 x 3 patch) shows for SHADOW seconds first. If the head is under it the
// life ends; anything else under it, to the tail, is pecked off.
export const ROBIN = {
  from: 2, // instar index
  gap: [[0, 0], [0, 0], [9, 12], [7.5, 10], [6, 8]], // seconds between visits, per instar
  shadow: 1.6, land: 0.35, leave: 0.6, minLen: 7, keep: 3,
};

export const HINTS = {
  first: 'Swipe to steer. Eat leaves to grow; keep off the fence and yourself.',
  host: 'Eat mostly one plant (half or more) to become its butterfly.',
  molt: 'A molt! A new skin, a little faster.',
  wilt: 'Leaves wither after a while and sprout elsewhere.',
  robin: 'A robin’s shadow! Keep your head out from under it.',
  pecked: 'The robin took your tail. Shorter, but alive.',
  twig: 'A twig! Crawl onto it to pupate, or eat more for bigger wings.',
  fresh: 'Fresh leaves (just sprouted) score half as much again.',
};

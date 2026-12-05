// Every tuning table for Koala Climb, pure (no DOM), shared by the rules
// (climb.js), the tests and the page.

// The stage: 360 logical px wide, 560-760 tall following the phone's shape.
export const W = 360, H_MIN = 560, H_MAX = 760;
// The koala sits this far above the bottom edge; everything above it is
// warning time.
export const KOALA_FROM_BOTTOM = 175;
export const TRUNK_W = 132;                 // the trunk, centred
export const PX_PER_M = 30;                 // 30 world px climbed = 1 metre
export const STEP = 1 / 120;                // fixed rules step

// Easy and Hard: start speed, top speed (a hard cap, so the climb never
// outruns a switch), how fast speed rises per metre, and the reaction time
// every hazard pattern is spaced by.
export const DIFF = {
  easy: { name: 'Easy', note: 'A steady climb', v0: 120, vMax: 270, ramp: 0.2, react: 0.6, lives: 3 },
  hard: { name: 'Hard', note: 'A gale of a climb', v0: 150, vMax: 320, ramp: 0.24, react: 0.47, lives: 3 },
};

// Swapping sides takes this long on screen; for the rules you are on the
// new side once half of it has passed.
export const SWITCH = { t: 0.16 };
// A leap lifts the koala off the bark: branches, hollows, magpies and gusts
// pass under it; falling gumnuts still hit. It costs one spring.
export const LEAP = { t: 0.52, boost: 1.35, maxSprings: 3, leavesPerSpring: 8 };
// A slip costs a paw: a moment of grace, and the climb slows.
export const SLIP = { invuln: 1.5, slowT: 0.7, slowTo: 0.3 };
// Munch streak: leaves eaten close together multiply the leaves you bank.
export const STREAK = { window: 2.4, steps: [[0, 1], [5, 2], [12, 3]] };

// Hazards. `span` is how much climb a pattern takes (px), `cyc` etc. are the
// possum's timings, `trig` the gumnut's drop distance above the koala.
export const NUT = { trig: 330, shake: 0.45, fall: 160 };
export const POSSUM = { cyc: 2.4, inT: 1.3, peek: 0.45 };   // out for cyc - inT, eyes glow `peek` before
export const MAGPIE = { warn: 1.15, swoop: 0.45 };
export const GUST = { warn: 1.2 };

// The tree, bottom to top. `from` is in metres. Each band adds hazards
// (`mix` weights) and has its own sky, weather and song.
export const BANDS = [
  { id: 'gully', name: 'Fern Gully', from: 0, song: 'gully', weather: 'motes',
    blurb: 'Ferns, morning light, and branches to dodge.',
    mix: { branch: 5, zig: 2, leafrun: 3, bait: 2 } },
  { id: 'canopy', name: 'Gum Canopy', from: 120, song: 'canopy', weather: 'petals',
    blurb: 'Gumnuts shake loose up here. Watch the twigs above you.',
    mix: { branch: 4, zig: 3, leafrun: 2, bait: 2, nut: 3, blossom: 1 } },
  { id: 'mist', name: 'Mist Crown', from: 300, song: 'mist', weather: 'mist',
    blurb: 'Grumpy possums nap in the hollows. Pass when they duck in.',
    mix: { branch: 3, zig: 3, leafrun: 2, bait: 2, nut: 2, hollow: 3, blossom: 1 } },
  { id: 'storm', name: 'Storm Boughs', from: 520, song: 'storm', weather: 'rain',
    blurb: 'Magpies guard the boughs and the wind shoves you about.',
    mix: { branch: 3, zig: 3, leafrun: 2, bait: 2, nut: 2, hollow: 2, magpie: 3, gust: 2, blossom: 1 } },
  { id: 'stars', name: 'Star Crown', from: 800, song: 'stars', weather: 'stars',
    blurb: 'The top of the old gum, under the stars. It goes on as long as you do.',
    mix: { branch: 3, zig: 3, leafrun: 2, bait: 2, nut: 2, hollow: 2, magpie: 2, gust: 2, blossom: 1 } },
];
export function bandAt(metres) { let b = 0; for (let i = 0; i < BANDS.length; i++) if (metres >= BANDS[i].from) b = i; return b; }

// Friends of the tree, two per band, for the Field Guide. One shows up at
// most once a band, more often the ones you haven't met.
export const CRITTERS = [
  { id: 'wren', band: 0, name: 'Blue Wren', fact: 'Tiny, loud and very proud of its tail.' },
  { id: 'frog', band: 0, name: 'Tree Frog', fact: 'Sticky toes. Thinks you climb rather slowly.' },
  { id: 'lorikeet', band: 1, name: 'Lorikeet', fact: 'Every colour at once, and always mid-sentence.' },
  { id: 'glider', band: 1, name: 'Sugar Glider', fact: 'Jumps first, works out the landing later.' },
  { id: 'boobook', band: 2, name: 'Boobook Owl', fact: 'Says its own name all night long.' },
  { id: 'flyfox', band: 2, name: 'Flying Fox', fact: 'Hangs about in the mist, upside down, smiling.' },
  { id: 'kookaburra', band: 3, name: 'Kookaburra', fact: 'Laughs at the thunder. Laughs at you too.' },
  { id: 'cicada', band: 3, name: 'Green Cicada', fact: 'Loudest thing in the tree, for its size.' },
  { id: 'firefly', band: 4, name: 'Firefly', fact: 'Lights the way up when the moon hides.' },
  { id: 'frogmouth', band: 4, name: 'Frogmouth', fact: 'Pretends to be a branch. It is very good at it.' },
];

// The wardrobe, bought with banked gum leaves.
export const FURS = [
  { id: 'grey', name: 'Bush grey', cost: 0, body: '#9aa3ab', belly: '#eef0ee', ear: '#e9c8c2', dark: '#59626a' },
  { id: 'cocoa', name: 'Cocoa', cost: 40, body: '#9b7258', belly: '#f2e2cc', ear: '#f0c7b0', dark: '#5f4231' },
  { id: 'snow', name: 'Snow gum', cost: 70, body: '#e4e9ee', belly: '#ffffff', ear: '#f6c9cf', dark: '#8e9aa6' },
  { id: 'ember', name: 'Ember', cost: 110, body: '#d9774a', belly: '#ffe2bf', ear: '#ffc2a0', dark: '#8a3f22' },
  { id: 'dusk', name: 'Dusk', cost: 150, body: '#6f78b8', belly: '#dfe2ff', ear: '#f3b8d8', dark: '#3c4378' },
  { id: 'wattle', name: 'Wattle gold', cost: 220, body: '#e8b93a', belly: '#fff4c8', ear: '#ffd6a0', dark: '#9a7216' },
];
export const HATS = [
  { id: 'none', name: 'No hat', cost: 0 },
  { id: 'leaves', name: 'Leaf crown', cost: 30 },
  { id: 'beanie', name: 'Beanie', cost: 60 },
  { id: 'flower', name: 'Gum blossom', cost: 90 },
  { id: 'goggles', name: 'Flying goggles', cost: 130 },
  { id: 'party', name: 'Party hat', cost: 180 },
];
export const UPGRADES = [
  { id: 'paw', name: 'Fourth paw', text: 'Start with 4 paws instead of 3.', cost: 120 },
  { id: 'spring', name: 'Spring in the step', text: 'Start each climb with 2 springs.', cost: 90 },
  { id: 'appetite', name: 'Big appetite', text: '6 leaves fill a spring instead of 8.', cost: 150 },
];

// One-line hints, shown the first time each thing appears (the game slows).
export const HINTS = {
  start: 'Tap the left or right half to swap sides of the trunk.',
  branch: 'Branch ahead! Be on the other side when it reaches you.',
  leaf: 'Gum leaves! Eat them: 8 fill a spring, and they buy hats.',
  leap: 'Spring ready! Tap your own side (or swipe up) to leap over a branch.',
  nut: 'A gumnut shakes above you: get out from under it. Leaping won’t help.',
  blossom: 'A blossom fills a whole spring.',
  hollow: 'A possum hollow. Pass while it’s ducked in, or swap sides.',
  magpie: 'A magpie picks your side when it calls. Swap sides, or leap!',
  gust: 'Wind! The gust will shove you across. Leap to stay put.',
  critter: 'A friend of the tree! Climb past it to add it to your Field Guide.',
  streak: 'Munch streak! Leaves eaten quickly count double.',
};

// Jungle Runner tuning tables. Pure data: no DOM, safe to import from node tests.

export const H = 450;          // logical canvas height (width follows the screen, 640-1000)
export const G = 360;          // y of the ground line
export const PX_PER_M = 40;    // world pixels per metre shown on the HUD

// Runner physics, in pixels and seconds. A full held jump rises 156 px and
// stays up ~0.69 s; a quick tap is cut to a ~90 px hop; one double jump.
export const PHYS = {
  gravity: 2600, jumpV: 900, cutV: 450, doubleV: 760,
  coyote: 0.09, buffer: 0.14,           // late and early jump forgiveness
  slideMin: 0.42, slideMax: 1.1, fastFall: 1300,
  standH: 62, slideH: 30, halfW: 14, slideHalfW: 20, footHalf: 7,
  fallDepth: 60, invuln: 1.4, glideFall: 120,
  air: 0.69,                            // full-jump air time, used for spacing
};

// Hazards. `w`/`h` are the hit box; `low` ones hang above the ground and are
// slid under (box from G-bottom-h to G-bottom). Movers close in at `vx` once
// they are `trig` px ahead and are telegraphed with a "!".
export const HAZ = {
  log:     { w: 46, h: 30, answer: 'jump' },
  thorns:  { w: 72, h: 38, answer: 'jump' },
  stump:   { w: 40, h: 84, answer: 'jump', tall: true },
  gap:     { answer: 'jump' },
  branch:  { w: 62, h: 110, bottom: 44, answer: 'slide', low: true },
  bird:    { w: 38, h: 22, bottom: 46, answer: 'slide', low: true, vx: 170, trig: 900 },
  boulder: { w: 42, h: 42, answer: 'jump', vx: 150, trig: 900 },
  vine:    { answer: 'swing' },
};
export const HINTS = {
  log: 'Tap to jump the log',
  stump: 'Hold jump to leap higher',
  gap: 'Jump the gap! Tap again in the air to double jump',
  branch: 'Slide under branches: hold the left side (or ▼)',
  bird: 'Dart-birds fly at head height. Slide under them (left side)!',
  thorns: 'Thorn bushes are wide. Jump early!',
  boulder: 'Boulders roll at you fast. Jump them!',
  vine: 'Jump into a vine to swing across. Tap to let go early',
  magnet: 'Magnet: starfruit flies to you',
  glider: 'Glider leaf: hold jump in the air to float',
  dash: 'Dash: smash straight through everything',
};

// Biomes: palette, scenery style, weather, song.
export const BIOMES = {
  canopy:   { name: 'Sunrise Canopy', sky: ['#ff9a5a', '#ffc46b', '#ffe8a8'], sun: '#fff1b0', far: '#7fb069', mid: '#3f8f4f', near: '#256d3a', ground: '#6b3f1f', path: '#a8693a', rim: '#ffd166', leaf: '#4fbf5a', accent: '#ffb703', trees: 'fig', weather: 'pollen', song: 'canopy' },
  mangrove: { name: 'Mangrove Mist', sky: ['#5b3c8f', '#b0609b', '#ffb38a'], sun: '#ffe0c2', far: '#7c6fb0', mid: '#3f6f8f', near: '#245a63', ground: '#2f4b46', path: '#4f7a6a', rim: '#9df2d0', leaf: '#3fbf9f', accent: '#ff8fab', trees: 'mangrove', weather: 'fireflies', song: 'mangrove', water: '#2a7f8f' },
  ruins:    { name: 'Sunstone Ruins', sky: ['#ff7b54', '#ffb26b', '#ffd56f'], sun: '#fff4d6', far: '#d98c5f', mid: '#b5643c', near: '#7f3b2a', ground: '#5c2a1d', path: '#c97a4a', rim: '#ffe29a', leaf: '#8fbf3f', accent: '#ffd23f', trees: 'ruin', weather: 'dust', song: 'ruins' },
  falls:    { name: 'Thunder Falls', sky: ['#2b5d8f', '#4fa3c7', '#a8e6f0'], sun: '#e8fbff', far: '#5f9fb8', mid: '#2f7a7a', near: '#1f5a50', ground: '#2a3f3a', path: '#4f6f5f', rim: '#c8fff0', leaf: '#3fcf8f', accent: '#7af0ff', trees: 'palm', weather: 'rain', song: 'falls', water: '#3fa7d6' },
  ember:    { name: 'Ember Grove', sky: ['#1a1240', '#5a1f5f', '#c2414f'], sun: '#ffb86b', far: '#4a2a5f', mid: '#3a1f45', near: '#2a1230', ground: '#1f0f1f', path: '#5f2a3a', rim: '#ff9f5a', leaf: '#ff6b3d', accent: '#ff5d8f', trees: 'ember', weather: 'embers', song: 'ember', night: true },
};
export const BIOME_ORDER = ['canopy', 'mangrove', 'ruins', 'falls', 'ember'];

// Trails: fixed seeded courses on the map. `react` is the spare time (s)
// between clearing one hazard and needing to answer the next; `mix` weights
// what the generator places; `powers` lists the power-ups that can drop.
export const TRAILS = [
  { id: 'firstlight', name: 'First Light',       biome: 'canopy',   len: 650,  speed: [310, 360], react: 0.55, mix: { log: 3, gap: 2 }, powers: [], seed: 11, map: [0.1, 0.72] },
  { id: 'fighollow',  name: 'Fig Hollow',        biome: 'canopy',   len: 800,  speed: [330, 390], react: 0.5,  mix: { log: 3, gap: 2, stump: 2 }, powers: ['magnet'], seed: 23, map: [0.2, 0.42] },
  { id: 'crossing',   name: 'Mangrove Crossing', biome: 'mangrove', len: 850,  speed: [340, 400], react: 0.48, mix: { log: 2, gap: 2, branch: 3, stump: 1 }, powers: ['magnet'], seed: 37, map: [0.3, 0.7] },
  { id: 'heron',      name: 'Dart-bird Flats',   biome: 'mangrove', len: 900,  speed: [350, 420], react: 0.46, mix: { log: 2, gap: 2, branch: 2, bird: 3 }, powers: ['magnet', 'glider'], seed: 41, map: [0.41, 0.38] },
  { id: 'steps',      name: 'Sunstone Steps',    biome: 'ruins',    len: 950,  speed: [360, 430], react: 0.45, mix: { stump: 2, thorns: 3, gap: 2, branch: 2, log: 1 }, powers: ['magnet', 'glider'], seed: 53, map: [0.5, 0.68] },
  { id: 'court',      name: 'Rolling Court',     biome: 'ruins',    len: 1000, speed: [370, 450], react: 0.43, mix: { boulder: 3, thorns: 2, bird: 2, gap: 1, stump: 1 }, powers: ['magnet', 'glider', 'dash'], seed: 67, map: [0.6, 0.36] },
  { id: 'mistfall',   name: 'Mistfall Ledge',    biome: 'falls',    len: 1050, speed: [380, 460], react: 0.42, mix: { vine: 3, gap: 2, branch: 2, log: 2 }, powers: ['glider', 'dash'], seed: 79, map: [0.7, 0.66] },
  { id: 'thunder',    name: 'Thunder Swing',     biome: 'falls',    len: 1150, speed: [390, 480], react: 0.4,  mix: { vine: 3, gap: 2, bird: 2, boulder: 1, stump: 2 }, powers: ['magnet', 'glider', 'dash'], seed: 83, map: [0.79, 0.34] },
  { id: 'cinder',     name: 'Cinder Path',       biome: 'ember',    len: 1200, speed: [400, 500], react: 0.38, mix: { thorns: 2, boulder: 2, bird: 2, branch: 2, gap: 2, vine: 1, stump: 1 }, powers: ['magnet', 'glider', 'dash'], seed: 97, map: [0.87, 0.64] },
  { id: 'crown',      name: 'Ember Crown',       biome: 'ember',    len: 1500, speed: [420, 540], react: 0.36, mix: { log: 1, thorns: 2, stump: 2, gap: 2, branch: 2, bird: 2, boulder: 2, vine: 2 }, powers: ['magnet', 'glider', 'dash'], seed: 101, map: [0.93, 0.3] },
];
export const FRUIT_GOAL = 0.75;      // second star: this share of the trail's starfruit
export const WILD = { speed: 1.14, react: 0.85, fruit: 2 }; // replays of cleared trails
export const STAR_BONUS = 25;        // starfruit for each newly earned star

// The endless run cycles through every biome; the daily run is an endless
// run on a course seeded by the date.
export const ENDLESS = {
  biomeLen: 700,                     // metres per biome
  speed0: 320, speedMax: 620, speedK: 1 / 45000, // speed = max - (max - s0) * exp(-k * x)
  react0: 0.5, react1: 0.3,
  mixes: {
    canopy:   { log: 3, gap: 2, stump: 2 },
    mangrove: { log: 2, gap: 2, branch: 3, bird: 2 },
    ruins:    { thorns: 3, stump: 2, boulder: 2, branch: 1, gap: 1 },
    falls:    { vine: 3, gap: 2, bird: 2, log: 1, branch: 1 },
    ember:    { thorns: 2, boulder: 2, bird: 2, branch: 2, gap: 2, vine: 1, stump: 1 },
  },
  powers: ['magnet', 'glider', 'dash'],
  heartEvery: 900,                   // metres between heart pickups
};
export const DAILY = { bonus: 30, perStreak: 10, maxBonus: 100 };

// Power-ups: seconds at upgrade level 0..3.
export const POWERS = {
  magnet: { name: 'Magnet', color: '#ff4d6d', dur: [7, 9, 11, 14] },
  glider: { name: 'Glider leaf', color: '#3ddc97', dur: [7, 9, 11, 14] },
  dash:   { name: 'Dash', color: '#ffbe0b', dur: [3, 3.8, 4.6, 5.5] },
};
export const UPGRADES = [
  { id: 'magnet', name: 'Stronger magnet', blurb: 'Magnet lasts longer', cost: [60, 140, 260] },
  { id: 'glider', name: 'Wider leaf', blurb: 'Glider leaf lasts longer', cost: [60, 140, 260] },
  { id: 'dash', name: 'Longer dash', blurb: 'Dash lasts longer', cost: [80, 180, 320] },
  { id: 'heart', name: 'Extra heart', blurb: 'Start every run with 4 hearts', cost: [400] },
];

// Outfits: cosmetic. fur/belly colours, scarf colour and a hat style.
export const OUTFITS = [
  { id: 'scout',   name: 'Scout',        cost: 0,   fur: '#b5652d', belly: '#ffd9a8', scarf: '#ff4d6d', hat: 'none' },
  { id: 'leaf',    name: 'Leaf cap',     cost: 80,  fur: '#b5652d', belly: '#ffd9a8', scarf: '#ffbe0b', hat: 'leaf' },
  { id: 'flower',  name: 'Flower crown', cost: 120, fur: '#d98a4e', belly: '#fff0d0', scarf: '#c77dff', hat: 'flowers' },
  { id: 'pilot',   name: 'Sky pilot',    cost: 180, fur: '#8a5a3c', belly: '#f3d2a8', scarf: '#4cc9f0', hat: 'goggles' },
  { id: 'snow',    name: 'Snow monkey',  cost: 240, fur: '#e8e2da', belly: '#ffd0c8', scarf: '#3a86ff', hat: 'beanie' },
  { id: 'ember',   name: 'Ember',        cost: 320, fur: '#5a2a2a', belly: '#ff9f5a', scarf: '#ff6b3d', hat: 'horns' },
  { id: 'golden',  name: 'Golden',       cost: 600, fur: '#f4b400', belly: '#fff3b0', scarf: '#ffffff', hat: 'crown' },
];

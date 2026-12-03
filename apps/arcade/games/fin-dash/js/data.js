// Fin Dash tuning tables. Pure data: no DOM, safe to import from node tests.

export const H = 450;          // logical canvas height (width follows the screen, 640-1000)
export const TOP = 44;         // the surface: the fish can't swim above this
export const G = 400;          // the seabed line
export const PX_PER_M = 30;    // world pixels per metre shown on the HUD

// Swimming, in pixels and seconds. Gravity pulls the fish down, the water's
// drag gives it a gentle terminal sink (gravity / drag = 231 px/s), and a tap
// sets its speed to `swimV`: one tap rises ~55 px over ~0.36 s.
// `climb` is the steady rate the course generator assumes a player can rise
// at (tapping about four times a second; the real limit is ~250 px/s), and
// `sinkSafe` scales how far it lets the lane drop: that share of what the fish
// sinks from a standstill, so every lane change has spare room.
export const PHYS = {
  gravity: 600, drag: 2.6, swimV: -360,
  r: 12,                       // the fish's hit circle (its body is drawn larger)
  bounce: 150,                 // a nudge up off the sand
  invuln: 1.5, knock: 230,     // after a hit
  climb: 150, sinkSafe: 0.75,
  near: 16,                    // clearance (px) that counts as a near miss
  currentAcc: 380,             // push of an up- or down-current
};

// Hazards. Every pattern is built around a safe lane (a band at least the
// pattern's `gap` wide), so there is always a way through without timing.
//   gate:   reef columns from the surface and the seabed with a gap
//   urchin: a spiky ball, alone or as a pair around the lane
//   jelly:  bobs up and down, its whole travel kept off the lane
//   puffer: swells to `r1` when the fish comes within `trig` px
//   eel:    lunges from the surface or seabed on a cycle, never into the lane
//   current: a column of water that pushes up or down (no damage)
export const HAZ = {
  gate:    { w: 64 },
  urchin:  { r: 17 },
  jelly:   { r: 15, tail: 26 },                 // bell circle plus a tentacle capsule below it
  puffer:  { r0: 15, r1: 36, trig: 260, wobble: 0.28, swell: 0.3, hold: 1.6 },
  eel:     { r: 11, period: 2.6, warn: 0.7, out: 0.55, back: 0.45 },
  current: { w: [150, 230] },
};
export const HINTS = {
  gate: 'Tap to swim up. Let go to sink',
  urchin: 'Urchins sting! Swim around them',
  jelly: 'Jellies bob up and down. Pass where they can’t reach',
  puffer: 'Puffers swell when you come close. Give them room',
  eel: 'When the eyes glow, an eel lunges. Pass the far side, or slip by while it hides',
  current: 'Currents push you up or down. Swim with them for pearls',
  magnet: 'Magnet shell: pearls swim to you',
  shield: 'Bubble: it soaks up one bump',
  surge: 'Surge: rush through everything!',
};

// Zones: palette, scenery style, weather, song. `water` runs surface to seabed.
export const ZONES = {
  shallows: { name: 'Sunlit Shallows', water: ['#7cf0e0', '#2fc1cf', '#1a86ad'], light: '#fffbe0', far: '#5fc9cf', mid: '#2fa3b5', near: '#1b7d96', sand: '#f6d9a0', sandDark: '#d9b06f', plant: '#3ddc97', accent: '#ffd166', gate: 'rock', gateCol: '#e8a96a', weather: 'motes', song: 'shallows' },
  kelp:     { name: 'Kelp Forest', water: ['#a6e8a0', '#4fae84', '#1f6258'], light: '#f4ffd0', far: '#6fbf8a', mid: '#3a8f6a', near: '#22644f', sand: '#d6c08a', sandDark: '#a88d55', plant: '#9bd447', accent: '#ffcf5a', gate: 'kelp', gateCol: '#8a7a5a', weather: 'drift', song: 'kelp' },
  coral:    { name: 'Coral Gardens', water: ['#8fd3ff', '#5a8cf0', '#4a3fb0'], light: '#fff0fa', far: '#7b9cf5', mid: '#9d6bd8', near: '#d8579a', sand: '#ffdcc8', sandDark: '#e8a98f', plant: '#ff6fa8', accent: '#ff9f1c', gate: 'coral', gateCol: '#ff7a5c', weather: 'spawn', song: 'coral' },
  wreck:    { name: 'Rusthull Wreck', water: ['#7fc4ba', '#3f7f84', '#203f4c'], light: '#e8fff6', far: '#5a8f8f', mid: '#3f6670', near: '#2c4a55', sand: '#b5a083', sandDark: '#86735a', plant: '#7fcf9a', accent: '#ffb35a', gate: 'hull', gateCol: '#a8613a', weather: 'silt', song: 'wreck' },
  trench:   { name: 'Glow Trench', water: ['#3a4fb0', '#1d2170', '#0b0a2e'], light: '#b8c8ff', far: '#2f378a', mid: '#24296c', near: '#1a1c4f', sand: '#3f3470', sandDark: '#2a2250', plant: '#c77dff', accent: '#7af0ff', gate: 'crystal', gateCol: '#5a4fc0', weather: 'snow', song: 'trench', dark: true },
};
export const ZONE_ORDER = ['shallows', 'kelp', 'coral', 'wreck', 'trench'];

// Dives: fixed seeded courses on the map. `speed` ramps from first to second
// value along the dive; `gap` is the safe lane's width (start, end); `react`
// is the spare time (s) between one pattern and the next; `squeeze` is the
// chance a one-sided pattern gets a partner across the lane; `mix` weights
// the patterns; `powers` lists what can drop.
export const DIVES = [
  { id: 'firstbubbles', name: 'First Bubbles',  zone: 'shallows', len: 420, speed: [190, 215], gap: [170, 150], react: 0.75, mix: { gate: 1 }, powers: [], seed: 13, map: [0.09, 0.2] },
  { id: 'sandbar',      name: 'Sandbar Run',    zone: 'shallows', len: 520, speed: [200, 230], gap: [155, 138], react: 0.7, mix: { gate: 3, urchin: 2 }, powers: ['magnet'], seed: 29, map: [0.2, 0.36] },
  { id: 'kelplanes',    name: 'Kelp Lanes',     zone: 'kelp',     len: 600, speed: [210, 240], gap: [150, 132], react: 0.66, mix: { gate: 3, current: 2, urchin: 1 }, powers: ['magnet'], seed: 31, map: [0.3, 0.22] },
  { id: 'swaying',      name: 'Swaying Deep',   zone: 'kelp',     len: 660, speed: [215, 248], gap: [146, 128], react: 0.62, mix: { gate: 2, jelly: 3, current: 1, urchin: 1 }, powers: ['magnet', 'shield'], seed: 43, map: [0.4, 0.4] },
  { id: 'garden',       name: 'Coral Garden',   zone: 'coral',    len: 720, speed: [220, 255], gap: [142, 124], react: 0.6, mix: { gate: 3, puffer: 3, urchin: 1 }, powers: ['magnet', 'shield'], seed: 59, map: [0.5, 0.26] },
  { id: 'parade',       name: 'Puffer Parade',  zone: 'coral',    len: 780, speed: [228, 262], gap: [138, 120], react: 0.58, mix: { puffer: 3, jelly: 2, gate: 2, urchin: 1 }, powers: ['magnet', 'shield', 'surge'], seed: 61, map: [0.6, 0.44] },
  { id: 'rusthull',     name: 'Rusthull',       zone: 'wreck',    len: 840, speed: [232, 270], gap: [128, 110], react: 0.56, mix: { eel: 3, gate: 3, current: 1, urchin: 1 }, powers: ['magnet', 'shield', 'surge'], seed: 71, map: [0.7, 0.28] },
  { id: 'eelalley',     name: 'Eel Alley',      zone: 'wreck',    len: 900, speed: [238, 278], gap: [124, 106], react: 0.54, mix: { eel: 3, puffer: 2, urchin: 2, gate: 2 }, powers: ['magnet', 'shield', 'surge'], seed: 83, map: [0.79, 0.48] },
  { id: 'glowdrop',     name: 'Glow Drop',      zone: 'trench',   len: 960, speed: [242, 285], gap: [122, 104], react: 0.52, mix: { jelly: 3, eel: 2, gate: 2, current: 1 }, powers: ['magnet', 'shield', 'surge'], seed: 97, map: [0.87, 0.3] },
  { id: 'lantern',      name: 'Lantern Deep',   zone: 'trench',   len: 1100, speed: [248, 295], gap: [120, 100], react: 0.5, mix: { gate: 2, urchin: 1, jelly: 2, puffer: 2, eel: 2, current: 1 }, powers: ['magnet', 'shield', 'surge'], seed: 101, map: [0.93, 0.56] },
];
export const PEARL_GOAL = 0.75;      // second star: this share of the dive's pearls
export const RIPTIDE = { speed: 1.14, react: 0.85, gap: 0.97, pearls: 2 }; // replays of cleared dives
export const STAR_BONUS = 25;        // pearls for each newly earned star

// Open water (endless) swims down through every zone; the daily dive is open
// water on a course seeded by the date.
export const ENDLESS = {
  zoneLen: 500,                      // metres per zone
  speed0: 205, speedMax: 340, speedK: 1 / 30000, // speed = max - (max - s0) * exp(-k * x)
  gap0: 160, gap1: 108,
  react0: 0.7, react1: 0.42,
  squeeze0: 0.2, squeeze1: 0.8,
  mixes: {
    shallows: { gate: 3, urchin: 2 },
    kelp:     { gate: 2, jelly: 2, current: 2, urchin: 1 },
    coral:    { gate: 2, puffer: 3, urchin: 1, jelly: 1 },
    wreck:    { eel: 3, gate: 2, puffer: 1, urchin: 1, current: 1 },
    trench:   { jelly: 2, eel: 2, gate: 2, puffer: 1, urchin: 1 },
  },
  powers: ['magnet', 'shield', 'surge'],
  heartEvery: 650,                   // metres between heart pickups
};
export const DAILY = { bonus: 30, perStreak: 10, maxBonus: 100 };

// Power-ups: seconds at upgrade level 0..3.
export const POWERS = {
  magnet: { name: 'Magnet shell', color: '#ff4d6d', dur: [7, 9, 11, 14] },
  shield: { name: 'Bubble', color: '#7af0ff', dur: [8, 11, 14, 18] },
  surge:  { name: 'Surge', color: '#ffbe0b', dur: [2.6, 3.2, 3.9, 4.8], speed: 1.45 },
};
export const UPGRADES = [
  { id: 'magnet', name: 'Stronger magnet', blurb: 'The magnet shell lasts longer', cost: [60, 140, 260] },
  { id: 'shield', name: 'Tougher bubble', blurb: 'The bubble lasts longer', cost: [60, 140, 260] },
  { id: 'surge', name: 'Longer surge', blurb: 'Surge lasts longer', cost: [80, 180, 320] },
  { id: 'heart', name: 'Extra heart', blurb: 'Start every dive with 4 hearts', cost: [400] },
];

// Fish: cosmetic. Body, belly and fin colours, a pattern, a fin style and a
// body shape (length and height relative to the first fish).
export const FISH = [
  { id: 'sunfin',  name: 'Sunfin',    cost: 0,   body: '#ffb703', belly: '#fff1c2', fin: '#ff7b29', pat: 'none',    patCol: '#ff9f1c', fins: 'fan',   len: 1,    ht: 1 },
  { id: 'mint',    name: 'Mint',      cost: 80,  body: '#5fe0b5', belly: '#e8fff6', fin: '#ff7aa8', pat: 'stripes', patCol: '#2fb38a', fins: 'fan',   len: 1,    ht: 1 },
  { id: 'plum',    name: 'Plum puff', cost: 120, body: '#9b5de5', belly: '#f1d6ff', fin: '#f15bb5', pat: 'spots',   patCol: '#c9a2ff', fins: 'fan',   len: 0.86, ht: 1.18 },
  { id: 'dart',    name: 'Skydart',   cost: 180, body: '#4cc9f0', belly: '#e3f8ff', fin: '#ffd23f', pat: 'none',    patCol: '#2a9fd0', fins: 'spike', len: 1.2,  ht: 0.84 },
  { id: 'ember',   name: 'Emberscale', cost: 240, body: '#ff6b6b', belly: '#ffe3d6', fin: '#ffd166', pat: 'scales', patCol: '#d94a5a', fins: 'flow',  len: 1.05, ht: 1 },
  { id: 'lantern', name: 'Lantern',   cost: 320, body: '#2f3290', belly: '#6a70e0', fin: '#7af0ff', pat: 'glow',    patCol: '#7af0ff', fins: 'spike', len: 1,    ht: 1.05, lure: true },
  { id: 'regal',   name: 'Regal',     cost: 600, body: '#ffd23f', belly: '#fff8d6', fin: '#c77dff', pat: 'scales',  patCol: '#f4a300', fins: 'flow',  len: 1.08, ht: 1.05, crown: true },
];

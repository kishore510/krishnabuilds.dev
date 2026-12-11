// Every tuning table for Fuseblock, pure (no DOM): the stage, Pip, charges,
// critters, bosses, gear, the crew, the seams and their hand-made chambers.

// ---------- the stage ----------
// Landscape: logical height 400, width follows the screen (640-900). The
// mine is 15 x 11 cells (the outer ring is the cave wall) in the middle,
// with the stick on the left and the charge button on the right.
export const H = 400, W_MIN = 640, W_MAX = 900;
export const COLS = 15, ROWS = 11, CELL = 33, HUD_H = 30;
export const BOARD_W = COLS * CELL, BOARD_H = ROWS * CELL;
export const DT = 1 / 120;

// ---------- Pip and charges ----------
export const PIP = {
  speed: 3.5,       // cells a second
  bootStep: 0.55,   // per pair of boots
  assist: 0.46,     // how far off a lane a turn still slides you into it
  respawnSafe: 2.4, // seconds of blinking after a lost lamp
  hatSafe: 1.4,     // after the hard hat takes a hit
  dieT: 1.3,        // the fall before the next lamp
};
export const LAMPS = 3;
export const CHARGE = {
  fuse: 2.4, quickFuse: 1.8, // Ash's kit
  flame: 0.55,               // how long a blast's fire stays in a cell
  chain: 0.07,               // one charge sets off the next after this
  slide: 9,                  // a shoved charge, cells a second
  heldMax: 12,               // a plunger charge goes off by itself after this
};
export const BOULDER = { speed: 9 };
export const GEAR_SAFE = 0.9; // gear just uncovered can't burn in the same blast

// ---------- gear (found in the rubble) ----------
export const GEAR = {
  charge: { name: 'Extra charge', how: 'One more charge out at once', max: 6 },
  range: { name: 'Longer cord', how: 'Blasts reach one cell further', max: 6 },
  boots: { name: 'Quick boots', how: 'Run faster', max: 3 },
  shove: { name: 'Shove', how: 'Walk into a charge to send it sliding', max: 1 },
  plunger: { name: 'Plunger', how: 'Your charges wait for the plunger button', max: 1 },
  hat: { name: 'Hard hat', how: 'Takes one hit for you', max: 1 },
};
export const GEAR_IDS = Object.keys(GEAR);
export const GEAR_WEIGHT = { charge: 5, range: 5, boots: 2, shove: 1, plunger: 1, hat: 2 };
export const ORE_CHANCE = 0.32;

// ---------- critters ----------
export const CRITTERS = {
  g: { id: 'grubble', name: 'Grubble', speed: 1.55, pts: 100, how: 'Wanders the tunnels. Harmless unless it bumps you.' },
  s: { id: 'skitter', name: 'Skitter', speed: 1.8, pts: 150, how: 'Sees you down a straight tunnel, rears up, then charges.' },
  b: { id: 'borer', name: 'Borer', speed: 1.05, pts: 200, how: 'Tunnels through rubble towards you. Watch the stones shake.' },
  m: { id: 'glowmoth', name: 'Glowmoth', speed: 1.1, pts: 200, how: 'Flies over rock, but drifts to the glow of a lit fuse.' },
  f: { id: 'fizzler', name: 'Fizzler', speed: 1.7, pts: 250, how: 'Drops sparks of its own near you, then runs.' },
};
export const SKITTER = { see: 5, rear: 0.75, dash: 5.6, daze: 1.1, rest: 1.8 };
export const FIZZ = { near: 4, cool: 3.2, fuse: 2.3, range: 1 };
export const MULTI = [1, 1, 2, 3, 4, 5]; // a blast's nth kill scores this much more
export const CRUSH_X = 2;

// ---------- bosses ----------
export const BOSSES = {
  mole: { name: 'Rumblejaw', hp: 6, pts: 1000, how: 'Burrows under you. Get clear of the cracks, then blast it while it is up.' },
  drill: { name: 'The Old Drill', hp: 6, pts: 1500, how: 'Charges down the striped lane. Its plates shrug off blasts until it crashes into rock.' },
  queen: { name: 'Queen Glowmoth', hp: 7, pts: 2000, how: 'Flies over everything and lays sparks around you. Catch her over open floor.' },
  golem: { name: 'Cinderking', hp: 9, pts: 3000, how: 'Stomps, and rocks fall where the shadows grow. Some land as boulders: roll them into him.' },
};
export const BOSS_HIT_T = 0.8;

// ---------- the crew ----------
// One miner is trapped in each of the twelve chambers above the Deep. Free
// them and they join the camp for good, and each lends their kit to later
// descents (one kit slot, two once six are home).
export const CREW = [
  { id: 'bea', name: 'Bea Blastwell', trade: 'shot-firer', kit: 'Start with a longer cord' },
  { id: 'tam', name: 'Tam Haddock', trade: 'powder hand', kit: 'Start with an extra charge' },
  { id: 'lu', name: 'Lu Lantern', trade: 'lamp keeper', kit: 'Rubble hiding gear glints' },
  { id: 'hob', name: 'Hob Ironcap', trade: 'timberman', kit: 'Start each chamber in a hard hat' },
  { id: 'dot', name: 'Dot Rollins', trade: 'haulier', kit: 'Walk into a boulder to roll it' },
  { id: 'cogs', name: 'Cogs McGill', trade: 'engineer', kit: 'Start with the plunger' },
  { id: 'wren', name: 'Wren Swift', trade: 'runner', kit: 'Start in quick boots' },
  { id: 'ash', name: 'Ash Kettle', trade: 'fuse cutter', kit: 'Shorter fuses' },
  { id: 'moss', name: 'Moss Pickering', trade: 'ore picker', kit: 'Ore nearby flies to you' },
  { id: 'fen', name: 'Old Fen', trade: 'shaft keeper', kit: 'One more lamp' },
  { id: 'nell', name: 'Nell Shove', trade: 'tub pusher', kit: 'Start with shove' },
  { id: 'brin', name: 'Brindle Oakes', trade: 'deputy', kit: 'Bosses take double from blasts' },
];
export const CREW_BY = Object.fromEntries(CREW.map((c) => [c.id, c]));
export const kitSlots = (rescued) => (rescued >= 6 ? 2 : 1);

// ---------- the seams ----------
export const SEAMS = [
  { id: 'chalk', name: 'Chalk Pit', song: 'chalk', boss: 'mole' },
  { id: 'copper', name: 'Copper Vein', song: 'copper', boss: 'drill' },
  { id: 'crystal', name: 'Crystal Grotto', song: 'crystal', boss: 'queen' },
  { id: 'ember', name: 'Ember Forge', song: 'ember', boss: 'golem' },
];
export const DEEP = { id: 'deep', name: 'The Deep', song: 'deep' };
export const METRES = 20; // each chamber is this much deeper

// Legend: # rock, + rubble, o boulder, c a trapped miner (in rubble), P Pip,
// L the lift, B a boss (its top-left cell), g s b m f critters, . floor.
// Each chamber holds GEAR_N gear hidden in its rubble.
export const GEAR_N = 3;
export const CHAMBERS = [
  { seam: 0, name: 'The Cutting', crew: 'bea', map: [
    '###############',
    '#P.+++..+++.g.#',
    '#.#+#.#+#.#+#.#',
    '#++.+++.+++.++#',
    '#+#.#+#.#+#c#+#',
    '#.++.+..L+.+..#',
    '#+#+#.#+#.#+#+#',
    '#+++.++.++.++.#',
    '#.#+#.#+#+#.#+#',
    '#g.+..++.+++..#',
    '###############'] },
  { seam: 0, name: 'Boulder Run', crew: 'tam', map: [
    '###############',
    '#P..++o.++..+g#',
    '#.#+#.#.#+#.#.#',
    '#++.+.+++.o.++#',
    '#.#+#+#.#+#+#.#',
    '#o++.+.L..+c+.#',
    '#.#.#+#+#.#+#+#',
    '#++.o.++.+++.+#',
    '#+#+#.#.#+#.#.#',
    '#g.+...+o.++.g#',
    '###############'] },
  { seam: 0, name: 'Chalk Steps', crew: 'lu', map: [
    '###############',
    '#P.+++.#.++.+.#',
    '#.#.#+...+#+#.#',
    '#++.++.#.+..++#',
    '#+#+##.#.##+#+#',
    '#..+..o.o..+.L#',
    '#+#+##.#.##+#+#',
    '#.+..+.#.++s++#',
    '#.#+#+...+#c#.#',
    '#g++.+.#.+++.g#',
    '###############'] },
  { seam: 0, name: "Rumblejaw's Den", boss: 'mole', map: [
    '###############',
    '#P...+...+...+#',
    '#.#.......o.#.#',
    '#+...+.....+..#',
    '#....+.B...+..#',
    '#+.#.......#.+#',
    '#..+...+......#',
    '#.o...+...+.o.#',
    '#.#.+.......#.#',
    '#+...+..L..+..#',
    '###############'] },
  { seam: 1, name: 'Pump House', crew: 'hob', map: [
    '###############',
    '#P.++.+++.++..#',
    '#.#+#+#.#+#+#.#',
    '#+.+..o.+.+.++#',
    '#+#.###.###.#+#',
    '#.+.+.+L+.+.+s#',
    '#+#.###.###.#+#',
    '#++.+.+.o.+.+.#',
    '#.#+#+#.#+#c#.#',
    '#g.+.++.++.+sg#',
    '###############'] },
  { seam: 1, name: 'The Burrows', crew: 'dot', map: [
    '###############',
    '#P.+++++++++.g#',
    '#.#+#+#+#+#+#.#',
    '#++++++b++++++#',
    '#+#+#+#.#+#+#+#',
    '#++++o.L.o++++#',
    '#+#+#+#.#+#+#+#',
    '#++++++s++c+++#',
    '#.#+#+#+#+#+#.#',
    '#..+++++++++.g#',
    '###############'] },
  { seam: 1, name: 'Copper Cross', crew: 'cogs', map: [
    '###############',
    '#P.+.+.#.+.+.g#',
    '#.#+#+.#.+#+#.#',
    '#+.+..o#o..+.+#',
    '#+#+#+...+#+#+#',
    '#.+.+.+L+.+.+s#',
    '#+#+#+...+#+#+#',
    '#+.+..o#o.s+c+#',
    '#.#+#+.#.+#+#.#',
    '#g.+.+.#.b.+.g#',
    '###############'] },
  { seam: 1, name: 'The Old Drill', boss: 'drill', map: [
    '###############',
    '#P............#',
    '#..#...+...#..#',
    '#.....o.o.....#',
    '#..+..B....+..#',
    '#.#.........#.#',
    '#..+.......+..#',
    '#.....o.o.....#',
    '#..#...+...#..#',
    '#......L......#',
    '###############'] },
  { seam: 2, name: 'Glimmer Hall', crew: 'wren', map: [
    '###############',
    '#P.+.+++.+.+..#',
    '#.###+#.#+###.#',
    '#.+...+.+...+.#',
    '#+#.o##.##o.#+#',
    '#.+.+..L..+.+.#',
    '#+#.o##.##o.#+#',
    '#.+...b.+m..+.#',
    '#.###+#.#+###.#',
    '#..+.+c+.+s+.g#',
    '###############'] },
  { seam: 2, name: 'Echo Pools', crew: 'ash', map: [
    '###############',
    '#P..+.+#+.+...#',
    '#.#+#.+#+.#+#.#',
    '#+.+.+o.o+.+s+#',
    '#.#.#+#.#+#.#.#',
    '#.+.+..L..+.+m#',
    '#.#.#+#.#+#.#.#',
    '#+.+.+o.o+.+.+#',
    '#.#+#.+#+.#c#.#',
    '#g..+.+#+m+..s#',
    '###############'] },
  { seam: 2, name: 'Prism Maze', crew: 'moss', map: [
    '###############',
    '#P.+#+.+.+#+..#',
    '#.#.+.#.#.+.#.#',
    '#++.#+.+.+#m++#',
    '#.#+.o#.#ob+#.#',
    '#..+.+.L.+.+.m#',
    '#.#+.o#.#o.+#.#',
    '#++.#+.+.+#.++#',
    '#.#.+.#.#s+c#.#',
    '#..+#+.+.+#+.g#',
    '###############'] },
  { seam: 2, name: 'Queen of the Grotto', boss: 'queen', map: [
    '###############',
    '#P............#',
    '#.#.#.#.#.#.#.#',
    '#.....+...+...#',
    '#.#.#.#B#.#.#.#',
    '#.....+.......#',
    '#.#.#.#.#.#.#.#',
    '#...+.....+...#',
    '#.#.#.#.#.#.#.#',
    '#......L......#',
    '###############'] },
  { seam: 3, name: 'Bellows Row', crew: 'fen', map: [
    '###############',
    '#P.+++.+.+++..#',
    '#.#+#+#.#+#+#.#',
    '#+.+.o+.+o.+.+#',
    '#+#+#.#+#f#+#+#',
    '#..+.+.L.+.+.g#',
    '#+#+#m#+#.#+#+#',
    '#+.+.o+.+os+c+#',
    '#.#+#+#.#+#+#.#',
    '#..+++.+.+++.f#',
    '###############'] },
  { seam: 3, name: 'Slag Heaps', crew: 'nell', map: [
    '###############',
    '#P..++#.#++...#',
    '#.#+++#f#+++#.#',
    '#+.o......so.+#',
    '#+##+#+#+#+##+#',
    '#.++.+.L.+.++f#',
    '#+##+#+#+#+##+#',
    '#+.o.....b.o.+#',
    '#.#+++#.#+++#.#',
    '#g..++#c#++.sm#',
    '###############'] },
  { seam: 3, name: 'The Crucible', crew: 'brin', map: [
    '###############',
    '#P.+.+.+.+.+..#',
    '#.#o#+#+#+#o#.#',
    '#++.+.+.+.+f++#',
    '#+#+#+#.#+#+#+#',
    '#.+.+.bLb.+.+f#',
    '#+#+#+#.#+#+#+#',
    '#++.+.+.+m+.++#',
    '#.#o#+#c#+#o#.#',
    '#..+.+.+.+s+.g#',
    '###############'] },
  { seam: 3, name: "Cinderking's Hearth", boss: 'golem', map: [
    '###############',
    '#P............#',
    '#.#..o...o..#.#',
    '#....+...+....#',
    '#..o..B.....o.#',
    '#.............#',
    '#.+.........+.#',
    '#..o...+...o..#',
    '#.#.........#.#',
    '#......L......#',
    '###############'] },
];

// The Deep: endless chambers made from these, in turn, with critters drawn
// from every seam. Each shape is a rock pattern; rubble, boulders, critters
// and the lift are placed by the seed.
export const DEEP_SHAPES = [
  ['#.#.#.#.#.#.#', '.............'],
  ['##.#.###.#.##', '.............', '#.#.#...#.#.#', '.............'],
  ['#.#.##.##.#.#', '.............', '#.#.#.#.#.#.#', '.............'],
  ['#...#.#.#...#', '...#.....#...', '#.#.#.#.#.#.#', '.............'],
];
export const DEEP_NAMES = ['Black Gallery', 'Lost Level', 'Sump', 'Old Workings', 'Dark Stope', 'Hollow Drift', 'Cold Adit', 'Deep Crosscut'];

// ---------- hints ----------
export const HINTS = {
  first: 'Left thumb runs Pip. The big button drops a charge. Then get clear!',
  rubble: 'Blasts crack rubble open. Some hides gear.',
  lift: 'Every critter is gone: the lift is open. Run to it!',
  boulder: 'A blast sends a boulder rolling. It flattens anything in its way.',
  crew: 'A miner is trapped in here! Blast them free, then reach them.',
  skitter: 'A Skitter rears up when it sees you down a tunnel. Step out of its line!',
  borer: 'A Borer tunnels through rubble. Shaking stones give it away.',
  moth: 'Glowmoths drift over rock, where nothing can touch them. They love a lit fuse: lure one down!',
  fizzler: 'Fizzlers drop sparks of their own. Their blasts hurt you too.',
  plunger: 'Plunger! Your charges now wait: press the blue button to set them all off.',
  shove: 'Shove! Walk into a charge to send it sliding.',
  hat: 'A hard hat takes one hit for you.',
  ore: 'Ore! Pick it up for points.',
};

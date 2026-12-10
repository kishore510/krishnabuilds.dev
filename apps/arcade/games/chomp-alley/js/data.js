// Every tuning table for Chomp Alley, pure (no DOM), shared by the rules,
// the page and the tests. Distances are in tiles, speeds in tiles a second,
// times in seconds.

export const STEP = 1 / 120;
export const COLS = 15, ROWS = 18, TILE = 24;
// the stage: 360 wide, as tall as the screen's shape allows
export const W = COLS * TILE, H_MIN = 600, H_MAX = 800;
export const HUD_H = 58, BAR_H = 74;
export const MAZE_H = ROWS * TILE;

// Nib's pace and the hunters' (scaled by each block's heat).
export const TUNE = {
  pSpeed: 6.2,          // Nib
  wantKeep: 0.55,       // a swipe is remembered this long for the next turning
  chainGap: 0.55,       // crumbs closer than this keep the munch chain going
  chainX2: 12, chainX3: 36,
  hideMax: 6,           // a bin is bearable this long, then PEW, out you pop
  binCool: 3,           // and the lid stays off a while after
  catchDist: 0.62,
  invuln: 1.2,          // after a fresh start
  readyT: 1.7, caughtT: 1.5, clearT: 2.6,
  scentLife: 6,         // the dog can follow a trail this fresh
  bangFuse: 0.35, bangRadius: 3.6, stunT: 4.2,
  pinch: [200, 400, 800, 1600],
  pepperT: 5, pepperMult: 1.45,
  brollyT: 10,
  baitRange: 11, baitEat: 3.5,
  itemFirst: 4, itemRespawn: 11,
  feastT: 7, feastMin: 4.5,   // a corner feast makes Nib bold this long (shorter as the heat rises)
  scaredSpeed: 3.1,     // bold Nib's hunters run away this fast
  crumb: 10, snack: 100, keepsake: 500, gateBonus: 500, lifeBonus: 300,
  lives: 3, maxLives: 3,
};

// Hunters. `sight` is how far a straight clear line reaches (the warden's
// only along his lantern), `lose` how long out of sight before he gives
// up the chase and searches, speeds by state.
export const HUNTERS = {
  dog: { name: 'Biscuit', what: 'the yard dog', sight: 5, lose: 2.2, search: 3.5,
    speed: { patrol: 3.4, sniff: 3.9, chase: 5.3, search: 4.3, tired: 2.4, home: 4, bait: 5.2 },
    sprint: 3.2, tired: 2.2 },
  warden: { name: 'Mr Pell', what: 'the night warden', sight: 8, lose: 1.6, search: 4.5,
    speed: { patrol: 3.6, chase: 5.0, search: 4.2, home: 4, bait: 4 } },
  cat: { name: 'Duchess', what: 'the shop cat', sight: 5, lose: 1.2, search: 3,
    speed: { patrol: 4.0, chase: 4.9, search: 4.4, home: 4, bait: 5 },
    pounceRange: 3, crouch: 0.55, pounce: 12, pounceMax: 4, rest: 0.9 },
  magpie: { name: 'Jinx', what: 'the magpie', warn: 1.25, ground: 0.6, cool: [5.5, 8.5] },
};

// Pocket items: one at a time, used with the pocket button (or Space).
export const ITEMS = {
  banger: { name: 'Banger', how: 'Bang! Dazes hunters nearby. Bump a dazed one to pinch its hat.' },
  pepper: { name: 'Hot pepper', how: 'Five seconds of fire in your feet.' },
  bait: { name: 'Sausage', how: 'Drop it. The dog and the cat cannot resist.' },
  brolly: { name: 'Brolly', how: 'The magpie cannot get you, and it blocks one catch.' },
};

// The five blocks of the night, in order. Mazes are 15 x 18: '#' a
// building, '.' a crumb, 'o' a corner feast (Nib goes bold), 'B' a bin (hide in it), 'a'/'b' a
// drainpipe pair, 'G' the gate out (opens when every crumb is eaten).
export const BLOCKS = [
  { id: 'fish', name: 'Fish Row', note: 'Crates, nets and the yard dog', song: 'fish',
    start: [16, 7], hunters: [['dog', 8, 7], ['warden', 3, 7]], items: [[12, 3], [12, 11]], kinds: ['banger'],
    keepsake: [10, 7], snack: 'fish', heat: 0.84,
    pal: { ground: '#24415a', lane: '#2f5470', roof: ['#e0704f', '#b84a3a'], trim: '#ffd8a8', glow: '#ffb35c', sky: ['#13284a', '#2b5c7a'], accent: '#5ec8e8', crumb: '#fff1b8' },
    map: [
      '#######G#######',
      '#o...........o#',
      '#.##.#.#.#.##.#',
      '#.##.#...#.##.#',
      '#......#......#',
      '##.##.###.##.##',
      'B..#.......#..B',
      '##.#.#####.#.##',
      'a....#...#....b',
      '##.#.#.#.#.#.##',
      '#..#.......#..#',
      '#.##.##.##.##.#',
      '#.............#',
      '#.##.#.#.#.##.#',
      '#o.#.#...#.#.o#',
      '##.#.#####.#.##',
      'B.............B',
      '###############',
    ] },
  { id: 'bakery', name: 'Bakery Lane', note: 'Warm buns, and Duchess the shop cat', song: 'bakery',
    start: [14, 7], hunters: [['dog', 7, 7], ['warden', 1, 7], ['cat', 9, 7]], items: [[5, 3], [5, 11]], kinds: ['banger', 'pepper'],
    keepsake: [11, 7], snack: 'bun', heat: 0.9,
    pal: { ground: '#4a2e3e', lane: '#6a4152', roof: ['#f0a35e', '#c9743c'], trim: '#fff0d0', glow: '#ffd27a', sky: ['#3a1d3e', '#8a4a5e'], accent: '#ffb5c8', crumb: '#ffe9a8' },
    map: [
      '#######G#######',
      '#.............#',
      '#.#.###.###.#.#',
      '#o#.........#o#',
      '#.#.##.#.##.#.#',
      '#......#......#',
      '###.#.###.#.###',
      'a...#.....#...b',
      '#.#.#.#.#.#.#.#',
      '#.#.........#.#',
      '#...#.###.#...#',
      '##.##.....##.##',
      'B.....#.#.....B',
      '#.##.##.##.##.#',
      '#o##.......##o#',
      '#.##.#.#.#.##.#',
      '#......#......#',
      '###############',
    ] },
  { id: 'market', name: 'Lantern Market', note: 'Noodle stalls, and Jinx the magpie', song: 'market',
    start: [16, 7], hunters: [['dog', 8, 7], ['warden', 4, 7], ['cat', 10, 7], ['magpie', 0, 3]], items: [[13, 3], [13, 11]], kinds: ['banger', 'pepper', 'bait'],
    keepsake: [6, 7], snack: 'dumpling', heat: 0.96,
    pal: { ground: '#2a1c3c', lane: '#3e2a55', roof: ['#e0465e', '#a52a4a'], trim: '#ffe0a0', glow: '#ff6a5c', sky: ['#1a0f30', '#4a2160'], accent: '#ffcf5a', crumb: '#fff3c4' },
    map: [
      '#######G#######',
      '#o..#.....#..o#',
      '#.#.#.#.#.#.#.#',
      '#.#...#.#...#.#',
      '#...#.....#...#',
      '#.#.#.###.#.#.#',
      'B.#.........#.B',
      '#.#.###.###.#.#',
      'a.............b',
      '#.#.#.###.#.#.#',
      '#.#.#.....#.#.#',
      '#...#.#.#.#...#',
      '###.#.#.#.#.###',
      'B.............B',
      '#.#.##.#.##.#.#',
      '#o#....#....#o#',
      '#...##...##...#',
      '###############',
    ] },
  { id: 'roofs', name: 'Chimney Tops', note: 'Up on the roofs, in the wind', song: 'roofs',
    start: [16, 7], hunters: [['dog', 7, 7], ['warden', 5, 7], ['cat', 9, 7], ['magpie', 0, 11]], items: [[12, 3], [12, 11]], kinds: ['banger', 'pepper', 'bait', 'brolly'],
    keepsake: [10, 7], snack: 'pie', heat: 1.01,
    pal: { ground: '#1f2a44', lane: '#34405e', roof: ['#7d8db0', '#56648a'], trim: '#dfe8ff', glow: '#a8c8ff', sky: ['#0d1630', '#3a4a7a'], accent: '#9ff0ff', crumb: '#f4f8ff' },
    map: [
      '#######G#######',
      '#.............#',
      '#.###.#.#.###.#',
      '#o#...#.#...#o#',
      '#.#.#.#.#.#.#.#',
      '#...#.....#...#',
      '##.###.#.###.##',
      'a.............b',
      '#.#.#.###.#.#.#',
      'B.#.#.....#.#.B',
      '#.#...#.#...#.#',
      '#.###.#.#.###.#',
      '#.....#.#.....#',
      '##.#.##.##.#.##',
      '#..#.......#..#',
      '#o##.#.#.#.##o#',
      '#....#...#....#',
      '###############',
    ] },
  { id: 'lot', name: 'Carnival Lot', note: 'Everyone, and two dogs', song: 'lot',
    start: [16, 7], hunters: [['dog', 6, 7], ['warden', 8, 7], ['cat', 11, 7], ['magpie', 0, 7], ['dog', 1, 7]], items: [[6, 3], [6, 11]], kinds: ['banger', 'pepper', 'bait', 'brolly'],
    keepsake: [11, 7], snack: 'candy', heat: 1.06,
    pal: { ground: '#2c1f3f', lane: '#46305e', roof: ['#ff5fa8', '#c23a82'], trim: '#fff2a8', glow: '#ff9ff0', sky: ['#160c2a', '#5a1f6a'], accent: '#7ae582', crumb: '#fff8d0' },
    map: [
      '#######G#######',
      '#o...........o#',
      '#.#.#.#.#.#.#.#',
      '#.#.#.#.#.#.#.#',
      'B...#.....#...B',
      '#.###.###.###.#',
      '#.............#',
      '#.#.##.#.##.#.#',
      'a.#.........#.b',
      '#...#.#.#.#...#',
      '#.#.#.#.#.#.#.#',
      '#.#...#.#...#.#',
      '#.#.#.#.#.#.#.#',
      'B...#.....#...B',
      '#.#.#.#.#.#.#.#',
      '#o#...#.#...#o#',
      '#...#.....#...#',
      '###############',
    ] },
];
// After the fifth block the night goes round again, hotter each time.
export const ENCORE_HEAT = 0.07, HEAT_CAP = 1.3;
// chasing hunters never outrun Nib (the cat's pounce is the exception)
export const CHASE_CAP = 0.9;

// Keepsakes: one hidden in each block. It shows once half the crumbs are gone.
export const KEEPSAKES = [
  { id: 'hook', block: 'fish', name: 'Brass Hook', how: 'Found on Fish Row' },
  { id: 'spoon', block: 'bakery', name: 'Silver Spoon', how: 'Found on Bakery Lane' },
  { id: 'lantern', block: 'market', name: 'Paper Lantern', how: 'Found in the Lantern Market' },
  { id: 'vane', block: 'roofs', name: 'Weathervane', how: 'Found on Chimney Tops' },
  { id: 'ticket', block: 'lot', name: 'Golden Ticket', how: 'Found on the Carnival Lot' },
];

// Notoriety: every night's haul adds up. Ranks open coats for Nib.
export const RANKS = [
  { at: 0, name: 'Nobody Yet' },
  { at: 3000, name: 'Bin Diver' },
  { at: 9000, name: 'Crumb Bandit' },
  { at: 20000, name: 'Lid Lifter' },
  { at: 40000, name: 'Alley Legend' },
  { at: 75000, name: 'Talk of the Town' },
];
export const COATS = [
  { id: 'grey', name: 'Grey', fur: '#9aa0ab', dark: '#4a4e5c', belly: '#e9e6df', rank: 0 },
  { id: 'ginger', name: 'Ginger', fur: '#e08a4a', dark: '#7a3a1c', belly: '#fbe3c4', rank: 1 },
  { id: 'midnight', name: 'Midnight', fur: '#4a4f7a', dark: '#1c1e38', belly: '#c9cdf0', rank: 2 },
  { id: 'snow', name: 'Snow', fur: '#eef0f4', dark: '#8a8f9e', belly: '#ffffff', rank: 3 },
  { id: 'gold', name: 'Gold', fur: '#f2c04a', dark: '#8a5a12', belly: '#fff2c0', rank: 4 },
  { id: 'neon', name: 'Neon', fur: '#ff6bd6', dark: '#5a1f6a', belly: '#c8f7ff', rank: 5 },
];

// One-line hints, each shown once.
export const HINTS = {
  swipe: 'Swipe to steer Nib. Eat every crumb, then run for the gate at the top.',
  seen: 'Spotted! Break the line of sight round a corner, then they have to search.',
  bin: 'Hide in a bin to vanish. Not for long: it stinks.',
  hideSeen: 'They saw you go in. They will wait outside a while.',
  item: 'Tap the pocket (or Space) to use what you are carrying.',
  stun: 'Dazed! Bump a dazed hunter to pinch its hat.',
  dog: 'Biscuit follows your scent. A bin covers it.',
  warden: 'Mr Pell only sees what his lantern lights.',
  cat: 'Duchess crouches, then pounces in a straight line. Turn a corner.',
  magpie: 'Jinx marks a spot ahead of you, then dives. Do not be there.',
  snack: 'A corner feast! Nib is bold for a few seconds: chase the hunters and bump them to pinch their hats.',
  chain: 'Keep munching without a pause: the chain doubles your crumbs.',
  gate: 'Every crumb gone: the gate is open! Get to the top.',
  pipe: 'Drainpipes: in one side, out the other.',
  keepsake: 'Something glints: a keepsake for your den.',
};

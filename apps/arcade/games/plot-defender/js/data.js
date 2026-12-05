// Every tuning table for Plot Defender. Pure: no DOM, no canvas.
//
// A plot is drawn as a 9 x 13 grid of 40 px cells (360 x 520 logical px):
//   E  a gate pests come in by (on the edge)    #  the path
//   X  the barrow at the path's end              o  a soil spot to plant a helper on
//   C L P K B S R U  a bed of that crop (see CROPS); it sits beside the path
//   .  grass       t  a tree       w  a water butt / pond      f  flowers
export const W = 360;            // logical width (fixed)
export const H_MIN = 600, H_MAX = 780; // logical height follows the screen
export const CELL = 40, COLS = 9, ROWS = 13;
export const FIELD_W = COLS * CELL, FIELD_H = ROWS * CELL; // 360 x 520
export const HUD_H = 46;         // the strip at the top
export const DOCK_H = 92;        // the strip at the bottom (picker, wave button)
export const DT = 1 / 60;

export const CROPS = {
  C: { id: 'carrot', name: 'Carrots', color: '#ff8a1f', leaf: '#5fbf3a' },
  L: { id: 'lettuce', name: 'Lettuces', color: '#8fd65a', leaf: '#4fa83a' },
  P: { id: 'peas', name: 'Peas', color: '#7ed957', leaf: '#3f9a3a' },
  K: { id: 'cabbage', name: 'Cabbages', color: '#7fb5a0', leaf: '#4c8c78' },
  B: { id: 'beans', name: 'Beans', color: '#4fae4a', leaf: '#2f7d35' },
  S: { id: 'strawberry', name: 'Strawberries', color: '#ff3d55', leaf: '#3f9a3a' },
  R: { id: 'beetroot', name: 'Beetroot', color: '#b0245c', leaf: '#5a9a3a' },
  U: { id: 'pumpkin', name: 'Pumpkins', color: '#ff9a2e', leaf: '#4f9a35' },
};
export const CROP_KEYS = Object.keys(CROPS);
export const BARROW_ID = 'barrow';

// ---------- the pests ----------
// likes: crop ids they go for (the barrow at the end is fair game for all).
// mode: walk (the path), fly (straight in from an edge), dig (under the path).
// bites: veg carried off from one bed. reward: compost for knocking one out.
export const PESTS = {
  rabbit: { name: 'Rabbit', hp: 9, speed: 44, eat: 1.6, bites: 1, reward: 4, mode: 'walk', r: 11,
    likes: ['carrot', 'lettuce', 'cabbage', 'beetroot'], note: 'Hops to carrots and lettuces' },
  pigeon: { name: 'Wood pigeon', hp: 5.5, speed: 54, eat: 2.8, bites: 1, reward: 5, mode: 'fly', r: 11,
    likes: ['peas', 'cabbage', 'strawberry', 'beans'], note: 'Flies straight in. Only the scarecrow and bees reach it in the air' },
  slug: { name: 'Slug', hp: 26, speed: 15, eat: 2.6, bites: 2, reward: 8, mode: 'walk', r: 10,
    likes: ['lettuce', 'strawberry', 'cabbage', 'beans'], note: 'Slow and tough, carries off two. Hedgehogs love them' },
  mouse: { name: 'Field mouse', hp: 3.5, speed: 64, eat: 1.1, bites: 1, reward: 2, mode: 'walk', r: 7,
    likes: ['peas', 'beans', 'pumpkin', 'strawberry'], note: 'Small and quick, in a scurry' },
  mole: { name: 'Mole', hp: 13, speed: 34, eat: 3.6, bites: 1, reward: 7, mode: 'dig', r: 11,
    likes: ['carrot', 'beetroot', 'lettuce', 'pumpkin'], note: 'Tunnels unseen. Hit it while it eats, or the veg is gone' },
  badger: { name: 'Old Brock', hp: 240, speed: 19, eat: 3.6, bites: 4, reward: 80, mode: 'walk', r: 18, boss: true,
    likes: ['carrot', 'lettuce', 'peas', 'cabbage', 'beans', 'strawberry', 'beetroot', 'pumpkin'], note: 'The old badger. Carries off four' },
};
export const PEST_ORDER = ['rabbit', 'pigeon', 'slug', 'mouse', 'mole', 'badger'];

// ---------- the helpers ----------
// hits: which pests it can reach: 'ground' (walking, eating, surfaced) and/or
// 'air' (flying pigeons). vs: damage multiplier per pest. lv: per level.
export const HELPERS = {
  sprinkler: {
    name: 'Sprinkler', cost: 40, hits: { ground: true }, kind: 'pulse',
    blurb: 'Soaks everything near it and slows them down',
    lv: [{ r: 64, every: 1.0, dmg: 1.8, slow: 0.45, slowT: 1.4 }, { r: 72, every: 0.88, dmg: 2.8, slow: 0.5, slowT: 1.6 }, { r: 80, every: 0.76, dmg: 4, slow: 0.55, slowT: 1.8 }],
    vs: { rabbit: 1, pigeon: 0.8, slug: 0.3, mouse: 1.3, mole: 1, badger: 0.6 },
  },
  hedgehog: {
    name: 'Hedgehog', cost: 55, hits: { ground: true }, kind: 'roam',
    blurb: 'Trundles out and nibbles. Slugs are a feast',
    lv: [{ r: 80, speed: 100, every: 0.5, dmg: 3 }, { r: 90, speed: 115, every: 0.45, dmg: 4.4 }, { r: 100, speed: 130, every: 0.4, dmg: 6.2 }],
    vs: { rabbit: 1, pigeon: 0.8, slug: 2.6, mouse: 0.8, mole: 1.6, badger: 1 },
  },
  scarecrow: {
    name: 'Scarecrow', cost: 35, hits: { air: true, ground: true }, kind: 'flap',
    blurb: 'Flaps at birds in the air. Barely bothers the rest',
    lv: [{ r: 84, every: 1.1, dmg: 3.4, push: 30 }, { r: 94, every: 0.95, dmg: 5, push: 38 }, { r: 104, every: 0.8, dmg: 7, push: 46 }],
    vs: { rabbit: 0.25, pigeon: 1, slug: 0.15, mouse: 0.3, mole: 0.25, badger: 0.15 },
  },
  tomcat: {
    name: 'Tomcat', cost: 75, hits: { ground: true }, kind: 'pounce',
    blurb: 'Pounces from its post. Mice and rabbits beware',
    lv: [{ r: 100, every: 1.8, dmg: 8 }, { r: 112, every: 1.5, dmg: 12 }, { r: 124, every: 1.25, dmg: 17 }],
    vs: { rabbit: 1.4, pigeon: 1.2, slug: 0.5, mouse: 1.8, mole: 1, badger: 1 },
  },
  bees: {
    name: 'Bee skep', cost: 90, hits: { air: true, ground: true }, kind: 'swarm',
    blurb: 'Bees sting a few at once, in the air or not',
    lv: [{ r: 88, every: 0.3, dmg: 0.7, n: 3 }, { r: 98, every: 0.28, dmg: 1.05, n: 4 }, { r: 108, every: 0.26, dmg: 1.45, n: 5 }],
    vs: { rabbit: 1, pigeon: 1.4, slug: 0.45, mouse: 1.2, mole: 1, badger: 0.8 },
  },
};
export const HELPER_ORDER = ['sprinkler', 'hedgehog', 'scarecrow', 'tomcat', 'bees'];
export const UPGRADE_MULT = [0.8, 1.3];   // cost of level 2 and 3, times the base cost
export const SELL_BACK = 0.6;             // share of what you spent
export const CARRY_SLOW = 0.7;            // a pest carrying veg is a little slower
export const PREP_TIME = 12;              // seconds between waves (wave 1 waits for you)
export const EARLY_BONUS = 1;             // compost per second left when you call early
export const WAVE_BONUS = (i) => 12 + 4 * i;
export const RIBBONS = [
  { id: 'none', name: 'No ribbon', min: 0, color: '#9a9a9a' },
  { id: 'third', name: 'Third prize', min: 0.35, color: '#ffd23f' },
  { id: 'second', name: 'Second prize', min: 0.6, color: '#3f8cff' },
  { id: 'first', name: 'First prize', min: 0.85, color: '#ff3d55' },
];

// ---------- the plots ----------
// waves: lists of groups { p: pest, n: count, gap: seconds apart, at: start
// time in the wave, g: gate index (default 0; -1 alternates) }.
const g = (p, n, gap, at, gate) => ({ p, n, gap, at: at || 0, g: gate == null ? 0 : gate });
export const SEASONS = {
  spring: { name: 'Spring', grass: '#7dd36b', grass2: '#5fbf55', path: '#c98a4e', path2: '#a8693a', soil: '#7a4a2a', sky: '#bfe9ff', bloom: ['#ffd1e8', '#fff3a8', '#ffffff'], weather: 'petals', song: 'spring' },
  summer: { name: 'Summer', grass: '#9bd64a', grass2: '#7cbf3a', path: '#e0a860', path2: '#c08848', soil: '#80502c', sky: '#9fe0ff', bloom: ['#ff6b6b', '#ffd23f', '#c78bff'], weather: 'butterflies', song: 'summer' },
  autumn: { name: 'Autumn', grass: '#b8b84a', grass2: '#9a9a3a', path: '#c98050', path2: '#a06038', soil: '#6a3c22', sky: '#ffd9a8', bloom: ['#ff8a3d', '#ffcf5a', '#d94f2b'], weather: 'leaves', song: 'autumn' },
  show: { name: 'Open Day', grass: '#6fd08a', grass2: '#55b874', path: '#d8b070', path2: '#b89050', soil: '#7a4a2a', sky: '#c8f0ff', bloom: ['#ff6bb5', '#5ec8e8', '#ffd23f'], weather: 'bunting', song: 'show' },
};

export const PLOTS = [
  {
    id: 'carrot', name: 'Carrot Corner', season: 'spring', compost: 110, hp: 1, prize: 'carrot',
    newPest: 'rabbit', unlock: ['sprinkler', 'hedgehog'], barrow: 4,
    brief: 'Rabbits hop in for your carrots and lettuces, then run off with them. Plant a sprinkler and a hedgehog by the beds.',
    map: [
      '.E.....t.',
      '.#..C.o..',
      '.#######.',
      '..o.L..#.',
      't...o..#.',
      '.C.....#.',
      '.#######.',
      '.#..o.L..',
      '.#.o...t.',
      '.#####...',
      '..L.o#.o.',
      'f...C#...',
      '.....##X.',
    ],
    waves: [
      [g('rabbit', 5, 2.0)],
      [g('rabbit', 8, 1.5)],
      [g('rabbit', 10, 1.15)],
      [g('rabbit', 8, 0.9), g('rabbit', 6, 0.6, 9)],
    ],
  },
  {
    id: 'peas', name: 'Pea Row', season: 'spring', compost: 120, hp: 1.05, prize: 'peas',
    newPest: 'pigeon', unlock: ['scarecrow'], barrow: 4,
    brief: 'Wood pigeons fly straight over the path to the peas and cabbages. A scarecrow flaps them away while they are in the air.',
    map: [
      't...E....',
      '...P#o...',
      '....#K...',
      '.o..#.o.t',
      '.####....',
      '.#..P.o..',
      '.#.o.....',
      '.######K.',
      '..o.C.#..',
      'w.....#o.',
      '.o.####..',
      '...#.K.o.',
      'f..#X...t',
    ],
    waves: [
      [g('rabbit', 6, 1.6)],
      [g('pigeon', 4, 2.6), g('rabbit', 4, 1.6, 3)],
      [g('rabbit', 8, 1.2), g('pigeon', 5, 2.0, 4)],
      [g('pigeon', 9, 1.3)],
      [g('rabbit', 10, 1.0), g('pigeon', 8, 1.4, 2)],
    ],
  },
  {
    id: 'lettuce', name: 'Lettuce Lane', season: 'spring', compost: 140, hp: 1.1, prize: 'lettuce', rain: true,
    newPest: 'slug', unlock: [], barrow: 4,
    brief: 'Rain brings the slugs. They are slow and tough and carry off two at a time. A hedgehog makes short work of them; sprinklers barely bother them.',
    map: [
      'E......t.',
      '########.',
      '.L.o..L#.',
      '.o..o..#.',
      '.#######.',
      '.#.C..o..',
      '.#.o....w',
      '.######..',
      '..K..o#..',
      '.o...L#o.',
      '..#####..',
      '..#.C.o.t',
      'f.#X.....',
    ],
    waves: [
      [g('slug', 3, 3.2), g('rabbit', 4, 1.6, 2)],
      [g('rabbit', 8, 1.2), g('slug', 4, 2.6, 3)],
      [g('pigeon', 6, 1.6), g('slug', 5, 2.2, 1)],
      [g('rabbit', 10, 0.95), g('slug', 6, 2.0, 2)],
      [g('slug', 8, 1.6), g('pigeon', 6, 1.5, 3), g('rabbit', 8, 0.9, 6)],
    ],
  },
  {
    id: 'beans', name: 'Bean Arches', season: 'summer', compost: 150, hp: 1.3, prize: 'beans',
    newPest: 'mouse', unlock: ['tomcat'], barrow: 5,
    brief: 'Field mice come in a scurry, fast and small. A tomcat pounces on them; a sprinkler soaks a whole scurry at once.',
    map: [
      't.......E',
      '.o.B.o..#',
      '..#######',
      '..#.P.o..',
      '.B#..o..t',
      '..#####..',
      '.o..B.#..',
      '...o..#B.',
      '..#####..',
      '..#.o.P..',
      '.P#..o..w',
      '..####.o.',
      'f....#X..',
    ],
    waves: [
      [g('mouse', 6, 0.4), g('rabbit', 5, 1.4, 3)],
      [g('mouse', 6, 0.35), g('mouse', 6, 0.35, 6), g('pigeon', 4, 2, 2)],
      [g('slug', 5, 2), g('mouse', 8, 0.35, 4)],
      [g('rabbit', 10, 0.9), g('mouse', 8, 0.3, 5)],
      [g('pigeon', 8, 1.2), g('mouse', 10, 0.3, 3)],
      [g('mouse', 8, 0.3), g('slug', 6, 1.8, 2), g('rabbit', 8, 0.8, 4), g('mouse', 8, 0.3, 10)],
    ],
  },
  {
    id: 'strawberry', name: 'Strawberry Beds', season: 'summer', compost: 185, hp: 1.2, prize: 'strawberry',
    newPest: 'mole', unlock: [], barrow: 5,
    brief: 'Moles tunnel under the path where nothing can reach them, then pop up to eat. Hit them while they eat: when they dive, the veg is gone.',
    map: [
      '.E.....t.',
      '.#o.S.R..',
      '.#######.',
      '...o..o#.',
      't...o.S#.',
      '.#######.',
      '.#.R..C..',
      '.#o..o..w',
      '.#######.',
      '..S.o.R#.',
      '...o...#.',
      '.o.C####.',
      'f...X....',
    ],
    waves: [
      [g('mole', 3, 3), g('rabbit', 6, 1.2, 2)],
      [g('pigeon', 6, 1.6), g('mole', 4, 2.6, 2)],
      [g('mouse', 8, 0.35), g('mole', 5, 2.2, 3)],
      [g('slug', 6, 2), g('mole', 5, 2, 2), g('rabbit', 6, 1, 5)],
      [g('mole', 8, 1.6), g('pigeon', 6, 1.4, 3)],
      [g('rabbit', 10, 0.8), g('mole', 6, 1.6, 2), g('mouse', 8, 0.3, 8)],
    ],
  },
  {
    id: 'twin', name: 'Twin Gates', season: 'summer', compost: 225, hp: 1.25, prize: 'cabbage',
    newPest: null, unlock: ['bees'], barrow: 5,
    brief: 'Two gates, one plot. Pests come in at both and meet in the middle. The bee skep stings a few at once, in the air or on the ground.',
    map: [
      '.E.....E.',
      '.#K...P#.',
      '.#.o.o.#.',
      '.#L...B#.',
      '.#..o..#.',
      '.#######.',
      't..K#.o..',
      '.o..#B...',
      '.####.o.w',
      '.#.L.....',
      '.#o......',
      '.######..',
      'f.o.K.#X.',
    ],
    waves: [
      [g('rabbit', 5, 1.4, 0, 0), g('rabbit', 5, 1.4, 0.7, 1)],
      [g('pigeon', 6, 1.5, 0, -1), g('mouse', 6, 0.35, 3, 1)],
      [g('slug', 4, 2.2, 0, 0), g('rabbit', 8, 1, 1, 1), g('mole', 3, 2.5, 4, 0)],
      [g('mouse', 8, 0.3, 0, 0), g('mouse', 8, 0.3, 4, 1), g('pigeon', 6, 1.3, 2, -1)],
      [g('rabbit', 10, 0.8, 0, -1), g('slug', 5, 2, 2, 1), g('mole', 4, 2, 5, 0)],
      [g('pigeon', 8, 1, 0, -1), g('mouse', 10, 0.3, 2, 0), g('rabbit', 10, 0.7, 4, 1), g('slug', 4, 2, 6, 0)],
    ],
  },
  {
    id: 'pumpkin', name: 'Pumpkin Patch', season: 'autumn', compost: 235, hp: 1.3, prize: 'pumpkin',
    newPest: null, unlock: [], barrow: 5,
    brief: 'Autumn, and everyone is hungry. Every pest comes for the pumpkins, and they come in from the side.',
    map: [
      't........',
      'E####..t.',
      '.U.o#K...',
      '....#.o..',
      '...R####.',
      '.o.....#.',
      '..C.o.U#.',
      '.#######.',
      '.#.L.o...',
      '.#o.....w',
      '.####o...',
      '.K..#U.o.',
      'f.o.##X..',
    ],
    waves: [
      [g('rabbit', 8, 1.1), g('mouse', 6, 0.35, 4)],
      [g('pigeon', 8, 1.2), g('slug', 4, 2.2, 2)],
      [g('mole', 6, 1.8), g('mouse', 8, 0.3, 3)],
      [g('rabbit', 12, 0.75), g('pigeon', 6, 1.2, 4)],
      [g('slug', 8, 1.5), g('mole', 5, 2, 3), g('mouse', 8, 0.3, 7)],
      [g('pigeon', 10, 0.9), g('rabbit', 10, 0.7, 3)],
      [g('mouse', 10, 0.28), g('slug', 6, 1.6, 2), g('mole', 6, 1.6, 4), g('rabbit', 10, 0.6, 7), g('pigeon', 8, 0.9, 9)],
    ],
  },
  {
    id: 'hollow', name: "Old Brock's Hollow", season: 'autumn', compost: 240, hp: 1.35, prize: 'marrow',
    newPest: 'badger', unlock: [], barrow: 6,
    brief: 'The last plot backs onto the badger sett. Old Brock comes out on the final wave: slow, enormous, and he carries off four.',
    map: [
      '...E...t.',
      '..K#o....',
      '.o.#####.',
      '....U.C#.',
      't.o....#.',
      '.#######.',
      '.#.R.o.L.',
      '.#o.....w',
      '.#####.o.',
      '..B.o#...',
      '.o..P#S..',
      '..o..#..t',
      'f...K##X.',
    ],
    waves: [
      [g('rabbit', 10, 1), g('pigeon', 4, 1.8, 3)],
      [g('slug', 6, 1.8), g('mouse', 10, 0.3, 4)],
      [g('mole', 6, 1.6), g('pigeon', 8, 1.1, 2)],
      [g('rabbit', 14, 0.65), g('slug', 5, 1.8, 4)],
      [g('mouse', 12, 0.26), g('mole', 6, 1.6, 3), g('pigeon', 8, 1, 6)],
      [g('slug', 10, 1.2), g('rabbit', 12, 0.6, 3)],
      [g('badger', 1, 1, 4), g('rabbit', 8, 0.8), g('mouse', 10, 0.3, 8), g('pigeon', 6, 1.2, 12)],
    ],
  },
];

// The endless Open Day on the show field. Waves are built from a budget.
export const OPEN_DAY = {
  id: 'open', name: 'Open Day', season: 'show', compost: 200, hp: 1.1, prize: null, barrow: 6,
  newPest: null, unlock: [], openAfter: 'lettuce',
  brief: 'The show field, open to all. The waves never stop, but every third wave your beds grow back a little. How long can you keep a harvest?',
  map: [
    '.......E.',
    '.o..L..#.',
    '.#######.',
    '.#.o.K.o.',
    '.#U......',
    '.#..o..t.',
    '.######..',
    '..C.R.#o.',
    '.o..o.#..',
    '.######..',
    '.#.P.B.o.',
    '.#o.....w',
    'f###X....',
  ],
  regrow: 3,          // every third wave, each bed gets one veg back (up to its start)
};
export const ENDLESS = {
  costs: { rabbit: 1, pigeon: 1.3, slug: 2.4, mouse: 0.45, mole: 1.8, badger: 18 },
  budget: (i) => 9 + i * 3.2 + i * i * 0.12,
  hp: (i) => 1 + i * 0.07,
  pool: (i) => ['rabbit', 'pigeon', 'slug', 'mouse', 'mole'].slice(0, Math.min(5, 1 + Math.floor((i + 1) / 1.5))),
  bossEvery: 8,
};

// first-time hints, keyed by what triggers them
export const HINTS = {
  plant: 'Tap a soil spot to plant a helper',
  thief: 'A thief! Knock it out before it leaves and the veg drops back',
  saved: 'Saved! The veg went back in its bed',
  pigeon: 'Pigeons fly over the path: only the scarecrow and bees hit them in the air',
  slug: 'Slugs shrug off water. Hedgehogs love them',
  mouse: 'Mice come in a scurry: soak them or set a cat on them',
  mole: 'Molehills! The mole is under there. Hit it when it pops up to eat',
  badger: 'Old Brock! Throw everything at him before he leaves',
  upgrade: 'Tap a helper to make it stronger or dig it up',
  early: 'Ready? Start the next wave early for bonus compost',
  speed: 'Tap ▶▶ to speed things up',
};

// Every tuning table for Chop Stall: the stage, the ingredients, the cuts,
// the dishes on the menu (and the fame that adds each one), the pace of a
// night, the pay and the hints. Pure: the rules, the tests and the bot read it.

export const W = 360, H_MIN = 620, H_MAX = 800;
export const DT = 1 / 120;          // the rules' fixed step
export const G = 760;               // gravity, logical px/s²

// Layout the rules need (the tickets' rail and where pieces fly to).
export const RAIL_Y = 50;           // top of a ticket
export const TICKET_W = (W - 24) / 3;
export const LINE_H = 28;
export const COUNTER = 124;         // the counter across the bottom
export const APEX_MIN = 222;        // nothing is thrown up into the tickets
export const slotX = (i) => 8 + i * (TICKET_W + 4) + TICKET_W / 2;
export const lineY = (i) => RAIL_Y + 38 + i * LINE_H;

// Ingredients. `r` is the size, `ext` the sampled outline (x and y radii as a
// share of r) for the shapes that are long rather than round, `juice` the
// colour of what flies off a cut.
export const ING = {
  tomato:    { name: 'Tomato',    r: 32, ext: [1, 0.9],    juice: '#ff4a3a', spin: 3 },
  onion:     { name: 'Red onion', r: 30, ext: [1, 1.05],   juice: '#e7a6d1', spin: 3 },
  lime:      { name: 'Lime',      r: 27, ext: [1.08, 0.88], juice: '#a6e55a', spin: 4 },
  pepper:    { name: 'Pepper',    r: 33, ext: [1, 0.95],   juice: '#ffd13a', spin: 3 },
  carrot:    { name: 'Carrot',    r: 31, ext: [0.45, 1.1], juice: '#ff9a2e', spin: 4 },
  mushroom:  { name: 'Mushroom',  r: 29, ext: [1, 0.95],   juice: '#e8d6b8', spin: 3 },
  egg:       { name: 'Egg',       r: 25, ext: [0.8, 1],    juice: '#ffd23a', spin: 1.2 },
  chilli:    { name: 'Chilli',    r: 26, ext: [1.1, 0.45], juice: '#ff3b2e', spin: 6 },
  cucumber:  { name: 'Cucumber',  r: 30, ext: [1.25, 0.6], juice: '#bdf07a', spin: 3 },
  aubergine: { name: 'Aubergine', r: 33, ext: [0.8, 1.05], juice: '#e9dcb8', spin: 2.5 },
};
export const ING_KEYS = Object.keys(ING);

// What a ticket can ask for: SLICE is one cut, DICE is three cuts before the
// pieces land (time slows on it after the first), WHOLE is a tap to catch it
// unbroken: cutting it cracks it.
export const CUTS = {
  slice: { label: 'SLICE', cuts: 1, pay: 4, col: '#9be15d' },
  dice:  { label: 'DICE',  cuts: 3, pay: 7, col: '#ff9ad0' },
  whole: { label: 'TAP',   cuts: 0, pay: 5, col: '#7fd6ff' },
};

// The menu. A dish joins it once your fame (everything you have ever taken)
// reaches `fame`. Lines are [ingredient, cut, how many]; three at most, so a
// ticket fits on the rail.
export const DISHES = [
  { id: 'salsa',    name: 'Salsa',            fame: 0,    lines: [['tomato', 'slice', 2], ['onion', 'dice', 1], ['lime', 'slice', 1]] },
  { id: 'tacos',    name: 'Tacos',            fame: 0,    lines: [['lime', 'slice', 1], ['onion', 'slice', 1], ['pepper', 'slice', 1]] },
  { id: 'salad',    name: 'Street salad',     fame: 0,    lines: [['tomato', 'slice', 1], ['carrot', 'slice', 2]] },
  { id: 'skewers',  name: 'Skewers',          fame: 150,  lines: [['pepper', 'dice', 1], ['mushroom', 'slice', 2]] },
  { id: 'noodles',  name: 'Noodle bowl',      fame: 400,  lines: [['carrot', 'slice', 1], ['mushroom', 'slice', 1], ['egg', 'whole', 1]] },
  { id: 'stirfry',  name: 'Stir fry',         fame: 750,  lines: [['pepper', 'slice', 1], ['carrot', 'dice', 1], ['chilli', 'slice', 1]] },
  { id: 'rice',     name: 'Fried rice',       fame: 1150,  lines: [['egg', 'whole', 1], ['onion', 'dice', 1], ['carrot', 'dice', 1]] },
  { id: 'cucumber', name: 'Smashed cucumber', fame: 1650, lines: [['cucumber', 'slice', 2], ['chilli', 'slice', 1], ['lime', 'slice', 1]] },
  { id: 'rolls',    name: 'Spring rolls',     fame: 2200, lines: [['cucumber', 'slice', 1], ['carrot', 'slice', 1], ['mushroom', 'dice', 1]] },
  { id: 'curry',    name: 'Aubergine curry',  fame: 2900, lines: [['aubergine', 'dice', 1], ['tomato', 'dice', 1], ['chilli', 'slice', 1]] },
  { id: 'stew',     name: 'Market stew',      fame: 3700, lines: [['aubergine', 'slice', 1], ['pepper', 'dice', 1], ['tomato', 'slice', 2]] },
  { id: 'special',  name: 'Night special',    fame: 4600, lines: [['egg', 'whole', 2], ['chilli', 'dice', 1], ['aubergine', 'slice', 1]] },
];
export const DISH = Object.fromEntries(DISHES.map((d) => [d.id, d]));
export const MASTER = 30;           // serve a dish this often and it is mastered: half as much again
export const menuFor = (fame) => DISHES.filter((d) => fame >= d.fame).map((d) => d.id);
export const nextDish = (fame) => DISHES.find((d) => d.fame > fame) || null;

// The pace of a night. Ramps have floors and caps so it never becomes unfair.
export const NIGHT = {
  len: 100,            // seconds of service
  lastOrders: 5,       // no new tickets in the last few seconds
  walkOffs: 3,         // this many customers walk off and the night ends
  firstTicket: 0.6,
  ticketGap: [1.2, 3],  // seconds before an empty slot fills (2.5 in the first 10 s)
  slicesOnly: 12,      // the first tickets of a night ask for slices only
  patience: (t) => Math.max(14, 22 - t * 0.08),
  perLine: 3,          // extra patience per line on a ticket
  vipAfter: 30, vipChance: 0.12, vipPatience: 0.7, vipTip: 3,
  rushAt: 25,          // the late rush: the last 25 s
  wanted: 0.62,        // share of throws that something on a ticket needs
  volleyGap: (t, rush) => (rush ? [0.85, 1.3] : t < 20 ? [1.8, 2.4] : [1.15, 1.8]),
  volleySize: (t, rush) => (t < 8 ? [1] : t < 25 ? [1, 2, 2] : rush ? [2, 3, 3, 4] : [1, 2, 3]),
  stagger: [0.09, 0.26],
  hang: 1.1,           // seconds time slows on an item being diced
  hangG: 0.28,
};
export const PAY = { tipMax: 10, waste: 2, master: 1.5, chain: [0, 0, 2, 5, 9, 14] };
export const CHAIN_WORDS = ['', '', 'Double chop!', 'Triple chop!', "Chef's kiss!", 'Knife hands!'];

export const HINTS = {
  start: 'Swipe through what the tickets want.',
  dice: 'DICE: three cuts before it lands. Time slows after the first.',
  whole: 'TAP an egg to catch it whole. Cut it and it cracks.',
  waste: 'Nobody ordered that: chopping it wastes stock.',
  vip: 'A gold ticket: a hurried customer who tips three times as much.',
  walk: 'Watch the bars on the tickets. Three walk-offs and the stall shuts.',
  rush: 'The late rush: everything comes faster now.',
};

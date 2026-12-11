// Every tuning table for Mosaica, pure (no DOM): the kiln's board, the
// pieces, the glazes, the five kilns, heat and ash, gold seams, scoring, the
// Courtyard's rooms and the hints.
export const W = 360, H_MIN = 600, H_MAX = 780;
// The play frame (the kiln's mouth, the grate strip and the tray) is FRAME_H
// tall and sits at the bottom of the stage; taller phones get more of the
// kiln's dome and chimney above it.
export const FRAME_H = 548;
// The board: 8 x 12 cells of 36 px.
export const COLS = 8, ROWS = 12, CELL = 36;
export const BX = (W - COLS * CELL) / 2, BY = 12; // the board's top left, in frame px
export const GRATE_Y = BY + ROWS * CELL + 4; // the grate strip under the board (26 tall)
export const TRAY_Y = GRATE_Y + 30, TRAY_H = 70; // the three-slot tray
export const SLOT_W = 106, SLOT_GAP = 8;
export const SLOT_X = [0, 1, 2].map((i) => (W - 3 * SLOT_W - 2 * SLOT_GAP) / 2 + i * (SLOT_W + SLOT_GAP));

// Pieces as cells [row, col] in their first turn. Internal ids only: the game
// never names them.
export const SHAPES = {
  d2: [[0, 0], [0, 1]],
  i3: [[0, 0], [0, 1], [0, 2]],
  l3: [[0, 0], [1, 0], [1, 1]],
  i4: [[0, 0], [0, 1], [0, 2], [0, 3]],
  o4: [[0, 0], [0, 1], [1, 0], [1, 1]],
  t4: [[0, 0], [0, 1], [0, 2], [1, 1]],
  s4: [[0, 1], [0, 2], [1, 0], [1, 1]],
  z4: [[0, 0], [0, 1], [1, 1], [1, 2]],
  j4: [[0, 0], [1, 0], [1, 1], [1, 2]],
  l4: [[0, 2], [1, 0], [1, 1], [1, 2]],
  u5: [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2]],
  p5: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]],
  v5: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]],
  x5: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]],
  i5: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
};
// A kiln draws its pieces from a bag of these (each id once a bag, shuffled).
export const POOLS = {
  base: ['i3', 'l3', 'i4', 'o4', 't4', 's4', 'z4', 'j4', 'l4', 'd2'],
  grove: ['d2', 'i3', 'l3', 'i4', 'o4', 't4', 's4', 'z4', 'j4', 'l4', 'u5', 'p5', 'i5'],
  moon: ['d2', 'd2', 'i3', 'l3', 'i4', 'o4', 't4', 's4', 'z4', 'j4', 'l4', 'p5', 'v5'],
};

// Glazes, one letter each, so a fired row is an 8-letter string (the
// Courtyard keeps them). `k` is ash (clinker), `g` is gold. Every glaze has
// a painted motif so they never rely on colour alone.
export const GLAZES = {
  r: { name: 'Sienna', base: '#d2552a', hi: '#f08a55', lo: '#8e2f14', motif: 'flower' },
  o: { name: 'Ochre', base: '#e9a92a', hi: '#ffd46a', lo: '#a26a10', motif: 'sun' },
  v: { name: 'Olive', base: '#6f9a3a', hi: '#a6cf62', lo: '#3f5f1e', motif: 'leaf' },
  c: { name: 'Cream', base: '#f1e2c0', hi: '#fffaf0', lo: '#bfa57a', motif: 'dot' },
  t: { name: 'Teal', base: '#2a9a8e', hi: '#62d2c2', lo: '#14605a', motif: 'wave' },
  b: { name: 'Cobalt', base: '#2a58c8', hi: '#6a92f0', lo: '#142f78', motif: 'wave' },
  s: { name: 'Sky', base: '#58b4ea', hi: '#a6e0ff', lo: '#2a6e9a', motif: 'ring' },
  w: { name: 'Salt', base: '#f4f6f8', hi: '#ffffff', lo: '#aab4c0', motif: 'star' },
  y: { name: 'Lemon', base: '#f2d03a', hi: '#fff08a', lo: '#a88a10', motif: 'sun' },
  e: { name: 'Sage', base: '#8fb08a', hi: '#c6e2bc', lo: '#557050', motif: 'leaf' },
  n: { name: 'Fig', base: '#7a3a8a', hi: '#b26ac2', lo: '#481c54', motif: 'flower' },
  h: { name: 'Honey', base: '#d8902a', hi: '#ffc46a', lo: '#8a5410', motif: 'diamond' },
  a: { name: 'Clay', base: '#b8643a', hi: '#e2946a', lo: '#6e3418', motif: 'dot' },
  f: { name: 'Flame', base: '#f0502a', hi: '#ff9a6a', lo: '#9a2410', motif: 'diamond' },
  x: { name: 'Coal', base: '#3a3446', hi: '#6a6280', lo: '#1c1824', motif: 'star' },
  q: { name: 'Pearl', base: '#e8eef4', hi: '#ffffff', lo: '#9aa8b8', motif: 'ring' },
  l: { name: 'Celadon', base: '#8ec8b0', hi: '#c8f0e0', lo: '#4e8a74', motif: 'leaf' },
  i: { name: 'Indigo', base: '#3a3a9a', hi: '#7272d8', lo: '#1c1c5a', motif: 'star' },
  k: { name: 'Ash', base: '#5a5048', hi: '#7a7068', lo: '#2e2824', motif: 'ash' },
  g: { name: 'Gold', base: '#e8b830', hi: '#fff0a0', lo: '#9a6a10', motif: 'seam' },
};

// The five kilns. Each has its glazes, pieces, song, backdrop colours and
// pace. `heatEvery`: rows fired per heat step. `ashFrom`: the heat at which
// ash starts to rise (0 = from the first drop). `mult`: score multiplier.
// `open`: the Courtyard room that must be finished first (null = open).
export const KILNS = [
  { id: 'terracotta', name: 'Terracotta Yard', note: 'Warm earth glazes. The place to learn.', glazes: ['r', 'o', 'v', 'c', 't'], pool: 'base', heatEvery: 8, ashFrom: 2, mult: 1, song: 'terracotta', open: null,
    sky: ['#f6a860', '#ffe0a8'], brick: '#b45a32', brick2: '#8e4024', fire: '#ff8a2a' },
  { id: 'harbour', name: 'Harbour Blue', note: 'Four sea glazes, so Sets come easier. Ash from the first heat.', glazes: ['b', 's', 'w', 't'], pool: 'base', heatEvery: 8, ashFrom: 1, mult: 1.2, song: 'harbour', open: 'gate',
    sky: ['#5ab4e8', '#d8f2ff'], brick: '#e8e2d4', brick2: '#b8ae9a', fire: '#ffb04a' },
  { id: 'grove', name: 'Olive Grove', note: 'Five-tile pieces join the bag.', glazes: ['v', 'y', 'e', 'n', 'c'], pool: 'grove', heatEvery: 8, ashFrom: 2, mult: 1.35, song: 'grove', open: 'fountain',
    sky: ['#9acb6a', '#f2f0b0'], brick: '#c8a06a', brick2: '#94703e', fire: '#ffa03a' },
  { id: 'ember', name: 'Ember Kiln', note: 'Ash rises from the very first drop.', glazes: ['f', 'h', 'a', 'x', 'o'], pool: 'base', heatEvery: 8, ashFrom: 0, mult: 1.5, song: 'ember', open: 'cloister',
    sky: ['#3a1a2a', '#a8402a'], brick: '#6a3a2e', brick2: '#4a241c', fire: '#ff5a1a' },
  { id: 'moon', name: 'Moon Porcelain', note: 'Three glazes, every piece, and the kiln heats fast.', glazes: ['q', 'l', 'i'], pool: 'moon', heatEvery: 6, ashFrom: 1, mult: 2, song: 'moon', open: 'bath',
    sky: ['#1a2050', '#5a6aa8'], brick: '#d8dce8', brick2: '#9aa0b8', fire: '#8ab8ff' },
];
export const KILN = Object.fromEntries(KILNS.map((k) => [k.id, k]));

// Heat: five steps. Each multiplies a fired row's points.
export const HEAT = [
  { name: 'Warm', mult: 1 },
  { name: 'Hot', mult: 1.5 },
  { name: 'Fierce', mult: 2 },
  { name: 'White Hot', mult: 2.5 },
  { name: 'Blaze', mult: 3 },
];
// Ash: once it has started, a row of clinker rises from the grate every
// ASH_EVERY[heat] drops, pushing the stack up, with ASH_GAPS[heat] gaps.
// At Blaze the fire keeps building: every `heatEvery` rows more, ash comes
// one drop sooner, down to ASH_MIN, and from the second step past Blaze
// each ash row has three gaps.
export const ASH_EVERY = [12, 10, 9, 8, 7];
export const ASH_GAPS = [1, 1, 1, 2, 2];
export const ASH_MIN = 2;

// Scoring. LINES: points for rows fired by one drop (more than 4 pays 4's
// plus 500 each). A Set is a fired row with SET_MIN or more tiles of one
// glaze. A streak is drops in a row that each fire a row.
export const LINES = [0, 100, 300, 600, 1000];
export const SET_MIN = 6, SET_PTS = 250, STREAK_PTS = 50, GOLD_TILE = 40;
export const linePts = (n) => (n <= 4 ? LINES[n] : LINES[4] + (n - 4) * 500);

// Gold seams: fill a row's gaps with gold and fire it. One to start, one more
// for every FLAKES rows fired, at most MAX held. A row needs MIN_TILES tiles
// and at most MAX_GAPS gaps.
export const GOLD = { start: 1, flakes: 5, max: 2, minTiles: 5, maxGaps: 3 };

// The Courtyard: every row you fire is laid into its floor, room by room,
// in your own glazes. A finished room opens the next kiln. `w` x `h` tiles,
// laid ring by ring from the outside in (8 tiles a row).
export const ROOMS = [
  { id: 'gate', name: 'Gate Path', rows: 14, w: 14, h: 8, opens: 'harbour' },
  { id: 'fountain', name: 'Fountain Court', rows: 30, w: 16, h: 15, opens: 'grove' },
  { id: 'cloister', name: 'Cloister Walk', rows: 48, w: 24, h: 16, opens: 'ember' },
  { id: 'bath', name: 'Bath House', rows: 64, w: 32, h: 16, opens: 'moon' },
  { id: 'terrace', name: 'Moon Terrace', rows: 96, w: 32, h: 24, opens: null },
];
export const COURT_ROWS = ROOMS.reduce((s, r) => s + r.rows, 0);
// which room a laid row number (0-based) falls in, and its place there
export function roomAt(n) {
  let a = 0;
  for (let i = 0; i < ROOMS.length; i++) { if (n < a + ROOMS[i].rows) return { room: i, at: n - a }; a += ROOMS[i].rows; }
  return null;
}
export function roomsDone(laid) { let a = 0, n = 0; for (const r of ROOMS) { a += r.rows; if (laid >= a) n++; } return n; }
export function kilnsOpen(laid) {
  const done = roomsDone(laid);
  return KILNS.filter((k) => !k.open || ROOMS.findIndex((r) => r.id === k.open) < done).map((k) => k.id);
}
// the tiles of a w x h room in laying order: ring by ring, from the outside in
export function ringOrder(w, h) {
  const out = []; let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
  while (x0 <= x1 && y0 <= y1) {
    for (let x = x0; x <= x1; x++) out.push([x, y0]);
    for (let y = y0 + 1; y <= y1; y++) out.push([x1, y]);
    if (y1 > y0) for (let x = x1 - 1; x >= x0; x--) out.push([x, y1]);
    if (x1 > x0) for (let y = y1 - 1; y > y0; y--) out.push([x0, y]);
    x0++; y0++; x1--; y1--;
  }
  return out;
}

// One-line hints, each shown once (the first time it matters).
export const HINTS = {
  drag: 'Drag a piece from the tray up to a column, then let go: it drops straight down.',
  rotate: 'Tap a piece in the tray to turn it.',
  fire: 'A full row fires! Every row you fire is laid in your Courtyard.',
  set: 'A Set: six or more tiles of one glaze in a fired row score extra.',
  streak: 'A streak: keep firing a row with each drop for bonus points.',
  gold: 'A gold seam! Tap Mend, then a row with up to 3 gaps: gold fills them and it fires.',
  heat: 'The kiln heats up: every row is worth more now.',
  ash: 'Ash rises from the grate when its count runs out, pushing everything up. Fire rows to stay ahead.',
  nofit: 'That piece won’t fit there. Try another column, or turn it.',
  low: 'Nearly full! Use a gold seam, or fire a row low down.',
};

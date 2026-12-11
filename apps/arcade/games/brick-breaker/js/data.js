// Every tuning table for Brick Breaker, pure (no DOM): the stage, the ember,
// the board, the crates, the walls of the festival, heat, gifts, charms,
// scoring and the one-line hints.

// ---------- the stage ----------
export const W = 360, H_MIN = 600, H_MAX = 780;
export const DT = 1 / 120;          // the rules' fixed step
export const HUD_H = 58;            // the dark strip the HUD sits on
export const FRAME = 10;            // the side and top rails
export const COLS = 9, ROWS = 12;
export const GAP = 3;
export const BW = (W - FRAME * 2 - GAP * (COLS - 1)) / COLS; // about 35 px
export const BH = 16;
export const WALL_TOP = HUD_H + 36; // the top row of crates
export const BOARD_FROM_BOTTOM = 92; // the board's top edge sits this far above the bottom

// ---------- the ember (the ball) ----------
export const EMBER = {
  r: 6,
  speed0: 300,       // px/s on the first wall
  perWall: 12,       // and this much faster each wall
  wallCap: 500,      // the starting speed never passes this
  perHit: 2.5,       // each board touch adds this, up to the wall's speed + `rally`
  rally: 80,
  cap: 570,          // fairness cap: never faster than this, whatever happens
  minAngle: 0.36,    // radians from horizontal: the ember never runs flatter than this (about 21 degrees)
  maxBounce: 1.08,   // radians from straight up off the edge of the board (about 62 degrees)
  stale: 7,          // seconds with no break and no board touch before bounces start to wander
  maxEmbers: 6,
};

// ---------- the board (the paddle) ----------
export const BOARD = { w: 66, h: 12, wide: 34, maxV: 2600, catchHold: 2.4, serveAuto: 0 };

// ---------- crates (the bricks) ----------
// hp: hits to break; pts: points; `iron` takes no harm from the ember, only
// from a fuse's blast; a fuse crate blasts its neighbours after `FUSE_DELAY`
// and lights any fuse crate beside it; a gift crate always drops a gift.
export const CRATES = {
  p: { id: 'paper', hp: 1, pts: 10 },
  d: { id: 'twine', hp: 2, pts: 20 },
  k: { id: 'pot', hp: 3, pts: 30 },
  '#': { id: 'iron', hp: 1, pts: 60, iron: true },
  f: { id: 'fuse', hp: 1, pts: 15, fuse: true },
  g: { id: 'gift', hp: 1, pts: 15, gift: true },
};
export const FUSE_DELAY = 0.2;      // from a fuse crate breaking to its blast
export const BLAST_PTS = 0.5;       // a blast's heat, against 1 for an ember's break
// No hunting for the last crate: once only `n` are left, a long wick on the
// top rail lights and burns down; at the end the last crates go up on their own.
export const LAST = { n: 3, t: 9 };

// ---------- heat (the combo) ----------
// Every crate the ember breaks adds 1 heat; each touch of the board keeps
// only `keep` of it. Hot doubles the points; Blaze trebles them and the
// ember burns straight through one-hit crates.
export const HEAT = { hot: 5, blaze: 12, max: 20, keep: 0.5, keepHands: 0.72 };
export function heatLevel(h) { return h >= HEAT.blaze ? 2 : h >= HEAT.hot ? 1 : 0; }
export const HEAT_MULT = [1, 2, 3];

// ---------- gifts (power-ups) ----------
// Gifts fall from gift crates (always) and from others now and then.
export const GIFT = { vy: 115, chance: 0.07, w: 26, h: 16 };
export const GIFTS = {
  wide:   { name: 'Long board', t: 12, col: '#ffb703', n: 3 },
  twin:   { name: 'Three embers', t: 0, col: '#ff5d8f', n: 3 },
  catch:  { name: 'Sticky board', t: 0, uses: 5, col: '#7ae582', n: 2 },
  candle: { name: 'Roman candle', t: 6, col: '#c77dff', n: 2 },
  slow:   { name: 'Slow match', t: 10, col: '#8ecae6', n: 2, f: 0.72 },
  life:   { name: 'Spare ember', t: 0, col: '#ff6b3d', n: 0.3 },
};
export const GIFT_IDS = Object.keys(GIFTS);
export const CANDLE = { every: 0.28, v: 620 };
export const LIVES = 3, MAX_LIVES = 5;

// ---------- charms ----------
// Picked one of three at the stall after every second wall; they last the
// night. Some are unlocked from the start, the rest by a feat.
export const CHARMS = [
  { id: 'long', name: 'Long Board', how: 'Your board is 12 px longer.', max: 2 },
  { id: 'lucky', name: 'Lucky Wrap', how: 'Gifts fall twice as often.', max: 2 },
  { id: 'star', name: 'Star Fuse', how: 'Fuse blasts reach the corners too.', max: 1 },
  { id: 'hands', name: 'Warm Hands', how: 'The board cools your heat less.', max: 1 },
  { id: 'linger', name: 'Long Wick', how: 'Gifts last half as long again.', max: 2 },
  { id: 'spare', name: 'Spare Ember', how: 'One more ember, now.', max: 3 },
  { id: 'heavy', name: 'Heavy Ember', how: 'The ember hits twice as hard.', max: 1, feat: 'lane', featHow: 'Reach Lantern Lane.' },
  { id: 'net', name: 'Safety Net', how: 'Once a wall, a net under the board catches a falling ember.', max: 1, feat: 'flawless', featHow: 'Clear a wall without losing an ember.' },
  { id: 'magnet', name: 'Lodestone', how: 'Falling gifts drift towards the board.', max: 1, feat: 'gifts', featHow: 'Catch 25 gifts, over any nights.' },
  { id: 'sparkler', name: 'Sparkler', how: 'Every 12th crate you break fires a candle burst.', max: 1, feat: 'chain', featHow: 'Chain 6 fuse crates in one blast.' },
];
export const CHARM = Object.fromEntries(CHARMS.map((c) => [c.id, c]));
export const STALL_EVERY = 2;   // a stall after every second wall

// ---------- scoring ----------
export const PTS = { wall: 250, perWall: 40, flawless: 300, ironBlast: 60, gift: 25 };

// ---------- the festival: four towns, five walls each ----------
// Rows of nine. '.' empty, p paper, d twine (2 hits), k pot (3), # iron, f fuse, g gift.
export const TOWNS = [
  { id: 'harbour', name: 'Harbour Fair', sky: ['#ff9e6d', '#c3477a', '#3b1d5e'], far: '#5a2a6e', near: '#2f1846', water: '#1f6f8b', wraps: ['#ff5d5d', '#ffb703', '#ffd166', '#7ae582', '#4cc9f0'], song: 'harbour' },
  { id: 'lane', name: 'Lantern Lane', sky: ['#7b2d8e', '#3d1a6e', '#160c35'], far: '#4a1f63', near: '#22103e', water: null, wraps: ['#ff4d6d', '#ff8c42', '#ffd23f', '#ee6bdb', '#9d4edd'], song: 'lane' },
  { id: 'fort', name: 'Hill Fort', sky: ['#2c6e9b', '#1b3f78', '#0c1a3d'], far: '#244b6e', near: '#12284a', water: null, wraps: ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#a8dadc'], song: 'fort' },
  { id: 'park', name: 'Starfall Park', sky: ['#1b4b5a', '#14213d', '#05070f'], far: '#1d3a4a', near: '#0b1a24', water: null, wraps: ['#80ffdb', '#72efdd', '#ffd6ff', '#ffc8dd', '#bde0fe'], song: 'park' },
];
export const WALLS = [
  // Harbour Fair: learn the board, gifts, then fuses
  { name: 'First Lights', rows: ['.........', 'ppppppppp', 'ppppppppp', 'pppgpgppp', 'ppppppppp', 'ppppppppp'] },
  { name: 'Bunting', rows: ['p.p.p.p.p', 'pp.ppp.pp', '.ppdddpp.', 'ppdpgpdpp', '.ppdddpp.', 'pp.ppp.pp', 'p.p.p.p.p'] },
  { name: 'First Fuse', rows: ['ppppppppp', 'pdddddddp', 'pdfffffdp', 'pdddddddp', 'ppppgpppp', '.........', '..ppppp..'] },
  { name: 'Lighthouse', rows: ['....d....', '...ddd...', '...pgp...', '...pfp...', '..ppfpp..', '..ppfpp..', '.ppdfdpp.', 'ppppfpppp', 'kkkkkkkkk'] },
  { name: 'Pier Lights', rows: ['g.......g', 'pp.ddd.pp', 'pp.dkd.pp', 'ffffffff.', 'pp.ddd.pp', 'pp.....pp', '.fffffff.', 'ppppppppp'] },
  // Lantern Lane: iron, and fuses to clear it
  { name: 'Iron Gate', rows: ['ppppppppp', 'p#######p', 'pdffgffdp', 'p#.#.#.#p', 'ppppppppp', 'd.d.d.d.d'] },
  { name: 'Paper Lanterns', rows: ['.d..d..d.', 'ddd.d.ddd', 'dgd.f.dgd', 'ddd.f.ddd', '.d..f..d.', '....f....', 'kk.pfp.kk', 'pp.ppp.pp'] },
  { name: 'Tea House', rows: ['....k....', '..kkkkk..', '.ddddddd.', 'dd#ddd#dd', 'pfpfgfpfp', 'pfpppppfp', 'pfp#.#pfp', 'pfpp.ppfp'] },
  { name: 'Dragon Dance', rows: ['ff.......', '.ff....dd', '..ff..ddk', '...ffdd..', '....ff...', '..ddkff..', 'dd....ff.', 'k.......f', 'ppgpppgpp'] },
  { name: 'Lane End', rows: ['#.#.#.#.#', 'kdkdkdkdk', 'dfdfdfdfd', 'pfpfpfpfp', 'fffffffff', 'pp#ppp#pp', 'g.......g'] },
  // Hill Fort: pots and walls
  { name: 'Gatehouse', rows: ['k.k.k.k.k', 'kkkkkkkkk', 'dd##.##dd', 'dd.f.f.dd', 'dd.fgf.dd', 'dd.fff.dd', 'ppppppppp'] },
  { name: 'Ramparts', rows: ['d.d.d.d.d', 'ddddddddd', '#k#k#k#k#', 'ppppppppp', 'f.f.f.f.f', 'fffffffff', '.........', 'ggp...pgg'] },
  { name: 'The Keep', rows: ['..#####..', '..#kkk#..', '..#kgk#..', '..#kfk#..', '..##f##..', 'ppppfpppp', 'ddddfdddd', 'pppfffppp'] },
  { name: 'Drawbridge', rows: ['kdkdkdkdk', 'fffffffff', '#.#.#.#.#', 'ddddddddd', '.........', 'pp.pgp.pp', 'g.......g'] },
  { name: 'Beacon Hill', rows: ['....g....', '...kfk...', '..kdfdk..', '.kdpfpdk.', 'kdppfppdk', '#########', 'ffff.ffff', 'ppppppppp'] },
  // Starfall Park: everything at once
  { name: 'Bandstand', rows: ['...ddd...', '..ddddd..', '.kkkkkkk.', '.f.f.f.f.', '.p.pgp.p.', '.f.f.f.f.', 'ddddddddd', '#.......#'] },
  { name: 'Ferris Wheel', rows: ['..ddddd..', '.d..f..d.', 'd...f...d', 'd.ffgff.d', 'd...f...d', '.d..f..d.', '..ddddd..', '....k....', '...kkk...'] },
  { name: 'Carousel', rows: ['kkkkkkkkk', 'k#ppgpp#k', 'kfffffffk', 'kdpdpdpdk', 'kfffffffk', 'k#ppgpp#k', 'kkkkkkkkk'] },
  { name: 'Lake of Stars', rows: ['g.d.k.d.g', '.d.k#k.d.', 'd.k#f#k.d', '.k#fff#k.', 'k#fffff#k', '.k#fff#k.', 'd.k#f#k.d', '.d.k.k.d.', 'p.d.k.d.p'] },
  { name: 'The Finale', rows: ['#kkkkkkk#', 'kfffffffk', 'kdgdddgdk', 'kfffffffk', 'kdddddddk', 'k#######k', 'kfffffffk', 'ppppppppp', 'ggggggggg'] },
];
export function townOf(i) { return Math.floor((i % WALLS.length) / 5); }
export function encoreOf(i) { return Math.floor(i / WALLS.length); }

// ---------- one-line hints, each shown once ----------
export const HINTS = {
  first: 'Drag anywhere to steer the board. Let go to launch the ember.',
  gift: 'A gift! Catch it on the board.',
  fuse: 'Fuse crates blast the crates around them, and light other fuses.',
  iron: 'Iron shrugs off the ember. Only a fuse blast breaks it.',
  hot: 'Hot! Points are doubled. Every touch of the board cools it a little.',
  blaze: 'Blaze! Points x3, and the ember burns through paper.',
  catch: 'Sticky board: the ember waits on it. Let go to fire it again.',
  pot: 'Pots take three hits. Twine takes two.',
  stall: 'Pick a charm. It lasts for the rest of tonight.',
  last: 'Last ember! Keep it up.',
  wick: 'The last crates are lit. Break them yourself before the wick burns down, for the points.',
};

// Every table Shard Rush runs on. Pure: no DOM, so the rules and the tests
// can import it.

export const W = 360, H_MIN = 600, H_MAX = 780;
export const N = 8;          // the bench is 8 x 8 shards
export const CELL = 40;      // logical px per cell

// The shards. Each colour has its own cut, so no one has to tell them apart
// by colour alone. `pane` is the colour its window glass glows.
export const SHARDS = [
  { id: 'ruby',     name: 'Ruby',     cut: 'kite',     base: '#ff3b5c', light: '#ff9aac', dark: '#a3122f', pane: '#ff4d6a' },
  { id: 'sapphire', name: 'Sapphire', cut: 'drop',     base: '#2f8cff', light: '#9ccfff', dark: '#14469e', pane: '#3d9bff' },
  { id: 'emerald',  name: 'Emerald',  cut: 'step',     base: '#1fcf6e', light: '#93f5bc', dark: '#0b7a3c', pane: '#2ee07f' },
  { id: 'topaz',    name: 'Topaz',    cut: 'tri',      base: '#ffb21e', light: '#ffe08a', dark: '#b06400', pane: '#ffc43d' },
  { id: 'amethyst', name: 'Amethyst', cut: 'round',    base: '#b04dff', light: '#dcb0ff', dark: '#6417a8', pane: '#bd66ff' },
  { id: 'opal',     name: 'Opal',     cut: 'hex',      base: '#e8eef7', light: '#ffffff', dark: '#8b9bb4', pane: '#f2f7ff' },
];
export const LETTERS = 'rbgypo'; // a picture's pane letters, in SHARDS order

// Special shards, made by bigger matches.
export const SPECIALS = {
  h: { name: 'Beam', text: 'Four in a row makes a Beam. Match it to clear its whole row.' },
  v: { name: 'Beam', text: 'Four in a column makes a Beam. Match it to clear its whole column.' },
  nova: { name: 'Nova', text: 'An L or T of five makes a Nova. Match it to burst the shards around it.' },
  prism: { name: 'Prism', text: 'Five in a line makes a Prism. Swap it with any shard to clear every shard of that colour.' },
};

// The halls of the gallery and their windows. A picture is 7 panes wide and
// 9 tall: a letter from LETTERS is a coloured pane to light, `k` is clear
// glass (lit from the start), `.` is stone. A bench mask is 8 x 8: `f` frost,
// `F` thick frost, `s` slag, `.` a plain shard.
export const HALLS = [
  { id: 'dawn', name: 'Dawn Chapel', blurb: 'Warm stone and morning light.', song: 'dawn',
    sky: ['#ffb86b', '#ff6f91'], stone: '#c98b6b', stoneDark: '#7a4a3a', floor: '#5a2d3a' },
  { id: 'tide', name: 'Tide Hall', blurb: 'A sea hall where the light ripples.', song: 'tide',
    sky: ['#5ee0ff', '#2a7bd8'], stone: '#6aa0b8', stoneDark: '#2e5a78', floor: '#1d3657' },
  { id: 'night', name: 'Night Vault', blurb: 'Moonlit glass, and a sixth shard.', song: 'night',
    sky: ['#7a5cff', '#2b1a6b'], stone: '#7b6aa8', stoneDark: '#3a2c66', floor: '#1d1440' },
];

const EMPTY = ['........', '........', '........', '........', '........', '........', '........', '........'];

// `radiant`: finish with this many moves left to make the window Radiant.
export const WINDOWS = [
  // ---- Dawn Chapel: learning to light glass ----
  { id: 'sunrise', name: 'Sunrise', hall: 0, colors: 5, per: 2, moves: 20, radiant: 8, teach: 'match', bench: EMPTY,
    pic: ['..kyk..', '.kyyyk.', 'kyyyyyk', 'yyrrryy', 'rrrrrrr', 'bbbbbbb', 'bkbkbkb', 'kgkgkgk', 'ggggggg'] },
  { id: 'tulip', name: 'Tulip', hall: 0, colors: 5, per: 2, moves: 19, radiant: 8, teach: 'beam', bench: EMPTY,
    pic: ['..kkk..', '.krkrk.', 'krrrrrk', 'krrprrk', 'kkrrrkk', 'kkkgkkk', 'kggkggk', 'kkgggkk', 'yyyyyyy'] },
  { id: 'robin', name: 'Robin', hall: 0, colors: 5, per: 2, moves: 19, radiant: 8, teach: 'frost',
    bench: ['........', '........', '..f..f..', '...ff...', '...ff...', '..f..f..', '........', '........'],
    pic: ['..kkk..', '.kbbbk.', 'kbbbbyk', 'kbrrbkk', 'krrrbbk', 'kkrrbbk', 'kkkbkkk', 'kkykykk', 'ggggggg'] },
  { id: 'lantern', name: 'Lantern', hall: 0, colors: 5, per: 2, moves: 20, radiant: 7, teach: 'nova',
    bench: ['........', '.f....f.', '........', '..F..F..', '..F..F..', '........', '.f....f.', '........'],
    pic: ['..ppp..', '.kpppk.', 'kkyyykk', 'kyyryyk', 'kyrrryk', 'kyyryyk', 'kkyyykk', 'kkpppkk', 'kkkpkkk'] },
  // ---- Tide Hall: slag on the bench ----
  { id: 'fish', name: 'Reef Fish', hall: 1, colors: 5, per: 2, moves: 27, radiant: 9, teach: 'slag',
    bench: ['........', '........', '........', '...ss...', '...ss...', '........', '........', '........'],
    pic: ['..bbb..', '.bbbbb.', 'bbyybbb', 'byyyyby', 'yyryyyb', 'byyyyby', 'bbyybbb', 'bgbbbgb', 'ggbgbgg'] },
  { id: 'lighthouse', name: 'Lighthouse', hall: 1, colors: 5, per: 2, moves: 14, radiant: 4, teach: 'prism',
    bench: ['........', '........', 's......s', '..f..f..', '..f..f..', 's......s', '........', '........'],
    pic: ['..kyk..', '.kyyyk.', 'kkrrrkk', 'kkyyykk', 'kkrrrkk', 'kkyyykk', 'kkrrrkk', 'bbpppbb', 'bbbbbbb'] },
  { id: 'ship', name: 'Tall Ship', hall: 1, colors: 5, per: 2, moves: 16, radiant: 5, teach: 'booster',
    bench: ['........', '..s..s..', '........', 'f..ff..f', 'f..ff..f', '........', '..s..s..', '........'],
    pic: ['..kyk..', '.kkykk.', 'kyyykkk', 'kyyyykk', 'kkkykkk', 'rrrrrrk', 'krrrrrk', 'bbbbbbb', 'bgbbbgb'] },
  { id: 'jelly', name: 'Jellyfish', hall: 1, colors: 5, per: 2, moves: 31, radiant: 10,
    bench: ['........', '.F....F.', '..ffff..', '..f..f..', '..f..f..', '..ffff..', '.F....F.', '........'],
    pic: ['..ppp..', '.ppppp.', 'ppyppyp', 'ppppppp', 'bpbpbpb', 'bpbpbpb', 'bbpbpbb', 'bpbbbpb', 'bbbbbbb'] },
  // ---- Night Vault: six shards ----
  { id: 'moth', name: 'Moon Moth', hall: 2, colors: 6, per: 1, moves: 19, radiant: 7, teach: 'opal', bench: EMPTY,
    pic: ['..kkk..', '.kkokk.', 'opkokpo', 'pppoppp', 'oppoppo', 'kpkokpk', 'kkkokkk', 'kkokokk', 'bbbbbbb'] },
  { id: 'owl', name: 'Owl', hall: 2, colors: 6, per: 1, moves: 29, radiant: 10,
    bench: ['........', '........', '.f.ff.f.', '........', '........', '.f.ff.f.', '........', '........'],
    pic: ['..pkp..', '.ppppp.', 'pyypyyp', 'pyopyop', 'ppprppp', 'pooooop', 'pooooop', 'kpykpyk', 'ggggggg'] },
  { id: 'moon', name: 'Crescent', hall: 2, colors: 6, per: 1, moves: 34, radiant: 11,
    bench: ['s......s', '........', '..F..F..', '...ss...', '...ss...', '..F..F..', '........', 's......s'],
    pic: ['..bbb..', '.bboob.', 'bbooobb', 'bboobyb', 'bboobbb', 'bbooobb', 'bbboobb', 'gbbbbbg', 'ggggggg'] },
  { id: 'comet', name: 'Comet', hall: 2, colors: 6, per: 1, moves: 34, radiant: 12,
    bench: ['.f....f.', 'F.s..s.F', '........', '..f..f..', '..f..f..', '........', 'F.s..s.F', '.f....f.'],
    pic: ['..ppp..', '.pppoy.', 'ppppyyp', 'pppyyop', 'ppyyrpp', 'pyyrppp', 'yyrpppp', 'yrpbbbb', 'rbbbbbb'] },
];

// Rush: the old score chase, now with a clock you can win time back on.
export const RUSH = {
  time: 75, colors: 5,
  perShard: 10,            // points per shard, times the cascade step and the rush multiplier
  multMax: 5, multWindow: 3.2, // a new match within this many seconds raises the multiplier
  timeFor: { beam: 1.5, nova: 2, prism: 3, cascade: 0.5 }, // seconds won back
  timeCap: 99,
  windowTime: 6,           // lighting the Rush window wins this much back
  pics: ['tulip', 'robin', 'lantern', 'lighthouse', 'ship'], // the smaller pictures, so a window takes ~10 moves
};

// Boosters, paid for with glints (earned by lighting windows and in Rush).
export const BOOSTERS = [
  { id: 'chisel', name: 'Chisel', icon: '⛏', cost: 30, text: 'Break any one shard, frost or slag.' },
  { id: 'tongs', name: 'Tongs', icon: '⇄', cost: 25, text: 'Swap two shards next to each other, even without a match. Costs no move.' },
  { id: 'sunbeam', name: 'Sunbeam', icon: '☀', cost: 50, text: 'Clear a whole row.' },
];

export const GLINTS = { firstLight: 25, relight: 6, radiant: 15, perMoveLeft: 2, rushPer: 250, start: 60 };

export const HINT_IDLE = 7; // seconds before a gentle hint shows a move

// One-line lessons, each shown once.
export const HINTS = {
  match: 'Swipe a shard into its neighbour to line up three. Matched shards light the panes of their colour.',
  beam: SPECIALS.h.text,
  nova: SPECIALS.nova.text,
  prism: SPECIALS.prism.text,
  frost: 'Frosted shards can\'t be moved. Match next to them (or with them) to melt the frost.',
  slag: 'Slag is cooled glass with no colour. Match next to it to knock it off the bench.',
  opal: 'A sixth shard: Opal. Six colours mean fewer easy matches, so hunt for Beams and Novas.',
  booster: 'Stuck? Boosters below the bench cost glints: a Chisel, Tongs, or a Sunbeam.',
  shuffle: 'No moves left: the bench reshuffles.',
  rush: 'Rush: score all you can. Beams, Novas and Prisms win back time.',
};

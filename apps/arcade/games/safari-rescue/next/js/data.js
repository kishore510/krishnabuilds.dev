// Every tuning table and the palette. Pure: no DOM.

export const TILE = 32;          // world units per tile
export const MAP_W = 64;         // tiles
export const MAP_H = 40;

// terrain codes
export const T = { GRASS: 0, DRY: 1, TALL: 2, WATER: 3 };
// standing scenery codes
export const SC = { NONE: 0, TREE: 1, BUSH: 2, ROCK: 3 };
// built things
export const B = { NONE: 0, PATH: 1, FENCE: 2, TROUGH: 3, BRIDGE: 4 };

// What the Build tray offers. w/h are the footprint in tiles; `line` tools
// paint a straight row when you drag.
export const TOOLS = {
  path:   { id: 'path',   code: B.PATH,   name: 'Path',   cost: 10,  w: 1, h: 1, line: true,  blurb: 'Trails for visitors and staff.' },
  fence:  { id: 'fence',  code: B.FENCE,  name: 'Fence',  cost: 15,  w: 1, h: 1, line: true,  blurb: 'Close a ring of fence to make a habitat.' },
  trough: { id: 'trough', code: B.TROUGH, name: 'Water trough', cost: 250, w: 2, h: 1, line: false, blurb: 'Fresh water inside a habitat.' },
};
export const TOOL_ORDER = ['path', 'fence', 'trough'];
export const REMOVE_REFUND = 0.5; // share of the cost back when you remove something (undo gives it all back)

export const START_MONEY = 8000;

// Plains zebra. Speeds in world units per second, needs as 0..1 (1 = met).
export const ZEBRA = {
  walk: 21, run: 92, foalRun: 84,
  stride: 26,            // world units per full gait cycle when walking
  runStride: 62,
  hungerRate: 1 / 300,   // full to empty in five minutes of play at 1x
  thirstRate: 1 / 200,
  grazeGain: 1 / 18,
  drinkGain: 1 / 5,
  thirsty: 0.45, hungry: 0.6,
  herdRadius: 4.5 * TILE,
  startleRadius: 4 * TILE,
};

export const ZEBRA_NAMES = ['Doti', 'Milia', 'Kito', 'Zuri', 'Baraka', 'Nuru', 'Imani', 'Jabari', 'Shani', 'Tumaini', 'Rafiki', 'Penda'];

export const SPEEDS = [0, 1, 2, 3];
export const DAY_SECONDS = 150; // sim seconds per in-game day

// The style guide's palette (see docs/safari-rescue/design.md).
export const PAL = {
  ink: '#2a0f2c',
  cream: '#fff6df',
  grass: '#e8b955', grassDark: '#d9a548', grassDot: '#c98f36',
  dry: '#e9c88a', dryDot: '#d2a866',
  tall: '#d6a63f', tallBlade: '#a8892a', tallTip: '#f3d27a',
  water: '#3fa7c9', waterLight: '#7fd3e6', waterDeep: '#2b86ab', mud: '#a8743f',
  path: '#efd9a4', pathEdge: '#d8bb7c',
  wood: '#a8743f', woodDark: '#7a4f28', woodLight: '#c9935a',
  leaf: '#4f7a2a', leafMid: '#6f9a36', leafLight: '#8fbf4a',
  rock: '#a99a8c', rockDark: '#857565', rockLight: '#c9bcae',
  shadow: 'rgba(42,15,44,0.22)',
  stripe: '#231425', coat: '#fbf7ee', foalStripe: '#6e4a33', foalCoat: '#f5ead6',
  ok: '#7fc24a', bad: '#e0533d', water2: '#3fa7c9', gold: '#f6cf6a', pink: '#e85fa0', brown: '#c98a5a', purple: '#7a4fc2',
};

// Every table: the plot's layout, the calendar and climate, the crops and
// weeds, and what jobs cost. Pure: no DOM.

// ---------- the plot: one grid of 0.5 m cells that both views draw ----------
export const GRID = { W: 50, H: 20, M: 0.5 };
// ten beds of 6 x 7 cells, five above the path and five below
const BED_XS = [10, 17, 24, 31, 38];
export const BEDS = [
  ...BED_XS.map((x, i) => ({ id: i + 1, x0: x, y0: 1, x1: x + 5, y1: 7 })),
  ...BED_XS.map((x, i) => ({ id: i + 6, x0: x, y0: 12, x1: x + 5, y1: 18 })),
];
// the things at the gate end and the far end, as rectangles of cells
export const FEATURES = [
  { kind: 'shed', x0: 1, y0: 1, x1: 5, y1: 5 },
  { kind: 'butt', x0: 6, y0: 4, x1: 6, y1: 5 },
  { kind: 'compost', x0: 1, y0: 13, x1: 6, y1: 17 },
  { kind: 'perennial', x0: 45, y0: 1, x1: 49, y1: 7 },
  { kind: 'perennial', x0: 45, y0: 12, x1: 49, y1: 18 },
];
export const PATH = { y0: 9, y1: 10 };

// ---------- the calendar ----------
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// the first week of each month (week 1 starts on 1 January)
export const MONTH_START = [1, 5, 9, 14, 18, 23, 27, 31, 36, 40, 44, 49, 53];
export const START_WEEK = 8;

// ---------- climate: a lowland English site ----------
export const CLIMATE = {
  temp: [4.5, 5, 7, 9, 12, 15, 17, 16.5, 14, 10.5, 7, 5],   // mean air °C per month
  wet: [3.5, 3, 3, 2.5, 2.5, 2, 2, 2.5, 2.5, 3.5, 3.5, 3.5],  // wet days per week
  frost: [2.5, 2.5, 1.5, 0.7, 0.15, 0, 0, 0, 0, 0.2, 1, 2], // frost nights per week
  noise: 2.5,                                               // weekly swing, °C
};
export const LAST_FROST = 19, FIRST_FROST = 43;

// ---------- soil ----------
export const SOIL = {
  rainWet: 0.012,       // moisture per mm of rain
  dryBase: 0.008,       // moisture lost a day, plus dryPerDeg per °C
  dryPerDeg: 0.0018,
  turfDry: 1.2,         // matted turf loses more
  soilLag: 0.3,         // soil moves this share towards the air each day
  wetLag: 0.7,          // and slower when wet
  looseWeeks: 3,        // forked soil stays loose this long (rain settles it)
};

// ---------- crops ----------
// Stages run on growing degree days (GDD) above `base`. `sprout` needs the
// soil at `minSoil` or warmer. Heights in cm.
export const CROPS = {
  bean: {
    name: 'Broad bean', variety: 'Longpod', family: 'Legumes', base: 3, minSoil: 5,
    sow: [[7, 16], [42, 47]], spacing: 0.4, depth: 5, packet: 24, price: 2.2,
    // GDD at which each stage starts
    stages: [
      { id: 'sown', at: 0, name: 'Sown', h: 0 },
      { id: 'sprout', at: 25, name: 'Sprouting', h: 0 },
      { id: 'seedling', at: 70, name: 'Seedling', h: 5 },
      { id: 'young', at: 150, name: 'Young plant', h: 12 },
      { id: 'growing', at: 280, name: 'Growing', h: 45 },
      { id: 'flowering', at: 420, name: 'In flower', h: 80 },
      { id: 'pods', at: 560, name: 'Pods setting', h: 95 },
      { id: 'ready', at: 700, name: 'Pods ready', h: 100 },
      { id: 'over', at: 880, name: 'Going over', h: 95 },
    ],
    frostNip: -4, frostFrom: 'growing',
    sowNote: 'Sow 5 cm deep, 20 cm apart.',
    rootNote: 'Nodules on the roots fix nitrogen.',
  },
};

// ---------- weeds ----------
export const WEEDS = {
  couch: {
    name: 'Couch grass', kind: 'Perennial · creeping rhizomes',
    creep: 0.12,         // cells a week each end may creep, at its best
    minSoil: 5,
    branch: 0.05,        // chance a week (spring and summer) of a branch into the next row
    shootGap: 0.9,       // cells between shoots
    firmReach: 0.6,      // cells of rhizome a pull gets from firm soil either side of the shoot
    regrow: [1, 2],      // weeks before a snapped piece shoots
    tip: 'Every white bit left behind grows back. Fork it loose first.',
  },
};

// ---------- a visit ----------
// daylight minutes by month (a Saturday morning on the plot)
export const DAYLIGHT = [180, 180, 210, 240, 270, 300, 300, 270, 240, 210, 180, 180];
export const ENERGY = 100;
export const JOBS = {
  forkTurf: { day: 7, energy: 7 },
  forkDug: { day: 4, energy: 4 },
  drill: { day: 3, energy: 1 },
  seed: { day: 0.5, energy: 0.2 },
  pull: { day: 2, energy: 1.5 },
  pullPer10cm: { day: 0.5, energy: 0.5 },
  walkPerM: 0.2, // daylight minutes per metre
};
export const WALKROUNDS = [13, 26, 39, 52];

// ---------- the palette (see design.md, Style guide) ----------
export const P = {
  ink: '#2b1a10',
  skyTop: '#bfdbe0', skyLow: '#f7e6c4',
  grass: '#7fa646', grassDk: '#5f8a34', grassLt: '#9cc061',
  soil: '#7a4e2c', soilDk: '#5a3820', soilDeep: '#432a18', tilth: '#8c5c34', turfSoil: '#6b4426', dry: '#a07a52', wet: '#5c3d26',
  path: '#c9ad7f', pathDk: '#b0915f',
  wood: '#a8743f', woodDk: '#7a4f2a', woodLt: '#c9935a',
  root: '#f3ead2', rootDk: '#d8c9a2',
  bean: '#7d9b6a', beanLt: '#a3bd8c', beanDk: '#5e7a4e', stem: '#8aa36d',
  couch: '#8fae4e', couchDk: '#6d8f37',
  worm: '#d9838a', nodule: '#e8a7a0',
  cream: '#fbf3df', creamDk: '#efe0bd', head: '#f3d48a',
  accent: '#e2753a', good: '#5f9a3e', warn: '#e8b13a', bad: '#d8543a', water: '#3f8fb5', purple: '#7a5fb5',
};

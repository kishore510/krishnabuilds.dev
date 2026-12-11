// Every tuning table for Crate Stack, pure (no DOM): the stage, the crane,
// the cargo, the bands of sky the tower climbs through, the wind, scoring,
// the shapes you can build and the one-line hints.

// ---------- the stage ----------
export const W = 360, H_MIN = 600, H_MAX = 780;
export const DT = 1 / 120;           // the rules' fixed step
export const QUAY_FROM_BOTTOM = 112; // the quay's top edge sits this far above the bottom of the screen at the start
export const TOP_SCREEN_Y = 262;     // once tall, the camera keeps the tower's top here
export const HUD_H = 58;

// ---------- the crane ----------
// A climbing crane: its jib rides a fixed height above the tower's top, so
// every crate falls the same distance (`DROP_GAP`) and takes the same time.
export const CRANE = {
  minX: 30, maxX: 330,   // the trolley's travel (the crate's centre)
  v0: 92,                // trolley speed at the start, px/s
  perCrate: 2.3,         // and this much faster per crate in the tower
  vMax: 232,             // never faster than this (fairness cap)
  reload: 0.32,          // seconds before the next crate is on the hook
  gap: 74,               // DROP_GAP: from the hanging crate's bottom to the tower's top
  hang: 26,              // hook to crate top
};
export const GRAVITY = 1500;

// ---------- cargo ----------
// w and h in px; m is the weight the balance uses. `from` is the first band
// the ship sends it in; `n` is how often it comes (relative).
export const CARGO = {
  tea:    { name: 'Tea chest',   w: 58,  h: 34, m: 1.0, from: 0, n: 3, col: '#d0453a', dark: '#8e2620', trim: '#ffcf5a', sound: 'wood' },
  fruit:  { name: 'Orange crate', w: 76, h: 30, m: 1.1, from: 0, n: 3, col: '#e8a25a', dark: '#a8642a', trim: '#ff8c1a', sound: 'wood' },
  wool:   { name: 'Wool bale',   w: 94,  h: 36, m: 0.7, from: 0, n: 2, col: '#efe3c4', dark: '#b8a47a', trim: '#6c8fd8', sound: 'soft' },
  fish:   { name: 'Fish box',    w: 86,  h: 24, m: 0.9, from: 0, n: 2, col: '#3f8fd0', dark: '#235a8c', trim: '#d8f3ff', sound: 'wood' },
  iron:   { name: 'Iron box',    w: 48,  h: 30, m: 2.3, from: 1, n: 2, col: '#7f8a99', dark: '#46505e', trim: '#ffb703', sound: 'iron' },
  piano:  { name: 'Piano crate', w: 106, h: 40, m: 2.1, from: 2, n: 1, col: '#7a4a2a', dark: '#4a2a14', trim: '#fff1d0', sound: 'piano' },
  lamp:   { name: 'Lamp crate',  w: 46,  h: 44, m: 0.6, from: 3, n: 2, col: '#3a6a5a', dark: '#1f4036', trim: '#ffe27a', sound: 'glass' },
};
export const CARGO_IDS = Object.keys(CARGO);
// the stone plinth on the quay the tower stands on (crate 0)
export const PLINTH = { w: 132, h: 30, m: 6 };

// ---------- bands of sky (by crates stacked) ----------
export const BANDS = [
  { at: 0,  name: 'The Quay',        sky: ['#7fd3ff', '#c9f0ff'], tint: '#ffffff', wind: null },
  { at: 15, name: 'Over the Roofs',  sky: ['#ffb36b', '#ffe4a8'], tint: '#ffe2b0', wind: null },
  { at: 35, name: 'The Cloud Line',  sky: ['#c95d8c', '#ffae7a'], tint: '#ffc4b0', wind: { v: [34, 52], calm: [6.5, 9.5], blow: [2.6, 3.6] } },
  { at: 60, name: 'Star Freight',    sky: ['#17153f', '#3b2f78'], tint: '#9fa8ff', wind: { v: [44, 66], calm: [5, 7.5], blow: [3, 4] } },
];
export const bandAt = (n) => { let b = 0; for (let i = 0; i < BANDS.length; i++) if (n >= BANDS[i].at) b = i; return b; };
export const WIND_WARN = 1.7; // the windsock fills this long before a gust blows

// ---------- the sway ----------
// The tower's top is a damped spring. A crate landing off centre kicks it;
// a tower close to tipping is damped less (it wobbles longer); wind pushes
// it. Capped so the top is always reachable.
export const SWAY = { k: 30, damp: 2.4, dampLow: 0.7, kick: 0.9, wind: 0.55, max: 13, idlePerCrate: 0.06, idleMax: 3.5 };

// ---------- scoring ----------
export const SNUG = 5;            // px from the centre of the crate below for a snug drop (it snaps true)
export const DARING = 0.38;       // overhanging the crate below by this share of its own width
export const PTS = { crate: 10, snug: 5, daring: 20, band: 50 };
export const MULT = [[10, 4], [6, 3], [3, 2]]; // snug streak -> multiplier
export const multFor = (streak) => { for (const [n, m] of MULT) if (streak >= n) return m; return 1; };
export const LIVES = 3;           // crates you can lose overboard
export const CREAK = 0.16;        // a joint this close to tipping creaks

// ---------- shapes ----------
// Named towers to build. Checked by `shapesIn` in tower.js after every
// landing; each is won once, for ever, on the Shapes board.
export const SHAPES = [
  { id: 'needle',  name: 'The Needle',     how: 'Ten snug drops in a row.' },
  { id: 'stairs',  name: 'The Staircase',  how: 'Six crates in a row, each stepped the same way.' },
  { id: 'zigzag',  name: 'The Zigzag',     how: 'Six crates in a row, stepping left, right, left…' },
  { id: 'lean',    name: 'The Lean-to',    how: 'A top crate 70 px or more off the plinth’s centre, still standing.' },
  { id: 'ledge',   name: 'The Ledge',      how: 'Three daring overhangs in one tower.' },
  { id: 'mushroom', name: 'The Mushroom',  how: 'Twelve crates up: an iron box or lamp crate, then two crates each wider than the one below.' },
  { id: 'piano',   name: 'Piano on Top',   how: 'Land a piano crate 45 crates up.' },
  { id: 'knife',   name: 'Knife Edge',     how: 'Five crates that land with the tower all but tipping.' },
  { id: 'storm',   name: 'Storm Stack',    how: 'Eight crates landed in a gust, in one tower.' },
  { id: 'stars',   name: 'Among the Stars', how: 'Stack 75 crates.' },
];
export const SHAPE = Object.fromEntries(SHAPES.map((s) => [s.id, s]));

// ---------- hints, once each ----------
export const HINTS = {
  first: 'Tap to let the crate go. Drop it over the tower!',
  snug: 'Snug! Dead centre snaps true. Snug drops in a row multiply your score.',
  offset: 'Off centre is fine: the tower stands while its weight is over every crate below.',
  creak: 'Creaking! That joint is close to tipping. Lean the next crates the other way.',
  overboard: 'Overboard! A crate whose middle misses the one below tips into the harbour. Three and you’re done.',
  daring: 'Daring! A big overhang that still stands scores extra.',
  heavy: 'Iron is heavy: off centre, it pulls the whole tower over.',
  wind: 'Wind! Watch the windsock: a gust pushes falling crates and sways the tower.',
  sway: 'A wobbly tower sways. Time the drop for where the top will be.',
};

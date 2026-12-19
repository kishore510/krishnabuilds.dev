// Every table: the eight quarters of the town (their order, look and song),
// the size of each neighbourhood, when quarters open, and the teaching hints.
// Pure: the rules and the tests import it.

// Quarters in the order the town opens them. `look` is drawn by board.js:
// the dusk sky, the colour of the ground between streets, roofs, and the
// colour that lamps glow on a street solved without help.
export const QUARTERS = [
  { id: 'harbour', name: 'Harbour', song: 'harbour', look: { sky: ['#2b3f7a', '#e2876b'], ground: '#2f5d6b', roofs: ['#e4572e', '#f3a712', '#4f9dd9', '#e9e3d0'], water: '#3a86b4', tree: '#3f8f5a' } },
  { id: 'market', name: 'Market', song: 'market', look: { sky: ['#4a2a6e', '#f0a35e'], ground: '#7a4b3a', roofs: ['#d7263d', '#f49d37', '#3f88c5', '#f2e3bc'], water: '#4a90b8', tree: '#5a9a3c' } },
  { id: 'park', name: 'Park', song: 'park', look: { sky: ['#2d4f7c', '#f2b880'], ground: '#4f8a3c', roofs: ['#c84630', '#e8b04a', '#7d5ba6', '#efe6d2'], water: '#3d8fc4', tree: '#2f7a3a' } },
  { id: 'station', name: 'Station', song: 'station', look: { sky: ['#283a5e', '#d98c6a'], ground: '#5b5e73', roofs: ['#b83b5e', '#f08a4b', '#3fa7a0', '#e6dfd0'], water: '#4687b0', tree: '#4c8a4f' } },
  { id: 'theatre', name: 'Theatre', song: 'theatre', look: { sky: ['#3b1f5c', '#e0718f'], ground: '#6a3d5d', roofs: ['#e63946', '#ffb703', '#8e7dbe', '#f1e4cf'], water: '#5a88c2', tree: '#4f8f56' } },
  { id: 'workshop', name: 'Workshop', song: 'workshop', look: { sky: ['#33405e', '#e39a5b'], ground: '#6e5a45', roofs: ['#b5462f', '#e0a43a', '#4b7fa3', '#ddd2bd'], water: '#4a86a8', tree: '#557f3d' } },
  { id: 'school', name: 'School', song: 'school', look: { sky: ['#2f4a86', '#f3c07b'], ground: '#8a6f4e', roofs: ['#d1495b', '#edae49', '#00798c', '#f0e6d3'], water: '#3f8fc0', tree: '#3d8b4f' } },
  { id: 'hill', name: 'Observatory Hill', song: 'hill', look: { sky: ['#141a46', '#7a5ca8'], ground: '#33405f', roofs: ['#8f6bd1', '#f2c14e', '#4fb0c6', '#e3ddf0'], water: '#3b6fb0', tree: '#2f6e55' } },
];
export const QIDS = QUARTERS.map((q) => q.id);
export const qById = (id) => QUARTERS.find((q) => q.id === id);

// Each quarter has four neighbourhoods; the n-th asks for `target` streets
// (the generator places as many as fit, at least `min`), a little bigger
// further into the town. Every grid fits 11 x 11 so cells stay at 26 px or
// more on the shortest screen (29 on a 360 x 640 phone).
export const NB = 4;
export const MAX_W = 11, MAX_H = 11;
export function specFor(qi, n) {
  const t = 7 + n + (qi >= 3 ? 1 : 0) + (qi >= 6 ? 1 : 0);
  return { target: t, min: Math.max(6, t - 2), maxW: MAX_W, maxH: MAX_H };
}
// A night shift: any open quarter, a fresh grid every time.
export const SHIFT_SPEC = { target: 11, min: 9, maxW: MAX_W, maxH: MAX_H };
// A quarter opens once two neighbourhoods of the one before are lit; the
// night shift opens once the first quarter is complete.
export const OPEN_AFTER = 2;

// One-line hints, each shown once, the first time it matters.
export const HINTS = {
  start: 'Tap a square to pick a street, then type. Tap the same square again to turn the other way.',
  solved: 'Right! A street lights its lamps when every letter is right.',
  wrong: 'Not quite: one of those letters is wrong. Try another, or tap 💡 at the top for a letter.',
  landmark: 'The circled squares hold the landmark\'s letters, in any order. Tap the landmark to name it early.',
  tools: 'Streets you had help on glow white instead of gold.',
  finale: 'Every street is lit. Now name the landmark: its letters are laid out above the clue.',
  crossing: 'One letter finished two streets at once: a crossing!',
};

export const fmtT = (sec) => { sec = Math.max(0, Math.floor(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };

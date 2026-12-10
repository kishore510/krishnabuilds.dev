// Every tuning table for Word Circle. Pure: no DOM, no canvas.
export const W = 360, H_MIN = 600, H_MAX = 800;

// How big a circle is and how many words it asks for, by its place on the
// road (0-based). The rest of the words it holds are bonus words.
export function specFor(n) {
  if (n < 4) return { L: 4, min: 3, max: 4, minLen: 3 };
  if (n < 14) return { L: 5, min: 4, max: 6, minLen: 3 };
  if (n < 34) return { L: 6, min: 5, max: 8, minLen: 3 };
  if (n < 60) return n % 2 ? { L: 7, min: 6, max: 9, minLen: 3 } : { L: 6, min: 6, max: 9, minLen: 3 };
  return n % 3 === 0 ? { L: 6, min: 7, max: 10, minLen: 3 } : { L: 7, min: 7, max: 11, minLen: 4 };
}
export const DAILY_SPEC = { L: 7, min: 10, max: 13, minLen: 3 };
export const STOP_LEN = 8; // circles to a stop on the road

// The road: stops in order, then round again ("second lap" etc.). Each has
// its own sky, ground, scenery and song.
export const PLACES = [
  { id: 'meadow', name: 'Clover Meadow', sky: ['#ffcf8a', '#ff9e7a', '#c46fa8'], ground: '#6fbf5a', far: '#8fd17a', accent: '#ffd166', tile: '#fff7e8', kind: 'hills', song: 'meadow', weather: 'petals' },
  { id: 'harbour', name: 'Gull Harbour', sky: ['#9fe3ff', '#5fb8e8', '#3a6fb8'], ground: '#2f8fbf', far: '#6ec6e6', accent: '#ffb703', tile: '#fff7e8', kind: 'sea', song: 'harbour', weather: 'gulls' },
  { id: 'town', name: 'Lantern Lane', sky: ['#ff9f6b', '#d8577a', '#5a3a8f'], ground: '#7a4a6a', far: '#a85f7a', accent: '#ffcf5a', tile: '#fff1d6', kind: 'town', song: 'town', weather: 'lanterns' },
  { id: 'wood', name: 'Hush Wood', sky: ['#c8f0c0', '#7fc79a', '#2f7a6a'], ground: '#2e6b4f', far: '#4f9a70', accent: '#ffd166', tile: '#fff7e8', kind: 'pines', song: 'wood', weather: 'motes' },
  { id: 'dunes', name: 'Amber Dunes', sky: ['#ffe39a', '#ffb05a', '#e0663f'], ground: '#e8a24a', far: '#f2c06a', accent: '#ff6b3d', tile: '#fff7e8', kind: 'dunes', song: 'dunes', weather: 'sand' },
  { id: 'lagoon', name: 'Jade Lagoon', sky: ['#b8fff0', '#5fd6c8', '#2f8fa8'], ground: '#1f9a8f', far: '#5fcfc0', accent: '#ff8fab', tile: '#fff7e8', kind: 'palms', song: 'lagoon', weather: 'bubbles' },
  { id: 'snow', name: 'Snowline', sky: ['#e8f4ff', '#a8c8f0', '#6a7fc8'], ground: '#dbe8f8', far: '#b8cdea', accent: '#5ec8e8', tile: '#ffffff', kind: 'peaks', song: 'snow', weather: 'snow' },
  { id: 'aurora', name: 'Aurora Rise', sky: ['#3a2f8f', '#1f1f5f', '#0f0f2f'], ground: '#1a2a4a', far: '#2a3f6a', accent: '#7ae582', tile: '#f4f0ff', kind: 'aurora', song: 'aurora', weather: 'stars' },
];
export function placeFor(n) {
  const stop = Math.floor(n / STOP_LEN);
  return { place: PLACES[stop % PLACES.length], stop, lap: Math.floor(stop / PLACES.length), within: n % STOP_LEN };
}

// Ink is the hint currency.
export const ECON = {
  start: 20,
  newBonus: 1, // a bonus word new to your Word Book (board words pay nothing: you need them anyway)
  rare: 2, // extra for a rare word (bonus words from the less common list)
  solve: 2, // a circle on the road
  daily: 6, // the daily circle
  streakMax: 6, // + one a day of streak, up to this
  jar: 8, // bonus words to fill the jar
  jarInk: 4,
  hint: 3, // one letter
  lens: 8, // a whole word
};

// Tile sets, opened by the size of your Word Book.
export const TILESETS = [
  { id: 'cream', name: 'Cream', at: 0, face: ['#fffaf0', '#f1e2c8'], ink: '#2a0f2c', sel: ['#ffd166', '#ff9f1c'], rim: '#2a0f2c' },
  { id: 'jade', name: 'Jade', at: 150, face: ['#d8fff0', '#7fd6b4'], ink: '#123a2e', sel: ['#ffe08a', '#ffb703'], rim: '#123a2e' },
  { id: 'glass', name: 'Seaglass', at: 400, face: ['#e6fbff', '#9fdcef'], ink: '#123a5a', sel: ['#ffd1e8', '#ff8fab'], rim: '#123a5a' },
  { id: 'ember', name: 'Ember', at: 800, face: ['#ffe3c8', '#ff9f6b'], ink: '#3a120a', sel: ['#fff3a0', '#ffd166'], rim: '#3a120a' },
  { id: 'brass', name: 'Brass', at: 1500, face: ['#fff0b8', '#d8a440'], ink: '#3a2a0a', sel: ['#c8f7a8', '#7ae582'], rim: '#3a2a0a' },
  { id: 'star', name: 'Starlight', at: 3000, face: ['#3a2f8f', '#1f1f5f'], ink: '#fff7e8', sel: ['#ffd166', '#ff9f1c'], rim: '#0f0f2f' },
];

// Word Book milestones shown on the book page.
export const BOOK_MARKS = [50, 150, 400, 800, 1500, 3000, 5000];

// One-line hints, shown once each.
export const HINTS = {
  swipe: 'Swipe across the letters to spell a word, then let go.',
  bonus: 'A real word that isn’t on the board: a bonus word. Eight fill the jar with ink.',
  rare: 'A rare word! Rare finds pay extra ink and get a gold mark in your Word Book.',
  hint: 'Stuck? Tap a word’s blanks to pick it, then 💡 shows a letter or 🔍 the whole word.',
  shuffle: 'Tap ⟲ to shuffle the letters. It costs nothing.',
  book: 'Every word you find goes into your Word Book. New bonus words pay ink.',
};

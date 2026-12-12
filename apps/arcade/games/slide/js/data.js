// Tables: the programme (five shows of four slides), focus grades, colours
// and the one-line hints.

// Each show is a little picture-story told in four slides, with its own song.
// `sizes` is the grid of each slide (3 x 3 to 5 x 5); `caps` are the captions
// the show plays with.
export const SHOWS = [
  { id: 'kite', name: 'The Kite', song: 'kite', accent: '#e63946', sizes: [3, 3, 3, 3],
    slides: ['A new kite', 'Up it goes', 'Caught in the oak', 'Over the town'],
    caps: ['Nell made a kite from a red sail and two sticks.', 'The wind took it the moment she ran.', 'Until the old oak caught it. A crow came to look.', 'Free again, it flew her all the way to town.'] },
  { id: 'light', name: 'The Lighthouse', song: 'light', accent: '#f4a261', sizes: [3, 3, 4, 4],
    slides: ['Lighting the lamp', 'The storm', 'A boat in the dark', 'Safe harbour'],
    caps: ['At sundown the keeper climbed up to light the lamp.', 'By midnight the sea was black and white.', 'Out there, one small boat, and the beam found it.', 'By morning it was home, and the gulls were back.'] },
  { id: 'garden', name: 'The Night Garden', song: 'garden', accent: '#8ecae6', sizes: [4, 4, 4, 4],
    slides: ['Moonrise', 'The fox', 'Fireflies', 'First light'],
    caps: ['The moon came up over the cabbages.', 'A fox came looking for something to eat.', 'She found the fireflies instead, and forgot.', 'At first light the robin sang her home.'] },
  { id: 'balloon', name: 'The Balloon', song: 'balloon', accent: '#ffb703', sizes: [4, 4, 5, 5],
    slides: ['Lift-off', 'Above the clouds', 'Over the peaks', 'Down by the lake'],
    caps: ['Burner on, ropes off, and up.', 'Above the clouds it is always sunny.', 'The mountains came close enough to touch.', 'And down by the lake, in time for tea.'] },
  { id: 'train', name: 'The Snow Train', song: 'train', accent: '#90e0ef', sizes: [5, 5, 5, 5],
    slides: ['All aboard', 'The viaduct', 'Through the pines', 'Home for winter'],
    caps: ['The last train of the year, and the snow already falling.', 'Over the viaduct, high above the river.', 'Through the pines, under the green lights.', 'And home, where every window was lit.'] },
];
export const PLATES = SHOWS.flatMap((s, si) => s.slides.map((name, k) => ({ id: `${s.id}${k}`, show: si, k, name, size: s.sizes[k] })));
export const plateById = (id) => PLATES.find((p) => p.id === id);

// Focus: how sharply a solved slide projects, from the moves against par
// (the shortest solution). `sharp` and `clear` multiply par, `slack` is added.
// Using a hint caps a slide at Clear.
export const FOCUS = {
  3: { sharp: 1.5, clear: 2.6, slack: 4 },
  4: { sharp: 1.8, clear: 3.2, slack: 6 },
  5: { sharp: 2.0, clear: 3.6, slack: 8 },
};
export const FOCUS_NAMES = ['', 'Soft', 'Clear', 'Sharp'];
export const FOCUS_BLURB = ['', 'Projected, a little soft', 'Projected clear', 'Projected pin-sharp'];

export const INK = '#2a0f2c', CREAM = '#fff7e8', AMBER = '#ffcf5a', VELVET = '#9b1d3a';

export const HINTS = {
  first: 'Tap a tile next to the gap to slide it. Tap further along the row or column to slide the whole line.',
  home: 'A tile in its place lights up, and the lantern projects it on the screen above.',
  peek: 'Hold Peek to see the whole picture through the glass.',
  hint: 'Hint lights the next tile to move. A hinted slide can project Clear, not Sharp.',
  sharp: 'Fewer moves, sharper picture. Par is the fewest moves it can be done in.',
};

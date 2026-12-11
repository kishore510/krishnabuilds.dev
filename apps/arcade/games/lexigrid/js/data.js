// Every table that isn't a rule: layout, colours, the day's ink, tile
// finishes, hints. Pure.
export const W = 360, H_MIN = 600, H_MAX = 800;

// The three marks a stamped tile can take. Deliberately not the green /
// yellow / grey of the genre's best-known game: teal ink, vermilion ink and
// spent slate, and each carries a shape too (a bar under a hit, a dot on a
// near) so the colours never have to do the work alone.
export const MARK = {
  hit: { fill: '#0f8b8d', dark: '#0a5f61', text: '#fff7e8', name: 'teal' },
  near: { fill: '#f26b38', dark: '#b8471e', text: '#fff7e8', name: 'vermilion' },
  miss: { fill: '#5b5266', dark: '#3f3848', text: '#d9d2df', name: 'slate' },
};
export const INK = '#2a0f2c', CREAM = '#fff7e8', PAPER = '#f6ead2';

// Each day of the week has its own ink on the print-room wall and its own
// song (audio.js SONGS, same order: Sunday first).
export const WEEK = [
  { name: 'Sunday', wall: ['#4a2f7a', '#1e1236'], accent: '#ffd166', glow: '#b48cff', motes: '#ffd9a8' },
  { name: 'Monday', wall: ['#1f4f86', '#0c1d38'], accent: '#7fd1ff', glow: '#6aa8ff', motes: '#cfe8ff' },
  { name: 'Tuesday', wall: ['#8a2c4a', '#33101f'], accent: '#ffb3c1', glow: '#ff7a9a', motes: '#ffd1dc' },
  { name: 'Wednesday', wall: ['#2d6a4f', '#0e2a20'], accent: '#b7f0a0', glow: '#70d39a', motes: '#e0ffd0' },
  { name: 'Thursday', wall: ['#8a5520', '#331d08'], accent: '#ffc46b', glow: '#ffa64d', motes: '#ffe2b0' },
  { name: 'Friday', wall: ['#3d3f9e', '#141640'], accent: '#ffd166', glow: '#8f94ff', motes: '#dfe0ff' },
  { name: 'Saturday', wall: ['#8a2d86', '#300e30'], accent: '#ffe066', glow: '#ff7ae6', motes: '#ffd6f7' },
];

// Tile finishes for your type case, opened by words printed (won, on time or
// late). `face` is the block's top and bottom colour, `edge` its side, `font`
// the letter's family.
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const SLAB = "Rockwell, 'Roboto Slab', 'Courier New', serif";
const MONO = "ui-monospace, Menlo, Consolas, 'Courier New', monospace";
export const FINISHES = [
  { id: 'maple', name: 'Maple', need: 0, face: ['#f7dcae', '#e7bd7f'], edge: '#b98549', letter: INK, font: SANS, grain: '#c9955a' },
  { id: 'walnut', name: 'Walnut', need: 5, face: ['#a8714a', '#7d4e30'], edge: '#4f2f1c', letter: CREAM, font: SERIF, grain: '#5e3923' },
  { id: 'brass', name: 'Brass', need: 15, face: ['#ffe08a', '#d9a63a'], edge: '#8f6516', letter: INK, font: SLAB, grain: '#fff1bf' },
  { id: 'lino', name: 'Linocut', need: 30, face: ['#f2efe8', '#d7d1c4'], edge: '#8d8576', letter: '#b8301e', font: SERIF, grain: '#bdb5a5' },
  { id: 'marble', name: 'Marble', need: 60, face: ['#eef1f6', '#c6cedb'], edge: '#7f8aa0', letter: '#1f2a44', font: SERIF, grain: '#9aa6bb' },
  { id: 'enamel', name: 'Enamel', need: 100, face: ['#3a4fd1', '#23338f'], edge: '#151e5c', letter: '#ffd166', font: MONO, grain: '#5c70ff' },
];
export const finishOf = (id) => FINISHES.find((f) => f.id === id) || FINISHES[0];

// One-line hints, each shown once.
export const HINTS = {
  first: 'Type a five-letter word, then press SET.',
  hit: 'Teal with a bar: right letter, right place.',
  near: 'Vermilion with a dot: in the word, but somewhere else.',
  miss: 'Slate: not in the word. The keys remember.',
  strict: 'Strict press: hits stay put and nears must be used.',
};

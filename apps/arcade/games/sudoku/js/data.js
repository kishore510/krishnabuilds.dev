// Sudoku's tables: the nine techniques (one bell each in the tower), the
// bells' tiers, the five grades with their hour of the day, the digits'
// colours, and the one-time hints. Pure; no DOM.

// One bell per technique. `tiers` are the uses that cast it, then tune it
// to bronze, silver and gold; set from the bot's rates (scripts/sudoku-bot.mjs:
// a player scanning in their own order rings about 9 Singles and 40 Hidden
// singles a grid, and one or two of a
// grade's own technique), so gold takes roughly 20-30 grids of that grade. The small treble is Single; the big tenor is
// Y-Wing. `say` explains a step in a hint ({d} digit, {h} house...).
export const TECH = [
  null,
  { id: 1, name: 'Single', short: 'Single', grade: 1, tiers: [1, 25, 100, 250],
    what: 'A cell where only one digit can go: every other digit is already in its row, column or box.' },
  { id: 2, name: 'Hidden single', short: 'Hidden', grade: 1, tiers: [1, 60, 300, 750],
    what: 'A digit with only one place left in a row, column or box, even if that cell could hold others.' },
  { id: 3, name: 'Pointing', short: 'Pointing', grade: 2, tiers: [1, 5, 15, 40],
    what: 'In a box, a digit can only sit on one row (or column). It must be in that box, so it leaves the rest of that line.' },
  { id: 4, name: 'Claiming', short: 'Claiming', grade: 2, tiers: [1, 3, 8, 20],
    what: 'On a row or column, a digit can only sit inside one box. It must be on that line, so it leaves the rest of the box.' },
  { id: 5, name: 'Pair', short: 'Pair', grade: 3, tiers: [1, 5, 15, 40],
    what: 'Two cells in a house that can only hold the same two digits. Those two digits are theirs, so they leave every other cell of the house.' },
  { id: 6, name: 'Hidden pair', short: 'H. pair', grade: 3, tiers: [1, 4, 12, 30],
    what: 'Two digits that can only go in the same two cells of a house. Those cells are theirs, so every other digit leaves them.' },
  { id: 7, name: 'Triple', short: 'Triple', grade: 4, tiers: [1, 3, 8, 20],
    what: 'Three cells in a house holding only three digits between them. Those digits leave the rest of the house.' },
  { id: 8, name: 'X-Wing', short: 'X-Wing', grade: 4, tiers: [1, 4, 12, 30],
    what: 'A digit that fits in exactly two cells on each of two rows, and they line up in the same two columns. Whichever way it falls, those columns get it, so it leaves the rest of them (or the same with columns and rows swapped).' },
  { id: 9, name: 'Y-Wing', short: 'Y-Wing', grade: 5, tiers: [1, 5, 15, 40],
    what: 'A pivot cell with two digits (A, B) sees two pincers: one with A and C, one with B and C. Whatever the pivot is, one pincer is C, so C leaves every cell that sees both pincers.' },
];
export const TIER_NAMES = ['Uncast', 'Iron', 'Bronze', 'Silver', 'Gold'];
// bell metal by tier: body, shine, dark rim
export const METAL = [
  ['#3b3550', '#4c4566', '#2a0f2c'],
  ['#6f6a78', '#a7a2b0', '#3a3444'],
  ['#c27a3a', '#f2b36b', '#6e3a16'],
  ['#b9c3d0', '#f4f8ff', '#5c6676'],
  ['#f0b429', '#fff0a8', '#8a5a00'],
];
export function tierOf(t, uses) { const ts = TECH[t].tiers; let k = 0; while (k < 4 && uses >= ts[k]) k++; return k; }

// The five grades, each an hour of the day in the belfry window, with its
// own song. A grade opens after `OPEN_AFTER` solves of the one before.
export const OPEN_AFTER = 2;
export const GRADES = [
  null,
  { id: 1, name: 'Chime', hour: 'Dawn', numeral: 'I', techs: [1, 2], song: 'dawn',
    sky: ['#ffb38a', '#ffd9a8', '#ffeccc'], wall: '#7a3e4e', wood: '#5a2a3a', accent: '#ff7a59', blurb: 'Singles only. A gentle start.' },
  { id: 2, name: 'Toll', hour: 'Morning', numeral: 'II', techs: [3, 4], song: 'morning',
    sky: ['#7cc6ff', '#b4e1ff', '#e4f5ff'], wall: '#3e5a7a', wood: '#2a3c58', accent: '#2f9be0', blurb: 'Adds Pointing and Claiming.' },
  { id: 3, name: 'Peal', hour: 'Noon', numeral: 'III', techs: [5, 6], song: 'noon',
    sky: ['#ffd04a', '#ffe58a', '#fff6cc'], wall: '#7a5a2a', wood: '#56401c', accent: '#e0a100', blurb: 'Adds Pairs and Hidden pairs.' },
  { id: 4, name: 'Carillon', hour: 'Dusk', numeral: 'IV', techs: [7, 8], song: 'dusk',
    sky: ['#ff7a8a', '#b45cc8', '#5a3a9a'], wall: '#4a2a5a', wood: '#341c40', accent: '#c04fd8', blurb: 'Adds Triples and X-Wings.' },
  { id: 5, name: 'Great Bell', hour: 'Night', numeral: 'V', techs: [9], song: 'night',
    sky: ['#101a4a', '#22306e', '#3a4a96'], wall: '#1e2244', wood: '#141634', accent: '#6f8cff', blurb: 'Adds Y-Wings. The hardest.' },
];

// Each digit's colour (placed digits, the keypad, the peal), dark enough to
// read on cream paper.
export const DIGIT_COL = [null, '#d1343f', '#e0661c', '#b8860b', '#3d9a2f', '#138a8a', '#2a6fd6', '#5b4bd6', '#a23cc2', '#c2337f'];
export const INK = '#2a0f2c', PAPER = '#fff7e8', GIVEN_BG = '#f3e6cf';

export const HINTS = {
  first: 'Tap a cell, then a digit. Or tap a digit first, then every cell it goes in.',
  notes: 'Notes on: digits go in small, as pencil marks. Hold Notes to pencil in every candidate.',
  credit: 'Each digit you place rings the bell of the logic it needed. Cast all nine.',
  conflict: 'That digit is already in this row, column or box.',
  hint: 'Hint shows where to look first. Tap it again for why, and again to place it.',
  peal: 'A finished row, column or box rings all nine bells.',
};

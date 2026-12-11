// The painted deck and the deals, pure and DOM-free (tested by
// scripts/solitaire.test.mjs). Every one of the 52 cards starts as a
// pencil sketch and is painted by its own feat. A feat is checked live
// (after every move), at a win, or when the painted count changes.
import { cardOf, newGame, deal, SUIT_NAME } from './rules.js';
import { solve } from './solver.js';

// ---------- deals ----------
// The first winnable deal at or after `seed` (the solver checks each). par
// is the solver's own line rounded up to a five: a fair target, not the
// shortest win.
export const SOLVE_LIMIT = 40000;
export function findDeal(seed, draw) {
  for (let i = 0; i < 400; i++) {
    const sd = (seed + i * 7919) >>> 0;
    const r = solve(deal(sd, draw), { limit: SOLVE_LIMIT });
    if (r.ok) return { seed: sd, par: parFor(r.line.length), line: r.line };
  }
  return null;
}
export const parFor = (n) => Math.ceil(n / 5) * 5;

// ---------- feats ----------
// `when`: 'live' feats are checked after every move of a deal, 'win' feats
// when a deal is won, 'paint' feats whenever cards are painted. Each test
// gets ctx = { st (the deal's stats), win (at a win: { draw, daily, par,
// moves, sec, undos, hints, auto }), tot (the save's totals after this
// win), painted (count) }.
const H = 0, D = 1, C = 2, S = 3;
const F = (suit, rank, when, text, test) => ({ card: cardOf(suit, rank), when, text, test });
const underPar = (w) => w.moves <= w.par;
export const FEATS = [
  // Hearts: first steps
  F(H, 1, 'win', 'Win your first deal', (x) => x.tot.wins >= 1),
  F(H, 2, 'win', 'Win 2 deals', (x) => x.tot.wins >= 2),
  F(H, 3, 'win', 'Win 7 deals', (x) => x.tot.wins >= 7),
  F(H, 4, 'win', 'Win within 25 moves of par', (x) => x.win.moves <= x.win.par + 25),
  F(H, 5, 'win', 'Win after taking a card back down from home', (x) => x.st.borrowed >= 1),
  F(H, 6, 'live', 'Empty a column', (x) => x.st.emptied >= 1),
  F(H, 7, 'win', 'Win without Finish: send every card home yourself', (x) => !x.win.auto),
  F(H, 8, 'live', 'Move a run of 8 cards at once', (x) => x.st.maxStack >= 8),
  F(H, 9, 'win', 'Win at or under par without undo', (x) => underPar(x.win) && !x.win.undos),
  F(H, 10, 'paint', 'Paint 10 cards', (x) => x.painted >= 10),
  F(H, 11, 'live', 'Make 16 moves in a row without touching the stock', (x) => x.st.maxRun >= 16),
  F(H, 12, 'win', 'Finish hearts before any other suit', (x) => x.st.suitOrder[0] === H),
  F(H, 13, 'win', 'Win at or under par', (x) => underPar(x.win)),
  // Diamonds: the clock and the deal of the day
  F(D, 1, 'win', 'Win a Deal of the day', (x) => x.win.daily),
  F(D, 2, 'win', 'Win 3 deals', (x) => x.tot.wins >= 3),
  F(D, 3, 'win', 'Win 10 deals', (x) => x.tot.wins >= 10),
  F(D, 4, 'win', 'Win in under 8 minutes', (x) => x.win.sec < 480),
  F(D, 5, 'live', 'Turn every card face up by move 70', (x) => x.st.revealAt > 0 && x.st.revealAt <= 70),
  F(D, 6, 'win', 'Win 3 Deals of the day', (x) => x.tot.daily >= 3),
  F(D, 7, 'win', 'Win a Deal of the day at or under par', (x) => x.win.daily && underPar(x.win)),
  F(D, 8, 'live', 'Turn every card face up by move 50', (x) => x.st.revealAt > 0 && x.st.revealAt <= 50),
  F(D, 9, 'win', 'Win in under 3 minutes', (x) => x.win.sec < 180),
  F(D, 10, 'paint', 'Paint 20 cards', (x) => x.painted >= 20),
  F(D, 11, 'win', 'Win in under 5 minutes', (x) => x.win.sec < 300),
  F(D, 12, 'win', 'Finish diamonds before any other suit', (x) => x.st.suitOrder[0] === D),
  F(D, 13, 'win', 'Win 7 Deals of the day', (x) => x.tot.daily >= 7),
  // Clubs: craft at the table, and Draw 3
  F(C, 1, 'win', 'Win on Draw 3', (x) => x.win.draw === 3),
  F(C, 2, 'win', 'Win 4 deals', (x) => x.tot.wins >= 4),
  F(C, 3, 'win', 'Win 14 deals', (x) => x.tot.wins >= 14),
  F(C, 4, 'live', 'Make 8 moves in a row without touching the stock', (x) => x.st.maxRun >= 8),
  F(C, 5, 'live', 'Make 12 moves in a row without touching the stock', (x) => x.st.maxRun >= 12),
  F(C, 6, 'win', 'Win 3 deals on Draw 3', (x) => x.tot.wins3 >= 3),
  F(C, 7, 'live', 'Send all four aces home by move 40', (x) => x.st.acesAt > 0 && x.st.acesAt <= 40),
  F(C, 8, 'live', 'Send all four aces home by move 25', (x) => x.st.acesAt > 0 && x.st.acesAt <= 25),
  F(C, 9, 'win', 'Win on Draw 3 without undo', (x) => x.win.draw === 3 && !x.win.undos),
  F(C, 10, 'paint', 'Paint 30 cards', (x) => x.painted >= 30),
  F(C, 11, 'win', 'Win on Draw 3 at or under par', (x) => x.win.draw === 3 && underPar(x.win)),
  F(C, 12, 'win', 'Finish clubs before any other suit', (x) => x.st.suitOrder[0] === C),
  F(C, 13, 'win', 'Win without turning the stock over', (x) => x.st.recycles === 0),
  // Spades: nerve and streaks
  F(S, 1, 'win', 'Win without undo', (x) => !x.win.undos),
  F(S, 2, 'win', 'Win 5 deals', (x) => x.tot.wins >= 5),
  F(S, 3, 'win', 'Win 20 deals', (x) => x.tot.wins >= 20),
  F(S, 4, 'win', 'Win 2 deals in a row', (x) => x.tot.streak >= 2),
  F(S, 5, 'win', 'Win without undo or hints', (x) => !x.win.undos && !x.win.hints),
  F(S, 6, 'live', 'Put a king in an empty column 3 times in one deal', (x) => x.st.kingsToEmpty >= 3),
  F(S, 7, 'win', 'Win 3 deals in a row', (x) => x.tot.streak >= 3),
  F(S, 8, 'live', 'Have 3 empty columns at once', (x) => x.st.maxEmpty >= 3),
  F(S, 9, 'win', 'Win 5 deals in a row', (x) => x.tot.streak >= 5),
  F(S, 10, 'paint', 'Paint 40 cards', (x) => x.painted >= 40),
  F(S, 11, 'win', 'Win without undo, hints or Finish', (x) => !x.win.undos && !x.win.hints && !x.win.auto),
  F(S, 12, 'win', 'Finish spades before any other suit', (x) => x.st.suitOrder[0] === S),
  F(S, 13, 'paint', 'Paint the other 51 cards', (x) => x.painted >= 51),
];
export const FEAT_OF = [];
for (const f of FEATS) FEAT_OF[f.card] = f;

// Returns the cards newly painted by `when` feats (and any paint-count feats
// they set off), without changing `painted` (an array of 52 booleans).
export function check(when, painted, ctx) {
  const got = [];
  const has = (c) => painted[c] || got.includes(c);
  const count = () => painted.filter(Boolean).length + got.length;
  for (const f of FEATS) if (f.when === when && !has(f.card) && f.test({ ...ctx, painted: count() })) got.push(f.card);
  for (let again = true; again;) {
    again = false;
    for (const f of FEATS) if (f.when === 'paint' && !has(f.card) && f.test({ ...ctx, painted: count() })) { got.push(f.card); again = true; }
  }
  return got;
}

// ---------- what painting opens ----------
// A table and a card back for each suit painted in full, and a gilt back
// for the whole deck.
export const TABLES = [
  { id: 'studio', name: 'Studio desk', blurb: 'Walnut and pencil shavings' },
  { id: 'rose', name: 'Rose linen', blurb: 'Paint every heart', suit: H },
  { id: 'lantern', name: 'Lantern night', blurb: 'Paint every diamond', suit: D },
  { id: 'ivy', name: 'Ivy terrace', blurb: 'Paint every club', suit: C },
  { id: 'tide', name: 'Moon tide', blurb: 'Paint every spade', suit: S },
];
export const BACKS = [
  { id: 'lattice', name: 'Ink lattice', blurb: 'The deck you start with' },
  { id: 'trellis', name: 'Rose trellis', blurb: 'Paint every heart', suit: H },
  { id: 'sunburst', name: 'Sunburst', blurb: 'Paint every diamond', suit: D },
  { id: 'acorn', name: 'Acorn tiles', blurb: 'Paint every club', suit: C },
  { id: 'stars', name: 'Starfield', blurb: 'Paint every spade', suit: S },
  { id: 'gilt', name: 'Gilt edge', blurb: 'Paint the whole deck', all: true },
];
export function suitDone(painted, suit) { for (let r = 1; r <= 13; r++) if (!painted[cardOf(suit, r)]) return false; return true; }
export function isOpen(item, painted) {
  if (item.all) return painted.every(Boolean);
  if (item.suit === undefined) return true;
  return suitDone(painted, item.suit);
}
export function suitCount(painted, suit) { let n = 0; for (let r = 1; r <= 13; r++) if (painted[cardOf(suit, r)]) n++; return n; }
export const SUIT_TITLE = SUIT_NAME.map((n) => n[0].toUpperCase() + n.slice(1));
export { newGame };

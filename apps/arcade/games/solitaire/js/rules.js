// Klondike rules, pure and DOM-free (tested by scripts/solitaire.test.mjs).
// A card is an int 0-51: suit = floor(c / 13) (0 hearts, 1 diamonds,
// 2 clubs, 3 spades), rank = c % 13 + 1 (1 ace ... 13 king). Hearts and
// diamonds are red. Foundation i always holds suit i.
//
// A game is its seed, its draw (1 or 3) and the list of moves played, so a
// save is tiny and undo is "drop the last move and replay". Moves are short
// strings: 'D' draw, 'R' turn the waste back over, and '<from>><to>:<n>'
// where a place is w (waste), t0-t6 (tableau) or f0-f3 (foundation).
export const SUITS = ['H', 'D', 'C', 'S'];
export const SUIT_GLYPH = ['♥', '♦', '♣', '♠'];
export const SUIT_NAME = ['hearts', 'diamonds', 'clubs', 'spades'];
export const RANK_LABEL = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const RANK_NAME = ['', 'ace', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king'];
export const suitOf = (c) => (c / 13) | 0;
export const rankOf = (c) => (c % 13) + 1;
export const isRed = (c) => c < 26;
export const cardOf = (suit, rank) => suit * 13 + rank - 1;
export const cardName = (c) => RANK_LABEL[rankOf(c)] + SUIT_GLYPH[suitOf(c)];
export const cardLong = (c) => `${RANK_NAME[rankOf(c)]} of ${SUIT_NAME[suitOf(c)]}`;

// mulberry32: small, fast, the same on every device (the deal of the day
// must be the same for everyone)
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffled(seed) {
  const r = rng(seed), d = [];
  for (let i = 0; i < 52; i++) d.push(i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = d[i]; d[i] = d[j]; d[j] = t; }
  return d;
}
// A day's seed from its date string ('2026-12-11'), before the solver
// picks the first winnable one from there.
export function daySeed(date) {
  let h = 2166136261;
  for (const ch of 'solitaire:' + date) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// The table: tab[i] is a list of { c, up }, bottom first. stock and waste
// keep their top card last.
export function deal(seed, draw) {
  const d = shuffled(seed), tab = [];
  let k = 0;
  for (let i = 0; i < 7; i++) {
    const col = [];
    for (let j = 0; j <= i; j++) col.push({ c: d[k++], up: j === i });
    tab.push(col);
  }
  return { tab, stock: d.slice(k).reverse(), waste: [], found: [[], [], [], []], draw: draw === 3 ? 3 : 1 };
}
export function cloneState(s) {
  return { tab: s.tab.map((col) => col.map((x) => ({ c: x.c, up: x.up }))), stock: s.stock.slice(), waste: s.waste.slice(), found: s.found.map((f) => f.slice()), draw: s.draw };
}

// ---------- legality ----------
export function canStack(card, onto) { return rankOf(onto) === rankOf(card) + 1 && isRed(onto) !== isRed(card); }
export function canFound(s, card) { const f = s.found[suitOf(card)]; return f.length === rankOf(card) - 1; }
// How many cards a place offers to move, from the top: n cards from t<i>
// must all be face up and form a run.
export function runLen(col) {
  let n = 0;
  for (let i = col.length - 1; i >= 0; i--) {
    if (!col[i].up) break;
    if (n > 0 && !canStack(col[i + 1].c, col[i].c)) break;
    n++;
  }
  return n;
}
function place(s, p) {
  if (p === 'w') return s.waste;
  if (p[0] === 't') return s.tab[+p[1]];
  if (p[0] === 'f') return s.found[+p[1]];
  return null;
}
// the bottom card of the n being moved from a place
export function movingCard(s, from, n) {
  const src = place(s, from); if (!src || src.length < n) return -1;
  const x = src[src.length - n]; return typeof x === 'number' ? x : x.c;
}
export function parse(mv) {
  if (mv === 'D' || mv === 'R') return { k: mv };
  const m = /^(w|t[0-6]|f[0-3])>(t[0-6]|f[0-3]):(\d+)$/.exec(mv);
  return m ? { k: 'M', from: m[1], to: m[2], n: +m[3] } : null;
}
export function isLegal(s, mv) {
  const p = typeof mv === 'string' ? parse(mv) : mv;
  if (!p) return false;
  if (p.k === 'D') return s.stock.length > 0;
  if (p.k === 'R') return s.stock.length === 0 && s.waste.length > 0;
  const { from, to, n } = p;
  if (from === to || n < 1) return false;
  const src = place(s, from); if (!src || src.length < n) return false;
  if (from === 'w' || from[0] === 'f') { if (n !== 1) return false; }
  else if (n > runLen(src)) return false;
  const card = movingCard(s, from, n);
  if (to[0] === 'f') return n === 1 && +to[1] === suitOf(card) && canFound(s, card);
  const dst = s.tab[+to[1]];
  if (!dst.length) return rankOf(card) === 13;
  const top = dst[dst.length - 1];
  return top.up && canStack(card, top.c);
}

// Applies a legal move in place. Returns what happened, for the view and
// the stats: { flipped: column whose new top turned face up, or -1 }.
export function applyMove(s, mv) {
  const p = typeof mv === 'string' ? parse(mv) : mv;
  const info = { flipped: -1, moved: [] };
  if (p.k === 'D') {
    const k = Math.min(s.draw, s.stock.length);
    for (let i = 0; i < k; i++) { const c = s.stock.pop(); s.waste.push(c); info.moved.push(c); }
    return info;
  }
  if (p.k === 'R') { while (s.waste.length) s.stock.push(s.waste.pop()); return info; }
  const src = place(s, p.from);
  const cards = src.splice(src.length - p.n, p.n).map((x) => (typeof x === 'number' ? x : x.c));
  info.moved = cards;
  if (p.to[0] === 'f') s.found[+p.to[1]].push(cards[0]);
  else for (const c of cards) s.tab[+p.to[1]].push({ c, up: true });
  if (p.from[0] === 't') {
    const col = s.tab[+p.from[1]];
    if (col.length && !col[col.length - 1].up) { col[col.length - 1].up = true; info.flipped = +p.from[1]; }
  }
  return info;
}

export function isWon(s) { return s.found.every((f) => f.length === 13); }
// Auto-finish is offered once every card on the table is face up.
export function canAutoFinish(s) { return !isWon(s) && s.tab.every((col) => col.every((x) => x.up)); }
// The next card to send home while finishing: the lowest rank anywhere it
// can go (waste, tableau tops, then the stock drawn through).
export function finishMove(s) {
  let best = null, bestR = 99;
  const tryPlace = (from, card) => { if (canFound(s, card) && rankOf(card) < bestR) { bestR = rankOf(card); best = `${from}>f${suitOf(card)}:1`; } };
  if (s.waste.length) tryPlace('w', s.waste[s.waste.length - 1]);
  s.tab.forEach((col, i) => { if (col.length) tryPlace('t' + i, col[col.length - 1].c); });
  if (best) return best;
  if (s.stock.length) return 'D';
  if (s.waste.length) return 'R';
  return null;
}

// Every legal move from a state (for the view's "is anything possible").
export function legalMoves(s) {
  const out = [];
  const dests = (card, n, from) => {
    if (n === 1 && canFound(s, card)) out.push(`${from}>f${suitOf(card)}:1`);
    for (let j = 0; j < 7; j++) { const mv = `${from}>t${j}:${n}`; if ('t' + j !== from && isLegal(s, mv)) out.push(mv); }
  };
  if (s.waste.length) dests(s.waste[s.waste.length - 1], 1, 'w');
  s.tab.forEach((col, i) => { const r = runLen(col); for (let n = 1; n <= r; n++) dests(col[col.length - n].c, n, 't' + i); });
  s.found.forEach((f, i) => { if (f.length) for (let j = 0; j < 7; j++) { const mv = `f${i}>t${j}:1`; if (isLegal(s, mv)) out.push(mv); } });
  if (s.stock.length) out.push('D'); else if (s.waste.length) out.push('R');
  return out;
}

// ---------- a game with its stats ----------
// Stats the feats read. Rebuilt by replaying the moves, so undo also
// takes back what the undone moves did.
export function freshStats() {
  return { moves: 0, run: 0, maxRun: 0, recycles: 0, emptied: 0, maxEmpty: 0, kingsToEmpty: 0, borrowed: 0, maxStack: 0, revealAt: 0, acesAt: 0, suitOrder: [], drawn: 0 };
}
export function newGame(seed, draw) { return { seed, draw: draw === 3 ? 3 : 1, log: [], s: deal(seed, draw), stats: freshStats() }; }
export function faceDown(s) { let n = 0; for (const col of s.tab) for (const x of col) if (!x.up) n++; return n; }
// plays a move, updating stats; returns applyMove's info plus what it changed
export function play(g, mv) {
  const s = g.s, st = g.stats, p = parse(mv);
  const before = s.tab.map((c) => c.length);
  const toEmpty = p.k === 'M' && p.to[0] === 't' && s.tab[+p.to[1]].length === 0;
  const info = applyMove(s, p);
  g.log.push(mv); st.moves++;
  if (p.k === 'D' || p.k === 'R') { st.run = 0; if (p.k === 'R') st.recycles++; else st.drawn++; }
  else {
    st.run++; if (st.run > st.maxRun) st.maxRun = st.run;
    if (p.from[0] === 'f') st.borrowed++;
    if (p.to[0] === 't' && p.n > st.maxStack) st.maxStack = p.n;
    if (toEmpty && rankOf(info.moved[0]) === 13) st.kingsToEmpty++;
    if (p.from[0] === 't' && before[+p.from[1]] === p.n) st.emptied++;
    if (p.to[0] === 'f') {
      const f = s.found[+p.to[1]];
      if (f.length === 13 && !st.suitOrder.includes(+p.to[1])) st.suitOrder.push(+p.to[1]);
      if (!st.acesAt && s.found.every((x) => x.length)) st.acesAt = st.moves;
    }
    if (p.from[0] === 'f') { const i = st.suitOrder.indexOf(+p.from[1]); if (i >= 0) st.suitOrder.splice(i, 1); }
  }
  const empty = s.tab.filter((c) => !c.length).length;
  if (empty > st.maxEmpty) st.maxEmpty = empty;
  if (!st.revealAt && faceDown(s) === 0) st.revealAt = st.moves;
  return info;
}
export function replay(seed, draw, log) {
  const g = newGame(seed, draw);
  for (const mv of log) { if (!isLegal(g.s, mv)) break; play(g, mv); }
  return g;
}
export function undo(g) { if (!g.log.length) return g; return replay(g.seed, g.draw, g.log.slice(0, -1)); }

// ---------- what a tap does ----------
// The best move for the card(s) at a place, or null: home if it's a single
// card that can go, else a column that turns a card over or keeps a run
// together, else any column, an empty column last.
export function bestMoveFor(s, from, n) {
  const card = movingCard(s, from, n); if (card < 0) return null;
  if (n === 1 && from[0] !== 'f' && canFound(s, card)) return `${from}>f${suitOf(card)}:1`;
  let best = null, bestScore = -1;
  for (let j = 0; j < 7; j++) {
    const to = 't' + j, mv = `${from}>${to}:${n}`;
    if (!isLegal(s, mv)) continue;
    let score = s.tab[j].length ? 3 : 1;
    if (from[0] === 't') {
      const src = s.tab[+from[1]];
      const under = src[src.length - n - 1];
      if (under && !under.up) score += 4; // turns a card over
      if (!under && !s.tab[j].length) score = 0; // a whole column into an empty one
    }
    if (score > bestScore) { bestScore = score; best = mv; }
  }
  return bestScore > 0 ? best : null;
}

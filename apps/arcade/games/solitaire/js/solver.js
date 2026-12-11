// A Klondike solver, pure and DOM-free. It answers two questions: can this
// deal be won (every deal the game hands out can), and what is a good next
// move (the Hint button). A depth-first search with the usual tricks:
// cards that can't be needed on the table go home at once, moves that
// can't help are never tried, and every position seen is remembered so
// the stock can't be cycled for ever. It gives up after `limit` positions
// and says "don't know"; the game then deals another.
//
// It works on its own compact copy of the table and returns its line as
// the game's move strings ('D', 'R', 't3>f1:1' ...), so a bot can replay
// it through rules.play.
import { suitOf, rankOf, isRed } from './rules.js';

function fromState(s) {
  return {
    cols: s.tab.map((col) => col.map((x) => x.c)),
    down: s.tab.map((col) => { let n = 0; while (n < col.length && !col[n].up) n++; return n; }),
    stock: s.stock.slice(), waste: s.waste.slice(),
    found: s.found.map((f) => f.length), draw: s.draw,
  };
}
const ch = (c) => String.fromCharCode(48 + c);
function keyOf(P) {
  const cols = [];
  for (let i = 0; i < 7; i++) { let k = ch(P.down[i]); for (const c of P.cols[i]) k += ch(c); cols.push(k); }
  cols.sort();
  let k = P.found.join('') + '|';
  for (const c of P.waste) k += ch(c);
  k += '/';
  for (const c of P.stock) k += ch(c);
  return k + '|' + cols.join(',');
}
// a card may go home without ever being missed on the table
function safeHome(P, c) {
  const r = rankOf(c);
  if (r <= 2) return true;
  const red = isRed(c);
  const a = red ? P.found[2] : P.found[0], b = red ? P.found[3] : P.found[1];
  return a >= r - 1 && b >= r - 1;
}
const canHome = (P, c) => P.found[suitOf(c)] === rankOf(c) - 1;
const fits = (c, onto) => rankOf(onto) === rankOf(c) + 1 && isRed(onto) !== isRed(c);

// ---------- moves with undo ----------
// Each move is applied in place and returns an undo record.
function doMove(P, m) {
  if (m.k === 'D') { const n = Math.min(P.draw, P.stock.length); for (let i = 0; i < n; i++) P.waste.push(P.stock.pop()); return n; }
  if (m.k === 'R') { const n = P.waste.length; while (P.waste.length) P.stock.push(P.waste.pop()); return n; }
  let cards;
  if (m.from === 7) cards = [P.waste.pop()];
  else { const col = P.cols[m.from]; cards = col.splice(col.length - m.n, m.n); }
  if (m.to === 8) P.found[suitOf(cards[0])]++;
  else for (const c of cards) P.cols[m.to].push(c);
  let flipped = false;
  if (m.from < 7) { const col = P.cols[m.from]; if (P.down[m.from] > 0 && P.down[m.from] === col.length) { P.down[m.from]--; flipped = true; } }
  return { cards, flipped };
}
function undoMove(P, m, u) {
  if (m.k === 'D') { for (let i = 0; i < u; i++) P.stock.push(P.waste.pop()); return; }
  if (m.k === 'R') { for (let i = 0; i < u; i++) P.waste.push(P.stock.pop()); return; }
  if (u.flipped) P.down[m.from]++;
  const cards = u.cards;
  if (m.to === 8) P.found[suitOf(cards[0])]--;
  else P.cols[m.to].splice(P.cols[m.to].length - cards.length, cards.length);
  if (m.from === 7) P.waste.push(cards[0]);
  else for (const c of cards) P.cols[m.from].push(c);
}
function toStr(P, m, card) {
  if (m.k === 'D' || m.k === 'R') return m.k;
  const from = m.from === 7 ? 'w' : 't' + m.from;
  const to = m.to === 8 ? 'f' + suitOf(card) : 't' + m.to;
  return `${from}>${to}:${m.n}`;
}

// The forced moves: safe cards home, again and again.
function autoMoves(P) {
  const out = [];
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < 7; i++) {
      const col = P.cols[i]; if (!col.length) continue;
      const c = col[col.length - 1];
      if (canHome(P, c) && safeHome(P, c)) { const m = { k: 'M', from: i, to: 8, n: 1 }; out.push([m, doMove(P, m), c]); again = true; }
    }
    if (P.waste.length) {
      const c = P.waste[P.waste.length - 1];
      if (canHome(P, c) && safeHome(P, c)) { const m = { k: 'M', from: 7, to: 8, n: 1 }; out.push([m, doMove(P, m), c]); again = true; }
    }
  }
  return out;
}

// Candidate moves, best first.
function candidates(P) {
  const out = [];
  // home (not safe, so a choice)
  for (let i = 0; i < 7; i++) { const col = P.cols[i]; if (col.length && canHome(P, col[col.length - 1])) out.push({ k: 'M', from: i, to: 8, n: 1, pri: 50 + (col.length - 1 === P.down[i] - 0 ? 10 : 0) }); }
  if (P.waste.length && canHome(P, P.waste[P.waste.length - 1])) out.push({ k: 'M', from: 7, to: 8, n: 1, pri: 45 });
  // table to table
  let emptyCol = -1;
  for (let j = 0; j < 7; j++) if (!P.cols[j].length) { emptyCol = j; break; }
  for (let i = 0; i < 7; i++) {
    const col = P.cols[i], len = col.length, dn = P.down[i];
    if (len === dn) continue;
    // the face-up part is always a run on this solver's table
    for (let k = dn; k < len; k++) {
      const c = col[k], n = len - k;
      const whole = k === dn;
      // a part of a run only moves if the card it uncovers can then go home
      if (!whole && !canHome(P, col[k - 1])) continue;
      if (whole && dn === 0 && rankOf(c) === 13) continue; // a king already at the bottom
      for (let j = 0; j < 7; j++) {
        if (j === i) continue;
        const dst = P.cols[j];
        if (!dst.length) { if (rankOf(c) !== 13 || j !== emptyCol) continue; }
        else if (!fits(c, dst[dst.length - 1])) continue;
        let pri = 20;
        if (whole && dn > 0) pri = 30 + dn; // turns a card over, deeper columns first
        else if (whole) pri = 12; // empties a column
        else pri = 40; // frees a card to go home
        out.push({ k: 'M', from: i, to: j, n, pri });
      }
    }
  }
  // waste to table
  if (P.waste.length) {
    const c = P.waste[P.waste.length - 1];
    for (let j = 0; j < 7; j++) {
      const dst = P.cols[j];
      if (!dst.length) { if (rankOf(c) !== 13 || j !== emptyCol) continue; }
      else if (!fits(c, dst[dst.length - 1])) continue;
      out.push({ k: 'M', from: 7, to: j, n: 1, pri: 25 });
    }
  }
  out.sort((a, b) => b.pri - a.pri);
  if (P.stock.length) out.push({ k: 'D' });
  else if (P.waste.length) out.push({ k: 'R' });
  return out;
}

// solve(state, {limit}) -> { ok: true, line: [moves] } | { ok: false, sure }
// `sure` is true when every line was tried (it really can't be won).
export function solve(state, opts) {
  const limit = (opts && opts.limit) || 120000;
  const P = fromState(state);
  const seen = new Set();
  const line = [];
  let nodes = 0, cut = false;
  const won = () => P.found[0] === 13 && P.found[1] === 13 && P.found[2] === 13 && P.found[3] === 13;
  function dfs() {
    if (++nodes > limit) { cut = true; return false; }
    const auto = autoMoves(P);
    for (const [m, , c] of auto) line.push(toStr(P, m, c));
    let ok = false;
    if (won()) ok = true;
    else {
      const k = keyOf(P);
      if (!seen.has(k)) {
        seen.add(k);
        for (const m of candidates(P)) {
          const card = m.k === 'M' ? (m.from === 7 ? P.waste[P.waste.length - 1] : P.cols[m.from][P.cols[m.from].length - m.n]) : -1;
          const u = doMove(P, m);
          line.push(toStr(P, m, card));
          if (dfs()) { ok = true; undoMove(P, m, u); break; }
          line.pop();
          undoMove(P, m, u);
          if (cut) break;
        }
      }
    }
    if (!ok) line.length -= auto.length;
    for (let i = auto.length - 1; i >= 0; i--) undoMove(P, auto[i][0], auto[i][1]);
    return ok;
  }
  // the auto moves are undone on the way out, but the line keeps them
  const ok = dfs();
  return ok ? { ok: true, line, nodes } : { ok: false, sure: !cut, nodes };
}

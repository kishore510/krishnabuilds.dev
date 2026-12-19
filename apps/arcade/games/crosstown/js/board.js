// The board: the layout, the town drawn round the crossword (houses, trees,
// ponds and a lamp at each end of every street, pre-rendered once per
// puzzle), the letter squares, the landmark strip, the clue bar and the
// keyboard, input, and the flow of a puzzle in play.
import { V, OUT, hash, hexA, mix, ell, line, poly, roundRect, label, glow, star4, clamp } from './gfx.js';
import * as X from './cross.js';
import * as A from './audio.js';
import { QUARTERS, HINTS } from './data.js';
import { SAVE, persist, gameKey } from './save.js';
import { sparks, motes, comic, ring, popText, lanterns, starfall, updateParts, drawParts, clearParts } from './fx.js';

export const hooks = { changed() {}, say() {}, teach() {}, finish() {}, toast() {} };
export const S = { p: null, puz: null, qi: 0, look: QUARTERS[0].look, kind: 'nb', cur: 0, dir: 'A', mode: 'grid', guess: [], t: 0, sec: 0, lit: null, wob: new Map(), bad: new Set(), won: false, wonAt: 0, keyAt: {}, lmAt: -9, lmWrong: -9, finale: false };
let playingFn = () => true;
export const setPlayingFn = (f) => { playingFn = f; };
let PX = 2;
export const setPx = (px) => { if (Math.abs(px - PX) > 0.01) { PX = px; cache = null; } };

// ---------- layout ----------
// Logical width 360, height 600-800 following the screen. HUD (44), the
// landmark strip (30), the town and grid, the clue bar (54), the keyboard
// (three rows of keys 42-48 tall) at the bottom where the thumbs are.
export const LY = {};
// letters only (and ⌫): the lantern and the check sit up by the menu, out of
// the way of fingers typing, so help is never taken by accident
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM<'];
export function layout(H) {
  LY.H = H; LY.hud = 44; LY.stripY = 46; LY.stripH = 28;
  LY.kh = Math.round(clamp(42 + (H - 600) / 25, 42, 48)); LY.kg = 6;
  LY.kbH = LY.kh * 3 + LY.kg * 2 + 12; LY.kbY = H - LY.kbH;
  LY.clueH = 54; LY.clueY = LY.kbY - LY.clueH - 6;
  LY.ax = 8; LY.aw = 344; LY.ay = LY.stripY + LY.stripH + 6; LY.ah = LY.clueY - 6 - LY.ay;
  // keys: ten units a row, the wide keys one and a half
  const unit = (V.W - 8 - 9 * 5) / 10;
  LY.keys = [];
  ROWS.forEach((row, ri) => {
    const ws = [...row].map((ch) => (ch === '<' ? unit * 1.5 : unit));
    const tot = ws.reduce((a, b) => a + b, 0) + (row.length - 1) * 5;
    let x = (V.W - tot) / 2;
    [...row].forEach((ch, i) => { LY.keys.push({ ch, x, y: LY.kbY + 6 + ri * (LY.kh + LY.kg), w: ws[i], h: LY.kh }); x += ws[i] + 5; });
  });
  geo();
}
// where the puzzle sits: cell size and the grid's top-left
let G = { cs: 30, ox: 0, oy: 0 };
function geo() {
  if (!S.puz || !LY.aw) return;
  const { w, h } = S.puz;
  const cs = Math.floor(Math.min(40, LY.aw / (w + 0.6), LY.ah / (h + 0.6)));
  G = { cs, ox: Math.round(LY.ax + (LY.aw - w * cs) / 2), oy: Math.round(LY.ay + (LY.ah - h * cs) / 2) };
  cache = null;
}
const cellXY = (idx) => ({ x: G.ox + (idx % S.puz.w) * G.cs, y: G.oy + Math.floor(idx / S.puz.w) * G.cs });

// ---------- starting and saving ----------
export function begin(puz, saved) {
  S.puz = puz; S.qi = puz.qi; S.look = QUARTERS[puz.qi].look; S.kind = puz.kind;
  S.p = (saved && X.fromSave(puz, saved)) || X.newPlay(puz);
  S.sec = saved ? saved.sec || 0 : 0; S.t = 0; S.won = false; S.finale = false; S.mode = 'grid'; S.guess = [];
  S.lit = new Float64Array(puz.cells.length).fill(Infinity);
  puz.cells.forEach((_, i) => { if (X.locked(S.p, i)) S.lit[i] = -9; });
  S.wob.clear(); S.bad.clear(); S.lmAt = S.p.mys.solved ? -9 : -99; S.lmWrong = -9;
  clearParts();
  const first = puz.words.findIndex((_, wi) => !S.p.solved.has(wi));
  if (saved && saved.cur && puz.cells[saved.cur.idx]) { S.cur = saved.cur.idx; S.dir = saved.cur.dir; fixDir(); }
  else pickWord(first < 0 ? 0 : first);
  geo();
  if (S.p.allLit && !S.p.mys.solved) enterFinale(true);
  hooks.changed(); announce();
}
export function save() {
  if (!S.p || S.won) return;
  const g = { kind: S.kind, qi: S.qi, n: S.puz.n, seed: S.puz.seed, ...X.toSave(S.p), sec: S.sec, cur: { idx: S.cur, dir: S.dir } };
  SAVE.games[gameKey(g)] = g; SAVE.last = gameKey(g);
  persist();
}
export const musicLevel = () => { if (!S.p) return 0; const f = X.progress(S.p); return S.won ? 3 : f >= 0.8 ? 3 : f >= 0.5 ? 2 : f >= 0.2 ? 1 : 0; };

// ---------- the cursor ----------
const wordAt = (idx, dir) => S.puz.cw[idx].find((wi) => S.puz.words[wi].dir === dir);
export const curWord = () => { const wi = wordAt(S.cur, S.dir); return wi === undefined ? S.puz.cw[S.cur][0] : wi; };
function fixDir() { if (wordAt(S.cur, S.dir) === undefined) S.dir = S.dir === 'A' ? 'D' : 'A'; }
function pickWord(wi) {
  const W = S.puz.words[wi]; if (!W) return;
  S.dir = W.dir;
  const empty = W.cells.find((i) => !S.p.fill[i] && !X.locked(S.p, i));
  S.cur = empty !== undefined ? empty : W.cells[0];
  S.bad.clear();
}
// the next word in clue order (unsolved ones first, if any are left)
function stepWord(d) {
  const n = S.puz.words.length, wi = curWord(), anyLeft = S.p.solved.size < n;
  for (let k = 1; k <= n; k++) {
    const j = (((wi + d * k) % n) + n) % n;
    if (!anyLeft || !S.p.solved.has(j)) { pickWord(j); return; }
  }
}
function announce() {
  if (!S.p) return;
  if (S.mode === 'mys') { hooks.say('Landmark, ' + S.puz.mys.ans.length + ' letters: ' + S.puz.mys.clue); return; }
  const W = S.puz.words[curWord()];
  hooks.say(W.num + (W.dir === 'A' ? ' across' : ' down') + ', ' + W.ans.length + ' letters: ' + W.clue);
}

// ---------- input: the grid ----------
export function tapCell(idx) {
  if (!S.p || S.won || !S.puz.cells[idx]) return;
  if (S.mode === 'mys' && !S.finale) S.mode = 'grid';
  if (S.finale) { hooks.toast('Name the landmark: tap its letters above the clue, or 💡 at the top for one.'); return; }
  if (idx === S.cur) { if (S.puz.cw[idx].length > 1) S.dir = S.dir === 'A' ? 'D' : 'A'; }
  else { S.cur = idx; fixDir(); }
  S.bad.clear(); A.sfx.tick(); hooks.changed(); announce();
}
export function moveCursor(dr, dc) {
  if (!S.p || S.won || S.mode === 'mys') return;
  const dir = dc ? 'A' : 'D';
  if (S.dir !== dir && wordAt(S.cur, dir) !== undefined) { S.dir = dir; hooks.changed(); announce(); return; }
  const { w, h } = S.puz;
  let r = Math.floor(S.cur / w) + dr, c = (S.cur % w) + dc;
  while (r >= 0 && r < h && c >= 0 && c < w) {
    const i = r * w + c;
    if (S.puz.cells[i]) { S.cur = i; fixDir(); A.sfx.tick(); hooks.changed(); announce(); return; }
    r += dr; c += dc;
  }
}
export function toggleDir() { if (S.mode === 'grid' && S.puz.cw[S.cur].length > 1) { S.dir = S.dir === 'A' ? 'D' : 'A'; hooks.changed(); announce(); } }
export function nextWord(d) { if (!S.p || S.won || S.mode === 'mys') return; stepWord(d || 1); A.sfx.tick(); hooks.changed(); announce(); }

// a letter typed (from the keyboard on screen or a real one)
export function typeLetter(ch) {
  if (!S.p || S.won) return;
  ch = ch.toUpperCase();
  if (S.mode === 'mys') { typeMystery(ch); return; }
  const wi = curWord(), W = S.puz.words[wi];
  if (X.locked(S.p, S.cur)) {
    const free = W.cells.find((i) => !X.locked(S.p, i) && !S.p.fill[i]) ?? W.cells.find((i) => !X.locked(S.p, i));
    if (free === undefined) { stepWord(1); hooks.changed(); return; }
    S.cur = free;
  }
  const pos = W.cells.indexOf(S.cur);
  const ev = X.setLetter(S.p, S.cur, ch);
  if (!ev) return;
  S.bad.delete(S.cur);
  A.sfx.key(pos);
  const { x, y } = cellXY(S.cur); motes(x + G.cs / 2, y + G.cs / 2, '#fff3b0', 2);
  after(ev, wi, true);
}
export function backspace() {
  if (!S.p || S.won) return;
  if (S.mode === 'mys') { const k = lastGuessFree(); if (k >= 0) { S.guess[k] = ''; A.sfx.erase(); hooks.changed(); } return; }
  const W = S.puz.words[curWord()];
  if (S.p.fill[S.cur] && !X.locked(S.p, S.cur)) { X.setLetter(S.p, S.cur, ''); S.bad.delete(S.cur); A.sfx.erase(); }
  else {
    let k = W.cells.indexOf(S.cur) - 1;
    while (k >= 0 && X.locked(S.p, W.cells[k])) k--;
    if (k >= 0) { S.cur = W.cells[k]; X.setLetter(S.p, S.cur, ''); S.bad.delete(S.cur); A.sfx.erase(); }
  }
  hooks.changed(); save();
}
// after a cell changed: streets lit, a wrong street, where the cursor goes
function after(ev, wi, typed) {
  const W = S.puz.words[wi];
  if (ev.solved.length) lightStreets(ev.solved);
  if (ev.wrong.length) {
    ev.wrong.forEach((w) => S.wob.set(w, S.t));
    A.sfx.wrong(); hooks.teach('wrong');
    hooks.say('Not quite: ' + ev.wrong.map((w) => S.puz.words[w].num + (S.puz.words[w].dir === 'A' ? ' across' : ' down')).join(' and ') + ' has a wrong letter.');
  }
  if (S.p.allLit) { save(); if (S.p.mys.solved) win(); else enterFinale(); hooks.changed(); return; }
  if (ev.solved.includes(wi) || S.p.solved.has(wi)) stepWord(1);
  else if (typed) {
    // on to the next empty square of the street, or the next one along
    const k = W.cells.indexOf(S.cur), cells = W.cells;
    let next = cells.slice(k + 1).find((i) => !S.p.fill[i] && !X.locked(S.p, i));
    if (next === undefined) next = cells.find((i) => !S.p.fill[i] && !X.locked(S.p, i));
    if (next === undefined) next = cells.slice(k + 1).find((i) => !X.locked(S.p, i));
    if (next !== undefined) S.cur = next;
  }
  hooks.changed(); save();
  if (ev.solved.length) announce();
}
function lightStreets(list) {
  const crossing = list.length > 1;
  list.forEach((wi, j) => {
    const W = S.puz.words[wi], gold = !S.p.help.has(wi);
    W.cells.forEach((i, k) => { if (S.lit[i] === Infinity) S.lit[i] = S.t + k * 0.055 + j * 0.2; });
    const a = cellXY(W.cells[0]), b = cellXY(W.cells[W.cells.length - 1]);
    const mx = (a.x + b.x) / 2 + G.cs / 2, my = (a.y + b.y) / 2 + G.cs / 2;
    setTimeout(() => { sparks(mx, my, gold ? '#ffd166' : '#dfeaff', 10); ring(mx, my, gold ? '#ffd166' : '#dfeaff'); }, 200 + j * 200);
    if (j === 0) A.sfx.lit(W.ans.length, gold, crossing);
  });
  const W = S.puz.words[list[0]], a = cellXY(W.cells[0]);
  if (crossing) { comic(a.x + G.cs, a.y - 10, 'CROSSING!', '#e4572e', false); hooks.teach('crossing'); }
  else comic(a.x + G.cs, a.y - 10, ['LIT!', 'BRIGHT!', 'GLOW!', 'SHINE!'][S.p.solved.size % 4], '#f3a712', false);
  hooks.teach(S.p.help.has(list[0]) ? 'tools' : 'solved');
  if (S.p.solved.size === 2) hooks.teach('landmark');
  hooks.say(list.map((wi) => S.puz.words[wi].ans).join(' and ') + ' lit. ' + S.p.solved.size + ' of ' + S.puz.words.length + ' streets.');
}

// ---------- helpers: the lantern and the check ----------
export function useLantern() {
  if (!S.p || S.won) return;
  if (S.mode === 'mys') {
    if (!X.mysteryLantern(S.p)) return;
    A.sfx.lantern();
    for (let k = 0; k < S.p.mys.shown; k++) S.guess[k] = S.puz.mys.ans[k];
    if (S.p.mys.solved) landmarkNamed();
    hooks.changed(); save(); return;
  }
  const W = S.puz.words[curWord()];
  let idx = S.cur;
  if (X.locked(S.p, idx) || S.p.fill[idx] === S.puz.cells[idx]) idx = W.cells.find((i) => !X.locked(S.p, i) && S.p.fill[i] !== S.puz.cells[i]) ?? idx;
  const wi = curWord(), ev = X.lantern(S.p, idx);
  if (!ev) return;
  S.cur = idx; S.bad.delete(idx);
  A.sfx.lantern(); hooks.teach('tools');
  const { x, y } = cellXY(idx); sparks(x + G.cs / 2, y + G.cs / 2, '#ffe9a8', 8); ring(x + G.cs / 2, y + G.cs / 2, '#ffe9a8');
  after(ev, wi, true);
}
export function useCheck() {
  if (!S.p || S.won || S.mode === 'mys') return;
  const wi = curWord(), bad = X.check(S.p, wi);
  if (!S.puz.words[wi].cells.some((i) => S.p.fill[i]) || S.p.solved.has(wi)) { A.sfx.nope(); hooks.toast('Type some letters first, then check them.'); return; }
  bad.forEach((i) => S.bad.add(i));
  A.sfx.check(bad.length > 0); hooks.teach('tools');
  hooks.toast(bad.length ? (bad.length === 1 ? 'One letter is wrong: it\'s marked.' : bad.length + ' letters are wrong: they\'re marked.') : 'So far, so good!', 2200);
  if (bad.length) { S.cur = bad[0]; S.wob.set(wi, S.t); }
  hooks.changed(); save();
}

// ---------- the landmark ----------
const lastGuessFree = () => { for (let k = S.puz.mys.ans.length - 1; k >= S.p.mys.shown; k--) if (S.guess[k]) return k; return -1; };
export function toggleMystery() {
  if (!S.p || S.won || S.p.mys.solved) return;
  if (S.mode === 'mys' && !S.finale) { S.mode = 'grid'; }
  else { S.mode = 'mys'; S.guess = S.puz.mys.ans.split('').map((ch, k) => (k < S.p.mys.shown ? ch : '')); }
  A.sfx.toggle(S.mode === 'mys'); hooks.changed(); announce();
}
function enterFinale(quiet) {
  S.finale = true; S.mode = 'mys';
  S.guess = S.puz.mys.ans.split('').map((ch, k) => (k < S.p.mys.shown ? ch : ''));
  if (!quiet) { comic(V.W / 2, LY.ay + 60, 'NAME THE LANDMARK!', '#8e44ad', true); hooks.teach('finale'); }
  announce();
}
function typeMystery(ch) {
  const n = S.puz.mys.ans.length;
  const k = S.guess.findIndex((g, i) => i >= S.p.mys.shown && !g);
  if (k < 0) return;
  S.guess[k] = ch; A.sfx.key(k);
  if (S.guess.every(Boolean) && S.guess.length === n) {
    if (X.guessMystery(S.p, S.guess.join(''))) landmarkNamed();
    else {
      A.sfx.wrong(); S.lmWrong = S.t;
      hooks.toast('That\'s not it. Use the circled letters!', 2000);
      setTimeout(() => { if (!S.p.mys.solved) { S.guess = S.guess.map((g, i) => (i < S.p.mys.shown ? g : '')); hooks.changed(); } }, 600);
    }
  }
  hooks.changed(); save();
}
function landmarkNamed() {
  S.lmAt = S.t; S.lmWrong = -9;
  A.sfx.landmark(S.p.mys.early);
  const L = landmarkSpot();
  if (L) { const x = G.ox + L.tc * G.cs + G.cs / 2, y = G.oy + L.tr * G.cs; sparks(x, y, '#ffd166', 16); ring(x, y, '#ffd166', true); }
  comic(V.W / 2, LY.ay + 50, S.p.mys.early ? 'EARLY BIRD!' : S.puz.mys.ans + '!', S.p.mys.early ? '#e4572e' : '#8e44ad', true);
  hooks.say('Landmark named: ' + S.puz.mys.ans + (S.p.mys.early ? ', early!' : '.'));
  if (!S.finale) S.mode = 'grid';
  if (S.p.allLit) setTimeout(win, 900);
  hooks.changed(); save();
}

// ---------- winning ----------
function win() {
  if (S.won) return;
  S.won = true; S.wonAt = S.t; S.mode = 'grid'; S.finale = false;
  delete SAVE.games[gameKey({ kind: S.kind, qi: S.qi, n: S.puz.n })]; SAVE.last = ''; persist();
  A.sfx.solved();
  const pts = S.puz.cells.map((c, i) => (c ? cellXY(i) : null)).filter(Boolean).map((p) => ({ x: p.x + G.cs / 2, y: p.y + G.cs / 2 }));
  lanterns(pts, ['#ff8c42', '#ffd166', '#ef476f', '#f78c6b']);
  starfall(V.W, ['#ffd166', '#fff3b0', '#ff8c42']);
  comic(V.W / 2, LY.ay + 70, 'ALL LIT!', '#f3a712', true);
  hooks.say('Every street lit. Neighbourhood complete!');
  hooks.changed();
  setTimeout(() => hooks.finish(), 2600);
}

// ---------- input: pointer ----------
export function pointerDown(x, y) {
  if (!S.p) return;
  // keyboard
  for (const k of LY.keys) if (x >= k.x - 2.5 && x <= k.x + k.w + 2.5 && y >= k.y - 3 && y <= k.y + k.h + 3) { pressKey(k.ch); return; }
  if (S.won) return;
  // the landmark's letter tray: tap a letter to use it
  if (S.mode === 'mys' && LY.tray) for (const t of LY.tray) if (x >= t.x - 2 && x <= t.x + t.w + 2 && y >= t.y - 4 && y <= t.y + t.h + 4) { if (t.ch !== '?' && !t.used) pressKey(t.ch); return; }
  // clue bar arrows, or the bar itself turns the street
  if (y >= LY.clueY && y <= LY.clueY + LY.clueH) {
    if (S.mode === 'mys') { if (!S.finale) toggleMystery(); return; }
    if (x < 46) nextWord(-1); else if (x > V.W - 46) nextWord(1); else toggleDir();
    return;
  }
  // the landmark strip
  if (y >= LY.stripY - 2 && y <= LY.stripY + LY.stripH + 2 && x > 40 && x < V.W - 40) { toggleMystery(); return; }
  // a square
  if (y >= LY.ay && y <= LY.ay + LY.ah) {
    const c = Math.floor((x - G.ox) / G.cs), r = Math.floor((y - G.oy) / G.cs);
    if (r >= 0 && r < S.puz.h && c >= 0 && c < S.puz.w) tapCell(r * S.puz.w + c);
  }
}
export function pressKey(ch) {
  S.keyAt[ch] = S.t;
  if (ch === '<') backspace();
  else if (ch === '*') useLantern();
  else if (ch === '?') useCheck();
  else typeLetter(ch);
}

// ---------- update ----------
export function update(dt) {
  S.t += dt; updateParts(dt);
  if (S.p && !S.won && playingFn()) S.sec += dt;
}

// ---------- the town (pre-rendered) ----------
let cache = null;
// what stands on each town square round the grid: lamps at both ends of
// every street, one landmark, and houses, trees, gardens and ponds
function townPlan() {
  const { w, h, words, cells, seed } = S.puz;
  const lamps = new Map();
  words.forEach((W, wi) => {
    const r0 = Math.floor(W.cells[0] / w), c0 = W.cells[0] % w, n = W.cells.length;
    const dr = W.dir === 'D' ? 1 : 0, dc = W.dir === 'A' ? 1 : 0;
    [[r0 - dr, c0 - dc, -1], [r0 + dr * n, c0 + dc * n, 1]].forEach(([r, c, side]) => {
      const k = r + ',' + c, L = lamps.get(k) || { tr: r, tc: c, words: [], toward: [] };
      L.words.push(wi); L.toward.push([-dr * side, -dc * side]); lamps.set(k, L);
    });
  });
  const isStreet = (r, c) => r >= 0 && r < h && c >= 0 && c < w && !!cells[r * w + c];
  return { lamps, isStreet, seed };
}
// the landmark stands on the town square inside the grid farthest from
// every street end, near the middle
let lmSpot = null;
export function landmarkSpot() {
  if (lmSpot && lmSpot.puz === S.puz) return lmSpot;
  const { w, h, cells } = S.puz, plan = townPlan();
  let best = null;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    if (cells[r * w + c] || plan.lamps.has(r + ',' + c) || r === 0) continue;
    let near = 0; [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([a, b]) => { if (plan.isStreet(r + a, c + b)) near++; });
    if (plan.isStreet(r - 1, c) || plan.lamps.has(r - 1 + ',' + c)) continue; // room above for its tower
    const s = -Math.hypot(r - h / 2, c - w / 2) + near * 0.4;
    if (!best || s > best.s) best = { tr: r, tc: c, s };
  }
  lmSpot = best ? { ...best, puz: S.puz } : null;
  return lmSpot;
}
function tileKind(r, c, plan) {
  const k = r + ',' + c;
  if (plan.lamps.has(k)) return 'lamp';
  const L = landmarkSpot(); if (L && L.tr === r && L.tc === c) return 'landmark';
  const v = hash(plan.seed % 9973 + r * 131.7 + c * 917.3);
  return v < 0.6 ? 'house' : v < 0.82 ? 'tree' : v < 0.93 ? 'garden' : 'pond';
}
const houses = []; // house squares drawn this puzzle, for their windows: { x, y, cs, wins: [[x,y,w,h]], near: [word] }
function buildCache() {
  const W = Math.ceil(LY.aw * PX), Hh = Math.ceil(LY.ah * PX);
  const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, Hh) : Object.assign(document.createElement('canvas'), { width: W, height: Hh });
  const c = cv.getContext('2d'); c.scale(PX, PX); c.translate(-LY.ax, -LY.ay);
  const prev = V.ctx; V.ctx = c;
  const look = S.look, plan = townPlan(), cs = G.cs;
  c.save(); roundRect(LY.ax, LY.ay, LY.aw, LY.ah, 14); c.clip();
  c.fillStyle = look.ground; c.fillRect(LY.ax, LY.ay, LY.aw, LY.ah);
  // faint paving lines
  c.strokeStyle = hexA('#000000', 0.08); c.lineWidth = 1;
  const t0c = Math.floor((LY.ax - G.ox) / cs) - 1, t1c = Math.ceil((LY.ax + LY.aw - G.ox) / cs) + 1;
  const t0r = Math.floor((LY.ay - G.oy) / cs) - 1, t1r = Math.ceil((LY.ay + LY.ah - G.oy) / cs) + 1;
  for (let tc = t0c; tc <= t1c; tc++) { const x = G.ox + tc * cs; c.beginPath(); c.moveTo(x, LY.ay); c.lineTo(x, LY.ay + LY.ah); c.stroke(); }
  for (let tr = t0r; tr <= t1r; tr++) { const y = G.oy + tr * cs; c.beginPath(); c.moveTo(LY.ax, y); c.lineTo(LY.ax + LY.aw, y); c.stroke(); }
  // roads under the streets
  for (let i = 0; i < S.puz.cells.length; i++) if (S.puz.cells[i]) { const p = cellXY(i); c.fillStyle = '#2a2438'; c.fillRect(p.x - 2, p.y - 2, cs + 4, cs + 4); }
  houses.length = 0;
  for (let tr = t0r; tr <= t1r; tr++) for (let tc = t0c; tc <= t1c; tc++) {
    if (plan.isStreet(tr, tc)) continue;
    const x = G.ox + tc * cs, y = G.oy + tr * cs, kind = tileKind(tr, tc, plan), v = hash(plan.seed % 7919 + tr * 71.3 + tc * 37.9);
    if (kind === 'lamp' || kind === 'landmark') { ell(x + cs / 2, y + cs / 2, cs * 0.44, cs * 0.4, hexA('#e8dcc4', 0.35)); continue; }
    if (kind === 'house') drawHouse(x, y, cs, look, v, plan, tr, tc);
    else if (kind === 'tree') { drawTree(x + cs * (0.3 + v * 0.1), y + cs * 0.55, cs * 0.26, look.tree); if (v > 0.5) drawTree(x + cs * 0.7, y + cs * 0.42, cs * 0.22, mix(look.tree, '#000000', 0.15)); }
    else if (kind === 'garden') { roundRect(x + cs * 0.12, y + cs * 0.2, cs * 0.76, cs * 0.6, cs * 0.15); c.fillStyle = mix(look.ground, '#3f8f3a', 0.55); c.fill(); for (let k = 0; k < 5; k++) ell(x + cs * (0.22 + hash(v * 99 + k) * 0.56), y + cs * (0.3 + hash(v * 77 + k * 3) * 0.4), cs * 0.06, cs * 0.06, look.roofs[k % 4]); }
    else { ell(x + cs / 2, y + cs / 2, cs * 0.4, cs * 0.3, look.water, 1.5); ell(x + cs * 0.4, y + cs * 0.44, cs * 0.12, cs * 0.05, hexA('#ffffff', 0.4)); }
  }
  c.restore();
  V.ctx = prev;
  return { cv, puz: S.puz, cs, ox: G.ox, oy: G.oy };
}
function drawTree(x, y, r, col) {
  const c = V.ctx;
  c.fillStyle = '#5b3a29'; c.fillRect(x - r * 0.15, y, r * 0.3, r * 0.9);
  ell(x, y, r, r, col, 1.5); ell(x - r * 0.3, y - r * 0.35, r * 0.35, r * 0.25, hexA('#ffffff', 0.18));
}
function drawHouse(x, y, cs, look, v, plan, tr, tc) {
  const c = V.ctx, roof = look.roofs[Math.floor(v * 4) % 4], wall = mix('#f3e6cf', roof, 0.12);
  const m = cs * 0.13, wy = y + cs * 0.46, ww = cs - m * 2, wh = cs * 0.42;
  roundRect(x + m, wy, ww, wh, 2); c.fillStyle = wall; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
  if (v > 0.55) poly([[x + m - 2, wy + 1], [x + cs / 2, y + cs * 0.1], [x + cs - m + 2, wy + 1]], roof, 1.5);
  else poly([[x + m - 2, wy + 1], [x + m + ww * 0.18, y + cs * 0.16], [x + cs - m - ww * 0.18, y + cs * 0.16], [x + cs - m + 2, wy + 1]], roof, 1.5);
  if (hash(v * 31) > 0.6) { c.fillStyle = mix(roof, '#000000', 0.3); c.fillRect(x + cs * 0.64, y + cs * 0.15, cs * 0.09, cs * 0.16); }
  // the door and the windows (drawn each frame, so they can light up)
  c.fillStyle = mix(roof, '#000000', 0.35); c.fillRect(x + cs * 0.44, wy + wh * 0.42, cs * 0.12, wh * 0.58);
  const near = [];
  [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([a, b]) => { const r = tr + a, cc = tc + b; if (plan.isStreet(r, cc)) S.puz.cw[r * S.puz.w + cc].forEach((wi) => near.includes(wi) || near.push(wi)); });
  houses.push({ wins: [[x + cs * 0.22, wy + wh * 0.22, cs * 0.14, wh * 0.3], [x + cs * 0.64, wy + wh * 0.22, cs * 0.14, wh * 0.3]], near });
}

// ---------- drawing ----------
const TILE = { plain: '#fff7e8', word: '#ffe9a8', cur: '#ffb347', gold: '#ffd77a', help: '#dfe9ff' };
export function draw() {
  const c = V.ctx, H = LY.H, look = S.look, t = S.t;
  // sky over the town
  const g = c.createLinearGradient(0, 0, 0, LY.ay + LY.ah);
  g.addColorStop(0, look.sky[0]); g.addColorStop(1, look.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, V.W, H);
  for (let i = 0; i < 18; i++) { const tw = 0.5 + 0.5 * Math.sin(t * 1.5 + i * 2.1); c.fillStyle = `rgba(255,255,255,${0.15 + tw * 0.35})`; c.fillRect(hash(i * 3.3) * V.W, hash(i * 7.1) * (LY.ay - 6), 1.4, 1.4); }
  if (!S.puz) return;
  if (!cache || cache.puz !== S.puz || cache.cs !== G.cs || cache.ox !== G.ox || cache.oy !== G.oy) cache = buildCache();
  c.drawImage(cache.cv, LY.ax, LY.ay, LY.aw, LY.ah);
  c.save(); roundRect(LY.ax, LY.ay, LY.aw, LY.ah, 14); c.clip();
  // dusk falls over the town; each lit street pushes it back a little
  const f = X.progress(S.p), win = S.won ? clamp((t - S.wonAt) / 1.2, 0, 1) : 0;
  c.fillStyle = `rgba(14,10,40,${0.42 - f * 0.12 - win * 0.1})`; c.fillRect(LY.ax, LY.ay, LY.aw, LY.ah);
  drawLights(c, t, win);
  drawLandmark(c, t);
  drawLamps(c, t, win);
  drawTiles(c, t);
  c.restore();
  roundRect(LY.ax, LY.ay, LY.aw, LY.ah, 14); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  drawParts();
  drawHud(c, t);
  drawStrip(c, t);
  drawTray(c, t);
  drawClue(c, t);
  drawKeys(c, t);
}
const isLit = (i, t) => S.lit[i] <= t;
const goldCell = (i) => S.puz.cw[i].some((wi) => S.p.solved.has(wi) && !S.p.help.has(wi));
function drawLights(c, t, win) {
  const cs = G.cs, pul = A.pulse() * (V.reduced ? 0 : 0.08);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < S.puz.cells.length; i++) {
    if (!S.puz.cells[i] || !isLit(i, t)) continue;
    const p = cellXY(i), a = clamp((t - S.lit[i]) / 0.3, 0, 1);
    glow(p.x + cs / 2, p.y + cs / 2, cs * (1.05 + pul), goldCell(i) ? '#ffb347' : '#9ec5ff', 0.32 * a);
  }
  // windows next to lit streets, and every window once the neighbourhood is lit
  for (const hse of houses) {
    const on = win > 0 || hse.near.some((wi) => S.p.solved.has(wi) && S.lit[S.puz.words[wi].cells[S.puz.words[wi].cells.length - 1]] <= t);
    if (on) hse.wins.forEach(([x, y, w, h]) => glow(x + w / 2, y + h / 2, cs * 0.3, '#ffcf6a', 0.4));
  }
  c.globalCompositeOperation = 'source-over';
  for (const hse of houses) {
    const on = win > 0 || hse.near.some((wi) => S.p.solved.has(wi) && S.lit[S.puz.words[wi].cells[S.puz.words[wi].cells.length - 1]] <= t);
    c.fillStyle = on ? '#ffe08a' : '#3b4a72';
    hse.wins.forEach(([x, y, w, h]) => c.fillRect(x, y, w, h));
  }
}
function drawLamps(c, t, win) {
  const plan = townPlan(), cs = G.cs;
  for (const L of plan.lamps.values()) {
    const on = win > 0 || L.words.some((wi) => S.p.solved.has(wi));
    const gold = L.words.some((wi) => S.p.solved.has(wi) && !S.p.help.has(wi)) || (win > 0 && !L.words.some((wi) => S.p.help.has(wi)));
    // stand the lamp at the end of the square nearest its street
    const [dr, dc] = L.toward[0];
    const x = G.ox + L.tc * cs + cs / 2 + dc * cs * 0.22, y = G.oy + L.tr * cs + cs / 2 + dr * cs * 0.22;
    if (x < LY.ax - 4 || x > LY.ax + LY.aw + 4 || y < LY.ay - cs || y > LY.ay + LY.ah + 4) continue;
    const col = gold ? '#ffd166' : '#cfe0ff';
    if (on) { c.globalCompositeOperation = 'lighter'; glow(x, y - cs * 0.3, cs * (0.9 + A.pulse() * (V.reduced ? 0 : 0.12)), gold ? '#ffb347' : '#8fb8ff', 0.5); c.globalCompositeOperation = 'source-over'; }
    line(x, y + cs * 0.28, x, y - cs * 0.2, Math.max(2, cs * 0.08), '#2a2438');
    ell(x, y + cs * 0.3, cs * 0.12, cs * 0.05, '#2a2438');
    ell(x, y - cs * 0.3, cs * 0.13, cs * 0.13, on ? col : '#55597a', 1.5);
    if (on && !V.reduced) for (let k = 0; k < 2; k++) { const a = t * (2 + k) + L.tr * 1.7 + k * 3; ell(x + Math.cos(a) * cs * 0.3, y - cs * 0.3 + Math.sin(a * 1.3) * cs * 0.18, 1.1, 1.1, '#fff3c4'); }
  }
}
// the neighbourhood's landmark: a clock tower, scaffolded until it is named
function drawLandmark(c, t) {
  const L = landmarkSpot(); if (!L) return;
  const cs = G.cs, x = G.ox + L.tc * cs + cs / 2, base = G.oy + L.tr * cs + cs * 0.9;
  const named = S.p.mys.solved, a = named ? clamp((t - S.lmAt) / 0.6, 0, 1) : 0, hgt = cs * 1.2;
  const wob = S.lmWrong > 0 && t - S.lmWrong < 0.4 ? Math.sin((t - S.lmWrong) * 50) * 2 : 0;
  c.save(); c.translate(x + wob, base);
  if (named && !V.reduced) { c.globalCompositeOperation = 'lighter'; glow(0, -hgt * 0.75, cs * 1.4, S.p.mys.early ? '#ffb347' : '#c9a7ff', 0.45 * a); c.globalCompositeOperation = 'source-over'; }
  const body = named ? '#f2e3c2' : '#6b6880', roof = named ? (S.p.mys.early ? '#e4572e' : '#8e7dbe') : '#55526a';
  roundRect(-cs * 0.28, -hgt, cs * 0.56, hgt, 3); c.fillStyle = body; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  poly([[-cs * 0.36, -hgt + 1], [0, -hgt - cs * 0.4], [cs * 0.36, -hgt + 1]], roof, 2);
  ell(0, -hgt * 0.72, cs * 0.17, cs * 0.17, named ? '#fff7e8' : '#8d8aa3', 1.5);
  if (named) { line(0, -hgt * 0.72, 0, -hgt * 0.72 - cs * 0.12, 1.5); line(0, -hgt * 0.72, cs * 0.09, -hgt * 0.72, 1.5); }
  c.fillStyle = named ? '#ffe08a' : '#3b4a72'; c.fillRect(-cs * 0.08, -hgt * 0.42, cs * 0.16, cs * 0.24);
  if (!named) { c.strokeStyle = '#c9a26b'; c.lineWidth = 1.5; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-cs * 0.36, -k * hgt * 0.33); c.lineTo(cs * 0.36, -(k + 1) * hgt * 0.33); c.stroke(); } }
  else { line(0, -hgt - cs * 0.4, 0, -hgt - cs * 0.7, 1.5); const fl = Math.sin(t * 4) * 2; poly([[0, -hgt - cs * 0.7], [cs * 0.3, -hgt - cs * 0.62 + fl * 0.3], [0, -hgt - cs * 0.54]], S.p.mys.early ? '#ffd166' : '#ef476f', 1); }
  c.restore();
}
function drawTiles(c, t) {
  const cs = G.cs, wi = curWord(), W = S.puz.words[wi], inWord = new Set(S.mode === 'grid' && !S.won ? W.cells : []);
  const mys = new Set(S.puz.mys.cells);
  for (let i = 0; i < S.puz.cells.length; i++) {
    if (!S.puz.cells[i]) continue;
    let { x, y } = cellXY(i);
    // a wrong street wobbles
    for (const w of S.puz.cw[i]) { const at = S.wob.get(w); if (at !== undefined && t - at < 0.45) x += Math.sin((t - at) * 45) * (V.reduced ? 1.2 : 3) * (1 - (t - at) / 0.45); }
    const lit = isLit(i, t), la = lit ? clamp((t - S.lit[i]) / 0.25, 0, 1) : 0;
    let bg = TILE.plain;
    if (lit) bg = mix(TILE.plain, goldCell(i) ? TILE.gold : TILE.help, la);
    if (inWord.has(i)) bg = i === S.cur ? TILE.cur : mix(bg, TILE.word, 0.75);
    const pop = lit && la < 1 && !V.reduced ? 1 + Math.sin(la * Math.PI) * 0.12 : 1;
    c.save(); c.translate(x + cs / 2, y + cs / 2); c.scale(pop, pop);
    roundRect(-cs / 2 + 1.5, -cs / 2 + 1.5, cs - 3, cs - 3, Math.max(3, cs * 0.16)); c.fillStyle = bg; c.fill();
    c.lineWidth = i === S.cur && S.mode === 'grid' && !S.won ? 2.6 : 1.6; c.strokeStyle = OUT; c.stroke();
    if (mys.has(i)) { c.beginPath(); c.arc(0, 0, cs * 0.4, 0, Math.PI * 2); c.lineWidth = 1.6; c.strokeStyle = S.p.mys.solved ? '#e4572e' : '#b5179e'; c.setLineDash(S.p.mys.solved ? [] : [3, 2]); c.stroke(); c.setLineDash([]); }
    const num = S.puz.nums[i];
    if (num) { c.font = `800 ${Math.max(7.5, cs * 0.27)}px system-ui, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillStyle = hexA(OUT, 0.75); c.fillText(num, -cs / 2 + 3.5, -cs / 2 + 3); }
    const ch = S.p.fill[i];
    if (ch) {
      c.font = `900 ${cs * 0.56}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = S.bad.has(i) ? '#d62828' : lit ? (goldCell(i) ? '#7a3e00' : '#24406e') : OUT;
      c.fillText(ch, 0, cs * 0.06);
      if (S.bad.has(i)) line(-cs * 0.28, cs * 0.28, cs * 0.28, -cs * 0.2, 2, '#d62828');
    }
    c.restore();
  }
  // which way the cursor runs
  if (S.mode === 'grid' && !S.won) {
    const p = cellXY(S.cur), cx = p.x + cs / 2, cy = p.y + cs / 2, b = 0.5 + 0.5 * Math.sin(t * 6);
    c.fillStyle = hexA(OUT, 0.55 + b * 0.3);
    if (S.dir === 'A') poly([[cx + cs * 0.34, cy - cs * 0.1], [cx + cs * 0.46, cy], [cx + cs * 0.34, cy + cs * 0.1]], OUT);
    else poly([[cx - cs * 0.1, cy + cs * 0.34], [cx, cy + cs * 0.46], [cx + cs * 0.1, cy + cs * 0.34]], OUT);
  }
}
export const hudInfo = { title: '', sub: '' };
function drawHud(c) {
  label(hudInfo.title, 12, 15, 14, '#fff7e8', 'left');
  c.font = '800 11px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,247,232,.85)';
  c.fillText(hudInfo.sub + '  ·  ' + S.p.solved.size + '/' + S.puz.words.length + ' lit', 12, 33);
}
// Naming the landmark: its circled letters laid out as tiles above the clue
// (letters not found yet show as ?), so the anagram can be worked with the
// clue in view. Tiles used in the guess fade; tap one to use it.
function drawTray(c, t) {
  LY.tray = null;
  if (S.mode !== 'mys' || S.won || S.p.mys.solved) return;
  const ans = S.puz.mys.ans, n = ans.length, known = X.knownCircles(S.p).map((i) => S.puz.cells[i]);
  // a fixed shuffle of the found letters, so their order gives nothing away
  const order = known.map((ch, k) => ({ ch, r: hash(S.puz.seed % 991 + k * 13.7 + ch.charCodeAt(0)) })).sort((a, b) => a.r - b.r).map((o) => o.ch);
  while (order.length < n) order.push('?');
  const left = {}; S.guess.forEach((g) => { if (g) left[g] = (left[g] || 0) + 1; });
  const tw = 34, gap = 6, w = n * tw + (n - 1) * gap, h = 58, x0 = (V.W - w) / 2, y = LY.clueY - h - 8;
  roundRect(x0 - 12, y, w + 24, h, 14); c.fillStyle = 'rgba(42,15,44,.82)'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  c.font = '900 9.5px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f6c3ff';
  c.fillText(known.length < n ? 'CIRCLED LETTERS FOUND SO FAR' : 'THE CIRCLED LETTERS: TAP OR TYPE', V.W / 2, y + 10);
  LY.tray = [];
  order.forEach((ch, k) => {
    const x = x0 + k * (tw + gap), ty = y + 18, used = ch !== '?' && left[ch] > 0;
    if (used) left[ch]--;
    const bob = V.reduced || used || ch === '?' ? 0 : Math.sin(t * 3 + k) * 1.2;
    roundRect(x, ty + 3, tw, 32, 7); c.fillStyle = OUT; c.fill();
    roundRect(x, ty + bob, tw, 32, 7);
    c.fillStyle = ch === '?' ? '#5a4a6e' : used ? '#8a7f92' : '#fff7e8'; c.fill(); c.lineWidth = 2; c.strokeStyle = ch === '?' ? '#b5179e' : OUT; c.stroke();
    c.font = '900 18px system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif'; c.fillStyle = ch === '?' ? '#d9b8ec' : used ? '#5b5266' : OUT;
    c.fillText(ch, x + tw / 2, ty + 17 + bob);
    LY.tray.push({ x, y: ty, w: tw, h: 32, ch, used });
  });
}
function drawStrip(c, t) {
  const n = S.puz.mys.ans.length, known = X.knownCircles(S.p).map((i) => S.puz.cells[i]).sort();
  const solved = S.p.mys.solved, on = S.mode === 'mys';
  const bw = 21, gap = 4, labelW = 90, total = labelW + n * (bw + gap) - gap + 18, x0 = (V.W - total) / 2, y = LY.stripY;
  const pulse = on ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
  roundRect(x0, y, total, LY.stripH, 12); c.fillStyle = solved ? (S.p.mys.early ? '#ffd166' : '#e3d3ff') : on ? mix('#fff7e8', '#f6c3ff', pulse * 0.6) : '#fff7e8'; c.fill();
  c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  c.font = '900 10px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = OUT;
  c.fillText('🏛 LANDMARK', x0 + 9, y + LY.stripH / 2 + 0.5);
  for (let k = 0; k < n; k++) {
    const bx = x0 + labelW + k * (bw + gap), by = y + 3, bh = LY.stripH - 6;
    let ch = '', col = OUT;
    if (solved) ch = S.puz.mys.ans[k];
    else if (on) { ch = S.guess[k] || ''; if (k < S.p.mys.shown) col = '#24406e'; }
    else ch = known[k] || '';
    c.beginPath(); c.arc(bx + bw / 2, by + bh / 2, bh / 2, 0, Math.PI * 2);
    c.fillStyle = on && !ch && k === S.guess.findIndex((g, i) => i >= S.p.mys.shown && !g) ? '#ffe9a8' : '#ffffff'; c.fill();
    c.lineWidth = 1.5; c.strokeStyle = solved ? '#e4572e' : '#b5179e'; c.setLineDash(solved || on ? [] : [3, 2]); c.stroke(); c.setLineDash([]);
    if (ch) { c.font = '900 13px system-ui, sans-serif'; c.textAlign = 'center'; c.fillStyle = col; c.fillText(ch, bx + bw / 2, by + bh / 2 + 1); }
  }
}
function wrap(c, text, maxW) {
  const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { const tt = cur ? cur + ' ' + w : w; if (c.measureText(tt).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tt; }
  if (cur) lines.push(cur);
  return lines;
}
function drawClue(c) {
  const y = LY.clueY, h = LY.clueH, mys = S.mode === 'mys';
  roundRect(8, y, V.W - 16, h, 14); c.fillStyle = mys ? '#f6e3ff' : '#fff7e8'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  let tag, text;
  if (S.won) { tag = 'ALL LIT'; text = 'Every street in the neighbourhood is lit!'; }
  else if (mys) {
    const known = X.knownCircles(S.p).length;
    tag = 'LANDMARK · ' + S.puz.mys.ans.length + ' LETTERS';
    text = S.puz.mys.clue + (known < S.puz.mys.ans.length && !S.finale ? '  (' + known + ' of its letters found)' : '');
  } else { const W = S.puz.words[curWord()]; tag = W.num + (W.dir === 'A' ? ' ACROSS' : ' DOWN') + ' · ' + W.ans.length; text = W.clue; }
  if (!mys && !S.won) {
    label('‹', 26, y + h / 2, 22, '#fff7e8'); label('›', V.W - 26, y + h / 2, 22, '#fff7e8');
  }
  const x0 = mys || S.won ? 20 : 44, mw = V.W - x0 * 2;
  c.font = '900 10px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = mys ? '#8e44ad' : '#e4572e';
  c.fillText(tag, x0, y + 12);
  let size = 14; c.font = `800 ${size}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`;
  let lines = wrap(c, text, mw);
  if (lines.length > 2) { size = 12; c.font = `800 ${size}px system-ui, sans-serif`; lines = wrap(c, text, mw); }
  c.fillStyle = OUT;
  lines.slice(0, 2).forEach((l, i) => c.fillText(l, x0, y + 28 + i * (size + 3) - (lines.length > 1 ? 0 : -3)));
}
function drawKeys(c, t) {
  const y = LY.kbY;
  c.fillStyle = '#241a33'; c.fillRect(0, y, V.W, LY.H - y);
  c.fillStyle = OUT; c.fillRect(0, y, V.W, 3);
  // Easy streets: keys that aren't in this answer fade
  let want = null;
  if (SAVE.easy && S.p && !S.won) want = new Set(S.mode === 'mys' ? S.puz.mys.ans : S.puz.words[curWord()].ans);
  for (const k of LY.keys) {
    const pressed = t - (S.keyAt[k.ch] ?? -9) < 0.12, special = k.ch === '<';
    const dim = want && !special && !want.has(k.ch);
    const off = S.won;
    const yy = k.y + (pressed ? 2 : 0);
    if (!pressed) { roundRect(k.x, k.y + 3, k.w, k.h, 8); c.fillStyle = OUT; c.fill(); }
    roundRect(k.x, yy, k.w, k.h, 8);
    c.fillStyle = k.ch === '<' ? '#ffd0c2' : '#fff7e8';
    if (dim || off) c.fillStyle = mix(c.fillStyle, '#241a33', 0.55);
    c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    const txt = k.ch === '<' ? '⌫' : k.ch;
    c.font = `900 ${special ? 17 : 17}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = dim || off ? 'rgba(42,15,44,.45)' : OUT; c.fillText(txt, k.x + k.w / 2, yy + k.h / 2 + 1);
  }
}

// ---------- small maps, for the town screen and the title ----------
// A neighbourhood's streets in a w x h box: grey if unlit, gold or pale
// blue as they were lit (lit: array of 0 unlit, 1 helped, 2 gold per word).
export function drawMini(c, puz, w, h, lit, look) {
  const cs = Math.min((w - 8) / puz.w, (h - 8) / puz.h), ox = (w - puz.w * cs) / 2, oy = (h - puz.h * cs) / 2;
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, look.sky[0]); g.addColorStop(1, mix(look.sky[1], look.ground, 0.5));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  puz.words.forEach((W, wi) => {
    const s = lit ? lit[wi] : 0;
    W.cells.forEach((i) => {
      const x = ox + (i % puz.w) * cs, y = oy + Math.floor(i / puz.w) * cs;
      c.fillStyle = s === 2 ? '#ffd166' : s === 1 ? '#cfe0ff' : 'rgba(255,247,232,.35)';
      c.fillRect(x + 0.5, y + 0.5, cs - 1, cs - 1);
    });
  });
  if (lit) { c.globalCompositeOperation = 'lighter'; puz.words.forEach((W, wi) => { if (!lit[wi]) return; const i = W.cells[Math.floor(W.cells.length / 2)]; const gr = c.createRadialGradient(ox + (i % puz.w) * cs, oy + Math.floor(i / puz.w) * cs, 0, ox + (i % puz.w) * cs, oy + Math.floor(i / puz.w) * cs, cs * 3); gr.addColorStop(0, 'rgba(255,180,80,.35)'); gr.addColorStop(1, 'rgba(255,180,80,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }); c.globalCompositeOperation = 'source-over'; }
}
export { HINTS };

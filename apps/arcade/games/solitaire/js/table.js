// The table in play: where every card sits, the sprites that fly between
// places, tap and drag, undo, hints, Finish, painting cards mid-deal and
// the win flourish. The rules live in rules.js; this file only shows them.
import { V, clamp, lerp, label, glow } from './gfx.js';
import * as R from './rules.js';
import { solve } from './solver.js';
import { check } from './feats.js';
import { faceImage, backImage, tableImage, CW, CH, CR, INK, rr, SUIT_COL, suitPath, TABLE_LOOK } from './art.js';
import * as A from './audio.js';
import { spatter, sparks, comic, ring, slips, updateParts, drawParts, clearParts } from './fx.js';
import { SAVE, persist } from './save.js';

export const W = 360;
export const HUD_H = 44, BAR_H = 66;
const TOP_Y = 52, GAP = (W - 12 - 7 * CW) / 6;
const tabY = () => TOP_Y + CH + 14;
export const colX = (i) => 6 + i * (CW + GAP);
const FOUND_X = (i) => colX(i), WASTE_X = colX(5), STOCK_X = colX(6);
const FAN = 14; // draw-3 fan step
const D_DOWN = 8, D_UP = 21;

export const hooks = { hint() {}, toast() {}, painted() {}, won() {}, changed() {}, say() {} };
export const S = {
  g: null, meta: null, sec: 0, undos: 0, hints: 0, auto: false, started: false,
  sprites: [], drag: null, hintMv: null, hintT: 0, flow: 0, finishQ: null, finishT: 0,
  won: false, wonT: 0, shakeT: 0, bump: {}, t: 0, rosette: 0, lastSave: 0, dealing: 0,
};
let flySeq = 0, pxCache = 1;
export function setPx(px) { pxCache = px; }

// ---------- layout ----------
function colOffsets(col) {
  // squeeze a long column so it fits above the bottom bar
  const room = V.H - BAR_H - 6 - tabY() - CH;
  let nd = 0, nu = 0;
  for (let i = 0; i < col.length - 1; i++) { if (col[i].up) nu++; else nd++; }
  let dd = D_DOWN, du = D_UP;
  // spread out when the screen is tall enough
  if (nu > 0) du = Math.min(27, Math.max(D_UP, (room - nd * dd) / Math.max(nu, 8)));
  const need = nd * dd + nu * du;
  if (need > room) { const k = room / need; du = Math.max(11, du * k); dd = Math.max(3, Math.min(dd, (room - nu * du) / Math.max(1, nd))); }
  return { dd, du };
}
// target position of every card: { x, y, up, z, place }
export function layout(s) {
  const out = new Array(52);
  s.stock.forEach((c, i) => { out[c] = { x: STOCK_X, y: TOP_Y, up: false, z: i, place: 's' }; });
  const wn = s.waste.length, fan = s.draw === 3 ? Math.min(3, wn) : 1;
  s.waste.forEach((c, i) => {
    const k = i - (wn - fan); // 0..fan-1 for the fanned ones
    const x = k >= 0 ? WASTE_X - (fan - 1 - k) * FAN : WASTE_X - (fan - 1) * FAN;
    out[c] = { x, y: TOP_Y, up: true, z: 100 + i, place: 'w' };
  });
  s.found.forEach((f, i) => f.forEach((c, j) => { out[c] = { x: FOUND_X(i), y: TOP_Y, up: true, z: 200 + j, place: 'f' + i }; }));
  s.tab.forEach((col, i) => {
    const { dd, du } = colOffsets(col);
    let y = tabY();
    col.forEach((x, j) => { out[x.c] = { x: colX(i), y, up: x.up, z: 300 + i * 30 + j, place: 't' + i }; y += x.up ? du : dd; });
  });
  return out;
}
function spriteFor(c) { return S.sprites[c]; }
function makeSprites() {
  S.sprites = [];
  for (let c = 0; c < 52; c++) S.sprites.push({ c, x: STOCK_X, y: TOP_Y, f: 0, z: 0, place: 's', fly: null, flip: null, rot: 0, paint: 1, shake: 0, lift: 0 });
}
// Moves sprites towards the layout. `opts.delay(c)` staggers flights.
export function relayout(opts) {
  if (!S.g) return;
  const L = layout(S.g.s);
  for (let c = 0; c < 52; c++) {
    const sp = S.sprites[c], t = L[c];
    sp.z = t.z;
    if (S.drag && S.drag.cards.includes(c)) { sp.place = t.place; continue; }
    const delay = opts && opts.delay ? opts.delay(c) : 0;
    const moved = Math.abs((sp.fly ? sp.fly.x1 : sp.x) - t.x) > 0.5 || Math.abs((sp.fly ? sp.fly.y1 : sp.y) - t.y) > 0.5;
    if (sp.place !== t.place || moved) {
      const dist = Math.hypot(t.x - sp.x, t.y - sp.y), far = sp.place !== t.place;
      sp.fly = { x0: sp.x, y0: sp.y, x1: t.x, y1: t.y, t: 0, dur: far ? 0.17 + Math.min(0.2, dist / 2400) : 0.13, delay, lift: far ? Math.min(28, dist * 0.09) : 0, seq: far ? ++flySeq : 0 };
      sp.place = t.place;
    }
    const want = t.up ? 1 : 0;
    if ((sp.flip ? sp.flip.f1 : sp.f) !== want) sp.flip = { f0: sp.f, f1: want, t: 0, dur: 0.2, delay: delay + (sp.fly && sp.fly.lift ? sp.fly.dur * 0.15 : 0.05) };
    if (opts && opts.snap) { sp.fly = null; sp.flip = null; sp.x = t.x; sp.y = t.y; sp.f = want; }
  }
}

// ---------- starting and saving a deal ----------
// meta = { seed, draw, par, daily }; log = moves already played (resume)
export function begin(meta, saved) {
  S.meta = { seed: meta.seed, draw: meta.draw, par: meta.par, daily: meta.daily || null };
  S.g = R.replay(meta.seed, meta.draw, saved ? saved.log : []);
  S.sec = saved ? saved.sec : 0; S.undos = saved ? saved.undos : 0; S.hints = saved ? saved.hints : 0; S.auto = saved ? saved.auto : false;
  S.started = S.g.log.length > 0; S.won = false; S.wonT = 0; S.rosette = 0; S.drag = null; S.hintMv = null; S.finishQ = null; S.flow = 0; S.bump = {};
  clearParts(); makeSprites();
  if (saved && saved.log.length) relayout({ snap: true });
  else {
    // deal: from the stock out to the columns, row by row
    const order = [], d0 = R.deal(meta.seed, meta.draw); let k = 0;
    for (let row = 0; row < 7; row++) for (let col = row; col < 7; col++) order[d0.tab[col][row].c] = k++;
    S.dealing = 1.4;
    relayout({ delay: (c) => (order[c] !== undefined ? order[c] * 0.035 : 0) });
    A.sfx.recycle();
  }
  save();
  hooks.changed();
}
export function save() {
  if (!S.g || S.won) return;
  SAVE.game = { seed: S.meta.seed, draw: S.meta.draw, par: S.meta.par, daily: S.meta.daily, log: S.g.log.slice(), sec: Math.round(S.sec * 10) / 10, undos: S.undos, hints: S.hints, auto: S.auto };
  persist();
}

// ---------- playing a move ----------
export function play(mv, opts) {
  opts = opts || {};
  const s = S.g.s;
  if (!R.isLegal(s, mv)) return false;
  const p = R.parse(mv);
  const homeBefore = s.found.map((f) => f.length);
  const info = R.play(S.g, mv);
  S.started = true; S.hintMv = null;
  if (p.k === 'D') { A.sfx.draw(info.moved.length); S.flow = Math.max(0, S.flow - 0.6); }
  else if (p.k === 'R') { A.sfx.recycle(); S.flow = Math.max(0, S.flow - 1.5); }
  else {
    S.flow = Math.min(12, S.flow + 1);
    if (p.to[0] === 'f') {
      const fi = +p.to[1], c = info.moved[0];
      A.sfx.home(R.rankOf(c));
      const x = FOUND_X(fi) + CW / 2, y = TOP_Y + CH / 2;
      setTimeout(() => { sparks(x, y, SUIT_COL[fi], 8); ring(x, y, SUIT_COL[fi], false); }, 170);
      if (s.found[fi].length === 13 && homeBefore[fi] === 12) {
        setTimeout(() => { A.sfx.suitDone(); ring(x, y, '#ffd166', true); comic(W / 2, tabY() + 40, R.SUIT_NAME[fi][0].toUpperCase() + R.SUIT_NAME[fi].slice(1) + ' home!', SUIT_COL[fi], true); }, 220);
      }
    } else A.sfx.place(p.n);
    if (info.flipped >= 0) A.sfx.flip();
    const run = S.g.stats.run;
    if (run >= 8 && run % 4 === 0 && !opts.quiet) { A.sfx.run(run); comic(W / 2, tabY() + 70, run >= 16 ? 'Unstoppable!' : run >= 12 ? 'In the zone!' : 'On a roll!', '#7a3cff', run >= 12); }
  }
  relayout();
  livePaint();
  if (R.isWon(s)) { onWin(); return true; }
  if (!opts.quiet) save();
  hooks.changed();
  return true;
}
export function undo() {
  if (!S.g || !S.g.log.length || S.won || S.finishQ) return;
  S.g = R.undo(S.g); S.undos++; S.hintMv = null; S.flow = Math.max(0, S.flow - 2);
  A.sfx.undo(); relayout(); save(); hooks.changed();
}

// ---------- painting ----------
function ctxFor(win, tot) { return { st: S.g.stats, win: win || {}, tot: tot || SAVE }; }
export function paintCards(cards, live) {
  if (!cards.length) return;
  for (const c of cards) { SAVE.painted[c] = true; if (!SAVE.unseen.includes(c)) SAVE.unseen.push(c); }
  persist();
  if (live) {
    A.sfx.paint();
    for (const c of cards) {
      const sp = S.sprites[c];
      if (sp && sp.f > 0.5) { sp.paint = 0; spatter(sp.x + CW / 2, sp.y + CH / 2, SUIT_COL[R.suitOf(c)], 22); }
    }
  }
  hooks.painted(cards, live);
}
function livePaint() { paintCards(check('live', SAVE.painted, ctxFor()), true); }

// ---------- taps and drags ----------
function rectHit(x, y, rx, ry, w, h) { return x >= rx && x <= rx + (w || CW) && y >= ry && y <= ry + (h || CH); }
// what's under a point: { stock } or { from, n } or null
export function hitTest(x, y) {
  const s = S.g.s, L = layout(s);
  if (rectHit(x, y, STOCK_X - 3, TOP_Y - 4, CW + 6, CH + 8)) return { stock: true };
  if (s.waste.length) { const c = s.waste[s.waste.length - 1], t = L[c]; if (rectHit(x, y, t.x - 2, t.y - 4, CW + 4, CH + 8)) return { from: 'w', n: 1 }; }
  for (let i = 0; i < 4; i++) { const f = s.found[i]; if (f.length && rectHit(x, y, FOUND_X(i), TOP_Y, CW, CH)) return { from: 'f' + i, n: 1 }; }
  for (let i = 0; i < 7; i++) {
    const col = s.tab[i];
    for (let j = col.length - 1; j >= 0; j--) {
      const t = L[col[j].c], last = j === col.length - 1;
      if (rectHit(x, y, t.x - 2, t.y - 2, CW + 4, (last ? CH + 10 : CH) + 2)) {
        if (!col[j].up) return null;
        const n = col.length - j;
        return n <= R.runLen(col) ? { from: 't' + i, n } : { bad: 't' + i, j };
      }
    }
  }
  return null;
}
export function pointerDown(x, y) {
  if (!S.g || S.won || S.finishQ || S.dealing > 0.3) return;
  const h = hitTest(x, y);
  if (!h) return;
  if (h.stock) {
    const mv = S.g.s.stock.length ? 'D' : S.g.s.waste.length ? 'R' : null;
    if (mv) play(mv); else A.sfx.nope();
    return;
  }
  if (h.bad) { shake(h.bad); A.sfx.nope(); return; }
  const src = h.from === 'w' ? S.g.s.waste : h.from[0] === 'f' ? S.g.s.found[+h.from[1]] : S.g.s.tab[+h.from[1]];
  const cards = h.from[0] === 't' ? src.slice(src.length - h.n).map((q) => q.c) : [src[src.length - 1]];
  const sp = S.sprites[cards[0]];
  S.drag = { from: h.from, n: h.n, cards, ox: x - sp.x, oy: y - sp.y, sx: x, sy: y, x, y, moved: false, t0: performance.now() };
  A.sfx.pick();
}
export function pointerMove(x, y) {
  const d = S.drag; if (!d) return;
  d.x = x; d.y = y;
  if (!d.moved && Math.hypot(x - d.sx, y - d.sy) > 7) d.moved = true;
  if (d.moved) d.cards.forEach((c, i) => { const sp = S.sprites[c]; sp.fly = null; sp.x = x - d.ox; sp.y = y - d.oy + i * D_UP; });
}
export function pointerUp(x, y) {
  const d = S.drag; if (!d) return;
  S.drag = null;
  if (!d.moved) { tapMove(d.from, d.n); return; }
  const mv = dropMove(d, x - d.ox, y - d.oy);
  if (mv) play(mv); else { if (Math.hypot(x - d.sx, y - d.sy) > 30) A.sfx.nope(); relayout(); }
}
export function pointerCancel() { if (S.drag) { S.drag = null; relayout(); } }
function tapMove(from, n) {
  const mv = R.bestMoveFor(S.g.s, from, n);
  if (mv) { play(mv); seen('tap'); }
  else { shake(from); A.sfx.nope(); relayout(); }
}
// the legal place the dragged card overlaps most
function dropMove(d, x, y) {
  const s = S.g.s, L = layout(s);
  let best = null, bestA = 0;
  const overlap = (rx, ry, w, h) => Math.max(0, Math.min(x + CW, rx + w) - Math.max(x, rx)) * Math.max(0, Math.min(y + CH, ry + h) - Math.max(y, ry));
  const tryTo = (to, rx, ry, w, h) => {
    const mv = `${d.from}>${to}:${d.n}`;
    if (!R.isLegal(s, mv)) return;
    const a = overlap(rx, ry, w, h);
    if (a > bestA) { bestA = a; best = mv; }
  };
  for (let i = 0; i < 4; i++) tryTo('f' + i, FOUND_X(i), TOP_Y, CW, CH);
  for (let i = 0; i < 7; i++) {
    const col = s.tab[i];
    if (!col.length) tryTo('t' + i, colX(i), tabY(), CW, CH);
    else { const t = L[col[col.length - 1].c]; tryTo('t' + i, t.x, t.y, CW, CH + 30); }
  }
  return bestA > 120 ? best : null;
}
function shake(place) { S.bump = { place, t: 0.35 }; }

// ---------- hint and finish ----------
export function hint() {
  if (!S.g || S.won || S.finishQ) return;
  S.hints++;
  const r = solve(S.g.s, { limit: 60000 });
  if (r.ok && r.line.length) {
    S.hintMv = r.line[0]; S.hintT = 2.6; A.sfx.hint();
    const p = R.parse(S.hintMv);
    hooks.hint(p.k === 'D' ? 'Draw from the stock.' : p.k === 'R' ? 'Turn the stock over.' : p.to[0] === 'f' ? 'This one can go home.' : 'Try this move.');
  } else {
    A.sfx.nope();
    hooks.hint(r.sure ? 'No way through from here. Undo a few moves and try another line.' : 'Nothing sure from here. Try undoing a few moves.');
  }
  save(); hooks.changed();
}
// Finish is offered once every card is face up; it plays a winning line.
export function canFinish() { return !!(S.g && !S.won && !S.finishQ && R.canAutoFinish(S.g.s)); }
export function finish() {
  if (!canFinish()) return;
  const r = solve(S.g.s, { limit: 200000 });
  const line = r.ok ? r.line : [];
  if (!line.length) { hooks.hint('Not quite: move a card or two first.'); return; }
  S.auto = true; S.finishQ = line; S.finishT = 0.15;
  hooks.changed();
}

// ---------- winning ----------
function onWin() {
  S.won = true; S.wonT = 0; S.finishQ = null; S.hintMv = null;
  SAVE.game = null;
  const win = { draw: S.meta.draw, daily: !!S.meta.daily, par: S.meta.par, moves: S.g.stats.moves, sec: S.sec, undos: S.undos, hints: S.hints, auto: S.auto };
  hooks.won(win);
  hooks.changed();
  A.sfx.win();
  if (!V.reduced) slips(W, ['#ffd166', '#ff8fa3', '#7ae582', '#8ec5ff', '#fff7e8']);
}
// feats at a win (ui.js updates the totals first)
export function winPaint(win) { const got = check('win', SAVE.painted, ctxFor(win, SAVE)); paintCards(got, false); return got; }

// ---------- the frame ----------
export function update(dt) {
  S.t += dt;
  if (S.g && !S.won && S.started && !S.finishQ) S.sec += dt;
  if (S.dealing > 0) S.dealing -= dt;
  if (S.hintT > 0) { S.hintT -= dt; if (S.hintT <= 0) S.hintMv = null; }
  if (S.bump.t > 0) S.bump.t -= dt;
  if (S.finishQ) {
    S.finishT -= dt;
    if (S.finishT <= 0) { const mv = S.finishQ.shift(); if (mv) play(mv, { quiet: true }); S.finishT = R.parse(mv || 'D').k === 'M' ? 0.085 : 0.05; if (S.finishQ && !S.finishQ.length) S.finishQ = null; }
  }
  if (S.won) S.wonT += dt;
  if (S.g && !S.won && S.sec - S.lastSave > 5) { S.lastSave = S.sec; save(); }
  for (const sp of S.sprites) {
    if (sp.fly) {
      const F = sp.fly; F.t += dt;
      const p = clamp((F.t - F.delay) / F.dur, 0, 1), e = 1 - Math.pow(1 - p, 3);
      sp.x = lerp(F.x0, F.x1, e); sp.y = lerp(F.y0, F.y1, e) - F.lift * Math.sin(Math.PI * p); sp.lift = F.lift ? Math.sin(Math.PI * p) : 0;
      if (p >= 1) { sp.fly = null; sp.lift = 0; }
    }
    if (sp.flip) {
      const F = sp.flip; F.t += dt;
      const p = clamp((F.t - F.delay) / F.dur, 0, 1);
      sp.f = lerp(F.f0, F.f1, p);
      if (p >= 1) sp.flip = null;
    }
    if (sp.paint < 1) sp.paint = Math.min(1, sp.paint + dt * 1.6);
  }
  if (S.won) rosette(dt);
  updateParts(dt);
}
// After a win the deck gathers into a turning wheel, painted faces out.
function rosette(dt) {
  if (S.wonT < 0.6) return;
  S.rosette += dt * (V.reduced ? 0.05 : 0.18);
  const cx = W / 2 - CW / 2, cy = V.H * 0.4 - CH / 2, r = 118;
  for (let i = 0; i < 52; i++) {
    const sp = S.sprites[i], a = (i / 52) * Math.PI * 2 + S.rosette, k = clamp((S.wonT - 0.6 - (i % 13) * 0.03) / 0.7, 0, 1), e = 1 - Math.pow(1 - k, 3);
    if (!sp.rx0) { sp.rx0 = sp.x; sp.ry0 = sp.y; }
    sp.x = lerp(sp.rx0, cx + Math.cos(a) * r, e); sp.y = lerp(sp.ry0, cy + Math.sin(a) * r, e); sp.rot = e * (a + Math.PI / 2); sp.f = 1; sp.fly = null;
  }
}

// ---------- drawing ----------
export function drawTable(id) { V.ctx.drawImage(tableImage(id, W, V.H, pxCache), 0, 0, W, V.H); }
function slot(x, y, look, suit, recycle) {
  const c = V.ctx;
  rr(c, x + 1, y + 1, CW - 2, CH - 2, CR); c.setLineDash([4, 3]); c.lineWidth = 1.5; c.strokeStyle = look.slot; c.stroke(); c.setLineDash([]);
  c.fillStyle = 'rgba(0,0,0,.12)'; c.fill();
  if (suit !== undefined) { suitPath(c, suit, x + CW / 2, y + CH / 2, 18); c.fillStyle = look.slot; c.fill(); }
  if (recycle) { c.beginPath(); c.arc(x + CW / 2, y + CH / 2, 10, 0.3, Math.PI * 1.8); c.lineWidth = 3; c.strokeStyle = look.slot; c.stroke(); c.beginPath(); c.moveTo(x + CW / 2 + 12, y + CH / 2 - 9); c.lineTo(x + CW / 2 + 9, y + CH / 2 - 2); c.lineTo(x + CW / 2 + 3, y + CH / 2 - 7); c.fillStyle = look.slot; c.fill(); }
}
function drawSprite(sp, px) {
  const c = V.ctx;
  const bumping = S.bump.t > 0 && sp.place === S.bump.place && !V.reduced;
  const dx = bumping ? Math.sin(S.bump.t * 60) * 4 * S.bump.t : 0;
  const dragged = S.drag && S.drag.moved && S.drag.cards.includes(sp.c);
  const lift = dragged ? 1 : sp.lift;
  const sc = 1 + lift * 0.06, fx = Math.abs(Math.cos(Math.PI * sp.f));
  const face = sp.f >= 0.5;
  c.save();
  c.translate(sp.x + CW / 2 + dx, sp.y + CH / 2);
  if (sp.rot) c.rotate(sp.rot);
  c.scale(sc * Math.max(0.02, fx), sc);
  // shadow
  rr(c, -CW / 2 + 1 + lift * 3, -CH / 2 + 2 + lift * 5, CW, CH, CR); c.fillStyle = `rgba(20,8,20,${0.28 + lift * 0.12})`; c.fill();
  if (!face) c.drawImage(backImage(SAVE.back, px), -CW / 2, -CH / 2, CW, CH);
  else {
    const painted = SAVE.painted[sp.c];
    if (painted && sp.paint < 1) {
      c.drawImage(faceImage(sp.c, false, px), -CW / 2, -CH / 2, CW, CH);
      c.globalAlpha = sp.paint; c.drawImage(faceImage(sp.c, true, px), -CW / 2, -CH / 2, CW, CH); c.globalAlpha = 1;
    } else c.drawImage(faceImage(sp.c, painted, px), -CW / 2, -CH / 2, CW, CH);
  }
  c.restore();
}
function hintGlow(x, y, h) {
  const c = V.ctx, a = 0.55 + 0.45 * Math.sin(S.t * 9);
  rr(c, x - 2.5, y - 2.5, CW + 5, (h || CH) + 5, CR + 2); c.lineWidth = 3.5; c.strokeStyle = `rgba(255,209,102,${a})`; c.stroke();
}
export function draw(px) {
  const c = V.ctx, s = S.g && S.g.s, look = TABLE_LOOK[SAVE.table] || TABLE_LOOK.studio;
  drawTable(SAVE.table);
  if (!s) return;
  if (!S.won) {
    for (let i = 0; i < 4; i++) slot(FOUND_X(i), TOP_Y, look, i);
    slot(STOCK_X, TOP_Y, look, undefined, s.stock.length === 0 && s.waste.length > 0);
    for (let i = 0; i < 7; i++) slot(colX(i), tabY(), look);
  }
  const list = S.sprites.slice().sort((a, b) => zOf(a) - zOf(b));
  for (const sp of list) drawSprite(sp, px);
  if (!S.won) {
    // the stock's count
    if (s.stock.length) label(String(s.stock.length), STOCK_X + CW - 6, TOP_Y + CH - 6, 11, '#fff7e8');
    if (S.hintMv) drawHint(s);
  }
  drawParts();
  drawHud();
}
function zOf(sp) {
  if (S.drag && S.drag.moved && S.drag.cards.includes(sp.c)) return 9000 + S.drag.cards.indexOf(sp.c);
  if (S.won) return sp.c;
  if (sp.fly && sp.fly.seq) return 5000 + sp.fly.seq;
  return sp.z;
}
function drawHint(s) {
  const p = R.parse(S.hintMv), L = layout(s);
  if (p.k !== 'M') { hintGlow(STOCK_X, TOP_Y); return; }
  const src = p.from === 'w' ? s.waste : p.from[0] === 'f' ? s.found[+p.from[1]] : s.tab[+p.from[1]];
  const first = src[src.length - p.n], c0 = typeof first === 'number' ? first : first.c, t0 = L[c0];
  const lastC = src[src.length - 1], tl = L[typeof lastC === 'number' ? lastC : lastC.c];
  hintGlow(t0.x, t0.y, tl.y - t0.y + CH);
  if (p.to[0] === 'f') hintGlow(FOUND_X(+p.to[1]), TOP_Y);
  else { const col = s.tab[+p.to[1]]; const t = col.length ? L[col[col.length - 1].c] : { x: colX(+p.to[1]), y: tabY() }; hintGlow(t.x, t.y); }
}
const fmtT = (sec) => { sec = Math.floor(sec); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
export { fmtT };
function drawHud() {
  const c = V.ctx;
  const g = c.createLinearGradient(0, 0, 0, HUD_H); g.addColorStop(0, 'rgba(20,8,20,.55)'); g.addColorStop(1, 'rgba(20,8,20,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, HUD_H + 6);
  if (!S.g) return;
  const st = S.g.stats;
  c.font = "800 9px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.textAlign = 'left'; c.fillStyle = 'rgba(255,247,232,.75)';
  c.fillText('MOVES', 10, 13); c.fillText('TIME', 92, 13);
  label(String(st.moves), 10 + c.measureText('MOVES').width / 2 + 4, 28, 16, st.moves <= S.meta.par ? '#fff7e8' : '#ffb3a7');
  c.textAlign = 'left'; c.font = "800 10px system-ui, sans-serif"; c.fillStyle = 'rgba(255,247,232,.8)';
  c.fillText(`par ${S.meta.par}`, 46, 31);
  label(fmtT(S.sec), 105, 28, 16, '#fff7e8');
  // the mode tag and the run
  c.font = "900 9px system-ui, sans-serif"; c.textAlign = 'left'; c.fillStyle = 'rgba(255,247,232,.75)';
  c.fillText(S.meta.daily ? 'DEAL OF THE DAY' : `DRAW ${S.meta.draw}`, 142, 13);
  const run = st.run;
  if (run >= 3 && !S.won) {
    const pu = A.pulse(), x = 142, y = 20, w = 60;
    rr(c, x, y, w, 17, 8.5); c.fillStyle = run >= 8 ? '#ffd166' : '#fff7e8'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    c.save(); c.translate(x + w / 2, y + 8.5); c.scale(1 + pu * 0.05, 1 + pu * 0.05);
    c.font = "900 11px system-ui, sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; c.fillText(`RUN ${run}`, 0, 1); c.restore();
  }
}
// music layers follow the flow of moves without touching the stock
export function musicLevel() { return S.flow >= 9 ? 3 : S.flow >= 5 ? 2 : S.flow >= 1.5 ? 1 : 0; }
export function seen(k) { if (!SAVE.hintsSeen[k]) { SAVE.hintsSeen[k] = true; persist(); } }
export { tabY, TOP_Y, glow };

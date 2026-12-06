// Runs a window or a Rush: turns the rules' steps into animation, sound,
// light flying up into the window and hints, and draws the hall, the
// window, the bench and the HUD.
import { V, OUT, hexA, mix, roundRect, label, glow, clamp } from './gfx.js';
import { W, N, CELL, SHARDS, HALLS, WINDOWS, RUSH, HINT_IDLE, HINTS, BOOSTERS } from './data.js';
import * as R from './rules.js';
import * as A from './audio.js';
import * as F from './fx.js';
import { shardSprite, slagSprite, frostSprite, drawSprite, drawPrism, drawWindow, windowSize, paneCentre } from './art.js';
import { hallBackdrop, drawShafts, drawDust } from './scenery.js';
import { SAVE, persist } from './save.js';

export const S = {
  mode: null, k: 0, L: null, board: null, gems: new Map(), acts: [], act: null,
  sel: null, drag: null, arm: null, idle: 0, hint: null, shake: 0, flash: 0, time: 0,
  panes: [], per: 1, hall: HALLS[0], over: false, rush: null, rwin: null, banner: null,
  heat: 0, ended: false,
  onEnd: null, onHint: null, onToast: null, onArm: null,
};

// ---------- layout ----------
export const TRAY = 74;
export const geo = { BX: (W - N * CELL) / 2, BY: 300, ps: 18, wx: 0, wy: 0, ww: 0, wh: 0 };
export function layout() {
  geo.BY = Math.round(V.H - TRAY - N * CELL - 4);
  const top = 46, zone = geo.BY - 14 - top;
  geo.ps = Math.max(11, Math.min(21, Math.floor((zone - 22) / 9)));
  const ws = windowSize(geo.ps); geo.ww = ws.w; geo.wh = ws.h;
  geo.wx = Math.round(W / 2 - ws.w / 2); geo.wy = Math.round(top + (zone - ws.h) / 2);
}
const cellXY = (i) => { const [r, c] = R.rc(i); return { x: geo.BX + c * CELL + CELL / 2, y: geo.BY + r * CELL + CELL / 2 }; };
export function cellAt(x, y) {
  const c = Math.floor((x - geo.BX) / CELL), r = Math.floor((y - geo.BY) / CELL);
  return r < 0 || r >= N || c < 0 || c >= N ? -1 : R.at(r, c);
}
const busy = () => !!S.act || S.acts.length > 0;
export const canPlay = () => !!S.mode && !busy() && !S.over && (S.mode === 'win' ? S.L.state === 'play' : S.rush.time > 0);

// ---------- setting up ----------
function viewOf(g, i) { const p = cellXY(i); return { id: g.id, c: g.c, sp: g.sp, frost: g.frost, idx: i, x: p.x, y: p.y, vy: 0, sq: 0, pop: -1, glow: 0 }; }
function syncAll() { S.gems.clear(); S.board.cells.forEach((g, i) => { if (g) S.gems.set(g.id, viewOf(g, i)); }); }
function reset() {
  S.acts.length = 0; S.act = null; S.sel = null; S.drag = null; S.arm = null; S.idle = 0; S.hint = null;
  S.shake = 0; S.flash = 0; S.over = false; S.banner = null; S.heat = 0; S.ended = false;
  F.clearParts(); layout();
}
// the shards drop in from above at the start
function dropIn() {
  for (const v of S.gems.values()) { const [r, c] = R.rc(v.idx); v.y -= N * CELL + 60 + (N - r) * 10 + c * 7; }
  S.acts.push({ kind: 'fall' });
}
function panesOf(win, per) { return win.panes.map((p) => ({ r: p.r, c: p.c, color: p.color, fill: p.color < 0 ? per : 0, flash: 0 })); }

export function startWindow(k) {
  const spec = WINDOWS[k];
  S.mode = 'win'; S.k = k; S.hall = HALLS[spec.hall]; S.per = spec.per || 1;
  S.L = R.newLevel(spec, (Math.random() * 1e9) | 0); S.board = S.L.board;
  reset();
  S.panes = panesOf(S.L.win, S.per);
  syncAll(); dropIn();
  A.startSong(S.hall.song, 'game', musicLevel);
  // a lesson the first time something new shows up
  const lessons = [];
  if (spec.teach) lessons.push(spec.teach);
  if (spec.bench.some((r) => /[fF]/.test(r))) lessons.push('frost');
  if (spec.bench.some((r) => /s/.test(r))) lessons.push('slag');
  const fresh = lessons.find((h) => !SAVE.hintsSeen[h]);
  if (fresh) setTimeout(() => teach(fresh), 900);
}
export function startRush() {
  S.mode = 'rush'; S.hall = HALLS[SAVE.rushPlays % HALLS.length]; S.per = 1;
  S.board = R.newBoard({ seed: (Math.random() * 1e9) | 0, colors: RUSH.colors });
  S.L = null;
  reset();
  S.rush = { time: RUSH.time, score: 0, mult: 1, last: -99, t: 0, windows: 0, best: SAVE.rushBest, beaten: false, swapPic: false, tick: 0 };
  newRushWindow();
  syncAll(); dropIn();
  A.startSong('rush', 'game', musicLevel);
  if (!SAVE.hintsSeen.rush) setTimeout(() => teach('rush'), 700);
}
function newRushWindow() {
  const ids = RUSH.pics, id = ids[(S.rush.windows + Math.floor(Math.random() * ids.length)) % ids.length];
  S.rwin = R.newWindow(WINDOWS.find((w) => w.id === id).pic, 1);
  S.panes = panesOf(S.rwin, 1);
  S.rush.pic = id; S.rush.swapPic = false;
}
function teach(id) {
  if (SAVE.hintsSeen[id] || !S.mode) return;
  SAVE.hintsSeen[id] = true; persist();
  if (S.onHint) S.onHint(HINTS[id]);
}
export function playSong() { A.startSong(S.mode === 'rush' ? 'rush' : S.hall.song, 'game', musicLevel); }
function musicLevel() {
  if (S.mode === 'rush') return clamp(S.rush.mult - 1, 0, 3);
  if (!S.L) return 0;
  const f = 1 - S.L.win.left / S.L.win.total;
  return Math.min(3, (f > 0.12 ? 1 : 0) + (f > 0.45 ? 1 : 0) + (f > 0.75 ? 1 : 0) + (S.heat > 0 ? 1 : 0));
}

// ---------- moves ----------
function idAt(i) { const g = S.board.cells[i]; return g ? g.id : 0; }
function litMap(out) {
  const m = new Map();
  if (S.mode === 'win') { for (const e of out.lit) if (e.pane >= 0) m.set(e.id, e); }
  else for (const s of out.steps) for (const g of s.cleared) if (g.c >= 0) { const f = R.feed(S.rwin, g.c); if (f.pane >= 0) m.set(g.id, { pane: f.pane, lit: f.lit, c: g.c }); }
  return m;
}
function queueOut(out, lit) {
  out.steps.forEach((s, k) => S.acts.push({ kind: 'step', s, k, n: out.steps.length, lit }));
  if (out.shuffle) S.acts.push({ kind: 'shuffle', snap: out.shuffle });
  S.acts.push({ kind: 'call', fn: afterMove });
}
export function tryMove(i, j) {
  if (!canPlay() || i < 0 || j < 0) return;
  S.idle = 0; S.hint = null;
  const a = idAt(i), b = idAt(j);
  const out = S.mode === 'win' ? R.levelMove(S.L, i, j) : R.play(S.board, i, j);
  if (!out.ok) {
    if (out.why === 'nomatch') { S.acts.push({ kind: 'swap', ids: [a, b], from: [i, j], back: true }); A.sfx.nope(); }
    else if (out.why === 'stuck') { A.sfx.no(); const v = S.gems.get(a) || S.gems.get(b); if (v) v.sq = -1; if (S.onToast) S.onToast(S.board.cells[i] && S.board.cells[i].c < 0 || S.board.cells[j] && S.board.cells[j].c < 0 ? 'Slag is too heavy to move.' : 'Frozen shards can\'t move: match beside them.'); }
    return;
  }
  A.sfx.swap();
  S.acts.push({ kind: 'swap', ids: [a, b], from: [i, j] });
  if (S.mode === 'rush') rushScore(out);
  queueOut(out, litMap(out));
}
// boosters, paid in glints
export function arm(kind) {
  if (S.mode !== 'win' || !canPlay()) return;
  const bo = BOOSTERS.find((x) => x.id === kind);
  if (S.arm === kind) S.arm = null;
  else if (SAVE.glints < bo.cost) { A.sfx.no(); if (S.onToast) S.onToast(`${bo.name} costs ${bo.cost} glints.`); return; }
  else { S.arm = kind; A.sfx.ui(); if (S.onToast) S.onToast(kind === 'chisel' ? 'Tap a shard to break it.' : kind === 'sunbeam' ? 'Tap a row to clear it.' : 'Swipe any two shards to swap them.'); }
  S.sel = null;
  if (S.onArm) S.onArm(S.arm);
}
function useBooster(kind, a, b) {
  const bo = BOOSTERS.find((x) => x.id === kind);
  const ids = b != null ? [idAt(a), idAt(b)] : null;
  const out = R.levelBooster(S.L, kind, a, b);
  if (!out.ok) { A.sfx.no(); return; }
  SAVE.glints -= bo.cost; persist();
  S.arm = null; if (S.onArm) S.onArm(null);
  if (kind === 'tongs') { A.sfx.swap(); S.acts.push({ kind: 'swap', ids, from: [a, b] }); }
  if (kind === 'chisel') A.sfx.chisel();
  if (kind === 'sunbeam') A.sfx.sun();
  queueOut(out, litMap(out));
}
export function extraMoves(n) { if (!S.L) return; S.L.moves += n; S.L.state = 'play'; S.over = false; S.ended = false; }

function rushScore(out) {
  const ru = S.rush;
  if (ru.t - ru.last <= RUSH.multWindow) { if (ru.mult < RUSH.multMax) { ru.mult++; A.sfx.mult(ru.mult); } }
  ru.last = ru.t;
  const pts = R.rushScore(out.steps, ru.mult), dt = R.rushTime(out.steps);
  ru.score += pts;
  if (dt > 0) { ru.time = Math.min(RUSH.timeCap, ru.time + dt); ru.gain = { v: dt, t: 0 }; A.sfx.time(); }
  if (ru.score > ru.best && ru.best > 0 && !ru.beaten) { ru.beaten = true; A.sfx.best(); if (S.onToast) S.onToast('New best!'); }
  out.pts = pts;
}

function afterMove() {
  if (S.mode === 'win') {
    if (S.L.state === 'won') finale();
    else if (S.L.state === 'lost') { S.over = true; S.acts.push({ kind: 'motes' }, { kind: 'call', fn: () => end({ won: false }) }); }
  }
}
function finale() {
  S.over = true;
  const left = S.L.moves, radiant = R.isRadiant(S.L);
  S.acts.push({ kind: 'motes' });
  S.acts.push({ kind: 'call', fn: () => { S.banner = { text: radiant ? 'RADIANT!' : 'WINDOW LIT!', sub: S.L.spec.name, t: 0, dur: 1.6 }; A.sfx.win(); if (radiant) A.sfx.radiant(); F.confetti(W); S.flash = 0.6; } });
  S.acts.push({ kind: 'wait', dur: 1.1 });
  if (left > 0) {
    // every move left goes off as a Beam
    const sb = R.sunburst(S.board, left);
    S.acts.push({ kind: 'turn', list: sb.turn });
    sb.steps.forEach((s, k) => S.acts.push({ kind: 'step', s, k, n: sb.steps.length, lit: new Map() }));
    S.acts.push({ kind: 'wait', dur: 0.4 });
  }
  S.acts.push({ kind: 'call', fn: () => end({ won: true, radiant, left }) });
}
function end(sum) {
  if (S.ended) return;
  S.ended = true;
  if (S.onEnd) S.onEnd(sum);
}

// ---------- input ----------
export function pointerDown(x, y) {
  S.idle = 0; S.hint = null;
  if (!canPlay()) return;
  const i = cellAt(x, y);
  if (i < 0) { S.sel = null; return; }
  if (S.arm === 'chisel') { useBooster('chisel', i); return; }
  if (S.arm === 'sunbeam') { useBooster('sunbeam', R.rc(i)[0]); return; }
  S.drag = { i, x, y, moved: false };
}
export function pointerMove(x, y) {
  const d = S.drag;
  if (!d || d.moved) return;
  const dx = x - d.x, dy = y - d.y;
  if (Math.hypot(dx, dy) < 13) return;
  d.moved = true;
  const [r, c] = R.rc(d.i);
  const [rr, cc] = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
  if (rr < 0 || rr >= N || cc < 0 || cc >= N) return;
  S.sel = null;
  swapOrTongs(d.i, R.at(rr, cc));
}
export function pointerUp() {
  const d = S.drag; S.drag = null;
  if (!d || d.moved || !canPlay()) return;
  if (S.sel == null) { S.sel = d.i; A.sfx.pick(); }
  else if (S.sel === d.i) S.sel = null;
  else if (R.adjacent(S.sel, d.i)) { const s = S.sel; S.sel = null; swapOrTongs(s, d.i); }
  else { S.sel = d.i; A.sfx.pick(); }
}
function swapOrTongs(i, j) { if (S.arm === 'tongs') useBooster('tongs', i, j); else tryMove(i, j); }
export function keyMove(dir) {
  // keyboard: arrows move the cursor, Enter picks, an arrow with a pick swaps
  if (!canPlay()) return;
  S.idle = 0; S.hint = null;
  if (S.cursor == null) S.cursor = R.at(N - 1, Math.floor(N / 2));
  const [r, c] = R.rc(S.cursor), dr = dir === 'u' ? -1 : dir === 'd' ? 1 : 0, dc = dir === 'l' ? -1 : dir === 'r' ? 1 : 0;
  const rr = clamp(r + dr, 0, N - 1), cc = clamp(c + dc, 0, N - 1), j = R.at(rr, cc);
  if (S.sel != null && j !== S.sel) { const s = S.sel; S.sel = null; S.cursor = j; swapOrTongs(s, j); return; }
  S.cursor = j;
}
export function keyPick() {
  if (!canPlay() || S.cursor == null) return;
  if (S.arm === 'chisel') { useBooster('chisel', S.cursor); return; }
  if (S.arm === 'sunbeam') { useBooster('sunbeam', R.rc(S.cursor)[0]); return; }
  S.sel = S.sel === S.cursor ? null : S.cursor; A.sfx.pick();
}

// ---------- the acts: each move plays out as a queue of these ----------
const POP = 0.2, SWAP = 0.12;
function startAct(a) {
  a.t = 0;
  if (a.kind === 'step') stepFx(a);
  if (a.kind === 'shuffle') {
    A.sfx.shuffle(); if (S.onToast) S.onToast(HINTS.shuffle);
    a.from = new Map(); for (const v of S.gems.values()) a.from.set(v.id, { x: v.x, y: v.y });
    a.snap.forEach((id, i) => { const v = S.gems.get(id); if (v) v.idx = i; });
  }
  if (a.kind === 'turn') a.done = 0;
}
function runAct(a, dt) {
  a.t += dt;
  if (a.kind === 'call') { a.fn(); return true; }
  if (a.kind === 'wait') return a.t >= a.dur;
  if (a.kind === 'motes') return F.motes.length === 0 || a.t > 2.5;
  if (a.kind === 'fall') return fall(dt);
  if (a.kind === 'swap') {
    const [i, j] = a.from, pi = cellXY(i), pj = cellXY(j);
    let p = Math.min(1, a.t / SWAP);
    if (a.back) p = a.t < SWAP ? p : Math.max(0, 1 - (a.t - SWAP) / SWAP);
    const e = p * p * (3 - 2 * p);
    const va = S.gems.get(a.ids[0]), vb = S.gems.get(a.ids[1]);
    if (va) { va.x = pi.x + (pj.x - pi.x) * e; va.y = pi.y + (pj.y - pi.y) * e; }
    if (vb) { vb.x = pj.x + (pi.x - pj.x) * e; vb.y = pj.y + (pi.y - pj.y) * e; }
    const done = a.back ? a.t >= SWAP * 2 : a.t >= SWAP;
    if (done && !a.back) { if (va) va.idx = j; if (vb) vb.idx = i; }
    return done;
  }
  if (a.kind === 'step') {
    if (a.phase === 'pop') {
      for (const id of a.popping) { const v = S.gems.get(id); if (v) v.pop = a.t; }
      if (a.t < POP) return false;
      endPop(a); a.phase = 'fall'; return false;
    }
    return fall(dt);
  }
  if (a.kind === 'shuffle') {
    const p = Math.min(1, a.t / 0.55), e = p * p * (3 - 2 * p);
    for (const v of S.gems.values()) {
      const f = a.from.get(v.id), to = cellXY(v.idx); if (!f) continue;
      v.x = f.x + (to.x - f.x) * e; v.y = f.y + (to.y - f.y) * e - Math.sin(p * Math.PI) * 30;
    }
    return p >= 1;
  }
  if (a.kind === 'turn') {
    const want = Math.min(a.list.length, Math.floor(a.t / 0.07) + 1);
    while (a.done < want) {
      const tr = a.list[a.done++], v = S.gems.get(tr.id);
      if (v) { v.sp = tr.sp; v.glow = 1; F.ring(v.x, v.y, '#fff3b0'); F.sparks(v.x, v.y, '#fff3b0', 6); }
      A.sfx.burst();
    }
    return a.done >= a.list.length && a.t > a.list.length * 0.07 + 0.25;
  }
  return true;
}
// gems fall to their cells; true once everything has landed
function fall(dt) {
  let moving = false;
  for (const v of S.gems.values()) {
    const p = cellXY(v.idx);
    v.x = p.x;
    if (v.y < p.y - 0.5) {
      v.vy += 2900 * dt; v.y += v.vy * dt; moving = true;
      if (v.y >= p.y) { v.y = p.y; v.vy = 0; v.sq = 1; }
    } else { v.y = p.y; v.vy = 0; }
  }
  return !moving;
}
const BEAM_SFX = { h: 'beam', v: 'beam', cross: 'beam', wide: 'nova', nova: 'nova', big: 'nova', prism: 'prism', all: 'all' };
function stepFx(a) {
  const s = a.s;
  a.phase = 'pop'; a.popping = s.cleared.map((g) => g.id);
  let sx = 0, sy = 0, n = 0, colored = 0;
  for (const g of s.cleared) {
    const v = S.gems.get(g.id); if (!v) continue;
    sx += v.x; sy += v.y; n++;
    if (g.c < 0) { F.chips(v.x, v.y, '#6d5a6e', 7); F.sparks(v.x, v.y, '#ff8a3d', 6); A.sfx.crumble(); continue; }
    colored++;
    const col = SHARDS[g.c];
    F.chips(v.x, v.y, col.base, 4); F.sparks(v.x, v.y, col.light, 4);
    const e = a.lit.get(g.id);
    if (e) {
      const pc = paneCentre(geo.wx, geo.wy, geo.ps, S.panes[e.pane]);
      const pane = S.panes[e.pane];
      F.mote(v.x, v.y, pc.x, pc.y, col.pane, Math.random() * 0.12, () => { pane.fill = Math.min(S.per, pane.fill + 1); pane.flash = 1; A.sfx.pane(pane.fill >= S.per); if (pane.fill >= S.per && !V.reduced) F.twinkle(pc.x, pc.y, '#ffffff'); });
    }
  }
  for (const m of s.melted) { const v = S.gems.get(m.id); if (v) { v.frost = m.frost; F.chips(v.x, v.y, '#e6f7ff', 5); } }
  if (s.melted.length) A.sfx.melt();
  if (colored) A.sfx.match(a.k, colored);
  const done = new Set();
  for (const b of s.beams) {
    const p = cellXY(b.idx), L = geo.BX, Rr = geo.BX + N * CELL, T = geo.BY, B = geo.BY + N * CELL;
    if (b.kind === 'h' || b.kind === 'cross' || b.kind === 'sun') F.beam(L, p.y, Rr, p.y, b.kind === 'sun' ? '#ffd166' : '#ffffff');
    if (b.kind === 'v' || b.kind === 'cross') F.beam(p.x, T, p.x, B, '#ffffff');
    if (b.kind === 'wide') for (let d = -1; d <= 1; d++) { F.beam(L, p.y + d * CELL, Rr, p.y + d * CELL, '#ffd166', 12); F.beam(p.x + d * CELL, T, p.x + d * CELL, B, '#ffd166', 12); }
    if (b.kind === 'nova' || b.kind === 'big') { F.ring(p.x, p.y, '#ffd166', true); F.sparks(p.x, p.y, '#ffd166', 18); }
    if (b.kind === 'prism') { const col = b.tgt != null && b.tgt >= 0 ? SHARDS[b.tgt].light : '#ffffff'; for (const g of s.cleared) if (g.c === b.tgt) { const q = cellXY(g.idx); F.beam(p.x, p.y, q.x, q.y, col, 6); } F.ring(p.x, p.y, '#ffffff', true); }
    if (b.kind === 'all') { S.flash = 0.8; F.ring(p.x, p.y, '#ffffff', true); }
    if (b.kind === 'chisel') F.sparks(p.x, p.y, '#ffffff', 12);
    const snd = BEAM_SFX[b.kind];
    if (snd && !done.has(snd)) { done.add(snd); A.sfx[snd](); }
    const big = b.kind === 'all' ? 9 : b.kind === 'prism' || b.kind === 'big' || b.kind === 'wide' ? 6 : b.kind === 'nova' || b.kind === 'cross' ? 4 : 2;
    if (!V.reduced) S.shake = Math.max(S.shake, big);
  }
  // praise for long cascades and big blasts
  if (n) {
    const cx = sx / n, cy = sy / n;
    if (S.mode === 'rush') F.popText(cx, cy, '+' + Math.round(s.cleared.length * RUSH.perShard * (a.k + 1) * S.rush.mult), '#fff3b0', 13 + Math.min(6, a.k));
    if (a.k === 2) F.comic(cx, cy - 20, 'good', '#ff4d6d');
    if (a.k === 4) F.comic(cx, cy - 20, 'great', '#7a2cff');
    if (s.cleared.length >= 24 && a.k < 2) F.comic(cx, cy - 20, 'huge', '#ff7a00');
  }
  if (a.k >= 2) S.heat = 3;
}
function endPop(a) {
  const s = a.s;
  for (const g of s.cleared) S.gems.delete(g.id);
  for (const m of s.made) {
    const v = S.gems.get(m.id); if (!v) continue;
    v.sp = m.sp; v.glow = 1; F.ring(v.x, v.y, '#ffffff', m.sp === 'prism'); A.sfx.made(m.sp);
    const lesson = m.sp === 'h' || m.sp === 'v' ? 'beam' : m.sp;
    if (!SAVE.hintsSeen[lesson]) teach(lesson);
    if (S.mode === 'rush') F.popText(v.x, v.y - 18, '+' + (m.sp === 'prism' ? RUSH.timeFor.prism : m.sp === 'nova' ? RUSH.timeFor.nova : RUSH.timeFor.beam) + 's', '#9fffe0', 12);
  }
  for (const sp of s.spawns) {
    const p = cellXY(sp.idx);
    S.gems.set(sp.id, { id: sp.id, c: sp.c, sp: null, frost: 0, idx: sp.idx, x: p.x, y: geo.BY + sp.from * CELL + CELL / 2, vy: 0, sq: 0, pop: -1, glow: 0 });
  }
  s.snap.forEach((id, i) => { const v = S.gems.get(id); if (v) v.idx = i; });
}

// ---------- update ----------
export function update(dt) {
  S.time += dt;
  F.updateParts(dt);
  for (const p of S.panes) if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 3);
  for (const v of S.gems.values()) { if (v.sq > 0) v.sq = Math.max(0, v.sq - dt * 6); else if (v.sq < 0) v.sq = Math.min(0, v.sq + dt * 4); if (v.glow > 0) v.glow = Math.max(0, v.glow - dt * 2); }
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 30);
  if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 2);
  if (S.heat > 0) S.heat = Math.max(0, S.heat - dt);
  if (S.banner) { S.banner.t += dt; if (S.banner.t > S.banner.dur) S.banner = null; }
  // play the queue; a few acts can finish in one frame
  for (let guard = 0; guard < 8; guard++) {
    if (!S.act) { if (!S.acts.length) break; S.act = S.acts.shift(); startAct(S.act); }
    if (runAct(S.act, guard ? 0 : dt)) S.act = null; else break;
  }
  if (S.mode === 'rush') updateRush(dt);
  if (canPlay()) {
    S.idle += dt;
    if (S.idle > HINT_IDLE && !S.hint) { const m = R.findMoves(S.board); if (m.length) { S.hint = m[Math.floor(Math.random() * m.length)]; A.sfx.hint(); } }
  }
}
function updateRush(dt) {
  const ru = S.rush;
  ru.t += dt;
  if (ru.gain) { ru.gain.t += dt; if (ru.gain.t > 1) ru.gain = null; }
  if (ru.mult > 1 && ru.t - ru.last > RUSH.multWindow) { ru.mult--; ru.last = ru.t; }
  // the window: once lit, time back and a new picture
  if (S.rwin.left === 0 && !ru.swapPic) { ru.swapPic = true; ru.windows++; ru.time = Math.min(RUSH.timeCap, ru.time + RUSH.windowTime); ru.gain = { v: RUSH.windowTime, t: 0 }; }
  if (ru.swapPic && F.motes.length === 0 && !S.over) { S.banner = { text: 'WINDOW LIT!', sub: '+' + RUSH.windowTime + 's', t: 0, dur: 1.1 }; A.sfx.win(); S.flash = 0.4; newRushWindow(); }
  // the clock only runs while it's your move
  if (!busy() && !S.over) {
    const before = ru.time;
    ru.time = Math.max(0, ru.time - dt);
    if (ru.time <= 10 && Math.ceil(before) !== Math.ceil(ru.time)) A.sfx.tick(1 - ru.time / 10);
    if (ru.time <= 0) {
      S.over = true; S.sel = null;
      S.banner = { text: 'TIME!', sub: ru.score.toLocaleString('en-GB'), t: 0, dur: 1.4 };
      A.sfx.lose();
      S.acts.push({ kind: 'wait', dur: 1.3 }, { kind: 'call', fn: () => end({ rush: true, score: ru.score, windows: ru.windows }) });
    }
  }
}

// ---------- drawing ----------
const STONE = (h) => [h.stone, mix(h.stoneDark, '#000000', 0.35)];
function card(x, y, w, h, fill) {
  const c = V.ctx;
  c.fillStyle = OUT; roundRect(x, y + 4, w, h, 12); c.fill();
  c.fillStyle = fill || '#fff7e8'; roundRect(x, y, w, h, 12); c.fill();
  c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
}
function drawWindowArea() {
  const c = V.ctx, total = S.panes.filter((p) => p.color >= 0).length || 1;
  const lit = S.panes.filter((p) => p.color >= 0 && p.fill >= S.per).length, power = lit / total;
  // light spilling out of the window
  if (power > 0) { c.save(); c.globalCompositeOperation = 'lighter'; glow(W / 2, geo.wy + geo.wh * 0.5, geo.ww * 1.2, S.hall.sky[0], 0.18 + power * 0.25); c.restore(); }
  // shafts: each column's lowest lit pane colours its beam
  const cols = [];
  for (let k = 0; k < 7; k++) {
    let col = null;
    for (const p of S.panes) if (p.c === k && p.fill >= S.per && (!col || p.r > col.r)) col = p;
    cols.push(col ? (col.color >= 0 ? SHARDS[col.color].pane : '#fff2d0') : '#000000');
  }
  drawShafts(geo.wx + 8, geo.wx + 8 + 7 * geo.ps, geo.wy + geo.wh - 12, geo.BY + N * CELL, cols, 0.25 + power * 0.75, S.time);
  drawWindow(geo.wx, geo.wy, geo.ps, S.panes, S.per, STONE(S.hall));
}
function drawHUD() {
  const c = V.ctx, cy = geo.wy + 4, lw = geo.wx - 22, rx = geo.wx + geo.ww + 10, rw = W - rx - 12;
  if (S.mode === 'win') {
    const L = S.L, low = L.moves <= 3 && L.state === 'play';
    const ch = 92;
    card(12, cy, lw, ch, low ? '#ffd1d1' : '#fff7e8');
    label('MOVES', 12 + lw / 2, cy + 16, 11, '#fff7e8');
    const s = low ? 1 + 0.08 * Math.sin(S.time * 10) : 1;
    c.save(); c.translate(12 + lw / 2, cy + 46); c.scale(s, s); label(String(L.moves), 0, 0, 34, low ? '#ff4d6d' : '#ffd166'); c.restore();
    label('☀ ' + L.spec.radiant + '+', 12 + lw / 2, cy + 76, 12, L.moves >= L.spec.radiant ? '#ffe680' : '#b9a7c9');
    // what the window still wants, per colour
    const need = R.needs(L.win), show = [];
    const want = new Set(L.win.panes.filter((p) => p.color >= 0).map((p) => p.color));
    for (const k of [0, 1, 2, 3, 4, 5]) if (want.has(k)) show.push(k);
    const rowH = Math.min(20, (geo.wh - 18) / Math.max(1, show.length));
    card(rx, cy, rw, rowH * show.length + 14);
    show.forEach((k, i) => {
      const y = cy + 7 + rowH * i + rowH / 2;
      c.save(); c.translate(rx + 16, y); c.scale(0.42 * rowH / 20, 0.42 * rowH / 20); drawSprite(shardSprite(k), 0, 0, 1); c.restore();
      if (need[k] > 0) { c.fillStyle = OUT; c.font = `900 ${Math.round(rowH * 0.68)}px system-ui, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(String(need[k]), rx + 30, y + 1); }
      else label('✓', rx + 38, y, rowH * 0.7, '#2ee07f');
    });
  } else {
    const ru = S.rush, low = ru.time <= 10;
    card(12, cy, lw, 92, low ? '#ffd1d1' : '#fff7e8');
    if (ru.gain) label('+' + ru.gain.v + 's', 12 + lw / 2, cy + 16 - ru.gain.t * 4, 14, '#9fffe0');
    else label('TIME', 12 + lw / 2, cy + 16, 11, '#fff7e8');
    // a ring that runs down
    const rx0 = 12 + lw / 2, ry0 = cy + 54, rr = Math.min(26, lw / 2 - 8);
    c.lineWidth = 6; c.strokeStyle = hexA(OUT, 0.15); c.beginPath(); c.arc(rx0, ry0, rr, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = low ? '#ff4d6d' : '#2ee07f'; c.beginPath(); c.arc(rx0, ry0, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, ru.time / RUSH.time)); c.stroke();
    label(String(Math.ceil(ru.time)), rx0, ry0, 20, low ? '#ff4d6d' : '#ffd166');
    card(rx, cy, rw, 92);
    label('SCORE', rx + rw / 2, cy + 16, 11, '#fff7e8');
    label(ru.score.toLocaleString('en-GB'), rx + rw / 2, cy + 40, ru.score > 99999 ? 15 : 19, '#ffd166');
    const mc = ['#b9a7c9', '#ffd166', '#ffa94d', '#ff6b3d', '#ff3b5c'][ru.mult - 1];
    label('×' + ru.mult, rx + rw / 2 - 14, cy + 68, 18 + ru.mult, mc);
    label('▣' + ru.windows, rx + rw / 2 + 22, cy + 68, 13, '#9fd9ff');
  }
}
function drawBench() {
  const c = V.ctx, x = geo.BX, y = geo.BY, s = N * CELL;
  c.fillStyle = OUT; roundRect(x - 9, y - 9 + 5, s + 18, s + 18, 14); c.fill();
  c.fillStyle = mix(S.hall.floor, '#000000', 0.35); roundRect(x - 9, y - 9, s + 18, s + 18, 14); c.fill();
  c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  for (let r = 0; r < N; r++) for (let k = 0; k < N; k++) {
    c.fillStyle = (r + k) % 2 ? hexA(S.hall.stone, 0.16) : hexA(S.hall.stone, 0.26);
    roundRect(x + k * CELL + 1.5, y + r * CELL + 1.5, CELL - 3, CELL - 3, 6); c.fill();
  }
  if (S.arm === 'sunbeam' || S.arm === 'chisel' || S.arm === 'tongs') { c.strokeStyle = '#ffd166'; c.lineWidth = 3; c.setLineDash([8, 6]); c.lineDashOffset = -S.time * 30; roundRect(x - 5, y - 5, s + 10, s + 10, 11); c.stroke(); c.setLineDash([]); }
}
function drawGems() {
  const c = V.ctx, p = A.pulse(), x0 = geo.BX, y0 = geo.BY, s = N * CELL;
  c.save(); c.beginPath(); c.rect(x0 - 4, y0 - 4, s + 8, s + 8); c.clip();
  const hint = S.hint ? [S.board.cells[S.hint[0]], S.board.cells[S.hint[1]]].map((g) => g && g.id) : [];
  for (const v of S.gems.values()) {
    if (v.y < y0 - CELL) continue;
    let sx = 1 + v.sq * 0.14 + p * 0.03, sy = 1 - v.sq * 0.14 + p * 0.03, alpha = 1, rot = 0;
    if (v.pop >= 0) { const q = Math.min(1, v.pop / POP); sx = sy = 1 + q * 0.4; alpha = 1 - q; }
    if (hint.includes(v.id)) rot = Math.sin(S.time * 14) * 0.18;
    const selected = S.sel != null && S.board.cells[S.sel] && S.board.cells[S.sel].id === v.id;
    if (selected) { sx *= 1.12; sy *= 1.12; }
    c.save(); c.globalAlpha = alpha; c.translate(v.x, v.y); if (rot) c.rotate(rot); c.scale(sx, sy);
    if (selected || v.glow > 0) { c.save(); c.globalCompositeOperation = 'lighter'; glow(0, 0, 26, '#fff3b0', selected ? 0.55 : v.glow * 0.8); c.restore(); }
    if (v.c < 0) drawSprite(slagSprite(), 0, 0);
    else if (v.sp === 'prism') drawPrism(0, 0, 1, S.time);
    else {
      if (v.sp === 'nova') { c.save(); c.rotate(S.time * 1.5); drawSprite(shardSprite(v.c, 'nova'), 0, 0); c.restore(); }
      else drawSprite(shardSprite(v.c, v.sp), 0, 0);
      if ((v.sp === 'h' || v.sp === 'v') && !V.reduced) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = alpha * (0.3 + 0.3 * Math.sin(S.time * 8)); if (v.sp === 'v') c.rotate(Math.PI / 2); c.fillStyle = '#ffffff'; c.fillRect(-18, -2, 36, 4); c.restore(); }
    }
    if (v.frost) drawSprite(frostSprite(v.frost), 0, 0);
    if (v.pop >= 0) { c.globalCompositeOperation = 'lighter'; glow(0, 0, 22, '#ffffff', alpha); }
    c.restore();
  }
  if (S.cursor != null && canPlay()) { const q = cellXY(S.cursor); c.strokeStyle = '#ffd166'; c.lineWidth = 2.5; roundRect(q.x - CELL / 2 + 2, q.y - CELL / 2 + 2, CELL - 4, CELL - 4, 7); c.stroke(); }
  c.restore();
  // now and then a shard twinkles
  if (!V.reduced && canPlay() && Math.random() < 0.05) { const all = [...S.gems.values()]; const v = all[Math.floor(Math.random() * all.length)]; if (v && v.c >= 0) F.twinkle(v.x - 6 + Math.random() * 12, v.y - 8, '#ffffff'); }
}
function drawTopStrip() {
  const c = V.ctx;
  c.fillStyle = hexA(OUT, 0.88); c.fillRect(0, 0, W, 40);
  c.fillStyle = hexA(S.hall.sky[0], 0.9); c.fillRect(0, 38, W, 3);
  const name = S.mode === 'win' ? S.L.spec.name : 'Rush';
  const sub = S.mode === 'win' ? S.hall.name + ' · ' + (S.k + 1) + '/' + WINDOWS.length : 'Best ' + S.rush.best.toLocaleString('en-GB');
  c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillStyle = '#fff7e8'; c.font = '900 16px system-ui, sans-serif'; c.fillText(name, 12, 15);
  c.fillStyle = hexA('#fff7e8', 0.65); c.font = '700 11px system-ui, sans-serif'; c.fillText(sub, 12, 31);
}
function drawBanner() {
  const b = S.banner; if (!b) return;
  const c = V.ctx, p = b.t / b.dur, a = p < 0.1 ? p / 0.1 : p > 0.8 ? (1 - p) / 0.2 : 1, s = p < 0.12 ? 0.6 + (p / 0.12) * 0.45 : 1.05 - Math.min(0.05, (p - 0.12) * 0.2);
  const y = geo.BY + N * CELL * 0.45;
  c.save(); c.globalAlpha = Math.max(0, a); c.translate(W / 2, y); c.scale(s, s); c.rotate(-0.04);
  card(-130, -36, 260, b.sub ? 74 : 56, '#ffd166');
  label(b.text, 0, b.sub ? -12 : -8, 30, '#fff7e8');
  if (b.sub) label(b.sub, 0, 20, 15, '#ffffff');
  c.restore();
}
export function drawScene(dt) {
  const c = V.ctx;
  c.drawImage(hallBackdrop(S.hall, V.H), 0, 0, W, V.H);
  drawDust(dt, V.H, 0.5);
  c.save();
  if (S.shake > 0) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  drawWindowArea();
  drawHUD();
  drawBench();
  drawGems();
  F.drawParts();
  F.drawMotes();
  c.restore();
  drawTopStrip();
  drawBanner();
  if (S.flash > 0 && !V.reduced) { c.fillStyle = `rgba(255,250,230,${S.flash * 0.45})`; c.fillRect(0, 0, W, V.H); }
}

// ---------- the menu: a window lighting itself in a quiet hall ----------
const menu = { t: 0, hall: 0, k: 0, panes: null, next: 0, hold: 0 };
function menuPick() {
  const w = WINDOWS[menu.k % WINDOWS.length];
  menu.hall = w.hall; menu.panes = R.newWindow(w.pic, 1).panes.map((p) => ({ r: p.r, c: p.c, color: p.color, fill: p.color < 0 ? 1 : 0, flash: 0 }));
  menu.hold = 0;
}
export function drawMenuScene(dt) {
  const c = V.ctx;
  if (!menu.panes) { menu.k = Math.floor(Math.random() * WINDOWS.length); menuPick(); }
  menu.t += dt; menu.next -= dt;
  const unlit = menu.panes.filter((p) => p.fill < 1);
  if (unlit.length && menu.next <= 0) { const p = unlit[Math.floor(Math.random() * unlit.length)]; p.fill = 1; p.flash = 1; menu.next = 0.09; }
  if (!unlit.length) { menu.hold += dt; if (menu.hold > 2.4) { menu.k++; menuPick(); } }
  for (const p of menu.panes) if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 3);
  const hall = HALLS[menu.hall];
  c.drawImage(hallBackdrop(hall, V.H), 0, 0, W, V.H);
  const ps = Math.min(30, Math.floor((V.H * 0.5 - 40) / 12.5)), ws = windowSize(ps), x = W / 2 - ws.w / 2, y = 46;
  const lit = menu.panes.filter((p) => p.color >= 0 && p.fill >= 1).length / Math.max(1, menu.panes.filter((p) => p.color >= 0).length);
  c.save(); c.globalCompositeOperation = 'lighter'; glow(W / 2, y + ws.h / 2, ws.w * 1.3, hall.sky[0], 0.1 + lit * 0.3); c.restore();
  const cols = []; for (let k = 0; k < 7; k++) { let col = null; for (const p of menu.panes) if (p.c === k && p.fill >= 1 && (!col || p.r > col.r)) col = p; cols.push(col ? (col.color >= 0 ? SHARDS[col.color].pane : '#fff2d0') : '#000000'); }
  drawShafts(x + 8, x + 8 + 7 * ps, y + ws.h - 12, V.H, cols, 0.3 + lit * 0.7, menu.t);
  drawWindow(x, y, ps, menu.panes, 1, STONE(hall));
  drawDust(dt, V.H, lit);
  F.updateParts(dt); F.drawParts();
}

// Runs the harbour and a battle on the canvas: layout, drawing, the
// timeline that flies shells before their results show, the admiral's
// turn, banter, hints, the music level and the title's demo sea.
import { V, OUT, ell, line, label, text, roundRect, clamp, lerp, hexA, poly } from './gfx.js';
import { W, N, SHIPS, ORDERS, ADMIRALS, LINES, HINTS, pattern } from './data.js';
import * as R from './battle.js';
import * as A from './audio.js';
import * as F from './fx.js';
import { drawShip, drawOrderIcon, drawMiss, drawClear, drawFire, drawSonarBadge, drawAdmiral, PAINT, admiralPaint } from './art.js';
import { drawBoard, drawDeck, drawSea, plate, weatherStep, weatherClear, drawWeatherBack, drawWeatherFront, setRes } from './scenery.js';
import { SAVE, persist } from './save.js';

export const S = {
  mode: null, B: null, ai: 0, t: 0, res: 2, fleet: null, drag: null,
  sel: 'shell', dir: {}, aim: null, twin: [], anims: [], queue: [], busy: false,
  pend: { p: new Set(), e: new Set() }, born: { p: {}, e: {} }, kind: { p: {}, e: {} }, wreck: { p: {}, e: {} }, sonarT: { p: [], e: [] },
  mood: 'calm', moodT: 0, say: '', sayT: 0, talkT: 0, shake: 0, red: 0, streak: 0, lowSaid: false, onEnd: null, chips: [], tap: null,
};
export const L = {};
export function layout() {
  const H = V.H, ex = H - 640;
  L.hud = 52; L.ec = 32; L.ex = 20; L.ey = 62 + Math.round(ex * 0.22);
  L.deck = L.ey + 320 + 10 + Math.round(ex * 0.08);
  L.oy = L.deck + 16; L.oh = 50;
  L.fy = L.oy + L.oh + 12 + Math.round(ex * 0.12);
  L.fc = clamp(Math.floor((H - L.fy - 14) / 10), 14, 20); L.fx = 14;
  L.rx = L.fx + L.fc * 10 + 14; L.rw = W - 10 - L.rx;
  setRes(S.res || 2);
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const adm = () => ADMIRALS[S.ai];
const cellOf = (side, x, y) => side === 'e' ? [L.ex + x * L.ec + L.ec / 2, L.ey + y * L.ec + L.ec / 2] : [L.fx + x * L.fc + L.fc / 2, L.fy + y * L.fc + L.fc / 2];

// ---------- hints and banter ----------
let hintTimer = 0;
export function hint(key, force) {
  if (!HINTS[key] || (!force && SAVE.hintsSeen[key])) return;
  SAVE.hintsSeen[key] = true; persist();
  const el = document.getElementById('hint'); el.textContent = HINTS[key]; el.classList.add('show');
  // over the board in the harbour, over your own waters in a battle
  el.style.top = S.mode === 'battle' ? `calc(${L.fy + 24}px * var(--s, 1))` : '';
  clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 4200);
}
export function say(key, chance) {
  if (chance != null && Math.random() > chance) return;
  const lines = LINES[adm().id][key]; if (!lines) return;
  S.say = pick(lines); S.sayT = 3.2; S.talkT = 0.7; A.sfx.talk(adm().animal, 4 + Math.floor(Math.random() * 3));
}
function mood(m, sec) { S.mood = m; S.moodT = sec || 1.4; }
function baseMood() { const B = S.B; if (!B) return 'calm'; if (R.afloat(B.e) <= 1) return 'worried'; if (R.afloat(B.p) <= 1) return 'smug'; return 'calm'; }

// ---------- music level ----------
function level() {
  const B = S.B; if (!B) return { L: 0, tense: 0 };
  let L0 = B.p.stats.hits > 0 ? 1 : 0;
  if (B.p.stats.sunk > B.e.stats.sunk || (B.p.stats.sunk >= 2 && B.p.stats.sunk >= B.e.stats.sunk)) L0 = 2;
  if (R.afloat(B.e) <= 1) L0 = 3;
  return { L: L0, tense: R.afloat(B.p) <= 2 && !B.over ? 1 : 0 };
}

// ---------- the harbour ----------
export function startHarbour(ai) {
  S.mode = 'harbour'; S.ai = ai; S.B = null; S.drag = null;
  S.fleet = (SAVE.fleet || R.randomFleet(R.rng((Math.random() * 1e9) | 0), 'spread')).map((p) => ({ ...p }));
  weatherClear(); F.clearParts(); S.say = ''; S.mood = 'calm';
  if (A.getSongMode() !== 'game' || A.getSong() !== 'harbour') A.startSong('harbour', 'game', () => ({ L: 2, tense: 0 }));
  setTimeout(() => hint('place'), 400);
}
export function shuffleFleet() { S.fleet = R.randomFleet(R.rng((Math.random() * 1e9) | 0), 'spread'); A.sfx.place(); }
function fleetCellAt(x, y) { for (let i = 0; i < S.fleet.length; i++) { const p = S.fleet[i]; if (R.shipCells(p.x, p.y, p.dir, SHIPS[i].len).some(([cx, cy]) => cx === x && cy === y)) return i; } return -1; }
function fleetFits(i, x, y, dir) {
  const cells = R.shipCells(x, y, dir, SHIPS[i].len);
  if (!cells.every(([cx, cy]) => R.inside(cx, cy))) return false;
  for (let j = 0; j < S.fleet.length; j++) { if (j === i) continue; const q = S.fleet[j]; const oc = R.shipCells(q.x, q.y, q.dir, SHIPS[j].len); if (cells.some(([a, b]) => oc.some(([c, d]) => a === c && b === d))) return false; }
  return true;
}
const boardCell = (p) => [Math.floor((p.x - L.ex) / L.ec), Math.floor((p.y - L.ey) / L.ec)];
const onBoard = (p) => p.x >= L.ex && p.y >= L.ey && p.x < L.ex + L.ec * N && p.y < L.ey + L.ec * N;

// ---------- input (main.js passes stage coordinates) ----------
export function down(p) {
  if (S.mode === 'harbour') {
    if (!onBoard(p)) return;
    const [x, y] = boardCell(p), i = fleetCellAt(x, y);
    if (i < 0) return;
    const s = S.fleet[i];
    S.drag = { i, off: s.dir ? y - s.y : x - s.x, moved: false, ghost: null, sx: p.x, sy: p.y };
    return;
  }
  if (S.mode !== 'battle' || !myTurn()) return;
  const chip = S.chips.find((c) => p.x >= c.x && p.x < c.x + c.w && p.y >= c.y - 4 && p.y < c.y + c.h + 4);
  if (chip) { pickOrder(chip.id); return; }
  if (onBoard(p)) { S.aim = boardCell(p); A.sfx.aim(); }
}
export function move(p) {
  if (S.mode === 'harbour' && S.drag) {
    const d = S.drag, s = S.fleet[d.i];
    if (!d.moved && Math.hypot(p.x - d.sx, p.y - d.sy) < 8) return;
    d.moved = true;
    const [cx, cy] = boardCell(p), x = s.dir ? cx : cx - d.off, y = s.dir ? cy - d.off : cy;
    const ok = fleetFits(d.i, x, y, s.dir);
    d.ghost = { x, y, ok };
    if (ok && (x !== s.x || y !== s.y)) { s.x = x; s.y = y; A.sfx.aim(); }
    return;
  }
  if (S.mode === 'battle' && S.aim) {
    if (onBoard(p)) { const c = boardCell(p); if (c[0] !== S.aim[0] || c[1] !== S.aim[1]) { S.aim = c; A.sfx.aim(); } } else S.aim = null;
  }
}
export function up(p) {
  if (S.mode === 'harbour' && S.drag) {
    const d = S.drag, s = S.fleet[d.i];
    if (!d.moved) {
      // a tap turns the ship about its grabbed cell, nudged to fit if it can
      const nd = s.dir ? 0 : 1, gx = s.dir ? s.x : s.x + d.off, gy = s.dir ? s.y + d.off : s.y;
      let done = false;
      for (let k = 0; k < SHIPS[d.i].len && !done; k++) {
        const x = nd ? gx : gx - k, y = nd ? gy - k : gy;
        if (fleetFits(d.i, x, y, nd)) { s.x = x; s.y = y; s.dir = nd; done = true; }
      }
      done ? A.sfx.turn() : A.sfx.no();
    } else A.sfx.place();
    S.drag = null;
    return;
  }
  if (S.mode === 'battle' && S.aim) {
    const [x, y] = S.aim; S.aim = null;
    if (!onBoard(p) || !myTurn()) return;
    fireAt(x, y);
  }
}
export function cancel() { S.aim = null; if (S.drag) S.drag = null; }
export function myTurn() { return S.mode === 'battle' && S.B && !S.B.over && S.B.turn === 'p' && !S.busy; }
export function pickOrder(id) {
  const B = S.B; if (!B) return;
  if (id !== 'shell' && (B.p.lost[id] || !R.ready(B, 'p', id))) { A.sfx.no(); if (B.p.lost[id]) hint('silenced'); else hint('orders', true); return; }
  if (S.sel === id && ORDERS[id].turns) { S.dir[id] = S.dir[id] ? 0 : 1; A.sfx.turn(); return; }
  S.sel = S.sel === id && id !== 'shell' ? 'shell' : id; S.twin = []; A.sfx.pick();
  if (ORDERS[S.sel].turns) hint('turn');
  if (S.sel === 'sonar') hint('sonar');
}
export function fireAt(x, y) {
  const B = S.B, id = S.sel, dir = S.dir[id] || 0;
  if (id === 'twin') {
    if (B.e.known[R.idx(x, y)] !== R.UNKNOWN || S.twin.some(([a, b]) => a === x && b === y)) { A.sfx.no(); return; }
    S.twin.push([x, y]); A.sfx.pick();
    const open = B.e.known.filter((v) => v === R.UNKNOWN).length;
    if (S.twin.length < Math.min(2, open)) return;
    const tg = S.twin; S.twin = [];
    return doMove({ id, targets: tg });
  }
  if (R.check(B, 'p', id, x, y, dir)) { A.sfx.no(); return; }
  doMove({ id, x, y, dir });
}
function doMove(mv) {
  const B = S.B, ev = R.play(B, 'p', mv);
  if (!ev) { A.sfx.no(); return; }
  S.sel = 'shell'; present(ev);
}

// ---------- the timeline ----------
function later(sec, fn) { S.queue.push({ at: S.t + sec, fn }); }
// Turn a move's events into shells in the air, landings and lines. Results
// stay hidden (pending) until the shell that made them lands.
function present(ev) {
  S.busy = true;
  const order = ev[0], who = order.who, foe = who === 'p' ? 'e' : 'p', B = S.B;
  const strikes = ev.filter((e) => e.type === 'miss' || e.type === 'hit' || e.type === 'sunk');
  strikes.forEach((e) => S.pend[foe].add(R.idx(e.x, e.y)));
  const tor = ev.find((e) => e.type === 'torpedo');
  if (tor) tor.wake.forEach(([x, y]) => S.pend[foe].add(R.idx(x, y)));
  let end = 0;
  const from = who === 'p' ? [W / 2 + (Math.random() - 0.5) * 60, L.deck + 6] : [30 + Math.random() * 40, 20];
  const big = order.id === 'mortar';
  if (tor) {
    // a torpedo: launched from the edge, runs the line, strikes or fizzles
    const path = R.torpedoPath(tor.x, tor.y, tor.dir), endI = path.findIndex(([x, y]) => x === tor.end[0] && y === tor.end[1]);
    const dur = Math.max(0.35, (endI + 1) / 11);
    A.sfx.torpedo();
    S.anims.push({ kind: 'torpedo', side: foe, path, endI, t0: S.t, dur, dir: tor.dir });
    tor.wake.forEach(([x, y]) => { const i = path.findIndex(([a, b]) => a === x && b === y); later(((i + 0.5) / (endI + 1)) * dur, () => { S.pend[foe].delete(R.idx(x, y)); S.kind[foe][R.idx(x, y)] = 'clear'; S.born[foe][R.idx(x, y)] = S.t; }); });
    strikes.forEach((e) => later(dur, () => land(foe, e, 0)));
    if (!strikes.length) later(dur, () => { A.sfx.fizzle(); const [x, y] = cellOf(foe, tor.end[0], tor.end[1]); F.bubbles(x, y, 1, 8); });
    end = dur + 0.2;
  } else if (order.id === 'sonar') {
    const s = ev.find((e) => e.type === 'sonar');
    A.sfx.sonar(s.n);
    S.anims.push({ kind: 'ping', side: foe, x: s.x, y: s.y, t0: S.t, dur: 0.9 });
    later(0.55, () => { S.sonarT[foe].push({ x: s.x, y: s.y, n: s.n, t: S.t }); if (s.n === 0) pattern('sonar', s.x, s.y).forEach(([x, y]) => { if (R.inside(x, y)) { S.kind[foe][R.idx(x, y)] = S.kind[foe][R.idx(x, y)] || 'clear'; S.born[foe][R.idx(x, y)] = S.t; } }); });
    end = 0.6 + Math.min(s.n, 9) * 0.11 + 0.3;
  } else {
    strikes.forEach((e, k) => {
      const delay = k * (big ? 0.06 : 0.09), dur = who === 'p' ? (big ? 0.78 : 0.55) : (big ? 0.8 : 0.6);
      later(delay, () => {
        big ? A.sfx.mortar(0) : A.sfx.cannon(0);
        if (who === 'e') A.sfx.whistle(dur);
        S.anims.push({ kind: 'shell', from, to: cellOf(foe, e.x, e.y), t0: S.t, dur, arc: big ? 150 : who === 'p' ? 70 : 60, small: foe === 'p' });
        if (who === 'p' && !V.reduced) F.smoke(from[0], from[1], 1.4);
      });
      later(delay + dur, () => land(foe, e, k));
      end = Math.max(end, delay + dur);
    });
  }
  // what follows the landings
  later(end + 0.05, () => {
    for (const e of ev) {
      if (e.type === 'silenced') { A.sfx.silenced(); toast(who === 'p' ? `${ORDERS[e.order].name} silenced!` : `Your ${ORDERS[e.order].name.toLowerCase()} is lost`); }
      if (e.type === 'loaded' && e.who === 'p') { A.sfx.loaded(); hint('orders'); }
    }
  });
  later(end + 0.45, () => afterMove(ev));
}
function land(side, e, k) {
  const i = R.idx(e.x, e.y), [x, y] = cellOf(side, e.x, e.y), s = side === 'e' ? 1 : 0.6, B = S.B;
  S.pend[side].delete(i); S.born[side][i] = S.t;
  if (e.type === 'miss') { S.kind[side][i] = 'miss'; F.splash(x, y, s); A.sfx.splash(k); return; }
  F.burst(x, y, '#ff8a3d', side === 'e' ? 14 : 9, s); F.burst(x, y, '#ffd166', 6, s * 0.7); F.ring(x, y, '#ffd166', false);
  A.sfx.hit(k);
  S.shake = Math.max(S.shake, side === 'p' ? 0.35 : 0.2);
  if (side === 'p') S.red = 0.6;
  if (e.type === 'sunk') {
    const ship = B[side].ships[e.ship];
    S.wreck[side][e.ship] = S.t;
    ship.cells.forEach(([cx, cy]) => S.pend[side].delete(R.idx(cx, cy)));
    const [mx, my] = cellOf(side, ship.cells[Math.floor(ship.len / 2)][0], ship.cells[Math.floor(ship.len / 2)][1]);
    later(0.15, () => { A.sfx.sunk(); F.comic(mx, my - 6, 'SUNK!', side === 'e' ? '#ff4d6d' : '#3a86ff', true); F.bubbles(mx, my, s, 26); S.shake = Math.max(S.shake, 0.6); });
  } else if (side === 'e' && !V.reduced) F.comic(x, y - 10, 'HIT!', '#ff6b35', false);
}
function afterMove(ev) {
  const B = S.B, who = ev[0].who;
  const sunk = ev.filter((e) => e.type === 'sunk').length, hits = ev.filter((e) => e.type === 'hit' || e.type === 'sunk').length, shots = ev.filter((e) => e.type === 'miss' || e.type === 'hit' || e.type === 'sunk').length;
  if (who === 'p') {
    S.streak = hits ? S.streak + 1 : 0;
    if (sunk) { mood('shock', 1.6); say('youSink'); hint('sunk'); }
    else if (hits) { mood('cross'); say('youHit', 0.4); }
    else if (shots) { mood('smug', 1); say('youMiss', 0.25); }
    if (!S.lowSaid && R.afloat(B.e) === 1 && !B.over) { S.lowSaid = true; later(0.8, () => say('low')); }
  } else {
    if (sunk) { mood('smug', 1.8); say('theySink'); }
    else if (hits) { mood('smug'); say('theyHit', 0.5); }
    else if (shots) say('theyMiss', 0.2);
    if (R.afloat(B.p) === 1 && !B.over) hint('low');
  }
  if (B.over) { finish(); return; }
  if (B.turn === 'e') later(0.25, enemyTurn);
  else S.busy = false;
}
function enemyTurn() {
  const B = S.B; if (!B || B.over) return;
  S.busy = true;
  const mv = R.choose(B, 'e');
  const think = 0.45 + Math.random() * 0.25;
  S.look = -1;
  if (mv.id !== 'shell') {
    later(think, () => {
      say('order');
      toast(`${adm().name.split(' ').pop()}: ${ORDERS[mv.id].name}!`, true);
      F.comic(W / 2, L.fy - 6, ORDERS[mv.id].name.toUpperCase() + '!', adm().color, true);
    });
    later(think + 0.75, () => { const ev = R.play(B, 'e', mv); if (ev) present(ev); else S.busy = false; });
  } else later(think, () => { const ev = R.play(B, 'e', mv); if (ev) present(ev); else S.busy = false; });
}
function finish() {
  const B = S.B, won = B.winner === 'p';
  S.busy = true;
  later(0.6, () => {
    if (won) { A.sfx.win(); F.confetti(W); mood('worried', 9); say('lose'); }
    else { A.sfx.lose(); mood('smug', 9); say('win'); }
    A.fadeSong(2.4);
  });
  later(2.6, () => { if (S.onEnd) S.onEnd(B); });
}
let toastTimer = 0;
export function toast(text, theirs) {
  const el = document.getElementById('toast'); el.textContent = text; el.classList.toggle('theirs', !!theirs); el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

// ---------- a battle ----------
export function startBattle(ai, fleet, loadout) {
  S.mode = 'battle'; S.ai = ai;
  S.B = R.newBattle({ seed: (Math.random() * 2 ** 31) >>> 0, admiral: ai, fleet, loadout });
  S.sel = 'shell'; S.dir = {}; S.aim = null; S.twin = []; S.anims = []; S.queue = []; S.busy = false;
  S.pend = { p: new Set(), e: new Set() }; S.born = { p: {}, e: {} }; S.kind = { p: {}, e: {} }; S.wreck = { p: {}, e: {} }; S.sonarT = { p: [], e: [] };
  S.streak = 0; S.lowSaid = false; S.shake = 0; S.red = 0; S.look = 0;
  weatherClear(); F.clearParts();
  A.startSong(adm().song, 'game', level);
  A.sfx.bell();
  S.busy = true;
  later(0.5, () => { say('start'); });
  later(1.0, () => { S.busy = false; hint('aim'); });
}

// ---------- update ----------
export function update(dt) {
  dt *= S.speed || 1; // the test handle can speed a battle up
  S.t += dt;
  for (let i = 0; i < S.queue.length; i++) { const q = S.queue[i]; if (q.at <= S.t) { S.queue.splice(i, 1); i--; q.fn(); } }
  for (let i = S.anims.length - 1; i >= 0; i--) if (S.t - S.anims[i].t0 > S.anims[i].dur + 0.05) S.anims.splice(i, 1);
  S.moodT -= dt; if (S.moodT <= 0) S.mood = baseMood();
  S.sayT -= dt; S.talkT -= dt; S.shake = Math.max(0, S.shake - dt * 1.6); S.red = Math.max(0, S.red - dt * 1.5);
  S.look = lerp(S.look || 0, S.B && S.B.turn === 'e' ? -1 : 0.6, dt * 3);
  F.updateParts(dt);
  weatherStep(adm().sea, dt, S.t, W, V.H);
  // smoke off burning hulls
  if (S.B && !V.reduced) for (const side of ['e', 'p']) {
    const K = S.B[side].known;
    for (let i = 0; i < K.length; i++) if (K[i] === R.HIT && !S.pend[side].has(i) && Math.random() < dt * (side === 'e' ? 2.2 : 1.2)) { const [x, y] = cellOf(side, i % N, Math.floor(i / N)); F.smoke(x, y - 4, side === 'e' ? 1 : 0.6, true); }
  }
}

// ---------- drawing ----------
const SEA_OF = () => adm().sea;
function drawHud(title) {
  const c = V.ctx, a = adm();
  c.fillStyle = '#1e1430'; c.fillRect(0, 0, W, L.hud);
  c.fillStyle = hexA(a.color, 0.35); c.fillRect(0, 0, W, L.hud);
  c.fillStyle = OUT; c.fillRect(0, L.hud - 3, W, 3);
  ell(30, 27, 23, 23, '#fff7e8', 2.5);
  c.save(); c.beginPath(); c.arc(30, 27, 22, 0, Math.PI * 2); c.clip();
  ell(30, 27, 22, 22, a.color === '#4a4e69' ? '#8a90b0' : hexA(a.color, 0.35));
  drawAdmiral(a, 30, 32, 15, { t: S.t, mood: S.mood, talk: S.talkT > 0 ? Math.abs(Math.sin(S.t * 18)) : 0, look: S.look || 0, pulse: A.pulse() });
  c.restore();
  label(title || a.name, 62, 13, 11.5, '#ffd166', 'left');
  // speech bubble
  if (S.say && S.sayT > 0) {
    c.globalAlpha = Math.min(1, S.sayT * 3);
    c.font = '700 10.5px system-ui, sans-serif';
    const lines = wrap(S.say, 196), bw = Math.max(...lines.map((l) => c.measureText(l).width)) + 14, bh = lines.length * 12 + 7;
    roundRect(58, 22, bw, bh, 7); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    poly([[58, 30], [52, 33], [58, 36]], '#fff7e8');
    c.fillStyle = OUT; c.textAlign = 'left'; c.textBaseline = 'middle';
    lines.forEach((l, i) => c.fillText(l, 65, 29.5 + i * 12));
    c.globalAlpha = 1;
  } else if (S.mode === 'battle' && S.B) {
    c.font = '700 10.5px system-ui, sans-serif'; c.fillStyle = 'rgba(255,247,232,.75)'; c.textAlign = 'left';
    c.fillText(a.title, 62, 32);
  }
}
function wrap(text, w) {
  const c = V.ctx, words = text.split(' '), out = []; let cur = '';
  for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (c.measureText(t).width > w && cur) { out.push(cur); cur = wd; } else cur = t; }
  if (cur) out.push(cur); return out.slice(0, 2);
}
function drawMarks(side, bx, by, cell) {
  const B = S.B, K = B[side].known, pend = S.pend[side];
  for (let i = 0; i < K.length; i++) {
    if (pend.has(i) || K[i] === R.UNKNOWN) continue;
    const x = bx + (i % N) * cell + cell / 2, y = by + Math.floor(i / N) * cell + cell / 2;
    if (K[i] === R.CLEAR) { if (S.kind[side][i] === 'miss') drawMiss(x, y, cell, S.t, S.t - (S.born[side][i] || 0)); else drawClear(x, y, cell); }
    else if (K[i] === R.HIT) drawFire(x, y, cell, S.t, i, V.reduced);
  }
  for (const s of S.sonarT[side]) {
    const x = bx + s.x * cell + cell / 2, y = by + s.y * cell + cell / 2, age = S.t - s.t;
    if (age < 2.5) { V.ctx.globalAlpha = Math.max(0, 1 - age / 2.5) * 0.8; roundRect(x - cell * 1.5 + 1, y - cell * 1.5 + 1, cell * 3 - 2, cell * 3 - 2, 6); V.ctx.setLineDash([4, 3]); V.ctx.lineWidth = 2; V.ctx.strokeStyle = s.n ? '#ffd166' : '#bde0fe'; V.ctx.stroke(); V.ctx.setLineDash([]); V.ctx.globalAlpha = 1; }
    drawSonarBadge(x, y, cell, s.n, 1 - age * 4);
  }
}
function drawWrecks(side, bx, by, cell, paint) {
  const B = S.B;
  B[side].ships.forEach((s, i) => {
    if (!s.sunk || S.wreck[side][i] == null) return;
    const age = S.t - S.wreck[side][i], k = clamp(age / 1.3, 0, 1);
    drawShip(s.id, s.len, bx + s.x * cell, by + s.y * cell, s.dir, cell, paint, { t: S.t, wreck: k, alpha: 1 - k * 0.15 });
    if (age < 1.3 && Math.random() < 0.3 && !V.reduced) { const m = s.cells[Math.floor(Math.random() * s.len)]; F.bubbles(bx + m[0] * cell + cell / 2, by + m[1] * cell + cell / 2, cell / 32, 1); }
  });
}
function drawEnemyBoard() {
  const B = S.B, a = adm(), bx = L.ex, by = L.ey, c = L.ec;
  drawBoard(bx, by, c, a.sea, S.t);
  // once it's over, show what was left afloat
  if (B.over && B.winner === 'e') B.e.ships.forEach((s) => { if (!s.sunk) drawShip(s.id, s.len, bx + s.x * c, by + s.y * c, s.dir, c, admiralPaint(a), { t: S.t, bob: true, alpha: 0.55 }); });
  drawWrecks('e', bx, by, c, admiralPaint(a));
  drawMarks('e', bx, by, c);
  // the aim
  if (S.aim && myTurn()) {
    const id = S.sel, dir = S.dir[id] || 0, [ax, ay] = S.aim;
    const cells = id === 'torpedo' ? R.torpedoPath(ax, ay, dir) : id === 'twin' || id === 'shell' ? [[ax, ay]] : pattern(id, ax, ay, dir);
    const bad = !!(id === 'twin' ? B.e.known[R.idx(ax, ay)] !== R.UNKNOWN : R.check(B, 'p', id, ax, ay, dir));
    for (const [x, y] of cells) {
      if (!R.inside(x, y)) continue;
      const cx = bx + x * c + c / 2, cy = by + y * c + c / 2;
      V.ctx.fillStyle = bad ? 'rgba(255,77,77,.28)' : id === 'sonar' ? 'rgba(189,224,254,.3)' : 'rgba(255,209,102,.3)'; V.ctx.fillRect(bx + x * c + 1, by + y * c + 1, c - 2, c - 2);
      if (id !== 'torpedo' || (x === ax && y === ay)) crosshair(cx, cy, c, bad ? '#ff4d4d' : '#ffd166');
    }
  }
  for (const [x, y] of S.twin) crosshair(bx + x * c + c / 2, by + y * c + c / 2, c, '#7ae582');
}
function crosshair(x, y, c, col) {
  const p = 1 + A.pulse() * 0.1, r = c * 0.34 * p;
  V.ctx.lineWidth = 3.5; V.ctx.strokeStyle = OUT; V.ctx.beginPath(); V.ctx.arc(x, y, r, 0, Math.PI * 2); V.ctx.stroke();
  V.ctx.lineWidth = 2; V.ctx.strokeStyle = col; V.ctx.stroke();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(x + dx * r * 0.6, y + dy * r * 0.6, x + dx * r * 1.35, y + dy * r * 1.35, 2.5, col);
}
function drawOwnBoard() {
  const B = S.B, a = adm(), bx = L.fx, by = L.fy, c = L.fc;
  drawBoard(bx, by, c, a.sea, S.t, { drift: 0.5 });
  B.p.ships.forEach((s, i) => { if (!s.sunk || S.wreck.p[i] == null) drawShip(s.id, s.len, bx + s.x * c, by + s.y * c, s.dir, c, PAINT.you, { t: S.t, bob: true }); });
  // the order each ship carries
  B.p.ships.forEach((s) => {
    if (!s.order || s.sunk) return;
    const [mx, my] = [bx + (s.x + (s.dir ? 0.5 : s.len / 2)) * c, by + (s.y + (s.dir ? s.len / 2 : 0.5)) * c];
    ell(mx, my, c * 0.42, c * 0.42, B.p.lost[s.order] ? '#999' : '#ffd166', 1.6); drawOrderIcon(s.order, mx, my, c * 0.5);
  });
  drawWrecks('p', bx, by, c, PAINT.you);
  drawMarks('p', bx, by, c);
  label('YOUR WATERS', bx + 4, by - 7, 9.5, '#fff7e8', 'left');
}
function drawOrders() {
  const B = S.B, ids = ['shell', ...Object.keys(B.p.charge)], gap = 6, w = (W - 28 - gap * (ids.length - 1)) / ids.length;
  S.chips = [];
  ids.forEach((id, i) => {
    const x = 14 + i * (w + gap), y = L.oy, h = L.oh, lost = B.p.lost[id], rd = R.ready(B, 'p', id), on = S.sel === id;
    S.chips.push({ id, x, y, w, h });
    plate(x, y, w, h, on && rd, !rd || lost);
    if (rd && !lost && !on && id !== 'shell') { V.ctx.globalAlpha = V.reduced ? 0.8 : 0.45 + 0.45 * Math.sin(S.t * 6); roundRect(x - 2, y - 2, w + 4, h + 4, 11); V.ctx.lineWidth = 3; V.ctx.strokeStyle = '#7ae582'; V.ctx.stroke(); V.ctx.globalAlpha = 1; }
    const ix = x + 18, iy = y + h / 2 - 2;
    drawOrderIcon(id, ix, iy, 17, lost ? '#7a6a5a' : OUT, S.dir[id]);
    text(ORDERS[id].short, x + 32 + (w - 36) / 2, y + 16, 12, lost ? '#8a7a6a' : OUT, 'center');
    if (id === 'shell') text('ready', x + 32 + (w - 36) / 2, y + 34, 10, '#2a8a3a', 'center', 800);
    else if (lost) { text('sunk', x + 32 + (w - 36) / 2, y + 34, 10, '#c0392b', 'center', 800); line(x + 8, y + 8, x + w - 8, y + h - 8, 3, 'rgba(230,57,70,.7)'); }
    else {
      const need = B.p.need[id], have = B.p.charge[id], pw = Math.min(9, (w - 42) / need - 2);
      for (let k = 0; k < need; k++) { const px = x + 34 + k * (pw + 2); roundRect(px, y + 30, pw, 7, 3); V.ctx.fillStyle = k < have ? (rd ? '#7ae582' : '#ff9f1c') : 'rgba(42,15,44,.25)'; V.ctx.fill(); }
    }
    if (on && rd && ORDERS[id].turns) label(S.dir[id] ? '↕' : '↔', x + w - 9, y + 9, 11, '#ffd166');
  });
}
function drawRoster() {
  const B = S.B, a = adm(), x = L.rx, y = L.fy - 2, w = L.rw, rows = 5, rh = Math.min(26, (L.fc * 10 - 18) / rows);
  label('THEIR FLEET', x + 2, y - 5, 9.5, '#fff7e8', 'left');
  B.e.ships.forEach((s, i) => {
    const ry = y + 4 + i * rh, sunk = s.sunk && !S.pend.e.size;
    roundRect(x, ry, w, rh - 4, 6); V.ctx.fillStyle = sunk ? 'rgba(42,15,44,.35)' : 'rgba(255,247,232,.85)'; V.ctx.fill(); V.ctx.lineWidth = 1.5; V.ctx.strokeStyle = OUT; V.ctx.stroke();
    const cell = Math.min(12, (w - 60) / 5);
    drawShip(s.id, s.len, x + 4, ry + (rh - 4 - cell) / 2, 0, cell, admiralPaint(a), { t: S.t, wreck: sunk ? 1 : 0 });
    if (sunk) line(x + 4, ry + (rh - 4) / 2, x + 4 + s.len * cell, ry + (rh - 4) / 2, 2, '#e63946');
    if (s.order) {
      const ox = x + w - 14, oy = ry + (rh - 4) / 2, lost = B.e.lost[s.order], rd = R.ready(B, 'e', s.order);
      ell(ox, oy, 9, 9, lost ? '#9a8a7a' : rd ? '#ff6b6b' : '#ffd166', 1.4); drawOrderIcon(s.order, ox, oy, 10);
      if (rd && !lost && !V.reduced) { V.ctx.globalAlpha = 0.5 + 0.5 * Math.sin(S.t * 8); V.ctx.strokeStyle = '#ff6b6b'; V.ctx.lineWidth = 2; V.ctx.beginPath(); V.ctx.arc(ox, oy, 12, 0, Math.PI * 2); V.ctx.stroke(); V.ctx.globalAlpha = 1; }
    }
  });
  const by = y + 4 + rows * rh + 4;
  if (by + 12 < V.H) label(`Turn ${B.p.stats.turns + 1}  ·  ${B.p.stats.shots ? Math.round((100 * B.p.stats.hits) / B.p.stats.shots) : 0}% on target`, x + w / 2, by + 6, 9.5, '#fff7e8');
}
function drawTurnPill() {
  const B = S.B; if (!B || B.over) return;
  const mine = B.turn === 'p' && !S.busy;
  const t = mine ? (S.sel === 'twin' ? `Pick ${2 - S.twin.length} more` : 'Your shot') : B.turn === 'e' ? `${adm().name.split(' ').pop()} is aiming` : 'Shells away';
  V.ctx.font = '900 12px system-ui, sans-serif';
  const w = V.ctx.measureText(t).width + 26, x = W / 2 - w / 2, y = L.deck - 8;
  roundRect(x, y + 2, w, 20, 10); V.ctx.fillStyle = OUT; V.ctx.fill();
  roundRect(x, y, w, 20, 10); V.ctx.fillStyle = mine ? '#7ae582' : '#fff7e8'; V.ctx.fill(); V.ctx.lineWidth = 2; V.ctx.strokeStyle = OUT; V.ctx.stroke();
  text(t, W / 2, y + 10.5, 12, OUT, 'center');
}
function drawAnims() {
  const c = V.ctx;
  for (const a of S.anims) {
    const k = clamp((S.t - a.t0) / a.dur, 0, 1);
    if (a.kind === 'shell') {
      const x = lerp(a.from[0], a.to[0], k), y = lerp(a.from[1], a.to[1], k) - Math.sin(k * Math.PI) * a.arc, s = (a.small ? 0.8 : 1) * (1 + Math.sin(k * Math.PI) * 0.6);
      ell(lerp(a.from[0], a.to[0], k), lerp(a.from[1], a.to[1], k), 3 * s, 1.5 * s, 'rgba(0,0,0,.25)');
      for (let j = 1; j <= 4; j++) { const kk = Math.max(0, k - j * 0.03), tx = lerp(a.from[0], a.to[0], kk), ty = lerp(a.from[1], a.to[1], kk) - Math.sin(kk * Math.PI) * a.arc; ell(tx, ty, 2.4 * s * (1 - j * 0.15), 2.4 * s * (1 - j * 0.15), `rgba(255,240,220,${0.35 - j * 0.07})`); }
      ell(x, y, 3.6 * s, 3.6 * s, '#2a2030', 1.2); ell(x - s, y - s, 1.2 * s, 1.2 * s, 'rgba(255,255,255,.6)');
    } else if (a.kind === 'torpedo') {
      const n = a.endI + 1, pos = k * n, [x0, y0] = cellOf(a.side, ...a.path[0]), cell = a.side === 'e' ? L.ec : L.fc;
      const sx = a.dir ? x0 : x0 - cell * 0.7, sy = a.dir ? y0 + cell * 0.7 : y0;
      const ex = a.dir ? x0 : sx + pos * cell + cell * 0.2, ey = a.dir ? sy - pos * cell - cell * 0.2 : y0;
      c.lineWidth = cell * 0.22; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
      c.save(); c.translate(ex, ey); c.rotate(a.dir ? -Math.PI / 2 : 0);
      roundRect(-cell * 0.4, -cell * 0.1, cell * 0.55, cell * 0.2, cell * 0.1); c.fillStyle = '#3a3a48'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
      c.restore();
      if (Math.random() < 0.5) F.bubbles(ex, ey, cell / 40, 1);
    } else if (a.kind === 'ping') {
      const [x, y] = cellOf(a.side, a.x, a.y), cell = a.side === 'e' ? L.ec : L.fc;
      for (let j = 0; j < 3; j++) { const kk = clamp(k * 1.4 - j * 0.2, 0, 1); if (kk <= 0 || kk >= 1) continue; c.globalAlpha = 1 - kk; c.lineWidth = 2.5; c.strokeStyle = '#bde0fe'; c.beginPath(); c.arc(x, y, cell * 1.8 * kk, 0, Math.PI * 2); c.stroke(); }
      c.globalAlpha = 1;
    }
  }
}
export function drawScene() {
  const c = V.ctx, H = V.H, a = adm();
  c.fillStyle = '#1e1430'; c.fillRect(0, 0, W, H);
  c.save();
  if (S.shake > 0 && !V.reduced) c.translate((Math.random() - 0.5) * S.shake * 9, (Math.random() - 0.5) * S.shake * 9);
  drawSea(0, L.hud, W, L.deck - L.hud + 4, a.sea, S.t, 0.7);
  drawWeatherBack(a.sea, S.t, W, H);
  if (S.mode === 'harbour') drawHarbour();
  else if (S.B) drawEnemyBoard();
  drawWeatherFront(a.sea, S.t, W, H, L.ey, L.ec * N);
  drawDeck(L.deck, W, H);
  if (S.mode === 'battle' && S.B) { drawOrders(); drawOwnBoard(); drawRoster(); drawTurnPill(); }
  drawAnims();
  F.drawParts();
  c.restore();
  drawHud(S.mode === 'harbour' ? `Next: ${a.name}` : null);
  if (S.red > 0 && !V.reduced) { const g = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); g.addColorStop(0, 'rgba(230,57,70,0)'); g.addColorStop(1, `rgba(230,57,70,${S.red * 0.45})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
}
function drawHarbour() {
  const bx = L.ex, by = L.ey, c = L.ec;
  drawBoard(bx, by, c, adm().sea, S.t);
  const load = SAVE.loadout;
  S.fleet.forEach((p, i) => {
    const def = SHIPS[i], drag = S.drag && S.drag.i === i;
    drawShip(def.id, def.len, bx + p.x * c, by + p.y * c, p.dir, c, PAINT.you, { t: S.t, bob: !drag, alpha: drag ? 0.85 : 1 });
    const o = def.slot >= 0 ? load[def.slot] : null;
    if (o) { const mx = bx + (p.x + (p.dir ? 0.5 : def.len / 2)) * c, my = by + (p.y + (p.dir ? def.len / 2 : 0.5)) * c; ell(mx, my, 11, 11, '#ffd166', 2); drawOrderIcon(o, mx, my, 13); }
  });
  if (S.drag && S.drag.ghost && !S.drag.ghost.ok) { const g = S.drag.ghost, d = SHIPS[S.drag.i]; drawShip(d.id, d.len, bx + g.x * c, by + g.y * c, S.fleet[S.drag.i].dir, c, PAINT.you, { ghost: true, bad: true }); }
}

// ---------- the title's sea ----------
let demoT = 0;
export function drawMenuScene(dt) {
  demoT += dt; S.t += dt;
  const c = V.ctx, H = V.H;
  drawSea(0, 0, W, H, 'reef', demoT, 0.8);
  F.updateParts(dt); weatherStep('reef', dt, demoT, W, H);
  drawWeatherBack('reef', demoT, W, H);
  const sx = ((demoT * 14 + 330) % (W + 260)) - 200;
  drawShip('flag', 5, sx, H * 0.72, 0, 30, PAINT.you, { t: demoT, bob: true });
  drawShip('ketch', 3, sx - 140, H * 0.8, 0, 26, PAINT.you, { t: demoT, bob: true });
  const ax = W + 60 - ((demoT * 10 + 120) % (W + 220));
  c.save(); c.translate(ax, H * 0.16); c.scale(-1, 1); drawShip('frigate', 4, 0, 0, 0, 26, admiralPaint(ADMIRALS[1]), { t: demoT, bob: true }); c.restore();
  F.drawParts();
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(20,10,40,.15)'); g.addColorStop(0.5, 'rgba(20,10,40,.35)'); g.addColorStop(1, 'rgba(20,10,40,.15)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
}

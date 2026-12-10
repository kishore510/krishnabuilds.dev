// Runs a night: steps the rules, turns their events into sound, particles,
// comic words, toasts and hints, and draws the alley and the HUD. Also the
// title screen's demo alley.
import { V, OUT, ell, label, roundRect, hexA, clamp, line, glow, star4, mix } from './gfx.js';
import { W, STEP, TILE, COLS, ROWS, HUD_H, BAR_H, MAZE_H, TUNE, BLOCKS, ITEMS, KEEPSAKES, HUNTERS, HINTS } from './data.js';
import * as R from './alley.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { SAVE, persist, coatDef } from './save.js';
import { mazeLayer, backdrop, drawBin, gateOf } from './scenery.js';
import { drawNib, drawPeek, drawDog, drawWarden, drawCat, drawMagpie, drawHunterMarks, drawItem, drawSnack, drawKeepsake, drawNibHead, spring, HUNTER_COLOR } from './art.js';

export const S = { n: null, acc: 0, shake: 0, flash: 0, banner: null, draw: {}, nib: null, onEnd: null, endT: -1, musicL: 0, musicHold: 0, mazeY: 100, res: 2, demo: null, demoT: 0, pocketPulse: 0, chaseT: 0 };
const $ = (id) => document.getElementById(id);
const T2 = TILE / 2;
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

// extra height on taller phones: some sky above the maze, the rest to the
// bottom bar, which then has room for the lookout (who's out tonight)
export function layout() {
  const extra = Math.max(0, V.H - HUD_H - BAR_H - MAZE_H);
  S.mazeY = HUD_H + Math.round(Math.min(extra * 0.4, 70));
  S.barY = S.mazeY + MAZE_H + 6;
}
const px = (c) => c * TILE + T2;
const py = (r) => S.mazeY + r * TILE + T2;

// ---------- a night ----------
export function startNight(start) {
  FX.clearParts();
  const n = R.newNight({ seed: (Date.now() & 0xffffff) | 1, start, have: SAVE.keepsakes });
  Object.assign(S, { n, acc: 0, shake: 0, flash: 0, draw: {}, endT: -1, musicL: 0, musicHold: 0, chaseT: 0, nib: newDraw() });
  layout();
  A.initAudio(); A.setHidden(false);
  drain();
}
function newDraw() { return { x: 0, y: 0, step: 0, tail: { a: Math.PI / 2, v: 0 }, squash: 0, lastDir: -1, munch: 0 }; }
function musicLevel() {
  const n = S.n; if (!n) return { L: 0, chase: 0 };
  if (n.boldT > 0) return { L: 3, chase: 0 };
  return { L: S.musicL, chase: S.chaseT > 0 ? Math.min(1, S.chaseT * 2) : 0 };
}

// ---------- hints and toasts ----------
let hintTimer = 0, toastTimer = 0;
export function hint(key, delay = 0) {
  if (SAVE.hintsSeen[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  setTimeout(() => { const el = $('hint'); if (!el) return; el.textContent = HINTS[key]; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 4600); }, delay);
}
export function toast(text, ms = 1900) { const el = $('toast'); if (!el) return; el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms); }

// ---------- events ----------
function hunterAt(id) { const h = S.n.hunters[id]; if (!h) return { x: W / 2, y: S.mazeY }; if (h.kind === 'magpie') return { x: px(h.x), y: py(h.y) }; const p = R.pos(h); return { x: px(p.x), y: py(p.y) }; }
function handle(e) {
  const n = S.n, def = R.blockDef(n);
  switch (e.type) {
    case 'block':
      S.banner = { kind: 'block', t: 0, name: def.name, note: def.note, loop: R.loopOf(n) };
      A.startSong(def.song, 'game', musicLevel); A.setHidden(false);
      if (!SAVE.hintsSeen.swipe) hint('swipe', 300);
      else if (n.bi % BLOCKS.length === 2) hint('magpie', 600);
      else if (n.bi % BLOCKS.length === 1) hint('cat', 600);
      break;
    case 'ready': A.sfx.ready(); S.banner = { kind: 'ready', t: 0 }; break;
    case 'go': A.sfx.go(); if (S.banner && S.banner.kind !== 'block') S.banner = null; FX.comic(W / 2, S.mazeY + MAZE_H / 2, 'GO!', '#7ae582', true); if (n.stats.blocks === 0 && !SAVE.hintsSeen.dog) hint('dog', 6000); break;
    case 'crumb': {
      A.sfx.crumb(e.chain); S.nib.munch = 0.18;
      if (!V.reduced && Math.random() < 0.5) FX.burst(px(e.c), py(e.r), def.pal.crumb, 2, 0.3);
      if (e.up) { A.sfx.chainUp(e.mult); toast(`Munch chain! Crumbs x${e.mult}`); FX.ring(px(e.c), py(e.r), def.pal.accent, false); }
      if (e.chain === 6) hint('chain', 200);
      break;
    }
    case 'snack': A.sfx.snack(); FX.popText(px(e.c), py(e.r) - 14, '+' + e.pts, '#ffd166', 15); FX.burst(px(e.c), py(e.r), '#ffd166', 16, 1); break;
    case 'feast': A.sfx.feast(); FX.comic(S.nib.x, S.nib.y - 36, 'FEAST!', '#ffd166', true); S.flash = 0.25; S.shake = Math.max(S.shake, 4); hint('snack', 200); break;
    case 'feastEnd': A.sfx.feastEnd(); break;
    case 'keepsakeShow': A.sfx.keepsakeShow(); hint('keepsake', 200); FX.ring(px(e.c), py(e.r), '#ffffff', true); break;
    case 'keepsake': {
      const ks = KEEPSAKES.find((k) => k.id === e.id);
      A.sfx.keepsake(); FX.popText(px(e.c), py(e.r) - 16, '+' + TUNE.keepsake, '#ffd166', 16); FX.burst(px(e.c), py(e.r), '#fff3b0', 16, 1);
      toast(e.first ? `New keepsake for the den: ${ks.name}!` : `${ks.name} again: +${TUNE.keepsake}`, 2400);
      if (e.first) FX.confetti(W);
      break;
    }
    case 'itemShow': A.sfx.itemShow(); FX.ring(px(e.c), py(e.r), '#ffffff', false); break;
    case 'item': A.sfx.item(); S.pocketPulse = 1; toast(`${ITEMS[e.item].name}: ${ITEMS[e.item].how}`, 2600); hint('item', 2700); break;
    case 'use':
      if (e.item === 'banger') A.sfx.fuse();
      if (e.item === 'pepper') { A.sfx.pepper(); FX.comic(S.nib.x, S.nib.y - 30, 'HOT!', '#ff4d4d', false); }
      if (e.item === 'bait') { A.sfx.bait(); }
      if (e.item === 'brolly') A.sfx.brolly();
      break;
    case 'bang': {
      const x = px(e.x), y = py(e.y);
      A.sfx.bang(); if (e.hit.length) A.sfx.stun();
      S.shake = Math.max(S.shake, 9); S.flash = 0.5;
      FX.ring(x, y, '#ffe66d', true); FX.burst(x, y, '#ffcf5a', 26, 1.5); FX.sparks(x, y, '#ff6b3d', 14);
      FX.comic(x, y - 30, 'BANG!', '#ff4d4d', true);
      if (e.hit.length) hint('stun', 500);
      break;
    }
    case 'pinch': {
      const x = px(e.x), y = py(e.y);
      A.sfx.pinch(Math.min(3, S.n.pinchChain - 1));
      FX.popText(x, y - 24, '+' + e.pts, '#ffd166', 17); FX.comic(x, y - 44, 'PINCHED!', '#2ec4b6', true);
      FX.shards(x, y - 10, e.kind === 'dog' ? '#4ea8de' : e.kind === 'warden' ? '#26335a' : '#ffd166', 8);
      break;
    }
    case 'spot': {
      const h = hunterAt(e.id);
      if (e.kind === 'dog') A.sfx.bark(); else if (e.kind === 'warden') A.sfx.whistle(); else A.sfx.meow();
      FX.comic(clamp(h.x, 60, W - 60), h.y - 34, e.kind === 'dog' ? 'WOOF!' : e.kind === 'warden' ? 'OI!' : 'MRRAW!', '#ff4d4d', false);
      hint('seen', 300); hint(e.kind, 4800);
      break;
    }
    case 'lost': A.sfx.huh(); break;
    case 'crouch': A.sfx.hiss(); break;
    case 'pounce': A.sfx.pounce(); break;
    case 'mark': A.sfx.caw(); hint('magpie', 0); break;
    case 'land': A.sfx.land(); S.shake = Math.max(S.shake, 3); FX.burst(px(e.c), py(e.r), '#1c1a2a', 8, 0.7); FX.burst(px(e.c), py(e.r), '#f4f6ff', 5, 0.6); break;
    case 'hide': A.sfx.hide(); A.setHidden(true); hint('bin'); if (e.seen) { toast('They saw you go in...'); hint('hideSeen', 500); } break;
    case 'unhide': A.sfx.unhide(e.pew); A.setHidden(false); if (e.pew) FX.comic(px(e.c), py(e.r) - 26, 'PEW!', '#7ae582', true); break;
    case 'pipe': A.sfx.pipe(); hint('pipe'); FX.burst(px(e.from[1]), py(e.from[0]), '#9fd8ff', 8, 0.6); FX.burst(px(e.to[1]), py(e.to[0]), '#9fd8ff', 8, 0.6); break;
    case 'caught': {
      A.sfx.caught(); S.shake = Math.max(S.shake, 8); S.flash = 0.35; A.setHidden(false);
      FX.comic(S.nib.x, S.nib.y - 36, e.kind === 'magpie' ? 'SNATCHED!' : 'CAUGHT!', '#ff4d4d', true);
      S.banner = { kind: 'caught', t: 0, last: e.last };
      break;
    }
    case 'gate': A.sfx.gate(); toast('Every crumb gone: the gate is open! Run!', 2400); hint('gate', 2400); FX.ring(px(e.c), py(e.r), '#7ae582', true); break;
    case 'clear':
      A.sfx.clear(); FX.confetti(W);
      S.banner = { kind: 'clear', t: 0, bonus: e.bonus, unseen: e.unseen };
      if (n.bi + 1 > SAVE.reached && n.bi + 1 < BLOCKS.length) { SAVE.reached = n.bi + 1; persist(); }
      break;
    case 'brollyPop': A.sfx.brollyPop(); FX.comic(S.nib.x, S.nib.y - 30, 'POP!', '#ff4d6d', true); break;
    case 'eat': A.sfx.munch(); break;
    case 'over': A.sfx.over(); S.endT = 1.3; break;
  }
}
function drain() { const n = S.n; for (const e of n.events) handle(e); n.events.length = 0; }

// ---------- update ----------
export function update(dt) {
  const n = S.n; if (!n) return;
  S.acc += dt;
  let steps = 0;
  while (S.acc >= STEP && steps < 12) { S.acc -= STEP; steps++; if (!n.over) R.step(n); drain(); }
  if (S.acc > STEP * 12) S.acc = 0;
  // music: up quickly with the chain, down slowly
  const want = n.chain >= TUNE.chainX3 ? 3 : n.chain >= TUNE.chainX2 ? 2 : n.chain >= 5 ? 1 : 0;
  if (want >= S.musicL) { S.musicL = want; S.musicHold = 2.2; } else if ((S.musicHold -= dt) <= 0) { S.musicL = Math.max(want, S.musicL - 1); S.musicHold = 1.2; }
  const chasing = n.phase === 'play' && n.hunters.some((h) => h.state === 'chase' || h.state === 'crouch' || h.state === 'pounce' || (h.kind === 'magpie' && h.state === 'mark'));
  S.chaseT = chasing ? Math.min(1, S.chaseT + dt) : Math.max(0, S.chaseT - dt * 0.5);
  updateDraw(n, dt);
  FX.updateParts(dt);
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 30);
  if (S.flash > 0) S.flash -= dt;
  if (S.pocketPulse > 0) S.pocketPulse -= dt * 2;
  if (S.banner) { S.banner.t += dt; if ((S.banner.kind === 'block' && S.banner.t > 2.4) || (S.banner.kind === 'ready' && S.banner.t > 1.8)) S.banner = null; }
  if (n.pepperT > 0 && !V.reduced && Math.random() < 0.5) FX.burst(S.nib.x, S.nib.y + 6, '#ff9f1c', 1, 0.2);
  if (S.endT > 0) { S.endT -= dt; if (S.endT <= 0 && S.onEnd) { const cb = S.onEnd; S.endT = -1; cb(n); } }
}

function updateDraw(n, dt) {
  const p = n.p, d = S.nib, P = R.pos(p);
  const nx = px(P.x), ny = py(P.y);
  const moved = Math.hypot(nx - d.x, ny - d.y);
  if (moved > TILE * 2) d.step = 0; else d.step += moved / TILE;
  d.x = nx; d.y = ny;
  if (d.lastDir !== p.face) { if (d.lastDir >= 0) d.squash = 0.18; d.lastDir = p.face; }
  d.squash *= Math.pow(0.002, dt);
  spring(d.tail, Math.atan2(-DY[p.face], -DX[p.face]), dt);
  if (d.munch > 0) d.munch -= dt;
  for (const h of n.hunters) {
    if (h.kind === 'magpie') continue;
    const hd = S.draw[h.id] || (S.draw[h.id] = newDraw());
    const q = R.pos(h), hx = px(q.x), hy = py(q.y);
    const mv = Math.hypot(hx - hd.x, hy - hd.y);
    hd.moving = mv > 0.05 && h.state !== 'stunned';
    if (mv > TILE * 2) hd.step = 0; else hd.step += mv / TILE;
    hd.x = hx; hd.y = hy;
    spring(hd.tail, Math.atan2(-DY[h.dir], -DX[h.dir]), dt, 40, 7);
  }
}

// ---------- draw ----------
export function drawScene() {
  const c = V.ctx, n = S.n; if (!n) return;
  const def = R.blockDef(n);
  c.save();
  if (S.shake > 0 && !V.reduced) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  drawAlley(n, def, false);
  c.restore();
  drawHUD(n, def);
  drawBanner(n, def);
  if (S.flash > 0 && !V.reduced) { c.fillStyle = `rgba(255,255,255,${S.flash * 0.6})`; c.fillRect(0, 0, W, V.H); }
}

function drawAlley(n, def, demo) {
  const c = V.ctx, t = n.time, beat = demo ? 0 : A.pulse();
  c.drawImage(backdrop(def, V.H, S.mazeY, S.res), 0, 0, W, V.H);
  c.drawImage(mazeLayer(def, S.res), 0, S.mazeY, W, MAZE_H);
  // the gate
  const [gr, gc] = gateOf(def), gx = px(gc), gy = py(gr);
  if (n.gateOpen) {
    glow(gx, gy, 34 + beat * 6, '#7ae582', 0.55);
    for (const s of [-1, 1]) { c.save(); c.translate(gx + s * 12, gy - 10); c.rotate(s * -1.1); roundRect(-1, 0, 4, 18, 1); c.fillStyle = '#a8743a'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); c.restore(); }
    const a = Math.sin(t * 6) * 3;
    c.save(); c.translate(gx, gy + 18 + a); c.beginPath(); c.moveTo(-7, 5); c.lineTo(0, -4); c.lineTo(7, 5); c.lineWidth = 4; c.strokeStyle = '#7ae582'; c.lineCap = 'round'; c.stroke(); c.restore();
  } else {
    for (let i = 0; i < 3; i++) { roundRect(gx - 11 + i * 7.6, gy - 11, 7, 22, 1.5); c.fillStyle = i % 2 ? '#8a5a32' : '#a8743a'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); }
    line(gx - 11, gy - 4, gx + 11, gy - 4, 2.4, '#5a3a22'); line(gx - 11, gy + 5, gx + 11, gy + 5, 2.4, '#5a3a22');
    ell(gx, gy + 1, 3, 3.4, '#c0c8d8', 1.6);
  }
  // crumbs and snacks
  const P = def.pal, cr = 2.2 + beat * 0.6;
  c.fillStyle = P.crumb;
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
    const k = n.crumbs[r * COLS + cc];
    if (k === 1) { const x = px(cc), y = py(r); c.beginPath(); c.arc(x, y, cr, 0, Math.PI * 2); c.fill(); }
  }
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) if (n.crumbs[r * COLS + cc] === 2) drawSnack(def.snack, px(cc), py(r), t + cc);
  // scent wisps while a dog has his nose down
  if (n.hunters.some((h) => h.state === 'sniff')) {
    c.fillStyle = hexA('#c8f7a8', 0.18);
    for (let k = 0; k < n.scent.length; k++) { const age = n.time - n.scent[k]; if (age < TUNE.scentLife) { const r = Math.floor(k / COLS), cc = k % COLS; c.globalAlpha = 1 - age / TUNE.scentLife; ell(px(cc), py(r) + Math.sin(t * 3 + k) * 2, 4, 3, hexA('#c8f7a8', 0.35)); } }
    c.globalAlpha = 1;
  }
  // items, the keepsake, the bait and a lit banger
  for (const it of n.items) { const y = py(it.r) + Math.sin(t * 4) * 2; glow(px(it.c), y, 18, '#ffffff', 0.35 + beat * 0.15); ell(px(it.c), py(it.r) + 7, 7, 2.6, 'rgba(0,0,0,0.3)'); drawItem(it.kind, px(it.c), y - 2, 1, t); }
  if (n.keepsake) { const y = py(n.keepsake.r) + Math.sin(t * 3) * 2; glow(px(n.keepsake.c), y, 20, '#fff3b0', 0.5); drawKeepsake(KEEPSAKES.find((k) => k.block === def.id).id, px(n.keepsake.c), y, t, 0.9); }
  if (n.bait) drawItem('bait', px(n.bait.c), py(n.bait.r) + 4, 0.9, t);
  if (n.bang) { drawItem('banger', px(n.bang.x), py(n.bang.y) + 4, 0.9, t); glow(px(n.bang.x), py(n.bang.y), 20, '#ffcf5a', 0.6); }
  // the warden's lantern
  for (const h of n.hunters) if (h.kind === 'warden' && !['stunned', 'home'].includes(h.state)) lantern(n, h, t);
  // Jinx's mark
  for (const h of n.hunters) if (h.kind === 'magpie' && h.state === 'mark') {
    const x = px(h.tx), y = py(h.ty), k = Math.max(0, h.stateT) / HUNTERS.magpie.warn;
    c.globalAlpha = 0.85; c.strokeStyle = '#ff4d4d'; c.lineWidth = 3; c.setLineDash([5, 4]); c.beginPath(); c.arc(x, y, 6 + k * 14, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    ell(x, y + 2, 10 * (1 - k) + 3, 4 * (1 - k) + 1.5, 'rgba(0,0,0,0.4)');
    line(x - 5, y - 5, x + 5, y + 5, 3, '#ff4d4d'); line(x + 5, y - 5, x - 5, y + 5, 3, '#ff4d4d');
    c.globalAlpha = 1;
  }
  // actors, back to front
  const list = [];
  for (const h of n.hunters) if (h.kind !== 'magpie' && S.draw[h.id]) list.push({ y: S.draw[h.id].y, f: () => drawHunter(h, t) });
  list.push({ y: S.nib.y, f: () => drawNibNow(n, t) });
  list.sort((a, b) => a.y - b.y).forEach((a) => a.f());
  // Jinx, above everything
  for (const h of n.hunters) if (h.kind === 'magpie') {
    const alt = h.state === 'ground' ? 0 : h.state === 'mark' ? 30 : h.state === 'leave' ? 30 : 6;
    drawMagpie(px(h.x), py(h.y) + (h.state === 'perch' ? 6 : 0), alt, t, h.state, h.state !== 'perch' && h.state !== 'ground');
  }
  FX.drawParts();
  // a chase tints the edges
  if (S.chaseT > 0 && !demo) {
    const g = c.createRadialGradient(W / 2, S.mazeY + MAZE_H / 2, MAZE_H * 0.4, W / 2, S.mazeY + MAZE_H / 2, MAZE_H * 0.8);
    g.addColorStop(0, 'rgba(255,40,60,0)'); g.addColorStop(1, `rgba(255,40,60,${0.18 * S.chaseT * (0.7 + beat * 0.3)})`);
    c.fillStyle = g; c.fillRect(0, S.mazeY, W, MAZE_H);
  }
  if (n.p.hidden && !demo) { c.fillStyle = 'rgba(10,8,30,0.28)'; c.fillRect(0, S.mazeY, W, MAZE_H); }
}

function lantern(n, h, t) {
  const c = V.ctx, q = R.pos(h), d = h.dir;
  let len = 0, r = h.r, cc = h.c;
  for (let i = 0; i < HUNTERS.warden.sight; i++) { r += DY[d]; cc += DX[d]; if (R.tileAt(n.m, r, cc) === '#') break; len++; }
  len += 0.4 - (DX[d] * (q.x - h.c) + DY[d] * (q.y - h.r));
  if (len <= 0) return;
  const x0 = px(q.x) + DX[d] * 10, y0 = py(q.y) + DY[d] * 8;
  const x1 = x0 + DX[d] * len * TILE, y1 = y0 + DY[d] * len * TILE;
  const ox = DY[d] * 1, oy = DX[d] * 1;
  const g = c.createLinearGradient(x0, y0, x1, y1);
  const k = h.state === 'chase' ? 0.42 : 0.3;
  g.addColorStop(0, `rgba(255,220,130,${k})`); g.addColorStop(1, 'rgba(255,220,130,0)');
  c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath();
  c.moveTo(x0 + ox * 4, y0 + oy * 4); c.lineTo(x1 + ox * 11, y1 + oy * 11); c.lineTo(x1 - ox * 11, y1 - oy * 11); c.lineTo(x0 - ox * 4, y0 - oy * 4); c.closePath(); c.fill();
  c.restore();
}

const HUNTER_SCALE = 1.25;
function drawHunter(h, t) {
  const d = S.draw[h.id], c = V.ctx; d.t = t + h.id;
  const n = S.n, scared = h.state === 'scared';
  // a ring on the ground in the hunter's colour: red and pulsing in a
  // chase, gold while Nib is bold (flickering as the feast runs out)
  let ring = HUNTER_COLOR[h.kind], a = 0.75, pulse = 0;
  if (h.state === 'chase' || h.state === 'crouch' || h.state === 'pounce') { ring = '#ff3b4e'; pulse = 0.5 + 0.5 * Math.sin(t * 14); a = 0.95; }
  if (scared) { ring = n.boldT < 2 && Math.floor(t * 8) % 2 ? HUNTER_COLOR[h.kind] : '#ffd166'; a = 0.95; }
  if (h.state === 'home' || h.state === 'stunned') a = 0.35;
  c.save(); c.globalAlpha = a * (scared ? 0.6 : 0.35); ell(d.x, d.y + 8, (scared ? 16 : 14) + pulse * 2, (scared ? 7 : 6) + pulse, ring);
  c.globalAlpha = a; c.lineWidth = 2.2; c.strokeStyle = ring; c.beginPath(); c.ellipse(d.x, d.y + 8, (scared ? 16 : 14) + pulse * 2, (scared ? 7 : 6) + pulse, 0, 0, Math.PI * 2); c.stroke(); c.restore();
  c.save();
  if (h.state === 'home') c.globalAlpha = 0.6;
  const j = scared ? Math.sin(t * 50 + h.id) * 1.2 : 0;
  c.translate(d.x + j, d.y + 8); c.scale(HUNTER_SCALE, HUNTER_SCALE); c.translate(-d.x, -d.y - 8);
  if (h.kind === 'dog') drawDog(h, d); else if (h.kind === 'warden') drawWarden(h, d); else drawCat(h, d);
  c.restore();
  drawHunterMarks(h, d.x, d.y - 4, t);
}

function drawNibNow(n, t) {
  const p = n.p, d = S.nib;
  if (p.hidden) { drawPeek(d.x, d.y, t, p.hideT, TUNE.hideMax); return; }
  if (n.phase === 'caught') {
    // flattened and dizzy
    const k = 1 - Math.max(0, n.phaseT) / TUNE.caughtT;
    V.ctx.save(); V.ctx.translate(d.x, d.y); V.ctx.rotate(Math.sin(t * 20) * 0.3 * (1 - k)); V.ctx.translate(-d.x, -d.y);
    drawNib({ x: d.x, y: d.y, face: p.face, moving: false, step: 0, t, squash: -0.3 * k, coat: coatDef(), scared: true, tail: d.tail });
    V.ctx.restore();
    for (let i = 0; i < 3; i++) { const a = t * 5 + (i * Math.PI * 2) / 3; star4(d.x + Math.cos(a) * 11, d.y - 16 + Math.sin(a) * 4, 3.6, '#ffe66d', a); }
    return;
  }
  if (n.boldT > 0) {
    // bold: a gold glow, and a ring that runs down with the feast
    const c = V.ctx, k = n.boldT / R.boldTime(n), warn = n.boldT < 2 && Math.floor(t * 8) % 2;
    glow(d.x, d.y, 30, '#ffd166', warn ? 0.25 : 0.55);
    c.save(); c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = warn ? '#ffffff' : '#ffd166';
    c.beginPath(); c.arc(d.x, d.y, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); c.stroke(); c.restore();
  }
  if (n.invulnT > 0 && n.phase === 'play' && Math.floor(t * 12) % 2) V.ctx.globalAlpha = 0.55;
  drawNib({ x: d.x, y: d.y, face: p.face, moving: p.moving, step: d.step, t, squash: d.squash, coat: coatDef(), pepper: n.pepperT > 0, brolly: n.brollyT > 0, tail: d.tail, munch: d.munch, scared: n.hunters.some((h) => h.state === 'chase' && h.sees) && Math.floor(t * 3) % 4 === 0 });
  V.ctx.globalAlpha = 1;
}

// ---------- HUD ----------
function drawHUD(n, def) {
  const c = V.ctx, P = def.pal;
  // top strip
  c.fillStyle = mix(P.sky[0], '#000000', 0.45); c.fillRect(0, 0, W, HUD_H);
  line(0, HUD_H - 1, W, HUD_H - 1, 2, OUT);
  for (let i = 0; i < TUNE.maxLives; i++) {
    V.ctx.globalAlpha = i < n.lives ? 1 : 0.22;
    drawNibHead(18 + i * 22, 20, 9, coatDef());
  }
  V.ctx.globalAlpha = 1;
  label(n.score.toLocaleString('en-GB'), W / 2, 20, 22, '#ffd166');
  const loop = R.loopOf(n);
  label(def.name + (loop ? ` · round ${loop + 1}` : ''), W / 2, 42, 11, '#fff7e8', 'center', 800);
  // the crumbs left, as a bar
  const f = 1 - n.left / Math.max(1, n.total);
  roundRect(8, HUD_H - 13, 74, 8, 4); c.fillStyle = 'rgba(0,0,0,0.4)'; c.fill();
  if (f > 0) { roundRect(8, HUD_H - 13, Math.max(8, 74 * f), 8, 4); c.fillStyle = n.gateOpen ? '#7ae582' : P.crumb; c.fill(); }
  roundRect(8, HUD_H - 13, 74, 8, 4); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  // bottom bar
  const by = V.H - BAR_H;
  if (by - S.barY >= 56) lookout(n, def, S.barY, by - S.barY);
  c.fillStyle = mix(P.ground, '#000000', 0.5); c.fillRect(0, by, W, BAR_H);
  line(0, by + 1, W, by + 1, 2, OUT);
  // the munch chain
  const mult = n.chain >= TUNE.chainX3 ? 3 : n.chain >= TUNE.chainX2 ? 2 : 1;
  const next = mult === 1 ? TUNE.chainX2 : mult === 2 ? TUNE.chainX3 : TUNE.chainX3;
  const prev = mult === 1 ? 0 : mult === 2 ? TUNE.chainX2 : TUNE.chainX3;
  label('MUNCH', 16, by + 22, 11, '#fff7e8', 'left', 900);
  label('x' + mult, 82, by + 22, 16, mult > 1 ? '#7ae582' : '#fff7e8', 'left');
  const cf = mult === 3 ? 1 : clamp((n.chain - prev) / (next - prev), 0, 1);
  const fade = n.chain ? clamp(1 - n.chainT / TUNE.chainGap, 0.35, 1) : 0.35;
  roundRect(16, by + 36, 150, 12, 6); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill();
  if (cf > 0 && n.chain) { c.globalAlpha = fade; roundRect(16, by + 36, Math.max(12, 150 * cf), 12, 6); c.fillStyle = mult === 3 ? '#ff9ff0' : mult === 2 ? '#7ae582' : '#ffd166'; c.fill(); c.globalAlpha = 1; }
  roundRect(16, by + 36, 150, 12, 6); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  if (n.pepperT > 0) label(`🌶 ${Math.ceil(n.pepperT)}`, 190, by + 42, 12, '#ff9f1c', 'left');
  if (n.brollyT > 0) label(`☂ ${Math.ceil(n.brollyT)}`, 190, by + 22, 12, '#ff8fab', 'left');
  if (n.p.hidden) { const k = n.p.hideT / TUNE.hideMax; label('HIDDEN', 196, by + 22, 11, '#c8f7a8', 'left', 900); roundRect(196, by + 36, 70, 10, 5); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill(); roundRect(196, by + 36, Math.max(10, 70 * (1 - k)), 10, 5); c.fillStyle = k > 0.6 ? '#a8e06a' : '#c8f7ff'; c.fill(); roundRect(196, by + 36, 70, 10, 5); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); }
  // the pocket
  const pxx = W - 42, pyy = by + BAR_H / 2 + 1, pr = 25 + Math.max(0, S.pocketPulse) * 4;
  ell(pxx, pyy + 3, pr, pr, OUT);
  ell(pxx, pyy, pr, pr, n.pocket ? '#ffd166' : '#5a4a6a', 3);
  if (n.pocket) drawItem(n.pocket, pxx, pyy + 1, 1.35, n.time);
  else label('pocket', pxx, pyy, 9, '#c9bcd9', 'center', 800);
  const btn = $('pocketBtn');
  if (btn) { const lbl = n.pocket ? `Use ${ITEMS[n.pocket].name}` : 'Pocket (empty)'; if (btn.getAttribute('aria-label') !== lbl) btn.setAttribute('aria-label', lbl); }
}

// the lookout: each hunter out tonight and what it's up to
const MOOD = { scared: 'RUNNING!', wait: 'waiting', patrol: 'on patrol', sniff: 'sniffing', chase: 'CHASING', search: 'searching', tired: 'puffed out', stunned: 'dazed', home: 'sulking home', rest: 'resting', bait: 'smells food', eat: 'munching', crouch: 'crouching', pounce: 'POUNCE', perch: 'perched', mark: 'DIVING', ground: 'landed', leave: 'flying off' };
function lookout(n, def, y, h) {
  const c = V.ctx, list = n.hunters, P = def.pal;
  roundRect(8, y, W - 16, h - 8, 14); c.fillStyle = hexA('#000000', 0.35); c.fill(); c.lineWidth = 2; c.strokeStyle = hexA('#ffffff', 0.15); c.stroke();
  label('OUT TONIGHT', 20, y + 13, 9, hexA('#ffffff', 0.7), 'left', 900);
  const cw = (W - 32) / Math.max(3, list.length), cy = y + Math.min(h - 26, 44);
  list.forEach((hh, i) => {
    const x = 16 + cw * i + cw / 2, def2 = HUNTERS[hh.kind], hot = ['chase', 'crouch', 'pounce', 'mark'].includes(hh.state);
    if (hot) glow(x, cy - 4, 26, '#ff4d4d', 0.35 + 0.2 * Math.sin(n.time * 10));
    if (hh.kind !== 'magpie') { c.save(); c.globalAlpha = 0.9; c.lineWidth = 2; c.strokeStyle = hh.state === 'scared' ? '#ffd166' : HUNTER_COLOR[hh.kind]; c.beginPath(); c.ellipse(x, cy + 3, 13, 5, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
    const d = { x, y: cy - 4, t: n.time + i, step: 0, moving: false, tail: null };
    const fake = Object.assign({}, hh, { dir: 2, state: hh.state === 'stunned' ? 'stunned' : hh.state === 'crouch' ? 'crouch' : 'patrol' });
    c.save(); c.translate(x, cy - 4); c.scale(0.8, 0.8); c.translate(-x, -(cy - 4));
    if (hh.kind === 'dog') drawDog(fake, d); else if (hh.kind === 'warden') drawWarden(fake, d); else if (hh.kind === 'cat') drawCat(fake, d); else drawMagpie(x, cy, 0, n.time, 'perch', false);
    c.restore();
    label(def2.name, x, cy + 18, 10, '#fff7e8', 'center', 900);
    label(MOOD[hh.state] || hh.state, x, cy + 31, 9, hot ? '#ff8fab' : hh.state === 'scared' ? '#ffd166' : hexA('#ffffff', 0.65), 'center', 800);
  });
}

function drawBanner(n, def) {
  const b = S.banner; if (!b) {
    if (n.phase === 'clear') { /* drawn below */ } else return;
  }
  const c = V.ctx, cy = S.mazeY + MAZE_H / 2;
  if (b && b.kind === 'block') {
    const a = Math.min(1, b.t * 4, (2.4 - b.t) * 3);
    c.globalAlpha = clamp(a, 0, 1);
    roundRect(30, cy - 52, W - 60, 92, 18); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
    label(`BLOCK ${b.loop * BLOCKS.length + (n.bi % BLOCKS.length) + 1}`, W / 2, cy - 30, 11, def.pal.roof[1], 'center', 900);
    label(b.name, W / 2, cy - 6, 26, def.pal.accent);
    label(b.loop ? 'Round ' + (b.loop + 1) + ': hotter than before' : b.note, W / 2, cy + 22, 12, '#2a0f2c', 'center', 700);
    c.globalAlpha = 1;
  } else if (b && b.kind === 'ready') {
    label('Ready...', W / 2, cy, 26, '#fff7e8');
  } else if (b && b.kind === 'caught' && n.phase === 'caught') {
    if (b.last) label('Last life!', W / 2, cy + 40, 16, '#ff8fab');
  }
  if (n.phase === 'clear') {
    const t = TUNE.clearT - n.phaseT, a = clamp(t * 4, 0, 1);
    c.globalAlpha = a;
    roundRect(26, cy - 58, W - 52, 112, 18); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
    label('OUT THE GATE!', W / 2, cy - 30, 26, '#2ec4b6');
    const bb = S.banner && S.banner.kind === 'clear' ? S.banner : { bonus: 0 };
    label(`+${bb.bonus} getaway bonus`, W / 2, cy + 2, 14, '#2a0f2c', 'center', 800);
    label(bb.unseen ? 'Never spotted! A true bandit.' : n.lives >= TUNE.maxLives ? 'Lives full' : 'One life back', W / 2, cy + 26, 12, '#6a4a7a', 'center', 700);
    c.globalAlpha = 1;
  }
}

// ---------- the title's demo alley ----------
let demoWant = 0;
export function drawMenuScene(dt) {
  const c = V.ctx;
  if (!S.demo || S.demo.bi !== (S.demoBlock || 0)) {
    S.demo = R.newNight({ seed: 7, start: S.demoBlock || 0 }); S.demo.phase = 'play'; S.demo.events.length = 0;
    S.nibDemo = newDraw(); S.demoT = 0; layout();
  }
  const n = S.demo;
  S.demoT += dt;
  // wander: a new way at random every so often, and nobody is ever caught
  demoWant -= dt;
  if (demoWant <= 0) { R.setWant(n, Math.floor(Math.random() * 4)); demoWant = 0.35 + Math.random() * 0.5; }
  n.invulnT = 1e9;
  for (let i = 0; i < Math.min(6, Math.round(dt / STEP)); i++) R.step(n);
  n.events.length = 0;
  if (n.left < n.total * 0.4 || n.phase !== 'play') { S.demo = null; return; }
  const keep = S.n, keepNib = S.nib; S.n = n; S.nib = S.nibDemo;
  updateDraw(n, dt);
  drawAlley(n, R.blockDef(n), true);
  S.n = keep; S.nib = keepNib;
  c.fillStyle = 'rgba(20,10,40,0.45)'; c.fillRect(0, 0, W, V.H);
}
export { drawBin };

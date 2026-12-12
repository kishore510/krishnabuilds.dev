// Runs a night: steps the rules, turns their events into sound, pictures and
// hints, and draws the stall (tickets, ingredients, the knife's trail, the
// counter and its HUD). Also the title's backdrop, with things tossed up
// behind the menu.
import { V, OUT, clamp, roundRect, hexA } from './gfx.js';
import { W, ING, ING_KEYS, CUTS, TICKET_W, LINE_H, RAIL_Y, COUNTER, NIGHT, HINTS, slotX } from './data.js';
import * as R from './rules.js';
import { DRAW, drawPiece, drawIcon } from './art.js';
import { drawBack, drawCounter, drawLive, marketFor } from './scenery.js';
import * as FX from './fx.js';
import * as A from './audio.js';
import { SAVE, persist } from './save.js';

export const S = { n: null, night: 1, market: marketFor(1), acc: 0, trail: [], lastHot: -9, hooks: { over: null }, overAt: 0 };
const TRAIL_MS = 150;
const $ = (id) => document.getElementById(id);

export function startNight({ menu, seed, night }) {
  S.night = night; S.market = marketFor(night);
  S.n = R.newNight({ menu, served: SAVE.served, seed, H: V.H });
  S.acc = 0; S.trail = []; S.lastHot = -9; S.overAt = 0; FX.reset();
  A.startSong(night - 1, 'play');
  if (SAVE.nights < 2) showHint('start', true);
}
export function endNight() { S.n = null; }

// ---------- hints ----------
let hintTimer = 0;
export function showHint(key, always) {
  if (!always && SAVE.hintsSeen[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  const el = $('hint'); el.textContent = HINTS[key]; el.classList.add('show');
  clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 3600);
}

// ---------- input ----------
let last = null;
export function pointerDown(x, y, t) {
  const n = S.n; if (!n || n.over) return;
  R.beginSwipe(n);
  if (R.tap(n, x, y)) S.trail = [];
  last = { x, y, t, w: 0 };
  S.trail = [{ x, y, t: performance.now() }];
}
export function pointerMove(x, y, t) {
  const n = S.n; if (!n || !last || n.over) return;
  const dt = Math.max(1, t - last.t) / 1000, sp = Math.hypot(x - last.x, y - last.y) / dt;
  R.cutSegment(n, last.x, last.y, x, y, dt);
  S.trail.push({ x, y, t: performance.now() });
  if (sp > 900 && t - last.w > 170) { A.sfx.whoosh(); last.w = t; }
  last = { x, y, t, w: last.w };
}
export function pointerUp() { last = null; }

// ---------- events into sound and pictures ----------
function handle(e) {
  const n = S.n;
  switch (e.type) {
    case 'ticket': A.sfx.ticketIn(); break;
    case 'throw': A.sfx.throwUp(); break;
    case 'cut': FX.juice(e.x, e.y, ING[e.ing].juice, e.dx, e.dy, e.frac); A.sfx.chop(1 + Math.random() * 0.2); FX.shake(2.5); break;
    case 'waste':
      A.sfx[e.kind === 'cracked' ? 'crack' : 'waste'](); FX.shake(7);
      FX.text(e.x, e.y - 34, e.kind === 'cracked' ? 'Cracked! −2' : 'Wasted −2', '#ff8a8a', 19);
      if (e.kind === 'cracked') FX.juice(e.x, e.y, '#ffc21a', 0, 1, 1.4);
      break;
    case 'dicecut': A.sfx.dice(e.n); FX.text(e.x + (e.x < W / 2 ? 50 : -50), e.y - 44, `DICE ${e.n}/3`, '#ffb0e0', 20, 0.6); break;
    case 'served':
      A.sfx.served(n.swipe.chain);
      if (e.cut === 'whole') { A.sfx.catchEgg(); FX.sparkle(e.x, e.y, '#7fd6ff'); FX.text(e.x, e.y - 36, 'Caught!', '#c8f0ff', 22, 0.7); }
      else if (e.diced) { FX.cubes(e.x, e.y, ING[e.ing].juice); FX.text(e.x, e.y - 36, 'Diced!', '#ff9ad0', 26, 0.9); }
      else FX.text(e.x, e.y - 36, ['Chop!', 'Nice!', 'Clean!'][Math.floor(Math.random() * 3)], '#fff', 22, 0.7);
      S.lastHot = n.t;
      break;
    case 'chain': A.sfx.chain(e.n); FX.text(e.x, e.y - 64, `${e.word} +${e.bonus}`, '#ffd24a', 24, 1.1); if (e.n >= 3) S.lastHot = n.t + 3; break;
    case 'land': A.sfx.land(e.l.done); e.l.pop = 1; break;
    case 'done':
      A.sfx.done(e.tk.vip); FX.confetti(slotX(e.tk.slot), RAIL_Y + 30);
      FX.text(slotX(e.tk.slot), RAIL_Y + 140, `+${e.base}  tip +${e.tip}`, e.tk.vip ? '#ffd24a' : '#ffe9a8', 18, 1.3);
      break;
    case 'walk': A.sfx.walk(); FX.text(slotX(e.tk.slot), RAIL_Y + 110, 'Walked off!', '#ff7a7a', 20, 1.2); FX.shake(5); break;
    case 'notdiced': FX.text(e.x, V.H - COUNTER - 16, 'Not diced!', '#ffb0b0', 17); break;
    case 'rush': A.sfx.rush(); FX.text(W / 2, V.H * 0.52, 'LATE RUSH!', '#ffd24a', 34, 1.6); break;
    case 'closing': A.sfx.close(); FX.text(W / 2, V.H * 0.52, 'Last orders!', '#fff3d6', 28, 1.4); break;
    case 'hint': showHint(e.key); break;
    case 'over': S.overAt = performance.now(); A.stopSong(); if (e.why === 'walked') FX.text(W / 2, V.H * 0.5, 'The queue gave up', '#ff9a9a', 26, 2); break;
  }
}
export function update(dt) {
  const n = S.n; if (!n) return;
  S.acc += dt;
  while (S.acc >= 1 / 120) { S.acc -= 1 / 120; R.step(n); if (n.over) break; }
  for (const e of n.events) handle(e);
  n.events.length = 0;
  A.setLayer(Math.min(3, (n.t > 15 ? 1 : 0) + (n.rush ? 1 : 0) + (n.t - S.lastHot < 3 ? 1 : 0)));
  for (const tk of n.tickets) for (const l of tk.lines) l.pop = Math.max(0, (l.pop || 0) - dt * 3);
  FX.update(dt);
  const now = performance.now(); S.trail = S.trail.filter((p) => now - p.t < TRAIL_MS);
  if (n.over && S.overAt && now - S.overAt > 1100 && S.hooks.over) { const f = S.hooks.over; S.hooks.over = null; f(n); }
}

// ---------- drawing ----------
function fitText(c, s, max, size, weight = 900) {
  let k = size; c.font = `${weight} ${k}px system-ui, sans-serif`;
  while (c.measureText(s).width > max && k > 8) { k -= 0.5; c.font = `${weight} ${k}px system-ui, sans-serif`; }
}
function drawTicket(tk, t) {
  const c = V.ctx, w = TICKET_W, h = 30 + tk.lines.length * LINE_H + 14, tx = slotX(tk.slot);
  if (tk._x === undefined) tk._x = W + 80;
  tk._x += (tx - tk._x) * Math.min(1, 0.18);
  let y = RAIL_Y, rotA = Math.sin(tk.id * 1.7) * 0.025;
  c.save();
  if (tk.state !== 'wait') { const k = tk.outT; if (tk.mood === 'happy') { y -= k * k * 260; rotA += k * 0.6; } else { y += k * k * 40; c.globalAlpha = Math.max(0, 1 - k); } }
  c.translate(tk._x, y); c.rotate(rotA + (V.reduced ? 0 : Math.sin(t / 0.6 + tk.id) * 0.012)); c.translate(-w / 2, 0);
  const f = clamp(tk.left / tk.patience, 0, 1);
  if (tk.state === 'wait' && f < 0.3 && !V.reduced) c.translate(Math.sin(t * 25) * 1.2, 0);
  const paper = tk.vip ? '#ffe27a' : '#fffaf0';
  c.fillStyle = OUT; roundRect(0, 5, w, h, 6); c.fill();
  c.fillStyle = paper; roundRect(0, 0, w, h, 6); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = tk.vip ? 'rgba(180,120,0,.2)' : 'rgba(180,140,100,.15)'; for (let ly = 28; ly < h - 10; ly += LINE_H) c.fillRect(6, ly, w - 12, 1);
  c.fillStyle = OUT; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const title = (tk.vip ? '★ ' : '') + tk.name + (tk.mastered ? ' ✦' : '');
  fitText(c, title, w - 14, 12); c.fillText(title, w / 2, 18);
  tk.lines.forEach((l, i) => {
    const ly = 24 + i * LINE_H + 14, done = l.done >= l.qty, pop = l.pop || 0;
    c.save(); c.translate(19, ly); c.scale(1 + pop * 0.3, 1 + pop * 0.3);
    drawIcon(c, l.ing, 0, 0, 24, l.ing === 'chilli' || l.ing === 'cucumber' ? -0.5 : 0); c.restore();
    c.fillStyle = OUT; c.textAlign = 'left'; c.font = '900 13px system-ui, sans-serif'; c.fillText(`${l.done}/${l.qty}`, 35, ly + 5);
    const bx = w - 47, cut = CUTS[l.cut];
    c.fillStyle = cut.col; roundRect(bx, ly - 9, 40, 18, 5); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = OUT; c.font = '900 9.5px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(cut.label, bx + 20, ly + 3.5);
    if (done) {
      c.fillStyle = hexA(paper, 0.6); c.fillRect(4, ly - 13, w - 8, 26);
      c.fillStyle = '#4fbf5a'; c.beginPath(); c.ellipse(w - 27, ly, 11, 11, 0, 0, Math.PI * 2); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(w - 32, ly); c.lineTo(w - 28, ly + 4); c.lineTo(w - 21, ly - 5); c.stroke(); c.lineCap = 'butt';
    }
  });
  c.fillStyle = tk.vip ? '#e9c04a' : '#e9dcc4'; roundRect(7, h - 11, w - 14, 6, 3); c.fill();
  c.fillStyle = f > 0.5 ? '#5fd07a' : f > 0.3 ? '#ffc23a' : '#ff5a4a'; if (f > 0) { roundRect(7, h - 11, (w - 14) * f, 6, 3); c.fill(); }
  if (tk.state !== 'wait' && tk.mood === 'happy') { c.save(); c.translate(w / 2, h / 2); c.rotate(-0.25); c.strokeStyle = '#d8282b'; c.lineWidth = 3; roundRect(-38, -14, 76, 28, 5); c.stroke(); c.fillStyle = '#d8282b'; c.font = '900 16px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('SERVED', 0, 6); c.restore(); }
  c.fillStyle = '#c9a36a'; roundRect(w / 2 - 12, -8, 24, 12, 3); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.restore();
}
function drawTrail() {
  const c = V.ctx, tr = S.trail; if (tr.length < 2) return; const now = performance.now();
  c.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) for (let i = 1; i < tr.length; i++) {
    const a = tr[i - 1], b = tr[i], age = (now - b.t) / TRAIL_MS, w = (1 - age) * (pass ? 4 : 13) * (i / tr.length);
    if (w <= 0) continue;
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineWidth = w;
    c.strokeStyle = pass ? '#ffffff' : `rgba(150,230,255,${0.45 * (1 - age)})`; c.stroke();
  }
  c.lineCap = 'butt';
}
function drawHud(n) {
  const c = V.ctx, H = V.H, cy = H - COUNTER + 40 + (COUNTER - 40) / 2;
  c.fillStyle = '#ffc93b'; c.beginPath(); c.ellipse(26, cy, 13, 13, 0, 0, Math.PI * 2); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = '#ffe58a'; c.beginPath(); c.ellipse(23, cy - 3, 5, 4, 0, 0, Math.PI * 2); c.fill();
  c.font = '900 24px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineWidth = 5; c.strokeStyle = OUT; c.lineJoin = 'round';
  c.strokeText(n.coins, 46, cy + 8); c.fillStyle = '#fff3d6'; c.fillText(n.coins, 46, cy + 8);
  const left = Math.max(0, Math.ceil(n.len - n.t)), mm = `${(left / 60) | 0}:${String(left % 60).padStart(2, '0')}`;
  c.fillStyle = n.rush ? '#ffe27a' : '#fff3d6'; roundRect(W / 2 - 38, cy - 16, 76, 32, 10); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = left <= 10 ? '#d8282b' : OUT; c.textAlign = 'center'; c.font = '900 20px system-ui, sans-serif'; c.fillText(mm, W / 2, cy + 7);
  for (let i = 0; i < NIGHT.walkOffs; i++) {
    const x = W - 82 + i * 28, bad = i < n.walks;
    c.beginPath(); c.moveTo(x - 11, cy - 4); c.quadraticCurveTo(x - 10, cy + 12, x, cy + 12); c.quadraticCurveTo(x + 10, cy + 12, x + 11, cy - 4); c.closePath();
    c.fillStyle = bad ? '#5a3a4a' : '#fff3d6'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
    if (bad) { c.strokeStyle = '#ff5a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 7, cy - 6); c.lineTo(x + 7, cy + 8); c.moveTo(x + 7, cy - 6); c.lineTo(x - 7, cy + 8); c.stroke(); }
  }
}
export function drawScene(dt) {
  const n = S.n, c = V.ctx, H = V.H, t = V.clock;
  drawBack(H, S.market);
  c.save();
  if (FX.FX.shake) c.translate((Math.random() - 0.5) * 2 * FX.FX.shake, (Math.random() - 0.5) * 2 * FX.FX.shake);
  drawLive(H, t, A.beatPhase());
  if (n) {
    for (const tk of n.tickets) drawTicket(tk, t);
    for (const p of n.items) if (p.hang > 0 && p.mode === 'air') { const g = c.createRadialGradient(p.x, p.y, 2, p.x, p.y, 46); g.addColorStop(0, 'rgba(255,154,208,.5)'); g.addColorStop(1, 'rgba(255,154,208,0)'); c.fillStyle = g; c.fillRect(p.x - 46, p.y - 46, 92, 92); }
    for (const p of n.items) if (p.mode !== 'fly') drawPiece(c, p);
    FX.drawParts();
    for (const p of n.items) if (p.mode === 'fly') drawPiece(c, p);
    drawTrail();
  }
  drawCounter(H, S.market);
  if (n) drawHud(n);
  FX.drawTexts();
  c.restore();
}

// ---------- the title's backdrop ----------
const toss = []; let tossNext = 0;
export function drawMenuScene(dt) {
  const c = V.ctx, H = V.H, t = V.clock;
  drawBack(H, S.market);
  drawLive(H, t, A.beatPhase());
  if (!V.reduced && t > tossNext) { tossNext = t + 1.1; const ing = ING_KEYS[Math.floor(Math.random() * ING_KEYS.length)]; toss.push({ ing, x: 40 + Math.random() * (W - 80), y: H + 30, vx: (Math.random() - 0.5) * 60, vy: -(Math.sqrt(2 * 600 * (H * 0.55))), a: Math.random() * 6, va: (Math.random() - 0.5) * 4 }); }
  for (const p of toss) { p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(1.2, 1.2); DRAW[p.ing].whole(c, ING[p.ing].r); c.restore(); }
  for (let i = toss.length - 1; i >= 0; i--) if (toss[i].y > H + 80 && toss[i].vy > 0) toss.splice(i, 1);
  drawCounter(H, S.market);
}
export function setMarket(night) { S.market = marketFor(night); }

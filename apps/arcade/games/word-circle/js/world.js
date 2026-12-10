// Runs a circle: the swipe, the board, words flying into their boxes, bonus
// words into the ink jar, hints, the HUD and the title's turning circle.
// Turns the rules' answers (circle.js) into sound, pictures and saved
// progress.
import { V, OUT, ell, label, roundRect, glow, hexA, clamp, mix } from './gfx.js';
import * as FX from './fx.js';
import * as A from './audio.js';
import * as C from './circle.js';
import { W, ECON, TILESETS, PLACES, HINTS } from './data.js';
import { SAVE, persist, addToBook, BOOK } from './save.js';
import { backdrop, weather } from './scenery.js';

export const S = {
  mode: null, p: null, place: PLACES[0], title: '', sub: '', n: 0,
  slot: [], pos: [], sel: [], drag: null, picked: null,
  pops: {}, flyers: [], shake: 0, preview: null, jarPop: 0, inkPop: 0, btnPop: {},
  earn: null, done: 0, onSolve: null, t: 0, menuAng: 0, menuLetters: 'circle'.split(''),
};
export const tiles = () => TILESETS.find((t) => t.id === SAVE.tiles) || TILESETS[0];

// ---------- layout ----------
export function geo() {
  const H = V.H, n = S.p ? S.p.c.letters.length : 6;
  const R = n >= 7 ? 94 : n === 6 ? 90 : n === 5 ? 84 : 76, tr = n >= 7 ? 27 : n === 6 ? 29 : 31;
  return {
    top: 50, boardBot: H - 318, prevY: H - 300, cx: W / 2, cy: H - 154, R, tr, med: R + tr + 8,
    btn: { jar: [36, H - 262], lens: [324, H - 262], shuffle: [36, H - 46], hint: [324, H - 46] }, br: 24,
  };
}
function slotXY(k, n, g) { const a = -Math.PI / 2 + (k / n) * Math.PI * 2; return [g.cx + Math.cos(a) * g.R, g.cy + Math.sin(a) * g.R]; }
let boardCache = null;
function board() {
  const g = geo(), key = S.p.c.root + ':' + V.H;
  if (boardCache && boardCache.key === key) return boardCache;
  const bw = W - 36, bh = g.boardBot - g.top - 18;
  const L = C.layoutBoard(S.p.c.words, bw, bh, 40);
  // the card hugs the words, so the scenery shows round it
  let x1 = 1e9, x2 = -1e9, y1 = 1e9, y2 = -1e9;
  for (const it of L.items) { const w = it.word.length * L.s + (it.word.length - 1) * L.g; x1 = Math.min(x1, it.x); x2 = Math.max(x2, it.x + w); y1 = Math.min(y1, it.y); y2 = Math.max(y2, it.y + L.s); }
  const pad = Math.max(12, L.s * 0.45);
  const card = { x: Math.max(8, 18 + x1 - pad), y: Math.max(g.top, g.top + 9 + y1 - pad), w: 0, h: 0 };
  card.w = Math.min(W - 8, 18 + x2 + pad) - card.x; card.h = Math.min(g.boardBot, g.top + 9 + y2 + pad) - card.y;
  if (card.w < 200) { card.x -= (200 - card.w) / 2; card.w = 200; }
  return (boardCache = { key, L, x0: 18, y0: g.top + 9, card });
}

// ---------- starting a circle ----------
export function startCircle(mode, circle, saved, info) {
  S.mode = mode; S.p = C.newPlay(circle, saved); S.place = info.place; S.title = info.title; S.sub = info.sub; S.n = info.n || 0;
  const n = circle.letters.length;
  S.slot = circle.letters.map((_, i) => i); S.sel = []; S.drag = null; S.picked = null;
  const g = geo();
  S.pos = S.slot.map((k) => { const [x, y] = slotXY(k, n, g); return [g.cx + (x - g.cx) * 0.2, g.cy + (y - g.cy) * 0.2]; }); // fly out from the middle
  S.pops = {}; S.flyers = []; S.shake = 0; S.preview = null; S.done = 0; boardCache = null;
  S.earn = { ink: 0, newWords: [], rare: [], bonus: 0, jars: 0 };
  FX.clearParts();
  A.startSong(mode === 'daily' ? 'daily' : S.place.song, 'game', musicLevel);
  setTimeout(() => showHint('swipe'), 700);
  if (C.solved(S.p)) { S.done = 0.01; }
}
function musicLevel() {
  if (!S.p) return 0;
  const f = S.p.found.size / S.p.c.words.length;
  return f >= 0.8 ? 3 : f >= 0.5 ? 2 : f >= 0.25 ? 1 : 0;
}
function snapshot() {
  const snap = Object.assign(C.playSnapshot(S.p), { n: S.n });
  if (S.mode === 'daily') SAVE.daily.cur = snap; else SAVE.cur = snap;
  persist();
}

// ---------- hints and toasts (DOM) ----------
let hintTimer = 0, toastTimer = 0;
export function showHint(id, force) {
  if (!force && SAVE.hintsSeen[id]) return;
  SAVE.hintsSeen[id] = true; persist();
  const el = document.getElementById('hint'); el.textContent = HINTS[id] || id; el.classList.add('show');
  clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 4200);
}
export function toast(text) {
  const el = document.getElementById('toast'); el.textContent = text; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

// ---------- input ----------
export function playing() { return S.p && !S.done && !S.p.demo; }
function tileAt(x, y, grow) {
  const g = geo(), r = g.tr * (grow || 1.05);
  for (let i = 0; i < S.pos.length; i++) if (Math.hypot(x - S.pos[i][0], y - S.pos[i][1]) <= r) return i;
  return -1;
}
function btnAt(x, y) { const g = geo(); for (const [id, [bx, by]] of Object.entries(g.btn)) if (Math.hypot(x - bx, y - by) <= g.br + 6) return id; return null; }
function wordAt(x, y) {
  const B = board(), s = B.L.s, g = B.L.g;
  for (const it of B.L.items) { const w = it.word.length * s + (it.word.length - 1) * g; if (x >= B.x0 + it.x - 4 && x <= B.x0 + it.x + w + 4 && y >= B.y0 + it.y - 4 && y <= B.y0 + it.y + s + 4) return it.word; }
  return null;
}
export function down(x, y, id) {
  if (!playing()) return false;
  const b = btnAt(x, y);
  if (b) { press(b); return true; }
  const i = tileAt(x, y);
  if (i >= 0) { S.sel = [i]; S.drag = { id, x, y }; A.sfx.letter(0); S.preview = null; document.getElementById('hint').classList.remove('show'); return true; }
  const w = wordAt(x, y);
  if (w && !S.p.found.has(w)) { S.picked = S.picked === w ? null : w; A.sfx.ui(); if (S.picked) showHint('hint'); return true; }
  return false;
}
export function move(x, y, id) {
  if (!S.drag || S.drag.id !== id) return;
  S.drag.x = x; S.drag.y = y;
  const i = tileAt(x, y, 0.82);
  if (i < 0) return;
  if (S.sel.length >= 2 && S.sel[S.sel.length - 2] === i) { S.sel.pop(); A.sfx.letter(S.sel.length - 1); return; } // back up a letter
  if (!S.sel.includes(i)) { S.sel.push(i); A.sfx.letter(S.sel.length - 1); }
}
export function up(id) {
  if (!S.drag || S.drag.id !== id) return;
  S.drag = null;
  const w = S.sel.map((i) => S.p.c.letters[i]).join('');
  const from = S.sel.slice(); S.sel = [];
  if (w.length >= 1) submitWord(w, from);
}
// keyboard: type letters, Backspace, Enter
export function typeLetter(ch) {
  if (!playing()) return;
  const i = S.p.c.letters.findIndex((l, k) => l === ch && !S.sel.includes(k));
  if (i < 0) { A.sfx.nope(); return; }
  S.sel.push(i); S.preview = null; A.sfx.letter(S.sel.length - 1);
}
export function backspace() { if (playing() && S.sel.length) S.sel.pop(); }
export function enter() { if (!playing() || !S.sel.length) return; const w = S.sel.map((i) => S.p.c.letters[i]).join(''); const from = S.sel.slice(); S.sel = []; submitWord(w, from); }

export function press(b) {
  if (!playing()) return;
  S.btnPop[b] = 0.25;
  if (b === 'shuffle') { shuffleTiles(); return; }
  if (b === 'jar') { showHint('bonus', true); A.sfx.ui(); return; }
  const cost = b === 'hint' ? ECON.hint : ECON.lens;
  if (SAVE.ink < cost) { A.sfx.nope(); toast(`Not enough ink: ${cost} needed. Bonus words fill the jar.`); return; }
  const r = b === 'hint' ? C.reveal(S.p, S.picked) : C.lens(S.p, S.picked);
  if (!r) return;
  SAVE.ink -= cost; SAVE.hints++; S.inkPop = 0.3;
  if (b === 'hint') A.sfx.hint(); else A.sfx.lens();
  const B = board(), it = B.L.items.find((q) => q.word === r.word);
  if (it) { const x = B.x0 + it.x + (b === 'hint' && !r.done ? r.i * (B.L.s + B.L.g) + B.L.s / 2 : 0), y = B.y0 + it.y + B.L.s / 2; FX.burst(x, y, '#ffd166', 10, 0.6); }
  if (r.done || b === 'lens') { S.pops[r.word] = S.t; if (S.picked === r.word) S.picked = null; }
  snapshot();
  if (r.solved) finish();
}
export function shuffleTiles() {
  const n = S.slot.length, r = Math.random;
  const prev = S.slot.join(',');
  for (let k = 0; k < 6 && S.slot.join(',') === prev; k++) C.shuffle(S.slot, r);
  S.sel = []; A.sfx.shuffle(); showHint('shuffle');
  void n;
}

function submitWord(w, from) {
  const g = geo();
  const res = C.submit(S.p, w);
  S.preview = { text: w.toUpperCase(), kind: res.kind, t: S.t };
  if (res.kind === 'short') { S.preview = null; return; }
  if (res.kind === 'no') { A.sfx.no(); if (!V.reduced) S.shake = 0.3; return; }
  if (res.kind === 'again' || res.kind === 'againBonus') {
    A.sfx.again();
    if (res.kind === 'again') S.pops[w] = S.t - 0.2; // a little wiggle of its boxes
    return;
  }
  const rare = res.kind === 'bonus' && res.rare;
  const isNew = addToBook(w, rare);
  if (isNew) {
    S.earn.newWords.push(w); if (rare) S.earn.rare.push(w);
    const k = res.kind === 'bonus' ? ECON.newBonus + (rare ? ECON.rare : 0) : 0;
    if (k) { SAVE.ink += k; S.earn.ink += k; S.inkPop = 0.35; FX.popText(214, 44, `+${k}`, '#3a6fd8', 13); A.sfx.ink(); }
  }
  SAVE.words += res.kind === 'word' ? 1 : 0;
  if (res.kind === 'word') {
    if (S.picked === w) S.picked = null;
    const B = board(), it = B.L.items.find((q) => q.word === w);
    const n = w.length, pw = n * 22;
    S.pops[w] = S.t + 0.42;
    for (let i = 0; i < n; i++) {
      const sx = W / 2 - pw / 2 + i * 22 + 11, sy = g.prevY;
      const tx = B.x0 + it.x + i * (B.L.s + B.L.g) + B.L.s / 2, ty = B.y0 + it.y + B.L.s / 2;
      S.flyers.push({ ch: w[i].toUpperCase(), sx, sy, tx, ty, t0: S.t + i * 0.04, dur: 0.38 });
    }
    A.sfx.word(n, S.p.found.size);
    FX.burst(W / 2, g.prevY, tiles().sel[0], 12, 0.7);
    if (n >= 6) FX.comic(W / 2, g.prevY - 34, n >= 7 ? 'BRILLIANT!' : 'GREAT!', '#ff6b3d', true);
    if (isNew && BOOK.size === 1) setTimeout(() => showHint('book'), 900);
    snapshot();
    if (res.solved) finish();
  } else {
    // a bonus word flies to the jar
    SAVE.bonus++; S.earn.bonus++;
    const [jx, jy] = g.btn.jar;
    S.flyers.push({ word: w.toUpperCase(), sx: W / 2, sy: g.prevY, tx: jx, ty: jy, t0: S.t, dur: 0.5, bonus: true, rare });
    A.sfx.bonus(rare);
    if (rare) { FX.comic(W / 2, g.prevY - 34, 'RARE!', '#ffb703', true); showHint('rare'); } else showHint('bonus');
    setTimeout(() => {
      SAVE.jar++; S.jarPop = 0.35;
      if (SAVE.jar >= ECON.jar) { SAVE.jar = 0; SAVE.ink += ECON.jarInk; S.earn.ink += ECON.jarInk; S.earn.jars++; S.inkPop = 0.4; A.sfx.jar(); FX.burst(jx, jy, '#5ec8e8', 18, 0.8); FX.popText(jx + 20, jy - 30, `+${ECON.jarInk} ink`, '#5ec8e8', 13); }
      persist();
    }, 480);
    snapshot();
  }
}

function finish() {
  S.done = S.t + 0.01; S.sel = []; S.drag = null;
  setTimeout(() => {
    if (!S.p) return;
    A.sfx.solve(); FX.confetti(W);
    const g = geo(); FX.ring(g.cx, g.cy, tiles().sel[0], true);
  }, 650);
  setTimeout(() => { if (S.onSolve && S.p) S.onSolve(S.p, S.earn); }, 2100);
}

// ---------- update ----------
export function update(dt) {
  S.t += dt;
  const g = geo(), n = S.slot.length;
  for (let i = 0; i < n; i++) {
    const [x, y] = slotXY(S.slot[i], n, g), k = 1 - Math.pow(0.0005, dt);
    S.pos[i][0] += (x - S.pos[i][0]) * k * 0.9; S.pos[i][1] += (y - S.pos[i][1]) * k * 0.9;
  }
  S.shake = Math.max(0, S.shake - dt); S.jarPop = Math.max(0, S.jarPop - dt); S.inkPop = Math.max(0, S.inkPop - dt);
  for (const k of Object.keys(S.btnPop)) S.btnPop[k] = Math.max(0, S.btnPop[k] - dt);
  S.flyers = S.flyers.filter((f) => S.t < f.t0 + f.dur + 0.05);
  FX.updateParts(dt);
}

// ---------- drawing ----------
function pulseNow() { const p = A.pulse(); return p || 0.5 + 0.5 * Math.sin(S.t * 2.4); }
export function drawScene(dt) {
  const c = V.ctx, H = V.H, g = geo(), pl = S.place, ts = tiles(), pu = pulseNow();
  c.drawImage(backdrop(pl, H), 0, 0, W, H);
  weather(pl, H, dt, pu);
  // the board card
  c.save();
  const sh = S.shake > 0 ? Math.sin(S.shake * 60) * 5 * (S.shake / 0.3) : 0;
  const cd = board().card;
  roundRect(cd.x, cd.y, cd.w, cd.h, 18);
  c.fillStyle = OUT; c.save(); c.translate(0, 5); c.fill(); c.restore();
  c.fillStyle = hexA('#fff7e8', 0.94); c.fill(); c.lineWidth = 3.5; c.strokeStyle = OUT; c.stroke();
  drawBoard(ts);
  c.restore();
  drawHUD(ts);
  // the medallion
  const mr = g.med + pu * 1.5;
  glow(g.cx, g.cy, mr + 40, pl.accent, 0.35 + 0.15 * pu);
  ell(g.cx, g.cy + 6, mr, mr, OUT);
  const mg = c.createRadialGradient(g.cx, g.cy - mr * 0.4, 10, g.cx, g.cy, mr);
  mg.addColorStop(0, '#fffaf0'); mg.addColorStop(1, mix(pl.tile, pl.far, 0.35));
  ell(g.cx, g.cy, mr, mr, mg, 4);
  c.strokeStyle = hexA(pl.accent, 0.55); c.lineWidth = 6; c.beginPath(); c.arc(g.cx, g.cy, g.R, 0, Math.PI * 2); c.stroke();
  // the swipe line
  if (S.sel.length) {
    c.save(); c.translate(sh, 0);
    c.beginPath();
    S.sel.forEach((i, k) => (k ? c.lineTo(S.pos[i][0], S.pos[i][1]) : c.moveTo(S.pos[i][0], S.pos[i][1])));
    if (S.drag) c.lineTo(S.drag.x, S.drag.y);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = 15; c.strokeStyle = OUT; c.stroke();
    c.lineWidth = 9; c.strokeStyle = ts.sel[1]; c.stroke();
    c.restore();
  }
  // the letters
  S.p.c.letters.forEach((ch, i) => {
    const on = S.sel.includes(i), [x, y] = S.pos[i], bob = V.reduced ? 0 : Math.sin(S.t * 2 + i) * 1.2;
    drawTile(x + (on ? sh : 0), y + bob, g.tr * (on ? 1.08 : 1), ch, on, ts);
  });
  drawPreview(g, ts, sh);
  drawButtons(g, ts, pu);
  drawFlyers(ts);
  FX.drawParts();
}
export function drawTile(x, y, r, ch, on, ts) {
  const c = V.ctx;
  ell(x, y + 4, r, r, OUT);
  const gr = c.createLinearGradient(x, y - r, x, y + r);
  const f = on ? ts.sel : ts.face; gr.addColorStop(0, f[0]); gr.addColorStop(1, f[1]);
  ell(x, y, r, r, gr, 3);
  ell(x - r * 0.35, y - r * 0.45, r * 0.3, r * 0.14, hexA('#ffffff', 0.45));
  c.font = `900 ${Math.round(r * 1.15)}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = on ? '#2a0f2c' : ts.ink;
  c.fillText(ch.toUpperCase(), x, y + 1);
}
function drawBoard(ts) {
  const c = V.ctx, B = board(), s = B.L.s, gp = B.L.g;
  for (const it of B.L.items) {
    const w = it.word, found = S.p.found.has(w), shown = S.p.shown[w] || [], picked = S.picked === w;
    const t0 = S.pops[w];
    if (picked) { roundRect(B.x0 + it.x - 5, B.y0 + it.y - 5, w.length * s + (w.length - 1) * gp + 10, s + 10, s * 0.3); c.fillStyle = hexA('#ffd166', 0.55 + 0.25 * Math.sin(S.t * 6)); c.fill(); }
    for (let i = 0; i < w.length; i++) {
      const x = B.x0 + it.x + i * (s + gp), y = B.y0 + it.y;
      let land = t0 == null ? -1 : t0 + i * 0.04 - S.t; // < 0 once the letter has landed
      const visible = found && land <= 0;
      let sc = 1;
      if (t0 != null && land <= 0 && land > -0.25) sc = 1 + 0.25 * Math.sin((-land / 0.25) * Math.PI);
      c.save(); c.translate(x + s / 2, y + s / 2); c.scale(sc, sc);
      roundRect(-s / 2, -s / 2, s, s, s * 0.22);
      if (visible) {
        const gr = c.createLinearGradient(0, -s / 2, 0, s / 2); gr.addColorStop(0, ts.face[0]); gr.addColorStop(1, ts.face[1]);
        c.fillStyle = OUT; c.save(); c.translate(0, 2); c.fill(); c.restore();
        c.fillStyle = gr; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
        c.font = `900 ${Math.round(s * 0.66)}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ts.ink; c.fillText(w[i].toUpperCase(), 0, 1);
      } else {
        c.fillStyle = hexA(S.place.far, 0.28); c.fill(); c.lineWidth = 2; c.strokeStyle = hexA(OUT, 0.55); c.stroke();
        if (shown.includes(i)) { c.font = `900 ${Math.round(s * 0.62)}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#c2410c'; c.fillText(w[i].toUpperCase(), 0, 1); }
      }
      c.restore();
    }
  }
}
function drawHUD(ts) {
  const c = V.ctx;
  c.fillStyle = hexA(OUT, 0.72); c.fillRect(0, 0, W, 44);
  label(S.title, 12, 15, 13, '#fff7e8', 'left');
  c.font = '800 11px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = hexA('#fff7e8', 0.8);
  c.fillText(S.sub, 12, 33);
  // ink pill
  const s = 1 + S.inkPop * 0.6, x = 214, y = 22;
  c.save(); c.translate(x, y); c.scale(s, s);
  roundRect(-38, -14, 76, 28, 14); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  inkDrop(-22, 0, 8);
  c.font = '900 14px system-ui, sans-serif'; c.textAlign = 'center'; c.fillStyle = OUT; c.fillText(String(SAVE.ink), 8, 1);
  c.restore();
  void ts;
}
export function inkDrop(x, y, r) {
  const c = V.ctx; c.beginPath(); c.moveTo(x, y - r * 1.3); c.quadraticCurveTo(x + r, y - r * 0.1, x + r * 0.8, y + r * 0.35); c.arc(x, y + r * 0.35, r * 0.8, 0, Math.PI); c.quadraticCurveTo(x - r, y - r * 0.1, x, y - r * 1.3);
  c.fillStyle = '#3a6fd8'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  ell(x - r * 0.3, y + r * 0.1, r * 0.2, r * 0.3, hexA('#ffffff', 0.6));
}
function drawPreview(g, ts, sh) {
  const c = V.ctx;
  let text = S.sel.map((i) => S.p.c.letters[i]).join('').toUpperCase(), kind = 'live', a = 1;
  if (!text && S.preview) { const age = S.t - S.preview.t; if (age < 1.1) { text = S.preview.text; kind = S.preview.kind; a = age > 0.8 ? 1 - (age - 0.8) / 0.3 : 1; } }
  if (!text) return;
  const col = { live: ts.sel[0], word: '#7ae582', bonus: '#ffd166', again: '#d8d8e8', againBonus: '#d8d8e8', no: '#ff8f8f' }[kind] || '#fff7e8';
  const w = text.length * 22 + 26, x = W / 2 + (kind === 'no' ? sh : 0), y = g.prevY;
  c.save(); c.globalAlpha = a;
  roundRect(x - w / 2, y - 16, w, 32, 16); c.fillStyle = OUT; c.save(); c.translate(0, 3); c.fill(); c.restore(); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.font = '900 20px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OUT;
  for (let i = 0; i < text.length; i++) c.fillText(text[i], x - (text.length * 22) / 2 + i * 22 + 11, y + 1);
  const tag = { again: 'already found', againBonus: 'bonus already', no: 'not a word', bonus: S.preview && S.p.c.rare.has(text.toLowerCase()) ? 'rare bonus!' : 'bonus word' }[kind];
  if (tag && kind !== 'live') label(tag, x, y + 26, 11, '#fff7e8');
  c.restore();
}
function drawButtons(g, ts, pu) {
  const c = V.ctx;
  for (const [id, [x, y]] of Object.entries(g.btn)) {
    const s = 1 + (S.btnPop[id] || 0) * 0.6 + (id === 'jar' ? S.jarPop * 0.5 : 0), r = g.br;
    c.save(); c.translate(x, y); c.scale(s, s);
    ell(0, 4, r, r, OUT);
    ell(0, 0, r, r, id === 'jar' ? '#e6f7ff' : '#fff7e8', 3);
    if (id === 'shuffle') { c.strokeStyle = OUT; c.lineWidth = 3.2; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 10, -0.6, Math.PI * 1.35); c.stroke(); poly3(9, -10); }
    else if (id === 'hint') { ell(0, -3, 9, 9, '#ffd166', 2.5); c.fillStyle = OUT; c.fillRect(-4, 6, 8, 5); }
    else if (id === 'lens') { c.strokeStyle = OUT; c.lineWidth = 3.5; c.beginPath(); c.moveTo(4, 4); c.lineTo(11, 11); c.stroke(); ell(-2, -2, 9, 9, '#bfe8ff', 2.5); }
    else if (id === 'jar') {
      // a little ink jar that fills with bonus words
      const f = SAVE.jar / ECON.jar;
      roundRect(-11, -9, 22, 22, 5); c.fillStyle = '#ffffff'; c.fill();
      c.save(); c.clip(); c.fillStyle = '#3a6fd8'; c.fillRect(-11, 13 - 22 * f, 22, 22 * f); c.restore();
      roundRect(-11, -9, 22, 22, 5); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
      c.fillStyle = OUT; c.fillRect(-7, -14, 14, 5);
    }
    c.restore();
    const tag = id === 'hint' ? String(ECON.hint) : id === 'lens' ? String(ECON.lens) : id === 'jar' ? `${SAVE.jar}/${ECON.jar}` : '';
    if (tag) {
      const tx = x + (id === 'jar' ? 0 : 16), ty = y + 20, tw = tag.length * 7 + 14;
      roundRect(tx - tw / 2, ty - 8, tw, 16, 8); c.fillStyle = id === 'jar' ? '#5ec8e8' : '#ffd166'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
      c.font = '900 10.5px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OUT; c.fillText(tag, tx, ty + 0.5);
    }
  }
  void ts; void pu;
}
function poly3(x, y) { const c = V.ctx; c.beginPath(); c.moveTo(x - 6, y - 2); c.lineTo(x + 3, y - 5); c.lineTo(x + 1, y + 5); c.closePath(); c.fillStyle = OUT; c.fill(); }
function drawFlyers(ts) {
  const c = V.ctx;
  for (const f of S.flyers) {
    const k = clamp((S.t - f.t0) / f.dur, 0, 1);
    if (S.t < f.t0) continue;
    const e = 1 - Math.pow(1 - k, 3), x = f.sx + (f.tx - f.sx) * e, y = f.sy + (f.ty - f.sy) * e - Math.sin(k * Math.PI) * 40;
    if (f.bonus) {
      const s = 1 - k * 0.7; c.save(); c.translate(x, y); c.scale(s, s);
      const w = f.word.length * 12 + 16; roundRect(-w / 2, -11, w, 22, 11); c.fillStyle = f.rare ? '#ffb703' : '#ffd166'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
      c.font = '900 13px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OUT; c.fillText(f.word, 0, 1); c.restore();
    } else drawTile(x, y, 11 + 3 * Math.sin(k * Math.PI), f.ch, true, ts);
  }
}

// ---------- the title's turning circle ----------
const DEMO = ['circle', 'letters', 'spell', 'words'];
export function drawMenuScene(dt, place) {
  const c = V.ctx, H = V.H, pu = pulseNow();
  S.t += dt; S.menuAng += dt * 0.12;
  c.drawImage(backdrop(place, H), 0, 0, W, H);
  weather(place, H, dt, pu);
  if (H < 720) { FX.updateParts(dt); FX.drawParts(); return; } // short screens: the buttons need the room
  const word = DEMO[Math.floor(S.t / 6) % DEMO.length], n = word.length, cx = W / 2, cy = H - 128, R = 66;
  glow(cx, cy, 140, place.accent, 0.35 + 0.15 * pu);
  ell(cx, cy + 6, R + 30, R + 30, OUT); ell(cx, cy, R + 30, R + 30, '#fff7e8', 4);
  const ts = tiles(), pts = [];
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI * 2 + S.menuAng; pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); }
  // the word spelled around the ring, a letter at a time
  const lit = Math.min(n, Math.floor(((S.t % 6) / 4) * n));
  if (lit > 0) {
    c.beginPath(); for (let i = 0; i < lit; i++) (i ? c.lineTo(...pts[i]) : c.moveTo(...pts[i]));
    c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 13; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 7; c.strokeStyle = ts.sel[1]; c.stroke();
  }
  for (let i = 0; i < n; i++) drawTile(pts[i][0], pts[i][1] + (V.reduced ? 0 : Math.sin(S.t * 2 + i) * 1.5), 21, word[i], i < lit, ts);
  if (lit > 0) label(word.slice(0, lit).toUpperCase(), cx, cy, 18, '#fff7e8');
  FX.updateParts(dt); FX.drawParts();
}

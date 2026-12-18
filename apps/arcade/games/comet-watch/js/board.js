// The sky in play: layout, the night backdrop and the hill, the clouds and
// numbers, marks and cracks, hints, input, and the clear and the cloud-over.
// Also the art the title and the log screens reuse (the moon, a comet).
import { V, OUT, hash, ell, line, roundRect, label, glow, star4, clamp } from './gfx.js';
import * as L from './logic.js';
import * as A from './audio.js';
import { wisps, sparks, shards, comic, ring, starfall, updateParts, drawParts, clearParts } from './fx.js';
import { SAVE, persist } from './save.js';
import { SYNODIC, moonAge, cometOf } from './sky.js';

const W = 360;
export const S = { G: null, won: false, lost: false, t: 0, anim: null, cursor: -1, hint: null, shake: 0, flash: 0, flashCol: '#fff', endT: 0, lit: null, flight: null, fog: 0, cracksArt: [], look: 'deep', age: 3, lastI: -1, done: false };
export const hooks = { changed() {}, hint() {}, say() {}, solved() {}, lost() {}, teach() {} };
let playing = () => false;
export function setPlayingFn(f) { playing = f; }

// ---------- layout ----------
// HUD 46 on top, the hill 70 at the bottom with the tool bar on it, the sky
// in between; cells up to 36 px, as wide as the phone allows.
export const LY = { hud: 46, ground: 70, barY: 560, cs: 30, gx: 0, gy: 0, H: 640 };
export function layout(H) {
  LY.H = H; LY.barY = H - 62;
  if (S.G) fitGrid();
}
function fitGrid() {
  const G = S.G, top = LY.hud + 8, bot = LY.H - LY.ground - 10;
  LY.cs = Math.max(18, Math.min(36, Math.floor(344 / G.cols), Math.floor((bot - top) / G.rows)));
  LY.gx = Math.round((W - G.cols * LY.cs) / 2); LY.gy = Math.round(top + (bot - top - G.rows * LY.cs) / 2);
  sprites = null;
}
const cellXY = (i) => [LY.gx + (i % S.G.cols) * LY.cs, LY.gy + Math.floor(i / S.G.cols) * LY.cs];
const centre = (i) => { const [x, y] = cellXY(i); return [x + LY.cs / 2, y + LY.cs / 2]; };
export function cellAt(x, y) {
  const G = S.G; if (!G) return -1;
  const c = Math.floor((x - LY.gx) / LY.cs), r = Math.floor((y - LY.gy) / LY.cs);
  return c >= 0 && c < G.cols && r >= 0 && r < G.rows ? r * G.cols + c : -1;
}

// ---------- the night ----------
// Each sky has its own night: darker and starrier the darker the moon.
export const LOOKS = {
  dark: { top: '#08061f', mid: '#1a1250', low: '#4b2463', stars: 300, milky: 0.16, cloud: ['#4d4296', '#2c2468'] },
  deep: { top: '#0d0b30', mid: '#241e6a', low: '#5b2f72', stars: 230, milky: 0.12, cloud: ['#544a9e', '#302a70'] },
  half: { top: '#141a4c', mid: '#2c3984', low: '#6b4a88', stars: 160, milky: 0.07, cloud: ['#5b5aa8', '#353a7c'] },
  moon: { top: '#1d2a66', mid: '#3a52a0', low: '#8a70ac', stars: 100, milky: 0.03, cloud: ['#6872b8', '#3f4a8c'] },
};
let bg = null, bgKey = '';
function backdropCanvas(look, H) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), key = `${look}|${H}|${dpr}`;
  if (bg && bgKey === key) return bg;
  const P = LOOKS[look], cv = document.createElement('canvas');
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, P.top); g.addColorStop(0.55, P.mid); g.addColorStop(1, P.low);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // the band of the galaxy, a soft diagonal haze
  for (let i = 0; i < 70; i++) {
    const u = hash(i * 3.1 + 7), x = -40 + u * 440, y = H * 0.9 - u * H * 0.85 + (hash(i * 5.7) - 0.5) * 110, r = 30 + hash(i * 2.3) * 60;
    const rg = c.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(210,190,255,${P.milky * (0.5 + hash(i) * 0.5)})`); rg.addColorStop(1, 'rgba(210,190,255,0)');
    c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < P.stars; i++) {
    const x = hash(i * 1.37 + 1) * W, y = hash(i * 2.91 + 5) * (H - 40), s = hash(i * 7.3);
    c.globalAlpha = 0.25 + hash(i * 4.4) * 0.6;
    c.fillStyle = s > 0.92 ? '#ffe9c4' : s > 0.85 ? '#c4dcff' : '#ffffff';
    c.beginPath(); c.arc(x, y, 0.4 + s * s * 1.3, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
  bg = cv; bgKey = key; return cv;
}
// bright stars that twinkle, drawn live
function twinkles(c, H, t, n) {
  for (let i = 0; i < n; i++) {
    const x = hash(i * 9.1 + 3) * W, y = 8 + hash(i * 3.7 + 11) * (H - 90), ph = hash(i * 1.9) * 6.28, sp = 0.8 + hash(i * 6.1) * 1.6;
    const a = V.reduced ? 0.6 : 0.35 + 0.65 * Math.max(0, Math.sin(t * sp + ph));
    c.globalAlpha = a; star4(x, y, 2.2 + hash(i * 4.2) * 2.2, i % 5 === 0 ? '#ffe9b0' : '#eaf2ff', 0);
  }
  c.globalAlpha = 1;
}
// a shooting star now and then, behind everything
let meteor = null, nextMeteor = 4;
function meteors(c, dt) {
  if (V.reduced) return;
  nextMeteor -= dt;
  if (!meteor && nextMeteor <= 0) { meteor = { x: 40 + Math.random() * 260, y: 20 + Math.random() * 120, life: 0.9 }; nextMeteor = 6 + Math.random() * 9; }
  if (!meteor) return;
  meteor.life -= dt; if (meteor.life <= 0) { meteor = null; return; }
  const k = 1 - meteor.life / 0.9, x = meteor.x + k * 140, y = meteor.y + k * 60;
  const g = c.createLinearGradient(x - 50, y - 22, x, y);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${0.8 * Math.sin(k * Math.PI)})`);
  c.strokeStyle = g; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 50, y - 22); c.lineTo(x, y); c.stroke();
}

// the hill at the bottom, with the little observatory on it
export function hill(c, H, t, opts) {
  opts = opts || {};
  const y0 = H - LY.ground;
  c.fillStyle = '#2a1d4f';
  c.beginPath(); c.moveTo(0, y0 + 18); c.bezierCurveTo(80, y0 - 6, 150, y0 + 22, 230, y0 + 10); c.bezierCurveTo(290, y0, 330, y0 - 8, W, y0 + 4); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
  c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = '#1b1238';
  c.beginPath(); c.moveTo(0, y0 + 34); c.bezierCurveTo(100, y0 + 18, 200, y0 + 44, W, y0 + 28); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
  if (opts.dome === false) return;
  // the dome, its slit open and the telescope peeking out
  const dx = opts.domeX || 326, dy = y0 + 2, open = opts.open === undefined ? 1 : opts.open;
  c.fillStyle = '#e9e1f7'; c.strokeStyle = OUT; c.lineWidth = 2.5;
  roundRect(dx - 19, dy, 38, 22, 3); c.fill(); c.stroke();
  c.beginPath(); c.arc(dx, dy + 1, 19, Math.PI, 0); c.closePath(); c.fillStyle = '#cfc4ea'; c.fill(); c.stroke();
  c.save(); c.translate(dx, dy - 4); c.rotate(-0.55 + Math.sin(t * 0.3) * 0.08 * (V.reduced ? 0 : 1));
  c.fillStyle = '#3a2d63'; roundRect(-4 * open, -26, 8, 24, 2); c.fill(); c.stroke();
  c.fillStyle = '#ffd166'; ell(0, -26, 4.5, 2.2, '#ffd166', 1.5);
  c.restore();
  c.fillStyle = '#ffd98a'; roundRect(dx - 4, dy + 9, 8, 13, 2); c.fill(); c.lineWidth = 1.5; c.stroke();
  glow(dx, dy + 14, 14, '#ffd98a', 0.25);
}

export function backdrop(c, look, H, t, dt) {
  c.drawImage(backdropCanvas(look, H), 0, 0, W, H);
  twinkles(c, H, t, look === 'moon' ? 10 : look === 'dark' ? 26 : 18);
  meteors(c, dt || 0);
}

// ---------- the moon ----------
// The real phase: lit on the right while it waxes, on the left as it wanes.
export function drawMoon(c, x, y, r, age, opts) {
  opts = opts || {};
  const k = Math.cos((2 * Math.PI * age) / SYNODIC), s = age < SYNODIC / 2 ? 1 : -1;
  if (opts.glow) glow(x, y, r * 2.4, '#f6efd2', opts.glow * (1 - k) / 2);
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = opts.dark || '#2e2759'; c.fill();
  c.beginPath(); c.moveTo(x, y - r);
  c.arc(x, y, r, -Math.PI / 2, Math.PI / 2, s < 0);
  for (let i = 0; i <= 20; i++) { const th = Math.PI / 2 - (i / 20) * Math.PI; c.lineTo(x + s * k * r * Math.cos(th), y + r * Math.sin(th)); }
  c.closePath(); c.fillStyle = opts.lit || '#f6efd2'; c.fill();
  // a few seas, faint
  if (r > 12) { c.save(); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip(); c.fillStyle = 'rgba(120,110,150,.18)'; ell(x - r * 0.25, y - r * 0.2, r * 0.22, r * 0.18, 'rgba(120,110,150,.18)'); ell(x + r * 0.2, y + r * 0.25, r * 0.28, r * 0.2, 'rgba(120,110,150,.16)'); ell(x + r * 0.3, y - r * 0.35, r * 0.12, r * 0.1, 'rgba(120,110,150,.16)'); c.restore(); }
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.lineWidth = opts.lw || 2.5; c.strokeStyle = OUT; c.stroke();
}

// ---------- a comet ----------
// Head down-right, tail streaming up-left. `hue` colours the tail; `twin` splits it.
export function drawComet(c, x, y, s, opts) {
  opts = opts || {};
  const hue = opts.hue === undefined ? 40 : opts.hue, a = opts.alpha === undefined ? 1 : opts.alpha, len = (opts.tail || 0.8) * s * 1.6, ang = opts.ang === undefined ? -2.35 : opts.ang;
  c.save(); c.globalAlpha *= a; c.translate(x, y); c.rotate(ang);
  const tails = opts.twin ? [-0.22, 0.2] : [0];
  for (const off of tails) {
    c.save(); c.rotate(off);
    const g = c.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, `hsla(${hue},95%,80%,.95)`); g.addColorStop(1, `hsla(${hue},95%,65%,0)`);
    c.fillStyle = g; c.beginPath(); c.moveTo(0, -s * 0.2); c.quadraticCurveTo(len * 0.5, -s * 0.34, len, 0); c.quadraticCurveTo(len * 0.5, s * 0.34, 0, s * 0.2); c.closePath(); c.fill();
    c.restore();
  }
  if (opts.glow !== false) { c.rotate(-ang); glow(0, 0, s * 0.75, opts.core || '#fff1c2', 0.55); c.rotate(ang); }
  ell(0, 0, s * 0.2, s * 0.2, opts.core || '#fff1c2', opts.outline === false ? 0 : Math.max(1.2, s * 0.06));
  c.restore();
}

// ---------- cloud sprites ----------
// Clouds are drawn once per cell size into small canvases, three shapes each.
let sprites = null;
function cloudSprites() {
  const cs = LY.cs, dpr = Math.min(3, (window.devicePixelRatio || 1) * 1.2), key = `${cs}|${S.look}|${dpr}`;
  if (sprites && sprites.key === key) return sprites;
  const P = LOOKS[S.look], out = [];
  for (let v = 0; v < 3; v++) {
    const cv = document.createElement('canvas'), pad = 4, size = cs + pad * 2;
    cv.width = Math.ceil(size * dpr); cv.height = Math.ceil(size * dpr);
    const c = cv.getContext('2d'); c.scale(dpr, dpr); c.translate(pad, pad);
    const blobs = cloudBlobs(cs, v);
    const lw = Math.max(1.6, cs * 0.07);
    // outline: the same shape drawn a little bigger in ink
    c.fillStyle = OUT; c.beginPath(); for (const [x, y, r] of blobs) { c.moveTo(x + r + lw, y); c.arc(x, y, r + lw, 0, Math.PI * 2); } c.fill();
    const g = c.createLinearGradient(0, 0, 0, cs);
    g.addColorStop(0, P.cloud[0]); g.addColorStop(1, P.cloud[1]);
    c.fillStyle = g; c.beginPath(); for (const [x, y, r] of blobs) { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); } c.fill();
    // a soft light on the tops of the puffs
    c.save(); c.beginPath(); for (const [x, y, r] of blobs) { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); } c.clip();
    c.fillStyle = 'rgba(255,255,255,.16)'; for (const [x, y, r] of blobs) { c.beginPath(); c.arc(x - r * 0.15, y - r * 0.35, r * 0.7, 0, Math.PI * 2); c.fill(); }
    c.restore();
    out.push({ cv, pad });
  }
  sprites = { key, out };
  return sprites;
}
function cloudBlobs(cs, v) {
  const m = cs / 30;
  const shapes = [
    [[9, 19, 8], [16, 13, 9.5], [23, 18, 7.5], [15, 21, 8.5], [8, 22, 6], [23, 22, 6]],
    [[8, 17, 7.5], [15, 12, 8.5], [22, 15, 8.5], [16, 21, 9], [7, 22, 6], [24, 22, 6]],
    [[10, 14, 8.5], [19, 13, 8], [23, 19, 7.5], [13, 21, 8.5], [7, 21, 6.5], [21, 23, 6]],
  ];
  return shapes[v].map(([x, y, r]) => [x * m, y * m, r * m]);
}

// ---------- starting and saving ----------
export function begin(G) {
  S.G = G; S.won = false; S.lost = false; S.done = false; S.hint = null; S.shake = 0; S.flash = 0; S.fog = 0; S.lit = null; S.flight = null; S.endT = 0;
  S.look = G.field; S.anim = new Float32Array(G.st.length).fill(-9);
  S.cracksArt = []; for (let i = 0; i < G.st.length; i++) if (G.st[i] === 3) S.cracksArt.push(i);
  S.cursor = G.start; S.lastI = G.start;
  clearParts(); fitGrid();
  // the opening patch sweeps open from its middle
  const ring = (i) => Math.max(Math.abs((i % G.cols) - (G.start % G.cols)), Math.abs(Math.floor(i / G.cols) - Math.floor(G.start / G.cols)));
  for (let i = 0; i < G.st.length; i++) if (G.st[i] === 1) S.anim[i] = S.t + 0.25 + Math.min(12, ring(i)) * 0.05;
  hooks.changed();
}
export function save() { const G = S.G; if (!G || S.won || S.lost || G.over) return; SAVE.game = L.toSave(G); persist(); }

// ---------- actions ----------
export function setMode(m) { if (SAVE.mode === m) return; SAVE.mode = m; persist(); A.sfx.toggle(m === 2); hooks.changed(); }
function afterMove() { S.hint = null; save(); checkEnd(); hooks.changed(); }
function sweepAt(i) {
  const G = S.G, r = L.sweep(G, i);
  if (r.cracked >= 0) { crackFx(r.cracked); afterMove(); return true; }
  if (!r.opened.length) return false;
  openFx(r.opened, i);
  afterMove();
  return true;
}
function openFx(opened, from) {
  let maxD = 0;
  for (const [j, d] of opened) { S.anim[j] = S.t + Math.min(d, 14) * 0.035; maxD = Math.max(maxD, d); }
  const [x, y] = centre(from);
  wisps(x, y, opened.length > 1 ? 14 : 7);
  if (opened.length > 8) { ring(x, y, '#c9c3f0', opened.length > 30); if (opened.length > 20) comic(x, y - 20, opened.length > 40 ? 'WIDE OPEN!' : 'CLEAR!', '#3a7bd5'); }
  A.sfx.sweep(maxD + 1);
  S.lastI = from;
  hooks.say(`${opened.length} clear`);
}
function crackFx(i) {
  const [x, y] = centre(i);
  S.cracksArt.push(i); S.anim[i] = S.t;
  if (!V.reduced) { S.shake = 0.35; S.flash = 0.35; S.flashCol = '#ff6b4a'; }
  shards(x, y, 16); sparks(x, y, '#ffb199', 10);
  comic(x, y - 24, 'CRACK!', '#e63946', true);
  A.sfx.crack(); S.lastI = i;
  hooks.say(`A comet. Your lens cracked: ${L.LENSES - S.G.cracks} left.`);
  if (S.G.cracks === 1) hooks.teach('crack');
}
function markAt(i) {
  const v = L.toggleMark(S.G, i);
  if (v === null) return false;
  const [x, y] = centre(i);
  S.anim[i] = S.t;
  if (v === 2) { A.sfx.mark(); sparks(x, y, '#ffd166', 6); hooks.say('Marked'); }
  else { A.sfx.unmark(); hooks.say('Unmarked'); }
  afterMove();
  if (v === 2) hooks.teach('chord');
  return true;
}
function chordAt(i) {
  const r = L.chord(S.G, i);
  if (!r) return false;
  for (const j of r.cracks) crackFx(j);
  if (r.opened.length) openFx(r.opened, i);
  afterMove();
  return true;
}
// a tap: what it does depends on the cell and the mode (1 sweep, 2 mark)
export function act(i, mode) {
  const G = S.G; if (!G || G.over || S.won || S.lost || i < 0) return;
  S.cursor = i;
  const st = G.st[i];
  if (st === 1) { if (G.counts[i] > 0 && !chordAt(i)) { nudge(i); } return; }
  if (st === 3) return;
  if (mode === 2) { markAt(i); return; }
  if (st === 2) { nudge(i); hooks.hint('That cloud is marked. Unmark it first (hold it, or use Mark) to sweep it.'); return; }
  sweepAt(i);
  if (!SAVE.hintsSeen.mark && L.progress(G) > 0.3) hooks.teach('mark');
}
const nudges = {};
function nudge(i) { nudges[i] = S.t; A.sfx.nope(); }

// ---------- hints ----------
// Tap Hint once to light a cloud you can be sure of (and say why); tap again to do it.
export function hint() {
  const G = S.G; if (!G || G.over || S.won) return;
  if (S.hint) {
    const h = S.hint; S.hint = null;
    if (h.act === 'unmark') { L.toggleMark(G, h.cells[0]); A.sfx.unmark(); afterMove(); return; }
    if (h.act === 'mark') { for (const j of h.cells) if (G.st[j] === 0) { L.toggleMark(G, j); S.anim[j] = S.t; } A.sfx.mark(); afterMove(); return; }
    let any = false;
    for (const j of h.cells) if (G.st[j] === 0) { const r = L.sweep(G, j); if (r.opened.length) { openFx(r.opened, j); any = true; } }
    if (any) afterMove();
    return;
  }
  const h = L.hintFor(G); if (!h) return;
  G.hints++; S.hint = h; S.hintT = S.t; A.sfx.hint();
  S.cursor = h.cells[0];
  hooks.hint(h.why, centre(h.cells[0])[1] < (LY.gy + S.G.rows * LY.cs / 2)); hooks.changed(); save();
}

// ---------- the end ----------
function checkEnd() {
  const G = S.G;
  if (G.over === 'won' && !S.won) {
    S.won = true; S.endT = S.t + 0.35;
    const [lx, ly] = centre(S.lastI);
    // every comet lights, nearest the last sweep first; the great comet last
    const list = [];
    for (let i = 0; i < G.st.length; i++) if (G.comets[i] && i !== G.great) list.push(i);
    list.sort((a, b) => Math.hypot(...centre(a).map((v, k) => v - [lx, ly][k])) - Math.hypot(...centre(b).map((v, k) => v - [lx, ly][k])));
    const gap = Math.min(0.06, 1.3 / Math.max(1, list.length));
    S.lit = list.map((i, k) => [i, S.endT + k * gap]); S.lit.push([G.great, S.endT + list.length * gap + 0.25]);
    S.litNext = 0;
    S.flight = { t0: S.endT + list.length * gap + 0.9, from: G.great };
    A.sfx.solved(); A.fadeSong(1.5);
    hooks.say('Clear skies!');
    SAVE.game = null; persist();
  } else if (G.over === 'lost' && !S.lost) {
    S.lost = true; S.endT = S.t + 0.6;
    SAVE.game = null; persist();
    A.sfx.lost(); A.fadeSong(1.2);
    hooks.say('The night clouded over.');
  }
}

// ---------- input ----------
let down = null, holdTimer = 0;
const HOLD = 0.38;
export function pointerDown(x, y) {
  const i = cellAt(x, y);
  if (i < 0 || !S.G || S.won || S.lost) return;
  down = { i, x, y, t: S.t, held: false };
}
export function pointerMove(x, y) {
  if (!down) return;
  if (Math.hypot(x - down.x, y - down.y) > LY.cs * 0.6) down = null;
}
export function pointerUp() {
  if (!down) return;
  const d = down; down = null;
  if (!d.held) act(d.i, SAVE.mode);
}
// a hold does the other thing: marks in Sweep mode, sweeps in Mark mode
function checkHold() {
  if (!down || down.held || S.t - down.t < HOLD) return;
  down.held = true;
  const G = S.G, st = G.st[down.i];
  if (st === 0 || st === 2) {
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {}
    act(down.i, SAVE.mode === 1 ? 2 : 1);
  }
}
export function moveCursor(dr, dc) {
  const G = S.G; if (!G) return;
  const r = clamp(Math.floor(S.cursor / G.cols) + dr, 0, G.rows - 1), c = clamp((S.cursor % G.cols) + dc, 0, G.cols - 1);
  S.cursor = r * G.cols + c; S.keyT = S.t;
}
export function keyAct(mode) { act(S.cursor, mode || SAVE.mode); S.keyT = S.t; }

// music: how much of the clear sky is swept (0 to 3 layers)
export function musicLevel() { const G = S.G; if (!G) return 0; const p = L.progress(G); return p < 0.22 ? 0 : p < 0.5 ? 1 : p < 0.8 ? 2 : 3; }

// ---------- update ----------
export function update(dt) {
  S.t += dt; updateParts(dt);
  S.shake = Math.max(0, S.shake - dt); S.flash = Math.max(0, S.flash - dt);
  const G = S.G; if (!G) return;
  if (playing() && !G.over && !S.won && !S.lost) G.sec += dt;
  checkHold();
  if (S.won && S.lit) {
    while (S.litNext < S.lit.length && S.t >= S.lit[S.litNext][1]) {
      const [i] = S.lit[S.litNext], [x, y] = centre(i);
      sparks(x, y, '#ffd166', S.litNext < 20 ? 6 : 2);
      if (S.litNext < 14 || S.litNext % 3 === 0) A.sfx.light(S.litNext);
      S.litNext++;
    }
    const f = S.flight;
    if (f && !f.started && S.t >= f.t0) { f.started = true; A.sfx.great(); const [x, y] = centre(f.from); ring(x, y, '#9fe8ff', true); comic(W / 2, LY.gy + 40, 'CLEAR SKIES!', '#3a7bd5', true); starfall(W, ['#ffd166', '#9fe8ff', '#ff9bd2', '#ffffff']); }
    if (f && !S.done && S.t >= f.t0 + 1.9) { S.done = true; hooks.solved(); }
  }
  if (S.lost) {
    S.fog = Math.min(1, S.fog + dt * 0.8);
    if (!S.done && S.t >= S.endT + 1.4) { S.done = true; hooks.lost(); }
  }
}

// ---------- drawing ----------
const NUM = ['', '#7fd8ff', '#8cf08c', '#ffd166', '#ff9bd2', '#ff8a5c', '#b69cff', '#ffffff', '#e0e0e0'];
function drawCell(c, i) {
  const G = S.G, [x, y] = cellXY(i), cs = LY.cs, st = G.st[i], t = S.t;
  const a0 = S.anim[i], age = t - a0;
  const sp = cloudSprites().out[Math.floor(hash(i * 3.3 + G.seed % 97) * 3)];
  const wob = V.reduced ? 0 : Math.sin(t * 1.3 + (i % G.cols) * 0.55 + Math.floor(i / G.cols) * 0.35) * 0.6;
  const nudged = nudges[i] && t - nudges[i] < 0.25 ? Math.sin((t - nudges[i]) * 60) * 2 : 0;
  const cloud = (scale, alpha) => {
    const s = cs + sp.pad * 2;
    c.globalAlpha = alpha; c.drawImage(sp.cv, x + nudged - sp.pad - (s * scale - s) / 2, y + wob - sp.pad - (s * scale - s) / 2, s * scale, s * scale); c.globalAlpha = 1;
  };
  const showComet = G.comets[i] && (st === 3 || (S.lost && S.t >= S.endT) || (S.won && S.lit && S.lit.some(([j, tt]) => j === i && t >= tt)));
  if (st === 0 || st === 2) {
    if (showComet) { drawSkyCell(c, x, y, cs, 0.35); litComet(c, i, x, y, cs); return; }
    let sc = 1;
    if (st === 2 && age >= 0 && age < 0.25) sc = 1 + Math.sin((age / 0.25) * Math.PI) * 0.12;
    cloud(sc, 1);
    if (st === 2) {
      drawComet(c, x + cs * 0.56, y + cs * 0.56 + wob, cs * 0.55, { hue: 42, tail: 0.75 });
      // a wrong mark shows once the night is over
      if ((S.lost || S.won) && !G.comets[i]) { line(x + cs * 0.25, y + cs * 0.25, x + cs * 0.75, y + cs * 0.75, 3, '#e63946'); line(x + cs * 0.75, y + cs * 0.25, x + cs * 0.25, y + cs * 0.75, 3, '#e63946'); }
    }
    return;
  }
  if (st === 3) {
    drawSkyCell(c, x, y, cs, 0.85, '#7a1f3a');
    return;
  }
  // swept clear: the cloud puffs away, the number pops in
  const k = age < 0 ? 0 : Math.min(1, age / 0.3);
  if (k < 1) { if (age < 0) { cloud(1, 1); return; } cloud(1 + k * 0.45, 1 - k); }
  drawSkyCell(c, x, y, cs, 0.3 * k);
  const n = G.counts[i];
  if (n > 0) {
    const pop = k < 1 ? 0.5 + k * 0.65 : 1;
    c.save(); c.translate(x + cs / 2 + nudged, y + cs / 2 + 1); c.scale(pop, pop); c.globalAlpha = k;
    label(String(n), 0, 0, cs * 0.58, NUM[n]);
    c.restore(); c.globalAlpha = 1;
  } else if (hash(i * 5.1 + 2) > 0.7) {
    c.globalAlpha = 0.5 * k; star4(x + cs * (0.3 + hash(i) * 0.4), y + cs * (0.3 + hash(i * 2) * 0.4), cs * 0.09, '#eaf2ff', 0); c.globalAlpha = 1;
  }
}
function drawSkyCell(c, x, y, cs, a, col) {
  if (a <= 0) return;
  c.globalAlpha = a; roundRect(x + 1, y + 1, cs - 2, cs - 2, cs * 0.18); c.fillStyle = col || '#0a0726'; c.fill(); c.globalAlpha = 1;
}
function litComet(c, i, x, y, cs) {
  const G = S.G, great = i === G.great && S.won;
  if (great) { const look = cometOf(G.seed); if (!(S.flight && S.flight.started)) drawComet(c, x + cs * 0.56, y + cs * 0.56, cs * 0.75, { hue: look.hue, tail: look.tail, twin: look.twin, core: '#e8fbff' }); return; }
  drawComet(c, x + cs * 0.56, y + cs * 0.56, cs * 0.55, { hue: S.won ? 42 : 280, tail: 0.7, alpha: S.won ? 1 : 0.65, core: S.won ? '#fff1c2' : '#d8cfff' });
}
// a crack across the lens, spreading from where the comet was
function drawCracks(c) {
  if (!S.cracksArt.length) return;
  c.save(); c.lineCap = 'round';
  S.cracksArt.forEach((i, n) => {
    const [cx, cy] = centre(i), grow = Math.min(1, (S.t - (S.anim[i] || 0)) / 0.18 + (S.anim[i] < 0 ? 1 : 0));
    for (let k = 0; k < 6; k++) {
      let x = cx, y = cy, a = (k / 6) * 6.28 + hash(i * 13 + k * 7) * 0.8; const segs = 2 + Math.floor(hash(i + k * 3) * 2);
      c.beginPath(); c.moveTo(x, y);
      for (let s = 0; s < segs; s++) { const len = (LY.cs * 0.35 + hash(i * 3 + k * 11 + s) * LY.cs * 0.5) * grow; a += (hash(i + k + s * 5) - 0.5) * 0.9; x += Math.cos(a) * len; y += Math.sin(a) * len; c.lineTo(x, y); }
      c.strokeStyle = 'rgba(10,8,30,.45)'; c.lineWidth = 2.6; c.stroke();
      c.strokeStyle = 'rgba(230,245,255,.6)'; c.lineWidth = 1; c.stroke();
    }
    void n;
  });
  c.restore();
}
function drawHint(c) {
  const h = S.hint; if (!h || !S.G) return;
  const p = 0.5 + 0.5 * Math.sin((S.t - S.hintT) * 6), cs = LY.cs;
  for (const j of h.from) { const [x, y] = cellXY(j); c.lineWidth = 3; c.strokeStyle = `rgba(143,211,255,${0.6 + p * 0.4})`; roundRect(x + 1, y + 1, cs - 2, cs - 2, cs * 0.2); c.stroke(); }
  for (const j of h.cells) {
    const [x, y] = cellXY(j);
    c.lineWidth = 3.5; c.strokeStyle = h.act === 'sweep' ? `rgba(140,240,140,${0.5 + p * 0.5})` : `rgba(255,209,102,${0.5 + p * 0.5})`;
    roundRect(x - 1, y - 1, cs + 2, cs + 2, cs * 0.24); c.stroke();
  }
}
function drawCursor(c) {
  if (S.cursor < 0 || !S.keyT || S.t - S.keyT > 6) return;
  const [x, y] = cellXY(S.cursor), cs = LY.cs;
  c.lineWidth = 2.5; c.strokeStyle = '#ffffff'; c.setLineDash([4, 3]); roundRect(x, y, cs, cs, cs * 0.2); c.stroke(); c.setLineDash([]);
}
// the great comet's flight across the sky
function drawFlight(c) {
  const f = S.flight; if (!f || !f.started) return;
  const k = Math.min(1, (S.t - f.t0) / 1.6), e = 1 - Math.pow(1 - k, 2), [sx, sy] = centre(f.from), look = cometOf(S.G.seed);
  const ex = W + 80, ey = -80, mx = sx - 120, my = Math.min(sy, LY.gy + 60) - 60;
  const pt = (u) => [(1 - u) * (1 - u) * sx + 2 * (1 - u) * u * mx + u * u * ex, (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * my + u * u * ey];
  const [x, y] = pt(e), [x2, y2] = pt(Math.max(0, e - 0.05));
  const ang = Math.atan2(y2 - y, x2 - x);
  glow(x, y, 60, '#bfefff', 0.35);
  drawComet(c, x, y, LY.cs * (1.2 + e * 1.6), { hue: look.hue, tail: 1.6, twin: look.twin, ang, core: '#f2fdff' });
}
// the HUD: the moon and the sky's name, comets left, the clock
function drawHUD(c, info) {
  const G = S.G;
  c.fillStyle = 'rgba(8,6,28,.72)'; c.fillRect(0, 0, W, LY.hud);
  c.fillStyle = OUT; c.fillRect(0, LY.hud - 3, W, 3);
  drawMoon(c, 23, 23, 13, S.age, { lw: 2 });
  c.textAlign = 'left'; c.textBaseline = 'middle';
  c.font = "900 14px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.fillStyle = '#fff7e8'; c.fillText(info.title, 44, 15);
  c.font = "700 10.5px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.fillStyle = '#b9b0e6'; c.fillText(info.sub, 44, 32);
  const left = L.cometsLeft(G);
  drawComet(c, 228, 25, 15, { hue: 42, tail: 0.7 });
  label(String(left), 244, 24, 17, left < 0 ? '#ff8a5c' : '#ffd166', 'left');
}
const fmtClock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// three lenses on the hill: a crack for each comet swept by mistake
function drawLenses(c) {
  const G = S.G, y = LY.H - 36;
  label(fmtClock(G.sec), 348, y, 14, '#fff7e8', 'right');
  for (let k = 0; k < L.LENSES; k++) {
    const x = 18 + k * 19, cracked = k >= L.LENSES - G.cracks;
    ell(x, y, 8, 8, cracked ? '#5a4a7a' : '#bfe6ff', 2);
    if (!cracked) { c.globalAlpha = 0.7; ell(x - 2.5, y - 2.5, 2.2, 2.2, '#ffffff'); c.globalAlpha = 1; }
    else { line(x - 5, y - 4, x + 1, y + 1, 1.6, '#e9e1f7'); line(x + 1, y + 1, x + 4, y - 3, 1.6, '#e9e1f7'); line(x + 1, y + 1, x - 1, y + 6, 1.6, '#e9e1f7'); }
  }
}

export function draw(info) {
  const c = V.ctx, H = LY.H, G = S.G;
  c.save();
  if (S.shake > 0 && !V.reduced) c.translate((Math.random() - 0.5) * 9 * S.shake / 0.35, (Math.random() - 0.5) * 9 * S.shake / 0.35);
  backdrop(c, S.look, H, S.t, 1 / 60);
  if (G) {
    // a faint frame round the field
    c.globalAlpha = 0.5; roundRect(LY.gx - 5, LY.gy - 5, G.cols * LY.cs + 10, G.rows * LY.cs + 10, 10); c.fillStyle = 'rgba(8,6,28,.35)'; c.fill(); c.globalAlpha = 1;
    for (let i = 0; i < G.st.length; i++) drawCell(c, i);
    drawCracks(c);
    for (const i of S.cracksArt) { const [x, y] = cellXY(i); drawComet(c, x + LY.cs * 0.56, y + LY.cs * 0.56, LY.cs * 0.6, { hue: 8, core: '#ffb199', tail: 0.8 }); }
    drawHint(c); drawCursor(c);
  }
  hill(c, H, S.t, { dome: !G });
  if (G) drawLenses(c);
  if (S.fog > 0) {
    const g = c.createLinearGradient(0, H, 0, H - H * S.fog * 1.2);
    g.addColorStop(0, 'rgba(70,62,110,.92)'); g.addColorStop(1, 'rgba(70,62,110,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  drawFlight(c);
  drawParts();
  if (G) drawHUD(c, info);
  if (S.flash > 0) { c.globalAlpha = (S.flash / 0.35) * 0.35; c.fillStyle = S.flashCol; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  c.restore();
}
export { moonAge };

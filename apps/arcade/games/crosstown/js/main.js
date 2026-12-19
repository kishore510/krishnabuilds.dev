// Boot, layout, the frame loop and input. Crosstown is held upright: the
// stage is 360 logical px wide and as tall as the screen's shape allows
// (600-800). A crossword over a keyboard is a phone held in one hand, and the
// grid gets the height; a wide screen would only shrink the squares.
import { V, OUT, hash, mix, roundRect, ell, poly, line, glow, label, clamp } from './gfx.js';
import { app, init, SAVE, persist } from './save.js';
import * as X from './cross.js';
import * as A from './audio.js';
import * as D from './data.js';
import { drawParts, updateParts } from './fx.js';
import * as B from './board.js';
import * as U from './ui.js';

const $ = (id) => document.getElementById(id);
const W = 360, H_MIN = 600, H_MAX = 800;
init();
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d'); V.W = W;
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
U.setMusicLevelFn(B.musicLevel);
let SCALE = 1, DPR = 1;
// the title's crossword logo: CROSS across, TOWN down through its O
const TT = 40, titleY = () => Math.max(34, Math.min(110, (V.H - 600) * 0.5 + 40));

function fit() {
  const wrap = $('wrap'), aw = wrap.clientWidth || window.innerWidth, ah = wrap.clientHeight || window.innerHeight;
  V.H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  B.setPx(SCALE * DPR);
  B.layout(V.H);
  stage.style.setProperty('--title-top', titleY() + TT * 4 + 14 + 'px');
  stage.style.setProperty('--hint-y', B.LY.clueY - 8 + 'px'); stage.style.setProperty('--H', V.H + 'px');
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { A.suspend(); B.save(); if (app.screen === 'play' && B.S.p && !B.S.won) U.openMenu(); }
  else A.resume();
});
window.addEventListener('pagehide', () => { A.suspend(); B.save(); });
B.setPlayingFn(() => app.screen === 'play' && app.view === 'play' && !document.hidden);

// ---------- input ----------
function toStage(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
stage.addEventListener('pointerdown', (e) => {
  A.initAudio();
  if (app.screen !== 'play' && A.getSongMode() === 'none') A.startSong('title', 'menu');
  if (e.target.closest('button, input, label, a')) return;
  if (app.screen !== 'play' || app.view !== 'play') return;
  const p = toStage(e); e.preventDefault();
  B.pointerDown(p.x, p.y);
});
stage.addEventListener('contextmenu', (e) => e.preventDefault());
const DIRS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (app.screen === 'play') U.openMenu(); else if (app.screen === 'menu') U.showScreen(null); return; }
  if (e.key === '0') { toggleMute(); return; }
  if (app.screen !== 'play' || app.view !== 'play' || !B.S.p || B.S.won) return;
  A.initAudio();
  const k = e.key;
  if (/^[a-zA-Z]$/.test(k)) { B.pressKey(k.toUpperCase()); e.preventDefault(); }
  else if (k === 'Backspace' || k === 'Delete') { B.pressKey('<'); e.preventDefault(); }
  else if (DIRS[k]) { B.moveCursor(...DIRS[k]); e.preventDefault(); }
  else if (k === 'Enter' || k === 'Tab') { B.nextWord(e.shiftKey ? -1 : 1); e.preventDefault(); }
  else if (k === ' ') { B.toggleDir(); e.preventDefault(); }
  else if (k === '1') B.pressKey('*');
  else if (k === '2') B.pressKey('?');
  else if (k === '3' || k === '/') B.toggleMystery();
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
  const px = SCALE * DPR;
  V.ctx.setTransform(px, 0, 0, px, 0, 0);
  if ((app.view === 'play' || app.view === 'result') && B.S.p) { B.update(dt); B.draw(); }
  else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
// The title and the other screens: the crossword logo lighting square by
// square over a row of houses at dusk, their windows coming on.
let sceneT = 0;
const LOGO = [[1, 0, 'C'], [1, 1, 'R'], [1, 2, 'O'], [1, 3, 'S'], [1, 4, 'S'], [0, 2, 'T'], [2, 2, 'W'], [3, 2, 'N']];
function drawMenuScene(dt) {
  sceneT += dt; updateParts(dt);
  const c = V.ctx, H = V.H, t = sceneT;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c2350'); g.addColorStop(0.6, '#6b4a8a'); g.addColorStop(1, '#e8906a');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { const tw = 0.5 + 0.5 * Math.sin(t * 1.3 + i * 1.7); c.fillStyle = `rgba(255,255,255,${0.12 + tw * 0.4})`; c.fillRect(hash(i * 5.1) * W, hash(i * 2.3) * H * 0.55, 1.5, 1.5); }
  // the moon
  glow(300, 70, 60, '#fff1c2', 0.35); ell(300, 70, 18, 18, '#fff3d6', 2);
  // houses along the bottom, windows lighting one by one
  const base = H - 6;
  for (let i = 0; i < 11; i++) {
    const x = i * 34 - 8, hh = 52 + hash(i * 9.1) * 46, roof = ['#e4572e', '#f3a712', '#4f9dd9', '#8e7dbe', '#d1495b'][i % 5];
    roundRect(x, base - hh, 32, hh, 3); c.fillStyle = mix('#3a2f55', roof, 0.15); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    poly([[x - 2, base - hh + 1], [x + 16, base - hh - 16 - hash(i) * 8], [x + 34, base - hh + 1]], roof, 2);
    for (let r = 0; r < Math.floor(hh / 22); r++) for (let k = 0; k < 2; k++) {
      const on = V.reduced || ((t * 0.9 + hash(i * 13 + r * 7 + k) * 8) % 10) > 3;
      c.fillStyle = on ? '#ffe08a' : '#2d3560'; c.fillRect(x + 6 + k * 13, base - hh + 10 + r * 22, 7, 9);
    }
  }
  // the logo
  const y0 = titleY(), x0 = (W - TT * 5) / 2;
  LOGO.forEach(([r, col, ch], k) => {
    const lit = V.reduced ? 1 : clamp((t - 0.3 - k * 0.12) / 0.25, 0, 1), x = x0 + col * TT, y = y0 + r * TT;
    if (lit > 0) { c.globalCompositeOperation = 'lighter'; glow(x + TT / 2, y + TT / 2, TT * 1.1, '#ffb347', 0.28 * lit); c.globalCompositeOperation = 'source-over'; }
    const bob = V.reduced ? 0 : Math.sin(t * 2 + k * 0.7) * 1.5;
    c.save(); c.translate(x + TT / 2, y + TT / 2 + bob); c.rotate(-0.04);
    roundRect(-TT / 2 + 2, -TT / 2 + 2, TT - 4, TT - 4, 7); c.fillStyle = OUT; c.fill();
    roundRect(-TT / 2 + 2, -TT / 2 - 1, TT - 4, TT - 4, 7); c.fillStyle = mix('#fff7e8', '#ffd77a', lit); c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
    c.font = `900 ${TT * 0.6}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = lit > 0.5 ? '#7a3e00' : OUT; c.fillText(ch, 0, 1);
    c.restore();
  });
  // lamps at the ends of the two words
  [[x0 - 14, y0 + TT * 1.5], [x0 + TT * 5 + 14, y0 + TT * 1.5], [x0 + TT * 2.5, y0 - 12], [x0 + TT * 2.5, y0 + TT * 4 + 10]].forEach(([x, y], k) => {
    const on = V.reduced || t > 1.3 + k * 0.1;
    if (on) { c.globalCompositeOperation = 'lighter'; glow(x, y, 20, '#ffb347', 0.5); c.globalCompositeOperation = 'source-over'; }
    ell(x, y, 5, 5, on ? '#ffd166' : '#55597a', 1.5);
  });
  if (app.view !== 'title') { c.fillStyle = 'rgba(14,10,40,.5)'; c.fillRect(0, 0, W, H); }
  drawParts();
}
fit();
app.view = 'title';
U.openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.crosstown = {
  app, S: B.S, get SAVE() { return SAVE; }, X, A, V, B, U, D, persist, fit,
  playNb: U.playNb, playShift: U.playShift, playOn: U.playOn, openTitle: U.openTitle, openTown: U.openTown, openResult: U.openResult, openMenu: U.openMenu, openSettings: U.openSettings, openHow: U.openHow,
  // type a whole string on the keyboard on screen, a key at a time
  type(s) { for (const ch of s) B.pressKey(ch); },
  // fill street wi from its answer, as a player who knows it
  solveWord(wi) { const W = B.S.puz.words[wi]; for (const i of W.cells) { B.tapCell(i); if (B.S.cur !== i) continue; if (B.curWord() !== wi) B.toggleDir(); B.typeLetter(B.S.puz.cells[i]); } },
  // light every street, then name the landmark
  solve() { const P = B.S.puz; if (!B.S.finale) B.S.mode = 'grid'; P.words.forEach((W, wi) => { if (!B.S.p.solved.has(wi)) { B.S.dir = W.dir; B.S.cur = W.cells[0]; for (const i of W.cells) if (!X.locked(B.S.p, i)) { B.S.cur = i; B.S.dir = W.dir; B.typeLetter(P.cells[i]); } } }); if (!B.S.p.mys.solved) { if (B.S.mode !== 'mys') B.toggleMystery(); for (const ch of P.mys.ans) B.typeLetter(ch); } },
};

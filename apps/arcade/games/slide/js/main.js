// Boot, layout, the frame loop and input. Slide is held upright: the stage is
// 360 logical px wide and as tall as the screen's shape allows (600-800). The
// slide wants the phone's width and sits under the thumb; taller phones get a
// bigger theatre screen above it.
import { V } from './gfx.js';
import { app, init, SAVE, persist } from './save.js';
import * as L from './logic.js';
import * as Pz from './puzzle.js';
import * as A from './audio.js';
import { drawParts, updateParts } from './fx.js';
import * as B from './board.js';
import * as U from './ui.js';
import { BANK } from './bank.js';
import { PLATES, SHOWS } from './data.js';

const $ = (id) => document.getElementById(id);
const W = 360, H_MIN = 600, H_MAX = 800;
init();
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d'); V.W = W;
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

// room above the title's logo for the theatre
const titleTop = () => Math.max(170, Math.min(360, V.H - 380));
function fit() {
  const wrap = $('wrap'), aw = wrap.clientWidth || window.innerWidth, ah = wrap.clientHeight || window.innerHeight;
  V.H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  B.layout(V.H);
  stage.style.setProperty('--bar-y', B.LY.barY + 'px');
  stage.style.setProperty('--title-top', titleTop() + 'px');
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { A.suspend(); B.save(); if (app.screen === 'play' && B.S.G && !B.S.won) U.openMenu(); }
  else A.resume();
});
window.addEventListener('pagehide', () => { A.suspend(); B.save(); });
B.setPlayingFn(() => app.screen === 'play' && app.view === 'play');

// ---------- input ----------
function toStage(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
let tracking = false;
stage.addEventListener('pointerdown', (e) => {
  A.initAudio();
  if (app.screen !== 'play' && A.getSongMode() === 'none') A.startSong('title', 'menu');
  if (e.target.closest('button, input, label, a')) return;
  if (app.view === 'show' && app.screen === 'show') { U.showAdvance(); return; }
  if (app.screen !== 'play' || app.view !== 'play') return;
  const p = toStage(e); e.preventDefault(); tracking = true;
  B.pointerDown(p.x, p.y);
});
window.addEventListener('pointerup', (e) => { if (!tracking) return; tracking = false; const p = toStage(e); B.pointerUp(p.x, p.y); });
window.addEventListener('pointercancel', () => { tracking = false; B.pointerUp(-999, -999); });
const DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (app.screen === 'play') U.openMenu(); else if (app.screen === 'menu') U.showScreen(null); return; }
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 'm') { toggleMute(); return; }
  if (app.screen !== 'play' || app.view !== 'play' || !B.S.G || B.S.won) return;
  A.initAudio();
  if (DIRS[k]) { B.move(DIRS[k]); e.preventDefault(); }
  else if (k === 'p' && !e.repeat) B.setPeek(true);
  else if (k === 'n') U.toggleNumbers();
  else if (k === 'h') B.hint();
});
window.addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 'p') B.setPeek(false); });
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);

// ---------- loop ----------
let last = performance.now(), t = 0;
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; t += dt;
  const px = SCALE * DPR;
  V.ctx.setTransform(px, 0, 0, px, 0, 0);
  if ((app.view === 'play' || app.view === 'result') && B.S.G) {
    if (app.screen === 'play' || B.S.won) B.update(dt); else updateParts(dt);
    B.draw(V.H);
  } else if (app.view === 'show') drawShow(dt);
  else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
// The title: the theatre, projecting the last slide you finished (alive), or
// the first slide, soft, before you have played.
let sceneT = 0;
function titleSlide() {
  const done = PLATES.filter((p) => SAVE.plates[p.id]);
  if (!done.length) return { id: PLATES[0].id, focus: 3 };
  const p = done[done.length - 1]; return { id: p.id, focus: SAVE.plates[p.id].focus };
}
function drawMenuScene(dt) {
  sceneT += dt; updateParts(dt);
  const c = V.ctx, top = titleTop(), s = titleSlide();
  c.fillStyle = '#1a0b1e'; c.fillRect(0, 0, W, V.H);
  B.drawTheatre(0, top, sceneT, { n: 3, live: s.id, focus: s.focus, curtain: Math.min(1, 0.55 + sceneT * 0.3) });
  c.fillStyle = '#2a0f2c'; c.fillRect(0, top, W, 4);
  // the stage boards below
  const g = c.createLinearGradient(0, top, 0, V.H); g.addColorStop(0, '#3a1a2a'); g.addColorStop(1, '#170818'); c.fillStyle = g; c.fillRect(0, top + 4, W, V.H - top - 4);
  for (let k = 0; k < 9; k++) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, top + 20 + k * 52, W, 2); }
  if (app.view !== 'title') { c.fillStyle = 'rgba(20,8,24,.35)'; c.fillRect(0, 0, W, V.H); }
  drawParts();
}
// The show: the theatre fills the stage above the caption.
function drawShow(dt) {
  U.updateShow(dt); updateParts(dt);
  const c = V.ctx, SH = U.SH, sh = SHOWS[SH.si], h = V.H - 150;
  const id = `${sh.id}${SH.k}`, prev = SH.prev >= 0 ? `${sh.id}${SH.prev}` : null, rec = SAVE.plates[id];
  c.fillStyle = '#1a0b1e'; c.fillRect(0, 0, W, V.H);
  B.drawTheatre(0, h, SH.t + SH.k * 3, { n: 3, live: id, prev, fade: SH.fade, focus: rec ? rec.focus : 1, curtain: SH.curtain });
  const g = c.createLinearGradient(0, h, 0, V.H); g.addColorStop(0, '#3a1a2a'); g.addColorStop(1, '#170818'); c.fillStyle = g; c.fillRect(0, h, W, V.H - h);
  c.fillStyle = '#2a0f2c'; c.fillRect(0, h, W, 4);
  drawParts();
}
fit();
app.view = 'title';
U.openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.slide = {
  app, S: B.S, get SAVE() { return SAVE; }, L, Pz, A, V, B, U, BANK, PLATES, SHOWS, persist, fit,
  playPlate: U.playPlate, playRoom: U.playRoom, resume: U.resume, openTitle: U.openTitle, openProg: U.openProg, openRoom: U.openRoom, openShow: U.openShow, openResult: U.openResult, openMenu: U.openMenu,
  tap: (i) => B.tapCell(i),
  // play the quick solver's line from here, `n` taps (or to the end)
  solve(n = 1e9, w = 1.4) { const G = B.S.G; if (!G) return 0; const path = L.quick(G.board, w, 400000) || []; let k = 0; for (const cell of path) { if (k++ >= n || G.done) break; B.tapCell(cell); } return k; },
  // play the optimal line (3 x 3 and most 4 x 4 only)
  best() { const G = B.S.G; const o = L.optimal(G.board, 5e6); for (const cell of o.path) B.tapCell(cell); return o.len; },
};

// Boot, layout, the frame loop and input. Air Hockey is held upright: the
// table is long, your thumb plays from the bottom end, and the rival leans
// over the far one. The stage is 360 logical px wide and as tall as the
// screen allows (624-800); the table is the same size on every screen and
// the room behind the rival grows on tall phones.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, RIVALS, TABLES } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as Rules from './rules.js';
import * as League from './league.js';
import { S, update, drawScene, drawMenuScene, aim, relayout, L } from './world.js';
import { openTitle, pauseGame, resumeGame, begin, openLeague, showScreen } from './ui.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

function fit() {
  const wrap = $('wrap'), aw = wrap.clientWidth || window.innerWidth, ah = wrap.clientHeight || window.innerHeight;
  // the height follows the screen's shape, so tall phones aren't letterboxed
  const H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  if (!(app.screen === 'play' || app.screen === 'pause')) { V.H = H; relayout(); }
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  V.k = SCALE * DPR;
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE); stage.style.setProperty('--list-h', (V.H - 200) + 'px');
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input ----------
// Drag anywhere on your half: the mallet follows the finger, held a little
// above it so the thumb never hides it. A mouse moves it directly.
function playing() { return app.screen === 'play' && !app.paused && S.m && !S.m.over && S.mode !== 'demo'; }
const toLogical = (e) => { const rc = cv.getBoundingClientRect(); return { x: ((e.clientX - rc.left) / rc.width) * W, y: ((e.clientY - rc.top) / rc.height) * V.H }; };
const LIFT = 34;
let drag = null;
function follow(e) { const p = toLogical(e); aim(p.x, p.y - (e.pointerType === 'mouse' ? 0 : LIFT)); }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  drag = e.pointerId;
  try { stage.setPointerCapture(e.pointerId); } catch (err) {}
  follow(e);
});
stage.addEventListener('pointermove', (e) => {
  if (!playing()) return;
  if (e.pointerType === 'mouse' && drag === null) { follow(e); return; }
  if (drag !== e.pointerId) return;
  // every coalesced sample, so a fast swipe keeps its speed
  const list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
  follow(list && list.length ? list[list.length - 1] : e);
});
const up = (e) => { if (drag === e.pointerId) drag = null; };
stage.addEventListener('pointerup', up);
stage.addEventListener('pointercancel', up);
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') toggleMute();
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('pauseBtn').addEventListener('click', pauseGame);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.clock += dt;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if (S.m && S.mode !== 'demo' && (app.screen === 'play' || app.screen === 'pause' || app.screen === 'result')) {
    if (!app.paused && app.screen === 'play') update(dt);
    drawScene(app.paused ? 0 : dt);
  } else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.airHockey = { app, S, SAVE, Rules, League, A, V, L: () => L, RIVALS, TABLES, begin, openTitle, openLeague, showScreen, pauseGame, resumeGame, persist, update, aim, fit };

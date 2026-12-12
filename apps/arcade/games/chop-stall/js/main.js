// Boot, layout, the frame loop and input. Chop Stall is held upright: the
// tickets hang along the top, things are thrown up from behind the counter
// at the bottom, and one thumb swipes. The stage is 360 logical px wide and
// as tall as the screen allows (620-800), fixed during a night.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, DISHES } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as Rules from './rules.js';
import { S, update, drawScene, drawMenuScene, pointerDown, pointerMove, pointerUp } from './world.js';
import { openTitle, pauseGame, resumeGame, begin, openMenu, showScreen } from './ui.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

function fit() {
  const wrap = $('wrap'), aw = wrap.clientWidth || window.innerWidth, ah = wrap.clientHeight || window.innerHeight;
  const H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  if (!S.n) V.H = H;
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE); stage.style.setProperty('--list-h', (V.H - 190) + 'px');
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: swipe to cut, tap to catch ----------
function playing() { return app.screen === 'play' && !app.paused && S.n && !S.n.over; }
const toLogical = (e) => { const rc = cv.getBoundingClientRect(); return { x: ((e.clientX - rc.left) / rc.width) * W, y: ((e.clientY - rc.top) / rc.height) * V.H }; };
let drag = null;
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  drag = e.pointerId;
  try { stage.setPointerCapture(e.pointerId); } catch (err) {}
  const p = toLogical(e); pointerDown(p.x, p.y, e.timeStamp);
});
stage.addEventListener('pointermove', (e) => {
  if (!playing() || drag !== e.pointerId) return;
  // every coalesced sample, so a fast swipe cuts along its whole path
  const list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
  for (const ev of list && list.length ? list : [e]) { const p = toLogical(ev); pointerMove(p.x, p.y, ev.timeStamp); }
});
const up = (e) => { if (drag === e.pointerId) { drag = null; pointerUp(); } };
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
  if (S.n && (app.screen === 'play' || app.screen === 'pause' || app.screen === 'result')) {
    if (!app.paused && (app.screen === 'play' || app.screen === 'result')) update(dt);
    drawScene(dt);
  } else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.chopStall = { app, S, SAVE, Rules, A, V, DISHES, begin, openTitle, openMenu, showScreen, pauseGame, resumeGame, persist, update, fit, pointerDown, pointerMove, pointerUp };

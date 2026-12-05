// Boot, layout, the frame loop and input. Shard Rush is held upright: the
// stage is 360 logical px wide and as tall as the screen allows (600-780).
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, WINDOWS, HALLS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as R from './rules.js';
import * as WD from './world.js';
import { S, update, drawScene, drawMenuScene, layout, pointerDown, pointerMove, pointerUp, keyMove, keyPick, arm } from './world.js';
import { openTitle, openGallery, openBrief, beginWindow, beginRush, pauseGame, resumeGame, placeHint } from './ui.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

function fit() {
  const aw = window.innerWidth, ah = window.innerHeight - (window.kbNavbarHeight || 0) - (window.kbBottomReserve || 0);
  // the height follows the screen's shape, so tall phones aren't letterboxed
  const H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  if (!S.mode) { V.H = H; layout(); } // keep the stage the same during a game
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  stage.style.setProperty('--list-h', Math.max(300, V.H - 110));
  placeHint();
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: swipe a shard into its neighbour, or tap two ----------
function playing() { return app.screen === 'play' && !app.paused && S.mode; }
function logical(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
let pid = null;
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label, #tray')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  pid = e.pointerId;
  const p = logical(e); pointerDown(p.x, p.y);
});
stage.addEventListener('pointermove', (e) => { if (e.pointerId !== pid || !playing()) return; const p = logical(e); pointerMove(p.x, p.y); });
const up = (e) => { if (e.pointerId !== pid) return; pid = null; if (playing()) pointerUp(); };
stage.addEventListener('pointerup', up);
stage.addEventListener('pointercancel', up);

window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) {
    e.preventDefault();
    if (e.code === 'Escape' && S.arm && !app.paused) { arm(S.arm); return; }
    app.paused ? resumeGame() : pauseGame(); return;
  }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (!playing()) return;
  const dir = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }[e.code];
  if (dir) { e.preventDefault(); keyMove(dir); }
  if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); keyPick(); }
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('pauseBtn').addEventListener('click', pauseGame);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if (S.mode && (app.screen === 'play' || app.screen === 'pause' || app.screen === 'result')) {
    if (!app.paused && app.screen !== 'pause') update(dt);
    drawScene(app.paused ? 0 : dt);
  } else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.shardRush = { app, S, SAVE, R, A, WD, WINDOWS, HALLS, openTitle, openGallery, openBrief, beginWindow, beginRush, pauseGame, resumeGame };

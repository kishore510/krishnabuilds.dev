// Boot, layout, the frame loop and input. Salvo is held upright: the stage
// is 360 logical px wide and as tall as the screen's shape allows
// (640-800): the admiral's strip on top, enemy waters, then the deck of
// your ship with your orders, your own waters and their fleet.
import { V } from './gfx.js';
import { W, N, H_MIN, H_MAX, ADMIRALS, ORDERS, SHIPS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as R from './battle.js';
import { S, L, update, drawScene, drawMenuScene, layout, down, move, up, cancel, myTurn, pickOrder, fireAt } from './world.js';
import { openTitle, openTable, openHarbour, pauseGame, resumeGame, begin } from './ui.js';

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
  V.H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  S.res = Math.min(3, Math.round(SCALE * DPR * 4) / 4 || 1);
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  layout();
  $('harbour').style.top = `calc(${L.deck + 10}px * var(--s, 1))`;
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: touch to aim, let go to fire; drag ships in the harbour ----------
let ptr = null;
const live = () => !app.paused && (app.screen === 'play' || app.screen === 'harbour');
function toStage(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show:not(#harbour), #harbour, input, label')) return;
  A.initAudio();
  if (!live() || ptr != null) return;
  e.preventDefault(); ptr = e.pointerId; S.kb = null;
  try { stage.setPointerCapture(e.pointerId); } catch (err) {}
  down(toStage(e));
});
stage.addEventListener('pointermove', (e) => { if (e.pointerId === ptr && live()) move(toStage(e)); });
stage.addEventListener('pointerup', (e) => { if (e.pointerId !== ptr) return; ptr = null; if (live()) up(toStage(e)); else cancel(); });
stage.addEventListener('pointercancel', (e) => { if (e.pointerId === ptr) { ptr = null; cancel(); } });

// keys: arrows / WASD move a cursor on enemy waters, Space / Enter fire,
// 1-4 pick an order (again to turn it), P / Escape pause, M mute
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'harbour' || app.screen === 'pause')) { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (app.screen !== 'play' || app.paused || !S.B) return;
  const mv = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[e.code];
  if (mv) { e.preventDefault(); const k = S.kb || [4, 4]; S.kb = [Math.max(0, Math.min(N - 1, k[0] + mv[0])), Math.max(0, Math.min(N - 1, k[1] + mv[1]))]; if (myTurn()) S.aim = S.kb.slice(); A.sfx.aim(); return; }
  if ((e.code === 'Space' || e.code === 'Enter') && myTurn() && S.kb) { e.preventDefault(); A.initAudio(); fireAt(S.kb[0], S.kb[1]); S.aim = S.kb.slice(); return; }
  const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[e.code];
  if (n != null && myTurn()) { const ids = ['shell', ...Object.keys(S.B.p.charge)]; if (ids[n]) pickOrder(ids[n]); }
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
  if (S.mode && (app.screen === 'play' || app.screen === 'pause' || app.screen === 'harbour' || app.screen === 'result')) {
    if (!app.paused && app.screen !== 'pause') update(dt);
    drawScene();
  } else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.salvo = { app, S, L, SAVE, R, A, ADMIRALS, ORDERS, SHIPS, openTitle, openTable, openHarbour, begin, pauseGame, resumeGame, persist, pickOrder, fireAt, myTurn };

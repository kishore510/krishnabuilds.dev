// Boot, layout, the frame loop and input. Lane Racer is held upright: the
// stage is 360 logical px wide and as tall as the screen's shape allows
// (560-800), so a taller phone sees further up the road. Your car sits a
// fixed distance above the brake pedal at the bottom.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, CARS, carById, TOWNS, ROADS, REGIONS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as R from './trip.js';
import { S, update, drawScene, drawMenuScene, PEDAL_H } from './world.js';
import { openTitle, pauseGame, resumeGame, beginTrip, openTown, openAtlas, openGarage, endTrip } from './ui.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

function fit() {
  const wrap = $('wrap'), aw = wrap.clientWidth || window.innerWidth, ah = wrap.clientHeight || window.innerHeight;
  V.H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  V.res = SCALE * DPR;
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE); stage.style.setProperty('--list-h', (V.H - 150) + 'px'); stage.style.setProperty('--pedal', PEDAL_H + 'px');
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: tap a half to change lane, hold the pedal to brake ----------
function playing() { return app.screen === 'play' && !app.paused && S.trip && S.trip.leg && !S.trip.over && !S.trip.leg.done; }
const pedalIds = new Set();
function toFrame(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  const p = toFrame(e);
  if (p.y >= V.H - PEDAL_H) { pedalIds.add(e.pointerId); S.pedal = true; try { stage.setPointerCapture(e.pointerId); } catch (err) {} }
  else R.steer(S.trip, p.x < W / 2 ? -1 : 1);
});
function lift(e) { if (pedalIds.delete(e.pointerId)) S.pedal = pedalIds.size > 0; }
stage.addEventListener('pointerup', lift);
stage.addEventListener('pointercancel', lift);

window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (!playing() || e.repeat) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); R.steer(S.trip, -1); }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); R.steer(S.trip, 1); }
  if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') { e.preventDefault(); S.keyBrake = true; }
});
window.addEventListener('keyup', (e) => { if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') S.keyBrake = false; });
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('pauseBtn').addEventListener('click', pauseGame);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if (S.trip && S.trip.leg) {
    if (!app.paused && app.screen !== 'pause') update(dt);
    drawScene(app.paused ? 0 : dt);
  } else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it except the
// title's car, which reads carDef.
window.laneRacer = {
  app, S, SAVE, R, A, CARS, TOWNS, ROADS, REGIONS, persist, beginTrip, openTown, openAtlas, openGarage, openTitle, endTrip, pauseGame, resumeGame,
  carDef: () => carById[SAVE.car],
};

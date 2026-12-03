// Boot, layout, the frame loop and input.
import { V } from './gfx.js';
import { app, SAVE, persist } from './save.js';
import { NIGHTS, SEASONS, UNITS, FOES } from './data.js';
import * as A from './audio.js';
import * as G from './siege.js';
import { S, update, drawScene, drawMenuScene, hitTest, setSiege } from './world.js';
import { toWorld } from './scenery.js';
import { openTitle, openDay, openKeep, openSeasons, startSiege, beginNight, pauseGame, resumeGame, openPick, closePick, hideHint } from './ui.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

function fit() {
  const aw = window.innerWidth, ah = window.innerHeight - (window.kbNavbarHeight || 0) - (window.kbBottomReserve || 0);
  V.W = Math.round(Math.max(640, Math.min(1000, (450 * aw) / ah)));
  V.H = 450;
  SCALE = Math.min(aw / V.W, ah / 450);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(V.W * SCALE * DPR); cv.height = Math.round(450 * SCALE * DPR);
  cv.style.width = V.W * SCALE + 'px'; cv.style.height = 450 * SCALE + 'px';
  stage.style.width = V.W * SCALE + 'px'; stage.style.height = 450 * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  V.dpr = Math.round(SCALE * DPR * 100) / 100; // pixels per logical unit, for the cached sky
  const portrait = window.innerWidth < window.innerHeight;
  if (!portrait && pendingStart) { const go = pendingStart; pendingStart = null; setTimeout(() => (go === 'resume' ? resumeGame() : null), 50); }
  $('rotateHint').style.display = portrait ? 'flex' : 'none';
  window.kbSetChromeHidden?.(portrait || document.body.classList.contains('playing'));
  if (portrait) {
    $('portraitGo').textContent = app.paused ? 'Resume' : 'Start'; $('portraitGo').style.display = '';
    $('portraitMsg').textContent = app.paused ? 'Paused. The game turns sideways when you resume.' : 'The game turns sideways when you start.';
    pauseGame();
  }
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('fullscreenchange', () => setTimeout(fit, 100));
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// Held upright: Start goes fullscreen and locks landscape where the browser
// allows (Android); otherwise it asks you to turn the phone.
let pendingStart = null;
$('portraitGo').addEventListener('click', () => {
  A.initAudio();
  const p = window.kbEnterFullscreen ? window.kbEnterFullscreen(document.documentElement) : null;
  const wasPaused = app.paused;
  Promise.resolve(p).then((locked) => {
    setTimeout(() => {
      if (window.innerWidth >= window.innerHeight) { if (wasPaused) resumeGame(); return; }
      if (!locked) { pendingStart = wasPaused ? 'resume' : 'go'; $('portraitMsg').textContent = 'Now turn your phone sideways.'; $('portraitGo').style.display = 'none'; }
    }, 400);
  });
});

// ---------- input ----------
function stagePoint(e) {
  const r = stage.getBoundingClientRect();
  return toWorld((e.clientX - r.left) / SCALE, (e.clientY - r.top) / SCALE);
}
const night = () => app.screen === 'play' && !app.paused && S.run && !S.run.done;
function setAim(on) {
  S.aim = on; S.aimX = null;
  stage.classList.toggle('aiming', on);
}
function doVolley(x) {
  if (!S.run || S.run.volley.cd > 0) return false;
  if (G.volley(S.run, x)) { setAim(false); return true; }
  return false;
}
function doOil() { if (S.run && G.oilReady(S.run) && G.pour(S.run)) return true; A.sfx.no(); return false; }

stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label, #pick')) return;
  A.initAudio();
  const dayOn = app.screen === 'day';
  if (!night() && !dayOn) return;
  e.preventDefault();
  if ($('hint').classList.contains('show')) hideHint();
  const w = stagePoint(e);
  const h = hitTest(w.x, w.y);
  if (S.aim && night()) {
    if (h && h.kind === 'ladder') { G.shove(S.run, h.i); return; }
    if (w.x > 230) { doVolley(w.x); return; }
    setAim(false); return;
  }
  if (!h) { closePick(); return; }
  if (h.kind === 'ladder' && night()) { closePick(); G.shove(S.run, h.i); }
  else if (h.kind === 'post') { if (S.pick && S.pick.id === h.post.id) closePick(); else openPick(h.post); }
  else closePick();
});
stage.addEventListener('pointermove', (e) => { if (S.aim) S.aimX = stagePoint(e).x; });

$('volleyBtn').addEventListener('click', () => {
  A.initAudio();
  if (!night()) return;
  if (S.run.volley.cd > 0) { A.sfx.no(); return; }
  setAim(!S.aim); A.sfx.ui();
});
$('oilBtn').addEventListener('click', () => { A.initAudio(); if (night()) doOil(); });

window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && app.screen === 'play') {
    e.preventDefault();
    if (S.aim && e.code === 'Escape') { setAim(false); return; }
    app.paused ? resumeGame() : pauseGame(); return;
  }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (!night()) return;
  if (e.code === 'KeyV') { if (S.run.volley.cd <= 0) setAim(!S.aim); else A.sfx.no(); }
  else if (e.code === 'KeyO') doOil();
  else if (e.code >= 'Digit1' && e.code <= 'Digit3') { const i = +e.code.slice(5) - 1; if (S.run.ladders[i]) G.shove(S.run, i); }
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('fsBtn').addEventListener('click', () => (document.fullscreenElement ? window.kbExitFullscreen?.() : window.kbEnterFullscreen?.(document.documentElement)));
$('pauseBtn').addEventListener('click', pauseGame);

// the VOLLEY and OIL buttons show their cooldowns as a sweeping cone
function updateButtons() {
  const run = S.run;
  if (!run || app.screen !== 'play') return;
  const vb = $('volleyBtn'), ob = $('oilBtn');
  const ve = G.volleyEvery(run.s), vk = Math.max(0, run.volley.cd) / ve;
  vb.style.setProperty('--cd', vk.toFixed(3));
  vb.classList.toggle('ready', vk <= 0 && !S.aim);
  vb.classList.toggle('armed', S.aim);
  const hasOil = run.s.tree.walls >= 2;
  ob.style.display = hasOil ? '' : 'none';
  if (hasOil) {
    const ok = G.oilReady(run);
    ob.style.setProperty('--cd', (Math.max(0, run.oil.cd) / 22).toFixed(3));
    ob.classList.toggle('ready', ok);
  }
  if (S.aim && run.done) setAim(false);
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if (S.s && (app.screen === 'play' || app.screen === 'result' || app.screen === 'pause' || app.screen === 'day')) {
    if (!app.paused) update(dt);
    drawScene(app.paused ? 0 : dt);
    updateButtons();
  } else {
    const sg = SAVE.siege;
    drawMenuScene(dt, sg ? sg.season : Math.min(SAVE.open, SEASONS.length - 1), SAVE.keep);
  }
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.castleHold = {
  app, S, SAVE, G, A, NIGHTS, SEASONS, UNITS, FOES, persist,
  openTitle, openDay, openKeep, openSeasons, startSiege, beginNight, pauseGame, resumeGame, openPick, closePick,
  setSiege, setAim, doVolley, doOil,
};

// Boot, layout, the frame loop and input.
import { V } from './gfx.js';
import { app, SAVE, persist, highestOpen } from './save.js';
import { MISSIONS, THEMES, CMDS, ETYPES } from './data.js';
import * as A from './audio.js';
import { S, R, update, drawScene, drawMenuScene, onDrum, startRun } from './world.js';
import { drawMap } from './scenery.js';
import { openTitle, openMap, pauseGame, resumeGame, calibTap, setPlayUI, begin, openBrief } from './ui.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.reduced = SAVE.reduced || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

function fit() {
  const aw = window.innerWidth, ah = window.innerHeight - (window.kbNavbarHeight || 0) - (window.kbBottomReserve || 0);
  V.W = Math.round(Math.max(640, Math.min(1000, (450 * aw) / ah))); // fill wide phones instead of letterboxing
  SCALE = Math.min(aw / V.W, ah / 450);
  V.Z = Math.max(1, Math.min(1.45, V.W / 680));                      // zoom the world so the tribe reads on a phone
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(V.W * SCALE * DPR); cv.height = Math.round(450 * SCALE * DPR);
  cv.style.width = V.W * SCALE + 'px'; cv.style.height = 450 * SCALE + 'px';
  stage.style.width = V.W * SCALE + 'px'; stage.style.height = 450 * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  const portrait = window.innerWidth < window.innerHeight;
  if (!portrait && pendingStart) { const go = pendingStart; pendingStart = null; setTimeout(() => (go === 'resume' ? resumeGame() : app.screen === 'title' && $('playBtn').click()), 50); }
  $('rotateHint').style.display = portrait ? 'flex' : 'none';
  window.kbSetChromeHidden?.(portrait || document.body.classList.contains('playing'));
  if (portrait) { $('portraitGo').textContent = app.paused ? 'Resume' : 'Start'; $('portraitGo').style.display = ''; $('portraitMsg').textContent = app.paused ? 'Paused. The game turns sideways when you resume.' : 'The game turns sideways when you start.'; }
  if (portrait) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('fullscreenchange', () => setTimeout(fit, 100));
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// Holding the phone upright: Start goes fullscreen and locks landscape where
// the browser allows it (Android); otherwise it asks you to turn the phone.
let pendingStart = null;
$('portraitGo').addEventListener('click', () => {
  A.initAudio();
  const p = window.kbEnterFullscreen ? window.kbEnterFullscreen(document.documentElement) : null;
  const wasPaused = app.paused;
  Promise.resolve(p).then((locked) => {
    setTimeout(() => {
      if (window.innerWidth >= window.innerHeight) { // turned: carry straight on
        if (wasPaused) resumeGame(); else if (app.screen === 'title') $('playBtn').click();
        return;
      }
      if (window.innerWidth < window.innerHeight && !locked) {
        pendingStart = wasPaused ? 'resume' : 'play';
        $('portraitMsg').textContent = 'Now turn your phone sideways.';
        $('portraitGo').style.display = 'none';
      }
    }, 400);
  });
});

// ---------- input ----------
const pads = { dum: $('padDum'), tak: $('padTak'), ring: $('padRing') };
function flash(d) { const el = pads[d]; el.classList.add('hit'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('hit'), 90); }
function drumIn(d, stamp) {
  A.initAudio();
  if (app.screen === 'calib') { calibTap(stamp); flash('dum'); return; }
  if (app.screen !== 'play' || app.paused) return;
  flash(d); onDrum(d, stamp);
}
Object.entries(pads).forEach(([d, el]) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); drumIn(d, e.timeStamp); }));
const KEYS = { KeyA: 'dum', ArrowLeft: 'dum', KeyF: 'dum', KeyD: 'tak', ArrowRight: 'tak', KeyJ: 'tak', KeyW: 'ring', ArrowUp: 'ring', KeyK: 'ring', Space: 'ring' };
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if ((e.code === 'Escape' || e.code === 'KeyP') && app.screen === 'play') { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  const d = KEYS[e.code];
  if (d && (app.screen === 'play' || app.screen === 'calib')) { e.preventDefault(); drumIn(d, e.timeStamp); }
});
stage.addEventListener('pointerdown', (e) => { if (app.screen === 'calib' && !e.target.closest('button')) { e.preventDefault(); drumIn('dum', e.timeStamp); } });
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('fsBtn').addEventListener('click', () => (document.fullscreenElement ? window.kbExitFullscreen?.() : window.kbEnterFullscreen?.(document.documentElement)));
$('pauseBtn').addEventListener('click', pauseGame);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  const t = A.AC ? A.heard() : now / 1000;
  if (app.screen === 'play' || app.screen === 'result') {
    if (!app.paused && S.active) update(dt);
    else if (app.screen === 'result') { S.heardNow = A.heard(); S.pos = (S.heardNow - A.songTime()) / 0.5; S.victoryT += dt; }
    if (S.mission) drawScene(app.paused ? 0 : dt);
  } else if (app.screen === 'map' || app.screen === 'camp' || app.screen === 'brief') {
    drawMap(t, MISSIONS, highestOpen(), 0);
  } else {
    drawMenuScene(MISSIONS[highestOpen()].theme, A.AC && A.getSongMode() !== 'none' ? t - A.songTime() : t, dt);
  }
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.drumfront = { app, S, R, SAVE, CMDS, MISSIONS, ETYPES, A, begin, openBrief, startRun, onDrum, heard: A.heard, songTime: A.songTime, BEAT: 0.5 };

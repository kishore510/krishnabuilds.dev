// Boot, layout, the frame loop and input. Lexigrid is held upright: the
// stage is 360 logical px wide and as tall as the screen's shape allows
// (600-800); the tiles take what the keyboard leaves.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX } from './data.js';
import { app, init, SAVE, persist } from './save.js';
import * as R from './rules.js';
import * as A from './audio.js';
import { S, update, drawScene, drawMenuScene, key, keyAt, geo, canType } from './world.js';
import { openTitle, beginDay, beginPractice, openBook, openResult, openProof, openMenu, showScreen, today } from './ui.js';

const $ = (id) => document.getElementById(id);
init(R.dayNumber());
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
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  stage.style.setProperty('--list-h', (V.H - 120) + 'px');
  const g = geo(); stage.style.setProperty('--sheet-top', g.sheet.y + 'px'); stage.style.setProperty('--kb-top', g.kbTop + 'px');
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) A.suspend(); else A.resume(); });
window.addEventListener('pagehide', () => A.suspend());

// ---------- input: the on-screen keys answer on pointerdown ----------
function toStage(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (app.screen !== 'play') return;
  const p = toStage(e), k = keyAt(p.x, p.y);
  if (k) { e.preventDefault(); key(k); }
});
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (app.screen === 'play') openMenu(); else if (app.screen === 'menu') showScreen(null); return; }
  if (app.screen !== 'play') return;
  if (/^[a-z]$/i.test(e.key)) { key(e.key.toLowerCase()); e.preventDefault(); }
  else if (e.key === 'Backspace') { key('del'); e.preventDefault(); }
  else if (e.key === 'Enter') { key('enter'); e.preventDefault(); }
  else if (e.key === '0') toggleMute();
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);

// ---------- loop ----------
let last = performance.now(), lastDay = R.dayNumber();
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if (S.sheet) { update(dt); drawScene(dt); }
  else drawMenuScene(dt);
  // midnight: the title offers the new day's word
  if (app.screen === 'title' && R.dayNumber() !== lastDay) { lastDay = R.dayNumber(); openTitle(); }
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.lexigrid = { app, S, get SAVE() { return SAVE; }, R, A, V, geo, key, canType, beginDay, beginPractice, openProof, openTitle, openBook, openResult, today, fit, persist,
  type(word) { for (const c of word) key(c); key('enter'); } };

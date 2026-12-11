// Boot, layout, the frame loop and input. Sudoku is held upright: the stage
// is 360 logical px wide and as tall as the screen's shape allows (600-800).
// A 9 x 9 grid wants the phone's width, and the keypad sits under the thumb;
// taller phones get more of the belfry and its bells.
import { V } from './gfx.js';
import { app, init, SAVE, persist } from './save.js';
import * as L from './logic.js';
import * as Pz from './puzzle.js';
import * as A from './audio.js';
import { drawParts, updateParts } from './fx.js';
import * as B from './board.js';
import * as U from './ui.js';
import { BANK } from './bank.js';

const $ = (id) => document.getElementById(id);
const W = 360, H_MIN = 600, H_MAX = 800;
init();
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d'); V.W = W;
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

function fit() {
  const wrap = $('wrap'), aw = wrap.clientWidth || window.innerWidth, ah = wrap.clientHeight || window.innerHeight;
  V.H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  stage.style.setProperty('--H', V.H + 'px');
  B.layout(V.H);
  stage.style.setProperty('--bar-y', B.LY.barY + 'px');
  stage.style.setProperty('--title-top', titleTop() + 'px');
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { A.suspend(); B.save(); if (app.screen === 'play' && B.S.P && !B.S.won) U.openMenu(); }
  else A.resume();
});
window.addEventListener('pagehide', () => { A.suspend(); B.save(); });
B.setPlayingFn(() => app.screen === 'play' && app.view === 'play');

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
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (app.screen === 'play') U.openMenu(); else if (app.screen === 'menu') U.showScreen(null); return; }
  const k = e.key.toLowerCase();
  if (k === 'm') { toggleMute(); return; }
  if (app.screen !== 'play' || app.view !== 'play' || !B.S.P || B.S.won) return;
  A.initAudio();
  if (/^[1-9]$/.test(e.key)) { B.key(+e.key); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { B.moveSel(-1, 0); e.preventDefault(); }
  else if (e.key === 'ArrowDown') { B.moveSel(1, 0); e.preventDefault(); }
  else if (e.key === 'ArrowLeft') { B.moveSel(0, -1); e.preventDefault(); }
  else if (e.key === 'ArrowRight') { B.moveSel(0, 1); e.preventDefault(); }
  else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { B.erase(); e.preventDefault(); }
  else if (k === 'n') B.toggleNotes();
  else if (k === 'u' || k === 'z') B.undo();
  else if (k === 'h') B.hint();
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);

// ---------- loop ----------
let last = performance.now(), t = 0;
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; t += dt;
  const px = SCALE * DPR;
  V.ctx.setTransform(px, 0, 0, px, 0, 0);
  if ((app.view === 'play' || app.view === 'result') && B.S.P) {
    if (app.screen === 'play' || B.S.won) B.update(dt); else updateParts(dt);
    B.draw(V.H);
  } else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
// room above the title's logo for the belfry
const titleTop = () => Math.max(120, Math.min(300, V.H - 470));
let sceneT = 0;
function drawMenuScene(dt) {
  sceneT += dt; updateParts(dt);
  B.S.t += dt;
  for (let k = 1; k <= 9; k++) { B.S.swingV[k] += (-B.S.swing[k] * 30 - B.S.swingV[k] * 1.6) * dt; B.S.swing[k] += B.S.swingV[k] * dt; }
  // the title's bells sway now and then, as if the wind caught them
  if (!V.reduced && Math.random() < dt * 0.6) { const k = 1 + Math.floor(Math.random() * 9); if (SAVE.uses[k]) B.S.swingV[k] += 1.2; }
  const top = titleTop(), grade = app.view === 'title' ? SAVE.grade : (B.S.P ? B.S.P.grade : SAVE.grade);
  const saveLY = { ...B.LY };
  B.LY.towerTop = 0; B.LY.towerH = top;
  B.drawTower(grade, V.H, sceneT, { top: 0, h: top });
  Object.assign(B.LY, saveLY);
  const c = V.ctx;
  c.fillStyle = 'rgba(20,10,30,.25)'; c.fillRect(0, top, W, V.H - top);
  if (app.view !== 'title') { c.fillStyle = 'rgba(20,10,30,.35)'; c.fillRect(0, 0, W, V.H); }
  drawParts();
}
fit();
app.view = 'title';
U.openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.sudoku = {
  app, S: B.S, get SAVE() { return SAVE; }, L, Pz, A, V, B, U, BANK, persist, fit,
  newGrid: U.newGrid, resume: U.resume, openTitle: U.openTitle, openTower: U.openTower, openResult: U.openResult, openMenu: U.openMenu,
  // place the right digit at cell i (as a player would: select, then the digit)
  right(i) { const P0 = B.S.P; B.S.held = 0; B.S.notes = false; B.S.sel = i; B.key(P0.sol[i]); },
  // play the solver's next placement by hand (earns bells), `n` times
  step(n = 1) { for (let k = 0; k < n && B.S.P && !B.S.won; k++) { const h = L.hintFrom(Pz.correctGrid(B.S.P)); if (!h) return false; this.right(h.place[0]); } return true; },
};

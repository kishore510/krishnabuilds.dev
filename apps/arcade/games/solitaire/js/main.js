// Boot, layout, the frame loop and input. Solitaire is held upright: the
// stage is 360 logical px wide and as tall as the screen's shape allows
// (600-800). Seven columns want height, not width, and one thumb is enough.
import { V, clamp } from './gfx.js';
import { app, init, SAVE, persist } from './save.js';
import * as R from './rules.js';
import * as F from './feats.js';
import { solve } from './solver.js';
import * as A from './audio.js';
import { faceImage, CW, CH } from './art.js';
import { drawParts, updateParts } from './fx.js';
import * as T from './table.js';
import * as U from './ui.js';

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
  T.setPx(SCALE * DPR);
  stage.style.setProperty('--title-top', titleTop() + 'px');
  if (T.S.g) T.relayout({ snap: true });
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { A.suspend(); T.save(); if (app.screen === 'play' && T.S.g && !T.S.won) U.openMenu(); }
  else A.resume();
});
window.addEventListener('pagehide', () => { A.suspend(); T.save(); });

// ---------- input ----------
function toStage(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
let pid = null;
stage.addEventListener('pointerdown', (e) => {
  A.initAudio();
  if (app.screen !== 'play' && A.getSongMode() === 'none') A.startSong('title', 'menu');
  if (e.target.closest('button, input, label, a')) return;
  if (app.screen !== 'play' || pid !== null) return;
  const p = toStage(e);
  pid = e.pointerId; stage.setPointerCapture?.(e.pointerId); e.preventDefault();
  T.pointerDown(p.x, p.y);
});
stage.addEventListener('pointermove', (e) => { if (e.pointerId !== pid) return; const p = toStage(e); T.pointerMove(p.x, p.y); });
stage.addEventListener('pointerup', (e) => { if (e.pointerId !== pid) return; pid = null; const p = toStage(e); T.pointerUp(p.x, p.y); });
stage.addEventListener('pointercancel', (e) => { if (e.pointerId !== pid) return; pid = null; T.pointerCancel(); });
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (app.screen === 'play') U.openMenu(); else if (app.screen === 'menu') U.showScreen(null); return; }
  if (e.key === '0') { toggleMute(); return; }
  if (app.screen !== 'play' || !T.S.g || T.S.won) return;
  const k = e.key.toLowerCase();
  if (k === 'u' || k === 'z' || e.key === 'Backspace') { A.initAudio(); T.undo(); e.preventDefault(); }
  else if (k === 'h') { A.initAudio(); T.hint(); }
  else if (k === 'f') { A.initAudio(); T.finish(); }
  else if (e.key === ' ' || k === 'd') { A.initAudio(); const s = T.S.g.s; T.play(s.stock.length ? 'D' : 'R'); e.preventDefault(); }
  else if (/^[1-7]$/.test(e.key)) { A.initAudio(); keyCol(+e.key - 1); }
  else if (k === 'w') { A.initAudio(); keyMove('w', 1); }
});
// keys 1-7 tap the top run of a column (the longest that can move)
function keyCol(i) {
  const col = T.S.g.s.tab[i]; if (!col.length) return;
  const run = R.runLen(col);
  for (let n = run; n >= 1; n--) { const mv = R.bestMoveFor(T.S.g.s, 't' + i, n); if (mv) { T.play(mv); return; } }
  A.sfx.nope();
}
function keyMove(from, n) { const mv = R.bestMoveFor(T.S.g.s, from, n); if (mv) T.play(mv); else A.sfx.nope(); }
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);

// ---------- loop ----------
let last = performance.now(), t = 0;
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; t += dt;
  const px = SCALE * DPR;
  V.ctx.setTransform(px, 0, 0, px, 0, 0);
  if ((app.view === 'play' || app.view === 'result') && T.S.g) {
    if (app.screen === 'play' || T.S.won) T.update(dt); else updateParts(dt);
    T.draw(px);
  } else drawMenuScene(dt, px);
  requestAnimationFrame(frame);
}
// room above the title's logo for the fan of cards
const titleTop = () => Math.min(268, V.H - 440);
// the title: five cards fanned in the hand, swaying, painted ones in colour
const FANNED = [R.cardOf(0, 1), R.cardOf(3, 13), R.cardOf(1, 12), R.cardOf(2, 11), R.cardOf(0, 10)];
function drawMenuScene(dt, px) {
  updateParts(dt);
  T.drawTable(SAVE.table);
  const c = V.ctx, cx = W / 2, top = titleTop(), cy = top / 2 + 6;
  if (app.view === 'title') {
    const sway = V.reduced ? 0 : Math.sin(t * 0.9) * 0.04, k = Math.min(1.75, (top - 26) / 92);
    FANNED.forEach((card, i) => {
      const a = (i - 2) * 0.24 + sway;
      c.save(); c.translate(cx, cy + 130); c.rotate(a); c.translate(-CW * k / 2, -130 - CH * k / 2 + (V.reduced ? 0 : Math.sin(t * 1.3 + i) * 2));
      c.fillStyle = 'rgba(20,8,20,.32)'; c.fillRect(3, 5, CW * k, CH * k);
      c.drawImage(faceImage(card, SAVE.painted[card], px * k), 0, 0, CW * k, CH * k);
      c.restore();
    });
  } else {
    c.fillStyle = 'rgba(20,8,20,.35)'; c.fillRect(0, 0, W, V.H);
  }
  drawParts();
}
fit();
app.view = 'title';
U.openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.solitaire = {
  app, S: T.S, get SAVE() { return SAVE; }, R, F, A, V, T, U, solve, persist, fit,
  newDeal: U.newDeal, dailyDeal: U.dailyDeal, resume: U.resume, openTitle: U.openTitle, openDeck: U.openDeck, openResult: U.openResult,
  // plays the solver's line from here, `n` moves (all if absent)
  autoplay(n) { const r = solve(T.S.g.s, { limit: 200000 }); if (!r.ok) return false; for (const mv of r.line.slice(0, n || r.line.length)) T.play(mv); return true; },
};

// The DOM screens: title, gallery, briefing, pause, settings and results,
// the booster tray, and the in-play hint and toast.
import { WINDOWS, HALLS, HINTS, GLINTS, BOOSTERS } from './data.js';
import { app, SAVE, persist, isOpen, litCount, radiantCount } from './save.js';
import * as A from './audio.js';
import * as R from './rules.js';
import { S, startWindow, startRush, arm, extraMoves, geo, playSong } from './world.js';
import { V, mix } from './gfx.js';
import { drawWindow, windowSize } from './art.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');
const EXTRA = { moves: 5, cost: 40 };

export function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
  if (id) app.screen = id;
}
let wiping = false;
function wipe(fn) {
  if (V.reduced || wiping) { fn(); return; }
  wiping = true; const w = $('wipe'); w.className = 'close';
  setTimeout(() => { fn(); w.className = 'open'; setTimeout(() => { w.className = ''; wiping = false; }, 360); }, 260);
}
export function setPlayUI(on) {
  $('topBtns').style.display = on ? 'flex' : 'none';
  $('tray').style.display = on && S.mode === 'win' ? 'flex' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { $('hint').classList.remove('show'); $('toast').classList.remove('show'); }
  updateTray();
}
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

// a small picture of a window, drawn with the game's own art
function windowPic(cv, w, state) {
  // The base size lives in data-w/h: setting cv.width rewrites the width
  // attribute, so reading it back would double the picture on every call.
  cv.dataset.w ||= cv.getAttribute('width'); cv.dataset.h ||= cv.getAttribute('height');
  const RES = 2, cw = +cv.dataset.w, ch = +cv.dataset.h;
  cv.width = cw * RES; cv.height = ch * RES; cv.style.width = `calc(${cw}px * var(--s, 1))`; cv.style.height = `calc(${ch}px * var(--s, 1))`;
  const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(RES, RES);
  const hall = HALLS[w.hall], g = c.createLinearGradient(0, 0, 0, ch);
  g.addColorStop(0, mix(hall.stoneDark, '#000000', 0.2)); g.addColorStop(1, hall.floor);
  c.fillStyle = g; c.fillRect(0, 0, cw, ch);
  const ps = Math.floor(Math.min((cw - 20) / 7, (ch - 26) / 9)), ws = windowSize(ps);
  const panes = R.newWindow(w.pic, 1).panes.map((p) => ({ r: p.r, c: p.c, color: p.color, fill: state === 'lit' || p.color < 0 ? 1 : state === 'half' && (p.r + p.c) % 3 === 0 ? 1 : 0, flash: 0 }));
  if (state === 'lit') { c.save(); c.globalCompositeOperation = 'lighter'; const rg = c.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw); rg.addColorStop(0, 'rgba(255,220,150,0.45)'); rg.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = rg; c.fillRect(0, 0, cw, ch); c.restore(); }
  drawWindow((cw - ws.w) / 2, (ch - ws.h) / 2 + 2, ps, panes, 1, [hall.stone, mix(hall.stoneDark, '#000000', 0.35)]);
  V.ctx = save;
}

// ---------- title / settings ----------
export function openTitle() {
  setPlayUI(false); S.mode = null; showScreen('title');
  const lit = litCount();
  $('titleBest').textContent = lit || SAVE.rushBest ? `Windows lit ${lit}/${WINDOWS.length}` + (radiantCount() ? ` · ☀ ${radiantCount()}` : '') + (SAVE.rushBest ? ` · Rush best ${fmt(SAVE.rushBest)}` : '') : 'Every shard you clear lights a pane of glass.';
  $('windowsSub').textContent = lit < WINDOWS.length ? `${lit}/${WINDOWS.length} lit` : 'All lit!';
  $('titleGlints').textContent = '✦ ' + fmt(SAVE.glints);
}
$('windowsBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openGallery(); });
$('rushBtn').addEventListener('click', () => { A.initAudio(); wipe(() => beginRush()); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the gallery ----------
export function openGallery() {
  setPlayUI(false); S.mode = null; showScreen('gallery');
  $('galGlints').textContent = '✦ ' + fmt(SAVE.glints);
  $('galList').innerHTML = HALLS.map((h, hi) => {
    const wins = WINDOWS.map((w, k) => [w, k]).filter(([w]) => w.hall === hi);
    return `<div class="hall"><div class="lbl">${h.name}</div><div class="blurb">${h.blurb}</div><div class="wins">${wins.map(([w, k]) => {
      const open = isOpen(k), lit = SAVE.lit[w.id];
      const cls = !open ? 'locked' : lit === 2 ? 'radiant' : lit ? 'lit' : '';
      const st = !open ? '🔒' : lit === 2 ? '☀ Radiant' : lit ? '✓ Lit' : 'New';
      return `<button class="win ${cls}" type="button" data-k="${k}" ${open ? '' : 'disabled'}><canvas width="84" height="118" data-k="${k}"></canvas>${w.name}<span class="st">${st}</span></button>`;
    }).join('')}</div></div>`;
  }).join('');
  $('galList').querySelectorAll('canvas').forEach((cv) => { const k = +cv.dataset.k, w = WINDOWS[k]; windowPic(cv, w, SAVE.lit[w.id] ? 'lit' : 'dark'); });
  // keep the next window in view
  const next = WINDOWS.findIndex((w, k) => isOpen(k) && !SAVE.lit[w.id]);
  const el = next >= 0 && $('galList').querySelector(`.win[data-k="${next}"]`);
  if (el) setTimeout(() => el.scrollIntoView({ block: 'nearest' }), 30);
}
$('galList').addEventListener('click', (e) => { const b = e.target.closest('.win'); if (!b || b.disabled) return; A.sfx.ui(); openBrief(+b.dataset.k); });
$('galBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });

// ---------- the briefing card ----------
let briefK = 0;
export function openBrief(k) {
  briefK = k; const w = WINDOWS[k], hall = HALLS[w.hall];
  setPlayUI(false); S.mode = null; showScreen('brief');
  $('briefHall').textContent = `${hall.name} · window ${k + 1} of ${WINDOWS.length}`;
  $('briefName').textContent = w.name;
  windowPic($('briefPic'), w, SAVE.lit[w.id] ? 'lit' : 'half');
  const panes = R.newWindow(w.pic, w.per).total;
  const best = SAVE.best[w.id];
  const lesson = w.teach && HINTS[w.teach] ? `<div class="teach">${HINTS[w.teach]}</div>` : '';
  $('briefInfo').innerHTML = `<ul class="facts"><li>🪟 ${panes} panes${w.per > 1 ? `, ${w.per} shards each` : ''}</li><li>👆 ${w.moves} moves</li><li>☀ Radiant: ${w.radiant}+ moves left</li>${best != null ? `<li>🏅 Best: ${best} left</li>` : ''}</ul>${lesson}`;
}
$('briefBack').addEventListener('click', () => { A.sfx.ui(); openGallery(); });
$('briefGo').addEventListener('click', () => { A.initAudio(); wipe(() => beginWindow(briefK)); });

// ---------- play ----------
function wire() { S.onEnd = endRun; }
export function beginWindow(k) {
  wire(); showScreen(null); app.screen = 'play'; app.paused = false;
  SAVE.plays++; persist();
  startWindow(k); setPlayUI(true); placeHint();
}
export function beginRush() {
  wire(); showScreen(null); app.screen = 'play'; app.paused = false;
  startRush(); setPlayUI(true); placeHint();
  SAVE.rushPlays++; persist();
}
export function placeHint() { $('stage').style.setProperty('--hint-top', Math.max(50, geo.BY - 4)); }
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.mode || S.ended) return;
  app.paused = true; A.suspend();
  buildSliders($('pause').querySelector('.sliders'));
  showScreen('pause'); app.screen = 'pause';
}
export function resumeGame() {
  if (!app.paused) return;
  app.paused = false; A.resume(); showScreen(null); app.screen = 'play';
}
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { const m = S.mode; app.paused = false; A.resume(); if (m === 'rush') bankRush(); m === 'win' ? openBrief(S.k) : openTitle(); menuMusic(); });
$('restartBtn').addEventListener('click', () => { const m = S.mode, k = S.k; app.paused = false; A.resume(); if (m === 'rush') { bankRush(); beginRush(); } else beginWindow(k); });

let hintT = null, toastT = null;
S.onHint = (text) => { const h = $('hint'); h.textContent = text; h.classList.add('show'); clearTimeout(hintT); hintT = setTimeout(() => h.classList.remove('show'), 4200); };
S.onToast = (text) => { const h = $('toast'); h.textContent = text; h.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => h.classList.remove('show'), 2200); };

// ---------- boosters ----------
export function updateTray() {
  $('trayGlints').textContent = '✦ ' + fmt(SAVE.glints);
  document.querySelectorAll('.boost').forEach((b) => {
    const bo = BOOSTERS.find((x) => x.id === b.dataset.boost);
    b.classList.toggle('on', S.arm === bo.id);
    b.classList.toggle('poor', SAVE.glints < bo.cost);
  });
}
S.onArm = () => updateTray();
$('tray').addEventListener('click', (e) => { const b = e.target.closest('.boost'); if (!b) return; A.initAudio(); arm(b.dataset.boost); updateTray(); });

// ---------- results ----------
let banked = null;
function bankRush() {
  if (!S.rush || banked === S.rush) return null;
  banked = S.rush;
  const sum = { prev: SAVE.rushBest, glints: Math.floor(S.rush.score / GLINTS.rushPer) };
  SAVE.glints += sum.glints;
  if (S.rush.score > SAVE.rushBest) SAVE.rushBest = S.rush.score;
  persist();
  return sum;
}
let resMode = 'win';
function endRun(sum) {
  setPlayUI(false);
  const btnBack = $('resBack'), btnGo = $('resGo'), btnExtra = $('resExtra');
  if (sum.rush) {
    resMode = 'rush';
    const b = bankRush() || { prev: SAVE.rushBest, glints: 0 };
    const isBest = sum.score > b.prev && sum.score > 0;
    $('resTitle').textContent = isBest ? 'New best!' : 'Time!';
    $('resScore').textContent = fmt(sum.score);
    $('resNote').textContent = isBest ? (b.prev ? `Up from ${fmt(b.prev)}` : 'Your first Rush') : `Best: ${fmt(SAVE.rushBest)}`;
    $('resStats').innerHTML = [['Windows lit', sum.windows], ['Glints', '+' + b.glints]].map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
    windowPic($('resPic'), WINDOWS.find((w) => w.id === S.rush.pic), 'half');
    btnBack.textContent = 'Title'; btnGo.textContent = 'Again'; btnExtra.style.display = 'none';
    if (isBest) A.sfx.best();
    showScreen('result'); A.startSong('title', 'menu');
    return;
  }
  resMode = 'win';
  const w = WINDOWS[S.k];
  if (sum.won) {
    const first = !SAVE.lit[w.id], wasRadiant = SAVE.lit[w.id] === 2;
    const glints = (first ? GLINTS.firstLight : GLINTS.relight) + sum.left * GLINTS.perMoveLeft + (sum.radiant && !wasRadiant ? GLINTS.radiant : 0);
    SAVE.glints += glints;
    SAVE.lit[w.id] = sum.radiant ? 2 : Math.max(1, SAVE.lit[w.id] || 0);
    SAVE.best[w.id] = Math.max(SAVE.best[w.id] || 0, sum.left);
    persist();
    $('resTitle').textContent = sum.radiant ? 'Radiant!' : 'Window lit!';
    $('resScore').textContent = w.name;
    $('resNote').textContent = sum.radiant ? `${sum.left} moves to spare.` : `Finish with ${w.radiant}+ moves left to make it Radiant.`;
    $('resStats').innerHTML = [['Moves left', sum.left], ['Glints', '+' + glints]].map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
    windowPic($('resPic'), w, 'lit');
    const next = S.k + 1 < WINDOWS.length ? S.k + 1 : -1;
    btnBack.textContent = 'Gallery'; btnGo.textContent = next >= 0 ? 'Next ▶' : 'Gallery'; btnGo.dataset.next = next;
    btnExtra.style.display = 'none';
    if (next >= 0 && WINDOWS[next].hall !== w.hall && first) S.onToast?.(`${HALLS[WINDOWS[next].hall].name} is open!`);
  } else {
    const left = S.L.win.left;
    $('resTitle').textContent = 'Out of moves';
    $('resScore').textContent = `${left} pane${left === 1 ? '' : 's'} to go`;
    $('resNote').textContent = left <= 6 && SAVE.glints >= EXTRA.cost ? 'So close! Buy a few more moves, or try again.' : 'Try again: Beams, Novas and Prisms light lots of panes at once.';
    $('resStats').innerHTML = [['Lit', `${S.L.win.total - left}/${S.L.win.total}`], ['Glints', '✦ ' + fmt(SAVE.glints)]].map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
    windowPic($('resPic'), w, 'half');
    btnBack.textContent = 'Gallery'; btnGo.textContent = 'Retry'; btnGo.dataset.next = S.k;
    btnExtra.style.display = ''; btnExtra.disabled = SAVE.glints < EXTRA.cost;
  }
  const big = $('resScore'); big.style.fontSize = big.textContent.length > 9 ? 'calc(26px * var(--s, 1))' : '';
  showScreen('result'); A.startSong('title', 'menu');
}
$('resBack').addEventListener('click', () => { A.sfx.ui(); if (resMode === 'rush') openTitle(); else openGallery(); });
$('resGo').addEventListener('click', () => {
  A.initAudio();
  if (resMode === 'rush') { wipe(() => beginRush()); return; }
  const n = +$('resGo').dataset.next;
  if (n < 0) { openGallery(); return; }
  if (n !== S.k) openBrief(n); else wipe(() => beginWindow(n));
});
$('resExtra').addEventListener('click', () => {
  if (SAVE.glints < EXTRA.cost) return A.sfx.no();
  SAVE.glints -= EXTRA.cost; persist(); A.sfx.boost();
  extraMoves(EXTRA.moves);
  showScreen(null); app.screen = 'play'; setPlayUI(true);
  playSong();
});

// The DOM screens: title, the Shapes board, pause, settings and the result
// card with a picture of the tower you built.
import { SHAPES, SHAPE, CARGO_IDS } from './data.js';
import { app, SAVE, persist, unpackTower } from './save.js';
import * as A from './audio.js';
import { S, startGame } from './world.js';
import { V } from './gfx.js';
import { drawTower } from './art.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');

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
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { $('hint').classList.remove('show'); $('toast').classList.remove('show'); }
}
// portrait fullscreen (owner's rule: every game takes the whole screen);
// must run inside the click, before anything async
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

// a tower picture on a little canvas, scaled to fit
function paint(cv, fn) {
  const R = 2, w = +cv.getAttribute('width'), h = +cv.getAttribute('height');
  cv.width = w * R; cv.height = h * R; cv.style.width = `calc(${w}px * var(--s, 1))`; cv.style.height = `calc(${h}px * var(--s, 1))`;
  const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(R, R); fn(w, h, c); V.ctx = save;
}
function towerPic(cv, list, opts) {
  paint(cv, (w, h) => {
    const top = list.length ? list[list.length - 1].y + list[list.length - 1].h : 40;
    let lo = 180 - 66, hi = 180 + 66;
    list.forEach((c) => { lo = Math.min(lo, c.x - c.w / 2); hi = Math.max(hi, c.x + c.w / 2); });
    const sc = Math.min((h - 14) / top, (w - 8) / (hi - lo), 0.6);
    drawTower(list, w / 2 - ((lo + hi) / 2 - 180) * sc, h - 4, sc, opts);
  });
}

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false; S.r = null;
  const got = Object.keys(SAVE.shapes).length;
  $('titleBest').innerHTML = SAVE.best ? `Best <b>${fmt(SAVE.best)}</b> · tallest <b>${SAVE.bestN}</b> crates` : 'Stack the ship’s cargo as high as it goes.';
  $('shapesBtn').querySelector('small').textContent = `${got} of ${SHAPES.length}`;
}
$('playBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(begin); });
$('shapesBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openShapes('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the Shapes board ----------
// a little picture of each shape: [x, cargo] from the plinth up
const K = (id) => CARGO_IDS.indexOf(id);
const DIAGRAMS = {
  needle: [[180, K('tea')], [180, K('fruit')], [180, K('iron')], [180, K('tea')], [180, K('fish')], [180, K('tea')], [180, K('iron')], [180, K('fruit')]],
  stairs: [0, 1, 2, 3, 4, 5].map((i) => [158 + i * 12, K(['fruit', 'tea', 'fish', 'tea', 'fruit', 'tea'][i])]),
  zigzag: [0, 1, 2, 3, 4, 5].map((i) => [180 + (i % 2 ? 14 : -14), K(['fruit', 'tea', 'fruit', 'tea', 'fish', 'tea'][i])]),
  lean: [0, 1, 2, 3, 4, 5, 6].map((i) => [176 + i * 13, K(['wool', 'fruit', 'fish', 'tea', 'fruit', 'tea', 'tea'][i])]),
  ledge: [[180, K('fruit')], [208, K('tea')], [180, K('wool')], [150, K('tea')], [180, K('fish')], [212, K('tea')]],
  mushroom: [[180, K('fruit')], [180, K('tea')], [180, K('iron')], [180, K('fruit')], [180, K('piano')]],
  piano: [[180, K('fruit')], [180, K('tea')], [180, K('fish')], [180, K('iron')], [180, K('tea')], [180, K('fruit')], [180, K('piano')]],
  knife: [[180, K('fruit')], [196, K('tea')], [204, K('iron')], [176, K('fish')], [164, K('tea')], [186, K('iron')]],
  storm: [[180, K('fish')], [184, K('tea')], [178, K('lamp')], [183, K('fruit')], [179, K('lamp')], [182, K('tea')]],
  stars: [[180, K('fruit')], [180, K('tea')], [180, K('lamp')], [180, K('iron')], [180, K('lamp')], [180, K('tea')], [180, K('lamp')], [180, K('lamp')]],
};
let shapesFrom = 'title';
export function openShapes(from) {
  shapesFrom = from || shapesFrom; showScreen('shapes');
  const got = Object.keys(SAVE.shapes).length;
  $('shapesCount').textContent = `${got} / ${SHAPES.length}`;
  $('shapesList').innerHTML = SHAPES.map((s) => `<div class="shape ${SAVE.shapes[s.id] ? 'got' : ''}"><canvas width="46" height="64" data-shape="${s.id}"></canvas><div class="nm">${s.name}<small>${s.how}</small></div><div class="tick">${SAVE.shapes[s.id] ? '✓' : ''}</div></div>`).join('');
  $('shapesList').querySelectorAll('canvas').forEach((cv) => {
    const id = cv.dataset.shape, list = unpackTower({ c: DIAGRAMS[id] });
    const ctx = cv.getContext('2d');
    towerPic(cv, list, { night: id === 'stars' || id === 'storm' ? 1 : 0 });
    if (!SAVE.shapes[id]) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(80,60,90,0.72)'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.globalCompositeOperation = 'source-over'; }
  });
}
$('shapesBack').addEventListener('click', () => { A.sfx.ui(); shapesFrom === 'result' ? showScreen('result') : openTitle(); });

// ---------- play ----------
export function begin() {
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false;
  S.onEnd = endGame;
  startGame();
}
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.r || S.r.over) return;
  app.paused = true; A.suspend();
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause');
}
export function resumeGame() { if (!app.paused) return; app.paused = false; A.resume(); showScreen(null); app.screen = 'play'; }
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); A.stopSong(); S.r = null; wipe(() => { openTitle(); menuMusic(); }); });

// ---------- result ----------
function endGame({ r, news }) {
  if (app.screen !== 'play') return;
  setPlayUI(false);
  if (news.best && news.prev) A.sfx.best();
  $('resTitle').textContent = r.why === 'topple' ? 'Timber!' : 'All overboard!';
  const built = (r.toppled || r.crates).length - 1;
  towerPic($('resPic'), unpackTower({ c: (r.toppled || r.crates).slice(1).map((c) => [Math.round(c.x), CARGO_IDS.indexOf(c.k)]) }), { flag: news.best, face: true });
  $('resScore').textContent = fmt(r.score);
  $('resBest').textContent = news.best ? (news.prev ? `New best! The old one was ${fmt(news.prev)}` : 'Your first tower') : `Best ${fmt(news.prev)}`;
  const lines = [];
  if (news.tallest && news.prevN) lines.push(`<b>Your tallest tower yet</b>: ${built} crates.`);
  news.shapes.forEach((id) => lines.push(`<b>New shape: ${SHAPE[id].name}!</b>`));
  if (!news.shapes.length) {
    const next = SHAPES.find((s) => !SAVE.shapes[s.id]);
    if (next) lines.push(`Still to build: ${next.name}. ${next.how}`);
  }
  if (r.why === 'topple') lines.push('Too much weight past an edge. When a joint glows, lean the next crates the other way.');
  else lines.push('Three crates went over the side. A crate stays only if its middle is over the crate below.');
  $('resNotes').innerHTML = lines.map((l) => `<p>${l}</p>`).join('');
  $('resStats').innerHTML = `<div><b>${built}</b>crates</div><div><b>${r.stats.snugs}</b>snug</div><div><b>${r.bestStreak}</b>best streak</div><div><b>${r.stats.daring}</b>daring</div>`;
  showScreen('result');
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(begin); });
$('resShapes').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openShapes('result'); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); S.r = null; menuMusic(); openTitle(); });

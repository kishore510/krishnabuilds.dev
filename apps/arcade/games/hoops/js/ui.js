// The DOM screens: title, courts, the Trick Card, pause, settings and the
// result card.
import { COURTS, STICKERS, TIME } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import { S, startGame } from './world.js';
import { V } from './gfx.js';
import { drawSticker } from './art.js';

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
function menuMusic() { A.initAudio(); A.crowdOff(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

function sticker(cv, id, owned) {
  const R = 2, w = +cv.getAttribute('width');
  cv.width = w * R; cv.height = w * R; cv.style.width = `calc(${w}px * var(--s, 1))`; cv.style.height = `calc(${w}px * var(--s, 1))`;
  const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(R, R); drawSticker(id, w / 2, w / 2, w / 2 - 2, owned); V.ctx = save;
}
const stickerCount = () => STICKERS.filter((s) => SAVE.stickers[s.id]).length;

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false;
  S.menuCourt = SAVE.ci;
  const c = COURTS[SAVE.ci];
  $('playBtn').innerHTML = `Shoot!<small>${c.name}</small>`;
  const best = COURTS.filter((x) => SAVE.best[x.id]).map((x) => `${x.name} ${fmt(SAVE.best[x.id])}`);
  $('titleBest').textContent = best.length ? 'Best: ' + best.join(' · ') : 'Swipe up to shoot. Sixty seconds a court.';
  $('cardBtn').querySelector('small').textContent = `${stickerCount()}/${STICKERS.length}`;
  $('courtsBtn').querySelector('small').textContent = `${SAVE.open}/${COURTS.length} open`;
}
$('playBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(() => begin(SAVE.ci)); });
$('courtsBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openCourts(); });
$('cardBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openCard('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- courts ----------
export function openCourts() {
  showScreen('courts');
  $('courtList').innerHTML = COURTS.map((c, i) => {
    const open = i < SAVE.open, best = SAVE.best[c.id] || 0, keyed = c.key && best >= c.key;
    const sub = !open ? `Score ${COURTS[i - 1].key} on ${COURTS[i - 1].name} to open` : c.note;
    const right = !open ? '<span class="lock">🔒</span>'
      : `<span class="cbest">${best ? fmt(best) : '–'}<small>${c.key ? (keyed ? 'key won' : 'key ' + c.key) : 'best'}</small></span>`;
    return `<button class="court ${open ? '' : 'locked'} ${i === SAVE.ci ? 'on' : ''}" type="button" data-ci="${i}" ${open ? 'data-kb-play' : 'disabled'} style="--a:${c.accent};--g1:${c.sky[0]};--g2:${c.sky[1]}">
      <span class="swatch"></span><span class="nm">${i + 1}. ${c.name}<small>${sub}</small></span>${right}</button>`;
  }).join('');
}
$('courtList').addEventListener('click', (e) => {
  const b = e.target.closest('.court'); if (!b || b.disabled) return;
  const ci = +b.dataset.ci; SAVE.ci = ci; persist(); goFullscreen(); A.initAudio(); wipe(() => begin(ci));
});
$('courtsBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });

// ---------- the Trick Card ----------
let cardFrom = 'title';
export function openCard(from) {
  cardFrom = from || 'title'; showScreen('card');
  $('cardCount').textContent = `${stickerCount()}/${STICKERS.length}`;
  $('cardList').innerHTML = STICKERS.map((s) => `<div class="stk ${SAVE.stickers[s.id] ? '' : 'locked'}"><canvas width="54" height="54" data-id="${s.id}"></canvas><div class="nm">${s.name}<small>${s.how}</small></div></div>`).join('');
  $('cardList').querySelectorAll('canvas').forEach((cv) => sticker(cv, cv.dataset.id, !!SAVE.stickers[cv.dataset.id]));
}
$('cardBack').addEventListener('click', () => { A.sfx.ui(); cardFrom === 'result' ? showScreen('result') : openTitle(); });

// ---------- play ----------
export function begin(ci) {
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false; app.ci = ci;
  S.onEnd = endGame;
  startGame(ci);
}
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.g || S.g.over) return;
  app.paused = true; A.suspend(); S.drag = null;
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause');
}
export function resumeGame() { if (!app.paused) return; app.paused = false; A.resume(); showScreen(null); app.screen = 'play'; }
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); A.crowdOff(); S.g = null; wipe(() => { openTitle(); menuMusic(); }); });

// ---------- result ----------
function endGame(g) {
  const court = g.court, ci = g.ci, prev = SAVE.best[court.id] || 0;
  const newBest = g.score > prev;
  if (newBest) SAVE.best[court.id] = g.score;
  const opened = court.key && g.score >= court.key && SAVE.open < ci + 2 && ci + 1 < COURTS.length;
  if (opened) SAVE.open = ci + 2;
  SAVE.games++; SAVE.shots += g.stats.shots; SAVE.makes += g.stats.makes; SAVE.bestStreak = Math.max(SAVE.bestStreak, g.stats.bestStreak);
  persist();
  setPlayUI(false); A.crowdOff(); A.fadeSong(1.5);
  if (opened) A.sfx.key(); else if (newBest && prev) A.sfx.best();
  $('resTitle').textContent = opened ? `${COURTS[ci + 1].name} is open!` : newBest && prev ? 'New best!' : 'Time!';
  $('resCourt').textContent = court.name;
  $('resScore').textContent = fmt(g.score);
  $('resBest').textContent = newBest ? (prev ? `Your old best was ${fmt(prev)}` : 'Your first score here') : `Best ${fmt(prev)}`;
  const kf = court.key ? Math.min(1, g.score / court.key) : 0;
  $('resKey').style.display = court.key ? '' : 'none';
  $('resKey').innerHTML = court.key ? `<span class="bar"><span style="width:${kf * 100}%"></span></span><span>${g.score >= court.key ? 'Key won' : `Key ${court.key}: ${court.key - g.score} to go`}</span>` : '';
  const pct = g.stats.shots ? Math.round((100 * g.stats.makes) / g.stats.shots) : 0;
  $('resStats').innerHTML = `<div><b>${g.stats.makes}/${g.stats.shots}</b>made (${pct}%)</div><div><b>${g.stats.bestStreak}</b>best streak</div><div><b>${g.stats.swishes}</b>swishes</div><div><b>${g.stats.calls}</b>calls landed</div>`;
  $('resStickers').innerHTML = g.stickers.length ? `<p class="lbl">New stickers</p><div class="newst">${g.stickers.map((id) => `<span class="ns"><canvas width="30" height="30" data-id="${id}"></canvas>${STICKERS.find((s) => s.id === id).name}</span>`).join('')}</div>` : '';
  $('resStickers').querySelectorAll('canvas').forEach((cv) => sticker(cv, cv.dataset.id, true));
  $('resNext').style.display = opened ? '' : 'none';
  showScreen('result');
  void TIME;
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(() => begin(app.ci)); });
$('resNext').addEventListener('click', () => { SAVE.ci = app.ci + 1; persist(); goFullscreen(); A.initAudio(); wipe(() => begin(SAVE.ci)); });
$('resCourts').addEventListener('click', () => { A.sfx.ui(); S.g = null; menuMusic(); setPlayUI(false); openCourts(); });
$('resCard').addEventListener('click', () => { A.sfx.ui(); openCard('result'); });

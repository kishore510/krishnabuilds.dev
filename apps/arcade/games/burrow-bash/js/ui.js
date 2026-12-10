// The DOM screens: title, the Shed, pause, settings and the result card.
import { MALLETS, ORNAMENTS, CRITTERS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as Rules from './rules.js';
import { S, startGame, turnipIcon } from './world.js';
import { V } from './gfx.js';
import { mallet as drawMallet, ornament, bunting, lanterns, ORN_AT, critter } from './art.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');
const TURNIP = '<canvas class="tn" width="18" height="18"></canvas>';

export function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
  if (id) app.screen = id;
  paintTurnips();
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

// small pictures drawn on little canvases
function paint(cv, fn) {
  const R = 2, w = +cv.getAttribute('width'), h = +cv.getAttribute('height');
  cv.width = w * R; cv.height = h * R; cv.style.width = `calc(${w}px * var(--s, 1))`; cv.style.height = `calc(${h}px * var(--s, 1))`;
  const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(R, R); fn(w, h, c); V.ctx = save;
}
function paintTurnips() { document.querySelectorAll('canvas.tn').forEach((cv) => paint(cv, (w, h) => turnipIcon(w / 2, h / 2 + 2, 0.72))); }
const affordable = () => [...MALLETS.filter((m) => !SAVE.owned[m.id]), ...ORNAMENTS.filter((o) => !SAVE.placed[o.id])].some((x) => x.cost <= SAVE.turnips);

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false; S.R = null;
  $('titleBest').innerHTML = SAVE.best ? `Best day: <b>${fmt(SAVE.best)}</b> · ${TURNIP} ${fmt(SAVE.turnips)}` : 'Bonk what pops up. Leave the hedgehog be.';
  $('shedBtn').querySelector('small').innerHTML = `${TURNIP} ${fmt(SAVE.turnips)}${affordable() ? ' · new!' : ''}`;
  paintTurnips();
}
$('playBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(begin); });
$('shedBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openShed('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
$('critterBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openCritters(); });
$('crittersBack').addEventListener('click', () => { A.sfx.ui(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- who's who ----------
export function openCritters() {
  showScreen('critters');
  $('critterList').innerHTML = Object.entries(CRITTERS).map(([k, c]) => `<div class="crit"><canvas width="54" height="58" data-k="${k}"></canvas><div class="nm">${c.name}<small>${c.how}</small></div><span class="pts">${c.bad ? '0' : c.pts}<small>points</small></span></div>`).join('');
  $('critterList').querySelectorAll('canvas').forEach((cv) => paint(cv, (w, h, c) => { c.save(); c.translate(w / 2, h - 8); c.scale(0.5, 0.5); critter(cv.dataset.k, 0, 0, { face: 'open', hp: 2, t: 0 }); c.restore(); }));
}

// ---------- the Shed ----------
let shedFrom = 'title';
export function openShed(from) {
  shedFrom = from || shedFrom; showScreen('shed');
  $('shedTurnips').innerHTML = `${TURNIP} ${fmt(SAVE.turnips)}`;
  const row = (x, kind) => {
    const owned = kind === 'm' ? SAVE.owned[x.id] : SAVE.placed[x.id], using = kind === 'm' && SAVE.mallet === x.id;
    const right = using ? '<span class="tagon">In hand</span>' : owned ? (kind === 'm' ? '<span class="tagbtn">Use</span>' : '<span class="tagon">In the garden</span>')
      : `<span class="price ${x.cost > SAVE.turnips ? 'dear' : ''}">${TURNIP} ${x.cost}</span>`;
    return `<button class="item ${owned ? 'owned' : ''} ${using ? 'on' : ''}" type="button" data-kind="${kind}" data-id="${x.id}"><canvas width="44" height="44" data-kind="${kind}" data-id="${x.id}"></canvas><span class="nm">${x.name}<small>${x.note}</small></span>${right}</button>`;
  };
  $('malletList').innerHTML = MALLETS.map((m) => row(m, 'm')).join('');
  $('ornList').innerHTML = ORNAMENTS.map((o) => row(o, 'o')).join('');
  document.querySelectorAll('#shed canvas[data-id]').forEach((cv) => paint(cv, (w, h, c) => {
    const id = cv.dataset.id;
    if (cv.dataset.kind === 'm') { c.save(); c.translate(w / 2, h / 2); c.scale(0.56, 0.56); drawMallet(MALLETS.find((m) => m.id === id), -26, -24, 0.2); c.restore(); return; }
    c.save();
    if (id === 'bunting') { c.scale(0.12, 0.6); bunting(10, 0, 0, 360); }
    else if (id === 'lanterns') { c.translate(-8, 8); c.scale(0.8, 0.9); lanterns(4, 0, 0.5, 70); }
    else { const p = ORN_AT[id], tall = { sunflowers: 0.42, scarecrow: 0.5, windmill: 0.8, gnome: 0.72, birdbath: 0.8, beehive: 0.9 }[id] || 0.6; c.translate(w / 2, h - 3); c.scale(tall, tall); c.translate(-p.x, id === 'windmill' ? -p.y - 26 : -p.y); ornament(id, { t: 0, beat: 0, sunX: p.x, night: false, rush: false, wave: 0 }); }
    c.restore();
  }));
  paintTurnips();
}
$('shed').addEventListener('click', (e) => {
  const b = e.target.closest('.item'); if (!b) return;
  const id = b.dataset.id, kind = b.dataset.kind, list = kind === 'm' ? MALLETS : ORNAMENTS, x = list.find((y) => y.id === id);
  const owned = kind === 'm' ? SAVE.owned[id] : SAVE.placed[id];
  if (owned) { if (kind === 'm' && SAVE.mallet !== id) { SAVE.mallet = id; persist(); A.sfx.ui(); openShed(); } return; }
  if (x.cost > SAVE.turnips) { A.sfx.no(); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
  SAVE.turnips -= x.cost;
  if (kind === 'm') { SAVE.owned[id] = true; SAVE.mallet = id; } else SAVE.placed[id] = true;
  persist(); A.sfx.buy(); openShed();
});
$('shedBack').addEventListener('click', () => { A.sfx.ui(); shedFrom === 'result' ? showScreen('result') : openTitle(); });

// ---------- play ----------
export function begin() {
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false;
  S.onEnd = endGame;
  startGame();
}
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.R || S.R.over) return;
  app.paused = true; A.suspend();
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause');
}
export function resumeGame() { if (!app.paused) return; app.paused = false; A.resume(); showScreen(null); app.screen = 'play'; }
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); A.stopSong(); S.R = null; wipe(() => { openTitle(); menuMusic(); }); });

// ---------- result ----------
function endGame({ R, turnips, prev }) {
  if (app.screen !== 'play') return;
  setPlayUI(false);
  const newBest = R.score > prev;
  if (newBest && prev) A.sfx.best();
  $('resTitle').textContent = newBest && prev ? 'New best day!' : !prev ? 'Your first day' : 'Night falls';
  $('resScore').textContent = fmt(R.score);
  $('resBest').textContent = newBest ? (prev ? `Your old best was ${fmt(prev)}` : 'A fine start') : `Best day ${fmt(prev)}`;
  $('resTurnips').innerHTML = `+${turnips} ${TURNIP} <span class="small">(${fmt(SAVE.turnips)} in the shed)</span>`;
  const st = R.stats, pct = Math.round(Rules.accuracy(st) * 100);
  $('resStats').innerHTML = `<div><b>${st.bonks}</b>bonked</div><div><b>${st.bestCombo}</b>best combo</div><div><b>${pct}%</b>clean</div><div><b>${st.quick}</b>quick bonks</div>`;
  const notes = [];
  if (st.by.gilt) notes.push(`${st.by.gilt} Gilt`);
  if (st.caught) notes.push(`${st.caught} Skip caught`);
  if (st.spared) notes.push(`${st.spared} Prickle spared`);
  if (st.ouches) notes.push(`${st.ouches} ouch${st.ouches > 1 ? 'es' : ''}`);
  $('resNotes').textContent = notes.join(' · ');
  $('resShed').querySelector('small').textContent = affordable() ? 'something new!' : '';
  showScreen('result'); paintTurnips();
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(begin); });
$('resShed').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openShed('result'); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); S.R = null; menuMusic(); openTitle(); });

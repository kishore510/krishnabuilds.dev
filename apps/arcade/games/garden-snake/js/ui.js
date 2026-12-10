// The DOM screens: title (with the egg picker), the Meadow, pause, settings
// and the result card.
import { PLANTS, PLANT, BUGS, BUG_ORDER, WINGS, plantsOpen } from './data.js';
import { app, SAVE, persist, kindsRaised } from './save.js';
import * as A from './audio.js';
import { S, startGame } from './world.js';
import { V } from './gfx.js';
import { leaf, butterfly } from './art.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');
const WING_NAMES = ['', ...WINGS.map((w) => w.name)];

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

// small pictures drawn on little canvases
function paint(cv, fn) {
  const R = 2, w = +cv.getAttribute('width'), h = +cv.getAttribute('height');
  cv.width = w * R; cv.height = h * R; cv.style.width = `calc(${w}px * var(--s, 1))`; cv.style.height = `calc(${h}px * var(--s, 1))`;
  const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(R, R); fn(w, h, c); V.ctx = save;
}
const wingsHtml = (n) => `<span class="wings">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false; S.R = null;
  const kinds = kindsRaised(SAVE);
  $('titleBest').innerHTML = SAVE.best ? `Best life: <b>${fmt(SAVE.best)}</b> · Meadow ${Object.keys(SAVE.raised).length}/${BUG_ORDER.length}` : 'Eat, molt, then find a twig.';
  $('meadowBtn').querySelector('small').textContent = `${Object.keys(SAVE.raised).length} of ${BUG_ORDER.length}`;
  const open = plantsOpen(kinds);
  $('eggList').innerHTML = open.map((id) => { const P = PLANT[id], B = BUGS[P.bug], got = SAVE.raised[P.bug];
    return `<button class="egg ${SAVE.egg === id ? 'on' : ''}" type="button" data-id="${id}"><canvas width="30" height="30" data-leaf="${id}"></canvas><span>${P.name}<small>${B.name}${got ? ' ✓' : ''}</small></span></button>`; }).join('');
  $('eggList').querySelectorAll('canvas').forEach((cv) => paint(cv, (w, h) => leaf(cv.dataset.leaf, w / 2, h / 2, { s: 1.15 })));
  const next = PLANTS.find((p) => p.open > kinds);
  $('eggNote').textContent = next ? `Raise ${next.open - kinds} more kind${next.open - kinds > 1 ? 's' : ''} of butterfly and ${next.name.toLowerCase()} sprouts.` : 'Every plant in the garden is growing.';
}
$('eggList').addEventListener('click', (e) => {
  const b = e.target.closest('.egg'); if (!b) return;
  SAVE.egg = b.dataset.id; persist(); menuMusic(); A.sfx.pick();
  $('eggList').querySelectorAll('.egg').forEach((x) => x.classList.toggle('on', x === b));
});
$('playBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(begin); });
$('meadowBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openMeadow('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the Meadow ----------
let meadowFrom = 'title';
export function openMeadow(from) {
  meadowFrom = from || meadowFrom; showScreen('meadow');
  const kinds = kindsRaised(SAVE);
  $('meadowCount').textContent = `${Object.keys(SAVE.raised).length} / ${BUG_ORDER.length}`;
  $('meadowList').innerHTML = BUG_ORDER.map((id) => {
    const B = BUGS[id], r = SAVE.raised[id], P = B.plant ? PLANT[B.plant] : null;
    const how = B.moth ? 'Pupate after a mixed diet (no plant half or more).' : P.open > kinds ? `Raise ${P.open} kinds first, then lay on ${P.name.toLowerCase()}.` : `Lay on ${P.name.toLowerCase()}; eat it at least half the time.`;
    return `<div class="bug ${r ? '' : 'unknown'}"><canvas width="56" height="46" data-bug="${id}"></canvas><div class="nm">${r ? B.name : '???'}<small>${r ? B.note : how}</small>${r ? `<small class="how">${B.moth ? 'Any diet' : 'Eats ' + P.name.toLowerCase()}</small>` : ''}</div><div class="cnt">${r ? `${wingsHtml(r.wings)}<small>×${r.n} · ${WING_NAMES[r.wings]}</small>` : ''}</div></div>`;
  }).join('');
  $('meadowList').querySelectorAll('canvas').forEach((cv) => paint(cv, (w, h, c) => {
    const id = cv.dataset.bug, known = SAVE.raised[id];
    if (!known) { c.globalAlpha = 0.9; c.filter = 'brightness(0) opacity(0.35)'; }
    butterfly(id, w / 2, h / 2 + 2, 0.95, 0.95, 0);
    c.filter = 'none'; c.globalAlpha = 1;
  }));
}
$('meadowBack').addEventListener('click', () => { A.sfx.ui(); meadowFrom === 'result' ? showScreen('result') : openTitle(); });

// ---------- play ----------
export function begin() {
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false;
  S.onEnd = endGame;
  const egg = plantsOpen(kindsRaised(SAVE)).includes(SAVE.egg) ? SAVE.egg : 'nettle';
  startGame(egg);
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
const ENDS = { fence: 'Bumped the fence', self: 'Tied in a knot', robin: 'Snatched by the robin' };
function endGame({ R, prev, news }) {
  if (app.screen !== 'play') return;
  setPlayUI(false);
  const newBest = R.score > prev, pupa = R.why === 'pupa', o = R.result;
  if (newBest && prev) A.sfx.best();
  const B = pupa ? BUGS[o.bug] : null;
  $('resTitle').textContent = pupa ? (o.moth ? 'A moth!' : `A ${B.name}!`) : ENDS[R.why] || 'The end';
  $('resPic').style.display = pupa ? 'block' : 'none';
  if (pupa) paint($('resPic'), (w, h) => butterfly(o.bug, w / 2, h / 2 + 4, [0, 1.25, 1.5, 1.8][o.wings], 1, 0));
  $('resScore').textContent = fmt(R.score);
  $('resBest').textContent = newBest ? (prev ? `New best life! The old one was ${fmt(prev)}` : 'Your first life') : `Best life ${fmt(prev)}`;
  const lines = [];
  if (pupa) {
    lines.push(`${WING_NAMES[o.wings]} wings ${wingsHtml(o.wings)} from a length of ${o.len}.`);
    if (o.moth) lines.push(`No plant was half your diet, so you became a moth that eats anything. Stick to one plant for a butterfly.`);
    else lines.push(`${Math.round(o.share * 100)}% ${PLANT[o.plant].name.toLowerCase()}. ${B.note}`);
    if (news && news.first) lines.push('<b>New to your meadow!</b>');
    else if (news && news.bigger) lines.push('<b>Its biggest wings yet!</b>');
    if (news) news.opened.forEach((id) => lines.push(`<b>${PLANT[id].name} now sprouts.</b> Lay an egg on it for a ${BUGS[PLANT[id].bug].name}.`));
  } else {
    lines.push(R.instar >= 3 ? 'So close: find the twig to pupate.' : R.why === 'robin' ? 'Keep your head out from under its shadow.' : 'It ends before the twig, with nothing for the meadow.');
  }
  $('resNotes').innerHTML = lines.map((l) => `<p>${l}</p>`).join('');
  $('resStats').innerHTML = `<div><b>${R.eaten}</b>leaves</div><div><b>${R.instar + 1}/5</b>skins</div><div><b>${R.stats.fresh}</b>fresh</div><div><b>${R.stats.lost}</b>pecked off</div>`;
  showScreen('result');
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(begin); });
$('resMeadow').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openMeadow('result'); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); S.R = null; menuMusic(); openTitle(); });

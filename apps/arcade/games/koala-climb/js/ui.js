// The DOM screens: title, wardrobe, Field Guide, pause, settings and the
// result card, plus the in-play hint and toast.
import { DIFF, BANDS, CRITTERS, FURS, HATS, UPGRADES, PX_PER_M } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import { S, startRun } from './world.js';
import { V, OUT, ell, roundRect, label, hexA } from './gfx.js';
import { makeRig, drawKoala, drawCritter } from './art.js';
import { PAL } from './scenery.js';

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
  if (!on) { $('hint').classList.remove('show'); $('toast').classList.remove('show'); $('tapHint').style.display = 'none'; }
}
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

// a little canvas portrait, drawn with the game's own art
function portrait(cv, draw) {
  const R = 2, w = +cv.getAttribute('width'), h = +cv.getAttribute('height');
  cv.width = w * R; cv.height = h * R; cv.style.width = `calc(${w}px * var(--s, 1))`; cv.style.height = `calc(${h}px * var(--s, 1))`;
  const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(R, R); draw(c, w, h); V.ctx = save;
}
function koalaPortrait(cv, fur, hat) {
  portrait(cv, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#bfe9ff'); g.addColorStop(1, '#e6f7d8'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d8ae82'; c.fillRect(w * 0.62, 0, w * 0.4, h); c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.moveTo(w * 0.62, 0); c.lineTo(w * 0.62, h); c.stroke();
    const rig = makeRig(); rig.blinkT = 0.5;
    c.save(); c.translate(w * 0.4, h * 0.62); c.scale(0.95, 0.95); drawKoala(rig, 0, 0, 0, { fur, hat }); c.restore();
  });
}

// ---------- title / settings ----------
export function openTitle() {
  setPlayUI(false); showScreen('title');
  const b = SAVE.best;
  $('titleBest').textContent = b.easy || b.hard ? `Best: Easy ${fmt(b.easy)} m · Hard ${fmt(b.hard)} m` : 'Tap a side to swap. Dodge, munch, climb.';
  $('titleLeaves').textContent = fmt(SAVE.leaves);
  const met = CRITTERS.filter((c) => SAVE.met[c.id]).length;
  $('guideBtn').querySelector('small').textContent = `${met}/${CRITTERS.length}`;
  $('diffChips').innerHTML = Object.entries(DIFF).map(([id, d]) => `<button class="chip ${SAVE.diff === id ? 'on' : ''}" type="button" data-diff="${id}">${d.name}<small>${d.note}</small></button>`).join('');
}
$('diffChips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; menuMusic(); A.sfx.ui(); SAVE.diff = b.dataset.diff; persist(); openTitle(); });
$('climbBtn').addEventListener('click', () => { A.initAudio(); wipe(() => begin()); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
$('wardrobeBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openWardrobe('title'); });
$('guideBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openGuide('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- play ----------
export function begin() {
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false;
  S.onEnd = endRun;
  startRun({ diff: SAVE.diff });
  if (!SAVE.hintsSeen.tap) { $('tapHint').style.display = 'flex'; $('tapHint').classList.remove('gone'); }
}
export function tapped() { if (!SAVE.hintsSeen.tap && app.screen === 'play') { SAVE.hintsSeen.tap = true; persist(); $('tapHint').classList.add('gone'); } }
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.run || S.run.over) return;
  app.paused = true; A.suspend();
  buildSliders($('pause').querySelector('.sliders'));
  showScreen('pause'); app.screen = 'pause';
}
export function resumeGame() {
  if (!app.paused) return;
  app.paused = false; A.resume(); showScreen(null); app.screen = 'play';
}
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); bank(); A.stopSong(); S.run = null; openTitle(); });

let hintT = null, toastT = null;
S.onHint = (text) => { const h = $('hint'); h.textContent = text; h.classList.add('show'); clearTimeout(hintT); hintT = setTimeout(() => h.classList.remove('show'), 3600); };
S.onToast = (text) => { const h = $('toast'); h.textContent = text; h.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => h.classList.remove('show'), 2600); };

// bank what this climb earned: leaves, height, friends met
let banked = null;
function bank() {
  const r = S.run; if (!r || banked === r) return null;
  banked = r;
  const m = Math.floor(r.h / PX_PER_M), sum = { m, prevBest: SAVE.best[r.diff] || 0, newMet: r.metNow.filter((id) => !SAVE.met[id]) };
  SAVE.leaves += r.bank; SAVE.runs++; SAVE.totalM += m;
  if (m > SAVE.best[r.diff]) SAVE.best[r.diff] = m;
  for (const id of r.metNow) SAVE.met[id] = true;
  persist();
  return sum;
}

// ---------- results ----------
function endRun(sum) {
  const b = bank() || { prevBest: sum.best, newMet: [] };
  setPlayUI(false);
  const isBest = sum.m > b.prevBest && sum.m > 0;
  $('resTitle').textContent = isBest ? 'New best!' : `Down from ${BANDS[sum.band].name}`;
  $('resScore').textContent = fmt(sum.m) + ' m';
  $('resBest').textContent = isBest ? (b.prevBest ? `Up from ${fmt(b.prevBest)} m` : `${DIFF[sum.diff].name} climb`) : `Best on ${DIFF[sum.diff].name}: ${fmt(SAVE.best[sum.diff])} m`;
  const st = sum.stats;
  $('resStats').innerHTML = [
    ['Leaves banked', '+' + sum.bank], ['Best munch streak', st.maxStreak],
    ['Close shaves', st.near], ['Leaps over trouble', st.hops + st.sneaks],
  ].map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
  $('resFriends').innerHTML = sum.met.length ? `<div class="lbl">Friends met</div><div class="friends">${sum.met.map((id) => `<span class="friend ${b.newMet.includes(id) ? 'new' : ''}"><canvas width="34" height="34" data-c="${id}"></canvas>${CRITTERS.find((c) => c.id === id).name}${b.newMet.includes(id) ? '<em>NEW</em>' : ''}</span>`).join('')}</div>` : '';
  $('resFriends').querySelectorAll('canvas').forEach((cv) => portrait(cv, (c, w, h) => drawCritter(cv.dataset.c, w / 2, h / 2 + 2, 1, 0)));
  drawTreeChart($('resTree'), sum.m, SAVE.best[sum.diff]);
  if (isBest) A.sfx.best();
  showScreen('result');
  A.startSong('title', 'menu');
}
// the whole tree, its bands, this climb and your best
function drawTreeChart(cv, m, best) {
  portrait(cv, (c, w, h) => {
    const top = Math.max(900, best * 1.1, m * 1.1), y = (mm) => h - 8 - (mm / top) * (h - 16);
    BANDS.forEach((b, i) => { const y0 = y(b.from), y1 = i + 1 < BANDS.length ? y(BANDS[i + 1].from) : 0; c.fillStyle = PAL[b.id].sky[0]; c.fillRect(0, y1, w, y0 - y1); });
    c.fillStyle = '#d8ae82'; c.fillRect(w / 2 - 7, 0, 14, h); c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(w / 2 - 7, -2, 14, h + 4);
    if (best > 0) { const by = y(best); c.fillStyle = '#ff5c5c'; c.fillRect(w / 2 - 14, by - 2, 28, 4); }
    const my = y(m); ell(w / 2, my, 7, 7, '#9aa3ab', 2); ell(w / 2 - 1, my + 1, 2.5, 2.5, '#2b2320');
    c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2);
  });
}
$('resTitleBtn').addEventListener('click', () => { A.sfx.ui(); S.run = null; openTitle(); });
$('resWardrobe').addEventListener('click', () => { A.sfx.ui(); S.run = null; openWardrobe('title'); });
$('resAgain').addEventListener('click', () => { A.initAudio(); wipe(() => begin()); });

// ---------- wardrobe ----------
let wardTab = 'fur', wardFrom = 'title';
export function openWardrobe(from) {
  wardFrom = from || wardFrom;
  setPlayUI(false); showScreen('wardrobe');
  $('wardLeaves').textContent = fmt(SAVE.leaves);
  document.querySelectorAll('#wardTabs .chip').forEach((b) => b.classList.toggle('on', b.dataset.tab === wardTab));
  const list = $('wardList');
  if (wardTab === 'up') {
    list.innerHTML = UPGRADES.map((u) => { const own = SAVE.up[u.id]; return `<div class="item"><div class="nm">${u.name}<small>${u.text}</small></div>${own ? '<span class="owned">Owned</span>' : `<button class="btn sm buy" type="button" data-up="${u.id}" ${SAVE.leaves < u.cost ? 'disabled' : ''}>🍃 ${u.cost}</button>`}</div>`; }).join('');
    return;
  }
  const items = wardTab === 'fur' ? FURS : HATS, owned = wardTab === 'fur' ? SAVE.furs : SAVE.hats, cur = wardTab === 'fur' ? SAVE.fur : SAVE.hat;
  list.innerHTML = `<div class="grid">${items.map((it) => {
    const own = owned[it.id], on = cur === it.id;
    const btn = on ? '<span class="owned">Wearing</span>' : own ? `<button class="btn sm alt" type="button" data-wear="${it.id}">Wear</button>` : `<button class="btn sm buy" type="button" data-buy="${it.id}" ${SAVE.leaves < it.cost ? 'disabled' : ''}>🍃 ${it.cost}</button>`;
    return `<div class="look ${on ? 'on' : ''}"><canvas width="84" height="74" data-id="${it.id}"></canvas><div class="nm">${it.name}</div>${btn}</div>`;
  }).join('')}</div>`;
  list.querySelectorAll('canvas').forEach((cv) => koalaPortrait(cv, wardTab === 'fur' ? cv.dataset.id : SAVE.fur, wardTab === 'hat' ? cv.dataset.id : SAVE.hat));
}
$('wardTabs').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; A.sfx.ui(); wardTab = b.dataset.tab; openWardrobe(); });
$('wardList').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const items = wardTab === 'fur' ? FURS : HATS, owned = wardTab === 'fur' ? SAVE.furs : SAVE.hats;
  if (b.dataset.buy) { const it = items.find((x) => x.id === b.dataset.buy); if (SAVE.leaves < it.cost) return A.sfx.no(); SAVE.leaves -= it.cost; owned[it.id] = true; if (wardTab === 'fur') SAVE.fur = it.id; else SAVE.hat = it.id; A.sfx.buy(); }
  if (b.dataset.wear) { if (wardTab === 'fur') SAVE.fur = b.dataset.wear; else SAVE.hat = b.dataset.wear; A.sfx.ui(); }
  if (b.dataset.up) { const u = UPGRADES.find((x) => x.id === b.dataset.up); if (SAVE.leaves < u.cost) return A.sfx.no(); SAVE.leaves -= u.cost; SAVE.up[u.id] = true; A.sfx.buy(); }
  persist(); openWardrobe();
});
$('wardBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });

// ---------- Field Guide ----------
export function openGuide(from) {
  setPlayUI(false); showScreen('guide');
  const met = CRITTERS.filter((c) => SAVE.met[c.id]).length;
  $('guideCount').textContent = `${met} of ${CRITTERS.length} met`;
  $('guideList').innerHTML = BANDS.map((b, i) => `<div class="lbl">${b.name} · from ${b.from} m</div><div class="grid two">${CRITTERS.filter((c) => c.band === i).map((c) => {
    const m = SAVE.met[c.id];
    return `<div class="card-c ${m ? '' : 'locked'}"><canvas width="44" height="44" data-c="${c.id}"></canvas><div class="nm">${m ? c.name : '???'}<small>${m ? c.fact : 'Climb to the ' + b.name + ' to meet them.'}</small></div></div>`;
  }).join('')}</div>`).join('');
  $('guideList').querySelectorAll('canvas').forEach((cv) => portrait(cv, (c, w, h) => {
    c.fillStyle = PAL[BANDS[CRITTERS.find((x) => x.id === cv.dataset.c).band].id].sky[1]; c.fillRect(0, 0, w, h);
    if (SAVE.met[cv.dataset.c]) { drawCritter(cv.dataset.c, w / 2, h / 2 + 2, 1, 0); return; }
    // not met yet: a shadow of them (drawn apart, then filled dark)
    const off = document.createElement('canvas'); off.width = w * 2; off.height = h * 2;
    const o = off.getContext('2d'), save = V.ctx; V.ctx = o; o.scale(2, 2); drawCritter(cv.dataset.c, w / 2, h / 2 + 2, 1, 0); V.ctx = save;
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(42,15,44,0.55)'; o.fillRect(0, 0, off.width, off.height);
    c.drawImage(off, 0, 0, w, h);
  }));
}
$('guideBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });

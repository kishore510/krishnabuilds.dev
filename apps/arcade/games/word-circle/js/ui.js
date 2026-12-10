// The DOM screens: title, the stop card, the Word Book, pause, settings and
// the result card. Also starts circles on the road and the daily circle.
import { ECON, TILESETS, BOOK_MARKS, STOP_LEN, PLACES, placeFor, specFor } from './data.js';
import { app, SAVE, persist, BOOK, RARE, today, yesterday } from './save.js';
import * as A from './audio.js';
import * as C from './circle.js';
import { S, startCircle } from './world.js';
import { V } from './gfx.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');
const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
export const roadPlace = () => placeFor(SAVE.n);
const placeName = (pf) => pf.place.name + (pf.lap ? ROMAN[pf.lap] || ` ${pf.lap + 1}` : '');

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

function freshDaily() { const d = today(); if (SAVE.daily.date !== d) { SAVE.daily.date = d; SAVE.daily.done = false; SAVE.daily.cur = null; persist(); } }

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false; S.p = null;
  freshDaily();
  const pf = roadPlace();
  $('playBtn').innerHTML = `Play<small>${placeName(pf)} · circle ${pf.within + 1} of ${STOP_LEN}</small>`;
  const d = SAVE.daily, live = d.streak && (d.last === today() || d.last === yesterday());
  $('dailyBtn').innerHTML = `Daily circle<small>${d.done ? `Done ✓${live ? ` · ${d.streak}-day streak` : ''}` : live ? `${d.streak}-day streak` : 'A new one every day'}</small>`;
  $('bookBtn').querySelector('small').textContent = `${fmt(BOOK.size)} words`;
  $('titleInk').textContent = `${fmt(SAVE.ink)} ink · ${fmt(SAVE.solved)} circles solved`;
}
$('playBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); wipe(() => (roadPlace().within === 0 ? openStop() : beginRoad())); });
$('dailyBtn').addEventListener('click', () => {
  freshDaily();
  if (SAVE.daily.done) { menuMusic(); A.sfx.nope(); $('dailyBtn').querySelector('small').textContent = 'Solved today. Back tomorrow!'; return; }
  goFullscreen(); A.initAudio(); wipe(beginDaily);
});
$('bookBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openBook('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- a stop on the road ----------
export function openStop() {
  setPlayUI(false); menuMusic();
  const pf = roadPlace();
  S.menuPlace = pf.place;
  $('stopNum').textContent = `Stop ${pf.stop + 1}`;
  $('stopName').textContent = placeName(pf);
  $('stopNote').textContent = pf.stop === 0 ? `${STOP_LEN} circles to a stop. Circles grow from four letters to seven as you go.`
    : `${STOP_LEN} circles here, ${specFor(SAVE.n).L} letters each to start.`;
  $('stopDots').innerHTML = Array.from({ length: PLACES.length }, (_, i) => `<span class="${i < pf.stop % PLACES.length ? 'done' : i === pf.stop % PLACES.length ? 'here' : ''}" style="--c:${PLACES[i].accent}"></span>`).join('');
  showScreen('stop');
}
$('stopGo').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(beginRoad); });
$('stopBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });

// ---------- play ----------
export function beginRoad() {
  let circle;
  const n = SAVE.n;
  if (SAVE.cur && SAVE.cur.n === n) circle = C.makeCircle(SAVE.cur.root, specFor(n), SAVE.seed + n);
  else {
    const r = C.roadCircle(n, SAVE.seed, SAVE.cursor);
    SAVE.cursor = r.cursor; circle = r.circle; SAVE.cur = { root: circle.root, n, found: [], bonus: [], shown: {}, hints: 0, lenses: 0 }; persist();
  }
  const pf = placeFor(n);
  lastBook = BOOK.size;
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false; app.mode = 'road';
  S.onSolve = solvedRoad;
  startCircle('road', circle, SAVE.cur, { place: pf.place, title: placeName(pf), sub: `Circle ${pf.within + 1} of ${STOP_LEN} · ${circle.words.length} words`, n });
}
export function beginDaily() {
  freshDaily();
  const d = SAVE.daily, circle = C.dailyCircle(d.date);
  if (!d.cur || d.cur.root !== circle.root) { d.cur = { root: circle.root, n: 0, found: [], bonus: [], shown: {}, hints: 0, lenses: 0 }; d.played++; persist(); }
  lastBook = BOOK.size;
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false; app.mode = 'daily';
  S.onSolve = solvedDaily;
  const pl = PLACES[C.hashStr(d.date) % PLACES.length];
  startCircle('daily', circle, d.cur, { place: pl, title: 'Daily circle', sub: `${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })} · ${circle.words.length} words` });
}
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.p || S.done) return;
  app.paused = true; A.suspend(); S.drag = null; S.sel = [];
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause');
}
export function resumeGame() { if (!app.paused) return; app.paused = false; A.resume(); showScreen(null); app.screen = 'play'; }
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); wipe(() => { openTitle(); menuMusic(); }); });

// ---------- result ----------
let lastBook = 0;
function tilesUnlocked(before) { return TILESETS.filter((t) => t.at > before && t.at <= BOOK.size); }
function solvedRoad(p, earn) {
  const before = lastBook;
  SAVE.ink += ECON.solve; earn.ink += ECON.solve;
  SAVE.n++; SAVE.cur = null; SAVE.solved++;
  persist();
  const stopDone = placeFor(SAVE.n).within === 0;
  showResult(p, earn, { title: stopDone ? 'Stop complete!' : 'Solved!', where: S.title, extra: stopDone ? `On to ${placeName(placeFor(SAVE.n))}` : '' }, before);
}
function solvedDaily(p, earn) {
  const before = lastBook, d = SAVE.daily;
  d.streak = d.last === yesterday() ? d.streak + 1 : d.last === today() ? d.streak : 1;
  d.last = today(); d.done = true; d.cur = null; d.best = Math.max(d.best, d.streak);
  const k = ECON.daily + Math.min(d.streak, ECON.streakMax);
  SAVE.ink += k; earn.ink += k; SAVE.solved++;
  persist();
  showResult(p, earn, { title: 'Daily solved!', where: 'Daily circle', extra: `${d.streak}-day streak` }, before);
}
function showResult(p, earn, o, before) {
  setPlayUI(false); A.fadeSong(1.5);
  $('resWhere').textContent = o.where;
  $('resTitle').textContent = o.title;
  $('resExtra').textContent = o.extra || '';
  $('resStats').innerHTML = `<div><b>${p.c.words.length}</b>words</div><div><b>${p.bonus.size}</b>bonus words</div><div><b>${earn.newWords.length}</b>new to your book</div><div><b>+${earn.ink}</b>ink</div>`;
  const nw = earn.newWords.slice(0, 18);
  $('resWords').innerHTML = nw.length ? `<p class="lbl">New in your Word Book</p><div class="chips">${nw.map((w) => `<span class="wchip ${RARE.has(w) ? 'rare' : ''}">${w}</span>`).join('')}${earn.newWords.length > nw.length ? `<span class="wchip more">+${earn.newWords.length - nw.length}</span>` : ''}</div>` : '';
  const un = tilesUnlocked(before);
  $('resUnlock').innerHTML = un.length ? `<p class="unlock">New tiles: <b>${un.map((t) => t.name).join(', ')}</b>. Pick them in your Word Book.</p>` : '';
  if (un.length) setTimeout(() => A.sfx.newTiles(), 300);
  $('resNext').style.display = app.mode === 'road' ? '' : 'none';
  const pf = roadPlace();
  $('resNext').innerHTML = `Next circle ▶<small>${placeName(pf)} · ${pf.within + 1} of ${STOP_LEN}</small>`;
  showScreen('result');
}
$('resNext').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(() => (roadPlace().within === 0 ? openStop() : beginRoad())); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); S.p = null; openTitle(); menuMusic(); });
$('resBook').addEventListener('click', () => { A.sfx.ui(); openBook('result'); });

// ---------- the Word Book ----------
let bookFrom = 'title';
export function openBook(from) {
  bookFrom = from || 'title'; showScreen('book');
  const n = BOOK.size, next = BOOK_MARKS.find((m) => m > n) || n, prev = [0, ...BOOK_MARKS].filter((m) => m <= n).pop();
  $('bookCount').textContent = `${fmt(n)} words`;
  const byLen = [3, 4, 5, 6, 7].map((L) => [L, [...BOOK].filter((w) => w.length === L).length]);
  const mx = Math.max(1, ...byLen.map((x) => x[1]));
  $('bookStats').innerHTML = `<div class="bar"><span style="width:${next > prev ? ((n - prev) / (next - prev)) * 100 : 100}%"></span></div>
    <p class="small">${next > n ? `${fmt(next - n)} more to ${fmt(next)}` : 'Every page full!'} · ${fmt(RARE.size)} rare finds · ${fmt(SAVE.solved)} circle${SAVE.solved === 1 ? '' : 's'} solved</p>
    <div class="lens">${byLen.map(([L, k]) => `<div><span style="height:${(k / mx) * 100}%"></span><b>${k}</b><small>${L} letters</small></div>`).join('')}</div>`;
  $('bookTiles').innerHTML = TILESETS.map((t) => {
    const open = BOOK.size >= t.at;
    return `<button class="tset ${SAVE.tiles === t.id ? 'on' : ''}" type="button" data-id="${t.id}" ${open ? '' : 'disabled'} style="--f0:${t.face[0]};--f1:${t.face[1]};--tink:${t.ink}"><span class="tdisc">A</span><span>${t.name}<small>${open ? (SAVE.tiles === t.id ? 'in use' : 'tap to use') : `${fmt(t.at)} words`}</small></span></button>`;
  }).join('');
  const recent = SAVE.book.split(' ').filter(Boolean).slice(-80).reverse();
  $('bookWords').innerHTML = recent.length ? recent.map((w) => `<span class="wchip ${RARE.has(w) ? 'rare' : ''}">${w}</span>`).join('') : '<p class="small">Words you find go here.</p>';
}
$('bookTiles').addEventListener('click', (e) => { const b = e.target.closest('.tset'); if (!b || b.disabled) return; SAVE.tiles = b.dataset.id; persist(); A.sfx.ui(); openBook(bookFrom); });
$('bookBack').addEventListener('click', () => { A.sfx.ui(); bookFrom === 'result' ? showScreen('result') : openTitle(); });

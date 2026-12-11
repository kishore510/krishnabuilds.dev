// The DOM screens: title (with the kiln picker), the Courtyard, pause,
// settings and the result card.
import { KILNS, KILN, ROOMS, COURT_ROWS, HEAT, GLAZES, kilnsOpen, roomsDone, roomAt } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as Rules from './rules.js';
import { S, startGame, setMend, cancelMend } from './world.js';
import { V } from './gfx.js';
import { tile, room } from './art.js';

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
  $('mendBtn').style.display = on ? 'flex' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { $('hint').classList.remove('show'); $('toast').classList.remove('show'); }
}
// portrait fullscreen (owner's rule: every game takes the whole screen);
// must run inside the click, before anything async
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong(KILN[SAVE.kiln].song, 'menu'); }

// small pictures drawn on little canvases
function paint(cv, fn) {
  if (!cv.dataset.w) { cv.dataset.w = cv.getAttribute('width'); cv.dataset.h = cv.getAttribute('height'); }
  const R = 2, w = +cv.dataset.w, h = +cv.dataset.h;
  cv.width = w * R; cv.height = h * R; cv.style.width = `calc(${w}px * var(--s, 1))`; cv.style.height = `calc(${h}px * var(--s, 1))`;
  const c = cv.getContext('2d'), save = V.ctx, sk = V.k; V.ctx = c; V.k = R; c.scale(R, R); fn(w, h, c); V.ctx = save; V.k = sk;
}

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false; S.F = null;
  const laid = SAVE.court.length, open = kilnsOpen(laid);
  if (!open.includes(SAVE.kiln)) SAVE.kiln = 'terracotta';
  const best = Math.max(0, ...Object.values(SAVE.best));
  $('titleBest').innerHTML = SAVE.firings ? `Best firing <b>${fmt(best)}</b> · Courtyard ${Math.min(100, Math.floor((laid / COURT_ROWS) * 100))}%` : 'Your courtyard is bare plaster. Fire a row to lay its first tiles.';
  $('courtBtn').querySelector('small').textContent = `${roomsDone(laid)} of ${ROOMS.length} rooms`;
  $('kilnList').innerHTML = KILNS.map((k) => {
    const on = open.includes(k.id), r = ROOMS.find((x) => x.id === k.open);
    return `<button class="kiln ${SAVE.kiln === k.id ? 'on' : ''}" type="button" data-id="${k.id}" ${on ? '' : 'disabled'}><canvas width="34" height="34" data-k="${k.id}"></canvas><span>${k.name}<small>${on ? (SAVE.best[k.id] ? 'Best ' + fmt(SAVE.best[k.id]) : k.note) : 'Finish the ' + r.name + ' to open'}</small></span></button>`;
  }).join('');
  $('kilnList').querySelectorAll('canvas').forEach((cv) => paint(cv, (w, h) => {
    const K = KILN[cv.dataset.k], g = K.glazes;
    tile(g[0], 1, 1, 16); tile(g[1 % g.length], 17, 1, 16); tile(g[2 % g.length], 1, 17, 16); tile(g[3 % g.length], 17, 17, 16);
  }));
}
$('kilnList').addEventListener('click', (e) => {
  const b = e.target.closest('.kiln'); if (!b || b.disabled) return;
  SAVE.kiln = b.dataset.id; persist(); A.initAudio(); A.startSong(KILN[SAVE.kiln].song, 'menu'); A.sfx.pick();
  $('kilnList').querySelectorAll('.kiln').forEach((x) => x.classList.toggle('on', x === b));
});
$('playBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(begin); });
$('courtBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openCourt('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the Courtyard ----------
let courtFrom = 'title', courtRoom = 0, anim = null;
function roomRows(i) { let a = 0; for (let j = 0; j < i; j++) a += ROOMS[j].rows; return SAVE.court.slice(a, a + ROOMS[i].rows); }
// draw room i on a canvas; `fresh` tiles pop in over a couple of seconds
function drawCourt(cv, i, fresh) {
  if (anim) { cancelAnimationFrame(anim); anim = null; }
  const t0 = performance.now(), rows = roomRows(i), pace = fresh ? Math.min(0.012, 2.2 / Math.max(1, fresh)) : 0;
  let lastN = -1;
  const frame = () => {
    const t = (performance.now() - t0) / 1000;
    paint(cv, (w, h) => room(i, rows, 4, 6, w - 8, { maxH: h - 12, fresh, t, pace }));
    const n = fresh ? Math.min(fresh, Math.floor(t / pace)) : 0;
    if (n !== lastN && n > 0 && n % 8 === 0 && !V.reduced) A.sfx.lay(); lastN = n;
    if (fresh && t < fresh * pace + 0.3) anim = requestAnimationFrame(frame);
  };
  frame();
}
export function openCourt(from, room) {
  courtFrom = from || courtFrom; showScreen('court');
  const laid = SAVE.court.length, done = roomsDone(laid);
  courtRoom = room != null ? room : Math.min(done, ROOMS.length - 1);
  $('courtCount').textContent = `${fmt(laid)} / ${fmt(COURT_ROWS)} rows`;
  showRoom();
}
function showRoom() {
  const i = courtRoom, R = ROOMS[i], rows = roomRows(i), laid = SAVE.court.length, done = roomsDone(laid);
  $('roomName').textContent = R.name;
  $('roomPrev').disabled = i === 0; $('roomNext').disabled = i >= Math.min(done, ROOMS.length - 1);
  const opens = R.opens ? KILN[R.opens].name : null;
  $('roomNote').textContent = rows.length >= R.rows ? `Finished${opens ? ': it opened ' + opens : '. The Courtyard is complete!'}` : i > done ? 'Not started' : `${rows.length} of ${R.rows} rows laid${opens ? ' · finish it to open ' + opens : ''}`;
  drawCourt($('courtCv'), i, 0);
  $('courtStats').innerHTML = `<div><b>${fmt(SAVE.firings)}</b>firings</div><div><b>${fmt(SAVE.rows)}</b>rows fired</div><div><b>${fmt(SAVE.sets)}</b>Sets</div><div><b>${done}/${ROOMS.length}</b>rooms</div>`;
}
$('roomPrev').addEventListener('click', () => { if (courtRoom > 0) { courtRoom--; A.sfx.ui(); showRoom(); } });
$('roomNext').addEventListener('click', () => { if (courtRoom < ROOMS.length - 1) { courtRoom++; A.sfx.ui(); showRoom(); } });
$('courtBack').addEventListener('click', () => { A.sfx.ui(); if (anim) cancelAnimationFrame(anim); courtFrom === 'result' ? showScreen('result') : openTitle(); });

// ---------- play ----------
export function begin() {
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false;
  S.onEnd = endGame;
  const k = kilnsOpen(SAVE.court.length).includes(SAVE.kiln) ? SAVE.kiln : 'terracotta';
  startGame(k);
}
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.F || S.F.over) return;
  app.paused = true; A.suspend(); S.held = null; cancelMend();
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause');
}
export function resumeGame() { if (!app.paused) return; app.paused = false; A.resume(); showScreen(null); app.screen = 'play'; }
$('resumeBtn').addEventListener('click', resumeGame);
// leaving lets the fire go out: the rows you fired are still laid
$('quitBtn').addEventListener('click', () => {
  app.paused = false; A.resume(); showScreen(null); app.screen = 'play';
  const F = S.F; if (!F) return;
  if (!F.rows) { A.stopSong(); S.F = null; wipe(() => { openTitle(); menuMusic(); }); return; }
  S.acts.length = 0; S.act = null; S.pending = null;
  for (const e of Rules.quench(F)) S.acts.push({ ...e, kind: 'now', t: 0, dur: 0 });
});

// ---------- result ----------
const ENDS = { overflow: 'The kiln overflowed', stuck: 'No room left', quench: 'You let the fire go out' };
function endGame({ F, prev, lay, before }) {
  if (app.screen !== 'play') return;
  setPlayUI(false);
  const newBest = F.score > prev;
  if (newBest && prev) A.sfx.best();
  $('resTitle').textContent = ENDS[F.why] || 'The firing is done';
  $('resKiln').textContent = `${KILN[F.kiln].name} · reached ${HEAT[F.heat].name}`;
  $('resScore').textContent = fmt(F.score);
  $('resBest').textContent = newBest ? (prev ? `New best! The old one was ${fmt(prev)}` : 'Your first firing here') : `Best here ${fmt(prev)}`;
  $('resStats').innerHTML = `<div><b>${F.rows}</b>rows fired</div><div><b>${F.stats.sets}</b>Sets</div><div><b>${F.stats.streak}</b>best streak</div><div><b>${F.stats.golds}</b>gold seams</div>`;
  const lines = [];
  if (lay.laid) lines.push(`${lay.laid} row${lay.laid > 1 ? 's' : ''} laid in the Courtyard.`);
  else if (F.rows) lines.push('The Courtyard is finished: these rows are kept in your totals.');
  else lines.push('Fire a full row to lay tiles in your Courtyard.');
  lay.rooms.forEach((i) => lines.push(`<b>The ${ROOMS[i].name} is finished!</b>`));
  lay.opened.forEach((k) => lines.push(`<b>${KILN[k].name} is open.</b> ${KILN[k].note}`));
  $('resNotes').innerHTML = lines.map((l) => `<p>${l}</p>`).join('');
  // the room being laid, with this firing's tiles popping in
  const cv = $('resCourt');
  if (lay.laid) {
    const last = roomAt(before + lay.laid - 1), first = roomAt(before);
    const i = last ? last.room : ROOMS.length - 1, fresh = first && first.room === i ? lay.laid * 8 : (last.at + 1) * 8;
    cv.style.display = 'block'; drawCourt(cv, i, fresh);
    if (lay.rooms.length) setTimeout(() => A.sfx.room(), Math.min(2400, fresh * 12 + 200));
  } else cv.style.display = 'none';
  showScreen('result');
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.initAudio(); if (anim) cancelAnimationFrame(anim); wipe(begin); });
$('resCourt2').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openCourt('result'); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); if (anim) cancelAnimationFrame(anim); S.F = null; menuMusic(); openTitle(); });
export { setMend };

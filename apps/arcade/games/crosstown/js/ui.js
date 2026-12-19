// The DOM screens: the title, the town map (every neighbourhood, lit as you
// lit it), How to play, the result card, the menu and settings. Also starts
// puzzles and records the end of one.
import { app, SAVE, persist, nbKey, isDone, doneIn, quarterOpen, nbOpen, shiftOpen, litCount, goldTotal, streetTotal, nextNb, recordNb, recordShift } from './save.js';
import * as A from './audio.js';
import * as X from './cross.js';
import { QUARTERS, NB, OPEN_AFTER, HINTS, fmtT } from './data.js';
import { S, begin, hooks, hudInfo, drawMini, useLantern, useCheck } from './board.js';
import { V } from './gfx.js';

const $ = (id) => document.getElementById(id);

export function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
  app.screen = id || 'play';
}
let wiping = false;
function wipe(fn) {
  if (V.reduced || wiping) { fn(); return; }
  wiping = true; const w = $('wipe'); w.className = 'close';
  setTimeout(() => { fn(); w.className = 'open'; setTimeout(() => { w.className = ''; wiping = false; }, 360); }, 240);
}
export function setPlayUI(on) {
  $('topBtns').style.display = on ? 'flex' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { hideHint(); $('toast').classList.remove('show'); }
}
// portrait fullscreen; must run inside the click, before anything async
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu' || A.songId() !== 'title') A.startSong('title', 'menu'); }
function miniCanvas(w, h, fn) {
  const cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const prev = V.ctx; V.ctx = c; fn(c); V.ctx = prev;
  return cv;
}

// ---------- hints and toasts ----------
let hintTimer = 0, toastTimer = 0;
export function showHint(text, ms) {
  if (app.screen !== 'play' || S.won) return;
  const el = $('hint'); el.textContent = text; el.classList.add('show'); $('toast').classList.remove('show');
  clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, ms || Math.max(4500, text.length * 75));
}
export function hideHint() { $('hint').classList.remove('show'); }
export function toast(text, ms) { hideHint(); const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms || 3000); }
hooks.toast = toast;
hooks.say = (t) => { $('sr').textContent = t; };
hooks.teach = (k) => { if (SAVE.hintsSeen[k] || !HINTS[k]) return; SAVE.hintsSeen[k] = true; persist(); setTimeout(() => showHint(HINTS[k]), 500); };
hooks.finish = () => openResult();
hooks.changed = () => {
  const on = !!S.p && !S.won;
  $('lanternBtn').disabled = !on || S.p.mys.solved && S.mode === 'mys';
  $('checkBtn').disabled = !on || S.mode === 'mys';
};
$('lanternBtn').addEventListener('click', () => { A.initAudio(); useLantern(); });
$('checkBtn').addEventListener('click', () => { A.initAudio(); useCheck(); });

// ---------- starting a puzzle ----------
let shiftQ = 0;
const puzName = (puz) => (puz.kind === 'shift' ? 'Night shift' : QUARTERS[puz.qi].name);
const puzSub = (puz) => (puz.kind === 'shift' ? QUARTERS[puz.qi].name : 'Neighbourhood ' + (puz.n + 1) + ' of ' + NB);
function startPuz(puz) {
  const saved = SAVE.games[puz.kind === 'shift' ? 'shift' : nbKey(puz.qi, puz.n)];
  hudInfo.title = puzName(puz); hudInfo.sub = puzSub(puz);
  wipe(() => {
    app.view = 'play'; showScreen(null); setPlayUI(true);
    begin(puz, saved && saved.seed === puz.seed ? saved : null);
    if (!saved) { $('playPing').click(); SAVE.last = puz.kind === 'shift' ? 'shift' : nbKey(puz.qi, puz.n); }
    persist();
    A.initAudio(); A.startSong(puz.kind === 'shift' ? 'shift' : QUARTERS[puz.qi].song, 'game', () => musicLevelFn());
    if (!SAVE.howto) { SAVE.howto = true; persist(); setTimeout(() => showHint(HINTS.start, 7000), 700); SAVE.hintsSeen.start = true; }
  });
}
let musicLevelFn = () => 0;
export const setMusicLevelFn = (f) => { musicLevelFn = f; };
export function playNb(qi, n) {
  if (!nbOpen(SAVE, qi, n)) return;
  goFullscreen();
  startPuz(X.neighbourhood(qi, n));
}
export function playShift(qi, seed) {
  goFullscreen();
  const saved = SAVE.games.shift;
  if (qi === undefined && saved) startPuz(X.shiftPuzzle(saved.qi, saved.seed));
  else {
    const open = QUARTERS.map((_, q) => q).filter((q) => quarterOpen(SAVE, q));
    shiftQ = qi ?? open[Math.floor(Math.random() * open.length)];
    delete SAVE.games.shift;
    startPuz(X.shiftPuzzle(shiftQ, seed ?? (Math.random() * 2 ** 32) >>> 0));
  }
}
// the title's big button: the puzzle played last, or the next to light
export function playOn() {
  const g = SAVE.last && SAVE.games[SAVE.last];
  if (g) { if (g.kind === 'shift') playShift(); else playNb(g.qi, g.n); return; }
  const nx = nextNb(SAVE);
  if (nx) playNb(nx.qi, nx.n); else playShift(undefined, undefined);
}
function playOnLabel() {
  const g = SAVE.last && SAVE.games[SAVE.last];
  if (g) return ['Carry on', g.kind === 'shift' ? 'Night shift · ' + QUARTERS[g.qi].name : QUARTERS[g.qi].name + ' · neighbourhood ' + (g.n + 1)];
  const nx = nextNb(SAVE);
  if (nx) return [litCount(SAVE) ? 'Next street' : 'Start', QUARTERS[nx.qi].name + ' · neighbourhood ' + (nx.n + 1)];
  return ['Night shift', 'The whole town is lit!'];
}

// ---------- the title ----------
export function openTitle() {
  app.view = 'title'; setPlayUI(false);
  const [a, b] = playOnLabel();
  $('contBtn').firstChild.textContent = a; $('contBtn').querySelector('small').textContent = b;
  const so = shiftOpen(SAVE);
  $('shiftBtn').disabled = !so;
  $('shiftBtn').querySelector('small').textContent = so ? 'A fresh grid every time' : 'Opens when the Harbour is lit';
  $('townBtn').querySelector('small').textContent = litCount(SAVE) + ' of ' + QUARTERS.length * NB + ' lit';
  showScreen('title');
}
$('contBtn').addEventListener('click', () => { A.initAudio(); A.sfx.ui(); playOn(); });
$('shiftBtn').addEventListener('click', () => { A.initAudio(); A.sfx.ui(); playShift(); });
$('townBtn').addEventListener('click', () => { A.initAudio(); A.sfx.ui(); menuMusic(); openTown(); });
$('howBtn').addEventListener('click', () => { A.initAudio(); A.sfx.ui(); openHow(); });
$('settingsBtn').addEventListener('click', () => { A.initAudio(); A.sfx.ui(); openSettings(); });

// ---------- the town map ----------
// The lit state of each street of a puzzle in play, from its saved letters.
function litOf(puz, g) {
  if (!g) return null;
  const p = X.fromSave(puz, g); if (!p) return null;
  return puz.words.map((_, wi) => (p.solved.has(wi) ? (p.help.has(wi) ? 1 : 2) : 0));
}
export function openTown() {
  app.view = 'town'; setPlayUI(false);
  $('townSum').textContent = litCount(SAVE) + ' of ' + QUARTERS.length * NB + ' neighbourhoods lit · ' + goldTotal(SAVE) + ' of ' + streetTotal(SAVE) + ' streets gold' + (SAVE.shifts ? ' · ' + SAVE.shifts + ' night shift' + (SAVE.shifts === 1 ? '' : 's') : '');
  const list = $('quarters'); list.innerHTML = '';
  QUARTERS.forEach((q, qi) => {
    const open = quarterOpen(SAVE, qi), row = document.createElement('div'); row.className = 'quarter' + (open ? '' : ' closed');
    const head = document.createElement('div'); head.className = 'qhead';
    head.innerHTML = `<b>${q.name}</b><small>${open ? doneIn(SAVE, qi) + ' of ' + NB + ' lit' : '🔒 Opens when ' + OPEN_AFTER + ' ' + QUARTERS[qi - 1].name + ' neighbourhoods are lit'}</small>`;
    row.appendChild(head);
    const plots = document.createElement('div'); plots.className = 'plots';
    for (let n = 0; n < NB; n++) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'plot';
      const can = nbOpen(SAVE, qi, n), done = SAVE.done[nbKey(qi, n)];
      b.disabled = !can;
      if (can) {
        const puz = X.neighbourhood(qi, n);
        const lit = done ? [...done.w].map(Number) : litOf(puz, SAVE.games[nbKey(qi, n)]);
        b.appendChild(miniCanvas(66, 58, (c) => drawMini(c, puz, 66, 58, lit, q.look)));
        const cap = document.createElement('small');
        // a lit neighbourhood is known by its landmark
        cap.textContent = done ? puz.mys.ans[0] + puz.mys.ans.slice(1).toLowerCase() : SAVE.games[nbKey(qi, n)] ? 'in progress' : 'unlit';
        if (done && done.lm === 3) b.classList.add('early');
        if (done && done.g === done.t) b.classList.add('gold');
        b.appendChild(cap);
        b.setAttribute('aria-label', q.name + ' neighbourhood ' + (n + 1) + (done ? ', lit, ' + done.g + ' of ' + done.t + ' streets gold, landmark ' + puz.mys.ans : ', not lit yet'));
        b.addEventListener('click', () => { A.initAudio(); A.sfx.ui(); playNb(qi, n); });
      } else {
        b.innerHTML = '<span class="lock">🔒</span><small>' + (open ? 'after no. ' + n : 'closed') + '</small>';
        b.setAttribute('aria-label', q.name + ' neighbourhood ' + (n + 1) + ', not open yet');
      }
      plots.appendChild(b);
    }
    row.appendChild(plots); list.appendChild(row);
  });
  showScreen('town');
}
$('townDone').addEventListener('click', () => { A.sfx.ui(); if (app.from === 'result' || app.from === 'menu') { app.from = ''; openTitle(); } else openTitle(); });

// ---------- How to play ----------
export function openHow(back) { app.howBack = back || 'title'; showScreen('howto'); }
$('howDone').addEventListener('click', () => { A.sfx.ui(); if (app.howBack === 'menu') showScreen('menu'); else openTitle(); });

// ---------- the result ----------
export function openResult() {
  const p = S.p, puz = S.puz, g = X.goldCount(p), t = puz.words.length, lm = X.landmarkGrade(p);
  const w = puz.words.map((_, wi) => (p.help.has(wi) ? '1' : '2')).join('');
  let rec = null;
  if (puz.kind === 'nb') rec = recordNb(SAVE, puz.qi, puz.n, g, t, w, lm, S.sec);
  else recordShift(SAVE, g, t);
  SAVE.crossings += p.crossings;
  persist();
  app.view = 'result'; setPlayUI(false);
  $('resTag').textContent = puzName(puz) + ' · ' + puzSub(puz);
  $('resTitle').textContent = g === t ? 'Every street gold!' : 'All lit!';
  $('resTime').textContent = fmtT(S.sec);
  const lamps = $('resLamps'); lamps.innerHTML = '';
  puz.words.forEach((W, wi) => { const s = document.createElement('span'); s.className = 'lamp' + (p.help.has(wi) ? ' helped' : ''); s.style.animationDelay = (0.25 + wi * 0.07) + 's'; s.title = W.ans; lamps.appendChild(s); });
  $('resGold').textContent = g + ' of ' + t + ' streets gold' + (g < t ? ' (white ones had help)' : '') + (p.crossings ? ' · ' + p.crossings + ' crossing' + (p.crossings > 1 ? 's' : '') : '');
  $('resLm').innerHTML = '🏛 <b>' + puz.mys.ans + '</b> · ' + ['', 'named with the lantern', 'named', 'named early: early bird!'][lm];
  $('resLm').classList.toggle('early', lm === 3);
  const nx = nextNb(SAVE);
  let note = '';
  if (rec && rec.opened > 0) note = 'The ' + QUARTERS[rec.opened].name + ' is open!';
  else if (rec && rec.first && puz.n === NB - 1 && puz.qi === 0) note = 'The Harbour is lit. Night shifts are open!';
  else if (rec && rec.first && doneIn(SAVE, puz.qi) === NB) note = 'The whole ' + QUARTERS[puz.qi].name + ' is lit!';
  else if (rec && rec.best) note = 'A better lighting than last time!';
  $('resNote').textContent = note; $('resNote').classList.toggle('new', !!note);
  $('resNext').textContent = puz.kind === 'shift' ? 'Another shift' : nx ? 'Next: ' + QUARTERS[nx.qi].name + ' ' + (nx.n + 1) : shiftOpen(SAVE) ? 'Night shift' : 'Town map';
  showScreen('result');
  if (rec && rec.first) setTimeout(() => A.sfx.plot(), 600);
}
$('resNext').addEventListener('click', () => {
  A.sfx.ui();
  if (S.puz.kind === 'shift') { playShift(shiftQ); return; }
  const nx = nextNb(SAVE);
  if (nx) playNb(nx.qi, nx.n); else if (shiftOpen(SAVE)) playShift(); else { menuMusic(); openTown(); }
});
$('resTown').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openTown(); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openTitle(); });

// ---------- menu and settings ----------
export function openMenu() {
  if (app.screen !== 'play' || !S.p || S.won) return;
  $('menuInfo').textContent = puzName(S.puz) + ' · ' + puzSub(S.puz) + ' · ' + S.p.solved.size + ' of ' + S.puz.words.length + ' streets lit · ' + fmtT(S.sec);
  showScreen('menu');
}
$('menuBtn').addEventListener('click', () => { A.initAudio(); A.sfx.ui(); openMenu(); });
$('menuResume').addEventListener('click', () => { A.sfx.ui(); showScreen(null); });
$('menuHow').addEventListener('click', () => { A.sfx.ui(); openHow('menu'); });
$('menuSettings').addEventListener('click', () => { A.sfx.ui(); openSettings('menu'); });
$('menuTown').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openTown(); });
$('menuHome').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openTitle(); });

let settingsBack = 'title';
export function openSettings(back) {
  settingsBack = back || 'title';
  const box = document.querySelector('#settings .sliders');
  box.innerHTML = `
    <label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sounds</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sCalm">Calm effects</label><input id="sCalm" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>
    <label for="sEasy">Easy streets</label><input id="sEasy" type="checkbox" ${SAVE.easy ? 'checked' : ''}>`;
  const upd = () => {
    SAVE.music = +$('sMusic').value; SAVE.sfx = +$('sSfx').value; SAVE.reduced = $('sCalm').checked; SAVE.easy = $('sEasy').checked;
    V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist();
  };
  box.querySelectorAll('input').forEach((i) => i.addEventListener('input', upd));
  showScreen('settings');
}
$('settingsDone').addEventListener('click', () => { A.sfx.ui(); if (settingsBack === 'menu') showScreen('menu'); else openTitle(); });

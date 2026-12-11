// The DOM screens: the title (continue, the five grades), How to play, the
// result card (with the bells this grid rang), the tower (every bell, its
// tier and a worked example of its technique), the menu and settings. Also
// starts grids and keeps the totals.
import { app, SAVE, persist, isOpen } from './save.js';
import * as L from './logic.js';
import * as A from './audio.js';
import { BANK } from './bank.js';
import { TECH, GRADES, TIER_NAMES, OPEN_AFTER, tierOf, METAL, DIGIT_COL, INK, PAPER, GIVEN_BG, HINTS } from './data.js';
import { S, begin, hooks, undo, erase, toggleNotes, fillNotes, hint, musicLevel, paintBell, stepText, seen } from './board.js';
import { V, OUT, hexA } from './gfx.js';

const $ = (id) => document.getElementById(id);
const fmtT = (sec) => { sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };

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
  $('bar').style.display = on ? 'flex' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { hideHint(); $('toast').classList.remove('show'); }
}
// portrait fullscreen; must run inside the click, before anything async
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

let hintTimer = 0, toastTimer = 0;
export function showHint(text) {
  if (app.screen !== 'play' || S.won) return;
  const el = $('hint'); el.textContent = text; el.classList.add('show'); $('toast').classList.remove('show');
  clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, Math.max(4200, text.length * 70));
}
export function hideHint() { $('hint').classList.remove('show'); }
export function toast(node, ms) { hideHint(); const el = $('toast'); el.replaceChildren(node); el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms || 3200); }
hooks.hint = showHint;
hooks.hideHint = hideHint;
hooks.say = (t) => { $('sr').textContent = t; };

// a bell drawn into its own small canvas
export function bellCanvas(t, tier, size) {
  const cv = document.createElement('canvas'), dpr = Math.min(3, window.devicePixelRatio || 1), w = size, h = size * 1.15;
  cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const c = cv.getContext('2d'); c.scale(dpr, dpr); c.translate(w / 2, h * 0.48);
  paintBell(c, size * 0.42, tier, 0, tier ? null : INK);
  return cv;
}
function bellToast(t, title, line) {
  const wrap = document.createElement('div'); wrap.className = 'bellToast';
  wrap.appendChild(bellCanvas(t, tierOf(t, SAVE.uses[t]), 36));
  const d = document.createElement('div'); d.innerHTML = `<b>${title}</b><small>${line}</small>`;
  wrap.appendChild(d); toast(wrap, 3800);
}
hooks.cast = (t) => { bellToast(t, `${TECH[t].name} bell cast!`, 'Your logic needed it. See the tower.'); hooks.say(`The ${TECH[t].name} bell is cast.`); persist(); };
hooks.tier = (t, tier) => { bellToast(t, `${TECH[t].name}: ${TIER_NAMES[tier]}`, `Tuned by ${SAVE.uses[t]} uses.`); hooks.say(`The ${TECH[t].name} bell is now ${TIER_NAMES[tier]}.`); persist(); };
hooks.changed = () => {
  const on = !!S.P && !S.won;
  $('undoBtn').disabled = !on || !S.P.undo.length;
  $('eraseBtn').disabled = !on || S.sel < 0 || S.P.fixed[S.sel] || (!S.P.board[S.sel] && !S.P.notes[S.sel]);
  $('hintBtn').disabled = !on;
  $('notesBtn').disabled = !on;
  $('notesBtn').classList.toggle('on', S.notes); $('notesBtn').setAttribute('aria-pressed', S.notes ? 'true' : 'false');
  $('hintBtn').classList.toggle('lit', !!S.hint);
};

// ---------- title ----------
const castCount = () => SAVE.uses.filter((u, t) => t && u > 0).length;
export function openTitle() {
  setPlayUI(false); app.view = 'title'; showScreen('title'); if (A.AC) menuMusic();
  const g = SAVE.game;
  $('contBtn').hidden = !g;
  if (g) $('contBtn').querySelector('small').textContent = `Grade ${GRADES[g.grade].numeral} · ${GRADES[g.grade].name} · ${fmtT(g.sec)}`;
  const box = $('grades'); box.replaceChildren();
  for (let k = 1; k <= 5; k++) {
    const G = GRADES[k], open = isOpen(SAVE, k, OPEN_AFTER), b = document.createElement('button');
    b.type = 'button'; b.className = 'grade' + (k === SAVE.grade && open ? ' pick' : ''); b.disabled = !open; b.setAttribute('role', 'listitem');
    const info = !open ? `Solve ${OPEN_AFTER - SAVE.solved[k - 1]} more of Grade ${GRADES[k - 1].numeral} to open`
      : SAVE.solved[k] ? `${SAVE.solved[k]} solved${SAVE.best[k] ? ' · best ' + fmtT(SAVE.best[k]) : ''}` : G.blurb;
    b.innerHTML = `<span class="num" style="background:${G.accent}">${G.numeral}</span><span class="txt">${G.name} <small>${G.hour} · ${info}</small></span>`;
    b.addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); SAVE.grade = k; persist(); wipe(() => newGrid(k)); });
    box.appendChild(b);
  }
  const n = castCount();
  $('towerBtn').querySelector('small').textContent = SAVE.fresh.length ? `${SAVE.fresh.length} new` : `${n} of 9 cast`;
  $('towerBtn').classList.toggle('fresh', SAVE.fresh.length > 0);
}
$('contBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); wipe(() => resume()); });
$('towerBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); wipe(() => openTower('title')); });
$('howBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openHowto('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openSettings('title'); });

// ---------- starting grids ----------
function startPlay() {
  showScreen(null); setPlayUI(true); app.view = 'play';
  $('playPing').click(); // counts a play (data-kb-play)
  A.initAudio(); A.startSong(GRADES[S.P.grade].song, 'game', musicLevel);
  if (!SAVE.howto) { SAVE.howto = true; persist(); setTimeout(() => showHint(HINTS.first), 1200); }
}
export function newGrid(grade, idx, tf) {
  grade = grade || SAVE.grade;
  const n = BANK[grade].length;
  if (idx === undefined) {
    // walk the bank in a shuffled order of its own, one lap after another
    const k = SAVE.next[grade]++, lap = Math.floor(k / n);
    const order = L.shuffle([...Array(n)].map((_, i) => i), L.rng(grade * 7919 + lap * 104729 + 17));
    idx = order[k % n];
  }
  if (tf === undefined) tf = Math.floor(Math.random() * 4294967296);
  SAVE.played++;
  begin({ grade, idx, tf });
  SAVE.game = null; persist();
  startPlay();
}
export function resume() {
  const g = SAVE.game; if (!g) { newGrid(); return; }
  begin({ grade: g.grade, idx: g.idx, tf: g.tf }, g);
  startPlay();
}
$('undoBtn').addEventListener('click', () => { A.initAudio(); undo(); });
$('eraseBtn').addEventListener('click', () => { A.initAudio(); erase(); });
$('hintBtn').addEventListener('click', () => { A.initAudio(); hint(); });
// Notes: tap to switch pencil marks on and off; hold to pencil in every candidate
let notesHold = 0, notesHeld = false;
$('notesBtn').addEventListener('pointerdown', () => { notesHeld = false; clearTimeout(notesHold); notesHold = setTimeout(() => { notesHeld = true; A.initAudio(); fillNotes(); }, 550); });
['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => $('notesBtn').addEventListener(ev, () => clearTimeout(notesHold)));
$('notesBtn').addEventListener('click', () => { if (notesHeld) { notesHeld = false; return; } A.initAudio(); toggleNotes(); });

// ---------- a solve ----------
let last = null;
hooks.solved = () => {
  const P0 = S.P, g = P0.grade, before = isOpen(SAVE, g + 1, OPEN_AFTER);
  SAVE.solved[g]++;
  const clean = !P0.mistakes && !P0.hints;
  SAVE.clean = clean ? SAVE.clean + 1 : 0; SAVE.bestClean = Math.max(SAVE.bestClean, SAVE.clean);
  const newBest = !SAVE.best[g] || P0.sec < SAVE.best[g];
  if (newBest) SAVE.best[g] = Math.max(1, Math.round(P0.sec));
  const opened = g < 5 && !before && isOpen(SAVE, g + 1, OPEN_AFTER) ? g + 1 : 0;
  persist();
  last = { grade: g, sec: P0.sec, mistakes: P0.mistakes, hints: P0.hints, credits: P0.credits.slice(), hunches: P0.hunches, clean, newBest, opened, fresh: SAVE.fresh.slice() };
  // the tools go; the shared chrome stays hidden until the card, so nothing covers the peal
  $('topBtns').style.display = 'none'; $('bar').style.display = 'none'; hideHint();
  A.fadeSong(2.5);
  setTimeout(() => { if (S.won && app.view === 'play') openResult(); }, 4600);
};
export function openResult() {
  if (!last) return;
  const r = last, G = GRADES[r.grade]; setPlayUI(false); app.view = 'result'; showScreen('result'); menuMusic();
  $('resTag').textContent = `Grade ${G.numeral} · ${G.name} · ${G.hour}`;
  $('resTitle').textContent = r.clean ? 'A clean peal!' : 'Rung!';
  const rb = $('resBest'); rb.className = 'resbest' + (r.newBest ? ' new' : '');
  rb.textContent = r.newBest ? `New best: ${fmtT(r.sec)}` : `Best ${fmtT(SAVE.best[r.grade])}`;
  $('resStats').innerHTML = [['Time', fmtT(r.sec)], ['Clashes', r.mistakes], ['Hints', r.hints], ['Clean run', SAVE.clean]].map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
  const box = $('resBells'); box.replaceChildren();
  let any = false;
  for (let t = 9; t >= 1; t--) {
    if (!r.credits[t]) continue; any = true;
    const d = document.createElement('div'); d.className = 'rb' + (r.fresh.includes(t) ? ' new' : '');
    d.appendChild(bellCanvas(t, tierOf(t, SAVE.uses[t]), 30));
    const tx = document.createElement('div'); tx.innerHTML = `<b>${TECH[t].short}</b>×${r.credits[t]}`; d.appendChild(tx);
    box.appendChild(d);
  }
  if (!any) { const d = document.createElement('div'); d.className = 'rb none'; d.textContent = 'No bells this time: hinted digits ring none.'; box.appendChild(d); }
  const notes = [];
  if (r.opened) notes.push(`Grade ${GRADES[r.opened].numeral}, ${GRADES[r.opened].name}, is open.`);
  if (r.clean) notes.push('No clashes and no hints: a clean peal.');
  const cast = castCount(); notes.push(`${cast} of 9 bells cast.`);
  $('resNote').textContent = notes.join(' ');
  if (r.opened) A.sfx.open();
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.sfx.ui(); wipe(() => newGrid(last ? last.grade : SAVE.grade)); });
$('resTower').addEventListener('click', () => { A.sfx.ui(); wipe(() => openTower('result')); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); wipe(() => openTitle()); });

// ---------- the tower ----------
let towerBack = 'title', towerSel = 0;
export function openTower(from) {
  towerBack = from || 'title'; setPlayUI(false); app.view = 'tower'; showScreen('tower');
  towerSel = SAVE.fresh[0] || 0;
  SAVE.fresh = []; persist();
  $('towerSum').textContent = `${castCount()} of 9 cast`;
  drawTowerGrid();
}
function drawTowerGrid() {
  const grid = $('towerGrid'); grid.replaceChildren();
  for (let t = 1; t <= 9; t++) {
    const u = SAVE.uses[t], tier = tierOf(t, u), next = TECH[t].tiers[tier];
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tb' + (t === towerSel ? ' sel' : '');
    b.appendChild(bellCanvas(t, tier, 40));
    const prev = tier ? TECH[t].tiers[tier - 1] : 0, pct = next ? Math.round(((u - prev) / (next - prev)) * 100) : 100;
    b.insertAdjacentHTML('beforeend', `${TECH[t].name}<small>${TIER_NAMES[tier]} · ${u}${next ? ' / ' + next : ''}</small><span class="meter"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></span>`);
    b.addEventListener('click', () => { A.sfx.ui(); A.initAudio(); A.sfx.tower(t); towerSel = t; drawTowerGrid(); });
    grid.appendChild(b);
  }
  drawTowerPick();
}
function drawTowerPick() {
  const box = $('towerPick'); box.replaceChildren();
  const t = towerSel; if (!t) return;
  const u = SAVE.uses[t], tier = tierOf(t, u), G = GRADES[TECH[t].grade];
  const head = document.createElement('div'); head.className = 'head';
  head.appendChild(bellCanvas(t, tier, 52));
  const tx = document.createElement('div');
  tx.innerHTML = `<b>${TECH[t].name}</b><span>${TIER_NAMES[tier]}${tier ? `, rung ${u} times` : ': not cast yet'} · first needed in Grade ${G.numeral}</span>`;
  head.appendChild(tx); box.appendChild(head);
  const p = document.createElement('p'); p.textContent = TECH[t].what; box.appendChild(p);
  const ex = exampleFor(t);
  if (ex) {
    box.appendChild(demoCanvas(ex, Math.min(234, Math.round(window.innerWidth * 0.6))));
    const cap = document.createElement('p'); cap.className = 'demoTxt'; cap.textContent = 'From a real grid: ' + stepText(ex.step); box.appendChild(cap);
  }
}
const examples = {};
// a real step of technique t, found by solving bank grids of its grade
export function exampleFor(t) {
  if (examples[t] !== undefined) return examples[t];
  const list = BANK[TECH[t].grade];
  for (const p of list) {
    const s = L.state(L.parse(p.replace(/0/g, '.')));
    for (let n = 0; n < 200; n++) {
      const st = L.nextStep(s); if (!st) break;
      if (st.tech === t) return (examples[t] = { g: Array.from(s.g), c: Array.from(s.c), step: st });
      L.apply(s, st);
    }
  }
  return (examples[t] = null);
}
function demoCanvas(ex, size) {
  const cv = document.createElement('canvas'), dpr = Math.min(3, window.devicePixelRatio || 1), cs = size / 9;
  cv.className = 'demo'; cv.width = size * dpr; cv.height = size * dpr; cv.style.width = size + 'px'; cv.style.height = size + 'px';
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const st = ex.step, houses = new Set(), cells = new Set(st.cells || []), elim = new Map();
  for (const h of st.houses || (st.house !== undefined ? [st.house] : [])) for (const i of L.HOUSES[h]) houses.add(i);
  if (st.place && st.house !== undefined) for (const i of L.HOUSES[st.house]) houses.add(i);
  for (const [i, d] of st.elim || []) elim.set(i, (elim.get(i) || 0) | (1 << d));
  const acc = GRADES[TECH[st.tech].grade].accent;
  for (let i = 0; i < 81; i++) {
    const x = L.col(i) * cs, y = L.row(i) * cs;
    c.fillStyle = ex.g[i] ? GIVEN_BG : PAPER; c.fillRect(x, y, cs, cs);
    if (houses.has(i)) { c.fillStyle = hexA(acc, 0.18); c.fillRect(x, y, cs, cs); }
    if (cells.has(i)) { c.strokeStyle = acc; c.lineWidth = 2.5; c.strokeRect(x + 1.5, y + 1.5, cs - 3, cs - 3); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (ex.g[i]) { c.font = `900 ${cs * 0.6}px system-ui, sans-serif`; c.fillStyle = INK; c.fillText(ex.g[i], x + cs / 2, y + cs / 2 + 1); }
    else if (st.place && st.place[0] === i) { c.font = `900 ${cs * 0.6}px system-ui, sans-serif`; c.fillStyle = DIGIT_COL[st.place[1]]; c.fillText(st.place[1], x + cs / 2, y + cs / 2 + 1); }
    else if (cells.has(i) || elim.has(i)) {
      // the candidates that matter, small
      c.font = `800 ${cs * 0.27}px system-ui, sans-serif`;
      for (let d = 1; d <= 9; d++) {
        if (!(ex.c[i] & (1 << d))) continue;
        const nx = x + ((d - 1) % 3) * (cs / 3) + cs / 6, ny = y + Math.floor((d - 1) / 3) * (cs / 3) + cs / 6 + 0.5;
        const gone = (elim.get(i) || 0) & (1 << d);
        c.fillStyle = gone ? '#d42020' : st.digits.includes(d) ? INK : hexA(INK, 0.45); c.fillText(d, nx, ny);
        if (gone) { c.strokeStyle = '#d42020'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(nx - cs * 0.12, ny + cs * 0.1); c.lineTo(nx + cs * 0.12, ny - cs * 0.1); c.stroke(); }
      }
    }
  }
  c.strokeStyle = hexA(INK, 0.25); c.lineWidth = 0.8; c.beginPath();
  for (let k = 1; k < 9; k++) if (k % 3) { c.moveTo(k * cs, 0); c.lineTo(k * cs, size); c.moveTo(0, k * cs); c.lineTo(size, k * cs); }
  c.stroke(); c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath();
  for (let k = 0; k <= 9; k += 3) { c.moveTo(k * cs, 0); c.lineTo(k * cs, size); c.moveTo(0, k * cs); c.lineTo(size, k * cs); }
  c.stroke();
  return cv;
}
$('towerDone').addEventListener('click', () => {
  A.sfx.ui();
  if (towerBack === 'menu' && S.P && !S.won) { wipe(() => { showScreen(null); setPlayUI(true); app.view = 'play'; }); }
  else if (towerBack === 'result') wipe(() => openResult());
  else wipe(() => openTitle());
});

// ---------- how to play, settings, menu ----------
let howBack = 'title';
function openHowto(from) { howBack = from; showScreen('howto'); }
$('howDone').addEventListener('click', () => { A.sfx.ui(); if (howBack === 'menu') showScreen('menu'); else openTitle(); });
let setBack = 'title';
function openSettings(from) {
  setBack = from; showScreen('settings');
  const box = document.querySelector('#settings .sliders');
  box.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sCalm">Calm effects</label><input id="sCalm" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>
    <label for="sColour">Colour the digits</label><input id="sColour" type="checkbox" ${SAVE.colour ? 'checked' : ''}>
    <label for="sClear">Clear notes as I place</label><input id="sClear" type="checkbox" ${SAVE.autoClear ? 'checked' : ''}>
    <label for="sWrong">Mark wrong digits</label><input id="sWrong" type="checkbox" ${SAVE.flagWrong ? 'checked' : ''}>`;
  $('sMusic').addEventListener('input', (e) => { SAVE.music = +e.target.value; A.setVolumes(SAVE.music, SAVE.sfx); persist(); });
  $('sSfx').addEventListener('input', (e) => { SAVE.sfx = +e.target.value; A.setVolumes(SAVE.music, SAVE.sfx); A.sfx.digit(5); persist(); });
  $('sCalm').addEventListener('change', (e) => { SAVE.reduced = e.target.checked; V.reduced = SAVE.reduced || V.prefReduced; persist(); });
  $('sColour').addEventListener('change', (e) => { SAVE.colour = e.target.checked; persist(); });
  $('sClear').addEventListener('change', (e) => { SAVE.autoClear = e.target.checked; persist(); });
  $('sWrong').addEventListener('change', (e) => { SAVE.flagWrong = e.target.checked; persist(); });
}
$('settingsDone').addEventListener('click', () => { A.sfx.ui(); if (setBack === 'menu') showScreen('menu'); else openTitle(); });
export function openMenu() {
  if (app.screen !== 'play' || !S.P || S.won) return;
  showScreen('menu'); hideHint();
  const G = GRADES[S.P.grade];
  $('menuInfo').textContent = `Grade ${G.numeral} · ${G.name} · ${fmtT(S.P.sec)} · ${S.P.hints} hints`;
}
$('menuBtn').addEventListener('click', () => { A.sfx.ui(); openMenu(); });
$('menuResume').addEventListener('click', () => { A.sfx.ui(); showScreen(null); });
$('menuFill').addEventListener('click', () => { A.sfx.ui(); showScreen(null); fillNotes(); });
$('menuRestart').addEventListener('click', () => {
  A.sfx.ui(); showScreen(null);
  const { grade, idx, tf } = S.P; begin({ grade, idx, tf }); SAVE.game = null; persist();
});
$('menuTower').addEventListener('click', () => { A.sfx.ui(); wipe(() => openTower('menu')); });
$('menuHow').addEventListener('click', () => { A.sfx.ui(); openHowto('menu'); });
$('menuSettings').addEventListener('click', () => { A.sfx.ui(); openSettings('menu'); });
$('menuHome').addEventListener('click', () => { A.sfx.ui(); wipe(() => openTitle()); });
export { fmtT, seen };

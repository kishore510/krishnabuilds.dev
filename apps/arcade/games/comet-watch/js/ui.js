// The DOM screens: the title, Free watch, How to play, the result card, the
// moon log (this moon's nights and your streak), the catalogue of great
// comets, the menu and settings. Also starts skies and records the end.
import { app, SAVE, persist, watched, streak, longestStreak, cleanNights, nightCount, recordNight, recordLoss, recordFree, addComet } from './save.js';
import * as A from './audio.js';
import * as L from './logic.js';
import { FIELDS, FREE, dayNumber, dayLabel, fieldFor, nightSeed, phaseName, moonAge, lunationNights, cometOf } from './sky.js';
import { HINTS, fmtT } from './data.js';
import { S, begin, hooks, hint, setMode, musicLevel, drawMoon, drawComet } from './board.js';
import { V } from './gfx.js';

const $ = (id) => document.getElementById(id);
export const today = () => dayNumber(new Date());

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
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu' || A.songId() !== 'title') A.startSong('title', 'menu'); }
// a small canvas with something drawn on it at the screen's pixel ratio
function miniCanvas(w, h, fn) {
  const cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const prev = V.ctx; V.ctx = c; fn(c); V.ctx = prev;
  return cv;
}
function cometCanvas(seed, w, h) {
  return miniCanvas(w, h, (c) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#120e3a'); g.addColorStop(1, '#2e2470');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(((seed >>> (i % 16)) * 13 + i * 37) % w, (i * 29 + (seed % 17) * 3) % h, 1, 1); }
    const k = cometOf(seed);
    drawComet(c, w * 0.68, h * 0.66, h * 0.62, { hue: k.hue, tail: k.tail, twin: k.twin, core: '#f2fdff' });
  });
}

let hintTimer = 0, toastTimer = 0;
// low: show it above the tool bar, clear of a hinted cloud near the top
export function showHint(text, ms, low) {
  if (app.screen !== 'play' || S.won || S.lost) return;
  const el = $('hint'); el.textContent = text; el.classList.add('show'); el.classList.toggle('low', !!low); $('toast').classList.remove('show');
  clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, ms || Math.max(4500, text.length * 75));
}
export function hideHint() { $('hint').classList.remove('show'); }
export function toast(text, ms) { hideHint(); const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms || 3000); }
hooks.hint = (t, low) => showHint(t, 9000, low);
hooks.say = (t) => { $('sr').textContent = t; };
// a teaching line, once each
hooks.teach = (k) => { if (SAVE.hintsSeen[k] || !HINTS[k]) return; SAVE.hintsSeen[k] = true; persist(); setTimeout(() => showHint(HINTS[k]), 500); };
let hadHint = false;
hooks.changed = () => {
  const on = !!S.G && !S.won && !S.lost;
  $('sweepBtn').classList.toggle('on', SAVE.mode === 1); $('markBtn').classList.toggle('on', SAVE.mode === 2);
  $('sweepBtn').setAttribute('aria-pressed', SAVE.mode === 1 ? 'true' : 'false'); $('markBtn').setAttribute('aria-pressed', SAVE.mode === 2 ? 'true' : 'false');
  $('hintBtn').disabled = !on;
  $('hintBtn').classList.toggle('lit', !!S.hint);
  $('hintBtn').lastChild.textContent = S.hint ? 'Do it' : 'Hint';
  if ((hadHint && !S.hint) || !on) hideHint();
  hadHint = !!S.hint;
};
$('sweepBtn').addEventListener('click', () => { A.initAudio(); setMode(1); });
$('markBtn').addEventListener('click', () => { A.initAudio(); setMode(2); });
$('hintBtn').addEventListener('click', () => { A.initAudio(); hint(); });

// what the HUD says about the sky in play
export function hudInfo() {
  const G = S.G; if (!G) return { title: '', sub: '' };
  const f = FIELDS[G.field];
  return G.kind === 'night' ? { title: 'Tonight', sub: phaseName(G.day) } : { title: 'Free watch', sub: f.name };
}

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); app.view = 'title'; showScreen('title'); if (A.AC) menuMusic();
  const d = today(), f = fieldFor(d), g = SAVE.game, b = $('contBtn'), fb = $('freeBtn');
  if (g) {
    b.firstChild.textContent = 'Continue';
    b.querySelector('small').textContent = `${g.kind === 'night' ? (g.day === d ? 'Tonight' : `The night of ${dayLabel(g.day)}`) : `Free watch · ${FIELDS[g.field].name}`} · ${fmtT(g.sec)}`;
  } else if (!watched(SAVE, d)) {
    b.firstChild.textContent = "Tonight's sky";
    b.querySelector('small').textContent = `${phaseName(d)} · ${f.comets} comets`;
  } else {
    const r = SAVE.nights[d];
    b.firstChild.textContent = 'Free watch';
    b.querySelector('small').textContent = `Tonight watched in ${fmtT(r.sec)}${r.clean ? ' · clean' : ''}. Back tomorrow night.`;
  }
  fb.style.display = !g && watched(SAVE, d) ? 'none' : '';
  const st = streak(SAVE, d);
  $('logBtn').querySelector('small').textContent = st ? `${st} night${st > 1 ? 's' : ''} in a row` : `${nightCount(SAVE)} watched`;
  $('catBtn').querySelector('small').textContent = `${SAVE.cat.length} comet${SAVE.cat.length === 1 ? '' : 's'}`;
}
$('contBtn').addEventListener('click', () => {
  goFullscreen(); A.initAudio(); A.sfx.ui();
  if (SAVE.game) { wipe(resume); return; }
  const d = today();
  if (!watched(SAVE, d)) { wipe(() => playNight(d)); return; }
  openFree();
});
$('freeBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openFree(); });
$('logBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); wipe(() => openLog()); });
$('catBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); wipe(() => openCatalogue()); });
$('howBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openHowto('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openSettings('title'); });

// ---------- free watch ----------
export function openFree() {
  setPlayUI(false); app.view = 'free'; showScreen('free'); menuMusic();
  const box = $('fields'); box.innerHTML = '';
  for (const id of FREE) {
    const f = FIELDS[id], r = SAVE.free[id];
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip field';
    b.innerHTML = `<b>${f.name}</b><small>${f.cols} x ${f.rows} · ${f.comets} comets</small><small>${r ? `Best ${fmtT(r.best)} · ${r.clears} cleared${r.clean ? ` · ${r.clean} clean` : ''}` : 'Not yet cleared'}</small>`;
    b.addEventListener('click', () => { goFullscreen(); A.sfx.ui(); wipe(() => playFree(id)); });
    box.appendChild(b);
  }
  const d = today();
  $('freeNote').textContent = SAVE.game ? 'Starting a new sky drops the one in progress.' : watched(SAVE, d) ? "Tonight's sky is watched. Free skies are new every time and don't count for the moon log." : "Free skies don't count for the moon log: tonight's sky does.";
}
$('freeDone').addEventListener('click', () => { A.sfx.ui(); openTitle(); });

// ---------- starting skies ----------
function startPlay() {
  showScreen(null); setPlayUI(true); app.view = 'play';
  $('playPing').click(); // counts a play (data-kb-play)
  A.initAudio(); A.startSong(FIELDS[S.G.field].song, 'game', musicLevel);
  S.age = moonAge(S.G.kind === 'night' ? S.G.day : today());
  hooks.changed();
  if (!SAVE.howto) { SAVE.howto = true; persist(); setTimeout(() => showHint(HINTS.first), 900); }
  else if (SAVE.played >= 3 && !SAVE.hintsSeen.hint) hooks.teach('hint');
}
export function playNight(day) {
  SAVE.played++;
  begin(L.newGame(fieldFor(day), nightSeed(day), { kind: 'night', day }));
  SAVE.game = L.toSave(S.G); persist();
  startPlay();
}
export function playFree(field, seed) {
  SAVE.played++;
  seed = seed === undefined ? (Math.random() * 4294967296) >>> 0 : seed;
  begin(L.newGame(FIELDS[field], seed, { kind: 'free', day: 0 }));
  SAVE.game = L.toSave(S.G); persist();
  startPlay();
}
export function resume() {
  const g = SAVE.game; if (!g) { openTitle(); return; }
  const G = L.fromSave(g, FIELDS[g.field]);
  if (!G) { SAVE.game = null; persist(); openTitle(); return; }
  G.kind = g.kind; G.day = g.day;
  begin(G);
  startPlay();
}

// ---------- the end ----------
let last = null;
hooks.solved = () => {
  const G = S.G, sec = Math.max(1, Math.round(G.sec));
  last = { kind: G.kind, day: G.day, field: G.field, seed: G.seed, sec, cracks: G.cracks, hints: G.hints, won: true };
  if (G.kind === 'night') Object.assign(last, recordNight(SAVE, G.day, sec, G.cracks, G.hints, G.field), { onDay: G.day === today() });
  else Object.assign(last, recordFree(SAVE, G.field, sec, G.cracks, G.hints));
  last.newComet = addComet(SAVE, G.seed, G.kind === 'night' ? G.day : 0, G.field);
  SAVE.game = null; persist();
  openResult();
};
hooks.lost = () => {
  const G = S.G;
  last = { kind: G.kind, day: G.day, field: G.field, seed: G.seed, sec: Math.round(G.sec), won: false };
  if (G.kind === 'night') recordLoss(SAVE, G.day);
  SAVE.game = null; persist();
  openResult();
};
export function openResult() {
  const r = last; if (!r) return;
  setPlayUI(false); app.view = 'result'; showScreen('result');
  const f = FIELDS[r.field];
  $('resTag').textContent = r.kind === 'night' ? `${dayLabel(r.day)} · ${phaseName(r.day)}` : `Free watch · ${f.name}`;
  $('resTitle').textContent = r.won ? 'Clear skies!' : 'Clouded over';
  $('resTime').textContent = fmtT(r.sec);
  $('result').classList.toggle('lost', !r.won);
  const badge = $('resClean'), comet = $('resComet');
  comet.innerHTML = '';
  if (r.won) {
    badge.style.display = '';
    badge.classList.toggle('on', !!r.clean);
    const bits = [];
    if (r.cracks) bits.push(`${r.cracks} crack${r.cracks > 1 ? 's' : ''}`);
    if (r.hints) bits.push(`${r.hints} hint${r.hints > 1 ? 's' : ''}`);
    if (r.kind === 'night' && SAVE.tries[r.day] && !r.cracks && !r.hints) bits.push('not the first try');
    $('resCleanTxt').textContent = r.clean ? 'A clean watch: no cracks, no hints' : bits.join(' · ');
    let line = '';
    if (r.kind === 'night') line = r.first ? (r.streak > 1 ? `${r.streak} nights in a row${r.newBest ? ': your longest yet!' : ''}` : 'The first night of a streak. Come back tomorrow night.') : '';
    else line = r.first ? '' : r.best ? 'New best time!' : `Best ${fmtT(SAVE.free[r.field].best)}`;
    $('resBest').textContent = line; $('resBest').classList.toggle('new', !!((r.newBest && r.streak > 1) || (r.kind === 'free' && r.best && !r.first)));
    const k = cometOf(r.seed);
    comet.appendChild(cometCanvas(r.seed, 74, 44));
    const p = document.createElement('p'); p.innerHTML = `The great comet <b>${k.name} ${k.mark}</b> ${r.newComet ? 'joins your catalogue.' : 'is already in your catalogue.'}`;
    comet.appendChild(p);
    $('resNext').textContent = r.kind === 'night' ? 'Free watch' : 'Another sky';
    if (r.kind === 'night' && r.first) setTimeout(() => A.sfx.logged(), 400);
  } else {
    badge.style.display = 'none';
    $('resBest').classList.remove('new');
    $('resBest').textContent = r.kind === 'night' ? "Three cracks. Tonight's sky is still up there: try it again." : 'Three cracks. Try another sky.';
    $('resNext').textContent = r.kind === 'night' ? 'Try again' : 'Another sky';
  }
  $('resLog').style.display = r.kind === 'night' ? '' : 'none';
  if (A.AC) A.startSong(f.song, 'menu');
}
$('resNext').addEventListener('click', () => {
  goFullscreen(); A.sfx.ui();
  const r = last; if (!r) return;
  if (r.kind === 'night') { if (r.won) openFree(); else wipe(() => playNight(r.day)); return; }
  wipe(() => playFree(r.field));
});
$('resLog').addEventListener('click', () => { A.sfx.ui(); wipe(() => openLog()); });
$('resCat').addEventListener('click', () => { A.sfx.ui(); wipe(() => openCatalogue()); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); wipe(openTitle); });

// ---------- the moon log ----------
// This moon's nights round a ring, each drawn at its own phase: lit if you
// watched it, a gold ring if it was clean, tonight marked.
export function openLog() {
  setPlayUI(false); app.view = 'log'; showScreen('log'); menuMusic();
  const d = today(), nights = lunationNights(d);
  const done = nights.filter((n) => watched(SAVE, n)).length;
  const box = $('ring'); box.innerHTML = '';
  box.appendChild(miniCanvas(280, 280, (c) => {
    const cx = 140, cy = 140, R = 112;
    c.strokeStyle = 'rgba(42,15,44,.18)'; c.lineWidth = 2; c.setLineDash([3, 5]); c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    nights.forEach((n, k) => {
      const a = -Math.PI / 2 + (k / nights.length) * Math.PI * 2, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R, w = watched(SAVE, n), future = n > d;
      c.globalAlpha = future ? 0.3 : w ? 1 : 0.55;
      if (w && SAVE.nights[n].clean) { c.beginPath(); c.arc(x, y, 13.5, 0, Math.PI * 2); c.fillStyle = '#ffd166'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#2a0f2c'; c.stroke(); }
      drawMoon(c, x, y, 9, moonAge(n), { lw: 1.6, lit: w ? '#f6efd2' : '#a49cc2', dark: w ? '#2e2759' : '#6a6290' });
      c.globalAlpha = 1;
      if (n === d) { c.beginPath(); c.arc(x, y, 16, 0, Math.PI * 2); c.lineWidth = 2.5; c.strokeStyle = '#3a7bd5'; c.stroke(); }
    });
    drawMoon(c, cx, cy, 42, moonAge(d), { glow: 0.5 });
  }));
  const st = streak(SAVE, d);
  $('logSum').textContent = `This moon: ${done} of ${nights.length} nights watched`;
  $('logStats').innerHTML = [
    [st, 'nights in a row'], [Math.max(SAVE.bestStreak, longestStreak(SAVE)), 'longest streak'], [nightCount(SAVE), 'nights watched'], [cleanNights(SAVE), 'clean watches'],
  ].map(([v, k]) => `<div><b>${v}</b>${k}</div>`).join('');
  $('logNote').textContent = watched(SAVE, d) ? 'Tonight is watched. A new sky rises tomorrow night.' : `Tonight: ${phaseName(d).toLowerCase()}, a ${fieldFor(d).name.toLowerCase()} of ${fieldFor(d).comets} comets.`;
}
$('logDone').addEventListener('click', () => { A.sfx.ui(); wipe(openTitle); });

// ---------- the catalogue ----------
export function openCatalogue() {
  setPlayUI(false); app.view = 'cat'; showScreen('cat'); menuMusic();
  const box = $('comets'); box.innerHTML = '';
  $('catSum').textContent = SAVE.cat.length ? `${SAVE.cat.length} great comet${SAVE.cat.length > 1 ? 's' : ''} found` : 'No comets yet. Every sky you clear has a great comet: it will be named here.';
  const list = SAVE.cat.slice().reverse(), shown = list.slice(0, 60);
  for (const e of shown) {
    const k = cometOf(e.s), div = document.createElement('div'); div.className = 'comet';
    div.appendChild(cometCanvas(e.s, 64, 40));
    const t = document.createElement('div');
    t.innerHTML = `<b>${k.name} ${k.mark}</b><small>${e.d ? `The night of ${dayLabel(e.d)}` : `Free watch · ${FIELDS[e.f].name}`}</small>`;
    div.appendChild(t); box.appendChild(div);
  }
  if (list.length > shown.length) { const p = document.createElement('p'); p.className = 'small'; p.textContent = `and ${list.length - shown.length} more`; box.appendChild(p); }
}
$('catDone').addEventListener('click', () => { A.sfx.ui(); wipe(openTitle); });

// ---------- how to play, menu, settings ----------
let howFrom = 'title';
export function openHowto(from) { howFrom = from; showScreen('howto'); }
$('howDone').addEventListener('click', () => { A.sfx.ui(); if (howFrom === 'menu') openMenu(); else showScreen(howFrom); });
export function openMenu() {
  if (!S.G || S.won || S.lost) return;
  showScreen('menu'); hideHint();
  const G = S.G, f = FIELDS[G.field];
  $('menuInfo').textContent = `${G.kind === 'night' ? `Tonight · ${phaseName(G.day)}` : 'Free watch'} · ${f.name} · ${fmtT(G.sec)}`;
  $('menuRestart').style.display = G.kind === 'free' ? '' : 'none';
}
$('menuBtn').addEventListener('click', () => { A.sfx.ui(); openMenu(); });
$('menuResume').addEventListener('click', () => { A.sfx.ui(); showScreen(null); });
$('menuRestart').addEventListener('click', () => { A.sfx.ui(); const G = S.G; wipe(() => playFree(G.field)); });
$('menuHow').addEventListener('click', () => { A.sfx.ui(); openHowto('menu'); });
$('menuSettings').addEventListener('click', () => { A.sfx.ui(); openSettings('menu'); });
$('menuHome').addEventListener('click', () => { A.sfx.ui(); wipe(openTitle); });

let setFrom = 'title';
export function openSettings(from) {
  setFrom = from; showScreen('settings');
  const box = document.querySelector('#settings .sliders');
  box.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sCalm">Calm effects</label><input id="sCalm" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  $('sMusic').addEventListener('input', (e) => { SAVE.music = +e.target.value; A.setVolumes(SAVE.music, SAVE.sfx); persist(); });
  $('sSfx').addEventListener('input', (e) => { SAVE.sfx = +e.target.value; A.setVolumes(SAVE.music, SAVE.sfx); A.sfx.sweep(3); persist(); });
  $('sCalm').addEventListener('change', (e) => { SAVE.reduced = e.target.checked; V.reduced = SAVE.reduced || V.prefReduced; persist(); });
}
$('settingsDone').addEventListener('click', () => { A.sfx.ui(); if (setFrom === 'menu') openMenu(); else showScreen(setFrom); });

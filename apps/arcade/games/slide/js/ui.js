// The DOM screens: the title, How to play, the result card (focus lenses),
// the programme (five shows of four slides), the show player, the lantern
// room, the menu and settings. Also starts slides and records solves.
import { app, SAVE, persist, isOpen, nextPlate, showDone, record } from './save.js';
import * as A from './audio.js';
import * as Pz from './puzzle.js';
import { BANK } from './bank.js';
import { SHOWS, PLATES, plateById, FOCUS, FOCUS_NAMES, FOCUS_BLURB, HINTS } from './data.js';
import { S, begin, hooks, hint, setPeek, plateSource, musicLevel, fmtT } from './board.js';
import { paint, fromImage } from './art.js';
import { V } from './gfx.js';
import * as L from './logic.js';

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
  $('bar').style.display = on ? 'flex' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { hideHint(); $('toast').classList.remove('show'); }
}
// portrait fullscreen; must run inside the click, before anything async
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu' || A.songId() !== 'title') A.startSong('title', 'menu'); }

let hintTimer = 0, toastTimer = 0;
export function showHint(text) {
  if (app.screen !== 'play' || S.won) return;
  const el = $('hint'); el.textContent = text; el.classList.add('show'); $('toast').classList.remove('show');
  clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, Math.max(4200, text.length * 70));
}
export function hideHint() { $('hint').classList.remove('show'); }
export function toast(text, ms) { hideHint(); const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms || 3000); }
hooks.hint = showHint;
hooks.say = (t) => { $('sr').textContent = t; };
hooks.changed = () => {
  const on = !!S.G && !S.won;
  $('peekBtn').disabled = !on; $('hintBtn').disabled = !on;
  $('numBtn').classList.toggle('on', SAVE.numbers); $('numBtn').setAttribute('aria-pressed', SAVE.numbers ? 'true' : 'false');
  $('hintBtn').classList.toggle('lit', S.hint >= 0);
};

// a slide drawn small into its own canvas (thumbnails in the programme and the room)
export function thumb(id, size, dark) {
  const cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = cv.height = Math.round(size * dpr);
  const c = cv.getContext('2d'); paint(c, cv.width, id, 0);
  if (dark) { c.fillStyle = 'rgba(18,10,20,.82)'; c.fillRect(0, 0, cv.width, cv.width); }
  return cv;
}

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); app.view = 'title'; showScreen('title'); if (A.AC) menuMusic();
  const g = SAVE.game, nxt = nextPlate(SAVE), b = $('contBtn');
  if (g) { const p = plateById(g.art); b.firstChild.textContent = 'Continue'; b.querySelector('small').textContent = g.plate === 'room' ? `Lantern room · ${p.name} · ${g.n} x ${g.n}` : `${SHOWS[p.show].name} · ${p.name} · ${g.moves} moves`; }
  else if (nxt >= 0) { const p = PLATES[nxt]; b.firstChild.textContent = nxt === 0 ? 'Begin the show' : 'Next slide'; b.querySelector('small').textContent = `${SHOWS[p.show].name} · ${p.name} · ${p.size} x ${p.size}`; }
  else { b.firstChild.textContent = 'Sharpen a slide'; b.querySelector('small').textContent = 'Every slide projected. Bring them all to Sharp.'; }
  const done = Object.keys(SAVE.plates).length, sharp = Object.values(SAVE.plates).filter((r) => r.focus === 3).length;
  $('progBtn').querySelector('small').textContent = `${done} of 20 · ${sharp} sharp`;
  const unwatched = SHOWS.some((s, si) => showDone(SAVE, si) && !SAVE.seen[s.id]);
  $('progBtn').classList.toggle('fresh', unwatched);
  $('roomBtn').disabled = !done;
  $('roomBtn').querySelector('small').textContent = done ? 'Play any slide' : 'Opens with a slide';
}
$('contBtn').addEventListener('click', () => {
  goFullscreen(); A.initAudio(); A.sfx.ui();
  if (SAVE.game) { wipe(resume); return; }
  const nxt = nextPlate(SAVE);
  if (nxt >= 0) { wipe(() => playPlate(nxt)); return; }
  // all projected: the first slide not yet Sharp, else the first
  const i = Math.max(0, PLATES.findIndex((p) => SAVE.plates[p.id].focus < 3));
  wipe(() => playPlate(i));
});
$('progBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); wipe(() => openProg('title')); });
$('roomBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); wipe(() => openRoom()); });
$('howBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openHowto('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openSettings('title'); });

// ---------- starting slides ----------
function startPlay() {
  showScreen(null); setPlayUI(true); app.view = 'play';
  $('playPing').click(); // counts a play (data-kb-play)
  const p = plateById(S.G.art), song = p ? SHOWS[p.show].song : 'balloon';
  A.initAudio(); A.startSong(song, 'game', musicLevel);
  if (!SAVE.howto) { SAVE.howto = true; persist(); setTimeout(() => showHint(HINTS.first), 900); }
  else if (S.G.n === 4 && !SAVE.hintsSeen.sharp) { SAVE.hintsSeen.sharp = true; persist(); setTimeout(() => showHint(HINTS.sharp), 900); }
  hooks.changed();
}
// the next scramble of size n, walking that size's bank in a shuffled order
function nextIdx(n) {
  const len = BANK[n].length, k = SAVE.next[n]++, lap = Math.floor(k / len);
  const order = [...Array(len)].map((_, i) => i), r = L.rng(n * 7919 + lap * 104729 + 17);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order[k % len];
}
export function playPlate(i, idx) {
  const p = PLATES[i]; if (idx === undefined) idx = nextIdx(p.size);
  SAVE.played++;
  begin(Pz.newGame(p.size, idx, p.id), plateSource(p.id), p.id);
  SAVE.game = Pz.toSave(S.G); persist();
  startPlay();
}
let photo = null; // the player's own picture, for this visit only
export function playRoom(art, n, idx) {
  if (idx === undefined) idx = nextIdx(n);
  SAVE.room++;
  if (art === 'photo' && photo) { begin(Pz.newGame(n, idx, 'photo', 'photo'), photo, null); SAVE.game = null; }
  else { begin(Pz.newGame(n, idx, 'room', art), plateSource(art), art); SAVE.game = Pz.toSave(S.G); }
  persist(); startPlay();
}
export function resume() {
  const g = SAVE.game; if (!g) { openTitle(); return; }
  begin(Pz.fromSave(g), plateSource(g.art), g.art);
  startPlay();
}
// Peek: hold the button (or the P key)
const peekBtn = $('peekBtn');
peekBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); A.initAudio(); peekBtn.classList.add('held'); setPeek(true); });
['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => peekBtn.addEventListener(ev, () => { peekBtn.classList.remove('held'); setPeek(false); }));
peekBtn.addEventListener('contextmenu', (e) => e.preventDefault());
$('numBtn').addEventListener('click', () => toggleNumbers());
export function toggleNumbers() { A.initAudio(); SAVE.numbers = !SAVE.numbers; A.sfx.toggle(SAVE.numbers); persist(); hooks.changed(); }
$('hintBtn').addEventListener('click', () => { A.initAudio(); hint(); });

// ---------- a solve ----------
let last = null;
hooks.solved = () => {
  const G = S.G, focus = Pz.focusOf(G), sec = Math.max(1, Math.round(G.sec));
  let rec = null, opened = -1, showFinished = -1;
  if (G.plate !== 'room' && G.plate !== 'photo') {
    const p = plateById(G.plate), wasDone = showDone(SAVE, p.show), nextBefore = nextPlate(SAVE);
    rec = record(SAVE, G.plate, focus, G.moves, sec);
    const nextAfter = nextPlate(SAVE);
    if (nextAfter !== nextBefore && nextAfter >= 0) opened = nextAfter;
    if (!wasDone && showDone(SAVE, p.show)) showFinished = p.show;
  }
  persist();
  last = { plate: G.plate, art: G.art, n: G.n, moves: G.moves, par: G.par, sec, hinted: G.hinted, peeks: G.peeks, focus, rec, opened, showFinished };
  $('topBtns').style.display = 'none'; $('bar').style.display = 'none'; hideHint();
  A.fadeSong(2.5);
  setTimeout(() => { if (S.won && app.view === 'play') openResult(); }, 600);
};
export function openResult() {
  if (!last) return;
  const r = last; setPlayUI(false); app.view = 'result'; showScreen('result');
  const p = plateById(r.art);
  $('resTag').textContent = r.plate === 'photo' ? `Your own slide · ${r.n} x ${r.n}` : r.plate === 'room' ? `Lantern room · ${p.name} · ${r.n} x ${r.n}` : `${SHOWS[p.show].name} · ${p.k + 1} of 4 · ${p.name}`;
  $('resTitle').textContent = r.focus === 3 ? 'Pin-sharp!' : 'Projected!';
  const lenses = [...$('resLenses').children];
  lenses.forEach((l) => l.classList.remove('on'));
  lenses.forEach((l, i) => { if (i < r.focus) setTimeout(() => { l.classList.add('on'); A.sfx.lens(i + 1); }, 350 + i * 280); });
  $('resFocus').textContent = `${FOCUS_NAMES[r.focus]}: ${FOCUS_BLURB[r.focus].toLowerCase()}`;
  const rb = $('resBest');
  const improved = r.rec && r.rec.prev && r.focus > r.rec.prev;
  rb.className = 'resbest' + (improved || (r.rec && r.rec.best && r.rec.prev) ? ' new' : '');
  rb.textContent = improved ? `Sharpened from ${FOCUS_NAMES[r.rec.prev]}!` : r.rec && r.rec.prev && r.rec.best ? 'Fewest moves yet!' : r.rec ? (r.rec.prev ? `Best ${SAVE.plates[r.plate].best} moves` : 'A new slide for the show') : '';
  $('resStats').innerHTML = [['Moves', r.moves], ['Par', r.par], ['Time', fmtT(r.sec)], ['Peeks', r.peeks]].map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
  const notes = [];
  if (r.hinted) notes.push('A hint was used, so Clear is as sharp as this one gets.');
  else if (r.focus < 3) { const F = FOCUS[r.n]; notes.push(`Sharp needs ${Math.ceil(r.par * F.sharp) + F.slack} moves or fewer.`); }
  if (r.showFinished >= 0) notes.push(`${SHOWS[r.showFinished].name} is complete: the show is ready.`);
  else if (r.opened >= 0 && PLATES[r.opened].show !== (p ? p.show : -1)) notes.push(`A new show opens: ${SHOWS[PLATES[r.opened].show].name}.`);
  $('resNote').textContent = notes.join(' ');
  const nb = $('resNext');
  if (r.showFinished >= 0) nb.textContent = `Watch ${SHOWS[r.showFinished].name}`;
  else if (r.plate === 'room' || r.plate === 'photo') nb.textContent = 'Another';
  else nb.textContent = nextPlate(SAVE) >= 0 ? 'Next slide' : 'Programme';
  if (r.showFinished >= 0 || r.opened >= 0) setTimeout(() => A.sfx.open(), 1200);
  menuMusic();
}
$('resNext').addEventListener('click', () => {
  goFullscreen(); A.sfx.ui(); const r = last;
  if (r.showFinished >= 0) { wipe(() => openShow(r.showFinished, 'result')); return; }
  if (r.plate === 'room' || r.plate === 'photo') { wipe(() => playRoom(r.plate === 'photo' ? 'photo' : r.art, r.n)); return; }
  const nxt = nextPlate(SAVE);
  wipe(() => (nxt >= 0 ? playPlate(nxt) : openProg('title')));
});
$('resAgain').addEventListener('click', () => {
  goFullscreen(); A.sfx.ui(); const r = last;
  wipe(() => (r.plate === 'room' || r.plate === 'photo' ? playRoom(r.plate === 'photo' ? 'photo' : r.art, r.n) : playPlate(PLATES.findIndex((p) => p.id === r.plate))));
});
$('resProg').addEventListener('click', () => { A.sfx.ui(); wipe(() => openProg('title')); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); wipe(() => openTitle()); });

// ---------- the programme ----------
let progBack = 'title';
export function openProg(from) {
  progBack = from || 'title'; setPlayUI(false); app.view = 'prog'; showScreen('prog'); menuMusic();
  const box = $('shows'); box.replaceChildren();
  const nxt = nextPlate(SAVE);
  SHOWS.forEach((sh, si) => {
    const d = document.createElement('div'); d.className = 'show';
    const head = document.createElement('div'); head.className = 'showHead';
    const plates = PLATES.filter((p) => p.show === si), sharp = plates.filter((p) => SAVE.plates[p.id] && SAVE.plates[p.id].focus === 3).length;
    head.innerHTML = `<div><b>${si + 1}. ${sh.name}</b><br><small>${sh.sizes.map((n) => n + 'x' + n).join(' · ')}${sharp ? ' · ' + sharp + ' sharp' : ''}</small></div><span class="spacer"></span>`;
    if (showDone(SAVE, si)) {
      const w = document.createElement('button'); w.type = 'button'; w.className = 'btn sm' + (SAVE.seen[sh.id] ? ' alt' : ' fresh'); w.textContent = SAVE.seen[sh.id] ? '▶ Watch' : '▶ Watch it';
      w.addEventListener('click', () => { goFullscreen(); A.sfx.ui(); wipe(() => openShow(si, 'prog')); });
      head.appendChild(w);
    }
    d.appendChild(head);
    const row = document.createElement('div'); row.className = 'plates';
    plates.forEach((p) => {
      const i = PLATES.indexOf(p), rec = SAVE.plates[p.id], open = isOpen(SAVE, i);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'plate' + (i === nxt ? ' next' : ''); b.disabled = !open;
      b.setAttribute('aria-label', `${p.name}, ${p.size} by ${p.size}, ${rec ? FOCUS_NAMES[rec.focus] : open ? 'not projected yet' : 'locked'}`);
      if (rec) {
        b.appendChild(thumb(p.id, 76));
        const pips = document.createElement('span'); pips.className = 'pips'; pips.innerHTML = [1, 2, 3].map((k) => `<i class="${k <= rec.focus ? 'on' : ''}"></i>`).join(''); b.appendChild(pips);
      } else {
        b.appendChild(thumb(p.id, 76, true));
        const lk = document.createElement('span'); lk.className = 'lock'; lk.innerHTML = open ? `▶<small>${p.size} x ${p.size}</small>` : `🔒<small>${p.size} x ${p.size}</small>`; b.appendChild(lk);
      }
      b.addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); wipe(() => playPlate(i)); });
      row.appendChild(b);
    });
    d.appendChild(row); box.appendChild(d);
  });
  const done = Object.keys(SAVE.plates).length, sharp = Object.values(SAVE.plates).filter((r) => r.focus === 3).length;
  $('progSum').textContent = `${done}/20 · ${sharp} sharp`;
}
$('progDone').addEventListener('click', () => { A.sfx.ui(); if (progBack === 'menu' && S.G && !S.won) wipe(() => { showScreen(null); setPlayUI(true); app.view = 'play'; }); else wipe(() => openTitle()); });

// ---------- the show ----------
// The four slides of a finished show, projected one after another with their
// captions and the show's song; each as sharp as its best focus.
export const SH = { si: 0, k: 0, t: 0, from: 'prog', fade: 0, prev: -1, curtain: 0, ending: 0 };
const SLIDE_SEC = 6.5;
export function openShow(si, from) {
  setPlayUI(false); app.view = 'show'; showScreen('show');
  Object.assign(SH, { si, k: 0, t: 0, from: from || 'prog', fade: 1, prev: -1, curtain: 0, ending: 0 });
  A.initAudio(); A.startSong(SHOWS[si].song, 'game', () => 2 + (SH.k >= 2 ? 1 : 0));
  A.sfx.curtain(); caption();
  if (!SAVE.seen[SHOWS[si].id]) { SAVE.seen[SHOWS[si].id] = true; persist(); }
}
function caption() {
  const sh = SHOWS[SH.si], el = $('showCap');
  if (SH.ending) { el.innerHTML = `<b>${sh.name}</b>The end.`; $('showNext').textContent = 'Watch again'; return; }
  el.innerHTML = `<b>${sh.name} · ${SH.k + 1} of 4 · ${sh.slides[SH.k]}</b>${sh.caps[SH.k]}`;
  $('showNext').textContent = SH.k < 3 ? 'Next' : 'The end';
}
export function showAdvance() {
  if (SH.ending) { Object.assign(SH, { k: 0, t: 0, fade: 1, prev: -1, ending: 0 }); A.sfx.curtain(); caption(); return; }
  if (SH.k >= 3) { SH.ending = 1; SH.t = 0; A.sfx.curtain(); caption(); return; }
  SH.prev = SH.k; SH.k++; SH.t = 0; SH.fade = 0; A.sfx.peek(true); caption();
}
export function updateShow(dt) {
  SH.t += dt; SH.fade = Math.min(1, SH.fade + dt / 0.9);
  SH.curtain = SH.ending ? Math.max(0, SH.curtain - dt / 1.4) : Math.min(1, SH.curtain + dt / 1.6);
  if (!SH.ending && SH.t > SLIDE_SEC && SH.curtain >= 1) showAdvance();
}
$('showNext').addEventListener('click', () => { A.sfx.ui(); showAdvance(); });
$('showDone').addEventListener('click', () => { A.sfx.ui(); A.fadeSong(1); wipe(() => (SH.from === 'result' ? openProg('title') : openProg('title'))); });

// ---------- the lantern room ----------
let roomArt = null, roomN = 4;
export function openRoom() {
  setPlayUI(false); app.view = 'room'; showScreen('room'); menuMusic();
  const box = $('roomPlates'); box.replaceChildren();
  const done = PLATES.filter((p) => SAVE.plates[p.id]);
  if (!roomArt || (roomArt !== 'photo' && !SAVE.plates[roomArt])) roomArt = done.length ? done[done.length - 1].id : null;
  done.forEach((p) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'plate' + (p.id === roomArt ? ' sel' : ''); b.setAttribute('aria-label', p.name);
    b.appendChild(thumb(p.id, 60));
    b.addEventListener('click', () => { A.sfx.ui(); roomArt = p.id; openRoom(); });
    box.appendChild(b);
  });
  $('photoBtn').classList.toggle('on', roomArt === 'photo');
  $('photoBtn').textContent = photo ? '📷 Your photo' + (roomArt === 'photo' ? ' ✓' : '') : '📷 Your own photo';
  [...$('roomSizes').children].forEach((b) => b.classList.toggle('on', +b.dataset.n === roomN));
  $('roomGo').disabled = !roomArt;
}
$('roomSizes').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; A.sfx.ui(); roomN = +b.dataset.n; openRoom(); });
$('photoBtn').addEventListener('click', () => { A.sfx.ui(); if (photo && roomArt !== 'photo') { roomArt = 'photo'; openRoom(); return; } $('photoIn').click(); });
$('photoIn').addEventListener('change', (e) => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  const url = URL.createObjectURL(f), img = new Image();
  img.onload = () => { photo = fromImage(img, 720); URL.revokeObjectURL(url); roomArt = 'photo'; openRoom(); };
  img.onerror = () => { URL.revokeObjectURL(url); $('roomNote').textContent = "That picture couldn't be opened. Try another."; };
  img.src = url; e.target.value = '';
});
$('roomGo').addEventListener('click', () => { if (!roomArt) return; goFullscreen(); A.initAudio(); A.sfx.ui(); wipe(() => playRoom(roomArt, roomN)); });
$('roomDone').addEventListener('click', () => { A.sfx.ui(); wipe(() => openTitle()); });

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
    <label for="sNum">Numbers on tiles</label><input id="sNum" type="checkbox" ${SAVE.numbers ? 'checked' : ''}>`;
  $('sMusic').addEventListener('input', (e) => { SAVE.music = +e.target.value; A.setVolumes(SAVE.music, SAVE.sfx); persist(); });
  $('sSfx').addEventListener('input', (e) => { SAVE.sfx = +e.target.value; A.setVolumes(SAVE.music, SAVE.sfx); A.sfx.lit(5, 3); persist(); });
  $('sCalm').addEventListener('change', (e) => { SAVE.reduced = e.target.checked; V.reduced = SAVE.reduced || V.prefReduced; persist(); });
  $('sNum').addEventListener('change', (e) => { SAVE.numbers = e.target.checked; persist(); hooks.changed(); });
}
$('settingsDone').addEventListener('click', () => { A.sfx.ui(); if (setBack === 'menu') showScreen('menu'); else openTitle(); });
export function openMenu() {
  if (app.screen !== 'play' || !S.G || S.won) return;
  showScreen('menu'); hideHint(); setPeek(false);
  const G = S.G, p = plateById(G.art);
  $('menuInfo').textContent = `${G.plate === 'photo' ? 'Your own slide' : p.name} · ${G.n} x ${G.n} · ${G.moves} moves (par ${G.par}) · ${fmtT(G.sec)}`;
  $('menuProg').hidden = G.plate === 'room' || G.plate === 'photo';
}
$('menuBtn').addEventListener('click', () => { A.sfx.ui(); openMenu(); });
$('menuResume').addEventListener('click', () => { A.sfx.ui(); showScreen(null); });
$('menuRestart').addEventListener('click', () => {
  A.sfx.ui(); const G = S.G;
  if (G.plate === 'room' || G.plate === 'photo') wipe(() => playRoom(G.plate === 'photo' ? 'photo' : G.art, G.n));
  else wipe(() => playPlate(PLATES.findIndex((p) => p.id === G.plate)));
});
$('menuProg').addEventListener('click', () => { A.sfx.ui(); wipe(() => openProg('menu')); });
$('menuHow').addEventListener('click', () => { A.sfx.ui(); openHowto('menu'); });
$('menuSettings').addEventListener('click', () => { A.sfx.ui(); openSettings('menu'); });
$('menuHome').addEventListener('click', () => { A.sfx.ui(); wipe(() => openTitle()); });
export { fmtT };

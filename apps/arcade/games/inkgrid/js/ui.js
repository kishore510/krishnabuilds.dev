// The DOM screens: the title, How to play, the result card, the scroll (all
// five stretches, tap a panel to ink it), the menu and settings. Also starts
// panels and records finishes.
import { app, SAVE, persist, isOpen, nextPanel, stretchDone, carryFor, inked, inkedCount, sealCount, record } from './save.js';
import * as A from './audio.js';
import * as Pz from './puzzle.js';
import { STRETCHES } from './scroll.js';
import { HINTS, pid, fmtT } from './data.js';
import { BANK } from './bank.js';
import { S, begin, hooks, hint, undo, setMode, musicLevel, drawSeal } from './board.js';
import { drawStrip } from './art.js';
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
  $('bar').style.display = on ? 'flex' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { hideHint(); $('toast').classList.remove('show'); }
}
// portrait fullscreen; must run inside the click, before anything async
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu' || A.songId() !== 'title') A.startSong('title', 'menu'); }

let hintTimer = 0, toastTimer = 0;
export function showHint(text, ms) {
  if (app.screen !== 'play' || S.won) return;
  const el = $('hint'); el.textContent = text; el.classList.add('show'); $('toast').classList.remove('show');
  clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, ms || Math.max(4500, text.length * 75));
}
export function hideHint() { $('hint').classList.remove('show'); }
export function toast(text, ms) { hideHint(); const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms || 3000); }
hooks.hint = (t) => showHint(t, 9000);
hooks.say = (t) => { $('sr').textContent = t; };
let hadHint = false;
hooks.changed = () => {
  const on = !!S.G && !S.won;
  $('inkBtn').classList.toggle('on', SAVE.mode === 1); $('crossBtn').classList.toggle('on', SAVE.mode === 2);
  $('inkBtn').setAttribute('aria-pressed', SAVE.mode === 1 ? 'true' : 'false'); $('crossBtn').setAttribute('aria-pressed', SAVE.mode === 2 ? 'true' : 'false');
  $('undoBtn').disabled = !on || !S.G.undo.length; $('hintBtn').disabled = !on;
  $('hintBtn').classList.toggle('lit', !!S.hint);
  $('hintBtn').lastChild.textContent = S.hint ? 'Do it' : 'Hint';
  if (hadHint && !S.hint) hideHint();
  hadHint = !!S.hint;
};
$('inkBtn').addEventListener('click', () => { A.initAudio(); setMode(1); });
$('crossBtn').addEventListener('click', () => { A.initAudio(); setMode(2); });
$('undoBtn').addEventListener('click', () => { A.initAudio(); undo(); });
$('hintBtn').addEventListener('click', () => { A.initAudio(); hint(); });

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); app.view = 'title'; showScreen('title'); if (A.AC) menuMusic();
  const g = SAVE.game, nxt = nextPanel(SAVE), b = $('contBtn');
  if (g) { b.firstChild.textContent = 'Continue'; b.querySelector('small').textContent = `${STRETCHES[g.s].name} · ${STRETCHES[g.s].panels[g.p]} · ${fmtT(g.sec)}`; }
  else if (nxt) { b.firstChild.textContent = inkedCount(SAVE) ? 'Ink the next panel' : 'Unroll the scroll'; b.querySelector('small').textContent = `${STRETCHES[nxt.s].name} · ${STRETCHES[nxt.s].panels[nxt.p]}`; }
  else { b.firstChild.textContent = 'Seal a panel'; b.querySelector('small').textContent = 'The whole river is inked. Seal every panel.'; }
  const n = inkedCount(SAVE);
  $('scrollBtn').querySelector('small').textContent = `${n} of 20 inked · ${sealCount(SAVE)} sealed`;
  const unseen = STRETCHES.some((st, s) => stretchDone(SAVE, s) && !SAVE.seen[st.id]);
  $('scrollBtn').classList.toggle('fresh', unseen);
}
$('contBtn').addEventListener('click', () => {
  goFullscreen(); A.initAudio(); A.sfx.ui();
  if (SAVE.game) { wipe(resume); return; }
  const nxt = nextPanel(SAVE);
  if (nxt) { wipe(() => playPanel(nxt.s, nxt.p)); return; }
  // all inked: the first panel without a seal, else the first
  for (let s = 0; s < STRETCHES.length; s++) for (let p = 0; p < 4; p++) if (!SAVE.panels[pid(s, p)].seal) { wipe(() => playPanel(s, p)); return; }
  wipe(() => playPanel(0, 0));
});
$('scrollBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); wipe(() => openScroll()); });
$('howBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openHowto('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openSettings('title'); });

// ---------- starting panels ----------
let firstHint = null;
function startPlay() {
  showScreen(null); setPlayUI(true); app.view = 'play';
  $('playPing').click(); // counts a play (data-kb-play)
  A.initAudio(); A.startSong(STRETCHES[S.G.s].song, 'game', musicLevel);
  hooks.changed();
  // one teaching line, the first time it matters
  const G = S.G, seen = SAVE.hintsSeen;
  let h = null;
  if (!SAVE.howto) { SAVE.howto = true; h = HINTS.first; }
  else if ((G.carry.left || G.carry.right) && !seen.carry) { seen.carry = true; h = HINTS.carry; }
  else if (BANK[G.s][G.p].givens.length && !seen.given) { seen.given = true; h = HINTS.given; }
  else if (inkedCount(SAVE) >= 1 && !seen.mark) { seen.mark = true; h = HINTS.mark; }
  else if (inkedCount(SAVE) >= 2 && !seen.seal) { seen.seal = true; h = HINTS.seal; }
  else if (inkedCount(SAVE) >= 4 && !seen.hint) { seen.hint = true; h = HINTS.hint; }
  persist();
  clearTimeout(firstHint);
  if (h) firstHint = setTimeout(() => showHint(h), 800);
  if (G.carry.left || G.carry.right) A.sfx.carry(G.H);
}
export function playPanel(s, p) {
  SAVE.played++;
  begin(Pz.newGame(s, p, carryFor(SAVE, s, p)));
  SAVE.game = Pz.toSave(S.G); persist();
  startPlay();
}
export function resume() {
  const g = SAVE.game; if (!g) { openTitle(); return; }
  begin(Pz.fromSave(g));
  startPlay();
}

// ---------- a finish ----------
let last = null;
hooks.solved = () => {
  const G = S.G, id = pid(G.s, G.p), sec = Math.max(1, Math.round(G.sec)), seal = !G.hinted;
  const wasDone = stretchDone(SAVE, G.s);
  const res = record(SAVE, id, sec, seal);
  const nowDone = !wasDone && stretchDone(SAVE, G.s);
  SAVE.game = null; persist();
  last = { s: G.s, p: G.p, ...res, sec, nowDone };
  openResult();
};
export function openResult() {
  const r = last; if (!r) return;
  const st = STRETCHES[r.s];
  setPlayUI(false); app.view = 'result'; showScreen('result');
  $('resTag').textContent = `${st.name} · panel ${r.p + 1} of 4`;
  $('resTitle').textContent = st.panels[r.p];
  $('resSeal').classList.toggle('on', r.seal);
  $('resSealTxt').textContent = r.seal ? (r.newSeal ? 'Sealed: inked with no hints' : 'Sealed again') : 'No seal: a hint was used';
  const best = SAVE.panels[pid(r.s, r.p)];
  $('resBest').textContent = r.first ? '' : r.best ? 'New best time!' : `Best ${fmtT(best.sec)}`;
  $('resBest').classList.toggle('new', !r.first && r.best);
  $('resTime').textContent = fmtT(r.sec);
  let note = '';
  const nxt = nextPanel(SAVE);
  if (r.nowDone) {
    note = r.s < STRETCHES.length - 1 ? `${st.name} is inked! The scroll unrolls: ${STRETCHES[r.s + 1].name} is open.` : 'The whole river is inked, from the spring to the sea. Seal every panel next.';
    SAVE.seen[st.id] = true; persist();
    setTimeout(() => A.sfx.stretch(), 500);
  } else if (nxt && nxt.s === r.s) {
    const c = carryFor(SAVE, nxt.s, nxt.p);
    note = c.left || c.right ? `Its edge runs over into ${st.panels[nxt.p]}.` : '';
  }
  $('resNote').textContent = note;
  $('resNext').textContent = nxt ? (nxt.s === r.s ? 'Next panel' : `On to ${STRETCHES[nxt.s].name}`) : 'The scroll';
  if (r.seal) setTimeout(() => A.sfx.seal(), 350);
  if (A.AC) A.startSong(st.song, 'menu');
}
$('resNext').addEventListener('click', () => {
  goFullscreen(); A.sfx.ui();
  const nxt = nextPanel(SAVE);
  if (nxt) wipe(() => playPanel(nxt.s, nxt.p)); else wipe(() => openScroll());
});
$('resAgain').addEventListener('click', () => { goFullscreen(); A.sfx.ui(); if (last) wipe(() => playPanel(last.s, last.p)); });
$('resScroll').addEventListener('click', () => { A.sfx.ui(); wipe(() => openScroll(last ? last.s : undefined)); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); wipe(openTitle); });

// ---------- the scroll ----------
export function openScroll(focusS) {
  setPlayUI(false); app.view = 'scroll'; showScreen('scroll'); menuMusic();
  $('scrollSum').textContent = `${inkedCount(SAVE)} of 20 inked · ${sealCount(SAVE)} sealed`;
  const box = $('stretches'); box.innerHTML = '';
  STRETCHES.forEach((st, s) => {
    const open = isOpen(SAVE, s), done = [0, 1, 2, 3].filter((p) => inked(SAVE, s, p)).length;
    const seals = [0, 1, 2, 3].filter((p) => SAVE.panels[pid(s, p)] && SAVE.panels[pid(s, p)].seal).length;
    const div = document.createElement('div'); div.className = 'stretch' + (open ? '' : ' locked');
    div.innerHTML = `<div class="sHead"><b>${st.name}</b><span class="spacer"></span><small>${open ? `${done}/4 inked${seals ? ` · ${seals} sealed` : ''}` : `Unrolls when ${STRETCHES[s - 1].name} is inked`}</small></div><p class="small">${st.blurb}</p>`;
    const strip = document.createElement('div'); strip.className = 'strip';
    const H = st.rows.length, sw = 4 * H - 3, cssW = 300, cs = cssW / sw, cssH = H * cs;
    const cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const prev = V.ctx; V.ctx = c; // paper() makes its pattern on V.ctx
    drawStrip(c, s, 0, 0, cs, { state: (p) => (inked(SAVE, s, p) ? 'wash' : open ? 'bare' : 'lock'), t: 0, alive: false });
    for (let p = 0; p < 4; p++) if (SAVE.panels[pid(s, p)] && SAVE.panels[pid(s, p)].seal) drawSeal(c, (p * (H - 1) + H) * cs - 6, cssH - 6, 4.5);
    V.ctx = prev;
    strip.appendChild(cv);
    // a button over each panel
    for (let p = 0; p < 4; p++) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pbtn';
      const isIn = inked(SAVE, s, p);
      b.style.left = `${((p * (H - 1)) / sw) * 100}%`; b.style.width = `${(H / sw) * 100}%`;
      b.setAttribute('aria-label', `${st.panels[p]}${isIn ? ', inked' : ''}`);
      b.disabled = !open;
      if (!isIn && open) b.innerHTML = `<span>${p + 1}</span>`;
      if (SAVE.game && SAVE.game.s === s && SAVE.game.p === p) b.classList.add('cur');
      b.addEventListener('click', () => {
        goFullscreen(); A.sfx.ui();
        if (SAVE.game && SAVE.game.s === s && SAVE.game.p === p) { wipe(resume); return; }
        wipe(() => playPanel(s, p));
      });
      strip.appendChild(b);
    }
    if (!open) { const r = document.createElement('span'); r.className = 'rolled'; r.textContent = 'Still rolled up'; strip.appendChild(r); }
    div.appendChild(strip);
    const names = document.createElement('div'); names.className = 'pnames';
    names.innerHTML = st.panels.map((n, p) => `<span${inked(SAVE, s, p) ? ' class="on"' : ''}>${open || inked(SAVE, s, p) ? n.replace(/^The /, '') : '?'}</span>`).join('');
    div.appendChild(names);
    box.appendChild(div);
    if (focusS === s) setTimeout(() => div.scrollIntoView({ block: 'center' }), 50);
  });
}
$('scrollDone').addEventListener('click', () => { A.sfx.ui(); wipe(openTitle); });

// ---------- how to play, menu, settings ----------
let howFrom = 'title';
export function openHowto(from) { howFrom = from; showScreen('howto'); }
$('howDone').addEventListener('click', () => { A.sfx.ui(); if (howFrom === 'menu') openMenu(); else showScreen(howFrom); });
export function openMenu() {
  if (!S.G || S.won) return;
  showScreen('menu'); hideHint();
  const G = S.G, st = STRETCHES[G.s];
  $('menuInfo').textContent = `${st.name} · ${st.panels[G.p]} · ${G.H} x ${G.H} · ${fmtT(G.sec)}`;
}
$('menuBtn').addEventListener('click', () => { A.sfx.ui(); openMenu(); });
$('menuResume').addEventListener('click', () => { A.sfx.ui(); showScreen(null); });
$('menuRestart').addEventListener('click', () => { A.sfx.ui(); const G = S.G; wipe(() => playPanel(G.s, G.p)); });
$('menuScroll').addEventListener('click', () => { A.sfx.ui(); const G = S.G; wipe(() => openScroll(G.s)); });
$('menuHow').addEventListener('click', () => { A.sfx.ui(); openHowto('menu'); });
$('menuSettings').addEventListener('click', () => { A.sfx.ui(); openSettings('menu'); });
$('menuHome').addEventListener('click', () => { A.sfx.ui(); wipe(openTitle); });

let setFrom = 'title';
export function openSettings(from) {
  setFrom = from; showScreen('settings');
  const box = document.querySelector('#settings .sliders');
  box.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sCross">Cross finished lines</label><input id="sCross" type="checkbox" ${SAVE.autoCross ? 'checked' : ''}>
    <label for="sCalm">Calm effects</label><input id="sCalm" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  $('sMusic').addEventListener('input', (e) => { SAVE.music = +e.target.value; A.setVolumes(SAVE.music, SAVE.sfx); persist(); });
  $('sSfx').addEventListener('input', (e) => { SAVE.sfx = +e.target.value; A.setVolumes(SAVE.music, SAVE.sfx); A.sfx.ink(3, 0); persist(); });
  $('sCross').addEventListener('change', (e) => { SAVE.autoCross = e.target.checked; persist(); });
  $('sCalm').addEventListener('change', (e) => { SAVE.reduced = e.target.checked; V.reduced = SAVE.reduced || V.prefReduced; persist(); });
}
$('settingsDone').addEventListener('click', () => { A.sfx.ui(); if (setFrom === 'menu') openMenu(); else showScreen(setFrom); });

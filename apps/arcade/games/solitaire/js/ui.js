// The DOM screens: the title (continue, new deal, deal of the day, draw 1
// or 3), How to play, the result card (with the cards this win painted),
// Your deck (every card with its feat, plus tables and backs), the menu
// and settings. Also starts deals and keeps the totals.
import { app, SAVE, persist, today } from './save.js';
import * as R from './rules.js';
import * as A from './audio.js';
import { findDeal, FEAT_OF, TABLES, BACKS, isOpen, suitCount, SUIT_TITLE } from './feats.js';
import { cardCanvas, SUIT_COL } from './art.js';
import { S, begin, hooks, undo, hint, finish, canFinish, winPaint, fmtT, musicLevel, seen } from './table.js';
import { V } from './gfx.js';

const { daySeed } = R;
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');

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
export function hint2(text) { if (app.screen !== 'play' || S.won) return; const el = $('hint'); el.textContent = text; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, 4200); }
export function hideHint() { $('hint').classList.remove('show'); }
export function toast(node, ms) { const el = $('toast'); el.replaceChildren(node); el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms || 3200); }
hooks.hint = hint2;
hooks.say = (t) => { $('sr').textContent = t; };
// a card painted mid-deal: a little card and its feat
hooks.painted = (cards, live) => {
  if (!live) return;
  const wrap = document.createElement('div'); wrap.className = 'paintToast';
  for (const c of cards.slice(0, 3)) wrap.appendChild(cardCanvas(c, true, 34));
  const t = document.createElement('div');
  t.innerHTML = `<b>Painted${cards.length > 1 ? ` ${cards.length} cards` : ''}!</b><small>${cards.map((c) => FEAT_OF[c].text).join(' · ')}</small>`;
  wrap.appendChild(t); toast(wrap, 3600);
  hooks.say(`Painted the ${cards.map(R.cardLong).join(', ')}.`);
  if (!SAVE.hintsSeen.paint) { seen('paint'); setTimeout(() => hint2('Painted cards stay painted. Every card has its own feat: see Your deck.'), 3700); }
};
hooks.changed = () => {
  $('undoBtn').disabled = !S.g || !S.g.log.length || S.won || !!S.finishQ;
  $('finishBtn').hidden = !canFinish();
  $('hintBtn').disabled = !S.g || S.won || !!S.finishQ;
};

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); app.view = 'title'; showScreen('title'); if (A.AC) menuMusic();
  const n = SAVE.painted.filter(Boolean).length;
  $('titleDeck').textContent = n ? `${n} of 52 cards painted` : 'Every card waits to be painted';
  const g = SAVE.game;
  $('contBtn').hidden = !g;
  if (g) $('contBtn').querySelector('small').textContent = `${g.daily ? 'Deal of the day' : 'Draw ' + g.draw} · ${g.log.length} moves`;
  $('newBtn').classList.toggle('go', !g); $('newBtn').classList.toggle('alt', !!g);
  $('newBtn').querySelector('small').textContent = g ? 'ends the deal in progress' : 'every deal can be won';
  const done = SAVE.dailyWon.includes(today());
  $('dailyBtn').querySelector('small').textContent = done ? 'won today ✓ · play again' : 'the same deal for everyone';
  document.querySelectorAll('.draw button').forEach((b) => b.classList.toggle('on', +b.dataset.draw === SAVE.draw));
  $('deckBtn').querySelector('small').textContent = SAVE.unseen.length ? `${SAVE.unseen.length} new` : `${n} of 52`;
  $('deckBtn').classList.toggle('fresh', SAVE.unseen.length > 0);
}
document.querySelectorAll('.draw button').forEach((b) => b.addEventListener('click', () => { A.initAudio(); A.sfx.ui(); SAVE.draw = +b.dataset.draw; persist(); openTitle(); }));
$('contBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); wipe(() => resume()); });
$('newBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); wipe(() => newDeal()); });
$('dailyBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); wipe(() => dailyDeal()); });
$('deckBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); wipe(() => openDeck('title')); });
$('howBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openHowto('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openSettings('title'); });

// ---------- starting deals ----------
function abandon() {
  // leaving a deal you've played into ends the streak
  if (SAVE.game && SAVE.game.log.length) SAVE.streak = 0;
  SAVE.game = null;
}
function startPlay() {
  showScreen(null); setPlayUI(true); app.view = 'play';
  $('playPing').click(); // counts a play (data-kb-play)
  A.initAudio(); A.startSong(SAVE.table, 'game', musicLevel);
  if (!SAVE.howto) { SAVE.howto = true; persist(); setTimeout(() => hint2('Tap a card to send it to its best place, or drag it. Tap the stock to draw.'), 1500); }
}
export function newDeal(seed, draw) {
  abandon();
  const d = findDeal(seed !== undefined ? seed : Math.floor(Math.random() * 4294967296), draw || SAVE.draw);
  SAVE.played++;
  begin({ seed: d.seed, draw: draw || SAVE.draw, par: d.par, daily: null });
  startPlay();
}
const dailyCache = {};
export function dailyFor(date) { return dailyCache[date] || (dailyCache[date] = findDeal(daySeed(date), 1)); }
export function dailyDeal() {
  const date = today();
  if (SAVE.game && SAVE.game.daily === date) { resume(); return; }
  abandon();
  const d = dailyFor(date);
  SAVE.played++;
  begin({ seed: d.seed, draw: 1, par: d.par, daily: date });
  startPlay();
}
export function resume() {
  const g = SAVE.game; if (!g) { newDeal(); return; }
  begin({ seed: g.seed, draw: g.draw, par: g.par, daily: g.daily }, g);
  startPlay();
}
$('undoBtn').addEventListener('click', () => { A.initAudio(); undo(); });
$('hintBtn').addEventListener('click', () => { A.initAudio(); hint(); });
$('finishBtn').addEventListener('click', () => { A.initAudio(); A.sfx.ui(); finish(); seen('finish'); });

// ---------- a win ----------
let lastWin = null;
hooks.won = (win) => {
  SAVE.wins++; if (win.draw === 3) SAVE.wins3++;
  if (win.daily && !SAVE.dailyWon.includes(S.meta.daily)) { SAVE.daily++; SAVE.dailyWon.push(S.meta.daily); SAVE.dailyWon = SAVE.dailyWon.slice(-60); }
  SAVE.streak++; SAVE.bestStreak = Math.max(SAVE.bestStreak, SAVE.streak);
  const b = SAVE.best[win.draw], newBest = { sec: !b.sec || win.sec < b.sec, moves: !b.moves || win.moves < b.moves };
  if (newBest.sec) b.sec = Math.max(1, Math.round(win.sec));
  if (newBest.moves) b.moves = win.moves;
  const got = winPaint(win);
  persist();
  lastWin = { win, got, newBest };
  setPlayUI(false); A.fadeSong(1.5);
  setTimeout(() => { if (S.won && app.view === 'play') openResult(); }, 2600);
};
export function openResult() {
  const { win, got, newBest } = lastWin; app.view = 'result'; showScreen('result'); menuMusic();
  $('resTag').textContent = win.daily ? 'Deal of the day' : `Draw ${win.draw}`;
  $('resTitle').textContent = verdict(win);
  $('resStats').innerHTML = [
    [`${win.moves}`, `moves, par ${win.par}`], [fmtT(win.sec), 'time'], [String(win.undos), 'undos'], [String(SAVE.streak), 'in a row'],
  ].map(([b, s]) => `<div><b>${b}</b>${s}</div>`).join('');
  const bits = [];
  if (newBest.sec && SAVE.wins > 1) bits.push('fastest yet');
  if (newBest.moves && SAVE.wins > 1) bits.push('fewest moves yet');
  $('resBest').textContent = bits.length ? `New best: ${bits.join(' and ')}!` : '';
  $('resBest').classList.toggle('new', bits.length > 0);
  const box = $('resPaint'); box.replaceChildren();
  if (got.length) {
    $('resPaintLbl').textContent = got.length === 1 ? 'This win painted a card' : `This win painted ${got.length} cards`;
    got.forEach((c, i) => {
      const f = document.createElement('div'); f.className = 'flip';
      const inner = document.createElement('div'); inner.className = 'inner';
      const a = cardCanvas(c, false, 44), b = cardCanvas(c, true, 44); a.className = 'front'; b.className = 'back';
      inner.append(a, b); f.append(inner);
      const cap = document.createElement('small'); cap.textContent = FEAT_OF[c].text; f.append(cap);
      box.append(f);
      setTimeout(() => { f.classList.add('on'); if (i < 6) A.sfx.paint(); }, 500 + Math.min(i, 8) * 300);
    });
  } else {
    const next = nextFeats(3);
    $('resPaintLbl').textContent = next.length ? 'Still to paint' : 'Every card is painted';
    next.forEach((c) => { const f = document.createElement('div'); f.className = 'flip still'; f.append(cardCanvas(c, false, 44)); const cap = document.createElement('small'); cap.textContent = FEAT_OF[c].text; f.append(cap); box.append(f); });
  }
  $('resDeck').textContent = `${SAVE.painted.filter(Boolean).length} of 52 cards painted`;
}
function verdict(win) {
  if (win.moves <= win.par && !win.undos) return 'A clean sweep!';
  if (win.moves <= win.par) return 'Under par!';
  if (win.sec < 180) return 'Lightning hands!';
  return ['Solved!', 'All home!', 'Well dealt!'][win.moves % 3];
}
// a few unpainted cards, the easiest-looking first (the order of FEATS
// runs low ranks first in each suit)
function nextFeats(n) {
  const out = [];
  for (let r = 1; r <= 13 && out.length < n; r++) for (let s = 0; s < 4 && out.length < n; s++) { const c = R.cardOf(s, r); if (!SAVE.painted[c]) out.push(c); }
  return out;
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); wipe(() => newDeal()); });
$('resDeckBtn').addEventListener('click', () => { A.sfx.ui(); wipe(() => openDeck('result')); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); wipe(() => openTitle()); });

// ---------- your deck ----------
let deckBack = 'title', deckTab = 0, deckSel = -1;
export function openDeck(from) {
  deckBack = from || 'title'; app.view = 'deck'; showScreen('deck'); setPlayUI(false);
  renderDeck();
}
export function renderDeck() {
  const n = SAVE.painted.filter(Boolean).length;
  $('deckSum').textContent = `${n} of 52 painted`;
  document.querySelectorAll('#deckTabs button').forEach((b) => {
    const t = +b.dataset.tab; b.classList.toggle('on', t === deckTab);
    if (t < 4) b.querySelector('small').textContent = `${suitCount(SAVE.painted, t)}/13`;
  });
  const grid = $('deckGrid'), pick = $('deckPick'); grid.replaceChildren(); pick.replaceChildren();
  if (deckTab < 4) {
    grid.className = 'cards';
    for (let r = 1; r <= 13; r++) {
      const c = R.cardOf(deckTab, r), b = document.createElement('button');
      b.type = 'button'; b.className = 'dcard' + (SAVE.painted[c] ? ' painted' : '') + (c === deckSel ? ' sel' : '') + (SAVE.unseen.includes(c) ? ' fresh' : '');
      b.setAttribute('aria-label', `${R.cardLong(c)}: ${SAVE.painted[c] ? 'painted' : 'not painted yet'}. ${FEAT_OF[c].text}`);
      b.append(cardCanvas(c, SAVE.painted[c], 52));
      b.addEventListener('click', () => { A.sfx.ui(); deckSel = c; renderDeck(); });
      grid.append(b);
    }
    if (deckSel < 0 || R.suitOf(deckSel) !== deckTab) deckSel = -1;
    const c = deckSel;
    if (c >= 0) {
      const big = cardCanvas(c, SAVE.painted[c], 64);
      const t = document.createElement('div');
      t.innerHTML = `<b style="color:${SUIT_COL[deckTab]}">${R.RANK_NAME[R.rankOf(c)][0].toUpperCase() + R.RANK_NAME[R.rankOf(c)].slice(1)} of ${R.SUIT_NAME[deckTab]}</b><span>${FEAT_OF[c].text}</span><small>${SAVE.painted[c] ? 'Painted ✓' : progress(c)}</small>`;
      pick.append(big, t);
    } else {
      const t = document.createElement('p'); t.className = 'small';
      t.textContent = suitCount(SAVE.painted, deckTab) === 13 ? `Every ${R.SUIT_NAME[deckTab].slice(0, -1)} is painted: its table and card back are yours.` : `Tap a card to see how to paint it. Paint all thirteen ${R.SUIT_NAME[deckTab]} for a new table and card back.`;
      pick.append(t);
    }
    // the ones in this suit are seen now
    SAVE.unseen = SAVE.unseen.filter((x) => R.suitOf(x) !== deckTab); persist();
  } else {
    grid.className = 'looks';
    const head = (t) => { const h = document.createElement('p'); h.className = 'lbl'; h.textContent = t; grid.append(h); };
    head('Tables');
    for (const t of TABLES) grid.append(lookBtn(t, 'table'));
    head('Card backs');
    for (const b of BACKS) grid.append(lookBtn(b, 'back'));
    const p = document.createElement('p'); p.className = 'small'; p.textContent = 'Each table has its own song.'; pick.append(p);
  }
}
function lookBtn(item, kind) {
  const open = isOpen(item, SAVE.painted), on = SAVE[kind] === item.id;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'chip look' + (on ? ' on' : '');
  b.disabled = !open;
  const sw = kind === 'back' ? cardCanvas(0, false, 26, item.id) : document.createElement('i');
  if (kind === 'table') { sw.className = 'sw t-' + item.id; }
  b.append(sw);
  const t = document.createElement('span'); t.innerHTML = `${item.name}<small>${open ? (on ? 'in use' : item.id === 'studio' || item.id === 'lattice' ? 'the first one' : 'yours') : item.blurb}</small>`;
  b.append(t);
  b.addEventListener('click', () => { if (!open) return; A.sfx.ui(); SAVE[kind] = item.id; persist(); renderDeck(); if (kind === 'table' && A.getSongMode() === 'game') A.startSong(SAVE.table, 'game', musicLevel); });
  return b;
}
// how far along a counting feat is
function progress(c) {
  const f = FEAT_OF[c].text;
  let m;
  if ((m = /^Win (\d+) deals$/.exec(f))) return `${Math.min(SAVE.wins, +m[1])} of ${m[1]} so far`;
  if ((m = /^Win (\d+) Deals of the day$/.exec(f))) return `${Math.min(SAVE.daily, +m[1])} of ${m[1]} so far`;
  if ((m = /^Win (\d+) deals on Draw 3$/.exec(f))) return `${Math.min(SAVE.wins3, +m[1])} of ${m[1]} so far`;
  if ((m = /^Paint (\d+) cards$/.exec(f))) return `${SAVE.painted.filter(Boolean).length} of ${m[1]} so far`;
  if ((m = /^Win (\d+) deals in a row$/.exec(f))) return `${SAVE.streak} in a row now (best ${SAVE.bestStreak})`;
  if (/other 51/.test(f)) return `${SAVE.painted.filter(Boolean).length} of 51 so far`;
  return 'Not painted yet';
}
document.querySelectorAll('#deckTabs button').forEach((b) => b.addEventListener('click', () => { A.sfx.ui(); deckTab = +b.dataset.tab; deckSel = -1; renderDeck(); }));
$('deckDone').addEventListener('click', () => {
  A.sfx.ui();
  if (deckBack === 'menu') { showScreen('menu'); app.view = 'play'; setPlayUI(true); }
  else wipe(() => (deckBack === 'result' ? (app.view = 'result', showScreen('result')) : openTitle()));
});

// ---------- how to play, settings, menu ----------
let howBack = 'title';
export function openHowto(from) { howBack = from; showScreen('howto'); }
$('howDone').addEventListener('click', () => { A.sfx.ui(); showScreen(howBack === 'menu' ? 'menu' : 'title'); if (howBack === 'title') openTitle(); });
let setBack = 'title';
export function openSettings(from) {
  setBack = from; showScreen('settings');
  const box = document.querySelector('#settings .sliders');
  box.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sCalm">Calm effects</label><input id="sCalm" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  $('sMusic').addEventListener('input', (e) => { SAVE.music = +e.target.value; A.setVolumes(SAVE.music, SAVE.sfx); persist(); });
  $('sSfx').addEventListener('input', (e) => { SAVE.sfx = +e.target.value; A.setVolumes(SAVE.music, SAVE.sfx); A.sfx.place(1); persist(); });
  $('sCalm').addEventListener('change', (e) => { SAVE.reduced = e.target.checked; V.reduced = SAVE.reduced || V.prefReduced; persist(); });
}
$('settingsDone').addEventListener('click', () => { A.sfx.ui(); if (setBack === 'menu') showScreen('menu'); else openTitle(); });
export function openMenu() {
  if (app.screen !== 'play' || !S.g || S.won) return;
  showScreen('menu'); hideHint();
  $('menuInfo').textContent = `${S.meta.daily ? 'Deal of the day' : 'Draw ' + S.meta.draw} · ${S.g.stats.moves} moves · ${fmtT(S.sec)}`;
}
$('menuBtn').addEventListener('click', () => { A.sfx.ui(); openMenu(); });
$('menuResume').addEventListener('click', () => { A.sfx.ui(); showScreen(null); });
$('menuRestart').addEventListener('click', () => { A.sfx.ui(); showScreen(null); begin({ ...S.meta }); });
$('menuNew').addEventListener('click', () => { A.sfx.ui(); wipe(() => newDeal()); });
$('menuDeck').addEventListener('click', () => { A.sfx.ui(); openDeck('menu'); });
$('menuHow').addEventListener('click', () => { A.sfx.ui(); openHowto('menu'); });
$('menuSettings').addEventListener('click', () => { A.sfx.ui(); openSettings('menu'); });
$('menuHome').addEventListener('click', () => { A.sfx.ui(); wipe(() => openTitle()); });
export { fmt };

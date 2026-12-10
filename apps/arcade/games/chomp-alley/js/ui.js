// The DOM screens: title, the den, pause, settings and the night's result.
import { BLOCKS, KEEPSAKES, COATS, RANKS } from './data.js';
import { app, SAVE, persist, rankOf, coatDef } from './save.js';
import * as A from './audio.js';
import { S, startNight } from './world.js';
import { V } from './gfx.js';
import { drawKeepsake, drawNibHead } from './art.js';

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
  $('pocketBtn').style.display = on ? 'block' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { $('hint').classList.remove('show'); $('toast').classList.remove('show'); }
}
// portrait fullscreen (owner's rule: every game takes the whole screen);
// must run inside the click, before anything async
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); A.setHidden(false); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

function paint(cv, fn) {
  const R = 2, w = +cv.getAttribute('width'), h = +cv.getAttribute('height');
  cv.width = w * R; cv.height = h * R; cv.style.width = `calc(${w}px * var(--s, 1))`; cv.style.height = `calc(${h}px * var(--s, 1))`;
  const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(R, R); fn(w, h); V.ctx = save;
}
const keepsakeCount = () => KEEPSAKES.filter((k) => SAVE.keepsakes[k.id]).length;

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false;
  const start = Math.min(SAVE.startAt, SAVE.reached);
  S.demoBlock = start;
  $('playBtn').innerHTML = `Sneak out!<small>from ${BLOCKS[start].name}</small>`;
  $('titleBest').textContent = SAVE.best ? `Best night ${fmt(SAVE.best)} · ${RANKS[rankOf(SAVE.haul)].name}` : 'Swipe to steer. Eat every crumb, then out the gate.';
  $('denBtn').querySelector('small').textContent = `${keepsakeCount()}/${KEEPSAKES.length} keepsakes`;
  const chips = $('startChips');
  if (SAVE.reached > 0) {
    chips.style.display = '';
    chips.innerHTML = '<span class="lbl">Start at</span>' + BLOCKS.slice(0, SAVE.reached + 1).map((b, i) => `<button class="chip ${i === start ? 'on' : ''}" type="button" data-bi="${i}">${i + 1}. ${b.name}</button>`).join('');
  } else chips.style.display = 'none';
}
$('startChips').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  SAVE.startAt = +b.dataset.bi; persist(); menuMusic(); A.sfx.ui(); openTitle();
});
$('playBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(() => begin(Math.min(SAVE.startAt, SAVE.reached))); });
$('denBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openDen('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the den ----------
let denFrom = 'title';
export function openDen(from) {
  denFrom = from || 'title'; showScreen('den');
  const rank = rankOf(SAVE.haul), next = RANKS[rank + 1];
  $('denRank').textContent = RANKS[rank].name;
  $('denHaul').innerHTML = next
    ? `<span class="bar"><span style="width:${Math.min(100, (100 * (SAVE.haul - RANKS[rank].at)) / (next.at - RANKS[rank].at))}%"></span></span><span>${fmt(next.at - SAVE.haul)} more to ${next.name}</span>`
    : '<span>The whole town talks about you.</span>';
  $('denShelf').innerHTML = KEEPSAKES.map((k) => `<div class="ks ${SAVE.keepsakes[k.id] ? '' : 'locked'}"><canvas width="46" height="46" data-id="${k.id}"></canvas><small>${SAVE.keepsakes[k.id] ? k.name : '?'}</small></div>`).join('');
  $('denShelf').querySelectorAll('canvas').forEach((cv) => paint(cv, (w, h) => {
    const have = !!SAVE.keepsakes[cv.dataset.id];
    if (!have) V.ctx.globalAlpha = 0.25;
    drawKeepsake(cv.dataset.id, w / 2, h / 2 + 2, null, 1.5);
    V.ctx.globalAlpha = 1;
  }));
  $('denCoats').innerHTML = COATS.map((c) => {
    const open = c.rank <= rank;
    return `<button class="chip coat ${SAVE.coat === c.id ? 'on' : ''}" type="button" data-id="${c.id}" ${open ? '' : 'disabled'}><canvas width="30" height="30" data-coat="${c.id}"></canvas>${c.name}<small>${open ? (SAVE.coat === c.id ? 'wearing' : 'tap to wear') : RANKS[c.rank].name}</small></button>`;
  }).join('');
  $('denCoats').querySelectorAll('canvas').forEach((cv) => paint(cv, (w, h) => drawNibHead(w / 2, h / 2 + 2, 11, COATS.find((c) => c.id === cv.dataset.coat))));
  const t = SAVE.totals;
  $('denStats').innerHTML = `<div><b>${fmt(SAVE.best)}</b>best night</div><div><b>${SAVE.nights}</b>nights out</div><div><b>${fmt(t.crumbs)}</b>crumbs</div><div><b>${t.pinches}</b>hats pinched</div>`;
}
$('denCoats').addEventListener('click', (e) => {
  const b = e.target.closest('.coat'); if (!b || b.disabled) return;
  SAVE.coat = b.dataset.id; persist(); A.sfx.ui(); openDen(denFrom);
});
$('denBack').addEventListener('click', () => { A.sfx.ui(); denFrom === 'result' ? showScreen('result') : openTitle(); });

// ---------- play ----------
export function begin(bi) {
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false;
  S.onEnd = endNight;
  startNight(bi);
}
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.n || S.n.over) return;
  app.paused = true; A.suspend();
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause');
}
export function resumeGame() { if (!app.paused) return; app.paused = false; A.resume(); showScreen(null); app.screen = 'play'; }
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => {
  app.paused = false; A.resume();
  const n = S.n;
  if (n && n.score > 0) { endNight(n, true); return; }
  S.n = null; wipe(() => { openTitle(); menuMusic(); });
});

// ---------- result ----------
function endNight(n, left) {
  const prevBest = SAVE.best, prevRank = rankOf(SAVE.haul);
  const newBest = n.score > prevBest;
  if (newBest) SAVE.best = n.score;
  SAVE.bestBlocks = Math.max(SAVE.bestBlocks, n.stats.blocks);
  SAVE.haul += n.score; SAVE.nights++;
  for (const id of n.found) SAVE.keepsakes[id] = true;
  SAVE.totals.crumbs += n.stats.crumbs; SAVE.totals.pinches += n.stats.pinches; SAVE.totals.hides += n.stats.hides; SAVE.totals.blocks += n.stats.blocks;
  const rank = rankOf(SAVE.haul), ranked = rank > prevRank;
  persist();
  setPlayUI(false); A.setHidden(false); A.fadeSong(1.5);
  if (ranked) A.sfx.clear(); else if (newBest && prevBest) A.sfx.best();
  const def = BLOCKS[n.bi % BLOCKS.length];
  $('resWhere').textContent = left ? 'You slipped home' : `Caught on ${def.name}`;
  $('resTitle').textContent = newBest && prevBest ? 'New best night!' : left ? 'Home early' : 'Night over';
  $('resScore').textContent = fmt(n.score);
  $('resBest').textContent = newBest ? (prevBest ? `Your old best was ${fmt(prevBest)}` : 'Your first night out') : `Best ${fmt(prevBest)}`;
  $('resStats').innerHTML = `<div><b>${n.stats.blocks}</b>blocks cleared</div><div><b>${n.stats.crumbs}</b>crumbs</div><div><b>${n.stats.pinches}</b>hats pinched</div><div><b>${n.stats.bestChain}</b>longest munch</div>`;
  const found = n.found.map((id) => KEEPSAKES.find((k) => k.id === id));
  $('resFound').innerHTML = found.length ? `<p class="lbl">New for the den</p><div class="newks">${found.map((k) => `<span class="ns"><canvas width="28" height="28" data-id="${k.id}"></canvas>${k.name}</span>`).join('')}</div>` : '';
  $('resFound').querySelectorAll('canvas').forEach((cv) => paint(cv, (w, h) => drawKeepsake(cv.dataset.id, w / 2, h / 2 + 1, null, 0.9)));
  const coat = COATS.find((c) => c.rank === rank);
  $('resRank').innerHTML = ranked ? `<b>New rank: ${RANKS[rank].name}!</b>${coat ? ` The ${coat.name} coat is yours: wear it in the den.` : ''}` : `${RANKS[rank].name}${RANKS[rank + 1] ? ` · ${fmt(RANKS[rank + 1].at - SAVE.haul)} to ${RANKS[rank + 1].name}` : ''}`;
  S.n = null;
  showScreen('result');
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(() => begin(Math.min(SAVE.startAt, SAVE.reached))); });
$('resDen').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openDen('result'); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openTitle(); });
export { coatDef };

// The DOM screens: title, the Chronicle (sieges and the Last Stand), the
// briefing, the Works, settings, pause and results, plus the order panel
// under the board and the hint toast.
import { SIEGES, LAST_STAND, WORKS, OATHS, HINTS, FOES, AMMO, REGIONS } from './data.js';
import { app, SAVE, persist, totalSeals, worksOpen, held, siegeOpen, standOpen, recordSeals } from './save.js';
import * as A from './audio.js';
import * as R from './rules.js';
import * as W from './world.js';
import { S } from './world.js';
import { V } from './gfx.js';

const $ = (id) => document.getElementById(id);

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
  $('panel').style.display = on ? 'flex' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) $('hint').classList.remove('show');
}
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu', () => 1); }

// ---------- title / settings ----------
export function openTitle() {
  setPlayUI(false); showScreen('title');
  const n = totalSeals(), max = SIEGES.length * 3;
  $('titleBest').textContent = n ? `Seals ${n} / ${max}${SAVE.standBest ? ` · Last Stand ${SAVE.standBest} turns` : ''}` : '';
  $('playBtn').textContent = n ? 'Chronicle' : 'Play';
}
$('playBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openChronicle(); });
$('worksBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openWorks('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the chronicle ----------
const seal = (on, t) => `<i class="seal ${on ? 'on' : ''}" title="${t}">${on ? '✦' : ''}</i>`;
export function openChronicle() {
  setPlayUI(false);
  const n = totalSeals();
  $('sealCount').textContent = `✦ ${n} / ${SIEGES.length * 3}`;
  let html = SIEGES.map((d, i) => {
    const open = siegeOpen(i), a = SAVE.seals[d.id] || [];
    const reg = REGIONS[d.region];
    return `<button class="siege ${open ? '' : 'locked'}" type="button" data-siege="${d.id}" ${open ? '' : 'disabled'} style="--rg:${reg.grass};--rg2:${reg.grass2}">
      <b>${i + 1}</b><span class="nm">${open ? d.name : 'Locked'}<small>${open ? `Hold ${d.hold} turns` : `Hold ${SIEGES[i - 1].name} first`}</small></span>
      <span class="seals">${seal(a[0], 'Held')}${seal(a[1], OATHS[d.oaths[0]])}${seal(a[2], OATHS[d.oaths[1]])}</span></button>`;
  }).join('');
  const so = standOpen();
  html += `<button class="siege stand ${so ? '' : 'locked'}" type="button" data-siege="${LAST_STAND.id}" ${so ? '' : 'disabled'}>
    <b>∞</b><span class="nm">${LAST_STAND.name}<small>${so ? `Best: ${SAVE.standBest} turns` : `Hold ${SIEGES.find((d) => d.id === LAST_STAND.opensAfter).name} first`}</small></span></button>`;
  $('siegeList').innerHTML = html;
  const nextWork = WORKS.find((w) => w.seals > n);
  $('worksNote').textContent = nextWork ? `Next work at ${nextWork.seals} seals: ${nextWork.name}.` : 'Every work is built.';
  showScreen('chronicle');
}
$('siegeList').addEventListener('click', (e) => { const b = e.target.closest('.siege'); if (!b || b.disabled) return; A.sfx.ui(); openBrief(b.dataset.siege); });
$('chronBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });
$('chronWorks').addEventListener('click', () => { A.sfx.ui(); openWorks('chronicle'); });

// ---------- briefing ----------
let briefId = null;
export function openBrief(id) {
  briefId = id;
  const d = R.siegeDef(id), stand = id === LAST_STAND.id;
  $('briefName').textContent = d.name;
  $('briefBlurb').textContent = d.blurb;
  $('briefHold').textContent = stand ? 'Hold as long as you can. The host grows every turn.' : `Hold for ${d.hold} turns. The keep can take ${d.keep + (worksOpen().cellars ? 1 : 0)} blows.`;
  const a = SAVE.seals[id] || [];
  $('briefOaths').innerHTML = stand ? '' : `<div class="lbl">Oaths (a seal each, on a win)</div>` + d.oaths.map((o, i) => `<div class="oath ${a[i + 1] ? 'kept' : ''}">${seal(a[i + 1], '')}${OATHS[o]}</div>`).join('');
  // which foes are coming
  const kinds = new Set();
  if (stand) Object.keys(LAST_STAND.cost).forEach((k) => kinds.add(k));
  else for (const w of Object.values(d.waves)) for (const f of w) kinds.add(f[0]);
  $('briefFoes').innerHTML = [...kinds].filter((k) => FOES[k]).map((k) => `<span class="foe">${FOES[k].name}</span>`).join('');
  showScreen('brief');
}
$('briefBack').addEventListener('click', () => { A.sfx.ui(); openChronicle(); });
$('briefGo').addEventListener('click', () => { A.initAudio(); wipe(() => begin(briefId)); });

// ---------- the works ----------
let worksFrom = 'title';
export function openWorks(from) {
  worksFrom = from || 'title';
  const n = totalSeals();
  $('worksCount').textContent = `✦ ${n}`;
  $('worksList').innerHTML = WORKS.map((w) => `<div class="work ${w.seals <= n ? '' : 'locked'}"><i>${w.seals <= n ? '⚒' : w.seals}</i><span class="nm">${w.name}<small>${w.text}</small></span></div>`).join('');
  showScreen('works');
}
$('worksBack').addEventListener('click', () => { A.sfx.ui(); worksFrom === 'chronicle' ? openChronicle() : openTitle(); });

// ---------- in play ----------
export function begin(id) {
  id = id || briefId;
  briefId = id;
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false;
  SAVE.sieges++; persist();
  W.startSiege(id, { works: worksOpen(), seed: (Math.random() * 1e9) | 0, best: SAVE.standBest });
}
let hintTimer = 0;
S.onHint = (k) => {
  if (SAVE.hintsSeen[k] && k !== 'inside') return;
  SAVE.hintsSeen[k] = true; persist();
  const h = $('hint'); h.textContent = HINTS[k]; h.classList.add('show');
  clearTimeout(hintTimer); hintTimer = setTimeout(() => h.classList.remove('show'), k === 'start' ? 7000 : 5200);
};
$('hint').addEventListener('click', () => $('hint').classList.remove('show'));
S.onEnd = (run) => showResult(run);
S.onPanel = (p) => {
  const el = $('panel');
  el.dataset.kind = p.kind;
  if (p.kind === 'over') { $('pTitle').textContent = ''; $('pText').textContent = ''; $('endBtn').disabled = true; return; }
  $('pTitle').textContent = p.title; $('pText').textContent = p.text;
  $('pText').classList.toggle('warn', /⚠/.test(p.text));
  $('undoBtn').style.display = p.canUndo ? '' : 'none';
  $('endBtn').disabled = p.busy;
  // ammo chips only while the trebuchet is picked
  const am = $('ammo');
  if (p.kind === 'treb') {
    am.style.display = 'flex';
    am.innerHTML = Object.keys(AMMO).filter((k) => k === 'stone' || worksOpen()[k]).map((k) => {
      const left = k === 'stone' ? '' : ` ×${p.ammo[k]}`;
      return `<button class="chip ${p.sel === k ? 'on' : ''}" type="button" data-ammo="${k}" ${k !== 'stone' && !p.ammo[k] ? 'disabled' : ''}>${AMMO[k].name}${left}</button>`;
    }).join('') + (p.aimed ? '<button class="chip" type="button" data-ammo="clear">Hold fire</button>' : '');
  } else am.style.display = 'none';
};
$('ammo').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b || b.disabled) return; if (b.dataset.ammo === 'clear') { W.clearAim(); A.sfx.ui(); } else W.setAmmo(b.dataset.ammo); });
$('undoBtn').addEventListener('click', () => { A.sfx.ui(); W.undo(); });
$('endBtn').addEventListener('click', () => W.endTurn());

export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.run || S.ended) return;
  app.paused = true; A.suspend();
  buildSliders($('pause').querySelector('.sliders'));
  setPlayUI(false); showScreen('pause');
}
export function resumeGame() {
  if (!app.paused) return;
  app.paused = false; A.resume(); persist();
  showScreen(null); app.screen = 'play'; setPlayUI(true);
}
$('resumeBtn').addEventListener('click', resumeGame);
$('restartBtn').addEventListener('click', () => { app.paused = false; A.resume(); wipe(() => begin(briefId)); });
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); S.run = null; A.stopSong(); wipe(openChronicle); });

// ---------- results ----------
function showResult(run) {
  app.screen = 'result'; setPlayUI(false);
  const stand = run.id === LAST_STAND.id, d = R.siegeDef(run.id), st = run.stats;
  let fresh = [false, false, false];
  if (stand) {
    const turns = run.turn - 1, best = turns > SAVE.standBest;
    if (best) { SAVE.standBest = turns; persist(); }
    $('resTitle').textContent = best ? 'New best stand!' : 'The keep falls';
    $('resBig').textContent = `${turns} turns`;
    $('resSeals').innerHTML = `<p>Best: ${SAVE.standBest} turns</p>`;
  } else {
    const got = R.sealsEarned(run);
    fresh = recordSeals(run.id, got);
    const win = run.result === 'win';
    $('resTitle').textContent = win ? (run.routed ? 'The host is routed!' : 'Relief at dawn!') : 'The keep falls';
    $('resBig').textContent = d.name;
    const o = R.oathsKept(run);
    $('resSeals').innerHTML = `<div class="oath ${got[0] ? 'kept' : ''}">${seal(got[0], '')}Hold for ${d.hold} turns${fresh[0] ? ' <em>new</em>' : ''}</div>`
      + o.map((x, i) => `<div class="oath ${x.kept ? 'kept' : ''}">${seal(x.kept, '')}${x.text}${fresh[i + 1] ? ' <em>new</em>' : ''}</div>`).join('');
  }
  $('resStats').innerHTML = `<div>Foes felled<b>${st.kills}</b></div><div>Squads lost<b>${st.lost}</b></div><div>Stones thrown<b>${st.lobs}</b></div><div>Keep<b>${Math.max(0, run.tiles[run.keepAt].hp)} / ${run.tiles[run.keepAt].max}</b></div>`;
  // a new work built?
  const before = totalSeals() - fresh.filter(Boolean).length, now = totalSeals();
  const built = WORKS.filter((w) => w.seals > before && w.seals <= now);
  $('resWorks').innerHTML = built.map((w) => `<div class="work"><i>⚒</i><span class="nm">New work: ${w.name}<small>${w.text}</small></span></div>`).join('');
  if (fresh.some(Boolean)) setTimeout(() => A.sfx.seal(), 400);
  const i = SIEGES.findIndex((x) => x.id === run.id);
  const next = !stand && run.result === 'win' && i >= 0 && i + 1 < SIEGES.length ? SIEGES[i + 1].id : null;
  $('resNext').style.display = next ? '' : 'none';
  $('resNext').dataset.siege = next || '';
  $('resAgain').textContent = run.result === 'win' && !stand ? 'Replay' : 'Try again';
  showScreen('result');
  setTimeout(menuMusic, 1500);
}
$('resAgain').addEventListener('click', () => { A.initAudio(); wipe(() => begin(briefId)); });
$('resNext').addEventListener('click', () => { A.sfx.ui(); S.run = null; openBrief($('resNext').dataset.siege); });
$('resChron').addEventListener('click', () => { A.sfx.ui(); S.run = null; wipe(openChronicle); });

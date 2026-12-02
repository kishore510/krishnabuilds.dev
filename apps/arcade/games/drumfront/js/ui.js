// The DOM screens: title, map, war camp (squad, forge, perks), briefing,
// pause, results, settings and timing.
import { MISSIONS, TRIAL, CMDS, DRUMS, CLASSES, CLASS_ORDER, PERKS, GEAR_COST, THEMES, BEAT } from './data.js';
import { app, SAVE, persist, slots, unlockedClasses, isOpen, highestOpen, forgeOpen, trialOpen, fixSquad } from './save.js';
import * as A from './audio.js';
import { S, R, startRun, trialScore, nudgeMenuTribe } from './world.js';
import { V } from './gfx.js';

const $ = (id) => document.getElementById(id);
const MATS = { amber: '#ff9f1c', hide: '#c97b63', bone: '#f1e3c6', ember: '#ff7b00' };
const purse = () => ['amber', 'hide', 'bone', 'ember'].map((m) => `<i style="--c:${MATS[m]}">${m === 'amber' ? SAVE.amber : SAVE.mats[m]} ${m}</i>`).join('');

export function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
  if (id) app.screen = id;
}
// iris wipe, then switch
let wiping = false;
function wipe(fn) {
  if (V.reduced || wiping) { fn(); return; }
  wiping = true; const w = $('wipe'); w.className = 'close';
  setTimeout(() => { fn(); w.className = 'open'; setTimeout(() => { w.className = ''; wiping = false; }, 360); }, 280);
}
export function setPlayUI(on) {
  document.querySelectorAll('.pad').forEach((p) => (p.style.display = on ? 'block' : 'none'));
  $('topBtns').style.display = on ? 'flex' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
}
export function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

// ---------- title / settings ----------
export function openTitle() { app.screen = 'title'; showScreen('title'); }
$('playBtn').addEventListener('click', () => { goFullscreen(); menuMusic(); A.sfx.ui(); nudgeMenuTribe(); wipe(openMap); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Drums and voices</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- map ----------
export function openMap() {
  app.screen = 'map'; setPlayUI(false);
  const next = highestOpen();
  $('nodes').innerHTML = MISSIONS.map((m, i) => {
    const open = isOpen(i), st = SAVE.stars[m.id] || 0;
    return `<button class="node ${m.type === 'boss' ? 'boss' : ''} ${i === next && !st ? 'next' : ''}" type="button" data-m="${i}" ${open ? '' : 'disabled'} style="left:${m.map[0] * 100}%;top:${m.map[1] * 100}%">
      ${m.type !== 'march' ? `<span class="kind">${m.type.toUpperCase()}</span>` : ''}
      <span class="dot" style="background:${THEMES[m.theme].sky[0]}">${m.type === 'boss' ? '☠' : i + 1}</span>
      <span class="nm">${open ? m.name : '???'}${SAVE.vet[m.id] ? ' ♛' : ''}</span>
      <span class="st">${'★'.repeat(st)}<span style="color:#e9dcc6">${'★'.repeat(3 - st)}</span></span></button>`;
  }).join('');
  $('mapPurse').innerHTML = purse();
  $('mapTrial').style.display = trialOpen() ? '' : 'none';
  $('mapTrial').textContent = '∞ Drum Trial' + (SAVE.trialBest ? ' · best ' + SAVE.trialBest : '');
  showScreen('map');
}
$('nodes').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b && !b.disabled) { A.sfx.ui(); openBrief(+b.dataset.m); } });
$('mapTitle').addEventListener('click', () => wipe(openTitle));
$('mapCamp').addEventListener('click', () => { A.sfx.ui(); openCamp('squad'); });
$('mapTrial').addEventListener('click', () => { A.sfx.ui(); openBrief(-1); });

// ---------- war camp ----------
let campTab = 'squad';
export function openCamp(tab) {
  campTab = tab || campTab; app.screen = 'camp';
  if (campTab === 'forge' && !forgeOpen()) campTab = 'squad';
  document.querySelectorAll('.tab').forEach((t) => { t.classList.toggle('on', t.dataset.tab === campTab); t.disabled = t.dataset.tab === 'forge' && !forgeOpen(); });
  $('campPurse').innerHTML = purse();
  const body = $('campBody');
  if (campTab === 'squad') {
    fixSquad();
    const ok = unlockedClasses();
    body.innerHTML = `<p class="small">Tap a slot to change who fills it. Front to back: shields and brutes, then spears, archers and menders. (${SAVE.squad.length} of ${slots()})</p>
      <div class="slots">${SAVE.squad.map((c, i) => `<button class="slot" type="button" data-slot="${i}" style="background:${CLASSES[c].belly}"><b style="--c:${CLASSES[c].color}"></b>${({ shield: 'Shield', brute: 'Brute', spear: 'Spear', archer: 'Archer', mender: 'Mender' })[c]}</button>`).join('')}</div>
      <div class="grid2">${CLASS_ORDER.map((c) => { const C = CLASSES[c], have = ok.includes(c); return `<div class="item" style="${have ? '' : 'opacity:.45'}"><span class="swatch" style="--c:${C.color}"></span><span class="nm">${have ? C.name : 'Locked'}<small>${have ? C.blurb + ' · ' + C.hp + ' hp' : lockText(c)}</small></span></div>`; }).join('')}</div>`;
  } else if (campTab === 'forge') {
    body.innerHTML = `<p class="small">Better gear for a whole class. Hunts give hide and bone; bosses drop ember.</p><div class="grid2">${unlockedClasses().map((c) => {
      const C = CLASSES[c], t = SAVE.gear[c], nx = t + 1, cost = GEAR_COST[nx];
      const can = cost && Object.entries(cost).every(([m, n]) => (m === 'amber' ? SAVE.amber : SAVE.mats[m]) >= n);
      return `<div class="item"><span class="swatch" style="--c:${['#8a5a2b', '#9aa5b1', '#f1e3c6', '#ff7b00'][t]}"></span><span class="nm">${C.gear[t][0]} <span class="pips">${'●'.repeat(t)}${'○'.repeat(3 - t)}</span><small>${cost ? 'Next: ' + C.gear[nx][0] + ' (x' + C.gear[nx][1] + (c === 'shield' || c === 'brute' ? ' health' : c === 'mender' ? ' healing' : ' damage') + ')' : 'Finest gear'}</small></span>${cost ? `<button type="button" data-forge="${c}" ${can ? '' : 'disabled'}>${Object.entries(cost).map(([m, n]) => n + ' ' + m).join(' · ')}</button>` : '<button disabled>MAX</button>'}</div>`;
    }).join('')}</div>`;
  } else {
    body.innerHTML = `<div class="grid2">${PERKS.map((p) => { const l = SAVE.perks[p.id], maxed = l >= p.max, cost = p.cost(l);
      return `<div class="item"><span class="nm">${p.name} <span class="pips">${'●'.repeat(l)}${'○'.repeat(p.max - l)}</span><small>${maxed ? 'Fully upgraded' : p.text(l)}</small></span><button type="button" data-perk="${p.id}" ${maxed || SAVE.amber < cost ? 'disabled' : ''}>${maxed ? 'MAX' : cost + ' amber'}</button></div>`; }).join('')}</div>`;
  }
  showScreen('camp');
}
function lockText(c) { const m = MISSIONS.find((x) => x.unlockClass === c); return m ? 'Clear ' + m.name + ' to recruit' : ''; }
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => { A.sfx.ui(); openCamp(t.dataset.tab); }));
$('campBack').addEventListener('click', () => { A.sfx.ui(); openMap(); });
$('campBody').addEventListener('click', (e) => {
  const slot = e.target.closest('[data-slot]'), forge = e.target.closest('[data-forge]'), perk = e.target.closest('[data-perk]');
  if (slot) { const ok = unlockedClasses(), i = +slot.dataset.slot; SAVE.squad[i] = ok[(ok.indexOf(SAVE.squad[i]) + 1) % ok.length]; persist(); A.sfx.tick(); openCamp('squad'); }
  if (forge && !forge.disabled) {
    const c = forge.dataset.forge, cost = GEAR_COST[SAVE.gear[c] + 1];
    for (const [m, n] of Object.entries(cost)) { if (m === 'amber') SAVE.amber -= n; else SAVE.mats[m] -= n; }
    SAVE.gear[c]++; persist(); A.sfx.clang(); A.sfx.loot(); openCamp('forge');
  }
  if (perk && !perk.disabled) {
    const p = PERKS.find((x) => x.id === perk.dataset.perk), cost = p.cost(SAVE.perks[p.id]);
    SAVE.amber -= cost; SAVE.perks[p.id]++; fixSquad(); persist(); A.sfx.amber(); openCamp('perks');
  }
});

// ---------- briefing ----------
function cmdLines(cmds, fresh) {
  return cmds.map((c) => `<div class="cmdline${fresh.includes(c) ? ' new' : ''}"><b>${CMDS[c].name}</b><span class="pat">${CMDS[c].seq.map((d) => `<span class="chip ${d}">${DRUMS[d].name}</span>`).join('')}</span><span class="what">${CMDS[c].help}</span></div>`).join('');
}
export function openBrief(i) {
  app.missionIdx = i; app.trial = i < 0; app.screen = 'brief';
  const m = i < 0 ? TRIAL : MISSIONS[i];
  const prev = i > 0 ? new Set(MISSIONS.slice(0, i).flatMap((x) => x.cmds)) : new Set();
  $('briefName').textContent = i < 0 ? m.name : (i + 1) + '. ' + m.name;
  $('briefText').textContent = m.text;
  $('briefCmds').innerHTML = cmdLines(m.cmds, i < 0 ? [] : m.cmds.filter((c) => !prev.has(c)));
  $('briefTip').textContent = i < 0 ? 'Best: ' + SAVE.trialBest : m.tip;
  const vetOk = i >= 0 && SAVE.stars[m.id] > 0;
  $('vetRow').style.display = vetOk ? '' : 'none'; $('vetBox').checked = false;
  showScreen('brief');
}
$('briefBack').addEventListener('click', () => { A.sfx.ui(); openMap(); });
$('briefGo').addEventListener('click', () => { goFullscreen(); begin(app.missionIdx, $('vetBox').checked); });
export function begin(i, vet) {
  app.vet = !!vet;
  wipe(() => {
    showScreen(null); app.screen = 'play'; app.paused = false;
    S.onFinish = finish;
    startRun(i, { trial: i < 0, vet });
    const m = i < 0 ? TRIAL : MISSIONS[i];
    $('padRing').classList.toggle('locked', !m.cmds.some((c) => CMDS[c].seq.includes('ring')));
    setPlayUI(true);
  });
}

// ---------- pause ----------
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.active) return;
  app.paused = true; A.suspend();
  $('pauseCmds').innerHTML = cmdLines(S.mission.cmds, []);
  buildSliders($('pause').querySelector('.sliders'));
  showScreen('pause'); app.screen = 'play';
  window.kbSetChromeHidden?.(false); document.body.classList.remove('playing');
}
export function resumeGame() {
  if (!app.paused || window.innerWidth < window.innerHeight) return;
  app.paused = false; A.resume();
  showScreen(null); app.screen = 'play'; window.kbSetChromeHidden?.(true); document.body.classList.add('playing'); goFullscreen();
}
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); S.active = false; A.stopSong(); setPlayUI(false); menuMusic(); openMap(); });

// ---------- results ----------
function finish() {
  const won = S.outcome === 'win', i = app.missionIdx, m = S.mission;
  setPlayUI(false);
  const notes = [];
  let stars = 0;
  for (const k of ['hide', 'bone', 'ember']) SAVE.mats[k] += S.loot[k];
  if (S.trial) {
    const score = trialScore(), best = score > SAVE.trialBest;
    SAVE.trialBest = Math.max(SAVE.trialBest, score); SAVE.amber += S.amber;
    $('resTitle').textContent = 'Drum Trial: ' + score;
    $('resStars').style.display = 'none';
    $('resLine').textContent = Math.round((S.squadX - 260) / 10) + ' paces · ' + S.kills + ' foes · best combo ' + R.maxCombo + (best ? ' · NEW BEST!' : '');
  } else {
    const firstClear = won && !SAVE.stars[m.id];
    if (won) {
      const s2 = m.type === 'hunt' ? S.preyCaught >= S.preyTotal : S.lost === 0;
      stars = 1 + (s2 ? 1 : 0) + (R.frenzyReached ? 1 : 0);
      S.amber += 8 + i * 4;
      SAVE.stars[m.id] = Math.max(SAVE.stars[m.id] || 0, stars);
      if (app.vet) SAVE.vet[m.id] = true;
    }
    SAVE.amber += S.amber;
    if (firstClear && m.unlockClass) notes.push('New warrior: the ' + CLASSES[m.unlockClass].name + '! Add them to your squad at the war camp.');
    if (firstClear && m.unlockNote) notes.push(m.unlockNote);
    if (firstClear && i === TRIAL.unlockAfter) notes.push('The Drum Trial is open on the map.');
    if (firstClear && MISSIONS[i + 1]) { const nc = MISSIONS[i + 1].cmds.filter((c) => !m.cmds.includes(c)); if (nc.length) notes.push('Next mission teaches ' + nc.map((c) => CMDS[c].name).join(' and ') + '.'); }
    $('resTitle').textContent = won ? (m.type === 'boss' ? 'The ' + (m.id === 'bramble' ? 'Bramblehorn' : 'Stormmaw') + ' falls!' : m.type === 'hunt' ? 'A fine hunt!' : 'Mission clear!') : 'The tribe retreats…';
    $('resStars').style.display = won ? '' : 'none';
    $('resStars').innerHTML = [0, 1, 2].map((k) => `<span class="${k < stars ? '' : 'off'}">★</span>`).join('');
    $('resLine').textContent = 'best combo ' + R.maxCombo + (S.lost ? ' · ' + S.lost + ' warrior' + (S.lost > 1 ? 's' : '') + ' lost' : '') + (m.type === 'hunt' ? ' · prey ' + S.preyCaught + '/' + S.preyTotal : '');
    if (won) notes.push('★ clear  ★ ' + (m.type === 'hunt' ? 'catch every animal' : 'lose nobody') + '  ★ reach FRENZY');
    else notes.push('You keep what you collected. Spend it at the war camp, then try again.');
  }
  const gained = ['+' + S.amber + ' amber'].concat(['hide', 'bone', 'ember'].filter((k) => S.loot[k]).map((k) => '+' + S.loot[k] + ' ' + k));
  $('resLoot').textContent = gained.join('  ·  ');
  $('resNote').innerHTML = notes.join('<br>');
  const hasNext = won && !S.trial && MISSIONS[i + 1];
  $('resNext').style.display = hasNext ? '' : 'none';
  $('resRetry').textContent = S.trial ? 'Run again' : won ? 'Replay' : 'Retry';
  $('resRetry').className = 'btn ' + (hasNext ? 'alt' : 'go');
  persist();
  app.screen = 'result';
  A.startSong(S.trial ? 'title' : m.song, 'menu');
  showScreen('result');
}
$('resMap').addEventListener('click', () => { A.sfx.ui(); wipe(openMap); });
$('resCamp').addEventListener('click', () => { A.sfx.ui(); openCamp('squad'); });
$('resRetry').addEventListener('click', () => { goFullscreen(); begin(app.missionIdx, app.vet); });
$('resNext').addEventListener('click', () => { A.sfx.ui(); openBrief(app.missionIdx + 1); });

// ---------- tune timing: 16 clicks, beats 4-15 averaged (best and worst dropped) ----------
let calib = null;
export function startCalib() {
  if (calib) clearInterval(calib.timer);
  A.initAudio(); calib = { errs: [] }; app.screen = 'calib';
  $('calibBtns').style.display = 'none'; $('calibCount').textContent = '·';
  $('calibLine').textContent = 'Current offset: ' + Math.round(SAVE.offset) + ' ms';
  showScreen('calib'); app.screen = 'calib';
  A.startSong('savanna', 'calib');
  calib.timer = setInterval(() => {
    const b = Math.floor((A.heard() - A.songTime()) / BEAT);
    $('calibCount').textContent = b < 0 ? '·' : b < 16 ? String((b % 4) + 1) : '✓';
    if (b >= 17) finishCalib();
  }, 40);
}
export function calibTap(stamp) {
  if (!calib || !calib.timer) return;
  const pos = (A.heard(stamp) - A.songTime()) / BEAT, nb = Math.round(pos);
  if (nb < 4 || nb > 15) return;
  calib.errs.push((pos - nb) * BEAT * 1000);
}
function finishCalib() {
  clearInterval(calib.timer); calib.timer = null; A.stopSong();
  const e = calib.errs.slice().sort((a, b) => a - b);
  if (e.length >= 6) {
    const tr = e.slice(1, -1), avg = tr.reduce((a, b) => a + b, 0) / tr.length;
    SAVE.offset = Math.max(-250, Math.min(250, avg)); persist();
    $('calibLine').textContent = 'Your taps land ' + Math.abs(Math.round(avg)) + ' ms ' + (avg >= 0 ? 'late' : 'early') + '. Saved: the game now allows for it.';
  } else $('calibLine').textContent = 'Not enough taps heard. Try again and tap on every beat.';
  $('calibBtns').style.display = 'flex'; $('calibCount').textContent = '✓';
}
$('calibBtn').addEventListener('click', () => { goFullscreen(); startCalib(); });
$('calibAgain').addEventListener('click', startCalib);
$('calibReset').addEventListener('click', () => { SAVE.offset = 0; persist(); $('calibLine').textContent = 'Offset reset to 0 ms.'; });
$('calibDone').addEventListener('click', () => { if (calib) clearInterval(calib.timer); calib = null; A.stopSong(); menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });

// The DOM screens (title, site plan, brief, Show Bench, pause, settings,
// result) and the dock at the bottom of the play screen.
import { PLOTS, OPEN_DAY, HELPERS, HELPER_ORDER, PESTS, SEASONS, RIBBONS, CROPS, CELL, COLS, ROWS } from './data.js';
import { app, SAVE, persist, isOpen, unlockedHelpers, totalRibbons } from './save.js';
import * as A from './audio.js';
import * as R from './rules.js';
import { S, startPlot, hint } from './world.js';
import { V, OUT, ell, line, roundRect, label, hexA, mix } from './gfx.js';
import { portrait, drawRosette, drawPlant, drawVeg, PEST_ART } from './art.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');
const ALL = [...PLOTS, OPEN_DAY];
const plotOf = (id) => ALL.find((p) => p.id === id);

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
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) $('hint').classList.remove('show');
}
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

// a small canvas drawn with the game's own art (kept sharp at 2x)
function paint(cv, draw) {
  const K = 2, w = +cv.getAttribute('width'), h = +cv.getAttribute('height');
  cv.width = w * K; cv.height = h * K;
  const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(K, K); draw(c, w, h); V.ctx = save;
}
function mk(w, h, draw) { const cv = document.createElement('canvas'); cv.setAttribute('width', w); cv.setAttribute('height', h); paint(cv, draw); return cv; }
function portraitCv(kind, isPest, w, h) {
  return mk(w || 46, h || 46, (c, cw, ch) => { c.translate(cw / 2, ch / 2 + (isPest ? 3 : 4)); const k = Math.min(cw, ch) / 46; c.scale(k, k); portrait(kind, isPest, 0.6); });
}
// a little picture of a plot's map
function miniMap(c, w, h, plot) {
  const k = w / (COLS * CELL), S2 = SEASONS[plot.season];
  c.save(); c.scale(k, (h / (ROWS * CELL)));
  c.fillStyle = S2.grass; c.fillRect(0, 0, COLS * CELL, ROWS * CELL);
  const M = R.parseMap(plot);
  for (const rt of M.routes) { c.beginPath(); rt.wp.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.lineWidth = 30; c.strokeStyle = S2.path2; c.lineJoin = 'round'; c.stroke(); c.lineWidth = 22; c.strokeStyle = S2.path; c.stroke(); }
  for (const b of M.beds) { c.fillStyle = '#9a6a3a'; c.fillRect(b.x - 17, b.y - 14, 34, 28); c.fillStyle = S2.soil; c.fillRect(b.x - 13, b.y - 10, 26, 20); const save = V.ctx; V.ctx = c; c.save(); c.translate(b.x, b.y + 5); drawPlant(b.crop, 0, 1.2); c.restore(); V.ctx = save; }
  for (const s of M.spots) { c.fillStyle = hexA('#ffffff', 0.35); c.beginPath(); c.arc(s.x, s.y, 9, 0, Math.PI * 2); c.fill(); }
  for (const d of M.decor) if (d.kind === 't') { c.fillStyle = '#3f8a3a'; c.beginPath(); c.arc(d.x, d.y, 15, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#4f8ad8'; c.fillRect(M.barrow.x - 14, M.barrow.y - 8, 28, 16);
  c.restore();
}

// ---------- title / settings ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); S.G = null;
  const rib = totalRibbons();
  $('titleBest').textContent = rib ? `Ribbons: ${rib} of ${PLOTS.length * 3}` + (SAVE.bestOpen ? ` · Open Day best: wave ${SAVE.bestOpen}` : '') : 'Pests are after your veg. Send them packing.';
  const firsts = PLOTS.filter((p) => SAVE.ribbons[p.id] === 3).length;
  $('benchBtn').querySelector('small').textContent = `${firsts}/${PLOTS.length}`;
}
$('playBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); if (!SAVE.plays) openBrief('carrot'); else openPlots(); });
$('benchBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openBench('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sMute">Mute all</label><input id="sMute" type="checkbox" ${SAVE.muted ? 'checked' : ''}>
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => {
    SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value;
    SAVE.reduced = el.querySelector('#sReduced').checked; SAVE.muted = el.querySelector('#sMute').checked;
    V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted); persist();
  };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the site plan ----------
let plotsFrom = 'title';
export function openPlots() {
  setPlayUI(false); showScreen('plots'); S.G = null;
  $('ribCount').textContent = `🎀 ${totalRibbons()}/${PLOTS.length * 3}`;
  const grid = $('plotGrid'); grid.innerHTML = '';
  const nextId = (PLOTS.find((p) => isOpen(p.id) && !SAVE.ribbons[p.id]) || {}).id;
  for (const p of ALL) {
    const open = isOpen(p.id), rib = SAVE.ribbons[p.id] || 0;
    const b = document.createElement('button'); b.type = 'button';
    b.className = 'plot' + (open ? '' : ' locked') + (p.id === nextId ? ' next' : '');
    b.appendChild(mk(54, 78, (c, w, h) => miniMap(c, w, h, p)));
    const nm = document.createElement('span'); nm.textContent = p.name; b.appendChild(nm);
    const sm = document.createElement('small');
    sm.textContent = !open ? (p.id === OPEN_DAY.id ? 'After Lettuce Lane' : 'Locked') : p.id === OPEN_DAY.id ? (SAVE.bestOpen ? `Best: wave ${SAVE.bestOpen}` : 'Endless') : rib ? RIBBONS[rib].name : SEASONS[p.season].name;
    b.appendChild(sm);
    if (rib) { const r = mk(30, 32, (c) => { c.translate(15, 13); drawRosette(RIBBONS[rib].color, 18); }); r.className = 'rib'; b.appendChild(r); }
    if (!open) { const l = document.createElement('span'); l.className = 'lock'; l.textContent = '🔒'; b.appendChild(l); }
    b.disabled = !open;
    b.addEventListener('click', () => { A.sfx.ui(); openBrief(p.id); });
    grid.appendChild(b);
  }
}
$('plotsBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });
$('plotsBench').addEventListener('click', () => { A.sfx.ui(); openBench('plots'); });

// ---------- brief ----------
let briefId = 'carrot';
export function openBrief(id) {
  briefId = id; const p = plotOf(id);
  setPlayUI(false); showScreen('brief');
  $('briefSeason').textContent = SEASONS[p.season].name + (p.rain ? ' · rain' : '') + (p.waves ? ` · ${p.waves.length} waves` : ' · endless');
  $('briefName').textContent = p.name;
  paint($('briefMap'), (c, w, h) => miniMap(c, w, h, p));
  $('briefText').textContent = p.brief;
  const box = $('briefNew'); box.innerHTML = '';
  const add = (kind, isPest, title, note, tag) => {
    const d = document.createElement('div'); d.className = 'newbox';
    d.appendChild(portraitCv(kind, isPest));
    const t = document.createElement('div'); t.innerHTML = `<b>${title}${tag ? `<em>${tag}</em>` : ''}</b>${note}`; d.appendChild(t); box.appendChild(d);
  };
  if (p.newPest) add(p.newPest, true, PESTS[p.newPest].name, PESTS[p.newPest].note, 'NEW PEST');
  for (const k of p.unlock) add(k, false, HELPERS[k].name + ` · ${HELPERS[k].cost} compost`, HELPERS[k].blurb, 'NEW HELPER');
  const rib = SAVE.ribbons[id] || 0;
  $('briefBest').textContent = id === OPEN_DAY.id ? (SAVE.bestOpen ? `Your best: wave ${SAVE.bestOpen}` : '') : rib ? `Your best: ${RIBBONS[rib].name}` : 'Ribbons: keep 35% for third, 60% for second, 85% for first.';
}
$('briefBack').addEventListener('click', () => { A.sfx.ui(); openPlots(); });
$('briefGo').addEventListener('click', () => { A.initAudio(); wipe(() => begin(briefId)); });

// ---------- Show Bench ----------
let benchFrom = 'title';
export function openBench(from) {
  benchFrom = from || 'title'; setPlayUI(false); showScreen('bench');
  paint($('benchCv'), (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff3d6'); g.addColorStop(1, '#f2d8a8'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    // bunting
    for (let i = 0; i < 12; i++) { const x = i * 28 + 6; c.fillStyle = ['#ff3d55', '#3f8cff', '#ffd23f', '#7ae582'][i % 4]; c.beginPath(); c.moveTo(x, 6); c.lineTo(x + 20, 6); c.lineTo(x + 10, 20); c.closePath(); c.fill(); }
    c.strokeStyle = OUT; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 6); c.lineTo(w, 6); c.stroke();
    // two shelves of four
    PLOTS.forEach((p, i) => {
      const row = Math.floor(i / 4), col = i % 4, x = 40 + col * 80, y = 100 + row * 112;
      if (col === 0) { roundRect(8, y + 14, w - 16, 12, 3); c.fillStyle = '#a8763e'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); }
      const won = SAVE.ribbons[p.id] === 3;
      c.save(); c.translate(x, y);
      if (won) {
        ell(0, 12, 26, 6, '#fff', 1.5);
        c.save(); c.translate(0, 2); const k = p.prize === 'marrow' ? 2.4 : 3.1; c.scale(k, k); if (p.prize === 'marrow') drawPlant('marrow', 0, 1); else drawVeg(p.prize, 9); c.restore();
        c.save(); c.translate(22, -20); drawRosette(RIBBONS[3].color, 16); c.restore();
      } else { c.globalAlpha = 0.35; ell(0, 12, 26, 6, '#fff', 1.5); label('?', 0, -6, 22, '#c8b894'); c.globalAlpha = 1; }
      c.restore();
      c.font = "800 9px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = won ? OUT : hexA(OUT, 0.45); c.fillText(p.name.replace("Old Brock's ", "Brock's "), x, y + 36);
    });
  });
  $('benchStats').innerHTML = `<div>First prizes<b>${PLOTS.filter((p) => SAVE.ribbons[p.id] === 3).length}/${PLOTS.length}</b></div><div>All ribbons<b>${totalRibbons()}/${PLOTS.length * 3}</b></div><div>Veg saved from thieves<b>${fmt(SAVE.saved)}</b></div><div>Open Day best<b>${SAVE.bestOpen ? 'Wave ' + SAVE.bestOpen : '–'}</b></div>`;
}
$('benchBack').addEventListener('click', () => { A.sfx.ui(); if (benchFrom === 'plots') openPlots(); else openTitle(); });

// ---------- play ----------
export function begin(id) {
  briefId = id;
  SAVE.last = id; SAVE.plays++; persist();
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false;
  S.onEnd = endPlot; S.onDock = refreshDock; S.onHint = showHint;
  startPlot(id, unlockedHelpers(id));
  dockKey = ''; refreshDock();
  setTimeout(() => hint('plant'), 2400);
}
let hintTimer = null;
function showHint(text) {
  const el = $('hint'); el.textContent = text; el.classList.add('show');
  clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 3600);
}
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.G || S.G.over) return;
  app.paused = true; A.suspend();
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause');
}
export function resumeGame() { if (app.screen !== 'pause') return; app.paused = false; A.resume(); showScreen(null); app.screen = 'play'; }
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); A.stopSong(); menuMusic(); openPlots(); });

// ---------- the dock ----------
let dockKey = '';
export function selectSpot(i) {
  S.sel = i; dockKey = ''; refreshDock();
  if (i != null) A.sfx.ui();
}
export function refreshDock() {
  const G = S.G, dock = $('dock'); if (!G) return;
  if (S.sel != null && G.over) S.sel = null;
  if (S.sel == null) {
    // the wave strip: rebuilt only when its shape changes, so a tap on the
    // button never lands on a button that was just replaced
    const next = G.wave + 1, more = next < G.waveCount, prep = !G.over && G.phase === 'prep' && more;
    let info, btn = '';
    if (G.over) info = G.over === 'done' ? '<b>Harvest home!</b><small>Off to the show…</small>' : '<b>The plot is bare.</b><small>Better luck next season</small>';
    else if (prep) {
      const pre = R.wavePreview(G, next), txt = Object.entries(pre).map(([k, n]) => `${n} ${pestWord(k, n)}`).join(', ');
      info = G.wave < 0 ? `<b>Plant helpers, then start.</b><small>Coming: ${txt}</small>` : `<b>Wave ${next + 1} in ${Math.ceil(G.prepT)}s</b><small>Coming: ${txt}</small>`;
      btn = G.wave < 0 ? 'Start ▶' : `Go <small>+${Math.floor(G.prepT)}</small>`;
    } else {
      const left = G.queue.length + G.pests.length;
      info = `<b>Wave ${G.wave + 1}${G.endless ? '' : ' of ' + G.waveCount}</b><small>${left} pest${left === 1 ? '' : 's'} still about · tap a soil spot to plant</small>`;
    }
    const key = `w|${prep}`;
    if (key !== dockKey) { dockKey = key; dock.innerHTML = `<div class="info"></div>${prep ? '<button class="btn go" type="button" data-act="wave"></button>' : ''}`; }
    const iEl = dock.querySelector('.info'); if (iEl.innerHTML !== info) iEl.innerHTML = info;
    const bEl = dock.querySelector('.btn'); if (bEl && bEl.innerHTML !== btn) bEl.innerHTML = btn;
    return;
  }
  const s = G.spots[S.sel];
  if (!s.h) {
    // the picker
    const key = `p|${S.sel}|${G.unlocked.map((k) => (G.compost >= HELPERS[k].cost ? 1 : 0)).join('')}`;
    if (key === dockKey) return; dockKey = key;
    dock.innerHTML = '<div class="picks"></div><button class="x" type="button" data-act="close" aria-label="Close">✕</button>';
    const picks = dock.querySelector('.picks');
    for (const k of HELPER_ORDER) {
      if (!G.unlocked.includes(k)) continue;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pick'; b.dataset.act = 'plant'; b.dataset.kind = k;
      b.disabled = G.compost < HELPERS[k].cost;
      b.appendChild(portraitCv(k, false, 40, 36));
      const n = document.createElement('span'); n.textContent = HELPERS[k].name; b.appendChild(n);
      const c = document.createElement('span'); c.className = 'cost'; c.textContent = HELPERS[k].cost; b.appendChild(c);
      picks.appendChild(b);
    }
    return;
  }
  // a planted helper
  const h = s.h, up = R.upgradeCost(h), def = HELPERS[h.kind];
  const key = `h|${S.sel}|${h.lv}|${up != null && G.compost >= up}`;
  if (key === dockKey) return; dockKey = key;
  dock.innerHTML = `<div class="info"><b>${def.name}</b> <span class="lvl">${'★'.repeat(h.lv)}</span><small>${def.blurb}</small></div>
    <div class="col"><button class="btn" type="button" data-act="up" ${up == null || G.compost < up ? 'disabled' : ''}>${up == null ? 'Top level' : `Upgrade <small>${up}</small>`}</button>
    <button class="btn alt" type="button" data-act="sell">Dig up <small>+${R.sellValue(h)}</small></button></div>
    <button class="x" type="button" data-act="close" aria-label="Close">✕</button>`;
  dock.insertBefore(portraitCv(h.kind, false, 56, 56), dock.firstChild).className = 'port';
}
$('dock').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled || !S.G) return;
  const G = S.G, act = b.dataset.act;
  if (act === 'wave') { if (R.callWave(G)) { dockKey = ''; } }
  else if (act === 'close') { A.sfx.ui(); selectSpot(null); }
  else if (act === 'plant') { if (R.place(G, S.sel, b.dataset.kind)) { S.sel = null; dockKey = ''; } else A.sfx.no(); }
  else if (act === 'up') { if (!R.upgrade(G, S.sel)) A.sfx.no(); dockKey = ''; }
  else if (act === 'sell') { R.sell(G, S.sel); S.sel = null; dockKey = ''; }
  refreshDock();
});

// ---------- result ----------
function endPlot() {
  const G = S.G, res = R.result(G), p = G.plot;
  setPlayUI(false); showScreen('result');
  SAVE.kept += res.kept; SAVE.saved += G.stats.saved;
  const before = SAVE.ribbons[p.id] || 0, wasOpen = PLOTS.map((q) => isOpen(q.id)).concat(isOpen(OPEN_DAY.id));
  let news = '';
  if (G.endless) {
    if (res.waves > SAVE.bestOpen) { news = `A new best: wave ${res.waves}!`; SAVE.bestOpen = res.waves; }
  } else if (res.ribbon > before) SAVE.ribbons[p.id] = res.ribbon;
  persist();
  const nowOpen = PLOTS.map((q) => isOpen(q.id)).concat(isOpen(OPEN_DAY.id));
  const opened = ALL.filter((q, i) => nowOpen[i] && !wasOpen[i]);
  if (opened.length) news += (news ? ' ' : '') + opened.map((q) => `${q.name} is open!`).join(' ') + (opened[0].unlock && opened[0].unlock.length ? ` New helper: ${opened[0].unlock.map((k) => HELPERS[k].name).join(', ')}.` : '');
  if (!G.endless && res.ribbon === 3 && before < 3) news += ` Your prize ${CROP_NAME(p.prize)} ${p.prize === 'marrow' ? 'goes' : 'go'} on the Show Bench.`;
  if (!G.endless && res.ribbon && res.ribbon <= before) news = news || `Your best here is still ${RIBBONS[before].name}.`;
  if (!G.endless && !res.ribbon) news = G.over === 'stripped' ? 'Every last veg went. Try planting by the beds the pests like.' : 'Keep 35% of the harvest to win a ribbon.';
  $('resTitle').textContent = G.endless ? `Open Day: wave ${res.waves}` : res.ribbon ? RIBBONS[res.ribbon].name + '!' : G.over === 'stripped' ? 'Plot stripped!' : 'No ribbon this time';
  paint($('resRosette'), (c) => { c.translate(45, 34); if (res.ribbon || G.endless) drawRosette(G.endless ? '#5ec8e8' : RIBBONS[res.ribbon].color, 44, G.endless ? '' + res.waves : ['', '3rd', '2nd', '1st'][res.ribbon]); else { c.scale(3, 3); drawVeg('barrow', 10); } });
  $('resBar').style.width = '0%'; requestAnimationFrame(() => requestAnimationFrame(() => { $('resBar').style.width = Math.round(res.pct * 100) + '%'; $('resBar').style.background = res.ribbon ? RIBBONS[res.ribbon].color : '#9a9a9a'; }));
  $('resKept').textContent = `${res.kept}/${res.total}`;
  $('resStats').innerHTML = `<div>Harvest kept<b>${Math.round(res.pct * 100)}%</b></div><div>Saved from thieves<b>${G.stats.saved}</b></div><div>Pests shooed<b>${G.stats.knocked}</b></div><div>Waves<b>${res.waves}${G.endless ? '' : '/' + G.waveCount}</b></div>`;
  $('resNews').textContent = news.trim();
  const idx = PLOTS.findIndex((q) => q.id === p.id), next = PLOTS[idx + 1];
  const nextOk = !G.endless && next && isOpen(next.id);
  $('resNext').style.display = nextOk ? '' : 'none';
  $('resNext').onclick = () => { A.sfx.ui(); openBrief(next.id); };
  menuMusic();
}
function pestWord(k, n) { const nm = PESTS[k].name.toLowerCase(); if (k === 'badger') return 'Old Brock'; if (k === 'mouse') return n > 1 ? 'field mice' : nm; return n > 1 ? nm + 's' : nm; }
const CROP_NAME = (id) => (id === 'marrow' ? 'giant marrow' : (Object.values(CROPS).find((c) => c.id === id) || { name: id }).name.toLowerCase());
$('resAgain').addEventListener('click', () => { A.initAudio(); wipe(() => begin(briefId)); });
$('resPlots').addEventListener('click', () => { A.sfx.ui(); openPlots(); });

// DOM screens: the HUD strip, the four tabs and their panel, the Build tray,
// the inspect card and toasts.
import { TOOLS, TOOL_ORDER, DAY_SECONDS, ZEBRA, PAL, TILE } from './data.js';
import { habitatInfo, idx } from './grid.js';
import { mood } from './herd.js';
import { drawPortrait } from './zebra.js';
import { drawFence, drawTrough, drawTrails } from './scenery.js';
import { S } from './world.js';

const $ = (id) => document.getElementById(id);
export const UI = { tab: null, onTool: null, onRemove: null, onFollow: null, onUndo: null, onSelect: null, onDone: null };

const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

// ---------- HUD ----------
let lastMoney = null;
export function updateHud() {
  const m = S.park.money;
  if (m !== lastMoney) {
    $('money').textContent = money(m);
    if (lastMoney !== null && m < lastMoney) { const ch = $('money').parentElement; ch.classList.remove('flash'); void ch.offsetWidth; ch.classList.add('flash'); }
    lastMoney = m;
  }
  const n = S.herd.animals.length;
  $('animalCount').innerHTML = `${n} <em>animals</em>`;
  const day = 1 + Math.floor(S.time / DAY_SECONDS);
  const dl = `DRY SEASON · DAY ${day}`;
  if ($('dayLabel').textContent !== dl) $('dayLabel').textContent = dl;
  document.querySelectorAll('.speeds [data-speed]').forEach((b) => b.classList.toggle('on', +b.dataset.speed === S.speed));
  if (S.sel && S.sel.kind === 'animal' && $('card').classList.contains('show')) refreshAnimalBars();
  if (UI.tab === 'animals') refreshAnimalList();
  if (UI.tab === 'build') refreshTray();
}

// ---------- toast ----------
let toastT = 0;
export function toast(msg, bad = false, ms = 1600) {
  const t = $('toast');
  t.textContent = msg; t.classList.toggle('bad', bad);
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- tabs and panel ----------
export function setTab(tab) {
  UI.tab = UI.tab === tab ? null : tab;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === UI.tab));
  const p = $('panel');
  p.classList.remove('show'); $('tray').classList.remove('show');
  if (UI.tab !== 'build' && S.tool) UI.onTool?.(null);
  if (!UI.tab) return;
  if (UI.tab === 'build') { buildTray(); $('tray').classList.add('show'); }
  else {
    p.innerHTML = panelHtml(UI.tab);
    p.classList.add('show');
    if (UI.tab === 'animals') { animalListPics(); p.querySelectorAll('[data-aid]').forEach((b) => b.addEventListener('click', () => UI.onSelect?.(S.herd.animals.find((a) => a.id === +b.dataset.aid)))); }
  }
  document.body.classList.toggle('building', UI.tab === 'build');
}

function panelHtml(tab) {
  if (tab === 'animals') {
    const as = S.herd.animals;
    return `<h3>Animals · ${as.length}</h3><p>Grassland Plains: ${as.filter((a) => !a.foal).length} plains zebras and ${as.filter((a) => a.foal).length} foal.</p>
      <div class="alist">${as.map((a) => `<button type="button" data-aid="${a.id}"><canvas width="96" height="80" data-pic="${a.id}"></canvas><span>${a.name}<small>${a.foal ? 'Foal' : a.sex === 'm' ? 'Stallion' : 'Mare'} · <span data-mood="${a.id}"></span></small></span><span class="mini"><span style="--c:${PAL.ok}" data-h="${a.id}"></span><span style="--c:${PAL.water}" data-t="${a.id}"></span></span></button>`).join('')}</div>`;
  }
  if (tab === 'visitors') return `<h3>Visitors</h3><p>The gate opens in a later build. Visitors will walk your trails, stop to watch the animals, and pay the bills.</p><p>For now the trails are yours to lay out.</p>`;
  if (tab === 'money') return `<h3>Money</h3><p>Balance: <b>${money(S.park.money)}</b></p><p>Building costs money now. Tickets, the kiosk, wages and the season's books arrive with the visitors.</p>`;
  if (tab === 'build') return `<h3>Build</h3><p>Drag a piece onto the map. Keep dragging to lay a straight row of trail or fence. Two fingers still pan and zoom.</p><p>Close a ring of fence to make a habitat.</p>`;
  return '';
}
function animalListPics() {
  document.querySelectorAll('canvas[data-pic]').forEach((k) => {
    const a = S.herd.animals.find((b) => b.id === +k.dataset.pic);
    const c = k.getContext('2d'); c.clearRect(0, 0, k.width, k.height);
    if (a) drawPortrait(c, a, k.width, k.height);
  });
  refreshAnimalList();
}
function refreshAnimalList() {
  for (const a of S.herd.animals) {
    const m = document.querySelector(`[data-mood="${a.id}"]`); if (m) m.textContent = mood(a).word;
    const h = document.querySelector(`[data-h="${a.id}"]`); if (h) h.style.setProperty('--v', Math.round(a.hunger * 100) + '%');
    const t = document.querySelector(`[data-t="${a.id}"]`); if (t) t.style.setProperty('--v', Math.round(a.thirst * 100) + '%');
  }
}

// ---------- the Build tray ----------
function toolIcon(k, id) {
  const c = k.getContext('2d'), w = k.width, h = k.height;
  c.clearRect(0, 0, w, h);
  c.save();
  const sc = h / 40; c.scale(sc, sc);
  const W = w / sc;
  if (id === 'path') {
    const fake = { w: 3, h: 1, build: new Uint8Array([1, 1, 1]), terrain: new Uint8Array(3), scen: new Uint8Array(3), variant: new Uint8Array(3) };
    c.translate(W / 2 - 48, 4); drawTrails(c, fake, { tx0: 0, ty0: 0, tx1: 2, ty1: 0 });
  } else if (id === 'fence') {
    const fake = { w: 3, h: 1, build: new Uint8Array([2, 2, 2]) };
    c.translate(W / 2 - 48, 6); for (let x = 0; x < 3; x++) drawFence(c, fake, x, 0);
  } else if (id === 'trough') { c.translate(W / 2 - 32, 4); drawTrough(c, { x: 0, y: 0, w: 2, h: 1 }, 0); }
  c.restore();
}
function buildTray() {
  const t = $('tray');
  t.innerHTML = TOOL_ORDER.map((id) => `<button type="button" class="tool" data-tool="${id}"><canvas width="174" height="96"></canvas><span>${TOOLS[id].name}</span><small>$${TOOLS[id].cost}</small></button>`).join('')
    + `<button type="button" class="pill cream tbtn" id="undoBtn">↶ Undo</button>`;
  t.querySelectorAll('.tool').forEach((b) => toolIcon(b.querySelector('canvas'), b.dataset.tool));
  $('undoBtn').addEventListener('click', () => UI.onUndo?.());
  refreshTray();
}
export function refreshTray() {
  document.querySelectorAll('#tray .tool').forEach((b) => {
    b.classList.toggle('on', S.tool === b.dataset.tool);
    b.classList.toggle('poor', S.park.money < TOOLS[b.dataset.tool].cost);
  });
  const u = $('undoBtn'); if (u) u.disabled = !S.park.undo.length;
}

// ---------- the inspect card ----------
const NAMES = { fence: 'Fence', path: 'Trail', trough: 'Water trough', bridge: 'Footbridge', tree: 'Umbrella thorn', bush: 'Raisin bush', rock: 'Boulder', water: 'Water' };
const BLURB = {
  fence: 'Part of a habitat wall. Animals stay inside a closed ring of fence.',
  path: 'Visitors and keepers will walk the trails.',
  trough: 'Fresh water. Zebras drink here when they are thirsty.',
  bridge: 'The old footbridge over the river. It stays.',
  tree: 'An acacia with a flat crown: shade for animals and, later, visitors.',
  bush: 'A shrub with sweet berries. Clear it to build here (later).',
  rock: 'A sun-warmed boulder.',
  water: 'River water: the zebras drink at its edge.',
};
export function openCard(sel) {
  const c = $('card');
  c.innerHTML = cardHtml(sel);
  c.classList.add('show');
  document.body.classList.add('carding');
  c.querySelector('.cx')?.addEventListener('click', () => UI.onSelect?.(null));
  if (sel.kind === 'animal') {
    const k = c.querySelector('canvas.pic'); drawPortrait(k.getContext('2d'), sel.a, k.width, k.height);
    c.querySelector('[data-act=follow]')?.addEventListener('click', () => UI.onFollow?.(sel.a));
    refreshAnimalBars();
  } else {
    const k = c.querySelector('canvas.pic');
    if (k) thingIcon(k, sel.kind);
    c.querySelector('[data-act=remove]')?.addEventListener('click', () => UI.onRemove?.(sel));
  }
}
export function closeCard() { $('card').classList.remove('show'); document.body.classList.remove('carding'); }
function thingIcon(k, kind) {
  const c = k.getContext('2d'); c.clearRect(0, 0, k.width, k.height);
  c.save(); c.scale(k.width / 66, k.height / 56);
  if (kind === 'trough') { c.translate(1, 18); drawTrough(c, { x: 0, y: 0, w: 2, h: 1 }, 0); }
  else if (kind === 'fence') { const f = { w: 2, h: 1, build: new Uint8Array([2, 2]) }; c.translate(2, 24); drawFence(c, f, 0, 0); drawFence(c, f, 1, 0); }
  else if (kind === 'path' || kind === 'bridge') { const f = { w: 2, h: 1, build: new Uint8Array([1, 1]), terrain: new Uint8Array(2), scen: new Uint8Array(2), variant: new Uint8Array(2) }; c.translate(1, 12); drawTrails(c, f, { tx0: 0, ty0: 0, tx1: 1, ty1: 0 }); }
  c.restore();
}
function cardHtml(sel) {
  if (sel.kind === 'animal') {
    const a = sel.a;
    const age = a.foal ? `${Math.max(1, Math.round(a.age * 12))} months` : `${a.age} yrs`;
    return `<button class="cx" type="button" aria-label="Close">✕</button>
      <div class="chead"><canvas class="pic" width="132" height="112"></canvas><div><h3>${a.name}</h3><div class="sub">Plains zebra · ${a.foal ? 'foal' : a.sex === 'm' ? 'stallion' : 'mare'} · ${age}</div><span class="badge">${a.foal ? 'Born at the sanctuary' : 'Founding herd'}</span></div></div>
      <div class="bars">
        <span>Hunger</span><div class="bar"><b data-bar="hunger" style="--c:#7fc24a"></b></div>
        <span>Thirst</span><div class="bar"><b data-bar="thirst" style="--c:#3fa7c9"></b></div>
        <span>Shade</span><div class="bar"><b data-bar="shade" style="--c:#f6cf6a"></b></div>
        <span>Herd</span><div class="bar"><b data-bar="herd" style="--c:#e85fa0"></b></div>
        <span>Health</span><div class="bar"><b data-bar="health" style="--c:#e0533d"></b></div>
      </div>
      <div class="moodline">Mood: <b data-mood-word></b> · <span data-doing></span></div>
      <div class="cbtns"><button class="pill" data-act="follow" type="button">Follow</button><button class="pill purple" type="button" disabled>Story</button></div>
      <div class="cnote">Needs and care deepen in the next build.</div>`;
  }
  const name = NAMES[sel.kind] || 'Ground';
  const t = TOOLS[sel.kind];
  const canRemove = !!t;
  return `<button class="cx" type="button" aria-label="Close">✕</button>
    <div class="chead">${['trough', 'fence', 'path', 'bridge'].includes(sel.kind) ? '<canvas class="pic" width="132" height="112"></canvas>' : ''}<div><h3>${name}</h3>${t ? `<div class="sub">Cost $${t.cost} · removing gives back $${Math.round(t.cost / 2)}</div>` : ''}</div></div>
    <p class="moodline">${BLURB[sel.kind] || ''}</p>
    ${canRemove ? '<div class="cbtns"><button class="pill red" data-act="remove" type="button">Remove</button></div>' : ''}`;
}
const DOING = { idle: 'standing easy', walk: 'wandering', run: 'galloping', graze: 'grazing', drink: 'drinking', alert: 'on the lookout', groom: 'grooming a friend' };
export function refreshAnimalBars() {
  const a = S.sel?.a; if (!a) return;
  const c = $('card');
  const info = S.herd.info, shade = Math.min(1, info.shade.length / 10);
  const vals = { hunger: a.hunger, thirst: a.thirst, shade: 0.35 + shade * 0.6, herd: Math.min(1, (S.herd.animals.length - 1) / 6), health: 0.96 };
  for (const [k, v] of Object.entries(vals)) { const b = c.querySelector(`[data-bar=${k}]`); if (b) b.style.width = Math.round(v * 100) + '%'; }
  const m = mood(a), w = c.querySelector('[data-mood-word]');
  if (w) { w.textContent = m.word; w.className = m.tone; }
  const d = c.querySelector('[data-doing]'); if (d) d.textContent = DOING[a.state] || '';
}

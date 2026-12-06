// The DOM around the canvas: HUD chips, the inspect and seed cards, the
// row card in the plan view, the pull meter, toasts and the week card.
import { CROPS, WEEDS, MONTH_SHORT, P, BEDS } from './data.js';
import { partOfMonth, monthOf, clampWeek } from './weather.js';
import { stageName, heightOf, weeksToNext, stageIndex } from './crops.js';
import { couchNear, pullSpan } from './weeds.js';
import { bedAt, bedState } from './plot.js';
import { toneColor } from './week.js';

export const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// ---------- HUD ----------
export function updateHud(S, mode) {
  $('date').textContent = `Sat · Week ${S.week} · ${partOfMonth(S.week)}`;
  const t = S.last ? S.last.days[6].t : 5, wet = S.last && S.last.days.slice(4).some((d) => d.rain);
  $('wx').textContent = `${Math.round(t)}°C · soil ${S.soilT.toFixed(1)}°C · ${wet ? 'wet' : 'dry'}`;
  $('wxIcon').className = t < 5 ? 'cold' : wet ? 'wet' : '';
  const v = S.visit, dp = v.day / v.dayMax, ep = v.energy / 100;
  $('dayFill').style.width = `${Math.round(dp * 100)}%`; $('dayFill').classList.toggle('low', dp < 0.15);
  $('enFill').style.width = `${Math.round(ep * 100)}%`; $('enFill').classList.toggle('low', ep < 0.15);
  $('coins').textContent = S.coins;
  $('viewPlan').classList.toggle('on', mode === 'plan'); $('viewSide').classList.toggle('on', mode === 'side');
  $('goHome').classList.toggle('nudge', v.day <= 0 || v.energy <= 0);
}

let toastT = 0;
export function toast(msg, bad = false, ms = 2600) {
  const el = $('toast'); el.textContent = msg; el.classList.toggle('bad', bad); el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms);
}

// ---------- cards ----------
export function showCard(title, sub, body) {
  const el = $('card');
  el.innerHTML = `<div class="hd"><div style="flex:1"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div><button class="x" type="button" aria-label="Close">✕</button></div><div class="bd">${body}</div>`;
  el.classList.add('show');
  el.querySelector('.x').addEventListener('click', closeCard);
}
export function closeCard() { $('card').classList.remove('show'); $('card').dataset.kind = ''; }
const kv = (rows) => `<div class="kv">${rows.map(([k, v, c]) => `<span><i style="--c:${c || '#d8c9a2'}"></i>${esc(k)}</span><em>${esc(v)}</em>`).join('')}</div>`;
const moistWord = (m) => (m < 0.15 ? 'parched' : m < 0.3 ? 'dry' : m < 0.82 ? 'moist' : 'waterlogged');
const level = (v) => (v < 0.35 ? 'poor' : v < 0.6 ? 'fair' : 'good');
export function windowText(sow) { return sow.map(([a, b]) => `${MONTH_SHORT[monthOf(a)]} – ${MONTH_SHORT[monthOf(b)]}`).join(', '); }
export const inWindow = (k, week) => k.sow.some(([a, b]) => clampWeek(week) >= a && clampWeek(week) <= b);

export function plantCard(S, p) {
  const k = CROPS[p.crop], cell = S.cells[p.y * 50 + Math.floor(p.x)], si = stageIndex(p);
  const airT = S.last ? S.last.days.reduce((a, d) => a + d.t, 0) / 7 : 6;
  const next = weeksToNext(p, si <= 1 ? S.soilT : airT);
  const nextName = k.stages[si + 1]?.name.toLowerCase();
  const sown = p.sown < 0 ? 'Ada sowed it in November' : `Week ${clampWeek(p.sown)} (${partOfMonth(p.sown)})`;
  const rows = [
    ['Stage', stageName(p), P.good],
    ['Height', si >= 2 ? `${Math.round(heightOf(p))} cm` : 'below ground', P.bean],
    ['Sown', sown],
    ['Next', next ? `${nextName} in ~${next} wk` : '—'],
    ['Soil', `${moistWord(cell.moist)} · ${level(cell.fert)}`, cell.moist < 0.3 ? P.warn : P.water],
  ];
  let tip = '';
  if (si <= 1 && S.soilT < k.minSoil) tip = `<div class="tip">Soil ${S.soilT.toFixed(1)}°C: beans wait for 5°C to come up</div>`;
  else if (couchNear(S, p.x, p.y) > 0.4) tip = '<div class="tip bad">Couch is crowding it: pull the grass out</div>';
  else if (p.nip) tip = '<div class="tip">Frost nipped the top; it will shoot again</div>';
  else if (si >= 3) tip = `<p>${k.rootNote}</p>`;
  showCard(`${k.name} · ${k.variety}`, k.family, kv(rows) + tip);
  $('card').dataset.kind = 'plant';
}

export function couchCard(S, kk, sx) {
  const W = WEEDS.couch, sp = pullSpan(S, kk, sx ?? (kk.x0 + kk.x1) / 2);
  const rows = [
    ['Root run', `${Math.round((kk.x1 - kk.x0) * 50)} cm`, P.root],
    ['Depth', `${Math.round(kk.depth)} cm`],
    ['Shoots', kk.shoots.length ? `${kk.shoots.length}` : 'none yet', P.couch],
    ['Soil here', sp.loose ? 'loosened: it will come out whole' : 'firm: it will snap', sp.loose ? P.good : P.bad],
  ];
  const tip = kk.snapped ? `<div class="tip bad">Snapped root: shoots again in ${kk.snapped} wk</div>` : `<div class="tip">${W.tip}</div>`;
  showCard(W.name, W.kind, kv(rows) + tip);
  $('card').dataset.kind = 'couch';
}

export function soilCard(S, x, y) {
  const cell = S.cells[y * 50 + x], b = bedAt(x, y);
  if (!b) { showCard(cell.kind === 'grass' ? 'Grass path' : cell.kind[0].toUpperCase() + cell.kind.slice(1), 'Not for digging', '<p>Keep the paths mown and the edges cut: the committee notices.</p>'); return; }
  const state = { turf: 'Turf: dig it over first', rough: 'Rough: fork it again', dug: cell.loose > 0 ? 'Dug and loose' : 'Dug' }[cell.state];
  const rows = [
    ['Ground', state, cell.state === 'dug' ? P.good : P.warn],
    ['Moisture', moistWord(cell.moist), P.water],
    ['Fertility', level(cell.fert), P.good],
    ['Crumb', level(cell.struct), P.soil],
    ['Soil temp', `${S.soilT.toFixed(1)}°C`, P.accent],
  ];
  showCard(`Bed ${b.id} · row ${y - b.y0 + 1}`, `${Math.round((x - b.x0) * 50)}–${Math.round((x - b.x0 + 1) * 50)} cm along`, kv(rows) + (cell.moist > 0.85 ? '<div class="tip bad">Too wet to dig well: it spoils the crumb</div>' : ''));
  $('card').dataset.kind = 'soil';
}

export function seedCard(S, crop = 'bean') {
  const k = CROPS[crop], ok = inWindow(k, S.week), warm = S.soilT >= k.minSoil;
  const rows = [
    ['Sow', windowText(k.sow), ok ? P.good : P.bad],
    ['Soil temp', `${S.soilT.toFixed(1)}°C, needs ${k.minSoil}°C`, warm ? P.good : P.accent],
    ['Comes up', 'in 2 – 3 weeks', '#d8c9a2'],
    ['Crop', 'Jun – Jul (autumn: May)', '#d8c9a2'],
    ['Family', `${k.family}: rotate`, '#d8c9a2'],
    ['Seeds left', `${S.inv[crop] || 0}`, P.bean],
  ];
  const how = !ok ? '<div class="tip bad">Out of season: they may struggle</div>' : '<div class="tip">Drag along a dug row for a drill, then again to sow</div>';
  showCard(`${k.name} · ${k.variety}`, `Sowing now: a ${k.depth} cm drill`, kv(rows) + how);
  $('card').dataset.kind = 'seed';
}

// ---------- the row card (plan view) ----------
export function rowCard(S, sel, onSide) {
  const el = $('rowCard');
  if (!sel) { el.classList.remove('show'); return; }
  const b = sel.bed, st = bedState(S, b), row = sel.y - b.y0 + 1;
  const plants = S.plants.filter((p) => p.y === sel.y && p.x >= b.x0 && p.x < b.x1 + 1);
  const couch = S.couch.filter((k) => k.y === sel.y && k.x1 > b.x0 && k.x0 < b.x1 + 1);
  let what = plants.length ? `${plants.length} ${CROPS[plants[0].crop].name.toLowerCase()}${plants.length > 1 ? 's' : ''} · ${stageName(plants[0]).toLowerCase()}` : st.dug >= 0.99 ? 'Dug, ready to sow' : st.dug > 0 ? 'Part dug' : 'Uncleared turf';
  if (couch.length) what += ` · couch in ${couch.length} place${couch.length > 1 ? 's' : ''}`;
  el.innerHTML = `<div class="bd"><h3>Bed ${b.id} · row ${row}</h3><p>${esc(what)}</p><div class="acts"><button class="pill go" type="button" id="toSide">Side view ▸</button></div></div>`;
  el.classList.add('show');
  $('toSide').addEventListener('click', onSide);
}

// ---------- the pull meter ----------
export function meter(show, prog = 0, tension = 0) {
  const el = $('meter');
  el.classList.toggle('show', show);
  if (!show) return;
  el.querySelector('.mtrack i').style.width = `${Math.round(prog * 100)}%`;
  $('mNeedle').style.left = `${Math.min(100, tension * 80)}%`;
  $('mPct').textContent = `${Math.round(prog * 100)}%`;
  $('mPct').style.color = tension > 0.8 ? P.bad : P.good;
}

// ---------- the week card ----------
function dayIcon(d) {
  const k = document.createElement('canvas'), s = 2; k.width = 26 * s; k.height = 22 * s;
  const c = k.getContext('2d'); c.scale(s, s); c.lineWidth = 1.6; c.strokeStyle = P.ink; c.lineJoin = 'round';
  const cloud = (x, y) => { c.beginPath(); c.ellipse(x, y, 9, 5.5, 0, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.stroke(); };
  if (d.sym === 'sun') { c.beginPath(); c.arc(13, 11, 7, 0, Math.PI * 2); c.fillStyle = '#f6c64a'; c.fill(); c.stroke(); }
  else if (d.sym === 'cloud') { c.beginPath(); c.arc(9, 9, 5, 0, Math.PI * 2); c.fillStyle = '#f6c64a'; c.fill(); c.stroke(); cloud(15, 13); }
  else if (d.sym === 'rain') { cloud(13, 8); c.strokeStyle = P.water; c.lineWidth = 1.8; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(8 + i * 5, 15); c.lineTo(6 + i * 5, 20); c.stroke(); } }
  else { c.strokeStyle = P.water; c.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; c.beginPath(); c.moveTo(13 - Math.cos(a) * 8, 11 - Math.sin(a) * 8); c.lineTo(13 + Math.cos(a) * 8, 11 + Math.sin(a) * 8); c.stroke(); } }
  return k;
}
export function showWeek(r, onGo) {
  $('wkWeeks').textContent = `Week ${r.from} → ${r.to}`;
  const days = $('wkDays'); days.innerHTML = '';
  r.days.forEach((d, i) => {
    const el = document.createElement('div'); el.className = `day${d.sym === 'frost' ? ' frost' : ''}`;
    el.innerHTML = `<span>${DAYS[i]}</span>`; el.appendChild(dayIcon(d));
    const t = document.createElement('span'); t.textContent = `${Math.round(d.t)}°`; el.appendChild(t);
    days.appendChild(el);
  });
  const lines = r.lines.length ? r.lines : [{ tone: 'info', who: 'A quiet week', what: 'nothing much changed' }];
  $('wkLines').innerHTML = lines.map((l) => `<div class="ln"><i class="${l.tone}" style="--c:${toneColor(l.tone)}"></i><b>${esc(l.who)}</b><span>${esc(l.what)}</span></div>`).join('');
  const c = r.committee, wk = c.weeks === 0 ? 'this week' : `in ${c.weeks} week${c.weeks > 1 ? 's' : ''}`;
  $('wkCommittee').innerHTML = `Committee walk-round ${wk}<small>${c.beds >= c.need ? `${c.beds} of ${c.of} beds worked: Gwen will nod` : `${c.beds} of ${c.of} beds worked: year one asks for ${c.need}`}</small>`;
  $('week').classList.add('show');
  $('wkGo').onclick = () => { $('week').classList.remove('show'); onGo(); };
}
export const bedsList = BEDS;

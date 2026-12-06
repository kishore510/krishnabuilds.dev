// The DOM around the canvas: HUD chips, the inspect and seed cards, the
// row card in the plan view, the pull meter, toasts and the week card.
import { CROPS, CROP_ORDER, WEEDS, P, BEDS, WATER, TRAY } from './data.js';
import { partOfMonth, clampWeek } from './weather.js';
import { stageName, heightOf, weeksToNext, stageIndex, conditionWord, sowAdvice, windowText, indexOfStage } from './crops.js';
import { couchNear, pullSpan, weedsNear, weedStageName, weedStageIndex, weedHeight } from './weeds.js';
import { bedAt, bedState, crowdOf, trayStage, trayReady, trayLeggy } from './plot.js';
import { toneColor } from './week.js';

export const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// ---------- HUD ----------
export function updateHud(S, mode, tool) {
  $('date').textContent = `Sat · Week ${S.week} · ${partOfMonth(S.week)}`;
  const t = S.last ? S.last.days[6].t : 5, wet = S.last && S.last.days.slice(4).some((d) => d.rain);
  $('wx').textContent = `${Math.round(t)}°C · soil ${S.soilT.toFixed(1)}°C · ${wet ? 'wet' : 'dry'}`;
  $('wxIcon').className = t < 5 ? 'cold' : wet ? 'wet' : '';
  const v = S.visit, dp = v.day / v.dayMax, ep = v.energy / 100;
  $('dayFill').style.width = `${Math.round(dp * 100)}%`; $('dayFill').classList.toggle('low', dp < 0.15);
  $('enFill').style.width = `${Math.round(ep * 100)}%`; $('enFill').classList.toggle('low', ep < 0.15);
  $('coins').textContent = S.coins.toFixed(2);
  $('canChip').classList.toggle('show', mode === 'side' && tool === 'can');
  $('canL').textContent = `${Math.round(S.can)} L`;
  $('buttL').textContent = `butt ${Math.round(S.butt * WATER.butt)} L`;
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

export function plantCard(S, p) {
  const k = CROPS[p.crop], cell = S.cells[p.y * 50 + Math.floor(p.x)], si = stageIndex(p);
  const airT = S.last ? S.last.days.reduce((a, d) => a + d.t, 0) / 7 : 6;
  const next = weeksToNext(p, si <= 1 ? S.soilT : airT);
  const nextName = k.stages[si + 1]?.name.toLowerCase();
  const sown = p.sown < 0 ? 'Ada sowed it in November' : `Week ${clampWeek(p.sown)} (${partOfMonth(p.sown)})${p.moved ? ', planted out' : ''}`;
  const cond = conditionWord(p);
  const rows = [
    ['Stage', stageName(p), p.bolt ? P.bad : P.good],
    ['Height', si >= 2 ? `${Math.round(heightOf(p))} cm` : 'below ground', k.col],
    ['Sown', sown],
    ['Next', next ? `${nextName} in ~${next} wk` : '—'],
    ['Soil', `${moistWord(cell.moist)} · ${level(cell.fert)}`, cell.moist < WATER.wiltAt ? P.warn : P.water],
  ];
  if (cond && si >= 2) rows.push(['Doing', cond, p.q > 0.55 ? P.good : p.q > 0.35 ? P.warn : P.bad]);
  let tip = '';
  const crowd = crowdOf(S, p), weeds = weedsNear(S, p.x, p.y);
  if (si <= 1 && S.soilT < k.minSoil) tip = `<div class="tip">Soil ${S.soilT.toFixed(1)}°C: it waits for ${k.minSoil}°C to come up</div>`;
  else if (p.bolt) tip = `<div class="tip bad">${k.bolt.length ? 'It has bolted: running to seed. Pull it and sow again.' : 'Going over: clear it for the next crop.'}</div>`;
  else if (cell.moist < WATER.parched) tip = '<div class="tip bad">Parched and wilting: water it today</div>';
  else if (cell.moist < WATER.wiltAt && si >= 2) tip = '<div class="tip">Drooping: the soil is dry. Water the row.</div>';
  else if (crowd > 1 && si <= indexOfStage(p.crop, 'young')) tip = `<div class="tip">Crowded: thin to one every ${Math.round(k.spacing * 50)} cm. Pull the extras.</div>`;
  else if (weeds > 0.4) tip = '<div class="tip bad">Weeds are crowding it: hoe or pull them</div>';
  else if (p.shock) tip = '<div class="tip">Just moved: it sulks a week before it grows on</div>';
  else if (p.nip) tip = '<div class="tip">Frost nipped the top; it will shoot again</div>';
  else if (si >= 3) tip = `<p>${esc(k.rootNote)}</p>`;
  showCard(`${k.name} · ${k.variety}`, k.family, kv(rows) + tip);
  $('card').dataset.kind = 'plant';
}

export function weedCard(S, w) {
  const K = WEEDS[w.kind], cell = S.cells[w.y * 50 + Math.floor(w.x)];
  const rows = [
    ['Stage', weedStageName(w), w.stage === 'seeding' ? P.bad : P.couch],
    ['Height', w.top ? `${Math.round(weedHeight(w))} cm` : '—'],
  ];
  if (!K.annual) rows.push(['Root', `${Math.round(w.root || K.root)} cm${w.kind === 'bindweed' ? `, vigour ${Math.round(w.vigor * 100)}%` : ''}`, P.root]);
  rows.push(['Soil here', cell.loose > 0 ? 'loosened' : 'firm', cell.loose > 0 ? P.good : P.warn]);
  const warn = w.stage === 'seeding' ? (K.pops ? 'Ripe pods: pulling it now flings seed' : 'Seeding now: get it out before it spreads more') : w.stage === 'flowering' ? 'In flower: it seeds soon' : '';
  showCard(K.name, K.kind, kv(rows) + (warn ? `<div class="tip bad">${esc(warn)}</div>` : '') + `<div class="tip">${esc(K.tip)}</div>`);
  $('card').dataset.kind = 'weed';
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

// the sow tool's card: pick a seed from the tin, see if now is a good time
export function seedCard(S, crop, h) {
  const k = CROPS[crop], adv = sowAdvice(crop, S.week, S.soilT, false);
  const have = CROP_ORDER.filter((c) => (S.inv[c] || 0) > 0 || c === crop);
  const chips = have.map((c) => `<button type="button" class="seedChip${c === crop ? ' on' : ''}" data-crop="${c}"><i style="--c:${CROPS[c].col}"></i>${esc(CROPS[c].name)}</button>`).join('');
  const rows = [
    ['Sow', windowText(k.sow), toneColor(adv.tone)],
    ['Soil temp', `${S.soilT.toFixed(1)}°C, needs ${k.minSoil}°C`, S.soilT >= k.minSoil ? P.good : P.warn],
    ['Comes up', k.up],
    ['Crop', k.crop],
    ['Family', `${k.family}: rotate`],
    ['Seeds left', `${S.inv[crop] || 0}`, k.col],
  ];
  let body = `<div class="seeds">${chips}</div>` + kv(rows) + `<div class="tip ${adv.tone === 'good' ? 'ok' : adv.tone === 'bad' ? 'bad' : ''}">${esc(adv.text)}</div>`;
  body += `<p class="note">${esc(k.sowNote)}</p>`;
  if (k.tray) {
    const ta = sowAdvice(crop, S.week, S.soilT, true);
    body += `<div class="acts"><button class="pill" type="button" id="trayBtn">Sow a tray in the shed</button></div><p class="note">${esc(ta.text)} (shed: ${windowText(k.tray)})</p>`;
  }
  showCard(`${k.name} · ${k.variety}`, `Drag along a dug row for a ${k.depth} cm drill, then again to sow`, body);
  $('card').dataset.kind = 'seed';
  $('card').querySelectorAll('.seedChip').forEach((b) => b.addEventListener('click', () => h.pick(b.dataset.crop)));
  $('trayBtn')?.addEventListener('click', () => h.tray(crop));
}

// ---------- the side panel: the seed tin and the diary ----------
export function openPanel(S, tab, h) {
  const el = $('panel');
  const tabs = `<div class="tabs" role="tablist"><button type="button" role="tab" data-tab="seeds" class="${tab === 'seeds' ? 'on' : ''}">Seed tin</button><button type="button" role="tab" data-tab="diary" class="${tab === 'diary' ? 'on' : ''}">Diary</button><button class="x" type="button" aria-label="Close">✕</button></div>`;
  el.innerHTML = tabs + `<div class="bd">${tab === 'seeds' ? seedTin(S) : diary(S)}</div>`;
  el.classList.add('show'); el.dataset.tab = tab;
  el.querySelector('.x').addEventListener('click', closePanel);
  el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => openPanel(S, b.dataset.tab, h)));
  el.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => { h.buy(b.dataset.buy); openPanel(S, 'seeds', h); }));
  el.querySelectorAll('[data-sow]').forEach((b) => b.addEventListener('click', () => h.sow(b.dataset.sow)));
  el.querySelectorAll('[data-out]').forEach((b) => b.addEventListener('click', () => h.plantOut(+b.dataset.out)));
}
export function closePanel() { $('panel').classList.remove('show'); }
function seedTin(S) {
  let html = `<p class="note">£${S.coins.toFixed(2)} to spend · ${S.mulch} barrow${S.mulch === 1 ? '' : 's'} of mulch</p>`;
  if (S.trays.length) {
    html += '<h4>In the shed</h4>';
    for (const t of S.trays) {
      const k = CROPS[t.crop], ready = trayReady(t), leggy = trayLeggy(t), st = k.stages[trayStage(t)].name.toLowerCase();
      html += `<div class="tin"><i style="--c:${k.col}"></i><span><b>${esc(k.name)}</b> tray · ${t.n} plants<small>${leggy ? 'Leggy: plant them out now' : ready ? 'Ready to plant out' : `${esc(st)}: not ready yet`}</small></span>${ready ? `<button class="pill go sm" type="button" data-out="${t.id}">Plant out</button>` : ''}</div>`;
    }
  }
  html += '<h4>Packets</h4>';
  for (const c of CROP_ORDER) {
    const k = CROPS[c], adv = sowAdvice(c, S.week, S.soilT, false), n = S.inv[c] || 0;
    const tone = adv.tone === 'good' ? 'Sow now' : adv.text.startsWith('Late') ? 'Late' : adv.text.startsWith('Frost') ? 'After frost' : 'Not yet';
    html += `<div class="tin"><i style="--c:${k.col}"></i><span><b>${esc(k.name)}</b> · ${n}<small><em class="t ${adv.tone}">${tone}</em> ${windowText(k.sow)}${k.tray ? ` · tray ${windowText(k.tray)}` : ''}</small></span>`
      + (n > 0 ? `<button class="pill sm" type="button" data-sow="${c}">Sow</button>` : '')
      + `<button class="pill sm" type="button" data-buy="${c}" ${S.coins < k.price ? 'disabled' : ''}>£${k.price.toFixed(2)}</button></div>`;
  }
  return html;
}
function diary(S) {
  if (!S.log.length) return '<p class="note">Nothing written yet. Go home at the end of a visit and the week goes in here.</p>';
  return S.log.slice().reverse().map((e) => {
    const sp = e.spell === 'dry' ? ' · dry spell' : e.spell === 'wet' ? ' · wet spell' : '';
    const lines = e.lines.length ? e.lines.map((l) => `<li>${esc(l)}</li>`).join('') : '<li>A quiet week</li>';
    return `<div class="entry"><b>Week ${e.week} · ${esc(partOfMonth(e.week))}${e.year > 1 ? ` · year ${e.year}` : ''}</b><small>${e.t}°C · ${Math.round(e.rain)} mm rain${sp}</small><ul>${lines}</ul></div>`;
  }).join('');
}

// ---------- the row card (plan view) ----------
export function rowCard(S, sel, h) {
  const el = $('rowCard');
  if (!sel) { el.classList.remove('show'); return; }
  const b = sel.bed, row = sel.y - b.y0 + 1, st = bedState(S, b);
  const plants = S.plants.filter((p) => p.y === sel.y && p.x >= b.x0 && p.x < b.x1 + 1);
  const couch = S.couch.filter((k) => k.y === sel.y && k.x1 > b.x0 && k.x0 < b.x1 + 1);
  const weeds = S.weeds.filter((w) => w.y === sel.y && w.top && w.x >= b.x0 && w.x < b.x1 + 1);
  const cells = []; for (let x = b.x0; x <= b.x1; x++) cells.push(S.cells[sel.y * 50 + x]);
  const dug = cells.filter((c) => c.state === 'dug').length / cells.length, moist = cells.reduce((a, c) => a + c.moist, 0) / cells.length;
  const kinds = [...new Set(plants.map((p) => p.crop))];
  let what = plants.length ? kinds.map((c) => { const n = plants.filter((p) => p.crop === c); return `${n.length} ${CROPS[c].name.toLowerCase()} · ${stageName(n[0]).toLowerCase()}`; }).join(', ') : dug >= 0.99 ? 'Dug, ready to sow' : dug > 0 ? 'Part dug' : 'Uncleared turf';
  const bits = [];
  if (couch.length) bits.push(`couch in ${couch.length} place${couch.length > 1 ? 's' : ''}`);
  if (weeds.length) bits.push(`${weeds.length} weed${weeds.length > 1 ? 's' : ''}`);
  if (dug > 0) bits.push(moistWord(moist));
  if (cells.some((c) => c.mulch > 0)) bits.push('mulched');
  const worked = dug > 0;
  el.innerHTML = `<div class="bd"><h3>Bed ${b.id} · row ${row}</h3><p>${esc(what)}${bits.length ? ` · ${esc(bits.join(' · '))}` : ''}</p><div class="acts">`
    + (worked ? `<button class="pill sm" type="button" data-q="water">Water</button><button class="pill sm" type="button" data-q="hoe">Hoe</button><button class="pill sm" type="button" data-q="mulch" ${S.mulch < 1 ? 'disabled' : ''}>Mulch</button>` : '')
    + `<button class="pill go" type="button" id="toSide">Side view ▸</button></div></div>`;
  el.classList.add('show');
  $('toSide').addEventListener('click', h.side);
  el.querySelectorAll('[data-q]').forEach((q) => q.addEventListener('click', () => h.quick(q.dataset.q)));
  void st;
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
  $('toast').classList.remove('show');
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

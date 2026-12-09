// The site's people and paperwork in the DOM: portraits, the chat at the
// gate as a visit starts, Gwen's letters, the year's briefing, the plot-lost
// card, Ada's tutorial bubble, the diary's goals and letters, and the cards
// for the perennials and the greenhouse.
import { FOLK, PERENNIALS, PER_PLANT, TOMATO, STRUCT, PER_SLOTS } from './data.js';
import { $, showCard } from './ui.js';
import { perIn, perStage, ageOf, settled, canPlantNow, perPickable, slotOf } from './perennials.js';
import { tomatoStage, canPlantTomatoes, tomatoPickable, hasGreenhouse } from './greenhouse.js';
import { goalList, STEP_NAMES, rentDue } from './site.js';
import { windowText } from './crops.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- portraits: four original faces, drawn in SVG ----------
const SKIN = { ada: '#f0c8a8', tomasz: '#f3cfae', gwen: '#e9bb94', ravi: '#b47a52' };
export function portrait(who) {
  const k = FOLK[who], sk = SKIN[who], ink = '#2b1a10';
  const body = `<path d="M8 64c2-14 12-19 24-19s22 5 24 19z" fill="${k.col}" stroke="${ink}" stroke-width="2.4"/>`;
  const face = `<ellipse cx="32" cy="29" rx="13" ry="14.5" fill="${sk}" stroke="${ink}" stroke-width="2.4"/><circle cx="27" cy="29" r="1.8" fill="${ink}"/><circle cx="37" cy="29" r="1.8" fill="${ink}"/><path d="M27.5 36.5q4.5 3 9 0" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`;
  const extra = {
    // Ada: a grey bun, round glasses and a cardigan collar
    ada: `<circle cx="32" cy="11" r="6.5" fill="#cfcac4" stroke="${ink}" stroke-width="2.2"/><path d="M19 27c0-10 6-14 13-14s13 4 13 14c-3-5-8-7-13-7s-10 2-13 7z" fill="#d9d4ce" stroke="${ink}" stroke-width="2.2"/><circle cx="27" cy="29" r="4.2" fill="none" stroke="${ink}" stroke-width="1.6"/><circle cx="37" cy="29" r="4.2" fill="none" stroke="${ink}" stroke-width="1.6"/><path d="M31.2 29h1.6" stroke="${ink}" stroke-width="1.6"/><path d="M24 47l8 7 8-7" fill="#fbf3df" stroke="${ink}" stroke-width="2"/>`,
    // Tomasz: a woolly hat with a bobble, stubble
    tomasz: `<path d="M18 26c0-11 6-15 14-15s14 4 14 15z" fill="#e2753a" stroke="${ink}" stroke-width="2.4"/><path d="M18 24h28" stroke="${ink}" stroke-width="2.4"/><circle cx="32" cy="9" r="3.6" fill="#fbf3df" stroke="${ink}" stroke-width="2"/><path d="M24 38q8 6 16 0" fill="none" stroke="#8a6a5a" stroke-width="1.4" stroke-dasharray="1.5 2"/>`,
    // Gwen: short auburn hair, and her clipboard
    gwen: `<path d="M18 30c-2-12 5-18 14-18s16 6 14 18c-1-6-4-9-8-10-4 3-11 4-17 3z" fill="#a8502a" stroke="${ink}" stroke-width="2.2"/><rect x="40" y="46" width="14" height="17" rx="1.5" fill="#d9b07a" stroke="${ink}" stroke-width="2"/><rect x="43" y="44" width="8" height="4" rx="1" fill="#8a8a8a" stroke="${ink}" stroke-width="1.6"/><path d="M43 52h8M43 56h6" stroke="${ink}" stroke-width="1.4"/>`,
    // Ravi: a beekeeper's hat, veil rolled up, and a beard
    ravi: `<path d="M24 38q8 9 16 0q-2 9-8 9t-8-9z" fill="#3a2a22" stroke="${ink}" stroke-width="1.8"/><ellipse cx="32" cy="19" rx="20" ry="4.5" fill="#efe6cc" stroke="${ink}" stroke-width="2.2"/><path d="M21 18c0-8 5-11 11-11s11 3 11 11z" fill="#efe6cc" stroke="${ink}" stroke-width="2.2"/><path d="M13 21q19 6 38 0" fill="none" stroke="#7a7a7a" stroke-width="1.6" stroke-dasharray="2 1.6"/>`,
  }[who];
  return `<svg class="face" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="#fbf3df"/>${body + face + extra}</svg>`;
}

// ---------- the gate: whoever came by while you were away ----------
const LETTER_HEAD = { note: 'A friendly note', warning: 'Warning letter', notice: 'Notice to quit', lost: 'Plot 14', cleared: 'Your file', withdrawn: 'Re-inspection' };
// h: { answer(id, act) → { ok, text } }. Shows the chat one line at a time.
export function showGate(S, h, onDone) {
  const el = $('gate');
  const next = () => {
    const line = S.folk?.chat?.[0];
    if (!line) { el.classList.remove('show'); onDone?.(); return; }
    const k = FOLK[line.who], letter = line.id === 'gwen_letter', walk = letter ? S.com?.letters?.[S.com.letters.length - 1] : null;
    const acts = line.acts || [['ok', letter ? 'I have read it' : `Thanks, ${k.name}`]];
    el.querySelector('.tcard').innerHTML = (letter
      ? `<div class="letter ${esc(walk?.kind || '')}"><div class="lh"><b>Allotment Society</b><small>From the site secretary · week ${S.week}</small></div><h3>${esc(LETTER_HEAD[walk?.kind] || 'A letter')}</h3><p>${esc(line.text)}</p><p class="sig">Gwen</p></div>`
      : `<div class="say">${portrait(line.who)}<div><b>${esc(k.name)}</b><small>${esc(k.role)}</small><p>${esc(line.text)}</p></div></div>`)
      + `<div class="row">${acts.map(([a, label], i) => `<button class="btn ${i === 0 ? 'go' : 'alt sm'}" type="button" data-act="${a}">${esc(label)}</button>`).join('')}</div>`
      + (S.folk.chat.length > 1 ? `<p class="more">${S.folk.chat.length - 1} more at the gate</p>` : '');
    el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const r = h.answer(line.id, b.dataset.act);
      // still there (too tired for a favour): close, and leave it for later
      if (S.folk.chat[0] === line) { el.classList.remove('show'); onDone?.(); return; }
      if (r?.text) h.say?.(r.text, !r.ok);
      next();
    }));
  };
  if (!S.folk?.chat?.length) { onDone?.(); return; }
  el.classList.add('show');
  next();
}

// ---------- the year's briefing ----------
export function showBrief(b, onGo) {
  const el = $('brief');
  const goals = b.goals.map((g) => `<li class="${g.done ? 'done' : ''}">${esc(g.text)}</li>`).join('');
  const last = b.last ? `<p class="last">Last year, “${esc(b.last.title)}”: ${b.last.done} of ${b.last.of} goals met.</p>` : '';
  el.querySelector('.tcard').innerHTML = `<div class="bhead">${portrait('gwen')}<div><small>Year ${b.year}</small><h2>${esc(b.title)}</h2></div></div>`
    + `<p>${esc(b.text)}</p>${last}<h4>This year</h4><ul class="goals">${goals}</ul>`
    + `<p class="small">Rent £${b.rent} a year, paid at the end of December${b.step ? ` · on file: ${esc(STEP_NAMES[b.step])}` : ''}</p>`
    + '<div class="row"><button class="btn go" type="button" id="briefGo">To the plot</button></div>';
  el.classList.add('show');
  $('briefGo').onclick = () => { el.classList.remove('show'); onGo?.(); };
}

// ---------- the plot lost ----------
export function showLost(S, canRetry, h) {
  const el = $('lost'), l = S.com?.letters?.filter((q) => q.kind === 'lost').pop();
  el.querySelector('.tcard').innerHTML = `<div class="letter lost"><div class="lh"><b>Allotment Society</b><small>From the site secretary</small></div><h3>Plot 14</h3><p>${esc(l?.text || 'Plot 14 has gone back to the committee.')}</p><p class="sig">Gwen</p></div>`
    + `<p class="small">${canRetry ? 'You can take the plot back as it stood at the start of this year, with the letters wiped clean, or start afresh on a new plot.' : 'Start afresh on a new plot.'}</p>`
    + `<div class="row">${canRetry ? '<button class="btn go" type="button" id="lostRetry">Start the year again</button>' : ''}<button class="btn ${canRetry ? 'alt sm' : 'go'}" type="button" id="lostNew">A fresh plot</button></div>`;
  el.classList.add('show');
  $('lostRetry')?.addEventListener('click', () => { el.classList.remove('show'); h.retry(); });
  $('lostNew').addEventListener('click', () => { el.classList.remove('show'); h.fresh(); });
}

// ---------- Ada's tips, one at a time ----------
export function showTip(step, h) {
  const el = $('tip');
  if (!step) { el.classList.remove('show'); el.dataset.id = ''; return; }
  if (el.dataset.id === step.id && el.classList.contains('show')) return;
  el.dataset.id = step.id;
  el.innerHTML = `${portrait('ada')}<p><b>Ada</b> ${esc(step.say)}</p><button type="button" class="x" aria-label="Got it">✕</button>`;
  el.classList.add('show');
  el.querySelector('.x').addEventListener('click', () => h.skip(step.id));
}

// ---------- the diary: this year's goals and the committee's letters ----------
export function diarySite(S) {
  if (!S.goals || !S.com) return '';
  const g = goalList(S), done = g.goals.filter((q) => q.done).length;
  let html = `<h4>Year ${S.year} · ${esc(g.title)} · ${done} of ${g.goals.length}</h4><ul class="goals">${g.goals.map((q) => `<li class="${q.done ? 'done' : ''}">${esc(q.text)}${q.done ? ` <small>week ${q.done}</small>` : ''}</li>`).join('')}</ul>`;
  html += `<p class="note">Rent £${rentDue(S)} at the year's end${S.com.owed ? ` · £${S.com.owed.toFixed(2)} still owed` : ''} · on file: ${esc(STEP_NAMES[S.com.step])}</p>`;
  const L = (S.com.letters || []).slice().reverse().slice(0, 6);
  if (L.length) {
    html += '<h4>Letters from the committee</h4>';
    html += L.map((l) => `<div class="entry"><b>${esc(LETTER_HEAD[l.kind] || (l.kind === 'nod' ? 'Walk-round: a nod' : 'Rent'))} · week ${l.week}${l.year > 1 ? ` · year ${l.year}` : ''}</b><small>${esc(l.text)}</small></div>`).join('');
  }
  return html;
}

// ---------- a perennial's card ----------
const kv = (rows) => `<div class="kv">${rows.map(([k, v, c]) => `<span><i style="--c:${c || '#d8c9a2'}"></i>${esc(k)}</span><em>${esc(v)}</em>`).join('')}</div>`;
const COL = { rhubarb: '#c0485a', asparagus: '#7a9a4a', currant: '#2a1830', apple: '#c8402a' };
export function perCard(S, slotId, h) {
  const sl = slotOf(slotId), k = PERENNIALS[sl.kind], p = perIn(S, slotId);
  if (!p) {
    const now = canPlantNow(S);
    showCard(k.name, `A bed for ${k.what}`, kv([['Cost', `£${k.price}`, COL[sl.kind]], ['Plant', windowText(PER_PLANT)], ['First crop', `${k.first === 1 ? 'the year after' : `${k.first} years after`} planting`]]) + `<p>${esc(k.note)}</p>`
      + (now ? '' : '<div class="tip">Plant while it is dormant: November to mid March.</div>')
      + `<div class="acts"><button class="pill go sm" type="button" data-per="plant" ${!now || S.coins < k.price ? 'disabled' : ''}>Plant ${esc(k.what)} · £${k.price}</button></div>`);
  } else {
    const st = perStage(p, S.week), age = ageOf(S, p), can = perPickable(S, p);
    const wait = !settled(S, p) ? `${k.first - age} more year${k.first - age > 1 ? 's' : ''} to settle` : st.crop ? 'cropping now' : `crops ${windowText([k.pick])}`;
    const rows = [['Now', st.name, COL[p.kind]], ['Planted', `week ${p.week}${p.year !== S.year ? `, year ${p.year}` : ''}`], ['Crop', wait, settled(S, p) ? '#5f9a3e' : '#e8b13a'], ['Weeds', p.weeds < 0.2 ? 'clean' : p.weeds < 0.6 ? 'creeping in' : 'choking it', p.weeds < 0.6 ? '#5f9a3e' : '#d8543a'], ['Health', p.health > 0.75 ? 'strong' : p.health > 0.45 ? 'fair' : 'weak']];
    if (p.mulch > 0) rows.push(['Mulch', `${p.mulch} weeks left`]);
    const tip = !settled(S, p) && st.crop ? `<div class="tip">${p.kind === 'asparagus' ? 'No cutting yet: the crowns need two years to build up.' : 'Leave it this year: it is still settling in.'}</div>` : can.why === 'done' ? '<div class="tip">Picked for this year.</div>' : '';
    showCard(k.name, p.kind === 'apple' ? 'A family tree: three kinds on one' : 'At the far end', kv(rows) + tip
      + `<div class="acts wrap"><button class="pill go sm" type="button" data-per="pick" ${can.ok ? '' : 'disabled'}>${p.kind === 'asparagus' ? 'Cut spears' : p.kind === 'rhubarb' ? 'Pull stalks' : 'Pick'}</button><button class="pill sm" type="button" data-per="weed" ${p.weeds < 0.05 ? 'disabled' : ''}>Weed</button><button class="pill sm" type="button" data-per="mulch" ${S.mulch < 1 || p.mulch > 2 ? 'disabled' : ''}>Mulch (${S.mulch})</button></div>`);
  }
  $('card').dataset.kind = 'per';
  $('card').querySelectorAll('[data-per]').forEach((b) => b.addEventListener('click', () => h.per(b.dataset.per, slotId)));
}
export const perSlotIds = PER_SLOTS.map((s) => s.id);

// ---------- the greenhouse's card ----------
export function ghCard(S, h) {
  if (!hasGreenhouse(S)) {
    const k = STRUCT.greenhouse;
    showCard('A greenhouse?', 'Second-hand, from the trading hut', `<p>${esc(k.note)}</p>` + kv([['Cost', `£${k.price}`], ['Work', `${k.day} min, ${k.energy} energy`]]) + `<div class="acts"><button class="pill go sm" type="button" data-gh="build" ${S.coins < k.price ? 'disabled' : ''}>Put it up · £${k.price}</button></div>`);
  } else {
    const gh = S.gh || { plants: [], water: 1, seed: 0 }, pl = gh.plants, st = pl.length ? tomatoStage(pl[0]) : null;
    const rows = [['Border', pl.length ? `${pl.length} tomato plants · ${st.name.toLowerCase()}` : 'empty', '#d83a2a'], ['Water', !pl.length ? '—' : gh.water > 0.6 ? 'moist' : gh.water > 0.05 ? 'drying' : 'bone dry', gh.water > 0.05 ? '#3f8fb5' : '#d8543a'], ['Own seed', gh.seed ? `${gh.seed} seeds` : 'none yet']];
    const plantNow = canPlantTomatoes(S);
    const tip = !pl.length ? `<div class="tip">${plantNow ? 'Plant four tomatoes: bought plants, or your own seed.' : `Tomatoes go in ${windowText([TOMATO.plant])}.`}</div>` : pl.some((t) => t.dry) ? '<div class="tip">A dry week split some fruit: water every visit.</div>' : '';
    showCard('Greenhouse', 'Tomatoes in the border, unheated', kv(rows) + tip
      + '<div class="acts wrap">'
      + (pl.length ? `<button class="pill sm" type="button" data-gh="water" ${gh.water > 0.9 ? 'disabled' : ''}>Water</button><button class="pill go sm" type="button" data-gh="pick" ${tomatoPickable(S) ? '' : 'disabled'}>Pick</button><button class="pill sm" type="button" data-gh="seed" ${gh.saved === S.year ? 'disabled' : ''}>Save seed</button><button class="pill sm" type="button" data-gh="clear">Clear</button>`
        : `<button class="pill go sm" type="button" data-gh="plant" ${plantNow && S.coins >= TOMATO.price ? '' : 'disabled'}>Plant 4 · £${TOMATO.price}</button>${gh.seed >= TOMATO.plants ? `<button class="pill sm" type="button" data-gh="own" ${plantNow ? '' : 'disabled'}>From own seed</button>` : ''}`)
      + '</div>');
  }
  $('card').dataset.kind = 'gh';
  $('card').querySelectorAll('[data-gh]').forEach((b) => b.addEventListener('click', () => h.gh(b.dataset.gh)));
}

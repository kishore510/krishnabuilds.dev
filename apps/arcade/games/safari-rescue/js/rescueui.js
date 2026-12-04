// The rescue screens: the radio banner, the briefing card, the result card,
// the story book and the send-off at the park's edge, plus the curtain that
// covers the cut between the park and a mission. main.js wires them up.
import { SPECIES, MISSIONS } from './data.js';
import { BLOCKED, homeSize } from './rescues.js';
import { drawPortrait, drawAnimal } from './beasts.js';
import { V, OUT, ell, rrect } from './gfx.js';

const $ = (id) => document.getElementById(id);
const money = (n) => '$' + Math.abs(Math.round(n)).toLocaleString('en-US');
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const short = (sp) => SPECIES[sp].name.split(' ').pop().toLowerCase();
export const RU = { onBrief: null, onGo: null, onNo: null, onBuild: null, onHome: null, onBookClose: null };

// a stand-in animal for a portrait of what the call is about
const stand = (call) => ({ id: 0, seed: (call.seed || 7) % 997, species: call.species, calf: call.type === 'mud', gait: 0, sex: 'f' });
function portrait(canvasId, a) { const k = $(canvasId), c = k.getContext('2d'); c.clearRect(0, 0, k.width, k.height); drawPortrait(c, a, k.width, k.height); }
const show = (id, on) => $(id).classList.toggle('show', on);
export const isOpen = (id) => $(id).classList.contains('show');

// ---------- the banner ----------
export function showBanner(call) {
  const b = $('callBanner');
  document.body.classList.toggle('calling', !!call);
  if (!call) { b.classList.remove('show'); return; }
  b.innerHTML = `<i>📻</i><span>${call.daily ? 'Today\'s call' : 'Rescue call'}: ${MISSIONS[call.type].name.toLowerCase()} at ${call.place}<small>· tap to hear</small></span>`;
  b.classList.add('show');
}
$('callBanner').addEventListener('click', () => RU.onBrief?.());

// ---------- the briefing ----------
export function openBrief(call, why) {
  const M = MISSIONS[call.type];
  portrait('briefPic', stand(call));
  $('briefTag').textContent = `${call.daily ? 'TODAY\'S CALL' : 'RESCUE CALL'}${call.story ? ' · STORY' : ''}${call.far ? ' · FAR OUT' : ''}`;
  $('briefTitle').textContent = `${M.name} at ${call.place}`;
  $('briefText').textContent = call.text;
  const n = homeSize(call);
  $('briefKv').innerHTML = [
    ['The job', M.verb], ['Time on the ground', `${Math.floor(M.limit / 60)}:${String(M.limit % 60).padStart(2, '0')}`],
    ['Fuel and supplies', money(call.cost)], ['Could bring home', n > 1 ? `up to ${n} ${SPECIES[call.species].plural}` : `a ${call.type === 'mud' ? SPECIES[call.species].young : short(call.species)}`],
  ].map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('');
  $('briefBlock').textContent = why ? BLOCKED[why] : '';
  $('briefBuild').hidden = !(why === 'vet' || why === 'ranger');
  $('briefBuild').textContent = why === 'ranger' ? 'Build a ranger post' : 'Build a vet hut';
  $('briefGo').disabled = !!why;
  $('briefNo').textContent = call.story ? 'Later' : 'Not now';
  show('brief', true);
}
export const closeBrief = () => show('brief', false);
$('briefGo').addEventListener('click', () => RU.onGo?.());
$('briefNo').addEventListener('click', () => { closeBrief(); RU.onNo?.(); });
$('briefBuild').addEventListener('click', () => { closeBrief(); RU.onBuild?.(); });

// ---------- the result ----------
// out: from mission.js; res: from rescues.finish()
export function openResult(out, res) {
  const call = out.call, M = MISSIONS[call.type], ok = out.ok;
  const a = res.patients[0] || stand(call);
  portrait('resPic', a);
  const tag = $('resTag'); tag.textContent = ok ? 'RESCUED' : 'NOT THIS TIME'; tag.className = `calltag ${ok ? 'ok' : 'bad'}`;
  let title, text;
  if (ok) {
    const names = res.patients.map((p) => p.name);
    title = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)} are safe` : names.length ? `${names[0]} is safe` : 'Safe';
    text = `${out.line} ${res.patients.length ? `${res.patients.length > 1 ? 'They ride' : 'It rides'} home to the vet hut to recover.` : 'The park has no room, so they go free.'}`;
  } else {
    title = out.abandoned ? 'You turned back' : 'They could not be saved';
    text = out.abandoned ? 'The jeep heads home empty. Another team will try.'
      : call.type === 'fire' ? `Too few of the ${SPECIES[call.species].plural} made it past the thorns. The rest scattered into the smoke.`
      : call.type === 'mud' ? `The mud set hard before the ${SPECIES[call.species].young} came free. A wildlife team is on its way with a digger.`
      : `The ${short(call.species)} slipped away into the thick bush.`;
  }
  $('resTitle').textContent = title;
  $('resText').textContent = text;
  const t = Math.round(out.time);
  const rows = [['Time', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`]];
  if (call.type === 'fire') rows.push(['Brought to safety', `${out.saved} of ${out.total}`]);
  if (ok) rows.push(['Donations from visitors', `+${money(res.donation)}`], ['Story book', `page ${res.page ? res.page.id : '–'}`]);
  else rows.push(['Spent on the call', money(call.cost)]);
  $('resKv').innerHTML = rows.map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('');
  $('resGo').textContent = ok ? 'Head home' : 'Back to the park';
  show('mresult', true);
}
$('resGo').addEventListener('click', () => { show('mresult', false); RU.onHome?.(); });

// ---------- the story book ----------
const book = { R: null, zoo: null, i: 0, habitatName: null };
export function openBook(R, zoo, habitatName, id) {
  Object.assign(book, { R, zoo, habitatName });
  book.i = Math.max(0, id ? R.book.findIndex((p) => p.id === id) : R.book.length - 1);
  drawBook();
  show('book', true);
}
function statusOf(p) {
  const all = [...book.zoo.animals, ...book.R.ward];
  const here = p.ids.map((id) => all.find((a) => a.id === id)).filter(Boolean);
  if (p.status === 'released') return ['released', p.note || 'Back in the wild'];
  if (p.status === 'gone' || (p.ids.length && !here.length)) return ['gone', 'Moved on'];
  if (here.some((a) => a.ward)) { const w = here.find((a) => a.ward).ward; return ['ward', w.heal >= 1 ? 'In the vet hut: ready to go' : `In the vet hut: ${Math.round(w.heal * 100)}% recovered`]; }
  const reg = here[0] ? here[0].region : -1;
  return ['home', `Living in ${book.habitatName ? book.habitatName(reg) : 'the park'}`];
}
function drawBook() {
  const R = book.R, pages = R.book, p = pages[book.i];
  $('bookNo').textContent = pages.length ? `page ${book.i + 1} of ${pages.length} · ${R.released} released` : '';
  $('bookPrev').disabled = book.i <= 0; $('bookNext').disabled = book.i >= pages.length - 1;
  if (!p) { $('bookPage').innerHTML = '<div class="bpage empty">No pages yet.<br>Answer a rescue call, and the animals you bring home get a page here.</div>'; return; }
  const sp = SPECIES[p.species], who = p.names.length > 1 ? `${p.names.slice(0, -1).join(', ')} and ${p.names.at(-1)}` : p.names[0] || cap(short(p.species));
  const what = p.calf ? `the ${short(p.species)} ${sp.young}` : p.names.length > 1 ? `the ${sp.plural}` : `the ${short(p.species)}`;
  const [st, line] = statusOf(p);
  $('bookPage').innerHTML = `<div class="bpage"><canvas width="300" height="240"></canvas><div><h3>${who}, ${what}</h3>
    <div class="when">${MISSIONS[p.type].name} · ${p.place} · day ${p.day}</div><q>${p.line}</q><span class="status ${st}">${line}</span></div></div>`;
  const k = $('bookPage').querySelector('canvas'), c = k.getContext('2d');
  const live = [...book.zoo.animals, ...book.R.ward].find((a) => a.id === p.ids[0]);
  drawPortrait(c, live || { id: p.ids[0] || 0, seed: (p.ids[0] || 1) * 131, species: p.species, calf: !!p.calf, gait: 0 }, k.width, k.height);
}
$('bookPrev').addEventListener('click', () => { book.i = Math.max(0, book.i - 1); drawBook(); });
$('bookNext').addEventListener('click', () => { book.i = Math.min(book.R.book.length - 1, book.i + 1); drawBook(); });
$('bookX').addEventListener('click', () => { show('book', false); RU.onBookClose?.(); });
export const closeBook = () => show('book', false);

// ---------- the send-off ----------
// The released animals run off over the plain at sundown.
let send = null;
export function openSendoff(group, place) {
  const lead = group[0], sp = SPECIES[lead.species];
  $('sendTitle').textContent = `Go well, ${lead.name}`;
  $('sendText').textContent = `${group.length > 1 ? `${lead.name} and ${group.length - 1 === 1 ? 'a calf' : `${group.length - 1} more`} head` : `${lead.name} heads`} back to the wild${place ? ` near ${place}` : ''}. The story book page now reads: released.`;
  const runners = group.map((a, i) => ({ ...a, rig: null, x: 250 - i * 44, y: 200 + i * 6, face: 1, state: 'run', speed: (a.calf ? sp.calfRun : sp.run) * 0.85, act: null, alert: 0, lie: false, health: 1, stress: 0, blink: 2 }));
  send = { t: 0, runners, last: performance.now() };
  show('sendoff', true);
  requestAnimationFrame(sendFrame);
}
function sendFrame(now) {
  if (!send || !isOpen('sendoff')) { send = null; return; }
  const dt = Math.min(0.05, (now - send.last) / 1000); send.last = now; send.t += dt;
  const k = $('sendCv'), c = k.getContext('2d'), W = k.width, H = k.height, t = send.t;
  // sky, sun, hills, plain
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f6a35a'); g.addColorStop(0.55, '#f6cf6a'); g.addColorStop(0.56, '#d9a54a'); g.addColorStop(1, '#b98a3a');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff1b0'; c.beginPath(); c.arc(W * 0.72, H * 0.5, 38, Math.PI, 0); c.fill();
  c.fillStyle = '#c9783a'; c.beginPath(); c.moveTo(0, H * 0.56); for (let x = 0; x <= W; x += 20) c.lineTo(x, H * 0.56 - 10 - 8 * Math.sin(x * 0.012 + 1) - 6 * Math.sin(x * 0.031)); c.lineTo(W, H * 0.56); c.fill();
  // an acacia on the skyline
  c.fillStyle = OUT; c.fillRect(W * 0.2, H * 0.36, 3, H * 0.2); ell(c, W * 0.2 + 1, H * 0.35, 30, 7, OUT, 0);
  // grass tufts drifting past give the run its speed
  c.strokeStyle = '#8a5a2a'; c.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) { const x = ((i * 97 - t * 60) % (W + 40) + W + 40) % (W + 40) - 20, y = H * 0.62 + ((i * 37) % 70); c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x - 4, y - 6); c.moveTo(x, y); c.lineTo(x, y - 8); c.moveTo(x + 3, y); c.lineTo(x + 4, y - 6); c.stroke(); }
  // the animals: they run on, then slow to a trot by the far hills and look back once
  const sun = V.sun; V.sun = { x: -0.8, len: 9, alpha: 0.25 };
  for (const a of send.runners) {
    const away = Math.min(1, t / 4.2);
    a.x += a.speed * dt * (1 - away * 0.5) * 0.9;
    if (a.x > W + 60) a.x = -60;
    c.save(); c.translate(a.x, a.y); c.scale(1.7, 1.7); const ox = a.x, oy = a.y; a.x = 0; a.y = 0; drawAnimal(c, a, t, dt); a.x = ox; a.y = oy; c.restore();
  }
  V.sun = sun;
  // a small heart rises from the jeep at the corner
  c.globalAlpha = 0.9; rrect(c, 12, H - 34, 74, 22, 11); c.fillStyle = '#fff6df'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = OUT; c.font = '900 12px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('Go well ♥', 49, H - 19); c.globalAlpha = 1;
  requestAnimationFrame(sendFrame);
}
$('sendGo').addEventListener('click', () => { show('sendoff', false); send = null; });

// ---------- the curtain ----------
// Covers the screen, runs fn in the dark, then lifts.
export function curtain(label, fn) {
  const c = $('curtain');
  $('curtainT').textContent = label || '';
  c.classList.add('show');
  setTimeout(() => { fn(); setTimeout(() => c.classList.remove('show'), 380); }, 380);
}

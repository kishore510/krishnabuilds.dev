// The story's screens: the speech card (a line from one of the people of
// Kopje Springs, or a tutorial hint), the chapter card (briefing, goals,
// the chapter's end and its choice) and the goals chip under the HUD.
// main.js wires them up.
import { CAST, CHAPTERS, FREE_PLAY, goalsOf, chapter } from './story.js';
import { drawPerson } from './people.js';

const $ = (id) => document.getElementById(id);
export const SU = { onClose: null, onChoice: null, onHintX: null, onGoals: null };

// a person of the story, drawn into a canvas
export function drawCast(k, who) {
  const p = CAST[who] || CAST.neema, c = k.getContext('2d');
  c.clearRect(0, 0, k.width, k.height);
  const w = k.width, h = k.height;
  // head and shoulders, close up, on a warm card
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f9e6b4'); g.addColorStop(1, '#ecc27a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.save(); c.translate(w * 0.47, h * 1.78); c.scale(h / 17, h / 17);
  drawPerson(c, { id: 1, x: 0, y: 0, face: 1, speed: 0, state: 'idle', look: { shirt: '#c9935a', legs: '#5a4a3a', ...p.look } }, 0, p.uniform || undefined);
  c.restore();
}

// ---------- the speech card ----------
// Story lines queue and each shows until tapped or read; a hint stays
// until its job is done (or it is put away), under any story line.
const say = { queue: [], line: null, hint: null, t: 0 };
export function speak(who, text) { say.queue.push({ who, text }); if (!say.line) nextLine(); }
export function hint(h) { // { id, who, text } or null
  if ((h && say.hint && h.id === say.hint.id) || (!h && !say.hint)) return;
  say.hint = h;
  if (!say.line) render();
}
function nextLine() {
  say.line = say.queue.shift() || null;
  say.t = say.line ? 3 + say.line.text.length / 22 : 0;
  render();
}
function render() {
  const el = $('say'), s = say.line || say.hint;
  el.classList.toggle('show', !!s);
  if (!s) return;
  el.classList.toggle('hint', !say.line);
  const p = CAST[s.who] || CAST.neema;
  $('sayWho').textContent = say.line ? p.name : `${p.name} · tip`;
  $('sayText').textContent = s.text;
  $('sayMore').textContent = say.line && say.queue.length ? `+${say.queue.length}` : '';
  drawCast($('sayPic'), s.who);
}
// call every frame with real seconds: lines move on by themselves
export function sayTick(dt) {
  if (!say.line) return;
  say.t -= dt;
  if (say.t <= 0) nextLine();
}
export const speaking = () => !!say.line;
$('say').addEventListener('click', (e) => {
  if (say.line) { nextLine(); return; }
  if (say.hint && e.target.closest('#sayX')) { const h = say.hint; say.hint = null; render(); SU.onHintX?.(h); }
});
export function clearSay() { say.queue.length = 0; say.line = null; say.hint = null; render(); }

// ---------- the goals chip ----------
export function goalsChip(st) {
  const g = $('goals');
  if (!st) { g.classList.remove('show'); return; }
  const C = chapter(st);
  g.classList.add('show');
  if (!C) { setText('goalsN', '★'); setText('goalsT', 'Free play'); return; }
  const list = goalsOf(st), n = list.filter((x) => x.done).length, next = list.find((x) => !x.done && x.open) || list.find((x) => !x.done);
  setText('goalsN', `${n}/${list.length}`);
  setText('goalsT', next ? next.text : 'Chapter done!');
}
const setText = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
$('goals').addEventListener('click', () => SU.onGoals?.());

// ---------- the chapter card ----------
// mode: 'brief' (the start), 'goals' (looking at them), 'end' (with a choice)
let chMode = null;
export function openChapter(st, mode) {
  chMode = mode;
  const C = CHAPTERS[Math.min(st.ch, CHAPTERS.length - 1)], free = st.ch >= CHAPTERS.length;
  $('chTag').textContent = free && mode !== 'end' ? 'FREE PLAY' : `CHAPTER ${C.no}${mode === 'end' ? ' · THE END' : ''}`;
  $('chTitle').textContent = free && mode !== 'end' ? 'The sanctuary carries on' : C.title;
  const lines = mode === 'brief' ? C.brief : mode === 'end' ? C.end : free ? FREE_PLAY : [];
  const box = $('chLines');
  box.innerHTML = lines.map(([who, text]) => `<div class="cline"><canvas width="120" height="120" data-who="${who}"></canvas><div><b>${CAST[who].name} <small>${CAST[who].role}</small></b><p>${text}</p></div></div>`).join('');
  box.querySelectorAll('canvas[data-who]').forEach((k) => drawCast(k, k.dataset.who));
  const goals = mode === 'end' || free ? [] : goalsOf(st);
  $('chGoals').innerHTML = goals.length ? `<h4>Goals</h4><div class="glist">${goals.map((g) => `<div class="goal ${g.done ? 'done' : g.open ? '' : 'later'}"><i>${g.done ? '✔' : g.call ? '📻' : '○'}</i><span>${g.text}${!g.done && !g.open ? ' <small>later</small>' : ''}</span></div>`).join('')}</div>` : '';
  const choice = mode === 'end' && C.choice && !st.choice ? C.choice : null;
  $('chGo').hidden = !!choice;
  $('chGo').textContent = mode === 'brief' ? 'Let\'s go' : mode === 'end' ? (st.ch + 1 < CHAPTERS.length ? `On to chapter ${C.no + 1}` : 'Carry on') : 'Close';
  $('chYes').hidden = $('chNo').hidden = !choice;
  if (choice) { $('chYes').textContent = choice.yes; $('chNo').textContent = choice.no; }
  $('chapter').classList.add('show');
}
export const chapterOpen = () => $('chapter').classList.contains('show');
const closeCh = (choice) => { $('chapter').classList.remove('show'); const m = chMode; chMode = null; SU.onClose?.(m, choice); };
$('chGo').addEventListener('click', () => closeCh(null));
$('chYes').addEventListener('click', () => closeCh('yes'));
$('chNo').addEventListener('click', () => closeCh('no'));

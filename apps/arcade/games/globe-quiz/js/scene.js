// The flight: the question timeline, the camera, the plane, the HUD and the
// answer buttons. A question turns the globe to its country (never for a
// flag: the globe would give it away), runs the clock as a ring round the
// globe, then reveals: a right answer flies the plane to the country and
// paints it; a wrong one shows where it was.
import { V, OUT, label, roundRect, glow, hash, clamp, lerp, star4 } from './gfx.js';
import { BY_CODE, CONTINENTS } from './countries.js';
import * as R from './rules.js';
import * as G from './geo.js';
import * as A from './audio.js';
import { SAVE, persist, app } from './save.js';
import { drawGlobe, INFO, CENTRES, zoomFor } from './globe.js';
import { parts, updateParts, drawParts, clearParts, popText, spatter, sparks, comic, ring, slips } from './fx.js';

const $ = (id) => document.getElementById(id);
R.setCentres(CENTRES);
export const hooks = { over: null, hint: null, toast: null, say: null };

// Each deck has its own sky.
export const SKIES = {
  title: { top: '#2b1d6b', mid: '#4a3aa8', bot: '#e8789a', star: 70 },
  capitals: { top: '#1b1446', mid: '#5b2a86', bot: '#f08a5d', star: 60 },
  flags: { top: '#1d6fd1', mid: '#5fb3f0', bot: '#bfe9ff', star: 0 },
  places: { top: '#070b2e', mid: '#18266b', bot: '#3c5bb8', star: 120 },
  tour: { top: '#3a1452', mid: '#c4456b', bot: '#ffb347', star: 30 },
};

export const S = {
  run: null, q: null, phase: 'idle', pt: 0, clock: 0, left: 1, ticks: 3,
  cam: { lon: 10, lat: 22, zoom: 1 }, target: null, flight: null, fresh: null, res: null,
  chosen: null, newPainted: [], newStamps: 0, completed: 0, shake: 0, flash: 0, sky: 'title', spin: 0, hiPulse: 0, best: false,
};

// ---------- layout ----------
export function geo() {
  const H = V.H, hud = 50, gap = 7, bh = H >= 680 ? 52 : 47;
  const ansH = bh * 4 + gap * 3, ansTop = H - ansH - 12;
  const flag = S.q && S.q.kind === 'flag';
  const askH = flag ? (H >= 680 ? 118 : 96) : 62;
  const askTop = ansTop - askH - 8;
  const area = askTop - hud - 6;
  const R0 = clamp(Math.floor(area / 2 - 14), 80, 150);
  return { hud, ansTop, bh, gap, askTop, askH, cx: V.W / 2, cy: hud + area / 2 + 2, R: R0 };
}

// ---------- a flight ----------
export function beginRun(deck, seed) {
  S.run = R.newRun(deck, seed === undefined ? (Math.random() * 2 ** 32) >>> 0 : seed);
  S.newPainted = []; S.newStamps = 0; S.completed = 0; S.flight = null; S.fresh = null; S.res = null; S.best = false;
  S.sky = deck; clearParts();
  SAVE.flights++; persist();
  A.startSong(R.DECKS[deck].song, 'game', () => R.musicLevel(S.run));
  nextQ();
  if (!SAVE.hintsSeen.first) hint('first', 'Tap the right answer before the ring runs out. Three misses and the flight lands.');
}

function nextQ() {
  const run = S.run;
  S.q = R.nextQuestion(run); S.chosen = null; S.res = null;
  S.phase = 'turn'; S.pt = 0; S.clock = S.q.time; S.left = 1; S.ticks = 3;
  const info = INFO[S.q.code];
  if (S.q.kind === 'flag') {
    // keep the camera where the plane is; just settle the zoom
    S.target = { lon: S.cam.lon, lat: S.cam.lat, zoom: 1 };
  } else {
    S.target = { lon: info.lon, lat: clamp(info.lat, -60, 70), zoom: S.q.kind === 'place' ? zoomFor(S.q.code) : Math.min(2, zoomFor(S.q.code)) };
  }
  renderAsk(); renderAnswers();
  if (S.q.kind === 'place' && !SAVE.hintsSeen.place) hint('place', 'Places: name the country in yellow. The globe leans in on small ones.');
  if (S.q.near && !SAVE.hintsSeen.near) hint('near', 'From here on, the wrong answers are its neighbours.');
}

export function choose(i) {
  if (S.phase !== 'ask' && S.phase !== 'turn') return;
  const opt = i === null ? null : S.q.options[i];
  S.chosen = i;
  const q = S.q, run = S.run;
  const res = R.answer(run, opt, S.left);
  S.res = res; S.phase = 'reveal'; S.pt = 0;
  markAnswers();
  const g = geo(), info = INFO[q.code];
  if (res.right) {
    A.sfx.right(run.streak);
    const st = R.stampFor(SAVE.stamps, q.code, q.kind);
    res.stamp = st;
    if (st.fresh) S.newPainted.push(q.code);
    if (st.newStamp) S.newStamps++;
    if (st.complete) S.completed++;
    // the flight: from the last stop, or a short hop in from the edge on the first
    const from = res.from ? CENTRES[res.from] : [info.lon - 25, info.lat - 8];
    const to = CENTRES[q.code], deg = G.arcDeg(from, to);
    S.flight = { from, to, t: 0, dur: 0.75 + 0.75 * Math.min(1, deg / 120), deg };
    A.sfx.fly(S.flight.dur);
    S.target = { lon: to[0], lat: clamp(to[1], -60, 70), zoom: q.kind === 'place' ? Math.max(1, zoomFor(q.code) * 0.8) : 1 };
    popText(g.cx, g.cy - g.R - 4, '+' + res.points, '#ffe066', 18);
    if (res.mult > 1) comic(g.cx + g.R * 0.6, g.cy - g.R * 0.75, '×' + res.mult, '#ef476f', false);
    if (run.streak === 3 && !SAVE.hintsSeen.streak) hint('streak', 'Three in a row: points ×2. Six for ×3, ten for ×4.');
    say(`Right: ${q.answer}. ${res.points} points.`);
  } else {
    if (opt === null) A.sfx.timeup(); else A.sfx.wrong();
    S.shake = V.reduced ? 0 : 0.35; S.flash = V.reduced ? 0 : 0.25;
    S.target = { lon: info.lon, lat: clamp(info.lat, -60, 70), zoom: Math.max(1, zoomFor(q.code) * 0.7) };
    if (!SAVE.hintsSeen.miss && !run.over) hint('miss', `That was ${q.answer}. Misses cost a plane: ${run.lives} left.`);
    say(`${opt === null ? 'Time up' : 'Not quite'}. It was ${q.answer}. ${run.lives} ${run.lives === 1 ? 'plane' : 'planes'} left.`);
  }
  if (!SAVE.tourOpen && R.deckOpen('tour', SAVE.stamps)) { SAVE.tourOpen = true; setTimeout(() => { A.sfx.unlock(); hooks.toast && hooks.toast('Grand Tour unlocked: all three kinds of question, mixed.'); }, 900); }
  persist();
}

// Record a finished flight's bests (also used by Land now in the menu).
export function settle(run) {
  const b = SAVE.best[run.deck];
  S.best = run.score > b.score;
  if (S.best) b.score = run.score;
  b.stops = Math.max(b.stops, run.right); b.km = Math.max(b.km, run.km); b.streak = Math.max(b.streak, run.bestStreak);
  SAVE.km += run.km; persist();
}
function finish() {
  const run = S.run;
  settle(run);
  A.sfx.land(S.best && run.score > 0);
  if (S.best && run.score > 0) slips(V.W, ['#ffd166', '#ef476f', '#06d6a0', '#8f6bff', '#ff9f1c']);
  S.phase = 'over'; S.pt = 0; S.q = null; renderAnswers(); renderAsk();
  A.fadeSong(1.5);
}

// Tap the globe during a reveal to move on sooner.
export function skip() { if (S.phase === 'reveal' && S.pt > 0.6 && (!S.flight || S.flight.t >= S.flight.dur)) S.pt = 99; }

export function update(dt) {
  S.spin += dt; S.hiPulse = (Math.sin(S.spin * 5) + 1) / 2;
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt);
  if (S.flash > 0) S.flash = Math.max(0, S.flash - dt);
  updateParts(dt);
  const cam = S.cam, run = S.run;
  if (!run || app.screen !== 'play') return;
  S.pt += dt;
  if (S.phase === 'turn') {
    ease(cam, S.target, dt, 5);
    if (S.pt > 0.55) { S.phase = 'ask'; S.pt = 0; setButtons(true); }
  } else if (S.phase === 'ask') {
    ease(cam, S.target, dt, 5);
    S.clock -= dt; S.left = clamp(S.clock / S.q.time, 0, 1);
    if (S.clock <= S.ticks && S.ticks > 0) { A.sfx.tick(S.ticks); S.ticks--; }
    if (S.clock <= 0) choose(null);
  } else if (S.phase === 'reveal') {
    const f = S.flight;
    if (f && f.t < f.dur) {
      f.t = Math.min(f.dur, f.t + dt);
      const k = smooth(f.t / f.dur), p = G.slerp(f.from, f.to, k);
      // the camera rides with the plane, pulling back for long hops
      const z = lerp(cam.zoom, f.deg > 40 ? 1 : S.target.zoom, 0.1);
      cam.lon += G.lonDiff(cam.lon, p[0]) * Math.min(1, dt * 9); cam.lat += (clamp(p[1], -60, 70) - cam.lat) * Math.min(1, dt * 9); cam.zoom = z;
      if (f.t >= f.dur) landed();
    } else ease(cam, S.target, dt, 4);
    if (S.fresh) S.fresh.t += dt;
    const wait = S.res.right ? 1.25 + (f ? f.dur : 0) : 2.2;
    if (S.pt > wait) { if (S.run.over) finish(); else nextQ(); }
  } else if (S.phase === 'over') {
    // the result card, a moment after landing (the menu stops this clock too)
    if (S.pt > 0.7) { S.phase = 'done'; hooks.over && hooks.over(run); }
  }
}
function landed() {
  const q = S.q, res = S.res, g = geo(), col = CONTINENTS[BY_CODE[q.code].cont].color;
  S.fresh = { code: q.code, t: 0 };
  A.sfx.splash(); spatter(g.cx, g.cy, col, 22); ring(g.cx, g.cy, col, false);
  if (res.stamp.fresh) comic(g.cx - g.R * 0.55, g.cy + g.R * 0.7, 'NEW!', '#06d6a0', false);
  else if (res.stamp.newStamp) { setTimeout(() => A.sfx.stamp(), 120); popText(g.cx, g.cy + g.R * 0.55, '+ ' + q.kind + ' stamp', '#fff7e8', 13); }
  if (res.stamp.complete) { setTimeout(() => A.sfx.complete(), 250); comic(g.cx, g.cy - g.R * 0.3, 'COMPLETE!', '#ffd166', true); sparks(g.cx, g.cy, '#ffe066', 18); }
}
const smooth = (t) => t * t * (3 - 2 * t);
function ease(cam, tg, dt, rate) {
  if (!tg) return; const k = Math.min(1, dt * rate);
  cam.lon += G.lonDiff(cam.lon, tg.lon) * k; cam.lat += (tg.lat - cam.lat) * k; cam.zoom += (tg.zoom - cam.zoom) * k;
}

// ---------- drawing ----------
const STARS = Array.from({ length: 140 }, (_, i) => ({ x: hash(i) * 360, y: hash(i + 300), r: 0.5 + hash(i + 600) * 1.4, p: hash(i + 900) * 6 }));
export function drawSky(name, t) {
  const c = V.ctx, sk = SKIES[name] || SKIES.title, H = V.H;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, sk.top); g.addColorStop(0.55, sk.mid); g.addColorStop(1, sk.bot);
  c.fillStyle = g; c.fillRect(0, 0, V.W, H);
  const pu = A.pulse();
  for (let i = 0; i < sk.star; i++) { const s = STARS[i % STARS.length]; const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.8 + s.p)); c.globalAlpha = tw * (0.7 + pu * 0.3); c.fillStyle = '#fff'; c.fillRect(s.x, s.y * H * 0.75, s.r, s.r); }
  c.globalAlpha = 1;
  // clouds drifting by
  for (let i = 0; i < 5; i++) {
    const w = 60 + hash(i + 40) * 70, y = H * (0.12 + hash(i + 50) * 0.7), sp = 6 + hash(i + 60) * 8;
    const x = ((hash(i + 70) * (V.W + w * 2) + t * sp) % (V.W + w * 2)) - w;
    c.globalAlpha = name === 'flags' ? 0.75 : 0.18; cloud(x, y, w);
  }
  c.globalAlpha = 1;
}
function cloud(x, y, w) {
  const c = V.ctx; c.fillStyle = '#fff'; c.beginPath();
  c.ellipse(x, y, w * 0.5, w * 0.16, 0, 0, Math.PI * 2); c.ellipse(x - w * 0.18, y - w * 0.08, w * 0.2, w * 0.15, 0, 0, Math.PI * 2); c.ellipse(x + w * 0.12, y - w * 0.12, w * 0.24, w * 0.19, 0, 0, Math.PI * 2); c.fill();
}

export function planeNow() {
  const f = S.flight, run = S.run;
  if (f && f.t < f.dur) {
    const k = smooth(f.t / f.dur), p = G.slerp(f.from, f.to, k), q = G.slerp(f.from, f.to, Math.min(1, k + 0.02));
    return { lon: p[0], lat: p[1], q, lift: Math.sin(k * Math.PI) };
  }
  if (run && run.stops.length) { const p = CENTRES[run.stops[run.stops.length - 1]]; return { lon: p[0], lat: p[1], q: null, lift: 0 }; }
  return null;
}

export function drawScene(dt) {
  const c = V.ctx, g = geo(), run = S.run;
  drawSky(S.sky, S.spin);
  c.save();
  if (S.shake > 0) c.translate((Math.random() - 0.5) * S.shake * 18, (Math.random() - 0.5) * S.shake * 12);
  // the clock: a ring round the globe
  if (S.q && (S.phase === 'ask' || S.phase === 'turn')) {
    const l = S.phase === 'turn' ? 1 : S.left, col = l > 0.5 ? '#7ae582' : l > 0.25 ? '#ffd166' : '#ef476f';
    c.beginPath(); c.arc(g.cx, g.cy, g.R + 9, 0, Math.PI * 2); c.lineWidth = 9; c.strokeStyle = 'rgba(20,10,40,.45)'; c.stroke();
    c.beginPath(); c.arc(g.cx, g.cy, g.R + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * l); c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = col; c.stroke(); c.lineCap = 'butt';
    if (l < 0.25 && !V.reduced) glow(g.cx, g.cy, g.R + 30, '#ef476f', 0.18 * (0.5 + 0.5 * Math.sin(S.spin * 14)));
  }
  const p = planeNow(); let plane = null;
  if (p) {
    let ang = 0;
    if (p.q) { const { x, y } = projectOn(g, p.lon, p.lat), b = projectOn(g, p.q[0], p.q[1]); ang = Math.atan2(b.y - y, b.x - x); }
    else ang = -0.4 + Math.sin(S.spin * 2) * 0.08;
    plane = { lon: p.lon, lat: p.lat, ang, lift: p.lift };
  }
  const hi = S.q && S.q.kind === 'place' && S.phase !== 'reveal' ? S.q.code : S.res && !S.res.right && S.phase === 'reveal' ? S.res.code : null;
  drawGlobe(g.cx, g.cy, g.R, S.cam, { stamps: SAVE.stamps, highlight: hi, hiColor: S.phase === 'reveal' ? '#7ae582' : null, hiPulse: S.hiPulse, fresh: S.fresh && S.fresh.t < 0.6 ? S.fresh : null, route: run ? routeNow() : null, plane, t: S.spin, reduced: V.reduced });
  c.restore();
  if (S.flash > 0) { c.fillStyle = `rgba(239,71,111,${S.flash * 0.6})`; c.fillRect(0, 0, V.W, V.H); }
  drawParts();
  drawHud(g);
}
function projectOn(g, lon, lat) { const v = G.makeView(S.cam.lon, S.cam.lat), q = G.project(v, lon, lat), k = g.R * S.cam.zoom; return { x: g.cx + q.x * k, y: g.cy + q.y * k }; }
function routeNow() {
  const r = S.run.stops.slice();
  // while flying, the newest leg is drawn by the plane, not yet the route
  if (S.flight && S.flight.t < S.flight.dur) r.pop();
  return r;
}

function drawHud(g) {
  const c = V.ctx, run = S.run; if (!run) return;
  c.fillStyle = 'rgba(20,10,40,.55)'; c.fillRect(0, 0, V.W, g.hud - 6);
  c.fillStyle = OUT; c.fillRect(0, g.hud - 8, V.W, 2.5);
  label(String(run.score), 12, 15, 19, '#fff7e8', 'left');
  label(`Stop ${run.right}  ·  ${Math.round(run.km).toLocaleString('en-GB')} km`, 12, 33, 10.5, '#c9e8ff', 'left', 800);
  // planes left
  for (let i = 0; i < R.LIVES; i++) {
    const x = 166 + i * 24, y = 21, alive = i < run.lives;
    V.ctx.save(); V.ctx.globalAlpha = alive ? 1 : 0.3; miniPlane(x, y, alive ? '#fff7e8' : '#7a6f8a'); V.ctx.restore();
  }
  // the streak multiplier
  const m = R.multFor(run.streak);
  if (run.streak > 0) {
    const pu = A.pulse(), s = 1 + pu * 0.08 * (m > 1 ? 1 : 0);
    c.save(); c.translate(250, 21); c.scale(s, s);
    roundRect(-17, -11, 34, 22, 9); c.fillStyle = m > 1 ? ['#ffd166', '#ffd166', '#ff9f1c', '#ef476f', '#b5179e'][m] : '#fff7e8'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    label(m > 1 ? '×' + m : run.streak + '', 0, 1, 13, m > 1 ? '#fff7e8' : OUT);
    c.restore();
    if (m > 1 && !V.reduced) star4(250 + 17, 9, 4 + pu * 2, '#fff7e8', S.spin);
  }
}
function miniPlane(x, y, col) {
  const c = V.ctx; c.save(); c.translate(x, y); c.rotate(-0.5); c.scale(0.75, 0.75);
  c.beginPath(); c.moveTo(11, 0); c.lineTo(2, -2.5); c.lineTo(-3, -11); c.lineTo(-6, -11); c.lineTo(-4, -2.5); c.lineTo(-9, -2.3); c.lineTo(-12, -6); c.lineTo(-13, 0); c.lineTo(-12, 6); c.lineTo(-9, 2.3); c.lineTo(-4, 2.5); c.lineTo(-6, 11); c.lineTo(-3, 11); c.lineTo(2, 2.5); c.closePath();
  c.fillStyle = col; c.fill(); c.lineWidth = 2.2; c.lineJoin = 'round'; c.strokeStyle = OUT; c.stroke(); c.restore();
}

// ---------- the question card and the answer buttons (DOM) ----------
const KIND_LABEL = { capital: 'Capital', flag: 'Flag', place: 'Place' };
function renderAsk() {
  const el = $('ask'); const q = S.q;
  if (!q) { el.classList.remove('show'); return; }
  const c = BY_CODE[q.code];
  el.className = 'show k-' + q.kind;
  const tag = `<span class="ktag">${KIND_LABEL[q.kind]}</span>`;
  if (q.kind === 'capital') el.innerHTML = `${tag}<p>What is the capital of <b>${esc(c.name)}</b>?</p>`;
  else if (q.kind === 'flag') el.innerHTML = `${tag}<img class="flag" alt="A country's flag" src="flags/${c.code}.svg"><p>Whose flag is this?</p>`;
  else el.innerHTML = `${tag}<p>Which country is lit up?</p>`;
  layoutDom();
}
function renderAnswers() {
  const box = $('answers'); box.innerHTML = '';
  if (!S.q) { box.classList.remove('show'); return; }
  box.classList.add('show');
  S.q.options.forEach((o, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ans'; b.disabled = true;
    b.innerHTML = `<i>${i + 1}</i><span>${esc(o)}</span>`;
    if (o.length > 22) b.classList.add('long');
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); A.initAudio(); choose(i); });
    b.addEventListener('click', (e) => { if (e.detail === 0) choose(i); }); // keyboard
    box.appendChild(b);
  });
}
function setButtons(on) { [...$('answers').children].forEach((b) => (b.disabled = !on)); }
function markAnswers() {
  const q = S.q;
  [...$('answers').children].forEach((b, i) => {
    b.disabled = true;
    if (q.options[i] === q.answer) b.classList.add('right');
    else if (i === S.chosen) b.classList.add('wrong');
    else b.classList.add('dim');
  });
}
export function layoutDom() {
  const g = geo(), st = $('stage').style;
  st.setProperty('--ask-top', g.askTop + 'px'); st.setProperty('--ask-h', g.askH + 'px');
  st.setProperty('--ans-top', g.ansTop + 'px'); st.setProperty('--bh', g.bh + 'px'); st.setProperty('--gap', g.gap + 'px');
}
export function resetScene() { S.run = null; S.q = null; S.phase = 'idle'; S.flight = null; S.fresh = null; S.res = null; renderAsk(); renderAnswers(); clearParts(); }

function hint(id, text) { SAVE.hintsSeen[id] = true; persist(); hooks.hint && hooks.hint(text); }
function say(t) { hooks.say && hooks.say(t); }
export const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
export { parts };

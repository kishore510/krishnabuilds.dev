// Runs a shootaround: steps the rules, turns their events into sound,
// particles, comic words, crowd moods and hints, and draws the court and
// the HUD.
import { V, OUT, ell, label, roundRect, hexA, clamp, line } from './gfx.js';
import { W, STEP, SPOTS, BALL_Y, FLOOR_Y, CALLS, HINTS, COURTS, RETURN, MOVE_AFTER, TRICK, BALL_R } from './data.js';
import * as R from './shot.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { SAVE, persist } from './save.js';
import { backdrop, drawFlag } from './scenery.js';
import { drawBall, ballShadow, drawStand, drawBoard, drawNet, drawRimBack, drawRimFront, makeCrowd, drawCrowd, drawCallBoard } from './art.js';

export const S = { g: null, crowd: [], mood: { cheer: 0, ooh: 0, t: 0, pulse: 0 }, acc: 0, shake: 0, netKick: 0, rimShake: 0, boardFlash: 0, callFlash: 0, drag: null, endT: -1, onEnd: null, lastTick: 99, banner: 0, menuCourt: 0 };
const $ = (id) => document.getElementById(id);
const CROWD_LEVEL = { chalk: 0.5, roof: 0.35, pier: 0.6, hall: 1.2, neon: 0.9 };

export function startGame(ci) {
  FX.clearParts();
  const g = R.newGame({ ci, seed: (Date.now() & 0xffffff) | 1, have: SAVE.stickers });
  Object.assign(S, { g, crowd: makeCrowd(g.court), acc: 0, shake: 0, netKick: 0, rimShake: 0, boardFlash: 0, callFlash: 0, drag: null, endT: -1, lastTick: 99, banner: 2.2 });
  A.initAudio();
  A.startSong(g.court.song, 'game', musicLevel);
  A.crowdOn(CROWD_LEVEL[g.court.id]);
  if (!SAVE.hintsSeen.flick) hint('flick', 0);
}
function musicLevel() { const g = S.g; if (!g) return 0; return g.mult >= 3 ? 3 : g.mult >= 2 ? 2 : g.streak >= 1 ? 1 : 0; }

// ---------- hints and toasts ----------
let hintTimer = 0, toastTimer = 0;
export function hint(key, delay = 0) {
  if (SAVE.hintsSeen[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  setTimeout(() => { const el = $('hint'); el.textContent = HINTS[key]; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 4200); }, delay);
}
export function toast(text) { const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1800); }

// ---------- events ----------
const sy = (y) => y + V.oy;
function handle(e) {
  const g = S.g, court = g.court;
  switch (e.type) {
    case 'launch': A.sfx.launch(e.ratio); break;
    case 'rim':
      A.sfx.rim(e.speed); S.rimShake = 1; S.mood.ooh = 1; S.shake = Math.max(S.shake, 3);
      FX.sparks(e.x, sy(e.y), '#ffd166', 6); break;
    case 'board': A.sfx.board(); S.boardFlash = 0.4; S.shake = Math.max(S.shake, 2); break;
    case 'net': A.sfx.net(g.ball && !g.ball.rimHits && !g.ball.board); S.netKick = 1; break;
    case 'make': {
      A.sfx.make(e);
      S.mood.cheer = e.called ? 1.6 : e.swish ? 1.2 : 0.9;
      const x = e.x, y = sy(e.y);
      FX.popText(x, y - 30, '+' + e.pts, '#ffd166', 22);
      FX.ring(x, y + 20, '#ffffff', false);
      const word = e.called ? 'CALLED IT!' : e.tricks.includes('buzzer') ? 'BUZZER BEATER!' : e.tricks.includes('rainbow') ? 'RAINBOW!' : e.tricks.includes('laser') ? 'LASER!' : e.rimHits >= 2 ? 'RATTLED IN!' : e.tricks.includes('swish') ? 'SWISH!' : e.board ? 'OFF THE GLASS!' : e.rimHits ? 'IN!' : null;
      if (word) FX.comic(clamp(x, 80, W - 80), y - 78, word, e.called ? '#2ec4b6' : '#ff4d6d', e.called || word.length > 8);
      if (e.called) { A.sfx.called(); S.callFlash = 0.8; FX.confetti(W); FX.burst(W / 2, 74, '#c8f7a8', 18, 1.2); }
      FX.burst(x, y + 30, court.accent, e.swish ? 14 : 8, 0.8);
      if (e.multUp) { A.sfx.mult(e.mult); toast(`${e.streak} in a row: points x${e.mult}!`); hint('streak', 900); }
      if (g.stats.makes === 1) hint('spot', 1400);
      if (court.move && g.makesHere === MOVE_AFTER) { toast('The hoop starts to move!'); hint('move', 600); }
      break;
    }
    case 'miss':
      A.sfx.miss(e); S.mood.ooh = 0.8;
      if (!e.rimHits && !e.board) { FX.comic(clamp(e.x, 80, W - 80), sy(g.hoop.y) + 10, 'AIRBALL!', '#8e7dff', false); A.sfx.airball(); }
      if (e.lostMult) toast('Streak over');
      if (e.short) hint('short', 300); else if (!e.rimHits) hint('wide', 300);
      break;
    case 'call': A.sfx.call(); S.callFlash = 0.5; hint('call', 500); break;
    case 'callGone': FX.popText(W / 2, 104, 'New call', '#ffffff', 12); break;
    case 'wind':
      if (Math.abs(e.wind) >= TRICK.wind) { A.sfx.wind(e.wind); FX.windStreak(W, V.H, e.wind < 0); }
      hint('wind', 200); break;
    case 'bounce': A.sfx.bounce(e.v); FX.dust(e.x, sy(FLOOR_Y), hexA('#ffffff', 0.5)); break;
    case 'sticker': {
      SAVE.stickers[e.id] = true; persist(); A.sfx.sticker();
      const st = STICKER_NAMES[e.id]; setTimeout(() => toast(`New sticker: ${st}!`), 700);
      break;
    }
    case 'buzzer': A.sfx.buzzer(); FX.comic(W / 2, 140, e.inAir ? 'BUZZER! IT\'S UP...' : 'BUZZER!', '#ffd166', true); break;
    case 'over': S.endT = 1.3; break;
    default: break;
  }
}
import { STICKERS } from './data.js';
const STICKER_NAMES = Object.fromEntries(STICKERS.map((s) => [s.id, s.name]));

export function update(dt) {
  const g = S.g;
  S.mood.t += dt; S.mood.pulse = V.reduced ? 0 : A.pulse();
  S.mood.cheer = Math.max(0, S.mood.cheer - dt * 0.7); S.mood.ooh = Math.max(0, S.mood.ooh - dt * 1.2);
  S.shake = Math.max(0, S.shake - dt * 20); S.netKick = Math.max(0, S.netKick - dt * 2.6); S.rimShake = Math.max(0, S.rimShake - dt * 5);
  S.boardFlash -= dt; S.callFlash = Math.max(0, S.callFlash - dt * 1.5); S.banner = Math.max(0, S.banner - dt);
  if (!g) return;
  if (!g.over) {
    S.acc += dt;
    while (S.acc >= STEP) { S.acc -= STEP; R.step(g); for (const e of g.events) handle(e); g.events.length = 0; if (g.over) break; }
    const s = Math.ceil(g.timeLeft);
    if (s <= 5 && s >= 1 && s < S.lastTick && !g.buzzer) A.sfx.tick(s === 1);
    S.lastTick = s;
  } else if (S.endT > 0) {
    // the loose balls keep bouncing under the result
    S.acc += dt; while (S.acc >= STEP) { S.acc -= STEP; g.over = false; R.step(g); g.over = true; for (const e of g.events) if (e.type === 'bounce') handle(e); g.events.length = 0; }
    S.endT -= dt;
    if (S.endT <= 0 && S.onEnd) S.onEnd(g);
  }
  if (g.court.id === 'neon' && Math.random() < dt * 30) FX.rain(W, V.H, g.wind);
  FX.updateParts(dt);
}

// ---------- drawing ----------
function drawSpots(g) {
  const c = V.ctx;
  SPOTS.forEach((sp, i) => {
    const on = i === g.spot, y = sy(FLOOR_Y) + 6;
    ell(sp.x, y, 22, 6, on ? hexA('#ffffff', 0.55 + S.mood.pulse * 0.25) : hexA('#ffffff', 0.18), on ? 2 : 0);
    if (sp.corner) label('3', sp.x, y + 12, 10, on ? '#ffd166' : hexA('#ffffff', 0.6));
  });
}
function restingBall(g) {
  if (g.over || g.buzzer || g.ball) return null;
  const sp = SPOTS[g.spot];
  if (g.ready) return { x: sp.x, y: BALL_Y - Math.abs(Math.sin(S.mood.t * 3)) * (V.reduced ? 0 : 3), spin: 0 };
  // rolling back in from the nearer side
  const u = clamp(g.returnT / RETURN, 0, 1), side = sp.x < W / 2 ? -1 : 1;
  return { x: sp.x + side * u * 200, y: BALL_Y - Math.abs(Math.sin(u * 9)) * 26 * u, spin: side * u * 6 };
}
function drawAim(g, bx, by) {
  const d = S.drag;
  if (!d || !R.canShoot(g)) return;
  const dx = d.x - d.x0, dy = d.y - d.y0;
  if (!R.isFlick(dx, dy)) return;
  const v = R.launchVelocity(dx, dy), ratio = v.ratio;
  // a dotted path for the first moment of flight, coloured by strength
  const col = ratio < 0.85 ? '#8ecae6' : ratio < 1.3 ? '#7ae582' : '#ff8fab';
  const c = V.ctx;
  for (let i = 1; i <= 7; i++) {
    const t = i * 0.045, x = bx + v.vx * t, y = by + v.vy * t + 750 * t * t;
    ell(x, y, 4.5 - i * 0.35, 4.5 - i * 0.35, col, 1.5);
  }
  // the strength bar beside the ball
  const h = 70, x0 = bx + (bx > W / 2 ? -46 : 36), y0 = by - h / 2;
  roundRect(x0, y0, 10, h, 5); c.fillStyle = hexA('#000000', 0.35); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  const f = clamp((ratio - 0.65) / 0.85, 0, 1);
  roundRect(x0 + 2, y0 + h - 2 - (h - 4) * f, 6, (h - 4) * f, 3); c.fillStyle = col; c.fill();
}
function drawHud(g) {
  const c = V.ctx;
  label(String(g.score), 16, 26, 26, '#ffffff', 'left');
  if (g.mult > 1) { roundRect(14, 44, 40, 20, 8); c.fillStyle = g.mult >= 3 ? '#ff4d6d' : '#ffd166'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke(); label('x' + g.mult, 34, 54, 12, '#ffffff'); }
  else if (g.streak > 0) label(`${g.streak} in a row`, 16, 54, 10, '#ffffff', 'left', 800);
  const s = Math.ceil(g.timeLeft), low = s <= 10;
  const throb = low && !V.reduced ? 1 + (S.mood.t % 1 < 0.15 ? 0.14 : 0) : 1;
  c.save(); c.translate(W / 2, 24); c.scale(throb, throb); label(g.buzzer ? '0' : String(s), 0, 0, 26, low ? '#ff6b6b' : '#ffffff'); c.restore();
  // the key to the next court, as a thin bar under the clock
  const court = g.court;
  if (court.key && !(SAVE.best[court.id] >= court.key)) {
    const f = clamp(g.score / court.key, 0, 1), w = 96, x0 = W / 2 - w / 2;
    roundRect(x0, 42, w, 9, 4.5); c.fillStyle = hexA('#000000', 0.35); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    if (f > 0) { roundRect(x0 + 1.5, 43.5, (w - 3) * f, 6, 3); c.fillStyle = f >= 1 ? '#7ae582' : '#ffd166'; c.fill(); }
    label(f >= 1 ? 'COURT OPEN!' : `KEY ${court.key}`, W / 2, 59, 8.5, '#ffffff', 'center', 800);
  } else {
    const b = SAVE.best[court.id] || 0;
    label(b ? `BEST ${b}` : court.name.toUpperCase(), W / 2, 48, 9, '#ffd166', 'center', 800);
  }
  if (g.call) drawCallBoard(W / 2, 92, Object.assign({ left: g.call.left }, CALLS[g.call.id]), S.callFlash, S.mood.t);
  // the wind, in words, by the flag
  if (court.wind && g.wind) { const a = Math.abs(g.wind) >= TRICK.wind; label((g.wind < 0 ? '◀ ' : '') + (a ? 'STRONG' : 'BREEZE') + (g.wind > 0 ? ' ▶' : ''), 46, sy(400) - 190, 9, a ? '#ffd166' : '#ffffff', 'left', 900); }
  if (S.banner > 0) {
    const a = Math.min(1, S.banner * 2), y = sy(300);
    c.globalAlpha = a; roundRect(40, y - 26, W - 80, 52, 14); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
    label(court.name.toUpperCase(), W / 2, y - 7, 20, court.accent); label(court.key ? `Score ${court.key} to open the next court` : 'Set your best', W / 2, y + 13, 10, '#ffffff', 'center', 800);
    c.globalAlpha = 1;
  }
}

export function drawScene(dt) {
  const g = S.g, c = V.ctx, court = g.court;
  c.save();
  if (S.shake > 0 && !V.reduced) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  c.drawImage(backdrop(court), 0, 0, W, V.H);
  drawFlag(court, g.wind, S.mood.t);
  drawCrowd(S.crowd, S.mood, court);
  drawSpots(g);
  const h = g.hoop, shake = S.rimShake * Math.sin(S.mood.t * 60) * 2;
  // shadows first
  if (g.ball) ballShadow(g.ball.x, sy(g.ball.y), sy(FLOOR_Y));
  for (const l of g.loose) ballShadow(l.x, sy(l.y), sy(FLOOR_Y));
  const rest = restingBall(g); if (rest) ballShadow(rest.x, sy(rest.y), sy(FLOOR_Y));
  drawStand(court, h);
  drawBoard(court, h, S.boardFlash);
  drawRimBack(court, h, shake);
  // a ball on its way down through the hoop is behind the net and front rim
  const behind = (b) => b.reachedRim !== false && b.y >= h.y - 4 && b.y < h.y + 70 && Math.abs(b.x - h.x) < 60;
  const balls = [];
  if (g.ball) balls.push({ x: g.ball.x, y: g.ball.y, spin: g.ball.spin, behind: g.ball.reachedRim && behind(g.ball) });
  for (const l of g.loose) balls.push({ x: l.x, y: l.y, spin: l.spin, behind: l.made && behind(l) });
  for (const b of balls) if (b.behind) drawBall(b.x, sy(b.y), b.spin);
  drawNet(h, S.netKick, S.mood.t);
  drawRimFront(court, h, shake);
  for (const b of balls) if (!b.behind) drawBall(b.x, sy(b.y), b.spin);
  if (rest) { drawBall(rest.x, sy(rest.y), rest.spin); drawAim(g, rest.x, sy(rest.y)); }
  FX.drawParts();
  c.restore();
  drawHud(g);
  void dt;
}

// the title's backdrop: a court with a ball that shoots itself now and then
export function drawMenuScene(dt) {
  const court = COURTS[S.menuCourt] || COURTS[0];
  if (!S.g || S.g.ci !== S.menuCourt || !S.g.demo) {
    S.g = R.newGame({ ci: S.menuCourt, seed: 7 }); S.g.demo = true; S.g.timeLeft = 1e9; S.crowd = makeCrowd(court); S.demoT = 1;
  }
  const g = S.g;
  S.mood.t += dt; S.mood.pulse = V.reduced ? 0 : A.pulse(); S.mood.cheer = Math.max(0, S.mood.cheer - dt * 0.7); S.mood.ooh = Math.max(0, S.mood.ooh - dt);
  S.netKick = Math.max(0, S.netKick - dt * 2.6); S.rimShake = Math.max(0, S.rimShake - dt * 5);
  S.acc += dt;
  while (S.acc >= STEP) {
    S.acc -= STEP; R.step(g);
    for (const e of g.events) { if (e.type === 'net') S.netKick = 1; if (e.type === 'make') S.mood.cheer = 1; if (e.type === 'rim') { S.rimShake = 1; S.mood.ooh = 1; } }
    g.events.length = 0;
  }
  if (R.canShoot(g) && (S.demoT -= dt) <= 0) {
    // a lazy demo flick, roughly right
    const sp = SPOTS[g.spot], dx = (g.hoop.x - sp.x) * 0.62 + (Math.random() - 0.5) * 8;
    R.flick(g, dx, -140 - Math.random() * 20); S.demoT = 1.2;
  }
  const c = V.ctx;
  c.drawImage(backdrop(court), 0, 0, W, V.H);
  drawFlag(court, g.wind, S.mood.t);
  drawCrowd(S.crowd, S.mood, court);
  const h = g.hoop;
  drawStand(court, h); drawBoard(court, h, 0); drawRimBack(court, h, 0);
  const all = [...(g.ball ? [g.ball] : []), ...g.loose];
  const behind = (b) => b.y >= h.y - 4 && b.y < h.y + 70 && Math.abs(b.x - h.x) < 60 && (b.made || b.reachedRim);
  for (const b of all) if (behind(b)) drawBall(b.x, sy(b.y), b.spin);
  drawNet(h, S.netKick, S.mood.t); drawRimFront(court, h, S.rimShake * Math.sin(S.mood.t * 60) * 2);
  for (const b of all) if (!behind(b)) drawBall(b.x, sy(b.y), b.spin);
  const rest = restingBall(g); if (rest) drawBall(rest.x, sy(rest.y), rest.spin);
  // a veil so the title reads
  c.fillStyle = hexA('#120818', 0.5); c.fillRect(0, 0, W, V.H);
  void line; void BALL_R;
}

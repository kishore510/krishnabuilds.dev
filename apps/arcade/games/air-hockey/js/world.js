// Runs a match: steps the rules, turns their events into sound, pictures and
// hints, and draws the hall, the table, the rival leaning over the far end,
// the mallets, the puck and its trail, and the HUD. The title screen plays a
// match between two rivals in the background.
import { V, OUT, ell, line, roundRect, label, glow, hexA, clamp, mix } from './gfx.js';
import { W, DT, TW, TH, RAIL, TABLE_X, HUD_H, ZONE_MIN, ZONE_MAX, FOOT_MIN, TABLES, RIVAL, RIVALS, HINTS, GOAL, TURN, PUCK, aiFor } from './data.js';
import * as Rules from './rules.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { SAVE, persist } from './save.js';
import { mallet, puck, rival } from './art.js';
import { drawHall, bulbs, turntable, gateBar } from './scenery.js';

export const YOU = '#3ec5ff';
export const S = {
  m: null, rival: null, mode: 'demo', onEnd: null, acc: 0, shake: 0, flash: 0, flashCol: '#ffffff',
  trail: [], ang: 0, sq: [0, 0], mood: 'idle', moodT: 0, blink: 0, blinkT: 2.5, banner: null, endT: -1,
  scoreFlash: [0, 0], turnAng: 0, demo: null, lastSpin: 0, hot: 0, rallyShown: 0,
};
const $ = (id) => document.getElementById(id);

// the stage's layout for a screen height: the room, the table and the floor
export function layout(H) {
  const zone = clamp(H - HUD_H - (TH + RAIL * 2) - FOOT_MIN, ZONE_MIN, ZONE_MAX);
  const top = HUD_H + zone;
  return { zone, top, y0: top + RAIL, foot: H - top - TH - RAIL * 2 };
}
export let L = layout(V.H);
export function relayout() { L = layout(V.H); }
// screen to table coordinates
export function toTable(x, y) { return { x: x - TABLE_X, y: y - L.y0 }; }

// ---------- hints and toasts ----------
let hintTimer = 0, toastTimer = 0;
export function hint(key, delay) {
  if (SAVE.hintsSeen[key] || !HINTS[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  setTimeout(() => { const el = $('hint'); if (!el || !S.m || !document.body.classList.contains('playing')) return; el.textContent = HINTS[key]; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 4200); }, delay || 0);
}
export function toast(text) { const el = $('toast'); if (!el) return; el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1600); }

// music layers: the rally, plus one in the last twenty seconds
export function levelOf(m) { if (!m) return 0; return Math.min(3, Math.floor(m.rally / 5) + (Rules.timeLeft(m) < 20 ? 1 : 0)); }

// opts: { rival, tier, mode: 'league' | 'friendly' }
export function startMatch(opts) {
  const R = RIVAL[opts.rival];
  const m = Rules.newMatch({ table: R.table, seed: (Math.random() * 2 ** 31) >>> 0 || 1, ai: [null, aiFor(R.id, opts.tier)] });
  Object.assign(S, { m, rival: R, mode: opts.mode, tier: opts.tier, acc: 0, shake: 0, flash: 0, trail: [], ang: 0, sq: [0, 0], mood: 'idle', moodT: 0, endT: -1, scoreFlash: [0, 0], hot: 0, rallyShown: 0, lastSpin: 0 });
  S.banner = { t: 0, title: `${R.name}, ${R.title}`, sub: TABLES[R.table].name };
  FX.clearParts();
  A.startSong(TABLES[R.table].song, 'game', () => levelOf(S.m));
  A.sfx.whistle();
  handle(m.events); m.events.length = 0;
  hint('first', 400);
  const tw = TABLES[R.table].twist;
  if (tw) hint(tw, 4800);
}
export function aim(x, y) { const m = S.m; if (!m || m.over) return; const p = toTable(x, y); Rules.setTarget(m, p.x, p.y); }

function setMood(mood, t) { S.mood = mood; S.moodT = t || 0; }
function goalWord(e) { return e.own ? 'OWN GOAL!' : e.curl ? 'CURLER!' : e.smash ? 'SMASH!' : e.bank ? 'BANK SHOT!' : 'GOAL!'; }
function handle(evs) {
  const m = S.m, live = S.mode !== 'demo';
  for (const e of evs) {
    const sx = TABLE_X + (e.x || 0), sy = L.y0 + (e.y || 0);
    switch (e.type) {
      case 'serve':
        if (!live) break;
        A.sfx.serve();
        if (e.who === 0) hint('serve', 300);
        break;
      case 'hit': {
        S.sq[e.who] = 1;
        if (live) A.sfx.hit(e.speed, e.who, e.smash);
        if (e.smash) { FX.sparks(sx, sy, '#ffd166', 10, 1.2); FX.ring(sx, sy, '#ffd166'); S.shake = Math.max(S.shake, 3); if (live && e.who === 0) FX.comic(sx, sy - 20, 'SMASH', '#ff6b3d'); }
        else FX.sparks(sx, sy, '#ffffff', 4, 0.7);
        if (live && Math.abs(e.spin) > 1.1) { A.sfx.curl(e.spin); if (e.who === 0) hint('curled', 900); }
        if (live && e.save) { A.sfx.save(); if (e.who === 0) FX.popText(sx, sy - 24, 'SAVE!', '#8ff0ff', 14); else setMood('worry', 0.6); }
        if (live && e.rally && e.rally % 10 === 0 && e.rally > S.rallyShown) { S.rallyShown = e.rally; A.sfx.rally(e.rally); FX.popText(W / 2, L.y0 + TH / 2 - 30, `RALLY ${e.rally}`, '#fff3b0', 15); }
        if (e.who === 0 && Math.abs(e.spin) < 0.3 && SAVE.totals.matches >= 1) hint('curl', 2500);
        break;
      }
      case 'wall':
        if (live) (m.twist === 'springs' ? A.sfx.spring : A.sfx.wall)(e.speed);
        if (e.speed > 500) FX.sparks(sx, sy, TABLES[m.table].glow, 3, 0.6);
        break;
      case 'post': if (live) A.sfx.post(); FX.sparks(sx, sy, '#ffffff', 6, 0.8); S.shake = Math.max(S.shake, 2); break;
      case 'bump': if (live) A.sfx.bump(); FX.ring(sx, sy, '#ffd23f'); break;
      case 'gate': if (live) A.sfx.gate(); FX.sparks(sx, sy, '#f2c14e', 5, 0.7); break;
      case 'tick': if (live) { A.sfx.tick(e.left); if (e.left === 10) toast(HINTS.clock); } break;
      case 'goal': {
        const mine = e.who === 0, gy = mine ? L.y0 - 6 : L.y0 + TH + 6, gx = TABLE_X + clamp(e.x, GOAL.x0 + 10, GOAL.x1 - 10);
        S.scoreFlash[e.who] = 1;
        if (live) {
          A.sfx.goal(mine, e.curl || e.smash || e.bank);
          if (mine) { FX.comic(W / 2, L.y0 + TH * 0.3, goalWord(e), '#ff4d6d', true); FX.confettiAt(gx, gy, [YOU, '#ffffff', '#ffd166'], 40); setMood('sad', 1.6); S.flash = 0.5; S.flashCol = YOU; }
          else { FX.comic(W / 2, L.y0 + TH * 0.7, e.own ? 'OWN GOAL!' : `${S.rival.name.toUpperCase()} SCORES`, '#6b3fa0', true); FX.confettiAt(gx, gy, [S.rival.look.mallet, '#ffffff'], 24); setMood('cheer', 1.6); S.flash = 0.35; S.flashCol = '#ff3b3b'; }
          if (e.curl && mine) toast('A curler! The puck bent past them.');
          S.shake = Math.max(S.shake, 6);
        }
        FX.shell(gx, gy, mine ? YOU : (S.rival ? S.rival.look.mallet : '#ffffff'), live ? 26 : 10, live);
        break;
      }
      case 'over': {
        if (!live) break;
        const res = e.winner === 0 ? 1 : e.winner === 1 ? -1 : 0;
        A.sfx.end(res); A.fadeSong(2.2);
        setMood(res > 0 ? 'sad' : res < 0 ? 'cheer' : 'idle', 99);
        S.endT = 1.8;
        if (res > 0) FX.confetti(W);
        break;
      }
    }
  }
}

export function update(dt) {
  const m = S.m; if (!m) return;
  if (S.banner) { S.banner.t += dt; if (S.banner.t > 2.2) S.banner = null; }
  S.acc += dt;
  let n = 0;
  while (S.acc >= DT && n < 40) { Rules.step(m); S.acc -= DT; n++; if (m.events.length) { handle(m.events); m.events.length = 0; } }
  if (n >= 40) S.acc = 0;
  tickLooks(dt);
  if (S.endT > 0) { S.endT -= dt; if (S.endT <= 0 && S.onEnd) S.onEnd(m); }
}
function tickLooks(dt) {
  const m = S.m, p = m.puck;
  S.ang += p.spin * dt * 3 + Math.hypot(p.vx, p.vy) * dt * 0.004;
  if (m.state === 'play') { S.trail.push({ x: p.x, y: p.y, sp: Math.hypot(p.vx, p.vy), curl: Math.abs(p.spin) > 0.6 }); if (S.trail.length > 14) S.trail.shift(); }
  else if (S.trail.length) S.trail.shift();
  S.sq[0] = Math.max(0, S.sq[0] - dt * 6); S.sq[1] = Math.max(0, S.sq[1] - dt * 6);
  S.scoreFlash[0] = Math.max(0, S.scoreFlash[0] - dt * 1.5); S.scoreFlash[1] = Math.max(0, S.scoreFlash[1] - dt * 1.5);
  S.shake = Math.max(0, S.shake - dt * 18); S.flash = Math.max(0, S.flash - dt * 1.6);
  if (m.twist === 'turntable') S.turnAng += Rules.turnDir(m) * dt * 1.4;
  S.blinkT -= dt; if (S.blinkT <= 0) { S.blink = 0.12; S.blinkT = 2 + Math.random() * 3; } S.blink = Math.max(0, S.blink - dt);
  if (S.moodT > 0 && S.moodT < 90) { S.moodT -= dt; if (S.moodT <= 0) S.mood = 'idle'; }
  if (S.moodT <= 0) {
    const fast = p.vy < -500 && p.y < TH * 0.6;
    S.mood = fast ? 'worry' : p.y < TH / 2 ? 'focus' : 'idle';
  }
  FX.updateParts(dt);
}

// ---------- drawing ----------
export function drawScene(dt) {
  const m = S.m, c = V.ctx;
  if (!m) return;
  const T = TABLES[m.table], beat = A.pulse(), red = V.reduced;
  c.save();
  if (S.shake > 0 && !red) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  drawHall(m.table, L);
  // the rival leans over the far end
  if (S.rival) {
    const R = S.rival, s = clamp((L.zone + 30) / 140, 0.5, 1.05);
    const look = clamp((m.puck.x - TW / 2) / (TW / 2), -1, 1);
    rival(R.look, TABLE_X + TW / 2 + clamp(m.mal[1].x - TW / 2, -60, 60) * 0.25, L.top + 4, s, S.mood, look, S.blink > 0, V.clock, red ? 0 : beat);
  }
  bulbs(T, L.top, beat, V.clock);
  bulbs(T, L.top + TH + RAIL, beat, V.clock + 0.5);
  // twists drawn live
  if (m.twist === 'turntable') turntable(TABLE_X + TURN.x, L.y0 + TURN.y, S.turnAng, Rules.turnDir(m));
  if (m.twist === 'gates') { gateBar(TABLE_X + Rules.gateX(m, 0), L.y0, 0); gateBar(TABLE_X + Rules.gateX(m, 1), L.y0 + TH, 0); }
  // goal slots glow after a goal
  for (let i = 0; i < 2; i++) if (S.scoreFlash[i] > 0) {
    const gy = i === 0 ? L.top + RAIL / 2 : L.y0 + TH + RAIL / 2;
    c.globalAlpha = S.scoreFlash[i]; glow(TABLE_X + TW / 2, gy, 90, i === 0 ? YOU : S.rival ? S.rival.look.mallet : '#ffffff', 0.8); c.globalAlpha = 1;
  }
  c.save(); c.translate(TABLE_X, L.y0);
  // the trail: warm when it's fast, violet when it curls
  const tr = S.trail;
  for (let i = 1; i < tr.length; i++) {
    const a = i / tr.length, q = tr[i], o = tr[i - 1];
    const col = q.curl ? '#c77dff' : q.sp > 900 ? '#ff9f1c' : '#ffffff';
    c.globalAlpha = a * (q.sp > 300 ? 0.5 : 0.2);
    line(o.x, o.y, q.x, q.y, 3 + a * 14 * Math.min(1, q.sp / 900), col);
  }
  c.globalAlpha = 1;
  const p = m.puck;
  // a scored puck drops out of sight into the slot
  if (p.y > -PUCK.r && p.y < TH + PUCK.r) puck(p, S.ang, Math.hypot(p.vx, p.vy) > 900, Math.abs(p.spin) > 0.6);
  mallet(m.mal[1].x, m.mal[1].y, S.rival ? S.rival.look.mallet : '#ff5d5d', S.sq[1], 0);
  mallet(m.mal[0].x, m.mal[0].y, S.mode === 'demo' && S.demo ? S.demo.col : YOU, S.sq[0], m.server === 0 && m.state === 'play' && p.hitter === -1 ? 0.25 + beat * 0.25 : 0);
  c.restore();
  FX.drawParts();
  c.restore();
  if (S.flash > 0 && !red) { c.globalAlpha = S.flash * 0.35; c.fillStyle = S.flashCol; c.fillRect(0, 0, W, V.H); c.globalAlpha = 1; }
  if (S.mode !== 'demo') { drawHud(m); if (S.banner) drawBanner(S.banner); }
}

function chip(x, w, name, score, col, flash, align) {
  const c = V.ctx, y = 8, h = 34, s = 1 + flash * 0.25;
  roundRect(x, y, w, h, 10); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  roundRect(align === 'l' ? x + w - 36 : x, y, 36, h, 10); c.fillStyle = col; c.fill(); c.stroke();
  c.save(); c.translate(align === 'l' ? x + w - 18 : x + 18, y + h / 2 + 1); c.scale(s, s); label(String(score), 0, 0, 20, '#ffffff'); c.restore();
  c.font = '900 12px system-ui, sans-serif'; c.fillStyle = OUT; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(name, align === 'l' ? x + (w - 36) / 2 : x + 36 + (w - 36) / 2, y + h / 2 + 1);
}
function drawHud(m) {
  const c = V.ctx;
  c.fillStyle = 'rgba(20,10,30,0.82)'; c.fillRect(0, 0, W, HUD_H);
  line(0, HUD_H, W, HUD_H, 3, OUT);
  chip(8, 88, 'YOU', m.score[0], YOU, S.scoreFlash[0], 'l');
  chip(186, 88, S.rival.name.toUpperCase(), m.score[1], S.rival.look.mallet, S.scoreFlash[1], 'r');
  const left = Math.ceil(Rules.timeLeft(m)), mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
  const low = left <= 10 && m.state !== 'over';
  label(`${mm}:${ss}`, 141, 26, low ? 21 + A.pulse() * 3 : 19, low ? '#ff6b6b' : '#fff3b0');
}
function drawBanner(b) {
  const c = V.ctx, a = b.t < 0.25 ? b.t / 0.25 : b.t > 1.8 ? Math.max(0, (2.2 - b.t) / 0.4) : 1;
  c.globalAlpha = a;
  const y = L.y0 + TH / 2;
  roundRect(30, y - 34, W - 60, 68, 16); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = OUT; c.stroke();
  label(b.title, W / 2, y - 10, 19, '#ff6b3d');
  c.font = '800 13px system-ui, sans-serif'; c.fillStyle = OUT; c.textAlign = 'center'; c.fillText(b.sub, W / 2, y + 16);
  c.globalAlpha = 1;
}

// ---------- the title: two rivals play on the pier ----------
export function startDemo() {
  const a = RIVALS[(Math.random() * RIVALS.length) | 0];
  let b = RIVALS[(Math.random() * RIVALS.length) | 0]; if (b === a) b = RIVALS[(RIVALS.indexOf(a) + 1) % RIVALS.length];
  const m = Rules.newMatch({ table: b.table, seed: (Math.random() * 1e9) | 0, time: 0, ai: [aiFor(a.id, 2), aiFor(b.id, 2)] });
  Object.assign(S, { m, rival: b, mode: 'demo', acc: 0, trail: [], endT: -1, demo: { col: a.look.mallet }, mood: 'idle', moodT: 0, banner: null });
}
export function drawMenuScene(dt) {
  if (!S.m || S.mode !== 'demo') startDemo();
  const m = S.m;
  S.acc += dt; let n = 0;
  while (S.acc >= DT && n < 40) { Rules.step(m); S.acc -= DT; n++; if (m.events.length) { handle(m.events); m.events.length = 0; } }
  if (n >= 40) S.acc = 0;
  // after three goals, new players step up
  if (m.score[0] + m.score[1] >= 3 && m.state === 'play') startDemo();
  tickLooks(dt);
  drawScene(dt);
  V.ctx.fillStyle = 'rgba(20,8,36,0.42)'; V.ctx.fillRect(0, 0, W, V.H);
}

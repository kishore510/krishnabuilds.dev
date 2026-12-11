// Runs a chase ball by ball: the run-up, the flight, the swipe, the shot
// and the fielding, turning the rules' results into pictures, sound,
// comic words, hints and the scoreboard. Also plays itself behind the menus.
import { V, OUT, ell, label, roundRect, hexA, clamp, lerp } from './gfx.js';
import { W, CONTACT_Z, BAT_AT, PITCH, BOUNDARY, SWIPE_MIN, LOFT_PX, RESOLVE_AFTER, TIMING, HINTS, STYLE_NAMES, FIXTURES, SHOT } from './data.js';
import * as R from './rules.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { SAVE, persist } from './save.js';
import { proj, ground, SKIES, person, batter, stumps, ball as drawBall, pitchMark, tellBubble, fieldMap } from './view.js';

const RUNUP = 1.55, BETWEEN = 1.0, BOWL_X = 0.5;
export const S = {
  m: null, demo: false, phase: 'idle', pt: 0, ft: 0, flightStart: 0, clock: 0,
  sw: null, pend: null, o: null, at: 0, dur: 0, revealed: false, launch: null,
  trail: [], bails: null, stumpsOut: 0, shake: 0, mood: 1, shown: null, fpos: [], newBatT: 0,
  onEnd: null, lastBounce: false, steps: 0, birdT: 3, msg: '', hintQ: [],
};
const $ = (id) => document.getElementById(id);
const sky = () => (S.m ? S.m.fx.sky : 'noon');

// ---------- hints and toasts ----------
let hintTimer = 0, toastTimer = 0;
export function hint(key, delay = 0) {
  if (S.demo || SAVE.hintsSeen[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  setTimeout(() => { const el = $('hint'); el.textContent = HINTS[key]; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 4600); }, delay);
}
export function toast(text, ms = 1800) { if (S.demo) return; const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms); }

// ---------- a match ----------
export function startMatch(fixture, seed, demo) {
  FX.clearParts();
  S.m = R.newMatch({ fixture, seed, have: demo ? {} : SAVE.stamps });
  S.demo = !!demo;
  S.shown = { runs: 0, wkts: 0, balls: 0, over: [] };
  S.ended = false; S.lastD = null; S.facing = null; S.pend = null; S.sw = null; S.gloved = false; S.caughtFx = false; S.roped = false;
  S.mood = 1; S.bails = null; S.stumpsOut = 0; S.trail = []; S.o = null;
  resetField();
  toPhase('between'); S.pt = BETWEEN - 0.6;
  if (!demo) {
    A.initAudio(); A.startSong(S.m.fx.sky, 'game', musicLevel); A.crowdOn(S.m.fx.final ? 1.4 : 1);
    if (S.m.fx.ring === 0) hint('shadow', 600);
  }
}
function musicLevel() {
  const m = S.m; if (!m) return 0;
  const lastOver = m.ballsMax - m.balls <= 6;
  return clamp(Math.round(S.mood) + (lastOver ? 1 : 0), 0, 3);
}
function resetField() { S.fpos = S.m.field.map((f) => ({ x: f.x, z: f.z, hx: f.x, hz: f.z, pose: 'stand', t: Math.random() * 3 })); }
function toPhase(p) { S.phase = p; S.pt = 0; }

// ---------- input ----------
// game time (seconds since release) of an input event
const flightTimeAt = (ts) => (ts - S.flightStart) / 1000;
export function swipeStart(x, y, id, ts) {
  if (S.demo || S.sw || S.pend || S.o) return;
  if (S.phase !== 'flight' && S.phase !== 'runup') return;
  S.sw = { id, x0: x, y0: y, x, y, crossed: false, ts };
}
export function swipeMove(x, y, id, ts) {
  const w = S.sw; if (!w || w.id !== id) return;
  w.x = x; w.y = y;
  const dx = x - w.x0, dy = y - w.y0, len = Math.hypot(dx, dy);
  if (!w.crossed && len >= SWIPE_MIN) {
    if (S.phase !== 'flight') { w.x0 = x; w.y0 = y; return; } // too soon: the ball isn't bowled yet
    w.crossed = true; w.tc = flightTimeAt(ts); w.angle = Math.atan2(dx, -dy);
    S.pend = { tc: w.tc, angle: w.angle, len, started: S.ft };
    A.sfx.whoosh();
  }
  if (S.pend && !S.pend.done) { S.pend.len = Math.max(S.pend.len, len); if (len >= LOFT_PX) resolveSwing(); }
}
export function swipeEnd(id) {
  const w = S.sw; if (!w || w.id !== id) return;
  S.sw = null;
  if (S.pend && !S.pend.done) resolveSwing();
}
function resolveSwing() {
  const P = S.pend; if (!P || P.done || !S.m.ball) return;
  P.done = true;
  const fl = S.m.ball.fl;
  const err = P.tc - fl.tA;
  const o = R.playShot(S.m, { err, angle: P.angle, loft: P.len >= LOFT_PX * 0.9 });
  begin(o);
}
// the title's demo plays itself
function demoSwing() {
  const m = S.m, fl = m.ball.fl;
  if (S.pend || S.o || S.ft < fl.tA - 0.12) return;
  const c = R.choose(m, { read: 1 });
  const err = (Math.random() - 0.5) * 0.08;
  S.pend = { tc: fl.tA + err, angle: c.a, len: c.loft ? LOFT_PX : 40, started: S.ft, done: true };
  A.sfx.whoosh();
  begin(R.playShot(m, { err, angle: c.a, loft: c.loft }));
}

// ---------- after the ball: what to show ----------
function begin(o) {
  S.o = o; S.at = 0; S.revealed = false; S.trail = [];
  const m = S.m, fl = m.ball ? m.ball.fl : S.lastFl;
  o.fl = fl;
  if (o.contact) {
    S.launch = Math.max(S.ft, fl.tA);
    if (o.edge) A.sfx.edge(); else A.sfx.bat(o.tier);
    if (o.tier === 'perfect' && !o.edge) { FX.ring(S.batMid ? S.batMid.mx : W / 2, S.batMid ? S.batMid.my : 300, '#fff4dc', false); S.shake = Math.max(S.shake, 2); }
  } else S.launch = null;
  // how long to watch it
  const p = o.path;
  if (!p) o.dur = o.out ? fl.tS - S.ft + 1.2 : Math.max(0.9, fl.tS - S.ft + 0.7);
  else if (p.kind === 'ground') o.dur = p.t + 0.55;
  else o.dur = p.T + (p.six ? 0.9 : p.caught ? 0.7 : p.dropped ? 0.9 : 1.3);
  o.dur = clamp(o.dur, 0.9, 4.2);
  // timing feedback by the bat
  if (!S.demo && o.swung && o.tier !== 'perfect') {
    const word = o.tier === 'miss' ? (o.early ? 'TOO EARLY' : 'TOO LATE') : o.tier === 'edge' ? (o.early ? 'EARLY · EDGE' : 'LATE · EDGE') : o.early ? 'A BIT EARLY' : 'A BIT LATE';
    FX.popText(W / 2 + 40, V.oy + 230, word, '#ffd166', 13);
    if (o.tier !== 'miss') hint(o.early ? 'early' : 'late', 1600);
  } else if (!S.demo && o.tier === 'perfect') FX.popText(W / 2 + 40, V.oy + 230, 'MIDDLED!', '#c8f7a8', 14);
  toPhase('after');
}
// the ball's place during the fielding, from the rules' path
function pathPos(o, t) {
  const p = o.path, fl = o.fl, org = { x: fl.at.x, y: fl.at.y, z: CONTACT_Z };
  const along = (s) => { const k = Math.max(0, 1 - s / 4); return { x: Math.sin(p.a) * s + org.x * k, z: Math.cos(p.a) * s + org.z * k }; };
  if (p.kind === 'ground') {
    const dec = SHOT.groundDecel, tt = Math.min(t, p.t), s = Math.min(p.stop, p.v * tt - 0.5 * dec * tt * tt);
    const q = along(Math.max(0, s));
    const hop = s < 6 ? Math.abs(Math.sin(s * 1.4)) * 0.25 * (1 - s / 6) : 0;
    return { ...q, y: 0.04 + hop + org.y * Math.max(0, 1 - s / 2) };
  }
  // in the air
  if (p.keeper) { const u = clamp(t / 0.35, 0, 1); return { x: lerp(org.x, 0.2, u), y: lerp(org.y, 0.9, u), z: lerp(CONTACT_Z, -3.5, u) }; }
  const u = t / p.T, hmax = p.carry < 36 ? 9 : Math.max(4, p.carry * 0.2);
  if (u <= 1 || p.six) {
    const uu = p.six ? Math.min(u, 1.4) : u;
    const q = along(p.carry * uu);
    return { ...q, y: Math.max(0.04, lerp(org.y, 0, Math.min(1, uu)) + 4 * hmax * uu * (1 - uu)) };
  }
  if (p.caught) { const f = S.fpos[p.catcher]; return f ? { x: f.x, y: 1.5, z: f.z } : along(p.carry); }
  const k = clamp((t - p.T) / 1.1, 0, 1), s = p.carry + (p.roll || 0) * (1 - (1 - k) * (1 - k));
  return { ...along(s), y: 0.04 + (1 - k) * 0.4 * Math.abs(Math.sin(k * 6)) };
}
function reveal(o) {
  if (S.revealed) return; S.revealed = true;
  const m = S.m, cx = W / 2, cy = V.oy + 150;
  S.shown = { runs: m.runs, wkts: m.wkts, balls: m.balls, over: o.overUp ? m.overs[m.overs.length - 1] : m.over.slice() };
  if (S.demo) return;
  if (o.out) {
    const how = o.how === 'bowled' ? 'BOWLED!' : o.how === 'played on' ? 'PLAYED ON!' : 'CAUGHT!';
    FX.comic(cx, cy, how, '#e8483a', true); A.sfx.out(); S.mood = Math.max(0, S.mood - 1);
    if (o.how && o.how.startsWith('caught')) hint('caught', 1200);
  } else if (o.runs === 6) { FX.comic(cx, cy, 'SIX!', '#ff9f1c', true); A.sfx.six(); FX.confetti(W); S.shake = 6; S.mood = Math.min(3, S.mood + 1.2); }
  else if (o.runs === 4) { FX.comic(cx, cy, 'FOUR!', '#2ec4b6', true); A.sfx.four(); S.shake = 3; S.mood = Math.min(3, S.mood + 0.8); }
  else if (o.runs) { FX.popText(cx, cy, o.runs === 1 ? '1 RUN' : `${o.runs} RUNS`, '#fff4dc', 20); A.sfx.runs(o.runs); S.mood = Math.min(3, S.mood + 0.2); }
  else { FX.popText(cx, cy, o.tier === 'leave' ? 'LEFT ALONE' : 'DOT BALL', '#fff4dc', 16); A.sfx.dot(); S.mood = Math.max(0, S.mood - 0.4); }
  if (o.path && o.path.dropped) { FX.comic(cx, cy - 46, 'DROPPED!', '#8e7dff', false); A.sfx.dropped(); }
  for (const id of o.stamps || []) { SAVE.stamps[id] = true; persist(); A.sfx.stamp(); const st = STAMP_NAME[id]; setTimeout(() => toast(`Scorebook stamp: ${st}!`, 2400), 900); }
  if (o.tier === 'leave' && !o.out) hint('leave', 900);
}
let STAMP_NAME = {};
export function setStampNames(list) { STAMP_NAME = Object.fromEntries(list.map((s) => [s.id, s.name])); }

// ---------- the loop ----------
export function update(dt, now) {
  const m = S.m; if (!m) return;
  S.clock += dt; S.pt += dt;
  S.shake = Math.max(0, S.shake - dt * 14);
  for (const f of S.fpos) f.t += dt;
  FX.updateParts(dt);
  if (!S.demo) { S.birdT -= dt; if (S.birdT <= 0) { if (S.phase !== 'flight') A.bird(); S.birdT = 4 + Math.random() * 7; } }
  if (S.phase === 'between') {
    // fielders walk back to their places
    S.fpos.forEach((f, i) => { const h = m.field[i]; if (!h) return; f.x = lerp(f.x, h.x, Math.min(1, dt * 3)); f.z = lerp(f.z, h.z, Math.min(1, dt * 3)); f.pose = 'walk'; });
    if (S.pt >= BETWEEN) {
      if (m.done) { if (S.demo) startMatch(demoFixture(), (Math.random() * 1e9) | 0, true); else if (!S.ended) { S.ended = true; if (S.onEnd) S.onEnd(m); } return; }
      R.nextBall(m); S.lastFl = m.ball.fl; S.lastD = m.ball.d; S.facing = R.striker(m);
      S.bails = null; S.stumpsOut = 0; S.o = null; S.pend = null; S.sw = null; S.trail = []; S.steps = 0; S.lastBounce = false;
      S.fpos.forEach((f, i) => { const h = m.field[i]; if (h) { f.x = h.x; f.z = h.z; } f.pose = 'ready'; });
      toPhase('runup');
      const d = m.ball.d;
      if (!S.demo) {
        if (m.balls === 0) hint('swipe', 0);
        else if (m.balls === 2) hint('loft', 0);
        else if (m.balls === 1) hint('map', 0);
        if (d.tell === 'out' || d.tell === 'in') hint('swing', 200);
        if (d.tell === 'off' || d.tell === 'leg') hint('spin', 200);
        if (d.tell === 'slower') hint('slower', 200);
      }
    }
  } else if (S.phase === 'runup') {
    const k = S.pt / RUNUP, st = Math.floor(k * 8);
    if (st > S.steps && !S.demo) { S.steps = st; A.sfx.step(0.4 + k); }
    if (S.pt >= RUNUP) {
      toPhase('flight'); S.flightStart = now; S.ft = 0;
      if (!S.demo) {
        A.sfx.release();
        const d = m.ball.d;
        if (m.fx.ring > 0 && m.balls === 0) hint('ring', 0);
        if (d.kind === 'short') hint('short', 0);
        if (d.kind === 'yorker') hint('yorker', 0);
      }
    }
  } else if (S.phase === 'flight') {
    S.ft = (now - S.flightStart) / 1000;
    const fl = m.ball.fl;
    if (!S.lastBounce && S.ft >= fl.tb) { S.lastBounce = true; if (!S.demo) A.sfx.bounce(m.ball.d.spin); }
    if (S.demo) demoSwing();
    if (S.pend && !S.pend.done && S.ft >= S.pend.tc + RESOLVE_AFTER) resolveSwing();
    // no swing in time: it's a leave
    if (!S.pend && !S.o && S.ft > fl.tA + TIMING.edge * R.windowScale(m.ball.d) + 0.02) { const fl0 = fl; const o = R.leave(m); S.lastFl = fl0; begin(o); }
  } else if (S.phase === 'after') {
    S.ft = (now - S.flightStart) / 1000;
    const o = S.o;
    if (o.contact && S.launch != null && S.ft >= S.launch) S.at = S.ft - S.launch;
    const fl = o.fl;
    // a ball that beat the bat: the stumps, or the keeper's gloves
    if (!o.contact && !S.bails && o.out && S.ft >= fl.tS) { if (!S.demo) A.sfx.stumps(); S.bails = [{ x: -0.06, y: 0.72, z: 0, vx: -1.5, vy: 3, vz: -2, r: 0 }, { x: 0.06, y: 0.72, z: 0, vx: 1.6, vy: 3.4, vz: -2.4, r: 0 }]; S.stumpsOut = 1; S.shake = 5; reveal(o); }
    if (!o.contact && !o.out && !S.gloved && S.ft >= fl.tS + 0.12) { S.gloved = true; if (!S.demo) A.sfx.gloves(); }
    if (S.bails) for (const b of S.bails) { b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y = Math.max(0.02, b.y + b.vy * dt); b.z += b.vz * dt; b.r += dt * 12; }
    if (o.path && S.launch != null && S.ft >= S.launch) {
      const p = o.path, q = pathPos(o, S.at);
      S.trail.push([q.x, q.z]); if (S.trail.length > 80) S.trail.shift();
      // the fielder chasing it
      const fi = p.kind === 'ground' ? p.fielder : p.catcher;
      if (fi >= 0 && S.fpos[fi]) {
        const f = S.fpos[fi], h = m.field[fi], tgt = p.kind === 'ground' ? pathPos(o, p.t) : pathPos(o, p.T - 0.01);
        const u = clamp((S.at - SHOT.react) / Math.max(0.2, (p.kind === 'ground' ? p.t : p.T) - SHOT.react), 0, 1);
        if (h) { f.x = lerp(h.x, tgt.x, u); f.z = lerp(h.z, tgt.z, u); }
        f.pose = u < 1 ? 'run' : p.caught ? 'cheer' : p.kind === 'ground' ? 'throw' : 'catch';
      }
      const endT = p.kind === 'ground' ? p.t : p.T;
      if (p.kind === 'air' && p.caught && S.at >= p.T && !S.caughtFx) { S.caughtFx = true; if (!S.demo) A.sfx.catch(); }
      if (p.kind === 'ground' && p.four && S.at >= p.t && !S.roped) { S.roped = true; if (!S.demo) A.sfx.rope(); }
      if (S.at >= endT + (p.kind === 'air' && !p.caught && !p.six ? 0.6 : 0.1)) reveal(o);
    }
    if (!o.path && !o.out && S.ft >= fl.tS + 0.3) reveal(o);
    if (o.out && o.path == null && o.contact && S.ft >= (S.launch || 0) + 0.3) reveal(o); // played on
    if (S.ft >= (S.launch != null ? S.launch : fl.tA) + o.dur) {
      reveal(o);
      S.caughtFx = false; S.roped = false; S.gloved = false;
      if (o.out && !m.done) { S.newBatT = 1.3; if (!S.demo) toast(`${R.striker(m).name} walks out to bat`); }
      if (o.overUp && !S.demo) { setTimeout(() => toast(`New over: ${m.bowler.name}, ${STYLE_NAMES[m.bowler.style].toLowerCase()}`, 2000), o.out ? 1900 : 0); A.sfx.over(); }
      if (o.overUp) resetFieldTargets();
      toPhase('between');
      if (o.out || o.overUp) S.pt = -0.6;
    }
  }
  S.newBatT = Math.max(0, S.newBatT - dt);
}
function resetFieldTargets() { const m = S.m; while (S.fpos.length < m.field.length) S.fpos.push({ x: 0, z: 30, pose: 'walk', t: 0 }); S.fpos.length = m.field.length; }

// ---------- drawing ----------
export function draw() {
  const m = S.m, c = V.ctx;
  c.save();
  if (S.shake && !V.reduced) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  c.drawImage(ground(sky()), 0, 0, W, V.H);
  if (!m) { c.restore(); return; }
  const kit = m.fx.kit, t = S.clock;
  // things on the field, far to near
  const items = [];
  S.fpos.forEach((f) => { if (f.z > -1.2) items.push({ z: f.z, draw: () => { const p = proj(f.x, 0, f.z); if (p) person(p, p.s, { kit, skin: '#c98a5a', cap: kit, pose: f.pose, t: f.t }); } }); });
  // umpire, non-striker, far stumps
  items.push({ z: PITCH + 1.7, draw: () => { const p = proj(-0.45, 0, PITCH + 1.7); person(p, p.s, { kit: '#f4f1e8', skin: '#a8714a', hat: '#f4f1e8', pose: 'stand', t }); } });
  items.push({ z: PITCH - 1.1, draw: () => { const p = proj(-1.45, 0, PITCH - 1.1); person(p, p.s, { kit: '#fbfaf4', skin: '#e8b48c', cap: '#2f6b3a', pose: S.phase === 'after' && S.o && S.o.runs && S.o.runs < 4 ? 'run' : 'stand', t }); } });
  items.push({ z: PITCH, draw: () => stumps(PITCH) });
  // the bowler
  const bz = bowlerZ();
  items.push({ z: bz.z, draw: () => { const p = proj(BOWL_X, 0, bz.z); if (p) person(p, p.s, { kit, skin: '#8a5a3a', cap: null, hair: '#1c120c', pose: bz.pose, t: S.clock, arm: bz.arm }); } });
  // the ball
  const bp = ballPos();
  if (bp) items.push({ z: bp.z, ball: true, draw: () => drawBall(bp.x, bp.y, bp.z, S.clock * 20) });
  items.push({ z: 0, draw: () => stumps(0, S.bails, S.stumpsOut) });
  items.push({ z: BAT_AT.z, draw: () => { const p = proj(BAT_AT.x, 0, BAT_AT.z); S.batMid = batter(p, p.s * 1.15, batPose()); } });
  items.sort((a, b) => b.z - a.z);
  // the pitching mark, under everything standing
  if (m.ball && S.phase === 'flight' && m.fx.ring > 0) {
    const fl = m.ball.fl, k = S.ft / fl.tb;
    if (k < m.fx.ring) pitchMark(fl.bounce.x, fl.bounce.z, Math.min(1, (m.fx.ring - k) * 4) * 0.9);
  }
  for (const it of items) it.draw();
  // the tell bubble over the bowler
  if (S.phase === 'runup' && m.ball && S.pt > RUNUP - 1.0) {
    const p = proj(BOWL_X, 2.4, bz.z);
    if (p) tellBubble(clamp(p.x + 30, 30, W - 30), p.y - 22, m.ball.d.tell, clamp((S.pt - (RUNUP - 1.0)) * 4, 0, 1));
  }
  FX.drawParts();
  c.restore();
  if (!S.demo) hud();
}
function bowlerZ() {
  const m = S.m, startZ = PITCH + 11, endZ = PITCH - 1.3;
  if (S.phase === 'runup') { const k = S.pt / RUNUP; const z = lerp(startZ, endZ, k); const arm = k > 0.82 ? ((k - 0.82) / 0.18) * Math.PI * 1.6 : 0.2; return { z, pose: k > 0.82 ? 'bowl' : 'run', arm }; }
  if (S.phase === 'flight' || S.phase === 'after') { const k = clamp(S.ft / 0.9, 0, 1); return { z: endZ - 3.5 * (1 - (1 - k) * (1 - k)), pose: k < 1 ? 'walk' : 'stand', arm: Math.PI * 1.6 }; }
  void m;
  return { z: startZ, pose: 'walk', arm: 0 };
}
function ballPos() {
  const m = S.m;
  if (S.phase === 'runup' || S.phase === 'between' || S.phase === 'idle') return null;
  const o = S.o, fl = o ? o.fl : m.ball && m.ball.fl;
  if (!fl) return null;
  if (!o) {
    // in flight; held on the bat while a swing is being decided
    if (S.pend && S.ft >= fl.tA) return { ...fl.at, z: CONTACT_Z };
    return fl.pos(S.ft);
  }
  if (o.contact) {
    if (S.launch == null || S.ft < S.launch) return S.ft >= fl.tA ? { ...fl.at, z: CONTACT_Z } : fl.pos(S.ft);
    if (!o.path) return null;
    const q = pathPos(o, S.at);
    if (o.path.six && S.at > o.path.T * 1.35) return null;
    if (o.path.kind === 'ground' && o.path.fielder >= 0 && S.at > o.path.t + 0.3) return null; // thrown back
    return q;
  }
  // beaten: on to the stumps or the keeper
  if (S.ft > fl.tS + 0.25) return null;
  const q = fl.pos(S.ft);
  return q.z < -0.2 ? null : q;
}
function batPose() {
  const m = S.m, b = S.facing || R.striker(m), no = m.bat.indexOf(b) + m.base.wkts + 1;
  const base = { who: b, no, t: S.clock };
  if (S.newBatT > 0.4) return { ...base, pose: 'stance' };
  if (S.phase === 'after' && S.o) {
    const o = S.o;
    if (S.pend) { const u = clamp(0.3 + (S.ft - S.pend.tc) / 0.26, 0.3, 1); if (S.revealed && o.out) return { ...base, pose: 'out' }; if (S.revealed && o.runs >= 4) return { ...base, pose: 'cheer' }; return { ...base, pose: 'swing', u, a: S.pend.angle }; }
    if (S.revealed && o.out) return { ...base, pose: 'out' };
    return { ...base, pose: 'leave' };
  }
  if (S.phase === 'flight') {
    if (S.pend) return { ...base, pose: 'swing', u: clamp(0.3 + (S.ft - S.pend.tc) / 0.26, 0.3, 1), a: S.pend.angle };
    const fl = m.ball.fl; return { ...base, pose: 'lift', k: clamp(S.ft / (fl.tA * 0.55), 0, 1) };
  }
  return { ...base, pose: 'stance' };
}

// ---------- the scoreboard and the field map ----------
function hud() {
  const m = S.m, c = V.ctx, sh = S.shown;
  const need = Math.max(0, m.target - sh.runs), left = m.ballsMax - sh.balls;
  // the scoreboard card
  const x = 10, y = 10, w = W - 100, h = 78;
  roundRect(x + 3, y + 4, w, h, 12); c.fillStyle = OUT; c.fill();
  roundRect(x, y, w, h, 12); c.fillStyle = '#fff4dc'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = OUT;
  c.font = '900 12px system-ui, sans-serif';
  c.fillText(`MAPLEDEAN ${m.base.runs + sh.runs}/${m.base.wkts + sh.wkts}`, x + 12, y + 20);
  c.textAlign = 'right'; c.font = '800 11px system-ui, sans-serif';
  c.fillText(`${m.wktsMax - sh.wkts} wkt${m.wktsMax - sh.wkts === 1 ? '' : 's'} left`, x + w - 12, y + 20);
  c.textAlign = 'left'; c.font = '900 24px system-ui, sans-serif';
  const won = sh.runs >= m.target;
  c.fillText(won ? 'Won it!' : `Need ${need} off ${left}`, x + 12, y + 47);
  // this over
  c.textAlign = 'left'; c.font = '900 9px system-ui, sans-serif'; c.fillText('THIS OVER', x + 12, y + 68);
  const ov = sh.over || [];
  for (let i = 0; i < 6; i++) {
    const cx = x + 84 + i * 23, cy = y + 64, v = ov[i];
    c.beginPath(); c.arc(cx, cy, 9, 0, Math.PI * 2);
    if (v) { c.fillStyle = v === 'W' ? '#e8483a' : v === '4' || v === '6' ? '#ffd166' : '#ffffff'; c.fill(); c.lineWidth = 2; c.setLineDash([]); c.stroke(); c.fillStyle = v === 'W' ? '#fff4dc' : OUT; c.font = '900 10px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(v, cx, cy + 3.5); c.textAlign = 'left'; }
    else { c.lineWidth = 1.5; c.setLineDash([3, 2]); c.stroke(); c.setLineDash([]); }
  }
  // the bowler's card
  const bw = m.bowler, by = y + h + 10;
  const speed = (S.phase === 'flight' || S.phase === 'after') && S.lastD ? ` · ${S.lastD.kmh} km/h` : '';
  const t1 = m.fx.daily ? bw.name : `${bw.name} · ${m.fx.club}`, t2 = STYLE_NAMES[bw.style] + speed;
  c.font = '900 12px system-ui, sans-serif'; const tw1 = c.measureText(t1).width; c.font = '800 11px system-ui, sans-serif'; const tw = Math.max(c.measureText(t2).width, tw1, 90) + 20;
  roundRect(x + 2, by + 3, tw, 36, 9); c.fillStyle = OUT; c.fill();
  roundRect(x, by, tw, 36, 9); c.fillStyle = m.fx.kit; c.fill(); c.lineWidth = 2.5; c.stroke();
  c.fillStyle = '#fff4dc'; c.font = '900 12px system-ui, sans-serif'; c.fillText(t1, x + 10, by + 15); c.font = '800 11px system-ui, sans-serif'; c.fillText(t2, x + 10, by + 29);
  // the striker
  const b = S.facing || R.striker(m), btxt = `${b.name} ${b.runs}${b.out ? '' : '*'} (${b.balls})`;
  c.font = '900 12px system-ui, sans-serif'; const bwid = c.measureText(btxt).width + 20;
  roundRect(W - bwid - 10, V.H - 40, bwid, 28, 9); c.fillStyle = 'rgba(42,15,44,0.75)'; c.fill();
  c.fillStyle = '#fff4dc'; c.textAlign = 'left'; c.fillText(btxt, W - bwid, V.H - 21);
  // the field map
  // the map grows while a hit ball is out in the field
  const big = S.phase === 'after' && S.o && S.o.path && S.launch != null ? 1 : 0;
  S.mapK = lerp(S.mapK || 0, big, big ? 0.18 : 0.08);
  const k = S.mapK, R0 = lerp(44, 78, k);
  const bp = S.phase === 'after' ? ballPos() : null;
  fieldMap(lerp(58, W / 2, k), V.H - lerp(66, 100, k), R0, S.fpos.length ? S.fpos : m.field, m.fx.kit, bp && bp.z > -70 ? bp : null, S.phase === 'after' ? S.trail : null);
}
const demoFixture = () => FIXTURES[(Math.random() * FIXTURES.length) | 0];
export function drawMenu(dt, now) { if (!S.m || !S.demo) startMatch(demoFixture(), (Math.random() * 1e9) | 0, true); update(dt, now); draw(); }
export { FIXTURES };

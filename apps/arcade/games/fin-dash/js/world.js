// The swim on screen: steps the rules (reef.js) at a fixed rate, turns their
// events into sound, particles and screen feedback, and draws the scene,
// hazards, pickups and HUD.
import { V, OUT, ell, line, label, hexA, roundRect, pearl, clamp } from './gfx.js';
import { TOP, G, ZONES, HINTS, POWERS, PX_PER_M } from './data.js';
import * as R from './reef.js';
import * as A from './audio.js';
import { SONGS } from './songs.js';
import { makeRig, rigAct, rigUpdate, drawFish } from './rig.js';
import { drawBack, drawSurface, drawSeabed, drawFront, weather, vignette, preload } from './scenery.js';
import { drawEnt, drawPearls, drawFinish, heart, powerIcon } from './foes.js';
import { parts, popText, burst, sparkle, bubbles, sand, chips, comic, ring, flyPearl, confetti, updateParts, drawParts } from './fx.js';
import { SAVE, persist, fish } from './save.js';

export const S = {
  run: null, rig: makeRig(), cam: 0, acc: 0, active: false, intro: 0, endT: 0, ended: false,
  shake: 0, flash: 0, flashCol: '#ff4d6d', hint: null, slow: 1, slowT: 0, banner: null,
  zone: 'shallows', zoneFrom: null, zoneK: 1, newBest: false, t: 0, onEnd: null, trail: 0, menuX: 0, menuY: 225,
};
const FX = () => V.W * 0.27; // where the fish swims on screen

export function startRun(spec, onEnd) {
  const run = R.newRun(spec, { maxHearts: 3 + (SAVE.up.heart || 0), powerLv: SAVE.up, hintsSeen: SAVE.hintsSeen });
  Object.assign(S, { run, rig: makeRig(), acc: 0, active: true, intro: 1.4, endT: 0, ended: false, shake: 0, flash: 0, hint: null, slow: 1, slowT: 0, banner: null,
    zone: run.zone, zoneFrom: null, zoneK: 1, newBest: false, onEnd, trail: 0 });
  S.cam = run.x - FX();
  parts.length = 0;
  preload(run.zone);
  const name = spec.mode === 'dive' ? spec.dive.name : spec.mode === 'daily' ? 'Daily dive' : 'Open water';
  S.banner = { text: name, sub: spec.riptide ? 'RIPTIDE: faster, double pearls' : ZONES[run.zone].name, t: 2.2 };
  A.startSong(ZONES[run.zone].song, 'game', () => R.flowLevel(S.run ? S.run.flow : 0));
  setTempo();
  if (!SAVE.hintsSeen.gate) S.hint = { text: 'Tap anywhere to swim up. Let go to sink', t: 3.6 };
}
function setTempo() {
  const run = S.run, song = SONGS[ZONES[run.zone].song];
  A.setTempo(song.bpm * clamp(run.speed / 220, 1, 1.25));
}
export function tap() {
  if (!S.run || !S.active) return;
  if (S.intro > 0) { S.intro = Math.min(S.intro, 0.25); } // tapping during the intro just gets going sooner
  R.press(S.run);
}

// ---------- update ----------
export function update(dt) {
  S.t += dt;
  const run = S.run;
  if (!run) return;
  updateParts(dt);
  S.shake = Math.max(0, S.shake - dt * 30); S.flash = Math.max(0, S.flash - dt * 3);
  if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
  if (S.hint) { S.hint.t -= dt; if (S.hint.t <= 0) S.hint = null; }
  if (S.zoneK < 1) S.zoneK = Math.min(1, S.zoneK + dt / 1.6);
  if (S.slowT > 0) { S.slowT -= dt; S.slow = S.slowT > 0.3 ? 0.35 : 0.35 + 0.65 * (1 - S.slowT / 0.3); } else S.slow = 1;
  rigUpdate(S.rig, dt * (S.intro > 0 ? 1 : S.slow), { mode: rigMode(), vy: run.vy, speed: S.intro > 0 ? 0 : run.speed, look: lookAngle() });
  if (S.intro > 0) {
    S.intro -= dt; run.y += Math.sin(S.t * 3) * 0.3; run.tap = false;
    if (S.intro <= 0) { S.banner = { text: 'GO!', t: 0.7, big: true }; A.sfx.milestone(); }
    S.cam = run.x - FX(); return;
  }
  if (!run.over && !run.done) {
    S.acc += dt * S.slow;
    let n = 0;
    while (S.acc >= R.STEP && n < 20) { R.step(run, R.STEP); S.acc -= R.STEP; n++; handleEvents(); if (run.over || run.done) break; }
    if (n >= 20) S.acc = 0;
    setTempo();
    // a stream of tiny bubbles behind the fish, thicker in the flow or a surge
    S.trail -= dt;
    if (S.trail <= 0) { S.trail = run.power.surge > 0 ? 0.02 : R.flowLevel(run.flow) >= 2 ? 0.07 : 0.16; bubbles(run.x - 26, run.y, 1, run.speed * 0.3, 0.6); }
    if (run.power.surge > 0 && !V.reduced) parts.push({ kind: 'dot', x: run.x - 20, y: run.y + Math.random() * 20 - 10, vx: -220, vy: 0, life: 0.3, max: 0.3, color: '#ffd23f', size: 3 + Math.random() * 3 });
  } else if (!S.ended) {
    S.endT += dt;
    if (run.over) { run.y = Math.max(TOP + 20, run.y - dt * 50); run.x += dt * 30; } // belly up, floating away
    else { run.x += dt * run.speed * 0.6; run.y += (225 - run.y) * dt * 2; }
    if (S.endT > (run.done ? 1.8 : 1.6)) { S.ended = true; S.active = false; S.onEnd && S.onEnd(run); }
  }
  S.cam = run.x - FX();
}
function rigMode() {
  const run = S.run;
  if (S.intro > 0) return 'idle';
  if (run.over) return 'sad';
  if (run.done) return 'cheer';
  return 'swim';
}
// how close the nearest danger is (0..1), so the fish's eyes widen
function nervous() {
  const run = S.run; let m = Infinity;
  for (const e of run.course.ents) { if (e.x0 > run.x + 140) break; if (e.x1 < run.x - 20 || e.hit || e.smashed || e.t === 'current' || e.t === 'power' || e.t === 'heart') continue; m = Math.min(m, R.clearance(e, run.x, run.y, run.t)); }
  return clamp(1 - m / 40, 0, 1);
}
function lookAngle() {
  const run = S.run; if (!run) return 0;
  const p = run.course.pearls.find((q) => !q.got && q.x > run.x + 20 && q.x < run.x + 220);
  return p ? Math.atan2(p.y - run.y, p.x - run.x) : 0;
}

function handleEvents() {
  const run = S.run, z = ZONES[run.zone];
  for (const e of run.events) {
    switch (e.e) {
      case 'swim': A.sfx.swim(); rigAct(S.rig, 'swim'); bubbles(e.x + 24, e.y - 4, 3, run.speed * 0.2, 0.9); break;
      case 'bump': A.sfx.bump(e.impact); sand(e.x, G, 6, [z.sand, z.sandDark]); break;
      case 'surface': A.sfx.surface(); bubbles(e.x, TOP + 4, 4, 40); break;
      case 'pearl':
        A.sfx.pearl(e.v); sparkle(e.px, e.py, e.v > 1 ? '#ffd23f' : '#fff3f8');
        if (e.v > 1) { popText(e.px, e.py - 18, '+' + e.v * run.pearlValue, '#ffd23f', 22); flyPearl(e.px - S.cam, e.py, 120, 50); }
        break;
      case 'hit': {
        A.sfx.hit(e.kind); A.duck(0.5); rigAct(S.rig, 'hurt'); comic(e.ex, e.ey - 30, e.kind);
        chips(e.ex, e.ey, e.kind === 'gate' ? z.gateCol : e.kind === 'urchin' ? '#c77dff' : e.kind === 'puffer' ? '#ffd166' : '#7fb83a', 8);
        bubbles(run.x, run.y, 8, 0, 1.2); shake(10); flash('#ff4d6d', 0.45);
        popText(run.x, run.y - 50, '-♥', '#ff4d6d', 24); break;
      }
      case 'pop': A.sfx.pop(); comic(run.x, run.y - 40, 'pop'); ring(run.x, run.y, POWERS.shield.color, false, true); bubbles(run.x, run.y, 14, 0, 1.4); shake(4); break;
      case 'smash': A.sfx.smash(); comic(e.ex, e.ey - 30, 'smash'); chips(e.ex, e.ey, '#ffd23f', 10); shake(5); break;
      case 'puff': if (e.x - run.x < V.W) A.sfx.puff(); break;
      case 'lunge': if (e.x - run.x < V.W * 0.8 && e.x > run.x - 60) A.sfx.lunge(); break;
      case 'clear': if (e.near) { A.sfx.near(); popText(run.x + 10, run.y - 46, 'CLOSE!', '#7af0ff', 20); sparkle(run.x, run.y, '#7af0ff'); } break;
      case 'power': A.sfx.power(); ring(run.x, run.y, POWERS[e.p].color); burst(run.x, run.y, POWERS[e.p].color, 10); popText(run.x, run.y - 54, POWERS[e.p].name.toUpperCase() + '!', POWERS[e.p].color, 22); break;
      case 'powerEnd': A.sfx.powerEnd(); if (e.p === 'shield') bubbles(run.x, run.y, 6, 0); break;
      case 'heart': A.sfx.heart(); popText(run.x, run.y - 54, '+♥', '#ff4d6d', 24); burst(run.x, run.y, '#ff4d6d', 8); break;
      case 'milestone':
        if (e.m % 500 === 0) { A.sfx.milestone(); S.banner = { text: e.m + ' m', t: 1.2 }; }
        if (run.spec.mode === 'endless' && !S.newBest && SAVE.endlessBest > 0 && e.m > SAVE.endlessBest) { S.newBest = true; S.banner = { text: 'NEW BEST!', t: 1.6, big: true }; confetti(V.W); A.sfx.finish(); }
        break;
      case 'flow':
        A.sfx.flow(e.level);
        if (e.level >= 3) { S.banner = { text: 'IN THE FLOW!', t: 1.4, big: true }; confetti(V.W); }
        else popText(run.x, run.y - 58, 'FLOW ×' + (e.level + 1), '#c77dff', 20);
        break;
      case 'zone':
        A.sfx.zone(); preload(e.zone);
        S.zoneFrom = S.zone; S.zone = e.zone; S.zoneK = 0;
        S.banner = { text: ZONES[e.zone].name, sub: 'deeper…', t: 2 };
        A.startSong(ZONES[e.zone].song, 'game', () => R.flowLevel(S.run ? S.run.flow : 0));
        break;
      case 'hint':
        if (!SAVE.hintsSeen[e.kind] && HINTS[e.kind]) {
          SAVE.hintsSeen[e.kind] = true; persist();
          if (e.kind === 'gate') break; // taught at the start
          S.hint = { text: HINTS[e.kind], t: 3.4 };
          if (!POWERS[e.kind]) S.slowT = 1.1;
        }
        break;
      case 'finish': A.sfx.finish(); confetti(V.W); S.banner = { text: 'DIVE CLEAR!', t: 2, big: true }; rigAct(S.rig, 'cheer'); break;
      case 'dead': A.sfx.lose(); A.fadeSong(1.2); break;
    }
  }
  run.events.length = 0;
}
function shake(n) { if (!V.reduced) S.shake = Math.max(S.shake, n); }
function flash(col, a) { if (!V.reduced) { S.flash = a; S.flashCol = col; } }

// ---------- drawing ----------
export function drawScene(dt) {
  const c = V.ctx, run = S.run, W = V.W;
  const pulse = A.pulse();
  const sx = S.shake ? (Math.random() - 0.5) * S.shake : 0, sy = S.shake ? (Math.random() - 0.5) * S.shake : 0;
  c.save(); c.translate(sx, sy);
  const cam = S.cam, flowL = R.flowLevel(run.flow), t = run.t;
  // background, crossfading between zones
  if (S.zoneFrom && S.zoneK < 1) { drawBack(S.zoneFrom, cam, S.t, pulse, flowL); c.globalAlpha = S.zoneK; }
  drawBack(S.zone, cam, S.t, pulse, flowL); c.globalAlpha = 1;
  const z = ZONES[S.zone];
  // currents behind everything else in the water
  for (const e of run.course.ents) { if (e.t !== 'current') continue; const x = e.x - cam; if (x > W + 40 || x + e.w < -40) continue; drawEnt(e, x, z, t, pulse, run); }
  drawSeabed(S.zone, cam, pulse, S.t);
  if (run.course.lenPx < Infinity) drawFinish(run.course.lenPx - cam, S.t, pulse, z);
  drawPearls(run.course.pearls, cam, S.t, pulse);
  for (const e of run.course.ents) {
    if (e.t === 'current') continue;
    const x = e.x - cam;
    if (x > W + 120 || x < -160) continue;
    drawEnt(e, x, z, t, pulse, run);
  }
  // the fish
  const fx = run.x - cam, f = fish();
  if (run.power.magnet > 0) { const r = 40 + pulse * 6; c.strokeStyle = hexA(POWERS.magnet.color, 0.6); c.lineWidth = 3; c.setLineDash([6, 6]); c.lineDashOffset = -S.t * 40; c.beginPath(); c.arc(fx, run.y, r, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); }
  if (run.power.surge > 0) { for (let k = 3; k >= 1; k--) { c.globalAlpha = 0.12 * (4 - k); drawFish(S.rig, fx - k * 20, run.y, { mode: 'swim', dark: z.dark }, f, 0.15); } c.globalAlpha = 1; ell(fx + 6, run.y, 44, 32, hexA('#ffd23f', 0.18 + pulse * 0.1)); }
  const alpha = run.inv > 0 && run.power.surge <= 0 && !run.over ? (Math.sin(S.t * 40) > 0 ? 1 : 0.35) : 1;
  drawFish(S.rig, fx, run.y, { mode: rigMode(), nervous: nervous(), flow: flowL, dark: z.dark }, f, alpha);
  if (run.power.shield > 0) { const r = 32 + pulse * 2, k = run.power.shield < 2 ? (Math.sin(S.t * 20) > 0 ? 1 : 0.4) : 1; c.globalAlpha = k; ell(fx, run.y, r, r * 0.86, hexA(POWERS.shield.color, 0.18)); c.lineWidth = 2.5; c.strokeStyle = hexA('#ffffff', 0.8); c.stroke(); ell(fx - r * 0.45, run.y - r * 0.45, 6, 4, hexA('#ffffff', 0.8)); c.globalAlpha = 1; }
  drawParts(cam, false);
  drawSurface(S.zone, cam, S.t, pulse);
  drawFront(S.zone, cam, pulse, S.t);
  weather(S.zone, S.t, dt || 0, run.speed);
  if (run.speed > 300 && !V.reduced) speedLines(run.speed);
  vignette(flowL >= 3 ? '#c77dff' : z.dark ? '#000010' : null, z.dark ? 0.55 : 0.3);
  c.restore();
  if (S.flash > 0) { c.fillStyle = hexA(S.flashCol, S.flash * 0.5); c.fillRect(0, 0, W, 450); }
  hud(pulse);
  drawParts(cam, true);
}
function speedLines(sp) {
  const c = V.ctx, n = Math.floor((sp - 300) / 16);
  c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 2;
  for (let i = 0; i < n; i++) { const y = TOP + 20 + ((i * 97.3) % 320), x = (((i * 211.7) % V.W) - S.t * sp * 2) % V.W; const xx = x < 0 ? x + V.W : x; c.beginPath(); c.moveTo(xx, y); c.lineTo(xx + 50, y); c.stroke(); }
}

// ---------- HUD ----------
function hud(pulse) {
  const c = V.ctx, run = S.run, W = V.W;
  for (let i = 0; i < run.maxHearts; i++) heart(24 + i * 28, 22, 10, i < run.hearts ? '#ff4d6d' : 'rgba(42,15,44,0.45)');
  roundRect(12, 38, 92, 28, 14); c.fillStyle = 'rgba(255,247,232,0.92)'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  pearl(28, 52, 8); label(String(run.pearls), 42, 52, 17, '#fff7e8', 'left');
  let px = 22;
  for (const p of ['magnet', 'shield', 'surge']) {
    if (run.power[p] <= 0) continue;
    const k = run.power[p] / POWERS[p].dur[run.powerLv[p] || 0];
    ell(px, 86, 14, 14, '#fff7e8', 2.5);
    c.beginPath(); c.arc(px, 86, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); c.lineWidth = 4; c.strokeStyle = POWERS[p].color; c.stroke();
    powerIcon(p, px, 86, 0.7); px += 34;
  }
  const m = R.metres(run);
  label(m + ' m', W / 2, 20, 24, '#fff7e8');
  if (run.course.lenPx < Infinity) {
    const bw = Math.min(240, W * 0.28), bx = W / 2 - bw / 2, by = 38, k = clamp(run.x / run.course.lenPx, 0, 1);
    roundRect(bx, by, bw, 10, 5); c.fillStyle = 'rgba(42,15,44,0.5)'; c.fill();
    roundRect(bx, by, Math.max(10, bw * k), 10, 5); c.fillStyle = ZONES[run.zone].accent; c.fill();
    roundRect(bx, by, bw, 10, 5); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    ell(bx + bw * k, by + 5, 7, 6, fish().body, 2);
    label('⚑', bx + bw + 12, by + 4, 15, '#fff7e8');
  } else if (run.spec.mode === 'endless' && SAVE.endlessBest > 0) label('best ' + SAVE.endlessBest + ' m', W / 2, 44, 13, S.newBest ? '#ffd23f' : '#fff7e8');
  else if (run.spec.mode === 'daily') label('today ' + (SAVE.daily.date === run.spec.date ? SAVE.daily.best : 0) + ' m', W / 2, 44, 13, '#fff7e8');
  const fl = R.flowLevel(run.flow);
  for (let i = 0; i < 3; i++) ell(W / 2 - 20 + i * 20, 62, 6 + (i < fl ? pulse * 1.5 : 0), 6 + (i < fl ? pulse * 1.5 : 0), i < fl ? ['#4cc9f0', '#3ddc97', '#c77dff'][i] : 'rgba(42,15,44,0.4)', 2);
  if (S.banner) {
    const b = S.banner, a = Math.min(1, b.t * 3);
    c.globalAlpha = a; c.save(); c.translate(W / 2, 150);
    label(b.text, 0, 0, b.big ? 44 : 34, b.big ? '#ffd23f' : '#fff7e8');
    if (b.sub) label(b.sub, 0, 36, 16, '#fff7e8');
    c.restore(); c.globalAlpha = 1;
  }
  if (S.hint) {
    const h = S.hint, a = Math.min(1, h.t * 2.5);
    c.globalAlpha = a; c.font = '800 16px system-ui, sans-serif';
    const tw = c.measureText(h.text).width + 36, hx = W / 2 - tw / 2, hy = run.y > 225 ? 84 : 318; // the side the fish isn't on
    roundRect(hx, hy, tw, 36, 14); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = OUT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(h.text, W / 2, hy + 18);
    c.globalAlpha = 1;
  }
  if (S.intro > 0 && S.intro < 1.2) label(String(Math.ceil(S.intro / 0.4)), W / 2, 250, 48, '#fff7e8');
}

// ---------- the title and menu backdrop: the fish idling through the shallows ----------
export function drawMenuScene(zk, dt) {
  S.menuX += dt * 90; S.t += dt;
  const pulse = A.pulse();
  rigUpdate(S.rig, dt, { mode: 'idle', speed: 90 });
  drawBack(zk, S.menuX, S.t, pulse, 0); drawSeabed(zk, S.menuX, pulse, S.t);
  drawFish(S.rig, V.W * 0.5, 300 + Math.sin(S.t * 1.3) * 10, { mode: 'idle', dark: ZONES[zk].dark, scale: 1.5 }, fish(), 1);
  if (Math.random() < dt * 2) bubbles(V.W * 0.5 + 50 + S.menuX, 290, 1, 0, 0.8);
  updateParts(dt); drawParts(S.menuX, false);
  drawSurface(zk, S.menuX, S.t, pulse); drawFront(zk, S.menuX, pulse, S.t); weather(zk, S.t, dt, 90);
  vignette(null, 0.35);
}
export function nudge() { rigAct(S.rig, 'swim'); }
export { PX_PER_M, label, line, ell };

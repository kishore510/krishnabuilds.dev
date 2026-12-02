// The run on screen: steps the rules (course.js) at a fixed rate, turns their
// events into sound, particles and screen feedback, and draws the scene,
// hazards, pickups and HUD.
import { V, OUT, ell, line, limb, label, hexA, mix, roundRect, starfruit, hash, clamp } from './gfx.js';
import { G, BIOMES, HAZ, HINTS, POWERS, TRAILS, PX_PER_M } from './data.js';
import * as R from './course.js';
import * as A from './audio.js';
import { SONGS } from './songs.js';
import { makeRig, rigAct, rigUpdate, drawRunner } from './rig.js';
import { drawBack, drawGround, drawCanopy, drawFront, weather, vignette, preload } from './scenery.js';
import { parts, popText, burst, sparkle, dust, leaves, chips, comic, ring, flyFruit, confetti, updateParts, drawParts } from './fx.js';
import { SAVE, persist, outfit } from './save.js';

export const S = {
  run: null, rig: makeRig(), cam: 0, camT: 0, acc: 0, active: false, intro: 0, endT: 0, ended: false,
  shake: 0, flash: 0, flashCol: '#ff4d6d', hint: null, slow: 1, slowT: 0, banner: null,
  bg: 'canopy', bgFrom: null, bgK: 1, freeze: 0, fallGhost: null, newBest: false, t: 0, onEnd: null, slideDust: 0, lastFlow: 0, menuX: 0,
};
const RX = () => V.W * 0.26; // where the runner stands on screen

export function startRun(spec, onEnd) {
  const run = R.newRun(spec, { maxHearts: 3 + (SAVE.up.heart || 0), powerLv: SAVE.up, hintsSeen: SAVE.hintsSeen });
  Object.assign(S, { run, rig: makeRig(), acc: 0, active: true, intro: 1.3, endT: 0, ended: false, shake: 0, flash: 0, hint: null, slow: 1, slowT: 0, banner: null,
    bg: run.biome, bgFrom: null, bgK: 1, freeze: 0, fallGhost: null, newBest: false, onEnd, slideDust: 0, lastFlow: 0 });
  S.cam = run.x - RX(); S.camT = S.cam;
  parts.length = 0;
  preload(run.biome);
  const name = spec.mode === 'trail' ? spec.trail.name : spec.mode === 'daily' ? 'Daily run' : 'Endless run';
  S.banner = { text: name, sub: spec.wild ? 'WILD: faster, double starfruit' : BIOMES[run.biome].name, t: 2.2 };
  A.startSong(BIOMES[run.biome].song, 'game', () => R.flowLevel(S.run ? S.run.flow : 0));
  setTempo();
}
function setTempo() {
  const run = S.run, song = SONGS[BIOMES[run.biome].song];
  A.setTempo(song.bpm * clamp(run.speed / 330, 1, 1.38));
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
  if (S.bgK < 1) S.bgK = Math.min(1, S.bgK + dt / 1.4);
  if (S.slowT > 0) { S.slowT -= dt; S.slow = S.slowT > 0.3 ? 0.35 : 0.35 + (1 - 0.35) * (1 - S.slowT / 0.3); } else S.slow = 1;
  const mode = rigMode();
  rigUpdate(S.rig, dt * (S.intro > 0 ? 1 : S.slow), { mode, vy: run.vy, speed: S.intro > 0 ? 0 : run.speed, dist: run.x });
  if (S.intro > 0) { S.intro -= dt; if (S.intro <= 0) { S.banner = { text: 'GO!', t: 0.7, big: true }; A.sfx.milestone(); } return; }
  if (S.freeze > 0) { S.freeze -= dt; if (S.fallGhost) { S.fallGhost.vy += 2400 * dt; S.fallGhost.y += S.fallGhost.vy * dt; } if (S.freeze <= 0) { S.fallGhost = null; dust(run.x, G - 150, 10); ring(run.x, G - 120, '#ffffff'); } return; }
  if (!run.over && !run.done) {
    S.acc += dt * S.slow;
    let n = 0;
    while (S.acc >= R.STEP && n < 20) { R.step(run, R.STEP); S.acc -= R.STEP; n++; handleEvents(); if (run.over || run.done || S.freeze > 0) break; }
    if (n >= 20) S.acc = 0;
    setTempo();
    if (run.sliding && run.ground) { S.slideDust -= dt; if (S.slideDust <= 0) { S.slideDust = 0.05; dust(run.x - 14, G, 1, true); } }
    if (run.power.dash > 0 && !V.reduced && Math.random() < 0.5) parts.push({ kind: 'dot', x: run.x - 10, y: run.y - 20 - Math.random() * 30, vx: -200, vy: 0, life: 0.3, max: 0.3, color: '#ffd23f', size: 3 + Math.random() * 3 });
  } else if (!S.ended) {
    S.endT += dt;
    if (S.endT > (run.done ? 1.7 : 1.5)) { S.ended = true; S.active = false; S.onEnd && S.onEnd(run); }
  }
  // camera: follow, and catch up smoothly after a respawn
  S.camT = run.x - RX();
  S.cam += (S.camT - S.cam) * Math.min(1, dt * (Math.abs(S.camT - S.cam) > 60 ? 6 : 30));
}
function rigMode() {
  const run = S.run;
  if (S.intro > 0) return 'idle';
  if (run.done) return 'cheer';
  if (run.over) return 'slump';
  if (run.vine) return 'swing';
  if (run.sliding) return 'slide';
  if (!run.ground) return run.vy < 0 ? 'up' : 'down';
  return 'run';
}

function handleEvents() {
  const run = S.run;
  for (const e of run.events) {
    switch (e.e) {
      case 'jump': A.sfx.jump(); rigAct(S.rig, 'jump'); dust(e.x, G, 5); break;
      case 'double': A.sfx.double(); rigAct(S.rig, 'flip'); ring(e.x, e.y - 20, '#ffffff'); burst(e.x, e.y - 10, '#ffffff', 6, 0.6); break;
      case 'land': A.sfx.land(e.impact); rigAct(S.rig, 'land', Math.min(1.4, e.impact / 900)); dust(e.x, G, e.impact > 1000 ? 8 : 4); break;
      case 'slide': A.sfx.slide(); dust(e.x, G, 6, true); break;
      case 'dive': A.sfx.dive(); break;
      case 'fruit':
        A.sfx.fruit(e.v); sparkle(e.fx, e.fy, e.v > 1 ? '#ffd23f' : '#fff3b0');
        if (e.v > 1) { popText(e.fx, e.fy - 16, '+' + e.v * run.fruitValue, '#ffd23f', 22); flyFruit(e.fx - S.cam, e.fy, 120, 28); }
        break;
      case 'hit': {
        A.sfx.hit(); rigAct(S.rig, 'hurt'); comic(e.ex, run.y - 70, 'hit');
        chips(e.ex, run.y - 20, hazColor(e.kind), 8); shake(10); flash('#ff4d6d', 0.45);
        popText(run.x, run.y - 80, '-♥', '#ff4d6d', 24); break;
      }
      case 'smash': A.sfx.smash(); comic(e.ex, run.y - 70, 'smash'); chips(e.ex, run.y - 20, hazColor(e.kind), 10); shake(5); break;
      case 'fall':
        A.sfx.fall(); flash('#ff4d6d', 0.35); shake(6);
        S.fallGhost = { x: e.x, y: e.y, vy: 200 }; S.freeze = 0.75; comic(e.x, G - 60, 'fall');
        if (run.hearts > 0) popText(e.x, G - 100, '-♥', '#ff4d6d', 24);
        break;
      case 'clear': if (e.near) { A.sfx.near(); popText(run.x + 10, run.y - 86, 'CLOSE!', '#7af0ff', 20); sparkle(run.x, run.y - 30, '#7af0ff'); } break;
      case 'power': A.sfx.power(); ring(run.x, run.y - 30, POWERS[e.p].color); burst(run.x, run.y - 30, POWERS[e.p].color, 10); popText(run.x, run.y - 90, POWERS[e.p].name.toUpperCase() + '!', POWERS[e.p].color, 22); break;
      case 'powerEnd': A.sfx.powerEnd(); break;
      case 'heart': A.sfx.heart(); popText(run.x, run.y - 90, '+♥', '#ff4d6d', 24); burst(run.x, run.y - 40, '#ff4d6d', 8); break;
      case 'grab': A.sfx.grab(); leaves(run.x, run.y - 60, [BIOMES[run.biome].leaf, '#3ddc97'], 4); break;
      case 'release': A.sfx.release(); popText(run.x, run.y - 80, 'WHEE!', '#fff3b0', 20); break;
      case 'warn': A.sfx.warn(e.kind); break;
      case 'milestone':
        A.sfx.milestone();
        if (e.m % 500 === 0) S.banner = { text: e.m + ' m', t: 1.2 };
        if (run.spec.mode !== 'trail' && !S.newBest && SAVE.endlessBest > 0 && run.spec.mode === 'endless' && e.m > SAVE.endlessBest) { S.newBest = true; S.banner = { text: 'NEW BEST!', t: 1.6, big: true }; confetti(V.W); A.sfx.finish(); }
        break;
      case 'flow':
        A.sfx.flow(e.level);
        if (e.level >= 3) { S.banner = { text: 'IN THE FLOW!', t: 1.4, big: true }; confetti(V.W); }
        else popText(run.x, run.y - 92, 'FLOW ×' + (e.level + 1), '#c77dff', 20);
        break;
      case 'biome':
        A.sfx.biome(); preload(e.biome);
        S.bgFrom = S.bg; S.bg = e.biome; S.bgK = 0;
        S.banner = { text: BIOMES[e.biome].name, t: 2 };
        A.startSong(BIOMES[e.biome].song, 'game', () => R.flowLevel(S.run ? S.run.flow : 0));
        break;
      case 'hint':
        if (!SAVE.hintsSeen[e.kind] && HINTS[e.kind]) {
          SAVE.hintsSeen[e.kind] = true; persist();
          S.hint = { text: HINTS[e.kind], t: 3.4 };
          if (HAZ[e.kind]) S.slowT = 1.1;
        }
        break;
      case 'finish': A.sfx.finish(); confetti(V.W); S.banner = { text: 'TRAIL CLEAR!', t: 2, big: true }; break;
      case 'dead': A.sfx.lose(); A.fadeSong(1.2); break;
    }
  }
  run.events.length = 0;
}
function shake(n) { if (!V.reduced) S.shake = Math.max(S.shake, n); }
function flash(col, a) { if (!V.reduced) { S.flash = a; S.flashCol = col; } }
function hazColor(k) { return { log: '#a8693a', thorns: '#7b2d8b', stump: '#8a5a34', branch: '#6b3f1f', bird: '#4cc9f0', boulder: '#9a8f86' }[k] || '#a8693a'; }

// ---------- drawing ----------
export function drawScene(dt) {
  const c = V.ctx, run = S.run, W = V.W;
  const pulse = A.pulse();
  const sx = S.shake ? (Math.random() - 0.5) * S.shake : 0, sy = S.shake ? (Math.random() - 0.5) * S.shake : 0;
  c.save(); c.translate(sx, sy);
  const cam = S.cam, flowL = R.flowLevel(run.flow);
  const gaps = run.course.ents.filter((e) => e.t === 'gap' && e.x + e.w > cam - 20 && e.x < cam + W + 20);
  // background, crossfading between biomes
  if (S.bgFrom && S.bgK < 1) { drawBack(S.bgFrom, cam, S.t, pulse, flowL); drawGround(S.bgFrom, cam, gaps, pulse, S.t); c.globalAlpha = S.bgK; }
  drawBack(S.bg, cam, S.t, pulse, flowL); drawGround(S.bg, cam, gaps, pulse, S.t); c.globalAlpha = 1;
  const th = BIOMES[S.bg];
  // finish arch
  if (run.course.lenPx < Infinity) drawFinish(run.course.lenPx - cam, pulse);
  // hazards and pickups
  for (const e of run.course.ents) {
    const x = e.x - cam;
    if (x > W + 120 || x + (e.w || 60) < -120) continue;
    drawEnt(e, x, th, pulse);
  }
  for (const f of run.course.fruit) {
    if (f.got) continue;
    const x = f.x - cam; if (x < -20 || x > W + 20) continue;
    const bob = Math.sin(S.t * 3 + f.x * 0.05) * 2;
    if (f.v > 1) { ell(x, f.y + bob, 22 + pulse * 4, 22 + pulse * 4, hexA('#ffd23f', 0.25)); starfruit(x, f.y + bob, 15, Math.sin(S.t * 2 + f.x) * 0.3, true); }
    else starfruit(x, f.y + bob, 9.5 + pulse * 0.8, Math.sin(S.t * 2.4 + f.x) * 0.35);
  }
  // runner
  const rx = run.x - cam;
  if (S.fallGhost) drawRunner(S.rig, S.fallGhost.x - cam, S.fallGhost.y, { mode: 'fallgap', ground: G }, outfit(), 1);
  else {
    if (run.power.magnet > 0) { const r = 34 + pulse * 6; c.strokeStyle = hexA(POWERS.magnet.color, 0.6); c.lineWidth = 3; c.setLineDash([6, 6]); c.lineDashOffset = -S.t * 40; c.beginPath(); c.arc(rx, run.y - 30, r, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); }
    if (run.power.dash > 0) { for (let k = 3; k >= 1; k--) { c.globalAlpha = 0.15 * (4 - k); drawRunner(S.rig, rx - k * 18, run.y, { mode: rigMode(), ground: G, speed: run.speed, th: run.vine && run.vine.th }, outfit(), 0.2); } c.globalAlpha = 1; }
    const alpha = run.inv > 0 && run.power.dash <= 0 ? (Math.sin(S.t * 40) > 0 ? 1 : 0.35) : 1;
    const ry = run.y + (run.snap || 0);
    if (run.vine) drawVineRope(run.vine.ent, cam, run.vine.th, th);
    drawRunner(S.rig, rx, ry, { mode: rigMode(), vy: run.vy, ground: G, speed: run.speed, th: run.vine && run.vine.th, flow: flowL }, outfit(), alpha);
    if (run.power.glider > 0 && !run.ground && !run.vine && run.jumpHeld) drawLeafGlider(rx, ry - 70);
    if (run.power.dash > 0) { ell(rx + 8, ry - 30, 44, 38, hexA('#ffd23f', 0.18 + pulse * 0.1)); }
  }
  drawParts(cam, false);
  drawCanopy(S.bg, cam, pulse);
  drawFront(S.bg, cam, pulse);
  weather(S.bg, S.t, dt || 0, run.speed);
  if (run.speed > 480 && !V.reduced) speedLines(run.speed);
  // telegraphs for movers coming in from off screen
  for (const e of run.course.ents) {
    if (!e.vx || !e.active || e.hit || e.cleared) continue;
    const x = e.x - cam;
    if (x > W - 30) {
      const yy = (e.y0 + e.y1) / 2, blink = Math.sin(S.t * 18) > 0;
      ell(W - 30, yy, 18, 18, blink ? '#ff4d6d' : '#fff3b0', 3); label('!', W - 30, yy + 1, 22, blink ? '#fff3b0' : '#ff4d6d');
      label(e.t === 'bird' ? '▼ slide' : '▲ jump', W - 74, yy, 13, '#fff7e8');
    }
  }
  vignette(flowL >= 3 ? '#c77dff' : null, 0.28);
  c.restore();
  if (S.flash > 0) { c.fillStyle = hexA(S.flashCol, S.flash * 0.5); c.fillRect(0, 0, W, 450); }
  hud(pulse);
  drawParts(cam, true);
}

function drawEnt(e, x, th, pulse) {
  const c = V.ctx;
  if (e.hit && e.t !== 'gap') return;
  switch (e.t) {
    case 'log': {
      const cy = e.y0 + e.h / 2;
      roundRect(x, e.y0, e.w, e.h, e.h / 2); c.fillStyle = '#a8693a'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
      line(x + 8, cy - 5, x + e.w - 14, cy - 5, 2, '#7a4a24');
      ell(x + e.w - 10, cy, 9, e.h / 2 - 1, '#e0b07a', 2.5); ell(x + e.w - 10, cy, 5, 7, null); c.strokeStyle = '#a8693a'; c.lineWidth = 1.5; c.stroke();
      ell(x + 12, e.y0 + 2, 10, 4, th.leaf, 2);
      break;
    }
    case 'thorns': {
      const col = th.trees === 'ember' ? '#5f1f3f' : '#5a2a6b';
      for (let i = 0; i < 4; i++) ell(x + 10 + i * 17, e.y1 - 14 - (i % 2) * 8, 16, 16, col, 2.5);
      c.fillStyle = '#ffd6f0'; c.strokeStyle = OUT; c.lineWidth = 1.5;
      for (let i = 0; i < 9; i++) { const a = -Math.PI + (i / 8) * Math.PI, px = x + e.w / 2 + Math.cos(a) * 38, py = e.y1 - 16 + Math.sin(a) * 26; c.beginPath(); c.moveTo(px - 3, py + 2); c.lineTo(px + Math.cos(a) * 9, py + Math.sin(a) * 9); c.lineTo(px + 3, py + 2); c.closePath(); c.fill(); c.stroke(); }
      for (let i = 0; i < 4; i++) ell(x + 14 + i * 14, e.y1 - 22 - (i % 2) * 10, 3.5, 3.5, '#ff4d8b', 1.5);
      break;
    }
    case 'stump': {
      if (th.trees === 'ruin' || th.trees === 'ember') {
        const col = th.trees === 'ruin' ? '#d9a066' : '#6b3a5a';
        roundRect(x - 2, e.y0, e.w + 4, e.h, 4); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
        roundRect(x - 6, e.y0 - 6, e.w + 12, 12, 3); c.fill(); c.stroke();
        c.fillStyle = mix(col, '#000000', 0.2); for (let k = 0; k < 3; k++) c.fillRect(x + 4, e.y0 + 16 + k * 22, e.w - 8, 3);
        ell(x + e.w / 2, e.y0 + 40, 6, 6, th.accent, 2);
      } else {
        c.fillStyle = '#8a5a34'; c.beginPath(); c.moveTo(x - 6, e.y1); c.lineTo(x, e.y0 + 6); c.lineTo(x + e.w, e.y0 + 6); c.lineTo(x + e.w + 6, e.y1); c.closePath(); c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
        ell(x + e.w / 2, e.y0 + 6, e.w / 2 + 1, 7, '#e0b07a', 3); ell(x + e.w / 2, e.y0 + 6, e.w / 4, 3, null); c.strokeStyle = '#a8693a'; c.lineWidth = 1.5; c.stroke();
        line(x + 10, e.y0 + 22, x + 12, e.y1 - 10, 2, '#5a3a1f'); line(x + 26, e.y0 + 18, x + 24, e.y1 - 16, 2, '#5a3a1f');
        ell(x + e.w + 2, e.y0 + 40, 7, 4, '#ff6b6b', 2); line(x + e.w, e.y0 + 42, x + e.w, e.y0 + 48, 2, OUT);
      }
      break;
    }
    case 'branch': {
      // a heavy bough hanging from the canopy; its underside is the danger line
      const col = '#6b3f1f';
      c.fillStyle = mix(th.near, '#000000', 0.1);
      ell(x + e.w / 2, 30, e.w * 1.2, 50, c.fillStyle);
      limb(x + e.w / 2 - 6, 0, x + e.w / 2, e.y0 + 10, 16, col);
      roundRect(x - 14, e.y1 - 26, e.w + 28, 26, 13); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
      line(x - 4, e.y1 - 14, x + e.w + 4, e.y1 - 16, 2, '#4a2a14');
      for (let i = 0; i < 5; i++) { const lx = x - 8 + i * (e.w + 16) / 4, sw = Math.sin(S.t * 3 + i) * 3; ell(lx + sw, e.y1 + 4 + (i % 2) * 6, 8, 5, th.leaf, 2, 0.5); }
      line(x - 10, e.y1 + 1, x + e.w + 10, e.y1 + 1, 2, hexA('#ff4d6d', 0.6 + 0.3 * pulse));
      break;
    }
    case 'bird': {
      // the dart-bird: round, teal and fast, with a long yellow beak
      const yy = (e.y0 + e.y1) / 2, flap = Math.sin(S.t * 26) * 9;
      c.save(); c.translate(x + e.w / 2, yy);
      ell(10, 0, 12, 8, '#ffd23f', 2.2, 0); // tail fan
      c.beginPath(); c.moveTo(-14, -2); c.lineTo(-34, 2); c.lineTo(-14, 5); c.closePath(); c.fillStyle = '#ffbe0b'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
      ell(0, 0, 16, 12, '#22c3b8', 2.6);
      ell(-3, 4, 9, 6, '#d4fffa');
      c.beginPath(); c.moveTo(2, -4); c.quadraticCurveTo(12, -16 - flap, 22, -6 - flap); c.quadraticCurveTo(12, -2, 2, -1); c.closePath(); c.fillStyle = '#ff6b9a'; c.fill(); c.stroke();
      ell(-8, -4, 3.4, 3.6, '#ffffff', 1.5); ell(-9, -4, 1.6, 2, OUT);
      c.restore();
      break;
    }
    case 'boulder': {
      const r = e.w / 2, cx = x + r, cy = e.y1 - r, rot = -(e.x / r);
      ell(cx, e.y1 + 2, r, 5, 'rgba(20,0,30,0.25)');
      c.save(); c.translate(cx, cy); c.rotate(rot);
      ell(0, 0, r, r, th.trees === 'ember' ? '#6b4a5a' : '#a89a8a', 3);
      line(-r * 0.5, -r * 0.2, r * 0.1, r * 0.3, 2.5, OUT); line(r * 0.2, -r * 0.6, r * 0.5, -r * 0.1, 2, OUT);
      ell(-r * 0.3, r * 0.5, 8, 5, th.leaf, 1.5);
      c.restore();
      if (e.active && !V.reduced && Math.random() < 0.3) dust(e.x + r * 2, G, 1);
      break;
    }
    case 'vine': if (!(S.run.vine && S.run.vine.ent === e)) drawVineRope(e, S.cam, Math.sin(S.t * 1.6 + e.x) * 0.06, th); break;
    case 'power': {
      const yy = e.y + Math.sin(S.t * 3) * 4, p = POWERS[e.p];
      if (e.got) break;
      ell(x, yy, 22 + pulse * 3, 22 + pulse * 3, hexA(p.color, 0.25));
      ell(x, yy, 16, 16, '#fff7e8', 3);
      powerIcon(e.p, x, yy, 1);
      break;
    }
    case 'heart': if (!e.got) { const yy = e.y + Math.sin(S.t * 3) * 4; ell(x, yy, 20 + pulse * 3, 20 + pulse * 3, hexA('#ff4d6d', 0.25)); heart(x, yy, 12, '#ff4d6d'); } break;
  }
}
function drawVineRope(e, cam, th, bio) {
  const c = V.ctx, ax = e.x - cam, L = e.L;
  const tx = ax + Math.sin(th) * L, ty = e.ay + Math.cos(th) * L;
  ell(ax, e.ay - 6, 26, 12, mix(bio.near, '#000000', 0.1));
  c.beginPath(); c.moveTo(ax, e.ay - 10); c.quadraticCurveTo((ax + tx) / 2 + 8, (e.ay + ty) / 2, tx, ty);
  c.lineCap = 'round'; c.lineWidth = 8; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 4.5; c.strokeStyle = '#5fae4a'; c.stroke();
  for (let k = 1; k < 5; k++) { const q = k / 5, lx = ax + (tx - ax) * q, ly = e.ay + (ty - e.ay) * q; ell(lx + (k % 2 ? 6 : -6), ly, 6, 3.5, bio.leaf, 1.5, k % 2 ? 0.6 : -0.6); }
  ell(tx, ty + 3, 7, 5, '#3f8f3a', 2);
}
function drawLeafGlider(x, y) {
  const c = V.ctx; c.save(); c.translate(x, y); c.rotate(Math.sin(S.t * 4) * 0.06);
  c.beginPath(); c.moveTo(-40, 6); c.quadraticCurveTo(0, -24, 40, 6); c.quadraticCurveTo(0, -6, -40, 6); c.closePath();
  c.fillStyle = '#3ddc97'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke(); line(-36, 4, 36, 4, 2, '#1f8a5a'); line(0, -6, 0, 30, 2.5, '#5a3a1f');
  c.restore();
}
function drawFinish(x, pulse) {
  if (x < -100 || x > V.W + 100) return;
  const c = V.ctx;
  for (const px of [x - 60, x + 60]) { limb(px, G, px, G - 170, 10, '#8a5a34'); }
  c.beginPath(); c.moveTo(x - 66, G - 160); c.quadraticCurveTo(x, G - 200 - pulse * 6, x + 66, G - 160); c.lineWidth = 9; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#5fae4a'; c.stroke();
  const C = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0', '#c77dff'];
  for (let i = 0; i < 9; i++) { const q = i / 8, fx = x - 60 + q * 120, fy = G - 160 - Math.sin(q * Math.PI) * (36 + pulse * 6) + 10; c.beginPath(); c.moveTo(fx - 6, fy); c.lineTo(fx + 6, fy); c.lineTo(fx, fy + 14); c.closePath(); c.fillStyle = C[i % 5]; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); }
  starfruit(x, G - 205 - pulse * 6, 16, S.t);
}
function speedLines(sp) {
  const c = V.ctx, n = Math.floor((sp - 480) / 25);
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2;
  for (let i = 0; i < n; i++) { const y = 40 + hash(i * 3.1 + Math.floor(S.t * 10)) * 300, x = ((hash(i) * V.W - S.t * sp * 2) % V.W + V.W) % V.W; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 60, y); c.stroke(); }
}
export function heart(x, y, s, col) {
  const c = V.ctx; c.beginPath();
  c.moveTo(x, y + s * 0.8); c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.4);
  c.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.8);
  c.fillStyle = col; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
}
export function powerIcon(p, x, y, s) {
  const c = V.ctx;
  if (p === 'magnet') { c.beginPath(); c.arc(x, y - 1 * s, 8 * s, Math.PI, 0); c.lineWidth = 6 * s; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 3.5 * s; c.strokeStyle = POWERS.magnet.color; c.stroke(); line(x - 8 * s, y - 1 * s, x - 8 * s, y + 7 * s, 5 * s, '#e8e8f0'); line(x + 8 * s, y - 1 * s, x + 8 * s, y + 7 * s, 5 * s, '#e8e8f0'); }
  else if (p === 'glider') { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(-11, 4); c.quadraticCurveTo(0, -12, 11, 4); c.quadraticCurveTo(0, -2, -11, 4); c.closePath(); c.fillStyle = POWERS.glider.color; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); line(0, -2, 0, 9, 2, OUT); c.restore(); }
  else { c.beginPath(); c.moveTo(x + 2 * s, y - 11 * s); c.lineTo(x - 7 * s, y + 2 * s); c.lineTo(x, y + 2 * s); c.lineTo(x - 3 * s, y + 11 * s); c.lineTo(x + 7 * s, y - 2 * s); c.lineTo(x, y - 2 * s); c.closePath(); c.fillStyle = POWERS.dash.color; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); }
}

// ---------- HUD ----------
function hud(pulse) {
  const c = V.ctx, run = S.run, W = V.W;
  // hearts
  for (let i = 0; i < run.maxHearts; i++) heart(24 + i * 28, 26, 10, i < run.hearts ? '#ff4d6d' : 'rgba(42,15,44,0.45)');
  // fruit
  roundRect(14, 44, 96, 28, 14); c.fillStyle = 'rgba(255,247,232,0.92)'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  starfruit(30, 58, 10, 0); label(String(run.fruit), 46, 58, 17, '#fff7e8', 'left');
  // power timers
  let px = 22;
  for (const p of ['magnet', 'glider', 'dash']) {
    if (run.power[p] <= 0) continue;
    const k = run.power[p] / POWERS[p].dur[run.powerLv[p] || 0];
    ell(px, 92, 14, 14, '#fff7e8', 2.5);
    c.beginPath(); c.arc(px, 92, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); c.lineWidth = 4; c.strokeStyle = POWERS[p].color; c.stroke();
    powerIcon(p, px, 92, 0.75); px += 34;
  }
  // distance and progress
  const m = R.metres(run);
  label(m + ' m', W / 2, 26, 26, '#fff7e8');
  if (run.course.lenPx < Infinity) {
    const bw = Math.min(260, W * 0.3), bx = W / 2 - bw / 2, by = 46, k = clamp(run.x / run.course.lenPx, 0, 1);
    roundRect(bx, by, bw, 10, 5); c.fillStyle = 'rgba(42,15,44,0.5)'; c.fill();
    roundRect(bx, by, Math.max(10, bw * k), 10, 5); c.fillStyle = BIOMES[run.biome].accent; c.fill();
    roundRect(bx, by, bw, 10, 5); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    ell(bx + bw * k, by + 5, 7, 7, outfit().fur, 2);
    label('⚑', bx + bw + 12, by + 4, 16, '#fff7e8');
  } else if (SAVE.endlessBest > 0 && run.spec.mode === 'endless') label('best ' + SAVE.endlessBest + ' m', W / 2, 50, 13, S.newBest ? '#ffd23f' : '#fff7e8');
  else if (run.spec.mode === 'daily') label('daily best ' + (SAVE.daily.date === run.spec.date ? SAVE.daily.best : 0) + ' m', W / 2, 50, 13, '#fff7e8');
  // flow pips
  const fl = R.flowLevel(run.flow), fy = run.course.lenPx < Infinity ? 70 : 68;
  for (let i = 0; i < 3; i++) ell(W / 2 - 20 + i * 20, fy, 6 + (i < fl ? pulse * 1.5 : 0), 6 + (i < fl ? pulse * 1.5 : 0), i < fl ? ['#4cc9f0', '#3ddc97', '#c77dff'][i] : 'rgba(42,15,44,0.4)', 2);
  // banner
  if (S.banner) {
    const b = S.banner, a = Math.min(1, b.t * 3);
    c.globalAlpha = a; c.save(); c.translate(W / 2, 150);
    label(b.text, 0, 0, b.big ? 44 : 34, b.big ? '#ffd23f' : '#fff7e8');
    if (b.sub) label(b.sub, 0, 38, 16, '#fff7e8');
    c.restore(); c.globalAlpha = 1;
  }
  // hint
  if (S.hint) {
    const h = S.hint, a = Math.min(1, h.t * 2.5);
    c.globalAlpha = a; c.font = '800 16px system-ui, sans-serif';
    const tw = c.measureText(h.text).width + 36, hx = W / 2 - tw / 2, hy = 210;
    roundRect(hx, hy, tw, 36, 14); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = OUT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(h.text, W / 2, hy + 18);
    c.globalAlpha = 1;
  }
}

// ---------- the title and menu backdrop: the runner jogging through the canopy ----------
export function drawMenuScene(bk, dt) {
  S.menuX += dt * 160;
  const pulse = A.pulse();
  rigUpdate(S.rig, dt, { mode: 'run', speed: 160, dist: S.menuX, vy: 0 });
  drawBack(bk, S.menuX, S.t += dt, pulse, 0); drawGround(bk, S.menuX, [], pulse, S.t);
  drawRunner(S.rig, V.W * 0.5, G, { mode: 'run', ground: G, speed: 160 }, outfit(), 1);
  drawCanopy(bk, S.menuX, pulse); drawFront(bk, S.menuX, pulse); weather(bk, S.t, dt, 160);
  vignette(null, 0.35);
}
export function nudge() { S.rig.squashV += 8; }
export { TRAILS, PX_PER_M };

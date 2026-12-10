// Runs a round: steps the rules, turns their events into sound, pictures and
// hints, and draws the garden, the critters, the mallet and the HUD. The
// title screen plays a demo round in the same garden.
import { V, OUT, ell, line, label, roundRect, glow, hexA, clamp } from './gfx.js';
import { W, FRAME_H, HOLES, CRITTERS, DAY, ROUND, TELE, RISE, DUCK, BONKED, HOP, MALLETS, ORNAMENTS, HINTS, COMBO, turnipsFor } from './data.js';
import * as Rules from './rules.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { SAVE, persist } from './save.js';
import { critter, clipHole, moundLip, bump, mallet, ornament, bunting, lanterns } from './art.js';
import { build, drawSky, drawHills, drawGarden, drawDark, darkAt, sunX, SOIL_TOP } from './scenery.js';

export const S = { R: null, demo: null, swing: null, shake: 0, flash: 0, flashCol: '#ffffff', wave: 0, stunShake: 0, lastTick: 0, onEnd: null, hintT: 0, mood: [], blink: [], ears: [] };
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');
const fy = (y) => V.oy + y; // frame to stage

// ---------- hints and toasts ----------
let hintTimer = 0, toastTimer = 0;
export function hint(key, delay) {
  if (SAVE.hintsSeen[key] || !HINTS[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  setTimeout(() => { const el = $('hint'); if (!el || !S.R) return; el.textContent = HINTS[key]; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 3200); }, delay || 0);
}
export function toast(text) { const el = $('toast'); if (!el) return; el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1500); }

// ---------- a round ----------
export function startGame() {
  S.R = Rules.newRound({ seed: (Math.random() * 2 ** 31) >>> 0 });
  S.swing = null; S.shake = 0; S.flash = 0; S.wave = 0; S.lastTick = 0;
  S.mood = HOLES.map(() => ({ face: 'open', t: 0 })); S.ears = HOLES.map(() => 0);
  FX.clearParts();
  A.startSong('day', 'game', level, bpmNow);
  hint('first', 400);
}
// music layers follow the combo; the tempo follows the day
function level() { const R = S.R; if (!R || R.over) return 0; return R.mult >= 4 ? 4 : R.mult >= 3 ? 3 : R.mult >= 2 ? 2 : R.combo > 0 ? 1 : 0; }
function bpmNow() { const R = S.R; if (!R) return 108; const t = R.t; return t >= DAY[4].at ? 140 : Math.round(108 + (t / DAY[4].at) * 20); }

export function tap(x, y) {
  const R = S.R; if (!R || R.over) return;
  const fyy = y - V.oy, i = Rules.hitTest(x, fyy);
  // the mallet comes down on the critter's head, or where you tapped
  let tx = x, ty = y;
  if (i >= 0) { const h = HOLES[i]; tx = h.x + clamp(x - h.x, -14, 14); ty = fy(h.y) - (R.holes[i].s === 'up' ? 50 : 4); }
  S.swing = { x: tx, y: ty, t: 0, i };
  if (i < 0) { A.sfx.early(); FX.dust(tx, ty, hexA('#ffffff', 0.5)); return; }
  handle(Rules.bash(R, i));
}

function handle(evs) {
  const R = S.R, m = MALLETS.find((x) => x.id === SAVE.mallet) || MALLETS[0];
  for (const e of evs) {
    const h = e.i != null && e.i >= 0 ? HOLES[e.i] : null, x = h ? h.x : W / 2, y = h ? fy(h.y) : 0;
    switch (e.type) {
      case 'tunnel': if (!V.reduced) FX.dirt(HOLES[e.from].x, fy(HOLES[e.from].y), 3, '#8a5a34'); A.sfx.rumble(); break;
      case 'pop': {
        S.mood[e.i] = { face: 'alarm', t: 0 }; S.ears[e.i] = 1;
        A.sfx.pop(e.k); FX.dirt(x, y, 6);
        if (e.k === 'gilt') { FX.sparks(x, y - 40, '#ffe066', 10); }
        if (e.first && e.k !== 'dig') hint(e.k, 100);
        break;
      }
      case 'land': S.mood[e.i] = { face: 'alarm', t: 0 }; S.ears[e.i] = 1.4; A.sfx.land(); FX.dirt(x, y, 5); break;
      case 'hop': S.ears[e.j] = -1; A.sfx.hop(); FX.dirt(x, y, 5); break;
      case 'escape':
        S.mood[e.i] = { face: 'tongue', t: 0 }; A.sfx.escape(e.lost);
        if (e.lost >= 5) { FX.popText(x, y - 70, `Combo ${e.lost} lost`, '#ffb3c1', 12); }
        if (e.lost >= 5) hint('combo', 600);
        break;
      case 'spared': S.mood[e.i] = { face: 'smug', t: 0 }; break;
      case 'bonk': {
        S.mood[e.i] = { face: 'dizzy', t: 0 };
        A.sfx.bonk(m.id, e);
        const big = e.k === 'gilt' || e.multUp;
        FX.comic(x, y - 92, m.word, e.k === 'gilt' ? '#ff9f1c' : '#ff4d6d', big);
        FX.popText(x, y - 64, `+${e.pts}`, e.k === 'gilt' ? '#ffe066' : '#ffffff', e.mult > 1 ? 16 : 14);
        if (e.quick) FX.popText(x, y - 46, 'QUICK', '#7ae582', 10);
        if (e.caught) FX.popText(x, y - 46, 'CAUGHT!', '#8ecae6', 11);
        FX.burst(x, y - 36, e.k === 'gilt' ? '#ffe066' : '#fff2b0', e.k === 'gilt' ? 18 : 9, 1);
        FX.dirt(x, y, 7);
        S.shake = Math.max(S.shake, e.k === 'gilt' ? 6 : 2.5);
        if (e.k === 'gilt') { S.flash = 0.35; S.flashCol = '#fff3b0'; FX.ring(x, y - 36, '#ffe066', true); SAVE.gilts++; }
        if (e.multUp) { A.sfx.mult(e.mult); toast(`${e.combo} in a row: points x${e.mult}!`); S.wave = 1; FX.ring(x, y - 36, '#7ae582', false); }
        if (e.combo === COMBO[1].at) hint('combo', 900);
        break;
      }
      case 'clang': A.sfx.clang(); FX.bucket(x, y - 66); FX.sparks(x, y - 60, '#e8eef5', 8); FX.comic(x, y - 92, 'CLANG!', '#5e7fa0', false); S.mood[e.i] = { face: 'alarm', t: 0 }; S.shake = Math.max(S.shake, 2); break;
      case 'ouch':
        S.mood[e.i] = { face: 'smug', t: 0 }; A.sfx.ouch(); S.flash = 0.3; S.flashCol = '#ff4d6d'; S.stunShake = 0.6; S.shake = Math.max(S.shake, 4);
        FX.comic(x, y - 92, 'OUCH!', '#e63946', true);
        if (e.lost >= 3) FX.popText(x, y - 64, `Combo ${e.lost} lost`, '#ffb3c1', 12);
        hint('ouch', 300); break;
      case 'stuck': A.sfx.stuck(); break;
      case 'whiff': A.sfx.whiff(e.lost); FX.dirt(x, y, 4, '#7a5a3a'); FX.popText(x, y - 30, e.late ? 'too late' : 'miss', '#ffffff', 11); if (e.lost >= 3) hint('whiff', 300); break;
      case 'early': A.sfx.early(); FX.dirt(x, y, 3); break;
      case 'phase': {
        A.sfx.phase(e.id);
        if (e.id === 'night') { A.setSong('night'); FX.comic(W / 2, V.oy + 160, 'NIGHT RUSH!', '#c77dff', true); hint('night', 300); }
        else toast(DAY[e.phase].name);
        break;
      }
      case 'end': endRound(); break;
    }
  }
}

function endRound() {
  const R = S.R;
  A.sfx.end(); A.fadeSong(1.8);
  FX.comic(W / 2, V.oy + 200, "TIME'S UP!", '#ffd166', true);
  const turnips = turnipsFor(R.score);
  SAVE.turnips += turnips; SAVE.banked += turnips; SAVE.rounds++; SAVE.bonks += R.stats.bonks; SAVE.bestCombo = Math.max(SAVE.bestCombo, R.stats.bestCombo);
  const prev = SAVE.best; if (R.score > prev) SAVE.best = R.score;
  persist();
  setTimeout(() => S.onEnd && S.onEnd({ R, turnips, prev }), 1300);
}

export function update(dt) {
  const R = S.R; if (!R) return;
  if (!R.over) {
    handle(Rules.step(R, dt));
    // the last five seconds tick
    const left = Math.ceil(R.len - R.t);
    if (left <= 5 && left !== S.lastTick && !R.over) { S.lastTick = left; A.sfx.tick(left <= 1); }
  }
  tickShared(dt, R);
}
function tickShared(dt, R) {
  FX.updateParts(dt);
  S.shake = Math.max(0, S.shake - dt * 20); S.flash = Math.max(0, S.flash - dt); S.wave = Math.max(0, S.wave - dt * 1.6); S.stunShake = Math.max(0, S.stunShake - dt);
  if (S.swing) { S.swing.t += dt; if (S.swing.t > 0.45) S.swing = null; }
  S.mood.forEach((m) => { m.t += dt; if (m.face === 'alarm' && m.t > 0.3) { m.face = 'open'; } });
  S.ears = S.ears.map((e) => e * Math.max(0, 1 - dt * 5));
  // ambient life: butterflies, bees by the hive, fireflies at night
  const t = R ? R.t : 14;
  if (Math.random() < dt * 0.6) {
    if (darkAt(t) > 0.15) FX.critterFly('glow', W, V.oy + 120, V.oy + SOIL_TOP - 20);
    else if (SAVE.placed.beehive && Math.random() < 0.6) FX.critterFly('bee', W, V.oy + 60, V.oy + 200);
    else if (t < 34) FX.critterFly('fly', W, V.oy + 80, V.oy + 300);
  }
}

// ---------- drawing ----------
export function drawScene(dt, demo) {
  const c = V.ctx, R = demo ? S.demo : S.R; if (!R) return;
  V.clock += dt;
  build(V.k || 1);
  const t = demo ? 14 + Math.sin(V.clock * 0.05) * 4 : R.t, beat = A.pulse();
  c.save();
  if (S.shake > 0 && !V.reduced) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  drawSky(t, beat, 0);
  drawHills();
  const env = { t: V.clock, beat, sunX: sunX(t), night: darkAt(t) > 0.15, rush: !!DAY[Rules.phaseAt(t)].rush && !demo, wave: Math.sin(S.wave * Math.PI * 3) * S.wave };
  c.save(); c.translate(0, V.oy);
  if (SAVE.placed.windmill) ornament('windmill', env);
  c.restore();
  drawGarden();
  c.save(); c.translate(0, V.oy);
  if (SAVE.placed.bunting) bunting(22, V.clock, beat, W);
  for (const o of ORNAMENTS) if (SAVE.placed[o.id] && !['windmill', 'bunting', 'lanterns'].includes(o.id)) ornament(o.id, env);
  // soil bumps running along the tunnels
  R.holes.forEach((h, i) => {
    if (h.s !== 'tunnel') return;
    const k = Math.min(1, h.t / TELE), a = HOLES[h.from], b = HOLES[i], e = k * k * (3 - 2 * k);
    bump(a.x + (b.x - a.x) * e, a.y + 4 + (b.y - a.y) * e, h.k, V.clock, 0.75 + 0.35 * k);
  });
  c.restore();
  drawDark(t, 0);
  if (SAVE.placed.lanterns) { c.save(); c.translate(0, V.oy); lanterns(78, V.clock, darkAt(t) * 2.2, W); c.restore(); }
  // the critters, back row first
  c.save(); c.translate(0, V.oy);
  R.holes.forEach((h, i) => drawHole(h, i, beat));
  R.holes.forEach((h, i) => { if (h.s === 'hop') drawHop(h, i); });
  c.restore();
  FX.drawParts();
  // the mallet
  if (S.swing && !demo) {
    const s = S.swing, m = MALLETS.find((x) => x.id === SAVE.mallet) || MALLETS[0];
    const down = s.t < 0.05 ? 1 - s.t / 0.05 : s.t < 0.14 ? 0 : Math.min(1, (s.t - 0.14) / 0.2);
    const wob = S.stunShake > 0 ? Math.sin(V.clock * 60) * 0.15 : 0;
    mallet(m, s.x, s.y, down + wob, s.t > 0.3 ? 1 - (s.t - 0.3) / 0.15 : 1);
  }
  if (S.flash > 0 && !V.reduced) { c.globalAlpha = S.flash * 0.6; c.fillStyle = S.flashCol; c.fillRect(0, 0, W, V.H); c.globalAlpha = 1; }
  c.restore();
  if (!demo) drawHUD(R, beat);
}

function drawHole(h, i, beat) {
  const p = HOLES[i], m = S.mood[i] || { face: 'open', t: 0 };
  if (h.s === 'empty' || h.s === 'tunnel' || h.s === 'hop') { moundLip(p.x, p.y); return; }
  let r = 1, squash = 0, face = m.face;
  if (h.s === 'up') { const k = Math.min(1, h.t / RISE); r = k < 1 ? 1 + 0.18 * Math.sin(k * Math.PI) - (1 - k) : 1; if (h.t > h.dur - 0.25 && face === 'open') face = 'alarm'; }
  else if (h.s === 'duck') r = 1 - Math.min(1, h.t / DUCK);
  else if (h.s === 'bonked') { squash = Math.max(0, 1 - h.t / 0.14); r = h.t < 0.2 ? 1 : 1 - Math.min(1, (h.t - 0.2) / (BONKED - 0.2)); face = h.k === 'prickle' ? 'smug' : 'dizzy'; }
  const blink = face === 'open' && Math.sin(V.clock * 1.3 + i * 2.7) > 0.985;
  const c = V.ctx;
  c.save(); clipHole(p.x, p.y);
  critter(h.k, p.x, p.y + (1 - r) * 80, { face, squash, hp: h.hp, t: V.clock + i, beat: h.s === 'up' ? beat : 0, blink, earVel: S.ears[i] });
  c.restore();
  moundLip(p.x, p.y);
  if (h.s === 'up' && r > 0.8) { const nose = h.k === 'prickle' ? '#d9b48a' : '#ffb3c1'; ell(p.x - 19, p.y + 3, 8, 5, nose, 2.2); ell(p.x + 19, p.y + 3, 8, 5, nose, 2.2); }
}
// Skip in the air between holes
function drawHop(h, i) {
  const a = HOLES[h.from], b = HOLES[i], k = Math.min(1, h.t / HOP);
  const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 70;
  ell(x, a.y + (b.y - a.y) * k + 4, 14 * (1 - Math.sin(k * Math.PI) * 0.5), 4, hexA('#1a2a10', 0.3));
  critter('skip', x, y + 30, { face: 'tongue', t: V.clock, earVel: -0.6 + k });
  ell(x - 12, y + 34, 7, 4.5, '#ffb3c1', 2); ell(x + 12, y + 34, 7, 4.5, '#ffb3c1', 2);
}

function drawHUD(R, beat) {
  const c = V.ctx;
  // score and best, top left, on a cream tab
  roundRect(8, 8, 128, 44, 12); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.font = "900 22px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = OUT;
  c.fillText(fmt(R.score), 18, 26);
  c.font = "800 10px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.globalAlpha = 0.7;
  c.fillText(SAVE.best ? `BEST ${fmt(Math.max(SAVE.best, R.score))}` : 'FIRST DAY', 18, 43); c.globalAlpha = 1;
  // the day dial: the sun's path, the time left
  const cx = W / 2 + 8, cy = 46, rr = 30, k = Math.min(1, R.t / R.len);
  c.beginPath(); c.arc(cx, cy, rr, Math.PI, 0); c.lineWidth = 9; c.strokeStyle = OUT; c.lineCap = 'round'; c.stroke();
  DAY.forEach((d, j) => { const a0 = Math.PI + (d.at / R.len) * Math.PI, a1 = Math.PI + ((DAY[j + 1] ? DAY[j + 1].at : R.len) / R.len) * Math.PI; c.beginPath(); c.arc(cx, cy, rr, a0, a1); c.lineWidth = 5; c.lineCap = 'butt'; c.strokeStyle = ['#ffbe8a', '#8fd8ff', '#ffe066', '#ff9a62', '#7b6cd9'][j]; c.stroke(); });
  const a = Math.PI + k * Math.PI, mx = cx + Math.cos(a) * rr, my = cy + Math.sin(a) * rr, night = R.t >= DAY[4].at;
  ell(mx, my, 8 + beat, 8 + beat, night ? '#f4f1e0' : '#ffd84d', 2.5);
  const left = Math.max(0, Math.ceil(R.len - R.t));
  label(String(left), cx, cy - 6, left <= 5 ? 20 : 16, left <= 5 ? '#ff6b6b' : '#ffffff');
  // the soil strip: combo and multiplier, turnips this round
  const sy = V.oy + SOIL_TOP + 26;
  const next = COMBO.find((x) => x.at > R.combo);
  label(R.combo > 0 ? `COMBO ${R.combo}` : 'COMBO', 14, sy, 13, R.combo > 0 ? '#ffffff' : '#b59a86', 'left');
  if (next) { const prevAt = [...COMBO].reverse().find((x) => x.at <= R.combo).at, f = (R.combo - prevAt) / (next.at - prevAt);
    roundRect(14, sy + 11, 96, 8, 4); c.fillStyle = '#2a160d'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    if (f > 0) { roundRect(15, sy + 12, 94 * f, 6, 3); c.fillStyle = '#7ae582'; c.fill(); }
  }
  if (R.mult > 1) {
    const s = 1 + beat * 0.12; c.save(); c.translate(140, sy + 2); c.scale(s, s);
    ell(0, 0, 20, 17, ['#ffffff', '#ffffff', '#7ae582', '#ffd166', '#ff7b54'][R.mult], 3); label(`x${R.mult}`, 0, 1, 15, '#fff7e8'); c.restore();
  }
  const tn = turnipsFor(R.score);
  turnipIcon(W - 80, sy + 3, 1); label(String(tn), W - 62, sy + 3, 15, '#ffffff', 'left');
  if (R.stun > 0) label('STUCK!', W / 2, V.oy + SOIL_TOP - 14, 13, '#ff6b6b');
}
export function turnipIcon(x, y, s) {
  const c = V.ctx; c.save(); c.translate(x, y); c.scale(s, s);
  line(-2, -9, -5, -16, 3, '#3f8a2a'); line(1, -9, 3, -17, 3, '#3f8a2a'); line(0, -9, 0, -15, 3, '#4f9a3a');
  ell(0, 0, 9, 9, '#f4efe6', 2.2); c.beginPath(); c.ellipse(0, -2, 9, 7, 0, Math.PI, 0); c.fillStyle = '#c2457a'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  line(0, 9, 1, 13, 1.6); c.restore();
}

// ---------- the title's demo garden ----------
export function drawMenuScene(dt) {
  if (!S.demo) { S.demo = Rules.newRound({ seed: 77, len: 1e9 }); S.demo.t = 35; S.mood = HOLES.map(() => ({ face: 'open', t: 0 })); S.ears = HOLES.map(() => 0); }
  const D = S.demo;
  // the demo loops a stretch of dusk, so every kind of critter shows
  for (const e of Rules.step(D, dt)) {
    if (e.type === 'pop' || e.type === 'land') { S.mood[e.i] = { face: 'alarm', t: 0 }; S.ears[e.i] = 1; }
    if (e.type === 'escape') S.mood[e.i] = { face: 'tongue', t: 0 };
    if (e.type === 'spared') S.mood[e.i] = { face: 'smug', t: 0 };
  }
  if (D.t > 45) D.t = 35;
  tickShared(dt, null);
  drawScene(dt, true);
}

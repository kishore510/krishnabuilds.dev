// Runs a tower: steps the rules, turns their events into sound, pictures and
// hints, follows the top with the camera, and draws the harbour, the tower
// (swaying), the crane, the falling and tumbling crates and the HUD. The
// title screen shows the quay with your last towers standing on it.
import { V, OUT, ell, line, poly, roundRect, label, glow, hexA, clamp } from './gfx.js';
import { W, CARGO, PLINTH, CRANE, QUAY_FROM_BOTTOM, TOP_SCREEN_Y, HUD_H, HINTS, BANDS, SHAPE, WIND_WARN, CREAK, multFor, DT } from './data.js';
import * as Rules from './tower.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { SAVE, persist, record, unpackTower } from './save.js';
import { crate, plinth, crane, drawTower } from './art.js';
import { drawBackdrop, drawQuay, bandF } from './scenery.js';

export const S = { r: null, onEnd: null, cam: 0, acc: 0, shake: 0, flash: 0, flashCol: '#ffffff', sq: null, debris: [], endT: 0, ended: false, hang: 0, swing: 0, lastDir: 1, happy: 0, blink: 0, blinkT: 3, gullT: 6, bf: 0, creakT: 0, news: null };
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');
const MAX_H = 44; // the tallest crate: the jib sits this far above the hook's lowest point

// ---------- hints and toasts ----------
let hintTimer = 0, toastTimer = 0;
export function hint(key, delay) {
  if (SAVE.hintsSeen[key] || !HINTS[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  setTimeout(() => { const el = $('hint'); if (!el || !S.r) return; el.textContent = HINTS[key]; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 3800); }, delay || 0);
}
export function toast(text) { const el = $('toast'); if (!el) return; el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1700); }

// ---------- a tower ----------
const G0 = () => V.H - QUAY_FROM_BOTTOM;       // the quay's top on screen with the camera at the bottom
const groundY = () => G0() + S.cam;
const sy = (y) => groundY() - y;                 // world height to screen y
export function levelOf(r) { if (!r) return 0; const m = multFor(r.streak); return Math.min(4, Math.max(r.streak > 0 || r.band > 0 ? 1 : 0, m)); }

export function startGame() {
  const r = Rules.newRun({ seed: (Math.random() * 2 ** 31) >>> 0 });
  Object.assign(S, { r, cam: 0, acc: 0, shake: 0, flash: 0, sq: null, debris: [], endT: 0, ended: false, hang: Rules.topY(r) + CRANE.gap, swing: 0, happy: 0, bf: 0, creakT: 0, news: null });
  FX.clearParts();
  A.startSong('quay', 'game', () => levelOf(S.r), () => 100 + (S.r ? S.r.band : 0) * 6);
  hint('first', 400);
}
export function tap() {
  const r = S.r; if (!r || r.over) return;
  Rules.drop(r);
}

function handle(evs) {
  const r = S.r;
  for (const e of evs) {
    switch (e.type) {
      case 'hook': A.sfx.hook(); break;
      case 'drop': A.sfx.drop(); break;
      case 'land': {
        const C = CARGO[e.k], cx = e.x + Rules.swayAt(r), y = sy(e.y);
        S.sq = { i: r.crates.length - 1, t: 0 };
        A.sfx.land(C.sound, e.n, e.snug);
        FX.dust(cx, y, C.w, C.m > 1.8 ? 10 : 6);
        if (C.m > 1.8) { S.shake = Math.max(S.shake, 4); FX.splinters(cx, y, C.col, 5); hint('heavy', 600); }
        if (e.snug) {
          A.sfx.snug(e.streak); S.happy = 0.7;
          FX.sparks(cx, y - C.h / 2, '#fff3a0', 10); FX.ring(cx, y - C.h / 2, '#fff3a0', false);
          FX.comic(cx, y - C.h - 18, e.streak >= 3 ? `SNUG x${e.streak}` : 'SNUG!', '#2a9d8f', e.streak >= 3);
          if (multFor(e.streak) > multFor(e.streak - 1)) { A.sfx.mult(e.mult); toast(`Snug streak! Score x${e.mult}`); S.flash = 0.18; S.flashCol = '#fff3a0'; }
          hint('snug', 900);
        } else if (r.crates.length > 2) hint('offset', 700);
        if (e.daring) { A.sfx.daring(); FX.comic(cx + (e.off > 0 ? 30 : -30), y - C.h - 22, 'DARING!', '#e76f51', true); hint('daring', 900); }
        FX.popText(cx, y - C.h - 4, `+${e.pts}`, e.snug ? '#ffe066' : '#ffffff', e.mult > 1 ? 16 : 14);
        if (e.creak) { A.sfx.creak(e.weak < 0.07); S.creakT = 1; hint('creak', 300); }
        if (Math.abs(r.sway.s) > 4) hint('sway', 1400);
        break;
      }
      case 'overboard': {
        const C = CARGO[e.k];
        A.sfx.overboard(); S.shake = Math.max(S.shake, 3);
        S.debris.push({ k: e.k, x: e.x, y: e.y, vx: e.side * 90, vy: 60, rot: 0, vr: e.side * 3.2, face: 'scared' });
        FX.comic(clamp(e.x, 60, W - 60), sy(e.y) - 30, 'OVERBOARD!', '#3f8fd0', true);
        if (e.lives > 0) { toast(e.lives === 1 ? 'Last crate to lose!' : `${e.lives} crates left to lose`); if (e.lives === 1) A.sfx.lastLife(); }
        hint('overboard', 400);
        void C;
        break;
      }
      case 'topple': {
        A.sfx.topple(e.fallen.length);
        S.shake = Math.max(S.shake, 10); S.flash = 0.25; S.flashCol = '#ffffff';
        e.fallen.forEach((c, i) => S.debris.push({ k: c.k, x: c.x + e.sway, y: c.y, vx: e.dir * (40 + i * 14), vy: 30 + i * 6, rot: 0, vr: e.dir * (0.8 + i * 0.12), face: i === e.fallen.length - 1 ? 'scared' : null }));
        const j = e.fallen[0]; FX.comic(W / 2, sy(j.y) - 20, 'TIMBER!', '#e63946', true); FX.splinters(j.x, sy(j.y), CARGO[j.k].col, 14);
        break;
      }
      case 'band': {
        const B = BANDS[e.band];
        A.sfx.band(); A.switchSong(A.BAND_SONG[e.band]);
        toast(`${B.name}! +${e.pts}`); FX.confetti(W);
        if (B.wind) hint('wind', 2200);
        break;
      }
      case 'shape': {
        const sh = SHAPE[e.id], fresh = !SAVE.shapes[e.id];
        A.sfx.shape(); S.flash = 0.2; S.flashCol = '#c8f7a8';
        FX.comic(W / 2, TOP_SCREEN_Y - 120, fresh ? 'NEW SHAPE!' : 'SHAPE!', '#7b2cbf', true);
        toast(`${sh.name}${fresh ? ' – new for the board!' : ''}`);
        break;
      }
      case 'windWarn': A.sfx.windWarn(); hint('wind', 0); break;
      case 'gust': A.sfx.gust(); break;
      case 'end': break;
    }
  }
  evs.length = 0;
}

export function update(dt) {
  const r = S.r; if (!r) return;
  V.clock += dt;
  S.acc += dt;
  while (S.acc >= DT) { S.acc -= DT; Rules.step(r, DT); if (r.events.length) handle(r.events); }
  // camera: keep the top at TOP_SCREEN_Y once the tower is tall enough
  const target = Math.max(0, Rules.topY(r) - (G0() - TOP_SCREEN_Y)), prev = S.cam;
  S.cam += (target - S.cam) * (1 - Math.exp(-4.5 * dt));
  FX.updateParts(dt, S.cam - prev);
  // the hook climbs with the tower
  S.hang += (Rules.topY(r) + CRANE.gap - S.hang) * (1 - Math.exp(-14 * dt));
  if (r.trolley.dir !== S.lastDir) { S.swing += 0.09 * r.trolley.dir * -1; S.lastDir = r.trolley.dir; }
  S.swing *= Math.exp(-3 * dt);
  if (S.sq) { S.sq.t += dt; if (S.sq.t > 0.35) S.sq = null; }
  S.shake = Math.max(0, S.shake - dt * 30); S.flash = Math.max(0, S.flash - dt);
  S.happy = Math.max(0, S.happy - dt); S.creakT = Math.max(0, S.creakT - dt);
  S.blinkT -= dt; if (S.blinkT < 0) { S.blink = 0.12; S.blinkT = 2.5 + Math.random() * 3; } S.blink = Math.max(0, S.blink - dt);
  S.bf += (bandF(Rules.stacked(r)) - S.bf) * (1 - Math.exp(-1.5 * dt));
  // gulls call over the quay and the roofs
  S.gullT -= dt; if (S.gullT < 0) { S.gullT = 7 + Math.random() * 8; if (S.bf < 1.6) A.sfx.gull(); }
  // a gust blows streaks across the sky
  if (r.wind.state === 'blow' && Math.random() < dt * 14) FX.streak(W, HUD_H + 20, V.H - 40, r.wind.dir);
  // tumbling crates
  for (const d of S.debris) { d.vy -= 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt; if (!d.splashed && sy(d.y) > V.H + 30) { d.splashed = true; } }
  S.debris = S.debris.filter((d) => sy(d.y) < V.H + 120);
  // the end: let the crash play out, then the result
  if (r.over && !S.ended) {
    S.endT += dt;
    if (S.endT > (r.why === 'topple' ? 2.3 : 1.5)) {
      S.ended = true;
      const news = record(SAVE, r); persist(); S.news = news;
      A.fadeSong(1.2);
      if (S.onEnd) S.onEnd({ r, news });
    }
  }
}

// ---------- drawing ----------
function windFill(r) {
  const w = r.wind;
  if (w.state === 'warn') return 0.2 + 0.4 * (1 - w.t / WIND_WARN);
  if (w.state === 'blow') return clamp(Math.abs(w.now) / Math.max(1, w.v), 0.3, 1);
  return 0;
}
export function drawScene(dt) {
  const r = S.r, c = V.ctx; if (!r) return;
  if (dt === 0) V.clock += 0; // paused: the picture holds
  const beat = A.pulse(), f = S.bf, night = clamp(f - 2.2, 0, 1);
  c.save();
  if (S.shake > 0 && !V.reduced) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  drawBackdrop(S.cam, f, groundY(), beat);
  drawQuay(groundY(), f, beat);
  // the crane's mast stands behind the tower
  const hangBot = sy(S.hang), jibY = hangBot - MAX_H - CRANE.hang - 8;
  const hook = r.hook, hc = hook ? CARGO[hook] : null, hookY = hc ? hangBot - hc.h - 6 : hangBot - 20;
  crane(jibY, groundY(), r.trolley.x, hookY, { fill: windFill(r), dir: r.wind.dir }, beat);
  // the tower, swaying from the top
  const T = Rules.topY(r), sway = Rules.swayAt(r), cs = r.crates, n = cs.length;
  if (sy(0) - PLINTH.h < V.H + 40) plinth(W / 2, sy(PLINTH.h));
  const look = hook ? { lx: r.trolley.x, ly: hangBot - 10 } : r.fall ? { lx: r.fall.x, ly: sy(r.fall.y) } : { lx: cs[n - 1].x, ly: jibY };
  const worried = r.weak.m < CREAK * 1.6 || S.creakT > 0;
  for (let i = 1; i < n; i++) {
    const cr = cs[i], top = sy(cr.y + cr.h);
    if (top > V.H + 10 || top + cr.h < -10) continue;
    const ox = sway * Math.pow(clamp((cr.y + cr.h) / T, 0, 1), 1.5);
    let sq = 1;
    if (S.sq && S.sq.i === i) { const t = S.sq.t / 0.35; sq = 1 - 0.22 * Math.sin(t * Math.PI) * (1 - t); }
    const isTop = i === n - 1;
    crate(cr.k, cr.x + ox, top, { sq, night, face: isTop ? { ...look, mood: S.happy > 0 ? 'happy' : worried ? 'worry' : 'calm', blink: S.blink > 0 } : null, tilt: ox * 0.0025 });
  }
  // the weakest joint: a marker where the weight sits, so you can see the lean
  if (!r.over && r.weak.j > 0 && r.weak.m < 0.45) {
    const J = Rules.joints(cs)[r.weak.j], jc = cs[r.weak.j], jy = sy(jc.y);
    const ox = sway * Math.pow(clamp(jc.y / T, 0, 1), 1.5), hot = r.weak.m < CREAK, a = 0.55 + 0.45 * Math.sin(V.clock * (hot ? 14 : 6));
    c.globalAlpha = a;
    line(J.L + ox, jy, J.R + ox, jy, 3, hot ? '#ff3b30' : '#ffb703');
    poly([[J.com + ox, jy - 2], [J.com + ox - 6, jy - 11], [J.com + ox + 6, jy - 11]], hot ? '#ff3b30' : '#ffb703', 1.5);
    c.globalAlpha = 1;
  }
  // the crate on the hook, or falling
  if (hook) {
    const x = r.trolley.x, tilt = S.swing + Math.sin(V.clock * 3) * 0.015;
    if (r.wind.state !== 'calm') {
      // where a gust would carry it
      const gx = x + r.wind.dir * (r.wind.state === 'blow' ? Math.abs(r.wind.now) : r.wind.v * 0.5) * Rules.fallTime();
      c.setLineDash([3, 5]); line(x, hangBot + 2, gx, sy(T) - 2, 1.5, hexA('#ffffff', 0.7)); c.setLineDash([]);
    }
    crate(hook, x, hangBot - hc.h, { night, tilt, face: { lx: cs[n - 1].x + sway, ly: sy(T), mood: worried ? 'worry' : 'calm', blink: S.blink > 0 } });
  }
  if (r.fall) { const C = CARGO[r.fall.k]; crate(r.fall.k, r.fall.x, sy(r.fall.y) - C.h, { night, sq: 1.06 }); }
  for (const d of S.debris) {
    const C = CARGO[d.k];
    c.save(); c.translate(d.x, sy(d.y) - C.h / 2); c.rotate(d.rot); crate(d.k, 0, -C.h / 2, { night, face: d.face ? { lx: 0, ly: -200, mood: d.face, blink: false } : null }); c.restore();
  }
  FX.drawParts();
  c.restore();
  if (S.flash > 0 && !V.reduced) { c.globalAlpha = S.flash * 1.6; c.fillStyle = S.flashCol; c.fillRect(0, 0, W, V.H); c.globalAlpha = 1; }
  drawHud(r, beat);
}

function miniCrate(k, x, y, s) { const c = V.ctx; c.save(); c.translate(x, y); c.scale(s, s); crate(k, 0, -CARGO[k].h / 2); c.restore(); }
function drawHud(r, beat) {
  const c = V.ctx;
  // a dark board along the top
  c.fillStyle = '#2a0f2c'; c.fillRect(0, 0, W, HUD_H);
  c.fillStyle = '#4a2340'; c.fillRect(0, HUD_H - 4, W, 4);
  label(fmt(r.score), 12, 22, 22, '#ffd166', 'left');
  label(SAVE.best ? `BEST ${fmt(Math.max(SAVE.best, r.score))}` : 'FIRST TOWER', 12, 45, 10, '#fff7e8', 'left', 800);
  // height in crates, in the middle
  const n = Rules.stacked(r);
  label(String(n), 150, 22, 24 + beat * 1.5, '#fff7e8');
  label('CRATES', 150, 45, 9.5, '#c8f7a8', 'center', 800);
  // crates you can still lose
  for (let i = 0; i < 3; i++) {
    const x = 206 + i * 18, alive = i < r.lives;
    roundRect(x - 7, 14, 14, 12, 2); c.fillStyle = alive ? '#e8a25a' : '#4a2340'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = alive ? '#fff7e8' : '#7a4a6a'; c.stroke();
    if (!alive) { line(x - 5, 16, x + 5, 24, 1.8, '#ff6b6b'); line(x + 5, 16, x - 5, 24, 1.8, '#ff6b6b'); }
  }
  label('SPARE', 224, 45, 9, '#fff7e8', 'center', 800);
  // under the board: the next crate and the multiplier
  if (r.queue[0] && !r.over) {
    roundRect(6, HUD_H + 6, 74, 34, 9); c.fillStyle = hexA('#2a0f2c', 0.75); c.fill();
    label('NEXT', 22, HUD_H + 23, 9, '#fff7e8', 'center', 800);
    miniCrate(r.queue[0], 56, HUD_H + 23, 0.34);
  }
  const m = multFor(r.streak);
  if (r.streak > 0 && !r.over) {
    const x = W - 46, y = HUD_H + 26, s = 1 + beat * 0.08;
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? 15 : 21; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    c.closePath(); c.fillStyle = m > 1 ? '#ffd166' : '#fff7e8'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    label(m > 1 ? `x${m}` : `${r.streak}`, 0, 1, 13, m > 1 ? '#e63946' : '#2a9d8f');
    c.restore();
    label('SNUG', x, y + 26, 8.5, '#fff7e8', 'center', 800);
  }
}

// ---------- the title: your towers on the quay ----------
export function drawMenuScene(dt) {
  V.clock += dt;
  const c = V.ctx, g = V.H - 236, beat = A.pulse();
  drawBackdrop(0, 0.9, g, beat);
  drawQuay(g, 0.9, beat);
  const towers = SAVE.recent.slice(-4).map((t) => ({ t, best: false }));
  if (SAVE.bestTower) towers.push({ t: SAVE.bestTower, best: true });
  if (!towers.length) towers.push({ t: { c: [[180, 0], [184, 1], [178, 3], [181, 0], [176, 4], [182, 2]] }, best: false, demo: true });
  const lists = towers.map((o) => unpackTower(o.t));
  const tallest = Math.max(...lists.map((l) => (l.length ? l[l.length - 1].y + l[l.length - 1].h : 60)));
  const room = g - 200, sc = clamp(room / tallest, 0.12, 0.6);
  const slots = towers.length === 1 ? [W / 2] : towers.map((_, i) => 42 + (i * (W - 84)) / (towers.length - 1));
  // the best stands in the middle, a little larger
  const order = towers.map((o, i) => i).sort((a, b) => (towers[a].best ? 1 : 0) - (towers[b].best ? 1 : 0));
  const pos = {}; let si = 0; const mid = Math.floor(slots.length / 2);
  const free = slots.map((x, i) => i).filter((i) => i !== mid);
  order.forEach((i) => { if (towers[i].best || (towers.length === 1)) pos[i] = slots[mid]; else pos[i] = slots[free[si++]]; });
  towers.forEach((o, i) => {
    const s = o.best ? sc : sc * 0.8;
    drawTower(lists[i], pos[i], g, s, { flag: o.best, face: true, blink: S.blink > 0 });
    if (o.best) label(`${o.t.n} crates`, pos[i], g + 16, 11, '#ffd166');
  });
  S.blinkT -= dt; if (S.blinkT < 0) { S.blink = 0.12; S.blinkT = 2.5 + Math.random() * 3; } S.blink = Math.max(0, S.blink - dt);
  void c;
}

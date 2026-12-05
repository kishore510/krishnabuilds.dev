// Runs a climb (climb.js), turns its events into sound, particles, banners
// and hints, and draws the scene and the HUD.
import { V, OUT, ell, label, roundRect, hexA, glow, line, poly, clamp } from './gfx.js';
import { W, STEP, KOALA_FROM_BOTTOM, PX_PER_M, BANDS, CRITTERS, HINTS, LEAP, NUT, MAGPIE, GUST, POSSUM } from './data.js';
import * as R from './climb.js';
import * as A from './audio.js';
import { updateParts, drawParts, burst, sparks, comic, popText, ring, confetti, clearParts, leaves, windStreak } from './fx.js';
import { makeRig, rigUpdate, rigKick, drawKoala, drawBranch, drawHollow, drawNutTwig, drawNut, drawWarn, drawMagpie, drawLeaf, drawBlossom, drawCritter } from './art.js';
import { drawSky, drawTrunk, drawWeather, resetWeather, palAt, TX0, TX1 } from './scenery.js';
import { SAVE, persist } from './save.js';

export const S = {
  run: null, rig: makeRig(), kx: 92, shake: 0, flash: 0, flashCol: '#ffffff', banner: null, slow: 0, t: 0,
  swoops: [], ended: false, endT: 0, best0: 0, passedBest: false, springFlash: 0, menuH: 0,
  onEnd: null, onHint: null, onToast: null,
};
export const laneX = (side) => (side === 0 ? TX0 - 22 : TX1 + 22);
const KY = () => V.H - KOALA_FROM_BOTTOM;
const sy = (at) => KY() - (at - S.run.h);

export function musicLevel() {
  const r = S.run; if (!r) return 0;
  if (r.mult >= 3) return 3;
  if (r.mult >= 2) return 2;
  return r.band >= 1 || r.streak >= 2 ? 1 : 0;
}
export function startRun(opts) {
  clearParts(); resetWeather(V.H);
  const seed = (opts.seed || (Date.now() & 0xffffff)) >>> 0;
  S.run = R.newRun({ H: V.H, seed, diff: opts.diff, upgrades: SAVE.up, met: SAVE.met });
  S.rig = makeRig(); S.kx = laneX(0); S.rig.prevX = S.kx;
  S.shake = 0; S.flash = 0; S.banner = null; S.slow = 0; S.ended = false; S.endT = 0; S.swoops = []; S.springFlash = 0;
  S.best0 = SAVE.best[S.run.diff] || 0; S.passedBest = false;
  A.initAudio(); A.startSong('gully', 'game', musicLevel);
  banner(BANDS[0].name, 'Climb!', 1.8);
  showHint('start');
}

// ---------- the frame ----------
export function update(dt) {
  const r = S.run; if (!r) return;
  S.t += dt;
  if (S.slow > 0) S.slow -= dt;
  const scale = S.slow > 0 ? 0.35 : 1;
  if (!r.over) {
    S.acc = Math.min(0.1, (S.acc || 0) + dt * scale);
    while (S.acc >= STEP && !r.over) { R.step(r); S.acc -= STEP; }
  }
  handleEvents();
  // the koala scurries round the trunk to its side
  const tx = laneX(r.side);
  S.kx += (tx - S.kx) * Math.min(1, dt * 24);
  rigUpdate(S.rig, dt, { x: S.kx, speed: r.over ? 0 : r.v });
  updateParts(dt * scale);
  S.shake = Math.max(0, S.shake - dt * 30);
  S.flash = Math.max(0, S.flash - dt * 2.5);
  S.springFlash = Math.max(0, S.springFlash - dt);
  if (S.banner) { S.banner.t += dt; if (S.banner.t > S.banner.dur) S.banner = null; }
  for (const s of S.swoops) s.t += dt;
  S.swoops = S.swoops.filter((s) => s.t < 0.9);
  // hints the first time something comes into view
  if (!r.over) for (const o of r.objs) {
    if (o.done || SAVE.hintsSeen[o.kind] || o.kind === 'gust' || o.kind === 'magpie') continue;
    const y = sy(o.at); if (y > 70 && y < KY() - 60) showHint(o.kind);
  }
  if (S.ended) { S.endT += dt; if (S.endT > 1.6 && S.onEnd) { const f = S.onEnd; S.onEnd = null; f(summary()); } }
}

function shake(n) { if (!V.reduced) S.shake = Math.max(S.shake, n); }
function flash(a, col) { if (!V.reduced) { S.flash = Math.max(S.flash, a); S.flashCol = col || '#ffffff'; } }
function banner(big, small, dur, col) { S.banner = { big, small, t: 0, dur: dur || 2, col: col || '#ffd166' }; }
function showHint(id) {
  if (SAVE.hintsSeen[id] || !HINTS[id]) return;
  SAVE.hintsSeen[id] = true; persist();
  if (S.onHint) S.onHint(HINTS[id]);
  if (id !== 'start' && id !== 'streak' && id !== 'leap' && id !== 'leaf') S.slow = 1.3;
}

function handleEvents() {
  const r = S.run, evs = r.events, ky = KY(), kx = S.kx;
  const P = palAt(r.h / PX_PER_M);
  for (const e of evs) {
    switch (e.type) {
      case 'switch': A.sfx.swap(e.side); rigKick(S.rig, 'swap'); sparks(laneX(1 - e.side), ky, '#b4855c', 3); break;
      case 'leap': A.sfx.leap(); leaves(kx, ky + 20, P.leaf, 6, false); ring(kx, ky + 10, '#ffffff'); break;
      case 'land': A.sfx.land(); rigKick(S.rig, 'land'); break;
      case 'noSpring': A.sfx.no(); S.springFlash = 0.5; break;
      case 'leaf':
        A.sfx.leaf(e.mult); rigKick(S.rig, 'munch'); leaves(kx, ky - 20, P.leaf, 5, true);
        popText(kx, ky - 50, '+' + e.mult, e.mult > 1 ? '#ffd166' : '#c8ff8a', e.mult > 1 ? 16 : 13);
        if (e.up) { A.sfx.mult(e.mult); showHint('streak'); popText(W / 2, ky - 110, 'MUNCH x' + e.mult + '!', '#ffd166', 22); }
        break;
      case 'streakEnd': A.sfx.streakEnd(); break;
      case 'spring': A.sfx.spring(); popText(kx, ky - 70, 'SPRING!', '#7ae582', 18); ring(kx, ky - 10, '#7ae582'); showHint('leap'); break;
      case 'bonus': popText(kx, ky - 70, '+' + e.n, '#ffd166', 15); break;
      case 'blossom': A.sfx.blossom(); burst(kx, ky - 20, '#ff5c8a', 14); break;
      case 'near': A.sfx.whoosh(true); comic(kx, ky - 60, 'near', '#3a86ff'); break;
      case 'pass': A.sfx.whoosh(false); break;
      case 'sneak': A.sfx.sneak(); comic(kx, ky - 60, 'sneak', '#7a5cff'); break;
      case 'hop': A.sfx.hop(); comic(kx, ky - 70, 'hop', '#2fae5a'); break;
      case 'slip':
        A.sfx.slip(e.cause); rigKick(S.rig, 'slip'); shake(10); flash(0.5, '#ff4d4d');
        comic(kx, ky - 60, 'bonk', '#ff4d4d'); leaves(kx, ky, P.leaf, 8, true);
        if (e.o) e.o.angry = 1.2;
        if (e.cause === 'magpie') S.swoops.push({ side: e.o.target, t: 0 });
        break;
      case 'fall':
        A.sfx.fall(); A.fadeSong(1.5); S.ended = true; S.endT = 0;
        break;
      case 'nutShake': A.sfx.nutShake(); break;
      case 'nutFall': A.sfx.nutFall(); break;
      case 'nutMiss': A.sfx.nutThunk(); sparks(laneX(e.o.side), ky, '#8a5a2b', 5); break;
      case 'magpieWarn': A.sfx.magpieWarn(); showHint('magpie'); break;
      case 'magpieMiss': A.sfx.swoop(); S.swoops.push({ side: e.o.target, t: 0 }); if (e.hop) { comic(kx, ky - 70, 'hop', '#2fae5a'); A.sfx.hop(); } break;
      case 'gustWarn': A.sfx.gustWarn(); showHint('gust'); break;
      case 'gust': A.sfx.gust(e.pushed); windStreak(W, V.H, e.o.from); if (e.pushed) shake(4); if (e.held) comic(kx, ky - 70, 'hop', '#2fae5a'); break;
      case 'critter': {
        const c = CRITTERS.find((x) => x.id === e.o.cid);
        A.sfx.critter(); rigKick(S.rig, 'cheer'); confetti(W); ring(kx, ky - 10, '#ffd166', true);
        banner(e.first ? 'New friend!' : 'Hello again!', c.name, 2.2, '#7ae582');
        if (e.first && S.onToast) S.onToast(`📖 ${c.name} is in your Field Guide`);
        break;
      }
      case 'critterMiss': { const c = CRITTERS.find((x) => x.id === e.o.cid); if (S.onToast) S.onToast(`A ${c.name} waved from the other side!`); break; }
      case 'band': {
        const b = BANDS[e.band];
        A.sfx.band(); A.switchSong(b.song); rigKick(S.rig, 'cheer'); flash(0.4, '#ffffff');
        banner(b.name, b.blurb, 3, '#ffd166');
        break;
      }
      case 'mile':
        A.sfx.mile(); popText(W / 2, ky - 140, e.m + ' m!', '#fff7e8', 20);
        break;
    }
  }
  evs.length = 0;
  // passing your best
  const m = R.metres(r);
  if (!S.passedBest && S.best0 >= 20 && m > S.best0) { S.passedBest = true; A.sfx.best(); banner('New best!', 'Higher than ever', 2, '#ff8fab'); confetti(W); }
}

export function summary() {
  const r = S.run, m = R.metres(r);
  const best = Math.max(S.best0, m);
  return {
    m, best, isBest: m > S.best0 && m > 0, diff: r.diff, bank: r.bank, band: r.band,
    met: r.metNow.slice(), newMet: r.metNow.filter((id) => !SAVE.met[id]), stats: r.stats,
  };
}

// ---------- drawing ----------
export function drawScene(dt) {
  const r = S.run, c = V.ctx, H = V.H, ky = KY(), t = S.t, pulse = A.pulse();
  c.save();
  if (S.shake > 0) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  const P = drawSky(r.h, H, t, dt, pulse);
  drawTrunk(r.h, H, ky, S.best0, t);
  drawObjects(r, P, t, pulse);
  // the koala, flickering while it recovers from a slip
  const air = r.air > 0 ? 1 - r.air / LEAP.t : 0;
  const alpha = r.invuln > 0 && !r.over ? (Math.sin(t * 28) > 0 ? 0.45 : 1) : 1;
  const fallY = S.ended ? Math.min(400, S.endT * S.endT * 500) : 0;
  drawKoala(S.rig, S.kx, ky + fallY, S.kx < W / 2 ? 0 : 1, { fur: SAVE.fur, hat: SAVE.hat, air, alpha });
  drawSwoops(r, ky, t);
  const bolt = drawWeather(r.h, H, t, dt, r.v);
  if (bolt) A.sfx.thunder();
  drawParts();
  c.restore();
  if (S.flash > 0) { c.fillStyle = hexA(S.flashCol, S.flash * 0.35); c.fillRect(0, 0, W, H); }
  drawHud(r, P, t);
  if (S.banner) drawBanner();
}

function drawObjects(r, P, t, pulse) {
  const H = V.H, ky = KY();
  // branches and hollows first (they belong to the trunk), then the rest
  for (const o of r.objs) {
    if (o.kind !== 'branch' && o.kind !== 'hollow') continue;
    const y = sy(o.at); if (y < -60 || y > H + 60) continue;
    const x0 = o.side === 0 ? TX0 : TX1;
    if (o.kind === 'branch') drawBranch(x0, y, o.side, { leafy: o.leafy, leaf: P.leaf, bark: P.patch, t, sway: Math.sin(t * 2 + o.id) + pulse * 0.6 });
    else {
      const k = ((r.t + o.phase) % POSSUM.cyc);
      const out = k >= POSSUM.inT ? clamp((k - POSSUM.inT) / 0.12, 0, 1) * clamp((POSSUM.cyc - k) / 0.12, 0, 1) : 0;
      const peek = k < POSSUM.inT && k > POSSUM.inT - POSSUM.peek ? (k - (POSSUM.inT - POSSUM.peek)) / POSSUM.peek : 0;
      if (o.angry) o.angry = Math.max(0, o.angry - 1 / 60);
      drawHollow(x0, y, o.side, out, peek, out > 0.5 || o.angry > 0);
    }
  }
  for (const o of r.objs) {
    const y = sy(o.at); if (y < -80 || y > H + 60) continue;
    const x = laneX(o.side);
    if (o.kind === 'leaf' && !o.done) drawLeaf(x, y - 10, t, '#86cf6f');
    else if (o.kind === 'blossom' && !o.done) drawBlossom(x, y - 10, t);
    else if (o.kind === 'critter' && !o.done) { glow(x, y - 12, 34, '#fff3b0', 0.4 + pulse * 0.2); drawCritter(o.cid, x, y - 14, o.side === 0 ? 1 : -1, t); sparkle(x, y - 14, t); }
    else if (o.kind === 'nut') {
      if (o.state === 'hang') drawNutTwig(x, y - 20, 0, t, o.side ? TX1 : TX0);
      else if (o.state === 'shake') { drawNutTwig(x, y - 20, 1, t, o.side ? TX1 : TX0); drawWarn(x + (o.side ? -34 : 34), y - 26, o.st / NUT.shake, '#ff4d4d'); }
      else if (!o.done) { drawNut(x, y - 24, t * 9, 1.3); drawWarn(x, Math.max(22, y - 60), 1, '#ff4d4d'); }
      else if (y < H + 40) drawNut(x + (o.side ? 30 : -30) + (sy(o.at) - ky) * 0.2, y + 10, t * 4, 1.1);
    } else if (o.kind === 'magpie' && o.state === 'warn' && !o.done) {
      const k = o.wt / MAGPIE.warn, ex = o.target === 0 ? 24 : W - 24;
      drawMagpie(o.target === 0 ? -10 + Math.min(1, k * 3) * 38 : W + 10 - Math.min(1, k * 3) * 38, ky - 64, o.target === 0 ? 1 : -1, t * 3, 1.1);
      drawWarn(ex, ky - 12, k, '#ff4d4d');
      // the lane it will sweep
      V.ctx.setLineDash([6, 6]); line(o.target === 0 ? 0 : W, ky - 10, o.target === 0 ? TX0 : TX1, ky - 10, 2.5, hexA('#ff4d4d', 0.5 + 0.4 * Math.sin(t * 20))); V.ctx.setLineDash([]);
    } else if (o.kind === 'gust' && o.state === 'warn' && !o.done) {
      const k = o.wt / GUST.warn, from = o.from, ex = from === 0 ? 26 : W - 26;
      for (let i = 0; i < 3; i++) { const yy = ky - 60 + i * 30, xx = ex + (from === 0 ? 1 : -1) * ((t * 120 + i * 20) % 30); poly(from === 0 ? [[xx, yy - 8], [xx + 12, yy], [xx, yy + 8]] : [[xx, yy - 8], [xx - 12, yy], [xx, yy + 8]], '#e8f4ff', 2); }
      drawWarn(ex, ky - 100, k, '#3a86ff');
      label('WIND', ex, ky - 128, 11, '#e8f4ff');
    }
  }
}
function sparkle(x, y, t) { for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1; ell(x + Math.cos(a) * 22, y + Math.sin(a) * 16, 1.8, 1.8, '#fff3b0'); } }
function drawSwoops(r, ky, t) {
  for (const s of S.swoops) {
    const k = s.t / 0.9, dir = s.side === 0 ? 1 : -1;
    const x = s.side === 0 ? -30 + k * 220 : W + 30 - k * 220, y = ky - 10 - Math.sin(k * Math.PI) * 30 - k * 120;
    drawMagpie(x, y, dir, t * 6, 1.1);
  }
}

// ---------- HUD ----------
function drawHud(r, P, t) {
  const c = V.ctx, H = V.H, m = R.metres(r);
  // top strip
  c.fillStyle = OUT; c.fillRect(0, 0, W, 44);
  label(m + ' m', 12, 21, 22, '#fff7e8', 'left');
  const bandName = BANDS[r.band].name;
  c.font = '800 10px system-ui, sans-serif'; c.textAlign = 'left'; c.fillStyle = hexA('#fff7e8', 0.7); c.fillText(bandName.toUpperCase(), 13, 38);
  // paws
  for (let i = 0; i < r.maxLives; i++) pawIcon(118 + i * 24, 22, i < r.lives);
  // bottom strip: springs, the leaf meter, leaves and the munch streak
  const by = H - 52;
  c.fillStyle = OUT; c.fillRect(0, by, W, 52);
  c.fillStyle = hexA('#ffffff', 0.06); c.fillRect(0, by, W, 3);
  // leaves banked this climb
  drawLeaf(22, by + 26, 0, P.leaf);
  label(String(r.bank), 38, by + 26, 18, '#c8ff8a', 'left');
  // springs, centre
  for (let i = 0; i < LEAP.maxSprings; i++) springIcon(W / 2 - 34 + i * 34, by + 22, i < r.springs, S.springFlash > 0 && Math.sin(t * 40) > 0);
  // meter toward the next spring
  const mw = 92, mx = W / 2 - mw / 2, my = by + 41;
  roundRect(mx, my, mw, 6, 3); c.fillStyle = '#4a2a4c'; c.fill();
  if (r.meter > 0) { roundRect(mx, my, (mw * r.meter) / r.need, 6, 3); c.fillStyle = '#7ae582'; c.fill(); }
  // streak
  if (r.mult > 1 || r.streak >= 2) {
    const s = 1 + (r.mult > 1 ? Math.sin(t * 10) * 0.05 : 0);
    c.save(); c.translate(W - 46, by + 26); c.scale(s, s);
    roundRect(-36, -15, 72, 30, 10); c.fillStyle = r.mult >= 3 ? '#ff8fab' : r.mult >= 2 ? '#ffd166' : '#fff7e8'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff7e8'; c.stroke();
    label(r.mult > 1 ? 'x' + r.mult : r.streak + ' in a row', 0, 0, r.mult > 1 ? 16 : 11, '#fff7e8', 'center');
    // time left on the streak
    c.fillStyle = OUT; c.fillRect(-30, 9, 60 * clamp(r.streakT / 2.4, 0, 1), 3);
    c.restore();
  }
}
function pawIcon(x, y, on) {
  const col = on ? '#ffb3c1' : '#5a3a5c';
  ell(x, y + 3, 7, 6, col, 2.5);
  for (const [dx, dy] of [[-6, -5], [-2, -8], [2, -8], [6, -5]]) ell(x + dx, y + dy, 2.4, 2.6, col, 1.8);
}
function springIcon(x, y, on, flashOn) {
  const c = V.ctx, col = on ? '#7ae582' : flashOn ? '#ff4d4d' : '#4a2a4c';
  ell(x, y, 14, 14, on ? '#1f5130' : '#331a35', 2.5);
  c.beginPath();
  for (let i = 0; i <= 24; i++) { const k = i / 24, yy = y + 8 - k * 16, xx = x + Math.sin(k * Math.PI * 6) * 6; i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); }
  c.lineWidth = 3; c.strokeStyle = col; c.lineCap = 'round'; c.stroke();
}
function drawBanner() {
  const b = S.banner, c = V.ctx, k = b.t < 0.25 ? b.t / 0.25 : b.t > b.dur - 0.3 ? (b.dur - b.t) / 0.3 : 1;
  c.save(); c.globalAlpha = clamp(k, 0, 1);
  const y = 84, s = 0.8 + 0.2 * clamp(k, 0, 1);
  c.translate(W / 2, y); c.scale(s, s); c.rotate(-0.03);
  label(b.big, 0, 0, 30, b.col);
  if (b.small) {
    c.font = '800 12px system-ui, sans-serif';
    const lines = wrap(b.small, 280), w = Math.min(310, Math.max(...lines.map((l) => c.measureText(l).width)) + 22), h = 10 + lines.length * 16;
    roundRect(-w / 2, 22, w, h, 8); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = OUT; c.textAlign = 'center'; c.textBaseline = 'middle'; lines.forEach((l, i) => c.fillText(l, 0, 35 + i * 16));
  }
  c.restore();
}
function wrap(text, max) { const c = V.ctx, out = []; let cur = ''; for (const word of text.split(' ')) { const t = cur ? cur + ' ' + word : word; if (c.measureText(t).width > max && cur) { out.push(cur); cur = word; } else cur = t; } if (cur) out.push(cur); return out; }

// ---------- menu backdrop: the tree, slowly climbed ----------
const menuRig = makeRig();
export function drawMenuScene(dt) {
  const c = V.ctx, H = V.H, ky = H - KOALA_FROM_BOTTOM;
  S.t += dt; S.menuH += dt * 30;
  const pulse = A.pulse();
  drawSky(S.menuH, H, S.t, dt, pulse);
  drawTrunk(S.menuH, H, ky, 0, S.t);
  rigUpdate(menuRig, dt, { x: TX0 - 22, speed: 40 });
  drawKoala(menuRig, TX0 - 22, ky, 0, { fur: SAVE.fur, hat: SAVE.hat });
  drawWeather(S.menuH, H, S.t, dt, 30);
}

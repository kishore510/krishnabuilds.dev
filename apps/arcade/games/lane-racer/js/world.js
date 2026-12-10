// Runs a trip: steps the rules, turns their events into sound, particles,
// comic words, hints and banners, and draws the road, the traffic, your car
// and the HUD. Also draws the title's attract mode (a car cruising alone).
import { V, OUT, ell, label, roundRect, hexA, clamp, line, poly, glow, mix } from './gfx.js';
import { W, STEP, CAR_FROM_BOTTOM, FUEL, HINTS, REGIONS, townById, KMH, PX_PER_M, DRAFT, SLICK } from './data.js';
import * as R from './trip.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { SAVE, persist } from './save.js';
import { tileFor, TILE, drawProps, drawNight, roadEdges } from './scenery.js';
import { drawCar, drawSlow, drawWorks, drawSlick, drawBump, drawCan, drawGate, TINTS } from './art.js';

export const S = {
  trip: null, acc: 0, shake: 0, flash: 0, t: 0, pulse: 0, banner: 0, bannerText: null,
  car: { roll: 0, steer: 0, squash: 0, yaw: 0, px: 0 }, brakeWas: false, lowWarned: false, arriveT: -1, endT: -1,
  onLegEnd: null, onTripEnd: null, newTowns: [], menu: null, pedal: false, keyBrake: false,
};
const $ = (id) => document.getElementById(id);
export const PEDAL_H = 92;
const carY = () => V.H - CAR_FROM_BOTTOM;
const sy = (d) => carY() - d;

export function startTrip(car, seed) {
  FX.clearParts();
  S.trip = R.newTrip({ car, seed: seed || ((Date.now() & 0xffffff) | 1) });
  S.newTowns = []; S.endT = -1; S.arriveT = -1;
  return S.trip;
}
export function startLeg(roadId) {
  const trip = S.trip;
  R.startLeg(trip, roadId);
  Object.assign(S, { acc: 0, shake: 0, flash: 0, banner: 2.6, lowWarned: false, arriveT: -1, brakeWas: false, pedal: false, keyBrake: false });
  S.car.px = trip.leg.x;
  const leg = trip.leg;
  S.bannerText = [leg.reg.name.toUpperCase(), 'to ' + townById[leg.road.to].name];
  A.initAudio(); A.startSong(leg.reg.song, 'game', musicLevel); A.engineOn();
  if (trip.route.length === 0) { hint('steer', 600); showTapHint(true); }
  if (leg.reg.night) hint('night', 2800);
  for (const e of trip.events) handle(e); trip.events.length = 0;
}
function musicLevel() {
  const leg = S.trip && S.trip.leg; if (!leg || leg.done) return 0;
  const f = leg.speed / leg.vMax;
  return leg.boost > 0 || R.styleMult(leg.chain) >= 2 ? 3 : f > 0.85 ? 2 : f > 0.6 ? 1 : 0;
}

// ---------- hints and toasts ----------
let hintTimer = 0, toastTimer = 0;
export function hint(key, delay = 0) {
  if (SAVE.hintsSeen[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  setTimeout(() => { const el = $('hint'); el.textContent = HINTS[key]; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 4200); }, delay);
}
export function toast(text) { const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1800); }
let tapHintT = 0;
function showTapHint(on) { const el = $('tapHint'); if (!el) return; el.style.display = on ? 'flex' : 'none'; el.classList.remove('gone'); tapHintT = on ? 6 : 0; }

// ---------- events ----------
function handle(e) {
  const trip = S.trip, leg = trip.leg;
  switch (e.type) {
    case 'steer': A.sfx.steer(); S.car.steer = e.dir * 0.5; if (tapHintT > 0) { tapHintT = Math.min(tapHintT, 0.6); } break;
    case 'see':
      if (e.k === 'slick') hint('slick', 0);
      else if (e.k === 'can') hint('fuel', 0);
      else if (e.k === 'merge') hint('merge', 0);
      else if (e.k === 'works') hint('works', 0);
      else if (e.k === 'bump') hint('bump', 300);
      break;
    case 'blink': A.sfx.blink(); break;
    case 'can': A.sfx.can(); FX.popText(e.x, sy(e.d) - 30, '+FUEL', '#ffd166', 15); FX.burst(e.x, sy(e.d), '#ffd166', 14, 0.9); FX.ring(e.x, sy(e.d), '#ffd166'); break;
    case 'bump':
      A.sfx.bump(e.shrug); S.car.squash = 1;
      if (!e.shrug) { S.shake = Math.max(S.shake, 4); FX.popText(S.car.px, carY() - 44, e.skin === 'weed' ? 'TUMBLEWEED!' : 'BUMP!', '#ffffff', 12); }
      FX.burst(e.x, sy(e.d), e.skin === 'weed' ? '#c9a26b' : '#7a6f66', 10, 0.7);
      break;
    case 'skid':
      A.sfx.skid(); S.shake = Math.max(S.shake, 3); FX.comic(clamp(S.car.px, 80, W - 80), carY() - 70, e.skin === 'ice' ? 'BLACK ICE!' : e.skin === 'puddle' ? 'SPLOOSH!' : 'SKID!', '#4cc9f0', true);
      if (e.skin === 'puddle') { A.sfx.splash(); FX.splash(e.x, sy(e.d), '#bde0fe', 20); }
      hint('skid', 500); break;
    case 'slickSafe': A.sfx.slickSafe(); FX.popText(e.x, sy(e.d) - 30, 'Nice brake!', '#7ae582', 13); if (e.skin === 'puddle') FX.splash(e.x, sy(e.d), '#bde0fe', 8); break;
    case 'crash': {
      A.sfx.crash(); S.shake = 9; S.flash = 0.25; S.car.squash = 1.4;
      const x = e.x, y = sy(e.d) + 10;
      FX.comic(clamp(x, 80, W - 80), y - 50, ['CRUNCH!', 'BONK!', 'KER-RUNCH!', 'OOF!'][trip.stats.crashes % 4], '#ff4d6d', true);
      FX.sparks(x, y, '#ffd166', 16); FX.shards(x, y, trip.car.body, 8); FX.ring(x, y, '#ffffff', true);
      toast(e.dents > 0 ? `Dented! ${e.dents} ${e.dents === 1 ? 'dent' : 'dents'} left` : 'Wrecked!');
      break;
    }
    case 'near': {
      A.sfx.near(e.chain); FX.popText(e.x, carY() - 40, `+${e.pts}`, e.mult > 1 ? '#ff8fab' : '#ffffff', 14);
      if (e.chain >= 2) FX.comic(clamp(S.car.px, 80, W - 80), carY() - 92, e.chain >= 5 ? 'WHOA!' : 'CLOSE!', '#ff4d6d', false);
      FX.ring(S.car.px, carY(), '#ffffff');
      const prevMult = R.styleMult(e.chain - 1);
      if (e.mult > prevMult) { A.sfx.chainUp(e.mult); toast(`Style x${e.mult}!`); }
      hint('near', 400); break;
    }
    case 'draftFull': A.sfx.draftFull(); hint('sling', 0); break;
    case 'sling': {
      A.sfx.sling(); S.shake = Math.max(S.shake, 3);
      FX.comic(clamp(e.x, 90, W - 90), carY() - 80, 'SLINGSHOT!', '#2ec4b6', true); FX.popText(e.x, carY() - 40, `+${e.pts}`, '#7df9ff', 16);
      for (let i = 0; i < 10; i++) FX.streak(e.x + (Math.random() - 0.5) * 40, carY() + 20 + Math.random() * 60, 30 + Math.random() * 40, '#ffffff');
      const prevMult = R.styleMult(e.chain - 1);
      if (e.mult > prevMult) { A.sfx.chainUp(e.mult); toast(`Style x${e.mult}!`); }
      break;
    }
    case 'chainEnd': if (e.broke && e.chain >= 2) { A.sfx.chainEnd(); FX.popText(S.car.px, carY() - 60, 'Style lost', '#ff8fab', 11); } break;
    case 'dry': A.sfx.dry(); A.engineOff(); toast('Out of fuel! Coasting...'); break;
    case 'arrive': {
      A.sfx.arrive(); A.engineOff(); A.fadeSong(1.6); FX.confetti(W);
      S.arriveT = 1.9;
      const t = e.town;
      SAVE.roads[e.road] = (SAVE.roads[e.road] || 0) + 1;
      if (!SAVE.towns[t]) S.newTowns.push(t);
      SAVE.towns[t] = (SAVE.towns[t] || 0) + 1;
      persist();
      break;
    }
    case 'over': if (!e.won) { S.endT = 1.6; A.engineOff(); A.fadeSong(1.4); A.sfx.lose(); } break;
    default: break;
  }
}

// ---------- update ----------
export function update(dt) {
  S.t += dt; S.pulse = V.reduced ? 0 : A.pulse();
  S.shake = Math.max(0, S.shake - dt * 22); S.flash = Math.max(0, S.flash - dt); S.banner = Math.max(0, S.banner - dt);
  if (tapHintT > 0) { tapHintT -= dt; if (tapHintT <= 0) { const el = $('tapHint'); if (el) el.classList.add('gone'); setTimeout(() => showTapHint(false), 500); } }
  const trip = S.trip, leg = trip && trip.leg;
  if (!leg) return;
  R.setBrake(trip, S.pedal || S.keyBrake);
  S.acc += dt;
  while (S.acc >= STEP) {
    S.acc -= STEP;
    if (trip.over && !leg.done) break;
    R.step(trip);
    for (const e of trip.events) handle(e);
    trip.events.length = 0;
  }
  // the car's rig: lean into lane changes, front wheels turn, settle after bumps
  const vx = (leg.x - S.car.px) / Math.max(dt, 1e-3); S.car.px = leg.x;
  const lean = clamp(vx / 560, -1, 1);
  S.car.roll += (lean - S.car.roll) * Math.min(1, dt * 14);
  S.car.steer += (lean * 0.45 - S.car.steer) * Math.min(1, dt * 10);
  S.car.yaw = lean * 0.12 + (leg.skid > 0 ? Math.sin(S.t * 26) * 0.22 * (leg.skid / SLICK.skid) : 0);
  S.car.squash = Math.max(0, S.car.squash - dt * 5);
  // brake squeal and tyre marks
  if (leg.brake !== S.brakeWas) { S.brakeWas = leg.brake; if (leg.brake && !leg.done) A.sfx.brakeOn(); else A.sfx.brakeOff(); }
  if ((leg.brake && leg.speed > leg.vMin + 10) || leg.skid > 0) for (const sx of [-10, 10]) FX.mark(leg.x + sx, carY() + 20, '#1b1720', 5, 6);
  // exhaust and damage smoke
  const lost = trip.maxDents - trip.dents;
  if (!leg.done && Math.random() < dt * (8 + leg.speed / 30)) FX.puff(leg.x + (Math.random() < 0.5 ? -7 : 7), carY() + 30, '#d9d9d9', 2.5, 40);
  if (lost >= 1 && Math.random() < dt * lost * 9) FX.puff(leg.x + (Math.random() - 0.5) * 10, carY() - 18, lost >= 2 ? '#4a4a55' : '#9a9aa6', 4, 90);
  if (leg.boost > 0 && Math.random() < dt * 30) FX.streak(Math.random() * W, Math.random() * V.H, 40 + Math.random() * 50, '#ffffff');
  // weather
  const reg = leg.reg.song;
  if (reg === 'pines' && Math.random() < dt * 30) FX.snow(W);
  if (reg === 'neon' && Math.random() < dt * 36) FX.rain(W);
  if (reg === 'cliff' && Math.random() < dt * 8) FX.rain(W);
  if (reg === 'orchard' && Math.random() < dt * 2.5) FX.petal(W, Math.random() < 0.5 ? '#ffc8dd' : '#ffffff');
  if (reg === 'salt' && Math.random() < dt * 4) FX.dust(W, V.H);
  // engine, music filter
  A.engineSet(leg.speed / leg.vMax, leg.boost > 0); A.openFilter(leg.speed / leg.vMax);
  if (!S.lowWarned && trip.fuel < FUEL.low && !leg.done) { S.lowWarned = true; A.sfx.lowFuel(); hint('fuelLow', 0); if (SAVE.hintsSeen.fuelLow) toast('Fuel low!'); }
  if (leg.drafting && leg.draft > 0.3) hint('draft', 0);
  FX.updateParts(dt, leg.done ? leg.speed : leg.speed, V.H);
  // after a leg: roll into town, then the town card
  if (S.arriveT > 0) { S.arriveT -= dt; if (S.arriveT <= 0) { if (trip.won) S.onTripEnd && S.onTripEnd(trip); else S.onLegEnd && S.onLegEnd(trip); } }
  if (S.endT > 0) { S.endT -= dt; if (S.endT <= 0 && S.onTripEnd) S.onTripEnd(trip); }
}

// ---------- drawing ----------
function res() { return Math.min(2, V.res || 1); }
function drawRoad(leg) {
  const c = V.ctx, tile = tileFor(leg.road.region, res()), off = leg.dist % TILE;
  c.drawImage(tile, 0, off - TILE, W, TILE); c.drawImage(tile, 0, off, W, TILE);
  drawProps(leg.road.region, leg.dist, V.H, S.t, S.pulse, leg.reg.night);
}
function lampsFor(leg) {
  const e = roadEdges(leg.n), out = [], gap = 150, off = leg.dist, first = Math.floor((-off - 60) / gap);
  for (let k = first; k * gap + off < V.H + 80; k++) for (const s of [-1, 1]) out.push({ x: s < 0 ? e.left - 10 : e.right + 10, y: k * gap + off, r: 70, a: 0.7 });
  return out;
}
function itemPos(it) { return { x: it.x, y: sy(it.d) }; }
function drawItems(leg, pass) {
  const blinkOn = Math.floor(S.t * 3.4) % 2 === 0;
  // flat things first, then vehicles, so cars drive over the slicks
  for (const it of leg.items) {
    const { x, y } = itemPos(it);
    if (y < -120 || y > V.H + 120) continue;
    if (pass === 0) {
      if (it.k === 'slick') drawSlick(x, y, it.skin, it.half, S.t, S.pulse);
      else if (it.k === 'bump' && !(it.hit && it.skin === 'weed')) drawBump(x, y, it.skin, S.t);
    } else {
      if (it.k === 'can') drawCan(x, y, S.t, S.pulse);
      else if (it.k === 'works') drawWorks(x, y, leg.laneW, S.t, S.pulse);
      else if (it.k === 'car') {
        const dir = it.blink > 0 ? Math.sign(R.laneX(leg, it.to) - it.x) || (it.to > it.lane ? 1 : -1) : 0;
        drawCar(x, y, { shape: 'sedan', body: TINTS[it.tint % TINTS.length], trim: '#ffffff', brake: it.queued || (it.v < leg.speed - 5 && it.d < 140 && it.d > 0), blink: dir, blinkOn, hazards: it.queued, yaw: it.spin ? Math.sin(S.t * 18) * 0.25 : (it.blink > 0 ? 0 : clamp((R.laneX(leg, it.lane) - it.x) / 400, -0.15, 0.15)), night: leg.reg.night });
      } else if (it.k === 'slow') drawSlow(x, y, it.skin, { brake: it.queued, hazards: it.queued, blinkOn, night: leg.reg.night, yaw: it.spin ? Math.sin(S.t * 14) * 0.15 : 0 });
    }
  }
}
// the lights that show through the night: tail lights, lamps on the works, cans and slick rings
function drawLights(leg) {
  for (const it of leg.items) {
    const { x, y } = itemPos(it);
    if (y < -60 || y > V.H + 60) continue;
    if (it.k === 'car' || it.k === 'slow') { const half = it.half; glow(x - 9, y + half - 2, 14, '#ff3b3b', 0.7); glow(x + 9, y + half - 2, 14, '#ff3b3b', 0.7); }
    else if (it.k === 'works') glow(x, y - 10, 26, '#ffb703', 0.7);
    else if (it.k === 'can') glow(x, y, 26, '#ffd166', 0.5);
    else if (it.k === 'slick') { const c = V.ctx; c.save(); c.setLineDash([6, 5]); c.lineWidth = 2.2; c.strokeStyle = hexA('#ffb703', 0.85); c.beginPath(); c.ellipse(x, y, 34, it.half + 6, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
  }
}
function drawPlayer(trip, leg) {
  const car = trip.car, x = S.car.px, y = carY();
  const blink = leg.invuln > 0 && Math.floor(S.t * 12) % 2 === 0;
  // the slipstream: wind lines around the car, and the meter
  if (leg.drafting || leg.draft > 0) {
    const c = V.ctx, f = leg.draft;
    if (leg.drafting && !V.reduced) for (let i = 0; i < 4; i++) { const ox = (i < 2 ? -1 : 1) * (20 + (i % 2) * 6), ph = (S.t * 3 + i * 0.25) % 1; c.globalAlpha = 0.6 * (1 - ph); line(x + ox, y - 30 + ph * 70, x + ox, y - 10 + ph * 70, 2, '#ffffff'); }
    c.globalAlpha = 1;
    c.lineWidth = 5; c.strokeStyle = hexA('#000000', 0.35); c.beginPath(); c.arc(x, y, 40, Math.PI * 0.62, Math.PI * 0.38, true); c.stroke();
    c.strokeStyle = f >= 1 ? (Math.floor(S.t * 8) % 2 ? '#7df9ff' : '#ffffff') : '#7df9ff'; c.beginPath(); c.arc(x, y, 40, Math.PI * 0.62, Math.PI * 0.62 - (Math.PI * 1.76) * f, true); c.stroke();
    if (f >= 1) { label('◀ PULL OUT ▶', x, y + 50, 10, '#7df9ff', 'center', 900); }
  }
  if (!blink) drawCar(x, y, { shape: car.shape, body: car.body, trim: car.trim, roll: S.car.roll, steer: S.car.steer, yaw: S.car.yaw, squash: S.car.squash, brake: leg.brake || leg.done, lost: trip.maxDents - trip.dents, night: leg.reg.night, boost: leg.boost > 0 });
}

function drawHud(trip, leg) {
  const c = V.ctx;
  // fuel
  const fx = 12, fy = 12, fw = 98, f = clamp(trip.fuel / trip.tank, 0, 1), low = trip.fuel < FUEL.low;
  roundRect(fx, fy, fw, 18, 9); c.fillStyle = hexA('#000000', 0.45); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  if (f > 0) { roundRect(fx + 2.5, fy + 2.5, (fw - 5) * f, 13, 6.5); c.fillStyle = low ? (Math.floor(S.t * 4) % 2 ? '#ff4d6d' : '#ffb703') : f < 0.5 ? '#ffd166' : '#7ae582'; c.fill(); }
  label('FUEL', fx + 22, fy + 9.5, 9, '#ffffff', 'center', 900);
  // dents
  for (let i = 0; i < trip.maxDents; i++) { const ok = i < trip.dents; roundRect(fx + i * 18, fy + 24, 14, 9, 3); c.fillStyle = ok ? trip.car.body : hexA('#000000', 0.35); c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke(); }
  // score and the style chain
  const s = Math.round(trip.score);
  label(s.toLocaleString('en-GB'), W / 2, 20, 22, '#ffffff');
  const m = R.styleMult(leg.chain);
  if (leg.chain > 0) {
    const keep = clamp(1 - (leg.t - leg.chainT) / 5, 0, 1);
    roundRect(W / 2 - 34, 34, 68, 17, 8); c.fillStyle = m >= 3 ? '#ff4d6d' : m >= 2 ? '#ff8fab' : '#ffffff'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
    roundRect(W / 2 - 30, 47, 60 * keep, 2.5, 1); c.fillStyle = OUT; c.fill();
    label(m > 1 ? `STYLE x${m}` : `STYLE ${leg.chain}`, W / 2, 42.5, 9.5, m > 1 ? '#ffffff' : OUT, 'center', 900);
  }
  // the road to the next town
  const to = townById[leg.road.to], pf = clamp(leg.dist / leg.len, 0, 1), left = Math.max(0, (leg.len - leg.dist) / PX_PER_M / 1000);
  const px = 12, py = 52, pw = 98;
  roundRect(px, py, pw, 7, 3.5); c.fillStyle = hexA('#000000', 0.4); c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
  roundRect(px + 1.5, py + 1.5, (pw - 3) * pf, 4, 2); c.fillStyle = leg.reg.look.accent; c.fill();
  label(`${to.name} ${left.toFixed(1)} km`, px, py + 16, 9, '#ffffff', 'left', 800);
  // the brake pedal and the speedo
  const top = V.H - PEDAL_H, on = leg.brake;
  roundRect(8, top + 8, W - 16, PEDAL_H - 16, 18); c.fillStyle = on ? hexA('#ff4d6d', 0.55) : hexA('#000000', 0.32); c.fill(); c.lineWidth = 3; c.strokeStyle = hexA(OUT, 0.8); c.stroke();
  // pedal grip lines
  for (let i = 0; i < 5; i++) line(W / 2 - 30 + i * 15, top + 28, W / 2 - 30 + i * 15, top + PEDAL_H - 28, 3, hexA('#ffffff', on ? 0.9 : 0.35));
  label('BRAKE', W / 2, top + PEDAL_H - 18, 10, '#ffffff', 'center', 900);
  speedo(52, top + PEDAL_H / 2 + 6, leg);
  // banner
  if (S.banner > 0 && S.bannerText) {
    const a = Math.min(1, S.banner * 2), y = 150;
    c.globalAlpha = a; roundRect(40, y - 26, W - 80, 52, 14); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
    label(S.bannerText[0], W / 2, y - 7, 17, leg.reg.look.accent); label(S.bannerText[1], W / 2, y + 13, 11, OUT, 'center', 800);
    c.globalAlpha = 1;
  }
}
function speedo(x, y, leg) {
  const c = V.ctx, r = 30, f = clamp(leg.speed / (leg.vMax * 1.25), 0, 1), a0 = Math.PI * 0.8, a1 = Math.PI * 2.2;
  ell(x, y, r + 3, r + 3, '#fff7e8', 2.5);
  c.lineWidth = 5; c.strokeStyle = '#e6e0d6'; c.beginPath(); c.arc(x, y, r - 6, a0, a1); c.stroke();
  // the slick-safe line
  const sf = (leg.vMax * SLICK.safe) / (leg.vMax * 1.25), sa = a0 + (a1 - a0) * sf;
  c.strokeStyle = '#7ae582'; c.beginPath(); c.arc(x, y, r - 6, a0, sa); c.stroke();
  line(x + Math.cos(sa) * (r - 12), y + Math.sin(sa) * (r - 12), x + Math.cos(sa) * (r + 1), y + Math.sin(sa) * (r + 1), 3, '#ff4d6d');
  const na = a0 + (a1 - a0) * f;
  line(x, y, x + Math.cos(na) * (r - 8), y + Math.sin(na) * (r - 8), 3, OUT); ell(x, y, 3.5, 3.5, OUT);
  label(String(Math.round(leg.speed * KMH)), x, y + 14, 10, '#ff4d6d', 'center', 900);
}

export function drawScene(dt) {
  const trip = S.trip, leg = trip && trip.leg, c = V.ctx;
  if (!leg) return;
  c.save();
  if (S.shake > 0 && !V.reduced) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  drawRoad(leg);
  // the town gate ahead
  const gateD = leg.len - leg.dist;
  if (gateD < V.H) { const e = roadEdges(leg.n); drawGate(sy(gateD), townById[leg.road.to].name, leg.reg.look.accent, W, e.left, e.right, S.t); }
  FX.drawMarks();
  drawItems(leg, 0);
  drawItems(leg, 1);
  drawPlayer(trip, leg);
  if (leg.reg.night) {
    drawNight(S.car.px, carY(), V.H, res(), lampsFor(leg));
    drawLights(leg);
    glow(S.car.px, carY() - 120, 90, '#fff6b0', 0.12);
  }
  FX.drawParts();
  c.restore();
  if (S.flash > 0 && !V.reduced) { c.fillStyle = `rgba(255,60,80,${(S.flash * 1.4).toFixed(2)})`; c.fillRect(0, 0, W, V.H); }
  drawHud(trip, leg);
  void dt;
}

// ---------- the title's attract mode: a car cruising the orchard road ----------
export function drawMenuScene(dt) {
  const m = S.menu || (S.menu = { dist: 0, x: 180, lane: 1, t: 0, region: 'orchard', next: 3 });
  m.t += dt; m.dist += 220 * dt; S.t += dt; S.pulse = V.reduced ? 0 : A.pulse();
  m.next -= dt;
  if (m.next <= 0) { m.next = 2 + Math.random() * 2.5; m.lane = clamp(m.lane + (Math.random() < 0.5 ? -1 : 1), 0, 2); }
  const e = roadEdges(3), tx = e.left + e.laneW * (m.lane + 0.5), vx = (tx - m.x) * 4; m.x += vx * dt;
  const c = V.ctx, tile = tileFor(m.region, res()), off = m.dist % TILE;
  c.drawImage(tile, 0, off - TILE, W, TILE); c.drawImage(tile, 0, off, W, TILE);
  drawProps(m.region, m.dist, V.H, S.t, S.pulse, false);
  const car = { pip: '#ff4d4d' };
  const cd = (window.laneRacer && window.laneRacer.carDef && window.laneRacer.carDef()) || { shape: 'hatch', body: car.pip, trim: '#ffd166' };
  drawCar(m.x, V.H * 0.87, { shape: cd.shape, body: cd.body, trim: cd.trim, roll: clamp(vx / 300, -1, 1), steer: clamp(vx / 600, -0.4, 0.4), yaw: clamp(vx / 2500, -0.1, 0.1) });
  if (Math.random() < dt * 14) FX.puff(m.x + (Math.random() < 0.5 ? -7 : 7), V.H * 0.87 + 30, '#d9d9d9', 2.5, 40);
  if (Math.random() < dt * 2) FX.petal(W, '#ffc8dd');
  FX.updateParts(dt, 220, V.H); FX.drawParts();
  void mix; void poly; void REGIONS; void DRAFT;
}

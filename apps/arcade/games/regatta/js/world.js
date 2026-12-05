// The race on screen: steps the rules (race.js) at a fixed rate, turns their
// events into sound, particles and hints, moves the camera and draws the
// water, the land, the sea life, the fleet and the HUD.
import { V, OUT, ell, line, label, roundRect, hexA, clamp } from './gfx.js';
import { SKIPPERS, VENUES, HINTS, NOGO, GROOVE, ROUND_R, SEASONS, STEP } from './data.js';
import * as R from './race.js';
import * as A from './audio.js';
import { drawBoat, drawMark, drawCommittee } from './art.js';
import { spawnLife, updateLife, drawLifeUnder, drawLifeSurface, drawLifeAir, life } from './creatures.js';
import { buildScenery, drawSea, drawLand, drawDecor, drawLaylines, drawFinishLine } from './scenery.js';
import { parts, popText, spray, foam, ring, sparkle, comic, confetti, updateParts, drawParts } from './fx.js';
import { SAVE, sail } from './save.js';

const PI = Math.PI, TAU = PI * 2, D2R = PI / 180;
export const S = {
  race: null, acc: 0, active: false, ended: false, endT: 0, onEnd: null, t: 0,
  cam: { x: 0, y: 0, z: 1 }, hint: null, hintQ: [], banner: null, shake: 0, flash: 0, looks: [],
  pad: null, lastGust: 0, wakeT: 0, shiftT: 0, shiftDir: '', placeFlash: 0, menu: false,
};

function looks() {
  const s = sail();
  return SKIPPERS.map((K, i) => i === 0 ? { sail: s.base, stripe: s.stripe, hull: K.hull, tag: K.tag, mark: K.mark } : { sail: K.sail, stripe: null, hull: K.hull, tag: K.tag, mark: K.mark });
}

export function refreshLooks() { S.looks = looks(); }
export function startRace(spec, onEnd) {
  const race = R.newRace(spec);
  Object.assign(S, { race, acc: 0, active: true, ended: false, endT: 0, onEnd, hint: null, hintQ: [], banner: null, shake: 0, flash: 0,
    looks: looks(), lastGust: 0, wakeT: 0, shiftT: 0, placeFlash: 0, menu: false, startT: S.t });
  const you = race.boats[0];
  S.cam = { x: you.x, y: you.y - 120, z: 1 };
  parts.length = 0;
  spawnLife(race.V, race, R.rng((spec.seed || 1) + 77));
  buildScenery(race.V, race, spec.venue);
  const name = race.V.name;
  const sub = spec.mode === 'season' ? `${SEASONS[spec.season].name} · race ${spec.race + 1} of ${SEASONS[spec.season].races.length}` : 'Daily race';
  S.banner = { text: name, sub, t: 2.6 };
  A.startSong(spec.venue, 'game', () => musicLevel());
  A.startAmbience();
  if (spec.venue === 'storm') queueHint('storm');
}
// a race behind the title screen: four bots sail it
export function startMenuRace() {
  const race = R.newRace({ mode: 'menu', venue: 'turtle', wind: 'gusty', skill: SEASONS[1].skill, seed: 4242 });
  R.autopilot(race, 0.9);
  race.count = 0.01;
  Object.assign(S, { race, acc: 0, active: false, menu: true, looks: looks(), hint: null, hintQ: [], banner: null });
  spawnLife(race.V, race, R.rng(9)); buildScenery(race.V, race, 'turtle');
  S.cam = { x: 0, y: -200, z: 1 };
}
function musicLevel() {
  const r = S.race;
  if (!r || r.phase === 'count') return 0;
  const p = R.placeOf(r, 0);
  return p === 1 ? 3 : p === 2 ? 2 : 1;
}

// ---------- hints ----------
function queueHint(key) {
  if (SAVE.hintsSeen[key] || S.hintQ.includes(key) || (S.hint && S.hint.key === key)) return;
  S.hintQ.push(key);
}
function nextHint(dt) {
  if (S.hint) { S.hint.t -= dt; if (S.hint.t <= 0) S.hint = null; return; }
  const k = S.hintQ.shift();
  if (k) { S.hint = { key: k, text: HINTS[k], t: 5 }; SAVE.hintsSeen[k] = true; }
}

// ---------- update ----------
export function update(dt) {
  S.t += dt;
  const race = S.race;
  if (!race) return;
  updateParts(dt);
  S.shake = Math.max(0, S.shake - dt * 30); S.flash = Math.max(0, S.flash - dt * 2.5); S.placeFlash = Math.max(0, S.placeFlash - dt);
  if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
  if (S.shiftT > 0) S.shiftT -= dt;
  nextHint(dt);
  if (!race.over || S.menu) {
    S.acc += dt;
    let n = 0;
    while (S.acc >= STEP && n < 12) { R.step(race, STEP); S.acc -= STEP; n++; handleEvents(); }
    if (n >= 12) S.acc = 0;
  }
  if (S.menu && race.over) { startMenuRace(); return; }
  const you = race.boats[0];
  updateLife(dt, race.boats, you, race.land, S.t);
  // wakes and spray
  S.wakeT -= dt;
  if (S.wakeT <= 0) {
    S.wakeT = V.reduced ? 0.09 : 0.045;
    for (const b of race.boats) {
      if (b.v < 12) continue;
      const k = clamp(b.v / 90, 0, 1.3), bx = Math.cos(b.h), by = Math.sin(b.h);
      foam(b.x - bx * 20, b.y - by * 20, 2.5 + k * 2.5, 1.2 + k);
      for (const s of [-1, 1]) foam(b.x + bx * 12 - by * s * 9, b.y + by * 12 + bx * s * 9, 1.5 + k * 1.5, 0.7);
      if (k > 0.9 && Math.random() < 0.5) spray(b.x + bx * 22, b.y + by * 22, 2, bx * 30, by * 30);
    }
  }
  // the player's gusts and lulls
  if (!S.menu && race.phase === 'race' && !you.done) {
    if (you.gust > 0.15 && S.lastGust <= 0.15) { A.sfx.gust(); popText(you.x, you.y - 92, 'GUST!', '#7dff8a', 20); queueHint('gust'); }
    if (you.gust < -0.15 && S.lastGust >= -0.15) { A.sfx.lull(); popText(you.x, you.y - 92, 'LULL', '#d9fbff', 16); queueHint('lull'); }
    S.lastGust = you.gust;
    if (you.shade > 0.35) queueHint('shadow');
    const t = R.targetPoint(race, you), brg = Math.atan2(t.y - you.y, t.x - you.x);
    if (Math.abs(R.angDiff(brg, race.wind.dir)) < R.UPWIND * D2R && race.t > 2) queueHint('tack');
    if (race.t > 7) queueHint('ring');
    A.ambience(race.wind.kn * (1 + you.gust), clamp(you.v / R.fullSpeed(race.wind.kn), 0, 1), you.irons);
  } else if (!S.menu) A.ambience(race.wind.kn, 0, false);
  // camera: lead the boat in the direction it is sailing; pull back a bit at speed
  const tgt = S.menu ? race.boats[(Math.floor(S.t / 9)) % 4] : you;
  const lead = clamp(tgt.v * 1.1, 0, 120);
  const cx = tgt.x + Math.cos(tgt.h) * lead, cy = tgt.y + Math.sin(tgt.h) * lead - 30;
  const k = 1 - Math.pow(0.04, dt);
  S.cam.x += (cx - S.cam.x) * k; S.cam.y += (cy - S.cam.y) * k;
  const zt = 1.06 - clamp(tgt.v / 140, 0, 0.12);
  S.cam.z += (zt - S.cam.z) * (1 - Math.pow(0.3, dt));
  if (race.over && !S.ended && !S.menu) {
    S.endT += dt;
    if (S.endT > 1.6) { S.ended = true; S.active = false; A.stopAmbience(); S.onEnd && S.onEnd(race); }
  }
}

const ORD = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
function handleEvents() {
  const race = S.race, you = race.boats[0];
  for (const e of race.events) {
    if (S.menu) continue;
    const mine = e.b === 0 || e.a === 0;
    switch (e.type) {
      case 'count': A.sfx.beep(false); S.banner = { text: String(e.n), t: 0.9, big: true }; break;
      case 'gun': A.sfx.horn(); S.banner = { text: 'GO!', t: 0.9, big: true }; queueHint('steer'); break;
      case 'tack': case 'gybe': if (mine) { A.sfx[e.type](); popText(you.x, you.y - 92, e.type === 'tack' ? 'TACK' : 'GYBE', '#ffe066', 15); } break;
      case 'irons': A.sfx.irons(); queueHint('irons'); popText(you.x, you.y - 92, 'IN IRONS', '#ff8a93', 16); break;
      case 'mark': {
        const m = race.marks[e.mark];
        if (mine) {
          A.sfx.bell(); ring(m.x, m.y, '#ffe066', true); sparkle(m.x, m.y - 20, '#ffe066');
          const left = race.route.length - 1 - you.leg;
          popText(m.x, m.y - 60, e.finishNext ? 'TO THE FINISH!' : `MARK! ${left} to go`, '#ffffff', 18);
          queueHint(e.finishNext ? 'finish' : 'mark');
        } else ring(m.x, m.y, S.looks[e.b].tag, false);
        break;
      }
      case 'finish': {
        const b = race.boats[e.b];
        if (mine) { A.sfx.finish(e.place); S.banner = { text: e.place === 1 ? 'YOU WIN!' : `${ORD(e.place)} place`, sub: e.place === 1 ? 'First across the line!' : '', t: 3, big: true }; if (e.place === 1) confetti(V.W, V.H); S.flash = 0.6; }
        else popText(b.x, b.y - 92, `${SKIPPERS[e.b].name}: ${ORD(e.place)}`, S.looks[e.b].tag, 14);
        break;
      }
      case 'bump': comic(e.x, e.y - 40, 'bump'); if (mine) { A.sfx.bump(); A.duck(0.3); S.shake = 6; } break;
      case 'aground': comic(e.x, e.y - 30, 'ground'); spray(e.x, e.y, 8); if (mine) { A.sfx.ground(); A.duck(0.5); S.shake = 8; } break;
      case 'markHit': comic(e.x, e.y - 40, 'mark'); if (mine) A.sfx.markHit(); break;
      case 'pass': A.sfx.pass(); S.placeFlash = 1; popText(you.x, you.y - 104, `UP TO ${ORD(e.place)}!`, '#7dff8a', 16); break;
      case 'passed': A.sfx.passed(); S.placeFlash = 1; break;
      case 'shift': A.sfx.shift(); S.shiftT = 3.5; S.shiftDir = e.dir; queueHint('shiftL'); break;
    }
  }
  race.events.length = 0;
}

// ---------- drawing ----------
export function drawScene(dt) {
  const c = V.ctx, race = S.race; if (!race) return;
  const W = V.W, H = V.H, z = S.cam.z;
  const sx = S.shake && !V.reduced ? (Math.random() - 0.5) * S.shake : 0, sy = S.shake && !V.reduced ? (Math.random() - 0.5) * S.shake : 0;
  const view = { x0: S.cam.x - W / 2 / z, x1: S.cam.x + W / 2 / z, y0: S.cam.y - H / 2 / z, y1: S.cam.y + H / 2 / z };
  c.save(); c.translate(W / 2 + sx, H / 2 + sy); c.scale(z, z); c.translate(-S.cam.x, -S.cam.y);
  const t = S.t, you = race.boats[0];
  drawSea(race, view, t, race.V.water);
  drawLifeUnder(t, view);
  drawLand(view, t, race.spec.venue);
  drawParts(false, true);
  // the course
  const ri = race.route[Math.min(you.leg, race.route.length - 1)];
  const legUp = !S.menu && !you.done && ri >= 0 && Math.abs(R.angDiff(Math.atan2(race.marks[ri].y - you.y, race.marks[ri].x - you.x), race.wind.dir)) < (R.UPWIND + 6) * D2R;
  if (legUp) drawLaylines(race.marks[ri], race.wind.dir, R.UPWIND * D2R, 900);
  drawFinishLine(race.line, t, !S.menu && ri === -1 && !you.done);
  race.marks.forEach((m, i) => { if (i === ri && !S.menu && !you.done) roundingGuide(m, t); });
  const L = race.line;
  const things = [];
  race.marks.forEach((m, i) => things.push({ y: m.y, d: () => drawMark(m.x, m.y, t, i === ri && !S.menu ? '#ff7a1a' : '#ffb703', i === ri && !S.menu) }));
  things.push({ y: L.a.y, d: () => drawMark(L.a.x, L.a.y, t, '#ffb703', false, true) });
  things.push({ y: L.b.y, d: () => drawCommittee(L.b.x + 30, L.b.y + 4, race.wind.dir, t) });
  race.boats.forEach((b, i) => things.push({ y: b.y, d: () => {
    if (i === 0 && !S.menu && !b.done) trimRing(b, race);
    drawBoat({ x: b.x, y: b.y, h: b.h, twa: b.twa, ws: b.ws, luff: Math.abs(b.twa) < NOGO || !!b.man, turn: b.turn, windTo: race.wind.dir + PI }, S.looks[i], t);
  } }));
  things.sort((a, b) => a.y - b.y).forEach((o) => o.d());
  drawLifeSurface(t, view);
  drawDecor(view, t, race.wind.dir);
  drawParts(false, false);
  drawLifeAir(t, view);
  if (!S.menu) nameTags(race);
  c.restore();
  if (S.menu) return;
  pointerToTarget(race, view);
  hud(race);
  minimap(race);
  steerPad();
  drawParts(true);
  overlays();
}
// the dashed circle round the mark you're heading for, with arrows going round
function roundingGuide(m, t) {
  const c = V.ctx, r = ROUND_R;
  c.save(); c.setLineDash([8, 8]); c.lineDashOffset = -t * 20; c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,.8)';
  c.beginPath(); c.arc(m.x, m.y, r, 0, TAU); c.stroke(); c.restore();
  for (let k = 0; k < 3; k++) {
    const a = t * 1.2 + k * TAU / 3, x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r;
    c.save(); c.translate(x, y); c.rotate(a + PI / 2);
    c.beginPath(); c.moveTo(6, 0); c.lineTo(-4, -6); c.lineTo(-4, 6); c.closePath(); c.fillStyle = '#ffe066'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    c.restore();
  }
}
// the point-of-sail ring: red where the sail can't work, green for the best
// angles upwind, a white tick for where you're pointing
function trimRing(b, race) {
  const c = V.ctx, Rr = 60, w = race.wind.dir;
  c.save(); c.translate(b.x, b.y);
  c.globalAlpha = 0.9;
  c.fillStyle = 'rgba(239,62,74,.32)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, Rr, w - NOGO * D2R, w + NOGO * D2R); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, Rr, w + NOGO * D2R, w + TAU - NOGO * D2R); c.stroke();
  c.strokeStyle = '#ff5a66'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, Rr, w - NOGO * D2R, w + NOGO * D2R); c.stroke();
  c.strokeStyle = '#7dff8a'; c.lineWidth = 6; c.lineCap = 'round';
  for (const s of [-1, 1]) { const a0 = s * GROOVE[0] * D2R, a1 = s * GROOVE[1] * D2R; c.beginPath(); c.arc(0, 0, Rr, w + Math.min(a0, a1), w + Math.max(a0, a1)); c.stroke(); }
  // the wind arrow on the ring
  const ax = Math.cos(w) * (Rr + 14), ay = Math.sin(w) * (Rr + 14);
  c.save(); c.translate(ax, ay); c.rotate(w + PI);
  c.beginPath(); c.moveTo(8, 0); c.lineTo(-4, -6); c.lineTo(-1, 0); c.lineTo(-4, 6); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
  c.restore();
  c.globalAlpha = 1;
  const h = b.man ? b.man.to : b.h;
  c.strokeStyle = OUT; c.lineWidth = 6; c.beginPath(); c.moveTo(Math.cos(b.h) * (Rr - 9), Math.sin(b.h) * (Rr - 9)); c.lineTo(Math.cos(b.h) * (Rr + 9), Math.sin(b.h) * (Rr + 9)); c.stroke();
  c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.stroke();
  if (b.man) { c.globalAlpha = 0.5; c.beginPath(); c.moveTo(Math.cos(h) * (Rr - 9), Math.sin(h) * (Rr - 9)); c.lineTo(Math.cos(h) * (Rr + 9), Math.sin(h) * (Rr + 9)); c.stroke(); c.globalAlpha = 1; }
  c.restore();
}
// name tags above each boat, nudged upwards so they never overlap
function nameTags(race) {
  const c = V.ctx, racing = race.phase !== 'count';
  c.font = '900 11px system-ui, -apple-system, sans-serif';
  const tags = race.boats.map((b, i) => {
    const text = i === 0 ? 'YOU' : racing ? `${R.placeOf(race, i)} · ${SKIPPERS[i].name}` : SKIPPERS[i].name;
    const w = c.measureText(text).width + 14;
    return { i, text, w, x: b.x - w / 2, y: b.y - 98, cx: b.x };
  }).sort((a, b) => b.y - a.y);
  const placed = [];
  for (const t of tags) {
    for (let k = 0; k < 6; k++) {
      const hit = placed.find((o) => t.x < o.x + o.w + 3 && o.x < t.x + t.w + 3 && t.y < o.y + 19 && o.y < t.y + 19);
      if (!hit) break; t.y = hit.y - 20;
    }
    placed.push(t);
  }
  for (const t of placed) {
    c.fillStyle = S.looks[t.i].tag; c.strokeStyle = OUT; c.lineWidth = 2.2; roundRect(t.x, t.y, t.w, 17, 8.5); c.fill(); c.stroke();
    c.fillStyle = OUT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t.text, t.cx, t.y + 9);
  }
}
function toScreen(x, y) { return { x: (x - S.cam.x) * S.cam.z + V.W / 2, y: (y - S.cam.y) * S.cam.z + V.H / 2 }; }
// an arrow at the edge of the screen when the next mark is out of sight
function pointerToTarget(race, view) {
  const you = race.boats[0]; if (you.done) return;
  const t = R.targetPoint(race, you);
  if (t.x > view.x0 + 30 && t.x < view.x1 - 30 && t.y > view.y0 + 60 && t.y < view.y1 - 30) return;
  const c = V.ctx, p = toScreen(t.x, t.y), cx = V.W / 2, cy = V.H / 2 + 20;
  const a = Math.atan2(p.y - cy, p.x - cx);
  const ca = Math.cos(a), sa = Math.sin(a);
  const k = Math.min(ca > 0 ? (V.W - 40 - cx) / ca : ca < 0 ? (40 - cx) / ca : 1e9, sa > 0 ? (V.H - (S.hint ? 74 : 40) - cy) / sa : sa < 0 ? (78 - cy) / sa : 1e9);
  const fx = cx + ca * k, fy = cy + sa * k;
  c.save(); c.translate(fx, fy); c.rotate(a);
  c.beginPath(); c.moveTo(18, 0); c.lineTo(-6, -13); c.lineTo(-1, 0); c.lineTo(-6, 13); c.closePath();
  c.fillStyle = R.onFinishLeg(race, you) ? '#ffffff' : '#ff7a1a'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.restore();
  const d = Math.round(Math.hypot(t.x - you.x, t.y - you.y) / 4);
  label(`${R.onFinishLeg(race, you) ? 'Finish' : 'Mark'} ${d} m`, fx - Math.cos(a) * 34, fy - Math.sin(a) * 26, 11, '#ffffff');
}

// ---------- HUD ----------
function hud(race) {
  const c = V.ctx, W = V.W, you = race.boats[0], place = you.done ? you.place : race.phase === 'count' ? 0 : R.placeOf(race, 0);
  c.fillStyle = 'rgba(42,15,44,.9)'; c.fillRect(0, 0, W, 42); c.fillStyle = '#ffb703'; c.fillRect(0, 42, W, 3);
  // place
  const pf = S.placeFlash;
  c.save(); c.translate(44, 24); c.scale(1 + pf * 0.15, 1 + pf * 0.15);
  c.fillStyle = place === 1 ? '#ffe066' : '#fff4dc'; c.strokeStyle = OUT; c.lineWidth = 3; roundRect(-34, -19, 68, 40, 10); c.fill(); c.stroke();
  c.fillStyle = OUT; c.textBaseline = 'middle'; c.textAlign = 'right'; c.font = '900 26px system-ui, sans-serif'; c.fillText(place ? String(place) : '–', -6, 2);
  c.textAlign = 'left'; c.font = '900 13px system-ui, sans-serif'; c.fillText((place ? ORD(place).slice(-2) : '') + ' /4', -4, 4);
  c.restore();
  // what to do now
  const ri = race.route[Math.min(you.leg, race.route.length - 1)];
  let leg = '';
  if (race.phase === 'count') leg = 'Get ready…';
  else if (you.done) leg = 'Finished!';
  else {
    const t = R.targetPoint(race, you), r = Math.abs(R.angDiff(Math.atan2(t.y - you.y, t.x - you.x), race.wind.dir)) / D2R;
    const kind = r < R.UPWIND + 6 ? 'upwind: zig-zag' : r < 120 ? 'reach' : 'downwind';
    leg = ri < 0 ? `Finish line · ${kind}` : `Mark ${you.leg + 1} of ${race.marks.length} · ${kind}`;
  }
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff4dc'; c.font = '900 14px system-ui, sans-serif'; c.fillText(race.V.name, 88, 19);
  c.fillStyle = 'rgba(255,244,220,.78)'; c.font = '700 12px system-ui, sans-serif'; c.fillText(leg, 88, 35);
  // wind gauge
  const gx = W / 2 - 10, gy = 26;
  c.fillStyle = '#fff4dc'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.arc(gx, gy, 22, 0, TAU); c.fill(); c.stroke();
  c.save(); c.translate(gx, gy); c.rotate(race.wind.dir + PI);
  c.beginPath(); c.moveTo(16, 0); c.lineTo(-3, -9); c.lineTo(1, -3); c.lineTo(-14, -3); c.lineTo(-14, 3); c.lineTo(1, 3); c.lineTo(-3, 9); c.closePath();
  c.fillStyle = '#1fb5c9'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); c.restore();
  const kn = Math.round(race.wind.kn * (1 + you.gust) * (1 - 0.36 * you.shade));
  c.fillStyle = '#fff4dc'; c.font = '900 12px system-ui, sans-serif'; c.fillText(`WIND ${kn} kn`, gx + 30, 20);
  if (S.shiftT > 0) { c.fillStyle = '#ffb703'; c.font = '800 11px system-ui, sans-serif'; c.fillText(`swinging ${S.shiftDir} ${S.shiftDir === 'right' ? '↻' : '↺'}`, gx + 30, 35); }
  else if (you.shade > 0.3) { c.fillStyle = '#ff8a93'; c.font = '800 11px system-ui, sans-serif'; c.fillText('in wind shadow', gx + 30, 35); }
  else if (you.gust > 0.12) { c.fillStyle = '#7dff8a'; c.font = '800 11px system-ui, sans-serif'; c.fillText('gust!', gx + 30, 35); }
  // time and speed (left of the round buttons)
  const rx = W - 150, tt = Math.max(0, race.phase === 'count' ? 0 : (you.done ? you.finishT : race.t));
  c.textAlign = 'right'; c.fillStyle = '#fff4dc'; c.font = '900 17px system-ui, sans-serif';
  c.fillText(`${Math.floor(tt / 60)}:${String(Math.floor(tt % 60)).padStart(2, '0')}.${Math.floor(tt * 10) % 10}`, rx, 20);
  const word = R.trimWord(you), good = word === 'In the groove' || /reach|Running/.test(word);
  c.font = '800 11px system-ui, sans-serif'; c.fillStyle = you.irons ? '#ff8a93' : good ? '#7dff8a' : '#ffe066';
  c.fillText(`${R.knots(you.v).toFixed(1)} kn · ${word}`, rx, 36);
}
function minimap(race) {
  const c = V.ctx, [bx0, by0, bx1, by1] = race.V.bounds, mw = 122, mh = Math.min(96, mw * (by1 - by0) / (bx1 - bx0)), mx = V.W - mw - 10, my = 52;
  const sx = (x) => mx + 6 + (x - bx0) / (bx1 - bx0) * (mw - 12), sy = (y) => my + 6 + (y - by0) / (by1 - by0) * (mh - 12);
  c.fillStyle = 'rgba(255,244,220,.9)'; c.strokeStyle = OUT; c.lineWidth = 2.5; roundRect(mx, my, mw, mh, 9); c.fill(); c.stroke();
  c.save(); roundRect(mx, my, mw, mh, 9); c.clip();
  c.fillStyle = '#b9e7c0'; for (const l of race.land) { c.beginPath(); c.arc(sx(l.x), sy(l.y), l.r / (bx1 - bx0) * (mw - 12), 0, TAU); c.fill(); }
  const you = race.boats[0], ri = race.route[Math.min(you.leg, race.route.length - 1)];
  c.setLineDash([3, 3]); c.strokeStyle = 'rgba(42,15,44,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(sx(0), sy(0)); race.marks.forEach((m) => c.lineTo(sx(m.x), sy(m.y))); c.lineTo(sx(0), sy(0)); c.stroke(); c.setLineDash([]);
  line(sx(race.line.a.x), sy(race.line.a.y), sx(race.line.b.x), sy(race.line.b.y), 2, OUT);
  race.marks.forEach((m, i) => ell(sx(m.x), sy(m.y), i === ri ? 4.5 : 3, i === ri ? 4.5 : 3, i === ri ? '#ff7a1a' : '#ffb703', 1.5));
  race.boats.slice().reverse().forEach((b) => ell(sx(b.x), sy(b.y), b.i === 0 ? 4 : 3.2, b.i === 0 ? 4 : 3.2, b.i === 0 ? '#ffe066' : SKIPPERS[b.i].sail, 1.5));
  c.restore();
}
function steerPad() {
  const c = V.ctx, p = S.pad, cx = 82, cy = V.H - 74;
  c.save();
  c.globalAlpha = p ? 0.95 : 0.6;
  c.fillStyle = 'rgba(42,15,44,.28)'; c.beginPath(); c.ellipse(cx, cy, 70, 40, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,244,220,.85)'; c.lineWidth = 3; c.setLineDash([6, 7]); c.stroke(); c.setLineDash([]);
  label('◀', cx - 50, cy, 14, '#fff4dc'); label('▶', cx + 50, cy, 14, '#fff4dc');
  const kx = cx + (S.race ? S.race.helm : 0) * 46;
  ell(kx, cy, 22, 22, '#fff4dc', 3);
  ell(kx - 6, cy - 6, 8, 6, 'rgba(255,255,255,.9)');
  if (!SAVE.hintsSeen.ring) label('DRAG TO STEER', cx, cy + 52, 11, '#fff4dc');
  c.restore();
}
function overlays() {
  const c = V.ctx, W = V.W, H = V.H;
  if (S.banner) {
    const b = S.banner, a = Math.min(1, b.t * 3);
    c.globalAlpha = a;
    if (b.big) { const s = 1 + Math.max(0, b.t - (b.t > 1.5 ? 2.6 : 0.6)) * 0.6; c.save(); c.translate(W / 2, H * 0.36); c.scale(s, s); label(b.text, 0, 0, 64, '#ffe066'); if (b.sub) label(b.sub, 0, 46, 18, '#ffffff'); c.restore(); }
    else { label(b.text, W / 2, H * 0.3, 40, '#fff4dc'); if (b.sub) label(b.sub, W / 2, H * 0.3 + 38, 16, '#ffe066'); }
    c.globalAlpha = 1;
  }
  if (S.hint) {
    const a = Math.min(1, S.hint.t * 2, (5 - S.hint.t) * 4);
    c.globalAlpha = a; c.font = '800 15px system-ui, sans-serif';
    const w = c.measureText(S.hint.text).width + 30, x = W / 2 - w / 2, y = H - 56;
    c.fillStyle = '#fff4dc'; c.strokeStyle = OUT; c.lineWidth = 3; roundRect(x, y, w, 34, 11); c.fill(); c.stroke();
    c.fillStyle = OUT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(S.hint.text, W / 2, y + 18);
    c.globalAlpha = 1;
  }
  if (S.flash > 0 && !V.reduced) { c.fillStyle = `rgba(255,255,255,${S.flash * 0.35})`; c.fillRect(0, 0, W, H); }
}
export { life };

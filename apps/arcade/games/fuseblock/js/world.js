// Runs a descent: steps the rules, turns their events into sound, pictures
// and hints, and draws the cave, the chamber, the cast, the blasts and the
// HUD. The title screen shows the camp at the mine mouth.
import { V, OUT, ell, line, roundRect, label, glow, hexA, clamp, star4, hash, poly } from './gfx.js';
import { H, CELL, COLS, ROWS, BOARD_W, BOARD_H, HUD_H, DT, CHARGE, GEAR, CRITTERS, BOSSES, SEAMS, DEEP, HINTS, METRES, CREW_BY } from './data.js';
import * as Rules from './rules.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { SAVE, persist, stops } from './save.js';
import { miner, pipDown, PIP_PAL, crewPal, CRITTER_ART, BOSS_ART, charge, boulder, rubbleTile, ore, gearIcon, lift, trapped } from './art.js';
import { backdrop, boardLayer, rubbleSprites, palOf, PALS, drawCamp } from './scenery.js';

export const S = {
  r: null, onEnd: null, acc: 0, shake: 0, flash: 0, flashCol: '#ffffff', banner: null, layer: null, layerFor: -1,
  scarf: [0, 4], scarfV: [0, 0], blink: 0, blinkT: 3, squash: 0, wasMoving: false, cheer: 0,
  stick: { on: false, ox: 0, oy: 0, x: 0, y: 0 }, auto: null, keys: { x: 0, y: 0 }, menuT: 0, overT: -1, crewSpot: null, fizzT: 0,
};
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');
export const BX = () => Math.round((V.W - BOARD_W) / 2);
export const BY = H - BOARD_H - 4;
const px = (c) => BX() + c * CELL + CELL / 2;
const py = (y) => BY + y * CELL + CELL / 2;
const songFor = (r) => (r.boss && !r.boss.dead ? 'boss' : r.seam >= 0 ? SEAMS[r.seam].song : DEEP.song);
const seamKey = (r) => (r.seam >= 0 ? SEAMS[r.seam].id : 'deep');

// ---------- hints and toasts ----------
let hintTimer = 0, toastTimer = 0;
export function hint(key, delay) {
  if (SAVE.hintsSeen[key] || !HINTS[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  setTimeout(() => { const el = $('hint'); if (!el || !S.r || !document.body.classList.contains('playing')) return; el.textContent = HINTS[key]; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 4600); }, delay || 0);
}
export function toast(text) { const el = $('toast'); if (!el) return; el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1800); }

// how many layers of music: from how you're going (critters, gear), all in for a boss
export function levelOf(r) { if (!r) return 0; if (r.boss && !r.boss.dead) return r.boss.hp <= r.boss.max / 2 ? 3 : 2; return r.heat >= 6 ? 3 : r.heat >= 2.5 ? 2 : r.heat >= 0.5 || r.ct > 20 ? 1 : 0; }

export function startGame(opts) {
  const o = opts || {};
  const r = Rules.newRun({ seed: (Math.random() * 2 ** 31) >>> 0 || 1, seam: Math.min(o.seam || 0, stops(SAVE)), kit: SAVE.kit, rescued: SAVE.crew });
  Object.assign(S, { r, acc: 0, shake: 0, flash: 0, banner: null, layer: null, layerFor: -1, overT: -1, cheer: 0, squash: 0 });
  S.stick.on = false;
  FX.clearParts();
  A.startSong(songFor(r), 'game', () => levelOf(S.r));
  handle(r.events); r.events.length = 0;
  hint('first', 400);
}

// ---------- input from main.js ----------
export function setStick(on, ox, oy, x, y) { Object.assign(S.stick, { on, ox, oy, x, y }); }
export function setKeys(x, y) { S.keys.x = x; S.keys.y = y; }
function inputNow() {
  if (S.stick.on) {
    const dx = S.stick.x - S.stick.ox, dy = S.stick.y - S.stick.oy, d = Math.hypot(dx, dy);
    if (d < 7) return [0, 0];
    return [dx / d, dy / d];
  }
  return [S.keys.x, S.keys.y];
}
export function dropCharge() { const r = S.r; if (!r || r.over) return false; const ok = Rules.place(r); if (!ok && r.state === 'play' && !r.pip.dying) A.sfx.no(); handle(r.events); r.events.length = 0; return ok; }
export function plunge() { const r = S.r; if (!r || r.over) return; Rules.detonate(r); handle(r.events); r.events.length = 0; }

// ---------- events ----------
function bannerFor(r, e) {
  const seam = r.deep ? DEEP.name : SEAMS[r.seam].name;
  const depth = (r.chamber + 1) * METRES;
  S.banner = { t: 0, title: e.name, sub: `${seam} · ${depth} m down`, boss: e.boss ? BOSSES[e.boss].how : '' };
}
function handle(evs) {
  const r = S.r;
  for (const e of evs) {
    const x = e.c !== undefined ? px(e.c) : e.x !== undefined ? px(e.x) : 0, y = e.r !== undefined ? py(e.r) : e.y !== undefined ? py(e.y) : 0;
    switch (e.type) {
      case 'chamber': {
        S.layer = null; bannerFor(r, e); A.switchSong(songFor(r)); S.crewSpot = null;
        const kinds = new Set(r.critters.map((k) => k.k));
        if (kinds.has('s')) hint('skitter', 2600); else if (kinds.has('b')) hint('borer', 2600); else if (kinds.has('m')) hint('moth', 2600); else if (kinds.has('f')) hint('fizzler', 2600);
        if (r.boulders.length && !r.boss) hint('boulder', 5200);
        if (e.crew) hint('crew', 7800);
        break;
      }
      case 'seam': A.sfx.seam(); break;
      case 'place': A.sfx.place(e.held); S.squash = 0.6; FX.dust(x, y + 10, 3); if (e.held) hint('plunger'); break;
      case 'plunge': break;
      case 'blast': {
        A.sfx.blast(e.range, e.n);
        S.shake = Math.max(S.shake, V.reduced ? 1.5 : 3 + Math.min(4, e.range));
        FX.sparks(x, y, '#ffe066', 10, 1); FX.ring(x, y, '#fff2c0', e.range >= 3);
        setTimeout(() => { FX.smoke(x, y, 6); }, 260);
        break;
      }
      case 'rubble': {
        const P = palOf(r.seam);
        A.sfx.rubble(); FX.stones(x, y, P.rubble, 6); FX.dust(x, y + 4, 4, P.rubbleLight);
        if (e.what === 'gear') { FX.glints(x, y, '#ffe066', 6); }
        if (e.what === 'stones') hint('rubble', 600);
        break;
      }
      case 'roll': A.sfx.roll(); FX.dust(x, y + 8, 4); break;
      case 'stop': case 'thud': A.sfx.thud(); FX.dust(x, y + 8, 3); S.shake = Math.max(S.shake, 2); if (e.crack) FX.stones(x, y, palOf(r.seam).boulder, 4); break;
      case 'smash': A.sfx.crash(); FX.stones(x, y, palOf(r.seam).boulder, 10, 1.3); S.shake = Math.max(S.shake, 5); break;
      case 'shove': A.sfx.shove(); break;
      case 'stopSlide': A.sfx.thud(); break;
      case 'kill': {
        if (e.cause === 'quake') { FX.burst(x, y, '#ffffff', 8); break; }
        if (e.cause === 'crush') { A.sfx.crush(); FX.comic(x, y - 12, 'FLAT!', '#e8434f', true); S.shake = Math.max(S.shake, 4); }
        else { A.sfx.kill(e.k, e.mult); if (e.mult >= 2) FX.comic(x, y - 14, e.mult >= 3 ? `x${e.mult}!` : 'DOUBLE!', '#9b5de5', true); else FX.comic(x, y - 12, ['POP!', 'BOFF!', 'SPLAT!'][Math.floor(Math.random() * 3)], '#ff6b3d', false); }
        FX.popText(x, y - 26, '+' + e.pts, '#ffe066', 12);
        FX.burst(x, y, { g: '#a6e05a', s: '#e85d3a', b: '#b19fdc', m: '#7ff0ff', f: '#3d2c44' }[e.k], 14, 1.1);
        break;
      }
      case 'gear': A.sfx.gear(e.gear); FX.glints(x, y, '#ffe066', 8); FX.popText(x, y - 20, GEAR[e.gear].name + '!', '#fff7e8', 11); toast(GEAR[e.gear].name + ': ' + GEAR[e.gear].how); hint(e.gear === 'shove' ? 'shove' : e.gear === 'hat' ? 'hat' : 'x'); break;
      case 'ore': A.sfx.ore(e.value); FX.glints(x, y, '#ffd166', 4); FX.popText(x, y - 16, '+' + e.value, '#ffd166', 10); hint('ore'); break;
      case 'burn': A.sfx.burn(); FX.smoke(x, y, 4); FX.popText(x, y - 14, 'burnt!', '#ff9f9f', 10); break;
      case 'free': A.sfx.free(); FX.glints(x, y, '#fff2a8', 8); FX.comic(x, y - 20, 'FREE!', '#3a6fe0', true); break;
      case 'saved': {
        A.sfx.saved(); FX.comic(x, y - 20, 'SAVED!', '#2bb36b', true); FX.popText(x, y - 36, '+250', '#ffe066', 12);
        if (!SAVE.crew.includes(e.id)) { SAVE.crew.push(e.id); persist(); }
        toast(`${CREW_BY[e.id].name} joins the camp!`);
        break;
      }
      case 'hurt': A.sfx.hurt(e.last); S.flash = V.reduced ? 0.2 : 0.55; S.flashCol = '#ffffff'; S.shake = Math.max(S.shake, V.reduced ? 2 : 7); FX.stones(x, y, '#5a4a52', 6); break;
      case 'hat': A.sfx.hat(); FX.sparks(x, y - 10, '#cfd8e3', 10); FX.comic(x, y - 22, 'CLANG!', '#8796a8', true); break;
      case 'respawn': A.sfx.respawn(); FX.ring(px(r.pip.x), py(r.pip.y), '#fff2c0', false); break;
      case 'rear': A.sfx.rear(); break;
      case 'dash': A.sfx.dash(); FX.dust(x, y + 8, 4); break;
      case 'bonk': A.sfx.bonk(); FX.dust(x, y + 6, 3); break;
      case 'spark': A.sfx.spark(); FX.sparks(x, y, '#ffb347', 6, 0.6); hint('fizzler'); break;
      case 'liftOpen': A.sfx.liftOpen(); FX.glints(x, y - 10, '#7ae582', 10); toast('The lift is open!'); hint('lift', 300); break;
      case 'lift': { A.sfx.ride(e.flawless); S.cheer = 1; const rx = px(r.lift.c), ry = py(r.lift.r); FX.popText(rx, ry - 34, `+${e.bonus}${e.flawless ? ' flawless!' : ''}`, '#ffe066', 13); break; }
      // bosses
      case 'bossWarn': A.sfx.growl(); if (r.boss && r.boss.kind === 'drill') A.sfx.engine(); break;
      case 'bossDig': FX.dust(px(r.boss.x + 0.5), py(r.boss.y + 0.5) + 10, 8, '#a0805e', 40); break;
      case 'erupt': A.sfx.erupt(); S.shake = Math.max(S.shake, V.reduced ? 2 : 8); FX.stones(px(e.x), py(e.y), '#a0805e', 14, 1.4); FX.dust(px(e.x), py(e.y) + 10, 10, '#a0805e', 50); break;
      case 'bossCharge': break;
      case 'crash': A.sfx.crash(); S.shake = Math.max(S.shake, V.reduced ? 2 : 9); FX.stones(px(e.x), py(e.y), palOf(r.seam).rock, 12, 1.3); FX.comic(px(e.x), py(e.y) - 40, 'CRUNCH!', '#e8434f', true); break;
      case 'clank': A.sfx.clank(); FX.sparks(px(e.x), py(e.y), '#e8f0ff', 8); FX.popText(px(e.x), py(e.y) - 40, 'no effect', '#cfd8e3', 10); break;
      case 'bossHit': A.sfx.bossHit(); FX.comic(px(e.x), py(e.y) - 30, e.cause === 'boulder' ? 'BONK!' : 'OUCH!', '#e8434f', true); S.flash = V.reduced ? 0.1 : 0.25; S.flashCol = '#ffe066'; break;
      case 'eggs': A.sfx.eggs(); break;
      case 'stomp': A.sfx.stomp(); A.sfx.rockWhistle(); S.shake = Math.max(S.shake, V.reduced ? 2 : 6); break;
      case 'rock': A.sfx.rock(); FX.stones(x, y, palOf(r.seam).rock, 6); FX.dust(x, y + 6, 4); break;
      case 'spawn': FX.dust(px(e.x), py(e.y), 5); break;
      case 'bossDie': {
        A.sfx.bossDie(); S.shake = V.reduced ? 3 : 12; S.flash = V.reduced ? 0.2 : 0.8; S.flashCol = '#fff2c0';
        for (let i = 0; i < 4; i++) setTimeout(() => { FX.sparks(px(e.x) + (Math.random() - 0.5) * 40, py(e.y) + (Math.random() - 0.5) * 40, '#ffe066', 14, 1.4); FX.ring(px(e.x), py(e.y), '#fff2c0', true); }, i * 280);
        FX.comic(px(e.x), py(e.y) - 40, 'BEATEN!', '#2bb36b', true);
        A.switchSong(songFor(r));
        if (r.boss && r.boss.kind !== 'golem') { const seam = SEAMS[Math.min(SEAMS.length - 1, r.seam + 1)]; toast(`The lift goes on down to ${seam.name}`); }
        if (SAVE.bosses < r.seam + 1) { SAVE.bosses = r.seam + 1; persist(); }
        break;
      }
      case 'lamp': setTimeout(() => toast('A lamp back for beating the boss!'), 1600); break;
      case 'won': A.sfx.won(); FX.confetti(V.W, H); toast('Cinderking is beaten! The Deep goes on below...'); break;
      case 'over': S.overT = 0; A.fadeSong(1.5); break;
    }
  }
}

// ---------- the step ----------
export function update(dt) {
  const r = S.r; if (!r) return;
  const [ix, iy] = inputNow();
  if (!S.auto) Rules.setInput(r, ix, iy);
  S.acc += dt;
  let n = 0;
  while (S.acc >= DT && n < 12) { if (S.auto) S.auto(r); Rules.step(r); S.acc -= DT; n++; if (r.events.length) { handle(r.events); r.events.length = 0; } }
  if (S.acc > DT * 12) S.acc = 0;
  // fizzing cords
  S.fizzT -= dt;
  if (S.fizzT <= 0 && r.charges.some((ch) => !ch.held)) { const lo = Math.min(...r.charges.filter((ch) => !ch.held).map((ch) => ch.fuse)); A.sfx.fizz(lo < 0.8 ? 1 : 0); S.fizzT = lo < 0.8 ? 0.1 : 0.22; }
  if (S.overT >= 0) { S.overT += dt; if (S.overT > 1.4 && S.onEnd) { const f = S.onEnd; S.onEnd = null; f(r); } }
}

// ---------- drawing ----------
function pipAnim(dt) {
  const r = S.r, p = r.pip;
  // the scarf trails behind on a spring
  const tx = p.moving ? -p.face[0] * 8 : 0, ty = p.moving ? (p.face[1] < 0 ? 6 : p.face[1] > 0 ? -2 : 3) : 4;
  S.scarfV[0] += ((tx - S.scarf[0]) * 60 - S.scarfV[0] * 9) * dt; S.scarfV[1] += ((ty - S.scarf[1]) * 60 - S.scarfV[1] * 9) * dt;
  S.scarf[0] += S.scarfV[0] * dt; S.scarf[1] += S.scarfV[1] * dt;
  if (S.wasMoving && !p.moving) S.squash = 0.5;
  S.wasMoving = p.moving;
  S.squash = Math.max(0, S.squash - dt * 3);
  S.blinkT -= dt; if (S.blinkT <= 0) { S.blink = 0.12; S.blinkT = 2 + Math.random() * 3; }
  S.blink = Math.max(0, S.blink - dt);
  S.cheer = Math.max(0, S.cheer - dt * 0.5);
}
function drawRubble(r, sprites) {
  const c = V.ctx, bx = BX();
  for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
    if (r.grid[y * COLS + x] !== Rules.RUBBLE) continue;
    let ox = 0, oy = 0;
    const bor = r.critters.find((k) => !k.dead && k.k === 'b' && Math.round(k.x) === x && Math.round(k.y) === y);
    if (bor) { ox = Math.sin(V.clock * 50) * 1.6; oy = Math.cos(V.clock * 43) * 0.8; if (Math.random() < 0.05) FX.dust(px(x), py(y) + 8, 1); }
    c.drawImage(sprites[Math.floor(hash(x * 17 + y * 31) * 4)], bx + x * CELL + ox, BY + y * CELL + oy, CELL, CELL);
    if (bor) CRITTER_ART.b(px(x), py(y), { t: bor.t, dir: bor.dir, under: true });
    if (r.has.lu && r.hidden.has(y * COLS + x) && Math.sin(V.clock * 3 + x) > 0.2) star4(px(x) + 6, py(y) - 6, 3.5, '#fff6c8', V.clock * 2);
  }
}
function drawFlames(r) {
  const c = V.ctx;
  for (const b of r.blasts) {
    const t = b.t, grow = Math.min(1, t / 0.07), end = CHARGE.flame;
    const fade = t > end - 0.18 ? Math.max(0, (end - t) / 0.18) : 1;
    const flick = 0.92 + Math.sin(t * 60 + b.id) * 0.08;
    const cx = px(b.c), cy = py(b.r);
    const layers = [['#ff7a1a', 0.86], ['#ffd23f', 0.6], ['#fff6d6', 0.3]];
    for (const [col, w] of layers) {
      const ww = CELL * w * fade * flick;
      c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = ww;
      for (const [dx, dy, n] of b.arms) {
        if (!n) continue;
        const len = (n * CELL + CELL * 0.3) * grow;
        c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + dx * len, cy + dy * len); c.stroke();
      }
      ell(cx, cy, ww * 0.68, ww * 0.68, col);
    }
    c.lineCap = 'butt';
  }
}
function drawWarnings(r) {
  const c = V.ctx, b = r.boss;
  if (b && !b.dead && b.warn) {
    if (b.kind === 'mole') {
      const k = 1 - Math.max(0, b.t) / 1.05;
      for (const [x, y] of b.warn) {
        const X = BX() + x * CELL, Y = BY + y * CELL;
        c.fillStyle = hexA('#ff4d5e', 0.12 + 0.18 * Math.abs(Math.sin(V.clock * 12))); c.fillRect(X + 1, Y + 1, CELL - 2, CELL - 2);
      }
      const cx = px(b.bx + 0.5), cy = py(b.by + 0.5);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.3; line(cx, cy, cx + Math.cos(a) * CELL * (0.3 + k * 0.75), cy + Math.sin(a) * CELL * (0.3 + k * 0.75), 2.2, OUT); }
    } else if (b.kind === 'drill' && (b.st === 'warn' || b.st === 'charge')) {
      c.save();
      for (const [x, y] of b.warn) {
        const X = BX() + x * CELL, Y = BY + y * CELL;
        c.beginPath(); c.rect(X, Y, CELL, CELL); c.save(); c.clip();
        c.fillStyle = hexA('#ffcf3a', 0.28); c.fillRect(X, Y, CELL, CELL);
        c.strokeStyle = hexA('#2a0f2c', 0.35); c.lineWidth = 5;
        const o = (V.clock * 40) % 14;
        for (let i = -3; i < 4; i++) { c.beginPath(); c.moveTo(X + i * 14 + o, Y + CELL); c.lineTo(X + i * 14 + o + CELL, Y); c.stroke(); }
        c.restore();
      }
      c.restore();
    }
  }
  for (const rk of r.rocks) {
    const k = 1 - Math.max(0, rk.t) / 1.15, x = px(rk.c), y = py(rk.r);
    ell(x, y + 6, CELL * (0.15 + k * 0.32), CELL * (0.07 + k * 0.14), hexA('#140a18', 0.25 + k * 0.4));
    if (rk.t < 0.35) { const h = rk.t / 0.35; const ry = y - h * 160; ell(x, ry, 11, 10, palOf(r.seam).rock, 2.2); }
  }
}
function drawHud(r) {
  const c = V.ctx, W = V.W;
  // lamps
  for (let i = 0; i < r.maxLives; i++) {
    const x = 16 + i * 17, y = 15, on = i < r.lives;
    if (on) glow(x, y, 10, '#ffe066', 0.5);
    roundRect(x - 5, y - 6, 10, 12, 3); c.fillStyle = on ? '#ffe066' : '#4a3a4e'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
    line(x - 3, y - 8, x + 3, y - 8, 2, '#8796a8');
  }
  // gear
  let gx = 16 + r.maxLives * 17 + 10;
  const chip = (kind, n) => { gearIcon(gx, 15, kind, 9); if (n !== undefined) label(String(n), gx + 13, 16, 11, '#fff7e8', 'left'); gx += n !== undefined ? 34 : 24; };
  const mine = r.charges.filter((ch) => ch.owner === 'pip').length;
  chip('charge', r.gear.charge - mine); chip('range', r.gear.range);
  if (r.gear.boots) chip('boots', r.gear.boots);
  if (r.gear.shove) chip('shove'); if (r.gear.plunger) chip('plunger'); if (r.gear.hat) chip('hat');
  // the chamber
  const seam = r.deep ? DEEP.name : SEAMS[r.seam].name;
  const left = Rules.alive(r);
  label(`${Rules.chamberName(r.chamber)}`, W / 2, 10, 12, '#fff7e8');
  label(`${seam} · ${(r.chamber + 1) * METRES} m${left && !r.boss ? ` · ${left} left` : ''}`, W / 2, 23, 9, '#e9d8ff');
  // the score (the buttons sit at the far right)
  label(fmt(r.score), W - 104, 15, 14, '#ffe066', 'right');
  // the boss's health, along the top wall
  const b = r.boss;
  if (b && !b.dead) {
    const w = 170, x = W / 2 - w / 2, y = BY + 6;
    roundRect(x - 2, y - 2, w + 4, 14, 6); c.fillStyle = 'rgba(16,8,20,0.8)'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    const seg = w / b.max;
    for (let i = 0; i < b.max; i++) { roundRect(x + i * seg + 1, y + 1, seg - 2, 8, 3); c.fillStyle = i < b.hp ? '#ff4d5e' : '#4a3a4e'; c.fill(); }
    label(b.name, W / 2, y + 22, 10, '#fff7e8');
  }
}
function drawStick() {
  const c = V.ctx, s = S.stick;
  if (s.on) {
    ell(s.ox, s.oy, 34, 34, 'rgba(255,247,232,0.16)'); c.lineWidth = 3; c.strokeStyle = 'rgba(42,15,44,0.55)'; c.beginPath(); c.arc(s.ox, s.oy, 34, 0, Math.PI * 2); c.stroke();
    const dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy), k = d > 30 ? 30 / d : 1;
    ell(s.ox + dx * k, s.oy + dy * k, 15, 15, '#fff7e8', 2.5);
  } else if (document.body.classList.contains('touch')) {
    const x = Math.max(56, (BX()) / 2), y = H - 70;
    c.globalAlpha = 0.45; ell(x, y, 30, 30, 'rgba(255,247,232,0.12)'); c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,247,232,0.6)'; c.beginPath(); c.arc(x, y, 30, 0, Math.PI * 2); c.stroke(); ell(x, y, 12, 12, 'rgba(255,247,232,0.7)'); c.globalAlpha = 1;
  }
}
export function drawScene(dt) {
  const r = S.r, c = V.ctx, W = V.W;
  V.clock += dt;
  FX.updateParts(dt);
  if (!r) return;
  pipAnim(dt);
  const key = seamKey(r), P = PALS[key];
  c.drawImage(backdrop(key, W, H), 0, 0, W, H);
  if (!S.layer || S.layerFor !== r.chamber || S.layerK !== V.k) { S.layer = boardLayer(r, P); S.layerFor = r.chamber; S.layerK = V.k; }
  const sh = S.shake > 0 && !V.reduced ? S.shake : S.shake * 0.3;
  S.shake = Math.max(0, S.shake - dt * 22);
  c.save();
  if (sh > 0) c.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
  c.drawImage(S.layer, BX(), BY, BOARD_W, BOARD_H);
  drawRubble(r, rubbleSprites(key, rubbleTile));
  drawWarnings(r);
  if (r.lift) lift(px(r.lift.c), py(r.lift.r), CELL, r.liftOpen, V.clock, false);
  // everything that stands, back to front
  const items = [];
  for (const q of r.pickups) items.push([q.r - 0.3, () => (q.kind === 'gear' ? (glowGear(q), gearIcon(px(q.c), py(q.r) - 2 - Math.sin(V.clock * 4 + q.c) * 2, q.gear, 11)) : ore(q.fx ? px(q.fx) : px(q.c), q.fy ? py(q.fy) : py(q.r), q.value, V.clock))]);
  for (const ch of r.charges) items.push([ch.y - 0.1, () => charge(px(ch.x), py(ch.y), { t: V.clock + ch.id, left: ch.chainT >= 0 ? 0.1 : ch.held ? 9 : ch.fuse, held: ch.held && ch.chainT < 0, owner: ch.owner })]);
  for (const b of r.boulders) items.push([b.y, () => { boulder(px(b.x), py(b.y), b.spin, P); if (b.cracked) drawCrack(px(b.x), py(b.y)); }]);
  for (const k of r.critters) {
    if (k.k === 'b' && !k.dead && Rules.cell(r, Math.round(k.x), Math.round(k.y)) === Rules.RUBBLE) continue;
    items.push([k.y + (k.k === 'm' ? 0.4 : 0), () => CRITTER_ART[k.k](px(k.x), py(k.y), { t: k.t + k.id, dir: k.dir, st: k.st, k: k.t, moving: k.p < 1, die: k.dead ? Math.min(1, k.deathT / 0.5) : 0 })]);
  }
  if (r.crew) items.push([r.crew.r, () => drawCrew(r)]);
  const b = r.boss;
  if (b && !(b.dead && b.deathT > 1.2)) items.push([b.y + 1 + (b.kind === 'queen' ? 1 : 0), () => {
    c.save(); if (b.dead) { c.globalAlpha = Math.max(0, 1 - b.deathT / 1.2); }
    const t = b.T + (b.dead ? b.deathT * 3 : 0);
    BOSS_ART[b.kind](px(b.x + 0.5) + (b.dead ? Math.sin(b.deathT * 50) * 3 : 0), py(b.y + 0.5), { t, st: b.st, k: (b.st === 'stomp' ? 0.85 : b.st === 'dig' ? 0.55 : 2.6) - b.t, dir: b.dir, hit: b.hitT > 0.5, moving: b.p < 1 }, CELL);
    c.restore();
  }]);
  const p = r.pip;
  if (r.state !== 'lift') items.push([p.y + 0.05, () => drawPip(r)]);
  items.sort((a, b2) => a[0] - b2[0]);
  for (const [, fn] of items) fn();
  if (r.state === 'lift') drawRide(r);
  drawFlames(r);
  FX.drawParts();
  c.restore();
  // a dark frame round the chamber edges
  if (S.flash > 0) { c.globalAlpha = Math.min(1, S.flash); c.fillStyle = S.flashCol; c.fillRect(0, 0, W, H); c.globalAlpha = 1; S.flash = Math.max(0, S.flash - dt * 2.5); }
  drawHud(r);
  drawStick();
  drawBanner(dt);
  if (r.state === 'lift' && r.liftT < 0.45) { c.globalAlpha = 1 - r.liftT / 0.45; c.fillStyle = '#140a18'; c.fillRect(0, HUD_H, W, H - HUD_H); c.globalAlpha = 1; }
}
function drawCrack(x, y) { const c = V.ctx; c.beginPath(); c.moveTo(x - 9, y - 9); c.lineTo(x - 2, y - 3); c.lineTo(x - 5, y + 2); c.lineTo(x + 3, y + 8); c.moveTo(x - 2, y - 3); c.lineTo(x + 6, y - 7); c.lineWidth = 2; c.lineJoin = 'round'; c.strokeStyle = OUT; c.stroke(); }
function glowGear(q) { glow(px(q.c), py(q.r), 20, '#ffe066', 0.35 + Math.sin(V.clock * 5) * 0.1); }
function drawPip(r) {
  const p = r.pip, x = px(p.x), y = py(p.y);
  if (p.dying > 0) { pipDown(x, y, 1.3 - p.dying, PIP_PAL); return; }
  if (p.safe > 0 && Math.sin(V.clock * 30) > 0.2) V.ctx.globalAlpha = 0.45;
  miner(x, y, PIP_PAL, { face: p.face, walk: p.walk, moving: p.moving, blink: S.blink > 0, scarf: S.scarf, steel: !!r.gear.hat, squash: S.squash, cheer: S.cheer > 0.5 ? 1 : 0 });
  V.ctx.globalAlpha = 1;
}
function drawCrew(r) {
  const cw = r.crew, x = px(cw.c), y = py(cw.r), pal = crewPal(cw.id);
  if (cw.state === 'hidden') { trapped(x, y, V.clock + cw.c); return; }
  if (cw.state === 'free') { miner(x, y, pal, { face: [0, 1], wave: V.clock, blink: Math.sin(V.clock * 2) > 0.95 }); label('help!', x, y - 28, 9, '#fff7e8'); return; }
  // saved: they hop off to wait by the lift
  const k = Math.min(1, cw.t / 0.9), lx = px(r.lift.c) + CELL * 0.62, ly = py(r.lift.r);
  const hx = x + (lx - x) * k, hy = y + (ly - y) * k - Math.abs(Math.sin(k * Math.PI * 3)) * 10 * (1 - k);
  miner(hx, hy, pal, { face: [k < 1 ? Math.sign(lx - x) || 1 : 0, k < 1 ? 0 : 1], moving: k < 1, walk: cw.t * 3, cheer: k >= 1 && Math.sin(V.clock * 4) > 0 ? 1 : 0, scale: 0.9, noGlow: true });
}
function drawRide(r) {
  const c = V.ctx, x = px(r.lift.c), y = py(r.lift.r), k = 1 - r.liftT / 1.7;
  const drop = Math.max(0, k - 0.3) / 0.7;
  c.save(); c.beginPath(); c.rect(x - CELL, y - CELL * 2, CELL * 2, CELL * 2.5); c.clip();
  const oy = drop * drop * CELL * 1.6;
  miner(x, y + oy - 2, PIP_PAL, { face: [0, 1], cheer: 1, scarf: S.scarf, steel: !!r.gear.hat, scale: 0.9 });
  for (let i = 1; i < 4; i++) line(x - CELL * 0.46 + (CELL * 0.92 * i) / 4, y - CELL * 0.5 + oy, x - CELL * 0.46 + (CELL * 0.92 * i) / 4, y + CELL * 0.3 + oy, 1.6, '#8796a8');
  c.restore();
  lift(x, y, CELL, true, V.clock, true);
}
function drawBanner(dt) {
  const b = S.banner; if (!b) return;
  b.t += dt;
  const life = b.boss ? 4.2 : 2.6;
  if (b.t > life) { S.banner = null; return; }
  const c = V.ctx, W = V.W, k = Math.min(1, b.t / 0.25), out = b.t > life - 0.35 ? (life - b.t) / 0.35 : 1;
  c.save(); c.globalAlpha = Math.max(0, out);
  const y = H * 0.42 - (1 - k) * 30, w = b.boss ? 420 : 300;
  roundRect(W / 2 - w / 2, y - 34, w, b.boss ? 92 : 62, 16); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = OUT; c.stroke();
  label(b.title, W / 2, y - 10, 22, '#ff6b3d');
  label(b.sub, W / 2, y + 14, 11, '#4a2a5e', 'center', 800);
  if (b.boss) { c.font = `700 11px system-ui, sans-serif`; c.fillStyle = '#2a0f2c'; c.textAlign = 'center'; wrap(b.boss, W / 2, y + 36, w - 40, 13); }
  c.restore();
}
function wrap(text, x, y, w, lh) {
  const c = V.ctx, words = text.split(' '); let lineT = '', yy = y;
  for (const wd of words) { const t = lineT ? lineT + ' ' + wd : wd; if (c.measureText(t).width > w) { c.fillText(lineT, x, yy); lineT = wd; yy += lh; } else lineT = t; }
  if (lineT) c.fillText(lineT, x, yy);
}

// ---------- the title ----------
export function drawMenuScene(dt) {
  V.clock += dt; S.menuT += dt;
  FX.updateParts(dt);
  drawCamp(V.W, H, S.menuT, { crew: SAVE.crew, reached: Math.min(4, Math.max(stops(SAVE), Math.floor(Math.min(SAVE.deepest, 16) / 4))), wave: true });
  FX.drawParts();
}

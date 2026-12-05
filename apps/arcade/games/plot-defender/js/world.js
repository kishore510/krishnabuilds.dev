// Runs a plot: steps the rules, turns their events into sound, pictures and
// hints, and draws the field, the pests, the helpers and the HUD strip.
import { V, OUT, ell, line, roundRect, label, hexA, mix, clamp, glow } from './gfx.js';
import { W, DT, HUD_H, DOCK_H, FIELD_W, FIELD_H, HELPERS, PESTS, SEASONS, HINTS, PLOTS } from './data.js';
import * as R from './rules.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { app, SAVE, persist } from './save.js';
import { PEST_ART, HELPER_ART, drawPlant, drawVeg, drawHedgehog, drawCat, drawBee, CROP_BY_ID } from './art.js';
import { fieldCanvas, weatherStep, weatherDraw, drawSurround } from './scenery.js';

export const S = {
  G: null, sel: null, fz: 1, fx: 0, fy: HUD_H, shake: 0, flash: 0, banner: null, acc: 0,
  hills: [], lostWave: 0, knockedWave: 0, endT: 0, onEnd: null, onDock: null, hint: null, toast: null,
  pounces: [], stings: [], sprays: [],
};
const fmt = (n) => Number(n).toLocaleString('en-GB');

// ---------- layout: the field is 360 x 520, zoomed down only if the screen is short ----------
export function layout() {
  const avail = V.H - HUD_H - DOCK_H;
  S.fz = Math.min(1, avail / FIELD_H);
  S.fx = (W - FIELD_W * S.fz) / 2;
  S.fy = HUD_H + Math.max(0, (avail - FIELD_H * S.fz) / 2);
}
export const toField = (x, y) => ({ x: (x - S.fx) / S.fz, y: (y - S.fy) / S.fz });

// ---------- start / end ----------
export function startPlot(plotId, unlocked, seed) {
  S.G = R.newGame({ plot: plotId, seed: seed || Math.floor(Math.random() * 1e9), unlocked });
  S.sel = null; S.shake = 0; S.flash = 0; S.banner = null; S.acc = 0; S.hills = []; S.endT = 0;
  S.lostWave = 0; S.knockedWave = 0; S.pounces = []; S.stings = []; S.sprays = [];
  FX.clearParts();
  layout();
  const plot = S.G.plot;
  A.startSong(plot.rain ? 'rain' : SEASONS[plot.season].song, 'game', musicLevel);
  banner(plot.name, SEASONS[plot.season].name + (plot.rain ? ' · rain' : ''), 2.2);
}
function musicLevel() {
  const G = S.G; if (!G) return 0;
  if (G.phase !== 'wave') return 0;
  let L = 1;
  if (G.pests.length >= 6 || G.pests.some((p) => PESTS[p.type].boss)) L = 2;
  if (S.lostWave === 0 && S.knockedWave >= 6) L = 3;
  return L;
}
function banner(text, sub, t) { S.banner = { text, sub, t: t || 1.6, max: t || 1.6 }; }

// hints show once each, one at a time
export function hint(key) {
  if (SAVE.hintsSeen[key] || !HINTS[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  S.onHint && S.onHint(HINTS[key]);
}

// ---------- update ----------
let sndT = {};
const every = (k, s) => { const t = V.t; if ((sndT[k] || 0) > t) return false; sndT[k] = t + s; return true; };
export function update(dt) {
  const G = S.G; if (!G) return;
  V.t += dt;
  if (!G.over) {
    S.acc += dt * app.speed;
    let n = 0;
    while (S.acc >= DT && n < 8) { R.step(G); S.acc -= DT; n++; handleEvents(); if (G.over) break; }
    if (n >= 8) S.acc = 0;
  } else {
    S.endT += dt;
    if (S.endT > 1.6 && S.onEnd) { const f = S.onEnd; S.onEnd = null; f(); }
  }
  FX.updateParts(dt);
  weatherStep(dt, SEASONS[G.plot.season], FIELD_W, FIELD_H, G.plot.rain);
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 2.5);
  if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 3);
  if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
  for (const h of S.hills) h.life -= dt * 0.25;
  S.hills = S.hills.filter((h) => h.life > 0);
  for (const arr of [S.stings, S.sprays]) for (let i = arr.length - 1; i >= 0; i--) { arr[i].t -= dt; if (arr[i].t <= 0) arr.splice(i, 1); }
  // molehills follow the digging moles
  for (const p of G.pests) if (p.state === 'dig' && (!p.lastHill || Math.hypot(p.x - p.lastHill.x, p.y - p.lastHill.y) > 22)) {
    p.lastHill = { x: p.x + (Math.random() - 0.5) * 6, y: p.y + (Math.random() - 0.5) * 6, life: 1 };
    S.hills.push(p.lastHill); if (every('hill', 0.25)) A.sfx.molehill();
  }
}
function shake(a) { if (!V.reduced) S.shake = Math.max(S.shake, a); }
function handleEvents() {
  const G = S.G;
  for (const e of G.events) {
    switch (e.e) {
      case 'place': A.sfx.place(e.kind); FX.ring(e.x, e.y, '#fff7e8'); FX.burst(e.x, e.y + 6, '#8a5a2a', 10, 0.6); hint('upgrade'); break;
      case 'upgrade': A.sfx.upgrade(e.lv); FX.ring(e.x, e.y, '#ffd23f', true); for (let i = 0; i < 6; i++) FX.sparks(e.x, e.y, '#ffd23f', 1); FX.popText(e.x, e.y - 22, 'Level ' + e.lv, '#ffd23f', 13); break;
      case 'sell': A.sfx.sell(); FX.burst(e.x, e.y, '#8a5a2a', 14, 0.8); FX.popText(e.x, e.y - 16, '+' + e.value, '#ffe08a', 13); break;
      case 'wave': {
        S.lostWave = 0; S.knockedWave = 0;
        A.sfx.wave(e.boss);
        banner(G.endless ? 'Wave ' + (e.i + 1) : 'Wave ' + (e.i + 1) + ' of ' + G.waveCount, e.boss ? 'Old Brock is coming!' : null, 1.5);
        const pre = R.wavePreview(G, e.i);
        for (const t of Object.keys(pre)) if (!SAVE.seen[t]) { SAVE.seen[t] = true; persist(); if (HINTS[t]) hint(t); }
        if (e.i === 1) hint('speed');
        break;
      }
      case 'spawn':
        if (e.type === 'pigeon' && every('coo', 1.6)) A.sfx.coo();
        if (e.type === 'mouse' && every('squeak', 0.5)) A.sfx.squeak();
        if (e.boss) { A.sfx.badger(); shake(0.6); }
        break;
      case 'munch': if (every('munch', 0.3)) A.sfx.munch(); FX.burst(e.x, e.y, '#8a5a2a', 4, 0.4); if (e.type !== 'mole') FX.comic(e.x, e.y - 16, 'munch', '#e05a2a'); break;
      case 'grab': {
        A.sfx.grab(); FX.popText(e.x, e.y - 18, '-' + e.n, '#ff5a5a', 14);
        FX.leaves(e.x, e.y, (CROP_BY_ID[e.crop] || {}).leaf || '#5fbf3a', 5, true);
        if (e.type !== 'mole') hint('thief');
        break;
      }
      case 'dive': FX.burst(e.x, e.y, '#6a3c22', 12, 0.7); break;
      case 'hit': if (every('hit', 0.07)) A.sfx.hit(); FX.burst(e.x, e.y, '#fff7e8', 2, 0.4); break;
      case 'pop': {
        S.knockedWave++;
        A.sfx.pop(e.type); FX.burst(e.x, e.y, PEST_COL[e.type], e.boss ? 40 : 12, e.boss ? 1.4 : 1);
        FX.popText(e.x + 8, e.y - 14, '+' + e.reward, '#ffd23f', e.boss ? 18 : 12);
        if (!e.carried && (e.boss || Math.random() < 0.3)) FX.comic(e.x, e.y - 18, e.boss ? 'big' : 'pop', '#7a3ab8');
        if (e.boss) { shake(1); S.flash = 0.6; }
        break;
      }
      case 'saved': A.sfx.saved(); FX.vegHome(e.x, e.y, e.tx, e.ty, e.crop); FX.comic(e.x, e.y - 20, 'saved', '#2a9a4a'); hint('saved'); break;
      case 'lost': S.lostWave += e.n; A.sfx.lost(); FX.popText(clamp(e.x, 30, 330), clamp(e.y, 30, 500), 'Lost ' + e.n + '!', '#ff5a5a', 15); shake(0.25); break;
      case 'spray': if (every('spray' + e.spot, 0.1)) A.sfx.spray(); FX.splash(e.x, e.y - 8, e.r * 0.5); S.sprays.push({ x: e.x, y: e.y, r: e.r, t: 0.45, max: 0.45 }); break;
      case 'flap': if (every('flap', 0.15)) A.sfx.flap(); FX.ring(e.x, e.y, hexA('#ffffff', 0.8)); if (e.birds && Math.random() < 0.3) FX.comic(e.x, e.y - 30, 'flap', '#3f8cff'); break;
      case 'pounce': A.sfx.pounce(); FX.comic(e.tx, e.ty - 18, 'bonk', '#ff8a1f'); break;
      case 'sting': if (every('sting', 0.12)) A.sfx.sting(); S.stings.push({ x0: G.spots[e.spot].x, y0: G.spots[e.spot].y - 6, x: e.x, y: e.y, t: 0.3, max: 0.3 }); break;
      case 'nibble': if (every('nib', 0.1)) A.sfx.nibble(); FX.burst(e.x, e.y, '#fff7e8', 3, 0.5); break;
      case 'cleared':
        A.sfx.cleared(); banner(S.lostWave === 0 ? 'Not a leaf lost!' : 'Wave cleared', '+' + e.bonus + ' compost', 1.8);
        if (S.lostWave === 0) FX.confetti(W);
        if (G.wave === 0) hint('early');
        break;
      case 'early': A.sfx.early(); FX.popText(W / 2, FIELD_H - 30, '+' + e.bonus + ' compost for starting early', '#ffd23f', 12); break;
      case 'regrow': A.sfx.regrow(); FX.leaves(e.x, e.y, '#7ed957', 6, true); break;
      case 'over': if (e.how === 'done') { A.sfx.win(); FX.confetti(W); } else { A.sfx.stripped(); shake(0.6); } A.fadeSong(1.6); break;
    }
  }
  G.events.length = 0;
  if (S.onDock) S.onDock();
}
const HSC = 1.35, PSC = 1.3; // helpers and pests read bigger than their hit circles
const PEST_COL = { rabbit: '#b98a5e', pigeon: '#8a9cb8', slug: '#c9764a', mouse: '#a88a70', mole: '#3a3346', badger: '#8a8a92' };

// ---------- drawing ----------
export function drawScene(opts) {
  const c = V.ctx, G = S.G, Sea = SEASONS[G.plot.season], menu = opts && opts.menu;
  drawSurround(Sea, W, V.H, S.fy, FIELD_H, S.fz, S.fx);
  c.save();
  if (S.shake > 0) c.translate((Math.random() - 0.5) * 8 * S.shake, (Math.random() - 0.5) * 8 * S.shake);
  c.translate(S.fx, S.fy); c.scale(S.fz, S.fz);
  const scale = S.fz * (V.scale || 1) * (V.dpr || 1);
  c.drawImage(fieldCanvas(G, scale), 0, 0, FIELD_W, FIELD_H);
  drawWorld(menu);
  c.restore();
  if (!menu) drawHud();
  if (S.flash > 0) { c.fillStyle = hexA('#ffffff', S.flash * 0.5); c.fillRect(0, 0, W, V.H); }
}
function drawWorld(menu) {
  const c = V.ctx, G = S.G, t = V.t, pulse = A.pulse(), Sea = SEASONS[G.plot.season];
  // molehills
  for (const h of S.hills) { c.globalAlpha = clamp(h.life * 2, 0, 1); ell(h.x, h.y, 7, 4.5, '#7a4a2a', 1.2); ell(h.x - 1, h.y - 1.5, 3, 1.5, '#9a6a40'); }
  c.globalAlpha = 1;
  // selected spot: its range
  if (S.sel != null) {
    const s = G.spots[S.sel];
    const r = s.h ? HELPERS[s.h.kind].lv[s.h.lv - 1].r : 0;
    if (r) { c.fillStyle = hexA('#ffffff', 0.14); c.beginPath(); c.arc(s.x, s.y, r, 0, Math.PI * 2); c.fill(); c.setLineDash([5, 5]); c.lineWidth = 2; c.strokeStyle = hexA('#ffffff', 0.8); c.stroke(); c.setLineDash([]); }
    c.lineWidth = 3; c.strokeStyle = '#ffd23f'; c.beginPath(); c.arc(s.x, s.y, 17 + pulse * 2, 0, Math.PI * 2); c.stroke();
  }
  // empty spots you could plant on
  const cheapest = Math.min(...G.unlocked.map((k) => HELPERS[k].cost));
  for (const s of G.spots) if (!s.h && S.sel !== s.i) {
    const can = G.compost >= cheapest && !G.over;
    c.globalAlpha = can ? 0.55 + pulse * 0.35 : 0.25;
    line(s.x - 5, s.y, s.x + 5, s.y, 2.5, '#fff7e8'); line(s.x, s.y - 5, s.x, s.y + 5, 2.5, '#fff7e8');
    c.globalAlpha = 1;
  }
  // beds and the barrow
  for (const b of G.beds) drawBed(b, t, pulse);
  drawBarrow(G.barrow, t);
  // sprays under everything that moves
  for (const sp of S.sprays) { const k = 1 - sp.t / sp.max; c.globalAlpha = (1 - k) * 0.35; c.fillStyle = '#9fe0ff'; c.beginPath(); c.arc(sp.x, sp.y, sp.r * (0.4 + k * 0.6), 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; }
  // helpers and pests, sorted by y so nearer things overlap further ones
  const things = [];
  for (const s of G.spots) if (s.h) things.push({ y: s.y, f: () => drawHelper(s, t, pulse) });
  for (const p of G.pests) things.push({ y: p.state === 'fly' || p.state === 'flyoff' ? 9999 + p.y : p.y, f: () => drawPest(p, t) });
  for (const s of G.spots) if (s.h && s.h.kind === 'hedgehog') things.push({ y: s.h.hy + 1, f: () => { c.save(); c.translate(s.h.hx, s.h.hy); c.scale(HSC, HSC); drawHedgehog({ t, face: s.h.face, busy: s.h.busy, anim: s.h.anim }); c.restore(); } });
  things.sort((a, b) => a.y - b.y);
  for (const th of things) th.f();
  // pounces in the air and bee stings
  for (const s of G.spots) if (s.h && s.h.kind === 'tomcat' && s.h.anim > 0) {
    const k = 1 - s.h.anim / 0.45, j = Math.sin(k * Math.PI), x = s.x + (s.h.tx - s.x) * j, y = s.y + (s.h.ty - s.y) * j - j * 26;
    c.save(); c.translate(x, y); c.scale(HSC, HSC); c.rotate((s.h.tx > s.x ? 1 : -1) * (0.6 - k)); drawCat(t, s.h.tx >= s.x ? 1 : -1, 0.6, s.h.lv, 0.6); c.restore();
  }
  for (const st of S.stings) { const k = 1 - st.t / st.max; drawBee(st.x0 + (st.x - st.x0) * k + Math.sin(k * 9) * 4, st.y0 + (st.y - st.y0) * k, t); }
  // wave preview at the gates while you get ready
  if (!menu && G.phase === 'prep' && !G.over && G.wave + 1 < G.waveCount) drawGatePreview(G, t);
  weatherDraw(Sea, G.plot.rain);
  if (menu) return;
  FX.drawParts();
  if (S.banner) drawBanner();
}
function drawBed(b, t, pulse) {
  const c = V.ctx, n = b.veg, slots = [[-8, -4], [8, -4], [0, 1], [-8, 6], [8, 6]];
  const wob = b.wob ? Math.sin(b.wob * 30) * b.wob * 2 : 0;
  for (let i = 0; i < Math.min(n, slots.length); i++) {
    const [dx, dy] = slots[i];
    c.save(); c.translate(b.x + dx + wob, b.y + dy + 3); drawPlant(b.crop, Math.sin(t * 2 + i + b.i) * 0.6 + pulse * 0.4, 0.95); c.restore();
  }
  if (n > slots.length) label('+' + (n - slots.length), b.x + 14, b.y - 12, 9, '#fff7e8');
  if (n <= 0) { c.globalAlpha = 0.5; label('empty', b.x, b.y, 8, '#fff7e8'); c.globalAlpha = 1; }
}
function drawBarrow(b, t) {
  const c = V.ctx;
  c.save(); c.translate(b.x, b.y);
  ell(0, 12, 18, 4, hexA(OUT, 0.22));
  line(-14, 2, -22, 10, 3, '#8a5a2a'); line(-10, 6, -12, 13, 2.5, '#5a3a1a');
  ell(12, 9, 5, 5, '#3a3a3a', 1.4); ell(12, 9, 2, 2, '#9a9a9a');
  c.beginPath(); c.moveTo(-16, -2); c.lineTo(16, -2); c.lineTo(12, 8); c.lineTo(-12, 8); c.closePath(); c.fillStyle = '#4f8ad8'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
  const mixC = ['carrot', 'lettuce', 'pumpkin', 'strawberry', 'beetroot', 'peas'];
  for (let i = 0; i < Math.min(b.veg, 6); i++) { c.save(); c.translate(-10 + (i % 3) * 10, -5 - Math.floor(i / 3) * 6); c.rotate((i - 2) * 0.3); drawVeg(mixC[i], 8); c.restore(); }
  c.restore();
}
function drawHelper(s, t, pulse) {
  const c = V.ctx, h = s.h, k = HELPERS[h.kind];
  c.save(); c.translate(s.x, s.y);
  const bob = pulse * 0.04;
  c.scale(HSC * (1 + bob), HSC * (1 - bob));
  HELPER_ART[h.kind]({ t, lv: h.lv, anim: h.anim > 0 ? h.anim : 0, face: h.face, busy: h.busy });
  c.restore();
  // a sprinkler's water arcs
  if (h.kind === 'sprinkler' && h.anim > 0) {
    const a = h.anim / 0.45, r = k.lv[h.lv - 1].r * (1 - a);
    c.strokeStyle = hexA('#9fe0ff', a * 0.8); c.lineWidth = 2; c.beginPath(); c.arc(s.x, s.y, r, 0, Math.PI * 2); c.stroke();
  }
}
function drawPest(p, t) {
  const c = V.ctx, def = PESTS[p.type];
  const air = p.state === 'fly' || p.state === 'flyoff';
  const facing = Math.cos(p.ang) < -0.1 ? -1 : 1;
  c.save(); c.translate(p.x, p.y); c.scale(def.boss ? 1.15 : PSC, def.boss ? 1.15 : PSC);
  if (p.type === 'pigeon' && air) { c.save(); c.translate(0, 18); ell(0, 0, 9, 3, hexA(OUT, 0.15)); c.restore(); c.translate(0, -14); }
  if (p.type !== 'mole') c.scale(facing, 1);
  PEST_ART[p.type]({ t: t + p.seed, state: p.state, hit: p.hitT > 0 ? p.hitT / 0.12 : 0, carry: p.carry ? (p.src ? p.src.crop : 'barrow') : null, slow: p.slowT > 0, eat: p.state === 'eat' ? 1 - p.eatT / def.eat : 0, pe: p.seed });
  c.restore();
  // eating: a ring that fills
  if (p.state === 'eat') {
    const k = 1 - p.eatT / def.eat;
    c.lineWidth = 3; c.strokeStyle = hexA(OUT, 0.5); c.beginPath(); c.arc(p.x, p.y - def.r * PSC - 12, 5, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = '#ff5a5a'; c.beginPath(); c.arc(p.x, p.y - def.r * PSC - 12, 5, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke();
  }
  // health
  if (p.hp < p.max && p.state !== 'dig') {
    const w = def.boss ? 40 : 18, y = p.y - def.r * PSC - (air ? 26 : 8) - (p.state === 'eat' ? 10 : 0);
    roundRect(p.x - w / 2 - 1, y - 2.5, w + 2, 5, 2); c.fillStyle = OUT; c.fill();
    c.fillStyle = p.hp / p.max > 0.4 ? '#7ae582' : '#ffb03f'; c.fillRect(p.x - w / 2, y - 1.5, w * clamp(p.hp / p.max, 0, 1), 3);
  }
  // a thief: a little red marker
  if (p.carry) { const y = p.y - def.r - (air ? 40 : 22); label('!', p.x, y + Math.sin(t * 10) * 1.5, 12, '#ff5a5a'); }
}
function drawGatePreview(G, t) {
  const pre = R.wavePreview(G, G.wave + 1), kinds = Object.keys(pre);
  for (const gt of G.M.gates) {
    const x = clamp(gt.c * 40 + 20, 40, FIELD_W - 40 - (kinds.length - 1) * 30), y = gt.r === 0 ? 24 : gt.r * 40 + 20;
    const w = kinds.length * 30 + 8;
    roundRect(x - 19, y - 16, w, 30, 9); V.ctx.fillStyle = hexA('#fff7e8', 0.92); V.ctx.fill(); V.ctx.lineWidth = 2; V.ctx.strokeStyle = OUT; V.ctx.stroke();
    kinds.forEach((k, i) => {
      V.ctx.save(); V.ctx.translate(x - 5 + i * 30, y - 2 + Math.sin(t * 3 + i) * 1); const sc = k === 'badger' ? 0.4 : k === 'mouse' ? 0.9 : 0.62; V.ctx.scale(sc, sc);
      PEST_ART[k]({ t: t + i, state: k === 'mole' ? 'eat' : 'walk', hit: 0, carry: null, eat: 1, pe: i }); V.ctx.restore();
      label('' + pre[k], x + 6 + i * 30, y + 8, 9, '#fff7e8');
    });
  }
}
function drawBanner() {
  const b = S.banner, k = 1 - b.t / b.max, a = Math.min(1, Math.min(k * 6, b.t * 3));
  const c = V.ctx; c.save(); c.globalAlpha = a; c.translate(FIELD_W / 2, 150); const sc = k < 0.12 ? 0.7 + k * 2.5 : 1; c.scale(sc, sc);
  roundRect(-130, -26, 260, b.sub ? 60 : 46, 14); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = OUT; c.stroke();
  label(b.text, 0, -4, 22, '#ff8a1f');
  if (b.sub) label(b.sub, 0, 20, 12, '#fff7e8');
  c.restore();
}
function drawHud() {
  const c = V.ctx, G = S.G;
  c.fillStyle = '#2a0f2c'; c.fillRect(0, 0, W, HUD_H);
  c.fillStyle = '#3b1a3e'; c.fillRect(0, HUD_H - 4, W, 4);
  // harvest: a basket and a bar
  const home = R.vegHome(G), pct = G.total ? home / G.total : 0;
  c.save(); c.translate(20, 23); drawVeg('barrow', 13); c.restore();
  label(home + '/' + G.total, 58, 15, 13, '#fff7e8');
  roundRect(36, 27, 46, 8, 4); c.fillStyle = '#4a2a4e'; c.fill();
  const RIB = [[0.85, '#ff3d55'], [0.6, '#3f8cff'], [0.35, '#ffd23f'], [0, '#9a9a9a']];
  const col = RIB.find(([m]) => pct >= m)[1];
  roundRect(36, 27, 46 * pct, 8, 4); c.fillStyle = col; c.fill();
  for (const [m] of RIB) if (m > 0) line(36 + 46 * m, 26, 36 + 46 * m, 36, 1.4, '#fff7e8');
  // compost
  c.save(); c.translate(110, 23); ell(0, 3, 10, 6, '#6a3c22', 1.5); ell(-3, 0, 4, 3, '#8a5a2a'); ell(3, -1, 3, 2.5, '#5fbf3a'); c.restore();
  label(fmt(G.compost), 126, 23, 16, '#ffd23f', 'left');
  // wave
  const wv = G.wave < 0 ? 0 : G.wave + 1;
  label(G.endless ? 'Wave ' + wv : 'Wave ' + wv + '/' + G.waveCount, 232, 23, 13, '#fff7e8');
}

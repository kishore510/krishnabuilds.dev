// The mission screen: the savanna region seen from the same top-down camera
// as the park, the jeep, the animals, fire, mud and the trail; the thumb
// stick and the action button; the strip along the top; and the sparkle and
// sound for what happens. The rules are in mission.js.
import { V, OUT, rrect, text, ell, canvas, clamp } from './gfx.js';
import { PAL, SPECIES, MISSIONS } from './data.js';
import { drawAnimal } from './beasts.js';
import { drawJeep, winchPoint } from './jeep.js';
import { sceneSprite } from './scenery.js';
import * as FX from './fx.js';
import * as A from './audio.js';
import { fireX, riverX, freshness, inGreen, inRange, WINCH, TRACK, FIRE, JEEP } from './mission.js';

const $ = (id) => document.getElementById(id);
export const MV = { m: null, cam: { x: 0, y: 0, z: 1 }, shake: 0, smoke: [], pattern: null, patches: [], tufts: [], cracks: [], embers: [], intro: 0, endT: 0, stick: null, act: false, press: false, keys: new Set(), lastHud: '' };
const SUN = { x: 0.45, len: 8, alpha: 0.22 };
const GROUND = { fire: ['#e2b25a', '#c9963e', '#f0cf7e'], mud: ['#e0b65e', '#c49440', '#f1d28a'], track: ['#d2b45c', '#9a9a3e', '#e6cf86'] };

// ---------- setting up ----------
export function setupMission(m) {
  MV.m = m; MV.smoke = []; MV.intro = 1.6; MV.endT = 0; MV.shake = 0; MV.press = false; MV.act = false;
  const [base, dark, light] = GROUND[m.type], r = m.r;
  // a tile of ground texture: dots and little grass marks, at twice the detail
  const k = canvas(512, 512), c = k.getContext('2d');
  c.scale(2, 2); c.fillStyle = base; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { c.fillStyle = i % 3 ? dark : light; c.globalAlpha = 0.35 + r() * 0.3; c.beginPath(); c.ellipse(r() * 256, r() * 256, 1 + r() * 1.6, 0.8 + r(), 0, 0, Math.PI * 2); c.fill(); }
  c.globalAlpha = 0.55; c.strokeStyle = dark; c.lineWidth = 1.1; c.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const x = r() * 256, y = r() * 256; c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x - 4, y - 5); c.moveTo(x, y); c.lineTo(x, y - 6); c.moveTo(x + 3, y); c.lineTo(x + 4, y - 5); c.stroke(); }
  c.globalAlpha = 1;
  MV.pattern = V.ctx.createPattern(k, 'repeat');
  MV.pattern.setTransform?.(new DOMMatrix().scale(0.5, 0.5));
  MV.patches = [];
  for (let i = 0; i < (m.w * m.h) / 26000; i++) MV.patches.push({ x: r() * m.w, y: r() * m.h, rx: 40 + r() * 90, ry: 20 + r() * 40, col: r() < 0.5 ? dark : light, a: 0.14 + r() * 0.14 });
  MV.tufts = [];
  for (const g of m.tall) { const n = Math.round((g.rx * g.ry) / 160); for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()); MV.tufts.push({ x: g.x + Math.cos(a) * g.rx * d, y: g.y + Math.sin(a) * g.ry * d, h: 7 + r() * 6, v: r() * 6 }); } }
  MV.tufts.sort((p, q) => p.y - q.y);
  MV.cracks = [];
  if (m.mud) for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, d0 = 0.92 + r() * 0.1, pts = []; let x = m.mud.x + Math.cos(a) * m.mud.rx * d0, y = m.mud.y + Math.sin(a) * m.mud.ry * d0; pts.push([x, y]); for (let s = 0; s < 3; s++) { x += Math.cos(a + (r() - 0.5)) * 14; y += Math.sin(a + (r() - 0.5)) * 10; pts.push([x, y]); } MV.cracks.push(pts); }
  MV.embers = [];
  for (let i = 0; i < 70; i++) MV.embers.push({ dx: -r() * 120, y: r() * m.h, v: r() * 6 });
  const j = m.jeep; MV.cam = { x: j.x, y: j.y, z: zoom() };
  clampCam();
}
const zoom = () => Math.max(1, Math.min(V.w / 915, V.h / 412)) * 1.02;
function clampCam() {
  const m = MV.m, c = MV.cam; c.z = zoom();
  const hw = V.w / c.z / 2, hh = V.h / c.z / 2;
  c.x = m.w < hw * 2 ? m.w / 2 : clamp(c.x, hw, m.w - hw);
  c.y = m.h < hh * 2 ? m.h / 2 : clamp(c.y, hh - 30 / c.z, m.h - hh);
}
export function followCam(dt) {
  const m = MV.m, j = m.jeep, c = MV.cam;
  const look = Math.min(1, j.speed / JEEP.max) * 90;
  let tx = j.x + Math.cos(j.h) * look, ty = j.y + Math.sin(j.h) * look * 0.7;
  // in a fire, keep the herd in view too; in the mud, the calf
  if (m.type === 'fire') { const live = m.beasts.filter((a) => !a.lost && !a.safe); if (live.length) { const cx = live.reduce((s, a) => s + a.x, 0) / live.length, cy = live.reduce((s, a) => s + a.y, 0) / live.length; tx = tx * 0.6 + cx * 0.4; ty = ty * 0.6 + cy * 0.4; } }
  if (m.type === 'mud' && m.stage !== 'drive') { tx = (j.x + m.calf.x) / 2; ty = (j.y + m.calf.y) / 2 + 10; }
  c.x += (tx - c.x) * Math.min(1, dt * 3); c.y += (ty - c.y) * Math.min(1, dt * 3);
  clampCam();
}

// ---------- input: a floating thumb stick on the left, the action button on the right ----------
export function missionInput() {
  let x = 0, y = 0;
  if (MV.stick) { x = MV.stick.dx; y = MV.stick.dy; }
  const K = MV.keys;
  if (K.has('ArrowLeft') || K.has('KeyA')) x -= 1; if (K.has('ArrowRight') || K.has('KeyD')) x += 1;
  if (K.has('ArrowUp') || K.has('KeyW')) y -= 1; if (K.has('ArrowDown') || K.has('KeyS')) y += 1;
  const press = MV.press; MV.press = false;
  return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), act: MV.act || K.has('Space'), press };
}
export function bindMissionInput() {
  const root = $('mission'), base = $('stick'), knob = $('knob'), btn = $('mact');
  const R = () => 46 * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1);
  const home = () => { base.style.left = ''; base.style.top = ''; base.classList.remove('on'); knob.style.transform = ''; };
  root.addEventListener('pointerdown', (e) => {
    if (!MV.m || e.target.closest('button') || MV.stick) return;
    if (e.clientX > V.w * 0.55) return;
    e.preventDefault();
    root.setPointerCapture(e.pointerId);
    MV.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0 };
    base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.classList.add('on');
    A.initAudio();
  });
  root.addEventListener('pointermove', (e) => {
    const s = MV.stick; if (!s || e.pointerId !== s.id) return;
    let dx = e.clientX - s.ox, dy = e.clientY - s.oy; const d = Math.hypot(dx, dy), r = R();
    if (d > r) { dx *= r / d; dy *= r / d; }
    s.dx = dx / r; s.dy = dy / r;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const up = (e) => { if (MV.stick && e.pointerId === MV.stick.id) { MV.stick = null; home(); } };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); btn.setPointerCapture(e.pointerId); MV.act = true; MV.press = true; btn.classList.add('down'); A.initAudio(); });
  const rel = () => { MV.act = false; btn.classList.remove('down'); };
  btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel);
  window.addEventListener('keydown', (e) => { if (!MV.m || !document.body.classList.contains('mission')) return; if (e.code === 'Space') { if (!MV.keys.has('Space')) MV.press = true; e.preventDefault(); } MV.keys.add(e.code); });
  window.addEventListener('keyup', (e) => MV.keys.delete(e.code));
}
export function releaseInput() { MV.stick = null; MV.act = false; MV.press = false; MV.keys.clear(); $('stick').classList.remove('on'); $('knob').style.transform = ''; }

// ---------- sound and sparkle for what happened ----------
const youngOf = (m) => SPECIES[m.species].young;
export function missionEvents(m) {
  for (const e of m.events.splice(0)) {
    switch (e.kind) {
      case 'safe': FX.pop(e.x, e.y - 30, 'Safe!', '#7fc24a'); FX.sparkle(e.x, e.y - 14, 5); A.sfx.coin(); break;
      case 'lost': FX.pop(e.x, e.y - 30, 'Ran off!', '#ffb4a6'); A.sfx.no(); break;
      case 'freeze': A.call(m.species); break;
      case 'calm': FX.heart(e.x, e.y - 10); FX.pop(e.x, e.y - 34, 'Calm now', '#fff6df'); A.sfx.open(); break;
      case 'horn': FX.ring(e.x, e.y, '#fff6df'); A.horn(); break;
      case 'hook': FX.pop(e.x, e.y - 40, 'Hooked on!', '#fff6df'); A.sfx.fence(); break;
      case 'warn': FX.pop(e.x, e.y - 50, 'Thrashing!', '#ffd84a'); A.call(m.species); break;
      case 'surge': if (!V.calm) MV.shake = Math.max(MV.shake, 0.15); break;
      case 'slip': FX.pop(e.x, e.y - 40, 'Slipped!', '#ffb4a6'); FX.puff(e.x, e.y, 8, '#8a5a32'); A.slip(); if (!V.calm) MV.shake = 0.35; break;
      case 'free': FX.pop(e.x, e.y - 50, 'Free!', '#7fc24a'); FX.sparkle(e.x, e.y - 20, 10); FX.puff(e.x, e.y, 12, '#8a5a32'); A.call(m.species); break;
      case 'spot': FX.pop(e.x, e.y - 50, 'There!', '#fff6df'); A.call(m.species); break;
      case 'look': FX.ring(e.x, e.y, '#fff6df'); A.sfx.open(); break;
      case 'bolt': FX.pop(e.x, e.y - 44, 'Too close!', '#ffb4a6'); A.call(m.species); break;
      case 'dart': A.dart(); break;
      case 'hit': FX.pop(e.x, e.y - 44, 'Got it!', '#7fc24a'); FX.sparkle(e.x, e.y - 20, 6); A.sfx.place(); break;
      case 'miss': FX.pop(e.x, e.y - 44, e.why === 'close' ? 'Too close!' : e.why === 'moving' ? 'Hold still!' : 'Out of range', '#ffb4a6'); A.sfx.no(); break;
      case 'far': FX.pop(e.x, e.y - 44, 'Get closer', '#fff6df'); A.sfx.no(); break;
      case 'bump': FX.puff(e.x, e.y, 5, '#e9cf98'); A.bump(); if (!V.calm) MV.shake = Math.max(MV.shake, 0.12); break;
      case 'thump': FX.puff(e.x, e.y, 6, '#e9cf98'); A.sfx.thud(); if (!V.calm) MV.shake = Math.max(MV.shake, 0.22); break;
      case 'won': A.fanfare(); break;
      case 'lost-mission': A.sad(); break;
    }
  }
}

// ---------- drawing ----------
export function drawMission(dt) {
  const m = MV.m, c = V.ctx, cam = MV.cam;
  V.sun = SUN;
  c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  c.fillStyle = GROUND[m.type][0]; c.fillRect(0, 0, V.w, V.h);
  MV.shake = Math.max(0, MV.shake - dt);
  const sx = MV.shake ? (Math.random() - 0.5) * MV.shake * 22 : 0, sy = MV.shake ? (Math.random() - 0.5) * MV.shake * 22 : 0;
  c.save();
  c.translate(V.w / 2 + sx, V.h / 2 + sy); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
  const view = { x0: cam.x - V.w / 2 / cam.z - 40, x1: cam.x + V.w / 2 / cam.z + 40, y0: cam.y - V.h / 2 / cam.z - 40, y1: cam.y + V.h / 2 / cam.z + 100 };
  const inV = (x, y, pad = 0) => x > view.x0 - pad && x < view.x1 + pad && y > view.y0 - pad && y < view.y1 + pad;
  c.fillStyle = MV.pattern; c.fillRect(Math.max(0, view.x0), Math.max(0, view.y0), Math.min(m.w, view.x1) - Math.max(0, view.x0), Math.min(m.h, view.y1) - Math.max(0, view.y0));
  for (const p of MV.patches) if (inV(p.x, p.y, 130)) { c.globalAlpha = p.a; ell(c, p.x, p.y, p.rx, p.ry, p.col); }
  c.globalAlpha = 1;
  // the region's edge: darker scrub beyond
  c.lineWidth = 6; c.strokeStyle = 'rgba(42,15,44,0.18)'; c.strokeRect(0, 0, m.w, m.h);
  if (m.type === 'fire') groundFire(c, m, view);
  if (m.type === 'mud') groundMud(c, m);
  if (m.type === 'track') groundTrack(c, m, view);
  // tall grass
  c.lineCap = 'round';
  for (const g of MV.tufts) {
    if (!inV(g.x, g.y, 20)) continue;
    if (m.fire && g.x < fireX(m, g.y)) continue;
    const sw = V.calm ? 0 : Math.sin(V.t * 1.6 + g.v) * 2;
    c.beginPath(); for (const dx of [-3, 0, 3]) { c.moveTo(g.x + dx, g.y); c.quadraticCurveTo(g.x + dx + sw * 0.5, g.y - g.h * 0.6, g.x + dx * 1.4 + sw, g.y - g.h); }
    c.lineWidth = 3.2; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = PAL.tallBlade; c.stroke();
  }
  // everything that stands, back to front
  const list = [];
  for (const s of m.solids) if (inV(s.x, s.y, 60)) list.push({ y: s.y, draw: () => solid(c, s) });
  for (const b of m.bumps) if (inV(b.x, b.y, 20)) list.push({ y: b.y, draw: () => mound(c, b) });
  for (const a of m.beasts) if (!a.gone && !a.hidden && inV(a.x, a.y, 80)) list.push({ y: a.y, draw: () => beast(c, m, a, dt) });
  const j = m.jeep;
  list.push({ y: j.y, draw: () => drawJeep(c, j, V.t, { lookBack: m.type === 'mud' && m.stage !== 'drive' && (m.calf.x - j.x) * j.face < 0 }) });
  list.sort((p, q) => p.y - q.y);
  if (m.type === 'mud' && m.stage !== 'drive') rope(c, m);
  for (const e of list) e.draw();
  if (m.type === 'track') for (const f of m.flying) { const k = Math.min(1, f.t / f.dur), x = f.x + (f.tx - f.x) * k, y = f.y + (f.ty - f.y) * k - Math.sin(k * Math.PI) * 14; c.save(); c.translate(x, y); c.rotate(Math.atan2(f.ty - f.y, f.tx - f.x)); rrect(c, -6, -1.2, 12, 2.4, 1); c.fillStyle = '#e85fa0'; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke(); c.restore(); }
  if (m.type === 'fire') flames(c, m, view, dt);
  // dust behind the jeep
  if (j.speed > 40 && Math.random() < dt * (V.calm ? 5 : 16) * (j.speed / JEEP.max)) FX.dust(j.x - Math.cos(j.h) * 26, j.y, Math.cos(j.h) >= 0 ? 1 : -1);
  for (const a of m.beasts) if (!a.hidden && a.speed > SPECIES[a.species].walk * 2 && Math.random() < dt * 8) FX.dust(a.x - a.face * 8, a.y, a.face);
  FX.drawFx(c, cam.z);
  c.restore();
  overlay(c, m);
}
const toScreen = (x, y) => ({ x: (x - MV.cam.x) * MV.cam.z + V.w / 2, y: (y - MV.cam.y) * MV.cam.z + V.h / 2 });

function solid(c, s) {
  const sp = sceneSprite(s.kind, (s.v * 97) | 0);
  const big = s.kind === 'tree';
  ell(c, s.x + (big ? 8 : 3), s.y + 1, big ? 36 : s.r + 4, big ? 9 : 3.6, 'rgba(42,15,44,0.2)');
  if (big) { const sw = V.calm ? 0 : Math.sin(V.t * 0.9 + s.v * 9) * 0.012; c.save(); c.translate(s.x, s.y); c.rotate(sw); c.drawImage(sp.img, -sp.ox, -sp.oy, sp.w, sp.h); c.restore(); }
  else c.drawImage(sp.img, s.x - sp.ox, s.y - sp.oy, sp.w, sp.h);
}
function mound(c, b) { // a termite mound: the bump that throws the jeep
  ell(c, b.x + 3, b.y + 1, 12, 3.4, 'rgba(42,15,44,0.2)');
  c.beginPath(); c.moveTo(b.x - 10, b.y); c.quadraticCurveTo(b.x - 8, b.y - 12, b.x - 2, b.y - 16 - b.v * 6); c.quadraticCurveTo(b.x + 3, b.y - 12, b.x + 10, b.y); c.closePath();
  c.fillStyle = '#c47a45'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.moveTo(b.x - 5, b.y - 4); c.quadraticCurveTo(b.x - 3, b.y - 10, b.x - 1, b.y - 12); c.lineWidth = 1.6; c.strokeStyle = '#df9a63'; c.stroke();
}
function beast(c, m, a, dt) {
  if (m.type === 'mud' && a === m.calf && a.sunk > 0.02) {
    // sunk in the mud: clip the legs away, then the mud's lip round the body
    const box = SPECIES[a.species].box, h = box.h * 0.62, depth = a.sunk * h * 0.42;
    c.save(); c.beginPath(); c.rect(a.x - 80, a.y - 200, 160, 200 - depth + 2); c.clip();
    drawAnimal(c, a, V.t, dt); c.restore();
    const wob = Math.sin(V.t * 10) * (a.act === 'shake' ? 2 : 0.3);
    ell(c, a.x + wob, a.y - depth + 3, box.w * 0.42, 6, '#6f4426', 1.8);
    ell(c, a.x + wob - 6, a.y - depth + 1.5, box.w * 0.22, 2, '#a8743f');
    return;
  }
  drawAnimal(c, a, V.t, dt);
}

function groundFire(c, m, view) {
  // the far bank, the river and its bank
  const step = 20;
  c.beginPath(); c.moveTo(m.w + 10, -10);
  for (let y = -10; y <= m.h + 20; y += step) c.lineTo(riverX(m, y) - m.river.half - 8, y);
  c.lineTo(m.w + 10, m.h + 20); c.closePath(); c.fillStyle = PAL.mudLight; c.fill();
  c.beginPath(); c.moveTo(m.w + 10, -10);
  for (let y = -10; y <= m.h + 20; y += step) c.lineTo(riverX(m, y) - m.river.half, y);
  c.lineTo(m.w + 10, m.h + 20); c.closePath(); c.fillStyle = PAL.water; c.fill(); c.lineWidth = 2.6; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.moveTo(m.w + 10, -10);
  for (let y = -10; y <= m.h + 20; y += step) c.lineTo(riverX(m, y) + m.river.half, y);
  c.lineTo(m.w + 10, m.h + 20); c.closePath(); c.fillStyle = '#c9c260'; c.fill(); c.lineWidth = 2.6; c.stroke();
  c.strokeStyle = PAL.waterLight; c.lineWidth = 2; c.lineCap = 'round';
  for (let y = 20; y < m.h; y += 46) { const x = riverX(m, y) - 8 + Math.sin(V.t * 1.4 + y) * 5; c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x + 7, y); c.stroke(); }
  // the safe ground, and arrows through the gap
  const sf = m.safe;
  c.setLineDash([10, 9]); c.lineWidth = 3; c.strokeStyle = '#fff6df'; c.globalAlpha = 0.9;
  c.beginPath(); c.ellipse(sf.x, sf.y, sf.rx, sf.ry, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  c.fillStyle = 'rgba(127,194,74,0.16)'; c.beginPath(); c.ellipse(sf.x, sf.y, sf.rx, sf.ry, 0, 0, Math.PI * 2); c.fill();
  const gy = (m.thorn.gap[0] + m.thorn.gap[1]) / 2, pulse = V.calm ? 0.7 : 0.5 + 0.4 * Math.sin(V.t * 4);
  c.globalAlpha = pulse; c.lineWidth = 5; c.strokeStyle = '#fff6df';
  for (let k = 0; k < 3; k++) { const x = m.thorn.x - 70 + k * 40; c.beginPath(); c.moveTo(x, gy - 14); c.lineTo(x + 14, gy); c.lineTo(x, gy + 14); c.stroke(); }
  c.globalAlpha = 1;
  pill(c, sf.x, sf.y + sf.ry - 6, 'SAFE GROUND', '#2f9e6b');
  // burnt ground behind the flames
  c.beginPath(); c.moveTo(-10, -10);
  for (let y = -10; y <= m.h + 20; y += 16) c.lineTo(fireX(m, y) - 4, y);
  c.lineTo(-10, m.h + 20); c.closePath(); c.fillStyle = '#4b3b35'; c.fill();
  c.fillStyle = '#ff9a3a';
  for (const e of MV.embers) { const x = fireX(m, e.y) + e.dx; if (!(x > view.x0 && x < view.x1 && e.y > view.y0 && e.y < view.y1)) continue; c.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(V.t * 3 + e.v)) * (1 + e.dx / 120); c.fillRect(x, e.y, 2.4, 2.4); }
  c.globalAlpha = 1;
}
function flames(c, m, view, dt) {
  const y0 = Math.max(0, view.y0 - 30), y1 = Math.min(m.h, view.y1);
  // the glow ahead of the front
  for (let y = y0 - (y0 % 30); y < y1 + 30; y += 30) {
    const x = fireX(m, y), g = c.createLinearGradient(x, 0, x + 140, 0);
    g.addColorStop(0, 'rgba(255,140,40,0.35)'); g.addColorStop(1, 'rgba(255,140,40,0)');
    c.fillStyle = g; c.fillRect(x, y - 15, 140, 31);
  }
  for (let y = y0 - (y0 % 14); y < y1 + 14; y += 14) {
    const x = fireX(m, y), fl = V.calm ? 0.5 : Math.sin(V.t * 9 + y * 0.37), h = 22 + fl * 8 + (Math.sin(y * 1.7) + 1) * 6;
    const lean = V.calm ? 4 : 6 + Math.sin(V.t * 5 + y) * 3;
    c.beginPath(); c.moveTo(x - 8, y + 4); c.quadraticCurveTo(x - 9, y - h * 0.5, x + lean, y - h); c.quadraticCurveTo(x + 9, y - h * 0.45, x + 8, y + 4); c.closePath();
    c.fillStyle = '#ff7a2a'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.moveTo(x - 4, y + 3); c.quadraticCurveTo(x - 4, y - h * 0.35, x + lean * 0.6, y - h * 0.62); c.quadraticCurveTo(x + 5, y - h * 0.3, x + 4, y + 3); c.closePath();
    c.fillStyle = '#ffd166'; c.fill();
  }
  // smoke rolling ahead of it
  const n = V.calm ? 16 : 60;
  if (MV.smoke.length < n && Math.random() < dt * (V.calm ? 8 : 30)) { const y = y0 + Math.random() * (y1 - y0); MV.smoke.push({ x: fireX(m, y), y: y - 20, r: 10 + Math.random() * 8, t: 0, life: 3 + Math.random() * 2 }); }
  for (let i = MV.smoke.length - 1; i >= 0; i--) {
    const s = MV.smoke[i]; s.t += dt; s.x += 22 * dt; s.y -= 10 * dt; s.r += 9 * dt;
    if (s.t > s.life) { MV.smoke.splice(i, 1); continue; }
    c.globalAlpha = 0.32 * (1 - s.t / s.life); ell(c, s.x, s.y, s.r, s.r * 0.8, '#8a7a80');
  }
  c.globalAlpha = 1;
}
function groundMud(c, m) {
  const d = m.mud;
  ell(c, d.x, d.y, d.rx + 46, d.ry + 32, '#d9b070');
  c.strokeStyle = '#a8743f'; c.lineWidth = 1.6; c.lineCap = 'round';
  for (const p of MV.cracks) { c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (const q of p) c.lineTo(q[0], q[1]); c.stroke(); }
  ell(c, d.x, d.y, d.rx, d.ry, '#8a5a32', 2.6);
  ell(c, d.x + 10, d.y + 6, d.rx * 0.72, d.ry * 0.66, '#6f4426');
  c.globalAlpha = 0.5;
  for (const [dx, dy, rx] of [[-90, -40, 26], [60, -60, 18], [110, 30, 22], [-40, 50, 16]]) { const g = Math.sin(V.t * 1.2 + dx) * 2; ell(c, d.x + dx + g, d.y + dy, rx, rx * 0.25, '#b88a5a'); }
  c.globalAlpha = 1;
  if (m.stage === 'drive') {
    const r = m.ring, pulse = V.calm ? 1 : 1 + Math.sin(V.t * 4) * 0.05;
    c.setLineDash([8, 7]); c.lineWidth = 3.4; c.strokeStyle = '#fff6df';
    c.beginPath(); c.ellipse(r.x, r.y, r.r * pulse, r.r * 0.62 * pulse, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(127,194,74,0.25)'; c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.62, 0, 0, Math.PI * 2); c.fill();
    pill(c, r.x, r.y + r.r * 0.62 + 14, 'PARK HERE', '#2f9e6b');
  }
}
function rope(c, m) {
  const j = m.jeep, a = m.calf, w = m.winch, p = winchPoint(j);
  const box = SPECIES[a.species].box, depth = a.sunk * box.h * 0.62 * 0.42;
  const tx = a.x - a.face * box.w * 0.05, ty = a.y - depth - box.h * 0.25;
  const sag = (1 - Math.min(1, w.T)) * 34, mx = (p.x + tx) / 2, my = (p.y + ty) / 2 + sag;
  const col = w.T > WINCH.red ? '#e0533d' : inGreen(w.T) ? '#f3e3b0' : '#d9b77a';
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(p.x, p.y); c.quadraticCurveTo(mx, my, tx, ty); c.lineWidth = 4.2; c.strokeStyle = OUT; c.stroke();
  c.lineWidth = 2.2; c.strokeStyle = col; c.stroke();
  // the soft strop round the calf's chest
  ell(c, tx, ty, 6, 9, null, 0); c.beginPath(); c.ellipse(tx, ty, 5, 8, 0, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = '#2f9e6b'; c.stroke();
}
const PRINT = { zebra: 'hoof', giraffe: 'cloven', warthog: 'cloven', rhino: 'three', elephant: 'round' };
const FUR = { zebra: '#fbf7ee', giraffe: '#d79a52', warthog: '#8a7a6a', rhino: '#a99a8c', elephant: '#9a8e86' };
function groundTrack(c, m, view) {
  const j = m.jeep, a = m.animal, see = m.look > 0 ? TRACK.look : TRACK.see;
  for (const s of m.signs) {
    if (!(s.x > view.x0 && s.x < view.x1 && s.y > view.y0 && s.y < view.y1)) continue;
    const f = freshness(m, s); if (f <= 0) continue;
    const d = Math.hypot(s.x - j.x, s.y - j.y), near = clamp((see - d) / 70, 0, 1);
    const al = f * near; if (al <= 0.02) continue;
    c.globalAlpha = al;
    c.save(); c.translate(s.x, s.y); c.rotate(s.dir);
    if (s.kind === 'print') {
      const t = PRINT[m.species];
      for (const side of [-1, 1]) {
        const ox = side < 0 ? 0 : 9, oy = side * 5;
        if (t === 'round') ell(c, ox, oy, 6.5, 5.5, '#6f4a2a', 1.2);
        else if (t === 'three') { ell(c, ox, oy, 4.5, 4, '#6f4a2a'); for (const k of [-1, 0, 1]) ell(c, ox + 5, oy + k * 3.6, 1.6, 1.4, '#6f4a2a'); }
        else if (t === 'cloven') { ell(c, ox, oy - 1.4, 3.2, 1.3, '#6f4a2a'); ell(c, ox, oy + 1.4, 3.2, 1.3, '#6f4a2a'); }
        else { c.beginPath(); c.arc(ox, oy, 3.6, -Math.PI * 0.55, Math.PI * 0.55); c.lineWidth = 2; c.strokeStyle = '#6f4a2a'; c.stroke(); }
      }
    } else if (s.kind === 'grass') {
      c.lineCap = 'round';
      for (const k of [-5, 0, 5]) { c.beginPath(); c.moveTo(k, 4); c.lineTo(k + 2, -4); c.lineTo(k + 9, -2); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = '#f3d27a'; c.stroke(); }
    } else {
      ell(c, 0, 0, 5, 3.4, FUR[m.species], 1.2);
      if (m.species === 'zebra') { c.lineWidth = 1; c.strokeStyle = OUT; c.beginPath(); c.moveTo(-2, -3); c.lineTo(-2, 3); c.moveTo(1, -3); c.lineTo(1, 3); c.stroke(); }
    }
    c.restore();
  }
  c.globalAlpha = 1;
  // the dart ring round the animal once it is spotted
  if (!a.hidden && !a.sedated) {
    const ok = inRange(m), [r0, r1] = TRACK.range;
    c.beginPath(); c.ellipse(a.x, a.y, r1, r1 * 0.62, 0, 0, Math.PI * 2); c.ellipse(a.x, a.y, r0, r0 * 0.62, 0, 0, Math.PI * 2, true);
    c.fillStyle = ok ? 'rgba(127,194,74,0.28)' : 'rgba(127,194,74,0.14)'; c.fill();
    c.lineWidth = 2.4; c.strokeStyle = 'rgba(255,246,223,0.8)'; c.setLineDash([9, 8]);
    c.beginPath(); c.ellipse(a.x, a.y, r1, r1 * 0.62, 0, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = 'rgba(224,83,61,0.8)'; c.beginPath(); c.ellipse(a.x, a.y, r0, r0 * 0.62, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
  }
  if (m.look > 0) { const k = 1 - m.look / TRACK.lookT; c.globalAlpha = 0.5 * (1 - k); c.lineWidth = 4; c.strokeStyle = '#fff6df'; c.beginPath(); c.ellipse(j.x, j.y, TRACK.look * k, TRACK.look * k * 0.62, 0, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; }
}
function pill(c, x, y, label, col) {
  c.font = '900 12px system-ui, sans-serif';
  const w = c.measureText(label).width + 20;
  rrect(c, x - w / 2 + 2, y - 10 + 3, w, 22, 11); c.fillStyle = OUT; c.fill();
  rrect(c, x - w / 2, y - 10, w, 22, 11); c.fillStyle = '#fff6df'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  text(c, label, x, y + 1, 12, col, 'center', 900);
}

// ---------- screen space: pins, the tension gauge, pointers ----------
function screenPin(c, x, y, label, col, glyph = '!') {
  c.save(); c.translate(x, y);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(-7, -12); c.arc(0, -18, 12, Math.PI * 0.8, Math.PI * 0.2); c.closePath();
  c.fillStyle = col; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  text(c, glyph, 0, -18, 14, '#fff');
  if (label) {
    c.font = '800 11.5px system-ui, sans-serif';
    const w = c.measureText(label).width + 16;
    rrect(c, 15, -36, w, 20, 10); c.fillStyle = '#fff6df'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
    text(c, label, 15 + w / 2, -26, 11.5, OUT, 'center', 800);
  }
  c.restore();
}
function edgeArrow(c, wx, wy, label) {
  const s = toScreen(wx, wy), pad = 50, top = 60;
  if (s.x > pad && s.x < V.w - pad && s.y > top && s.y < V.h - pad) return;
  const cx = V.w / 2, cy = V.h / 2, dx = s.x - cx, dy = s.y - cy;
  const k = Math.min((V.w / 2 - pad) / Math.abs(dx || 1), (V.h / 2 - pad) / Math.abs(dy || 1));
  const x = clamp(cx + dx * k, pad, V.w - pad), y = clamp(cy + dy * k, top, V.h - pad), a = Math.atan2(dy, dx);
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(16, 0); c.lineTo(-8, -12); c.lineTo(-3, 0); c.lineTo(-8, 12); c.closePath();
  c.fillStyle = '#fff6df'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  c.restore();
  if (label) { c.font = '800 11px system-ui, sans-serif'; const w = c.measureText(label).width + 14, lx = clamp(x - w / 2, 6, V.w - w - 6), ly = clamp(y + (dy > 0 ? -34 : 18), 50, V.h - 26); rrect(c, lx, ly, w, 18, 9); c.fillStyle = '#fff6df'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); text(c, label, lx + w / 2, ly + 9.5, 11, OUT, 'center', 800); }
}
function overlay(c, m) {
  const s = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
  if (m.type === 'fire') {
    for (const a of m.beasts) if (a.frozen && !a.lost) {
      const p = toScreen(a.x, a.y - SPECIES[a.species].box.h * 0.4);
      // how calm it is getting: a ring that fills as you wait close by
      if (a.calm > 0) { c.beginPath(); c.arc(p.x, p.y - 18, 16, -Math.PI / 2, -Math.PI / 2 + (a.calm / FIRE.calm) * Math.PI * 2); c.lineWidth = 4; c.strokeStyle = '#7fc24a'; c.stroke(); }
      screenPin(c, p.x, p.y, `${cap(youngOf(m))} panicking!`, PAL.bad);
      edgeArrow(c, a.x, a.y, `${cap(youngOf(m))} panicking`);
    }
    const live = m.beasts.filter((a) => !a.safe && !a.lost);
    if (live.length) { const cx = live.reduce((t, a) => t + a.x, 0) / live.length, cy = live.reduce((t, a) => t + a.y, 0) / live.length; if (!live.some((a) => a.frozen)) edgeArrow(c, cx, cy, 'The herd'); }
    // the heat on the screen's edge as the fire comes near
    const near = clamp(1 - (m.jeep.x - fireX(m, m.jeep.y)) / 400, 0, 1);
    if (near > 0.05 && !V.calm) { const g = c.createLinearGradient(0, 0, V.w * 0.4, 0); g.addColorStop(0, `rgba(255,110,30,${0.35 * near})`); g.addColorStop(1, 'rgba(255,110,30,0)'); c.fillStyle = g; c.fillRect(0, 0, V.w * 0.4, V.h); }
  }
  if (m.type === 'mud') {
    const a = m.calf, w = m.winch;
    if (m.stage === 'drive') edgeArrow(c, m.ring.x, m.ring.y, 'Park here');
    if (w.warn > 0) { const p = toScreen(a.x, a.y - 46); screenPin(c, p.x, p.y, 'Ease off!', '#f0a030'); }
    if (m.stage !== 'drive') {
      // the tension gauge, beside the winch button
      const gh = Math.min(170, V.h - 200 * s), gw = 20, gx = V.w - 58 * s - gw / 2, gy = V.h - 132 * s - gh;
      rrect(c, gx + 3, gy + 3, gw, gh, 10); c.fillStyle = OUT; c.fill();
      rrect(c, gx, gy, gw, gh, 10); c.fillStyle = '#fff6df'; c.fill();
      const band = (v0, v1, col) => { c.fillStyle = col; c.fillRect(gx + 3, gy + gh - v1 * gh, gw - 6, (v1 - v0) * gh); };
      c.save(); rrect(c, gx, gy, gw, gh, 10); c.clip();
      band(0, WINCH.green[0], '#d8c9a8'); band(WINCH.green[0], WINCH.green[1], '#7fc24a'); band(WINCH.green[1], WINCH.red, '#f0a030'); band(WINCH.red, 1, '#e0533d');
      c.restore();
      rrect(c, gx, gy, gw, gh, 10); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
      const ny = gy + gh - Math.min(1, w.T) * gh;
      c.beginPath(); c.moveTo(gx - 9, ny - 6); c.lineTo(gx - 1, ny); c.lineTo(gx - 9, ny + 6); c.closePath(); c.fillStyle = '#fff6df'; c.fill(); c.lineWidth = 2; c.stroke();
      c.fillRect(gx - 2, ny - 1.5, gw + 4, 3);
      text(c, 'LINE', gx + gw / 2, gy - 10, 10.5, '#fff6df', 'center', 900, 3);
    }
  }
  if (m.type === 'track') {
    const a = m.animal;
    if (!a.hidden && !a.sedated) edgeArrow(c, a.x, a.y, SPECIES[a.species].name.split(' ').pop());
  }
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ---------- the strip along the top, the hint card and the button ----------
export function missionHud() {
  const m = MV.m, t = Math.max(0, m.limit - m.t), mm = Math.floor(t / 60), ss = Math.floor(t % 60);
  const set = (id, v, html) => { const e = $(id); if (!e) return; if (html) { if (e.innerHTML !== v) e.innerHTML = v; } else if (e.textContent !== v) e.textContent = v; };
  set('mtitle', `RESCUE · ${MISSIONS[m.type].name.toUpperCase()} AT ${m.call.place.toUpperCase()}`);
  set('mtime', `⏱ ${mm}:${String(ss).padStart(2, '0')}`);
  $('mtime').classList.toggle('low', t < 15);
  const f = m.jeep.fuel / JEEP.fuel, bars = Math.ceil(f * 4);
  set('mfuel', `Fuel <span class="fbars">${[0, 1, 2, 3].map((k) => `<i class="${k < bars ? 'on' : ''}"></i>`).join('')}</span>${f <= 0 ? ' <b>empty</b>' : ''}`, true);
  let prog = '';
  if (m.type === 'fire') prog = m.beasts.map((a) => `<i class="${a.safe ? 'ok' : a.lost ? 'gone' : ''}"></i>`).join('') + `<b>${m.saved || 0}/${m.total}</b>`;
  else if (m.type === 'mud') prog = `<span class="pbar"><b style="width:${Math.round(m.winch.P * 100)}%"></b></span><b>${Math.round(m.winch.P * 100)}%</b>`;
  else prog = `${Array.from({ length: TRACK.darts }, (_, k) => `<i class="dart ${k < m.darts ? 'ok' : 'gone'}"></i>`).join('')}<b>${m.animal.hidden ? `${m.found || 0} signs` : 'Spotted!'}</b>`;
  set('mprog', prog, true);
  // the hint for what to do now
  let hint = MISSIONS[m.type].hint;
  if (m.type === 'fire' && m.beasts.some((a) => a.frozen && !a.lost)) hint = `<b>The ${youngOf(m)} has frozen in the smoke.</b> Pull up close and sit still to calm it.`;
  else if (m.type === 'fire') hint = `<b>${cap(SPECIES[m.species].plural)} flee from the jeep.</b> Drive behind them, not at them, through the gap to safe ground.`;
  else if (m.type === 'mud' && m.stage === 'drive') hint = '<b>Park on the ring of firm ground.</b> Keep out of the mud: it bogs the jeep down.';
  else if (m.type === 'mud' && m.stage === 'winch') hint = '<b>Hold WINCH to pull.</b> Keep the line in the green. When the calf thrashes, ease off.';
  else if (m.type === 'mud') hint = '<b>Out she comes!</b>';
  else if (m.type === 'track' && m.animal.hidden) hint = '<b>Follow the prints, broken grass and fur.</b> They fade from the oldest. LOOK scans further.';
  else if (m.type === 'track') hint = `<b>Stop in the green ring and DART.</b> Too close and it bolts. ${m.darts} dart${m.darts === 1 ? '' : 's'} left.`;
  set('mhint', hint, true);
  const b = $('mact');
  let label = MISSIONS[m.type].act, off = false;
  if (m.type === 'fire') off = m.actCd > 0;
  if (m.type === 'mud') off = m.stage !== 'winch';
  if (m.type === 'track') { label = m.animal.hidden ? 'LOOK' : 'DART'; off = m.actCd > 0 || (!m.animal.hidden && (m.darts <= 0 || !!m.animal.sedated)); }
  set('mactl', label);
  b.classList.toggle('off', off);
  b.classList.toggle('ready', m.type === 'track' && !m.animal.hidden && inRange(m) && !off);
}

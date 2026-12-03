// Characters and the castle, drawn in code. Our side (the Hold) wears teal and
// cream; the Thornmarch host wears crimson and mustard. Every figure goes
// through `trooper`, a small pose rig: legs swing on a walk phase, the body
// squashes on the step, the arm carries a weapon at an angle, eyes blink,
// the mouth opens to shout, and plumes and pennants lag on springs.
import { V, OUT, ell, line, roundRect, poly, rect, hash, mix, label } from './gfx.js';
import { FIELD } from './data.js';

const SKIN = ['#ffd6a5', '#e8b07a', '#c68650', '#8d5a3a'];
export const HOLD = { tunic: '#1fa3a0', tunic2: '#137a78', trim: '#ffd23f', steel: '#d4dee8', steel2: '#8fa3b8', cream: '#fff7e8' };
export const HOST = { tunic: '#c0392b', tunic2: '#8a1f1f', trim: '#f4b33d', leather: '#7a4a2a', leather2: '#4e2c18', steel: '#9aa3ad' };

// ---------- springs for loose parts ----------
const springs = new Map();
export function spring(key, target, dt) {
  let s = springs.get(key);
  if (!s) { s = { a: target, v: 0 }; springs.set(key, s); }
  s.v += (target - s.a) * 90 * dt; s.v *= Math.pow(0.02, dt); s.a += s.v * dt;
  if (springs.size > 600) springs.clear();
  return s.a;
}

// ---------- the rig ----------
// o: { x, y (feet), dir (1 faces right), s (scale), walk (phase in turns or null),
//      skin, tunic, tunic2, trim, helm(c, o), arm (radians, 0 = forward),
//      weapon(c, o) drawn at the hand in hand space, shout, flash, id, t, hurt, shield(c,o) }
export function trooper(o) {
  const c = V.ctx, s = o.s || 1, dir = o.dir || 1, t = o.t || 0;
  const ph = o.walk != null ? o.walk * Math.PI * 2 : 0;
  const stride = o.walk != null ? Math.sin(ph) : 0;
  const bob = o.walk != null ? Math.abs(Math.cos(ph)) * 2.2 : Math.sin(t * 2.4 + (o.id || 0)) * 0.6;
  const squash = 1 + (o.walk != null ? Math.cos(ph * 2) * 0.035 : 0) + (o.pulse || 0) * 0.04;
  c.save();
  c.translate(o.x, o.y); c.scale(dir * s, s);
  // shadow
  ell(0, 0, 11, 3, 'rgba(0,0,0,.28)');
  // legs
  const legC = o.legs || '#3a2a3a';
  line(-3, -10, -3 + stride * 5, -1, 4.2, OUT); line(3, -10, 3 - stride * 5, -1, 4.2, OUT);
  line(-3, -10, -3 + stride * 5, -1, 2.4, legC); line(3, -10, 3 - stride * 5, -1, 2.4, legC);
  c.translate(0, -bob); c.scale(1 / squash, squash);
  // back arm (holds the shield, if any)
  if (o.shield) o.shield(c, o);
  // body
  roundRect(-7, -25, 14, 16, 4); c.fillStyle = o.tunic; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = o.tunic2; c.fillRect(-6, -14, 12, 3.2);
  if (o.trim) { c.fillStyle = o.trim; c.fillRect(-1.5, -24, 3, 9); }
  // head
  const skin = o.skin || SKIN[0];
  const hy = -32;
  ell(0, hy, 7.5, 7.5, o.flash > 0 ? '#ffffff' : skin, 2.2);
  // face: eyes blink, brows, mouth
  const blink = ((t + hash(o.id || 1) * 5) % 3.6) < 0.12;
  const ex = 3.2;
  if (o.hurt) { line(ex - 1.6, hy - 2.6, ex + 1.6, hy - 0.4, 1.4, OUT); line(ex - 1.6, hy - 0.4, ex + 1.6, hy - 2.6, 1.4, OUT); }
  else if (blink) line(ex - 1.5, hy - 1.4, ex + 1.5, hy - 1.4, 1.4, OUT);
  else { ell(ex, hy - 1.5, 1.4, 1.8, OUT); ell(ex + 0.4, hy - 2, 0.5, 0.5, '#fff'); }
  if (o.brow) line(ex - 2, hy - 4.6 + (o.brow > 0 ? 0 : 0.8), ex + 2, hy - 4.6 - (o.brow > 0 ? 0.9 : 0), 1.4, OUT);
  if (o.shout) ell(ex + 1, hy + 3, 1.8, 2.2, '#5a1020', 1.2);
  else line(ex - 1, hy + 3, ex + 2.2, hy + 2.6, 1.3, OUT);
  if (o.beard) { c.fillStyle = o.beard; c.beginPath(); c.moveTo(-1, hy + 1); c.quadraticCurveTo(4, hy + 11, 7, hy + 2); c.closePath(); c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); }
  if (o.helm) o.helm(c, o, hy);
  // front arm + weapon
  const arm = o.arm || 0;
  c.save(); c.translate(0, -21); c.rotate(arm);
  line(0, 0, 9, 0, 4.4, OUT); line(0, 0, 9, 0, 2.6, o.sleeve || o.tunic);
  ell(10, 0, 2.6, 2.6, skin, 1.4);
  if (o.weapon) { c.translate(10, 0); o.weapon(c, o); }
  c.restore();
  c.restore();
}

// ---------- helmets ----------
function plume(c, o, hy, color) {
  const a = spring('pl' + o.id, (o.walk != null ? -0.5 : -0.25) + (o.swayV || 0), o.dt || 0.016);
  c.save(); c.translate(-2, hy - 8); c.rotate(a - 0.4);
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-8, -10, -14, -3); c.quadraticCurveTo(-7, -3, 0, 0); c.fillStyle = color; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  c.restore();
}
const helms = {
  kettle(c, o, hy) { // our spearmen: a round steel helm with a teal plume
    plume(c, o, hy, HOLD.tunic);
    c.beginPath(); c.ellipse(0, hy - 3, 9.5, 2.6, 0, 0, Math.PI * 2); c.fillStyle = HOLD.steel2; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.arc(0, hy - 3.5, 7, Math.PI, 0); c.closePath(); c.fillStyle = HOLD.steel; c.fill(); c.stroke();
    ell(-2.5, hy - 7, 2, 1.2, '#ffffff');
  },
  hood(c, o, hy) { // archers: a teal hood and a yellow feather
    c.beginPath(); c.moveTo(-8, hy + 3); c.quadraticCurveTo(-9, hy - 10, 1, hy - 9); c.quadraticCurveTo(8, hy - 8, 7, hy - 4); c.lineTo(2, hy - 5); c.quadraticCurveTo(-3, hy - 3, -5, hy + 5); c.closePath();
    c.fillStyle = HOLD.tunic2; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    const a = spring('fe' + o.id, -0.3, o.dt || 0.016);
    c.save(); c.translate(-4, hy - 7); c.rotate(a - 0.9); c.beginPath(); c.ellipse(0, -6, 2, 7, 0, 0, Math.PI * 2); c.fillStyle = HOLD.trim; c.fill(); c.lineWidth = 1.4; c.stroke(); c.restore();
  },
  brim(c, o, hy) { // gunners: a wide brimmed hat
    c.beginPath(); c.ellipse(0, hy - 4, 11, 2.6, -0.08, 0, Math.PI * 2); c.fillStyle = '#2a3a4a'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    roundRect(-6, hy - 12, 12, 8, 3); c.fillStyle = '#34495e'; c.fill(); c.stroke();
    c.fillStyle = HOLD.trim; c.fillRect(-6, hy - 7, 12, 2);
  },
  knight(c, o, hy) { // riders: a closed helm with a long plume
    plume(c, o, hy, HOLD.trim);
    roundRect(-7.5, hy - 10, 15, 14, 5); c.fillStyle = HOLD.steel; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = OUT; c.fillRect(0, hy - 3, 7.5, 2);
    ell(-3, hy - 7, 2, 1.2, '#ffffff');
  },
  horns(c, o, hy) { // raiders: a leather cap with two little horns
    c.beginPath(); c.arc(0, hy - 2, 8, Math.PI * 1.05, -0.05); c.closePath(); c.fillStyle = HOST.leather; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 5, hy - 7); c.quadraticCurveTo(sx * 12, hy - 10, sx * 10, hy - 16); c.quadraticCurveTo(sx * 9, hy - 10, sx * 3, hy - 9); c.closePath(); c.fillStyle = '#f2e6c8'; c.fill(); c.lineWidth = 1.6; c.stroke(); }
  },
  spike(c, o, hy) { // shieldwall: a spiked iron cap
    c.beginPath(); c.arc(0, hy - 2, 8, Math.PI, 0); c.closePath(); c.fillStyle = HOST.steel; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    poly([-2, hy - 9, 0, hy - 17, 2, hy - 9], HOST.steel, 1.6);
    c.fillStyle = HOST.tunic; c.fillRect(-8, hy - 4, 16, 2.4);
  },
  rag(c, o, hy) { // ladder crews and climbers: a red headscarf
    c.beginPath(); c.arc(0, hy - 2, 8, Math.PI, 0); c.closePath(); c.fillStyle = HOST.tunic; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    const a = spring('rg' + o.id, 0.3, o.dt || 0.016);
    c.save(); c.translate(-7, hy - 3); c.rotate(a + 0.6); c.fillStyle = HOST.tunic; c.fillRect(-1, 0, 3, 8); c.restore();
  },
};

// ---------- weapons (drawn in hand space, +x along the arm) ----------
const W = {
  bow(c, o) {
    const draw = o.draw || 0;
    c.beginPath(); c.arc(-2, 0, 11, -1.25, 1.25); c.lineWidth = 3.4; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 2; c.strokeStyle = '#a0682a'; c.stroke();
    c.beginPath(); c.moveTo(1.5, -10.5); c.lineTo(-2 - draw * 7, 0); c.lineTo(1.5, 10.5); c.lineWidth = 1; c.strokeStyle = '#fff7e8'; c.stroke();
    if (draw > 0.2) { line(-2 - draw * 7, 0, 14, 0, 1.6, '#5a3a1a'); poly([14, -2, 18, 0, 14, 2], o.fire ? '#ff9f1c' : '#d4dee8'); }
  },
  gun(c, o) {
    roundRect(-3, -2.5, 30, 5, 2); c.fillStyle = '#4a3a2a'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = '#2a2f36'; c.fillRect(8, -1.6, 20, 3.2);
    if (o.flashGun > 0) { ell(31, 0, 5 + o.flashGun * 8, 4 + o.flashGun * 5, '#ffd166'); ell(31, 0, 2 + o.flashGun * 4, 2 + o.flashGun * 3, '#ffffff'); }
  },
  spear(c, o) {
    line(-14, 0, 26, 0, 4, OUT); line(-14, 0, 26, 0, 2.2, '#a0682a');
    poly([26, -3.2, 35, 0, 26, 3.2], HOLD.steel, 1.6);
  },
  lance(c, o) {
    line(-10, 0, 40, 0, 4.2, OUT); line(-10, 0, 40, 0, 2.6, '#e8d6b0');
    poly([40, -2.5, 47, 0, 40, 2.5], HOLD.steel, 1.4);
    const a = spring('pn' + o.id, o.walk != null ? 0.5 : 0.2, o.dt || 0.016);
    c.save(); c.translate(36, -1); c.rotate(-Math.PI / 2 - 0.2 + a); poly([0, 0, 10, -4, 0, -7], o.pennant || HOLD.tunic, 1.2); c.restore();
  },
  axe(c, o) {
    line(-4, 0, 16, 0, 4, OUT); line(-4, 0, 16, 0, 2.3, '#7a4a2a');
    c.beginPath(); c.moveTo(12, -1); c.quadraticCurveTo(14, -10, 20, -9); c.quadraticCurveTo(18, -3, 18, 2); c.closePath(); c.fillStyle = HOST.steel; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  },
  maul(c, o) {
    line(-6, 0, 26, 0, 5.5, OUT); line(-6, 0, 26, 0, 3.4, '#5a3a2a');
    roundRect(22, -9, 14, 18, 3); c.fillStyle = '#5a6068'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
    for (const yy of [-6, 0, 6]) poly([36, yy - 2, 41, yy, 36, yy + 2], '#c9d0d8', 1.2);
  },
  none() {},
};

function shieldKite(c, o) {
  c.save(); c.translate(5, -19);
  c.beginPath(); c.moveTo(-1, -8); c.lineTo(9, -8); c.quadraticCurveTo(10, 6, 4, 12); c.quadraticCurveTo(-2, 6, -1, -8); c.closePath();
  c.fillStyle = HOLD.tunic; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = HOLD.trim; c.fillRect(2.5, -5, 3, 10); c.fillRect(0.5, -2, 7, 3);
  c.restore();
}
function shieldWall(c, o) {
  c.save(); c.translate(4, -22);
  roundRect(0, -10, 12, 30, 3); c.fillStyle = HOST.trim; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = HOST.tunic2; c.fillRect(2, -8, 8, 3); c.fillRect(2, 13, 8, 3);
  // the thorn emblem
  poly([6, -3, 9, 4, 6, 11, 3, 4], HOST.tunic, 1.4);
  for (const yy of [-8, 2, 12]) poly([12, yy - 2, 16, yy, 12, yy + 2], '#c9d0d8', 1);
  c.restore();
}

// ---------- defenders ----------
const ARCHER = { skin: SKIN[1], tunic: HOLD.tunic, tunic2: HOLD.tunic2, trim: HOLD.trim, helm: helms.hood, weapon: W.bow };
const GUNNER = { skin: SKIN[2], tunic: '#2e86de', tunic2: '#1b4f8a', trim: HOLD.trim, helm: helms.brim, weapon: W.gun };
const SPEAR = { skin: SKIN[0], tunic: HOLD.tunic, tunic2: HOLD.tunic2, trim: HOLD.trim, helm: helms.kettle, weapon: W.spear, shield: shieldKite };
const RIDER = { skin: SKIN[3], tunic: HOLD.tunic, tunic2: HOLD.tunic2, trim: HOLD.trim, helm: helms.knight, weapon: W.lance };

export function drawArcher(x, y, a, aim) {
  // a: { id, t, anim (0.3 → 0 after a shot), lvl, fire, pulse, dt }
  const k = a.anim > 0 ? a.anim / 0.3 : 0;
  trooper(Object.assign({}, ARCHER, { x, y, id: a.id, t: a.t, dt: a.dt, pulse: a.pulse, arm: aim - 0.05, draw: k > 0.5 ? 0 : 1 - k * 2, fire: a.fire, brow: 1, shout: k > 0.6 }));
  if (a.lvl > 1) chevrons(x - 2, y - 52, a.lvl);
}
export function drawGunner(x, y, a, aim) {
  const k = a.anim > 0 ? a.anim / 0.3 : 0;
  c().save(); c().translate(-k * 3, 0);
  trooper(Object.assign({}, GUNNER, { x, y, id: a.id, t: a.t, dt: a.dt, pulse: a.pulse, arm: aim - k * 0.25, flashGun: k > 0.5 ? (k - 0.5) * 2 : 0, brow: 1 }));
  c().restore();
  if (a.lvl > 1) chevrons(x - 2, y - 52, a.lvl);
}
const c = () => V.ctx;
export function drawCannon(x, y, a, aim) {
  const k = a.anim > 0 ? a.anim / 0.3 : 0, cx = c();
  // the gun crew stands behind
  trooper(Object.assign({}, GUNNER, { x: x - 18, y, id: a.id, t: a.t, dt: a.dt, pulse: a.pulse, arm: -1.1 + k * 0.6, weapon: W.none, shout: k > 0.4, tunic: '#3d5a80', helm: helms.brim }));
  cx.save(); cx.translate(x + 4 - k * 6, y - 10);
  // carriage
  poly([-14, 6, 10, 6, 6, -4, -10, -4], '#8a5a2a', 2);
  ell(-6, 8, 6, 6, '#5a3a1a', 2); ell(-6, 8, 2, 2, '#ffd23f');
  cx.save(); cx.rotate(Math.max(-0.5, Math.min(0.25, aim)));
  roundRect(-8, -7, 30, 12, 6); cx.fillStyle = '#3a3f48'; cx.fill(); cx.lineWidth = 2.2; cx.strokeStyle = OUT; cx.stroke();
  cx.fillStyle = '#5a606a'; cx.fillRect(-2, -6, 3, 10); cx.fillRect(12, -6, 3, 10);
  ell(22, -1, 3.5, 5.5, '#1a1c20', 1.6);
  if (k > 0.4) { ell(30, -1, 8 + k * 10, 6 + k * 6, '#ffd166'); ell(28, -1, 4 + k * 4, 3 + k * 3, '#ffffff'); }
  cx.restore(); cx.restore();
  if (a.lvl > 1) chevrons(x, y - 46, a.lvl);
}
export function drawSpear(x, y, a) {
  const k = a.anim > 0 ? a.anim / 0.25 : 0;
  trooper(Object.assign({}, SPEAR, { x, y, dir: a.dir, id: a.id, t: a.t, dt: a.dt, pulse: a.pulse, walk: a.walk, arm: -0.15 + (k > 0 ? Math.sin(k * Math.PI) * 0.3 : 0), shout: k > 0, brow: 1, flash: a.flash }));
  if (k > 0) { c().save(); c().translate(x, y); c().scale(a.dir || 1, 1); c().globalAlpha = k; line(30, -23, 44, -23, 2, '#ffffff'); c().restore(); c().globalAlpha = 1; }
  if (a.lvl > 1) chevrons(x, y - 54, a.lvl);
}
export function horse(x, y, o) {
  // o: { dir, walk (phase), coat, mane, saddle, rear }
  const cx = c(), ph = o.walk != null ? o.walk * Math.PI * 2 : 0, gal = o.walk != null ? Math.sin(ph) : 0;
  cx.save(); cx.translate(x, y); cx.scale(o.dir || 1, 1);
  ell(0, 0, 22, 4, 'rgba(0,0,0,.28)');
  const lift = o.walk != null ? Math.abs(Math.cos(ph)) * 3 : 0;
  cx.translate(0, -lift);
  // legs
  for (const [lx, p] of [[-12, 0], [-8, Math.PI], [10, Math.PI * 0.5], [14, Math.PI * 1.5]]) {
    const sw = o.walk != null ? Math.sin(ph + p) * 6 : 0;
    line(lx, -16, lx + sw, -2 + lift, 5, OUT); line(lx, -16, lx + sw, -2 + lift, 3, o.coat);
  }
  // body, neck, head
  ell(0, -20, 18, 9, o.coat, 2.2);
  poly([10, -24, 16, -38, 24, -36, 20, -20], o.coat, 2.2);
  ell(24, -36, 8, 5, o.coat, 2.2, 0.35);
  ell(27, -37, 1.2, 1.4, OUT);
  // mane and tail on springs
  const m = spring('mn' + (o.id || 0), gal * 0.3, o.dt || 0.016);
  cx.save(); cx.translate(14, -38); cx.rotate(-0.9 + m); poly([0, 0, -4, 10, 4, 12], o.mane, 1.4); cx.restore();
  cx.save(); cx.translate(-17, -22); cx.rotate(0.9 + m); poly([0, 0, -4, 12, 3, 10], o.mane, 1.4); cx.restore();
  if (o.saddle) { roundRect(-8, -30, 16, 6, 2); cx.fillStyle = o.saddle; cx.fill(); cx.lineWidth = 1.8; cx.strokeStyle = OUT; cx.stroke(); }
  cx.restore();
}
export function drawRider(x, y, a) {
  const k = a.anim > 0 ? a.anim / 0.25 : 0, w = a.walk;
  horse(x, y, { dir: a.dir, walk: w, coat: '#b5651d', mane: '#4e2c18', saddle: HOLD.tunic, id: a.id, dt: a.dt });
  const lift = w != null ? Math.abs(Math.cos(w * Math.PI * 2)) * 3 : 0;
  trooper(Object.assign({}, RIDER, { x: x - 2 * (a.dir || 1), y: y - 22 - lift, dir: a.dir, id: a.id, t: a.t, dt: a.dt, pulse: a.pulse, arm: -0.05 + (k > 0 ? -Math.sin(k * Math.PI) * 0.25 : 0), shout: k > 0 || a.hunting, legs: HOLD.steel2, walk: null, brow: 1, flash: a.flash }));
  if (a.lvl > 1) chevrons(x, y - 78, a.lvl);
}
function chevrons(x, y, lvl) {
  for (let i = 0; i < lvl - 1; i++) poly([x - 6 + i * 9, y, x - 2 + i * 9, y - 5, x + 2 + i * 9, y], '#ffd23f', 1.4);
}

// ---------- the host ----------
const RAIDER = { tunic: HOST.trim, tunic2: HOST.leather, trim: null, helm: helms.horns, weapon: W.axe, beard: '#8a4a1a', legs: HOST.leather2, sleeve: HOST.tunic };
export function drawFoe(e, t, dt, pulse) {
  const walking = e.state === 'walk' || e.state === 'charge';
  const ph = walking ? (e.t * (e.type === 'outrider' ? 2.6 : 1.7) + e.z) % 1 : null;
  const sw = e.swing > 0 ? e.swing / 0.25 : 0;
  const base = { x: e.x, y: e.y, id: e.id, t, dt, pulse: pulse * 0.6, dir: -1, flash: e.flash, walk: ph, skin: SKIN[2 + (e.id % 2)], hurt: e.flash > 0.06 };
  const x = e.x, y = e.y;
  switch (e.type) {
    case 'raider':
      trooper(Object.assign({}, RAIDER, base, { arm: e.state === 'wall' || e.state === 'fight' ? -1.2 + sw * 2 : -0.6, shout: sw > 0 || e.state === 'wall' }));
      break;
    case 'climber':
      trooper(Object.assign({}, RAIDER, base, { helm: helms.rag, s: 0.85, walk: (e.t * 2) % 1, arm: -1.4 + Math.sin(e.t * 9) * 0.4, weapon: W.none, tunic: HOST.tunic, sleeve: HOST.tunic2, shout: true, beard: null }));
      break;
    case 'ladder': {
      if (e.state !== 'raise') {
        // carrying a ladder over the head
        trooper(Object.assign({}, RAIDER, base, { helm: helms.rag, arm: -1.5, weapon: W.none, tunic: HOST.tunic, sleeve: HOST.tunic2, beard: null }));
        const cx = c(), bob = walking ? Math.abs(Math.cos(ph * Math.PI * 2)) * 2 : 0;
        cx.save(); cx.translate(x, y - 44 - bob); ladderShape(-32, 0, 36, 0, 8); cx.restore();
      } else trooper(Object.assign({}, RAIDER, base, { helm: helms.rag, arm: -1.9 + Math.sin(e.t * 7) * 0.2, weapon: W.none, tunic: HOST.tunic, sleeve: HOST.tunic2, shout: true, beard: null }));
      break;
    }
    case 'shield':
      trooper(Object.assign({}, RAIDER, base, { helm: helms.spike, tunic: HOST.tunic, tunic2: HOST.tunic2, sleeve: HOST.tunic, shield: shieldWall, arm: -0.2 + sw * 0.4, weapon: W.axe, beard: null, s: 1.08 }));
      break;
    case 'outrider': {
      const aim = e.state === 'aim', go = e.state === 'charge';
      horse(x, y, { dir: -1, walk: ph, coat: '#4a4a5a', mane: '#1a1a24', saddle: HOST.tunic, id: e.id, dt });
      const lift = ph != null ? Math.abs(Math.cos(ph * Math.PI * 2)) * 3 : 0;
      trooper(Object.assign({}, RAIDER, base, { x: x + 2, y: y - 22 - lift, walk: null, helm: helms.horns, weapon: W.lance, pennant: HOST.tunic, arm: aim || go ? 0.05 : -0.9, shout: aim || go, legs: HOST.leather }));
      if (aim) warnMark(x, y - 74, 1 - e.wind / 0.7, t);
      break;
    }
    case 'ram': drawRam(e, t, pulse); break;
    case 'tower': drawTower(e, t); break;
    case 'bombard': drawBombard(e, t, dt); break;
    case 'warlord': drawWarlord(e, t, dt, pulse); break;
  }
}
// "!" with a ring of pips: how long until the blow lands
export function warnMark(x, y, k, t, color) {
  const cx = c(), s = 1 + Math.sin(t * 20) * 0.08;
  cx.save(); cx.translate(x, y); cx.scale(s, s);
  ell(0, 0, 11, 11, color || '#ff4d4d', 2.4);
  cx.beginPath(); cx.arc(0, 0, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, k))); cx.lineWidth = 3; cx.strokeStyle = '#fff7e8'; cx.stroke();
  label('!', 0, 1, 16, '#fff7e8');
  cx.restore();
}
export function ladderShape(x1, y1, x2, y2, w) {
  const cx = c(), a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
  cx.save(); cx.translate(x1, y1); cx.rotate(a);
  for (const sy of [-w / 2, w / 2]) { line(0, sy, len, sy, 4.2, OUT); line(0, sy, len, sy, 2.4, '#c08a4a'); }
  for (let d = 6; d < len - 2; d += 10) { line(d, -w / 2, d, w / 2, 3, OUT); line(d, -w / 2, d, w / 2, 1.6, '#e0b070'); }
  cx.restore();
}
function drawRam(e, t, pulse) {
  const cx = c(), x = e.x, y = e.y, walking = e.state === 'walk';
  const wind = e.state === 'ram' ? Math.max(0, e.wind) : 0;
  const pull = e.state === 'ram' ? (wind > 0.8 ? 0 : wind > 0 ? (1 - wind / 0.8) : 0) : 0;
  const strike = e.swing > 0 ? e.swing / 0.3 : 0;
  cx.save(); cx.translate(x, y);
  ell(0, 0, 40, 5, 'rgba(0,0,0,.3)');
  // crew legs under the shed
  for (const lx of [-18, -2, 14]) { const s = walking ? Math.sin(e.t * 9 + lx) * 4 : 0; line(lx, -14, lx + s, -1, 4, OUT); line(lx, -14, lx + s, -1, 2.4, HOST.leather2); }
  // wheels
  for (const wx of [-26, 22]) { ell(wx, -8, 8, 8, '#5a3a1a', 2.2); cx.save(); cx.translate(wx, -8); cx.rotate(-e.x / 8); line(-6, 0, 6, 0, 1.6, '#c08a4a'); line(0, -6, 0, 6, 1.6, '#c08a4a'); cx.restore(); }
  // the log swings back on the wind-up, then slams
  const lx = -14 + pull * 16 - strike * 10;
  roundRect(lx - 30, -30, 62, 13, 6); cx.fillStyle = '#8a5a2a'; cx.fill(); cx.lineWidth = 2.2; cx.strokeStyle = OUT; cx.stroke();
  for (const r of [-14, 4, 20]) line(lx + r, -29, lx + r, -18, 1.4, '#5a3a1a');
  // the iron boar's head
  poly([lx - 30, -32, lx - 44, -26, lx - 42, -20, lx - 30, -15], '#6a7078', 2);
  ell(lx - 36, -26, 1.6, 1.6, '#ff4d4d');
  poly([lx - 40, -21, lx - 46, -18, lx - 40, -17], '#f2e6c8', 1.2);
  // the hide roof
  poly([-34, -32, 30, -32, 22, -54, -26, -54], '#a8642a', 2.4);
  for (let i = -24; i < 22; i += 9) line(i, -52, i - 3, -33, 1.4, '#7a4a1a');
  poly([-38, -32, 34, -32, 30, -36, -34, -36], HOST.tunic, 2);
  cx.restore();
  if (e.state === 'ram' && wind > 0) warnMark(x - 30, y - 74, 1 - wind / 1.4, t);
}
function drawTower(e, t) {
  const cx = c(), x = e.x, y = e.y, fade = e.spent ? Math.max(0, 1 - e.t / 1.2) : 1;
  cx.save(); cx.globalAlpha = fade; cx.translate(x, y);
  ell(0, 0, 44, 6, 'rgba(0,0,0,.3)');
  for (const wx of [-28, 0, 28]) { ell(wx, -9, 9, 9, '#5a3a1a', 2.2); }
  poly([-34, -14, 34, -14, 26, -178, -26, -178], '#9a6a3a', 2.6);
  // planks and hide panels
  for (let yy = -30; yy > -170; yy -= 22) line(-32 + (-yy - 14) * 0.05, yy, 32 - (-yy - 14) * 0.05, yy, 1.6, '#6a4a2a');
  poly([-30, -60, 30, -60, 28, -110, -28, -110], '#c9a06a', 2);
  poly([-6, -70, 6, -70, 6, -100, -6, -100], HOST.tunic, 1.6);
  // the bridge at the top: lowers on 'bridge'
  const k = e.state === 'bridge' ? 1 - Math.max(0, e.wind) / 2.2 : e.spent ? 1 : 0;
  cx.save(); cx.translate(-26, -150); cx.rotate(-Math.PI / 2 + k * (Math.PI / 2 - 0.1));
  roundRect(-4, -46, 8, 46, 2); cx.fillStyle = '#7a5a3a'; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = OUT; cx.stroke();
  cx.restore();
  // a banner on top
  const fl = Math.sin(t * 6) * 3;
  line(10, -178, 10, -206, 2.4, OUT);
  poly([10, -206, 30, -200 + fl, 10, -192], HOST.tunic, 1.6);
  cx.restore();
  if (e.state === 'bridge') warnMark(x, y - 220, 1 - e.wind / 2.2, t);
}
function drawBombard(e, t, dt) {
  const cx = c(), x = e.x, y = e.y, k = e.swing > 0 ? e.swing / 0.35 : 0;
  const walking = e.state === 'walk';
  // the gunner, behind
  trooper(Object.assign({}, RAIDER, { x: x + 22, y, id: e.id, t, dt, dir: -1, walk: walking ? (e.t * 1.6) % 1 : null, flash: e.flash, arm: e.fuse ? -0.3 : -1, weapon: W.none, shout: !!e.fuse || k > 0, helm: helms.horns }));
  cx.save(); cx.translate(x, y);
  ell(0, 0, 24, 4, 'rgba(0,0,0,.3)');
  poly([-20, -6, 18, -6, 14, -16, -16, -16], '#6a4a2a', 2.2);
  for (const wx of [-12, 10]) ell(wx, -6, 6, 6, '#3a2a1a', 2);
  cx.save(); cx.translate(0, -18 + k * 3); cx.rotate(-0.7 + k * 0.15);
  roundRect(-10, -9, 30, 18, 8); cx.fillStyle = '#2a2f36'; cx.fill(); cx.lineWidth = 2.4; cx.strokeStyle = OUT; cx.stroke();
  cx.fillStyle = '#4a505a'; cx.fillRect(-4, -9, 3, 18); cx.fillRect(8, -9, 3, 18);
  ell(20, 0, 4, 7, '#111', 1.6);
  if (k > 0.3) { ell(28, 0, 10 * k + 4, 8 * k + 3, '#ffd166'); ell(26, 0, 5 * k + 2, 4 * k + 2, '#ffffff'); }
  cx.restore();
  // the fuse: a fizzing spark that runs down
  if (e.fuse) {
    const f = Math.max(0, e.fuse / 1.3), fx = -6 + f * 10, fy = -28 - f * 10;
    line(-6, -24, fx, fy, 1.6, '#3a2a1a');
    ell(fx, fy, 3 + Math.random() * 2, 3 + Math.random() * 2, '#ffd166'); ell(fx, fy, 1.5, 1.5, '#fff');
  }
  cx.restore();
  if (e.fuse) warnMark(x, y - 64, 1 - e.fuse / 1.3, t, '#ff9f1c');
}
function drawWarlord(e, t, dt, pulse) {
  const ph = e.state === 'walk' && !(e.hornWind > 0) ? (e.t * 1.2) % 1 : null;
  const smashing = e.state === 'smash' && e.wind < 1.2;
  const sw = e.swing > 0 ? e.swing / 0.4 : 0;
  const horn = e.hornWind > 0;
  const cape = spring('cape' + e.id, ph != null ? 0.4 : 0.15, dt);
  const cx = c();
  cx.save(); cx.translate(e.x, e.y); cx.scale(-1, 1);
  // cape behind
  cx.save(); cx.translate(-4, -50 * 1.9); cx.rotate(cape); poly([0, 0, -22, 50, 6, 46], '#8a1f1f', 2.2); cx.restore();
  cx.restore();
  trooper({ x: e.x, y: e.y, dir: -1, s: 1.9, id: e.id, t, dt, walk: ph, flash: e.flash, pulse, skin: '#b07850', tunic: '#5a1a1a', tunic2: '#2a0a0a', trim: HOST.trim, legs: '#2a1a1a', sleeve: '#3a3a44', beard: '#3a1a0a',
    helm(c2, o, hy) {
      for (const sx of [-1, 1]) { c2.beginPath(); c2.moveTo(sx * 5, hy - 6); c2.quadraticCurveTo(sx * 18, hy - 6, sx * 17, hy - 22); c2.quadraticCurveTo(sx * 13, hy - 10, sx * 3, hy - 9); c2.closePath(); c2.fillStyle = '#f2e6c8'; c2.fill(); c2.lineWidth = 1.8; c2.strokeStyle = OUT; c2.stroke(); }
      c2.beginPath(); c2.arc(0, hy - 2, 8.5, Math.PI, 0); c2.closePath(); c2.fillStyle = '#4a505a'; c2.fill(); c2.lineWidth = 2; c2.strokeStyle = OUT; c2.stroke();
      // the iron jaw
      roundRect(-3, hy + 1, 11, 6, 2); c2.fillStyle = '#9aa3ad'; c2.fill(); c2.stroke();
      for (let i = 0; i < 4; i++) c2.fillRect(-1 + i * 2.5, hy + 1, 1, 3);
    },
    arm: horn ? -2.2 : smashing ? -2.4 + sw * 3 : -0.4 + sw * 2,
    weapon: horn ? (c2) => { c2.beginPath(); c2.moveTo(0, -3); c2.quadraticCurveTo(14, -10, 18, 4); c2.lineTo(13, 5); c2.quadraticCurveTo(10, -3, 0, 3); c2.closePath(); c2.fillStyle = '#f2e6c8'; c2.fill(); c2.lineWidth = 1.6; c2.strokeStyle = OUT; c2.stroke(); } : W.maul,
    shout: horn || smashing || sw > 0, brow: -1 });
  if (horn) warnMark(e.x, e.y - 120, 1 - e.hornWind / 1.5, t, '#c77dff');
  if (smashing && e.wind > 0) warnMark(e.x - 30, e.y - 120, 1 - e.wind / 2.0, t);
}

// ---------- shots ----------
export function drawShot(sh, t) {
  const cx = c(), k = Math.min(1, sh.t / sh.T);
  const x = sh.x0 + (sh.tx - sh.x0) * k, arc = sh.kind === 'shell' ? 70 : sh.kind === 'arrow' ? 28 : 6;
  const y = sh.y0 + (sh.ty - sh.y0) * k - Math.sin(k * Math.PI) * arc * Math.min(1, Math.abs(sh.tx - sh.x0) / 300);
  const k2 = Math.min(1, k + 0.04);
  const x2 = sh.x0 + (sh.tx - sh.x0) * k2, y2 = sh.y0 + (sh.ty - sh.y0) * k2 - Math.sin(k2 * Math.PI) * arc * Math.min(1, Math.abs(sh.tx - sh.x0) / 300);
  const a = Math.atan2(y2 - y, x2 - x);
  if (sh.kind === 'arrow') {
    cx.save(); cx.translate(x, y); cx.rotate(a);
    line(-12, 0, 4, 0, 2.6, OUT); line(-12, 0, 4, 0, 1.4, '#c08a4a');
    poly([4, -2.2, 9, 0, 4, 2.2], sh.fire ? '#ff9f1c' : '#d4dee8', 1);
    poly([-12, 0, -16, -3.5, -9, 0, -16, 3.5], '#fff7e8', 0.8);
    if (sh.fire) { ell(6, 0, 4 + Math.random() * 2, 3, 'rgba(255,159,28,.6)'); }
    cx.restore();
  } else if (sh.kind === 'ball') {
    line(x - Math.cos(a) * 16, y - Math.sin(a) * 16, x, y, 2, 'rgba(255,255,255,.6)');
    ell(x, y, 2.6, 2.6, '#2a2f36', 1.2);
  } else {
    ell(x, y, 6, 6, '#2a2f36', 2); ell(x - 2, y - 2, 2, 2, '#8a929c');
  }
}
export function drawShell(sh) {
  const k = Math.min(1, sh.t / sh.T);
  const x = sh.x0 + (sh.x1 - sh.x0) * k, y = sh.y0 + (sh.y1 - sh.y0) * k - Math.sin(k * Math.PI) * 170;
  ell(x, y, 7, 7, '#3a1a10', 2); ell(x - 2, y - 2, 2.5, 2.5, '#ff9f1c');
  return { x, y };
}

// ---------- the castle ----------
// Drawn in two layers so defenders stand behind the parapet and in front of
// the wall face. Stone is cached per (season, keep, tree) in an offscreen canvas.
let cache = null, cacheKey = '';
const STONE = ['#a9a2b8', '#948ca6', '#bdb6ca'];
export function castleKey(s) { return [s.season, s.keep.turret, s.keep.mason, s.keep.bell, s.keep.banners, s.tree.walls].join(','); }
function stoneBlock(cx, x, y, w, h, seed) {
  const base = STONE[Math.floor(hash(seed) * 3)];
  cx.fillStyle = base; cx.fillRect(x, y, w, h);
  cx.fillStyle = 'rgba(255,255,255,.18)'; cx.fillRect(x, y, w, 2);
  cx.fillStyle = 'rgba(0,0,0,.14)'; cx.fillRect(x, y + h - 2, w, 2);
}
function stones(cx, x0, y0, x1, y1, seed) {
  for (let y = y0, r = 0; y < y1; y += 16, r++) {
    for (let x = x0 - (r % 2 ? 14 : 0); x < x1; x += 28) {
      const xa = Math.max(x0, x), xb = Math.min(x1, x + 28);
      if (xb > xa) stoneBlock(cx, xa, y, xb - xa, Math.min(16, y1 - y), seed + r * 31 + x);
    }
  }
  cx.strokeStyle = 'rgba(42,15,44,.35)'; cx.lineWidth = 1;
  for (let y = y0, r = 0; y < y1; y += 16, r++) { cx.beginPath(); cx.moveTo(x0, y); cx.lineTo(x1, y); cx.stroke(); for (let x = x0 - (r % 2 ? 14 : 0); x < x1; x += 28) if (x > x0) { cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x, Math.min(y1, y + 16)); cx.stroke(); } }
}
function merlons(cx, x0, x1, y, h, w, gap) {
  for (let x = x0; x < x1 - 2; x += w + gap) {
    const ww = Math.min(w, x1 - x);
    cx.beginPath(); cx.rect(x, y - h, ww, h); cx.fillStyle = STONE[2]; cx.fill(); cx.lineWidth = 2.2; cx.strokeStyle = OUT; cx.stroke();
    cx.fillStyle = 'rgba(255,255,255,.25)'; cx.fillRect(x + 2, y - h + 2, ww - 4, 3);
  }
}
function buildCastle(s) {
  const cv = cache && cache.cv || document.createElement('canvas');
  const sc = Math.min(2, (window.devicePixelRatio || 1) * 1.2);
  cv.width = 260 * sc; cv.height = 400 * sc;
  const cx = cv.getContext('2d'); cx.setTransform(sc, 0, 0, sc, 0, 0); cx.clearRect(0, 0, 260, 400);
  const G = FIELD.ground, X = FIELD.wallX;
  const prev = V.ctx; V.ctx = cx;
  // main wall body (behind everything)
  cx.save(); cx.beginPath(); cx.rect(0, 186, X, G - 186); cx.clip(); stones(cx, 0, 186, X, G, 7); cx.restore();
  cx.lineWidth = 2.6; cx.strokeStyle = OUT; cx.strokeRect(0, 186, X, G - 186);
  // the thick-wall buttress
  if (s.tree.walls >= 1) { poly([X - 4, G, X + 10, G, X + 4, 300, X - 4, 300], STONE[1], 2.4); }
  // mason's lodge: a stone plinth along the base, thicker per level
  if (s.keep.mason) { rect(0, G - 6 - s.keep.mason * 4, X, 6 + s.keep.mason * 4, '#7d7593', 2.2); }
  // the tower
  cx.save(); cx.beginPath(); cx.rect(146, 114, X - 146, G - 114); cx.clip(); stones(cx, 146, 114, X, G, 91); cx.restore();
  cx.lineWidth = 2.6; cx.strokeStyle = OUT; cx.strokeRect(146, 114, X - 146, G - 114);
  // tower windows
  for (const wy of [140, 200]) { roundRect(172, wy, 12, 22, 6); cx.fillStyle = '#2a1a3a'; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = OUT; cx.stroke(); }
  // the gate
  cx.beginPath(); cx.moveTo(150, G); cx.lineTo(150, 322); cx.arc(178, 322, 28, Math.PI, 0); cx.lineTo(206, G); cx.closePath();
  cx.fillStyle = '#2a1a1a'; cx.fill(); cx.lineWidth = 2.6; cx.strokeStyle = OUT; cx.stroke();
  const iron = s.tree.walls >= 3;
  for (let gx = 156; gx <= 200; gx += 8) line(gx, G - 1, gx, 300 + Math.abs(gx - 178) * 0.6, 3, iron ? '#8fa3b8' : '#8a5a2a');
  for (const gy of [334, 356]) line(152, gy, 204, gy, 3, iron ? '#8fa3b8' : '#8a5a2a');
  if (iron) for (let gx = 156; gx <= 200; gx += 8) for (const gy of [334, 356]) ell(gx, gy, 1.6, 1.6, '#e8eef4');
  // arrow slits in the wall
  for (const sx of [34, 92]) { roundRect(sx, 226, 6, 22, 3); cx.fillStyle = '#2a1a3a'; cx.fill(); cx.lineWidth = 1.6; cx.strokeStyle = OUT; cx.stroke(); }
  // the west turret (keep upgrade)
  if (s.keep.turret) {
    cx.save(); cx.beginPath(); cx.rect(0, 138, 34, G - 138); cx.clip(); stones(cx, 0, 138, 34, G, 51); cx.restore();
    cx.lineWidth = 2.6; cx.strokeStyle = OUT; cx.strokeRect(0, 138, 34, G - 138);
  }
  // the bell (keep upgrade) in an arch on the tower
  if (s.keep.bell) { roundRect(186, 152, 22, 30, 10); cx.fillStyle = '#3a2a4a'; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = OUT; cx.stroke(); }
  V.ctx = prev;
  cache = { cv, sc };
}
export function drawCastleBack(s, t, pulse, wallFrac) {
  const key = castleKey(s);
  if (!cache || key !== cacheKey) { buildCastle(s); cacheKey = key; }
  const cx = c();
  cx.drawImage(cache.cv, 0, 0, 260, 400);
  // bell swings on the beat
  if (s.keep.bell) { const a = Math.sin(t * 3) * 0.15 * (0.5 + pulse); cx.save(); cx.translate(197, 158); cx.rotate(a); poly([-7, 16, 7, 16, 5, 4, -5, 4], '#ffd23f', 1.8); ell(0, 3, 4, 3, '#ffd23f', 1.6); ell(0, 18, 2, 2, '#b8860b'); cx.restore(); }
  // banners (keep upgrade) on the wall face, waving
  if (s.keep.banners) for (const bx of [22, 80]) {
    const w = Math.sin(t * 3 + bx) * 2;
    cx.save(); cx.translate(bx, 194);
    poly([0, 0, 22, 0, 22 + w, 58, 11 + w, 50, w, 58], HOLD.tunic, 2);
    poly([7 + w * 0.5, 14, 15 + w * 0.5, 14, 15 + w * 0.6, 30, 11 + w * 0.6, 36, 7 + w * 0.6, 30], HOLD.trim, 1.4);
    cx.restore();
  }
  // damage: cracks and soot as the wall wears down
  if (wallFrac < 0.7) crack(cx, 120, 300, 1.2);
  if (wallFrac < 0.45) { crack(cx, 60, 260, 1); crack(cx, 190, 250, 0.9); }
  if (wallFrac < 0.25) { crack(cx, 30, 330, 1.3); ell(150, 220, 24, 14, 'rgba(30,20,30,.25)'); }
  // torches either side of the gate flare on the beat
  for (const tx of [140, 216]) torch(cx, tx, 300, t, pulse);
  // the oil cauldron (day upgrade) above the gate
  if (s.tree.walls >= 2) {
    line(196, 182, 228, 182, 3, OUT); line(226, 182, 226, 196, 2, OUT);
    ell(226, 204, 10, 8, '#3a3f48', 2.2); ell(226, 197, 9, 3, '#c97a2a', 1.4);
    for (let i = 0; i < 2; i++) { const k = (t * 0.7 + i * 0.5) % 1; ell(222 + i * 7, 192 - k * 16, 3 + k * 4, 3 + k * 4, `rgba(255,255,255,${0.35 * (1 - k)})`); }
  }
}
function crack(cx, x, y, s) { cx.save(); cx.translate(x, y); cx.scale(s, s); cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(6, 10); cx.lineTo(2, 18); cx.lineTo(9, 30); cx.moveTo(6, 10); cx.lineTo(16, 14); cx.lineWidth = 2.2; cx.strokeStyle = OUT; cx.stroke(); cx.restore(); }
function torch(cx, x, y, t, pulse) {
  line(x, y, x, y - 16, 3.4, OUT); line(x, y, x, y - 16, 2, '#8a5a2a');
  const f = 1 + pulse * 0.4 + Math.sin(t * 17 + x) * 0.1;
  cx.save(); cx.translate(x, y - 18); cx.scale(f, f);
  ell(0, -4, 10, 12, 'rgba(255,180,80,.18)');
  poly([-4, 0, 0, -12 - Math.sin(t * 13 + x) * 2, 4, 0], '#ff9f1c'); poly([-2, 0, 0, -7, 2, 0], '#ffe066');
  cx.restore();
}
// parapets drawn over the defenders' legs
export function drawCastleFront(s) {
  const cx = c();
  merlons(cx, 0, 146, 186, 18, 16, 10);
  merlons(cx, 146, FIELD.wallX, 114, 18, 14, 9);
  if (s.keep.turret) merlons(cx, 0, 34, 138, 16, 9, 6);
  // the gallery: a timber hoarding on brackets, cannon look out of it
  line(100, 276, 232, 276, 7, OUT); line(100, 276, 232, 276, 4.6, '#8a5a2a');
  for (const bx of [108, 160, 220]) poly([bx - 4, 276, bx + 4, 276, bx, 300], '#6a4a2a', 1.8);
  rect(100, 262, 132, 10, '#a8642a', 2);
  poly([96, 238, 236, 238, 228, 226, 104, 226], '#8a3a2a', 2.2);
  for (let x = 108; x < 228; x += 14) line(x, 228, x - 2, 237, 1.2, '#5a2a1a');
  // a flag on the tower, waving
  const tt = performance.now() / 1000;
  line(200, 96, 200, 50, 3, OUT);
  const w = Math.sin(tt * 4) * 4;
  poly([200, 50, 236, 56 + w, 230, 66 + w * 0.6, 236, 76 + w, 200, 72], HOLD.tunic, 2);
  poly([210, 58, 216, 58 + w * 0.3, 216, 66 + w * 0.3, 210, 66], HOLD.trim, 1);
}

// a small portrait of a defender for the pick menu
export function portrait(cv, type) {
  const cx = cv.getContext('2d'), sc = cv.width / 60;
  const prev = V.ctx; V.ctx = cx;
  cx.setTransform(sc, 0, 0, sc, 0, 0); cx.clearRect(0, 0, 60, 60);
  const a = { id: 3, t: 0.5, anim: 0, lvl: 1, dt: 0, pulse: 0 };
  if (type === 'archer') drawArcher(24, 56, a, -0.1);
  else if (type === 'gunner') drawGunner(20, 56, a, 0);
  else if (type === 'cannon') drawCannon(32, 56, a, -0.2);
  else if (type === 'spear') drawSpear(26, 56, Object.assign(a, { dir: 1 }));
  else if (type === 'rider') { cx.translate(30, 60); cx.scale(0.72, 0.72); cx.translate(-30, -60); drawRider(26, 58, Object.assign(a, { dir: 1 })); }
  V.ctx = prev;
}
export { mix };

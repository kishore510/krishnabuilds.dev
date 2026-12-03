// Everything with a face: the Kestrel (your ship and its pilot), the
// creatures of each sector, the four bosses, and the shots and pods. All
// drawn in code with bold outlines; bullets are pre-rendered sprites.
import { V, OUT, ell, line, poly, glow, hexA, mix, star4, roundRect, label } from './gfx.js';
import { ETYPES, WEAPONS, PODS } from './data.js';

const TAU = Math.PI * 2;

// ---------- the ship's rig ----------
export function makeRig() { return { t: 0, lean: 0, leanV: 0, sq: 0, sqV: 0, blink: 0, nextBlink: 2, hurt: 0, cheer: 0, look: 0 }; }
function spring(o, k, v, target, stiff, damp, dt) { o[v] += ((target - o[k]) * stiff - o[v] * damp) * dt; o[k] += o[v] * dt; }
export function rigKick(rig, kind) {
  if (kind === 'shoot') rig.sqV -= 2.2;
  else if (kind === 'hurt') { rig.hurt = 0.8; rig.leanV += 14; rig.sqV -= 8; }
  else if (kind === 'salvo') { rig.sqV += 10; rig.cheer = 0.9; }
  else if (kind === 'pod') { rig.sqV += 6; rig.cheer = 0.6; }
}
export function rigUpdate(rig, dt, vx) {
  rig.t += dt;
  spring(rig, 'lean', 'leanV', Math.max(-1, Math.min(1, vx / 520)), 120, 13, dt);
  spring(rig, 'sq', 'sqV', 0, 300, 12, dt);
  rig.hurt = Math.max(0, rig.hurt - dt); rig.cheer = Math.max(0, rig.cheer - dt);
  rig.nextBlink -= dt; if (rig.nextBlink <= 0) { rig.blink = 0.12; rig.nextBlink = 1.6 + Math.random() * 2.8; }
  rig.blink = Math.max(0, rig.blink - dt);
}

// o: { weapon, level, shield, invuln, pulse, meterFull, dying }
export function drawShip(rig, x, y, o) {
  const c = V.ctx, t = rig.t;
  if (o.invuln > 0 && !o.dying && Math.floor(t * 14) % 2 === 0) c.globalAlpha = 0.45;
  const lean = rig.lean, sx = 1 + rig.sq * 0.08, sy = 1 - rig.sq * 0.08;
  const accent = WEAPONS[o.weapon].color;
  c.save(); c.translate(x, y); c.rotate(lean * 0.16); c.scale(sx, sy);
  // thrusters: twin flames, longer with the beat
  const fl = 10 + (o.pulse || 0) * 6 + Math.sin(t * 40) * 2;
  for (const s of [-1, 1]) {
    const fx = s * 7 - lean * 2;
    poly([[fx - 4, 12], [fx, 12 + fl * 1.25], [fx + 4, 12]], '#ff9f1c');
    poly([[fx - 2, 12], [fx, 12 + fl * 0.7], [fx + 2, 12]], '#fff3b0');
  }
  // wings: the near one widens and the far one narrows as it banks
  const wl = 1 - lean * 0.35, wr = 1 + lean * 0.35;
  poly([[-6, -2], [-6 - 17 * wl, 9], [-6 - 15 * wl, 14], [-4, 11]], accent, 2.4);
  poly([[6, -2], [6 + 17 * wr, 9], [6 + 15 * wr, 14], [4, 11]], accent, 2.4);
  ell(-6 - 15 * wl, 10, 2.2, 2.2, '#ffffff');
  ell(6 + 15 * wr, 10, 2.2, 2.2, '#ffffff');
  // weapon pods on the wings show the level
  for (let i = 1; i < o.level; i++) for (const s of [-1, 1]) { const k = s < 0 ? wl : wr; roundRect(s * (8 + i * 5 * k) - 2, -1, 4, 9, 2); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); }
  // hull: a cream teardrop with an accent stripe
  c.beginPath(); c.moveTo(0, -20); c.bezierCurveTo(11, -12, 11, 6, 8, 13); c.lineTo(-8, 13); c.bezierCurveTo(-11, 6, -11, -12, 0, -20); c.closePath();
  c.fillStyle = '#fff7e8'; c.fill();
  c.save(); c.clip(); c.fillStyle = accent; c.fillRect(-12, 6, 24, 3.5); c.fillStyle = hexA('#2a0f2c', 0.12); c.fillRect(2 + lean * 3, -20, 12, 40); c.restore();
  c.lineWidth = 2.6; c.lineJoin = 'round'; c.strokeStyle = OUT; c.stroke();
  // cockpit and pilot
  ell(0, -5, 6.2, 7.2, '#3a2b6b', 2.2);
  c.save(); c.beginPath(); c.ellipse(0, -5, 6.2, 7.2, 0, 0, TAU); c.clip();
  ell(lean * 1.4, -3, 4.6, 4.8, '#ffcf9e'); // face
  ell(lean * 1.4, -7.5, 5, 2.6, '#ff6b8b'); // helmet band
  const ey = -3.2, blink = rig.blink > 0;
  for (const s of [-1, 1]) {
    const ex = lean * 1.8 + s * 1.9;
    if (blink) line(ex - 0.9, ey, ex + 0.9, ey, 1, OUT);
    else if (rig.hurt > 0) { line(ex - 0.9, ey - 0.9, ex + 0.9, ey + 0.9, 1, OUT); line(ex - 0.9, ey + 0.9, ex + 0.9, ey - 0.9, 1, OUT); }
    else ell(ex, ey, 0.9, rig.cheer > 0 ? 0.5 : 1.1, OUT);
  }
  if (rig.cheer > 0) { c.beginPath(); c.arc(lean * 1.4, -1.2, 1.6, 0, Math.PI); c.fillStyle = OUT; c.fill(); }
  else if (rig.hurt > 0) ell(lean * 1.4, -0.6, 1, 1.2, OUT);
  ell(-2.5, -9, 2.2, 1.4, hexA('#ffffff', 0.6)); // glass shine
  c.restore();
  c.restore();
  c.globalAlpha = 1;
  // the core: the one spot that can be hit, always drawn on top
  if (!o.dying) {
    glow(x, y, 9, '#ffffff', 0.55);
    ell(x, y, 3.6, 3.6, '#ffffff', 1.6);
    ell(x, y, 1.6, 1.6, o.meterFull ? '#ffd166' : '#ff4d6d');
  }
  if (o.shield) {
    const r = 24 + Math.sin(t * 6) * 1.5;
    c.strokeStyle = hexA('#9dff8a', 0.9); c.lineWidth = 2.5; c.beginPath(); c.arc(x, y - 2, r, 0, TAU); c.stroke();
    c.fillStyle = hexA('#9dff8a', 0.12); c.fill();
    c.strokeStyle = hexA('#ffffff', 0.7); c.lineWidth = 2; c.beginPath(); c.arc(x, y - 2, r - 5, -2.4, -1.6); c.stroke();
  }
}

// ---------- creatures ----------
function eye(x, y, r, look, blink, mood) {
  const c = V.ctx;
  ell(x, y, r, r, '#ffffff', 2);
  if (blink) { c.save(); c.beginPath(); c.ellipse(x, y, r, r, 0, 0, TAU); c.clip(); c.fillStyle = mood === 'charge' ? '#ff4d6d' : '#8a6bb8'; c.fillRect(x - r, y - r, r * 2, r * 1.6); c.restore(); ell(x, y, r, r, null, 2); return; }
  const px = x + look * r * 0.38, py = y + r * 0.22;
  ell(px, py, r * 0.55, r * 0.6, mood === 'charge' ? '#ff4d6d' : OUT);
  ell(px - r * 0.18, py - r * 0.22, r * 0.18, r * 0.18, '#ffffff');
  if (mood === 'angry') { line(x - r * 1.05, y - r * 1.2, x + r * 0.6, y - r * 0.55, 2.4, OUT); }
}
// e: an enemy from the rules; T: seconds; pulse: 0..1 on the beat
export function drawEnemy(e, T, pulse) {
  const c = V.ctx, d = ETYPES[e.type];
  const bob = Math.sin(T * 3 + e.id) * 1.5 - (pulse || 0) * 1.5;
  const charge = e.charge > 0, beamOn = e.state === 'beam';
  const blink = ((T * 0.7 + e.id * 0.37) % 3.2) < 0.1;
  const mood = charge || beamOn ? 'charge' : e.state === 'dive' ? 'angry' : '';
  const x = e.x, y = e.y + bob, r = d.r;
  const flap = Math.sin(T * 12 + e.id) ;
  if (charge || beamOn) glow(x, y, r * 2.6, d.body, 0.35 + 0.25 * Math.sin(T * 30));
  c.save(); c.translate(x, y);
  if (e.state === 'dive') c.rotate(Math.max(-0.5, Math.min(0.5, e.look * 0.4)));
  const body = d.body, rim = d.rim;
  switch (e.type) {
    case 'bloop': {
      for (const s of [-1, 1]) poly([[s * r * 0.7, 0], [s * r * (1.55 + flap * 0.15), -r * 0.4 + flap * 3], [s * r * 1.3, r * 0.45]], rim, 2);
      poly([[-r * 0.5, -r * 0.7], [-r * 0.35, -r * 1.35], [-r * 0.1, -r * 0.8]], '#7af0ff', 1.8);
      poly([[r * 0.5, -r * 0.7], [r * 0.35, -r * 1.35], [r * 0.1, -r * 0.8]], '#7af0ff', 1.8);
      ell(0, 0, r, r * 0.92, body, 2.6);
      ell(-r * 0.35, -r * 0.4, r * 0.3, r * 0.18, hexA('#ffffff', 0.5));
      eye(0, -1, r * 0.52, e.look, blink, mood);
      break;
    }
    case 'swoop': {
      const w = r * (1.9 + flap * 0.12);
      c.beginPath(); c.moveTo(0, -r * 0.7); c.quadraticCurveTo(w * 0.6, -r * 0.9, w, r * 0.1 + flap * 3); c.quadraticCurveTo(w * 0.5, r * 0.2, r * 0.3, r * 0.9); c.lineTo(0, r * 1.5); c.lineTo(-r * 0.3, r * 0.9); c.quadraticCurveTo(-w * 0.5, r * 0.2, -w, r * 0.1 + flap * 3); c.quadraticCurveTo(-w * 0.6, -r * 0.9, 0, -r * 0.7); c.closePath();
      c.fillStyle = body; c.fill(); c.lineWidth = 2.6; c.lineJoin = 'round'; c.strokeStyle = OUT; c.stroke();
      line(-w * 0.75, r * 0.05, -r * 0.4, -r * 0.2, 2, rim); line(w * 0.75, r * 0.05, r * 0.4, -r * 0.2, 2, rim);
      eye(0, 0, r * 0.48, e.look, blink, mood);
      break;
    }
    case 'shell': {
      ell(0, r * 0.1, r * 1.05, r * 0.95, body, 2.6);
      eye(0, r * 0.25, r * 0.42, e.look, blink, mood);
      // armour plates fall away as it takes damage
      const plates = Math.ceil((e.hp / e.maxHp) * 4);
      for (let i = 0; i < 4; i++) {
        if (i >= plates) continue;
        const a0 = Math.PI + (i / 4) * Math.PI, a1 = a0 + Math.PI / 4;
        c.beginPath(); c.arc(0, r * 0.1, r * 1.22, a0 + 0.04, a1 - 0.04); c.arc(0, r * 0.1, r * 0.72, a1 - 0.04, a0 + 0.04, true); c.closePath();
        c.fillStyle = i % 2 ? '#c9853a' : '#e8a25a'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
      }
      break;
    }
    case 'spindle': {
      const spin = T * (charge ? 9 : 2) + e.id;
      c.save(); c.rotate(spin); c.beginPath();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, rr = i % 2 ? r * 0.7 : r * 1.35; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      c.closePath(); c.fillStyle = charge ? mix(body, '#ffffff', 0.4 + 0.3 * Math.sin(T * 30)) : body; c.fill(); c.lineWidth = 2.4; c.lineJoin = 'round'; c.strokeStyle = OUT; c.stroke();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ell(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05, 2, 2, rim); }
      c.restore();
      eye(0, 0, r * 0.5, e.look, blink, mood);
      break;
    }
    case 'splitter': {
      const wob = Math.sin(T * 5 + e.id) * 1.5;
      ell(-r * 0.45, wob, r * 0.72, r * 0.8, body, 2.6);
      ell(r * 0.45, -wob, r * 0.72, r * 0.8, body, 2.6);
      ell(-r * 0.2, 0, r * 0.4, r * 0.55, body);
      line(0, -r * 0.55, 0, r * 0.55, 1.6, hexA('#2a0f2c', 0.4));
      eye(-r * 0.45, wob - 1, r * 0.34, e.look, blink, mood);
      eye(r * 0.45, -wob - 1, r * 0.34, e.look, blink, mood);
      break;
    }
    case 'lancer': {
      const glowing = beamOn;
      poly([[0, r * 2.1], [-r * 0.3, r * 0.6], [r * 0.3, r * 0.6]], glowing ? '#fff3b0' : '#ffd6d6', 2.2);
      poly([[0, -r * 1.3], [r * 0.95, 0], [0, r * 0.9], [-r * 0.95, 0]], body, 2.6);
      for (const s of [-1, 1]) poly([[s * r * 0.8, -r * 0.1], [s * r * (1.6 + flap * 0.1), -r * 0.6], [s * r * 1.2, r * 0.3]], rim, 2);
      eye(0, -r * 0.1, r * 0.42, e.look, blink, mood);
      break;
    }
    case 'carrier': {
      const pc = PODS[e.pod] ? PODS[e.pod].color : '#ffffff';
      for (const s of [-1, 1]) { c.save(); c.translate(s * r * 1.15, -r * 0.5); c.scale(Math.abs(Math.sin(T * 25)), 1); ell(0, 0, r * 0.55, r * 0.16, '#fff4c2', 1.6); c.restore(); line(s * r * 0.7, -r * 0.2, s * r * 1.15, -r * 0.5, 2, OUT); }
      ell(0, 0, r * 1.05, r * 0.95, body, 2.6);
      ell(0, r * 0.15, r * 0.6, r * 0.6, hexA(pc, 0.9), 2);
      label(PODS[e.pod] ? PODS[e.pod].label : '?', 0, r * 0.17, 12, '#ffffff');
      eye(0, -r * 0.55, r * 0.3, e.look, blink, mood);
      ell(-r * 0.55, -r * 0.35, r * 0.2, r * 0.13, hexA('#ffffff', 0.6));
      break;
    }
  }
  c.restore();
  if (e.flash > 0) { c.globalAlpha = 0.75; ell(x, y, r * 1.1, r * 1.1, '#ffffff'); c.globalAlpha = 1; }
  if (charge) {
    const k = 1 - Math.max(0, e.charge) / 0.9;
    c.strokeStyle = hexA('#ff4d6d', 0.9); c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, r * (2.2 - k * 1.1), 0, TAU); c.stroke();
  }
}

// ---------- bosses ----------
export function drawBoss(B, T, pulse) {
  const c = V.ctx, d = B.d, charging = B.charge > 0;
  for (const p of B.parts) {
    if (!p.alive) continue;
    if (p.kind === 'orb') { drawOrb(p, T); continue; }
    const x = p.x, y = p.y, r = p.r * (1 + (pulse || 0) * 0.02);
    if (charging || B.lunge) glow(x, y, r * 2.2, d.color, 0.3 + 0.2 * Math.sin(T * 25));
    if (B.id === 'hullmaw') drawHullmaw(B, x, y, r, T, charging);
    else if (B.id === 'orrery') drawOrreryCore(x, y, r, T, charging, B);
    else if (B.id === 'twins') drawLantern(B, p, x, y, r, T, charging);
    else drawCorona(B, x, y, r, T, charging);
    if (p.flash > 0) { c.globalAlpha = 0.28; ell(x, y, r, r, '#ffffff'); c.globalAlpha = 1; }
  }
}
function drawHullmaw(B, x, y, r, T, charging) {
  const c = V.ctx, open = charging || B.lunge ? 0.9 : 0.25 + 0.1 * Math.sin(T * 2);
  ell(x, y, r, r, '#ff7b54', 3.4);
  // craters
  for (const [cx, cy, cr] of [[-0.5, -0.45, 0.18], [0.55, -0.3, 0.14], [0.6, 0.35, 0.1], [-0.65, 0.2, 0.11]]) ell(x + cx * r, y + cy * r, cr * r, cr * r * 0.8, '#e85d3a', 2);
  ell(x - r * 0.35, y - r * 0.6, r * 0.25, r * 0.12, hexA('#ffffff', 0.4));
  // the jaw
  const jh = r * (0.18 + open * 0.42);
  c.beginPath(); c.ellipse(x, y + r * 0.38, r * 0.62, jh, 0, 0, TAU); c.fillStyle = '#4a0f2c'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.save(); c.beginPath(); c.ellipse(x, y + r * 0.38, r * 0.62, jh, 0, 0, TAU); c.clip();
  for (let i = -3; i <= 3; i++) { poly([[x + i * r * 0.17 - 5, y + r * 0.38 - jh], [x + i * r * 0.17, y + r * 0.38 - jh + 10], [x + i * r * 0.17 + 5, y + r * 0.38 - jh]], '#fff7e8', 1.5); poly([[x + i * r * 0.17 - 5, y + r * 0.38 + jh], [x + i * r * 0.17, y + r * 0.38 + jh - 9], [x + i * r * 0.17 + 5, y + r * 0.38 + jh]], '#fff7e8', 1.5); }
  ell(x, y + r * 0.38 + jh * 0.6, r * 0.3, jh * 0.4, '#ff4d6d');
  c.restore();
  eye(x, y - r * 0.25, r * 0.28, Math.sin(T * 0.8) * 0.8, ((T % 4) < 0.12), charging ? 'charge' : 'angry');
}
function drawOrreryCore(x, y, r, T, charging, B) {
  const c = V.ctx;
  c.save(); c.translate(x, y); c.rotate(-0.25);
  c.beginPath(); c.ellipse(0, 0, r * 1.7, r * 0.45, 0, Math.PI, TAU); c.lineWidth = 7; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#ffd166'; c.stroke();
  c.restore();
  ell(x, y, r, r, '#4cc9f0', 3.2);
  c.save(); c.beginPath(); c.ellipse(x, y, r, r, 0, 0, TAU); c.clip();
  for (let i = -2; i <= 2; i++) { c.fillStyle = i % 2 ? '#3aa6cf' : '#62d5f5'; c.fillRect(x - r, y + i * r * 0.36 - r * 0.08, r * 2, r * 0.16); }
  c.restore(); ell(x, y, r, r, null, 3.2);
  c.save(); c.translate(x, y); c.rotate(-0.25);
  c.beginPath(); c.ellipse(0, 0, r * 1.7, r * 0.45, 0, 0, Math.PI); c.lineWidth = 7; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#ffd166'; c.stroke();
  c.restore();
  eye(x, y - 2, r * 0.36, Math.sin(T) * 0.7, (T % 3.6) < 0.1, charging ? 'charge' : '');
}
function drawOrb(p, T) {
  const c = V.ctx, k = Math.max(0, p.hp / p.maxHp);
  ell(p.x, p.y, p.r, p.r, mix('#9aa7c7', '#dfe7ff', k), 2.4);
  ell(p.x - p.r * 0.3, p.y - p.r * 0.2, p.r * 0.25, p.r * 0.2, '#8190b5');
  ell(p.x + p.r * 0.35, p.y + p.r * 0.3, p.r * 0.15, p.r * 0.12, '#8190b5');
  if (k < 0.66) line(p.x - p.r * 0.6, p.y - p.r * 0.5, p.x + p.r * 0.1, p.y + p.r * 0.2, 1.8, OUT);
  if (k < 0.33) line(p.x + p.r * 0.1, p.y + p.r * 0.2, p.x + p.r * 0.5, p.y - p.r * 0.4, 1.8, OUT);
  if (p.flash > 0) { c.globalAlpha = 0.6; ell(p.x, p.y, p.r, p.r, '#ffffff'); c.globalAlpha = 1; }
}
function drawLantern(B, p, x, y, r, T, charging) {
  const c = V.ctx, alone = B.parts.filter((q) => q.kind === 'core' && q.alive).length === 1;
  const flame = alone ? '#ff4d6d' : '#ffd166';
  line(x, y - r * 1.5, x, y - r * 1.05, 3, OUT);
  c.beginPath(); c.arc(x, y - r * 1.6, r * 0.25, 0, TAU); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  roundRect(x - r * 0.55, y - r * 1.1, r * 1.1, r * 0.28, 4); c.fillStyle = '#5a189a'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  roundRect(x - r * 0.55, y + r * 0.85, r * 1.1, r * 0.28, 4); c.fill(); c.stroke();
  ell(x, y, r * 0.95, r * 0.98, alone ? '#e05cff' : '#c77dff', 3);
  c.save(); c.beginPath(); c.ellipse(x, y, r * 0.95, r * 0.98, 0, 0, TAU); c.clip();
  for (let i = -2; i <= 2; i++) line(x + i * r * 0.38, y - r, x + i * r * 0.38, y + r, 2, hexA('#2a0f2c', 0.35));
  glow(x, y + 2, r * 0.9, flame, 0.9);
  c.restore();
  // the flame is the eye
  const fl = Math.sin(T * 9 + p.side) * 2;
  c.beginPath(); c.moveTo(x, y - r * 0.55 + fl);
  c.bezierCurveTo(x + r * 0.2, y - r * 0.2, x + r * 0.42, y + r * 0.05, x + r * 0.3, y + r * 0.3);
  c.quadraticCurveTo(x, y + r * 0.55, x - r * 0.3, y + r * 0.3);
  c.bezierCurveTo(x - r * 0.42, y + r * 0.05, x - r * 0.2, y - r * 0.2, x, y - r * 0.55 + fl);
  c.fillStyle = flame; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  ell(x, y + r * 0.18, r * 0.16, r * 0.16, '#fff7e8');
  ell(x, y + r * 0.2, r * 0.09, r * 0.1, charging ? '#ff4d6d' : OUT);
  for (const s of [-0.35, 0, 0.35]) line(x + s * r, y + r * 1.13, x + s * r + Math.sin(T * 3 + s * 5) * 3, y + r * 1.55, 2.2, '#ffd166');
}
function drawCorona(B, x, y, r, T, charging) {
  const c = V.ctx;
  c.save(); c.translate(x, y); c.rotate(T * 0.4);
  c.beginPath();
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, rr = i % 2 ? r * 1.05 : r * (1.45 + 0.08 * Math.sin(T * 6 + i)); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  c.closePath(); c.fillStyle = '#ff9f1c'; c.fill(); c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = OUT; c.stroke();
  c.restore();
  ell(x, y, r, r, '#ffbe0b', 3.2);
  ell(x - r * 0.35, y - r * 0.4, r * 0.3, r * 0.16, hexA('#ffffff', 0.5));
  for (const s of [-1, 1]) {
    eye(x + s * r * 0.35, y - r * 0.12, r * 0.2, s * 0.2, (T % 3) < 0.1, charging ? 'charge' : '');
    line(x + s * r * 0.55, y - r * 0.42, x + s * r * 0.15, y - r * 0.32, 3, OUT);
  }
  const m = charging ? 0.3 : 0.12;
  c.beginPath(); c.ellipse(x, y + r * 0.38, r * 0.28, r * m, 0, 0, TAU); c.fillStyle = '#7a1f00'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
}

// ---------- sprites: enemy shots ----------
const SPR = {};
const SPR_SCALE = 3;
function sprite(key, size, draw) {
  if (SPR[key]) return SPR[key];
  const cv = document.createElement('canvas'); cv.width = cv.height = size * SPR_SCALE;
  const g = cv.getContext('2d'); const old = V.ctx; V.ctx = g;
  g.scale(SPR_SCALE, SPR_SCALE); g.translate(size / 2, size / 2); draw(g);
  V.ctx = old; SPR[key] = { cv, size };
  return SPR[key];
}
const SHOT_LOOK = { dot: ['#ff4d6d', '#ffd0dc'], dart: ['#ff9f1c', '#fff0c8'], ring: ['#c77dff', '#f2dcff'], drop: ['#4cc9f0', '#d6fbff'] };
export function bulletSprite(kind, r) {
  const k = kind + '|' + r;
  return sprite(k, Math.ceil(r * 5), () => {
    const [col, core] = SHOT_LOOK[kind] || SHOT_LOOK.dot;
    glow(0, 0, r * 2.4, col, 0.55);
    if (kind === 'dart') { poly([[0, -r * 1.9], [r * 1.05, r * 0.4], [0, r * 1.2], [-r * 1.05, r * 0.4]], col, 1.8); ell(0, -r * 0.1, r * 0.45, r * 0.7, core); }
    else if (kind === 'drop') { V.ctx.beginPath(); V.ctx.moveTo(0, r * 1.6); V.ctx.quadraticCurveTo(r * 1.3, -r * 0.2, 0, -r * 1.1); V.ctx.quadraticCurveTo(-r * 1.3, -r * 0.2, 0, r * 1.6); V.ctx.fillStyle = col; V.ctx.fill(); V.ctx.lineWidth = 1.8; V.ctx.strokeStyle = OUT; V.ctx.stroke(); ell(0, r * 0.2, r * 0.45, r * 0.5, core); }
    else { ell(0, 0, r * 1.1, r * 1.1, col, 1.8); ell(0, 0, r * 0.55, r * 0.55, core); }
  });
}
export function drawBullet(b) {
  const s = bulletSprite(b.kind, b.r), c = V.ctx, half = s.size / 2;
  if (b.kind === 'dart' || b.kind === 'drop') {
    c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx) - Math.PI / 2 + (b.kind === 'dart' ? Math.PI : 0));
    c.drawImage(s.cv, -half, -half, s.size, s.size); c.restore();
  } else c.drawImage(s.cv, b.x - half, b.y - half, s.size, s.size);
}

// ---------- your shots ----------
export function drawShots(shots) {
  const c = V.ctx;
  for (const s of shots) {
    if (s.w === 'lance') {
      const sp = sprite('lance', 34, () => { glow(0, 0, 14, '#ff7ad9', 0.6); roundRect(-3, -15, 6, 30, 3); V.ctx.fillStyle = '#ff7ad9'; V.ctx.fill(); roundRect(-1.3, -13, 2.6, 26, 1.3); V.ctx.fillStyle = '#ffffff'; V.ctx.fill(); });
      c.drawImage(sp.cv, s.x - 17, s.y - 17, 34, 34);
    } else if (s.w === 'fan') {
      const sp = sprite('fan', 18, () => { glow(0, 0, 8, '#ffd166', 0.6); poly([[0, -6], [3.2, 0], [0, 6], [-3.2, 0]], '#ffd166', 1.4); ell(0, 0, 1.2, 2.4, '#ffffff'); });
      c.save(); c.translate(s.x, s.y); c.rotate(Math.atan2(s.vx, -s.vy)); c.drawImage(sp.cv, -9, -9, 18, 18); c.restore();
    } else {
      const sp = sprite('pulse', 20, () => { glow(0, 0, 9, '#7af0ff', 0.6); roundRect(-2.6, -7, 5.2, 14, 2.6); V.ctx.fillStyle = '#7af0ff'; V.ctx.fill(); V.ctx.lineWidth = 1.2; V.ctx.strokeStyle = OUT; V.ctx.stroke(); roundRect(-1, -5.5, 2, 9, 1); V.ctx.fillStyle = '#ffffff'; V.ctx.fill(); });
      c.drawImage(sp.cv, s.x - 10, s.y - 10, 20, 20);
    }
  }
}

// ---------- beams and lanes ----------
export function drawBeams(beams, H, T) {
  const c = V.ctx;
  for (const b of beams) {
    const k = Math.min(1, b.t / b.charge);
    if (b.lane) {
      c.fillStyle = hexA('#ff9f1c', 0.14 + 0.1 * Math.sin(T * 18)); c.fillRect(b.x - b.w / 2, b.y0, b.w, H - b.y0);
      c.strokeStyle = hexA('#ff9f1c', 0.8); c.lineWidth = 2; c.setLineDash([8, 8]); c.lineDashOffset = -T * 60;
      c.beginPath(); c.moveTo(b.x - b.w / 2, b.y0); c.lineTo(b.x - b.w / 2, H); c.moveTo(b.x + b.w / 2, b.y0); c.lineTo(b.x + b.w / 2, H); c.stroke(); c.setLineDash([]);
      for (let y = b.y0 + 30 + ((T * 120) % 50); y < H; y += 50) poly([[b.x - 10, y - 6], [b.x, y + 4], [b.x + 10, y - 6]], hexA('#ff9f1c', 0.7));
      continue;
    }
    if (b.t < b.charge) {
      // the telegraph: a red stripe that narrows to the beam as it charges
      const w = b.w * (1.8 - k * 0.8);
      c.fillStyle = hexA('#ff4d6d', 0.1 + 0.18 * k + 0.08 * Math.sin(T * 30)); c.fillRect(b.x - w / 2, b.y0, w, H - b.y0);
      c.strokeStyle = hexA('#ff4d6d', 0.85); c.lineWidth = 2; c.setLineDash([6, 6]); c.lineDashOffset = -T * 80;
      c.beginPath(); c.moveTo(b.x - w / 2, b.y0); c.lineTo(b.x - w / 2, H); c.moveTo(b.x + w / 2, b.y0); c.lineTo(b.x + w / 2, H); c.stroke(); c.setLineDash([]);
      glow(b.x, b.y0, 10 + k * 14, '#ffffff', 0.5 + k * 0.4);
    } else {
      const a = 1 - Math.max(0, (b.t - b.charge) / b.dur - 0.8) * 5, w = b.w * (1 + 0.1 * Math.sin(T * 60));
      c.globalAlpha = a;
      c.fillStyle = hexA('#ff4d6d', 0.5); c.fillRect(b.x - w * 0.8, b.y0, w * 1.6, H - b.y0);
      c.fillStyle = '#ffd0dc'; c.fillRect(b.x - w / 2, b.y0, w, H - b.y0);
      c.fillStyle = '#ffffff'; c.fillRect(b.x - w / 5, b.y0, w / 2.5, H - b.y0);
      glow(b.x, b.y0, 26, '#ffffff', 0.9);
      c.globalAlpha = 1;
    }
  }
}

// ---------- pods ----------
export function drawPod(p, T) {
  const c = V.ctx, P = PODS[p.kind];
  glow(p.x, p.y, 26, P.color, 0.45 + 0.15 * Math.sin(T * 8));
  c.save(); c.translate(p.x, p.y); c.rotate(Math.sin(T * 3 + p.t) * 0.2);
  roundRect(-11, -13, 22, 26, 9); c.fillStyle = P.color; c.fill(); c.lineWidth = 2.6; c.strokeStyle = OUT; c.stroke();
  roundRect(-7, -9, 14, 18, 6); c.fillStyle = '#fff7e8'; c.fill();
  label(P.label, 0, 0.5, 13, P.color);
  c.restore();
  // a ring that sweeps round it
  c.strokeStyle = hexA('#ffffff', 0.8); c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, 17, T * 5, T * 5 + 1.6); c.stroke();
}
export { star4 };

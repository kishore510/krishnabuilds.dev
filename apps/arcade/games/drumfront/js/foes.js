// Enemies, prey and bosses. Each reads its state (hop, telegraph, attack,
// flee, death) and animates on the beat via s.pulse.
import { V, OUT, ell, limb, line, label, lerp, clamp, hexA, roundRect } from './gfx.js';
import { ETYPES } from './data.js';

const G = 362;
const FOE = { body: '#3c1642', dark: '#24082a', spike: '#b5179e', eye: '#ffe14d' };

function eyesAngry(x, y, s, alarmed) {
  for (const dx of [0, 9 * s]) {
    ell(x + dx, y, 3.6 * s, 3 * s, alarmed ? '#ff2e63' : FOE.eye);
    line(x + dx - 4 * s, y - 5 * s + (dx ? -2 : 2) * s, x + dx + 4 * s, y - 5 * s + (dx ? 2 : -2) * s, 2.2);
  }
}
function feet(x, y, w, t, moving) {
  const k = moving ? Math.sin(t * 20) * 3 : 0;
  line(x - w, y - 4, x - w - 3 + k, y + 1, 3.5); line(x + w, y - 4, x + w - 3 - k, y + 1, 3.5);
}
function shadow(x, w) { ell(x, G + 3, w, 4.5, 'rgba(0,0,0,.25)'); }

export function teleLeft(e, pos) { return e.tele ? e.tele.land - pos : 0; }

export function drawFoe(e, x, s) {
  const c = V.ctx, T = ETYPES[e.type];
  if (T.hidden && e.type === 'slide') { drawSlide(e, x, s); return; }
  if (!e.alive) {
    if (e.deadT > 0.6) return;
    c.save(); c.globalAlpha = 1 - e.deadT / 0.6; c.translate(x, G); c.scale(1 + e.deadT, Math.max(0.05, 1 - e.deadT * 1.4)); c.translate(-x, -G);
  }
  const tele = e.tele, left = teleLeft(e, s.pos);
  x += (tele ? Math.sin(s.t * 60) * (tele.atk.heavy ? 2.5 : 1.2) : 0) + (e.shakeT > 0 ? Math.sin(e.shakeT * 70) * 3 : 0);
  const white = e.flash > 0.5, moving = e.hopT < 1;
  const hop = moving ? Math.sin(e.hopT * Math.PI) * (e.fleeing ? 8 : 14) : s.pulse * 2;
  const atk = e.act === 'atk' ? e.actT : 9;
  switch (e.type) {
    case 'burrling': {
      const lunge = atk < 0.25 ? -Math.sin((atk / 0.25) * Math.PI) * 18 : 0;
      const y = G - 15 - hop, bx = x + lunge + (tele ? 4 : 0);
      shadow(x, 14);
      c.fillStyle = FOE.spike; c.strokeStyle = OUT; c.lineWidth = 2;
      for (let i = 0; i < 9; i++) { const a = Math.PI * 0.95 + (i * Math.PI) / 8; c.beginPath(); c.moveTo(bx + Math.cos(a - 0.2) * 12, y + Math.sin(a - 0.2) * 12); c.lineTo(bx + Math.cos(a) * (22 + s.pulse * 2), y + Math.sin(a) * (22 + s.pulse * 2)); c.lineTo(bx + Math.cos(a + 0.2) * 12, y + Math.sin(a + 0.2) * 12); c.fill(); c.stroke(); }
      ell(bx, y, 15, 14 * (1 + s.pulse * 0.06), white ? '#fff' : FOE.body, 3);
      eyesAngry(bx - 6, y - 3, 1, tele);
      c.fillStyle = '#fff7e8'; c.beginPath(); c.moveTo(bx - 10, y + 5); c.lineTo(bx - 7, y + 10); c.lineTo(bx - 4, y + 5); c.fill();
      feet(bx, G, 6, s.t, moving);
      break;
    }
    case 'spitter': {
      const y = G - 20 - hop * 0.6, inflate = tele ? clamp(1 - left / tele.atk.tele, 0, 1) : 0, recoil = atk < 0.2 ? Math.sin((atk / 0.2) * Math.PI) * 6 : 0;
      shadow(x, 15);
      // leafy collar
      c.fillStyle = '#2d6a4f'; c.strokeStyle = OUT; c.lineWidth = 2;
      for (let i = 0; i < 5; i++) { c.save(); c.translate(x, y + 6); c.rotate(-1.2 + i * 0.6); c.beginPath(); c.ellipse(0, 12, 5, 12, 0, 0, Math.PI * 2); c.fill(); c.stroke(); c.restore(); }
      ell(x + recoil, y - 4, 14 + inflate * 3, 17 + inflate * 2, white ? '#fff' : '#5a189a', 3);
      ell(x + recoil + 2, y + 2, 8, 8, white ? '#fff' : '#9d4edd');
      // spout
      c.save(); c.translate(x - 12 + recoil, y - 10); c.rotate(-0.5); roundRect(-10, -5, 14, 10, 4); c.fillStyle = white ? '#fff' : '#5a189a'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke(); ell(-10, 0, 3, 4, '#80ed99', 1.5); c.restore();
      eyesAngry(x - 4 + recoil, y - 12, 0.8, tele);
      feet(x, G, 6, s.t, moving);
      break;
    }
    case 'thornback': {
      const rear = tele ? clamp((tele.atk.tele - left) / tele.atk.tele, 0, 1) : 0;
      x += atk < 0.3 ? -Math.sin((atk / 0.3) * Math.PI) * 30 : 0;
      shadow(x, 40);
      c.save(); c.translate(x, G - 26 - hop * 0.3); c.rotate(rear * 0.22);
      for (const lx of [-26, -10, 10, 24]) limb(lx, 6, lx + (moving ? Math.sin(s.t * 14 + lx) * 5 : 0), 26, 5, FOE.dark);
      c.fillStyle = FOE.spike; c.strokeStyle = OUT; c.lineWidth = 2;
      for (let i = 0; i < 6; i++) { const px = -26 + i * 11; c.beginPath(); c.moveTo(px - 6, -18); c.lineTo(px + 2, -38 - (i % 2) * 6 - s.pulse * 3); c.lineTo(px + 6, -18); c.fill(); c.stroke(); }
      ell(0, -4, 38, 24 * (1 + s.pulse * 0.04), white ? '#fff' : FOE.body, 3);
      ell(-34, -2, 16, 14, white ? '#fff' : FOE.dark, 3);
      c.fillStyle = '#fff7e8'; c.lineWidth = 2; c.beginPath(); c.moveTo(-44, 4); c.quadraticCurveTo(-58, 0, -54, -12); c.quadraticCurveTo(-50, -2, -40, -2); c.fill(); c.stroke();
      eyesAngry(-40, -7, 1.1, tele);
      c.restore();
      break;
    }
    case 'hornshell': {
      x += atk < 0.25 ? -Math.sin((atk / 0.25) * Math.PI) * 20 : 0;
      const y = G - 22 - hop * 0.4;
      shadow(x, 30);
      for (const lx of [-16, -4, 8, 18]) limb(x + lx, y + 10, x + lx + (moving ? Math.sin(s.t * 16 + lx) * 4 : 0), G, 4, FOE.dark);
      const broken = e.armorBroken;
      c.save(); c.translate(x, y);
      ell(0, 0, 28, 20, white ? '#fff' : '#4a4e69', 3);
      if (!broken) for (let i = 0; i < 4; i++) { c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 6, 26 - i * 0.5, Math.PI * (1.15 + i * 0.18), Math.PI * (1.3 + i * 0.18)); c.stroke(); ell(-16 + i * 11, -10 + Math.abs(i - 1.5) * 3, 5, 4, '#9a8c98', 2); }
      else { c.strokeStyle = '#ff9f1c'; c.lineWidth = 2; line(-10, -12, 0, 2, 2, '#ff9f1c'); line(6, -14, 12, 0, 2, '#ff9f1c'); }
      if (!broken && Math.sin(s.t * 3 + e.x) > 0.95) ell(-8, -14, 3, 1.5, '#fff');
      ell(-26, 4, 11, 10, white ? '#fff' : FOE.dark, 2.5);
      c.fillStyle = '#fff7e8'; c.beginPath(); c.moveTo(-32, -2); c.quadraticCurveTo(-46, -10, -42, -22); c.quadraticCurveTo(-36, -10, -26, -6); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
      ell(-29, 2, 2.6, 2.6, tele ? '#ff2e63' : FOE.eye);
      c.restore();
      break;
    }
    case 'glider': {
      const flap = Math.sin(s.t * 14 + e.x) * 0.6;
      let gy = G - T.air + Math.sin(s.t * 2 + e.x) * 8, gx = x;
      if (tele) { gy -= clamp(1 - left / tele.atk.tele, 0, 1) * 30; }
      if (atk < 0.45) { const k = Math.sin((atk / 0.45) * Math.PI); gy = lerp(gy, G - 40, k); gx = lerp(x, e.diveX != null ? e.diveX : x - 80, k); }
      ell(gx, G + 3, 14, 3, 'rgba(0,0,0,.15)');
      c.save(); c.translate(gx, gy);
      for (const k of [-1, 1]) { c.save(); c.scale(1, k); c.rotate(flap * (k > 0 ? 1 : -1) * 0.5); c.beginPath(); c.moveTo(-4, 0); c.quadraticCurveTo(10, -30, 30, -22); c.quadraticCurveTo(20, -12, 24, -6); c.quadraticCurveTo(12, -8, 6, 0); c.closePath(); c.fillStyle = white ? '#fff' : '#ff8fab'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke(); c.restore(); }
      ell(0, 0, 14, 10, white ? '#fff' : FOE.body, 3);
      eyesAngry(-9, -2, 0.75, tele);
      c.fillStyle = FOE.spike; c.beginPath(); c.moveTo(12, 0); c.lineTo(24, 4); c.lineTo(12, 5); c.fill();
      c.restore();
      break;
    }
    case 'barricade': {
      const dmg = 1 - e.hp / e.max;
      shadow(x, 30);
      c.strokeStyle = OUT; c.lineWidth = 2.5;
      [[-16, -0.25], [-5, 0.1], [6, -0.12], [16, 0.22]].forEach(([dx, a], i) => {
        if (dmg > 0.6 && i === 3) return;
        c.save(); c.translate(x + dx, G); c.rotate(a + (dmg > 0.3 && i === 0 ? 0.3 : 0));
        c.fillStyle = white ? '#fff' : i % 2 ? '#c9844a' : '#a8662f'; c.beginPath(); c.moveTo(-6, 0); c.lineTo(-6, -T.h + 10); c.lineTo(0, -T.h); c.lineTo(6, -T.h + 10); c.lineTo(6, 0); c.closePath(); c.fill(); c.stroke();
        c.restore();
      });
      line(x - 22, G - 26, x + 22, G - 30, 3, '#ffe066'); line(x - 22, G - 50, x + 22, G - 46, 3, '#ffe066');
      ell(x, G - 38, 7, 7, FOE.spike, 2);
      break;
    }
    case 'tower': {
      shadow(x, 36);
      for (const [x1, y1, x2, y2] of [[-22, 0, -14, -90], [22, 0, 14, -90], [-20, -20, 16, -70], [20, -20, -16, -70]]) limb(x + x1, G + y1, x + x2, G + y2, 3.5, white ? '#fff' : '#a8662f');
      c.fillStyle = white ? '#fff' : '#c9844a'; c.strokeStyle = OUT; c.lineWidth = 3; c.fillRect(x - 28, G - 98, 56, 12); c.strokeRect(x - 28, G - 98, 56, 12);
      c.fillStyle = FOE.spike; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 18, G - 98); c.lineTo(x + 18, G - 142); c.lineTo(x + 38, G - 134 + Math.sin(s.t * 5) * 2); c.lineTo(x + 18, G - 126); c.fill(); c.stroke();
      const sy = G - 111 - s.pulse * 3;
      ell(x, sy, 12, 12, white ? '#fff' : FOE.body, 2.5); eyesAngry(x - 6, sy - 2, 0.8, tele);
      if (tele) { const a = s.t * 14; line(x - 6, sy, x - 6 + Math.cos(a) * 16, sy - 10 + Math.sin(a) * 8, 2); ell(x - 6 + Math.cos(a) * 16, sy - 10 + Math.sin(a) * 8, 4, 4, '#8d6e63', 2); }
      break;
    }
    case 'tuskhog': {
      const run = e.fleeing ? 1 : 0, y = G - 22 - hop * 0.4;
      shadow(x, 26);
      for (const lx of [-16, -6, 8, 18]) limb(x + lx, y + 8, x + lx + Math.sin(s.t * (run ? 30 : 4) + lx) * (run ? 6 : 1), G, 4, '#6b3e26');
      ell(x, y, 26, 17, white ? '#fff' : '#c97b63', 3);
      c.save(); c.beginPath(); c.ellipse(x, y, 25, 16, 0, 0, Math.PI * 2); c.clip(); c.fillStyle = '#8c4f3a'; for (let i = 0; i < 4; i++) c.fillRect(x - 14 + i * 9, y - 18, 4, 12); c.restore();
      ell(x - 22, y + 2, 12, 10, white ? '#fff' : '#d99a85', 2.5);
      ell(x - 31, y + 5, 4, 3, '#8c4f3a', 1.5);
      c.fillStyle = '#fff7e8'; c.strokeStyle = OUT; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - 28, y + 8); c.quadraticCurveTo(x - 36, y + 2, x - 33, y - 6); c.lineTo(x - 30, y + 4); c.fill(); c.stroke();
      ell(x - 22, y - 3, 2.3, 2.6, OUT); if (run) ell(x - 22, y - 9, 2, 3, '#4cc9f0');
      c.save(); c.translate(x + 26, y - 4); c.rotate(-0.6 + Math.sin(s.t * 12) * 0.3); line(0, 0, 8, -4, 2.5); c.restore();
      break;
    }
    case 'longneck': {
      const kick = atk < 0.3 ? Math.sin((atk / 0.3) * Math.PI) : 0, y = G - 70;
      shadow(x, 40);
      for (const lx of [-22, -10, 12, 24]) limb(x + lx, y + 14, x + lx - (lx < 0 ? kick * 18 : 0) + (moving ? Math.sin(s.t * 8 + lx) * 5 : 0), G, 5, '#7f5539');
      ell(x, y, 40, 22, white ? '#fff' : '#e9c46a', 3);
      for (let i = 0; i < 5; i++) ell(x - 20 + i * 10, y - 4 + (i % 2) * 8, 4, 3, '#b08968');
      const sway = Math.sin(s.t * 1.5 + e.x) * 6 + s.pulse * 3;
      c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 28, y - 6); c.quadraticCurveTo(x - 44, y - 40, x - 40 + sway, y - 64); c.strokeStyle = OUT; c.lineWidth = 15; c.stroke(); c.strokeStyle = white ? '#fff' : '#e9c46a'; c.lineWidth = 10; c.stroke();
      ell(x - 46 + sway, y - 66, 13, 8, white ? '#fff' : '#e9c46a', 2.5);
      ell(x - 48 + sway, y - 69, 2.2, 2.4, OUT);
      line(x - 40 + sway, y - 74, x - 36 + sway, y - 82, 2.5); ell(x - 36 + sway, y - 83, 2.5, 2.5, '#b08968', 1.5);
      break;
    }
    case 'bramble': drawBramble(e, x, s, tele, left, white); break;
    case 'stormmaw': drawStormmaw(e, x, s, tele, left, white); break;
  }
  if (!e.alive) { c.restore(); return; }
  if (e.hp < e.max && !T.boss) {
    const w = Math.max(34, T.w * 0.7), y = G - (T.air || 0) - T.h - 26;
    c.fillStyle = OUT; c.fillRect(x - w / 2 - 2, y - 2, w + 4, 8);
    c.fillStyle = T.prey ? '#ffbe0b' : '#ff4d6d'; c.fillRect(x - w / 2, y, (w * e.hp) / e.max, 4);
  }
}

// "!" with one pip per beat left, plus a red zone over the tribe for heavy hits.
export function drawTele(e, x, s, frontX) {
  const tele = e.tele; if (!tele) return;
  const T = ETYPES[e.type], left = teleLeft(e, s.pos), c = V.ctx;
  const n = Math.max(0, Math.ceil(left - 0.05));
  const y = Math.max(G - (G - 135) / V.Z, T.hidden ? G - 210 : G - (T.air || 0) - (T.boss ? 210 : T.h + 56)); // stay below the HUD
  const bx = T.hidden ? frontX + 120 : x;
  const sc = 1 + (1 - (((left % 1) + 1) % 1)) * 0.15;
  c.save(); c.translate(bx, y); c.scale(sc, sc);
  ell(0, 0, 17, 17, tele.atk.heavy ? '#ff4d6d' : '#ffbe0b', 3); label(tele.atk.crush ? '!!' : '!', 0, 1, tele.atk.crush ? 18 : 22, '#fff');
  c.restore();
  for (let i = 0; i < n; i++) ell(bx - (n - 1) * 6 + i * 12, y + 26, 4, 4, '#ff4d6d', 2);
  if (tele.atk.heavy) {
    const kind = tele.atk.kind, zl = kind === 'all' || kind.startsWith('random') ? frontX - 360 : frontX - 90;
    c.fillStyle = tele.atk.crush ? `rgba(199,125,255,${0.12 + 0.16 * s.pulse})` : `rgba(255,40,80,${0.1 + 0.14 * s.pulse})`;
    c.fillRect(zl, G - 96, frontX + 24 - zl, 100);
  }
}

function drawSlide(e, x, s) {
  // the cliff face that drops boulders: drawn as a looming rock ledge overhead
  const c = V.ctx, tele = e.tele;
  const shake = tele ? Math.sin(s.t * 50) * 2 : 0;
  c.fillStyle = '#3d348b'; c.strokeStyle = OUT; c.lineWidth = 3;
  c.beginPath(); c.moveTo(x - 40 + shake, 70); c.lineTo(x + 160, 70); c.lineTo(x + 140, 150); c.lineTo(x + 50 + shake, 182); c.lineTo(x - 10, 140); c.closePath(); c.fill(); c.stroke();
  for (let i = 0; i < 3; i++) ell(x + 20 + i * 34 + shake, 162 + (i % 2) * 10, 15, 13, '#7a6fd1', 2.5);
}

function drawBramble(e, x, s, tele, left, white) {
  const c = V.ctx, t = s.t;
  const breathe = Math.sin(t * 2) * 3 + s.pulse * 4;
  const rear = tele && tele.atk.name === 'charge' ? clamp((tele.atk.tele - left) / tele.atk.tele, 0, 1) : 0;
  x += (e.act === 'atk' && e.actT < 0.35 ? -Math.sin((e.actT / 0.35) * Math.PI) * 70 : 0) + rear * 18;
  ell(x, G + 4, 110, 10, 'rgba(0,0,0,.3)');
  c.save(); c.translate(x, G - 70 - breathe * 0.5); c.rotate(-rear * 0.12);
  for (let i = 0; i < 6; i++) { const lx = -70 + i * 28, ph = Math.sin(t * 3 + i) * 4; c.beginPath(); c.moveTo(lx, 30); c.quadraticCurveTo(lx - 14, 50, lx - 8 + ph, 74 + breathe * 0.5); c.strokeStyle = OUT; c.lineWidth = 9; c.stroke(); c.strokeStyle = '#3a0ca3'; c.lineWidth = 4; c.stroke(); }
  c.strokeStyle = '#2d6a4f'; c.lineWidth = 6;
  for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-60 + i * 30, -40); c.quadraticCurveTo(-50 + i * 30 + Math.sin(t + i) * 6, -95, -30 + i * 30, -70); c.stroke(); }
  c.fillStyle = FOE.spike; c.strokeStyle = OUT; c.lineWidth = 2;
  for (let i = 0; i < 9; i++) { const px = -70 + i * 18; c.beginPath(); c.moveTo(px - 7, -44); c.lineTo(px, -66 - (i % 3) * 8 - s.pulse * 4); c.lineTo(px + 7, -44); c.fill(); c.stroke(); }
  const g = c.createLinearGradient(0, -60, 0, 40); g.addColorStop(0, white ? '#fff' : e.rage ? '#ef476f' : '#5e60ce'); g.addColorStop(1, white ? '#fff' : '#240046');
  c.beginPath(); c.ellipse(0, 0, 96, 58, 0, 0, Math.PI * 2); c.fillStyle = g; c.fill(); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 5; c.beginPath(); c.ellipse(-6, -14, 66, 30, 0, Math.PI * 1.1, Math.PI * 1.75); c.stroke();
  c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(10, -56); c.quadraticCurveTo(0, 0, 14, 56); c.stroke();
  ell(-92, 12, 34, 28, white ? '#fff' : '#3c096c', 4);
  c.fillStyle = '#fff7e8'; c.lineWidth = 3; c.beginPath(); c.moveTo(-108, -2); c.quadraticCurveTo(-150, -20, -146, -70 - rear * 10); c.quadraticCurveTo(-128, -30, -96, -14); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-118, 30); c.quadraticCurveTo(-134, 40, -128, 52); c.quadraticCurveTo(-120, 42, -108, 38); c.fill(); c.stroke();
  const eyeC = tele || e.rage ? '#ff2e63' : '#ffe14d';
  [[-104, 8], [-90, 4], [-78, 10]].forEach(([ex, ey]) => ell(ex, ey, 5 + s.pulse, 5 + s.pulse, eyeC, 2));
  c.restore();
}

function drawStormmaw(e, x, s, tele, left, white) {
  const c = V.ctx, t = s.t;
  const name = tele ? tele.atk.name : null, prog = tele ? clamp((tele.atk.tele - left) / tele.atk.tele, 0, 1) : 0;
  let lift = 0, squash = 1 + s.pulse * 0.03;
  if (name === 'flop') {
    if (left > 3) squash = 1 - (1 - (left - 3) / 3) * 0.18; // crouch
    else lift = (1 - left / 3) * 520;                     // airborne, off the top
  }
  if (e.act === 'atk' && e.atkName === 'flop' && e.actT < 0.25) { lift = (1 - e.actT / 0.25) * 520; }
  const landed = e.act === 'atk' && e.atkName === 'flop' && e.actT >= 0.25 && e.actT < 0.6;
  if (landed) squash = 0.8 + (e.actT - 0.25) * 0.5;
  // shadow (grows while it falls)
  ell(x, G + 4, 120 * (lift > 0 ? 0.6 + 0.4 * (1 - lift / 520) : 1), 11, 'rgba(0,0,0,.3)');
  c.save(); c.translate(x, G - lift); c.scale(1 / squash, squash);
  // back legs
  for (const k of [-1, 1]) { ell(40 + k * 4, -20, 34, 22, white ? '#fff' : '#1d3557', 3.5, k * 0.2); }
  // body
  const g = c.createLinearGradient(0, -150, 0, 0); g.addColorStop(0, white ? '#fff' : e.rage ? '#7209b7' : '#2a9d8f'); g.addColorStop(1, white ? '#fff' : '#1d3557');
  c.beginPath(); c.ellipse(0, -62, 104, 62, 0, 0, Math.PI * 2); c.fillStyle = g; c.fill(); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
  // glowing belly / throat sac
  const sac = name === 'croak' ? prog : name === 'summon' ? prog * 0.6 : 0;
  ell(-56, -26, 36 + sac * 22, 24 + sac * 20, hexA('#7bdff2', 0.9), 3);
  ell(-56, -26, 20 + sac * 12, 12 + sac * 10, hexA('#e0fbfc', 0.8));
  // spots
  for (let i = 0; i < 6; i++) ell(-10 + i * 18, -90 + (i % 2) * 14, 7, 5, hexA('#e9f5db', 0.35));
  // head, eyes on top
  ell(-82, -70, 46, 36, white ? '#fff' : '#264653', 3.5);
  for (const k of [0, 1]) { const ex = -96 + k * 30; ell(ex, -104, 15, 15, white ? '#fff' : '#264653', 3); ell(ex, -106, 10, 10, tele || e.rage ? '#ff2e63' : '#ffe14d', 2); ell(ex - 3, -106, 3.5, 7, OUT); }
  // mouth + tongue
  const mouthOpen = name === 'tongue' ? prog * 10 : 0;
  c.beginPath(); c.moveTo(-126, -58); c.quadraticCurveTo(-90, -46 + mouthOpen, -46, -62); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
  if (e.act === 'atk' && e.atkName === 'tongue' && e.actT < 0.35) { const k = Math.sin((e.actT / 0.35) * Math.PI); limb(-120, -56, -120 - k * 220, -30 + k * 20, 9, '#ef476f'); ell(-120 - k * 220, -30 + k * 20, 9, 9, '#ef476f', 2.5); }
  // whiskers
  for (const k of [-1, 1]) { c.beginPath(); c.moveTo(-118, -66 + k * 4); c.quadraticCurveTo(-150, -70 + k * 14 + Math.sin(t * 3) * 4, -168, -56 + k * 20); c.lineWidth = 3; c.strokeStyle = '#e9f5db'; c.stroke(); }
  // front legs
  for (const k of [0, 1]) limb(-70 + k * 40, -10, -82 + k * 40, 0, 9, '#1d3557');
  // storm cloud riding its back
  const cy = -138 - Math.sin(t * 1.4) * 4;
  for (let i = 0; i < 5; i++) ell(-10 + i * 20, cy + (i % 2) * 6, 22, 16, white ? '#fff' : e.rage ? '#5a189a' : '#4a4e69', 2.5);
  if ((name === 'croak' && prog > 0.5) || Math.sin(t * 7 + e.x) > 0.985) { c.strokeStyle = '#fff3b0'; c.lineWidth = 3; c.beginPath(); c.moveTo(20, cy + 14); c.lineTo(8, cy + 34); c.lineTo(22, cy + 34); c.lineTo(4, cy + 60); c.stroke(); }
  c.restore();
}

export function drawBossBar(e, W) {
  const c = V.ctx, T = ETYPES[e.type];
  const w = Math.min(240, W * 0.3), bx = W - 16 - w, by = 112;
  label(T === ETYPES.bramble ? 'BRAMBLEHORN' : 'STORMMAW', W - 16, by - 11, 12, '#fff7e8', 'right');
  c.fillStyle = OUT; roundRect(bx - 3, by - 3, w + 6, 14, 7); c.fill();
  c.fillStyle = e.rage ? '#ff4d6d' : '#c77dff'; roundRect(bx, by, Math.max(0, (w * e.hp) / e.max), 8, 4); c.fill();
}

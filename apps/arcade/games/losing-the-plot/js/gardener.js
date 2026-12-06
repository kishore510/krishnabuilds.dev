// The gardener: an original character drawn side-on. A pose is a pelvis
// position, a torso lean and targets for the feet and hands; legs and arms
// reach them by two-bone IK, so a kneel, a dig and a sow are just targets.
// Poses blend, the walk is procedural, and the hands can be sent to a tool.
import { OUT, ell, stroke, lerp, clamp } from './gfx.js';

// GS: the gardener (and the tools in hand) drawn at this scale, so the
// figure sits smaller beside the plants and leaves the screen to the plot
export const GS = 0.78;
const L = { thigh: 40, shin: 40, torso: 66, neck: 6, head: 17, upper: 32, fore: 30 };
const COL = { coat: '#d99a2b', coatDk: '#b97e1f', trousers: '#3b4f6b', boot: '#3f6b3a', skin: '#e8b48f', cap: '#3f6f9a', capDk: '#2f5577', hair: '#5a3a24' };

// x forward (the way the gardener faces), y up from the ground
export const POSES = {
  stand: { px: 0, ph: 82, lean: 0.04, head: 0, fF: [8, 0], fB: [-8, 0], hF: [14, 70], hB: [-6, 72] },
  dig: { px: -6, ph: 78, lean: 0.32, head: 0.15, fF: [22, 0], fB: [-18, 0], hF: [52, 118], hB: [44, 140] },
  push: { px: -2, ph: 76, lean: 0.25, head: 0.2, fF: [30, 14], fB: [-20, 0], hF: [50, 106], hB: [44, 128] },
  lever: { px: -14, ph: 80, lean: -0.05, head: -0.05, fF: [20, 0], fB: [-26, 0], hF: [26, 112], hB: [16, 128] },
  kneel: { px: -4, ph: 46, lean: 0.42, head: 0.3, fF: [34, 0], fB: [-46, 2], hF: [62, 18], hB: [40, 30] },
  pull: { px: -6, ph: 50, lean: 0.12, head: 0.1, fF: [32, 0], fB: [-44, 2], hF: [48, 64], hB: [34, 56] },
  sow: { px: -4, ph: 60, lean: 0.55, head: 0.35, fF: [34, 0], fB: [-30, 0], hF: [70, 34], hB: [30, 62] },
  stretch: { px: 0, ph: 83, lean: -0.16, head: -0.25, fF: [8, 0], fB: [-8, 0], hF: [-12, 96], hB: [-18, 92] },
  brow: { px: 0, ph: 82, lean: 0.02, head: -0.1, fF: [8, 0], fB: [-8, 0], hF: [10, 156], hB: [-6, 72] },
};
const KEYS = ['px', 'ph', 'lean', 'head'];
export function blendPose(a, b, t) {
  const o = {};
  for (const k of KEYS) o[k] = lerp(a[k], b[k], t);
  for (const k of ['fF', 'fB', 'hF', 'hB']) o[k] = [lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t)];
  return o;
}
export const copyPose = (p) => blendPose(p, p, 0);

// walking: feet swing and lift, the pelvis bobs
export function walkPose(phase, speed = 1) {
  const s = Math.sin(phase), c2 = Math.cos(phase), st = 20 * speed;
  return { px: 0, ph: 80 + Math.abs(c2) * 3, lean: 0.08, head: 0, fF: [s * st, Math.max(0, c2) * 9], fB: [-s * st, Math.max(0, -c2) * 9], hF: [-s * 14 + 6, 72], hB: [s * 14 - 4, 72] };
}

// two-bone IK: from joint A, reach T with bones a and b; bend picks the side
function ik(ax, ay, tx, ty, a, b, bend) {
  let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy);
  const max = a + b - 0.01;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; }
  const ang = Math.atan2(dy, dx), cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const k = ang + bend * Math.acos(cosA);
  const mx = ax + Math.cos(k) * a, my = ay + Math.sin(k) * a;
  return { mx, my, ex: ax + dx, ey: ay + dy };
}

// g: { x (world), face ±1, pose, blink 0-1, t, tool: 'fork'|'packet'|null }
// drawn with the feet on the ground at y = 0 (canvas y down)
export function drawGardener(c, g) {
  C = c;
  const p = g.pose, f = g.face;
  c.save(); c.translate(g.x, 0); c.scale(f * GS, GS);
  const breathe = Math.sin(g.t * 2.2) * 1.2;
  const hip = [p.px, -p.ph];
  const sh = [hip[0] + Math.sin(p.lean) * L.torso, hip[1] - Math.cos(p.lean) * (L.torso + breathe * 0.4)];
  const shB = [sh[0] - 5, sh[1] + 2];
  const nk = [sh[0] + Math.sin(p.lean + p.head * 0.5) * L.neck, sh[1] - Math.cos(p.lean) * L.neck];
  const hd = [nk[0] + Math.sin(p.lean + p.head) * L.head * 0.9, nk[1] - Math.cos(p.lean + p.head) * L.head * 0.95];
  const leg = (ft, back) => {
    const k = ik(hip[0] + (back ? -3 : 3), hip[1], ft[0], -ft[1] - 7, L.thigh, L.shin, -1);
    const col = back ? '#33455e' : COL.trousers;
    limb([[hip[0], hip[1]], [k.mx, k.my], [k.ex, k.ey]], 15, col);
    // the welly
    c.save(); c.translate(k.ex, k.ey);
    c.beginPath(); c.moveTo(-7, -14); c.lineTo(7, -14); c.lineTo(8, 2); c.quadraticCurveTo(18, 2, 19, 7); c.lineTo(-8, 7); c.closePath();
    c.fillStyle = back ? '#355c31' : COL.boot; c.fill(); stroke(c, 2);
    c.restore();
  };
  const arm = (from, hand, back) => {
    const k = ik(from[0], from[1], hand[0], -hand[1], L.upper, L.fore, 1);
    limb([[from[0], from[1]], [k.mx, k.my], [k.ex, k.ey]], 11, back ? COL.coatDk : COL.coat);
    ell(c, k.ex, k.ey, 5.2, 5.2, COL.skin, 1.8);
    return k;
  };
  arm(shB, p.hB, true);
  leg(p.fB, true);
  // the torso: a coat with a pocket and a collar
  c.save(); c.translate(hip[0], hip[1]); c.rotate(p.lean);
  c.beginPath(); c.moveTo(-15, 6); c.lineTo(-17, -L.torso + 10); c.quadraticCurveTo(-12, -L.torso - 4, 2, -L.torso - 3); c.quadraticCurveTo(16, -L.torso - 2, 15, -L.torso + 14); c.lineTo(16, 8); c.closePath();
  c.fillStyle = COL.coat; c.fill(); stroke(c, 2.2);
  c.beginPath(); c.moveTo(2, -L.torso + 6); c.lineTo(3, 6); stroke(c, 1.4, COL.coatDk);
  c.beginPath(); c.rect(5, -26, 9, 9); c.fillStyle = COL.coatDk; c.fill(); stroke(c, 1.4);
  c.beginPath(); c.moveTo(-6, -L.torso - 1); c.lineTo(3, -L.torso + 9); c.lineTo(11, -L.torso - 1); stroke(c, 1.6);
  c.restore();
  leg(p.fF, false);
  // the head: a cap with a brim, an ear, an eye that blinks, a nose
  c.save(); c.translate(hd[0], hd[1]); c.rotate(p.lean * 0.4 + p.head * 0.6);
  ell(c, 0, 0, L.head * 0.82, L.head, COL.skin, 2.2);
  ell(c, -9, -2, 3.2, 4.6, '#d99f7d', 1.4);
  c.beginPath(); c.moveTo(-14, -6); c.quadraticCurveTo(-16, 4, -10, 10); stroke(c, 3, COL.hair);
  const bl = g.blink > 0.5;
  if (bl) { c.beginPath(); c.moveTo(4, -2); c.lineTo(9, -2); stroke(c, 1.6); } else ell(c, 6.5, -2.5, 1.7, 2.3, OUT);
  c.beginPath(); c.moveTo(13, -1); c.quadraticCurveTo(19, 4, 13, 6); stroke(c, 1.8); c.fillStyle = '#e09f80'; c.fill();
  c.beginPath(); c.moveTo(6, 10); c.quadraticCurveTo(9, 12, 12, 10); stroke(c, 1.4);
  // cap
  c.beginPath(); c.moveTo(-15, -6); c.quadraticCurveTo(-14, -20, 0, -19); c.quadraticCurveTo(13, -18, 14, -7); c.closePath();
  c.fillStyle = COL.cap; c.fill(); stroke(c, 2);
  c.beginPath(); c.moveTo(8, -8); c.quadraticCurveTo(20, -9, 24, -5); c.lineTo(10, -4); c.closePath(); c.fillStyle = COL.capDk; c.fill(); stroke(c, 1.8);
  c.restore();
  const hf = arm(sh, p.hF, false);
  // a seed packet in the hand while sowing
  if (g.tool === 'packet') { c.save(); c.translate(hf.ex, hf.ey); c.rotate(0.5); c.beginPath(); c.rect(-5, -11, 11, 14); c.fillStyle = '#fbf3df'; c.fill(); stroke(c, 1.6); c.fillStyle = '#7d9b6a'; c.fillRect(-3, -8, 7, 5); c.restore(); }
  c.restore();
}

function limb(pts, w, col) {
  c_line(pts, w + 4, OUT); c_line(pts, w, col);
}
let C = null;
function c_line(pts, w, col) {
  const c = C;
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) c.lineTo(q[0], q[1]);
  c.lineWidth = w; c.strokeStyle = col; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
}

// Where the hands should be to hold a fork whose top is at (wx, wy) world,
// for a gardener at gx facing f: local pose coords.
export function toLocal(gx, f, wx, wy) { return [(wx - gx) * f, -wy]; }

// The southern white rhino for the shared rig (rig.js): a long barrel on
// thick legs, the hump of muscle on the neck, a long head carried low with
// a broad square lip for grazing, two horns (the front one long), tube ears
// that turn on their own, and heavy skin folds at the shoulder and thigh.
// Calves: hornless, with a little nub, rounder and pinker grey.
import { OUT } from './gfx.js';
import { sprite, makeLeg, painted } from './rig.js';

const SKIN = '#9e9690', SKIN_D = '#7f7671', SKIN_L = '#b9b1aa';

export const BODY = {
  adult: {
    scale: 0.8, len: 42, dep: 24, ty: -33,
    sh: { x: 12, y: -29 }, hip: { x: -13, y: -30 },
    fU: 11.5, fL: 13, hU: 12, hL: 13.5, fW: [9, 6.4], hW: [10, 6.6],
    neck: { x: 17, y: -38, len: 8, w0: 20, w1: 15 },
    head: { len: 25, w: 12.5 }, horns: [12, 5.5],
    ear: { len: 6.5, a: Math.PI + 1.25, far: [1, -5], near: [-0.5, -5.4], swing: 0.9 },
    eye: { x: 12.5, y: -1.4, r: 0.95 },
    tail: { x: -22.5, y: -38, len: 12, w: 1.5, col: SKIN_D, tuft: [2.2, 1.3], tuftCol: '#2a1c22', a0: Math.PI * 0.53, curve: 0.01, lift: 1.4, segs: 5 },
    rest: [-1, 1.2, 0.6, -0.5], lieDrop: 13, foldFore: -4, foldHind: 9, shadowH: 4.8,
    skin: SKIN, dark: SKIN_D, light: SKIN_L,
  },
  calf: {
    scale: 0.8, len: 24, dep: 15, ty: -22,
    sh: { x: 7, y: -19.5 }, hip: { x: -7.5, y: -20 },
    fU: 8, fL: 9.2, hU: 8.4, hL: 9.6, fW: [6, 4.4], hW: [6.8, 4.5],
    neck: { x: 10, y: -25, len: 5, w0: 13, w1: 10 },
    head: { len: 15, w: 9 }, horns: [1.6, 0],
    ear: { len: 5, a: Math.PI + 1.2, far: [0.8, -3.8], near: [-0.3, -4.1], swing: 1 },
    eye: { x: 7.5, y: -1.2, r: 1.15 },
    tail: { x: -13, y: -25, len: 7, w: 1.2, col: '#8f8583', tuft: [1.6, 1], tuftCol: '#3a2a2e', a0: Math.PI * 0.55, curve: 0.01, lift: 1.6, segs: 4 },
    rest: [-0.6, 0.8, 0.4, -0.3], lieDrop: 9, foldFore: -2.5, foldHind: 6, shadowH: 3.2,
    skin: '#aca3a0', dark: '#8f8583', light: '#c4bcb8', calf: true,
  },
};

function torsoPath(c, P) {
  const L = P.len / 2, D = P.dep / 2;
  c.beginPath();
  c.moveTo(L + 2.5, -1);
  c.bezierCurveTo(L + 3, -D - 1, L - 1, -D - 3, L - 6, -D - 2.2);             // shoulder
  c.bezierCurveTo(L - 14, -D - 0.6, -L + 12, -D + 1.6, -L + 6, -D - 0.4);      // a back that dips, then the hips
  c.bezierCurveTo(-L, -D - 1.4, -L - 3, -D + 5, -L - 2.6, 1);                  // rump
  c.bezierCurveTo(-L - 2, D - 2, -L + 2.4, D + 0.6, -L + 7, D);
  c.bezierCurveTo(-L + 13, D + 2.8, L - 11, D + 3, L - 5, D + 0.4);            // belly
  c.bezierCurveTo(L - 0.5, D - 0.6, L + 3, D - 5, L + 2.5, -1);
  c.closePath();
}
function makeTorso(P) {
  const L = P.len / 2, D = P.dep / 2;
  return sprite(P.len + 12, P.dep + 12, L + 6, D + 6, (c) => {
    painted(c, () => torsoPath(c, P), P.skin, () => {
      c.fillStyle = P.light; c.globalAlpha = 0.5; c.beginPath(); c.ellipse(0, -D, L, D * 0.38, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      c.fillStyle = 'rgba(42,15,44,0.15)'; c.beginPath(); c.ellipse(0, D + 1.5, L * 1.05, D * 0.5, 0, 0, Math.PI * 2); c.fill();
      // the heavy folds: behind the shoulder, in front of the thigh, round the elbow
      c.strokeStyle = 'rgba(42,15,44,0.5)'; c.lineWidth = 0.8;
      const fold = (x0, y0, x1, y1, bend) => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2, x1, y1); c.stroke(); };
      fold(L - 8, -D + 2, L - 10, D - 1, -3); fold(-L + 9, -D + 3, -L + 11, D - 2, 3);
      fold(L - 12, D - 4, L - 3, D - 2, 1.5);
      c.lineWidth = 0.45; c.strokeStyle = 'rgba(42,15,44,0.22)';
      for (let i = 0; i < 18; i++) { const x = -L + 4 + (i * 9.1) % (P.len - 8), y = -D + 4 + (i * 5.3) % (P.dep - 8); fold(x, y, x + 2, y + 0.3, 0.5); }
    }, 1.7);
  });
}
// the neck, with the hump of muscle on top
function makeNeck(P) {
  const N = P.neck, hump = P.calf ? 1 : 4;
  return sprite(N.len + 12, N.w0 + hump + 8, 5, N.w0 / 2 + hump + 4, (c) => {
    const path = () => {
      c.beginPath(); c.moveTo(-4, -N.w0 / 2);
      c.quadraticCurveTo(N.len * 0.2, -N.w0 / 2 - hump * 1.6, N.len + 3, -N.w1 / 2);
      c.lineTo(N.len + 3, N.w1 / 2);
      c.quadraticCurveTo(N.len / 2, N.w0 / 2 + 1, -4, N.w0 / 2);
      c.closePath();
    };
    painted(c, path, P.skin, () => {
      c.strokeStyle = 'rgba(42,15,44,0.4)'; c.lineWidth = 0.7;
      for (let x = 1; x < N.len + 2; x += 2.8) { c.beginPath(); c.moveTo(x, -N.w0 / 2 + 1); c.quadraticCurveTo(x + 1.4, 0, x, N.w0 / 2 - 1); c.stroke(); }
    }, 1.6);
  });
}
// head frame: poll at (0,0), the long face running to the square lip at +x
function headPath(c, P) {
  const H = P.head, L = H.len, w = H.w / 2;
  c.beginPath();
  c.moveTo(-2, -w * 0.6);
  c.quadraticCurveTo(1.5, -w - 0.8, 6, -w * 0.75);                 // poll and brow
  c.quadraticCurveTo(L * 0.6, -w * 0.55, L - 2.5, -w * 0.6);       // the long straight face
  c.quadraticCurveTo(L + 1, -w * 0.55, L + 1.4, -w * 0.1);         // the broad square lip
  c.lineTo(L + 1.2, w * 0.5);
  c.quadraticCurveTo(L - 1, w + 0.6, L - 5, w * 0.8);
  c.quadraticCurveTo(L * 0.45, w + 1.4, 4, w + 0.6);               // the heavy cheek and jaw
  c.quadraticCurveTo(-1, w + 0.8, -2.2, w * 0.3);
  c.closePath();
}
function horn(c, x, y, len, lean, w) {
  c.beginPath();
  c.moveTo(x - w / 2, y + 0.6);
  c.quadraticCurveTo(x - w * 0.3, y - len * 0.6, x + lean, y - len);
  c.quadraticCurveTo(x + w * 0.2 + lean * 0.3, y - len * 0.45, x + w / 2 + 0.6, y + 0.6);
  c.closePath();
  c.fillStyle = '#a29484'; c.fill(); c.lineWidth = 1.1; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = 'rgba(42,15,44,0.2)'; c.beginPath(); c.moveTo(x - w / 2 + 0.6, y + 0.4); c.quadraticCurveTo(x - w * 0.2, y - len * 0.5, x + lean, y - len); c.lineTo(x + lean - 0.3, y - len + 1); c.quadraticCurveTo(x - w * 0.1, y - len * 0.5, x, y + 0.4); c.fill();
}
function makeHead(P) {
  const H = P.head, L = H.len, [h1, h2] = P.horns;
  return sprite(L + 14, H.w + h1 + 8, 6, H.w / 2 + h1 + 4, (c) => {
    painted(c, () => headPath(c, P), P.skin, () => {
      c.fillStyle = P.light; c.globalAlpha = 0.5; c.beginPath(); c.ellipse(L * 0.5, -H.w * 0.35, L * 0.4, 1.6, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      c.strokeStyle = 'rgba(42,15,44,0.35)'; c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(4, H.w * 0.1); c.quadraticCurveTo(7, H.w * 0.4, 6, H.w * 0.55); c.stroke();       // cheek fold
      c.beginPath(); c.moveTo(L - 3, -H.w * 0.2); c.quadraticCurveTo(L - 3.6, 0.8, L - 2.4, H.w * 0.35); c.stroke(); // lip line
    }, 1.5);
    c.fillStyle = '#1a0d1c'; c.beginPath(); c.ellipse(L - 0.2, -H.w * 0.18, 0.9, 0.5, 0.3, 0, Math.PI * 2); c.fill(); // nostril
    // the horns stand up off the face: in the head's frame that leans back
    if (h2) horn(c, L - 9, -H.w * 0.3, h2, -2.4, 4);
    horn(c, L - 2.6, -H.w * 0.28, h1, h1 > 4 ? -5.5 : -0.6, h1 > 4 ? 6 : 2.6);
  });
}
// the tube ear: a rolled cone with a fringe of hair at the rim
function makeEar(P, far) {
  const L = P.ear.len;
  return sprite(L + 4, 7, 1.5, 3.5, (c) => {
    const path = () => { c.beginPath(); c.moveTo(0, -1.3); c.lineTo(L * 0.7, -2.4); c.quadraticCurveTo(L + 0.6, -1.4, L, 0.2); c.quadraticCurveTo(L * 0.8, 2.4, L * 0.65, 2.2); c.lineTo(0, 1.3); c.closePath(); };
    painted(c, path, far ? P.dark : P.skin, () => { c.fillStyle = 'rgba(42,15,44,0.4)'; c.beginPath(); c.ellipse(L * 0.85, 0.2, 1, 1.8, 0, 0, Math.PI * 2); c.fill(); }, 1);
    c.strokeStyle = '#3a2a2e'; c.lineWidth = 0.5; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(L - 0.2, k * 0.8); c.lineTo(L + 0.8, k * 0.9); c.stroke(); }
  });
}

const SPR = {};
function sprites(kind) {
  if (SPR[kind]) return SPR[kind];
  const P = BODY[kind];
  const leg = (len, w0, w1, lower, far) => makeLeg(len, w0, w1, lower, { coat: P.skin, far, foot: 'pad', hoof: '#cfc2ac', wrinkles: true, bulge: 0.1, lw: 1.4 });
  SPR[kind] = {
    torso: makeTorso(P), neck: makeNeck(P), head: makeHead(P), ear: makeEar(P), earFar: makeEar(P, true),
    fU: leg(P.fU, P.fW[0], P.fW[1] + 0.8, false), fL: leg(P.fL, P.fW[1] + 0.8, P.fW[1], true),
    hU: leg(P.hU, P.hW[0], P.hW[1] + 1, false), hL: leg(P.hL, P.hW[1] + 1, P.hW[1], true),
    fUf: leg(P.fU, P.fW[0], P.fW[1] + 0.8, false, true), fLf: leg(P.fL, P.fW[1] + 0.8, P.fW[1], true, true),
    hUf: leg(P.hU, P.hW[0], P.hW[1] + 1, false, true), hLf: leg(P.hL, P.hW[1] + 1, P.hW[1], true, true),
  };
  return SPR[kind];
}

export const ART = {
  BODY, sprites, gaits: ['walk', 'gallop'], walk: 15, run: 64, stride: 26, runStride: 46,
  nod: 0.05, pump: 0.08, bob: 1.1, bound: 2.6, runHead: 0.1, eatPitch: 0.04, reachStagger: 0.6,
  stance: {
    stand: [0.32, 1.05], move: [0.3, 1.0], alert: [0.02, 0.62], graze: [0.62, 1.42], dig: [0.62, 1.42], drink: [0.62, 1.38],
    feed: [0.5, 1.25], rub: [0.4, 1.0], nurse: [0.05, 0.55], lie: [0.35, 1.2], doze: [0.42, 1.3],
  },
  pose(a, pose, t, m) {
    // rubbing the horn on a rock: the head swings up and down
    if (a.state === 'rub') { const s = Math.sin(t * 3.2 + a.seed); pose.head += s * 0.3; pose.neck += s * 0.08; }
    // grazing: the square lip sweeps the grass in slow side steps
    if (a.state === 'graze') pose.head += Math.sin(t * 1.4 + a.seed) * 0.05;
  },
  portrait: { w: 86, h: 58, dx: 4, calf: 1.35 },
};

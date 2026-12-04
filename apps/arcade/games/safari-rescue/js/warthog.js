// The common warthog for the shared rig (rig.js): a barrel on short legs, a
// big flat head with facial warts, a disc snout, curved tusks, a long wiry
// mane down the spine and a thin tail with a tuft, held straight up when it
// runs. It trots, and grazes on its knees. Piglets: no tusks, round, fuzzy.
import { OUT } from './gfx.js';
import { sprite, dim, makeLeg, painted } from './rig.js';

const SKIN = '#8c7468', SKIN_D = '#6d5650', MANE = '#4a3530';

export const BODY = {
  adult: {
    scale: 0.8, len: 25, dep: 13.5, ty: -19,
    sh: { x: 7.5, y: -17 }, hip: { x: -8, y: -18 },
    fU: 7.5, fL: 9, hU: 8.5, hL: 9.2, fW: [4.4, 2.4], hW: [5.4, 2.5],
    neck: { x: 10.5, y: -21, len: 4.5, w0: 12, w1: 11, mane: 4 },
    head: { len: 15.5, w: 11, snout: 4.4 }, tusk: 5.2,
    ear: { len: 4.6, a: Math.PI + 0.9, far: [1, -4.6], near: [0, -5], swing: 0.9 },
    eye: { x: 5.2, y: -3.2, r: 1.1 },
    tail: { x: -13.5, y: -22, len: 10, w: 1.1, col: SKIN_D, tuft: [2.4, 1.2], tuftCol: '#2a1c22', a0: Math.PI * 0.55, curve: 0.01, lift: 2.3, segs: 5 },
    rest: [-0.8, 0.8, 0.4, -0.3], lieDrop: 9.5, foldFore: -2, foldHind: 6, shadowH: 3,
    skin: SKIN, dark: SKIN_D, mane: MANE,
  },
  calf: {
    scale: 0.8, len: 15, dep: 9, ty: -12.5,
    sh: { x: 4.5, y: -11 }, hip: { x: -5, y: -11.5 },
    fU: 5, fL: 5.8, hU: 5.4, hL: 6, fW: [3, 1.8], hW: [3.6, 1.9],
    neck: { x: 6.5, y: -14, len: 3, w0: 8, w1: 7.5, mane: 2.2 },
    head: { len: 10, w: 8, snout: 3.4 }, tusk: 0,
    ear: { len: 3.6, a: Math.PI + 0.9, far: [0.8, -3.4], near: [0, -3.6], swing: 1 },
    eye: { x: 3.6, y: -2.3, r: 1.15 },
    tail: { x: -8, y: -14, len: 6, w: 0.9, col: SKIN_D, tuft: [1.6, 0.9], tuftCol: '#3a2a2e', a0: Math.PI * 0.55, curve: 0.01, lift: 2.4, segs: 4 },
    rest: [-0.5, 0.5, 0.3, -0.2], lieDrop: 6.5, foldFore: -1.5, foldHind: 4, shadowH: 2.2,
    skin: '#9c857a', dark: '#7d665e', mane: '#6a524a', fuzz: true,
  },
};

function torsoPath(c, P) {
  const L = P.len / 2, D = P.dep / 2;
  c.beginPath();
  c.moveTo(L + 2, -1);
  c.bezierCurveTo(L + 2.4, -D - 1.6, L - 2, -D - 2.6, L - 6, -D - 2);          // high shoulders
  c.bezierCurveTo(L - 12, -D - 1, -L + 7, -D, -L + 3, -D + 0.6);               // back sloping a little to the rump
  c.bezierCurveTo(-L - 1.4, -D + 1.6, -L - 2.4, -D + 6, -L - 1.8, 1);
  c.bezierCurveTo(-L - 1.2, D - 1, -L + 2.4, D + 1, -L + 6, D + 0.4);
  c.bezierCurveTo(-L + 10, D + 1.8, L - 8, D + 2, L - 3.5, D);                 // round belly
  c.bezierCurveTo(L, D - 0.6, L + 2, D - 3.5, L + 2, -1);
  c.closePath();
}
function makeTorso(P) {
  const L = P.len / 2, D = P.dep / 2;
  return sprite(P.len + 10, P.dep + 14, L + 5, D + 8, (c) => {
    // the mane: long wiry hair down the spine, longest over the shoulders
    c.strokeStyle = P.mane; c.lineWidth = 0.7;
    for (let x = L - 1; x > -L + 2; x -= 0.55) {
      const k = (x + L) / P.len, h = (P.fuzz ? 1.4 : 1.4 + k * 3.2) + Math.sin(x * 5) * 0.3;
      const y0 = -D - 1.6 + (1 - k) * 2;
      c.beginPath(); c.moveTo(x, y0 + 1.5); c.quadraticCurveTo(x - h * 0.3, y0 - h * 0.6, x - h * 0.6, y0 - h); c.stroke();
    }
    painted(c, () => torsoPath(c, P), P.skin, () => {
      c.fillStyle = P.dark; c.globalAlpha = 0.45; c.beginPath(); c.ellipse(-L * 0.3, D, L * 1.2, D * 0.55, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      // sparse bristles and a few skin creases
      c.strokeStyle = 'rgba(42,15,44,0.3)'; c.lineWidth = 0.4;
      for (let i = 0; i < 26; i++) { const x = -L + (i * 7.3) % P.len, y = -D + 2 + (i * 3.7) % (P.dep - 3); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 0.6, y + 1); c.stroke(); }
      c.lineWidth = 0.6; c.beginPath(); c.moveTo(L - 5, -D + 3); c.quadraticCurveTo(L - 7, 0, L - 5.5, D - 2); c.stroke();
    }, 1.4);
  });
}
function makeNeck(P) {
  const N = P.neck;
  return sprite(N.len + 10, N.w0 + 8, 5, N.w0 / 2 + 4, (c) => {
    painted(c, () => { c.beginPath(); c.ellipse(N.len / 2, 0, N.len / 2 + 4, N.w0 / 2, 0, 0, Math.PI * 2); }, P.skin, null, 1.3);
  });
}
// head frame: poll at (0,0), snout towards +x; the face is long and flat
function headPath(c, P) {
  const H = P.head, L = H.len, w = H.w / 2, s = H.snout / 2;
  c.beginPath();
  c.moveTo(-1.5, -w * 0.5);
  c.quadraticCurveTo(1, -w - 0.4, 4.5, -w * 0.85);                 // flat brow
  c.quadraticCurveTo(L * 0.6, -s - 1.2, L - 0.5, -s);              // the long face
  c.lineTo(L + 0.6, -s - 0.2); c.lineTo(L + 0.8, s + 0.4);         // the disc snout
  c.quadraticCurveTo(L - 1, s + 1.6, L - 3.5, s + 1.2);
  c.quadraticCurveTo(L * 0.5, s + 2.4, 3, w);                      // heavy jaw
  c.quadraticCurveTo(-0.6, w + 0.6, -1.8, w * 0.3);
  c.closePath();
}
function makeHead(P) {
  const H = P.head, L = H.len;
  return sprite(L + 8, H.w + 8, 3.5, H.w / 2 + 4, (c) => {
    painted(c, () => headPath(c, P), P.skin, () => {
      c.fillStyle = P.dark; c.globalAlpha = 0.4; c.beginPath(); c.ellipse(L * 0.55, H.w * 0.25, L * 0.5, H.w * 0.3, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      // the pale whisker band along the jaw
      c.strokeStyle = '#d8cbbb'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(1, H.w * 0.4); c.quadraticCurveTo(L * 0.4, H.w * 0.48, L * 0.62, H.w * 0.28); c.stroke();
    }, 1.3);
    // the snout disc
    c.beginPath(); c.ellipse(L + 0.4, 0.1, 1.1, H.snout / 2 + 0.3, 0, 0, Math.PI * 2); c.fillStyle = '#6a4c4a'; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = '#1a0d1c'; c.beginPath(); c.ellipse(L + 0.6, -0.6, 0.35, 0.55, 0, 0, Math.PI * 2); c.fill();
    if (!P.fuzz) {
      // the warts: one below the eye, one further down the face
      for (const [x, y, r] of [[6.8, -1.4, 1.5], [10.5, -1.2, 1.2]]) {
        c.beginPath(); c.ellipse(x, y, r * 0.8, r, -0.3, 0, Math.PI * 2); c.fillStyle = P.skin; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke();
      }
    }
  });
}
function makeEar(P, far) {
  const L = P.ear.len;
  return sprite(L + 4, 6, 1.5, 3, (c) => {
    const path = () => { c.beginPath(); c.moveTo(0, -1.5); c.quadraticCurveTo(L * 0.5, -2, L, 0); c.quadraticCurveTo(L * 0.5, 2, 0, 1.5); c.closePath(); };
    painted(c, path, far ? P.dark : P.skin, () => { c.fillStyle = 'rgba(42,15,44,0.35)'; c.beginPath(); c.ellipse(L * 0.45, 0.3, L * 0.3, 0.6, 0, 0, Math.PI * 2); c.fill(); }, 1);
  });
}
function drawTusk(c, H, far) {
  const { P, inHead } = H, L = P.tusk;
  if (!L) return;
  const hl = P.head.len, p0 = inHead(hl - 3, 1.6), p1 = inHead(hl + 0.5, 0.2), p2 = inHead(hl - 1.2 + L * 0.2, -L * 0.9);
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(p0.x, p0.y); c.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
  c.lineWidth = far ? 2.2 : 2.6; c.strokeStyle = OUT; c.stroke();
  c.lineWidth = far ? 1 : 1.3; c.strokeStyle = far ? '#d8cbb0' : '#f3ead4'; c.stroke();
}

const SPR = {};
function sprites(kind) {
  if (SPR[kind]) return SPR[kind];
  const P = BODY[kind];
  const leg = (len, w0, w1, lower, far) => makeLeg(len, w0, w1, lower, { coat: P.skin, far, foot: 'cloven', hoof: '#2f2228', bulge: 0.2, lw: 1.1 });
  SPR[kind] = {
    torso: makeTorso(P), neck: makeNeck(P), head: makeHead(P), ear: makeEar(P), earFar: makeEar(P, true),
    fU: leg(P.fU, P.fW[0], P.fW[1] + 0.5, false), fL: leg(P.fL, P.fW[1] + 0.5, P.fW[1], true),
    hU: leg(P.hU, P.hW[0], P.hW[1] + 0.8, false), hL: leg(P.hL, P.hW[1] + 0.8, P.hW[1], true),
    fUf: leg(P.fU, P.fW[0], P.fW[1] + 0.5, false, true), fLf: leg(P.fL, P.fW[1] + 0.5, P.fW[1], true, true),
    hUf: leg(P.hU, P.hW[0], P.hW[1] + 0.8, false, true), hLf: leg(P.hL, P.hW[1] + 0.8, P.hW[1], true, true),
  };
  return SPR[kind];
}

export const ART = {
  BODY, sprites, gaits: ['walk', 'trot'], walk: 16, run: 74, stride: 16, runStride: 34,
  nod: 0.06, pump: 0.08, bob: 0.8, bound: 2, runHead: 0.15, eatPitch: 0.04, reachStagger: 0.5,
  kneelToGraze: true,
  stance: {
    stand: [-0.15, 0.62], move: [-0.05, 0.6], alert: [-0.45, 0.35], graze: [0.55, 1.15], dig: [0.6, 1.3], drink: [0.6, 1.25],
    feed: [0.4, 1.05], kneel: [0.55, 1.15], nurse: [0.1, 0.5], lie: [0.2, 0.75], doze: [0.3, 0.9],
  },
  pose(a, pose, t, m) {
    // digging: the snout shoves and roots in the earth
    if (a.state === 'dig') { const s = Math.sin(t * 7 + a.seed); pose.head += s * 0.14; pose.neck += s * 0.05; }
  },
  beforeHead(c, H) { drawTusk(c, H, true); },
  afterHead(c, H) { drawTusk(c, H, false); },
  portrait: { w: 56, h: 40, dx: 7, calf: 1.25 },
};

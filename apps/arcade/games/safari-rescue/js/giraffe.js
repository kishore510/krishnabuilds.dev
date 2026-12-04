// The Masai giraffe for the shared rig (rig.js): long legs (the fores
// longer, so the back slopes down to the tail), a long neck with a short
// mane, jagged leaf-shaped patches, ossicones with dark tufts, a long tail
// with a black switch, and a dark tongue that wraps round leaves. It paces
// (both legs on one side together) and gallops with the neck swinging.
// Calves: paler, softer patches, big eyes, tufted ossicones.
import { OUT, lerp, hash } from './gfx.js';
import { sprite, dim, makeLeg, painted } from './rig.js';

const CREAM = '#f3dfb4', PATCH = '#8a4f2a', PATCH_D = '#6e3a1e';

export const BODY = {
  adult: {
    scale: 0.8, len: 36, dep: 19, ty: -62,
    sh: { x: 11, y: -61 }, hip: { x: -12, y: -55 },
    fU: 28, fL: 32, hU: 26, hL: 30, fW: [6, 3], hW: [7, 3.1],
    neck: { x: 15, y: -69, len: 44, w0: 13, w1: 6.2, mane: 1.8 },
    head: { len: 17, w: 7.2, muzzle: 5 }, ear: { len: 6.5, a: Math.PI + 0.55, far: [2.4, -2], near: [1.6, -2.4] },
    eye: { x: 6.2, y: -1.1, r: 1.25 },
    tail: { x: -20, y: -66, len: 26, w: 1.3, col: CREAM, tuft: [4.2, 1.7], tuftCol: '#231425', a0: Math.PI * 0.56, curve: 0.012, lift: 0.7, segs: 7 },
    rest: [-2, 2, 1, -1], lieDrop: 45, foldFore: 4, foldHind: -4, tuck: true, shadowH: 4,
    coat: CREAM, patch: PATCH, dark: PATCH_D, cell: 5.2, horn: 4.6,
  },
  calf: {
    scale: 0.8, len: 22, dep: 12, ty: -46,
    sh: { x: 7, y: -45 }, hip: { x: -7.5, y: -42 },
    fU: 21, fL: 25, hU: 20, hL: 23.5, fW: [4.2, 2.3], hW: [5, 2.4],
    neck: { x: 9.5, y: -51, len: 24, w0: 9, w1: 5.4, mane: 1.6 },
    head: { len: 13, w: 7, muzzle: 4.4 }, ear: { len: 5.5, a: Math.PI + 0.5, far: [2, -1.8], near: [1.3, -2.2] },
    eye: { x: 5, y: -1.1, r: 1.5 },
    tail: { x: -12, y: -48, len: 15, w: 1.1, col: CREAM, tuft: [3, 1.4], tuftCol: '#3a2a2e', a0: Math.PI * 0.56, curve: 0.02, lift: 0.9, segs: 6 },
    rest: [-1.5, 1.5, 0.8, -0.8], lieDrop: 34, foldFore: 3, foldHind: -3, tuck: true, shadowH: 3,
    coat: '#f6e6c4', patch: '#b07444', dark: '#94603a', cell: 4.2, horn: 2.8, fluffy: true,
  },
};

// The jagged patches: a jittered grid of cells, each a leafy polygon with
// notched edges, leaving thin cream lines between them.
function patches(c, P, x0, y0, x1, y1, seed, size = 1) {
  const g = P.cell * size;
  c.fillStyle = P.patch;
  for (let gy = y0, j = 0; gy < y1; gy += g * 0.86, j++) {
    for (let gx = x0 + (j % 2) * g * 0.5, i = 0; gx < x1; gx += g, i++) {
      const h = (k) => hash(seed + i * 31 + j * 57 + k * 13);
      const cx = gx + (h(1) - 0.5) * g * 0.25, cy = gy + (h(2) - 0.5) * g * 0.25, r = g * 0.49;
      c.beginPath();
      const n = 7;
      for (let k = 0; k <= n * 2; k++) {
        const a = (k / (n * 2)) * Math.PI * 2 + h(3);
        const rr = r * (k % 2 ? 0.74 + h(k + 4) * 0.12 : 0.95 + h(k + 9) * 0.12);
        c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92);
      }
      c.closePath(); c.fill();
    }
  }
}

function torsoPath(c, P) {
  const L = P.len / 2, D = P.dep / 2;
  c.beginPath();
  c.moveTo(L + 2, -1.5);
  c.bezierCurveTo(L + 2.4, -D - 2, L - 1, -D - 5, L - 6, -D - 4.6);          // chest up to the tall withers
  c.bezierCurveTo(L - 14, -D - 3.6, -L + 8, -D + 2.4, -L + 2, -D + 3.2);     // the back slopes down to the croup
  c.bezierCurveTo(-L - 1.6, -D + 4, -L - 2.6, -D + 8, -L - 2.2, 1.5);        // rump
  c.bezierCurveTo(-L - 1.6, D - 2, -L + 2.4, D, -L + 6, D - 0.6);
  c.bezierCurveTo(-L + 11, D + 1.6, L - 9, D + 2.2, L - 4, D + 0.2);         // belly
  c.bezierCurveTo(L - 0.5, D - 1, L + 2, D - 4, L + 2, -1.5);
  c.closePath();
}
function makeTorso(P) {
  const L = P.len / 2, D = P.dep / 2;
  return sprite(P.len + 10, P.dep + 14, L + 5, D + 8, (c) => {
    painted(c, () => torsoPath(c, P), P.coat, () => {
      patches(c, P, -L - 2, -D - 5, L + 3, D + 2, 11);
      c.fillStyle = 'rgba(42,15,44,0.12)'; c.beginPath(); c.ellipse(0, D + 1.2, L, D * 0.5, 0, 0, Math.PI * 2); c.fill();
    }, 1.5);
  });
}
function legPattern(P) {
  return (c, len, w0, w1, lower) => {
    if (lower) { // only a few small spots down the lower leg
      c.fillStyle = P.patch; c.globalAlpha = 0.85;
      for (let y = 2; y < len * 0.4; y += P.cell * 0.55) { c.beginPath(); c.ellipse((y % 2) - 0.5, y, w0 * 0.28, P.cell * 0.18, 0, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
    } else patches(c, P, -w0, -2, w0, len, 71 + len, 0.55);
  };
}
function neckPath(c, N) {
  const L = N.len, a = N.w0 / 2, b = N.w1 / 2;
  c.beginPath();
  c.moveTo(-3, -a);
  c.quadraticCurveTo(L * 0.5, -(a + b) / 2 - 0.3, L + 1, -b);
  c.lineTo(L + 1, b);
  c.quadraticCurveTo(L * 0.45, (a + b) / 2 - 0.4, -3, a + 1.5);
  c.closePath();
}
function makeNeck(P) {
  const N = P.neck, pad = 6;
  return sprite(N.len + 6 + pad, N.w0 + N.mane * 2 + pad, 3 + pad / 2, N.w0 / 2 + N.mane + pad / 2, (c) => {
    const a = N.w0 / 2, b = N.w1 / 2;
    // the short brown mane along the crest
    c.beginPath(); c.moveTo(-2, -a + 0.4);
    for (let x = -2; x <= N.len; x += 0.6) c.lineTo(x, -lerp(a, b, (x + 3) / (N.len + 4)) - N.mane + Math.sin(x * 2.4) * 0.25);
    c.lineTo(N.len + 0.6, -b + 0.5); c.closePath();
    c.fillStyle = P.dark; c.fill(); c.lineWidth = 0.9; c.strokeStyle = OUT; c.stroke();
    painted(c, () => neckPath(c, N), P.coat, () => patches(c, P, -3, -a - 1, N.len + 2, a + 2, 37, 0.8), 1.4);
  });
}
// head frame: poll at (0,0), muzzle towards +x
function headPath(c, H) {
  const L = H.len, w = H.w / 2, m = H.muzzle / 2;
  c.beginPath();
  c.moveTo(-1.2, -w * 0.4);
  c.quadraticCurveTo(1.5, -w - 0.6, 5, -w + 0.2);
  c.quadraticCurveTo(L * 0.65, -m - 0.3, L - 1.6, -m + 0.1);
  c.quadraticCurveTo(L + 1.4, -m + 0.4, L + 1.1, 1);
  c.quadraticCurveTo(L + 0.6, m + 1.5, L - 2.6, m + 1);
  c.quadraticCurveTo(L * 0.55, m + 0.7, 4, w + 0.8);
  c.quadraticCurveTo(0.2, w + 1.3, -1.3, w * 0.4);
  c.closePath();
}
function makeHead(P) {
  const H = P.head, hn = P.horn;
  return sprite(H.len + 7, H.w + hn + 8, 3, H.w / 2 + hn + 3, (c) => {
    // ossicones: two short horns on the poll, skin-covered, dark-tufted
    for (const [x, tilt, far] of [[1.2, -0.18, true], [2.8, -0.05, false]]) {
      c.save(); c.translate(x, -H.w / 2 + 0.6); c.rotate(tilt);
      c.beginPath(); c.moveTo(-0.9, 0); c.lineTo(-0.7, -hn); c.lineTo(0.7, -hn); c.lineTo(0.9, 0); c.closePath();
      c.fillStyle = far ? '#d9c39a' : P.coat; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke();
      c.beginPath(); c.ellipse(0, -hn, 1.25, P.fluffy ? 1.3 : 0.95, 0, 0, Math.PI * 2); c.fillStyle = '#2a1a1e'; c.fill(); c.stroke();
      c.restore();
    }
    painted(c, () => headPath(c, H), P.coat, () => {
      c.fillStyle = P.patch; c.globalAlpha = 0.9;
      c.beginPath(); c.ellipse(H.len * 0.42, -H.w * 0.42, 2.2, 1.2, 0.1, 0, Math.PI * 2); c.fill();   // a forehead spot
      c.beginPath(); c.ellipse(0.8, 1.3, 1.6, 2.2, 0, 0, Math.PI * 2); c.fill();                       // cheek
      c.globalAlpha = 1;
      c.fillStyle = 'rgba(120,80,60,0.35)'; c.beginPath(); c.ellipse(H.len + 0.2, 0.6, 3.6, H.muzzle * 0.7, 0, 0, Math.PI * 2); c.fill();
    }, 1.3);
    c.fillStyle = '#1a0d1c'; c.beginPath(); c.ellipse(H.len - 0.5, -0.8, 0.8, 0.45, 0.5, 0, Math.PI * 2); c.fill();
    c.lineWidth = 0.6; c.strokeStyle = '#1a0d1c'; c.beginPath(); c.moveTo(H.len - 1.8, 2); c.quadraticCurveTo(H.len - 0.2, 2.6, H.len + 0.8, 1.8); c.stroke();
  });
}
function makeEar(P, far) {
  const L = P.ear.len;
  return sprite(L + 4, 6, 1.5, 3, (c) => {
    const path = () => { c.beginPath(); c.moveTo(0, -1.2); c.quadraticCurveTo(L * 0.5, -2.8, L, 0); c.quadraticCurveTo(L * 0.5, 2.2, 0, 1.2); c.closePath(); };
    painted(c, path, far ? '#d9c39a' : P.coat, () => { c.fillStyle = 'rgba(120,70,60,0.45)'; c.beginPath(); c.ellipse(L * 0.45, 0.4, L * 0.3, 0.7, 0, 0, Math.PI * 2); c.fill(); }, 1);
  });
}

const SPR = {};
function sprites(kind) {
  if (SPR[kind]) return SPR[kind];
  const P = BODY[kind];
  const leg = (len, w0, w1, lower, far) => makeLeg(len, w0, w1, lower, { coat: P.coat, far, foot: 'hoof', hoof: '#3a2a33', pattern: legPattern(P), bulge: 0.15 });
  SPR[kind] = {
    torso: makeTorso(P), neck: makeNeck(P), head: makeHead(P), ear: makeEar(P), earFar: makeEar(P, true),
    fU: leg(P.fU, P.fW[0], P.fW[1] + 0.6, false), fL: leg(P.fL, P.fW[1] + 0.6, P.fW[1], true),
    hU: leg(P.hU, P.hW[0], P.hW[1] + 0.8, false), hL: leg(P.hL, P.hW[1] + 0.8, P.hW[1], true),
    fUf: leg(P.fU, P.fW[0], P.fW[1] + 0.6, false, true), fLf: leg(P.fL, P.fW[1] + 0.6, P.fW[1], true, true),
    hUf: leg(P.hU, P.hW[0], P.hW[1] + 0.8, false, true), hLf: leg(P.hL, P.hW[1] + 0.8, P.hW[1], true, true),
  };
  return SPR[kind];
}

export const ART = {
  BODY, sprites, gaits: ['pace', 'rotary'], walk: 20, run: 78, stride: 40, runStride: 78,
  nod: 0.05, pump: 0.22, bob: 1.2, bound: 4, runHead: 0.1, eatPitch: 0.02, reachStagger: 0.4,
  splayToDrink: true, lid: '#c9a77a',
  stance: {
    stand: [-1.18, 0.62], move: [-1.02, 0.7], alert: [-1.36, 0.4], graze: [0.95, 1.5], dig: [0.95, 1.5], drink: [1.12, 1.5],
    browse: [-1.42, -0.15], feed: [-1.4, -0.05], groom: [-0.6, 1.1], neck: [-0.7, 0.8], nurse: [-0.45, 0.5],
    lie: [-1.15, 0.55], doze: [-0.9, 0.95],
  },
  pose(a, pose, t, m) {
    // necking: slow swings of the neck at a partner
    if (a.state === 'neck') { const s = Math.sin(t * 1.8 + a.seed); pose.neck += s * 0.35; pose.head += s * 0.4; }
    // the neck sways forward and back at the gallop
    pose.neck += Math.sin((a.gait || 0) * Math.PI * 2 + 0.8) * 0.14 * m.gal;
  },
  afterHead(c, H) {
    // the long dark tongue curls out round the leaves
    const { a, P, inHead, headA, t } = H;
    if (a.state !== 'browse' && a.state !== 'feed') return;
    const p = Math.max(0, Math.sin(t * 2.2 + a.seed));
    if (p < 0.4) return;
    const k = (p - 0.4) / 0.6, L = P.head.len, b = inHead(L + 0.4, 1.4), e = inHead(L + 1 + k * 4.5, -1 - k * 2.5);
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(b.x, b.y); c.quadraticCurveTo(b.x + Math.cos(headA) * 3, b.y + 2, e.x, e.y);
    c.lineWidth = 2.3; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 1.3; c.strokeStyle = '#4a2a5a'; c.stroke();
  },
  portrait: { w: 70, h: 112, dx: -2, calf: 1.3, fit: 0.8 },
};

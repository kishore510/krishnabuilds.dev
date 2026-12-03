// The plains zebra: proportions, part sprites and stances for the shared
// rig (rig.js). Stripes follow the body: upright on the trunk, bending back
// across the haunch, chevrons on the croup, rings on the legs, and an
// upright striped mane. Foals are browner, fluffier, big-headed and leggy.
import { OUT, clamp, lerp } from './gfx.js';
import { PAL } from './data.js';
import { sprite, dim, makeLeg } from './rig.js';

export const BODY = {
  adult: {
    scale: 0.8,
    len: 31, dep: 14.5, ty: -26.5,
    sh: { x: 10, y: -25 }, hip: { x: -9, y: -26 },
    fU: 11.5, fL: 14.5, hU: 13, hL: 15, fW: [5, 3.1], hW: [5.6, 3.2],
    neck: { x: 11.5, y: -29, len: 19, w0: 15, w1: 7.8, mane: 3.6 },
    head: { len: 18, w: 9.6, muzzle: 6.2 }, ear: { len: 7, a: Math.PI + 0.75, far: [1.8, -2.2], near: [0.6, -2.6] },
    eye: { x: 5.4, y: -1.25, r: 1.3 },
    tail: { x: -16.5, y: -31, len: 15, w: 1.4, col: PAL.coat, tuft: [3.8, 1.7], tuftCol: '#231425' },
    rest: [-1.5, 1.2, 0.6, -0.4], lieDrop: 16, foldFore: -2, foldHind: 10,
    coat: PAL.coat, stripe: PAL.stripe, gap: 3.5,
  },
  calf: {
    scale: 0.8,
    len: 20, dep: 10.5, ty: -24,
    sh: { x: 6.5, y: -23 }, hip: { x: -6.5, y: -23.5 },
    fU: 11, fL: 13, hU: 12, hL: 13.5, fW: [3.6, 2.5], hW: [4.6, 2.5],
    neck: { x: 7.5, y: -25.5, len: 12, w0: 10.5, w1: 7, mane: 4 },
    head: { len: 14, w: 9.2, muzzle: 5.4 }, ear: { len: 6.6, a: Math.PI + 0.75, far: [1.8, -2.2], near: [0.6, -2.6] },
    eye: { x: 4.2, y: -1.2, r: 1.55 },
    tail: { x: -10.5, y: -27, len: 8, w: 1.1, col: PAL.foalCoat, tuft: [2.6, 1.4], tuftCol: '#4a3a36' },
    rest: [-1.2, 1, 0.5, -0.3], lieDrop: 15, foldFore: -1.5, foldHind: 7,
    coat: PAL.foalCoat, stripe: PAL.foalStripe, gap: 2.8, fluffy: true,
  },
};

// ---------- sprites ----------
// Each sprite: { img, ox, oy } where (ox, oy) is the part's origin inside the
// image, in world units.
const SPR = {};

function torsoPath(c, P) {
  const L = P.len / 2, D = P.dep / 2;
  c.beginPath();
  c.moveTo(L + 2.2, -1);
  c.bezierCurveTo(L + 2.4, -D - 0.5, L - 1.5, -D - 2.6, L - 6, -D - 2.2);           // chest up to the withers
  c.bezierCurveTo(L - 12, -D - 0.6, -L + 10, -D - 0.2, -L + 5, -D - 1.6);           // the back
  c.bezierCurveTo(-L + 0.5, -D - 2.2, -L - 2.6, -D + 1.6, -L - 2.2, 0.5);           // croup and rump
  c.bezierCurveTo(-L - 1.9, D - 1.5, -L + 2.4, D + 0.9, -L + 6.5, D + 0.4);         // back of the thigh
  c.bezierCurveTo(-L + 11, D + 2.2, L - 10, D + 2.6, L - 4.5, D + 0.4);             // belly
  c.bezierCurveTo(L - 0.5, D - 0.6, L + 2.2, D - 3.5, L + 2.2, -1);                 // girth and chest
  c.closePath();
}

function stripeBand(c, x0, y0, x1, y1, w0, w1, bend) {
  // a tapered band from (x0,y0) to (x1,y1), bowed sideways by `bend`
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
  const mx = (x0 + x1) / 2 + nx * bend, my = (y0 + y1) / 2 + ny * bend;
  c.beginPath();
  c.moveTo(x0 + nx * w0 / 2, y0 + ny * w0 / 2);
  c.quadraticCurveTo(mx + nx * (w0 + w1) / 4, my + ny * (w0 + w1) / 4, x1 + nx * w1 / 2, y1 + ny * w1 / 2);
  c.lineTo(x1 - nx * w1 / 2, y1 - ny * w1 / 2);
  c.quadraticCurveTo(mx - nx * (w0 + w1) / 4, my - ny * (w0 + w1) / 4, x0 - nx * w0 / 2, y0 - ny * w0 / 2);
  c.closePath(); c.fill();
}

function makeTorso(P, far) {
  const L = P.len / 2, D = P.dep / 2;
  return sprite(P.len + 10, P.dep + 10, L + 5, D + 5, (c) => {
    torsoPath(c, P);
    c.fillStyle = P.coat; c.fill();
    c.save(); torsoPath(c, P); c.clip();
    c.fillStyle = P.stripe;
    const g = P.gap;
    // haunch: nested bands that run down from the croup and bend back to
    // lie level across the thigh (each the same curve, shifted down and forward)
    const nH = 4;
    c.lineCap = 'butt';
    for (let i = 0; i < nH; i++) {
      const ox = i * g * 0.28, oy = i * g * 0.95;
      c.beginPath();
      c.moveTo(-L + 6.5 + ox, -D - 4);
      c.bezierCurveTo(-L + 5.5 + ox, -D + 2 + oy * 0.6, -L + 2 + ox * 0.3, -D + 3 + oy, -L - 5, -D + 2.6 + oy);
      c.lineWidth = g * 0.5; c.strokeStyle = P.stripe; c.stroke();
    }
    // trunk: upright bands, broad at the spine, narrowing and sweeping forward
    // under the belly; every other one forks low down, as plains zebras' do
    let k = 0;
    const x0 = -L + 6.5 + nH * g * 0.28 + g * 0.5;
    for (let x = x0; x < L - 5.5; x += g, k++) {
      const lean = 1.6 - (x - x0) / L * 0.6;
      stripeBand(c, x - 0.8, -D - 3, x + lean, D + 3, g * 0.6, g * 0.34, 0.8);
      if (k % 2 === 1) stripeBand(c, x + g * 0.5 + 0.2, D * 0.25, x + g * 0.5 + lean + 0.6, D + 3, g * 0.2, g * 0.14, -0.2);
    }
    // shoulder: bands that curve forward towards the chest
    stripeBand(c, L - 4, -D - 3, L + 2, D - 1, g * 0.5, g * 0.26, -1.8);
    stripeBand(c, L - 0.8, -D, L + 3.6, D - 3.5, g * 0.4, g * 0.2, -1);
    // chevrons along the croup towards the tail
    for (let i = 0; i < 3; i++) {
      const x = -L + 6 - i * 2.4, y = -D - 1.4 + i * 0.9;
      c.beginPath(); c.moveTo(x - 1.7, y - 2.6); c.lineTo(x + 0.3, y + 0.9); c.lineTo(x + 2.3, y - 2.6); c.lineTo(x + 1.2, y - 2.6); c.lineTo(x + 0.3, y - 0.9); c.lineTo(x - 0.6, y - 2.6); c.closePath(); c.fill();
    }
    // the dorsal line and a soft belly shade
    c.lineWidth = 1.1; c.strokeStyle = P.stripe;
    c.beginPath(); c.moveTo(L - 6, -D - 2.2); c.bezierCurveTo(L - 12, -D - 0.6, -L + 10, -D - 0.2, -L + 3, -D - 1.6); c.stroke();
    c.fillStyle = 'rgba(42,15,44,0.10)';
    c.beginPath(); c.ellipse(0, D + 1.5, L, D * 0.55, 0, 0, Math.PI * 2); c.fill();
    if (far) dim(c, -L - 5, -D - 5, P.len + 10, P.dep + 10);
    c.restore();
    torsoPath(c, P); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
  });
}

// legs: rings of stripe across the leg, closer towards the hoof
function zLeg(P, len, w0, w1, lower, far) {
  return makeLeg(len, w0, w1, lower, {
    coat: P.coat, far, foot: 'hoof',
    pattern: (c) => {
      c.fillStyle = P.stripe;
      const g = P.gap * 0.62;
      for (let y = lower ? 0.6 : 1.4; y < len - (lower ? 2.6 : 0); y += g) {
        const w = lerp(w0, w1, y / len);
        c.beginPath(); c.moveTo(-w, y - 0.3); c.quadraticCurveTo(0, y + 0.5, w, y - 0.3); c.lineTo(w, y + g * 0.45); c.quadraticCurveTo(0, y + g * 0.45 + 0.6, -w, y + g * 0.45); c.closePath(); c.fill();
      }
    },
  });
}

function neckPath(c, N) {
  const L = N.len, a = N.w0 / 2, b = N.w1 / 2;
  c.beginPath();
  c.moveTo(-3, -a);
  c.quadraticCurveTo(L * 0.5, -(a + b) / 2 - 0.4, L + 1, -b);          // crest
  c.lineTo(L + 1, b);
  c.quadraticCurveTo(L * 0.45, (a + b) / 2 - 1.2, -3, a + 1);          // throat
  c.closePath();
}
function makeNeck(P, far) {
  const N = P.neck, pad = 7;
  return sprite(N.len + 6 + pad, N.w0 + N.mane * 2 + pad, 3 + pad / 2, N.w0 / 2 + N.mane + pad / 2, (c) => {
    const a = N.w0 / 2, b = N.w1 / 2;
    // the mane: an upright brush along the crest, striped like the neck
    const crestY = (x) => -lerp(a, b, clamp((x + 3) / (N.len + 4), 0, 1)) - 0.2;
    const manePath = () => {
      c.beginPath(); c.moveTo(-3.5, crestY(-3.5) + 0.8);
      for (let x = -3.5; x <= N.len + 1.2; x += 0.5) {
        const h = N.mane * (x < 0 ? 0.6 + (x + 3.5) / 9 : 1 - Math.max(0, x - N.len * 0.7) / (N.len * 1.2)) * (P.fluffy ? 1.15 : 1);
        c.lineTo(x, crestY(x) - h + (P.fluffy ? Math.sin(x * 2.6) * 0.5 : Math.sin(x * 3.1) * 0.25));
      }
      c.lineTo(N.len + 1.4, crestY(N.len) + 0.8); c.closePath();
    };
    manePath(); c.fillStyle = P.coat; c.fill();
    c.save(); manePath(); c.clip();
    c.fillStyle = P.stripe;
    for (let x = -1; x < N.len + 2; x += P.gap * 1.05) c.fillRect(x - 0.3, -N.w0, P.gap * 0.6, N.w0);
    c.fillStyle = 'rgba(35,20,37,0.85)';
    for (let x = -3.5; x <= N.len + 1.2; x += 0.5) { const h = N.mane * (x < 0 ? 0.6 + (x + 3.5) / 9 : 1 - Math.max(0, x - N.len * 0.7) / (N.len * 1.2)); c.fillRect(x - 0.3, crestY(x) - h - 0.4, 0.8, 1.3); }
    if (far) dim(c, -6, -N.w0 - 4, N.len + 10, N.w0 * 2);
    c.restore();
    manePath(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke();
    // the neck itself
    neckPath(c, N); c.fillStyle = P.coat; c.fill();
    c.save(); neckPath(c, N); c.clip();
    c.fillStyle = P.stripe;
    for (let x = -1; x < N.len + 2; x += P.gap * 1.05) stripeBand(c, x, -a - 1, x + 1.6, a + 2, P.gap * 0.62, P.gap * 0.42, 0.6);
    if (far) dim(c, -6, -N.w0, N.len + 10, N.w0 * 2);
    c.restore();
    neckPath(c, N); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke();
  });
}

// head frame: poll at (0,0), muzzle towards +x; -y is the face (forehead and
// nose bridge), +y the jaw.
function headPath(c, H) {
  const L = H.len, w = H.w / 2, m = H.muzzle / 2;
  c.beginPath();
  c.moveTo(-1.2, -w * 0.5);
  c.quadraticCurveTo(2, -w - 0.4, 5, -w + 0.4);                     // forehead
  c.quadraticCurveTo(L * 0.6, -m - 0.6, L - 1.5, -m);              // nose bridge
  c.quadraticCurveTo(L + 1.4, -m + 0.2, L + 1, 0.8);               // nose tip
  c.quadraticCurveTo(L + 0.4, m + 1.2, L - 2.5, m + 0.9);          // lips and chin
  c.quadraticCurveTo(L * 0.55, m + 0.8, 4.5, w + 0.6);              // jaw line
  c.quadraticCurveTo(0.5, w + 1.6, -1.4, w * 0.4);                  // jowl
  c.closePath();
}
function makeHead(P) {
  const H = P.head;
  return sprite(H.len + 6, H.w + 6, 3, H.w / 2 + 3, (c) => {
    headPath(c, H); c.fillStyle = P.coat; c.fill();
    c.save(); headPath(c, H); c.clip();
    c.fillStyle = P.stripe;
    // forehead and nose: fine bands across the face, closer towards the nose
    for (let x = 1.2, k = 0; x < H.len - 4.5; x += P.gap * (0.62 - k * 0.03), k++) stripeBand(c, x + 0.6, -H.w, x - 0.3, H.w * 0.15, P.gap * 0.32, P.gap * 0.2, -0.3);
    // cheek: curved bands round the jowl
    for (let r = 2.4; r < 6.5; r += P.gap * 0.6) { c.beginPath(); c.arc(0.6, 1.4, r + 0.45, -0.3, 1.9); c.arc(0.6, 1.4, r - 0.45, 1.9, -0.3, true); c.closePath(); c.fill(); }
    // the dark muzzle
    c.fillStyle = P.fluffy ? '#4a3a36' : '#3a2d33';
    c.beginPath(); c.ellipse(H.len + 0.4, 0.4, 4.6, H.muzzle * 0.75, 0, 0, Math.PI * 2); c.fill();
    c.restore();
    headPath(c, H); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = '#1a0d1c'; c.beginPath(); c.ellipse(H.len - 0.4, -1, 0.9, 0.55, 0.4, 0, Math.PI * 2); c.fill(); // nostril
    c.lineWidth = 0.7; c.strokeStyle = '#1a0d1c'; c.beginPath(); c.moveTo(H.len - 1.8, 1.9); c.quadraticCurveTo(H.len - 0.2, 2.5, H.len + 0.8, 1.7); c.stroke(); // mouth line
  });
}
function makeEar(P, far) {
  const L = P.ear.len;
  return sprite(L + 4, 6, 1.5, 3, (c) => {
    const path = () => { c.beginPath(); c.moveTo(0, -1.4); c.quadraticCurveTo(L * 0.45, -2.6, L, 0); c.quadraticCurveTo(L * 0.45, 2.4, 0, 1.4); c.closePath(); };
    path(); c.fillStyle = far ? '#d9d0c6' : P.coat; c.fill();
    c.save(); path(); c.clip();
    c.fillStyle = P.stripe; c.fillRect(L * 0.72, -3, L, 6);         // dark tip
    c.fillStyle = 'rgba(35,20,37,0.55)'; c.beginPath(); c.ellipse(L * 0.42, 0.3, L * 0.28, 0.6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = P.stripe; c.fillRect(0, -3, 0.9, 6);
    c.restore();
    path(); c.lineWidth = 1.1; c.strokeStyle = OUT; c.stroke();
  });
}

function sprites(kind) {
  if (SPR[kind]) return SPR[kind];
  const P = BODY[kind];
  SPR[kind] = {
    torso: makeTorso(P), neck: makeNeck(P), head: makeHead(P), ear: makeEar(P), earFar: makeEar(P, true),
    fU: zLeg(P, P.fU, P.fW[0], P.fW[1] + 0.6, false), fL: zLeg(P, P.fL, P.fW[1] + 0.6, P.fW[1], true),
    hU: zLeg(P, P.hU, P.hW[0], P.hW[1] + 0.9, false), hL: zLeg(P, P.hL, P.hW[1] + 0.9, P.hW[1], true),
    fUf: zLeg(P, P.fU, P.fW[0], P.fW[1] + 0.6, false, true), fLf: zLeg(P, P.fL, P.fW[1] + 0.6, P.fW[1], true, true),
    hUf: zLeg(P, P.hU, P.hW[0], P.hW[1] + 0.9, false, true), hLf: zLeg(P, P.hL, P.hW[1] + 0.9, P.hW[1], true, true),
  };
  return SPR[kind];
}

export const ART = {
  BODY, sprites, gaits: ['walk', 'gallop'], walk: 21, run: 92, stride: 26, runStride: 62,
  stance: {
    stand: [-0.95, 1.08], move: [-0.85, 1.05], alert: [-1.22, 0.78], graze: [0.98, 1.48], dig: [0.98, 1.48], drink: [1.08, 1.42],
    groom: [-0.25, 1.2], feed: [0.15, 1.45], nurse: [-0.12, 0.25], lie: [-0.7, 1.2], doze: [-0.45, 1.4],
  },
  portrait: { w: 64, h: 62, dx: 4, calf: 1.15 },
};

// The African bush elephant for the shared rig (rig.js): high shoulders and
// a dipped back, a long sloping forehead, big ears shaped like the continent
// that flap when it is hot, tusks, column legs with toenails, and a trunk
// drawn live as a chain that hangs, swings with the walk, plucks grass,
// curls water to the mouth, reaches into trees, sprays and throws dust.
// Calves: fuzzy, big-headed, short-trunked, no tusks, leggy.
import { OUT, lerp, clamp } from './gfx.js';
import { sprite, dim, makeLeg, painted } from './rig.js';

const SKIN = '#a59a95', SKIN_D = '#857874', SKIN_L = '#bdb3ad', CALF = '#9b8f90', CALF_D = '#7e7274';

export const BODY = {
  adult: {
    scale: 0.8, len: 48, dep: 30, ty: -45,
    sh: { x: 13, y: -40 }, hip: { x: -14, y: -41 },
    fU: 19, fL: 21, hU: 19.5, hL: 21.5, fW: [12.5, 9.6], hW: [13.5, 9.8],
    neck: { x: 18, y: -52, len: 10, w0: 22, w1: 21 },
    head: { len: 25 }, trunk: { at: [20.5, -1], len: 33, w0: 8, w1: 3.4 }, tusk: 11,
    ear: { a: -1.12, side: true, far: [-1.5, -6], near: [3.5, -0.5], w: 23, h: 30, swing: 0.25, flapX: true },
    eye: { x: 10.8, y: -5.2, r: 1.35 },
    tail: { x: -25, y: -52, len: 19, w: 1.7, col: SKIN_D, tuft: [2.6, 1.7], tuftCol: '#2a1c22', a0: Math.PI * 0.53, curve: 0.012, lift: 0.5, segs: 6 },
    rest: [-1, 1.4, 0.8, -0.6], lieDrop: 25, foldFore: -5, foldHind: 12, shadowH: 5.5,
    skin: SKIN, dark: SKIN_D, light: SKIN_L,
  },
  calf: {
    scale: 0.8, len: 27, dep: 19, ty: -31,
    sh: { x: 7.5, y: -28 }, hip: { x: -8, y: -28.5 },
    fU: 13.5, fL: 14.5, hU: 14, hL: 14.8, fW: [8.4, 6.6], hW: [9, 6.6],
    neck: { x: 11, y: -35, len: 5, w0: 18, w1: 16 },
    head: { len: 17 }, trunk: { at: [16, -0.5], len: 17, w0: 5.6, w1: 3 }, tusk: 0,
    ear: { a: -1.12, side: true, far: [-1, -4], near: [2.5, 0.5], w: 16, h: 20, swing: 0.35, flapX: true },
    eye: { x: 7.4, y: -3.6, r: 1.45 },
    tail: { x: -14, y: -36, len: 11, w: 1.4, col: CALF_D, tuft: [2, 1.3], tuftCol: '#3a2a2e', a0: Math.PI * 0.55, curve: 0.02, lift: 0.8, segs: 5 },
    rest: [-0.7, 1, 0.6, -0.4], lieDrop: 17, foldFore: -3, foldHind: 8, shadowH: 4.2,
    skin: CALF, dark: CALF_D, light: '#b3a8a8', fuzz: true,
  },
};

// ---------- sprites ----------
function torsoPath(c, P) {
  const L = P.len / 2, D = P.dep / 2;
  c.beginPath();
  c.moveTo(L + 3, -2);
  c.bezierCurveTo(L + 4, -D + 2, L - 1, -D - 3.2, L - 7, -D - 2.6);             // chest up to the high withers
  c.bezierCurveTo(L - 16, -D - 1.2, -L + 17, -D + 0.6, -L + 9, -D - 2.2);       // the dipped back
  c.bezierCurveTo(-L + 2, -D - 3.4, -L - 3, -D + 3, -L - 2.4, 1.5);             // the round rump
  c.bezierCurveTo(-L - 2, D - 2, -L + 2, D + 0.6, -L + 8, D);                    // back of the thigh
  c.bezierCurveTo(-L + 15, D + 3.6, L - 13, D + 3.8, L - 6, D + 0.4);           // the sagging belly
  c.bezierCurveTo(L - 1, D - 1, L + 3.6, D - 6, L + 3, -2);                     // chest
  c.closePath();
}
function makeTorso(P) {
  const L = P.len / 2, D = P.dep / 2;
  return sprite(P.len + 12, P.dep + 12, L + 6, D + 6, (c) => {
    painted(c, () => torsoPath(c, P), P.skin, () => {
      // a lighter back where the sun hits, a darker belly
      c.fillStyle = P.light; c.globalAlpha = 0.55;
      c.beginPath(); c.ellipse(0, -D - 1, L * 0.9, D * 0.42, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      c.fillStyle = 'rgba(42,15,44,0.16)'; c.beginPath(); c.ellipse(0, D + 2, L * 1.05, D * 0.5, 0, 0, Math.PI * 2); c.fill();
      // skin folds: behind the shoulder, over the haunch, and fine wrinkles
      c.strokeStyle = 'rgba(42,15,44,0.42)'; c.lineWidth = 0.75;
      const fold = (x0, y0, x1, y1, bend) => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2, x1, y1); c.stroke(); };
      fold(L - 9, -D + 4, L - 12, D - 1, -2.5); fold(L - 12.5, -D + 7, L - 14.5, D - 3, -2);
      fold(-L + 10, -D + 2, -L + 7, D - 2, 3); fold(-L + 13, -D + 5, -L + 11, D - 4, 2.4);
      c.lineWidth = 0.45; c.strokeStyle = 'rgba(42,15,44,0.25)';
      for (let k = 0; k < 16; k++) { const x = -L + 6 + k * (P.len - 12) / 15, y = -D * 0.15 + ((k * 7) % 5) - 2; fold(x - 1.6, y, x + 1.6, y + 0.4, 0.6); }
      if (P.fuzz) { c.strokeStyle = 'rgba(60,40,44,0.5)'; c.lineWidth = 0.4; for (let x = -L + 3; x < L - 2; x += 1.3) { c.beginPath(); c.moveTo(x, -D - 1.8 + Math.sin(x) * 0.4); c.lineTo(x + 0.4, -D - 3.2); c.stroke(); } }
    }, 1.8);
  });
}
function makeNeck(P) {
  const N = P.neck;
  return sprite(N.len + 10, N.w0 + 6, 5, N.w0 / 2 + 3, (c) => {
    const path = () => { c.beginPath(); c.moveTo(-4, -N.w0 / 2); c.quadraticCurveTo(N.len / 2, -N.w0 / 2 - 1, N.len + 3, -N.w1 / 2); c.lineTo(N.len + 3, N.w1 / 2); c.quadraticCurveTo(N.len / 2, N.w0 / 2 + 1, -4, N.w0 / 2); c.closePath(); };
    painted(c, path, P.skin, () => { c.strokeStyle = 'rgba(42,15,44,0.35)'; c.lineWidth = 0.6; for (let x = 0; x < N.len + 2; x += 2.6) { c.beginPath(); c.moveTo(x, -N.w0 / 2 + 3); c.quadraticCurveTo(x + 1, 0, x, N.w0 / 2 - 3); c.stroke(); } }, 1.6);
  });
}
// head frame: poll at (0,0), the face running towards +x (down to the
// trunk), the forehead on -y, the cheek and jaw on +y
function headPath(c, P) {
  const k = P.head.len / 22;
  c.beginPath();
  c.moveTo(-3.5 * k, -7 * k);
  c.quadraticCurveTo(-0.5 * k, -14.5 * k, 6.5 * k, -13 * k);        // the domed forehead
  c.quadraticCurveTo(15 * k, -11.5 * k, 19.5 * k, -5.5 * k);         // the long sloping face
  c.quadraticCurveTo(22.6 * k, -1.5 * k, 22 * k, 3 * k);             // into the trunk's root
  c.quadraticCurveTo(21 * k, 7.5 * k, 17 * k, 8.4 * k);              // the lower lip
  c.quadraticCurveTo(11 * k, 12.5 * k, 5 * k, 11.5 * k);             // jaw
  c.quadraticCurveTo(-1 * k, 10.5 * k, -3.5 * k, 4 * k);             // back of the head
  c.closePath();
}
function makeHead(P) {
  const k = P.head.len / 22;
  return sprite(30 * k, 30 * k, 5 * k, 16 * k, (c) => {
    painted(c, () => headPath(c, P), P.skin, () => {
      c.fillStyle = P.light; c.globalAlpha = 0.6; c.beginPath(); c.ellipse(6 * k, -10 * k, 8 * k, 3.4 * k, -0.2, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      c.fillStyle = 'rgba(42,15,44,0.16)'; c.beginPath(); c.ellipse(7 * k, 3 * k, 5 * k, 4 * k, 0.3, 0, Math.PI * 2); c.fill(); // the temple hollow
      c.strokeStyle = 'rgba(42,15,44,0.35)'; c.lineWidth = 0.5;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo((12 + i * 2.4) * k, (-9 + i * 0.6) * k); c.quadraticCurveTo((13 + i * 2.4) * k, -6 * k, (12.5 + i * 2.4) * k, (-3 + i * 0.4) * k); c.stroke(); }
      // wrinkles round the eye
      c.beginPath(); c.arc(9.5 * k, -4.5 * k, 2.6 * k, 0.4, 2.6); c.stroke();
      if (P.fuzz) { c.strokeStyle = 'rgba(60,40,44,0.55)'; c.lineWidth = 0.45; for (let a = -2.6; a < -0.6; a += 0.16) { c.beginPath(); c.moveTo(3 * k + Math.cos(a) * 10 * k, -4 * k + Math.sin(a) * 10 * k); c.lineTo(3 * k + Math.cos(a) * 11.6 * k, -4 * k + Math.sin(a) * 11.6 * k); c.stroke(); } }
    }, 1.6);
  });
}
// the ear: its root at (0,0), hanging down (+y) and back (-x), with the
// lower lobe that gives the African ear its shape
function earPath(c, w, h) {
  const x = w / 21, y = h / 28;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(-6 * x, -5 * y, -14 * x, -2.5 * y);
  c.quadraticCurveTo(-21.5 * x, 1 * y, -19.5 * x, 12 * y);
  c.quadraticCurveTo(-18.5 * x, 20 * y, -12 * x, 23 * y);
  c.quadraticCurveTo(-7 * x, 25 * y, -5 * x, 28 * y);
  c.quadraticCurveTo(-1.5 * x, 25 * y, 0.8 * x, 17 * y);
  c.quadraticCurveTo(2.4 * x, 7 * y, 0, 0);
  c.closePath();
}
function makeEar(P, far) {
  const E = P.ear;
  return sprite(E.w + 6, E.h + 9, E.w + 2, 5, (c) => {
    painted(c, () => earPath(c, E.w, E.h), P.skin, () => {
      c.fillStyle = P.dark; c.globalAlpha = 0.5; c.beginPath(); c.ellipse(-E.w * 0.18, E.h * 0.3, E.w * 0.22, E.h * 0.34, 0.15, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      // veins and the folded rim
      c.strokeStyle = 'rgba(150,80,90,0.45)'; c.lineWidth = 0.5;
      for (const [x0, y0, x1, y1] of [[-3, 4, -12, 9], [-4, 9, -14, 16], [-3, 14, -9, 22]]) { c.beginPath(); c.moveTo(x0 * E.w / 21, y0 * E.h / 28); c.quadraticCurveTo((x0 + x1) / 2 * E.w / 21, (y0 + y1) / 2 * E.h / 28 - 2, x1 * E.w / 21, y1 * E.h / 28); c.stroke(); }
      c.strokeStyle = P.light; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-13 * E.w / 21, -1 * E.h / 28); c.quadraticCurveTo(-19 * E.w / 21, 2 * E.h / 28, -18 * E.w / 21, 11 * E.h / 28); c.stroke();
      if (far) dim(c, -E.w - 3, -5, E.w + 6, E.h + 9, 0.35);
    }, 1.5);
  });
}
function legOpts(P, far) { return { coat: P.skin, far, foot: 'pad', hoof: '#e3d6bf', wrinkles: true, bulge: -0.4, lw: 1.5 }; }

const SPR = {};
function sprites(kind) {
  if (SPR[kind]) return SPR[kind];
  const P = BODY[kind];
  const leg = (len, w0, w1, lower, far) => makeLeg(len, w0, w1, lower, legOpts(P, far));
  SPR[kind] = {
    torso: makeTorso(P), neck: makeNeck(P), head: makeHead(P), ear: makeEar(P), earFar: null, // the far ear hides behind the head
    fU: leg(P.fU, P.fW[0], P.fW[1] + 0.8, false), fL: leg(P.fL, P.fW[1] + 0.8, P.fW[1], true),
    hU: leg(P.hU, P.hW[0], P.hW[1] + 1, false), hL: leg(P.hL, P.hW[1] + 1, P.hW[1], true),
    fUf: leg(P.fU, P.fW[0], P.fW[1] + 0.8, false, true), fLf: leg(P.fL, P.fW[1] + 0.8, P.fW[1], true, true),
    hUf: leg(P.hU, P.hW[0], P.hW[1] + 1, false, true), hLf: leg(P.hL, P.hW[1] + 1, P.hW[1], true, true),
  };
  return SPR[kind];
}

// ---------- the trunk, tusks and near ear ----------
function trunkPose(a, pose, t, m) {
  const tr = pose.trunk, st = a.state;
  tr.swing = Math.sin((a.gait || 0) * Math.PI * 2) * 0.28 * m.move;
  if (st === 'graze' || st === 'dig') { const p = (t * 0.7 + (a.seed % 100) / 100) % 1; tr.curl = p < 0.6 ? 0.35 + Math.sin(p / 0.6 * Math.PI) * 0.5 : -0.6; tr.lift = p < 0.6 ? 0 : 0.35; }
  else if (st === 'drink') { const p = (t * 0.26 + (a.seed % 100) / 100) % 1; if (p < 0.55) { tr.curl = 0.2; tr.lift = -0.1; } else { tr.curl = -1.5; tr.lift = 0.25; } }
  else if (st === 'browse') { tr.lift = 1.25 + Math.sin(t * 1.6) * 0.15; tr.curl = 0.6 + Math.sin(t * 2.3) * 0.3; }
  else if (st === 'feed') { tr.lift = 0.55; tr.curl = 0.5 + Math.sin(t * 2.6) * 0.3; }
  else if (st === 'spray') { const p = (t * 0.35 + (a.seed % 100) / 100) % 1; tr.lift = p < 0.45 ? 0 : 2.5 * Math.sin((p - 0.45) / 0.55 * Math.PI); tr.curl = p < 0.45 ? 0.2 : 0.1; }
  else if (st === 'dust') { const p = (t * 0.5) % 1; tr.lift = p < 0.5 ? -0.1 : 2.2 * Math.sin((p - 0.5) / 0.5 * Math.PI); tr.curl = 0.3; }
  else if (st === 'nurse') { tr.lift = 2.2; tr.curl = 0.4; }
  else if (a.alert > 0 || st === 'alert') { tr.lift = 0.8; tr.curl = 0.6; pose.flap = 0.5; }
  else if (st === 'rest' && a.lie) { tr.curl = 0.9; }
  if (m.act === 'sniff') { tr.lift += m.env * 0.9; tr.curl += Math.sin(m.k * Math.PI * 3) * 0.4 * m.env; }
  if (a.calf) tr.swing += Math.sin(t * 2.2 + a.seed) * 0.15; // a calf's trunk never keeps still
}
function trunkChain(H) {
  const { a, P, pose, sp, inHead, headA, t } = H, T = P.trunk, tr = pose.trunk, n = 11;
  const base = inHead(T.at[0] * P.head.len / 22, T.at[1]);
  const segL = T.len / n, pts = [[base.x, base.y]];
  let ang = headA + 0.05;
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    const hang = Math.PI / 2 - ang;                                   // gravity pulls it towards straight down
    ang += hang * 0.22 * (1 - tr.lift * 0.5);
    ang -= tr.lift * 0.3 * f * 1.4;                                   // raising it lifts the far end most
    ang -= tr.curl * 0.24 * f * f * 2.4;                              // curl the tip forward (or back to the mouth)
    ang += (sp.tr || 0) * 0.08 + Math.sin(t * 1.3 + a.seed + i * 0.4) * 0.012;
    const x = pts[i - 1][0] + Math.cos(ang) * segL, y = Math.min(-0.8, pts[i - 1][1] + Math.sin(ang) * segL);
    pts.push([x, y]);
  }
  return pts;
}
function drawTrunk(c, H) {
  const { P } = H, T = P.trunk, pts = trunkChain(H), n = pts.length - 1;
  const L = [], Rr = [];
  for (let i = 0; i <= n; i++) {
    const p = pts[Math.min(i, n)], q = pts[Math.max(0, i - 1)], r2 = pts[Math.min(n, i + 1)];
    const dx = r2[0] - q[0], dy = r2[1] - q[1], d = Math.hypot(dx, dy) || 1, w = lerp(T.w0, T.w1, i / n) / 2;
    L.push([p[0] - dy / d * w, p[1] + dx / d * w]); Rr.push([p[0] + dy / d * w, p[1] - dx / d * w]);
  }
  c.beginPath(); c.moveTo(L[0][0], L[0][1]);
  for (const p of L) c.lineTo(p[0], p[1]);
  const tip = pts[n];
  c.arc(tip[0], tip[1], T.w1 / 2, Math.atan2(L[n][1] - tip[1], L[n][0] - tip[0]), Math.atan2(Rr[n][1] - tip[1], Rr[n][0] - tip[0]), true);
  for (let i = n; i >= 0; i--) c.lineTo(Rr[i][0], Rr[i][1]);
  c.closePath();
  c.fillStyle = P.skin; c.fill(); c.lineJoin = 'round'; c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
  // rings of wrinkles across it
  c.strokeStyle = 'rgba(42,15,44,0.38)'; c.lineWidth = 0.5;
  for (let i = 2; i < n; i++) { c.beginPath(); c.moveTo(L[i][0] * 0.85 + Rr[i][0] * 0.15, L[i][1] * 0.85 + Rr[i][1] * 0.15); c.lineTo(Rr[i][0] * 0.8 + L[i][0] * 0.2, Rr[i][1] * 0.8 + L[i][1] * 0.2); c.stroke(); }
  // remember where the tip is, for water spray and dust
  const a = H.a, sc = P.scale;
  a.tip = { x: a.x + tip[0] * sc * a.face, y: a.y + tip[1] * sc };
}
function drawTusk(c, H, far) {
  const { P, inHead } = H, k = P.head.len / 22, L = P.tusk;
  if (!L) return;
  const s = far ? 0.85 : 1;
  const p0 = inHead(16.5 * k, (far ? 3.5 : 5) * k), p1 = inHead((16.5 + L * 0.7) * k, (5 + L * 0.2) * k), p2 = inHead((16 + L) * k, (1 - L * 0.25) * k);
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(p0.x, p0.y); c.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
  c.lineWidth = 3.6 * s; c.strokeStyle = OUT; c.stroke();
  c.lineWidth = 2.1 * s; c.strokeStyle = far ? '#d8cbb0' : '#f3ead4'; c.stroke();
}

export const ART = {
  BODY, sprites, gaits: ['walk', 'amble'], walk: 18, run: 52, stride: 34, runStride: 46,
  nod: 0.03, pump: 0.04, bob: 1.3, bound: 1.8, runHead: 0.05, eatPitch: 0.03, reachStagger: 0.6,
  stance: {
    stand: [0.12, 1.12], move: [0.16, 1.18], alert: [-0.12, 0.85], graze: [0.4, 1.42], dig: [0.4, 1.42], drink: [0.36, 1.3],
    browse: [-0.3, 0.8], feed: [0.12, 1.1], spray: [-0.05, 0.98], dust: [0.1, 1.1], nurse: [-0.25, 0.85], lie: [0.35, 1.35], doze: [0.22, 1.3],
  },
  pose(a, pose, t, m) {
    trunkPose(a, pose, t, m);
    // hot elephants flap their ears; a slow fan the rest of the time
    if (!m.act) pose.flap = Math.sin(t * 1.1 + a.seed) * 0.18;
    pose.earF *= 0.4;
  },
  beforeHead(c, H) { drawTusk(c, H, true); },
  afterHead(c, H) {
    drawTrunk(c, H);
    drawTusk(c, H, false);
    // the near ear lies over the side of the head and neck
    const { P, S, pose, inHead, earA } = H, E = P.ear, e = inHead(E.near[0], E.near[1]);
    const fl = pose.flap;
    c.save(); c.translate(e.x, e.y); c.rotate(earA - fl * 0.28);
    c.scale(1 - Math.abs(fl) * 0.3 + (fl > 0.45 ? 0.15 : 0), 1);
    c.drawImage(S.ear.img, -S.ear.ox, -S.ear.oy, S.ear.w, S.ear.h);
    c.restore();
  },
  portrait: { w: 104, h: 86, dx: 4, calf: 1.35 },
};

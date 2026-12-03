// The plains zebra: proportions, part sprites, the pose rig and drawing.
//
// Side-on, facing right (+x), ground at y = 0, in world units before the
// animal's scale. Parts are pre-rendered once into sprites (torso, neck with
// its mane, head, ears, leg segments; near and far shades) and drawn rotated
// on a skeleton, so a herd costs a handful of drawImage calls per animal.
//
// The rig: a base pose from the gait (walk or gallop, blended by speed, hooves
// placed by two-bone IK so they stay planted) or the stance (stand, graze,
// drink, alert, groom), blended with one-shot idles (tail flick, head toss,
// ear twitch, weight shift, body shake, a look round), plus springs on the
// tail and the ears.
import { OUT, clamp, lerp, ease, canvas } from './gfx.js';
import { PAL } from './data.js';
import { ACT_LEN } from './herd.js';

const R = 6; // sprite pixels per world unit

export const BODY = {
  adult: {
    scale: 0.8,
    len: 31, dep: 14.5, ty: -26.5,
    sh: { x: 10, y: -25 }, hip: { x: -9, y: -26 },
    fU: 11.5, fL: 14.5, hU: 13, hL: 15, fW: [5, 3.1], hW: [5.6, 3.2],
    neck: { x: 11.5, y: -29, len: 19, w0: 15, w1: 7.8, mane: 3.6 },
    head: { len: 18, w: 9.6, muzzle: 6.2 }, ear: 7,
    tail: { x: -16.5, y: -31, len: 15 },
    coat: PAL.coat, stripe: PAL.stripe, gap: 3.5,
  },
  foal: {
    scale: 0.8,
    len: 20, dep: 10.5, ty: -24,
    sh: { x: 6.5, y: -23 }, hip: { x: -6.5, y: -23.5 },
    fU: 11, fL: 13, hU: 12, hL: 13.5, fW: [3.6, 2.5], hW: [4.6, 2.5],
    neck: { x: 7.5, y: -25.5, len: 12, w0: 10.5, w1: 7, mane: 4 },
    head: { len: 14, w: 9.2, muzzle: 5.4 }, ear: 6.6,
    tail: { x: -10.5, y: -27, len: 8 },
    coat: PAL.foalCoat, stripe: PAL.foalStripe, gap: 2.8, fluffy: true,
  },
};

// ---------- sprites ----------
// Each sprite: { img, ox, oy } where (ox, oy) is the part's origin inside the
// image, in world units.
const SPR = {};
function sprite(w, h, ox, oy, draw) {
  const k = canvas(w * R, h * R), c = k.getContext('2d');
  c.scale(R, R); c.translate(ox, oy); c.lineJoin = 'round'; c.lineCap = 'round';
  draw(c);
  return { img: k, ox, oy, w, h };
}
function dim(c, x, y, w, h) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(58,40,70,0.30)'; c.fillRect(x, y, w, h); c.globalCompositeOperation = 'source-over'; }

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

// a leg segment hanging from (0,0) down to (0,len)
function makeLeg(P, len, w0, w1, lower, far) {
  return sprite(w0 + 4, len + 6, w0 / 2 + 2, 2.5, (c) => {
    const path = () => {
      c.beginPath();
      c.moveTo(-w0 / 2, 0);
      c.quadraticCurveTo(-w0 / 2 - 0.3, len * 0.5, -w1 / 2, len);
      c.lineTo(w1 / 2, len);
      c.quadraticCurveTo(w0 / 2 + 0.3, len * 0.5, w0 / 2, 0);
      c.arc(0, 0, w0 / 2, 0, Math.PI, true);
      c.closePath();
    };
    path(); c.fillStyle = P.coat; c.fill();
    c.save(); path(); c.clip();
    c.fillStyle = P.stripe;
    const g = P.gap * 0.62;
    for (let y = lower ? 0.6 : 1.4; y < len - (lower ? 2.6 : 0); y += g) {
      const w = lerp(w0, w1, y / len);
      c.beginPath(); c.moveTo(-w, y - 0.3); c.quadraticCurveTo(0, y + 0.5, w, y - 0.3); c.lineTo(w, y + g * 0.45); c.quadraticCurveTo(0, y + g * 0.45 + 0.6, -w, y + g * 0.45); c.closePath(); c.fill();
    }
    if (far) dim(c, -w0, -3, w0 * 2, len + 6);
    c.restore();
    path(); c.lineWidth = 1.3; c.strokeStyle = OUT; c.stroke();
    if (lower) { // hoof
      c.beginPath(); c.moveTo(-w1 / 2 - 0.4, len - 1.8); c.lineTo(w1 / 2 + 0.5, len - 1.8); c.lineTo(w1 / 2 + 1, len + 0.6); c.lineTo(-w1 / 2 - 0.4, len + 0.6); c.closePath();
      c.fillStyle = far ? '#24172a' : '#3a2a33'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke();
    }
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
  const L = P.ear;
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
  const s = {
    torso: makeTorso(P), neck: makeNeck(P), head: makeHead(P), ear: makeEar(P), earFar: makeEar(P, true),
    fU: makeLeg(P, P.fU, P.fW[0], P.fW[1] + 0.6, false), fL: makeLeg(P, P.fL, P.fW[1] + 0.6, P.fW[1], true),
    hU: makeLeg(P, P.hU, P.hW[0], P.hW[1] + 0.9, false), hL: makeLeg(P, P.hL, P.hW[1] + 0.9, P.hW[1], true),
    fUf: makeLeg(P, P.fU, P.fW[0], P.fW[1] + 0.6, false, true), fLf: makeLeg(P, P.fL, P.fW[1] + 0.6, P.fW[1], true, true),
    hUf: makeLeg(P, P.hU, P.hW[0], P.hW[1] + 0.9, false, true), hLf: makeLeg(P, P.hL, P.hW[1] + 0.9, P.hW[1], true, true),
  };
  SPR[kind] = s;
  return s;
}
export function warmSprites() { sprites('adult'); sprites('foal'); }

function blit(c, sp, x, y, ang) {
  c.save(); c.translate(x, y); if (ang) c.rotate(ang);
  c.drawImage(sp.img, -sp.ox, -sp.oy, sp.w, sp.h);
  c.restore();
}

// ---------- the rig ----------
// two-bone IK: joint J, foot F, segment lengths a, b; bend +1 puts the middle
// joint forward (a fore knee), -1 backward (a hind hock)
function ik(jx, jy, fx, fy, a, b, bend) {
  let dx = fx - jx, dy = fy - jy, d = Math.hypot(dx, dy);
  const maxD = a + b - 0.05;
  if (d > maxD) { fx = jx + (dx / d) * maxD; fy = jy + (dy / d) * maxD; dx = fx - jx; dy = fy - jy; d = maxD; }
  d = Math.max(d, Math.abs(a - b) + 0.1);
  const base = Math.atan2(dy, dx), al = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  const th = bend > 0 ? base - al : base + al;
  const mx = jx + Math.cos(th) * a, my = jy + Math.sin(th) * a;
  return { mx, my, fx, fy, a1: th - Math.PI / 2, a2: Math.atan2(fy - my, fx - mx) - Math.PI / 2 };
}

// Gaits: phase offsets per leg [far hind, far fore, near hind, near fore].
// The walk is four-beat (hind, fore on the same side, then the other side),
// which keeps diagonal pairs on the ground; the gallop gathers the hinds,
// then the fores, with a moment of flight.
const WALK = { off: [0, 0.25, 0.5, 0.75], duty: 0.62, lift: 5.5 };
const GALLOP = { off: [0.06, 0.52, 0, 0.44], duty: 0.38, lift: 10 };

function footOffset(G, phase, i, stride) {
  const p = (phase + 1 - G.off[i]) % 1;
  if (p < G.duty) { const k = p / G.duty; return { x: lerp(stride * G.duty / 2, -stride * G.duty / 2, k), y: 0 }; }
  const k = (p - G.duty) / (1 - G.duty);
  return { x: lerp(-stride * G.duty / 2, stride * G.duty / 2, ease(k)), y: -Math.sin(k * Math.PI) * G.lift * (i % 2 ? 1 : 0.85) };
}

// The pose for an animal at time t (seconds).
export function poseFor(a, t, walkSpeed, runSpeed) {
  const P = BODY[a.foal ? 'foal' : 'adult'];
  const sp = a.speed || 0;
  const move = clamp(sp / (walkSpeed * 0.6), 0, 1);            // 0 standing .. 1 walking
  const gal = clamp((sp - walkSpeed * 1.4) / (runSpeed * 0.45 - walkSpeed * 1.4), 0, 1); // walk .. gallop
  const ph = a.gait || 0;
  const pose = { bodyY: 0, pitch: 0, legs: [], neck: -0.95, head: 1.05, earF: 0, earB: 0, tailLift: 0, tailWave: 0, blink: a.blink < 0, shake: 0, nibble: 0 };
  // stance
  const st = a.state;
  const graze = st === 'graze' ? 1 : 0, drink = st === 'drink' ? 1 : 0, groom = st === 'groom' ? 1 : 0;
  const alert = a.alert > 0 || st === 'alert' ? 1 : 0;
  let neck = -0.95, head = 1.08;
  if (alert) { neck = -1.22; head = 0.78; }
  if (graze) { const crop = Math.max(0, Math.sin(t * 2.4 + a.seed)) ** 6; neck = 0.98 - crop * 0.12; head = 1.48 - crop * 0.25; pose.nibble = crop; }
  if (drink) { neck = 1.08 + Math.sin(t * 3.2) * 0.02; head = 1.42; }
  if (groom) { neck = -0.25 + Math.sin(t * 5) * 0.06; head = 1.2 + Math.sin(t * 5 + 1) * 0.1; }
  // moving lifts the head; the walk nods it twice a stride, the gallop pumps the neck
  const nod = Math.sin(ph * Math.PI * 4) * 0.07 * move * (1 - gal);
  const pump = Math.sin(ph * Math.PI * 2 + 1.2) * 0.16 * gal;
  neck = lerp(neck, -0.85 + nod - (alert ? 0.2 : 0), move * (graze ? 0.35 : 1)) + pump;
  head = lerp(head, 1.05 - gal * 0.3, move * (graze ? 0.35 : 1)) - pump * 0.5;
  // body bob and pitch
  pose.bodyY = -Math.abs(Math.sin(ph * Math.PI * 2)) * 1.0 * move * (1 - gal) - (Math.sin(ph * Math.PI * 2 - 0.6) * 0.5 + 0.5) * 3.5 * gal;
  pose.pitch = Math.sin(ph * Math.PI * 2 - 0.3) * 0.09 * gal + (graze || drink ? 0.05 : 0) + (st === 'alert' && sp < 1 ? -0.02 : 0);
  // legs: feet relative to their joints
  const stride = lerp(26, 62, gal) * (a.foal ? 0.72 : 1);
  const legDef = [
    { j: P.hip, a: P.hU, b: P.hL, bend: -1, rest: -1.5 },
    { j: P.sh, a: P.fU, b: P.fL, bend: 1, rest: 1.2 },
    { j: P.hip, a: P.hU, b: P.hL, bend: -1, rest: 0.6 },
    { j: P.sh, a: P.fU, b: P.fL, bend: 1, rest: -0.4 },
  ];
  for (let i = 0; i < 4; i++) {
    const L = legDef[i];
    const w = footOffset(WALK, ph, i, stride), g = footOffset(GALLOP, ph, i, stride);
    let fx = lerp(w.x, g.x, gal) * move, fy = lerp(w.y, g.y, gal) * move;
    let rest = L.rest;
    if (graze || drink) rest += i % 2 ? (i === 1 ? 2.5 : -2.2) : 0;          // fores staggered to reach down
    if (drink && i % 2) rest += i === 1 ? 1.5 : 1.5;
    fx += rest * (1 - move);
    pose.legs.push({ L, fx, fy });
  }
  // idles
  const act = a.act, k = act ? clamp(a.actT / ACT_LEN[act], 0, 1) : 0, env = act ? Math.sin(k * Math.PI) : 0;
  if (act === 'toss') { neck -= env * 0.38; head -= Math.sin(k * Math.PI * 3) * 0.32 * env; }
  if (act === 'look') { neck -= env * 0.25; head -= env * 0.25; pose.earF = -env * 0.5; }
  if (act === 'flick') pose.tailWave = Math.sin(k * Math.PI * 4) * env;
  if (act === 'twitch') pose.earB = Math.sin(k * Math.PI * 6) * 0.6;
  if (act === 'shake') pose.shake = Math.sin(k * Math.PI * 10) * env;
  if (act === 'shift' && move < 0.5) { const leg = pose.legs[2]; leg.fx += 2.4 * env; leg.fy -= 2.2 * env; pose.pitch -= 0.025 * env; pose.bodyY += 0.6 * env; }
  // ears: back when bolting or uneasy, forward when alert
  const uneasy = st === 'run' ? 1 : 0;
  pose.earF += alert && !uneasy ? -0.45 : 0; pose.earF += uneasy * 0.7;
  pose.tailLift = gal * 0.9 + uneasy * 0.3;
  pose.neck = neck; pose.head = head;
  return pose;
}

// the tail and ear springs, kept on the animal
function springs(a, pose, dt) {
  const s = a.rig || (a.rig = { tail: 0, tv: 0, ear: 0, ev: 0, lastY: 0 });
  const target = pose.tailLift * 0.9 + pose.tailWave * 0.7 + Math.sin(V_T * 1.3 + a.seed) * 0.05;
  s.tv += ((target - s.tail) * 60 - s.tv * 7) * dt; s.tail += s.tv * dt;
  const bob = pose.bodyY - s.lastY; s.lastY = pose.bodyY;
  s.ev += ((pose.earF - s.ear) * 90 - s.ev * 9 - bob * 6) * dt; s.ear += s.ev * dt;
  return s;
}
let V_T = 0;

// ---------- drawing ----------
// Draws the animal at its world position. `c` is already in world space.
export function drawZebra(c, a, t, dt, walkSpeed, runSpeed) {
  V_T = t;
  const kind = a.foal ? 'foal' : 'adult', P = BODY[kind], S = sprites(kind);
  const pose = poseFor(a, t, walkSpeed, runSpeed);
  const sp = springs(a, pose, Math.min(dt, 0.05));
  const sc = P.scale;
  c.save();
  c.translate(a.x, a.y);
  // shadow (the sun sits up and to the left for now)
  c.fillStyle = 'rgba(42,15,44,0.22)';
  c.beginPath(); c.ellipse(1.5 * sc, 1, (P.len * 0.62 + (a.speed > 40 ? 3 : 0)) * sc, 3.6 * sc, 0, 0, Math.PI * 2); c.fill();
  c.scale(sc * a.face, sc);
  const shake = pose.shake;
  // body frame
  const by = pose.bodyY, pitch = pose.pitch + shake * 0.03;
  const bodyPt = (x, y) => ({ x: x * Math.cos(pitch) - (y - P.ty) * Math.sin(pitch), y: P.ty + by + x * Math.sin(pitch) + (y - P.ty) * Math.cos(pitch) });
  const legSpr = (i) => (i % 2 ? (i < 2 ? [S.fUf, S.fLf] : [S.fU, S.fL]) : (i < 2 ? [S.hUf, S.hLf] : [S.hU, S.hL]));
  const drawLeg = (i, dx) => {
    const { L, fx, fy } = pose.legs[i];
    const j = bodyPt(L.j.x + dx, L.j.y);
    const s = ik(j.x, j.y, L.j.x + dx + fx, fy, L.a, L.b, L.bend);
    const [up, lo] = legSpr(i);
    blit(c, lo, s.mx, s.my, s.a2);
    blit(c, up, j.x, j.y, s.a1);
  };
  // far legs sit a touch behind and above
  drawLeg(0, 1.2); drawLeg(1, 1.2);
  // near legs
  drawLeg(2, 0); drawLeg(3, 0);
  // neck, then torso over its base, then head and ears
  const nb = bodyPt(P.neck.x, P.neck.y);
  const neckA = pose.neck + pitch;
  blit(c, S.neck, nb.x, nb.y, neckA);
  c.save(); c.translate(0, P.ty + by); c.rotate(pitch); c.drawImage(S.torso.img, -S.torso.ox, -S.torso.oy, S.torso.w, S.torso.h); c.restore();
  // tail
  {
    const b = bodyPt(P.tail.x, P.tail.y), n = 6, segL = P.tail.len / n;
    let ang = Math.PI * 0.6 + sp.tail * 0.9 + shake * 0.2, x = b.x, y = b.y;
    const pts = [[x, y]];
    for (let i = 0; i < n; i++) { ang -= 0.03 - sp.tail * 0.08 * Math.sin(t * 3 + i); x += Math.cos(ang) * segL; y += Math.sin(ang) * segL; pts.push([x, y]); }
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts) c.lineTo(p[0], p[1]);
    c.lineWidth = (a.foal ? 2.4 : 2.8); c.strokeStyle = OUT; c.stroke();
    c.lineWidth = (a.foal ? 1.1 : 1.4); c.strokeStyle = P.coat;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < 4; i++) c.lineTo(pts[i][0], pts[i][1]); c.stroke();
    const e = pts[n], q = pts[n - 2];
    c.save(); c.translate(e[0], e[1]); c.rotate(Math.atan2(e[1] - q[1], e[0] - q[0]));
    c.beginPath(); c.ellipse(-1.2, 0, a.foal ? 2.6 : 3.8, a.foal ? 1.4 : 1.7, 0, 0, Math.PI * 2);
    c.fillStyle = P.fluffy ? '#4a3a36' : '#231425'; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke();
    c.restore();
  }
  const hx = nb.x + Math.cos(neckA) * P.neck.len, hy = nb.y + Math.sin(neckA) * P.neck.len;
  const headA = pose.head + shake * 0.15;
  // the far ear peeks out behind the head
  const earBase = (dx, dy) => ({ x: hx + Math.cos(headA) * dx - Math.sin(headA) * dy, y: hy + Math.sin(headA) * dx + Math.cos(headA) * dy });
  const earA = headA + Math.PI + 0.75 + sp.ear * 0.8;
  { const e = earBase(1.8, -2.2); blit(c, S.earFar, e.x, e.y, earA - 0.22 + pose.earB * 0.4); }
  blit(c, S.head, hx, hy, headA);
  // eye
  {
    const H = P.head, e = earBase(H.len * 0.3, -H.w * 0.13);
    c.save(); c.translate(e.x, e.y); c.rotate(headA);
    if (pose.blink) { c.lineWidth = 0.9; c.strokeStyle = '#1a0d1c'; c.beginPath(); c.moveTo(-1.3, 0); c.quadraticCurveTo(0, 0.7, 1.3, 0); c.stroke(); }
    else {
      c.fillStyle = '#1a0d1c'; c.beginPath(); c.ellipse(0, 0, a.foal ? 1.55 : 1.3, a.foal ? 1.35 : 1.05, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(-0.45, -0.4, a.foal ? 0.5 : 0.38, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
  { const e = earBase(0.6, -2.6); blit(c, S.ear, e.x, e.y, earA + pose.earB); }
  c.restore();
}

// A still portrait for cards: the animal standing, centred in a w x h box.
export function drawPortrait(c, a, w, h, t = 0) {
  const fake = { ...a, x: 0, y: 0, speed: 0, state: 'idle', act: null, alert: 0, blink: 1, face: 1, rig: null };
  const P = BODY[a.foal ? 'foal' : 'adult'];
  const k = Math.min(w / 62, h / 56) / P.scale * (a.foal ? 1.15 : 1);
  c.save(); c.translate(w / 2 - 4 * k, h * 0.86); c.scale(k, k);
  drawZebra(c, fake, t, 0, 21, 92);
  c.restore();
}

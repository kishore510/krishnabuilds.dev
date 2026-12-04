// The quadruped pose rig every species shares (built on Drumfront's
// approach): body parts pre-rendered once into sprites and drawn rotated on
// a skeleton; a base pose from the gait (blended by speed, feet placed by
// two-bone IK so they stay planted) or the stance; one-shot idles on top;
// springs on loose parts (tails, ears, trunks).
//
// Side-on, facing right (+x), ground at y = 0, in world units before the
// animal's scale. Each species module (zebra.js, elephant.js, ...) gives an
// ART object: BODY proportions per age, sprites(kind), stance angles, gaits
// and optional hooks (pose tweaks, extra drawing after the head).
import { OUT, V, clamp, lerp, ease, canvas } from './gfx.js';
import { ACT_LEN } from './animals.js';
import { NEEDS } from './data.js';

export const R = 6; // sprite pixels per world unit

// ---------- sprites ----------
export function sprite(w, h, ox, oy, draw) {
  const k = canvas(w * R, h * R), c = k.getContext('2d');
  c.scale(R, R); c.translate(ox, oy); c.lineJoin = 'round'; c.lineCap = 'round';
  draw(c);
  return { img: k, ox, oy, w, h };
}
// darken what is already drawn (the far side of the body)
export function dim(c, x, y, w, h, a = 0.3) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(58,40,70,${a})`; c.fillRect(x, y, w, h); c.globalCompositeOperation = 'source-over'; }
export function blit(c, sp, x, y, ang, sx = 1, sy = 1) {
  c.save(); c.translate(x, y); if (ang) c.rotate(ang); if (sx !== 1 || sy !== 1) c.scale(sx, sy);
  c.drawImage(sp.img, -sp.ox, -sp.oy, sp.w, sp.h);
  c.restore();
}
// clip to a path, run fn, then stroke the path: the pattern-and-outline idiom
export function painted(c, path, fill, fn, lw = 1.4) {
  path(); c.fillStyle = fill; c.fill();
  if (fn) { c.save(); path(); c.clip(); fn(); c.restore(); }
  path(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke();
}

// A leg segment hanging from (0,0) down to (0,len). opts: coat, far,
// pattern(c, len, w0, w1), foot: 'hoof' | 'pad' | 'cloven', hoof colour,
// wrinkles, lw.
export function makeLeg(len, w0, w1, lower, opts) {
  const pad = opts.foot === 'pad' ? 2.5 : 0;
  return sprite(w0 + 4 + pad * 2, len + 6, w0 / 2 + 2 + pad, 2.5 + Math.max(0, w0 / 2 - 2.5), (c) => {
    const footW = opts.foot === 'pad' && lower ? w1 * 1.18 : w1;
    const path = () => {
      c.beginPath();
      c.moveTo(-w0 / 2, 0);
      c.quadraticCurveTo(-w0 / 2 - (opts.bulge ?? 0.3), len * 0.5, -footW / 2, len);
      c.lineTo(footW / 2, len);
      c.quadraticCurveTo(w0 / 2 + (opts.bulge ?? 0.3), len * 0.5, w0 / 2, 0);
      c.arc(0, 0, w0 / 2, 0, Math.PI, true);
      c.closePath();
    };
    painted(c, path, opts.coat, () => {
      if (opts.pattern) opts.pattern(c, len, w0, w1, lower);
      if (opts.wrinkles) {
        c.strokeStyle = 'rgba(42,15,44,0.28)'; c.lineWidth = 0.55;
        for (let y = lower ? len * 0.25 : len * 0.55; y < len - 2; y += 2.6) { const w = lerp(w0, w1, y / len) / 2; c.beginPath(); c.moveTo(-w * 0.8, y); c.quadraticCurveTo(0, y + 0.8, w * 0.8, y - 0.2); c.stroke(); }
      }
      if (opts.far) dim(c, -w0, -3, w0 * 2, len + 6);
    }, opts.lw || 1.3);
    if (lower && opts.foot === 'hoof') {
      c.beginPath(); c.moveTo(-w1 / 2 - 0.4, len - 1.8); c.lineTo(w1 / 2 + 0.5, len - 1.8); c.lineTo(w1 / 2 + 1, len + 0.6); c.lineTo(-w1 / 2 - 0.4, len + 0.6); c.closePath();
      c.fillStyle = opts.far ? '#24172a' : (opts.hoof || '#3a2a33'); c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke();
    } else if (lower && opts.foot === 'cloven') {
      c.beginPath(); c.moveTo(-w1 / 2 - 0.2, len - 1.6); c.lineTo(w1 / 2 + 0.6, len - 1.6); c.lineTo(w1 / 2 + 1.2, len + 0.5); c.lineTo(0.3, len + 0.5); c.lineTo(0.1, len - 0.4); c.lineTo(-0.1, len + 0.5); c.lineTo(-w1 / 2 - 0.3, len + 0.5); c.closePath();
      c.fillStyle = opts.far ? '#24172a' : (opts.hoof || '#3a2a33'); c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke();
    } else if (lower && opts.foot === 'pad') {
      // round pad foot with toenails
      c.fillStyle = opts.hoof || '#e9dcc4';
      for (const x of [-footW * 0.28, footW * 0.08, footW * 0.38]) { c.beginPath(); c.ellipse(x, len - 0.6, footW * 0.13, 1, 0, Math.PI, 0); c.fill(); c.lineWidth = 0.6; c.strokeStyle = OUT; c.stroke(); }
    }
  });
}

// ---------- the skeleton ----------
// two-bone IK: joint J, foot F, segment lengths a, b; bend +1 puts the
// middle joint forward (a fore knee), -1 backward (a hind hock)
export function ik(jx, jy, fx, fy, a, b, bend) {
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
//  walk:   four-beat lateral sequence (hind, then fore on the same side),
//          keeping diagonal pairs on the ground: zebras, elephants, rhinos
//  pace:   both legs on one side together: the giraffe's walk
//  trot:   diagonal pairs together: warthogs, rhinos in a hurry
//  gallop: hinds gather, then fores, with a moment of flight
//  amble:  an elephant's fast walk (they never gallop)
export const GAITS = {
  walk: { off: [0, 0.25, 0.5, 0.75], duty: 0.62, lift: 5.5 },
  pace: { off: [0, 0.04, 0.5, 0.54], duty: 0.64, lift: 7 },
  trot: { off: [0, 0.5, 0.5, 0], duty: 0.42, lift: 6 },
  gallop: { off: [0.06, 0.52, 0, 0.44], duty: 0.38, lift: 10 },
  rotary: { off: [0, 0.56, 0.08, 0.46], duty: 0.42, lift: 12 },
  amble: { off: [0, 0.25, 0.5, 0.75], duty: 0.5, lift: 6 },
};
export function footOffset(G, phase, i, stride) {
  const p = (phase + 1 - G.off[i]) % 1;
  if (p < G.duty) { const k = p / G.duty; return { x: lerp(stride * G.duty / 2, -stride * G.duty / 2, k), y: 0 }; }
  const k = (p - G.duty) / (1 - G.duty);
  return { x: lerp(-stride * G.duty / 2, stride * G.duty / 2, ease(k)), y: -Math.sin(k * Math.PI) * G.lift * (i % 2 ? 1 : 0.85) };
}

// ---------- the pose ----------
// Angles are [neck, head] in radians, the neck measured from +x (negative is
// up), the head likewise. A stance missing from the species' table falls
// back to `stand`.
export function poseFor(a, A, P, t) {
  const sp = a.speed || 0, S = A.stance;
  const walkSp = A.walk, runSp = A.run;
  const move = clamp(sp / (walkSp * 0.6), 0, 1);
  const gal = clamp((sp - walkSp * 1.4) / (runSp * 0.45 - walkSp * 1.4), 0, 1);
  const ph = a.gait || 0;
  const st = a.state;
  const pose = { bodyY: 0, pitch: 0, legs: [], neck: 0, head: 0, earF: 0, earB: 0, flap: 0, tailLift: 0, tailWave: 0, blink: a.blink < 0, shake: 0, nibble: 0, lie: 0, kneel: 0, splay: 0, trunk: { curl: 0, lift: 0, swing: 0 }, droop: 0 };
  const sick = a.health < NEEDS.sick ? clamp((NEEDS.sick - a.health) / NEEDS.sick, 0, 1) : 0;
  const stress = clamp(a.stress || 0, 0, 1);
  const alert = a.alert > 0 || st === 'alert' ? 1 : 0;
  const pick = (k) => S[k] || S.stand;
  let [neck, head] = pick('stand');
  const lying = (st === 'rest' && a.lie) || st === 'wallow';
  if (alert) [neck, head] = pick('alert');
  if (st === 'graze' || st === 'dig') {
    const crop = Math.max(0, Math.sin(t * 2.4 + a.seed)) ** 6;
    [neck, head] = pick(st === 'dig' ? 'dig' : 'graze');
    neck -= crop * 0.12; head -= crop * 0.25; pose.nibble = crop;
    if (A.kneelToGraze) pose.kneel = 1;
  }
  if (st === 'kneel' && A.kneelToGraze) { [neck, head] = pick('kneel'); pose.kneel = 1; }
  if (st === 'drink') { [neck, head] = pick('drink'); neck += Math.sin(t * 3.2) * 0.02; pose.splay = A.splayToDrink ? 1 : 0; }
  if (st === 'browse') { [neck, head] = pick('browse'); const chew = Math.sin(t * 4 + a.seed) * 0.05; head += chew; pose.nibble = Math.max(0, Math.sin(t * 2 + a.seed)) ** 4; }
  if (st === 'feed') { [neck, head] = pick('feed'); pose.nibble = Math.max(0, Math.sin(t * 2.6 + a.seed)) ** 4; }
  if (st === 'nurse') [neck, head] = pick('nurse');
  if (st === 'groom') { [neck, head] = pick('groom'); neck += Math.sin(t * 5) * 0.06; head += Math.sin(t * 5 + 1) * 0.1; }
  if (st === 'rest') [neck, head] = pick(a.lie ? 'lie' : 'doze');
  if (st === 'wallow') [neck, head] = pick('lie');
  // moving lifts the head; the walk nods it twice a stride, the gallop pumps the neck
  const nod = Math.sin(ph * Math.PI * 4) * (A.nod ?? 0.07) * move * (1 - gal);
  const pump = Math.sin(ph * Math.PI * 2 + 1.2) * (A.pump ?? 0.16) * gal;
  const [mn, mh] = pick('move');
  const eatK = st === 'graze' || st === 'dig' ? 0.35 : 1;
  neck = lerp(neck, mn + nod - (alert ? 0.2 : 0), move * eatK) + pump;
  head = lerp(head, mh - gal * (A.runHead ?? 0.3), move * eatK) - pump * 0.5;
  // posture: stressed animals carry their heads high, sick ones droop
  if (!lying) { neck -= stress * 0.08 * (1 - move); neck += sick * 0.25 * (st === 'graze' ? 0 : 1); head += sick * 0.12; }
  pose.droop = sick;
  // body bob and pitch
  pose.bodyY = -Math.abs(Math.sin(ph * Math.PI * 2)) * (A.bob ?? 1) * move * (1 - gal) - (Math.sin(ph * Math.PI * 2 - 0.6) * 0.5 + 0.5) * (A.bound ?? 3.5) * gal;
  pose.pitch = Math.sin(ph * Math.PI * 2 - 0.3) * 0.09 * gal + (st === 'graze' || st === 'drink' ? (A.eatPitch ?? 0.05) : 0) + (alert && sp < 1 ? -0.02 : 0);
  // legs: feet relative to their joints
  const stride = lerp(A.stride, A.runStride, gal) * (a.calf ? 0.72 : 1);
  const legDef = [
    { j: P.hip, a: P.hU, b: P.hL, bend: -1, rest: P.rest[0] },
    { j: P.sh, a: P.fU, b: P.fL, bend: 1, rest: P.rest[1] },
    { j: P.hip, a: P.hU, b: P.hL, bend: -1, rest: P.rest[2] },
    { j: P.sh, a: P.fU, b: P.fL, bend: 1, rest: P.rest[3] },
  ];
  const GW = GAITS[A.gaits[0]], GR = GAITS[A.gaits[1]];
  for (let i = 0; i < 4; i++) {
    const L = legDef[i];
    const w = footOffset(GW, ph, i, stride), g = footOffset(GR, ph, i, stride);
    let fx = lerp(w.x, g.x, gal) * move, fy = lerp(w.y, g.y, gal) * move;
    let rest = L.rest;
    if (st === 'graze' || st === 'drink' || st === 'browse') rest += i % 2 ? (i === 1 ? 2.5 : -2.2) * (A.reachStagger ?? 1) : 0; // fores staggered to reach
    fx += rest * (1 - move);
    pose.legs.push({ L, fx, fy, fold: null });
  }
  // lying down: the body sinks and the legs fold under it
  if (lying) {
    pose.lie = 1;
    pose.bodyY = P.lieDrop + Math.sin(t * 0.9 + a.seed) * 0.25; // breathing
    pose.pitch = 0.02;
    for (let i = 0; i < 4; i++) {
      const leg = pose.legs[i], fore = i % 2 === 1;
      leg.fold = { x: leg.L.j.x + (fore ? (P.foldFore ?? -3) : (P.foldHind ?? 9)) + (i < 2 ? 2 : 0), y: -1.2 };
      // long legs tuck the other way, knees folded in under the belly
      if (P.tuck) leg.fold.bend = -leg.L.bend;
    }
    pose.blink = pose.blink || (a.health < NEEDS.veryIll && Math.sin(t * 0.7 + a.seed) > -0.3);
  }
  // warthogs graze on their knees: the fores fold back and the chest drops
  if (pose.kneel && !lying && move < 0.5) {
    for (const i of [1, 3]) { const leg = pose.legs[i]; leg.fold = { x: leg.L.j.x - P.fL * 0.85, y: -0.8 }; }
    pose.pitch += 0.22; pose.bodyY += 2.2;
  }
  // giraffes splay their front legs wide to reach the water
  if (pose.splay) {
    pose.legs[3].fx += 10; pose.legs[1].fx -= 7; pose.legs[2].fx -= 2;
    pose.pitch += 0.12; pose.bodyY += 7;
  }
  // idles
  const act = a.act, k = act ? clamp(a.actT / ACT_LEN[act], 0, 1) : 0, env = act ? Math.sin(k * Math.PI) : 0;
  if (act === 'toss') { neck -= env * 0.38; head -= Math.sin(k * Math.PI * 3) * 0.32 * env; }
  if (act === 'look') { neck -= env * 0.25; head -= env * 0.25; pose.earF = -env * 0.5; }
  if (act === 'flick') pose.tailWave = Math.sin(k * Math.PI * 4) * env;
  if (act === 'twitch') pose.earB = Math.sin(k * Math.PI * 6) * 0.6;
  if (act === 'shake') pose.shake = Math.sin(k * Math.PI * 10) * env;
  if (act === 'flap') pose.flap = Math.sin(k * Math.PI * 6) * env;
  if (act === 'sniff') { pose.trunk.lift = env * 0.9; pose.trunk.curl = Math.sin(k * Math.PI * 3) * 0.4 * env; }
  if (act === 'shift' && move < 0.5 && !lying) { const leg = pose.legs[2]; leg.fx += 2.4 * env; leg.fy -= 2.2 * env; pose.pitch -= 0.025 * env; pose.bodyY += 0.6 * env; }
  // ears: back when bolting or stressed, forward when alert, drooping when sick
  const uneasy = st === 'run' ? 1 : 0;
  pose.earF += alert && !uneasy ? -0.45 : 0; pose.earF += uneasy * 0.7 + stress * 0.55 + sick * 0.4;
  pose.tailLift = gal * 0.9 + uneasy * 0.3 - sick * 0.3 + (lying ? -0.3 : 0);
  pose.neck = neck; pose.head = head;
  if (A.pose) A.pose(a, pose, t, { move, gal, k, env, act, lying });
  return pose;
}

// the tail and ear springs, kept on the animal
function springs(a, pose, dt, t) {
  const s = a.rig || (a.rig = { tail: 0, tv: 0, ear: 0, ev: 0, lastY: 0, tr: 0, trv: 0 });
  const target = pose.tailLift * 0.9 + pose.tailWave * 0.7 + Math.sin(t * 1.3 + a.seed) * 0.05;
  s.tv += ((target - s.tail) * 60 - s.tv * 7) * dt; s.tail += s.tv * dt;
  const bob = pose.bodyY - s.lastY; s.lastY = pose.bodyY;
  s.ev += ((pose.earF - s.ear) * 90 - s.ev * 9 - bob * 6) * dt; s.ear += s.ev * dt;
  // the trunk swings behind the head's motion
  const tt = pose.trunk.swing;
  s.trv += ((tt - s.tr) * 40 - s.trv * 6 + bob * 8) * dt; s.tr += s.trv * dt;
  return s;
}

// ---------- drawing ----------
// Draws the animal at its world position; `c` is already in world space.
export function drawRig(c, a, A, t, dt) {
  const kind = a.calf ? 'calf' : 'adult', P = A.BODY[kind], S = A.sprites(kind);
  const pose = poseFor(a, A, P, t);
  const sp = springs(a, pose, Math.min(dt, 0.05), t);
  const sc = P.scale;
  const sun = V.sun || { x: 0.4, len: 6, alpha: 0.22 };
  c.save();
  c.translate(a.x, a.y);
  // shadow, falling away from the sun
  const sw = (P.len * 0.62 + (a.speed > 40 ? 3 : 0) + pose.lie * 4) * sc, sl = sun.len * 0.35;
  c.fillStyle = `rgba(42,15,44,${sun.alpha.toFixed(3)})`;
  c.beginPath(); c.ellipse(sun.x * sl * sc * 1.4, 1, sw + Math.abs(sun.x) * sl * 0.8, (P.shadowH ?? 3.6) * sc, 0, 0, Math.PI * 2); c.fill();
  if (A.ground) A.ground(c, a, pose, P, t);
  c.scale(sc * a.face, sc);
  const shake = pose.shake;
  const by = pose.bodyY, pitch = pose.pitch + shake * 0.03;
  const bodyPt = (x, y) => ({ x: x * Math.cos(pitch) - (y - P.ty) * Math.sin(pitch), y: P.ty + by + x * Math.sin(pitch) + (y - P.ty) * Math.cos(pitch) });
  const legSpr = (i) => (i % 2 ? (i < 2 ? [S.fUf, S.fLf] : [S.fU, S.fL]) : (i < 2 ? [S.hUf, S.hLf] : [S.hU, S.hL]));
  const drawLeg = (i, dx) => {
    const { L, fx, fy, fold } = pose.legs[i];
    const j = bodyPt(L.j.x + dx, L.j.y);
    const s = fold ? ik(j.x, j.y, fold.x + dx, fold.y, L.a, L.b, fold.bend ?? L.bend) : ik(j.x, j.y, L.j.x + dx + fx, fy, L.a, L.b, L.bend);
    const [up, lo] = legSpr(i);
    blit(c, lo, s.mx, s.my, s.a2);
    blit(c, up, j.x, j.y, s.a1);
  };
  drawLeg(0, 1.2); drawLeg(1, 1.2);
  drawLeg(2, 0); drawLeg(3, 0);
  const nb = bodyPt(P.neck.x, P.neck.y);
  const neckA = pose.neck + pitch;
  if (S.neck) blit(c, S.neck, nb.x, nb.y, neckA);
  c.save(); c.translate(0, P.ty + by); c.rotate(pitch); c.drawImage(S.torso.img, -S.torso.ox, -S.torso.oy, S.torso.w, S.torso.h); c.restore();
  if (A.afterTorso) A.afterTorso(c, a, pose, P, bodyPt, t);
  // tail: a chain of short segments, swinging on its spring
  {
    const T = P.tail, b = bodyPt(T.x, T.y), n = T.segs || 6, segL = T.len / n;
    let ang = (T.a0 ?? Math.PI * 0.6) + sp.tail * (T.lift ?? 0.9) + shake * 0.2, x = b.x, y = b.y;
    const pts = [[x, y]];
    for (let i = 0; i < n; i++) { ang -= (T.curve ?? 0.03) - sp.tail * 0.08 * Math.sin(t * 3 + i); x += Math.cos(ang) * segL; y = Math.min(y + Math.sin(ang) * segL, -0.6); pts.push([x, y]); }
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts) c.lineTo(p[0], p[1]);
    c.lineWidth = T.w + 1.4; c.strokeStyle = OUT; c.stroke();
    c.lineWidth = T.w; c.strokeStyle = T.col;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= n - (T.tuft ? 2 : 0); i++) c.lineTo(pts[i][0], pts[i][1]); c.stroke();
    if (T.tuft) {
      const e = pts[n], q = pts[n - 2];
      c.save(); c.translate(e[0], e[1]); c.rotate(Math.atan2(e[1] - q[1], e[0] - q[0]));
      c.beginPath(); c.ellipse(-T.tuft[0] * 0.3, 0, T.tuft[0], T.tuft[1], 0, 0, Math.PI * 2);
      c.fillStyle = T.tuftCol; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke();
      c.restore();
    }
  }
  const hx = nb.x + Math.cos(neckA) * P.neck.len, hy = nb.y + Math.sin(neckA) * P.neck.len;
  const headA = pose.head + shake * 0.15;
  const inHead = (dx, dy) => ({ x: hx + Math.cos(headA) * dx - Math.sin(headA) * dy, y: hy + Math.sin(headA) * dx + Math.cos(headA) * dy });
  const E = P.ear, earA = headA + E.a + sp.ear * (E.swing ?? 0.8);
  const H = { a, P, S, pose, sp, t, hx, hy, headA, inHead, earA, neckA, nb, bodyPt };
  if (S.earFar) { const e = inHead(E.far[0], E.far[1]); blit(c, S.earFar, e.x, e.y, earA - (E.farTilt ?? 0.22) + pose.earB * 0.4, E.flapX ? 1 - Math.abs(pose.flap) * 0.35 : 1); }
  if (A.beforeHead) A.beforeHead(c, H);
  blit(c, S.head, hx, hy, headA);
  // eye
  {
    const e = inHead(P.eye.x, P.eye.y), r = P.eye.r;
    c.save(); c.translate(e.x, e.y); c.rotate(headA);
    const shut = pose.blink || (pose.lie && a.state === 'rest' && Math.sin(t * 0.3 + a.seed) > 0.2);
    if (shut) { c.lineWidth = 0.9; c.strokeStyle = '#1a0d1c'; c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, r * 0.55, r, 0); c.stroke(); }
    else {
      c.fillStyle = '#1a0d1c'; c.beginPath(); c.ellipse(0, 0, r, r * 0.82, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(-r * 0.35, -r * 0.32, r * 0.32, 0, Math.PI * 2); c.fill();
      if (pose.droop > 0.3) { c.fillStyle = A.lid || '#8a7a70'; c.beginPath(); c.ellipse(0, -r * 0.3, r * 1.1, r * 0.6, 0, Math.PI, 0); c.fill(); }
    }
    c.restore();
  }
  if (A.afterHead) A.afterHead(c, H);
  if (S.ear && !E.side) { const e = inHead(E.near[0], E.near[1]); blit(c, S.ear, e.x, e.y, earA + pose.earB); }
  c.restore();
}

// A still portrait for cards: the animal standing, centred in a w x h box.
export function drawPortraitRig(c, a, A, w, h, t = 0) {
  const fake = { ...a, x: 0, y: 0, speed: 0, state: 'idle', act: null, alert: 0, blink: 1, face: 1, rig: null, health: 1, stress: 0, lie: false };
  const P = A.BODY[a.calf ? 'calf' : 'adult'], box = A.portrait || { w: 62, h: 56, dx: 4 };
  // `fit`: the share of the height the animal may use above its feet (the giraffe's head stays in frame)
  const k = Math.min(w / box.w, (h * (box.fit ?? 1)) / box.h) / P.scale * (a.calf ? (box.calf ?? 1.15) : 1);
  const sun = V.sun; V.sun = { x: 0.3, len: 4, alpha: 0.18 };
  c.save(); c.translate(w / 2 - box.dx * k, h * 0.88); c.scale(k, k);
  drawRig(c, fake, A, t, 0);
  c.restore();
  V.sun = sun;
}

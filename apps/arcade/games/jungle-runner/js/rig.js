// The runner: a small pose rig for a scarf-wearing monkey. A base pose loops
// (idle, run, rise, fall, slide, swing, cheer, slump) and one-shot actions
// (flip, land squash, hurt, grab) blend over it. Tail and scarf hang on springs,
// the eyes blink, and the face changes with what is happening.
import { V, OUT, ell, limb, line, mix } from './gfx.js';

export function makeRig() {
  return { t: 0, phase: 0, blink: 0, nextBlink: 1.5, tail: 0.4, tailV: 0, scarf: 0, scarfV: 0, act: null, actT: 0, squash: 0, squashV: 0, look: 0 };
}
const ACT_LEN = { flip: 0.36, land: 0.22, hurt: 0.45, grab: 0.25, cheer: 0.8 };
export function rigAct(r, act, amount) {
  r.act = act; r.actT = 0;
  if (act === 'land') r.squashV -= 7 * (amount || 1);
  if (act === 'jump') { r.squashV += 6; r.act = null; }
}

// st: { mode, vy, speed, dist } — dist drives the run cycle so feet don't skate
export function rigUpdate(r, dt, st) {
  r.t += dt;
  if (st.mode === 'run') r.phase = (st.dist / 86) % 1; else if (st.mode === 'idle' || st.mode === 'cheer') r.phase = (r.phase + dt * 0.8) % 1;
  r.nextBlink -= dt; if (r.nextBlink <= 0) { r.blink = 0.13; r.nextBlink = 1.5 + Math.random() * 2.5; }
  r.blink = Math.max(0, r.blink - dt);
  if (r.act) { r.actT += dt; if (r.actT > (ACT_LEN[r.act] || 0.3)) r.act = null; }
  // squash spring
  r.squashV += (-r.squash * 220 - r.squashV * 14) * dt; r.squash += r.squashV * dt;
  // tail and scarf lag behind the body and stream back with speed
  const sp = (st.speed || 0) / 600;
  const tailTarget = st.mode === 'slide' ? 0.1 : st.mode === 'swing' ? 0.9 : 0.55 + sp * 0.5 - (st.vy || 0) / 2000;
  r.tailV += ((tailTarget - r.tail) * 90 - r.tailV * 9) * dt; r.tail += r.tailV * dt;
  const scarfTarget = 0.25 + sp * 1.1 - (st.vy || 0) / 2500 + Math.sin(r.t * 18) * 0.06 * (0.3 + sp);
  r.scarfV += ((scarfTarget - r.scarf) * 120 - r.scarfV * 10) * dt; r.scarf += r.scarfV * dt;
}

// x, y = feet. `outfit` from data.js OUTFITS. `alpha` for invulnerability blink.
export function drawRunner(r, x, y, st, outfit, alpha) {
  const c = V.ctx, m = st.mode, p = r.phase * Math.PI * 2;
  const fur = outfit.fur, dark = mix(fur, '#2a0f2c', 0.35), belly = outfit.belly;
  c.save(); c.globalAlpha = alpha == null ? 1 : alpha;
  // ground shadow
  if (m !== 'swing' && m !== 'fallgap') { const h = Math.max(0, (st.ground || 360) - y), k = Math.max(0.3, 1 - h / 220); ell(x, (st.ground || 360) + 2, 20 * k, 5 * k, 'rgba(20,0,30,0.28)'); }
  c.translate(x, y);
  // pose
  let lift = 0, tilt = 0, armF = 0.3, armB = -0.3, elbF = 0.4, elbB = 0.4, legF = 0, legB = 0, kneeF = 0.2, kneeB = 0.2, face = 'happy', mouth = 'smile', headTilt = 0;
  if (m === 'idle') { lift = Math.sin(p) * 1.2; armF = 0.15 + Math.sin(p) * 0.05; armB = -0.1; legF = 0.08; legB = -0.08; }
  else if (m === 'run') {
    const s = Math.sin(p), cc = Math.cos(p);
    lift = Math.abs(cc) * 4 - 2; tilt = 0.12 + (st.speed || 0) / 6000;
    legF = s * 0.95; legB = -s * 0.95; kneeF = 0.25 + Math.max(0, -s) * 1.3; kneeB = 0.25 + Math.max(0, s) * 1.3;
    armF = -s * 0.9; armB = s * 0.9; elbF = 0.9; elbB = 0.9; mouth = (st.flow || 0) >= 2 ? 'grin' : 'smile';
  } else if (m === 'up') { tilt = 0.05; legF = 0.7; legB = 0.2; kneeF = 1.6; kneeB = 1.2; armF = 2.4; armB = 2.0; elbF = 0.3; elbB = 0.3; mouth = 'open'; face = 'wide'; }
  else if (m === 'down') { tilt = -0.05; legF = 0.35; legB = -0.25; kneeF = 0.4; kneeB = 0.5; armF = 1.5; armB = 1.2; elbF = 0.2; elbB = 0.2; mouth = 'o'; }
  else if (m === 'slide') { lift = -18; tilt = -1.15; legF = 1.35; legB = 1.1; kneeF = 0.3; kneeB = 0.5; armF = -0.6; armB = -1.1; elbF = 0.3; elbB = 0.3; mouth = 'grin'; face = 'squint'; headTilt = 1.0; }
  else if (m === 'swing') { armF = Math.PI - 0.15; armB = Math.PI + 0.05; elbF = 0; elbB = 0.1; legF = 0.5 + Math.sin(r.t * 6) * 0.2; legB = 0.2; kneeF = 0.6; kneeB = 0.9; mouth = 'open'; face = 'wide'; }
  else if (m === 'cheer') { lift = Math.abs(Math.sin(p * 2)) * -8; armF = 2.8 + Math.sin(p * 4) * 0.2; armB = 2.6 - Math.sin(p * 4) * 0.2; elbF = 0.2; elbB = 0.2; legF = 0.2; legB = -0.2; mouth = 'grin'; face = 'squint'; }
  else if (m === 'slump') { lift = 4; tilt = 0.25; armF = 0.05; armB = -0.05; legF = 0.5; legB = 0.4; kneeF = 1.4; kneeB = 1.5; mouth = 'sad'; face = 'sad'; headTilt = 0.3; }
  else if (m === 'fallgap') { armF = 2.6 + Math.sin(r.t * 30) * 0.5; armB = 2.2 - Math.sin(r.t * 30) * 0.5; legF = 0.5 + Math.sin(r.t * 25) * 0.4; legB = -0.3; mouth = 'o'; face = 'wide'; }
  // one-shot actions on top
  const a = r.act, k = a ? r.actT / (ACT_LEN[a] || 0.3) : 0;
  let flip = 0;
  if (a === 'flip') { flip = -k * Math.PI * 2; armF = 2; armB = 2; kneeF = 1.8; kneeB = 1.8; legF = 1; legB = 0.8; }
  if (a === 'hurt') { tilt -= 0.5 * (1 - k); armF = 2.2; armB = 1.8; face = 'hurt'; mouth = 'ouch'; }
  if (a === 'grab') { face = 'wide'; mouth = 'grin'; }
  const sq = Math.max(-0.35, Math.min(0.35, r.squash * 0.06));
  const sx = 1 - sq * 0.8, sy = 1 + sq;
  if (m === 'swing' && st.th != null) { c.translate(0, -56); c.rotate(-st.th); c.translate(0, 56); }
  c.translate(0, lift);
  c.rotate(tilt);
  if (flip) { c.translate(0, -30); c.rotate(flip); c.translate(0, 30); }
  c.scale(sx, sy);
  const HIP = [0, -21], SH = [3, -40], HEAD = [5, -54];
  // back limbs
  leg(HIP, legB, kneeB, dark);
  arm(SH[0] - 4, SH[1], armB, elbB, dark, m === 'swing');
  // tail: a curl that lags on its spring
  const tb = [-10, -24], ta = r.tail;
  c.beginPath(); c.moveTo(tb[0], tb[1]);
  const t1 = [tb[0] - 18 * Math.cos(ta * 0.6), tb[1] - 4 - 10 * Math.sin(ta)], t2 = [tb[0] - 26 * Math.cos(ta), tb[1] - 24 * Math.sin(ta) - 6];
  c.bezierCurveTo(t1[0], t1[1], t2[0], t2[1] + 10, t2[0] + 4, t2[1]);
  c.lineCap = 'round'; c.lineWidth = 8; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 4.5; c.strokeStyle = fur; c.stroke();
  ell(t2[0] + 7, t2[1] + 2, 4.2, 4.2, fur, 2.2);
  // body
  ell(0, -31, 14, 15, fur, 3);
  ell(3, -28, 8.5, 10, belly);
  // front leg
  leg(HIP, legF, kneeF, fur);
  // scarf tails streaming back
  const sc = r.scarf;
  c.fillStyle = outfit.scarf; c.strokeStyle = OUT; c.lineWidth = 2.5; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-3, -44);
  c.quadraticCurveTo(-14 - sc * 8, -46 + sc * 6, -26 - sc * 14, -40 - sc * 10 + Math.sin(r.t * 17) * 3);
  c.lineTo(-24 - sc * 12, -33 - sc * 8 + Math.sin(r.t * 17 + 1) * 3);
  c.quadraticCurveTo(-12 - sc * 6, -38 + sc * 4, -2, -39); c.closePath(); c.fill(); c.stroke();
  // head
  c.save(); c.translate(HEAD[0], HEAD[1]); c.rotate(headTilt * 0.3 + (m === 'run' ? -0.08 : 0));
  ell(-11, -2, 6, 6.5, fur, 2.6); ell(-11, -2, 3, 3.5, belly);           // ear
  ell(0, 0, 14, 13, fur, 3);
  ell(4, 3, 9.5, 8, belly);                                            // face patch
  ell(-1, -4, 5.5, 5, belly); ell(7, -4, 5.5, 5, belly);
  eyes(r, face);
  mouthShape(mouth);
  ell(12, 2, 1.6, 1.2, OUT);                                           // nose
  hat(outfit.hat, fur);
  c.restore();
  // scarf knot over the neck
  ell(1, -42, 8, 4.5, outfit.scarf, 2.4);
  // front arm
  arm(SH[0] + 3, SH[1] + 1, armF, elbF, fur, m === 'swing');
  c.restore();
}

function leg(hip, ang, knee, col) {
  const kx = hip[0] + Math.sin(ang) * 10, ky = hip[1] + Math.cos(ang) * 10;
  const fa = ang - knee, fx = kx + Math.sin(fa) * 10, fy = ky + Math.cos(fa) * 10;
  limb(hip[0], hip[1], kx, ky, 6.5, col); limb(kx, ky, fx, fy, 5.5, col);
  ell(fx + 3, fy, 5.5, 3.2, col, 2.2);
}
function arm(x, y, ang, elb, col, grip) {
  const ex = x + Math.sin(ang) * 10, ey = y + Math.cos(ang) * 10;
  const fa = ang + elb, hx = ex + Math.sin(fa) * 10, hy = ey + Math.cos(fa) * 10;
  limb(x, y, ex, ey, 5.5, col); limb(ex, ey, hx, hy, 5, col);
  ell(hx, hy, grip ? 4.2 : 3.8, grip ? 4.2 : 3.6, col, 2.2);
}
function eyes(r, face) {
  const c = V.ctx;
  for (const ex of [-1, 7]) {
    if (r.blink > 0 || face === 'squint') { c.beginPath(); c.arc(ex, -3, 3, Math.PI * 1.1, Math.PI * 1.9); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke(); continue; }
    if (face === 'hurt') { line(ex - 2.5, -6, ex + 2.5, -1, 2, OUT); line(ex + 2.5, -6, ex - 2.5, -1, 2, OUT); continue; }
    const big = face === 'wide' ? 1.25 : 1;
    ell(ex, -4, 3.2 * big, 3.8 * big, '#ffffff', 1.6);
    ell(ex + 1.2, -3.6, 1.7 * big, 2.2 * big, OUT);
    ell(ex + 1.7, -4.6, 0.6, 0.6, '#ffffff');
    if (face === 'sad') line(ex - 3, -9 + (ex < 3 ? 1 : -1), ex + 3, -9 + (ex < 3 ? -1 : 1), 1.8, OUT);
  }
}
function mouthShape(mt) {
  const c = V.ctx;
  c.lineWidth = 2; c.strokeStyle = OUT; c.lineCap = 'round';
  if (mt === 'smile') { c.beginPath(); c.arc(6, 4, 4, 0.2, Math.PI - 0.4); c.stroke(); }
  else if (mt === 'grin') { c.beginPath(); c.moveTo(1, 4); c.quadraticCurveTo(6, 11, 11, 4); c.closePath(); c.fillStyle = '#7a1f3d'; c.fill(); c.stroke(); }
  else if (mt === 'open') { ell(6, 6, 3.2, 3.8, '#7a1f3d', 2); }
  else if (mt === 'o') { ell(6, 6, 2.4, 2.8, '#7a1f3d', 2); }
  else if (mt === 'ouch') { c.beginPath(); c.moveTo(2, 7); c.lineTo(5, 5); c.lineTo(8, 7); c.lineTo(11, 5); c.stroke(); }
  else if (mt === 'sad') { c.beginPath(); c.arc(6, 9, 4, Math.PI + 0.4, -0.4); c.stroke(); }
}
function hat(kind, fur) {
  const c = V.ctx;
  if (kind === 'leaf') {
    c.save(); c.translate(-1, -12); c.rotate(-0.3);
    ell(0, 0, 13, 6, '#4fbf5a', 2.4); line(-12, 0, 12, 0, 1.5, '#2d7a35'); line(0, -5, 0, -10, 2.5, OUT);
    c.restore();
  } else if (kind === 'flowers') {
    const C = ['#ff6b9a', '#ffd23f', '#c77dff', '#ff9f5a'];
    for (let i = 0; i < 4; i++) { const a = -2.6 + i * 0.6, fx = Math.cos(a) * 12, fy = Math.sin(a) * 11; for (let k = 0; k < 5; k++) ell(fx + Math.cos(k * 1.26) * 3, fy + Math.sin(k * 1.26) * 3, 2.4, 2.4, C[i]); ell(fx, fy, 1.6, 1.6, '#fff3b0'); }
  } else if (kind === 'goggles') {
    line(-13, -6, 13, -8, 3.5, '#6b3f1f');
    ell(-2, -8, 5, 4.2, '#4cc9f0', 2.2); ell(8, -9, 5, 4.2, '#4cc9f0', 2.2);
    ell(-3, -9.5, 1.5, 1, '#ffffff'); ell(7, -10.5, 1.5, 1, '#ffffff');
  } else if (kind === 'beanie') {
    c.beginPath(); c.arc(0, -4, 14, Math.PI * 1.02, Math.PI * 1.98); c.closePath(); c.fillStyle = '#3a86ff'; c.fill(); c.lineWidth = 2.6; c.strokeStyle = OUT; c.stroke();
    line(-14, -4, 14, -4, 5, '#ffffff'); ell(0, -19, 4.5, 4.5, '#ffffff', 2.2);
  } else if (kind === 'horns') {
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(3 + s * 6, -10); c.quadraticCurveTo(3 + s * 13, -16, 3 + s * 12, -24); c.quadraticCurveTo(3 + s * 8, -16, 3 + s * 2, -12); c.closePath(); c.fillStyle = '#ffb703'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke(); }
  } else if (kind === 'crown') {
    c.beginPath(); c.moveTo(-8, -10); c.lineTo(-9, -21); c.lineTo(-3, -15); c.lineTo(2, -24); c.lineTo(7, -15); c.lineTo(13, -21); c.lineTo(12, -10); c.closePath();
    c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke(); ell(2, -13, 2, 2, '#ff4d6d');
  }
}

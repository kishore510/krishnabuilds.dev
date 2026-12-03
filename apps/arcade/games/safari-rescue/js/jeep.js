// The sanctuary's rescue jeep, drawn side-on like the animals (bold ink
// outlines, the arcade's warm palette): sand-yellow body with a green
// stripe, an open back under a roll bar, a ranger at the wheel, a spare on
// the tail, a winch on the bull bar. Turning wheels, a bounce on bumps.
import { OUT, V, rrect, ell } from './gfx.js';

const BODY = '#e8b93a', BODY_DARK = '#b98a22', BODY_LIGHT = '#f6d778', STRIPE = '#2f9e6b', TYRE = '#33232f', HUB = '#c9bcae';

function wheel(c, x, y, r, spin) {
  ell(c, x, y, r, r, TYRE, 1.6);
  ell(c, x, y, r * 0.5, r * 0.5, HUB, 1.1);
  c.strokeStyle = OUT; c.lineWidth = 0.9; c.beginPath();
  for (let k = 0; k < 3; k++) { const a = spin + (k * Math.PI * 2) / 3; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5); }
  c.stroke();
}

// j: { x, y (ground under the middle), face, wheel (spin), bump (0..0.4), speed }
// opts: { scale, cargo (an animal coming home), winch (the line is out), lights }
export function drawJeep(c, j, t, opts = {}) {
  const k = opts.scale || 1, b = j.bump || 0;
  const jolt = b > 0 ? Math.sin((0.4 - b) * 30) * b * 7 : 0;
  const idle = j.speed > 2 ? Math.sin(t * 22) * 0.35 : Math.sin(t * 9) * 0.2; // the engine shakes it a little
  const sun = V.sun || { x: 0.4, len: 6, alpha: 0.22 };
  c.save();
  c.translate(j.x, j.y);
  c.scale(k, k);
  // shadow, away from the sun
  c.fillStyle = `rgba(42,15,44,${(sun.alpha * 1.1).toFixed(3)})`;
  c.beginPath(); c.ellipse(sun.x * sun.len * 0.5, 1, 31 + Math.abs(sun.x) * 4, 5, 0, 0, Math.PI * 2); c.fill();
  c.scale(j.face || 1, 1);
  c.lineJoin = 'round'; c.lineCap = 'round';
  // wheels stay on the ground; the body rides on its springs
  const spin = j.wheel || 0;
  wheel(c, -16, -7, 7.2, spin);
  wheel(c, 16, -7, 7.2, spin + 1);
  c.translate(0, -jolt - idle);
  c.rotate(b > 0 ? Math.sin((0.4 - b) * 24) * b * 0.12 : 0);
  // spare tyre on the tail
  ell(c, -29, -19, 5.6, 6.4, TYRE, 1.5); ell(c, -29, -19, 2.6, 3, HUB, 1);
  // chassis and wheel arches
  c.beginPath();
  c.moveTo(-27, -9); c.lineTo(-27, -24); c.lineTo(3, -24); c.lineTo(7, -20); c.lineTo(25, -19); c.quadraticCurveTo(29, -18, 28, -12); c.lineTo(28, -9);
  c.lineTo(25, -9); c.arc(16, -8, 9.4, -0.1, Math.PI + 0.1, true); c.lineTo(-7, -9); c.arc(-16, -8, 9.4, -0.1, Math.PI + 0.1, true); c.closePath();
  c.fillStyle = BODY; c.fill();
  c.save(); c.clip();
  c.fillStyle = BODY_DARK; c.fillRect(-30, -12.5, 62, 6);
  c.fillStyle = STRIPE; c.fillRect(-30, -18.6, 62, 3.2);
  c.fillStyle = BODY_LIGHT; c.fillRect(8, -19.4, 18, 1.6);
  c.restore();
  c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
  // the door line and handle
  c.lineWidth = 0.9; c.beginPath(); c.moveTo(3, -23.5); c.lineTo(3, -10); c.stroke();
  rrect(c, -3, -21.6, 4, 1.4, 0.6); c.fillStyle = OUT; c.fill();
  // headlight and bull bar, with the winch drum
  ell(c, 26.5, -16.5, 1.8, 2.2, '#fff6c8', 1);
  c.lineWidth = 2.2; c.beginPath(); c.moveTo(29, -20); c.lineTo(31.5, -19); c.lineTo(31.5, -9); c.stroke();
  rrect(c, 27.6, -12.8, 5, 3.6, 1); c.fillStyle = '#7a6a5a'; c.fill(); c.lineWidth = 1; c.stroke();
  // windscreen
  c.beginPath(); c.moveTo(5, -21); c.lineTo(9, -34); c.lineTo(11.5, -34); c.lineTo(8, -21); c.closePath();
  c.fillStyle = 'rgba(191,227,240,0.85)'; c.fill(); c.lineWidth = 1.4; c.stroke();
  // the ranger at the wheel: khaki shirt, a brimmed hat
  const look = opts.lookBack ? -1 : 1;
  rrect(c, -9, -33, 9, 11, 3); c.fillStyle = '#5f6f3a'; c.fill(); c.lineWidth = 1.3; c.stroke();
  c.beginPath(); c.moveTo(-1, -29); c.lineTo(5, -27); c.lineWidth = 3.4; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 2; c.strokeStyle = '#8a5a3a'; c.stroke();
  ell(c, 6, -27.5, 2.6, 2.6, null, 1.3); // the steering wheel's rim
  ell(c, -4 + look * 0.6, -37.5, 4.2, 4.4, '#8a5a3a', 1.3);
  c.fillStyle = OUT; c.beginPath(); c.arc(-2.4 + look * 1.6, -38, 0.8, 0, Math.PI * 2); c.fill();
  rrect(c, -10, -42.2, 12, 2.4, 1.2); c.fillStyle = '#7a6a3a'; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.1; c.stroke();
  rrect(c, -7.5, -45.5, 7, 4, 1.6); c.fill(); c.stroke();
  // the roll bar over the back
  c.lineWidth = 3.2; c.strokeStyle = OUT; c.beginPath(); c.moveTo(-23, -24); c.lineTo(-22, -40); c.lineTo(-12, -40); c.lineTo(-11, -24); c.stroke();
  c.lineWidth = 1.6; c.strokeStyle = '#4a3a3a'; c.stroke();
  // cargo: an animal coming home, wrapped in a blanket in a padded crate
  if (opts.cargo) {
    rrect(c, -26, -32, 13, 9, 2); c.fillStyle = '#c9935a'; c.fill(); c.lineWidth = 1.3; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.moveTo(-26, -28); c.lineTo(-13, -28); c.lineWidth = 0.8; c.stroke();
    ell(c, -19.5, -34, 5.5, 3.4, '#e85fa0', 1.2);
    // a small heart on the crate
    c.save(); c.translate(-19.5, -27); c.scale(0.35, 0.35); c.beginPath(); c.moveTo(0, 4); c.bezierCurveTo(-8, -2, -5, -9, 0, -5); c.bezierCurveTo(5, -9, 8, -2, 0, 4); c.fillStyle = '#fff6df'; c.fill(); c.restore();
  } else {
    // kit in the back: a coil of rope and a jerrycan
    rrect(c, -25, -29, 6, 6, 1.2); c.fillStyle = '#4f7a2a'; c.fill(); c.lineWidth = 1.1; c.strokeStyle = OUT; c.stroke();
    ell(c, -15, -26, 4, 2.6, '#c9a97a', 1.1);
  }
  if (opts.lights) { c.globalAlpha = 0.35; c.fillStyle = '#fff3b0'; c.beginPath(); c.moveTo(28, -17); c.lineTo(70, -26); c.lineTo(70, -6); c.closePath(); c.fill(); c.globalAlpha = 1; }
  c.restore();
}
// where the winch line leaves the jeep, in world space
export const winchPoint = (j, k = 1) => ({ x: j.x + (j.face || 1) * 31 * k, y: j.y - 11 * k });

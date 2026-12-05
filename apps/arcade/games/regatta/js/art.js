// Boats, buoys and the committee boat. The camera looks straight down, with
// a little lean: anything tall (a mast, a sail, a buoy) rises up the screen
// by its height, so boats read as boats and not as arrows.
import { V, OUT, ell, line, roundRect, mix, hexA, clamp } from './gfx.js';

const PI = Math.PI;
// the hull outline in the boat's own frame: bow at +x
function hullPath(c, k) {
  c.beginPath(); c.moveTo(24 * k, 0);
  c.bezierCurveTo(17 * k, 9.5 * k, 3 * k, 11.5 * k, -19 * k, 9.5 * k);
  c.quadraticCurveTo(-23 * k, 0, -19 * k, -9.5 * k);
  c.bezierCurveTo(3 * k, -11.5 * k, 17 * k, -9.5 * k, 24 * k, 0);
  c.closePath();
}

// how the boat sits: which side the wind is on, how far the boom is out,
// how much it heels, whether the sails are flapping
export function trimOf(twa, ws, luff) {
  const a = Math.abs(twa), lee = twa >= 0 ? 1 : -1;
  const boom = luff ? 0.06 : clamp((a - 25) * 0.62, 5, 84) * PI / 180;
  const heel = luff ? 0.04 : clamp(ws / 16, 0.3, 1.3) * (a < 115 ? 0.4 : 0.18);
  return { lee, boom, heel };
}

// b: { x, y, h, twa, ws, luff, turn }, look: { sail, stripe, hull, tag, mark }
export function drawBoat(b, look, t, opts = {}) {
  const c = V.ctx, { lee, boom, heel } = trimOf(b.twa, b.ws, b.luff);
  const ch = Math.cos(b.h), sh = Math.sin(b.h);
  const bob = Math.sin(t * 2.4 + b.x * 0.01) * 0.8;
  c.save(); c.translate(b.x, b.y + bob);
  // shadow on the water, then the topsides showing below the deck edge
  c.save(); c.translate(4, 7); c.rotate(b.h); hullPath(c, 1.04); c.fillStyle = 'rgba(0,35,70,.26)'; c.fill(); c.restore();
  c.save(); c.translate(0, 3.5); c.rotate(b.h); hullPath(c, 1); c.fillStyle = look.hull; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  c.restore();
  // deck
  c.save(); c.rotate(b.h);
  hullPath(c, 1); c.fillStyle = '#fbf6ea'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  hullPath(c, 0.86); c.lineWidth = 1; c.strokeStyle = 'rgba(42,15,44,.25)'; c.stroke();
  c.fillStyle = '#c98a4b'; roundRect(-17, -5.5, 15, 11, 3); c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); // cockpit
  c.strokeStyle = 'rgba(42,15,44,.3)'; c.lineWidth = 1; for (let k = -3; k <= 3; k += 3) { c.beginPath(); c.moveTo(-16, k); c.lineTo(-3, k); c.stroke(); }
  c.fillStyle = '#ece4cf'; roundRect(-1, -5, 13, 10, 4); c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();          // cabin top
  c.fillStyle = '#5d6b7e'; roundRect(8.5, -3.2, 2, 6.4, 1); c.fill();
  // tiller and rudder: they move with the helm
  c.save(); c.translate(-19, 0); c.rotate(-(b.turn || 0) * 0.5); line(0, 0, 9, 0, 2.2, '#8a5a2b'); c.restore();
  c.restore();
  // the skipper hikes out on the windward side
  const sx = -9, sy = -lee * 5.5;
  const px = ch * sx - sh * sy, py = sh * sx + ch * sy;
  ell(px, py, 4.6, 4.6, look.tag, 1.8);
  ell(px, py - 4, 3.2, 3.2, '#f1c27d', 1.5);
  ell(px - 0.4, py - 5.2, 2.6, 1.6, opts.hat || '#2a0f2c');
  c.restore();
  drawRig(b, look, t, lee, boom, heel, bob);
}

function drawRig(b, look, t, lee, boom, heel, bob) {
  const c = V.ctx, H = 62, ch = Math.cos(b.h), sh = Math.sin(b.h);
  const step = { x: b.x + ch * 5, y: b.y + sh * 5 + bob };
  const lw = { x: Math.cos(b.h + lee * PI / 2), y: Math.sin(b.h + lee * PI / 2) };
  const sinH = Math.sin(heel), cosH = Math.cos(heel);
  const at = (z) => ({ x: step.x + lw.x * z * sinH, y: step.y + lw.y * z * sinH - z * cosH - 3 });
  const flap = b.luff ? Math.sin(t * 26 + b.x) * 5 : 0;
  // boom and mainsail
  const ba = b.h + PI - lee * boom, bx = Math.cos(ba), by = Math.sin(ba);
  const tackM = at(7), head = at(H), clew = { x: tackM.x + bx * 25, y: tackM.y + by * 25 + 1 };
  // jib: from the bow up the forestay; its clew sits just to leeward of the mast
  const bow = { x: b.x + ch * 23, y: b.y + sh * 23 + bob - 3 }, jHead = at(H * 0.74);
  const jClew = { x: step.x - ch * 5 + lw.x * (4 + 9 * Math.min(1, boom * 2.2)), y: step.y - sh * 5 + lw.y * (4 + 9 * Math.min(1, boom * 2.2)) - 5 };
  const sailCol = look.sail;
  const drawJib = () => sail(c, bow, jHead, jClew, mix(sailCol, '#2a0f2c', 0.06), null, 6, flap * 0.7, null);
  const drawMain = () => {
    sail(c, tackM, head, clew, sailCol, look.stripe, 9, flap, look.mark);
    line(tackM.x, tackM.y, clew.x, clew.y, 3.2, OUT); line(tackM.x, tackM.y, clew.x, clew.y, 1.2, '#c9ced6');
  };
  // whichever sail is further from the camera goes first
  if ((bow.y + jHead.y) / 2 < (tackM.y + clew.y) / 2) { drawJib(); mast(); drawMain(); } else { mast(); drawMain(); drawJib(); }
  function mast() { line(step.x, step.y - 3, head.x, head.y, 3, OUT); line(step.x, step.y - 3, head.x, head.y, 1.1, '#e3e7ee'); }
  // the burgee at the masthead streams downwind: a wind vane on every boat
  const wt = b.windTo ?? (b.h + PI);
  const fx = Math.cos(wt) * 11, fy = Math.sin(wt) * 5 + Math.sin(t * 18 + b.x) * 1.5;
  c.beginPath(); c.moveTo(head.x, head.y - 1); c.lineTo(head.x + fx, head.y + fy); c.lineTo(head.x, head.y + 4); c.closePath();
  c.fillStyle = look.tag; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
}

// a triangular sail with a curved leech (the back edge) and a little belly
function sail(c, tack, head, clew, col, stripe, belly, flap, mark) {
  const mx = (head.x + clew.x) / 2, my = (head.y + clew.y) / 2;
  let nx = -(clew.y - head.y), ny = clew.x - head.x; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
  if ((mx - tack.x) * nx + (my - tack.y) * ny < 0) { nx = -nx; ny = -ny; } // bulge away from the mast
  const cx = mx + nx * (belly + flap), cy = my + ny * (belly + flap);
  const fx = (tack.x + clew.x) / 2 + nx * 2, fy = (tack.y + clew.y) / 2 + ny * 2 + 2;
  c.save();
  c.beginPath(); c.moveTo(tack.x, tack.y); c.lineTo(head.x, head.y); c.quadraticCurveTo(cx, cy, clew.x, clew.y); c.quadraticCurveTo(fx, fy, tack.x, tack.y); c.closePath();
  c.fillStyle = col; c.fill();
  c.save(); c.clip();
  const g = c.createLinearGradient(tack.x, tack.y, cx, cy);
  g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.55, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(20,30,60,.16)');
  c.fillStyle = g; c.fillRect(Math.min(tack.x, head.x, clew.x) - 20, Math.min(tack.y, head.y, clew.y) - 20, 120, 120);
  const lp = (f) => ({ x: tack.x + (head.x - tack.x) * f, y: tack.y + (head.y - tack.y) * f });
  const rp = (f) => { const u = 1 - f; return { x: u * u * clew.x + 2 * u * f * cx + f * f * head.x, y: u * u * clew.y + 2 * u * f * cy + f * f * head.y }; };
  if (stripe) { const a = lp(0.3), b2 = rp(0.3), a2 = lp(0.42), b3 = rp(0.42); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b2.x, b2.y); c.lineTo(b3.x, b3.y); c.lineTo(a2.x, a2.y); c.closePath(); c.fillStyle = stripe; c.fill(); }
  c.strokeStyle = 'rgba(42,15,44,.3)'; c.lineWidth = 1.2;
  for (const f of [0.28, 0.52, 0.76]) { const a = lp(f), r = rp(f); c.beginPath(); c.moveTo(r.x, r.y); c.lineTo(r.x + (a.x - r.x) * 0.35, r.y + (a.y - r.y) * 0.35); c.stroke(); }
  c.restore();
  c.beginPath(); c.moveTo(tack.x, tack.y); c.lineTo(head.x, head.y); c.quadraticCurveTo(cx, cy, clew.x, clew.y); c.quadraticCurveTo(fx, fy, tack.x, tack.y); c.closePath();
  c.lineWidth = 2; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  if (mark) {
    const a = lp(0.6), r = rp(0.6), m = { x: a.x + (r.x - a.x) * 0.42, y: a.y + (r.y - a.y) * 0.42 };
    ell(m.x, m.y, 5.2, 5.2, '#ffffff', 1.4);
    c.font = '900 7px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OUT; c.fillText(mark, m.x, m.y + 0.5);
  }
  c.restore();
}

// a racing mark: an inflatable cylinder with a band and a little flag
export function drawMark(x, y, t, col, active, small) {
  const c = V.ctx, k = small ? 0.75 : 1, bob = Math.sin(t * 2 + x) * 1.4, r = 9 * k, hgt = 20 * k;
  ell(x + 3, y + 5, r * 1.3, r * 0.6, 'rgba(0,35,70,.25)');
  ell(x, y + 2, r * 1.9, r * 0.8, 'rgba(255,255,255,.55)');
  const yb = y + bob;
  c.fillStyle = col; c.beginPath(); c.moveTo(x - r, yb); c.lineTo(x - r, yb - hgt); c.ellipse(x, yb - hgt, r, r * 0.45, 0, PI, 0); c.lineTo(x + r, yb); c.ellipse(x, yb, r, r * 0.45, 0, 0, PI); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(x - r, yb - hgt * 0.58, r * 2, hgt * 0.22);
  c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x + r * 0.3, yb - hgt, r * 0.7, hgt);
  c.lineWidth = 2.2; c.strokeStyle = OUT;
  c.beginPath(); c.moveTo(x - r, yb); c.lineTo(x - r, yb - hgt); c.moveTo(x + r, yb); c.lineTo(x + r, yb - hgt); c.stroke();
  c.beginPath(); c.ellipse(x, yb, r, r * 0.45, 0, 0, PI); c.stroke();
  ell(x, yb - hgt, r, r * 0.45, mix(col, '#ffffff', 0.25), 2.2);
  line(x, yb - hgt, x, yb - hgt - 14 * k, 1.8, OUT);
  const w = Math.sin(t * 7 + x) * 1.5;
  c.beginPath(); c.moveTo(x, yb - hgt - 14 * k); c.lineTo(x + 10 * k, yb - hgt - 11 * k + w); c.lineTo(x, yb - hgt - 8 * k); c.closePath();
  c.fillStyle = active ? '#ffe066' : '#fff4dc'; c.fill(); c.lineWidth = 1.4; c.stroke();
}

// the committee boat at the end of the start line, anchored head to wind
export function drawCommittee(x, y, h, t) {
  const c = V.ctx, bob = Math.sin(t * 1.7) * 0.7;
  c.save(); c.translate(x, y + bob);
  const hull = (k) => { c.beginPath(); c.moveTo(34 * k, 0); c.bezierCurveTo(26 * k, 13 * k, 0, 15 * k, -30 * k, 13 * k); c.lineTo(-31 * k, -13 * k); c.bezierCurveTo(0, -15 * k, 26 * k, -13 * k, 34 * k, 0); c.closePath(); };
  c.save(); c.translate(5, 8); c.rotate(h); hull(1.04); c.fillStyle = 'rgba(0,35,70,.26)'; c.fill(); c.restore();
  c.save(); c.translate(0, 5); c.rotate(h); hull(1); c.fillStyle = '#23407a'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke(); c.restore();
  c.save(); c.rotate(h); hull(1); c.fillStyle = '#f6f3ea'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = '#c98a4b'; roundRect(-28, -9, 14, 18, 3); c.fill(); c.lineWidth = 1.5; c.stroke();
  c.restore();
  // the wheelhouse stands up off the deck
  c.save(); c.rotate(h);
  c.fillStyle = '#dfe6ee'; roundRect(-12, -10, 26, 20, 4); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.restore();
  c.save(); c.translate(0, -9); c.rotate(h);
  c.fillStyle = '#ffffff'; roundRect(-12, -10, 26, 20, 4); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = '#5d6b7e'; roundRect(9, -7, 3, 14, 1); c.fill();
  c.restore();
  // flag mast with the orange race-committee flag
  const mx = -Math.cos(h) * 18, my = -Math.sin(h) * 18 - 2;
  line(mx, my, mx, my - 36, 2.2, OUT);
  const w = Math.sin(t * 6) * 2;
  c.beginPath(); c.moveTo(mx, my - 36); c.lineTo(mx + 15, my - 33 + w); c.lineTo(mx + 14, my - 25 + w); c.lineTo(mx, my - 27); c.closePath();
  c.fillStyle = '#ff7a1a'; c.fill(); c.lineWidth = 1.6; c.stroke();
  c.restore();
}

// a little preview of a sail design (the Sails screen)
export function drawSailPreview(cv, design) {
  const c = cv.getContext('2d'), keep = V.ctx; V.ctx = c;
  c.clearRect(0, 0, cv.width, cv.height); c.save(); c.scale(cv.width / 100, cv.height / 100);
  const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, '#4fd6e0'); g.addColorStop(1, '#1597bd'); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
  drawBoat({ x: 44, y: 78, h: -0.35, twa: 60, ws: 12, luff: false, turn: 0, windTo: Math.PI / 2 + 0.6 }, { sail: design.base, stripe: design.stripe, hull: '#1fb5c9', tag: '#ffe066', mark: '★' }, 0.5);
  c.restore(); V.ctx = keep;
}
export { hexA };

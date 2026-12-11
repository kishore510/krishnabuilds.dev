// The pictures: seven kinds of cargo (each with a face for the top crate and
// the one on the hook), the stone plinth, the climbing crane with its
// trolley and windsock, and gulls.
import { V, OUT, ell, line, poly, roundRect, label, glow, hexA, mix } from './gfx.js';
import { CARGO, PLINTH } from './data.js';

// a crate centred on x with its top at `top`. o: { sq: squash (1 = none),
// face: { lx, ly, mood, blink }, night: 0-1 (lamps glow), tilt }
export function crate(k, x, top, o) {
  o = o || {};
  const c = V.ctx, C = CARGO[k];
  const w = C.w, h0 = C.h, sq = o.sq || 1, h = h0 * sq, ww = w * (1 + (1 - sq) * 0.6);
  const y = top + (h0 - h), l = x - ww / 2;
  c.save();
  if (o.tilt) { c.translate(x, y + h / 2); c.rotate(o.tilt); c.translate(-x, -(y + h / 2)); }
  // body
  roundRect(l, y, ww, h, 4); c.fillStyle = C.col; c.fill();
  c.save(); roundRect(l, y, ww, h, 4); c.clip();
  c.fillStyle = hexA('#ffffff', 0.22); c.fillRect(l, y, ww, 4);
  c.fillStyle = hexA(C.dark, 0.55); c.fillRect(l, y + h - 5, ww, 5);
  detail[k](l, y, ww, h, C, o);
  c.restore();
  roundRect(l, y, ww, h, 4); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  if (k === 'lamp' && o.night) glow(x, y + h * 0.42, 40, '#ffe27a', 0.35 * o.night);
  if (o.face) face(x, y + h * 0.58, Math.min(1, ww / 70), o.face, k);
  c.restore();
}
const detail = {
  tea(l, y, w, h, C) {
    const c = V.ctx;
    // gold corner brackets and a stencilled label
    for (const [cx, sx] of [[l, 1], [l + w, -1]]) for (const [cy, sy] of [[y, 1], [y + h, -1]]) poly([[cx, cy], [cx + sx * 11, cy], [cx, cy + sy * 11]], C.trim, 1.5);
    roundRect(l + w / 2 - 15, y + 5, 30, 11, 3); c.fillStyle = '#fff1d0'; c.fill();
    c.font = '900 8px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = C.dark; c.fillText('TEA', l + w / 2, y + 10.8);
  },
  fruit(l, y, w, h, C) {
    const c = V.ctx;
    // slats with oranges peeking through the gaps
    for (let i = 0; i < 2; i++) {
      const gy = y + h * (0.3 + i * 0.36);
      c.fillStyle = '#5a2e12'; c.fillRect(l, gy - 2.5, w, 5);
      for (let ox = l + 10; ox < l + w - 6; ox += 13) ell(ox + (i * 6), gy, 4.2, 2.6, C.trim);
    }
    c.fillStyle = C.dark; c.fillRect(l, y, 7, h); c.fillRect(l + w - 7, y, 7, h);
  },
  wool(l, y, w, h, C) {
    const c = V.ctx;
    for (let i = 0; i < 9; i++) ell(l + 4 + i * (w / 8.5), y + 2, 6, 4, hexA('#ffffff', 0.5));
    c.fillStyle = C.trim; c.fillRect(l + w * 0.27 - 3, y, 6, h); c.fillRect(l + w * 0.73 - 3, y, 6, h);
    c.fillStyle = hexA(C.dark, 0.5); for (let i = 0; i < 6; i++) c.fillRect(l + 6 + i * w / 6, y + h * 0.35 + (i % 2) * 6, 7, 1.5);
  },
  fish(l, y, w, h, C) {
    const c = V.ctx;
    c.fillStyle = C.trim; c.fillRect(l, y, w, 6);
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#bfe9ff'; c.fillRect(l + 6 + i * (w - 12) / 6, y + 1, 7, 4); }
    // a tail over the edge and a fish on the side
    poly([[l + w - 14, y + 2], [l + w - 4, y - 5], [l + w - 2, y + 3]], '#ffb4a2', 1.2);
    ell(l + w / 2, y + h * 0.62, 10, 4.5, '#d8f3ff', 1.2); poly([[l + w / 2 + 9, y + h * 0.62], [l + w / 2 + 15, y + h * 0.62 - 4], [l + w / 2 + 15, y + h * 0.62 + 4]], '#d8f3ff', 1.2);
  },
  iron(l, y, w, h, C) {
    const c = V.ctx;
    // a hazard band and rivets
    c.save(); c.beginPath(); c.rect(l, y + h * 0.36, w, h * 0.28); c.clip();
    c.fillStyle = C.trim; c.fillRect(l, y + h * 0.36, w, h * 0.28);
    c.fillStyle = OUT; for (let i = -2; i < w / 8 + 2; i++) { c.beginPath(); c.moveTo(l + i * 8, y + h); c.lineTo(l + i * 8 + 4, y + h); c.lineTo(l + i * 8 + 4 + h, y); c.lineTo(l + i * 8 + h, y); c.fill(); }
    c.restore();
    for (const rx of [l + 5, l + w - 5]) for (const ry of [y + 6, y + h - 6]) ell(rx, ry, 1.8, 1.8, '#c9d1dc', 1);
  },
  piano(l, y, w, h, C) {
    const c = V.ctx;
    c.strokeStyle = hexA(OUT, 0.35); c.lineWidth = 1;
    for (let px = l + 13; px < l + w; px += 13) { c.beginPath(); c.moveTo(px, y + 3); c.lineTo(px, y + h - 4); c.stroke(); }
    c.font = '900 7.5px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = C.trim; c.fillText('THIS WAY UP', l + w / 2, y + 9);
    for (const ax of [l + 12, l + w - 12]) poly([[ax, y + 4], [ax + 4, y + 9], [ax - 4, y + 9]], C.trim);
  },
  lamp(l, y, w, h, C, o) {
    const n = o.night || 0, c = V.ctx;
    ell(l + w / 2, y + h * 0.36, 9, 9, mix('#c9b25a', '#fff3a0', n), 1.5);
    c.strokeStyle = OUT; c.lineWidth = 1.2; c.beginPath(); c.moveTo(l + w / 2 - 9, y + h * 0.36); c.lineTo(l + w / 2 + 9, y + h * 0.36); c.moveTo(l + w / 2, y + h * 0.36 - 9); c.lineTo(l + w / 2, y + h * 0.36 + 9); c.stroke();
    c.fillStyle = C.trim; c.fillRect(l, y + h - 9, w, 3);
  },
};
// eyes and a mouth: they look at (lx, ly), and worry when the tower creaks
function face(x, y, s, f, k) {
  const c = V.ctx, ex = 9 * s, er = 4.4 * Math.max(0.8, s);
  const dx = Math.max(-1, Math.min(1, (f.lx - x) / 60)), dy = Math.max(-1, Math.min(1, (f.ly - y) / 60));
  const blink = f.blink ? 0.15 : 1;
  const backing = k === 'wool' || k === 'lamp' ? null : hexA('#000000', 0.12);
  if (backing) ell(x, y + 1, ex + er + 4, er + 4, backing);
  for (const side of [-1, 1]) {
    ell(x + side * ex, y, er, er * blink, '#ffffff', 1.5);
    if (blink > 0.5) ell(x + side * ex + dx * er * 0.45, y + dy * er * 0.45, er * 0.5, er * 0.5, OUT);
    if (f.mood === 'worry' || f.mood === 'scared') line(x + side * (ex - er), y - er - 3 - (f.mood === 'scared' ? 2 : 0), x + side * (ex + er * 0.6), y - er - 1 + (f.mood === 'scared' ? -2 : 1), 1.8);
  }
  c.lineWidth = 1.8; c.strokeStyle = OUT; c.beginPath();
  if (f.mood === 'happy') c.arc(x, y + er + 1, 4.5 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (f.mood === 'scared') { ell(x, y + er + 4, 3 * s, 3.5 * s, OUT); return; }
  else if (f.mood === 'worry') { c.moveTo(x - 4 * s, y + er + 5); c.quadraticCurveTo(x, y + er + 1, x + 4 * s, y + er + 5); }
  else { c.moveTo(x - 3 * s, y + er + 3); c.lineTo(x + 3 * s, y + er + 3); }
  c.stroke();
}

// the stone plinth on the quay (crate 0), with a coil of rope
export function plinth(x, top) {
  const c = V.ctx, w = PLINTH.w, h = PLINTH.h, l = x - w / 2;
  roundRect(l, top, w, h, 5); c.fillStyle = '#8c95a8'; c.fill();
  c.save(); roundRect(l, top, w, h, 5); c.clip();
  c.fillStyle = '#a9b2c4'; c.fillRect(l, top, w, 6);
  c.strokeStyle = hexA(OUT, 0.35); c.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(l + (w / 4) * i + (i % 2) * 6, top + 6); c.lineTo(l + (w / 4) * i + (i % 2) * 6, top + h); c.stroke(); }
  c.beginPath(); c.moveTo(l, top + h * 0.55); c.lineTo(l + w, top + h * 0.55); c.stroke();
  c.restore();
  roundRect(l, top, w, h, 5); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  roundRect(x - 16, top + 9, 32, 12, 3); c.fillStyle = '#e8b04a'; c.fill(); c.lineWidth = 1.5; c.stroke();
  label('QUAY 7', x, top + 15.5, 6.5, '#fff1d0');
}

// the climbing crane: a mast on the right, the jib across the top, the
// trolley at tx, and the cable down to the hook at hookY
export function crane(jibY, groundY, tx, hookY, wind, beat) {
  const c = V.ctx, W = V.W, mx = 344;
  // mast: a yellow lattice from the jib down past the bottom of the screen
  const mTop = jibY - 30, mBot = Math.max(groundY, V.H + 10);
  c.fillStyle = hexA(OUT, 0.18); c.fillRect(mx - 7, mTop, 18, mBot - mTop);
  c.lineWidth = 2.5; c.strokeStyle = OUT;
  line(mx - 9, mTop, mx - 9, mBot, 4); line(mx + 9, mTop, mx + 9, mBot, 4);
  line(mx - 9, mTop, mx - 9, mBot, 2, '#ffb703'); line(mx + 9, mTop, mx + 9, mBot, 2, '#ffb703');
  const start = mTop + ((mBot - mTop) % 18);
  for (let y = start; y < mBot; y += 18) { line(mx - 9, y, mx + 9, y + 18, 2, '#e09a00'); line(mx - 9, y, mx + 9, y, 1.5, '#e09a00'); }
  // the jib: two chords and a zigzag
  line(2, jibY, W - 4, jibY, 4); line(2, jibY + 11, mx, jibY + 11, 4);
  line(2, jibY, W - 4, jibY, 2.2, '#ffcf3a'); line(2, jibY + 11, mx, jibY + 11, 2.2, '#ffcf3a');
  for (let x = 4; x < mx - 6; x += 16) line(x, jibY + 11, x + 8, jibY, 1.6, '#e09a00');
  // the cab and the flag that bobs with the beat
  roundRect(mx - 22, jibY - 30, 34, 24, 4); c.fillStyle = '#ffb703'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  roundRect(mx - 17, jibY - 25, 15, 11, 2); c.fillStyle = '#bfe9ff'; c.fill(); c.lineWidth = 1.5; c.stroke();
  line(mx + 6, jibY - 30, mx + 6, jibY - 48, 2);
  const fl = beat * 3;
  poly([[mx + 6, jibY - 48], [mx - 12, jibY - 44 + fl], [mx + 6, jibY - 39]], '#ff4d6d', 1.5);
  windsock(14, jibY - 2, wind);
  // the trolley and the cable
  roundRect(tx - 13, jibY - 4, 26, 12, 3); c.fillStyle = '#ff7b39'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  ell(tx - 7, jibY - 4, 3, 3, '#5b4a5e', 1.2); ell(tx + 7, jibY - 4, 3, 3, '#5b4a5e', 1.2);
  line(tx - 2, jibY + 8, tx - 2, hookY - 6, 1.6); line(tx + 2, jibY + 8, tx + 2, hookY - 6, 1.6);
  roundRect(tx - 7, hookY - 8, 14, 7, 2); c.fillStyle = '#5b4a5e'; c.fill(); c.lineWidth = 1.5; c.stroke();
  c.beginPath(); c.arc(tx, hookY + 2, 4, Math.PI * 0.1, Math.PI * 1.1); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
}
// a striped windsock on a pole: limp in calm, flapping before a gust, full in one
function windsock(x, y, wind) {
  const c = V.ctx, fill = wind.fill, dir = wind.dir || 1, flap = Math.sin(V.clock * (6 + fill * 10)) * (1 - fill * 0.7);
  line(x, y, x, y - 30, 2.5);
  c.save(); c.translate(x, y - 27);
  const ang = (1 - fill) * Math.PI * 0.42 + flap * 0.15, len = 22;
  c.rotate(dir > 0 ? ang : Math.PI - ang);
  if (dir < 0) c.scale(1, -1);
  for (let i = 0; i < 4; i++) {
    const a0 = i / 4, a1 = (i + 1) / 4, r0 = 5.5 - a0 * 3, r1 = 5.5 - a1 * 3;
    poly([[a0 * len, -r0], [a1 * len, -r1], [a1 * len, r1], [a0 * len, r0]], i % 2 ? '#ffffff' : '#ff5a36', 1.3);
  }
  c.restore();
}
export function gull(x, y, s, flap) {
  const c = V.ctx, f = Math.sin(flap) * 6 * s;
  c.lineWidth = 2.2 * s; c.strokeStyle = OUT; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(x - 12 * s, y - f); c.quadraticCurveTo(x - 6 * s, y - 6 * s - f * 0.5, x, y); c.quadraticCurveTo(x + 6 * s, y - 6 * s - f * 0.5, x + 12 * s, y - f); c.stroke();
  c.lineWidth = 1.1 * s; c.strokeStyle = '#ffffff';
  c.beginPath(); c.moveTo(x - 11 * s, y - f); c.quadraticCurveTo(x - 6 * s, y - 6 * s - f * 0.5, x, y); c.quadraticCurveTo(x + 6 * s, y - 6 * s - f * 0.5, x + 11 * s, y - f); c.stroke();
}

// a whole tower (a list of {k, x, y}, y the crate's bottom above the quay) standing on the plinth at (cx, groundY),
// drawn at scale sc; x is relative to the stage centre (180)
export function drawTower(list, cx, groundY, sc, o) {
  const c = V.ctx; o = o || {};
  c.save(); c.translate(cx, groundY); c.scale(sc, sc); c.translate(-V.W / 2, 0);
  plinth(V.W / 2, -PLINTH.h);
  list.forEach((cr, i) => crate(cr.k, cr.x, -(cr.y + CARGO[cr.k].h), { night: o.night, face: o.face && i === list.length - 1 ? { lx: cr.x, ly: -999, mood: 'happy', blink: o.blink } : null }));
  if (o.flag && list.length) {
    const t = list[list.length - 1], ty = -(t.y + CARGO[t.k].h);
    line(t.x, ty, t.x, ty - 34, 3);
    poly([[t.x, ty - 34], [t.x + 22, ty - 28 + Math.sin(V.clock * 5) * 2], [t.x, ty - 21]], '#ff4d6d', 2);
  }
  c.restore();
}

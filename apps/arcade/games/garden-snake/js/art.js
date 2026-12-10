// Everything drawn on the bed: the nine food plants' leaves, the caterpillar
// (its skin comes from its egg's butterfly, richer with each instar), the ten
// butterflies, the robin, the twig and the chrysalis.
import { V, OUT, ell, line, poly, mix, hexA, glow, hash } from './gfx.js';
import { BUGS } from './data.js';

// each plant's leaf colour (also the diet bar's)
export const PLANT_COL = { nettle: '#3f8f3a', cabbage: '#7fb8a0', grass: '#8ccf4a', trefoil: '#9ccf5a', garlic: '#6fc25a', holly: '#2f7a3a', thistle: '#8aa86a', buckthorn: '#5aa040', carrot: '#6fbf4a' };
export const PLANT_ACCENT = { nettle: '#2a6a2a', cabbage: '#d8efe4', grass: '#5a9a2a', trefoil: '#f5c12a', garlic: '#ffffff', holly: '#d62828', thistle: '#b04fb0', buckthorn: '#2a1a24', carrot: '#ffffff' };
const BROWN = '#9a7a3a';

function leafShape(c, w, h, tip) { c.beginPath(); c.moveTo(0, h); c.bezierCurveTo(w, h * 0.5, w * 0.9, -h * 0.4, 0, -h - (tip || 0)); c.bezierCurveTo(-w * 0.9, -h * 0.4, -w, h * 0.5, 0, h); c.closePath(); }
function fillStroke(c, fill, lw) { c.fillStyle = fill; c.fill(); c.lineWidth = lw || 1.8; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); }

// A leaf in its cell, about 22 px across. wilt 0..1 browns and droops it.
export function leaf(kind, x, y, o) {
  o = o || {};
  const c = V.ctx, w = o.wilt || 0, t = o.t || 0, s = (o.s || 1) * (1 - w * 0.18);
  const col = mix(PLANT_COL[kind], BROWN, w), acc = PLANT_ACCENT[kind];
  c.save(); c.translate(x, y); c.scale(s, s); c.rotate(Math.sin(t * 2 + x * 0.1) * 0.06 + w * 0.3);
  if (o.glow) glow(0, 0, 18, '#fff3a0', 0.35 * o.glow);
  ell(1.5, 3, 9, 4, hexA('#1a0f08', 0.25));
  if (kind === 'nettle') {
    // a serrated, pointed heart
    c.beginPath(); const n = 14;
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI * 2, r = (i % 2 ? 8.6 : 10.2) * (0.62 + 0.38 * Math.abs(Math.cos((a + Math.PI / 2) / 2))); c.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 1.1 + 1); }
    c.closePath(); fillStroke(c, col); line(0, 9, 0, -7, 1.3, hexA(OUT, 0.5)); line(0, 2, 4, -2, 1, hexA(OUT, 0.35)); line(0, 2, -4, -2, 1, hexA(OUT, 0.35));
    for (let i = 0; i < 4; i++) line(-5 + i * 3.3, -1 + (i % 2) * 3, -5 + i * 3.3, -2.5 + (i % 2) * 3, 0.8, '#e8f5d0');
  } else if (kind === 'cabbage') {
    ell(0, 0, 10.5, 9.5, col, 2); ell(-1, -1, 6.5, 6, mix(col, '#ffffff', 0.18));
    line(0, 8, 0, -7, 1.5, acc); line(0, 3, 6, -2, 1.1, acc); line(0, 3, -6, -2, 1.1, acc); line(0, -2, 4, -6, 1, acc); line(0, -2, -4, -6, 1, acc);
  } else if (kind === 'grass') {
    [[-5, -0.3], [0, 0.05], [5, 0.35]].forEach(([dx, r], i) => { c.save(); c.translate(dx, 8); c.rotate(r + Math.sin(t * 3 + i) * 0.08); c.beginPath(); c.moveTo(-2.4, 0); c.quadraticCurveTo(-2, -10, 0, -17 + i * 2); c.quadraticCurveTo(2, -10, 2.4, 0); c.closePath(); fillStroke(c, i === 1 ? col : mix(col, acc, 0.35), 1.5); c.restore(); });
  } else if (kind === 'trefoil') {
    [-0.9, 0, 0.9].forEach((a) => { c.save(); c.rotate(a); ell(0, -4, 3.6, 5, col, 1.5); c.restore(); });
    line(0, 1, 0, 9, 1.6, col);
    c.save(); c.translate(5, -6); [0, 1.2, 2.4].forEach((a) => { c.save(); c.rotate(a); ell(0, -3, 2.4, 3.4, w > 0.5 ? mix(acc, BROWN, w) : acc, 1.2); c.restore(); }); ell(0, 0, 1.4, 1.4, '#e8642a'); c.restore();
  } else if (kind === 'garlic') {
    c.save(); c.translate(0, 2); leafShape(c, 10, 8, 2); fillStroke(c, col); c.restore();
    line(0, 9, 0, -5, 1.2, hexA(OUT, 0.45));
    c.save(); c.translate(0, -8); for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + 0.4); ell(0, -2.6, 1.8, 2.6, acc, 1); c.restore(); } ell(0, 0, 1.2, 1.2, '#f5d24a'); c.restore();
  } else if (kind === 'holly') {
    c.beginPath(); const pts = [[0, -11], [4, -7], [8.5, -7], [6, -2], [9, 3], [4, 4], [3, 9], [0, 7], [-3, 9], [-4, 4], [-9, 3], [-6, -2], [-8.5, -7], [-4, -7]];
    pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); fillStroke(c, col);
    ell(-2, -3, 3, 5, hexA('#ffffff', 0.25)); line(0, 7, 0, -9, 1.2, hexA('#ffffff', 0.35));
    ell(5, 6, 2.6, 2.6, w > 0.5 ? mix(acc, BROWN, w) : acc, 1.2); ell(8, 4, 2.4, 2.4, w > 0.5 ? mix(acc, BROWN, w) : acc, 1.2);
  } else if (kind === 'thistle') {
    c.beginPath(); for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2, r = i % 2 ? 6 : 10.5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.8 + 2); } c.closePath(); fillStroke(c, col);
    ell(0, -3, 4.5, 4, '#7a9a5a', 1.5); c.save(); c.translate(0, -6); for (let i = 0; i < 7; i++) line(0, 0, (i - 3) * 1.6, -5, 1.6, mix(acc, BROWN, w)); c.restore();
  } else if (kind === 'buckthorn') {
    ell(0, 0, 7, 10, col, 1.8); for (let i = -2; i <= 2; i++) line(0, i * 3.5, i === 0 ? 0 : 5, i * 3.5 - 3, 1, hexA(OUT, 0.35)); line(0, 9, 0, -8, 1.2, hexA(OUT, 0.45));
    ell(6, 7, 2.6, 2.6, acc, 1); ell(2, -4, 2, 3.5, hexA('#ffffff', 0.3));
  } else if (kind === 'carrot') {
    for (let i = -2; i <= 2; i++) { c.save(); c.rotate(i * 0.32); line(0, 8, 0, -8, 1.6, col); for (let j = 0; j < 4; j++) { line(0, 3 - j * 3.2, 2.6, 1 - j * 3.2, 1.3, col); line(0, 3 - j * 3.2, -2.6, 1 - j * 3.2, 1.3, col); } c.restore(); }
    c.save(); c.translate(0, -9); ell(0, 0, 5.5, 3, w > 0.4 ? mix(acc, BROWN, w) : acc, 1.2); for (let i = 0; i < 5; i++) ell(-4 + i * 2, -0.5, 0.9, 0.9, '#f0e8d8'); ell(0, 0, 0.9, 0.9, '#6a1a3a'); c.restore();
  }
  c.restore();
}

// The caterpillar. pts: centres in px, head first. o: { bug, instar, ang (the
// head's heading), t, chomp 0..1, bulge (a segment index, travelling down),
// shine 0..1 (a molt's glow), dead, look ('ok' | 'fear' | 'dizzy') }
export function caterpillar(pts, o) {
  const c = V.ctx, B = BUGS[o.bug] || BUGS.peacock, n = pts.length; if (!n) return;
  const r = 6.4 + o.instar * 0.95, skin = B.cat, spot = B.spot;
  const rad = (i) => (i === 0 ? r * 1.12 : r * (i > n - 4 ? 0.72 + 0.09 * (n - 1 - i) : 1)) + (o.bulge != null ? Math.max(0, 2.6 - Math.abs(o.bulge - i) * 2.2) : 0);
  // wiggle each segment side to side as it crawls
  const P = pts.map((p, i) => {
    const q = pts[Math.max(0, i - 1)], s = pts[Math.min(n - 1, i + 1)], dx = q.x - s.x, dy = q.y - s.y, L = Math.hypot(dx, dy) || 1;
    const w = o.dead ? 0 : Math.sin(o.t * 9 - i * 0.9) * 0.9;
    return { x: p.x - (dy / L) * w, y: p.y + (dx / L) * w, nx: -dy / L, ny: dx / L };
  });
  // the body as one thick line first, so turns have no gaps
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.lineWidth = r * 1.7 + 5; c.strokeStyle = OUT; c.stroke();
  // legs
  for (let i = n - 1; i >= 1; i--) {
    const p = P[i], k = Math.sin(o.t * 12 - i * 1.3) * 1.2;
    ell(p.x + p.nx * (rad(i) + 1) + k * p.ny, p.y + p.ny * (rad(i) + 1) - k * p.nx, 2.2, 2.2, mix(skin, OUT, 0.55));
    ell(p.x - p.nx * (rad(i) + 1) - k * p.ny, p.y - p.ny * (rad(i) + 1) + k * p.nx, 2.2, 2.2, mix(skin, OUT, 0.55));
  }
  c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.lineWidth = r * 1.7; c.strokeStyle = skin; c.stroke();
  // segments, tail first
  for (let i = n - 1; i >= 1; i--) {
    const p = P[i], rr = rad(i);
    ell(p.x, p.y, rr, rr, skin, 2);
    ell(p.x - rr * 0.28, p.y - rr * 0.32, rr * 0.45, rr * 0.35, hexA('#ffffff', 0.22));
    if (o.instar >= 1) {
      if (B.bands) { c.save(); c.beginPath(); c.arc(p.x, p.y, rr, 0, Math.PI * 2); c.clip(); line(p.x - p.ny * rr * 0.3 - p.nx * rr, p.y + p.nx * rr * 0.3 - p.ny * rr, p.x - p.ny * rr * 0.3 + p.nx * rr, p.y + p.nx * rr * 0.3 + p.ny * rr, 2.6, OUT); c.restore(); ell(p.x + p.nx * rr * 0.45, p.y + p.ny * rr * 0.45, 1.5, 1.5, spot); ell(p.x - p.nx * rr * 0.45, p.y - p.ny * rr * 0.45, 1.5, 1.5, spot); }
      else { ell(p.x + p.nx * rr * 0.5, p.y + p.ny * rr * 0.5, 1.4 + o.instar * 0.25, 1.4 + o.instar * 0.25, spot); ell(p.x - p.nx * rr * 0.5, p.y - p.ny * rr * 0.5, 1.4 + o.instar * 0.25, 1.4 + o.instar * 0.25, spot); }
    }
    if (B.spiny && o.instar >= 2) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + i * 0.4, x2 = p.x + Math.cos(a) * (rr + 3.2), y2 = p.y + Math.sin(a) * (rr + 3.2); line(p.x + Math.cos(a) * rr * 0.8, p.y + Math.sin(a) * rr * 0.8, x2, y2, 1.4, OUT); }
    if (o.instar >= 3 && !B.spiny && !B.bands && i % 2 === 0) ell(p.x, p.y, rr * 0.25, rr * 0.25, mix(spot, skin, 0.4));
  }
  // the head
  const h = P[0], hr = rad(0), a = o.ang || 0;
  c.save(); c.translate(h.x, h.y); c.rotate(a);
  // antennae, springy
  const sw = Math.sin(o.t * 7) * 0.15;
  [-1, 1].forEach((sd) => { c.save(); c.rotate(sd * (0.55 + sw * sd)); line(hr * 0.6, 0, hr * 1.5, 0, 1.6, OUT); ell(hr * 1.55, 0, 1.8, 1.8, mix(skin, '#ffd166', 0.4), 1); c.restore(); });
  ell(0, 0, hr, hr, mix(skin, OUT, 0.18), 2.2);
  if (o.shine) glow(0, 0, hr * 3, '#fff7c2', o.shine * 0.6);
  // mandibles
  const ch = o.chomp || 0;
  [-1, 1].forEach((sd) => { c.save(); c.translate(hr * 0.85, sd * 2.2); c.rotate(sd * (0.3 + ch * 0.5)); ell(1.4, 0, 2.4, 1.3, '#4a2a1a', 1); c.restore(); });
  // eyes
  if (o.look === 'dizzy') [-1, 1].forEach((sd) => { line(hr * 0.15 - 2, sd * hr * 0.42 - 2, hr * 0.15 + 2, sd * hr * 0.42 + 2, 1.6); line(hr * 0.15 - 2, sd * hr * 0.42 + 2, hr * 0.15 + 2, sd * hr * 0.42 - 2, 1.6); });
  else {
    const blink = !o.dead && Math.sin(o.t * 1.7) > 0.97, er = o.look === 'fear' ? 3.4 : 2.9;
    [-1, 1].forEach((sd) => {
      if (blink) { line(hr * 0.15 - 2, sd * hr * 0.42, hr * 0.15 + 2, sd * hr * 0.42, 1.6); return; }
      ell(hr * 0.15, sd * hr * 0.42, er, er, '#ffffff', 1.3); ell(hr * 0.15 + 1.1, sd * hr * 0.42, er * 0.5, er * 0.5, OUT);
    });
  }
  c.restore();
}

// ---------- butterflies (seen from above) ----------
function forewing(c, s, moth) { c.beginPath(); c.moveTo(1, -2); if (moth) { c.moveTo(1, -7 * s); c.quadraticCurveTo(10 * s, -4 * s, 17 * s, 9 * s); c.lineTo(13 * s, 15 * s); c.quadraticCurveTo(6 * s, 13 * s, 1, 10 * s); } else { c.bezierCurveTo(6 * s, -14 * s, 18 * s, -18 * s, 21 * s, -12 * s); c.bezierCurveTo(22 * s, -6 * s, 17 * s, 1 * s, 2, 2 * s); } c.closePath(); }
function hindwing(c, s, kind) { c.beginPath(); c.moveTo(1, 1); if (kind === 'moth') { c.lineTo(8 * s, 10 * s); c.lineTo(4 * s, 13 * s); } else { c.bezierCurveTo(10 * s, 0, 17 * s, 6 * s, 15 * s, 12 * s); if (kind === 'swallowtail') { c.lineTo(13 * s, 15 * s); c.lineTo(12 * s, 21 * s); c.lineTo(10 * s, 15 * s); } c.bezierCurveTo(11 * s, 17 * s, 4 * s, 15 * s, 1, 6 * s); } c.closePath(); }
function wingMarks(c, id, B, s, fore) {
  const M = B.mark, E = B.edge;
  if (id === 'peacock') { if (fore) { ell(15 * s, -9 * s, 4.6 * s, 4 * s, '#f5d24a'); ell(15 * s, -9 * s, 3 * s, 2.6 * s, M); ell(15.5 * s, -9.5 * s, 1.2 * s, 1 * s, '#ffffff'); ell(8 * s, -6 * s, 2 * s, 1.4 * s, OUT); } else { ell(11 * s, 7 * s, 4.6 * s, 4.2 * s, OUT); ell(11 * s, 7 * s, 3 * s, 2.8 * s, M); ell(11.6 * s, 6.4 * s, 1 * s, 1 * s, '#ffffff'); } }
  else if (id === 'largewhite') { if (fore) { c.beginPath(); c.arc(21 * s, -13 * s, 8 * s, 0, Math.PI * 2); c.fillStyle = M; c.fill(); } }
  else if (id === 'meadowbrown') { if (fore) { ell(14 * s, -8 * s, 6 * s, 4.5 * s, M); ell(16 * s, -10 * s, 2.2 * s, 2.2 * s, OUT); ell(16.3 * s, -10.3 * s, 0.8 * s, 0.8 * s, '#ffffff'); } }
  else if (id === 'commonblue') { c.lineWidth = 2.2 * s; c.strokeStyle = M; fore ? forewing(c, s) : hindwing(c, s); c.stroke(); ell(5 * s, fore ? -3 * s : 4 * s, 5 * s, 3 * s, hexA('#3a5fc0', 0.5)); }
  else if (id === 'orangetip') { if (fore) { c.beginPath(); c.arc(21 * s, -12 * s, 11 * s, 0, Math.PI * 2); c.fillStyle = M; c.fill(); ell(10 * s, -6 * s, 1.4 * s, 1.4 * s, OUT); c.beginPath(); c.arc(22 * s, -13 * s, 3.5 * s, 0, Math.PI * 2); c.fillStyle = '#6a6a5a'; c.fill(); } else { ell(9 * s, 8 * s, 5 * s, 3 * s, hexA('#7a9a5a', 0.4)); } }
  else if (id === 'hollyblue') { if (fore) { c.beginPath(); c.arc(21 * s, -13 * s, 5 * s, 0, Math.PI * 2); c.fillStyle = M; c.fill(); } ell(5 * s, fore ? -3 * s : 4 * s, 5 * s, 3 * s, hexA('#ffffff', 0.35)); }
  else if (id === 'paintedlady') { if (fore) { c.beginPath(); c.arc(21 * s, -12 * s, 9 * s, 0, Math.PI * 2); c.fillStyle = M; c.fill(); [[18, -13], [20, -9], [16, -9.5]].forEach(([x, y]) => ell(x * s, y * s, 1.3 * s, 1.1 * s, '#ffffff')); ell(11 * s, -6 * s, 2.5 * s, 1.6 * s, M); } else { [[8, 9], [11, 10], [13.5, 9]].forEach(([x, y]) => ell(x * s, y * s, 1.1 * s, 1.1 * s, M)); } }
  else if (id === 'brimstone') { ell(fore ? 11 * s : 9 * s, fore ? -6 * s : 6 * s, 1.5 * s, 1.5 * s, M); }
  else if (id === 'swallowtail') { c.lineWidth = 1.4 * s; c.strokeStyle = M; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(2, 0); c.lineTo((fore ? 18 : 13) * s, (fore ? -14 + i * 4 : 3 + i * 3) * s); c.stroke(); } if (fore) { c.beginPath(); c.moveTo(1, -2); c.lineTo(9 * s, -10 * s); c.lineTo(5 * s, 0); c.closePath(); c.fillStyle = M; c.fill(); } else { ell(11 * s, 11 * s, 4 * s, 2 * s, E); ell(5 * s, 11 * s, 1.6 * s, 1.6 * s, '#d62828'); } }
  else if (id === 'angleshades') { c.beginPath(); c.moveTo(2 * s, -2 * s); c.lineTo(12 * s, 5 * s); c.lineTo(4 * s, 9 * s); c.closePath(); c.fillStyle = M; c.fill(); c.beginPath(); c.moveTo(6 * s, 1 * s); c.lineTo(15 * s, 10 * s); c.lineTo(13 * s, 13 * s); c.closePath(); c.fillStyle = '#e8b8a0'; c.fill(); }
}
// size is about the span in px / 46; flap 0 closed .. 1 open
export function butterfly(id, x, y, size, flap, rot) {
  const c = V.ctx, B = BUGS[id], moth = !!B.moth, s = 1;
  const open = moth ? 0.85 + flap * 0.15 : 0.12 + flap * 0.88;
  c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(size, size);
  ell(0, 4, 18 * open, 5, hexA('#1a0f08', 0.12));
  for (const sd of [-1, 1]) {
    c.save(); c.scale(sd * open, 1);
    hindwing(c, s, moth ? 'moth' : id); c.fillStyle = B.wing; c.fill();
    c.save(); hindwing(c, s, moth ? 'moth' : id); c.clip(); wingMarks(c, id, B, s, false); c.restore();
    hindwing(c, s, moth ? 'moth' : id); c.lineWidth = 1.6 / size; c.strokeStyle = OUT; c.stroke();
    forewing(c, s, moth); c.fillStyle = B.wing; c.fill();
    c.save(); forewing(c, s, moth); c.clip(); wingMarks(c, id, B, s, true); c.lineWidth = 1.2; c.strokeStyle = hexA(B.edge, 0.9); forewing(c, s, moth); c.stroke(); c.restore();
    forewing(c, s, moth); c.lineWidth = 1.6 / size; c.strokeStyle = OUT; c.stroke();
    c.restore();
  }
  // body and antennae
  ell(0, 2, 2.2, 9, moth ? '#6a4a30' : '#2a1f1a', 1.2); ell(0, -7, 2.4, 2.4, moth ? '#6a4a30' : '#2a1f1a', 1);
  if (!moth) { line(0, -8, -4, -16, 1, OUT); line(0, -8, 4, -16, 1, OUT); ell(-4, -16, 1.2, 1.2, OUT); ell(4, -16, 1.2, 1.2, OUT); }
  c.restore();
}

// ---------- the robin, the twig, the chrysalis ----------
// pose: 'land' (wings up), 'peck' (head down), 'stand'
export function robin(x, y, sc, pose, t) {
  const c = V.ctx; c.save(); c.translate(x, y); c.scale(sc, sc);
  ell(0, 16, 15, 5, hexA('#1a0f08', 0.25));
  const wing = pose === 'land' ? -0.9 + Math.sin(t * 40) * 0.5 : 0;
  // tail
  poly([[-3, 6], [3, 6], [5, 18], [-5, 18]], '#6a4428', 2);
  // wings
  [-1, 1].forEach((sd) => { c.save(); c.translate(sd * 8, -2); c.rotate(sd * wing); ell(sd * 6, 2, 8, 12, '#7a5030', 2); c.restore(); });
  ell(0, 0, 13, 15, '#8a5a3a', 2.4);
  const pk = pose === 'peck' ? 6 : 0;
  ell(0, 4 + pk * 0.3, 10, 10, '#f0e6d8'); // belly
  ell(0, -3 + pk, 9.5, 9, '#e8642a', 2); // the red breast and face
  ell(0, -10 + pk, 7.5, 6, '#8a5a3a', 2); // crown
  ell(-3.6, -6 + pk, 1.7, 1.7, OUT); ell(3.6, -6 + pk, 1.7, 1.7, OUT); ell(-3.3, -6.4 + pk, 0.6, 0.6, '#ffffff'); ell(3.9, -6.4 + pk, 0.6, 0.6, '#ffffff');
  poly([[-2, -3 + pk], [2, -3 + pk], [0, 2 + pk]], '#3a2a1a', 1.2);
  line(-4, 14, -5, 19, 1.6, '#5a3a2a'); line(4, 14, 5, 19, 1.6, '#5a3a2a');
  c.restore();
}
// the twig pokes in from the fence; side is the angle it points along
export function twig(x, y, ang, t, ready) {
  const c = V.ctx; c.save(); c.translate(x, y);
  if (ready) glow(0, 0, 26, '#fff3a0', 0.4 + Math.sin(t * 4) * 0.15);
  c.rotate(ang);
  c.lineCap = 'round'; line(-20, 0, 9, 0, 7, OUT); line(-20, 0, 9, 0, 4.5, '#8a5a34'); line(-4, 0, 3, -7, 4.5, OUT); line(-4, 0, 3, -7, 2.5, '#8a5a34');
  ell(5, -8, 3, 4, '#7fbf5a', 1.2, 0.6);
  ell(6, 0, 3.6, 3.2, '#ffffff', 1.2); // a silk pad
  c.restore();
}
export function chrysalis(x, y, bug, wob, crack, ang) {
  const c = V.ctx, B = BUGS[bug], col = B.spiny || B.moth ? '#a88a5a' : '#8fc25a';
  c.save(); c.translate(x, y); c.rotate((ang || 0) + Math.sin(wob * 30) * 0.18 * Math.min(1, wob));
  c.beginPath(); c.moveTo(0, -4); c.bezierCurveTo(9, -2, 9, 18, 0, 24); c.bezierCurveTo(-9, 18, -9, -2, 0, -4); c.closePath();
  c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  line(0, -2, 0, 21, 1, hexA(OUT, 0.3)); [[-3, 6], [3, 6], [-2.5, 11], [2.5, 11]].forEach(([dx, dy]) => ell(dx, dy, 1, 1, '#ffd84d'));
  if (crack > 0) { c.strokeStyle = '#fff7e8'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -2); c.lineTo(-2, 4 * crack); c.lineTo(1.5, 8 * crack); c.lineTo(-1, 13 * crack); c.stroke(); }
  c.restore();
}
export { hash };

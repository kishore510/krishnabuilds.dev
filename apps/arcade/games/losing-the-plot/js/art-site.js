// Phase 5's things at the far end of the plot: the perennials (rhubarb,
// asparagus, blackcurrants, the family apple tree) through their seasons,
// and the greenhouse with its four tomatoes. From above (plan units, PU a
// cell) and side-on (world units, ground at y 0, CU a cell).
import { P, PER_SLOTS, STRUCT, PERENNIALS } from './data.js';
import { OUT, ell, stroke, hash, mix, rrect } from './gfx.js';
import { perStage, perIn, settled } from './perennials.js';
import { tomatoStage } from './greenhouse.js';

const LEAF = '#5f8a34', LEAF2 = '#79a64e', STALK = '#c0485a';
// a perennial still settling in is drawn smaller
const sizeOf = (S, p) => (settled(S, p) ? 1 : 0.62 + 0.18 * Math.min(1, S.year - p.year));
// has the once-a-year crop been picked already?
const pickedOut = (p) => PERENNIALS[p.kind].once && p.picks > 0;

// ---------- from above ----------
export function perennialsAbove(c, S, PU, week, winter) {
  for (const sl of PER_SLOTS) {
    const x0 = sl.x0 * PU, y0 = sl.y0 * PU, w = (sl.x1 - sl.x0 + 1) * PU, h = (sl.y1 - sl.y0 + 1) * PU, cx = x0 + w / 2, cy = y0 + h / 2;
    const p = perIn(S, sl.id);
    // a bed of bare soil for each, dug or not
    rrect(c, x0 + 2, y0 + 2, w - 4, h - 4, 5); c.fillStyle = p ? (p.mulch > 0 ? '#3b2616' : P.soil) : mix(winter ? '#8a9a52' : P.grassDk, P.soil, 0.25); c.fill();
    if (!p) { c.setLineDash([3, 3]); stroke(c, 1.2, 'rgba(251,243,223,.75)'); c.setLineDash([]); continue; }
    stroke(c, 1.4);
    const st = perStage(p, week).id, k = sizeOf(S, p);
    if (p.weeds > 0.3) for (let i = 0; i < Math.round(p.weeds * 8); i++) ell(c, x0 + 4 + hash(i * 7 + sl.x0) * (w - 8), y0 + 4 + hash(i * 3 + sl.y0) * (h - 8), 2.2, 1.6, '#8aa04a', 0.6);
    if (p.kind === 'rhubarb') {
      if (st === 'dormant') { for (let i = 0; i < 3; i++) ell(c, cx - 5 + i * 5, cy + (i % 2) * 3 - 1, 2.6, 2.6, '#d0606a', 0.9); continue; }
      const r = (st === 'shoots' ? 6 : 11) * k, col = st === 'autumn' ? '#a8a040' : LEAF;
      for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; ell(c, cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, r * 0.62, r * 0.48, i % 2 ? col : mix(col, '#ffffff', 0.18), 1.1, a); }
      ell(c, cx, cy, 2.2, 2.2, STALK, 0.8);
    } else if (p.kind === 'asparagus') {
      for (let i = 0; i < 9; i++) {
        const px = x0 + 6 + i * ((w - 12) / 8), py = cy + (hash(i + 3) - 0.5) * 4;
        if (st === 'dormant') { ell(c, px, py, 1.4, 1.4, '#8a6a4a'); continue; }
        if (st === 'spears') { ell(c, px, py, 1.8, 1.8, '#7a9a4a', 0.8); continue; }
        ell(c, px, py, 5 * k, 4 * k, st === 'autumn' ? '#d9c050' : i % 2 ? LEAF2 : '#9cc070', 0.6);
      }
    } else if (p.kind === 'currant') {
      const r = 11 * k;
      if (st === 'dormant') { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 1.05; c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } stroke(c, 1.6, '#7a5a3a'); continue; }
      ell(c, cx, cy, r, r, st === 'autumn' ? '#b0a040' : LEAF, 1.4);
      for (let i = 0; i < 5; i++) ell(c, cx + Math.cos(i * 1.4) * r * 0.5, cy + Math.sin(i * 1.4) * r * 0.5, r * 0.38, r * 0.3, LEAF2);
      if ((st === 'fruit' && !pickedOut(p)) || st === 'green') for (let i = 0; i < 7; i++) ell(c, cx + Math.cos(i * 2.1) * r * 0.6, cy + Math.sin(i * 2.1) * r * 0.6, 1.6, 1.6, st === 'fruit' ? '#2a1830' : '#a8c060', 0.5);
      if (st === 'flower') for (let i = 0; i < 6; i++) ell(c, cx + Math.cos(i * 2.1) * r * 0.6, cy + Math.sin(i * 2.1) * r * 0.6, 1.4, 1.4, '#d8d070', 0.4);
    } else {
      // the apple tree's crown from above
      const r = 17 * k;
      ell(c, cx + 3, cy + 3, r, r * 0.9, 'rgba(0,0,0,.18)');
      if (st === 'dormant') { c.beginPath(); for (let i = 0; i < 7; i++) { const a = i * 0.9; c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9); } stroke(c, 2.4, '#6a4a2a'); ell(c, cx, cy, 3, 3, '#6a4a2a', 1); continue; }
      ell(c, cx, cy, r, r * 0.9, st === 'autumn' ? '#b09a40' : LEAF, 1.6);
      for (let i = 0; i < 6; i++) ell(c, cx + Math.cos(i * 1.05) * r * 0.5, cy + Math.sin(i * 1.05) * r * 0.45, r * 0.4, r * 0.32, i % 2 ? LEAF2 : '#6f9a3f');
      const dot = st === 'blossom' ? '#f6d6dc' : st === 'fruitlet' ? '#a8c060' : st === 'fruit' && !pickedOut(p) ? '#c8402a' : null;
      if (dot) for (let i = 0; i < 9; i++) ell(c, cx + Math.cos(i * 2.4) * r * (0.3 + hash(i) * 0.5), cy + Math.sin(i * 2.4) * r * 0.75 * (0.3 + hash(i) * 0.5), 2, 2, dot, 0.6);
    }
  }
}
export function greenhouseAbove(c, S, PU) {
  if (!S.built?.greenhouse) return;
  const k = STRUCT.greenhouse, x = k.x0 * PU, y = k.y0 * PU, w = (k.x1 - k.x0 + 1) * PU, h = (k.y1 - k.y0 + 1) * PU;
  c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x + 4, y + 4, w, h);
  c.beginPath(); c.rect(x, y, w, h); c.fillStyle = '#e8f2ee'; c.fill(); stroke(c, 2.2);
  // tomatoes seen through the glass, on the far border
  (S.gh?.plants || []).forEach((t, i) => {
    const px = x + 12 + i * ((w - 24) / 3), py = y + h - 13, st = tomatoStage(t).id;
    ell(c, px, py, 7, 7, st === 'over' ? '#6a6a3a' : LEAF, 1.1);
    if (st === 'ripe') { ell(c, px - 2, py - 2, 2.2, 2.2, '#d83a2a', 0.6); ell(c, px + 3, py + 1, 2.2, 2.2, '#d83a2a', 0.6); }
    else if (st === 'green') ell(c, px + 1, py, 2, 2, '#a8c060', 0.5);
  });
  // glazing bars and the ridge
  c.fillStyle = 'rgba(207,230,234,.55)'; c.fillRect(x + 2, y + 2, w - 4, h - 4);
  for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(x + (w * i) / 5, y + 1); c.lineTo(x + (w * i) / 5, y + h - 1); stroke(c, 1, '#6a7a78'); }
  c.beginPath(); c.moveTo(x + 1, y + h / 2); c.lineTo(x + w - 1, y + h / 2); stroke(c, 2.2, '#6a7a78');
}

// ---------- side-on ----------
// what stands in this row at the far end, drawn behind the slice
export function perennialsSide(c, S, row, week, t, calm) {
  for (const sl of PER_SLOTS) {
    if (row < sl.y0 || row > sl.y1) continue;
    const p = perIn(S, sl.id), x0 = sl.x0 * 90, x1 = (sl.x1 + 1) * 90, cx = (x0 + x1) / 2;
    if (!p) { siteSide(c, x0 + 14, x1 - 14); continue; }
    const st = perStage(p, week).id, k = sizeOf(S, p), sway = calm ? 0 : Math.sin(t * 1.3 + sl.x0) * 2;
    c.beginPath(); c.ellipse(cx, 2, (x1 - x0) / 2 - 10, 9, 0, 0, Math.PI * 2); c.fillStyle = p.mulch > 0 ? '#3b2616' : '#5a3a22'; c.fill();
    if (p.weeds > 0.3) weedsSide(c, x0 + 16, x1 - 16, p.weeds, sl.x0);
    if (p.kind === 'rhubarb') rhubarbSide(c, cx, st, k, sway);
    else if (p.kind === 'asparagus') asparagusSide(c, x0 + 20, x1 - 20, st, k, sway);
    else if (p.kind === 'currant') currantSide(c, cx, st, k, pickedOut(p));
    else appleSide(c, cx, st, k, pickedOut(p), sway);
  }
}
// an empty bed waiting for a perennial: a pegged-out square
function siteSide(c, x0, x1) {
  c.beginPath(); c.ellipse((x0 + x1) / 2, 2, (x1 - x0) / 2, 7, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(90,58,34,.45)'; c.fill();
  for (const x of [x0, x1]) { c.beginPath(); c.moveTo(x, 4); c.lineTo(x, -26); stroke(c, 4.5); stroke(c, 2.5, P.wood); }
  c.beginPath(); c.moveTo(x0, -22); c.lineTo(x1, -22); c.setLineDash([6, 5]); stroke(c, 1.4, '#f3f0e6'); c.setLineDash([]);
}
function weedsSide(c, x0, x1, n, seed) {
  for (let i = 0; i < Math.round(n * 10); i++) {
    const x = x0 + hash(i * 5 + seed) * (x1 - x0), h = 14 + hash(i * 3 + seed) * 22;
    c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 4, -h * 0.6, x + 8 * (hash(i) - 0.5), -h); stroke(c, 3, OUT); stroke(c, 1.8, '#8aa04a');
  }
}
function rhubarbSide(c, x, st, k, sway) {
  if (st === 'dormant') { ell(c, x, -6, 26 * k, 10, '#b0485a', 1.6); for (let i = 0; i < 3; i++) ell(c, x - 12 + i * 12, -14, 5, 7, '#d0606a', 1.2); return; }
  const n = st === 'shoots' ? 3 : 5, L = (st === 'shoots' ? 40 : 82) * k, col = st === 'autumn' ? '#a8a040' : LEAF;
  for (let i = 0; i < n; i++) {
    const a = -1.1 + i * (2.2 / (n - 1 || 1)), l = L * (0.85 + hash(i + x) * 0.3), tx = x + Math.sin(a) * l * 0.7 + sway, ty = -l * 0.85;
    c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + Math.sin(a) * l * 0.4, -l * 0.6, tx, ty); stroke(c, 6.5 * k, OUT); stroke(c, 4.2 * k, STALK);
    ell(c, tx + Math.sin(a) * 6, ty - 6, 30 * k, 18 * k, i % 2 ? col : mix(col, '#ffffff', 0.15), 2, a * 0.5);
    if (st !== 'shoots') { c.beginPath(); c.moveTo(tx - 18 * k, ty - 6); c.lineTo(tx + 18 * k, ty - 8); stroke(c, 1, mix(col, '#000000', 0.25)); }
  }
}
function asparagusSide(c, x0, x1, st, k, sway) {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i / (n - 1)) * (x1 - x0);
    if (st === 'dormant') { ell(c, x, -2, 7, 3, '#8a6a4a', 1); continue; }
    if (st === 'spears') { const h = (18 + hash(i * 3) * 26) * k; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, -h); stroke(c, 7, OUT); stroke(c, 4.6, '#7a9a4a'); ell(c, x, -h, 3.6, 5, '#8a6a9a', 1.2); continue; }
    // the ferns: tall and feathery
    const h = (110 + hash(i * 5) * 40) * k, col = st === 'autumn' ? '#d9c050' : '#8cbc60';
    c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + sway, -h * 0.5, x + sway * 2, -h); stroke(c, 3, OUT); stroke(c, 1.8, mix(col, '#000000', 0.2));
    for (let j = 0; j < 7; j++) { const yy = -h * (0.3 + j * 0.1), w = 16 * (1 - j * 0.1); ell(c, x + sway * (0.5 + j * 0.2), yy, w, 7, j % 2 ? col : mix(col, '#ffffff', 0.2), 0.8); }
  }
}
function currantSide(c, x, st, k, picked) {
  c.beginPath(); for (let i = 0; i < 7; i++) { const a = -1 + i * 0.33; c.moveTo(x, 0); c.lineTo(x + Math.sin(a) * 66 * k, -Math.cos(a) * 88 * k); } stroke(c, 3.6, OUT); stroke(c, 2, '#7a5a3a');
  if (st === 'dormant') { for (let i = 0; i < 7; i++) { const a = -1 + i * 0.33; ell(c, x + Math.sin(a) * 66 * k, -Math.cos(a) * 88 * k, 3, 3.6, '#9a6a4a', 1); } return; }
  const col = st === 'autumn' ? '#b0a040' : LEAF;
  for (let i = 0; i < 14; i++) ell(c, x + (hash(i * 3 + x) - 0.5) * 110 * k, (-30 - hash(i * 7 + x) * 60) * k, 11 * k, 9 * k, i % 2 ? col : mix(col, '#ffffff', 0.15), 1.4);
  const dot = st === 'flower' ? '#d8d070' : st === 'green' ? '#a8c060' : st === 'fruit' && !picked ? '#2a1830' : null;
  if (dot) for (let s = 0; s < 6; s++) {
    const sx = x + (hash(s * 5 + x) - 0.5) * 80 * k, sy = (-24 - hash(s * 11) * 50) * k;
    for (let j = 0; j < 5; j++) ell(c, sx + j * 1.5, sy + j * 4.2, 3, 3, dot, 1);
  }
}
function appleSide(c, x, st, k, picked, sway) {
  const H = 250 * k, R = 92 * k;
  // a short trunk, three main limbs
  c.beginPath(); c.moveTo(x - 9 * k, 0); c.lineTo(x - 7 * k, -H * 0.42); c.lineTo(x + 7 * k, -H * 0.42); c.lineTo(x + 9 * k, 0); c.closePath(); c.fillStyle = '#6a4a2a'; c.fill(); stroke(c, 2.2);
  c.beginPath(); for (const a of [-0.8, 0, 0.8]) { c.moveTo(x, -H * 0.4); c.lineTo(x + Math.sin(a) * R * 0.8 + sway * 0.5, -H * 0.4 - Math.cos(a) * R * 0.9); } stroke(c, 7 * k, OUT); stroke(c, 4.6 * k, '#6a4a2a');
  // a stake and tie while it is young
  if (k < 1) { c.beginPath(); c.moveTo(x + 16, 0); c.lineTo(x + 16, -H * 0.55); stroke(c, 4, OUT); stroke(c, 2.4, P.wood); }
  if (st === 'dormant') return;
  const col = st === 'autumn' ? '#b09a40' : LEAF, cy = -H * 0.66;
  for (let i = 0; i < 11; i++) { const a = i * 0.57; ell(c, x + Math.cos(a) * R * 0.62 + sway, cy + Math.sin(a) * R * 0.42, R * 0.42, R * 0.32, i % 2 ? col : mix(col, '#ffffff', 0.14), 1.8); }
  ell(c, x + sway, cy, R * 0.5, R * 0.36, mix(col, '#ffffff', 0.1));
  const dot = st === 'blossom' ? '#f6d6dc' : st === 'fruitlet' ? '#a8c060' : null;
  if (dot) for (let i = 0; i < 14; i++) ell(c, x + (hash(i * 3) - 0.5) * R * 1.4 + sway, cy + (hash(i * 7) - 0.5) * R * 0.75, st === 'blossom' ? 4 : 4.5, st === 'blossom' ? 4 : 4.5, dot, 1);
  if (st === 'fruit' && !picked) for (let i = 0; i < 12; i++) { const ax = x + (hash(i * 3) - 0.5) * R * 1.3 + sway, ay = cy + (hash(i * 7) - 0.3) * R * 0.7; ell(c, ax, ay, 8, 8, i % 3 ? '#c8402a' : '#d8a03a', 1.4); }
}

// the greenhouse, where the slice passes through it: glass you see into
export function greenhouseSide(c, S, row, t, calm) {
  const k = STRUCT.greenhouse;
  if (!S.built?.greenhouse || row < k.y0 || row > k.y1) return;
  const x0 = k.x0 * 90 + 8, x1 = (k.x1 + 1) * 90 - 8, wall = -150, ridge = -225, mid = (x0 + x1) / 2;
  // floor and the far border
  c.fillStyle = '#7a5a3a'; c.fillRect(x0, -4, x1 - x0, 8);
  // tomatoes on canes, in the border along the back
  (S.gh?.plants || []).forEach((tm, i) => tomatoSide(c, x0 + 52 + i * ((x1 - x0 - 104) / 3), tm, calm ? 0 : Math.sin(t + i) * 1.5));
  // glass: a pale wash with frames
  c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0, wall); c.lineTo(mid, ridge); c.lineTo(x1, wall); c.lineTo(x1, 0); c.closePath();
  c.fillStyle = 'rgba(214,236,238,.38)'; c.fill(); stroke(c, 3);
  c.beginPath(); for (let i = 1; i < 5; i++) { const x = x0 + ((x1 - x0) * i) / 5; c.moveTo(x, 0); c.lineTo(x, x < mid ? wall - (wall - ridge) * ((x - x0) / (mid - x0)) : wall - (wall - ridge) * ((x1 - x) / (x1 - mid))); } c.moveTo(x0, wall); c.lineTo(x1, wall); stroke(c, 2, '#5a6a68');
  // a highlight on the panes
  c.beginPath(); c.moveTo(x0 + 18, -20); c.lineTo(x0 + 50, -110); stroke(c, 5, 'rgba(255,255,255,.45)');
  // the door
  rrect(c, mid - 28, -132, 56, 132, 3); stroke(c, 2.4, '#5a6a68');
}
function tomatoSide(c, x, tm, sway) {
  const st = tomatoStage(tm).id, h = Math.min(150, 50 + tm.gdd * 0.12);
  c.beginPath(); c.moveTo(x + 8, 2); c.lineTo(x + 8, -h - 10); stroke(c, 4, OUT); stroke(c, 2.4, P.wood);
  const dead = st === 'over', col = dead ? '#6a6a3a' : tm.dry > 1 ? '#8aa040' : LEAF;
  c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 4 + sway, -h * 0.5, x + sway, -h); stroke(c, 4.4, OUT); stroke(c, 2.6, col);
  for (let j = 0; j < 6; j++) { const yy = -h * (0.2 + j * 0.14), s = j % 2 ? 1 : -1; ell(c, x + s * 14 + sway, yy, 13, 7, col, 1.2, s * 0.4); }
  if (st === 'flower') for (let j = 0; j < 3; j++) ell(c, x + 6 + sway, -h * (0.4 + j * 0.15), 3, 3, '#f2d23a', 0.8);
  if (st === 'green' || st === 'ripe') for (let j = 0; j < 3; j++) for (let q = 0; q < 3; q++) ell(c, x - 6 + q * 7 + sway, -h * (0.3 + j * 0.18) + q * 3, 5.5, 5.5, st === 'ripe' && (j + q) % 3 !== 2 ? '#d83a2a' : '#9ac050', 1.1);
}

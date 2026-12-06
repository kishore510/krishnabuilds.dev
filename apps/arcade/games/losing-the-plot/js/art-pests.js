// Pests, protection and wildlife, drawn side-on (world units: ground at y 0,
// up negative) and from above for the plan view. Damage is painted onto a
// plant's cached sprite: holes punched right through the leaves, blight's
// brown blotches and mildew's white dust only where there is leaf, carrot
// fly's rusty tunnels on the root, clubroot's swellings. The rest (slugs,
// caterpillars, blackfly, nets, fleece, traps, the pond, the log pile, the
// flower strip, frogs, a hedgehog, pigeons and butterflies) is drawn live.
import { P } from './data.js';
import { OUT, ell, stroke, mix, hash, lerp } from './gfx.js';
import { U, BU } from './art.js';

// ---------- damage painted into a plant's sprite ----------
// called inside the sprite, after the plant is drawn at the origin; bw, bh
// the sprite's half width and height above the ground
export function pestSkin(c, p, bw, bh, h) {
  const top = Math.max(16, h), w = Math.min(bw * 0.9, Math.max(14, top * 0.6));
  if (p.hit > 0.08) {
    // holes punched through the leaves, ringed with a thin brown edge
    const n = Math.round(4 + p.hit * 26);
    c.save(); c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < n; i++) { const x = (hash(p.v + i * 3.1) - 0.5) * 2 * w, y = -top * (0.12 + hash(p.v * 1.7 + i) * 0.85), r = 1.6 + hash(i + p.v) * 2.6 * (0.6 + p.hit); ell(c, x, y, r + 1, r * 0.8 + 1, '#6a5a2a'); }
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < n; i++) { const x = (hash(p.v + i * 3.1) - 0.5) * 2 * w, y = -top * (0.12 + hash(p.v * 1.7 + i) * 0.85), r = 1.6 + hash(i + p.v) * 2.6 * (0.6 + p.hit); ell(c, x, y, r, r * 0.8, '#000'); }
    c.restore();
  }
  if (p.blight > 0 || p.mildew > 0) {
    c.save(); c.globalCompositeOperation = 'source-atop';
    if (p.blight > 0) {
      const n = Math.round(6 + p.blight * 40);
      for (let i = 0; i < n; i++) { const x = (hash(p.v * 3 + i) - 0.5) * 2 * w * 1.1, y = -top * (0.05 + hash(p.v + i * 5.3) * 0.95), r = 3 + hash(i * 7 + p.v) * 7 * (0.5 + p.blight); ell(c, x, y, r, r * 0.7, hash(i) < 0.6 ? '#5a3a1e' : '#7a5a2a', 0, hash(i + 3)); }
      // a pale rim of spores round the patches
      c.globalAlpha = 0.5; for (let i = 0; i < n / 2; i++) ell(c, (hash(p.v * 3 + i) - 0.5) * 2 * w * 1.1 + 4, -top * (0.05 + hash(p.v + i * 5.3) * 0.95) + 2, 2, 1.4, '#e8e2c8');
      c.globalAlpha = 1;
    }
    if (p.mildew > 0) {
      c.globalAlpha = Math.min(0.85, 0.3 + p.mildew * 0.6);
      for (let i = 0; i < 40 + p.mildew * 60; i++) ell(c, (hash(p.v + i * 1.3) - 0.5) * 2 * bw, -bh * hash(p.v * 2 + i * 0.7), 2 + hash(i) * 4, 1.5 + hash(i * 2) * 3, '#f3f0e6');
      c.globalAlpha = 1;
    }
    c.restore();
  }
}
// damage on the roots: carrot fly tunnels, clubroot galls, blighted tubers
export function rootSkin(c, p, rw, rh) {
  if (p.fly > 0) {
    c.save(); c.globalCompositeOperation = 'source-atop';
    const n = Math.round(3 + p.fly * 10);
    for (let i = 0; i < n; i++) {
      const y = (4 + hash(p.v + i) * 30) * BU, x = (hash(p.v * 2 + i) - 0.5) * 10;
      c.beginPath(); c.moveTo(x - 4, y); c.quadraticCurveTo(x, y + 4 + hash(i) * 6, x + 5, y + 2); stroke(c, 2.4, '#8a4a1e');
      ell(c, x + 5, y + 2, 1.4, 1.4, '#5a2a10');
    }
    c.restore();
  }
  if (p.club) {
    // swollen, knobbly galls where the fine roots should be
    for (let i = 0; i < 6; i++) { const x = (hash(p.v + i * 2.3) - 0.5) * 30, y = (6 + hash(p.v * 3 + i) * 18) * BU, r = 6 + hash(i + p.v) * 7; ell(c, x, y, r, r * 0.75, i % 2 ? '#e6dcb8' : '#d8cc9e', 1.3, hash(i)); ell(c, x - r * 0.3, y - r * 0.2, r * 0.25, r * 0.2, '#f3ecd2'); }
  }
  if (p.tuberRot) {
    c.save(); c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 18; i++) ell(c, (hash(p.v + i) - 0.5) * rw * 1.6, (8 + hash(i * 3 + p.v) * 28) * BU, 4 + hash(i) * 5, 3, '#4a2e1a');
    c.restore();
  }
  void rh;
}

// ---------- live: creatures and kit on a plant ----------
// caterpillars on brassica leaves, blackfly on a bean's tip, a slug collar,
// the pinched-out tip
export function bugsOn(c, p, h, t, calm) {
  if (p.cats > 0) {
    const n = Math.min(8, p.cats);
    for (let i = 0; i < n; i++) {
      const x = (hash(p.v + i * 4.1) - 0.5) * Math.max(24, h * 0.9), y = -h * (0.35 + hash(p.v * 3 + i) * 0.5), wig = calm ? 0 : Math.sin(t * 2 + i) * 1.2;
      caterpillar(c, x, y, hash(i + p.v) < 0.5 ? 1 : -1, wig);
    }
  }
  if (p.aph > 0.05) {
    const n = Math.round(6 + p.aph * 34);
    for (let i = 0; i < n; i++) ell(c, (hash(p.v + i) - 0.5) * 5, -h + 2 + hash(i * 3 + p.v) * Math.min(h * 0.35, 30 + p.aph * 30), 1.4, 1.2, i % 4 ? '#1e1a1c' : '#3a3438', 0);
    if (p.aph > 0.5) for (let i = 0; i < 3; i++) ell(c, (hash(p.v * 7 + i) - 0.5) * 10, -h * 0.7 + i * 8, 2.4, 1.6, 'rgba(240,230,200,.8)');
  }
  if (p.collar) { ell(c, 0, -1, 13, 3.4, '#c9a46a', 1.3); ell(c, 0, -2, 7, 1.8, mix('#c9a46a', '#ffffff', 0.3)); }
}
export function caterpillar(c, x, y, dir, wig = 0) {
  c.beginPath(); c.moveTo(x - 5 * dir, y + wig * 0.4);
  for (let i = 1; i <= 5; i++) c.lineTo(x - 5 * dir + i * 2.4 * dir, y + Math.sin(i * 1.2 + wig) * 1.1);
  stroke(c, 4.6, OUT); stroke(c, 2.8, '#7fae3a');
  c.beginPath(); c.moveTo(x - 5 * dir, y); c.lineTo(x + 7 * dir, y); stroke(c, 0.7, '#e8d24a');
  ell(c, x + 7 * dir, y, 1.7, 1.7, '#5f8a2a', 0.8);
}
// a slug (or a snail) on the soil, nosing along
export function slug(c, x, y, s, t, calm) {
  const dir = s.v % 2 ? 1 : -1, crawl = calm ? 0 : Math.sin(t * 1.6 + s.v) * 0.8;
  c.save(); c.translate(x, y); c.scale(dir, 1);
  if (s.snail) {
    ell(c, 0, -3, 11, 3.6, '#9a8a6a', 1.3);
    ell(c, 9 + crawl, -6, 2.4, 3.6, '#9a8a6a', 1.1);
    c.beginPath(); c.moveTo(10 + crawl, -9); c.lineTo(12 + crawl, -15); c.moveTo(8 + crawl, -9); c.lineTo(8.5 + crawl, -14); stroke(c, 1.1);
    ell(c, -2, -12, 8.6, 8, '#b98a4a', 1.6); c.beginPath(); c.arc(-2, -12, 4.6, 0.3, Math.PI * 1.7); stroke(c, 1.4, '#7a5428'); ell(c, -1, -12, 1.6, 1.6, '#7a5428');
  } else {
    c.beginPath(); c.moveTo(-14, -1); c.quadraticCurveTo(-4, -9 - crawl, 8 + crawl, -6); c.quadraticCurveTo(14 + crawl, -4, 13 + crawl, -1); c.closePath();
    c.fillStyle = '#5a4a3a'; c.fill(); stroke(c, 1.5);
    ell(c, 1, -5, 5.4, 2.6, '#6e5c48'); // the mantle
    c.beginPath(); c.moveTo(11 + crawl, -5); c.lineTo(14 + crawl, -11); c.moveTo(9 + crawl, -5); c.lineTo(10 + crawl, -9); stroke(c, 1.1);
    c.beginPath(); c.moveTo(-14, -1); c.lineTo(-24, 0); stroke(c, 1.4, 'rgba(230,230,240,.7)'); // the silver trail
  }
  c.restore();
}

// ---------- live: covers over a row ----------
// hoops along the row at every metre, then netting (a mesh) or fleece (a
// pale sheet you can half see through)
export function cover(c, x0, x1, kind, hgt, t, calm) {
  const H = hgt, sway = calm ? 0 : Math.sin(t * 1.2) * 1.5;
  const prof = (x) => { const u = (x - x0) / Math.max(1, x1 - x0); return -H * Math.min(1, Math.sin(Math.PI * Math.min(1, Math.max(0, u * 6, (1 - u) * 6))) * 0.25 + 0.75); };
  // hoops
  for (let x = x0 + 10; x < x1; x += 90) { c.beginPath(); c.moveTo(x - 4, 2); c.quadraticCurveTo(x, -H * 1.35, x + 4, 2); stroke(c, 3.4, OUT); stroke(c, 1.8, kind === 'net' ? '#4f7a5a' : '#d8d8d0'); }
  // the cover's outline over the hoops
  c.beginPath(); c.moveTo(x0, 4);
  for (let x = x0; x <= x1; x += 15) c.lineTo(x, prof(x) + Math.sin(x * 0.05 + t) * (calm ? 0 : 0.6) + sway * 0.2);
  c.lineTo(x1, 4); c.closePath();
  if (kind === 'fleece') {
    c.fillStyle = 'rgba(246,244,236,.62)'; c.fill(); stroke(c, 2, 'rgba(43,26,16,.85)');
    c.save(); c.clip(); c.globalAlpha = 0.35;
    for (let x = x0 + 20; x < x1; x += 34) { c.beginPath(); c.moveTo(x, -H * 0.9); c.quadraticCurveTo(x + 8, -H * 0.4, x + 2, 2); stroke(c, 1.2, '#b9b4a6'); }
    c.restore();
  } else {
    c.fillStyle = 'rgba(79,122,90,.12)'; c.fill(); stroke(c, 2, OUT);
    c.save(); c.clip(); c.globalAlpha = 0.55;
    c.beginPath();
    for (let x = x0 - H; x < x1 + H; x += 9) { c.moveTo(x, 4); c.lineTo(x + H * 1.1, -H * 1.1); c.moveTo(x, -H * 1.1); c.lineTo(x + H * 1.1, 4); }
    stroke(c, 0.8, '#2f5038');
    c.restore();
  }
  // weighted down at the ends with a brick
  for (const x of [x0 + 6, x1 - 6]) { c.beginPath(); c.rect(x - 9, -6, 18, 8); c.fillStyle = '#b05a3a'; c.fill(); stroke(c, 1.4); }
}
// a beer trap, cut away: a pot sunk to its rim, beer and a few drowned slugs
export function trap(c, x, tr) {
  const w = 26, d = 26;
  c.beginPath(); c.moveTo(x - w / 2, -3); c.lineTo(x - w / 2 + 3, d); c.lineTo(x + w / 2 - 3, d); c.lineTo(x + w / 2, -3);
  c.fillStyle = '#d9d4c4'; c.fill(); stroke(c, 1.8);
  if (tr.beer > 0) { const lv = tr.beer >= 2 ? 6 : 13; c.beginPath(); c.rect(x - w / 2 + 3, lv, w - 6, d - lv - 1); c.fillStyle = '#c98a2a'; c.fill(); c.beginPath(); c.moveTo(x - w / 2 + 3, lv); c.lineTo(x + w / 2 - 3, lv); stroke(c, 1.2, '#f3e2b0'); }
  for (let i = 0; i < Math.min(3, Math.floor((tr.caught || 0) / 4)); i++) ell(c, x - 6 + i * 6, d - 5 - i * 2, 4.6, 1.8, '#5a4a3a', 0.9);
  c.beginPath(); c.moveTo(x - w / 2 - 2, -3); c.lineTo(x + w / 2 + 2, -3); stroke(c, 2.6);
}

// ---------- the wild corners, side-on ----------
// the pond: a dished hole cut away, water, a liner edge, reeds and a frog
export function pondSide(c, x0, x1, t, frogs, calm, winter) {
  const d = 22 * BU, mid = (x0 + x1) / 2;
  c.beginPath(); c.moveTo(x0, 0); c.bezierCurveTo(x0 + 40, d * 0.9, x1 - 40, d * 1.1, x1, 0); c.closePath();
  c.fillStyle = '#2f3a44'; c.fill(); // the liner
  c.beginPath(); c.moveTo(x0 + 6, 4); c.bezierCurveTo(x0 + 44, d * 0.86, x1 - 44, d * 1.04, x1 - 6, 4); c.closePath();
  const g = c.createLinearGradient(0, 0, 0, d); g.addColorStop(0, winter ? '#8fb3c0' : '#6fa6b8'); g.addColorStop(1, '#2f5a6a');
  c.fillStyle = g; c.fill();
  c.beginPath(); c.moveTo(x0, 0); c.bezierCurveTo(x0 + 40, d * 0.9, x1 - 40, d * 1.1, x1, 0); stroke(c, 2.4);
  // the water line, and weed and a stone at the bottom
  c.beginPath(); c.moveTo(x0 + 8, 6); for (let x = x0 + 8; x < x1 - 8; x += 12) c.lineTo(x, 6 + Math.sin(x * 0.08 + (calm ? 0 : t * 1.4)) * 1.4); stroke(c, 1.6, '#cfe6ea');
  for (let i = 0; i < 5; i++) { const x = lerp(x0 + 40, x1 - 40, hash(i * 3.3)); c.beginPath(); c.moveTo(x, d * 0.9); c.quadraticCurveTo(x + 8, d * 0.55, x + (calm ? 0 : Math.sin(t + i) * 4), d * 0.3); stroke(c, 2.4, '#3f7a4a'); }
  ell(c, mid + 30, d * 0.92, 16, 8, '#7a7a74', 1.4);
  // reeds and a flat stone at the edge
  for (let i = 0; i < 7; i++) { const x = x1 - 26 + i * 4, hh = 70 + hash(i) * 50; c.beginPath(); c.moveTo(x, 2); c.quadraticCurveTo(x + 2, -hh * 0.5, x + (calm ? 0 : Math.sin(t * 1.3 + i) * 3) + 4, -hh); stroke(c, 3.2, OUT); stroke(c, 1.8, winter ? '#a8a05a' : '#6f9a3f'); }
  if (!winter) { ell(c, x1 - 14, -96, 3, 9, '#7a4a2a', 1.2); }
  ell(c, x0 + 22, -2, 26, 7, '#9a9488', 1.6);
  if (frogs) frog(c, x0 + 26, -9, t, calm);
  if (frogs > 1) frog(c, mid - 20, 4, t + 2, calm, true);
}
export function frog(c, x, y, t, calm, swim = false) {
  const gulp = calm ? 0 : Math.max(0, Math.sin(t * 2.3)) * 1.4;
  c.save(); c.translate(x, y);
  if (swim) { ell(c, 0, 0, 9, 4, '#5f8a3a', 1.3); ell(c, -4, -2, 2.2, 2.2, '#e8d24a', 0.9); ell(c, -4, -2, 1, 1, OUT); c.restore(); return; }
  ell(c, 2, 0, 11, 6, '#6f9a3f', 1.5);
  ell(c, -6, -3, 6, 5 + gulp * 0.3, '#7fae4e', 1.4);
  ell(c, -7, 2 + gulp, 4, 2 + gulp, '#e8e2a0', 0.9);
  ell(c, -6, -8, 2.6, 2.6, '#e8d24a', 1.1); ell(c, -6.4, -8, 1.2, 1.4, OUT);
  c.beginPath(); c.moveTo(10, 2); c.quadraticCurveTo(14, 6, 8, 6); stroke(c, 2.6, OUT); stroke(c, 1.4, '#6f9a3f');
  c.restore();
}
// the log pile: rounds of wood stacked, with the hedgehog's nose at a gap
export function logsSide(c, x0, x1, hog, awake, t, calm) {
  const w = x1 - x0;
  const logs = [[0.2, 0, 22], [0.5, 0, 24], [0.8, 0, 21], [0.35, 1, 20], [0.65, 1, 22], [0.5, 2, 18]];
  for (const [u, row, r] of logs) {
    const x = x0 + u * w, y = -r - row * 34;
    ell(c, x, y, r, r, '#a8743f', 2);
    ell(c, x, y, r * 0.66, r * 0.66, '#c9935a', 1); ell(c, x, y, r * 0.3, r * 0.3, '#d9a870', 0.8);
    c.beginPath(); c.moveTo(x + r * 0.2, y - r * 0.2); c.lineTo(x + r * 0.6, y - r * 0.5); stroke(c, 1, P.woodDk);
  }
  // moss and a fern
  ell(c, x0 + w * 0.3, -60, 10, 4, '#7fa646', 1);
  for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x1 - 8, 0); c.quadraticCurveTo(x1 + 10 + i * 4, -30 - i * 10, x1 + 24 + i * 6, -20 - i * 12); stroke(c, 3, OUT); stroke(c, 1.6, '#5f8a34'); }
  if (hog && awake) {
    const peek = calm ? 0.6 : 0.5 + 0.5 * Math.sin(t * 0.7);
    const hx = x0 + w * 0.36 + peek * 14, hy = -10;
    // spines, then a pointy face and a shiny black nose
    c.beginPath(); for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI * 0.9; c.moveTo(hx - 8 + Math.cos(a) * 9, hy + Math.sin(a) * 9); c.lineTo(hx - 8 + Math.cos(a) * 17, hy + Math.sin(a) * 15); } stroke(c, 3, OUT); stroke(c, 1.6, '#8a6a4a');
    ell(c, hx - 8, hy, 12, 9, '#7a5a3a', 1.6);
    c.beginPath(); c.moveTo(hx, hy - 7); c.quadraticCurveTo(hx + 14, hy - 2, hx + 18, hy + 3); c.quadraticCurveTo(hx + 6, hy + 8, hx - 2, hy + 6); c.closePath(); c.fillStyle = '#c9a47a'; c.fill(); stroke(c, 1.5);
    ell(c, hx + 18, hy + 3, 2.4, 2.2, OUT); ell(c, hx + 7, hy - 2, 1.4, 1.6, OUT);
  }
}
// the flower strip: pot marigolds and blue phacelia, hoverflies when in bloom
export function flowersSide(c, x0, x1, bloom, t, calm, season) {
  const winter = season === 'winter';
  for (let i = 0; i < 9; i++) {
    const x = lerp(x0 + 8, x1 - 8, (i + hash(i * 3.3)) / 9), hh = (winter ? 12 : bloom ? 46 : 26) * U * (0.6 + hash(i) * 0.5);
    const sw = calm ? 0 : Math.sin(t * 1.5 + i) * 3;
    c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 2, -hh * 0.5, x + sw, -hh); stroke(c, 3.2, OUT); stroke(c, 1.8, winter ? '#8a8a4a' : '#6f9a3f');
    for (let j = 0; j < 3; j++) ell(c, x + (j % 2 ? 6 : -6), -hh * (0.3 + j * 0.2), 6, 2.6, winter ? '#8a8a4a' : '#7fa646', 1, j % 2 ? -0.5 : 0.5);
    if (!bloom || winter) continue;
    if (i % 2) { for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; ell(c, x + sw + Math.cos(a) * 6, -hh + Math.sin(a) * 6, 3.6, 2, '#f0a030', 0.8, a); } ell(c, x + sw, -hh, 3.6, 3.6, '#c9701a', 1); }
    else { for (let k = 0; k < 5; k++) ell(c, x + sw + (k - 2) * 2.2, -hh - k * 4, 3.4, 3, k % 2 ? '#8a9ad8' : '#a7b4e8', 0.8); }
  }
}
export function hoverfly(c, x, y, t, calm) {
  const b = calm ? 0 : Math.sin(t * 40) * 2;
  ell(c, x - 2, y - 4, 4, 2 + b * 0.3, 'rgba(230,240,250,.8)', 0.7, -0.4); ell(c, x + 2, y - 4, 4, 2 - b * 0.3, 'rgba(230,240,250,.8)', 0.7, 0.4);
  ell(c, x, y, 5, 2.2, '#e8b13a', 1); c.beginPath(); c.moveTo(x - 1, y - 2); c.lineTo(x - 1, y + 2); c.moveTo(x + 2, y - 2); c.lineTo(x + 2, y + 2); stroke(c, 1, OUT);
}
export function ladybird(c, x, y) { ell(c, x, y, 3.6, 3, '#d8343a', 1); ell(c, x + 3, y, 1.6, 1.6, OUT); ell(c, x - 1, y - 1, 0.8, 0.8, OUT); ell(c, x - 1, y + 1.2, 0.8, 0.8, OUT); }
export function butterfly(c, x, y, t, calm) {
  const f = calm ? 0.6 : Math.abs(Math.sin(t * 9));
  for (const s of [-1, 1]) { ell(c, x + s * 5 * f, y - 4, 6 * f + 1, 5, '#f8f6ee', 1, s * 0.3); ell(c, x + s * 5 * f, y + 3, 4 * f + 1, 3.5, '#f3f0e4', 1, -s * 0.3); if (f > 0.4) ell(c, x + s * 6 * f, y - 5, 1.2, 1.2, OUT); }
  c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x, y + 5); stroke(c, 1.8);
}
// a fat wood pigeon on the soil, pecking at a brassica
export function pigeon(c, x, y, face, t, calm, peck = 0) {
  c.save(); c.translate(x, y); c.scale(face, 1); c.rotate(peck * 0.4);
  ell(c, -2, -16, 17, 12, '#8a8aa0', 1.8);
  ell(c, -12, -18, 9, 6, '#6e6e86', 1.3, 0.3);
  c.beginPath(); c.moveTo(-16, -14); c.lineTo(-30, -10 + (calm ? 0 : Math.sin(t * 3) * 0.6)); c.lineTo(-17, -9); c.closePath(); c.fillStyle = '#5e5e74'; c.fill(); stroke(c, 1.3);
  ell(c, 11, -28, 7, 6.5, '#9a9ab0', 1.6);
  ell(c, 8, -22, 4, 2.2, '#f8f6ee'); ell(c, 8, -19, 5, 2.2, '#8ab09a', 0, 0.2);
  ell(c, 13, -29, 1.4, 1.4, '#e8b13a', 0.8);
  c.beginPath(); c.moveTo(17, -28); c.lineTo(22, -27); c.lineTo(17, -26); c.closePath(); c.fillStyle = '#d88a8a'; c.fill(); stroke(c, 1);
  c.beginPath(); c.moveTo(-2, -5); c.lineTo(-3, 2); c.moveTo(3, -5); c.lineTo(4, 2); stroke(c, 1.6, '#c06a6a');
  c.restore();
}

// ---------- from above (plan view) ----------
export function coverAbove(c, x, y, w, h, kind) {
  if (kind === 'fleece') { c.fillStyle = 'rgba(246,244,236,.7)'; c.fillRect(x, y + 1, w, h - 2); c.strokeStyle = OUT; c.lineWidth = 1.2; c.strokeRect(x, y + 1, w, h - 2); return; }
  c.save(); c.beginPath(); c.rect(x, y + 1, w, h - 2); c.clip();
  c.fillStyle = 'rgba(47,80,56,.18)'; c.fillRect(x, y, w, h);
  c.beginPath(); for (let i = -h; i < w + h; i += 3.2) { c.moveTo(x + i, y); c.lineTo(x + i + h, y + h); c.moveTo(x + i + h, y); c.lineTo(x + i, y + h); }
  c.lineWidth = 0.6; c.strokeStyle = 'rgba(31,56,40,.75)'; c.stroke(); c.restore();
  c.strokeStyle = OUT; c.lineWidth = 1.2; c.strokeRect(x, y + 1, w, h - 2);
}
export function pondAbove(c, x, y, w, h, frogs, winter) {
  c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2 - 1, h / 2 - 1, 0, 0, Math.PI * 2);
  c.fillStyle = '#9a9488'; c.fill(); stroke(c, 1.8);
  c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2 - 5, h / 2 - 4, 0, 0, Math.PI * 2); c.fillStyle = winter ? '#8fb3c0' : '#5f9ab0'; c.fill(); stroke(c, 1.2);
  for (let i = 0; i < 3; i++) ell(c, x + w * (0.3 + i * 0.2), y + h * (0.4 + (i % 2) * 0.2), 4, 3, '#6f9a3f', 0.8);
  if (frogs) ell(c, x + w * 0.22, y + h * 0.3, 3, 2.4, '#7fae4e', 0.9);
  for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x + w - 6 + i, y + 4); c.lineTo(x + w - 8 + i * 2, y - 2); stroke(c, 1.2, '#5f8a34'); }
}
export function logsAbove(c, x, y, w, h) {
  for (let i = 0; i < 5; i++) { const lx = x + 4 + hash(i * 2) * (w - 8), ly = y + 6 + i * (h - 12) / 4; c.beginPath(); c.rect(lx - 6, ly - 3, 14, 6); c.fillStyle = '#a8743f'; c.fill(); stroke(c, 1.2); ell(c, lx + 8, ly, 2.6, 3, '#c9935a', 1); }
}
export function flowersAbove(c, x, y, w, h, bloom, winter) {
  for (let i = 0; i < 10; i++) {
    const fx = x + 3 + hash(i * 3) * (w - 6), fy = y + 3 + (i + hash(i)) * (h - 6) / 10;
    ell(c, fx, fy, 3, 3, winter ? '#8a8a4a' : '#6f9a3f', 0.8);
    if (bloom && !winter) ell(c, fx, fy, 1.8, 1.8, i % 2 ? '#f0a030' : '#a7b4e8', 0.6);
  }
}
export function siteAbove(c, x, y, w, h) { c.save(); c.setLineDash([3, 3]); c.strokeStyle = 'rgba(251,243,223,.9)'; c.lineWidth = 1.4; c.strokeRect(x + 1, y + 1, w - 2, h - 2); c.restore(); }

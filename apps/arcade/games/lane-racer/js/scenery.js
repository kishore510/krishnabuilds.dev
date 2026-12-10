// The road and its verges, region by region. Each region's strip of road and
// roadside is painted once into a tall offscreen tile and scrolled (cheap on
// phones); a few props that move or glow with the music (street lamps, neon
// signs, sunflowers, surf, motorway gantries) are drawn on top each frame,
// and Neon Strip is lit by your headlights.
import { V, OUT, ell, line, poly, roundRect, hexA, mix, hash, label, glow } from './gfx.js';
import { W, REGIONS } from './data.js';

export const TILE = 960;
// where the road sits across the screen for 3 or 4 lanes
export function roadEdges(lanes) { const lw = lanes === 4 ? 66 : 76, l = (W - lw * lanes) / 2; return { left: l, right: W - l, laneW: lw }; }

let cache = { key: '', tile: null };
export function tileFor(regionId, res) {
  const key = regionId + '@' + res;
  if (cache.key === key) return cache.tile;
  const cv = document.createElement('canvas'); cv.width = Math.round(W * res); cv.height = Math.round(TILE * res);
  const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(res, res);
  paintTile(regionId);
  V.ctx = save;
  cache = { key, tile: cv };
  return cv;
}

// a seeded scatter of things along both verges; each is drawn twice so the tile wraps cleanly
function scatter(n, seed, fn, side) {
  for (let i = 0; i < n; i++) {
    const y = hash(seed + i * 3.1) * TILE, r = hash(seed + i * 7.7), s = side || (hash(seed + i * 1.3) < 0.5 ? -1 : 1);
    fn(y, r, s, i); fn(y - TILE, r, s, i); fn(y + TILE, r, s, i);
  }
}
function vergeX(e, side, r, minIn, maxOut) { return side < 0 ? e.left - minIn - r * (e.left - minIn - maxOut) : e.right + minIn + r * (W - e.right - minIn - maxOut); }

function paintTile(id) {
  const reg = REGIONS[id], L = reg.look, e = roadEdges(reg.lanes), c = V.ctx;
  // ground with soft stripes
  c.fillStyle = L.grass; c.fillRect(0, 0, W, TILE);
  for (let y = 0; y < TILE; y += 80) { c.fillStyle = L.grass2; c.fillRect(0, y, W, 40); }
  const P = PAINT[id]; P.ground && P.ground(e, L);
  // the road
  c.fillStyle = L.road; c.fillRect(e.left, 0, e.right - e.left, TILE);
  for (let i = 0; i < 260; i++) { const x = e.left + hash(i * 2.3 + 1) * (e.right - e.left), y = hash(i * 5.1 + 2) * TILE; c.fillStyle = hexA(i % 2 ? '#ffffff' : '#000000', 0.06); c.fillRect(x, y, 2, 2); }
  // tar seams
  for (let i = 0; i < 5; i++) { const y = hash(i * 9.7) * TILE; line(e.left + 8, y, e.right - 8, y + 6, 1.2, hexA('#000000', 0.18)); }
  // edges and lane dashes (period 60 divides the tile, so they wrap)
  c.fillStyle = L.edge; c.fillRect(e.left + 3, 0, 4, TILE); c.fillRect(e.right - 7, 0, 4, TILE);
  for (let l = 1; l < reg.lanes; l++) { const x = e.left + e.laneW * l; for (let y = 0; y < TILE; y += 60) { roundRect(x - 2, y, 4, 30, 2); c.fillStyle = L.line; c.fill(); } }
  // the kerb line
  line(e.left, 0, e.left, TILE, 2.5, OUT); line(e.right, 0, e.right, TILE, 2.5, OUT);
  P.verge(e, L);
}

// ---------- region painters ----------
const shadow = (x, y, rx, ry) => ell(x + 4, y + 6, rx, ry, 'rgba(20,10,30,0.22)');
const PAINT = {
  orchard: {
    verge(e, L) {
      // hedges along the road
      for (const s of [-1, 1]) { const x = s < 0 ? e.left - 14 : e.right + 14; for (let y = -10; y < TILE + 20; y += 14) ell(x + Math.sin(y) * 2, y, 10, 9, y % 28 ? '#3d8b3d' : '#459c45'); }
      // apple trees in rows
      scatter(14, 11, (y, r, s) => {
        const x = vergeX(e, s, r, 40, 22);
        shadow(x, y, 20, 16); ell(x, y, 20, 18, '#4f9e3a', 2.4); ell(x - 5, y - 5, 10, 8, '#6cbf4f');
        for (let k = 0; k < 5; k++) ell(x + Math.cos(k * 1.3) * 11, y + Math.sin(k * 1.9) * 9, 2.6, 2.6, '#ff4d4d', 1);
      });
      // flowers and a fence
      scatter(40, 3, (y, r, s) => ell(vergeX(e, s, r, 26, 6), y, 2, 2, r < 0.5 ? '#ffd166' : '#ff8fab'));
      scatter(3, 41, (y, r, s) => { const x = s < 0 ? 8 : W - 8; for (let k = 0; k < 6; k++) { roundRect(x - 2, y + k * 16, 4, 8, 1); V.ctx.fillStyle = '#8d6e63'; V.ctx.fill(); } line(x, y, x, y + 90, 2, '#a1887f'); });
    },
  },
  salt: {
    ground(e, L) { for (let i = 0; i < 70; i++) { const y = hash(i * 4.3) * TILE, x = hash(i * 8.1) * W; V.ctx.beginPath(); V.ctx.arc(x, y, 30, 0.2, 1.2); V.ctx.lineWidth = 1.5; V.ctx.strokeStyle = hexA('#c9925a', 0.35); V.ctx.stroke(); } },
    verge(e, L) {
      scatter(10, 21, (y, r, s) => { // cacti from above: a star of ribs
        const x = vergeX(e, s, r, 30, 18); shadow(x, y, 12, 12);
        poly([...Array(16).keys()].map((k) => { const a = (k / 16) * Math.PI * 2, rr = k % 2 ? 8 : 13; return [x + Math.cos(a) * rr, y + Math.sin(a) * rr]; }), '#3fb37f', 2);
        ell(x, y, 4, 4, '#ff8fab', 1.2);
      });
      scatter(12, 5, (y, r, s) => { const x = vergeX(e, s, r, 20, 10); shadow(x, y, 9, 6); ell(x, y, 9, 7, '#c9a26b', 2); ell(x - 3, y - 2, 4, 3, '#e0c095'); });
      // telegraph poles with long shadows
      for (let y = 0; y < TILE; y += 240) { const x = e.right + 22; line(x, y, x + 34, y + 30, 3, 'rgba(20,10,30,0.18)'); ell(x, y, 4, 4, '#8d6e63', 1.6); }
    },
  },
  cliff: {
    ground(e, L) { const c = V.ctx; c.fillStyle = L.sea; c.fillRect(0, 0, e.left - 24, TILE); for (let i = 0; i < 40; i++) { const y = hash(i * 3.7) * TILE, x = hash(i * 6.1) * (e.left - 40); line(x, y, x + 14, y, 2, hexA('#ffffff', 0.35)); } },
    verge(e, L) {
      const c = V.ctx;
      // the cliff edge: rocks and surf
      for (let y = -20; y < TILE + 20; y += 18) ell(e.left - 26 + Math.sin(y * 0.07) * 4, y, 9, 10, y % 36 ? '#9c8f80' : '#b0a394', 1.6);
      for (let y = 0; y < TILE; y += 12) ell(e.left - 38 + Math.sin(y * 0.11) * 5, y, 5, 7, hexA('#ffffff', 0.7));
      // the guard rail
      line(e.left - 9, 0, e.left - 9, TILE, 3, '#d9d9d9'); for (let y = 0; y < TILE; y += 40) ell(e.left - 9, y, 2.5, 2.5, '#8a8a8a', 1);
      // beach huts and grass on the land side
      scatter(7, 33, (y, r) => { const x = e.right + 24 + r * 20, col = ['#ff6b6b', '#4cc9f0', '#ffd166', '#7ae582'][Math.floor(r * 4)]; shadow(x, y, 12, 12); roundRect(x - 11, y - 11, 22, 22, 3); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); line(x - 11, y, x + 11, y, 1.5, hexA('#ffffff', 0.8)); }, 1);
      scatter(18, 7, (y, r) => ell(e.right + 10 + r * (W - e.right - 16), y, 3, 3, '#5aa646'), 1);
    },
  },
  pines: {
    ground(e, L) { scatter(30, 9, (y, r, s) => ell(vergeX(e, s, r, 10, 0), y, 14, 5, hexA('#b8d4ee', 0.6))); },
    verge(e, L) {
      // snowbanks along the road
      for (const s of [-1, 1]) { const x = s < 0 ? e.left - 8 : e.right + 8; for (let y = -10; y < TILE + 20; y += 16) ell(x, y, 8, 10, '#ffffff', 0); line(x - s * 6, 0, x - s * 6, TILE, 1.5, hexA('#9cb8d6', 0.8)); }
      scatter(16, 17, (y, r, s) => {
        const x = vergeX(e, s, r, 34, 20), R = 15 + r * 7; shadow(x, y, R, R * 0.8);
        poly([...Array(18).keys()].map((k) => { const a = (k / 18) * Math.PI * 2, rr = k % 2 ? R * 0.55 : R; return [x + Math.cos(a) * rr, y + Math.sin(a) * rr]; }), '#2d6a4f', 2);
        poly([...Array(12).keys()].map((k) => { const a = (k / 12) * Math.PI * 2, rr = k % 2 ? R * 0.28 : R * 0.55; return [x + Math.cos(a) * rr, y + Math.sin(a) * rr]; }), '#40916c');
        ell(x - R * 0.3, y - R * 0.3, R * 0.25, R * 0.18, '#ffffff'); ell(x + R * 0.35, y + R * 0.1, R * 0.2, R * 0.14, '#ffffff');
      });
      scatter(3, 51, (y, r, s) => { const x = vergeX(e, s, r, 22, 30); for (let k = 0; k < 3; k++) { roundRect(x - 14, y + k * 7, 28, 6, 3); V.ctx.fillStyle = '#a47148'; V.ctx.fill(); V.ctx.lineWidth = 1.4; V.ctx.strokeStyle = OUT; V.ctx.stroke(); } ell(x, y - 2, 14, 3, '#ffffff'); });
    },
  },
  motor: {
    ground(e, L) { const c = V.ctx; for (let i = 0; i < 8; i++) { const y = (i / 8) * TILE; c.fillStyle = ['#e9c46a', '#8ab17d', '#a7c957', '#d4a373'][i % 4]; c.fillRect(0, y, 24, TILE / 8 - 6); c.fillRect(W - 24, y + 30, 24, TILE / 8 - 6); } },
    verge(e, L) {
      const c = V.ctx;
      // hard shoulders and crash barriers
      for (const s of [-1, 1]) {
        const x = s < 0 ? e.left - 2 : e.right + 2; c.fillStyle = '#5c606b'; c.fillRect(s < 0 ? 0 : x, 0, 0, 0);
        const bx = s < 0 ? e.left - 12 : e.right + 12;
        line(bx, 0, bx, TILE, 4, '#c7ccd6'); line(bx, 0, bx, TILE, 1.2, '#8a8f9a');
        for (let y = 0; y < TILE; y += 48) roundRect(bx - 2, y, 4, 8, 1), c.fillStyle = '#6b7080', c.fill();
      }
      scatter(14, 61, (y, r, s) => { const x = s < 0 ? 26 + r * (e.left - 50) : e.right + 24 + r * (W - e.right - 50); shadow(x, y, 10, 8); ell(x, y, 10, 9, '#5f9e48', 2); ell(x - 3, y - 3, 5, 4, '#7cc95a'); });
    },
  },
  neon: {
    verge(e, L) {
      const c = V.ctx;
      // pavements
      for (const s of [-1, 1]) { const x0 = s < 0 ? e.left - 20 : e.right; c.fillStyle = '#3c3a52'; c.fillRect(x0, 0, 20, TILE); for (let y = 0; y < TILE; y += 20) line(x0, y, x0 + 20, y, 1, hexA('#000000', 0.25)); }
      // rooftops
      for (const s of [-1, 1]) {
        let y = 0, i = 0;
        while (y < TILE) {
          const h = 70 + hash(i * 3.3 + (s > 0 ? 50 : 0)) * 90, x0 = s < 0 ? 0 : e.right + 22, w = s < 0 ? e.left - 22 : W - e.right - 22;
          const col = ['#2e2552', '#3a2d63', '#25203f', '#342a5a'][i % 4];
          c.fillStyle = col; c.fillRect(x0, y + 3, w, h - 6); c.lineWidth = 2; c.strokeStyle = OUT; c.strokeRect(x0, y + 3, w, h - 6);
          roundRect(x0 + 8, y + 14, 14, 10, 2); c.fillStyle = '#56507a'; c.fill();
          ell(x0 + w - 14, y + h - 22, 6, 6, '#4a4470', 1.2);
          y += h; i++;
        }
      }
    },
  },
};

// ---------- props drawn each frame (they move or glow) ----------
// `off`: how far the road has scrolled (px); `pulse`: 0-1 on the beat
export function drawProps(regionId, off, H, t, pulse, night) {
  const reg = REGIONS[regionId], e = roadEdges(reg.lanes), c = V.ctx;
  const each = (gap, seed, fn) => { const first = Math.floor((-off - 60) / gap); for (let k = first; k * gap + off < H + 80; k++) fn(k * gap + off, k, hash(k * 1.7 + seed)); };
  if (regionId === 'orchard') {
    each(170, 3, (y, k, r) => { const x = r < 0.5 ? e.left - 30 : e.right + 30, sw = Math.sin(t * 2 + k) * 2 + pulse * 2; line(x, y + 8, x + sw, y - 4, 2, '#3d8b3d'); ell(x + sw, y - 6, 6 + pulse, 6 + pulse, '#ffd166', 1.6); ell(x + sw, y - 6, 2.5, 2.5, '#8d6e63'); });
  } else if (regionId === 'cliff') {
    // surf rolling on the rocks
    const x = e.left - 44;
    for (let y = -20; y < H + 20; y += 26) { const ph = Math.sin(t * 2 + (y - off) * 0.05); ell(x + ph * 5, y + (off % 26), 6, 9, hexA('#ffffff', 0.35 + 0.25 * ph)); }
  } else if (regionId === 'neon') {
    each(150, 9, (y, k) => {
      for (const s of [-1, 1]) {
        const x = s < 0 ? e.left - 10 : e.right + 10;
        ell(x + 2, y + 3, 5, 5, 'rgba(0,0,0,0.3)'); ell(x, y, 4, 4, '#d9d9d9', 1.4);
        glow(x, y, 46 + pulse * 10, '#ffd9a0', night ? 0.35 : 0.2);
      }
    });
    each(310, 5, (y, k, r) => {
      const s = r < 0.5 ? -1 : 1, x = s < 0 ? e.left / 2 - 4 : (e.right + W) / 2 + 4;
      const col = ['#ff4fd8', '#7df9ff', '#ffd166', '#7ae582'][k & 3], word = ['DINER', 'OPEN', 'MOTEL', 'ARCADE', 'TACOS', 'VINYL'][((k % 6) + 6) % 6];
      const on = (Math.floor(t * 2 + k) % 7) !== 0;
      roundRect(x - 26, y - 9, 52, 18, 5); c.fillStyle = '#1a1236'; c.fill(); c.lineWidth = 2; c.strokeStyle = on ? col : '#3a3a4a'; c.stroke();
      if (on) { glow(x, y, 40 + pulse * 12, col, 0.4); label(word, x, y, 9, col, 'center', 900); }
    });
  } else if (regionId === 'motor') {
    // overhead gantries now and then
    each(1500, 2, (y) => {
      roundRect(e.left - 18, y - 6, e.right - e.left + 36, 10, 3); c.fillStyle = '#9aa0ac'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
      roundRect(e.left + 20, y - 20, e.right - e.left - 40, 24, 4); c.fillStyle = '#1e6091'; c.fill(); c.stroke();
      label('KEEP YOUR DISTANCE', W / 2, y - 8, 9, '#ffffff', 'center', 900);
    });
  } else if (regionId === 'salt') {
    each(420, 7, (y, k, r) => { const x = r < 0.5 ? 20 + r * 30 : W - 20 - r * 30; const h = 0.5 + 0.5 * Math.sin(t * 3 + k); ell(x, y, 22 + h * 4, 3, hexA('#ffffff', 0.18 + h * 0.1)); });
  }
}

// Night on the Neon Strip: a dark layer with your headlights cut out of it.
let nightCv = null;
export function drawNight(x, y, H, res, extraLights) {
  if (!nightCv) nightCv = document.createElement('canvas');
  const w = Math.round(W * res), h = Math.round(H * res);
  if (nightCv.width !== w || nightCv.height !== h) { nightCv.width = w; nightCv.height = h; }
  const n = nightCv.getContext('2d');
  n.setTransform(res, 0, 0, res, 0, 0);
  n.globalCompositeOperation = 'source-over'; n.clearRect(0, 0, W, H);
  n.fillStyle = 'rgba(10,6,32,0.66)'; n.fillRect(0, 0, W, H);
  n.globalCompositeOperation = 'destination-out';
  // the headlight cone
  const g = n.createRadialGradient(x, y - 40, 10, x, y - 200, 300);
  g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(0.6, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  n.fillStyle = g; n.beginPath(); n.moveTo(x - 12, y - 26); n.lineTo(x - 120, y - 420); n.lineTo(x + 120, y - 420); n.lineTo(x + 12, y - 26); n.closePath(); n.fill();
  const g2 = n.createRadialGradient(x, y, 0, x, y, 70); g2.addColorStop(0, 'rgba(0,0,0,0.9)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); n.fillStyle = g2; n.fillRect(x - 70, y - 70, 140, 140);
  for (const L of extraLights) { const g3 = n.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r); g3.addColorStop(0, `rgba(0,0,0,${L.a})`); g3.addColorStop(1, 'rgba(0,0,0,0)'); n.fillStyle = g3; n.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2); }
  V.ctx.drawImage(nightCv, 0, 0, W, H);
}
export { mix };

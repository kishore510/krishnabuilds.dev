// The world around the castle: a season's sky (dusk into night, or bright
// day between nights), a moon that climbs as the night goes on, hills with
// the enemy camp's fires, the field, and the season's weather. The static
// layers are pre-rendered once per (season, day/night, screen size) into an
// offscreen canvas and blitted, which keeps phones cool.
import { V, OUT, ell, poly, hash, mix, line } from './gfx.js';
import { FIELD, SEASONS } from './data.js';

let bg = null, bgKey = '';
export const view = { Z: 1, oy: 0 }; // world → screen: x*Z, y*Z + oy

export function layout() {
  view.Z = Math.min(1, V.W / FIELD.W);
  view.oy = FIELD.ground - FIELD.ground * view.Z;
}
export function toWorld(sx, sy) { return { x: sx / view.Z, y: (sy - view.oy) / view.Z }; }
export function toScreen(x, y) { return { x: x * view.Z, y: y * view.Z + view.oy }; }

function palette(season, day) {
  const se = SEASONS[season];
  if (!day) return se;
  return Object.assign({}, se, {
    sky: [mix(se.sky[2], '#5ab0ff', 0.6), mix(se.sky[2], '#a8e0ff', 0.6), mix(se.sky[2], '#fff3d6', 0.5)],
    hills: se.hills.map((h) => mix(h, '#ffffff', 0.18)),
  });
}

function build(season, day, dpr) {
  const W = V.W, H = V.H, P = palette(season, day);
  const cv = (bg && bg.cv) || document.createElement('canvas');
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const cx = cv.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const prev = V.ctx; V.ctx = cx;
  const g = cx.createLinearGradient(0, 0, 0, H * 0.8);
  g.addColorStop(0, P.sky[0]); g.addColorStop(0.55, P.sky[1]); g.addColorStop(1, P.sky[2]);
  cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  if (!day) for (let i = 0; i < 90; i++) { const x = hash(i) * W, y = hash(i + 50) * H * 0.55, r = 0.6 + hash(i + 9) * 1.3; ell(x, y, r, r, `rgba(255,255,240,${0.3 + hash(i + 3) * 0.6})`); }
  else for (let i = 0; i < 5; i++) cloud(cx, hash(i + 4) * W, 40 + hash(i + 8) * 90, 0.7 + hash(i) * 0.6);
  // far mountains, then two ranges of hills (the far one carries the enemy camp)
  const Z = view.Z, gy = FIELD.ground * Z + view.oy;
  ridge(cx, W, gy - 150 * Z, 70 * Z, 0.004, 3, P.hills[0], 11);
  ridge(cx, W, gy - 96 * Z, 44 * Z, 0.008, 5, P.hills[1], 23);
  tents(cx, W, gy - 86 * Z, Z);
  ridge(cx, W, gy - 46 * Z, 26 * Z, 0.013, 7, P.hills[2], 37);
  trees(cx, W, gy - 40 * Z, Z, P.tree, season);
  // the meadow down to the road
  const mg = cx.createLinearGradient(0, gy - 40 * Z, 0, gy);
  mg.addColorStop(0, mix(P.grass, P.hills[2], 0.5)); mg.addColorStop(1, P.grass);
  cx.fillStyle = mg; cx.fillRect(0, gy - 40 * Z, W, 40 * Z + 1);
  // the road to the gate
  cx.fillStyle = mix(P.grass, '#c9a06a', 0.55);
  cx.beginPath(); cx.moveTo(FIELD.wallX * Z, gy); cx.lineTo(W, gy - 10 * Z); cx.lineTo(W, gy); cx.closePath(); cx.fill();
  // earth band for the HUD, with stones
  cx.fillStyle = P.earth; cx.fillRect(0, gy, W, H - gy);
  cx.fillStyle = P.grass; cx.fillRect(0, gy - 1, W, 6);
  line(0, gy + 5, W, gy + 5, 2.4, OUT);
  for (let i = 0; i < 40; i++) ell(hash(i + 70) * W, gy + 14 + hash(i + 71) * (H - gy - 18), 3 + hash(i) * 6, 2 + hash(i + 2) * 3, 'rgba(255,255,255,.06)');
  // grass tufts along the ground
  for (let x = 4; x < W; x += 9) { const h = 4 + hash(x) * 5; line(x, gy + 1, x - 2, gy - h, 1.6, mix(P.grass, '#ffffff', 0.15)); }
  V.ctx = prev;
  return { cv };
}
function cloud(cx, x, y, s) { cx.save(); cx.translate(x, y); cx.scale(s, s); cx.fillStyle = 'rgba(255,255,255,.75)'; for (const [dx, dy, r] of [[0, 0, 18], [18, -8, 20], [38, 0, 16], [20, 6, 18]]) { cx.beginPath(); cx.arc(dx, dy, r, 0, Math.PI * 2); cx.fill(); } cx.restore(); }
function ridge(cx, W, y, amp, freq, oct, color, seed) {
  cx.beginPath(); cx.moveTo(0, V.H);
  for (let x = 0; x <= W + 8; x += 8) {
    let h = 0; for (let o = 1; o <= oct; o++) h += Math.sin(x * freq * o + seed * o) / o;
    cx.lineTo(x, y - (h * 0.5 + 0.5) * amp);
  }
  cx.lineTo(W, V.H); cx.closePath(); cx.fillStyle = color; cx.fill();
  cx.lineWidth = 2; cx.strokeStyle = 'rgba(42,15,44,.35)'; cx.stroke();
}
// enemy tents dot the far hill on the right; their fires flicker live
const CAMP = [0.62, 0.7, 0.78, 0.86, 0.94];
function tents(cx, W, y, Z) {
  const prev = V.ctx; V.ctx = cx;
  for (const f of CAMP) { const x = W * f; poly([x - 12 * Z, y, x, y - 16 * Z, x + 12 * Z, y], '#8a2a2a', 1.4); poly([x - 3 * Z, y, x, y - 8 * Z, x + 3 * Z, y], '#2a0f2c'); }
  V.ctx = prev;
}
function trees(cx, W, y, Z, color, season) {
  const prev = V.ctx; V.ctx = cx;
  for (let i = 0; i < 34; i++) {
    const x = hash(i + 300) * W, s = (0.7 + hash(i + 301) * 0.6) * Z;
    if (x < FIELD.wallX * Z + 20) continue;
    // pines: stacked triangles; autumn ones glow orange, winter ones carry snow
    for (let k = 0; k < 3; k++) poly([x - (14 - k * 3) * s, y - k * 10 * s, x, y - (22 + k * 10) * s, x + (14 - k * 3) * s, y - k * 10 * s], mix(color, '#000000', 0.1 * k), 1.6);
    if (season === 3) poly([x - 5 * s, y - 34 * s, x, y - 42 * s, x + 5 * s, y - 34 * s], '#ffffff');
  }
  V.ctx = prev;
}

export function drawSky(season, day, dpr, t, moonK, pulse) {
  const key = [season, day ? 1 : 0, V.W, dpr, view.Z].join(',');
  if (key !== bgKey) { bg = build(season, day, dpr); bgKey = key; }
  const c = V.ctx;
  c.drawImage(bg.cv, 0, 0, V.W, V.H);
  const se = SEASONS[season], Z = view.Z, gy = FIELD.ground * Z + view.oy;
  if (!day) {
    // the moon climbs as the night goes on; its halo throbs with the music
    const mx = V.W * (0.55 + moonK * 0.3), my = 200 - moonK * 140;
    ell(mx, my, 46 + pulse * 6, 46 + pulse * 6, hexAlpha(se.moon, 0.12));
    ell(mx, my, 26, 26, se.moon, 2.4);
    ell(mx - 7, my - 5, 5, 4, 'rgba(0,0,0,.08)'); ell(mx + 8, my + 6, 7, 5, 'rgba(0,0,0,.07)');
  } else {
    ell(V.W * 0.82, 70, 56 + pulse * 6, 56 + pulse * 6, 'rgba(255,240,180,.25)');
    ell(V.W * 0.82, 70, 30, 30, '#ffe680', 2.4);
  }
  // camp fires on the far hill
  if (!day) for (const f of CAMP) {
    const x = V.W * f + 14 * Z, y = gy - 86 * Z, fl = 0.7 + Math.sin(t * 11 + f * 40) * 0.2 + Math.sin(t * 23 + f * 9) * 0.1;
    ell(x, y - 2, 10 * fl, 7 * fl, 'rgba(255,140,40,.25)'); ell(x, y - 2, 2.6 * fl, 3.2 * fl, '#ffcf5a');
  }
}
function hexAlpha(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

// ---------- weather ----------
const motes = [];
export function weather(season, dt, t) {
  const kind = SEASONS[season].weather, want = V.reduced ? 10 : 46;
  while (motes.length < want) motes.push(newMote(kind, true));
  if (motes.length > want) motes.length = want;
  const c = V.ctx;
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    if (m.kind !== kind) { motes[i] = newMote(kind, true); continue; }
    m.t += dt; m.x += m.vx * dt + Math.sin(m.t * m.w + m.p) * m.sway * dt; m.y += m.vy * dt;
    if (m.y > V.H + 10 || m.y < -20 || m.x < -20 || m.x > V.W + 20) { motes[i] = newMote(kind, false); continue; }
    if (kind === 'snow') ell(m.x, m.y, m.r, m.r, 'rgba(255,255,255,.9)');
    else if (kind === 'petals') { c.save(); c.translate(m.x, m.y); c.rotate(m.t * 2 + m.p); ell(0, 0, m.r * 1.6, m.r * 0.8, '#ffb3d1'); c.restore(); }
    else if (kind === 'leaves') { c.save(); c.translate(m.x, m.y); c.rotate(m.t * 3 + m.p); poly([0, -m.r * 1.5, m.r, 0, 0, m.r * 1.5, -m.r, 0], m.p > 3 ? '#ff9f1c' : '#e05a2a'); c.restore(); }
    else if (kind === 'fireflies') { const a = 0.4 + Math.sin(m.t * 5 + m.p) * 0.4; ell(m.x, m.y, m.r * 3, m.r * 3, `rgba(255,240,120,${a * 0.25})`); ell(m.x, m.y, m.r, m.r, `rgba(255,250,180,${a})`); }
    else { ell(m.x, m.y, m.r, m.r, `rgba(255,${100 + Math.floor(m.p * 20)},60,${0.5 + Math.sin(m.t * 6) * 0.3})`); }
  }
}
function newMote(kind, anywhere) {
  const W = V.W, H = V.H;
  const m = { kind, t: 0, p: Math.random() * 6, w: 1 + Math.random() * 2, r: 1.2 + Math.random() * 2.2, x: Math.random() * W, y: anywhere ? Math.random() * H : -10, vx: 0, vy: 0, sway: 0 };
  if (kind === 'snow') { m.vy = 30 + Math.random() * 40; m.vx = -10; m.sway = 20; }
  else if (kind === 'petals') { m.vy = 20 + Math.random() * 20; m.vx = -30 - Math.random() * 20; m.sway = 30; m.x = anywhere ? m.x : W * Math.random() + 60; }
  else if (kind === 'leaves') { m.vy = 30 + Math.random() * 30; m.vx = -40 - Math.random() * 30; m.sway = 40; m.r += 1; }
  else if (kind === 'fireflies') { m.vy = -6 + Math.random() * 12; m.vx = -8 + Math.random() * 16; m.sway = 16; m.y = anywhere ? H * (0.45 + Math.random() * 0.4) : H * 0.8; }
  else { m.vy = -30 - Math.random() * 40; m.vx = -10 + Math.random() * 20; m.sway = 20; m.y = anywhere ? m.y : H + 5; }
  return m;
}

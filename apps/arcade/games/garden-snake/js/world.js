// Runs a life: steps the rules, turns their events into sound, pictures and
// hints, and draws the bed, the leaves, the caterpillar, the robin, the twig
// and the HUD; then the chrysalis and the butterfly. The title screen shows
// the garden with a caterpillar out for a crawl and your butterflies over it.
import { V, OUT, ell, line, label, roundRect, glow, hexA, clamp, lerp } from './gfx.js';
import { W, COLS, ROWS, CELL, BY, SOIL_TOP, PLANT, BUGS, INSTARS, LEAF_LIFE, WILT, FRESH, HINTS, ROBIN, WINGS, wingsFor, plantsOpen } from './data.js';
import * as Rules from './rules.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { SAVE, persist, raise, kindsRaised } from './save.js';
import { leaf, caterpillar, butterfly, robin, twig, chrysalis, PLANT_COL } from './art.js';
import { build, drawSky, drawHedge, drawBed, drawTint, lightAt, LIGHT, cellX, cellY } from './scenery.js';

export const S = { R: null, egg: 'nettle', onEnd: null, shake: 0, flash: 0, flashCol: '#ffffff', bulge: null, chomp: 0, shine: 0, skins: [], light: 0, ang: 0, cut: null, dead: null, chain: 0, wiltSound: 0, fliers: [], done: false };
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');

// ---------- hints and toasts ----------
let hintTimer = 0, toastTimer = 0;
export function hint(key, delay) {
  if (SAVE.hintsSeen[key] || !HINTS[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  setTimeout(() => { const el = $('hint'); if (!el || !S.R) return; el.textContent = HINTS[key]; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 3600); }, delay || 0);
}
export function toast(text) { const el = $('toast'); if (!el) return; el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1600); }

// ---------- a life ----------
export function startGame(egg) {
  S.egg = egg; S.done = false;
  S.R = Rules.newLife({ seed: (Math.random() * 2 ** 31) >>> 0, plant: egg, open: plantsOpen(kindsRaised(SAVE)) });
  Object.assign(S, { shake: 0, flash: 0, bulge: null, chomp: 0, shine: 0, skins: [], light: 0, ang: 0, cut: null, dead: null, chain: 0 });
  FX.clearParts();
  A.startSong('garden', 'game', () => (S.R && !S.R.over ? S.R.instar : 0), () => 94 + (S.R ? S.R.instar : 0) * 4);
  hint('first', 500);
}
export function steer(x, y) { const R = S.R; if (!R || R.over) return; if (Rules.turn(R, x, y)) A.sfx.turn(); }
// skip the end of the chrysalis scene
export function skipCut() { if (S.cut && S.cut.t > 1 && S.cut.t < 5) S.cut.t = 5; }

const px = (c) => ({ x: cellX(c.x), y: cellY(c.y) });
function handle(evs) {
  const R = S.R;
  for (const e of evs) {
    const p = e.x != null ? px(e) : { x: W / 2, y: V.oy + 200 };
    switch (e.type) {
      case 'eat': {
        S.chain++;
        A.sfx.munch(e.kind, S.chain, e.fresh);
        FX.crumbs(p.x, p.y, PLANT_COL[e.kind], 9);
        FX.popText(p.x, p.y - 16, `+${e.pts}`, e.fresh ? '#ffe066' : '#ffffff', e.fresh ? 15 : 13);
        if (e.fresh) { FX.popText(p.x, p.y - 32, 'FRESH', '#7ae582', 10); hint('fresh', 200); }
        if (!e.host && R.eaten >= 2) hint('host', 300);
        S.bulge = 0; S.chomp = 1;
        break;
      }
      case 'sprout': if (R.t > 0.5) FX.ring(p.x, p.y, hexA(PLANT_COL[e.kind], 0.8), false); break;
      case 'wilt': FX.crumbs(p.x, p.y, '#9a7a3a', 5); if (R.t - S.wiltSound > 1) { A.sfx.wilt(); S.wiltSound = R.t; } hint('wilt', 200); break;
      case 'molt': {
        A.sfx.molt(e.instar);
        S.skins.push({ pts: bodyPts(R, 1).map((q) => ({ ...q })), t: 0, instar: e.instar - 1 });
        S.shine = 1; S.flash = 0.25; S.flashCol = '#fff7c2';
        const h = px(R.body[0]);
        FX.comic(h.x, h.y - 30, 'MOLT!', '#7ae582', true); FX.sparks(h.x, h.y, '#fff3a0', 12);
        FX.popText(h.x, h.y - 52, `+${e.bonus}`, '#ffe066', 13);
        toast(`${LIGHT[e.instar].name}. Skin ${e.instar + 1} of ${INSTARS.length}.`);
        hint('molt', 1700);
        break;
      }
      case 'twig': A.sfx.twig(); FX.comic(p.x, clamp(p.y - 30, V.oy + 40, V.H), 'A TWIG!', '#c77dff', true); FX.ring(p.x, p.y, '#fff3a0', true); hint('twig', 1200); break;
      case 'shadow': A.sfx.shadow(); A.duck(1.4); hint('robin', 100); break;
      case 'peck': {
        A.sfx.peck(e.lost); FX.feathers(p.x, p.y, 8);
        if (!e.head) {
          S.shake = Math.max(S.shake, e.lost ? 5 : 2);
          FX.comic(p.x, p.y - 34, e.lost ? 'PECK!' : 'MISSED!', e.lost ? '#e8642a' : '#7ae582', !!e.lost);
          if (e.lost) { FX.popText(p.x, p.y - 12, `-${e.lost}`, '#ffb3c1', 14); hint('pecked', 900); S.chain = 0; }
        }
        break;
      }
      case 'flyoff': A.sfx.flyoff(); break;
      case 'pupate': A.sfx.pupate(); $('hint').classList.remove('show'); $('toast').classList.remove('show'); break;
      case 'end': endLife(e); break;
    }
  }
}

function endLife(e) {
  const R = S.R;
  if (R.why === 'pupa') {
    const tw = R.twig;
    S.cut = { t: 0, x: cellX(tw.x), y: cellY(tw.y), ang: twigAng(tw), bug: R.result.bug, wings: R.result.wings, wiggles: 0, pts: bodyPts(R, 1) };
    A.fadeSong(1.5);
    return;
  }
  const h = px(R.body[0]);
  S.dead = { t: 0, why: R.why };
  S.shake = 8; S.flash = 0.35; S.flashCol = R.why === 'robin' ? '#ff9a7a' : '#ffffff';
  if (R.why === 'fence') { A.sfx.bump(); FX.comic(h.x, h.y - 30, 'BONK!', '#ff4d6d', true); }
  else if (R.why === 'self') { A.sfx.knot(); FX.comic(h.x, h.y - 30, 'KNOTTED!', '#ff4d6d', true); }
  else { A.sfx.snatched(); FX.comic(h.x, h.y - 30, 'SNATCHED!', '#e8642a', true); FX.feathers(h.x, h.y, 12); }
  A.fadeSong(1.2);
  setTimeout(() => { if (S.R === R) finish(); }, 1500);
}
function finish() {
  const R = S.R; if (!R || S.done) return; S.done = true;
  const prev = SAVE.best;
  SAVE.lives++; SAVE.leaves += R.eaten; if (R.score > SAVE.best) SAVE.best = R.score;
  let news = null;
  if (R.why === 'pupa') news = raise(SAVE, R.result.bug, R.result.wings);
  persist();
  S.onEnd && S.onEnd({ R, prev, news });
}

export function update(dt) {
  const R = S.R; if (!R) return;
  if (!R.over) handle(Rules.step(R, dt));
  // the light follows the instar, easing
  S.light += (R.instar - S.light) * Math.min(1, dt * 1.2);
  if (S.cut) cutTick(dt);
  if (S.dead) S.dead.t += dt;
  tickShared(dt);
}
function tickShared(dt) {
  FX.updateParts(dt);
  S.shake = Math.max(0, S.shake - dt * 20); S.flash = Math.max(0, S.flash - dt); S.chomp = Math.max(0, S.chomp - dt * 4); S.shine = Math.max(0, S.shine - dt * 0.8);
  if (S.bulge != null) { S.bulge += dt * 22; if (S.R && S.bulge > S.R.body.length + 2) S.bulge = null; }
  S.skins.forEach((s) => (s.t += dt)); S.skins = S.skins.filter((s) => s.t < 2.6);
  if (Math.random() < dt * 0.5) FX.flyer('bee', W, Math.max(20, V.oy - 60), V.oy);
}
function cutTick(dt) {
  const C = S.cut; C.t += dt;
  if (C.t > 0.9 && C.wiggles < 3 && C.t > 0.9 + C.wiggles * 0.55) { C.wiggles++; A.sfx.wiggle(); }
  if (C.t > 2.6 && !C.emerged) { C.emerged = true; A.sfx.emerge(); FX.confetti(W); FX.sparks(C.x, C.y, '#fff3a0', 16); S.flash = 0.3; S.flashCol = '#ffffff'; }
  if (C.t > 5.4 && !S.done) finish();
}

// ---------- drawing ----------
function bodyPts(R, kOverride) {
  const k = kOverride != null ? kOverride : R.over ? 1 : clamp(R.acc / Rules.stepTime(R), 0, 1);
  return R.body.map((b, i) => { const p = R.prev[i] || b; return { x: cellX(lerp(p.x, b.x, k)), y: cellY(lerp(p.y, b.y, k)) }; });
}
function twigAng(c) { return c.x === 0 ? 0 : c.x === COLS - 1 ? Math.PI : c.y === 0 ? Math.PI / 2 : -Math.PI / 2; }
function angTo(target, dt) { let d = target - S.ang; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; S.ang += d * Math.min(1, dt * 16); }

export function drawScene(dt) {
  const c = V.ctx, R = S.R; if (!R) return;
  V.clock += dt;
  build(V.k || 1);
  const L = lightAt(S.light), beat = A.pulse();
  drawSky(L, beat, V.clock); drawHedge(); drawBed();
  c.save();
  if (S.shake > 0 && !V.reduced) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  // the twig
  if (R.twig) { const p = px(R.twig); twig(p.x, p.y, twigAng(R.twig), V.clock, !S.cut); }
  // leaves
  for (const l of R.leaves) {
    const p = px(l), w = clamp((l.age - (LEAF_LIFE - WILT)) / WILT, 0, 1), pop = l.age < 0.25 ? 0.4 + (l.age / 0.25) * 0.6 + Math.sin(l.age * 25) * 0.1 : 1;
    leaf(l.kind, p.x, p.y, { wilt: w, t: V.clock, s: pop * (1.15 + beat * 0.05), glow: l.age < FRESH ? 1 - l.age / FRESH : 0 });
    if (l.kind === S.egg && !V.reduced) ell(p.x, p.y + 10, 4, 1.4, hexA('#fff3a0', 0.5 + beat * 0.4));
  }
  // the robin's shadow
  const rb = R.robin;
  if (rb && rb.s === 'shadow') {
    const k = rb.t / ROBIN.shadow, p = px(rb);
    c.globalAlpha = 0.25 + 0.4 * k; ell(p.x, p.y, CELL * (0.7 + 0.85 * k), CELL * (0.6 + 0.75 * k), '#1a0f08'); c.globalAlpha = 1;
    c.strokeStyle = hexA('#ff6b3d', 0.5 + 0.5 * Math.abs(Math.sin(V.clock * 10))); c.lineWidth = 2.5; c.setLineDash([5, 4]); c.strokeRect(p.x - CELL * 1.5, p.y - CELL * 1.5, CELL * 3, CELL * 3); c.setLineDash([]);
  }
  // shed skins fade
  for (const s of S.skins) { c.globalAlpha = 0.45 * (1 - s.t / 2.6); caterpillar(s.pts, { bug: PLANT[S.egg].bug, instar: s.instar, t: 0, dead: true }); c.globalAlpha = 1; }
  // the caterpillar
  const pts = bodyPts(R), bug = PLANT[S.egg].bug;
  { const h = R.body[0], p0 = R.prev[0] || h; angTo(h.x !== p0.x || h.y !== p0.y ? Math.atan2(h.y - p0.y, h.x - p0.x) : Math.atan2(R.dir.y, R.dir.x), dt); }
  const nextCell = { x: R.body[0].x + R.dir.x, y: R.body[0].y + R.dir.y }, near = R.leaves.some((l) => l.x === nextCell.x && l.y === nextCell.y);
  const look = S.dead ? 'dizzy' : rb && rb.s === 'shadow' && Rules.underRobin(rb, nextCell) ? 'fear' : 'ok';
  if (S.cut) drawCut(S.cut, bug, dt);
  else caterpillar(pts, { bug, instar: R.instar, ang: S.ang, t: S.dead ? 0 : V.clock, chomp: Math.max(S.chomp, near ? 0.5 + Math.sin(V.clock * 20) * 0.5 : 0), bulge: S.bulge, shine: S.shine, dead: !!S.dead, look });
  // the robin itself
  if (rb) {
    const p = px(rb);
    if (rb.s === 'shadow' && rb.t > ROBIN.shadow - 0.3) { const k = (rb.t - (ROBIN.shadow - 0.3)) / 0.3; c.globalAlpha = k; robin(p.x, p.y - (1 - k) * 60, 1.4 - k * 0.4, 'land', V.clock); c.globalAlpha = 1; }
    else if (rb.s === 'land') robin(p.x, p.y, 1, rb.t > 0.06 ? 'peck' : 'land', V.clock);
    else if (rb.s === 'leave') { const k = rb.t / ROBIN.leave; c.globalAlpha = 1 - k; robin(p.x + k * 40, p.y - k * 120, 1 + k * 0.5, 'land', V.clock); c.globalAlpha = 1; }
  }
  if (S.dead && R.why === 'robin') { const p = px(R.body[0]); robin(p.x, p.y - Math.min(1, S.dead.t * 2) * 30, 1, 'peck', V.clock); }
  FX.drawParts();
  drawTint(L);
  if (S.flash > 0 && !V.reduced) { c.globalAlpha = S.flash * 0.6; c.fillStyle = S.flashCol; c.fillRect(0, 0, W, V.H); c.globalAlpha = 1; }
  c.restore();
  drawHUD(R, beat);
}

function drawCut(C, bug, dt) {
  const c = V.ctx, t = C.t;
  if (t < 0.8) {
    const e = t / 0.8, n = Math.max(1, Math.round(C.pts.length * (1 - e)));
    const pts = C.pts.slice(0, n).map((p) => ({ x: lerp(p.x, C.x, e * 0.6), y: lerp(p.y, C.y, e * 0.6) }));
    caterpillar(pts, { bug, instar: S.R.instar, ang: S.ang, t: V.clock, shine: e });
    glow(C.x, C.y, 30, '#ffffff', e * 0.5);
  } else if (t < 2.75) {
    const wob = t > 0.9 ? ((t - 0.9) % 0.55) < 0.2 ? 1 : 0 : 0, k = Math.min(1, (t - 0.8) / 0.25);
    c.save(); c.translate(C.x, C.y - 4); c.scale(0.5 + 0.8 * k, 0.5 + 0.8 * k);
    chrysalis(0, 0, bug, wob * t, t > 2.3 ? (t - 2.3) / 0.45 : 0, 0); c.restore();
  }
  if (t >= 2.6) {
    const k = Math.min(1, (t - 2.6) / 0.8), fly = Math.max(0, t - 3.4);
    const size = [0, 0.75, 0.95, 1.2][C.wings] * (0.4 + 0.6 * k);
    const e = Math.min(1, fly / 1.4), ee = e * e * (3 - 2 * e);
    const x = lerp(C.x, W / 2, ee) + Math.sin(fly * 2.6) * 34 * e, y = lerp(C.y + 14, V.oy + 170, ee) - Math.max(0, fly - 1.4) * 160;
    const flap = k < 1 ? k * 0.6 : 0.5 + 0.5 * Math.sin(V.clock * 14);
    if (fly > 0) glow(x, y, 50, BUGS[C.bug].wing, 0.3);
    butterfly(C.bug, x, Math.max(-40, y), size, flap, Math.sin(fly * 2.2) * 0.3);
    if (t > 3.2 && t < 5.2) label(BUGS[C.bug].name.toUpperCase() + (BUGS[C.bug].moth ? ' (A MOTH)' : ''), W / 2, V.oy + 230, 20, '#fff7e8');
  }
}

function wingIcon(x, y, on) { ell(x - 4, y, 4.2, 5.5, on ? '#ffd166' : '#5a4030', 1.6, -0.4); ell(x + 4, y, 4.2, 5.5, on ? '#ffd166' : '#5a4030', 1.6, 0.4); }
function drawHUD(R, beat) {
  const c = V.ctx;
  // score and best, top left, on a cream tab
  roundRect(8, 8, 120, 44, 12); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.font = "900 22px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = OUT;
  c.fillText(fmt(R.score), 18, 26);
  c.font = "800 10px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.globalAlpha = 0.7;
  c.fillText(SAVE.best ? `BEST ${fmt(Math.max(SAVE.best, R.score))}` : 'FIRST LIFE', 18, 43); c.globalAlpha = 1;
  // skins (instars) as five pips
  label('SKIN', 154, 18, 10, '#fff7e8', 'left');
  for (let i = 0; i < INSTARS.length; i++) { const on = i <= R.instar, cur = i === R.instar, r = cur ? 7 + beat : 6; ell(160 + i * 17, 38, r, r, on ? (cur ? '#7ae582' : '#c8f7a8') : '#5a4030', 2.2); }
  // under the bed: the diet bar, then length and wings
  const y0 = V.oy + SOIL_TOP;
  label('DIET', 14, y0 + 11, 9, '#d8c8a8', 'left');
  const bx = 48, bw = 140, by = y0 + 5;
  roundRect(bx, by, bw, 12, 5); c.fillStyle = '#2a1a0d'; c.fill();
  let x = bx;
  c.save(); roundRect(bx, by, bw, 12, 5); c.clip();
  for (const d of Rules.dietShares(R)) { c.fillStyle = PLANT_COL[d.kind]; c.fillRect(x, by, bw * d.share, 12); x += bw * d.share; c.fillStyle = hexA('#000000', 0.25); c.fillRect(x - 1, by, 1, 12); }
  c.restore();
  roundRect(bx, by, bw, 12, 5); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  line(bx + bw / 2, by - 3, bx + bw / 2, by + 15, 1.5, '#fff7e8');
  const o = R.eaten ? Rules.outcome(R) : null;
  const who = !o ? 'Eat to choose your wings' : o.moth ? 'Mixed diet: a moth' : `${BUGS[o.bug].name} · ${Math.round(o.share * 100)}%`;
  label(who, 14, y0 + 34, 12, !o ? '#d8c8a8' : o.moth ? '#e0c8a8' : '#fff7e8', 'left', 800);
  // length and wings
  const n = R.body.length, wg = wingsFor(n), next = WINGS[wg];
  label(`LENGTH ${n}`, W - 14, y0 + 13, 11, '#fff7e8', 'right');
  for (let i = 0; i < 3; i++) wingIcon(W - 84 + i * 22, y0 + 34, i < wg);
  label(next ? `${WINGS[wg].name} at ${next.len}` : 'Grand!', W - 14 - 74 - 8, y0 + 34, 10, '#d8c8a8', 'right', 800);
  if (R.waiting) { const p = px(R.body[0]); label('Swipe to crawl', p.x + 40, p.y - 30 - beat * 3, 15, '#fff7e8'); }
  if (R.twig && !S.cut) { const p = px(R.twig); if (!V.reduced) label('▼', p.x, p.y - 20 + Math.sin(V.clock * 6) * 3, 12, '#fff3a0'); }
}

// ---------- the title's garden ----------
const DEMO = { egg: 'nettle', leaves: [] };
export function drawMenuScene(dt) {
  const c = V.ctx; V.clock += dt;
  build(V.k || 1);
  const f = (V.clock * 0.06) % 5, L = lightAt(f < 4 ? f : 4 - (f - 4) * 4), beat = A.pulse();
  drawSky(L, beat, V.clock); drawHedge(); drawBed();
  // a caterpillar crawling a figure of eight
  const cx = W / 2, cy = V.oy + BY + 150, a0 = V.clock * 0.55;
  const pt = (a) => ({ x: cx + Math.sin(a) * 118, y: cy + Math.sin(a * 2) * 56 });
  const pts = []; for (let i = 0; i < 12; i++) pts.push(pt(a0 - i * 0.095));
  const h = pts[0], q = pt(a0 + 0.02);
  ['nettle', 'cabbage', 'grass'].forEach((k, i) => leaf(k, cx + [-120, 0, 128][i], cy + [-70, 62, 66][i], { t: V.clock, s: 1.1 }));
  const egg = SAVE.egg in PLANT ? SAVE.egg : 'nettle';
  caterpillar(pts, { bug: PLANT[egg].bug, instar: 3, ang: Math.atan2(q.y - h.y, q.x - h.x), t: V.clock, chomp: 0.5 + Math.sin(V.clock * 8) * 0.5 });
  // your butterflies, flying over the garden
  const want = SAVE.recent.length ? SAVE.recent : ['peacock', 'largewhite'];
  while (S.fliers.length < want.length) S.fliers.push({ x: Math.random() * W, y: 40 + Math.random() * (V.H - 120), ph: Math.random() * 6, sp: 0.6 + Math.random() * 0.5 });
  S.fliers.length = want.length;
  S.fliers.forEach((b, i) => {
    b.ph += dt * b.sp; b.x += Math.cos(b.ph * 0.7 + i) * 26 * dt; b.y += Math.sin(b.ph * 1.1 + i * 2) * 18 * dt;
    if (b.x < -20) b.x = W + 20; if (b.x > W + 20) b.x = -20; b.y = clamp(b.y, 30, V.H - 60);
    const bg = want[i], wg = (SAVE.raised[bg] && SAVE.raised[bg].wings) || 1;
    butterfly(bg, b.x, b.y, [0, 0.55, 0.68, 0.85][wg], V.reduced ? 0.8 : 0.5 + 0.5 * Math.sin(V.clock * 12 + i), Math.cos(b.ph * 0.7 + i) * 0.4);
  });
  tickShared(dt);
  FX.drawParts();
  drawTint(L);
  c.fillStyle = hexA('#12301a', 0.18); c.fillRect(0, 0, W, V.H);
}

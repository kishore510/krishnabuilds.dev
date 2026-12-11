// The print room: the board for one day's sheet, the stamp reveal, the
// keyboard, the HUD, hints and toasts, and the title's demo row. Turns the
// rules into pictures and sound; the screens around it live in ui.js.
import { V, OUT, roundRect, label, hexA, mix, clamp } from './gfx.js';
import { W, MARK, INK, CREAM, PAPER, WEEK, HINTS, finishOf } from './data.js';
import * as R from './rules.js';
import { ANSWERS } from './words.js';
import { SAVE, persist, app } from './save.js';
import * as A from './audio.js';
import { parts, spatter, sparks, comic, ring, slips, updateParts, drawParts, clearParts } from './fx.js';

const $ = (id) => document.getElementById(id);
const STAMP_GAP = 0.26, STAMP_LEN = 0.32, SLAM = 0.13; // a tile's press: lift, then slam at SLAM s
const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

export const S = {
  t: 0, day: 0, sheet: null, cur: '', shown: 0, // rows fully revealed
  reveal: null, // { row, t0, done: [] }
  pop: [], shake: 0, nudge: null, bounce: null, ended: false, keys: {}, press: {},
  onEnd: null, // ui: called with the sheet once its last row is revealed
  demo: null,
};

// ---------- layout ----------
export function geo() {
  const H = V.H, hud = 50;
  const keyH = H >= 690 ? 54 : H >= 640 ? 50 : 46, kgap = 6, side = 4;
  const kbTop = H - 10 - keyH * 3 - kgap * 2;
  const top = hud + 6, bottom = kbTop - 12, gap = 7, pad = 12;
  const T = Math.floor(Math.min(60, (bottom - top - pad * 2 - gap * 5) / 6, (W - 40 - gap * 4) / 5));
  const gw = T * 5 + gap * 4, gh = T * 6 + gap * 5;
  const gx = Math.round((W - gw) / 2), gy = Math.round(top + (bottom - top - gh) / 2);
  const u = (W - side * 2 - kgap * 9) / 10;
  const keys = [];
  KEY_ROWS.forEach((row, ri) => {
    const ks = row.split(''); if (ri === 2) { ks.unshift('enter'); ks.push('del'); }
    const wOf = (k) => (k.length > 1 ? u * 1.5 + kgap * 0.25 : u);
    const tw = ks.reduce((s, k) => s + wOf(k), 0) + kgap * (ks.length - 1);
    let x = (W - tw) / 2; const y = kbTop + ri * (keyH + kgap);
    for (const k of ks) { keys.push({ k, x, y, w: wOf(k), h: keyH }); x += wOf(k) + kgap; }
  });
  return { hud, T, gap, gx, gy, gw, gh, pad, sheet: { x: gx - pad, y: gy - pad, w: gw + pad * 2, h: gh + pad * 2 }, keys, kbTop, keyH };
}
export const tileAt = (g, r, c) => ({ x: g.gx + c * (g.T + g.gap), y: g.gy + r * (g.T + g.gap) });

// ---------- a day's board ----------
export function startBoard(day, sheet) {
  S.day = day; S.sheet = sheet; S.cur = ''; S.reveal = null; S.pop = []; S.shake = 0; S.nudge = null; S.bounce = null;
  S.shown = sheet.g.length; S.ended = sheet.st !== 'playing'; S.keys = R.keyState(sheet.g, sheet.w); S.press = {};
  clearParts(); hideHint();
  if (!S.ended && !sheet.g.length) hint('first');
}
const finished = () => S.sheet && S.sheet.st !== 'playing';
export const canType = () => app.screen === 'play' && S.sheet && !S.reveal && !S.ended;
export function musicLevel() {
  if (!S.sheet) return 0;
  if (S.sheet.st === 'won') return 3;
  const p = R.progress(S.sheet.g.slice(0, S.shown), S.sheet.w);
  return p >= 4 ? 3 : p >= 2.5 ? 2 : p >= 1 ? 1 : 0;
}

export function key(k) {
  S.press[k] = S.t;
  if (!canType()) return;
  if (k === 'enter') return submit();
  if (k === 'del') { if (S.cur) { S.cur = S.cur.slice(0, -1); A.sfx.del(); } return; }
  if (!/^[a-z]$/.test(k) || S.cur.length >= R.LETTERS) return;
  S.cur += k; S.pop[S.cur.length - 1] = S.t; A.sfx.key(S.cur.length - 1);
  if (SAVE.hapt !== false && navigator.vibrate && !V.reduced) try { navigator.vibrate(6); } catch (e) {}
}
function submit() {
  const sh = S.sheet, why = R.refuse(S.cur, sh.g, sh.w, sh.g.length ? sh.strict : SAVE.strict);
  if (why) { toast(why); S.nudge = S.t; A.sfx.bad(); return; }
  if (!sh.g.length) { sh.strict = SAVE.strict || undefined; if (!sh.strict) delete sh.strict; $('playPing').click(); }
  sh.g.push(S.cur); S.cur = '';
  sh.st = R.status(sh.g, sh.w);
  if (sh.practice) {
    SAVE.practice = sh;
    if (sh.st !== 'playing') { const p = SAVE.pstats; p.played++; if (sh.st === 'won') { p.won++; p.dist[sh.g.length - 1]++; } }
  } else SAVE.days[S.day] = sh;
  persist();
  S.reveal = { row: sh.g.length - 1, t0: S.t, done: [] };
  hideHint();
}

// ---------- update ----------
export function update(dt) {
  S.t += dt;
  updateParts(dt);
  S.shake = Math.max(0, S.shake - dt * 14);
  const rv = S.reveal;
  if (rv) {
    const g = geo(), res = R.score(S.sheet.g[rv.row], S.sheet.w);
    for (let c = 0; c < R.LETTERS; c++) {
      if (rv.done[c] || S.t - rv.t0 < c * STAMP_GAP + SLAM) continue;
      rv.done[c] = true;
      const p = tileAt(g, rv.row, c), cx = p.x + g.T / 2, cy = p.y + g.T / 2, kind = res[c];
      A.sfx.stamp(c, kind);
      if (kind !== 'miss') { spatter(cx, cy, MARK[kind].fill, kind === 'hit' ? 12 : 8); if (!V.reduced) S.shake = Math.max(S.shake, kind === 'hit' ? 2.2 : 1.2); }
      if (kind === 'hit') sparks(cx, cy, '#fff7e8', 6);
    }
    if (S.t - rv.t0 >= (R.LETTERS - 1) * STAMP_GAP + STAMP_LEN) endRow(res);
  }
}
const SAY = { hit: 'right place', near: 'elsewhere', miss: 'not in word' };
export function say(text) { const el = $('sr'); el.textContent = ''; setTimeout(() => { el.textContent = text; }, 30); }
function endRow(res) {
  S.reveal = null; S.shown = S.sheet.g.length; S.keys = R.keyState(S.sheet.g, S.sheet.w);
  const g = geo(), sh = S.sheet, word = sh.g[sh.g.length - 1];
  say(`Row ${sh.g.length}, ${word}: ` + [...word].map((ch, i) => `${ch.toUpperCase()} ${SAY[res[i]]}`).join(', ') +
    (sh.st === 'won' ? '. Solved!' : sh.st === 'lost' ? `. Out of rows. The word was ${sh.w}.` : `. ${R.ROWS - sh.g.length} rows left.`));
  if (sh.st === 'won') {
    S.ended = true; S.bounce = S.t;
    const n = sh.g.length, mid = tileAt(g, n - 1, 2);
    comic(W / 2, Math.max(g.gy + 30, mid.y - 18), R.PRAISE[n - 1], MARK.hit.fill, true);
    ring(W / 2, mid.y + g.T / 2, MARK.hit.fill, true);
    slips(W, [CREAM, PAPER, MARK.hit.fill, MARK.near.fill, WEEK[dow()].accent]);
    A.sfx.win(n);
    setTimeout(() => S.onEnd && S.onEnd(sh), 1700);
  } else if (sh.st === 'lost') {
    S.ended = true;
    comic(W / 2, g.gy + g.gh / 2, sh.w.toUpperCase(), MARK.miss.dark, true);
    A.sfx.lose();
    setTimeout(() => S.onEnd && S.onEnd(sh), 1900);
  } else {
    // teach each mark the first time it shows
    if (res.includes('hit') && !SAVE.hintsSeen.hit) hint('hit');
    else if (res.includes('near') && !SAVE.hintsSeen.near) hint('near');
    else if (!SAVE.hintsSeen.miss && res.includes('miss')) hint('miss');
  }
}

// ---------- hints and toasts (DOM) ----------
let hintTimer = 0, toastTimer = 0;
export function hint(id) {
  if (SAVE.hintsSeen[id]) return;
  SAVE.hintsSeen[id] = true; persist();
  const el = $('hint'); el.textContent = HINTS[id]; el.classList.add('show');
  clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, 4200);
}
export function hideHint() { $('hint').classList.remove('show'); }
export function toast(text) {
  const el = $('toast'); el.textContent = text; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1400);
}

// ---------- drawing ----------
export const dow = () => (S.day ? R.dateOf(S.day) : new Date()).getDay();
let wallCache = null, wallKey = '';
function wall(d) {
  const k = d + ':' + V.H;
  if (wallKey === k) return wallCache;
  const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = V.H * 2;
  const c = cv.getContext('2d'); c.scale(2, 2);
  const wk = WEEK[d], gr = c.createLinearGradient(0, 0, 0, V.H);
  gr.addColorStop(0, wk.wall[0]); gr.addColorStop(1, wk.wall[1]);
  c.fillStyle = gr; c.fillRect(0, 0, W, V.H);
  // a printer's type case on the wall: rows of compartments, big and small
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let y = 8; y < V.H; y += 46) {
    let x = 6;
    while (x < W - 6) {
      const w = Math.min(W - 6 - x, [22, 30, 46, 64][Math.floor(rnd() * 4)]);
      c.fillStyle = 'rgba(0,0,0,.18)'; roundRectOn(c, x, y, w - 4, 40, 5); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 1.5; c.stroke();
      if (rnd() < 0.35) { c.fillStyle = 'rgba(255,255,255,.06)'; c.font = `900 ${12 + rnd() * 10}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String.fromCharCode(65 + Math.floor(rnd() * 26)), x + (w - 4) / 2, y + 21); }
      x += w;
    }
  }
  // vignette
  const vg = c.createRadialGradient(W / 2, V.H * 0.45, 60, W / 2, V.H * 0.45, V.H * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)');
  c.fillStyle = vg; c.fillRect(0, 0, W, V.H);
  wallKey = k; wallCache = cv; return cv;
}
function roundRectOn(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

const motes = Array.from({ length: 22 }, (_, i) => ({ x: (i * 97) % W, y: (i * 173) % 700, s: 0.6 + ((i * 37) % 10) / 10, p: i }));
function drawWall(d, pu) {
  const c = V.ctx; c.drawImage(wall(d), 0, 0, W, V.H);
  if (V.reduced) return;
  // dust in the light, breathing with the music
  c.fillStyle = WEEK[d].motes;
  for (const m of motes) {
    const y = (m.y - S.t * 6 * m.s) % V.H, yy = y < 0 ? y + V.H : y, x = m.x + Math.sin(S.t * 0.4 + m.p) * 12;
    c.globalAlpha = 0.12 + 0.18 * pu * (m.p % 3 === 0 ? 1 : 0.4);
    c.beginPath(); c.arc(x, yy, 1.2 * m.s + 0.5, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
}
function pulseNow() { const p = A.pulse(); return p || 0.5 + 0.5 * Math.sin(S.t * 2.6); }

// One tile. `mark` is null for a wooden block or 'hit' / 'near' / 'miss' once
// stamped; `ink` (0..1) floods the mark's colour in from the centre.
function drawTile(x, y, T, letter, mark, ink, scale) {
  const c = V.ctx, f = finishOf(SAVE.finish), r = Math.max(5, T * 0.14);
  c.save();
  if (scale !== 1) { c.translate(x + T / 2, y + T / 2); c.scale(scale, scale); c.translate(-x - T / 2, -y - T / 2); }
  if (!letter && !mark) {
    // an empty slot in the forme
    roundRect(x, y, T, T, r); c.fillStyle = '#e8d8b8'; c.fill();
    c.lineWidth = 2; c.strokeStyle = 'rgba(42,15,44,.25)'; c.stroke();
    roundRect(x + 3, y + 3, T - 6, T - 6, r - 2); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; c.stroke();
    c.restore(); return;
  }
  const edge = Math.max(3, T * 0.07);
  // the block's side, then its face
  roundRect(x, y + edge, T, T - edge, r); c.fillStyle = mark && ink >= 1 ? MARK[mark].dark : f.edge; c.fill();
  roundRect(x, y, T, T - edge, r);
  const gr = c.createLinearGradient(0, y, 0, y + T);
  gr.addColorStop(0, f.face[0]); gr.addColorStop(1, f.face[1]); c.fillStyle = gr; c.fill();
  // wood grain / stone veins
  c.save(); roundRect(x, y, T, T - edge, r); c.clip();
  c.strokeStyle = hexA(f.grain, 0.45); c.lineWidth = 1;
  for (let i = 0; i < 3; i++) { const yy = y + T * (0.25 + i * 0.22); c.beginPath(); c.moveTo(x, yy); c.bezierCurveTo(x + T * 0.3, yy - 3, x + T * 0.6, yy + 4, x + T, yy - 1); c.stroke(); }
  if (mark && ink > 0) {
    const m = MARK[mark];
    c.beginPath(); c.arc(x + T / 2, y + T / 2, T * 0.75 * Math.min(1, ink), 0, Math.PI * 2);
    c.fillStyle = m.fill; c.fill();
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x, y, T, T * 0.3);
  }
  c.restore();
  roundRect(x, y, T, T, r); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  if (letter) {
    const inked = mark && ink >= 0.5, m = mark && MARK[mark];
    const size = Math.round(T * 0.56), cy = y + (T - edge) / 2 + 1;
    c.font = `900 ${size}px ${inked ? "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" : f.font}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (inked) { c.lineJoin = 'round'; c.lineWidth = Math.max(3, size * 0.16); c.strokeStyle = m.dark; c.strokeText(letter.toUpperCase(), x + T / 2, cy); }
    c.fillStyle = inked ? m.text : f.letter;
    c.fillText(letter.toUpperCase(), x + T / 2, cy);
    // the marks' shapes, so colour never works alone
    if (inked && mark === 'hit') { roundRect(x + T * 0.3, y + T - edge - T * 0.14, T * 0.4, Math.max(3, T * 0.07), 2); c.fillStyle = CREAM; c.fill(); }
    if (inked && mark === 'near') { c.beginPath(); c.arc(x + T * 0.8, y + T * 0.2, Math.max(3, T * 0.075), 0, Math.PI * 2); c.fillStyle = CREAM; c.fill(); c.lineWidth = 1.5; c.strokeStyle = m.dark; c.stroke(); }
  }
  c.restore();
}

function drawSheet(g, d, pu) {
  const c = V.ctx, sh = g.sheet;
  c.fillStyle = OUT; roundRect(sh.x, sh.y + 6, sh.w, sh.h, 16); c.fill();
  roundRect(sh.x, sh.y, sh.w, sh.h, 16); c.fillStyle = PAPER; c.fill(); c.lineWidth = 3.5; c.strokeStyle = OUT; c.stroke();
  // faint chase lines of the forme
  c.strokeStyle = 'rgba(42,15,44,.08)'; c.lineWidth = 1;
  for (let r = 1; r < R.ROWS; r++) { const y = g.gy + r * (g.T + g.gap) - g.gap / 2; c.beginPath(); c.moveTo(sh.x + 8, y); c.lineTo(sh.x + sh.w - 8, y); c.stroke(); }
  // corner screws
  for (const [x, y] of [[sh.x + 8, sh.y + 8], [sh.x + sh.w - 8, sh.y + 8], [sh.x + 8, sh.y + sh.h - 8], [sh.x + sh.w - 8, sh.y + sh.h - 8]]) {
    c.beginPath(); c.arc(x, y, 2.6, 0, Math.PI * 2); c.fillStyle = '#b9a27a'; c.fill();
  }
  if (S.sheet && S.sheet.strict) {
    c.save(); c.translate(sh.x + sh.w - 30, sh.y + 2); c.rotate(0.12);
    roundRect(-26, -8, 52, 16, 4); c.fillStyle = MARK.near.fill; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    c.font = '900 9px system-ui, sans-serif'; c.fillStyle = CREAM; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('STRICT', 0, 1); c.restore();
  }
}

function drawBoard(g, pu) {
  const sh = S.sheet; if (!sh) return;
  const rv = S.reveal;
  for (let r = 0; r < R.ROWS; r++) {
    let dx = 0;
    if (S.nudge != null && r === sh.g.length && S.t - S.nudge < 0.35) { const a = S.t - S.nudge; dx = Math.sin(a * 55) * 7 * (1 - a / 0.35); }
    const res = r < sh.g.length ? R.score(sh.g[r], sh.w) : null;
    for (let col = 0; col < R.LETTERS; col++) {
      const p = tileAt(g, r, col); let x = p.x + dx, y = p.y, letter = '', mark = null, ink = 0, scale = 1;
      if (r < sh.g.length) {
        letter = sh.g[r][col];
        if (rv && rv.row === r) {
          const a = S.t - rv.t0 - col * STAMP_GAP;
          if (a > 0) {
            if (V.reduced) { mark = a >= SLAM ? res[col] : null; ink = a >= SLAM ? 1 : 0; }
            else if (a < SLAM) { scale = 1 + 0.12 * Math.sin((a / SLAM) * Math.PI / 2); y -= 6 * (a / SLAM); }
            else { const b = a - SLAM; mark = res[col]; ink = clamp(b / 0.14, 0, 1); scale = b < 0.06 ? 0.9 + b * 1.6 : 1; }
          }
        } else { mark = res[col]; ink = 1; }
        if (S.bounce != null && r === sh.g.length - 1 && sh.st === 'won' && !V.reduced) {
          const a = S.t - S.bounce - col * 0.09;
          if (a > 0 && a < 0.42) y -= Math.sin((a / 0.42) * Math.PI) * g.T * 0.32;
        }
      } else if (r === sh.g.length && !S.ended) {
        letter = S.cur[col] || '';
        if (letter && S.pop[col] != null && !V.reduced) { const a = S.t - S.pop[col]; if (a < 0.12) scale = 1 + 0.18 * (1 - a / 0.12); }
      }
      drawTile(x, y, g.T, letter, mark, ink, scale);
      // the caret on the next empty slot
      if (!letter && r === sh.g.length && col === S.cur.length && canType()) {
        const c = V.ctx; c.fillStyle = hexA(INK, 0.35 + 0.35 * pu);
        roundRect(x + g.T * 0.3, y + g.T * 0.74 - pu * 2, g.T * 0.4, 4, 2); c.fill();
      }
    }
  }
}

function drawKeys(g) {
  const c = V.ctx;
  for (const kk of g.keys) {
    const st = S.keys[kk.k], held = S.t - (S.press[kk.k] ?? -9) < 0.1, sink = held ? 3 : 0, r = 9;
    const face = st ? MARK[st].fill : kk.k === 'enter' ? WEEK[dow()].accent : CREAM;
    const txt = st ? MARK[st].text : INK;
    c.fillStyle = OUT; roundRect(kk.x, kk.y + 4, kk.w, kk.h - 4, r); c.fill();
    roundRect(kk.x, kk.y + sink, kk.w, kk.h - 4, r); c.fillStyle = face; c.fill();
    c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    if (!st) { c.fillStyle = 'rgba(255,255,255,.45)'; roundRect(kk.x + 4, kk.y + sink + 3, kk.w - 8, 5, 3); c.fill(); }
    const lab = kk.k === 'enter' ? 'SET' : kk.k === 'del' ? '⌫' : kk.k.toUpperCase();
    c.font = `900 ${kk.k.length > 1 ? 15 : Math.min(19, kk.h * 0.38)}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = txt;
    c.fillText(lab, kk.x + kk.w / 2, kk.y + sink + (kk.h - 4) / 2 + 1);
    if (st === 'hit') { c.fillStyle = CREAM; c.fillRect(kk.x + kk.w / 2 - 5, kk.y + sink + kk.h - 12, 10, 2.5); }
    if (st === 'near') { c.beginPath(); c.arc(kk.x + kk.w - 6, kk.y + sink + 6, 2.5, 0, Math.PI * 2); c.fillStyle = CREAM; c.fill(); }
  }
}
export function keyAt(x, y) {
  const g = geo();
  for (const kk of g.keys) if (x >= kk.x - 2.5 && x <= kk.x + kk.w + 2.5 && y >= kk.y - 3 && y <= kk.y + kk.h + 3) return kk.k;
  return null;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const shortDate = (day) => { const d = R.dateOf(day); return `${WEEK[d.getDay()].name.slice(0, 3)} ${d.getDate()} ${MON[d.getMonth()]}`; };
function drawHud(g, pu, streak) {
  const c = V.ctx, d = dow(), wk = WEEK[d];
  c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, 0, W, g.hud); c.fillStyle = OUT; c.fillRect(0, g.hud - 3, W, 3);
  label('LEXIGRID', 12, 18, 19, wk.accent, 'left');
  c.font = '800 11.5px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = CREAM;
  c.fillText(S.sheet && S.sheet.practice ? 'Practice press · not counted' : `${S.sheet && S.sheet.late ? 'Late edition · ' : ''}No. ${S.day} · ${shortDate(S.day)}`, 13, 38);
  if (streak > 0) {
    // the streak sits beside the name, clear of the buttons on the right
    const x = 148, s = 1 + pu * 0.06;
    c.save(); c.translate(x, 18); c.scale(s, s);
    roundRect(-23, -11, 46, 22, 11); c.fillStyle = CREAM; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    c.font = '900 12px system-ui, sans-serif'; c.textAlign = 'center'; c.fillStyle = INK; c.fillText(`🔥${streak}`, 0, 1);
    c.restore();
  }
}

export let streakNow = 0;
export function setStreak(n) { streakNow = n; }
export function drawScene(dt) {
  const c = V.ctx, g = geo(), d = dow(), pu = V.reduced ? 0.5 : pulseNow();
  c.clearRect(0, 0, W, V.H);
  drawWall(d, pu);
  c.save();
  if (S.shake > 0) c.translate((Math.random() - 0.5) * S.shake * 2, (Math.random() - 0.5) * S.shake * 2);
  drawSheet(g, d, pu);
  drawBoard(g, pu);
  c.restore();
  drawKeys(g);
  drawHud(g, pu, streakNow);
  drawParts();
}

// ---------- the title's demo: one row of type that sets itself ----------
export function drawMenuScene(dt) {
  S.t += dt; updateParts(dt);
  const c = V.ctx, d = new Date().getDay(), pu = V.reduced ? 0.5 : pulseNow();
  c.clearRect(0, 0, W, V.H);
  drawWall(d, pu);
  const T = 44, gap = 7, gx = (W - (T * 5 + gap * 4)) / 2, gy = V.H - 128;
  let dm = S.demo;
  if (!dm) {
    const w = ANSWERS[Math.floor(Math.random() * ANSWERS.length)], gs = [];
    let cand = ANSWERS;
    while (gs.length < 4) { const pick = cand[Math.floor(Math.random() * cand.length)]; gs.push(pick); if (pick === w) break; cand = R.candidates(ANSWERS, gs, w); }
    dm = S.demo = { w, gs, i: 0, t0: S.t, len: 2.4 };
  }
  // each demo word types in, stamps, holds, then the next
  const a = S.t - dm.t0, word = dm.gs[dm.i], res = R.score(word, dm.w);
  c.fillStyle = OUT; roundRect(gx - 12, gy - 12 + 6, T * 5 + gap * 4 + 24, T + 24, 14); c.fill();
  roundRect(gx - 12, gy - 12, T * 5 + gap * 4 + 24, T + 24, 14); c.fillStyle = PAPER; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  for (let i = 0; i < 5; i++) {
    const typed = a > 0.12 * i, st = a - 0.75 - i * 0.18;
    let mark = null, ink = 0, scale = 1, y = gy;
    if (st > 0) { mark = res[i]; ink = Math.min(1, st / 0.14); if (st < 0.06 && !V.reduced) scale = 0.92; }
    else if (st > -SLAM && !V.reduced) { scale = 1.08; y -= 4; }
    drawTile(gx + i * (T + gap), y, T, typed ? word[i] : '', mark, ink, scale);
    if (st > 0 && st < dt * 1.5 && mark === 'hit') spatter(gx + i * (T + gap) + T / 2, gy + T / 2, MARK.hit.fill, 6);
  }
  if (a > dm.len - 0.01) { if (dm.i < dm.gs.length - 1) { dm.i++; dm.t0 = S.t; } else S.demo = null; }
  drawParts();
}

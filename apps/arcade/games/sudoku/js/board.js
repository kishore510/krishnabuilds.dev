// The play view: the belfry strip with the nine tower bells at the top, the
// grid, and the keypad of handbells at the bottom (the tool bar between them
// is DOM, in index.html). Layout, drawing, input, hints and the effects of
// every move. The rules of a move live in puzzle.js.
import { V, OUT, hexA, mix, roundRect, label, glow, star4, clamp, hash } from './gfx.js';
import * as L from './logic.js';
import * as P from './puzzle.js';
import { TECH, GRADES, METAL, DIGIT_COL, INK, PAPER, GIVEN_BG, tierOf, HINTS } from './data.js';
import { SAVE, persist } from './save.js';
import * as A from './audio.js';
import { parts, updateParts, drawParts, popText, sparks, ring, comic, clearParts, slips } from './fx.js';

const W = 360;
export const S = { P: null, sel: -1, held: 0, notes: false, hint: null, hintStage: 0, anim: [], swing: Array(10).fill(0), swingV: Array(10).fill(0), shake: 0, won: false, wonAt: 0, t: 0, flash: 0 };
// hooks the UI fills in: hint text, screen-reader line, a bell cast, a tier, the solve, button states
export const hooks = { hint() {}, hideHint() {}, say() {}, cast() {}, tier() {}, solved() {}, changed() {}, toast() {} };

// ---------- layout ----------
export const LY = { hud: 44, towerTop: 44, towerH: 80, gx: 9, gy: 130, cell: 38, grid: 342, barY: 480, keyY: 530, keyH: 56, keyW: 36, keyGap: 3, keyX: 6 };
export function layout(H) {
  const cell = 38, grid = cell * 9, keyH = H >= 680 ? 60 : 54, bar = 50, bottom = 10;
  const keyY = H - bottom - keyH, barY = keyY - 8 - bar, gy = barY - 8 - grid;
  Object.assign(LY, { cell, grid, gx: (W - grid) / 2, gy, barY, keyY, keyH, towerTop: LY.hud, towerH: gy - 8 - LY.hud, keyW: 37, keyGap: 2.5 });
  LY.keyX = (W - (9 * LY.keyW + 8 * LY.keyGap)) / 2;
}
const cellX = (i) => LY.gx + L.col(i) * LY.cell, cellY = (i) => LY.gy + L.row(i) * LY.cell;
const keyRect = (d) => ({ x: LY.keyX + (d - 1) * (LY.keyW + LY.keyGap), y: LY.keyY, w: LY.keyW, h: LY.keyH });
// The tower's bells hang from one beam on short screens, or two on tall
// ones (the four trebles above, the five bigger bells below). Each slot is
// { x, beamY, size }; a bell hangs size * 1.05 below its beam.
export function bellRows() {
  const top = LY.towerTop, h = LY.towerH;
  if (h >= 168) {
    const s1 = Math.min(21, (h - 40) * 0.12), s2 = Math.min(28, (h - 40) * 0.16);
    const y1 = top + 16, y2 = y1 + s1 * 2.3 + 34;
    return [{ y: y1, bells: [1, 2, 3, 4], size: s1, x0: 58, x1: W - 58 }, { y: y2, bells: [5, 6, 7, 8, 9], size: s2, x0: 40, x1: W - 40 }];
  }
  return [{ y: top + 10, bells: [1, 2, 3, 4, 5, 6, 7, 8, 9], size: clamp((h - 24) / 2.5, 10, 18.5), x0: 14, x1: W - 14 }];
}
function bellSlot(t) {
  for (const r of bellRows()) {
    const k = r.bells.indexOf(t); if (k < 0) continue;
    const w = (r.x1 - r.x0) / r.bells.length;
    return { x: r.x0 + w * (k + 0.5), beamY: r.y, size: r.size * (0.86 + 0.03 * k), y: r.y + r.size * 1.05 + 4 };
  }
}

// ---------- starting ----------
export function begin(meta, saved) {
  S.P = P.newGame(meta.grade, meta.idx, meta.tf, saved);
  S.sel = -1; S.held = 0; S.notes = false; S.hint = null; S.hintStage = 0; S.anim = []; S.won = S.P.done; S.wonAt = 0; S.shake = 0;
  clearParts();
  hooks.changed();
}
export function save() { if (S.P && !S.P.done) { SAVE.game = P.record(S.P); persist(); } }
export function musicLevel() {
  if (!S.P) return 0;
  const g = S.P.given.filter(Boolean).length, k = (P.filled(S.P) - g) / Math.max(1, 81 - g);
  return S.won ? 3 : k >= 0.8 ? 3 : k >= 0.5 ? 2 : k >= 0.22 ? 1 : 0;
}
export function seen(k) { if (!SAVE.hintsSeen[k]) { SAVE.hintsSeen[k] = true; persist(); return false; } return true; }
function once(k, text, delay) { if (SAVE.hintsSeen[k]) return; seen(k); setTimeout(() => hooks.hint(text), delay || 0); }

// ---------- moves ----------
function clearHint() { if (S.hint) { S.hint = null; S.hintStage = 0; hooks.hideHint(); } }
export function select(i) {
  if (!S.P || S.won) return;
  clearHint();
  if (S.held && !S.P.fixed[i]) { S.sel = i; input(S.held); return; }
  S.sel = S.sel === i && !S.held ? -1 : i;
  A.sfx.select();
  hooks.changed();
}
// a digit from the keypad or the keyboard
export function press(d) {
  if (!S.P || S.won) return;
  const P0 = S.P, editable = S.sel >= 0 && !P0.fixed[S.sel];
  if (S.held) { S.held = S.held === d ? 0 : d; A.sfx.toggle(!!S.held); hooks.changed(); return; }
  if (!editable) {
    S.held = d; A.sfx.toggle(true); hooks.changed();
    once('held', 'Holding ' + d + ': tap every cell it goes in. Tap ' + d + ' again to let go.');
    return;
  }
  input(d);
}
function input(d) {
  const P0 = S.P, i = S.sel;
  if (i < 0 || P0.fixed[i]) return;
  clearHint();
  if (S.notes) {
    const r = P.toggleNote(P0, i, d); if (!r.ok) { A.sfx.nope(); return; }
    A.sfx.note(d, r.on); S.anim.push({ k: 'note', i, d, t0: S.t });
    afterMove(); return;
  }
  const r = P.placeDigit(P0, i, d, { autoClear: SAVE.autoClear });
  if (!r.ok) { A.sfx.nope(); return; }
  if (r.erased !== undefined) { A.sfx.erase(); afterMove(); return; }
  placed(r);
  afterMove();
}
function placed(r) {
  const x = cellX(r.i) + LY.cell / 2, y = cellY(r.i) + LY.cell / 2, col = DIGIT_COL[r.d];
  S.anim.push({ k: 'pop', i: r.i, t0: S.t });
  const lastOne = P.remaining(S.P, r.d) === 0;
  if (r.clash.length) {
    A.sfx.clash(r.d); S.shake = V.reduced ? 0 : 0.25; S.anim.push({ k: 'clash', cells: r.clash, t0: S.t });
    once('conflict', HINTS.conflict, 300);
    hooks.say(`${r.d} clashes with another ${r.d}.`);
  } else {
    A.sfx.digit(r.d, lastOne); ring(x, y, col, false);
    if (!r.right && SAVE.flagWrong) { A.sfx.clash(r.d); S.anim.push({ k: 'clash', cells: [r.i], t0: S.t }); }
  }
  if (r.right && r.credit > 0) credit(r.credit, x, y);
  if (r.houses.length) {
    r.houses.forEach((h, k) => {
      const cells = L.HOUSES[h];
      cells.forEach((j, n) => S.anim.push({ k: 'peal', i: j, d: S.P.board[j], t0: S.t + 0.18 + k * 0.55 + n * 0.055 }));
      A.sfx.peal(cells.map((j) => S.P.board[j]), k);
    });
    comic(x, y - 26, r.houses.length > 1 ? 'Peal x' + r.houses.length + '!' : 'Peal!', GRADES[S.P.grade].accent, r.houses.length > 1);
    once('peal', HINTS.peal, 1200);
  }
  if (lastOne && !r.clash.length) { const k = keyRect(r.d); sparks(k.x + k.w / 2, k.y + k.h / 2, DIGIT_COL[r.d], 10); }
  hooks.say(`${r.d} placed${r.credit > 0 ? ', ' + TECH[r.credit].name : ''}.`);
  if (r.solved) win();
}
// a placement that needed technique t: its tower bell swings, and the save counts it
function credit(t, x, y) {
  const before = tierOf(t, SAVE.uses[t]);
  SAVE.uses[t]++;
  const after = tierOf(t, SAVE.uses[t]);
  S.swingV[t] += V.reduced ? 2 : 6; A.sfx.tower(t);
  if (t >= 3 || before === 0) popText(x, y - 20, TECH[t].name, GRADES[S.P.grade].accent, t >= 3 ? 13 : 11);
  if (before === 0) {
    if (!SAVE.fresh.includes(t)) SAVE.fresh.push(t);
    A.sfx.cast(t); const b = bellSlot(t); comic(b.x, b.y + b.size + 8, 'Cast!', '#c2410c', true); sparks(b.x, b.y, METAL[1][1], 16);
    hooks.cast(t);
    once('credit', HINTS.credit, 3600);
  } else if (after > before) { A.sfx.tune(t); const b = bellSlot(t); ring(b.x, b.y, METAL[after][1], true); hooks.tier(t, after); }
}
function afterMove() { save(); hooks.changed(); }
export function erase() {
  if (!S.P || S.won || S.sel < 0) { A.sfx.nope(); return; }
  clearHint();
  const r = P.eraseCell(S.P, S.sel); if (!r.ok) { A.sfx.nope(); return; }
  A.sfx.erase(); S.anim.push({ k: 'pop', i: S.sel, t0: S.t }); afterMove();
}
export function undo() {
  if (!S.P || S.won) return;
  clearHint();
  const i = P.undo(S.P); if (i == null) { A.sfx.nope(); return; }
  A.sfx.undo(); S.sel = i; S.anim.push({ k: 'pop', i, t0: S.t }); afterMove();
}
export function toggleNotes() {
  if (!S.P || S.won) return;
  S.notes = !S.notes; A.sfx.toggle(S.notes); hooks.changed();
  if (S.notes) once('notes', HINTS.notes);
}
export function fillNotes() {
  if (!S.P || S.won) return;
  clearHint();
  const r = P.fillNotes(S.P); if (!r.ok) { A.sfx.nope(); return; }
  r.cells.forEach((i, n) => S.anim.push({ k: 'note', i, d: 0, t0: S.t + n * 0.006 }));
  A.sfx.note(5, true); S.notes = true; afterMove();
}

// ---------- hints: look, why, do ----------
export function hint() {
  if (!S.P || S.won) return;
  if (!S.hint) {
    const h = P.hintFor(S.P);
    if (!h) { hooks.hint('No step of these nine techniques gets further from here. Check your digits?'); A.sfx.nope(); return; }
    S.hint = h; S.hintStage = 0; S.P.hints++; once('hint', HINTS.hint, 4600);
  }
  S.hintStage++;
  const h = S.hint;
  if (h.wrong !== undefined) {
    if (S.hintStage === 1) hooks.hint(`One of your digits doesn't fit the solution. Look in ${L.houseName(L.HOUSES_OF[h.wrong][2])}.`);
    else if (S.hintStage === 2) hooks.hint(`This ${h.d} is wrong: the grid can't be finished with it.`);
    else { S.sel = h.wrong; const i = h.wrong; clearHint(); P.eraseCell(S.P, i); A.sfx.erase(); S.anim.push({ k: 'pop', i, t0: S.t }); afterMove(); return; }
    A.sfx.hint(S.hintStage); S.anim.push({ k: 'hint', t0: S.t }); save(); return;
  }
  if (S.hintStage === 1) hooks.hint(lookText(h));
  else if (S.hintStage === 2) hooks.hint(whyText(h));
  else {
    const [i, d] = h.place; clearHint(); S.sel = i; S.held = 0;
    const r = P.placeDigit(S.P, i, d, { autoClear: SAVE.autoClear, noCredit: true });
    // a hinted digit rings, but earns no bell
    if (r.ok) { A.sfx.digit(d); ring(cellX(i) + LY.cell / 2, cellY(i) + LY.cell / 2, DIGIT_COL[d], false); S.anim.push({ k: 'pop', i, t0: S.t });
      if (r.houses.length) { r.houses.forEach((hh, k) => { L.HOUSES[hh].forEach((j, n) => S.anim.push({ k: 'peal', i: j, d: S.P.board[j], t0: S.t + 0.18 + k * 0.55 + n * 0.055 })); A.sfx.peal(L.HOUSES[hh].map((j) => S.P.board[j]), k); }); }
      if (r.solved) win();
    }
    afterMove(); return;
  }
  A.sfx.hint(S.hintStage); S.anim.push({ k: 'hint', t0: S.t }); save();
}
function lookText(h) {
  const k = h.key;
  if (k.place) return `Look at ${L.houseName(k.house ?? L.HOUSES_OF[k.place[0]][2])}.`;
  if (k.tech === 9) return 'Look at the three highlighted cells, each with two digits left.';
  if (k.tech === 8) return `Look at where ${k.digits[0]} can go on ${L.houseName(k.houses[0])} and ${L.houseName(k.houses[1])}.`;
  return `Look at ${L.houseName(k.house)}: try pencilling in what fits.`;
}
const list = (ds) => (ds.length === 2 ? `${ds[0]} and ${ds[1]}` : ds.slice(0, -1).join(', ') + ' and ' + ds[ds.length - 1]);
export function stepText(k) {
  const d = k.digits[0];
  switch (k.tech) {
    case 1: return `Single: this cell can only be ${d}. Its row, column and box hold every other digit.`;
    case 2: return `Hidden single: in ${L.houseName(k.house)}, ${d} fits only here.`;
    case 3: return `Pointing: in ${L.houseName(k.houses[0])}, ${d} can only be on ${L.houseName(k.houses[1])}, so no other cell of ${L.houseName(k.houses[1])} can be ${d}.`;
    case 4: return `Claiming: on ${L.houseName(k.houses[0])}, ${d} can only be in ${L.houseName(k.houses[1])}, so ${d} leaves the rest of that box.`;
    case 5: return `Pair: two cells of ${L.houseName(k.house)} can only be ${list(k.digits)}, so those leave the rest of ${L.houseName(k.house)}.`;
    case 6: return `Hidden pair: in ${L.houseName(k.house)}, ${list(k.digits)} fit only these two cells, so nothing else goes in them.`;
    case 7: return `Triple: three cells of ${L.houseName(k.house)} hold only ${list(k.digits)}, so those leave the rest of ${L.houseName(k.house)}.`;
    case 8: { const lines = L.houseKind(k.houses[0]) === 'row' ? ['rows', 'columns'] : ['columns', 'rows']; return `X-Wing: on two ${lines[0]}, ${d} fits only in the same two ${lines[1]}, so ${d} leaves the rest of those ${lines[1]}.`; }
    case 9: { const [a, b, c] = k.digits; return `Y-Wing: the pivot is ${a} or ${b}, so one of the pincers must be ${c}. ${c} leaves every cell that sees both.`; }
  }
  return '';
}
function whyText(h) {
  if (h.key === h.final) return stepText(h.final);
  const [, d] = h.place;
  return `${stepText(h.key)} That leaves ${d} for the glowing cell.`;
}

// ---------- the solve ----------
function win() {
  S.won = true; S.wonAt = S.t; S.sel = -1; S.held = 0; clearHint();
  const rows = []; for (let r = 0; r < 9; r++) rows.push(L.HOUSES[r].map((i) => S.P.board[i]));
  A.sfx.solved(rows);
  for (let i = 0; i < 81; i++) S.anim.push({ k: 'peal', i, d: S.P.board[i], t0: S.t + 0.2 + L.row(i) * 0.32 + L.col(i) * 0.03 });
  for (let t = 1; t <= 9; t++) if (SAVE.uses[t]) S.swingV[t] += V.reduced ? 1.5 : 4 + t * 0.4;
  setTimeout(() => { comic(W / 2, LY.gy + LY.grid / 2, 'Rung!', GRADES[S.P.grade].accent, true); slips(W, [GRADES[S.P.grade].accent, '#ffd166', PAPER, METAL[4][0]]); }, 3200);
  SAVE.game = null; persist();
  hooks.changed();
  hooks.solved();
}
export function update(dt) {
  S.t += dt;
  if (S.P && !S.won && hooksPlaying()) S.P.sec += dt;
  for (let t = 1; t <= 9; t++) { S.swingV[t] += (-S.swing[t] * 30 - S.swingV[t] * 1.6) * dt; S.swing[t] += S.swingV[t] * dt; }
  S.shake = Math.max(0, S.shake - dt);
  S.anim = S.anim.filter((a) => S.t - a.t0 < 1.4);
  updateParts(dt);
}
let hooksPlaying = () => true;
export function setPlayingFn(fn) { hooksPlaying = fn; }

// ---------- input ----------
export function pointerDown(x, y) {
  if (!S.P) return;
  if (x >= LY.gx && x < LY.gx + LY.grid && y >= LY.gy && y < LY.gy + LY.grid) {
    const i = Math.floor((y - LY.gy) / LY.cell) * 9 + Math.floor((x - LY.gx) / LY.cell);
    select(i); return;
  }
  for (let d = 1; d <= 9; d++) { const k = keyRect(d); if (x >= k.x - 1 && x <= k.x + k.w + 1 && y >= k.y - 4 && y <= k.y + k.h + 6) { press(d); return; } }
  if (y > LY.towerTop && y < LY.towerTop + LY.towerH) {
    for (let t = 1; t <= 9; t++) {
      const b = bellSlot(t);
      if (Math.abs(x - b.x) < Math.max(18, b.size) && y > b.beamY && y < b.y + b.size * 1.2) {
        const u = SAVE.uses[t], tier = tierOf(t, u);
        S.swingV[t] += 3; A.sfx.tower(t);
        hooks.hint(tier ? `${TECH[t].name}: ${['', 'iron', 'bronze', 'silver', 'gold'][tier]}, rung ${u} times. ${TECH[t].what}` : `An uncast bell. Place a digit that needs ${TECH[t].name} to cast it. ${TECH[t].what}`);
        return;
      }
    }
  }
}
export function moveSel(dr, dc) {
  if (!S.P || S.won) return;
  if (S.sel < 0) { S.sel = 40; hooks.changed(); return; }
  const r = clamp(L.row(S.sel) + dr, 0, 8), c = clamp(L.col(S.sel) + dc, 0, 8);
  S.sel = r * 9 + c; A.sfx.select(); hooks.changed();
}
export function key(d) {
  if (!S.P || S.won) return;
  if (S.sel >= 0 && !S.P.fixed[S.sel]) { S.held = 0; input(d); } else press(d);
}

// ---------- drawing ----------
export function drawTower(grade, H, t, opts = {}) {
  const c = V.ctx, G = GRADES[grade], top = opts.top ?? LY.towerTop, h = opts.h ?? LY.towerH;
  // the window: sky through a tall arch
  const sky = c.createLinearGradient(0, top, 0, top + h);
  sky.addColorStop(0, G.sky[2]); sky.addColorStop(0.55, G.sky[1]); sky.addColorStop(1, G.sky[0]);
  c.fillStyle = G.wall; c.fillRect(0, 0, W, H);
  // brick courses on the wall
  c.strokeStyle = hexA('#000000', 0.13); c.lineWidth = 1.5; c.beginPath();
  for (let y = top + 6, k = 0; y < top + h + 20; y += 13, k++) { c.moveTo(0, y); c.lineTo(W, y); for (let x = (k % 2) * 13; x < W; x += 26) { c.moveTo(x, y); c.lineTo(x, y + 13); } }
  c.stroke();
  const ax = 34, aw = W - 68, ay = top + 6, ah = h + 30;
  c.save(); c.beginPath(); c.moveTo(ax, ay + ah); c.lineTo(ax, ay + aw / 2.6); c.quadraticCurveTo(ax, ay, W / 2, ay); c.quadraticCurveTo(ax + aw, ay, ax + aw, ay + aw / 2.6); c.lineTo(ax + aw, ay + ah); c.closePath(); c.clip();
  c.fillStyle = sky; c.fillRect(0, top, W, h + 40);
  scenery(grade, top, h, t);
  c.restore();
  // stone around the arch, and the louvres' shadow
  c.lineWidth = 4; c.strokeStyle = OUT; c.beginPath(); c.moveTo(ax, ay + ah); c.lineTo(ax, ay + aw / 2.6); c.quadraticCurveTo(ax, ay, W / 2, ay); c.quadraticCurveTo(ax + aw, ay, ax + aw, ay + aw / 2.6); c.lineTo(ax + aw, ay + ah); c.stroke();
  // the beams, and their bells
  for (const r of bellRows()) {
    c.fillStyle = G.wood; c.fillRect(r.x0 - 30, r.y - 7, r.x1 - r.x0 + 60, 11); c.lineWidth = 2.5; c.strokeStyle = OUT; c.strokeRect(r.x0 - 30, r.y - 7, r.x1 - r.x0 + 60, 11);
    c.fillStyle = hexA('#ffffff', 0.14); c.fillRect(r.x0 - 30, r.y - 5, r.x1 - r.x0 + 60, 2);
  }
  for (let tt = 1; tt <= 9; tt++) drawBell(tt, bellSlot(tt), t, opts.uses || SAVE.uses);
}
function scenery(grade, top, h, t) {
  const c = V.ctx, base = top + h + 30;
  if (grade === 5) { for (let k = 0; k < 40; k++) { const x = hash(k) * W, y = top + hash(k + 50) * h; const tw = 0.5 + 0.5 * Math.sin(t * 2 + k); c.fillStyle = hexA('#fff6d8', 0.4 + 0.5 * tw); c.fillRect(x, y, 1.6, 1.6); } star4(W * 0.72, top + h * 0.22, 6, '#fff6d8', t * 0.3); c.fillStyle = '#f2ecd0'; c.beginPath(); c.arc(W * 0.25, top + h * 0.25, 12, 0, Math.PI * 2); c.fill(); c.fillStyle = GRADES[5].sky[2]; c.beginPath(); c.arc(W * 0.25 + 5, top + h * 0.25 - 3, 10, 0, Math.PI * 2); c.fill(); }
  else {
    const sun = [null, [0.3, 0.85, '#ff8a5c'], [0.7, 0.4, '#fff2a8'], [0.5, 0.15, '#fffbe0'], [0.78, 0.8, '#ff9a6a']][grade];
    glow(W * sun[0], top + h * sun[1], 70, sun[2], 0.6);
    c.fillStyle = sun[2]; c.beginPath(); c.arc(W * sun[0], top + h * sun[1], 14 + Math.sin(t * 1.2) * (V.reduced ? 0 : 1), 0, Math.PI * 2); c.fill();
    // a few clouds drifting
    for (let k = 0; k < 3; k++) { const x = ((hash(k + grade) * W + t * (6 + k * 3)) % (W + 120)) - 60, y = top + h * (0.2 + 0.18 * k); c.fillStyle = hexA('#ffffff', grade === 4 ? 0.25 : 0.6); c.beginPath(); c.ellipse(x, y, 26, 7, 0, 0, Math.PI * 2); c.ellipse(x + 14, y - 4, 16, 7, 0, 0, Math.PI * 2); c.fill(); }
  }
  // rooftops of the town far below
  const roofs = mix(GRADES[grade].wall, '#000000', 0.25);
  c.fillStyle = roofs; c.beginPath(); c.moveTo(0, base);
  for (let k = 0; k <= 14; k++) { const x = (k / 14) * W, hh = 14 + hash(k * 3 + 7) * 22; c.lineTo(x, base - hh); c.lineTo(x + W / 28, base - hh - 8); c.lineTo(x + W / 14, base - hh); }
  c.lineTo(W, base); c.closePath(); c.fill();
  for (let k = 0; k < 9; k++) { const x = hash(k + 91) * W, y = base - 6 - hash(k + 3) * 12; c.fillStyle = grade >= 4 ? hexA('#ffd166', 0.8) : hexA('#ffffff', 0.25); c.fillRect(x, y, 2.5, 3); }
}
export function bellShape(c, s) {
  c.beginPath();
  c.moveTo(-s * 0.22, -s * 0.9); c.quadraticCurveTo(0, -s * 1.12, s * 0.22, -s * 0.9);
  c.bezierCurveTo(s * 0.5, -s * 0.6, s * 0.48, s * 0.1, s * 0.62, s * 0.55);
  c.quadraticCurveTo(s * 0.8, s * 0.72, s * 0.86, s * 0.78); c.lineTo(-s * 0.86, s * 0.78);
  c.quadraticCurveTo(-s * 0.8, s * 0.72, -s * 0.62, s * 0.55);
  c.bezierCurveTo(-s * 0.48, s * 0.1, -s * 0.5, -s * 0.6, -s * 0.22, -s * 0.9);
  c.closePath();
}
// a bell drawn at the origin, size s, by tier (0 uncast: a dashed ghost)
export function paintBell(c, s, tier, swing, ghost) {
  const [body, shine, rim] = METAL[tier];
  // the clapper swings the other way, lagging
  c.save(); c.rotate(-swing * 0.6); c.fillStyle = tier ? rim : hexA(ghost || '#ffffff', 0.15); c.beginPath(); c.arc(0, s * 0.82, s * 0.14, 0, Math.PI * 2); c.fill(); c.restore();
  bellShape(c, s);
  if (!tier) { c.setLineDash([3, 3]); c.lineWidth = 1.6; c.strokeStyle = hexA(ghost || '#ffffff', 0.5); c.stroke(); c.setLineDash([]); c.fillStyle = hexA(ghost ? '#ffffff' : '#000000', 0.12); c.fill(); return; }
  const g = c.createLinearGradient(-s, 0, s, 0); g.addColorStop(0, rim); g.addColorStop(0.35, shine); g.addColorStop(0.6, body); g.addColorStop(1, rim);
  c.fillStyle = g; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = hexA(rim, 0.7); c.fillRect(-s * 0.7, s * 0.5, s * 1.4, s * 0.1);
  if (tier >= 3) { c.fillStyle = hexA('#ffffff', 0.7); c.beginPath(); c.ellipse(-s * 0.2, -s * 0.35, s * 0.08, s * 0.3, 0.2, 0, Math.PI * 2); c.fill(); }
}
function drawBell(t, slot, time, uses) {
  const c = V.ctx, tier = tierOf(t, uses[t] || 0), s = slot.size, sw = clamp(S.swing[t], -1.1, 1.1) + (V.reduced ? 0 : Math.sin(time * 0.8 + t) * 0.02);
  const pivotY = slot.beamY + 3;
  c.save(); c.translate(slot.x, pivotY); c.rotate(sw);
  // the yoke and the stay
  c.fillStyle = OUT; c.fillRect(-s * 0.35, 0, s * 0.7, 4);
  c.translate(0, s * 1.05 + 4);
  if (tier) glow(0, 0, s * 1.6, METAL[tier][1], Math.min(0.5, Math.abs(S.swingV[t]) * 0.05));
  paintBell(c, s, tier, sw);
  c.restore();
  if (LY.towerH >= 168) label(TECH[t].short, slot.x, pivotY + s * 2.05 + 13, 9, tier ? PAPER : hexA('#ffffff', 0.55), 'center', 800);
}

function drawHud(H) {
  const c = V.ctx, G = GRADES[S.P.grade];
  c.fillStyle = mix(G.wall, '#000000', 0.35); c.fillRect(0, 0, W, LY.hud);
  c.fillStyle = OUT; c.fillRect(0, LY.hud - 3, W, 3);
  roundRect(8, 8, 86, 28, 10); c.fillStyle = G.accent; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  label(`${G.numeral} · ${G.name}`, 51, 22, 12.5, PAPER, 'center', 900);
  const sec = Math.floor(S.P.sec), mm = Math.floor(sec / 60), ss = sec % 60;
  label(`${mm}:${String(ss).padStart(2, '0')}`, W / 2 - 6, 22, 17, PAPER, 'center', 900);
  if (S.P.mistakes) label('✕' + S.P.mistakes, W / 2 + 46, 22, 11, '#ff9a8a', 'center', 900);
}

function drawGrid() {
  const c = V.ctx, P0 = S.P, G = GRADES[P0.grade], cs = LY.cell;
  let ox = 0; if (S.shake > 0) ox = Math.sin(S.t * 60) * 4 * (S.shake / 0.25);
  c.save(); c.translate(ox, 0);
  // frame with a hard shadow
  c.fillStyle = OUT; roundRect(LY.gx - 5, LY.gy - 5 + 5, LY.grid + 10, LY.grid + 10, 10); c.fill();
  c.fillStyle = G.wood; roundRect(LY.gx - 5, LY.gy - 5, LY.grid + 10, LY.grid + 10, 10); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  const sel = S.sel, sd = sel >= 0 ? P0.board[sel] : 0, focus = S.held || sd;
  const conflict = L.conflicts(P0.board), wrong = SAVE.flagWrong ? new Set(P.wrongCells(P0)) : null;
  const hintCells = hintMarks();
  for (let i = 0; i < 81; i++) {
    const x = cellX(i), y = cellY(i);
    c.fillStyle = P0.fixed[i] ? GIVEN_BG : PAPER; c.fillRect(x, y, cs, cs);
    if (hintCells.house.has(i)) { c.fillStyle = hexA(G.accent, 0.16); c.fillRect(x, y, cs, cs); }
    else if (sel >= 0 && !S.held && L.sees(sel, i)) { c.fillStyle = hexA(INK, 0.06); c.fillRect(x, y, cs, cs); }
    if (focus && P0.board[i] === focus) { c.fillStyle = hexA(DIGIT_COL[focus], 0.18); c.fillRect(x, y, cs, cs); }
    if (i === sel) { c.fillStyle = hexA(G.accent, 0.32); c.fillRect(x, y, cs, cs); }
    if (conflict.has(i) || (wrong && wrong.has(i))) { c.fillStyle = hexA('#e23b3b', 0.18); c.fillRect(x, y, cs, cs); }
    if (hintCells.pattern.has(i)) { c.strokeStyle = G.accent; c.lineWidth = 3; c.strokeRect(x + 2, y + 2, cs - 4, cs - 4); }
  }
  // peals: a cell lights in its digit's colour as its bell rings
  for (const a of S.anim) if (a.k === 'peal') {
    const age = S.t - a.t0; if (age < 0 || age > 0.7) continue;
    c.fillStyle = hexA(DIGIT_COL[a.d], 0.55 * (1 - age / 0.7)); c.fillRect(cellX(a.i), cellY(a.i), cs, cs);
  }
  // lines: thin inside a box, thick ink between boxes
  c.strokeStyle = hexA(INK, 0.25); c.lineWidth = 1; c.beginPath();
  for (let k = 1; k < 9; k++) if (k % 3) { c.moveTo(LY.gx + k * cs, LY.gy); c.lineTo(LY.gx + k * cs, LY.gy + LY.grid); c.moveTo(LY.gx, LY.gy + k * cs); c.lineTo(LY.gx + LY.grid, LY.gy + k * cs); }
  c.stroke();
  c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath();
  for (let k = 0; k <= 9; k += 3) { c.moveTo(LY.gx + k * cs, LY.gy); c.lineTo(LY.gx + k * cs, LY.gy + LY.grid); c.moveTo(LY.gx, LY.gy + k * cs); c.lineTo(LY.gx + LY.grid, LY.gy + k * cs); }
  c.stroke();
  if (sel >= 0) { c.strokeStyle = OUT; c.lineWidth = 3; c.strokeRect(cellX(sel) + 1.5, cellY(sel) + 1.5, cs - 3, cs - 3); }
  // digits and notes
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < 81; i++) {
    const x = cellX(i) + cs / 2, y = cellY(i) + cs / 2, d = P0.board[i];
    if (d) {
      let k = 1; const pop = S.anim.find((a) => a.k === 'pop' && a.i === i);
      if (pop) { const age = S.t - pop.t0; if (age < 0.25) k = 1 + 0.35 * Math.sin((age / 0.25) * Math.PI) * (V.reduced ? 0.3 : 1); }
      const clash = conflict.has(i) || (wrong && wrong.has(i));
      c.save(); c.translate(x, y + 1); c.scale(k, k);
      c.font = `${P0.fixed[i] ? 900 : 800} 23px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`;
      c.fillStyle = clash ? '#d42020' : P0.fixed[i] ? INK : SAVE.colour ? DIGIT_COL[d] : '#2a5bd6';
      c.fillText(String(d), 0, 0);
      if (clash) { c.strokeStyle = '#d42020'; c.lineWidth = 2; c.beginPath(); c.moveTo(-9, 12); c.lineTo(9, 12); c.stroke(); }
      c.restore();
    } else if (P0.notes[i]) {
      c.font = `800 10px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`;
      for (let n = 1; n <= 9; n++) {
        if (!(P0.notes[i] & (1 << n))) continue;
        const nx = cellX(i) + ((n - 1) % 3) * (cs / 3) + cs / 6, ny = cellY(i) + Math.floor((n - 1) / 3) * (cs / 3) + cs / 6 + 0.5;
        const struck = hintCells.elim.has(i * 10 + n), lit = focus === n;
        if (lit) { c.fillStyle = hexA(DIGIT_COL[n], 0.3); c.beginPath(); c.arc(nx, ny, 5.6, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = struck ? '#d42020' : lit ? INK : hexA(INK, 0.6); c.fillText(String(n), nx, ny);
        if (struck) { c.strokeStyle = '#d42020'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(nx - 5, ny + 4); c.lineTo(nx + 5, ny - 4); c.stroke(); }
      }
    }
  }
  // hint: crossed candidates the player hasn't pencilled, shown faintly; the target glows
  if (S.hint && S.hintStage >= 2 && S.hint.place) {
    for (const v of hintCells.elim) { const i = Math.floor(v / 10), n = v % 10; if (P0.notes[i] & (1 << n) || P0.board[i]) continue;
      const nx = cellX(i) + ((n - 1) % 3) * (cs / 3) + cs / 6, ny = cellY(i) + Math.floor((n - 1) / 3) * (cs / 3) + cs / 6 + 0.5;
      c.font = `800 10px system-ui, sans-serif`; c.fillStyle = hexA('#d42020', 0.75); c.fillText(String(n), nx, ny); c.strokeStyle = '#d42020'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(nx - 5, ny + 4); c.lineTo(nx + 5, ny - 4); c.stroke(); }
    const [ti] = S.hint.place, pulse = 0.5 + 0.5 * Math.sin(S.t * 6);
    c.strokeStyle = hexA('#ffbe0b', 0.6 + 0.4 * pulse); c.lineWidth = 4; c.strokeRect(cellX(ti) + 2, cellY(ti) + 2, cs - 4, cs - 4);
  }
  if (S.hint && S.hint.wrong !== undefined && S.hintStage >= 2) { const i = S.hint.wrong; c.strokeStyle = '#d42020'; c.lineWidth = 4; c.strokeRect(cellX(i) + 2, cellY(i) + 2, cs - 4, cs - 4); }
  c.restore();
}
function hintMarks() {
  const out = { house: new Set(), pattern: new Set(), elim: new Set() };
  const h = S.hint; if (!h || !S.hintStage) return out;
  if (h.wrong !== undefined) { for (const i of L.HOUSES[L.HOUSES_OF[h.wrong][2]]) out.house.add(i); return out; }
  const k = h.key;
  const houses = k.place ? [k.house ?? L.HOUSES_OF[k.place[0]][2]] : k.houses;
  for (const hh of houses) for (const i of L.HOUSES[hh]) out.house.add(i);
  if (k.tech === 9 && S.hintStage === 1) for (const i of k.cells) out.pattern.add(i);
  if (S.hintStage >= 2) {
    for (const i of k.cells || []) out.pattern.add(i);
    for (const st of h.steps) if (st.elim) for (const [i, d] of st.elim) out.elim.add(i * 10 + d);
  }
  return out;
}

function drawKeys() {
  const c = V.ctx, P0 = S.P, G = GRADES[P0.grade];
  for (let d = 1; d <= 9; d++) {
    const k = keyRect(d), left = P.remaining(P0, d), done = left <= 0, held = S.held === d;
    const lift = held ? -3 : 0;
    c.fillStyle = OUT; roundRect(k.x, k.y + 4, k.w, k.h, 10); c.fill();
    roundRect(k.x, k.y + lift + (held ? 0 : 0), k.w, k.h, 10);
    c.fillStyle = done ? mix(PAPER, '#9a8f86', 0.45) : held ? '#ffd166' : PAPER; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    // a little handbell crown on top
    if (!done) { c.fillStyle = hexA(DIGIT_COL[d], 0.85); c.fillRect(k.x + k.w / 2 - 6, k.y + lift + 5, 12, 3); }
    c.font = `900 ${S.notes ? 19 : 24}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = done ? hexA(INK, 0.35) : SAVE.colour ? DIGIT_COL[d] : INK;
    c.fillText(String(d), k.x + k.w / 2, k.y + lift + k.h * 0.47);
    c.font = `800 9.5px system-ui, sans-serif`; c.fillStyle = hexA(INK, done ? 0.4 : 0.6);
    c.fillText(done ? '✓' : String(left), k.x + k.w / 2, k.y + lift + k.h - 9);
  }
  if (S.notes) label('PENCIL', W / 2, LY.keyY - 5, 8.5, '#ffd166', 'center', 900);
  void G;
}

export function draw(H) {
  const c = V.ctx; if (!S.P) return;
  drawTower(S.P.grade, H, S.t);
  // the floor of the belfry under the grid
  const G = GRADES[S.P.grade];
  c.fillStyle = mix(G.wall, '#000000', 0.2); c.fillRect(0, LY.gy - 14, W, H);
  c.fillStyle = hexA('#000000', 0.15); for (let k = 0; k < 12; k++) c.fillRect(0, LY.gy - 14 + k * 46, W, 2);
  drawHud(H);
  drawGrid();
  drawKeys();
  drawParts();
}

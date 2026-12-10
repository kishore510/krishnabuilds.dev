// The things on court: the ball, the hoop (board, pole or cables, rim and a
// net that kicks when a ball goes through), the crowd, and the Trick Card
// sticker badges.
import { V, OUT, ell, line, poly, roundRect, label, hash, hexA, mix } from './gfx.js';
import { BALL_R, RIM, BOARD, HOOP_X, W } from './data.js';
import { HORIZON } from './scenery.js';

// ---------- the ball ----------
export function drawBall(x, y, spin, opts = {}) {
  const c = V.ctx, r = BALL_R * (opts.scale || 1);
  c.save(); c.translate(x, y);
  if (opts.squash) c.scale(1 + opts.squash, 1 - opts.squash);
  c.rotate(spin);
  const g = c.createRadialGradient(-r * 0.35, -r * 0.4, 2, 0, 0, r * 1.3);
  g.addColorStop(0, '#ffa552'); g.addColorStop(0.65, '#f47a2a'); g.addColorStop(1, '#d4561a');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = hexA('#4a1d08', 0.85); c.lineWidth = 2.2;
  c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.stroke();
  c.beginPath(); c.moveTo(0, -r); c.lineTo(0, r); c.stroke();
  c.beginPath(); c.arc(-r * 1.25, 0, r * 0.85, -0.85, 0.85); c.stroke();
  c.beginPath(); c.arc(r * 1.25, 0, r * 0.85, Math.PI - 0.85, Math.PI + 0.85); c.stroke();
  c.rotate(-spin);
  ell(-r * 0.34, -r * 0.4, r * 0.3, r * 0.17, 'rgba(255,255,255,0.4)', 0, -0.5);
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.restore();
}
// a soft floor shadow that shrinks as the ball rises
export function ballShadow(x, y, floorY) {
  const up = Math.max(0, floorY - y), s = Math.max(0.25, 1 - up / 420);
  ell(x, floorY + 4, BALL_R * 0.95 * s, 7 * s, hexA('#140818', 0.28 * s + 0.06));
}

// ---------- the hoop ----------
// pole: a padded post from a fixed base (it leans when the hoop sways);
// cables in the Old Hall, hung from the rafters
export function drawStand(court, h) {
  const c = V.ctx, oy = V.oy, bx = h.x, bTop = h.y - BOARD.gap - BOARD.h + oy, bBot = h.y - BOARD.gap + oy;
  if (court.id === 'hall') {
    line(bx - BOARD.half + 8, bTop, bx - 70, -10, 3, '#2a1a12'); line(bx + BOARD.half - 8, bTop, bx + 70, -10, 3, '#2a1a12');
    line(bx, bTop, bx, -10, 5, '#2a1a12');
    return;
  }
  const baseY = oy + HORIZON + 6, top = bBot - 20;
  const pc = court.id === 'neon' ? '#3a3a5a' : '#5a6270';
  c.lineCap = 'round';
  line(HOOP_X, baseY, bx, top, 15, OUT); line(HOOP_X, baseY, bx, top, 10, pc);
  line(bx, top, bx, bBot - 6, 10, OUT); line(bx, top, bx, bBot - 6, 6, pc);
  // the padded foot
  roundRect(HOOP_X - 16, baseY - 22, 32, 26, 6); c.fillStyle = court.accent; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
}
export function drawBoard(court, h, flash) {
  const c = V.ctx, oy = V.oy, bw = BOARD.half * 2, bx = h.x - BOARD.half, by = h.y - BOARD.gap - BOARD.h + oy, bh = BOARD.h;
  ell(h.x + 6, by + bh + 4, BOARD.half * 0.9, 6, hexA('#000000', 0.12));
  roundRect(bx, by, bw, bh, 9);
  c.fillStyle = court.id === 'neon' ? '#1a2350' : '#fbf7ee'; c.fill();
  c.lineWidth = 5; c.strokeStyle = OUT; c.stroke();
  roundRect(bx + 4, by + 4, bw - 8, bh - 8, 6); c.lineWidth = 3; c.strokeStyle = court.accent; c.stroke();
  // the target square, with a glow when something lands
  roundRect(h.x - 24, by + bh - 34, 48, 26, 4); c.lineWidth = 3.5; c.strokeStyle = flash > 0 ? '#ffd166' : court.id === 'neon' ? '#5ef2ff' : OUT; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(bx + 10, by + 8, bw * 0.4, 10, 5); c.fill();
  // the bracket down to the rim
  line(h.x, by + bh, h.x, h.y + oy - 2, 6, OUT); line(h.x, by + bh, h.x, h.y + oy - 2, 3, '#8a8f99');
}
const RX = RIM.half + 5, RY = 9;
export function drawNet(h, kick, t) {
  const c = V.ctx, x = h.x, y = h.y + V.oy, sway = Math.max(-1, Math.min(1, h.vx / 160)), k = kick;
  const len = 48 + k * 16, bw = RIM.half * (0.5 - k * 0.12), bx = x - sway * 8 + Math.sin(t * 30) * k * 3;
  c.strokeStyle = hexA('#ffffff', 0.92); c.lineWidth = 2; c.lineCap = 'round';
  const n = 8;
  const top = (u) => [x - RIM.half + RIM.half * 2 * u, y + Math.sin(u * Math.PI) * RY * 0.9];
  const bot = (u) => [bx - bw + bw * 2 * u, y + len + Math.sin(u * Math.PI) * 4];
  for (let i = 0; i <= n; i++) {
    const [x1, y1] = top(i / n), [x2, y2] = bot(i / n), [x3, y3] = bot(Math.min(1, (i + 1) / n));
    c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x3) / 2, (y1 + y3) / 2 + 6, x3, y3); c.stroke();
    const [x0, y0] = bot(Math.max(0, (i - 1) / n));
    c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x0) / 2, (y1 + y0) / 2 + 6, x0, y0); c.stroke();
    void x2; void y2;
  }
  for (let r = 1; r <= 2; r++) {
    const u = r / 3, cx = x + (bx - x) * u, ry = y + len * u, rx = RIM.half + (bw - RIM.half) * u;
    c.beginPath(); c.ellipse(cx, ry, rx, RY * (1 - u * 0.5), 0, 0, Math.PI); c.stroke();
  }
}
export function drawRimBack(court, h, shake) {
  const c = V.ctx, x = h.x, y = h.y + V.oy + shake;
  c.lineCap = 'round';
  c.beginPath(); c.ellipse(x, y, RX, RY, 0, Math.PI, Math.PI * 2); c.lineWidth = 9; c.strokeStyle = OUT; c.stroke();
  c.lineWidth = 5; c.strokeStyle = mix(rimCol(court), '#000000', 0.3); c.stroke();
}
export function drawRimFront(court, h, shake) {
  const c = V.ctx, x = h.x, y = h.y + V.oy + shake;
  c.lineCap = 'round';
  c.beginPath(); c.ellipse(x, y, RX, RY, 0, 0, Math.PI); c.lineWidth = 10; c.strokeStyle = OUT; c.stroke();
  c.lineWidth = 6; c.strokeStyle = rimCol(court); c.stroke();
  c.beginPath(); c.ellipse(x - 8, y + 2, RX * 0.55, RY * 0.6, 0, Math.PI * 0.55, Math.PI * 0.95); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.6)'; c.stroke();
}
const rimCol = (court) => (court.id === 'neon' ? '#ff4fd8' : '#ff6a2b');

// ---------- the crowd ----------
const SKIN = ['#f4c9a0', '#d9a37a', '#a86f4c', '#7a4a32', '#ffd9b8', '#c68a5e'];
const HAIR = ['#2a1a12', '#5a3420', '#e0b050', '#1a1a1a', '#b5452a', '#7a7a7a', '#3a2a5a'];
const SHIRT = ['#ff6b6b', '#ffd166', '#2ec4b6', '#5e8bff', '#ff9f1c', '#e98bd8', '#7ae582', '#ffffff'];
const COUNT = { chalk: 5, roof: 3, pier: 6, hall: 18, neon: 12 };
export function makeCrowd(court) {
  const out = [], n = COUNT[court.id] || 6, hz = HORIZON;
  for (let i = 0; i < n; i++) {
    const r = (k) => hash(i * 17 + k + court.id.length * 101);
    let x, y, s = 0.8 + r(1) * 0.25;
    if (court.id === 'hall') { const row = i % 3; x = 14 + ((i * 53) % 330) + r(2) * 14; y = hz - 92 + row * 30; s = 0.68 + row * 0.08; }
    else if (court.id === 'roof') { x = [70, 104, 300][i]; y = hz - 40; s = 0.9; }
    else if (court.id === 'pier') { x = 20 + i * 62 + r(2) * 20; y = hz - 8; s = 0.82; }
    else if (court.id === 'neon') { x = 10 + i * 30 + r(2) * 10; y = hz - 4; s = 0.72 + r(3) * 0.15; }
    else { x = [40, 84, 270, 306, 330][i]; y = hz - 2; s = 0.72 + r(3) * 0.1; }
    // keep the middle clear behind the hoop's pole in the yard
    out.push({ x, y, s, skin: SKIN[Math.floor(r(4) * SKIN.length)], hair: HAIR[Math.floor(r(5) * HAIR.length)], shirt: SHIRT[Math.floor(r(6) * SHIRT.length)], style: Math.floor(r(7) * 3), ph: r(8) * 6.28, lag: r(9) * 0.18, stick: court.id === 'neon' ? ['#5ef2ff', '#ff4fd8', '#ffd166', '#7ae582'][i % 4] : null });
  }
  out.sort((a, b) => a.y - b.y);
  return out;
}
// mood: { cheer 0..1, ooh 0..1, t, pulse }
export function drawCrowd(crowd, mood, court) {
  const c = V.ctx, oy = V.oy, night = court.id === 'neon';
  for (const p of crowd) {
    const ch = Math.max(0, mood.cheer - p.lag), oo = mood.ooh, x = p.x, s = p.s;
    const jump = ch * 10 * Math.abs(Math.sin(mood.t * 9 + p.ph)), bob = mood.pulse * 2 + Math.sin(mood.t * 2 + p.ph) * 1;
    const y = p.y + oy - jump - bob;
    c.save(); c.translate(x, y); c.scale(s, s);
    const shirt = night ? mix(p.shirt, '#1a1040', 0.55) : p.shirt, skin = night ? mix(p.skin, '#2a1a50', 0.45) : p.skin;
    // arms behind the body when raised
    const armUp = ch > 0.15, handsHead = !armUp && oo > 0.2;
    c.lineCap = 'round';
    if (armUp) { const w = Math.sin(mood.t * 12 + p.ph) * 4; line(-12, -26, -20 + w, -56, 7, OUT); line(-12, -26, -20 + w, -56, 4, skin); line(12, -26, 20 - w, -56, 7, OUT); line(12, -26, 20 - w, -56, 4, skin);
      if (p.stick) { c.save(); c.shadowColor = p.stick; c.shadowBlur = 10; line(20 - w, -56, 24 - w, -72, 4, p.stick); c.restore(); } }
    // body
    roundRect(-15, -30, 30, 34, 10); c.fillStyle = shirt; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    if (!armUp && !handsHead) { line(-13, -24, -16, -6, 6, OUT); line(-13, -24, -16, -6, 3, shirt); line(13, -24, 16, -6, 6, OUT); line(13, -24, 16, -6, 3, shirt);
      if (p.stick) { c.save(); c.shadowColor = p.stick; c.shadowBlur = 8; line(16, -6, 22, -20, 4, p.stick); c.restore(); } }
    // head
    ell(0, -42, 11, 12, skin, 2.5);
    if (p.style === 0) { c.beginPath(); c.ellipse(0, -47, 11.5, 8, 0, Math.PI, Math.PI * 2); c.fillStyle = p.hair; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); }
    else if (p.style === 1) { ell(-7, -52, 6, 6, p.hair, 2); ell(7, -52, 6, 6, p.hair, 2); ell(0, -54, 7, 6, p.hair, 2); }
    else { c.beginPath(); c.ellipse(0, -49, 12, 6, 0, Math.PI, Math.PI * 2); c.lineTo(14, -48); c.fillStyle = shirt; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); }
    // face
    const blink = Math.sin(mood.t * 0.9 + p.ph * 3) > 0.985;
    if (blink) { line(-5, -42, -2, -42, 1.5, OUT); line(2, -42, 5, -42, 1.5, OUT); }
    else { ell(-4, -42, 1.6, 1.9, OUT); ell(4, -42, 1.6, 1.9, OUT); }
    if (ch > 0.15) ell(0, -35, 3.5, 3, OUT);
    else if (oo > 0.2) ell(0, -35, 2, 2.4, OUT);
    else { c.beginPath(); c.arc(0, -37, 3, 0.2, Math.PI - 0.2); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); }
    if (handsHead) { ell(-12, -50, 4, 4, skin, 2); ell(12, -50, 4, 4, skin, 2); }
    c.restore();
  }
  // gulls on the pier posts
  if (court.id === 'pier') for (let i = 0; i < 2; i++) {
    const gx = 80 + i * 200, gy = oy + HORIZON - 56 - (mood.cheer > 0.5 ? 14 + Math.sin(mood.t * 14) * 4 : 0);
    ell(gx, gy, 9, 6, '#ffffff', 2); ell(gx + 7, gy - 5, 4.5, 4.5, '#ffffff', 2); poly([[gx + 11, gy - 5], [gx + 17, gy - 4], [gx + 11, gy - 3]], '#ffb703', 1.2);
    ell(gx + 8, gy - 6, 1, 1, OUT);
    if (mood.cheer > 0.5) { const f = Math.sin(mood.t * 20) * 6; line(gx - 2, gy - 2, gx - 12, gy - 10 + f, 3, '#ffffff'); }
  }
}

// ---------- the Trick Card's stickers ----------
const STICK_COL = { swish: '#5ec8e8', rainbow: '#ff8fab', laser: '#ff4d6d', rattler: '#ff9f1c', corner: '#7ae582', moving: '#8e7dff', wind: '#8ecae6', buzzer: '#ffd166', trio: '#2ec4b6', world: '#ffb703', called: '#c8f7a8', ten: '#ff6b6b' };
export function drawSticker(id, x, y, r, owned) {
  const c = V.ctx;
  c.save(); c.translate(x, y);
  if (!owned) c.globalAlpha = 0.35;
  // scalloped badge
  c.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, rr = i % 2 ? r : r * 0.9; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  c.closePath(); c.fillStyle = owned ? STICK_COL[id] : '#d8d4cc'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  ell(0, 0, r * 0.7, r * 0.7, owned ? '#fff7e8' : '#eeeae2', 2);
  const s = r / 30; c.scale(s, s);
  const ball = (bx, by, br) => { ell(bx, by, br, br, '#f47a2a', 2.2); line(bx - br, by, bx + br, by, 1.5, OUT); line(bx, by - br, bx, by + br, 1.5, OUT); };
  const hoop = (hx, hy) => { c.beginPath(); c.ellipse(hx, hy, 11, 3.5, 0, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = '#ff6a2b'; c.stroke(); for (let i = -2; i <= 2; i++) line(hx + i * 4, hy + 2, hx + i * 2.4, hy + 12, 1.3, OUT); };
  switch (id) {
    case 'swish': hoop(0, -2); ball(0, -12, 6); break;
    case 'rainbow': ['#ff6b6b', '#ffd166', '#7ae582', '#5ec8e8'].forEach((col, i) => { c.beginPath(); c.arc(0, 8, 16 - i * 3.5, Math.PI, 0); c.lineWidth = 3.2; c.strokeStyle = col; c.stroke(); }); ball(13, 8, 5); break;
    case 'laser': line(-15, 6, 12, -2, 3, '#ff4d6d'); line(-15, 0, 4, -6, 2, '#ff9f1c'); ball(13, -3, 6); break;
    case 'rattler': hoop(0, 4); ball(-9, -6, 6); c.beginPath(); c.moveTo(2, -14); c.lineTo(6, -9); c.lineTo(3, -7); c.lineTo(8, -2); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); break;
    case 'corner': poly([[-16, 14], [-16, -6], [4, 14]], '#7ae582', 2); label('3', 6, -4, 16, '#ffd166'); break;
    case 'moving': hoop(0, 0); line(-19, -10, -12, -10, 2.5); line(12, -10, 19, -10, 2.5); poly([[-21, -10], [-16, -14], [-16, -6]], OUT); poly([[21, -10], [16, -14], [16, -6]], OUT); break;
    case 'wind': line(-14, 14, -14, -16, 2.5); poly([[-14, -16], [16, -10], [-14, -2]], '#8ecae6', 2); line(-4, 6, 14, 6, 2, OUT); line(0, 11, 16, 11, 2, OUT); break;
    case 'buzzer': ell(0, 0, 15, 15, '#fff', 2.5); line(0, 0, 0, -10, 2.5); line(0, 0, 7, 3, 2.5); label('0', 0, 10, 9, '#ff4d6d'); break;
    case 'trio': ball(-10, 4, 6); ball(0, -6, 6); ball(10, 4, 6); break;
    case 'world': ell(0, 0, 15, 15, '#5ec8e8', 2.2); poly([[-8, -8], [2, -10], [4, -2], [-4, 2]], '#7ae582', 1.5); poly([[4, 4], [10, 2], [8, 10]], '#7ae582', 1.5); ball(10, -10, 5); break;
    case 'called': roundRect(-15, -12, 30, 22, 3); c.fillStyle = '#2f4a3a'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.moveTo(-7, -1); c.lineTo(-2, 4); c.lineTo(8, -6); c.lineWidth = 2.5; c.strokeStyle = '#ffffff'; c.stroke(); break;
    case 'ten': label('10', 0, 0, 18, '#ff6b6b'); break;
    default: break;
  }
  c.restore();
}

// a little chalkboard with the current call, drawn on the canvas
export function drawCallBoard(x, y, call, flash, t) {
  const c = V.ctx, w = 168, h = 40;
  c.save(); c.translate(x, y + Math.sin(t * 2) * 1.2);
  if (flash > 0) c.scale(1 + flash * 0.12, 1 + flash * 0.12);
  roundRect(-w / 2, -h / 2, w, h, 6); c.fillStyle = '#8a5a34'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  roundRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 3); c.fillStyle = flash > 0 ? '#3f7a52' : '#2f4a3a'; c.fill();
  c.font = '800 9px system-ui, sans-serif'; c.fillStyle = 'rgba(255,255,255,0.65)'; c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillText('CALL', -w / 2 + 11, -5);
  const name = call.name.toUpperCase(); let fs = 15;
  c.font = `900 ${fs}px system-ui, sans-serif`;
  while (fs > 9 && c.measureText(name).width > w - 74) { fs -= 1; c.font = `900 ${fs}px system-ui, sans-serif`; }
  c.fillStyle = '#ffffff'; c.textAlign = 'center';
  c.fillText(name, 6, -3);
  c.font = '700 8.5px system-ui, sans-serif'; c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillText(call.how, 6, 10);
  // shots left: chalk ticks
  for (let i = 0; i < call.left; i++) line(w / 2 - 16 + i * -5, -9, w / 2 - 18 + i * -5, -1, 1.8, '#ffffff');
  c.restore();
}
export { W };

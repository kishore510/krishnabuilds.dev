// Drawing people: visitors and staff, side-on like the animals, with bold
// outlines, a walk with swinging arms and legs, and poses (point, photo,
// cheer, sit, work). Thought bubbles are drawn in screen space.
import { OUT, V, rrect, text, clamp } from './gfx.js';
import { PAL } from './data.js';

// what each staff role wears
const UNIFORM = {
  keeper: { shirt: '#b59a5a', legs: '#6b5a3a', hat: 'cap', hatCol: '#4f7a2a', prop: 'hay' },
  vet: { shirt: '#f4f2ea', legs: '#4a5a7a', coat: true, hat: null, prop: 'bag' },
  ranger: { shirt: '#5f6f3a', legs: '#4f5a32', hat: 'brim', hatCol: '#7a6a3a', prop: null },
  guide: { shirt: '#f6cf6a', legs: '#4a4a5a', hat: 'brim', hatCol: '#e8d8b0', prop: 'flag' },
};
const limb = (c, x0, y0, x1, y1, col, w) => {
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
  c.lineWidth = w + 2.2; c.strokeStyle = OUT; c.stroke();
  c.lineWidth = w; c.strokeStyle = col; c.stroke();
};

// Far out (the camera's zoom under FAR_ZOOM) a person is a few pixels tall:
// a body and a head in their colours, with a little walking bob, costs a
// fraction of the full figure.
export const FAR_ZOOM = 0.55;
export function farPerson(c, p, t, staff) {
  if (p.hidden) return;
  const u = staff ? UNIFORM[staff] : null, k = p.kid ? 0.68 : 1;
  const bob = p.speed > 2 && p.state !== 'sit' ? Math.abs(Math.cos(p.gait * Math.PI * 2)) * 0.8 : 0;
  c.fillStyle = OUT;
  c.fillRect(p.x - 2.6 * k, p.y - 20 * k - bob, 5.2 * k, 20 * k + bob);
  c.fillStyle = u ? u.shirt : p.look.shirt;
  c.fillRect(p.x - 1.6 * k, p.y - 16.5 * k - bob, 3.2 * k, 8 * k);
  c.fillStyle = (u ? u.legs : p.look.legs) || '#3a4a6a';
  c.fillRect(p.x - 1.6 * k, p.y - 8.5 * k - bob, 3.2 * k, 7.5 * k);
  c.fillStyle = p.look.skin || '#e0ac7e';
  c.fillRect(p.x - 1.6 * k, p.y - 19 * k - bob, 3.2 * k, 2.6 * k);
}

// p: a visitor or staff member (x, y at the feet, face, speed, gait, pose,
// state, kid, look). `staff` is the role, or undefined for a visitor.
export function drawPerson(c, p, t, staff) {
  if (p.hidden) return;
  const u = staff ? UNIFORM[staff] : null;
  const k = p.kid ? 0.68 : 1;
  const sitting = p.state === 'sit';
  const moving = p.speed > 2 && !sitting;
  const sw = moving ? Math.sin(p.gait * Math.PI * 2) : 0;
  const bob = moving ? Math.abs(Math.cos(p.gait * Math.PI * 2)) * 0.8 : 0;
  const shirt = u ? u.shirt : p.look.shirt, legs = u ? u.legs : p.look.legs, skin = (u ? p.look.skin : p.look.skin) || '#e0ac7e';
  c.save();
  c.translate(p.x, p.y);
  // shadow, following the sun
  const sh = V.sun || { x: 0.4, len: 6, alpha: 0.22 };
  c.fillStyle = `rgba(42,15,44,${(sh.alpha * 0.9).toFixed(3)})`;
  c.beginPath(); c.ellipse(sh.x * sh.len * 0.25, 0.5, 4.6 * k, 1.6 * k, 0, 0, Math.PI * 2); c.fill();
  c.scale(p.face * k, k);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const hip = sitting ? -6 : -9 - bob, sh0 = hip - 8.5;
  // legs
  if (sitting) {
    limb(c, 0, hip, 5, hip + 0.5, legs, 2.4); limb(c, 5, hip + 0.5, 5.5, -0.5, legs, 2.2);
  } else {
    const a = sw * 0.5;
    limb(c, -0.6, hip, -0.6 + Math.sin(a) * 9, hip + Math.cos(a) * 9, legs, 2.3);
    limb(c, 0.6, hip, 0.6 - Math.sin(a) * 9, hip + Math.cos(a) * 9, p.look?.shorts && !u ? skin : legs, 2.3);
  }
  // a backpack behind
  if (!u && p.look.bag) { rrect(c, -5.6, sh0 + 1.5, 3.4, 6, 1.2); c.fillStyle = '#8a5a32'; c.fill(); c.lineWidth = 1.1; c.strokeStyle = OUT; c.stroke(); }
  // far arm
  const pose = p.pose || (staff && p.state === 'work' ? 'work' : null);
  const arm = (near) => {
    const ax = 0, ay = sh0 + 1.2;
    let ex, ey;
    if (pose === 'cheer') { ex = (near ? 3 : -3); ey = ay - 8; }
    else if (pose === 'photo') { ex = 5; ey = ay - 1.5; }
    else if (pose === 'point' && near) { ex = 7.5; ey = ay - 3; }
    else if (pose === 'work') { ex = 6.5; ey = ay + 3 + Math.sin(t * 7) * 1.5 * (near ? 1 : -1); }
    else if (staff === 'guide' && near && p.state === 'walk') { ex = 2.5; ey = ay - 7.5; }
    else { const s = (near ? -sw : sw) * 0.55; ex = Math.sin(s) * 7; ey = ay + Math.cos(s) * 7; }
    limb(c, ax, ay, ex, ey, near ? shirt : shirt, 2);
    c.beginPath(); c.arc(ex, ey, 1.3, 0, Math.PI * 2); c.fillStyle = skin; c.fill(); c.lineWidth = 0.9; c.strokeStyle = OUT; c.stroke();
    return { x: ex, y: ey };
  };
  arm(false);
  // body: shirt (a long coat for the vet)
  const bodyH = (u && u.coat ? 11.5 : 9.2);
  rrect(c, -3.2, sh0, 6.4, bodyH, 2.4); c.fillStyle = shirt; c.fill(); c.lineWidth = 1.3; c.strokeStyle = OUT; c.stroke();
  if (u && staff === 'guide') { c.fillStyle = '#e0533d'; c.fillRect(-3.2, sh0 + 3, 6.4, 1.4); }
  if (u && staff === 'ranger') { c.fillStyle = '#e9cf7a'; c.beginPath(); c.arc(1.6, sh0 + 2.6, 0.9, 0, Math.PI * 2); c.fill(); }
  // head
  const hy = sh0 - 3.6;
  c.beginPath(); c.arc(0.4, hy, 3.3, 0, Math.PI * 2); c.fillStyle = skin; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke();
  // hair, then any hat
  c.beginPath(); c.arc(0.1, hy - 0.4, 3.3, Math.PI * 0.95, Math.PI * 1.95); c.lineTo(-2.8, hy + 0.8); c.closePath(); c.fillStyle = p.look.hair || '#2a1a14'; c.fill();
  c.beginPath(); c.arc(2.2, hy + 0.1, 0.55, 0, Math.PI * 2); c.fillStyle = OUT; c.fill(); // the eye
  const hat = u ? u.hat : p.look.hat ? 'brim' : null, hatCol = u ? u.hatCol : p.look.hat;
  if (hat === 'brim') { c.beginPath(); c.ellipse(0.4, hy - 2.4, 5, 1.2, 0, 0, Math.PI * 2); c.fillStyle = hatCol; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke(); rrect(c, -2.2, hy - 5.4, 5.2, 3.2, 1.4); c.fill(); c.stroke(); }
  else if (hat === 'cap') { c.beginPath(); c.arc(0.3, hy - 1, 3.4, Math.PI, 0); c.closePath(); c.fillStyle = hatCol; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.ellipse(3.6, hy - 1, 2.4, 0.8, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
  // near arm, and what it holds
  const hand = arm(true);
  if (pose === 'photo' && (!u)) {
    rrect(c, hand.x - 0.5, hand.y - 2.4, 4, 3, 0.6); c.fillStyle = '#2a2a33'; c.fill(); c.lineWidth = 0.8; c.strokeStyle = OUT; c.stroke();
    if ((t * 2 + p.id * 0.37) % 1.6 < 0.08 && !V.calm) { c.fillStyle = 'rgba(255,255,220,0.95)'; c.beginPath(); c.arc(hand.x + 3.6, hand.y - 1, 3.6, 0, Math.PI * 2); c.fill(); }
  }
  if (u && u.prop === 'flag') { limb(c, hand.x, hand.y + 2, hand.x + 0.5, hand.y - 9, '#7a4f28', 0.9); c.beginPath(); c.moveTo(hand.x + 0.5, hand.y - 9); c.lineTo(hand.x + 6, hand.y - 7.5); c.lineTo(hand.x + 0.5, hand.y - 6); c.closePath(); c.fillStyle = '#e0533d'; c.fill(); c.lineWidth = 0.9; c.strokeStyle = OUT; c.stroke(); }
  if (u && u.prop === 'bag') { rrect(c, hand.x - 2, hand.y, 4.6, 3.4, 1); c.fillStyle = '#e0533d'; c.fill(); c.lineWidth = 0.9; c.strokeStyle = OUT; c.stroke(); c.fillStyle = '#fff'; c.fillRect(hand.x + 0.1, hand.y + 0.7, 0.6, 2); c.fillRect(hand.x - 0.6, hand.y + 1.4, 2, 0.6); }
  if (u && u.prop === 'hay' && p.job?.type === 'refill' && p.state !== 'work') { c.beginPath(); c.ellipse(-0.5, sh0 - 1, 4.6, 2.6, -0.2, 0, Math.PI * 2); c.fillStyle = '#e9c35a'; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke(); }
  c.restore();
}

// a portrait for the card: the person large in a box
export function drawPersonPortrait(c, p, w, h, staff) {
  c.save();
  c.fillStyle = '#f6dea0'; c.fillRect(0, 0, w, h);
  c.translate(w / 2, h * 0.92); c.scale(h / 30, h / 30);
  drawPerson(c, { ...p, x: 0, y: 0, face: 1, speed: 0, state: staff ? 'idle' : 'idle', hidden: false, pose: p.pose, kid: false }, 0, staff);
  c.restore();
}

// Thought bubbles, in screen space over everything. list: [{ sx, sy, text, good, a }]
export function drawBubbles(c, list) {
  c.font = '800 10.5px system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif';
  for (const b of list) {
    const w = c.measureText(b.text).width + 22, x = clamp(b.sx - w / 2, 4, V.w - w - 4), y = b.sy - 26;
    c.globalAlpha = clamp(b.a, 0, 1);
    rrect(c, x, y, w, 18, 9); c.fillStyle = '#fff6df'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
    // a little trail of dots down to the head
    c.beginPath(); c.arc(b.sx, y + 21, 2, 0, Math.PI * 2); c.moveTo(b.sx - 2 + 1.2, y + 25.5); c.arc(b.sx - 2, y + 25.5, 1.2, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.arc(x + 9, y + 9, 3.4, 0, Math.PI * 2); c.fillStyle = b.good ? PAL.ok : PAL.bad; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke();
    text(c, b.text, x + 14 + (w - 22) / 2, y + 9.5, 10.5, OUT, 'center', 800);
  }
  c.globalAlpha = 1;
}

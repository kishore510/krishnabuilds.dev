// The ingredients, drawn in code: each has an outline (`path`), a whole look
// (`whole`) and a cross-section (`section`) for the face a cut shows. A cut
// piece is the section clipped by its half-planes, with a dark line along
// each cut. Also the small icons used on tickets and the menu.
import { OUT } from './gfx.js';
import { ING } from './data.js';

const TAU = Math.PI * 2;
function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); }
function stroke(c, w = 2.6) { c.lineWidth = w; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); }
function shine(c, x, y, rx, ry, a = 0.45) { c.save(); c.globalAlpha = a; ell(c, x, y, rx, ry); c.fillStyle = '#fff'; c.fill(); c.restore(); }
function grad(c, r, a, b) { const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

export const DRAW = {
  tomato: {
    path(c, r) { ell(c, 0, 0, r, r * 0.9); },
    whole(c, r) {
      this.path(c, r); c.fillStyle = grad(c, r, '#ff7a5c', '#d8282b'); c.fill(); stroke(c);
      shine(c, -r * 0.4, -r * 0.35, r * 0.28, r * 0.16);
      c.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.14 : r * 0.42; c.lineTo(Math.cos(a) * rr, -r * 0.72 + Math.sin(a) * rr * 0.55); }
      c.closePath(); c.fillStyle = '#4fb33a'; c.fill(); stroke(c, 2);
      c.beginPath(); c.moveTo(0, -r * 0.78); c.quadraticCurveTo(2, -r * 1.05, 6, -r * 1.1); stroke(c, 3); c.strokeStyle = '#4fb33a'; c.lineWidth = 1.5; c.stroke();
    },
    section(c, r) {
      this.path(c, r); c.fillStyle = '#e8322f'; c.fill();
      ell(c, 0, 0, r * 0.82, r * 0.72); c.fillStyle = '#ff7a64'; c.fill();
      for (let i = 0; i < 3; i++) {
        c.save(); c.rotate((i * TAU) / 3 + 0.3);
        ell(c, r * 0.42, 0, r * 0.3, r * 0.2); c.fillStyle = '#ffc19a'; c.fill();
        for (let k = -1; k <= 1; k++) { ell(c, r * 0.42 + k * r * 0.12, k * 2, 2.6, 1.8); c.fillStyle = '#fff3c4'; c.fill(); }
        c.restore();
      }
      ell(c, 0, 0, r * 0.16, r * 0.14); c.fillStyle = '#ffd8b8'; c.fill();
      this.path(c, r); stroke(c);
    },
  },
  onion: {
    path(c, r) { c.beginPath(); c.moveTo(0, -r * 1.12); c.bezierCurveTo(r * 0.35, -r * 0.7, r * 1.05, -r * 0.45, r * 0.98, r * 0.2); c.bezierCurveTo(r * 0.9, r * 0.8, r * 0.4, r * 0.95, 0, r * 0.95); c.bezierCurveTo(-r * 0.4, r * 0.95, -r * 0.9, r * 0.8, -r * 0.98, r * 0.2); c.bezierCurveTo(-r * 1.05, -r * 0.45, -r * 0.35, -r * 0.7, 0, -r * 1.12); c.closePath(); },
    whole(c, r) {
      this.path(c, r); c.fillStyle = grad(c, r, '#c75a93', '#7a2152'); c.fill();
      c.save(); this.path(c, r); c.clip(); c.strokeStyle = 'rgba(255,220,240,.35)'; c.lineWidth = 1.6;
      for (const k of [-0.55, -0.2, 0.2, 0.55]) { c.beginPath(); c.moveTo(0, -r * 1.1); c.quadraticCurveTo(k * r * 1.9, 0, k * r * 0.6, r); c.stroke(); }
      c.restore(); this.path(c, r); stroke(c);
      shine(c, -r * 0.42, -r * 0.2, r * 0.16, r * 0.26, 0.35);
      c.strokeStyle = '#d9c39a'; c.lineWidth = 1.5; for (const k of [-4, 0, 4]) { c.beginPath(); c.moveTo(k * 0.5, r * 0.93); c.lineTo(k, r * 1.12); c.stroke(); }
    },
    section(c, r) {
      for (let i = 0; i < 6; i++) { const k = 1 - i * 0.16; c.save(); c.scale(k, k); this.path(c, r); c.restore(); c.fillStyle = i % 2 ? '#fff1f8' : '#e7a6d1'; c.fill(); c.strokeStyle = 'rgba(122,33,82,.55)'; c.lineWidth = 1.2; c.stroke(); }
      this.path(c, r); c.lineWidth = 5; c.strokeStyle = '#8f2a63'; c.stroke(); stroke(c);
    },
  },
  lime: {
    path(c, r) { c.beginPath(); c.ellipse(0, 0, r * 1.08, r * 0.88, 0, 0, TAU); },
    whole(c, r) {
      this.path(c, r); c.fillStyle = grad(c, r, '#b6f06b', '#3f9a2a'); c.fill();
      c.fillStyle = 'rgba(30,80,20,.25)'; for (let i = 0; i < 14; i++) { const a = i * 2.4, d = ((i % 4) + 1) * r * 0.2; ell(c, Math.cos(a) * d, Math.sin(a) * d * 0.8, 1.1, 1.1); c.fill(); }
      this.path(c, r); stroke(c); ell(c, r * 1.1, 0, 3.5, 3); c.fillStyle = '#5fae2e'; c.fill(); stroke(c, 2);
      shine(c, -r * 0.4, -r * 0.35, r * 0.3, r * 0.14);
    },
    section(c, r) {
      this.path(c, r); c.fillStyle = '#3f9a2a'; c.fill();
      c.beginPath(); c.ellipse(0, 0, r * 0.95, r * 0.76, 0, 0, TAU); c.fillStyle = '#f2ffd6'; c.fill();
      for (let i = 0; i < 8; i++) {
        const a0 = (i * Math.PI) / 4 + 0.06, a1 = ((i + 1) * Math.PI) / 4 - 0.06, m = (a0 + a1) / 2;
        c.beginPath(); c.moveTo(Math.cos(m) * 2, Math.sin(m) * 2); c.ellipse(0, 0, r * 0.84, r * 0.66, 0, a0, a1); c.closePath(); c.fillStyle = '#bfe85f'; c.fill();
        c.save(); c.globalAlpha = 0.5; c.beginPath(); c.moveTo(Math.cos(m) * r * 0.3, Math.sin(m) * r * 0.25); c.lineTo(Math.cos(m) * r * 0.65, Math.sin(m) * r * 0.5); c.strokeStyle = '#efffb0'; c.lineWidth = 2; c.stroke(); c.restore();
      }
      this.path(c, r); stroke(c);
    },
  },
  pepper: {
    path(c, r) { c.beginPath(); c.moveTo(-r * 0.75, -r * 0.55); c.bezierCurveTo(-r * 1.1, -r * 0.1, -r * 1.05, r * 0.75, -r * 0.55, r * 0.9); c.quadraticCurveTo(-r * 0.3, r * 0.7, 0, r * 0.95); c.quadraticCurveTo(r * 0.3, r * 0.7, r * 0.55, r * 0.9); c.bezierCurveTo(r * 1.05, r * 0.75, r * 1.1, -r * 0.1, r * 0.75, -r * 0.55); c.quadraticCurveTo(0, -r * 0.9, -r * 0.75, -r * 0.55); c.closePath(); },
    whole(c, r) {
      this.path(c, r); c.fillStyle = grad(c, r, '#ffe46a', '#ef9a00'); c.fill();
      c.save(); this.path(c, r); c.clip(); c.strokeStyle = 'rgba(190,100,0,.4)'; c.lineWidth = 2;
      for (const k of [-0.33, 0.33]) { c.beginPath(); c.moveTo(k * r, -r * 0.6); c.quadraticCurveTo(k * r * 1.3, r * 0.2, k * r * 0.9, r * 0.85); c.stroke(); }
      c.restore(); this.path(c, r); stroke(c);
      shine(c, -r * 0.5, -r * 0.15, r * 0.14, r * 0.3, 0.45);
      c.beginPath(); c.ellipse(0, -r * 0.7, r * 0.32, r * 0.12, 0, 0, TAU); c.fillStyle = '#3f8f2a'; c.fill(); stroke(c, 2);
      c.beginPath(); c.moveTo(0, -r * 0.75); c.quadraticCurveTo(-2, -r * 1.05, r * 0.25, -r * 1.15); c.lineWidth = 6; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#56a83a'; c.stroke();
    },
    section(c, r) {
      this.path(c, r); c.fillStyle = '#f5b000'; c.fill();
      c.save(); c.scale(0.8, 0.8); this.path(c, r); c.restore(); c.fillStyle = '#fff6c8'; c.fill();
      c.fillStyle = '#f5b000'; for (const a of [-1.57, 0.52, 2.62]) { c.save(); c.rotate(a); c.fillRect(-2.5, r * 0.15, 5, r * 0.55); c.restore(); }
      for (let i = 0; i < 9; i++) { const a = i * 0.7, d = 3 + (i % 3) * 3; ell(c, Math.cos(a) * d, Math.sin(a) * d, 2.6, 1.8); c.fillStyle = '#fffdf0'; c.fill(); c.strokeStyle = 'rgba(160,110,0,.6)'; c.lineWidth = 1; c.stroke(); }
      this.path(c, r); stroke(c);
    },
  },
  mushroom: {
    path(c, r) { c.beginPath(); c.moveTo(-r * 1.05, r * 0.05); c.bezierCurveTo(-r * 1.05, -r * 1.1, r * 1.05, -r * 1.1, r * 1.05, r * 0.05); c.quadraticCurveTo(r * 0.6, r * 0.2, r * 0.38, r * 0.18); c.lineTo(r * 0.42, r * 0.85); c.quadraticCurveTo(0, r * 1.05, -r * 0.42, r * 0.85); c.lineTo(-r * 0.38, r * 0.18); c.quadraticCurveTo(-r * 0.6, r * 0.2, -r * 1.05, r * 0.05); c.closePath(); },
    whole(c, r) {
      c.beginPath(); c.moveTo(-r * 0.38, r * 0.1); c.lineTo(-r * 0.42, r * 0.85); c.quadraticCurveTo(0, r * 1.05, r * 0.42, r * 0.85); c.lineTo(r * 0.38, r * 0.1); c.fillStyle = '#fbefd9'; c.fill(); stroke(c);
      c.beginPath(); c.moveTo(-r * 1.05, r * 0.05); c.bezierCurveTo(-r * 1.05, -r * 1.1, r * 1.05, -r * 1.1, r * 1.05, r * 0.05); c.quadraticCurveTo(0, r * 0.3, -r * 1.05, r * 0.05); c.fillStyle = grad(c, r, '#d09a6a', '#8a5532'); c.fill(); stroke(c);
      c.fillStyle = 'rgba(255,240,215,.6)'; for (const [x, y, k] of [[-0.4, -0.45, 0.13], [0.25, -0.6, 0.1], [0.55, -0.2, 0.08], [-0.1, -0.2, 0.07]]) { ell(c, x * r, y * r, k * r, k * r * 0.8); c.fill(); }
    },
    section(c, r) {
      this.path(c, r); c.fillStyle = '#fff4df'; c.fill();
      c.save(); this.path(c, r); c.clip();
      c.beginPath(); c.moveTo(-r * 1.05, r * 0.05); c.bezierCurveTo(-r * 1.05, -r * 1.1, r * 1.05, -r * 1.1, r * 1.05, r * 0.05); c.bezierCurveTo(r * 0.8, -r * 0.75, -r * 0.8, -r * 0.75, -r * 1.05, r * 0.05); c.fillStyle = '#9a6038'; c.fill();
      c.strokeStyle = 'rgba(120,80,40,.35)'; c.lineWidth = 1.2; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * r * 0.2, -r * 0.25); c.lineTo(i * r * 0.12, r * 0.15); c.stroke(); }
      c.restore(); this.path(c, r); stroke(c);
    },
  },
  carrot: {
    path(c, r) { c.beginPath(); c.moveTo(-r * 0.45, -r * 0.8); c.quadraticCurveTo(0, -r * 1.0, r * 0.45, -r * 0.8); c.quadraticCurveTo(r * 0.35, r * 0.3, r * 0.05, r * 1.15); c.quadraticCurveTo(0, r * 1.25, -r * 0.05, r * 1.15); c.quadraticCurveTo(-r * 0.35, r * 0.3, -r * 0.45, -r * 0.8); c.closePath(); },
    whole(c, r) {
      c.fillStyle = '#4fb33a'; for (const a of [-0.5, 0, 0.5]) { c.save(); c.translate(0, -r * 0.85); c.rotate(a); c.beginPath(); c.ellipse(0, -r * 0.35, r * 0.12, r * 0.38, 0, 0, TAU); c.fill(); stroke(c, 2); c.restore(); }
      this.path(c, r); c.fillStyle = grad(c, r, '#ffb24a', '#e8650f'); c.fill(); stroke(c);
      c.strokeStyle = 'rgba(160,60,0,.5)'; c.lineWidth = 1.6;
      for (const y of [-0.4, -0.05, 0.35, 0.7]) { c.beginPath(); c.moveTo(-r * 0.3 * (1.1 - y * 0.6), y * r); c.lineTo(-r * 0.05, y * r + 1); c.stroke(); c.beginPath(); c.moveTo(r * 0.3 * (1.1 - y * 0.6), y * r + 4); c.lineTo(r * 0.08, y * r + 5); c.stroke(); }
      shine(c, -r * 0.2, -r * 0.4, r * 0.07, r * 0.25, 0.4);
    },
    section(c, r) {
      this.path(c, r); c.fillStyle = '#ff8a1f'; c.fill();
      c.save(); c.scale(0.55, 0.6); this.path(c, r); c.restore(); c.fillStyle = '#ffc25c'; c.fill();
      c.strokeStyle = 'rgba(255,230,170,.6)'; c.lineWidth = 1; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(i * 0.8) * r * 0.3, Math.sin(i * 0.8) * r * 0.55); c.stroke(); }
      this.path(c, r); stroke(c);
    },
  },
  egg: {
    path(c, r) { c.beginPath(); c.moveTo(0, -r * 1.0); c.bezierCurveTo(r * 0.62, -r * 1.0, r * 0.82, r * 0.2, r * 0.78, r * 0.42); c.bezierCurveTo(r * 0.72, r * 0.9, r * 0.35, r * 1.0, 0, r * 1.0); c.bezierCurveTo(-r * 0.35, r * 1.0, -r * 0.72, r * 0.9, -r * 0.78, r * 0.42); c.bezierCurveTo(-r * 0.82, r * 0.2, -r * 0.62, -r * 1.0, 0, -r * 1.0); c.closePath(); },
    whole(c, r) {
      this.path(c, r); c.fillStyle = grad(c, r, '#fff6e6', '#e6c49a'); c.fill(); stroke(c);
      c.fillStyle = 'rgba(160,110,60,.25)'; for (const [x, y] of [[0.3, 0.2], [-0.25, 0.45], [0.1, -0.4], [-0.35, -0.1], [0.4, 0.55]]) { ell(c, x * r, y * r, 1.3, 1.1); c.fill(); }
      shine(c, -r * 0.3, -r * 0.45, r * 0.14, r * 0.26, 0.7);
    },
    section(c, r) {
      this.path(c, r); c.fillStyle = '#fffdf6'; c.fill();
      ell(c, 0, r * 0.15, r * 0.46, r * 0.46); c.fillStyle = '#ffc21a'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#e09a00'; c.stroke();
      shine(c, -r * 0.14, r * 0.02, r * 0.12, r * 0.08, 0.7);
      this.path(c, r); stroke(c);
    },
  },
  chilli: {
    path(c, r) { c.beginPath(); c.moveTo(-r * 0.95, -r * 0.05); c.bezierCurveTo(-r * 0.9, -r * 0.5, r * 0.3, -r * 0.45, r * 0.9, r * 0.15); c.quadraticCurveTo(r * 1.12, r * 0.4, r * 0.95, r * 0.42); c.bezierCurveTo(r * 0.4, r * 0.1, -r * 0.6, r * 0.45, -r * 0.95, -r * 0.05); c.closePath(); },
    whole(c, r) {
      this.path(c, r); c.fillStyle = grad(c, r, '#ff6a4a', '#c3141c'); c.fill(); stroke(c);
      shine(c, -r * 0.2, -r * 0.18, r * 0.35, r * 0.06, 0.5);
      c.beginPath(); c.ellipse(-r * 0.92, -r * 0.08, r * 0.14, r * 0.22, 0.3, 0, TAU); c.fillStyle = '#3f8f2a'; c.fill(); stroke(c, 2);
      c.beginPath(); c.moveTo(-r * 1.0, -r * 0.1); c.quadraticCurveTo(-r * 1.25, -r * 0.2, -r * 1.25, -r * 0.45); c.lineWidth = 5; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = '#56a83a'; c.stroke();
    },
    section(c, r) {
      this.path(c, r); c.fillStyle = '#d8202a'; c.fill();
      c.save(); c.scale(0.82, 0.62); this.path(c, r); c.restore(); c.fillStyle = '#ffd9c0'; c.fill();
      c.fillStyle = '#fff3c4'; for (let i = 0; i < 6; i++) { ell(c, -r * 0.5 + i * r * 0.22, r * 0.02 + (i % 2) * 2 - i * 0.6, 2.2, 1.6); c.fill(); }
      this.path(c, r); stroke(c);
    },
  },
  cucumber: {
    path(c, r) { c.beginPath(); c.moveTo(-r * 1.25, 0); c.bezierCurveTo(-r * 1.25, -r * 0.62, r * 1.25, -r * 0.62, r * 1.25, 0); c.bezierCurveTo(r * 1.25, r * 0.62, -r * 1.25, r * 0.62, -r * 1.25, 0); c.closePath(); },
    whole(c, r) {
      this.path(c, r); c.fillStyle = grad(c, r, '#6fc24a', '#1f6b2a'); c.fill();
      c.save(); this.path(c, r); c.clip(); c.strokeStyle = 'rgba(200,255,170,.3)'; c.lineWidth = 2; for (const y of [-0.22, 0.05, 0.3]) { c.beginPath(); c.moveTo(-r * 1.2, y * r); c.lineTo(r * 1.2, y * r); c.stroke(); }
      c.fillStyle = 'rgba(230,255,200,.45)'; for (let i = 0; i < 10; i++) { ell(c, -r * 0.95 + i * r * 0.21, ((i * 37) % 7 - 3) * r * 0.07, 1.4, 1.4); c.fill(); }
      c.restore(); this.path(c, r); stroke(c);
      shine(c, -r * 0.3, -r * 0.3, r * 0.5, r * 0.07, 0.4);
      ell(c, r * 1.22, 0, 3, 3.5); c.fillStyle = '#c9b46a'; c.fill(); stroke(c, 1.8);
    },
    section(c, r) {
      this.path(c, r); c.fillStyle = '#2f7f2a'; c.fill();
      c.save(); c.scale(0.9, 0.82); this.path(c, r); c.restore(); c.fillStyle = '#dff7b8'; c.fill();
      c.save(); c.scale(0.55, 0.45); this.path(c, r); c.restore(); c.fillStyle = '#c4e98a'; c.fill();
      c.fillStyle = '#fbfff0'; for (let i = 0; i < 7; i++) { ell(c, -r * 0.5 + i * r * 0.17, (i % 2 ? 1 : -1) * r * 0.1, 2.6, 1.5); c.fill(); }
      this.path(c, r); stroke(c);
    },
  },
  aubergine: {
    path(c, r) { c.beginPath(); c.moveTo(0, -r * 1.0); c.bezierCurveTo(r * 0.45, -r * 1.0, r * 0.4, -r * 0.35, r * 0.72, r * 0.15); c.bezierCurveTo(r * 0.95, r * 0.55, r * 0.6, r * 1.05, 0, r * 1.05); c.bezierCurveTo(-r * 0.6, r * 1.05, -r * 0.95, r * 0.55, -r * 0.72, r * 0.15); c.bezierCurveTo(-r * 0.4, -r * 0.35, -r * 0.45, -r * 1.0, 0, -r * 1.0); c.closePath(); },
    whole(c, r) {
      this.path(c, r); c.fillStyle = grad(c, r, '#8a4cc0', '#3b1550'); c.fill(); stroke(c);
      shine(c, -r * 0.32, r * 0.05, r * 0.1, r * 0.4, 0.4);
      c.beginPath(); c.moveTo(-r * 0.42, -r * 0.72); c.quadraticCurveTo(-r * 0.2, -r * 0.5, 0, -r * 0.62); c.quadraticCurveTo(r * 0.2, -r * 0.5, r * 0.42, -r * 0.72); c.quadraticCurveTo(r * 0.2, -r * 1.05, 0, -r * 1.02); c.quadraticCurveTo(-r * 0.2, -r * 1.05, -r * 0.42, -r * 0.72); c.closePath(); c.fillStyle = '#4fb33a'; c.fill(); stroke(c, 2);
      c.beginPath(); c.moveTo(0, -r * 1.0); c.lineTo(r * 0.05, -r * 1.25); c.lineWidth = 6; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#56a83a'; c.stroke();
    },
    section(c, r) {
      this.path(c, r); c.fillStyle = '#4a1e66'; c.fill();
      c.save(); c.scale(0.86, 0.9); this.path(c, r); c.restore(); c.fillStyle = '#f2e6c4'; c.fill();
      c.fillStyle = 'rgba(120,80,30,.7)'; for (let i = 0; i < 14; i++) { const a = i * 2.39, d = r * (0.15 + (i % 4) * 0.12); ell(c, Math.cos(a) * d * 0.7, r * 0.2 + Math.sin(a) * d, 1.6, 1.2); c.fill(); }
      this.path(c, r); stroke(c);
    },
  },
};

// one piece of an ingredient at the origin: whole, or a section clipped by its cuts
export function drawPiece(c, p) {
  const d = DRAW[p.ing];
  c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(p.scale, p.scale); c.translate(-p.cx, -p.cy);
  if (!p.planes.length) { d.whole(c, p.r); c.restore(); return; }
  for (const [nx, ny, dd] of p.planes) {
    const ox = nx * dd, oy = ny * dd, tx = -ny * 200, ty = nx * 200;
    c.beginPath(); c.moveTo(ox + tx, oy + ty); c.lineTo(ox - tx, oy - ty); c.lineTo(ox - tx + nx * 200, oy - ty + ny * 200); c.lineTo(ox + tx + nx * 200, oy + ty + ny * 200); c.closePath(); c.clip();
  }
  d.section(c, p.r);
  c.save(); d.path(c, p.r); c.clip();
  for (const [nx, ny, dd] of p.planes) { c.beginPath(); c.moveTo(nx * dd - ny * 200, ny * dd + nx * 200); c.lineTo(nx * dd + ny * 200, ny * dd - nx * 200); c.lineWidth = 5; c.strokeStyle = OUT; c.stroke(); }
  c.restore(); c.restore();
}
// a whole ingredient fitted into a box `size` across
export function drawIcon(c, ing, x, y, size, rot = 0) {
  const r = ING[ing].r, k = size / (r * 2.3);
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); DRAW[ing].whole(c, r); c.restore();
}
// icons for the DOM (menu cards), cached as data URLs
const ICONS = {};
export function iconUrl(ing, px = 64) {
  const key = ing + px;
  if (ICONS[key]) return ICONS[key];
  const cv = document.createElement('canvas'); cv.width = cv.height = px * 2;
  const c = cv.getContext('2d'); c.scale(2, 2);
  const rot = ing === 'chilli' || ing === 'cucumber' ? -0.5 : 0;
  drawIcon(c, ing, px / 2, px / 2 + 2, px * 0.86, rot);
  return (ICONS[key] = cv.toDataURL());
}

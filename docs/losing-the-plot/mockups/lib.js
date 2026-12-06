// Shared drawing helpers for the Losing the Plot mock-ups (SVG strings).
// A starting point for the style guide, not production art.
const OL = '#2b1a10';
let seed = 11;
function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
const st = (w = 2) => `stroke="${OL}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const P = {
  skyTop: '#bfdbe0', skyLow: '#f7e6c4', grass: '#7fa646', grassDk: '#5f8a34',
  soil: '#7a4e2c', soilDk: '#5a3820', soilDeep: '#432a18', tilth: '#8c5c34',
  cream: '#fbf3df', creamDk: '#efe0bd', wood: '#a8743f', woodDk: '#7a4f2a',
  leaf: '#6f9a4a', leafLt: '#93bd5e', bean: '#7d9b6a', beanLt: '#a3bd8c',
  root: '#f3ead2', rootDk: '#d8c9a2', accent: '#e2753a', blue: '#3f8fb5',
};

function card(x, y, w, h, fill = P.cream) {
  return `<rect x="${x + 4}" y="${y + 4}" width="${w}" height="${h}" rx="12" fill="${OL}"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" ${st(2.5)}/>`;
}
function txt(x, y, t, size = 12, weight = 600, fill = OL, anchor = 'start') {
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${t}</text>`;
}
function chip(x, y, w, label, fill = P.cream, size = 12) {
  return `<rect x="${x + 2}" y="${y + 2}" width="${w}" height="26" rx="13" fill="${OL}"/>
  <rect x="${x}" y="${y}" width="${w}" height="26" rx="13" fill="${fill}" ${st(2)}/>
  ${txt(x + w / 2, y + 17.5, label, size, 700, OL, 'middle')}`;
}
function pin(x, y, icon, fill = P.accent) {
  return `<g transform="translate(${x} ${y})">
    <path d="M0 0 L-7 -12 A13 13 0 1 1 7 -12 Z" fill="${fill}" ${st(2)}/>
    <circle cx="0" cy="-21" r="9" fill="${P.cream}"/>
    <text x="0" y="-16.5" font-size="12" text-anchor="middle">${icon}</text></g>`;
}

// ---- background ----
function hedge(x, y, w) {
  let s = `<path d="M${x} ${y} ${Array.from({ length: Math.ceil(w / 26) + 1 }, (_, i) => `Q${x + i * 26 + 13} ${y - 22 - rnd() * 10} ${x + (i + 1) * 26} ${y - 4}`).join(' ')} L${x + w + 26} ${y + 10} L${x} ${y + 10} Z" fill="#557f3a" ${st(2)}/>`;
  for (let i = 0; i < w / 18; i++) s += `<circle cx="${x + 8 + i * 18 + rnd() * 6}" cy="${y - 6 - rnd() * 10}" r="${2 + rnd() * 2}" fill="#6d9a46"/>`;
  return s;
}
function tree(x, y, s = 1, c = '#5d8a3a') {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-4 0 L-3 -40 L3 -40 L4 0 Z" fill="${P.woodDk}" ${st(2)}/>
    <circle cx="-14" cy="-46" r="18" fill="${c}" ${st(2)}/><circle cx="12" cy="-50" r="20" fill="${c}" ${st(2)}/>
    <circle cx="0" cy="-66" r="18" fill="${c}" ${st(2)}/><circle cx="-4" cy="-62" r="10" fill="#79a64e"/></g>`;
}
function farShed(x, y, s, c) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="0" y="-24" width="34" height="24" fill="${c}" ${st(2)}/>
    <path d="M-3 -24 L17 -36 L37 -24 Z" fill="#6b5a50" ${st(2)}/><rect x="6" y="-16" width="9" height="16" fill="#5a4236"/></g>`;
}
function wigwam(x, y, s = 1) {
  let g = `<g transform="translate(${x} ${y}) scale(${s})">`;
  [-16, -6, 6, 16].forEach(dx => { g += `<path d="M${dx} 0 L0 -62" stroke="${P.woodDk}" stroke-width="2.4"/>`; });
  for (let i = 0; i < 14; i++) g += `<ellipse cx="${(rnd() - 0.5) * (30 - i)}" cy="${-6 - i * 4}" rx="4" ry="2.4" fill="${i % 3 ? '#5f8a34' : '#79a64e'}"/>`;
  g += `<circle cx="-5" cy="-30" r="2" fill="#e2553a"/><circle cx="6" cy="-42" r="2" fill="#e2553a"/></g>`;
  return g;
}

// ---- soil cross-section ----
function soil(W, H, gy, beds) {
  let s = `<rect x="0" y="${gy}" width="${W}" height="${H - gy}" fill="${P.soil}"/>
  <rect x="0" y="${gy + 70}" width="${W}" height="${H - gy - 70}" fill="${P.soilDk}"/>
  <path d="M0 ${gy + 70} ${Array.from({ length: 30 }, (_, i) => `L${i * 34 + 17} ${gy + 66 + rnd() * 10}`).join(' ')} L${W} ${gy + 70}" fill="${P.soilDk}"/>
  <rect x="0" y="${gy + 128}" width="${W}" height="${H - gy - 128}" fill="${P.soilDeep}"/>`;
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W, y = gy + 12 + rnd() * (H - gy - 12);
    s += `<ellipse cx="${x}" cy="${y}" rx="${2 + rnd() * 4}" ry="${1.5 + rnd() * 2.5}" fill="${y > gy + 128 ? '#5b3c25' : '#94643b'}" ${rnd() < 0.3 ? st(1) : ''}/>`;
  }
  // grass paths between beds (a turf edge on top)
  beds.forEach(([a, b]) => { s += `<rect x="${a}" y="${gy - 2}" width="${b - a}" height="10" fill="${P.tilth}"/>`; });
  return s;
}
function turf(x, w, gy) {
  let s = `<rect x="${x}" y="${gy - 6}" width="${w}" height="14" fill="${P.grass}" ${st(2)}/>`;
  for (let i = 0; i < w / 6; i++) s += `<path d="M${x + 3 + i * 6} ${gy - 5} l${rnd() * 3 - 1.5} -${4 + rnd() * 4}" stroke="${P.grassDk}" stroke-width="1.6" stroke-linecap="round"/>`;
  return s;
}
function worm(x, y, f = 1) {
  return `<path d="M${x} ${y} q${6 * f} -6 ${12 * f} 0 t${12 * f} 0 t${10 * f} -2" stroke="${OL}" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M${x} ${y} q${6 * f} -6 ${12 * f} 0 t${12 * f} 0 t${10 * f} -2" stroke="#d9838a" stroke-width="3" fill="none" stroke-linecap="round"/>`;
}
function stone(x, y, r) { return `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.65}" fill="#9a8f84" ${st(1.6)}/><ellipse cx="${x - r * 0.3}" cy="${y - r * 0.2}" rx="${r * 0.35}" ry="${r * 0.2}" fill="#b8aea2"/>`; }

// ---- plants ----
// Broad bean: square stem, paired grey-green leaflets, taproot with nitrogen nodules.
function broadBean(x, gy, h = 46, flowers = false) {
  let s = '';
  // roots
  s += `<path d="M${x} ${gy} L${x + 1} ${gy + 52}" stroke="${P.rootDk}" stroke-width="3" stroke-linecap="round"/>`;
  for (let i = 0; i < 5; i++) {
    const yy = gy + 10 + i * 9, d = (i % 2 ? 1 : -1) * (10 + rnd() * 8);
    s += `<path d="M${x} ${yy} q${d * 0.6} 2 ${d} ${8 + rnd() * 6}" stroke="${P.root}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    s += `<circle cx="${x + d * 0.6}" cy="${yy + 4}" r="2.1" fill="#f0c8b0" stroke="${OL}" stroke-width="0.8"/>`;
  }
  // stem and leaves
  s += `<path d="M${x} ${gy} L${x} ${gy - h}" stroke="${OL}" stroke-width="4.5" stroke-linecap="round"/><path d="M${x} ${gy} L${x} ${gy - h}" stroke="#6c8a58" stroke-width="2.6" stroke-linecap="round"/>`;
  for (let i = 0; i < Math.floor(h / 10); i++) {
    const yy = gy - 8 - i * 10, sd = i % 2 ? 1 : -1;
    s += `<ellipse cx="${x + sd * 8}" cy="${yy - 2}" rx="7.5" ry="4" fill="${i % 2 ? P.bean : P.beanLt}" ${st(1.5)} transform="rotate(${sd * -22} ${x + sd * 8} ${yy - 2})"/>`;
    s += `<ellipse cx="${x + sd * 5}" cy="${yy - 7}" rx="5.5" ry="3.2" fill="${P.beanLt}" ${st(1.3)} transform="rotate(${sd * -40} ${x + sd * 5} ${yy - 7})"/>`;
    if (flowers && i > 1 && i < 4) s += `<g><ellipse cx="${x - sd * 3}" cy="${yy - 4}" rx="3" ry="2.2" fill="#fff" ${st(1)}/><circle cx="${x - sd * 3.5}" cy="${yy - 4}" r="1.1" fill="#2b1a10"/></g>`;
  }
  s += `<ellipse cx="${x}" cy="${gy - h - 2}" rx="4" ry="5" fill="${P.beanLt}" ${st(1.4)}/>`;
  return s;
}
// Seedling (seed leaves only) with a short root.
function seedling(x, gy, c = P.leafLt) {
  return `<path d="M${x} ${gy} L${x} ${gy + 14}" stroke="${P.root}" stroke-width="1.4"/>
  <path d="M${x} ${gy} L${x} ${gy - 8}" stroke="${OL}" stroke-width="2.6"/><path d="M${x} ${gy} L${x} ${gy - 8}" stroke="${P.leaf}" stroke-width="1.4"/>
  <ellipse cx="${x - 4.5}" cy="${gy - 9}" rx="4.5" ry="2.4" fill="${c}" ${st(1.2)} transform="rotate(-18 ${x - 4.5} ${gy - 9})"/>
  <ellipse cx="${x + 4.5}" cy="${gy - 9}" rx="4.5" ry="2.4" fill="${c}" ${st(1.2)} transform="rotate(18 ${x + 4.5} ${gy - 9})"/>`;
}
// Couch grass: tufts above, white jointed rhizomes creeping sideways below.
function couch(x0, x1, gy, depth = 26) {
  let s = '';
  const pts = [];
  let x = x0, y = gy + depth;
  pts.push([x, y]);
  while (x < x1) { x += 22 + rnd() * 14; y = gy + depth + (rnd() - 0.5) * 18; pts.push([Math.min(x, x1), y]); }
  const d = 'M' + pts.map(p => p.join(' ')).join(' L');
  s += `<path d="${d}" stroke="${OL}" stroke-width="5.5" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" stroke="${P.root}" stroke-width="3.4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
  pts.forEach(([px, py], i) => {
    s += `<rect x="${px - 2}" y="${py - 3}" width="4" height="6" rx="1" fill="${P.rootDk}" ${st(1)}/>`;
    for (let k = 0; k < 3; k++) s += `<path d="M${px} ${py} l${(rnd() - 0.5) * 12} ${6 + rnd() * 8}" stroke="${P.rootDk}" stroke-width="1" />`;
    if (i % 2 === 0) {
      s += `<path d="M${px} ${py} Q${px + 3} ${(py + gy) / 2} ${px + 1} ${gy}" stroke="${P.root}" stroke-width="2" fill="none"/>`;
      for (let k = 0; k < 6; k++) {
        const a = -0.9 + k * 0.36;
        s += `<path d="M${px + 1} ${gy} q${Math.sin(a) * 8} -10 ${Math.sin(a) * 14} -${16 + rnd() * 12}" stroke="${OL}" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M${px + 1} ${gy} q${Math.sin(a) * 8} -10 ${Math.sin(a) * 14} -${16 + rnd() * 12}" stroke="${k % 2 ? '#8fb04a' : '#a7c25c'}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
        seed -= 1;
      }
    }
  });
  return s;
}
// Dandelion: rosette and a long tap root.
function dandelion(x, gy, flower = true) {
  let s = `<path d="M${x} ${gy} q2 30 -1 62" stroke="${OL}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M${x} ${gy} q2 30 -1 62" stroke="#e8d7a8" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  [-1, 1].forEach(sd => { s += `<path d="M${x} ${gy} l${sd * 6} -4 l${sd * 2} -4 l${sd * 6} -2 l${sd * 2} -4 l${sd * 6} -1 l-${sd * 4} 6 l-${sd * 8} 5 Z" fill="${P.leaf}" ${st(1.4)}/>`; });
  if (flower) s += `<path d="M${x} ${gy} q-3 -14 1 -26" stroke="${OL}" stroke-width="3" fill="none"/><path d="M${x} ${gy} q-3 -14 1 -26" stroke="#9fbf6a" stroke-width="1.6" fill="none"/><circle cx="${x + 1}" cy="${gy - 29}" r="6" fill="#f6c431" ${st(1.6)}/><circle cx="${x + 1}" cy="${gy - 29}" r="2.5" fill="#e8a020"/>`;
  return s;
}
function groundsel(x, gy) {
  return `<path d="M${x} ${gy} l0 10 M${x} ${gy + 4} l-4 6 M${x} ${gy + 4} l4 6" stroke="${P.root}" stroke-width="1.2"/>
  <path d="M${x} ${gy} l0 -16" stroke="${OL}" stroke-width="2.6"/><path d="M${x} ${gy} l0 -16" stroke="#6f9a4a" stroke-width="1.4"/>
  <ellipse cx="${x - 5}" cy="${gy - 6}" rx="5" ry="2.4" fill="#6f9a4a" ${st(1.1)}/><ellipse cx="${x + 5}" cy="${gy - 10}" rx="5" ry="2.4" fill="#6f9a4a" ${st(1.1)}/>
  <rect x="${x - 2}" y="${gy - 21}" width="4" height="5" rx="1.5" fill="#f2d65a" ${st(1)}/>`;
}
// Garlic/onion style tubes with a bulb below.
function onion(x, gy) {
  let s = `<ellipse cx="${x}" cy="${gy + 6}" rx="7" ry="7" fill="#efe2c8" ${st(1.6)}/><path d="M${x - 3} ${gy + 12} l-2 8 M${x} ${gy + 13} l0 9 M${x + 3} ${gy + 12} l2 8" stroke="${P.root}" stroke-width="1.2"/>`;
  [[-5, -24], [0, -30], [5, -22]].forEach(([dx, h]) => { s += `<path d="M${x} ${gy} q${dx} ${h / 2} ${dx * 1.6} ${h}" stroke="${OL}" stroke-width="4.4" fill="none" stroke-linecap="round"/><path d="M${x} ${gy} q${dx} ${h / 2} ${dx * 1.6} ${h}" stroke="#7fa65a" stroke-width="2.6" fill="none" stroke-linecap="round"/>`; });
  return s;
}

// ---- structures ----
function shed(x, gy) {
  return `<g transform="translate(${x} ${gy})">
    <rect x="0" y="-92" width="92" height="92" fill="#8a6a4a" ${st(2.5)}/>
    ${[12, 24, 36, 48, 60, 72, 84].map(dx => `<path d="M${dx} -90 v88" stroke="#6e523a" stroke-width="1.6"/>`).join('')}
    <path d="M-8 -90 L46 -118 L100 -90 Z" fill="#4f4a52" ${st(2.5)}/><path d="M-8 -90 L100 -90" ${st(3)}/>
    <rect x="12" y="-64" width="26" height="22" fill="#cfe7ee" ${st(2)}/><path d="M25 -64 v22 M12 -53 h26" ${st(1.6)}/>
    <rect x="54" y="-74" width="28" height="74" fill="#9c7b58" ${st(2)}/><circle cx="58" cy="-38" r="2" fill="${OL}"/>
    <path d="M-2 -90 h-4 v10" stroke="#6b6f75" stroke-width="4" fill="none"/>
    <rect x="-28" y="-58" width="28" height="58" rx="5" fill="#3f6e4a" ${st(2.5)}/><rect x="-28" y="-48" width="28" height="5" fill="#2f5638"/><rect x="-28" y="-18" width="28" height="5" fill="#2f5638"/>
    <rect x="-18" y="-10" width="8" height="4" fill="#9aa0a6" ${st(1)}/>
    <path d="M46 -118 l0 -8" ${st(2)}/>
  </g>`;
}
function compostBay(x, gy) {
  let s = `<g transform="translate(${x} ${gy})">`;
  s += `<path d="M6 0 Q30 -46 60 -40 Q86 -36 94 0 Z" fill="#5e3d22" ${st(2)}/>`;
  for (let i = 0; i < 16; i++) s += `<path d="M${14 + rnd() * 72} ${-6 - rnd() * 30} l${rnd() * 10 - 5} -4" stroke="${['#8fb04a', '#c79a3a', '#a8743f'][i % 3]}" stroke-width="2.4" stroke-linecap="round"/>`;
  [0, 1, 2, 3, 4].forEach(i => { s += `<rect x="0" y="${-12 - i * 10}" width="100" height="8" fill="${i % 2 ? P.wood : '#b8854c'}" ${st(1.8)} opacity="${i > 2 ? 0 : 1}"/>`; });
  s += `<rect x="-4" y="-56" width="8" height="56" fill="${P.woodDk}" ${st(2)}/><rect x="96" y="-56" width="8" height="56" fill="${P.woodDk}" ${st(2)}/>`;
  s += `<path d="M30 -48 q4 -8 0 -14 M48 -50 q4 -8 0 -14 M66 -46 q4 -8 0 -14" stroke="#ffffff" stroke-width="2" fill="none" opacity=".55" stroke-linecap="round"/>`;
  return s + '</g>';
}
function fork(x, gy, lean = 8) {
  return `<g transform="translate(${x} ${gy}) rotate(${lean})">
    <path d="M0 -70 L0 -8" stroke="${OL}" stroke-width="6" stroke-linecap="round"/><path d="M0 -70 L0 -8" stroke="${P.wood}" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M-8 -76 h16" stroke="${OL}" stroke-width="5" stroke-linecap="round"/><path d="M-8 -76 h16" stroke="${P.wood}" stroke-width="3" stroke-linecap="round"/>
    <path d="M-7 -8 h14 M-6 -8 v22 M-2 -8 v24 M2 -8 v24 M6 -8 v22" stroke="#7d848b" stroke-width="2.4" stroke-linecap="round"/></g>`;
}
function robin(x, y, f = 1) {
  return `<g transform="translate(${x} ${y}) scale(${f} 1)">
    <path d="M-9 -1 L-15 2 L-10 3 Z" fill="#7a5a3a" ${st(1.2)}/>
    <ellipse cx="0" cy="-4" rx="9" ry="7" fill="#8a6a4a" ${st(1.6)}/><ellipse cx="4" cy="-3" rx="5" ry="5" fill="#e2622f"/>
    <circle cx="6" cy="-9" r="4.5" fill="#8a6a4a" ${st(1.4)}/><path d="M6 -8 a4 4 0 0 0 3 4" fill="#e2622f"/>
    <circle cx="7" cy="-10" r="1.1" fill="${OL}"/><path d="M10 -9 l3 1 l-3 1" fill="#d9a548" ${st(0.8)}/>
    <path d="M-1 3 v4 M2 3 v4" stroke="${OL}" stroke-width="1.2"/></g>`;
}
function slug(x, y) {
  return `<g transform="translate(${x} ${y})"><path d="M-12 0 Q-10 -8 2 -8 Q10 -8 12 0 Z" fill="#8a7462" ${st(1.4)}/><path d="M8 -7 l3 -6 M11 -6 l5 -4" stroke="${OL}" stroke-width="1.2"/></g>`;
}
// Gardener: original character, kneeling side-on, facing right, sprinkling seed.
function gardenerKneel(x, gy) {
  return `<g transform="translate(${x} ${gy})">
    <ellipse cx="4" cy="2" rx="26" ry="4" fill="rgba(43,26,16,.25)"/>
    <rect x="-22" y="-12" width="30" height="12" rx="5" fill="#3f6e4a" ${st(2)}/>
    <rect x="-24" y="-8" width="8" height="8" rx="2" fill="#2f5638"/>
    <path d="M-4 -12 L12 -12 L12 -26 L-2 -30 Z" fill="#46597a" ${st(2)}/>
    <path d="M-6 -30 Q-12 -58 4 -62 Q18 -62 16 -34 L12 -26 L-4 -26 Z" fill="#d89a2e" ${st(2.2)}/>
    <path d="M2 -52 q8 8 0 18" stroke="#b97f1e" stroke-width="2" fill="none"/>
    <path d="M10 -54 Q24 -44 30 -32" stroke="${OL}" stroke-width="8" stroke-linecap="round" fill="none"/>
    <path d="M10 -54 Q24 -44 30 -32" stroke="#d89a2e" stroke-width="5.6" stroke-linecap="round" fill="none"/>
    <circle cx="31" cy="-30" r="4.5" fill="#e8b48e" ${st(1.6)}/>
    <circle cx="6" cy="-72" r="11" fill="#e8b48e" ${st(2)}/>
    <path d="M-6 -76 Q4 -90 18 -78 L22 -76 L-6 -74 Z" fill="#3d6b8a" ${st(2)}/>
    <path d="M-5 -70 q-3 6 2 10" stroke="#6b4423" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="12" cy="-72" r="1.3" fill="${OL}"/><path d="M13 -65 q3 1 5 -1" stroke="${OL}" stroke-width="1.3" fill="none"/>
    <circle cx="35" cy="-22" r="1.6" fill="#f0d9a8" ${st(0.8)}/><circle cx="37" cy="-14" r="1.6" fill="#f0d9a8" ${st(0.8)}/><circle cx="34" cy="-7" r="1.6" fill="#f0d9a8" ${st(0.8)}/>
  </g>`;
}
function stringLine(x0, x1, gy) {
  return `<path d="M${x0} ${gy + 4} L${x0} ${gy - 26}" stroke="${P.woodDk}" stroke-width="3.4"/><path d="M${x1} ${gy + 4} L${x1} ${gy - 26}" stroke="${P.woodDk}" stroke-width="3.4"/>
  <path d="M${x0} ${gy - 22} L${x1} ${gy - 22}" stroke="#f2ebd8" stroke-width="1.4"/>`;
}

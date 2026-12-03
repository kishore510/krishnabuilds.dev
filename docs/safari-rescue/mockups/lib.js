// Shared drawing helpers for the Safari mock-ups (SVG strings).
const OL = '#2a0f2c';
let seed = 7;
function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
const st = (w = 2) => `stroke="${OL}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

function shadow(x, y, rx, ry) { return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="rgba(42,15,44,0.25)"/>`; }

function grass(x, y, c = '#a8892a') {
  return `<path d="M${x-4} ${y} l2 -6 M${x} ${y} l0 -8 M${x+4} ${y} l-2 -6" stroke="${c}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;
}

function acacia(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    ${shadow(4, 2, 30, 7)}
    <path d="M0 0 L-2 -22 L-10 -34 M-2 -22 L8 -36" ${st(3)} stroke="${OL}" fill="none"/>
    <path d="M0 0 L-2 -22 L-10 -34 M-2 -22 L8 -36" stroke="#6b4423" stroke-width="2" fill="none" stroke-linecap="round"/>
    <ellipse cx="0" cy="-40" rx="34" ry="10" fill="#4f7a2a" ${st()}/>
    <ellipse cx="-4" cy="-43" rx="26" ry="6" fill="#6f9a36"/>
  </g>`;
}

function bush(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">${shadow(0, 2, 12, 4)}
    <circle cx="-6" cy="-5" r="7" fill="#5d8a2e" ${st(1.6)}/><circle cx="5" cy="-6" r="8" fill="#6f9a36" ${st(1.6)}/><circle cx="0" cy="-10" r="6" fill="#7fae3e" ${st(1.6)}/></g>`;
}

function zebra(x, y, f = 1, s = 1, bob = 0) {
  return `<g transform="translate(${x} ${y + bob}) scale(${f * s} ${s})">
    ${shadow(0, 1, 15, 4)}
    <rect x="-10" y="-9" width="3" height="10" fill="#fff" ${st(1.4)}/><rect x="-4" y="-9" width="3" height="10" fill="#fff" ${st(1.4)}/>
    <rect x="4" y="-9" width="3" height="10" fill="#fff" ${st(1.4)}/><rect x="9" y="-9" width="3" height="10" fill="#fff" ${st(1.4)}/>
    <ellipse cx="0" cy="-13" rx="14" ry="7" fill="#fff" ${st(1.8)}/>
    <path d="M-7 -19 l2 11 M-2 -20 l1 13 M3 -20 l0 13 M8 -19 l-1 11" stroke="${OL}" stroke-width="2"/>
    <path d="M10 -16 L17 -27 L21 -24 L15 -13 Z" fill="#fff" ${st(1.6)}/>
    <path d="M12 -20 l4 2 M14 -24 l4 2" stroke="${OL}" stroke-width="1.6"/>
    <ellipse cx="22" cy="-26" rx="6" ry="3.6" fill="#fff" ${st(1.6)} transform="rotate(20 22 -26)"/>
    <path d="M15 -28 L13 -33 L17 -30" fill="#fff" ${st(1.2)}/>
    <circle cx="22" cy="-27" r="1.1" fill="${OL}"/>
    <path d="M-14 -14 q-5 2 -4 8" ${st(1.6)} fill="none"/>
  </g>`;
}

function elephant(x, y, f = 1, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${f * s} ${s})">
    ${shadow(2, 1, 26, 6)}
    <rect x="-18" y="-14" width="8" height="15" rx="2" fill="#8e8794" ${st(1.8)}/><rect x="-6" y="-14" width="8" height="15" rx="2" fill="#a39ca9" ${st(1.8)}/>
    <rect x="8" y="-14" width="8" height="15" rx="2" fill="#8e8794" ${st(1.8)}/><rect x="18" y="-14" width="8" height="15" rx="2" fill="#a39ca9" ${st(1.8)}/>
    <ellipse cx="2" cy="-24" rx="25" ry="15" fill="#a39ca9" ${st(2)}/>
    <path d="M-10 -34 q10 -5 22 0" stroke="#bdb6c2" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="30" cy="-28" r="12" fill="#a39ca9" ${st(2)}/>
    <path d="M38 -24 q8 6 4 20 q-1 4 -5 2 q3 -12 -4 -16" fill="#a39ca9" ${st(1.8)}/>
    <path d="M24 -36 q-14 -2 -14 12 q2 10 12 8 Z" fill="#8e8794" ${st(1.8)}/>
    <path d="M37 -22 l6 3" stroke="#fff6df" stroke-width="3" stroke-linecap="round"/>
    <circle cx="33" cy="-31" r="1.5" fill="${OL}"/>
  </g>`;
}

function giraffe(x, y, f = 1, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${f * s} ${s})">
    ${shadow(0, 1, 15, 4)}
    <rect x="-11" y="-16" width="3" height="17" fill="#f2b33d" ${st(1.4)}/><rect x="-5" y="-16" width="3" height="17" fill="#f2b33d" ${st(1.4)}/>
    <rect x="5" y="-16" width="3" height="17" fill="#f2b33d" ${st(1.4)}/><rect x="10" y="-16" width="3" height="17" fill="#f2b33d" ${st(1.4)}/>
    <ellipse cx="0" cy="-20" rx="15" ry="8" fill="#f2b33d" ${st(1.8)}/>
    <path d="M8 -24 L20 -56 L26 -54 L16 -20 Z" fill="#f2b33d" ${st(1.8)}/>
    <ellipse cx="27" cy="-58" rx="8" ry="4.5" fill="#f2b33d" ${st(1.6)} transform="rotate(15 27 -58)"/>
    <path d="M21 -61 l-1 -6 M24 -62 l0 -6" ${st(1.6)}/>
    <circle cx="27" cy="-60" r="1.1" fill="${OL}"/>
    <g fill="#a8561f"><circle cx="-7" cy="-21" r="2.6"/><circle cx="0" cy="-17" r="2.2"/><circle cx="2" cy="-24" r="2.4"/><circle cx="8" cy="-19" r="2"/><circle cx="-11" cy="-17" r="1.8"/><circle cx="16" cy="-36" r="2"/><circle cx="19" cy="-46" r="1.8"/><circle cx="14" cy="-28" r="1.8"/></g>
  </g>`;
}

function visitor(x, y, shirt, hat) {
  return `<g transform="translate(${x} ${y})">${shadow(0, 0, 4, 1.5)}
    <rect x="-2.6" y="-8" width="5.2" height="7" rx="2" fill="${shirt}" ${st(1.2)}/>
    <circle cx="0" cy="-10.5" r="2.8" fill="#e6b48a" ${st(1.2)}/>
    ${hat ? `<ellipse cx="0" cy="-12.6" rx="4" ry="1.4" fill="${hat}" ${st(1)}/>` : ''}</g>`;
}

function jeep(x, y, s = 1, f = 1) {
  return `<g transform="translate(${x} ${y}) scale(${f * s} ${s})">
    ${shadow(0, 2, 26, 5)}
    <rect x="-24" y="-20" width="46" height="16" rx="4" fill="#e8c24a" ${st(2)}/>
    <path d="M-12 -20 L-8 -32 L14 -32 L18 -20 Z" fill="#cfa83a" ${st(2)}/>
    <rect x="-6" y="-30" width="9" height="8" fill="#bfe3f0" ${st(1.2)}/><rect x="5" y="-30" width="8" height="8" fill="#bfe3f0" ${st(1.2)}/>
    <rect x="-22" y="-16" width="44" height="4" fill="#3f6b3a"/>
    <circle cx="-14" cy="-4" r="7" fill="#3a2a2a" ${st(2)}/><circle cx="-14" cy="-4" r="2.5" fill="#9a9a9a"/>
    <circle cx="13" cy="-4" r="7" fill="#3a2a2a" ${st(2)}/><circle cx="13" cy="-4" r="2.5" fill="#9a9a9a"/>
    <rect x="20" y="-17" width="4" height="4" fill="#fff6a0" ${st(1)}/>
    <circle cx="-1" cy="-36" r="4" fill="#c98a5a" ${st(1.4)}/><path d="M-6 -38 h10 l-2 -3 h-6 Z" fill="#8a6a3a" ${st(1.2)}/>
  </g>`;
}

function pin(x, y, color, icon, label) {
  const w = label ? 12 + label.length * 6.2 : 0;
  return `<g transform="translate(${x} ${y})">
    <path d="M0 0 L-6 -10 A11 11 0 1 1 6 -10 Z" fill="${color}" ${st(2)}/>
    <text x="0" y="-15" font-size="12" font-weight="900" text-anchor="middle" fill="#fff">${icon}</text>
    ${label ? `<g transform="translate(14 -26)"><rect width="${w}" height="18" rx="9" fill="#fff6df" ${st(1.6)}/><text x="${w / 2}" y="13" font-size="10.5" font-weight="800" text-anchor="middle" fill="${OL}">${label}</text></g>` : ''}
  </g>`;
}

function bar(x, y, w, v, c, label) {
  return `<g transform="translate(${x} ${y})">
    <text x="0" y="9" font-size="10" font-weight="700" fill="#6a4a3a">${label}</text>
    <rect x="52" y="0" width="${w}" height="10" rx="5" fill="#ead9b8" ${st(1.4)}/>
    <rect x="52" y="0" width="${w * v}" height="10" rx="5" fill="${c}" ${st(1.4)}/></g>`;
}

function card(x, y, w, h, inner) {
  return `<g transform="translate(${x} ${y})"><rect x="4" y="4" width="${w}" height="${h}" rx="12" fill="${OL}"/>
    <rect width="${w}" height="${h}" rx="12" fill="#fff6df" ${st(2.5)}/>${inner}</g>`;
}

function btn(x, y, w, h, fill, label, fs = 11, tc = '#fff') {
  return `<g transform="translate(${x} ${y})"><rect x="0" y="3" width="${w}" height="${h}" rx="${h / 2}" fill="${OL}"/>
    <rect width="${w}" height="${h}" rx="${h / 2}" fill="${fill}" ${st(2)}/>
    <text x="${w / 2}" y="${h / 2 + fs * 0.36}" font-size="${fs}" font-weight="900" text-anchor="middle" fill="${tc}">${label}</text></g>`;
}

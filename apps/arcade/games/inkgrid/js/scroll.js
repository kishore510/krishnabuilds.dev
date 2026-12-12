// The river scroll: five stretches of a river, from a spring in the hills at
// dawn to the sea at night, each a strip H cells tall cut into four square
// panels H x H. Neighbouring panels share their edge column (panel k's last
// column is panel k+1's first), so a strip is 4H - 3 cells wide.
//
// A letter is ink (a filled cell) and names its wash colour; '.' is bare
// paper under the sky, '~' bare paper on the water and ',' bare paper on the
// land (unfilled cells, washed lightly). Pure data, shared by the game and
// `scripts/inkgrid-bank.mjs`.

// Ink washes: the colour a filled cell takes when its panel is solved.
export const INK = {
  k: '#2b2840', // ink (outlines, ripples, shadows)
  m: '#5d6f9e', // mountain
  s: '#eef3ff', // snow, foam, white
  t: '#2f7a4f', // fir and dark leaves
  g: '#6cbf4f', // light leaves, grass tufts
  b: '#7a4a2c', // bark, wood
  o: '#8d8a95', // stone
  r: '#d8453a', // roof tiles, red
  w: '#f3dfb4', // walls
  y: '#ffc93c', // sun, lamplight
  u: '#3f7fd0', // blue paint, a boat
  f: '#ff8a3d', // fish, fox, orange
  p: '#f28bb8', // blossom
  h: '#c9c4d6', // heron, gull, grey feathers
  l: '#8f9a3a', // reeds, olive
  a: '#fff4dc', // sails, cream
  c: '#b9b2c4', // smoke
  d: '#4a3550', // dark doors, windows
};
const BLANK = {
  '.': 'sky', '~': 'water', ',': 'land',
};
// each stretch's light: sky top and bottom, water, land
export const LIGHTS = [
  { sky: ['#ffb38a', '#ffe3b5'], water: '#9fd3e6', land: '#d9e8a8' }, // dawn
  { sky: ['#8fd3ff', '#e3f6ff'], water: '#7cc7e0', land: '#bfe39a' }, // morning
  { sky: ['#6ec3ff', '#d4f0ff'], water: '#69b9d9', land: '#cfe58a' }, // noon
  { sky: ['#ff8f6b', '#ffd28f'], water: '#7aa6c9', land: '#d7c98e' }, // evening
  { sky: ['#1c2752', '#3e4f8f'], water: '#24406f', land: '#3c4a63' }, // night
];
export function WASH_BLANK(s) { const L = LIGHTS[s.light]; return { '.': L.sky[1], '~': L.water, ',': L.land }; }
export const isInk = (ch) => ch >= 'a' && ch <= 'z';

export const STRETCHES = [
  {
    id: 'spring', name: 'The Spring', light: 0, song: 'spring',
    blurb: 'Dawn in the hills, where the river begins as a trickle.',
    panels: ['The Peak', 'The Fir', 'The Sunrise', 'The Falls'],
    rows: [
      '...s.......t...y.yy.y..ooo~oo',
      '..sss.....ttt..........ooo~oo',
      '..sms.....ttt...yyyy....oo~oo',
      '.mmmmm...ttttt.yyyyyy...oo~oo',
      '.mmmmmm..ttttt.yyyyyy...oo~o.',
      'mmmmmmmm.ttttt.mmmmmm,,,oo~o,',
      'mmmmmmm,,,,b,,,,,,,,,,,,sss,,',
      '~kk~~~~~~~~~~~~~kkk~~~~~~s~~~',
    ],
  },
  {
    id: 'wood', name: 'The Wood', light: 1, song: 'wood',
    blurb: 'Morning under the trees, where the stream learns to run.',
    panels: ['The Oak', 'The Fox', 'The Toadstools', 'The Footbridge'],
    rows: [
      '..gggg...........................',
      '.gggggg.....................k.k..',
      'gggggggg..f.f....................',
      'ggtggtgg..fff.....rrr............',
      '.gggggg..sfff....rsrrr....b....b.',
      '...bb......fff...rrrrr...bbbbbbbb',
      '...bb......ffff....w.rrr..b....b.',
      ',,bbbb,,,,,fffff,,,w,,w,,bbbbbbbb',
      '~~~~~kk~~~~~~~~~~~kk~~~~~~b~~~~b~',
    ],
  },
  {
    id: 'mill', name: 'The Mill', light: 2, song: 'mill',
    blurb: 'Noon in the meadows, where the river turns the wheel.',
    panels: ['The Mill', 'The Wheel', 'The Ducks', 'The Willow'],
    rows: [
      '.cc............................ggg...',
      '..c............yy............ggggggg.',
      '.dd............yy...........ggggggggg',
      '.drrrr.....bbbbb............gg.gbg.gg',
      '.rrrrrr...bb.b.bb...hk......g.g.b.g.g',
      'rrrrrrrr..b.bbb.b..fhh....l.g.g.b.g.g',
      'wdwwwwdw..bbbkbbb...hh..h.l.g...b...g',
      'wwwwddww..b.bbb.b...hhhhh.l.....b....',
      'wwwwddww,,bb.b.bb,,~~hhh~ll,,,,bbb,,,',
      '~~~~~~~~~~~bbbbb~~~~~~~~~k~~~~~~~~~kk',
    ],
  },
  {
    id: 'town', name: 'The Town', light: 3, song: 'town',
    blurb: 'Evening in the town, where the river passes under the bridge.',
    panels: ['The Tower', 'The Bridge', 'The Lamps', 'The Barge'],
    rows: [
      '....y....................................',
      '...rrr...........y.......................',
      '..rrrrr...............y..................',
      '...www...............kkk.................',
      '...wyw................k...rr..........c..',
      '...www.....k.k.k.k.k..k..rrrr........cc..',
      '.r.www.r..ooooooooooo.k.rrrrrr........d..',
      'rrrwwwrrr.oooo...oooo.k..wyww.....rrrrrr.',
      'wywwwwwyw.ooo.....ooo.k..wwww.....uyuyuu.',
      'wwwwddwww.oo.......oo.k..wddw..uuuuuuuuuu',
      '~~~~~~~~~~o~~~~~~~~~okkk~~~~~~~~uuuuuuuu~',
    ],
  },
  {
    id: 'sea', name: 'The Sea', light: 4, song: 'sea',
    blurb: 'Night at the river mouth, where the lighthouse keeps watch.',
    panels: ['The Moon', 'The Lantern Boat', 'The Sail', 'The Lighthouse'],
    rows: [
      '....yyy................................r.....',
      '...yy...........y......yyyy...........rrr....',
      '..yy.....y.............yyyyyyyyyyyyyyyyyy....',
      '..yy.............b.....yyyy..b........kkk....',
      '..yy.............by.........ab........sss....',
      '...yy............b.........aab........rrr....',
      '....yyy..........b........aaab.......sssss...',
      '.y.............ddbdd.....aaaab.......rrrrr...',
      '......m...m..bbbbbbbb...aaaaab.......sssss...',
      '......mm.mm...bbbbbb....uuuuuuuu....ooooooo..',
      '~~~~~~~mmm~~~~~~~~~~~~~~~uuuuuu~~~~ooooooooo~',
      '~~~~~~~~m~~~~kk~~~~kk~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
  },
];
// panel p of stretch s: its rows (H strings of H chars)
export function panelRows(s, p) {
  const st = STRETCHES[s], H = st.rows.length, x0 = p * (H - 1);
  return st.rows.map((r) => r.slice(x0, x0 + H));
}

// Every tuning table for Regatta, pure data (no DOM). World units are
// logical px; the camera shows 450 of them top to bottom. Angles are
// radians in code, degrees in these tables where noted. North (up the
// screen) is -90 degrees.

export const STEP = 1 / 60;          // the rules run at a fixed 60 Hz
export const PXKN = 12;              // world px per second for one knot of boat speed
export const KN_FACTOR = 0.56;       // boat speed on a beam reach, as a share of the wind speed

// The polar: share of the best speed at each angle off the wind (degrees).
// Under NOGO the sail just flaps. The best way upwind is about 45 degrees.
export const NOGO = 30;
export const POLAR = [[30, 0], [36, 0.45], [42, 0.66], [48, 0.74], [60, 0.86], [90, 1], [110, 1], [135, 0.92], [160, 0.8], [180, 0.74]];
export const GROOVE = [41, 52];      // the green band on the ring, upwind

export const BOAT = {
  r: 14,                 // collision radius (hull is ~46 px long)
  len: 46,
  turn: 1.75,            // rad/s at full helm with good steerage
  steerMin: 0.45,        // share of `turn` you still get when stopped
  accUp: 0.55,           // how fast speed rises toward the target (per s)
  accDn: 0.9,            // ... and falls
  irons: 26,             // extra px/s^2 lost while head to wind
  turnDrag: 0.28,        // speed lost per second at full helm, as a share
};
export const MAN = {     // tacks and gybes are done for you, at this rate
  rate: 2.4,             // rad/s
  tackLoss: 0.12,        // speed share lost on top of the stall through the wind
  gybeLoss: 0.05,
  minAngle: 40,          // a tack from closer than this ends at 45 degrees
};
export const ROUND_R = 66;     // reach this close to a mark to round it
export const MARK_R = 9;       // the buoy itself (you bounce off it)
export const SHADOW = { len: 240, width: 26, spread: 0.16, cut: 0.36 }; // wind shadow behind a boat
export const BUMP = { cd: 0.7, keep: 0.72 };  // boat-on-boat: cooldown and speed kept
export const GROUND = { slow: 14, cd: 0.9 };  // running aground on land or rocks
export const GUST = { drift: 24, fall: 1 };
export const END = { afterYou: 7, afterAll: 28, maxT: 330 }; // seconds

export const POINTS = [10, 7, 5, 3];

// The fleet. Each rival has a style the AI plays out (race.js, aiThink).
//  shift: degrees a wind shift must favour the other tack before they tack
//  lay: degrees past the layline they sail before tacking for the mark
//  corridor: how far (px) off the straight line to the mark they will go
//  gusty: chases gusts it can see
export const SKIPPERS = [
  { id: 'you', name: 'You', sail: '#ffffff', hull: '#1fb5c9', tag: '#ffe066', mark: '★' },
  { id: 'marlo', name: 'Marlo', sail: '#ef3e4a', hull: '#2b3a7a', tag: '#ff8a93', mark: 'M', style: 'Tacks on every shift',
    ai: { shift: 5, lay: 2, corridor: 300, gusty: 0, eff: 0.02, err: 0.8 } },
  { id: 'grace', name: 'Gusty Grace', sail: '#8b5cf6', hull: '#f4f1ea', tag: '#c4a7ff', mark: 'G', style: 'Chases the gusts',
    ai: { shift: 13, lay: 4, corridor: 380, gusty: 1, eff: 0, err: 1 } },
  { id: 'tom', name: 'Old Tom', sail: '#22c55e', hull: '#1f6f43', tag: '#86efac', mark: 'T', style: 'Never takes a risk',
    ai: { shift: 26, lay: 9, corridor: 520, gusty: 0, eff: -0.015, err: 0.6 } },
];

// Venues: the water, the land and the marks. Wind `dir` is where it blows
// FROM, in degrees. Land and rocks are circles (they merge into blobs).
// `life` lists the sea creatures that live there (creatures.js).
export const VENUES = {
  harbour: {
    name: 'Harbour Loop', water: ['#3fd0d8', '#17a3c4'], dir: -90,
    line: [[-150, 0], [150, 0]],
    marks: [[650, -330], [-530, -520]],
    bounds: [-900, -1150, 1050, 330],
    land: [
      { x: -1180, y: -300, r: 330 }, { x: -1120, y: -800, r: 330 }, { x: -1100, y: 200, r: 300 },
      { x: 180, y: -980, r: 95, trees: 5 }, { x: 260, y: -1010, r: 70 },
      { x: 1250, y: -500, r: 300 }, { x: 1230, y: 60, r: 300 },
    ],
    town: [[-880, -620], [-850, -380], [-890, -150], [-860, 60], [1000, -300], [990, -120]],
    rocks: [],
    life: { fish: 3, gull: 4, turtle: 1 },
  },
  gull: {
    name: 'Gull Point', water: ['#30c2d6', '#138fb8'], dir: -90,
    line: [[-160, 0], [160, 0]],
    marks: [[50, -1130]],
    bounds: [-850, -1380, 900, 330],
    land: [
      { x: 1050, y: -700, r: 280, trees: 4 }, { x: 870, y: -950, r: 160 }, { x: 760, y: -1180, r: 110 },
      { x: -1150, y: -400, r: 320, trees: 5 }, { x: -1080, y: -1100, r: 300, trees: 4 },
    ],
    rocks: [{ x: 470, y: -620, r: 26 }, { x: 510, y: -655, r: 16 }, { x: -440, y: -330, r: 20 }],
    life: { gull: 7, dolphin: 3, fish: 2 },
    newThing: 'tack',
  },
  turtle: {
    name: 'Turtle Bay', water: ['#46d9cf', '#149cb6'], dir: -95,
    line: [[-160, 0], [160, 0]],
    marks: [[-150, -1120], [700, -570]],
    bounds: [-950, -1380, 1050, 330],
    land: [
      { x: -1200, y: -650, r: 340, trees: 6 }, { x: -980, y: -1300, r: 200, trees: 3 },
      { x: 1200, y: -1100, r: 260, trees: 4 }, { x: 1250, y: -200, r: 280 },
      { x: 220, y: -560, r: 70, trees: 2 },
    ],
    rocks: [{ x: -520, y: -150, r: 18 }],
    life: { turtle: 5, fish: 4, gull: 3 },
    newThing: 'gust',
  },
  lighthouse: {
    name: 'Lighthouse Cup', water: ['#2fbbd4', '#0f86ad'], dir: -90,
    line: [[-170, 0], [170, 0]],
    marks: [[0, -1300], [820, -860]],
    bounds: [-1000, -1560, 1100, 330],
    land: [
      { x: 40, y: -620, r: 150, trees: 4, lighthouse: true }, { x: -90, y: -660, r: 110 }, { x: 140, y: -700, r: 90 },
      { x: -1250, y: -700, r: 330 }, { x: 1350, y: -300, r: 330 },
    ],
    rocks: [{ x: 300, y: -520, r: 20 }, { x: -320, y: -800, r: 22 }],
    life: { dolphin: 4, fish: 3, gull: 4 },
    newThing: 'shift',
  },
  whale: {
    name: 'Whale Sound', water: ['#2aaecf', '#0c7aa3'], dir: -90,
    line: [[-170, 0], [170, 0]],
    marks: [[0, -1180], [0, -240], [0, -1180]],
    bounds: [-640, -1450, 640, 330],
    land: [
      { x: -950, y: -1300, r: 380, trees: 5 }, { x: -930, y: -650, r: 360, trees: 4 }, { x: -960, y: 0, r: 380 },
      { x: 950, y: -1250, r: 370, trees: 4 }, { x: 930, y: -600, r: 350 }, { x: 960, y: 50, r: 380, trees: 3 },
    ],
    rocks: [{ x: -300, y: -760, r: 24 }, { x: 330, y: -450, r: 20 }, { x: 260, y: -980, r: 18 }],
    life: { whale: 2, dolphin: 3, fish: 2, gull: 2 },
    newThing: 'shadow',
  },
  storm: {
    name: 'Storm Reach', water: ['#2a9fbf', '#0a5f86'], dir: -85,
    line: [[-170, 0], [170, 0]],
    marks: [[220, -1190], [950, -480], [-650, -700]],
    bounds: [-1050, -1450, 1200, 330],
    land: [
      { x: -1350, y: -1000, r: 340 }, { x: 1450, y: -1000, r: 330 }, { x: 1350, y: 150, r: 260 },
    ],
    rocks: [{ x: 560, y: -880, r: 30 }, { x: 600, y: -840, r: 18 }, { x: -250, y: -380, r: 26 }, { x: -320, y: -1060, r: 32 }, { x: 330, y: -300, r: 18 }],
    life: { shark: 3, dolphin: 3, fish: 2, gull: 2 },
    newThing: 'storm',
  },
};
export const VENUE_ORDER = ['harbour', 'gull', 'turtle', 'lighthouse', 'whale', 'storm'];

// Wind presets. kn: base speed. shift: degrees either way; per: seconds a
// full swing takes. gusts: how many patches; gk: [lull, gust] strength.
export const WINDS = {
  light: { kn: 10, shift: 0, per: 60, gusts: 0, gk: [-0.3, 0.3] },
  breeze: { kn: 12, shift: 5, per: 50, gusts: 0, gk: [-0.3, 0.3] },
  gusty: { kn: 12, shift: 4, per: 48, gusts: 7, gk: [-0.36, 0.38] },
  shifty: { kn: 13, shift: 13, per: 36, gusts: 4, gk: [-0.32, 0.34] },
  fresh: { kn: 14, shift: 9, per: 42, gusts: 6, gk: [-0.34, 0.36] },
  storm: { kn: 17, shift: 14, per: 30, gusts: 10, gk: [-0.42, 0.46] },
};

// Seasons: the way the game goes on. Each is a short series of races; the
// rivals sail better in later seasons. skill.eff: their share of top speed;
// err: degrees of wobble in their steering; react: seconds before they act.
export const SEASONS = [
  { id: 'summer', name: 'Summer Series', blurb: 'Light winds in sheltered water. Learn the ropes.',
    skill: { eff: 0.89, err: 8, react: 0.6, tackLoss: 1.25 },
    races: [['harbour', 'light'], ['gull', 'breeze'], ['turtle', 'gusty'], ['lighthouse', 'shifty']] },
  { id: 'autumn', name: 'Autumn Gales', blurb: 'More wind, more shifts, sharper rivals.',
    skill: { eff: 0.93, err: 6, react: 0.45, tackLoss: 1.15 },
    races: [['gull', 'fresh'], ['turtle', 'shifty'], ['lighthouse', 'fresh'], ['whale', 'fresh'], ['storm', 'storm']] },
  { id: 'winter', name: 'Winter Storm Cup', blurb: 'Big gusts and the best skippers on the coast.',
    skill: { eff: 0.96, err: 4, react: 0.35, tackLoss: 1.05 },
    races: [['turtle', 'storm'], ['lighthouse', 'shifty'], ['whale', 'storm'], ['storm', 'storm'], ['harbour', 'fresh']] },
];
export const DAILY_SKILL = SEASONS[1].skill;
export const PODIUM = 3; // a place in the top three opens the next season

// Sail designs, won along the way (cosmetic).
export const SAILS = [
  { id: 'classic', name: 'Classic', base: '#ffffff', stripe: null, how: 'Yours from the start' },
  { id: 'sunrise', name: 'Sunrise', base: '#fff4dc', stripe: '#ff7a1a', how: 'Win a race' },
  { id: 'lagoon', name: 'Lagoon', base: '#bdf5ff', stripe: '#1fb5c9', how: 'Finish the Summer Series on the podium' },
  { id: 'ember', name: 'Ember', base: '#ffd2a1', stripe: '#e8432f', how: 'Finish Autumn Gales on the podium' },
  { id: 'night', name: 'Night Sky', base: '#2b3a7a', stripe: '#ffe066', how: 'Finish the Winter Storm Cup on the podium' },
  { id: 'champion', name: 'Champion', base: '#ffe066', stripe: '#ff7a1a', how: 'Win any season' },
  { id: 'tide', name: 'Tide Chart', base: '#e6fff2', stripe: '#22c55e', how: 'Sail the daily race three days in a row' },
];

// One-line lessons, shown in play the first time each thing matters.
export const HINTS = {
  steer: 'Drag on the left to steer. Keep the white tick in the green',
  ring: 'Red = straight into the wind: your sail just flaps there',
  tack: 'The mark is upwind. Zig-zag to it: tap TACK to swing across the wind',
  irons: "You're head to wind! Steer off, or tap TACK",
  gust: 'Dark ripples are gusts: more wind, more speed',
  lull: 'Glassy water is a lull: little wind there',
  shadow: "You're in a rival's wind shadow. Sail out of it!",
  shiftL: 'The wind is swinging. Watch the arrow up top',
  mark: 'Round the orange mark, then follow the arrow to the next',
  finish: 'Last leg! Cross the finish line between the buoy and the boat',
  storm: 'Strong gusts today. Stay off the rocks!',
};
// What each venue teaches on its briefing card.
export const NEW_THINGS = {
  tack: 'You can\'t sail straight into the wind. Sail about 45 degrees off it and tap TACK to zig-zag.',
  gust: 'Gusts are dark ripples on the water and give you speed. Glassy patches are lulls: steer round them.',
  shift: 'The wind swings left and right. When it swings against you, tack: the other way is now quicker.',
  shadow: 'Boats steal wind from whoever is behind them, downwind. Get clear air, or sit upwind of a rival.',
  storm: 'Strong wind, big gusts and rocks. Hold your nerve.',
};

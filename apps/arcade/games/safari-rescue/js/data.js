// Every tuning table and the palette. Pure: no DOM.

export const TILE = 32;          // world units per tile
export const MAP_W = 64;         // tiles
export const MAP_H = 40;

// terrain codes
export const T = { GRASS: 0, DRY: 1, TALL: 2, WATER: 3 };
// standing scenery codes
export const SC = { NONE: 0, TREE: 1, BUSH: 2, ROCK: 3 };
// what clearing each kind of scenery costs (the Clear land tool)
export const CLEAR_COST = { [SC.BUSH]: 10, [SC.TREE]: 40, [SC.ROCK]: 60 };
export const AREA_MAX = 12; // the biggest side of a dragged area
// built things. Every fence code is a wall; objects (troughs and the rest)
// cover their whole footprint with their code.
export const B = {
  NONE: 0, PATH: 1, FENCE: 2, TROUGH: 3, BRIDGE: 4, STRONG: 5, TALL: 6,
  POOL: 7, WALLOW: 8, HAY: 9, BROWSE: 10, TREE: 11, SHELTER: 12, ROCKS: 13,
  BENCH: 14, SIGN: 15, DECK: 16, KIOSK: 17, TOILETS: 18, LODGE: 19, VET: 20, RANGER: 21,
};
// what visitors and staff can walk on
export const isTrailCode = (b) => b === B.PATH || b === B.BRIDGE || b === B.DECK;
export const FENCES = [B.FENCE, B.STRONG, B.TALL];
export const isFenceCode = (b) => b === B.FENCE || b === B.STRONG || b === B.TALL;
// fence strength, for what each species needs
export const FENCE_KIND = { [B.FENCE]: 'standard', [B.STRONG]: 'strong', [B.TALL]: 'tall' };

// What the Build tray offers. w/h are the footprint in tiles; `line` tools
// paint a straight row when you drag; `obj` tools are objects with an id.
// `group` is the tray's page.
export const TOOLS = {
  path:    { id: 'path',    code: B.PATH,    name: 'Trail',         cost: 10,  w: 1, h: 1, line: true,  group: 'lay',   blurb: 'Trails for visitors and staff.' },
  fence:   { id: 'fence',   code: B.FENCE,   name: 'Fence',         cost: 15,  w: 1, h: 1, line: true,  group: 'lay',   blurb: 'Close a ring of fence to make a habitat. Holds zebras and warthogs.' },
  strong:  { id: 'strong',  code: B.STRONG,  name: 'Strong fence',  cost: 30,  w: 1, h: 1, line: true,  group: 'lay',   blurb: 'Stone-footed posts and three rails. Elephants and rhinos need it.' },
  tall:    { id: 'tall',    code: B.TALL,    name: 'Tall fence',    cost: 25,  w: 1, h: 1, line: true,  group: 'lay',   blurb: 'High posts and rails. Giraffes need it.' },
  // clears bushes, trees and boulders over a dragged area, at CLEAR_COST each
  clear:   { id: 'clear',   code: 0,         name: 'Clear land',    cost: 0,   w: 1, h: 1, area: true, clear: true, group: 'lay', blurb: 'Drag over bushes, trees and boulders to clear them, to make room for fences, trails and buildings.' },
  trough:  { id: 'trough',  code: B.TROUGH,  name: 'Water trough',  cost: 250, w: 2, h: 1, obj: true,   group: 'water', blurb: 'Fresh water inside a habitat.' },
  pool:    { id: 'pool',    code: B.POOL,    name: 'Pool',          cost: 600, w: 3, h: 2, obj: true,   group: 'water', blurb: 'A deep pool. Elephants spray in it; anyone can drink at its edge.' },
  wallow:  { id: 'wallow',  code: B.WALLOW,  name: 'Mud wallow',    cost: 350, w: 2, h: 2, obj: true,   group: 'water', blurb: 'Cool mud. Warthogs and rhinos wallow to beat the heat.' },
  hay:     { id: 'hay',     code: B.HAY,     name: 'Hay feeder',    cost: 300, w: 1, h: 1, obj: true,   group: 'water', blurb: 'Hay and pellets for grazers. Refill it when it runs low.', fill: true },
  browse:  { id: 'browse',  code: B.BROWSE,  name: 'Browse feeder', cost: 400, w: 1, h: 1, obj: true,   group: 'water', blurb: 'Leafy branches on a tall pole, for giraffes and elephants.', fill: true },
  tree:    { id: 'tree',    code: B.TREE,    name: 'Shade tree',    cost: 120, w: 1, h: 1, obj: true,   group: 'shade', blurb: 'A young acacia. It grows over two days into shade and browse.' },
  shelter: { id: 'shelter', code: B.SHELTER, name: 'Shelter',       cost: 700, w: 2, h: 2, obj: true,   group: 'shade', blurb: 'A thatched shade roof. Animals rest under it, sick ones most of all.' },
  rocks:   { id: 'rocks',   code: B.ROCKS,   name: 'Rocks',         cost: 80,  w: 1, h: 1, obj: true,   group: 'shade', blurb: 'A rubbing post. Rhinos rub their horns on it.' },
  // for visitors: each must touch a trail; a deck must also touch a fence
  bench:   { id: 'bench',   code: B.BENCH,   name: 'Bench',         cost: 60,  w: 1, h: 1, obj: true,   group: 'visit', trail: true, blurb: 'A seat by the trail. Tired visitors rest here, best in shade.' },
  sign:    { id: 'sign',    code: B.SIGN,    name: 'Sign',          cost: 40,  w: 1, h: 1, obj: true,   group: 'visit', trail: true, blurb: 'A painted board about the animals. Visitors who read it enjoy their sightings more.' },
  deck:    { id: 'deck',    code: B.DECK,    name: 'Viewing deck',  cost: 500, w: 2, h: 1, obj: true,   group: 'visit', trail: true, fence: true, blurb: 'A raised deck by a fence. Visitors on it see further and love what they see.' },
  kiosk:   { id: 'kiosk',   code: B.KIOSK,   name: 'Kiosk',         cost: 900, w: 2, h: 1, obj: true,   group: 'visit', trail: true, blurb: 'Snacks and cold drinks. You set the prices.' },
  toilets: { id: 'toilets', code: B.TOILETS, name: 'Toilets',       cost: 700, w: 2, h: 1, obj: true,   group: 'visit', trail: true, blurb: 'Visitors stay longer and happier with a loo nearby.' },
  // for rescues (phase 4): both touch a trail, so the jeep can reach them
  vet:     { id: 'vet',     code: B.VET,     name: 'Vet hut',       cost: 1500, w: 3, h: 2, obj: true,  group: 'rescue', trail: true, blurb: 'A clinic with a recovery yard. Needed before you can take a rescue call: rescued animals recover here.' },
  ranger:  { id: 'ranger',  code: B.RANGER,  name: 'Ranger post',   cost: 1200, w: 2, h: 2, obj: true,  group: 'rescue', trail: true, blurb: 'A lookout and radio. Lets you take rescue calls from further out.' },
  // the lodge starts built (the gate and ticket office) and cannot be moved
  lodge:   { id: 'lodge',   code: B.LODGE,   name: 'Lodge',         cost: 0,   w: 3, h: 2, obj: true,   fixed: true, blurb: 'The gate and ticket office. Set the ticket price here.' },
};
export const TOOL_GROUPS = [
  { id: 'lay', name: 'Trails & fences', tools: ['path', 'fence', 'strong', 'tall', 'clear'] },
  { id: 'water', name: 'Water & food', tools: ['trough', 'pool', 'wallow', 'hay', 'browse'] },
  { id: 'shade', name: 'Shade & play', tools: ['tree', 'shelter', 'rocks'] },
  { id: 'visit', name: 'Visitors', tools: ['bench', 'sign', 'deck', 'kiosk', 'toilets'] },
  { id: 'rescue', name: 'Rescue', tools: ['vet', 'ranger'] },
];
export const REMOVE_REFUND = 0.5; // share of the cost back when you remove something (undo gives it all back)
export const FEEDER = { refillCost: { hay: 40, browse: 60 }, portion: 0.05 }; // a full feeder holds 1; one animal eats `portion` a game day... per meal (see animals.js)

export const START_MONEY = 8000;
export const SANDBOX_MONEY = 20000;

// ---------- visitors, staff and money (phase 3) ----------
// Hours are times of day as fractions (0.3 is 7:12am).
export const HOURS = { open: 0.3, lastIn: 0.64, closing: 0.72, close: 0.8 };
export const VISITORS = {
  base: 40,               // a day, at three stars, before the animals and the season
  stars: [0.5, 1.6],      // arrivals factor at 1 and 5 stars
  season: { dry: 1, wet: 0.7 },
  perTrail: 1.3,          // most visitors in the park at once per trail tile
  max: 160,
  walk: 24, kidWalk: 27,  // world units a second
  money: [20, 80],
  view: 5.5,              // tiles: how far they can pick out an animal
  fair: [12, 3],          // a fair ticket: fair[0] + fair[1] x stars
  grumble: 25,            // above this ticket price they grumble anyway
  rates: { hunger: 0.012, thirst: 0.016, bladder: 0.011, energy: 0.008 }, // per sim second
  want: 0.6,              // a need above this sends them looking
  variety: { first: 1.3, repeat: 0.45 }, // a first sighting of a species lifts the day this much more; each repeat of it less
};
export const APPEAL = { medium: 1, high: 1.5, 'very high': 2 };
export const SHOP = {
  snack: { name: 'Snack', price: 4, min: 1, max: 12, cost: 0.4 },  // cost: share of the default price it costs you
  drink: { name: 'Drink', price: 3, min: 1, max: 10, cost: 0.4 },
};
export const TICKET = { price: 18, min: 5, max: 40 };
// wages a day; `job` says what they do
export const STAFF = {
  keeper: { id: 'keeper', name: 'Keeper', plural: 'Keepers', wage: 80, job: 'Fills the feeders and keeps the animals company.' },
  vet:    { id: 'vet',    name: 'Vet',    plural: 'Vets',    wage: 140, job: 'Treats animals that are unwell.' },
  ranger: { id: 'ranger', name: 'Ranger', plural: 'Rangers', wage: 100, job: 'Patrols the trails and mends worn fences.' },
  guide:  { id: 'guide',  name: 'Guide',  plural: 'Guides',  wage: 90, job: 'Walks the trails with visitors: better sightings, better reviews.' },
};
export const STAFF_ORDER = ['keeper', 'vet', 'ranger', 'guide'];
export const STAFF_NAMES = ['Asha', 'Baraka', 'Chiku', 'Daudi', 'Eshe', 'Faraji', 'Gathoni', 'Hamisi', 'Imara', 'Jelani', 'Kamaria', 'Lemayian', 'Makena', 'Njeri', 'Otieno', 'Pendo', 'Rehema', 'Saitoti', 'Wanjiru', 'Zawadi'];
export const MAX_STAFF = 12;
export const ECON = {
  upkeep: 0.02,          // of what is built, a day
  care: { zebra: 10, warthog: 5, giraffe: 20, rhino: 25, elephant: 40 }, // food and care a day per animal (calves half), in the park or the vet hut
  // reputation drifts each evening towards (welfare - 0.6) x slope, less `sick` for each unwell animal, within lo..hi
  rep: { lo: -0.8, hi: 0.3, slope: 1.2, sick: 0.08 },
  loan: { size: 5000, rate: 0.08, max: 2 }, // interest a season, charged daily
  // a transfer from another sanctuary: company for a lonely group (new animals come from rescues)
  transfer: { zebra: 1200, warthog: 600, giraffe: 3000, rhino: 4000, elephant: 5000 },
  repair: 4,             // a fence tile, by hand
  reviews: 100,          // the star rating averages the last this many
};
// fence wear a day: every fence of a lived-in habitat, more with heavy or stressed animals
export const WEAR = { base: 0.02, heavy: 0.11, stress: 0.06, worn: 0.75, fix: 0.4 };

// ---------- rescues (phase 4) ----------
// A call comes in during open hours; you pay to go (fuel and supplies) and
// play the mission. Rescued animals recover in the vet hut, then go to a
// habitat or back to the wild. Days are game days.
export const RESCUE = {
  first: 0.38,            // the first call: day 1 at about 9am (a time of day)
  gap: [1.2, 2.6],        // days between calls
  hours: [0.32, 0.66],    // calls come in between these times of day
  expires: 0.5,           // days a call waits before another team takes it (story calls wait)
  cost: { near: [150, 250], far: [300, 400] },
  donation: [150, 900],   // after a rescue, by the star rating
  fame: { rescue: 0.08, release: 0.15, max: 0.5, decay: 0.92, admit: -0.05 }, // star-rating lift, decays a little each evening
  storyGap: 1.2,          // days between one story rescue coming home and the next story call
  heal: { fire: 2, track: 3, mud: 3, sick: 2 }, // days in the vet hut (half speed with no vet on staff)
  admit: 0.05,            // an animal this unwell in the park is taken to the vet hut
  release: { orphan: false, rhino: false }, // orphan calves and rhinos stay (too young; too precious)
  ward: 6,                // the vet hut's yard holds this many
};
// The three missions. `limit` is seconds; every other number lives in mission.js.
export const MISSIONS = {
  fire:  { id: 'fire',  name: 'Grass fire', verb: 'Herd them to safety', limit: 70, species: ['zebra', 'warthog'], hint: 'Animals flee from the jeep. Drive behind them, not at them, and push them through the gap to safe ground.', act: 'HORN' },
  mud:   { id: 'mud',   name: 'Stuck in the mud', verb: 'Winch the calf out', limit: 75, species: ['elephant', 'rhino'], hint: 'Park on the ring, then hold WINCH. Keep the line in the green, and ease off when the calf thrashes.', act: 'WINCH' },
  track: { id: 'track', name: 'Injured animal', verb: 'Track it and dart it', limit: 120, species: ['zebra', 'giraffe', 'warthog', 'rhino'], hint: 'Follow the prints and broken grass before they fade. Dart it from the green ring: not too close.', act: 'DART' },
};
export const PLACES = ['Red Ridge', 'Thorn Gully', 'Kito Pan', 'Sand River', 'Baobab Flats', 'Lion Rock', 'Dry Wash', 'Twin Kopjes', 'Long Vlei', 'Euphorbia Hill', 'Mbuni Plain', 'Hornbill Drift'];
// the first three calls tell the start of the story (chapter 1, more in phase 5)
export const STORY_CALLS = [
  { type: 'fire', species: 'warthog', place: 'Red Ridge', far: false, text: 'A grass fire is sweeping Red Ridge, and a sounder of warthogs is caught in front of it.' },
  { type: 'track', species: 'zebra', place: 'Thorn Gully', far: false, text: 'A herder saw a limping zebra mare near Thorn Gully. She has gone into the thorn scrub alone.' },
  { type: 'mud', species: 'elephant', place: 'Kito Pan', far: false, name: 'Tembo', text: 'The pan at Kito is drying fast, and an elephant calf is stuck in the mud with no herd in sight.' },
];

// ---------- land, seasons and the story (phase 5) ----------
// The park is three plots. A new park owns Kopje Springs (west of the
// river); the land across it is for sale. `sign` is where its For sale
// board stands (a tile beside the trail). The woods have their own look
// (fever trees and figs on lush grass) and are where giraffes thrive; the
// hill has granite boulders on red earth.
export const PLOTS = {
  home:  { id: 'home',  name: 'Kopje Springs',   cost: 0,    look: 'plains', blurb: 'The sanctuary Old Joseph built: grassland, the waterhole and the lodge.' },
  woods: { id: 'woods', name: 'Riverbank Woods', cost: 6000, look: 'woods',  sign: { x: 49, y: 23 }, blurb: 'Fever trees and wild figs along the far bank: tall browse, deep shade and green grass. Giraffes would thrive here.' },
  hill:  { id: 'hill',  name: 'Kopje Hill',      cost: 4000, look: 'kopje',  sign: { x: 50, y: 32 }, blurb: 'Granite boulders on red earth south of the trail: rubbing rocks for rhinos and a view visitors love.' },
};
export const PLOT_ORDER = ['home', 'woods', 'hill'];
export const PLOT_SPLIT = 26; // east of the river, rows above this are the woods, the rest the hill

// The seasons' events. Days are days of the season (1-12).
export const SEASONS = {
  drought: { from: 4, to: 11, peak: [1, 0.8] }, // the waterhole shrinks over these days; peak: the first dry season, later ones
  migration: { from: 4, to: 8, zebras: 12, elephants: 3, speed: 0.55, boost: 1.4 }, // wet season: a herd passes on open ground
  rains: { dance: 6 },                           // seconds the animals frolic in the first rain
};
// the daily call: one a real day, its kind fixed by the weekday (Sunday first)
export const DAILY = { types: ['track', 'fire', 'mud', 'track', 'fire', 'mud', 'track'], bonus: 300, after: 0.33 };

export const SPEEDS = [0, 1, 2, 3];
export const DAY_SECONDS = 150; // sim seconds per in-game day
export const SEASON_DAYS = 12;  // a dry season, then a wet one, 12 days each
export const START_TOD = 0.3;   // a new park opens at about 7am

// ---------- species ----------
// Needs are 0..1 meters (1 = met). Rates are per game day. `food` lists what
// it eats: graze (grass tiles), browse (trees, browse feeder), feeder (hay),
// dig (roots, anywhere grassy). `cool` is how it beats the heat. `fence` is
// the weakest fence that holds it. Speeds are world units a second.
export const SPECIES = {
  zebra: {
    id: 'zebra', name: 'Plains zebra', plural: 'zebras', young: 'foal', male: 'stallion', female: 'mare', group: 'herd',
    walk: 21, run: 92, calfRun: 84, stride: 26, runStride: 62,
    hunger: 0.5, thirst: 0.75, heat: 1.3, eat: 1 / 18, drink: 1 / 5,
    food: ['graze', 'feeder'], cool: ['shade'], space: 10, company: [4, 99], fence: 'standard',
    arrive: [3, 1], ageAdult: [3, 12], ageCalf: 0.4, appeal: 'medium',
    names: ['Doti', 'Milia', 'Kito', 'Zuri', 'Baraka', 'Nuru', 'Imani', 'Jabari', 'Shani', 'Tumaini', 'Rafiki', 'Penda'],
    box: { w: 46, h: 44 }, social: 'groom',
  },
  elephant: {
    id: 'elephant', name: 'African bush elephant', plural: 'elephants', young: 'calf', male: 'bull', female: 'cow', group: 'family',
    walk: 18, run: 52, calfRun: 50, stride: 34, runStride: 46,
    hunger: 0.6, thirst: 0.9, heat: 2.4, eat: 1 / 22, drink: 1 / 6,
    food: ['graze', 'browse', 'feeder'], cool: ['shade', 'pool'], space: 30, company: [3, 99], fence: 'strong',
    arrive: [2, 1], ageAdult: [12, 35], ageCalf: 0.8, appeal: 'very high',
    names: ['Tembo', 'Malaika', 'Kibo', 'Neema', 'Amara', 'Juma', 'Zawadi', 'Asali', 'Mosi', 'Nala'],
    box: { w: 70, h: 66 }, social: 'dust',
  },
  giraffe: {
    id: 'giraffe', name: 'Masai giraffe', plural: 'giraffes', young: 'calf', male: 'bull', female: 'cow', group: 'tower',
    walk: 20, run: 78, calfRun: 72, stride: 40, runStride: 78,
    hunger: 0.5, thirst: 0.45, heat: 1.2, eat: 1 / 20, drink: 1 / 9,
    food: ['browse'], cool: ['shade'], space: 20, company: [3, 99], fence: 'tall',
    arrive: [2, 1], ageAdult: [6, 20], ageCalf: 0.6, appeal: 'high',
    names: ['Twiga', 'Kesi', 'Lulu', 'Saba', 'Hodari', 'Mrefu', 'Pili', 'Wema', 'Kito', 'Baraka'],
    box: { w: 52, h: 100 }, social: 'neck',
  },
  warthog: {
    id: 'warthog', name: 'Common warthog', plural: 'warthogs', young: 'piglet', male: 'boar', female: 'sow', group: 'sounder',
    walk: 16, run: 74, calfRun: 66, stride: 16, runStride: 34,
    hunger: 0.45, thirst: 0.35, heat: 1.6, eat: 1 / 16, drink: 1 / 5,
    food: ['graze', 'dig', 'feeder'], cool: ['wallow', 'shade'], space: 6, company: [2, 99], fence: 'standard',
    arrive: [2, 2], ageAdult: [2, 8], ageCalf: 0.3, appeal: 'medium',
    names: ['Pumzi', 'Gogo', 'Kiboko', 'Tumbo', 'Bwana', 'Dada', 'Mbili', 'Chacha', 'Pipi', 'Moshi'],
    box: { w: 34, h: 26 }, social: 'kneel',
  },
  rhino: {
    id: 'rhino', name: 'Southern white rhino', plural: 'rhinos', young: 'calf', male: 'bull', female: 'cow', group: 'crash',
    walk: 15, run: 64, calfRun: 58, stride: 26, runStride: 46,
    hunger: 0.5, thirst: 0.6, heat: 2.0, eat: 1 / 20, drink: 1 / 6,
    food: ['graze', 'feeder'], cool: ['wallow', 'shade'], space: 24, company: [1, 3], fence: 'strong',
    arrive: [1, 1], ageAdult: [8, 30], ageCalf: 0.7, appeal: 'very high',
    names: ['Faru', 'Imara', 'Jengo', 'Kifaru', 'Shaba', 'Bahati', 'Mawe', 'Tisa', 'Upendo', 'Duma'],
    box: { w: 64, h: 44 }, social: 'rub',
  },
};
export const SPECIES_ORDER = ['zebra', 'elephant', 'giraffe', 'warthog', 'rhino'];
export const MAX_ANIMALS = 40;

// How the needs move. Per game day unless noted.
export const NEEDS = {
  thirsty: 0.45, hungry: 0.55, hot: 0.55, // below these an animal goes to sort it out
  coolGain: 0.06,         // shade regained a second while resting cool
  nightCool: 0.025,       // a second, when the sun is down
  settle: 0.6,            // how fast space and company drift to their target, per day
  healthLoss: 0.7,        // per day at the worst (a need at 0)
  healthGain: 0.35,       // per day while the weakest two average over `well`
  well: 0.6, low: 0.3,    // health falls when a need is under `low`
  sick: 0.4, veryIll: 0.15, floor: 0.02,
  grassYield: { dry: 0.035, wet: 0.08 }, // food a grass tile gives a day
  browseYield: 0.9,       // food a grown tree gives a day
  feederMeal: 0.012,      // feeder fill used a second of eating
  pinAfter: 8,            // sim seconds a problem must last before its pin shows
  vetCure: 0.3,           // health a vet's visit gives back
  keeperCompany: 0.25,    // company a keeper's visit lifts towards
};

// The style guide's palette (see docs/safari-rescue/design.md).
export const PAL = {
  ink: '#2a0f2c',
  cream: '#fff6df',
  grass: '#e8b955', grassDark: '#d9a548', grassDot: '#c98f36',
  dry: '#e9c88a', dryDot: '#d2a866',
  tall: '#d6a63f', tallBlade: '#a8892a', tallTip: '#f3d27a',
  water: '#3fa7c9', waterLight: '#7fd3e6', waterDeep: '#2b86ab', mud: '#a8743f', mudWet: '#8a5a32', mudLight: '#c08a52',
  path: '#efd9a4', pathEdge: '#d8bb7c',
  wood: '#a8743f', woodDark: '#7a4f28', woodLight: '#c9935a',
  leaf: '#4f7a2a', leafMid: '#6f9a36', leafLight: '#8fbf4a',
  rock: '#a99a8c', rockDark: '#857565', rockLight: '#c9bcae',
  thatch: '#d9a94a', thatchDark: '#a8782a', thatchLight: '#f0c86a',
  shadow: 'rgba(42,15,44,0.22)',
  stripe: '#231425', coat: '#fbf7ee', foalStripe: '#6e4a33', foalCoat: '#f5ead6',
  ok: '#7fc24a', bad: '#e0533d', water2: '#3fa7c9', gold: '#f6cf6a', pink: '#e85fa0', brown: '#c98a5a', purple: '#7a4fc2',
};

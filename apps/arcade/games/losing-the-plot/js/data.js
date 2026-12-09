// Every table: the plot's layout, the calendar and climate, the crops and
// weeds, and what jobs cost. Pure: no DOM.

// ---------- the plot: one grid of 0.5 m cells that both views draw ----------
// rows 0-19 are plot 14; rows 20-27 the half plot next door (phase 5),
// grass until it is taken on
export const GRID = { W: 50, H: 28, M: 0.5 };
export const MAIN_H = 20;
// ten beds of 6 x 7 cells, five above the path and five below
const BED_XS = [10, 17, 24, 31, 38];
export const BEDS = [
  ...BED_XS.map((x, i) => ({ id: i + 1, x0: x, y0: 1, x1: x + 5, y1: 7 })),
  ...BED_XS.map((x, i) => ({ id: i + 6, x0: x, y0: 12, x1: x + 5, y1: 18 })),
];
// the things at the gate end and the far end, as rectangles of cells
export const FEATURES = [
  { kind: 'shed', x0: 1, y0: 1, x1: 5, y1: 5 },
  { kind: 'butt', x0: 6, y0: 4, x1: 6, y1: 5 },
  { kind: 'compost', x0: 1, y0: 13, x1: 6, y1: 17 },
  { kind: 'perennial', x0: 45, y0: 1, x1: 49, y1: 7 },
  { kind: 'perennial', x0: 45, y0: 12, x1: 49, y1: 18 },
];
export const PATH = { y0: 9, y1: 10 };
// the half plot next door (plot 14a): three beds the old holder gave up.
// Gwen offers it from year two; it adds rent and beds to the walk-round.
export const HALF = { y0: 20, y1: 27, beds: [17, 24, 31].map((x, i) => ({ id: 11 + i, x0: x, y0: 21, x1: x + 5, y1: 27 })), rent: 15, offer: 2 };
export const ALL_BEDS = [...BEDS, ...HALF.beds];

// ---------- the calendar ----------
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// the first week of each month (week 1 starts on 1 January)
export const MONTH_START = [1, 5, 9, 14, 18, 23, 27, 31, 36, 40, 44, 49, 53];
export const START_WEEK = 8;

// ---------- climate: a lowland English site ----------
export const CLIMATE = {
  temp: [4.5, 5, 7, 9, 12, 15, 17, 16.5, 14, 10.5, 7, 5],   // mean air °C per month
  wet: [3.5, 3, 3, 2.5, 2.5, 2, 2, 2.5, 2.5, 3.5, 3.5, 3.5],  // wet days per week
  frost: [2.5, 2.5, 1.5, 0.7, 0.15, 0, 0, 0, 0, 0.2, 1, 2], // frost nights per week
  noise: 2.5,                                               // weekly swing, °C
};
export const LAST_FROST = 19, FIRST_FROST = 43;

// ---------- soil ----------
export const SOIL = {
  rainWet: 0.012,       // moisture per mm of rain
  dryBase: 0.008,       // moisture lost a day, plus dryPerDeg per °C
  dryPerDeg: 0.0018,
  turfDry: 1.2,         // matted turf loses more
  soilLag: 0.3,         // soil moves this share towards the air each day
  wetLag: 0.7,          // and slower when wet
  looseWeeks: 3,        // forked soil stays loose this long (rain settles it)
  field: 0.78,          // above this, water drains away (faster in good crumb)
};

// ---------- crops ----------
// Stages run on growing degree days (GDD) above `base`. Below ground (sown,
// sprouting) the seed counts the soil's warmth, and only once the soil is at
// `minSoil` or warmer. Heights in cm. Positions and spacing in cells (0.5 m):
// `gap` is how close seed is sown, `spacing` what each plant wants once
// thinned. `wide` crops also want the next row clear ("every other row").
// `tender` crops die in a frost once up; `nip` is the frost (°C) that
// blackens a hardy crop's soft tops. `hungry` is fertility used a week.
// `bolt` lists what makes it run to seed early: heat, drought, cold (a
// cold spell while young), or nothing.
const st = (rows) => rows.map(([id, at, name, h]) => ({ id, at, name, h }));
export const CROPS = {
  bean: {
    name: 'Broad bean', variety: 'Longpod', family: 'Legumes', base: 3, minSoil: 5,
    sow: [[7, 16], [42, 47]], gap: 0.4, spacing: 0.4, depth: 5, packet: 24, price: 2.2, direct: true, tray: [[5, 14], [40, 46]],
    stages: st([['sown', 0, 'Sown', 0], ['sprout', 25, 'Sprouting', 0], ['seedling', 70, 'Seedling', 5], ['young', 150, 'Young plant', 12], ['growing', 280, 'Growing', 45], ['flowering', 420, 'In flower', 80], ['pods', 560, 'Pods setting', 95], ['ready', 700, 'Pods ready', 100], ['over', 880, 'Going over', 95]]),
    nip: -4, frostFrom: 'growing', hungry: 0, thirst: 1, bolt: [],
    up: '2 – 3 weeks', crop: 'Jun – Jul (autumn: May)', col: '#7d9b6a',
    sowNote: 'Sow 5 cm deep, 20 cm apart.', rootNote: 'Nodules on the roots fix nitrogen.',
  },
  pea: {
    name: 'Pea', variety: 'Greenshaft', family: 'Legumes', base: 5, minSoil: 7,
    sow: [[12, 24]], gap: 0.1, spacing: 0.1, depth: 4, packet: 150, price: 2.5, direct: true, tray: [[10, 20]], support: 'sticks',
    stages: st([['sown', 0, 'Sown', 0], ['sprout', 15, 'Sprouting', 0], ['seedling', 50, 'Seedling', 4], ['young', 120, 'Young plant', 15], ['growing', 250, 'Climbing', 50], ['flowering', 400, 'In flower', 75], ['pods', 490, 'Pods setting', 85], ['ready', 580, 'Pods ready', 90], ['over', 760, 'Going over', 85]]),
    nip: -4, frostFrom: 'young', hungry: 0, thirst: 1.2, bolt: [],
    up: '1 – 2 weeks', crop: 'Jun – Aug', col: '#86b05a',
    sowNote: 'Sow 4 cm deep, 5 cm apart. Twiggy pea sticks go in as they come up.', rootNote: 'Nodules on the roots fix nitrogen.',
  },
  runner: {
    name: 'Runner bean', variety: 'Scarlet', family: 'Legumes', base: 10, minSoil: 12,
    sow: [[21, 25]], gap: 0.4, spacing: 0.4, depth: 5, packet: 30, price: 2.8, direct: true, tray: [[16, 22]], tender: true, support: 'poles',
    stages: st([['sown', 0, 'Sown', 0], ['sprout', 12, 'Sprouting', 0], ['seedling', 45, 'Seedling', 8], ['young', 95, 'Young plant', 25], ['growing', 170, 'Climbing', 120], ['flowering', 290, 'In flower', 180], ['ready', 400, 'Beans ready', 190], ['over', 820, 'Going over', 185]]),
    hungry: 0.002, thirst: 1.6, bolt: [],
    up: '1 – 2 weeks', crop: 'Aug – Oct', col: '#6f9a48',
    sowNote: 'Tender: sow or plant out after the last frost. Each one climbs a pole.', rootNote: 'Thirsty: flowers drop in a drought.',
  },
  kale: {
    name: 'Kale', variety: 'Curly', family: 'Brassicas', base: 5, minSoil: 7,
    sow: [[16, 24]], gap: 0.9, spacing: 0.9, depth: 1.5, packet: 200, price: 2, tray: [[14, 22]], direct: true, wide: true,
    stages: st([['sown', 0, 'Sown', 0], ['sprout', 15, 'Sprouting', 0], ['seedling', 50, 'Seedling', 3], ['young', 160, 'Young plant', 12], ['growing', 420, 'Growing', 40], ['ready', 950, 'Ready to pick', 60], ['over', 1900, 'Running to seed', 90]]),
    hungry: 0.004, thirst: 1, bolt: [],
    up: '1 – 2 weeks', crop: 'Sep – Mar', col: '#5d8a7a',
    sowNote: 'Sow thinly, or raise in a tray and plant out 45 cm apart, every other row.', rootNote: 'Firm the soil round it: brassicas like it tight.',
  },
  cabbage: {
    name: 'Cabbage', variety: 'Summer', family: 'Brassicas', base: 5, minSoil: 7,
    sow: [[10, 18]], gap: 0.9, spacing: 0.9, depth: 1.5, packet: 150, price: 2, tray: [[8, 16]], direct: true, wide: true,
    stages: st([['sown', 0, 'Sown', 0], ['sprout', 15, 'Sprouting', 0], ['seedling', 50, 'Seedling', 3], ['young', 160, 'Young plant', 10], ['growing', 420, 'Hearting up', 22], ['ready', 900, 'Heart ready', 28], ['over', 1300, 'Splitting', 40]]),
    hungry: 0.005, thirst: 1.2, bolt: ['drought'],
    up: '1 – 2 weeks', crop: 'Jul – Sep', col: '#7ea89a',
    sowNote: 'Raise in a tray, plant out 45 cm apart, every other row.', rootNote: 'Bolts if it goes dry while hearting.',
  },
  carrot: {
    name: 'Carrot', variety: 'Early Nantes', family: 'Roots', base: 5, minSoil: 7,
    sow: [[14, 27]], gap: 0.1, spacing: 0.2, depth: 1, packet: 500, price: 1.8, direct: true,
    stages: st([['sown', 0, 'Sown', 0], ['sprout', 40, 'Sprouting', 0], ['seedling', 100, 'Seedling', 3], ['young', 220, 'Young plant', 10], ['growing', 420, 'Roots swelling', 25], ['ready', 750, 'Ready to pull', 32], ['over', 2200, 'Going woody', 34]]),
    hungry: 0.001, thirst: 0.9, bolt: [],
    up: '2 – 3 weeks', crop: 'Jul – Oct', col: '#e2753a',
    sowNote: 'Sow thinly in a 1 cm drill, then thin to 10 cm.', rootNote: 'Thinning lets the scent out: carrot fly follows it.',
  },
  parsnip: {
    name: 'Parsnip', variety: 'Gladiator', family: 'Roots', base: 5, minSoil: 7,
    sow: [[9, 20]], gap: 0.15, spacing: 0.3, depth: 1.5, packet: 200, price: 2, direct: true,
    stages: st([['sown', 0, 'Sown', 0], ['sprout', 70, 'Sprouting', 0], ['seedling', 150, 'Seedling', 3], ['young', 300, 'Young plant', 12], ['growing', 650, 'Roots swelling', 35], ['ready', 1500, 'Ready to lift', 45], ['over', 3200, 'Running to seed', 90]]),
    hungry: 0.001, thirst: 0.8, bolt: [],
    up: '3 – 4 weeks (slow)', crop: 'Oct – Feb', col: '#efe0bd',
    sowNote: 'Slow and fickle to come up: sow thickly, thin to 15 cm.', rootNote: 'Sweeter after a frost.',
  },
  beet: {
    name: 'Beetroot', variety: 'Boltardy', family: 'Roots', base: 5, minSoil: 8,
    sow: [[15, 28]], gap: 0.2, spacing: 0.2, depth: 2.5, packet: 100, price: 1.8, direct: true,
    stages: st([['sown', 0, 'Sown', 0], ['sprout', 25, 'Sprouting', 0], ['seedling', 65, 'Seedling', 4], ['young', 160, 'Young plant', 12], ['growing', 320, 'Roots swelling', 22], ['ready', 560, 'Ready to pull', 28], ['over', 1150, 'Going woody', 32]]),
    hungry: 0.002, thirst: 1, bolt: ['cold', 'drought'], clusters: true,
    up: '1 – 2 weeks', crop: 'Jun – Oct', col: '#a83a5a',
    sowNote: 'Each "seed" is a cluster: thin each clump to one.', rootNote: 'Sown into cold soil it bolts.',
  },
  onion: {
    name: 'Onion', variety: 'Sturon sets', family: 'Onions', base: 5, minSoil: 5,
    sow: [[10, 15]], gap: 0.2, spacing: 0.2, depth: 2, packet: 50, price: 2.5, direct: true, sets: true, shallow: true,
    stages: st([['sown', 0, 'Set planted', 0], ['sprout', 20, 'Rooting', 0], ['seedling', 60, 'Shooting', 6], ['young', 180, 'Young plant', 18], ['growing', 450, 'Bulbing up', 35], ['ready', 1050, 'Tops falling', 30], ['over', 1500, 'Sprouting again', 25]]),
    hungry: 0.002, thirst: 0.8, bolt: ['cold'], weedHit: 1.6,
    up: '1 – 2 weeks', crop: 'Jul – Aug', col: '#c9a24a',
    sowNote: 'Push sets in 10 cm apart, tips just showing. Birds pull them out.', rootNote: 'Shallow roots: weeds hit onions hard. Hoe gently.',
  },
  potato: {
    name: 'Potato', variety: 'Charlotte', family: 'Potatoes', base: 6, minSoil: 7,
    sow: [[12, 16]], gap: 0.6, spacing: 0.6, depth: 12, packet: 10, price: 4, direct: true, sets: true, wide: true,
    stages: st([['sown', 0, 'Planted', 0], ['sprout', 35, 'Sprouting', 0], ['seedling', 85, 'Shoots up', 8], ['young', 180, 'Young plant', 25], ['growing', 290, 'Tubers setting', 45], ['flowering', 390, 'In flower', 55], ['ready', 500, 'Ready to lift', 55], ['over', 780, 'Haulm dying back', 30]]),
    nip: -1, frostFrom: 'seedling', hungry: 0.005, thirst: 1.2, bolt: [],
    up: '3 – 4 weeks', crop: 'Jun – Jul', col: '#d9b98a',
    sowNote: 'Plant 12 cm deep, 30 cm apart, every other row. Frost blackens the tops.', rootNote: 'Tubers form on stolons off the stem.',
  },
  courgette: {
    name: 'Courgette', variety: 'Defender', family: 'Squash', base: 10, minSoil: 12,
    sow: [[20, 24]], gap: 1.8, spacing: 1.8, depth: 2.5, packet: 10, price: 2.8, tray: [[16, 21]], direct: true, tender: true, wide: true,
    stages: st([['sown', 0, 'Sown', 0], ['sprout', 12, 'Sprouting', 0], ['seedling', 45, 'Seed leaves', 5], ['young', 100, 'Young plant', 18], ['growing', 180, 'Growing', 35], ['flowering', 230, 'In flower', 45], ['ready', 290, 'Courgettes!', 50], ['over', 1000, 'Mildewed', 45]]),
    hungry: 0.006, thirst: 1.8, bolt: [],
    up: '1 week', crop: 'Jul – Sep', col: '#3f7a3a',
    sowNote: 'Tender: raise in a pot, plant out after the last frost, 90 cm apart.', rootNote: 'Hungry and thirsty: water at the roots.',
  },
  lettuce: {
    name: 'Lettuce', variety: 'Little Gem', family: 'Salads', base: 4, minSoil: 5,
    sow: [[10, 34]], gap: 0.2, spacing: 0.5, depth: 1, packet: 500, price: 1.5, direct: true, tray: [[8, 34]],
    stages: st([['sown', 0, 'Sown', 0], ['sprout', 15, 'Sprouting', 0], ['seedling', 45, 'Seedling', 2], ['young', 120, 'Young plant', 6], ['growing', 230, 'Hearting', 12], ['ready', 400, 'Ready to cut', 16], ['over', 620, 'Bolted', 55]]),
    nip: -4, frostFrom: 'young', hungry: 0.001, thirst: 1.2, bolt: ['heat', 'drought'],
    up: '1 week', crop: 'May – Oct', col: '#9cc061',
    sowNote: 'Sow a little every few weeks, thin to 25 cm.', rootNote: 'Bolts in heat and drought. Slugs love it.',
  },
  // not a crop to eat: sown on empty ground to cover it, then dug in to feed the soil
  greenman: {
    name: 'Green manure', variety: 'Vetch and rye', family: 'Green manure', base: 3, minSoil: 4,
    sow: [[14, 44]], gap: 0.08, spacing: 0.04, depth: 1.5, packet: 400, price: 2.5, direct: true, cover: true,
    stages: st([['sown', 0, 'Sown', 0], ['sprout', 20, 'Sprouting', 0], ['seedling', 50, 'Seedling', 3], ['young', 130, 'Covering the soil', 10], ['growing', 300, 'A thick sward', 28], ['flowering', 650, 'Vetch in flower', 40], ['over', 1100, 'Going to seed', 45]]),
    hungry: 0, thirst: 0.8, bolt: [],
    up: '1 – 2 weeks', crop: 'Dig it in after 8+ weeks', col: '#8a9a4a',
    sowNote: 'Sow thickly on empty ground. Fork it in before it flowers: it feeds the soil and keeps weeds off.', rootNote: 'Vetch roots fix nitrogen; rye roots hold the crumb together.',
  },
};
// The seed tin's order: by family, the rotation's order
export const CROP_ORDER = ['bean', 'pea', 'runner', 'kale', 'cabbage', 'carrot', 'parsnip', 'beet', 'onion', 'potato', 'courgette', 'lettuce', 'greenman'];
export const FAMILIES = ['Legumes', 'Brassicas', 'Roots', 'Onions', 'Potatoes', 'Squash', 'Salads'];
// Resistant varieties: a second packet of a crop that shrugs off one trouble.
// Seed ids in the tin are crop ids or these.
export const VARIETIES = {
  sarpo: { crop: 'potato', variety: 'Sarpo Mira', resist: 'blight', price: 4.8, packet: 10, note: 'Blight-resistant: the leaves stay green in a wet summer.' },
  flyaway: { crop: 'carrot', variety: 'Flyaway', resist: 'fly', price: 2.6, packet: 500, note: 'Carrot fly finds it less tasty: far fewer tunnels.' },
  // seed you saved yourself (phase 4): never sold, a little more vigour, as
  // seed saved year after year gets used to its own plot
  bean14: { crop: 'bean', variety: 'Plot 14 Longpod', saved: true, vigour: 1.06, note: 'Saved from your own beans: used to this soil.' },
  pea14: { crop: 'pea', variety: 'Plot 14 pea', saved: true, vigour: 1.06, note: 'Saved from your own peas: used to this soil.' },
  runner14: { crop: 'runner', variety: 'Plot 14 Scarlet', saved: true, vigour: 1.06, note: 'Saved from your own runners: used to this soil.' },
  lettuce14: { crop: 'lettuce', variety: 'Plot 14 Gem', saved: true, vigour: 1.06, note: 'Saved from a lettuce you let flower: used to this soil.' },
};
export const seedCrop = (id) => (VARIETIES[id] ? VARIETIES[id].crop : id);
export const SEED_IDS = ['bean', 'pea', 'runner', 'kale', 'cabbage', 'carrot', 'flyaway', 'parsnip', 'beet', 'onion', 'potato', 'sarpo', 'courgette', 'lettuce', 'greenman', 'bean14', 'pea14', 'runner14', 'lettuce14'];
// the saved variety each seed crop's seed goes into
export const SAVED_ID = { bean: 'bean14', pea: 'pea14', runner: 'runner14', lettuce: 'lettuce14' };

// ---------- weeds ----------
// Annuals come up from the seed bank in bare, disturbed soil, flower and set
// seed if left. Perennials live on from their roots.
export const WEEDS = {
  couch: {
    name: 'Couch grass', kind: 'Perennial · creeping rhizomes',
    creep: 0.12,         // cells a week each end may creep, at its best
    minSoil: 5,
    branch: 0.05,        // chance a week (spring and summer) of a branch into the next row
    shootGap: 0.9,       // cells between shoots
    firmReach: 0.6,      // cells of rhizome a pull gets from firm soil either side of the shoot
    regrow: [1, 2],      // weeks before a snapped piece shoots
    tip: 'Every white bit left behind grows back. Fork it loose first.',
  },
  // annuals: GDD (base `base`) to each stage; `scatter` cells the seed
  // travels; `seeds` added to the bank of each cell it lands in
  groundsel: {
    name: 'Groundsel', kind: 'Annual · seeds in 5 weeks', annual: true, base: 2, size: 0.45,
    stages: st([['seedling', 0, 'Seedling', 2], ['young', 45, 'Young', 8], ['flowering', 150, 'In flower', 20], ['seeding', 210, 'White puffs: seeding!', 24], ['dead', 320, 'Spent', 18]]),
    scatter: 3, seeds: 0.12, months: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.7, 0.6],
    tip: 'Hoe it as a seedling; pull it before the white puffs.',
  },
  chickweed: {
    name: 'Chickweed', kind: 'Annual · a sprawling mat', annual: true, base: 1, size: 0.7, coolLover: true,
    stages: st([['seedling', 0, 'Seedling', 1], ['young', 40, 'Young', 3], ['flowering', 130, 'In flower', 6], ['seeding', 180, 'Seeding', 6], ['dead', 340, 'Spent', 4]]),
    scatter: 1, seeds: 0.1, months: [1, 1, 1.2, 1, 0.7, 0.4, 0.3, 0.4, 0.8, 1.2, 1.2, 1],
    tip: 'It pulls easily, but a mat smothers seedlings. Hoe it early.',
  },
  bittercress: {
    name: 'Hairy bittercress', kind: 'Annual · popping pods', annual: true, base: 2, size: 0.35, pops: 2,
    stages: st([['seedling', 0, 'Seedling', 1], ['young', 40, 'Rosette', 3], ['flowering', 120, 'In flower', 10], ['seeding', 170, 'Pods ripe: they pop!', 14], ['dead', 260, 'Spent', 10]]),
    scatter: 1, seeds: 0.1, months: [0.6, 0.8, 1.3, 1.3, 0.8, 0.4, 0.3, 0.4, 1, 1.2, 0.9, 0.6],
    tip: 'Pull it before the pods ripen: touch them and they fling seed a metre.',
  },
  dandelion: {
    name: 'Dandelion', kind: 'Perennial · tap root', base: 3, size: 0.5, root: 22,
    stages: st([['seedling', 0, 'Seedling', 2], ['young', 80, 'Rosette', 6], ['growing', 220, 'Big rosette', 10], ['flowering', 400, 'In flower', 22], ['seeding', 470, 'Seed clocks!', 30]]),
    firmCm: 8, regrowWeeks: 3, minPiece: 2,
    tip: 'Any bit of tap root over 2 cm grows back. Fork it loose, then pull slowly.',
  },
  bindweed: {
    name: 'Bindweed', kind: 'Perennial · deep white roots', base: 6, size: 0.8, root: 45,
    stages: st([['seedling', 0, 'New shoot', 4], ['young', 60, 'Twining', 20], ['growing', 180, 'Climbing', 60], ['flowering', 380, 'In flower', 80]]),
    regrowWeeks: 2, weaken: 0.22,
    tip: 'The roots snap and grow back, but each time it comes back weaker. Keep at it.',
  },
};
export const WEED_ORDER = ['groundsel', 'chickweed', 'bittercress', 'dandelion', 'bindweed'];
export const ANNUALS = ['groundsel', 'chickweed', 'bittercress'];

// ---------- weather spells ----------
// A dry spell is a high that sits for weeks (May-August most); a wet spell a
// run of lows (October-January most). Chance a week of one starting, by month.
export const SPELLS = {
  dry: { start: [0, 0, 0.01, 0.03, 0.05, 0.07, 0.06, 0.04, 0.02, 0.01, 0, 0], weeks: [2, 4], wet: 0.12, warm: 2.2 },
  wet: { start: [0.06, 0.05, 0.03, 0.02, 0.02, 0.02, 0.02, 0.03, 0.04, 0.06, 0.07, 0.06], weeks: [1, 3], wet: 2, warm: -1 },
  rest: 4, // weeks of ordinary weather after a spell ends
};

// ---------- water ----------
export const WATER = {
  can: 10,            // litres a can holds
  butt: 200,          // litres a water butt holds
  perLitre: 0.04,     // moisture one litre gives a cell
  cap: 0.9,           // a can can't waterlog a cell: the rest runs off
  roof: 5,            // litres into the butt per mm of rain (the shed roof, 5 m²)
  buttWalk: 1.5,      // minutes to the butt and back to fill a can
  troughWalk: 6,      // minutes to the site trough when the butt is dry
  wiltAt: 0.25,       // plants droop below this
  parched: 0.12,      // and suffer below this
};
// mulch: a layer of old compost, straw or leaf mould on a cell
export const MULCH = { weeks: 14, dryCut: 0.5, barrows: 6 };
// a seed tray: modules on the shed's windowsill, frost-free and a little warmer
export const TRAY = { cells: 12, warm: 4, max: 2 };

// ---------- pests and diseases (phase 3) ----------
// How much each crop tempts slugs (seedlings eaten whole, holes in leaves).
export const SLUG_TASTE = { bean: 0.8, pea: 1, runner: 1.2, kale: 1, cabbage: 1, carrot: 0.5, parsnip: 0.4, beet: 0.7, onion: 0.15, potato: 0.6, courgette: 1.3, lettuce: 1.7, greenman: 0.15 };
export const PESTS = {
  slug: { start: 0.3, base: 0.12, perWet: 0.085, cover: 0.25, rise: 0.4, fall: 0.5, frostLoss: 0.02, eat: 0.15, holes: 0.16, collar: 0.25, pick: 0.04, trap: 0.16, frogs: 0.28, hog: 0.22, logsNear: 0.02 },
  pigeon: { months: [1, 1, 0.8, 0.6, 0.3, 0.2, 0.2, 0.2, 0.3, 0.5, 0.8, 1], chance: 0.55, hit: [0.15, 0.3] },
  whites: { from: 23, to: 38, chance: 0.4, eggs: [2, 5], hit: 0.022, leave: 0.25 },
  fly: { flights: [[19, 25], [31, 35]], base: 0.07, scent: 0.4, hit: [0.25, 0.3], resist: 0.35 },
  blackfly: { bean: [19, 28], runner: [26, 33], chance: 0.18, pinched: 0.04, grow: 1.7, ladybirds: 0.5, natural: 0.85 },
  blight: { from: 25, to: 38, wet: 3, warm: 14, chance: 0.6, resist: 0.08, spread: 0.3, earthed: 0.35, tubers: 0.8 },
  mildew: { from: 30, to: 41, dry: 0.4, base: 0.1, step: 0.25, grow: 0.15 },
  mice: { weeks: [[40, 52], [1, 12]], chance: 0.08 },
  club: { chance: 0.3, lime: 0.3, tray: 0.6, add: 0.3, fade: 0.85, start: 0.35 },
};
// the rotation: growing a family in the same bed two years running tires the soil
export const TIRED = { families: ['Brassicas', 'Potatoes', 'Onions', 'Roots'], factor: 0.86 };

// ---------- the shed: kit to buy, use and put away ----------
// per: what one unit covers; price for `pack` units
export const KIT = {
  net: { name: 'Netting', per: 'a row', pack: 1, price: 2, note: 'Fine mesh on hoops: keeps pigeons and cabbage whites off.', start: 2 },
  fleece: { name: 'Fleece', per: 'a row', pack: 1, price: 1.5, note: 'Keeps carrot fly out, keeps 2°C of frost off, and warms spring sowings.', start: 1 },
  poles: { name: 'Bean poles', per: 'a pole', pack: 10, price: 3, note: 'Runner beans climb them. Used as you sow.', start: 0 },
  sticks: { name: 'Pea sticks', per: 'a stick', pack: 20, price: 1, note: 'Twiggy hazel for peas to scramble up. Used as you sow.', start: 0 },
  collars: { name: 'Slug collars', per: 'a plant', pack: 10, price: 2, note: 'Wool rings round a stem: slugs will not cross them.', start: 0 },
  traps: { name: 'Beer traps', per: 'a trap', pack: 2, price: 1.5, note: 'A pot sunk in the bed and filled with beer. Refill every two weeks.', start: 0 },
  lime: { name: 'Garden lime', per: 'a row', pack: 3, price: 3, note: 'Sweetens the soil for two years: clubroot hates it.', start: 0 },
  straw: { name: 'Straw', per: 'a barrow of browns', pack: 3, price: 3, note: 'Browns for the compost heap, to balance the greens.', start: 2 },
  manure: { name: 'Horse manure', per: 'a barrow', pack: 6, price: 8, note: 'Stack it to rot for 12 weeks, then dig it in: a big feed.', start: 0 },
};
export const KIT_ORDER = ['net', 'fleece', 'collars', 'traps', 'poles', 'sticks', 'lime', 'straw', 'manure'];
export const COVERS = ['net', 'fleece'];
export const FLEECE = { frost: 2, warm: 0.08, spring: 20 };
export const SUPPORT = { runner: 'poles', pea: 'sticks', without: { runner: 0.6, pea: 0.8 } };

// ---------- wildlife: the corners you can leave a little wild ----------
export const WILD = {
  pond: { name: 'Pond', x0: 1, y0: 6, x1: 4, y1: 7, price: 12, day: 120, energy: 45, note: 'Frogs and toads move in and eat slugs. A liner and a morning of digging.' },
  logs: { name: 'Log pile', x0: 7, y0: 15, x1: 8, y1: 17, price: 0, day: 30, energy: 14, note: 'A hedgehog may move in and eat slugs. Slugs hide in it too, so the next bed gets a few more.' },
  flowers: { name: 'Flower strip', x0: 23, y0: 1, x1: 23, y1: 7, price: 2, day: 15, energy: 4, note: 'Marigolds and phacelia bring hoverflies and ladybirds to eat the blackfly. They self-seed into the beds.' },
};
export const WILD_ORDER = ['pond', 'logs', 'flowers'];
export const WILDLIFE = { frogsFrom: 9, frogsTo: 22, frogs: 0.35, hogFrom: 14, hogTo: 40, hog: 0.22, hogAwake: [13, 44], bloom: [6, 40], flowersSow: [10, 26], selfSeed: 0.004 };

// ---------- the compost bays ----------
// Bay 1 fills with greens (weeds, thinnings, spent crops) and browns
// (straw, leaves); turned into bay 2 it rots; bay 3 holds what is ready.
export const COMPOST = {
  weed: 0.04, plant: 0.06, bigPlant: 0.15, // barrows of greens
  minTurn: 2, rate: 1 / 16, turnedBoost: 1.5, turnedWeeks: 4, shrink: 0.5,
  bestRatio: [0.35, 0.65], leaves: [42, 48], leafBarrows: 2,
  manureAge: 12, fresh: 8,
};

// ---------- a visit ----------
// daylight minutes by month (a Saturday morning on the plot)
export const DAYLIGHT = [180, 180, 210, 240, 270, 300, 300, 270, 240, 210, 180, 180];
export const ENERGY = 100;
export const JOBS = {
  forkTurf: { day: 7, energy: 7 },
  forkDug: { day: 4, energy: 4 },
  drill: { day: 3, energy: 1 },
  seed: { day: 0.5, energy: 0.2 },
  pull: { day: 2, energy: 1.5 },
  pullPer10cm: { day: 0.5, energy: 0.5 },
  pullAnnual: { day: 0.6, energy: 0.3 },
  thin: { day: 0.25, energy: 0.1 },
  hoeCell: { day: 0.7, energy: 0.5 },
  waterLitre: { day: 0.25, energy: 0.2 },
  mulchCell: { day: 1.2, energy: 1.5 },
  plantOut: { day: 1, energy: 0.5 },
  tray: { day: 6, energy: 2 },
  net: { day: 4, energy: 2 }, fleece: { day: 3, energy: 1.5 }, uncover: { day: 2, energy: 1 },
  collar: { day: 0.5, energy: 0.2 }, trap: { day: 2, energy: 1 },
  pickSlug: { day: 0.3, energy: 0.1 }, pickCats: { day: 1, energy: 0.3 }, pinch: { day: 0.4, energy: 0.1 },
  earthUp: { day: 1, energy: 1.2 }, cutHaulm: { day: 0.8, energy: 0.6 },
  turnHeap: { day: 25, energy: 18 }, fillBay: { day: 30, energy: 20 }, leaves: { day: 20, energy: 8 },
  manureCell: { day: 1.5, energy: 2 }, limeRow: { day: 3, energy: 1 },
  walkPerM: 0.2, // daylight minutes per metre
};
export const WALKROUNDS = [13, 26, 39, 52];

// ---------- the committee, the years and the site (phase 5) ----------
// The walk-round scores the share of the plot that is cultivated: each bed
// cell dug (or rough under a crop) and free of weeds counts, and planted,
// weeded perennials add a little. The bar rises with the years; the first
// walk-round of all is gentler, as Gwen knows you only started in February.
export const COMMITTEE = {
  bar: [1 / 3, 0.45, 0.55], first: 0.2, recheck: 6, rent: 30, perennial: 0.25,
  // a little allowance for rounding at a walk-round; a re-inspection asks for 90% of the bar
  slack: 0.02, recheckF: 0.9,
  steps: ['clear', 'note', 'warning', 'notice', 'lost'],
};
// the year's goals; each year's briefing shows them and the Diary ticks them off
export const GOALS = {
  1: { title: 'Make a start', goals: [
    ['third', 'Get a third of the plot worked by a walk-round'], ['firstPick', 'Bring home your first harvest'],
    ['meals30', 'Feed the household 30 meals from the plot'], ['swap10', 'Take £10 at the swap table'],
  ] },
  2: { title: 'The whole plot', goals: [
    ['whole', 'Get three quarters of the plot worked by a walk-round'], ['families', 'Grow all five rotation families'],
    ['perennial', 'Plant a perennial: rhubarb, asparagus, currants or an apple'], ['meals60', 'Feed the household 60 meals'],
  ] },
  3: { title: 'Perennials and a greenhouse', goals: [
    ['greenhouse', 'Build the greenhouse'], ['tomato', 'Pick your own tomatoes'],
    ['fruit', 'Pick rhubarb or currants'], ['allPer', 'Plant all four perennials'],
  ] },
  4: { title: 'Keep it going', goals: [
    ['nods', 'A nod from Gwen at every walk-round'], ['asparagus', 'Cut your first asparagus'],
    ['apples', 'Pick the apple tree\'s first crop'], ['meals80', 'Feed the household 80 meals'],
  ] },
};
// the people on the site (all original)
export const FOLK = {
  ada: { name: 'Ada', role: 'Plot 13 · forty years on the site', col: '#b0607a' },
  tomasz: { name: 'Tomasz', role: 'Plot 15 · keen, and in a hurry', col: '#3f7ab5' },
  gwen: { name: 'Gwen', role: 'Site secretary', col: '#5f8a3a' },
  ravi: { name: 'Ravi', role: 'Beekeeper by the top hedge', col: '#d9a030' },
};
// perennials: planted while dormant, cropping only once they have settled.
// `first` is years after planting before the first crop; `pick` the weeks
// it crops; `per` produce a pick (once a visit, or `once` a year).
export const PERENNIALS = {
  rhubarb: { name: 'Rhubarb', what: 'a crown', price: 8, first: 1, pick: [14, 30], per: 1, produce: 'rhubarb', note: 'Leave it be in its first year. Pull the stalks from April to July, never after, and it comes back every spring.' },
  asparagus: { name: 'Asparagus', what: 'a row of ten crowns', price: 15, first: 2, pick: [16, 25], per: 0.8, produce: 'asparagus', note: 'No cutting for two years while the crowns build up. Then spears every spring for twenty years.' },
  currant: { name: 'Blackcurrant', what: 'a bush', price: 9, first: 1, pick: [27, 31], per: 3, once: true, produce: 'currants', note: 'Fruit on last year\'s wood, from its second summer. Pick the strings in July.' },
  apple: { name: 'Apple tree', what: 'a family tree (three kinds on one)', price: 25, first: 2, pick: [36, 43], per: 6, once: true, produce: 'apple', note: 'Three kinds grafted on one small tree, so they pollinate each other. Apples from its third autumn; they keep on a rack.' },
};
export const PER_ORDER = ['rhubarb', 'asparagus', 'currant', 'apple'];
// where each goes, at the far end of the plot
export const PER_SLOTS = [
  { id: 'r1', kind: 'rhubarb', x0: 45, y0: 1, x1: 46, y1: 2 }, { id: 'r2', kind: 'rhubarb', x0: 48, y0: 1, x1: 49, y1: 2 },
  { id: 'c1', kind: 'currant', x0: 45, y0: 4, x1: 46, y1: 5 }, { id: 'c2', kind: 'currant', x0: 48, y0: 4, x1: 49, y1: 5 },
  { id: 'as', kind: 'asparagus', x0: 45, y0: 7, x1: 49, y1: 7 },
  { id: 'ap', kind: 'apple', x0: 46, y0: 12, x1: 48, y1: 13 },
];
// planting while dormant: November to mid March
export const PER_PLANT = [[44, 52], [1, 12]];
export const PER_JOBS = { plant: { day: 30, energy: 15 }, pick: { day: 3, energy: 1 }, weed: { day: 12, energy: 7 }, mulch: { day: 6, energy: 4 } };
// weeds creep into the perennials a week in the growing season; mulch slows them
export const PER_WEEDS = { rise: 0.07, mulch: 0.3, harm: 0.6 };
// the greenhouse's tomatoes: four plants in the border, unheated
export const TOMATO = {
  plants: 4, price: 4, plant: [17, 24], warm: 6, base: 10, ripe: 420, flower: 140, fruit: 260, over: 1150, perPick: 0.7,
  dryHit: 0.5, seed: 20, frostWeek: 45, water: { day: 6, energy: 4, litres: 20 },
};
// music: one gentle tune per season (BPM, scale steps, chord roots)
export const SEASON_MUSIC = {
  spring: { bpm: 84, root: 62, scale: [0, 2, 4, 7, 9], chords: [0, 5, 9, 7] },
  summer: { bpm: 76, root: 67, scale: [0, 2, 4, 7, 9], chords: [0, 9, 5, 7] },
  autumn: { bpm: 70, root: 57, scale: [0, 2, 3, 7, 10], chords: [0, 8, 3, 10] },
  winter: { bpm: 60, root: 64, scale: [0, 3, 5, 7, 10], chords: [0, 8, 5, 3] },
};

// ---------- the harvest (phase 4) ----------
// How each crop comes in. `how`: pick (pods, leaves or fruit, again and
// again), cut (a head, once), pull (a root, by hand), fork (potatoes, lifted
// with the fork). `per`: produce from one plant (a pick, for pickers) at its
// best. `young`: the stage it can first be taken small, at `youngF` of the
// size. `hold`: degree days a pick takes off, so a picked plant keeps
// cropping. `seed`: seeds saved from one plant left to go over. `snaps`: a
// long root that breaks if pulled fast from firm soil.
export const HARVEST = {
  bean: { how: 'pick', per: 0.22, young: 'pods', youngF: 0.5, hold: 45, seed: 8 },
  pea: { how: 'pick', per: 0.045, young: 'pods', youngF: 0.5, hold: 35, seed: 20 },
  runner: { how: 'pick', per: 0.22, hold: 60, seed: 8 },
  kale: { how: 'pick', per: 0.35, hold: 0 },
  courgette: { how: 'pick', per: 1, hold: 25 },
  cabbage: { how: 'cut', per: 1 },
  lettuce: { how: 'cut', per: 1, young: 'growing', youngF: 0.5, seed: 150 },
  carrot: { how: 'pull', per: 0.13, young: 'growing', youngF: 0.45, snaps: 0.8 },
  parsnip: { how: 'pull', per: 0.3, young: 'growing', youngF: 0.45, snaps: 0.6, steady: true },
  beet: { how: 'pull', per: 0.2, young: 'growing', youngF: 0.5 },
  onion: { how: 'pull', per: 0.12, young: 'growing', youngF: 0.5 },
  potato: { how: 'fork', per: 0.7, young: 'flowering', youngF: 0.6 },
};
// What the kitchen does with it. `unit` is about a meal's worth. `fresh`:
// weeks it keeps in the kitchen before it goes over (onto the compost).
// `store`: how it keeps longer (a sack, a plait, a box of sand, cured on a
// shelf), `keeps` weeks in store, `cure` weeks drying first. `price`: what
// the honesty box gives for one at the gate's swap table.
export const PRODUCE = {
  bean: { name: 'Broad beans', unit: 'bag', of: '500 g of pods', fresh: 1, price: 1.5, col: '#7d9b6a' },
  pea: { name: 'Peas', unit: 'bag', of: '500 g of pods', fresh: 1, price: 1.6, col: '#86b05a' },
  runner: { name: 'Runner beans', unit: 'bag', of: '500 g', fresh: 1, price: 1.2, col: '#6f9a48' },
  kale: { name: 'Kale', unit: 'bunch', of: 'a bunch of leaves', fresh: 1, price: 1, col: '#5d8a7a' },
  cabbage: { name: 'Cabbage', unit: 'head', of: 'a heart', fresh: 3, price: 1, col: '#9cc0a8' },
  carrot: { name: 'Carrots', unit: 'bunch', of: 'eight roots', fresh: 2, store: 'box', keeps: 16, price: 1, col: '#e2753a' },
  parsnip: { name: 'Parsnips', unit: 'kg', of: 'a kilo', fresh: 3, store: 'box', keeps: 16, price: 1, col: '#efe0bd' },
  beet: { name: 'Beetroot', unit: 'bunch', of: 'five roots', fresh: 3, store: 'box', keeps: 14, price: 1, col: '#a83a5a' },
  onion: { name: 'Onions', unit: 'kg', of: 'a kilo', fresh: 3, store: 'plait', keeps: 30, cure: 2, price: 1.2, col: '#c9a24a' },
  potato: { name: 'Potatoes', unit: 'kg', of: 'a kilo', fresh: 3, store: 'sack', keeps: 26, price: 0.8, col: '#d9b98a' },
  newpot: { name: 'New potatoes', unit: 'kg', of: 'a kilo, skins still soft', fresh: 2, price: 1.2, col: '#e8cfa0' },
  courgette: { name: 'Courgettes', unit: 'courgette', of: 'one', fresh: 1, price: 0.6, col: '#3f7a3a' },
  marrow: { name: 'Marrows', unit: 'marrow', of: 'one', fresh: 4, store: 'shelf', keeps: 12, cure: 2, price: 1, col: '#5f8a3a' },
  lettuce: { name: 'Lettuce', unit: 'head', of: 'a head', fresh: 1, price: 0.8, col: '#9cc061' },
  // phase 5: the perennials and the greenhouse
  rhubarb: { name: 'Rhubarb', unit: 'bunch', of: 'a bunch of stalks', fresh: 1, price: 1.5, col: '#c0485a' },
  asparagus: { name: 'Asparagus', unit: 'bunch', of: 'a bunch of spears', fresh: 1, price: 3, col: '#7a9a5a' },
  currants: { name: 'Blackcurrants', unit: 'punnet', of: 'a punnet', fresh: 1, price: 2, col: '#3a2a4a' },
  apple: { name: 'Apples', unit: 'kg', of: 'a kilo', fresh: 3, store: 'rack', keeps: 20, price: 1.2, col: '#c8a040' },
  tomato: { name: 'Tomatoes', unit: 'punnet', of: 'a punnet', fresh: 1, price: 1.5, col: '#d84a3a' },
};
export const PRODUCE_ORDER = ['bean', 'pea', 'runner', 'kale', 'cabbage', 'carrot', 'parsnip', 'beet', 'onion', 'newpot', 'potato', 'courgette', 'marrow', 'lettuce', 'tomato', 'rhubarb', 'asparagus', 'currants', 'apple'];
export const STORE_HOW = { sack: 'in hessian sacks', plait: 'plaited and hung', box: 'in a box of damp sand', shelf: 'cured on a shelf', rack: 'on a slatted rack' };
// the household: meals a week it would like from the plot, no more than
// `same` of one thing
export const HOUSE = { want: 5, same: 2 };
// the gate's swap table: plot-holders take what they like and drop coins in
// the honesty box. After `glut` of one thing in a week the rest go at half.
export const SWAP = { glut: 5, glutF: 0.5, demand: [6, 12] };
// room in the store, in units: the shed's back wall, more with the lean-to
export const STORE = { shed: 16, leanto: 30, rot: 0.2, sort: { day: 10, energy: 3 } };
export const HARVEST_JOBS = { pick: { day: 0.6, energy: 0.2 }, cut: { day: 0.8, energy: 0.3 }, pull: { day: 0.8, energy: 0.5 }, fork: { day: 2.5, energy: 3 }, seed: { day: 1.5, energy: 0.3 }, store: { day: 3, energy: 1 } };

// ---------- structures to build (phase 4) ----------
// Each is bought, then a morning's work. Raised edging is per bed.
export const STRUCT = {
  butt2: { name: 'Second water butt', price: 20, day: 25, energy: 10, x0: 7, y0: 4, x1: 7, y1: 5, note: 'Another 200 litres off the shed roof: the dry spells last longer before the trough.' },
  leanto: { name: 'Shed lean-to', price: 30, day: 90, energy: 40, x0: 6, y0: 1, x1: 8, y1: 2, note: 'A roof off the side of the shed: room to store 30 more, and its gutter fills the butts faster.' },
  frame: { name: 'Cold frame', price: 35, day: 40, energy: 15, x0: 6, y0: 6, x1: 8, y1: 7, note: 'A glass box by the shed: room for a third tray, and seedlings harden off in it, so they never sulk when planted out.' },
  raised: { name: 'Raised bed edging', price: 12, day: 45, energy: 25, perBed: true, note: 'Boards round a bed: it drains and warms quicker in spring, and is never trodden on.' },
  greenhouse: { name: 'Greenhouse', price: 65, day: 150, energy: 55, x0: 45, y0: 15, x1: 49, y1: 18, note: 'A small second-hand greenhouse at the far end: tomatoes in the border, and a warm shelf for one more seed tray.' },
};
export const STRUCT_ORDER = ['butt2', 'leanto', 'frame', 'raised', 'greenhouse'];
export const RAISED = { warm: 1.2, drain: 0.15, struct: 0.45 };
export const LEANTO_ROOF = 3; // litres into the butts per mm of rain

// ---------- the palette (see design.md, Style guide) ----------
export const P = {
  ink: '#2b1a10',
  skyTop: '#bfdbe0', skyLow: '#f7e6c4',
  grass: '#7fa646', grassDk: '#5f8a34', grassLt: '#9cc061',
  soil: '#7a4e2c', soilDk: '#5a3820', soilDeep: '#432a18', tilth: '#8c5c34', turfSoil: '#6b4426', dry: '#a07a52', wet: '#5c3d26',
  path: '#c9ad7f', pathDk: '#b0915f',
  wood: '#a8743f', woodDk: '#7a4f2a', woodLt: '#c9935a',
  root: '#f3ead2', rootDk: '#d8c9a2',
  bean: '#7d9b6a', beanLt: '#a3bd8c', beanDk: '#5e7a4e', stem: '#8aa36d',
  couch: '#8fae4e', couchDk: '#6d8f37',
  worm: '#d9838a', nodule: '#e8a7a0',
  cream: '#fbf3df', creamDk: '#efe0bd', head: '#f3d48a',
  accent: '#e2753a', good: '#5f9a3e', warn: '#e8b13a', bad: '#d8543a', water: '#3f8fb5', purple: '#7a5fb5',
};

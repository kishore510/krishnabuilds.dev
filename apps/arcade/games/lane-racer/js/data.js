// Every tuning table for Lane Racer, and nothing else. Pure: the rules
// (trip.js), the tests and the bots all read these.
//
// Units: the road is measured in logical px (360 wide screen); 10 px is a
// metre, and a speed in px/s times KMH reads as km/h on the dial.

export const W = 360, H_MIN = 560, H_MAX = 800;
export const STEP = 1 / 120;
export const PX_PER_M = 10;
export const KMH = 0.36;
// the car sits this far above the bottom of the screen; everything above it is warning time
export const CAR_FROM_BOTTOM = 150;
// hazards are made this far ahead, beyond the top of the tallest screen, so the
// rules play the same on every phone
export const SPAWN_D = 860;
export const CAR = { half: 27, w: 30 };         // your car: half its length, its width
export const LANE_SPEED = 560;                    // px/s sideways when you change lane
export const HIT_W = 0.84;                        // share of the two widths that must overlap to touch

// The difficulty of a leg comes from how far into the trip it is (tier 0-4),
// never from a menu. Speeds in px/s, gaps in px between rows of hazards.
export const TIERS = [
  { vMax: 300, vMin: 118, accel: 80, traffic: [150, 182], gap: [250, 350], react: 0.95 },
  { vMax: 325, vMin: 124, accel: 84, traffic: [158, 192], gap: [235, 330], react: 0.9 },
  { vMax: 350, vMin: 130, accel: 88, traffic: [166, 202], gap: [220, 310], react: 0.85 },
  { vMax: 375, vMin: 136, accel: 92, traffic: [174, 212], gap: [205, 292], react: 0.8 },
  { vMax: 400, vMin: 142, accel: 96, traffic: [182, 222], gap: [192, 276], react: 0.76 },
];
export const BRAKE = 340;
export const SLOW_OVER = 14;     // slow vehicles drive this much faster than your braked speed          // px/s² when you hold the brake
export const START_V = 0.55;       // a leg starts at this share of top speed (pulling out of town)

// Fuel is the trip's clock: it burns by the second (a little more at speed,
// more with the brake on), so pace saves it. Drafting halves the burn.
export const FUEL = { tank: 100, base: 1.7, speed: 0.6, brake: 1.0, draft: 0.5, can: 22, town: 100, low: 25 };

// a slick (oil, ice, a puddle) is safe below this share of top speed; above it you skid
export const SLICK = { safe: 0.62, skid: 0.85, slow: 0.86 };
// a pothole or tumbleweed: a jolt, a little speed and fuel, never a dent
export const BUMP = { slow: 0.8, fuel: 3 };
export const CRASH = { invuln: 1.4, slow: 0.55 };

// The slipstream: sit close behind a car in your lane and the draft fills;
// pull out once it is full and you slingshot past.
export const DRAFT = { zone: 130, fill: 0.62, decay: 0.8, grace: 0.45, boost: 1.6, boostV: 1.22, kick: 90 };
// a near miss: a car passes you in the next lane while you are still
// crossing, or within `late` s of you leaving its lane
export const NEAR = { late: 0.5, dx: 0.8 };
// the style chain: near misses and slingshots in a row
export const STYLE = { keep: 5, per: 3, max: 4 };
export const POINTS = { near: 30, sling: 60, can: 20, clean: 250, fuelLeft: 3 };

// a car ahead can move over: it shows its blinker for `warn` s first, and only
// ever into a lane that is clear, and only while it is well up the road
export const MERGE = { warn: 0.95, speed: 150, minD: 260 };
// the fairness backstop: at least one lane is always free of anything that
// dents you for the next `horizon` x the tier's reaction time. `margin`: at
// spawn, two hazards closer than this in arrival time count as side by side.
export const FAIR = { horizon: 1.15, margin: 1.15 };

// What can be on the road. `dent`: hitting it costs a dent. `half`: half its
// length; `w`: its width. `v` is a share of the tier's traffic speed.
// half lengths of the slow vehicles, matched to their pictures
export const SLOW_HALF = { tractor: 28, lorry: 36, logs: 44, bus: 39, camper: 32 };
export const KINDS = {
  car:   { dent: true, half: 26, w: 30 },
  slow:  { dent: true, half: 34, w: 32 },   // tractor, lorry, log truck, bus: slower, longer
  works: { dent: true, half: 12, w: 54 },   // a roadworks barrier
  slick: { dent: false, half: 26, w: 40 },
  bump:  { dent: false, half: 12, w: 26 },
  can:   { dent: false, half: 12, w: 24 },
};

// Regions: what a road is like. `lanes`, a points multiplier, how much of each
// hazard (weights per row), how often fuel cans come (`cans`, metres between),
// a skin for the slow vehicle and the slick, a song, and the look.
export const REGIONS = {
  orchard: {
    name: 'Orchard Lanes', lanes: 3, mult: 1, cans: [300, 380], night: false,
    mix: { car: 0.5, slow: 0.22, slick: 0.1, bump: 0.18 }, works: 0, slowSkin: 'tractor', slickSkin: 'oil', bumpSkin: 'pothole',
    song: 'orchard', note: 'Tractors and potholes between the apple trees. A gentle road.',
    look: { grass: '#7cc95a', grass2: '#5fae48', road: '#4a4e57', edge: '#f4e7c5', line: '#ffffff', sky: '#bfe8ff', accent: '#ff8c42' },
  },
  salt: {
    name: 'Saltflat Highway', lanes: 3, mult: 1.1, cans: [430, 540], night: false,
    mix: { car: 0.48, slow: 0.16, slick: 0.08, bump: 0.28 }, works: 0, slowSkin: 'lorry', slickSkin: 'oil', bumpSkin: 'weed',
    song: 'salt', note: 'Long and straight, but fuel cans are few. Tumbleweed rolls across.',
    look: { grass: '#f2d29b', grass2: '#e6b877', road: '#585260', edge: '#fff1d6', line: '#ffe08a', sky: '#ffd9a0', accent: '#e9724c' },
  },
  cliff: {
    name: 'Cliff Road', lanes: 3, mult: 1.15, cans: [320, 410], night: false,
    mix: { car: 0.5, slow: 0.16, slick: 0.22, bump: 0.12 }, works: 0, slowSkin: 'camper', slickSkin: 'puddle', bumpSkin: 'pothole',
    song: 'cliff', note: 'Sea spray leaves puddles on the bends. Brake before you hit one.',
    look: { grass: '#8fd36b', grass2: '#6dbb55', road: '#4b5563', edge: '#ffffff', line: '#ffffff', sky: '#a6e3ff', accent: '#2ec4b6', sea: '#2a9fd6' },
  },
  pines: {
    name: 'Pine Pass', lanes: 3, mult: 1.25, cans: [320, 400], night: false,
    mix: { car: 0.42, slow: 0.22, slick: 0.26, bump: 0.1 }, works: 0, slowSkin: 'logs', slickSkin: 'ice', bumpSkin: 'pothole',
    song: 'pines', note: 'Snow, log trucks and black ice. Brake for the ice.',
    look: { grass: '#eef6ff', grass2: '#d4e6f7', road: '#525a68', edge: '#ffffff', line: '#ffe08a', sky: '#dcecff', accent: '#5a8dee' },
  },
  motor: {
    name: 'The Motorway', lanes: 4, mult: 1.35, cans: [330, 420], night: false,
    mix: { car: 0.66, slow: 0.2, slick: 0.06, bump: 0.08 }, works: 0.5, slowSkin: 'lorry', slickSkin: 'oil', bumpSkin: 'pothole',
    song: 'motor', note: 'Four lanes, busy and quick, with roadworks. Pays the most.',
    look: { grass: '#7fbf5f', grass2: '#64a64b', road: '#454852', edge: '#ffe08a', line: '#ffffff', sky: '#c4e4ff', accent: '#ffb703' },
  },
  neon: {
    name: 'Neon Strip', lanes: 3, mult: 1.3, cans: [320, 400], night: true,
    mix: { car: 0.56, slow: 0.18, slick: 0.16, bump: 0.1 }, works: 0.35, slowSkin: 'bus', slickSkin: 'oil', bumpSkin: 'pothole',
    song: 'neon', note: 'Night in the city. Watch for tail lights and the hazard lamps.',
    look: { grass: '#2b2350', grass2: '#231c44', road: '#2c2c3a', edge: '#ff4fd8', line: '#7df9ff', sky: '#1a1236', accent: '#ff4fd8' },
  },
};

// The road atlas: towns in layers from home (0) to the coast (5), and the
// sixteen roads between them. Each road is a leg of the trip; its tier is its
// layer, so later legs are faster whichever way you go.
export const TOWNS = [
  { id: 'millbrook', name: 'Millbrook', layer: 0, x: 0.5, home: true, blurb: 'Home. The tank is full and the coast is calling.' },
  { id: 'haybridge', name: 'Haybridge', layer: 1, x: 0.27, blurb: 'Cider, a duck pond and one very slow tractor.' },
  { id: 'dustwell', name: 'Dustwell', layer: 1, x: 0.73, blurb: 'A diner, a windmill and a lot of sky.' },
  { id: 'kettlecombe', name: 'Kettlecombe', layer: 2, x: 0.3, blurb: 'Famous for its pies and its roundabout.' },
  { id: 'brightwater', name: 'Brightwater', layer: 2, x: 0.7, blurb: 'Rock pools, chips and a pier with a band.' },
  { id: 'pinecrest', name: 'Pinecrest', layer: 3, x: 0.27, blurb: 'Hot chocolate at the top of the pass.' },
  { id: 'ashford', name: 'Ashford Cross', layer: 3, x: 0.73, blurb: 'Every road in the country meets here.' },
  { id: 'gullhaven', name: 'Gullhaven', layer: 4, x: 0.3, blurb: 'Fishing boats and very bold gulls.' },
  { id: 'glimmerton', name: 'Glimmerton', layer: 4, x: 0.7, blurb: 'The city that never switches off.' },
  { id: 'lighthouse', name: 'Lighthouse Point', layer: 5, x: 0.5, end: true, blurb: 'The end of the road. You made it to the sea.' },
];
export const ROADS = [
  { id: 'r1', from: 'millbrook', to: 'haybridge', region: 'orchard', m: 1050 },
  { id: 'r2', from: 'millbrook', to: 'dustwell', region: 'salt', m: 1150 },
  { id: 'r3', from: 'haybridge', to: 'kettlecombe', region: 'orchard', m: 1150 },
  { id: 'r4', from: 'haybridge', to: 'brightwater', region: 'cliff', m: 1150 },
  { id: 'r5', from: 'dustwell', to: 'kettlecombe', region: 'motor', m: 1200 },
  { id: 'r6', from: 'dustwell', to: 'brightwater', region: 'salt', m: 1250 },
  { id: 'r7', from: 'kettlecombe', to: 'pinecrest', region: 'pines', m: 1250 },
  { id: 'r8', from: 'kettlecombe', to: 'ashford', region: 'motor', m: 1300 },
  { id: 'r9', from: 'brightwater', to: 'pinecrest', region: 'cliff', m: 1250 },
  { id: 'r10', from: 'brightwater', to: 'ashford', region: 'neon', m: 1250 },
  { id: 'r11', from: 'pinecrest', to: 'gullhaven', region: 'pines', m: 1350 },
  { id: 'r12', from: 'pinecrest', to: 'glimmerton', region: 'motor', m: 1400 },
  { id: 'r13', from: 'ashford', to: 'gullhaven', region: 'cliff', m: 1350 },
  { id: 'r14', from: 'ashford', to: 'glimmerton', region: 'neon', m: 1350 },
  { id: 'r15', from: 'gullhaven', to: 'lighthouse', region: 'cliff', m: 1450 },
  { id: 'r16', from: 'glimmerton', to: 'lighthouse', region: 'neon', m: 1450 },
];
export const townById = Object.fromEntries(TOWNS.map((t) => [t.id, t]));
export const roadById = Object.fromEntries(ROADS.map((r) => [r.id, r]));
export const roadsFrom = (townId) => ROADS.filter((r) => r.from === townId);
export const tierOf = (road) => townById[road.from].layer;

// Cars, each with one trait. Opened by postcards (towns you have reached).
export const CARS = [
  { id: 'pip', name: 'Pip', need: 0, trait: 'A nippy little hatchback. Good at everything.', body: '#ff4d4d', trim: '#ffd166', shape: 'hatch' },
  { id: 'buggy', name: 'Dune Buggy', need: 1, trait: 'Rides over potholes and tumbleweed without slowing.', body: '#ffb703', trim: '#2a9fd6', shape: 'buggy', noBump: true },
  { id: 'camper', name: 'Camper', need: 3, trait: 'A bigger tank (130), but it changes lane slowly.', body: '#7ae5c8', trim: '#fff7e8', shape: 'camper', tank: 130, laneMul: 0.8 },
  { id: 'roadster', name: 'Roadster', need: 5, trait: 'Faster at the top (+8%), but thirstier.', body: '#3a86ff', trim: '#ffffff', shape: 'roadster', vMul: 1.08, burn: 1.15 },
  { id: 'estate', name: 'Old Faithful', need: 7, trait: 'An estate built like a tank: four dents, not three.', body: '#8d6e63', trim: '#f4e7c5', shape: 'estate', dents: 4 },
  { id: 'comet', name: 'Comet', need: 9, trait: 'Drafts in half the time and slingshots further.', body: '#b46bff', trim: '#7df9ff', shape: 'coupe', draftMul: 1.6, boostMul: 1.4 },
];
export const carById = Object.fromEntries(CARS.map((c) => [c.id, c]));
export const DENTS = 3;

// One-line hints, each shown once, the first time it matters.
export const HINTS = {
  steer: 'Tap the left or right half to change lane.',
  brake: 'Hold the pedal at the bottom to brake.',
  fuel: 'Fuel burns by the second. Grab the cans!',
  fuelLow: 'Fuel is low: steer for a can.',
  slick: 'Slick ahead! Brake below the line on the dial, or go round.',
  skid: 'Too fast on a slick: you skid and can\'t steer for a moment.',
  draft: 'Tuck in behind a car to fill the slipstream...',
  sling: '...then pull out when it\'s full to slingshot past!',
  near: 'Near miss! String them together for a style bonus.',
  merge: 'A blinking car is about to move over.',
  works: 'Roadworks: one lane is always open.',
  bump: 'Bumps cost a little speed and fuel, never a dent.',
  night: 'Night: tail lights and hazard lamps show what\'s coming.',
  town: 'Each town fills your tank and mends every dent. Then pick the next road.',
};

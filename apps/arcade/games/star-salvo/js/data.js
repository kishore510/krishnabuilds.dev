// Every tuning table for Star Salvo. Pure data, no DOM: the rules (sim.js),
// the tests and the screens all read from here.

export const W = 360;                 // logical width; height follows the screen
export const H_MIN = 560, H_MAX = 760;
export const DT = 1 / 120;            // fixed simulation step

export const SHIP = {
  coreR: 3.5,        // the hit box: the glowing dot in the cockpit
  bodyR: 13,         // what pods and stardust touch
  grazeR: 21,        // a shot passing this close (but missing) is a graze
  maxV: 760,         // px/s; drag is near 1:1 but can't teleport through shots
  keyV: 250,         // keyboard speed
  focusV: 130,       // keyboard speed while holding Shift
  top: 0.42,         // the ship flies in the lower part: y >= H * top
  bottomPad: 34,
  invuln: 2.2,       // s after a hit
  clearR: 110,       // shots this close vanish when you're hit
};

export const SALVO = {
  need: 36,          // grazes to fill the meter
  killFill: 0.35,    // a kill adds this much meter
  damage: 14,        // to every enemy on screen
  invuln: 1.1,
  dustPts: 20,       // each shot turned to stardust
};

export const CHAIN = { window: 1.6, per: 6, max: 8 }; // mult = 1 + floor(chain / per), capped

// Weapons: three levels each. `shots` are [dx, angle(deg), speed]; `pierce`
// shots pass through what they hit.
export const WEAPONS = {
  pulse: { name: 'Pulse', color: '#7af0ff', levels: [
    { cd: 0.15, dmg: 1, shots: [[0, 0, 560]] },
    { cd: 0.13, dmg: 1, shots: [[-6, 0, 580], [6, 0, 580]] },
    { cd: 0.11, dmg: 1, shots: [[-7, 0, 600], [7, 0, 600], [-14, -6, 560], [14, 6, 560]] },
  ] },
  fan: { name: 'Fan', color: '#ffd166', levels: [
    { cd: 0.2, dmg: 1, shots: [[0, -13, 500], [0, 0, 520], [0, 13, 500]] },
    { cd: 0.18, dmg: 1, shots: [[0, -22, 480], [0, -11, 500], [0, 0, 520], [0, 11, 500], [0, 22, 480]] },
    { cd: 0.15, dmg: 1, shots: [[0, -26, 500], [0, -13, 520], [-5, 0, 540], [5, 0, 540], [0, 13, 520], [0, 26, 500]] },
  ] },
  lance: { name: 'Lance', color: '#ff7ad9', pierce: true, levels: [
    { cd: 0.32, dmg: 2, shots: [[0, 0, 700]] },
    { cd: 0.28, dmg: 2, shots: [[-8, 0, 720], [8, 0, 720]] },
    { cd: 0.24, dmg: 3, shots: [[-9, 0, 740], [0, 0, 760], [9, 0, 740]] },
  ] },
};

// Pods are dropped by gold carriers (and bosses). A weapon pod of the weapon
// you hold levels it up; another weapon swaps to it at the same level.
export const PODS = {
  pulse: { label: 'P', color: '#7af0ff', text: 'Pulse' },
  fan: { label: 'F', color: '#ffd166', text: 'Fan' },
  lance: { label: 'L', color: '#ff7ad9', text: 'Lance' },
  shield: { label: 'S', color: '#9dff8a', text: 'Shield' },
  repair: { label: '+', color: '#ff5d73', text: 'Repair' },
};

// Enemies. `r` is the hit circle. Behaviours:
//   drop   - now and then charges, then drops one slow aimed shot
//   dive   - leaves the formation on a swooping dive, firing a short fan
//   ring   - charges (glows), then bursts a ring of slow shots
//   beam   - drops to a firing spot, marks its column, then fires a beam
//   split  - breaks into two bloops when destroyed
//   carrier- carries a pod; leaves after `stay` s if it isn't shot down
export const ETYPES = {
  bloop:   { name: 'Bloop', hp: 1, r: 11, pts: 100, acts: ['drop'], body: '#ff6b8b', rim: '#ffd0dc' },
  swoop:   { name: 'Swoop', hp: 1, r: 11, pts: 150, acts: ['dive'], body: '#5ce1e6', rim: '#d6fbff' },
  shell:   { name: 'Shellnut', hp: 5, r: 14, pts: 300, acts: ['drop'], body: '#ffa94d', rim: '#ffe3c2', armor: true },
  spindle: { name: 'Spindle', hp: 3, r: 13, pts: 250, acts: ['ring'], body: '#b388ff', rim: '#efe3ff' },
  splitter:{ name: 'Splitter', hp: 3, r: 13, pts: 200, acts: ['drop'], body: '#7ee081', rim: '#e0ffd9', split: 'bloop' },
  lancer:  { name: 'Lancer', hp: 4, r: 13, pts: 300, acts: ['beam'], body: '#ff5d5d', rim: '#ffd6d6' },
  carrier: { name: 'Carrier', hp: 7, r: 15, pts: 500, acts: [], body: '#ffd23f', rim: '#fff4c2', carrier: true, stay: 9 },
};

// Enemy attack numbers (before difficulty and Deep Sky heat).
export const ATTACK = {
  charge: 0.45,              // s of glow before a drop, dive fan or ring
  shotV: 150,                // aimed drop speed
  diveFan: { n: 3, spread: 22, v: 165 },
  ring: { n: 10, v: 95, charge: 0.85 },
  beam: { charge: 1.05, dur: 0.6, w: 24, hold: 0.6 },
  maxShotV: 255,             // hard cap, whatever the heat
  maxShots: 240,             // enemy shots on screen at once
};

export const DIFF = {
  cadet: { name: 'Cadet', lives: 4, shotMul: 0.88, rateMul: 0.8, scoreMul: 1, note: '4 ships, gentler fire' },
  ace: { name: 'Ace', lives: 3, shotMul: 1.08, rateMul: 1.15, scoreMul: 1.5, note: '3 ships, faster fire, x1.5 score' },
};

// Extra ships at these scores.
export const EXTEND = [50000, 150000, 300000];

// Formation: slots on a grid that drifts and breathes.
export const FORM = { top: 74, rowGap: 32, colGap: 40, drift: 18, driftPeriod: 6.5 };

// Waves are rows of `type:count`, top row first. `act` is seconds between
// attacks once the formation is in, `max` how many attack at once, `carrier`
// how many gold carriers fly through (each drops a pod from `pods`).
export const SECTORS = [
  { id: 'cinder', name: 'Cinder Reach', song: 'cinder', boss: 'hullmaw', pods: ['fan', 'lance', 'shield'],
    blurb: 'Warm dust and slow fire. Learn to drift between the shots.',
    waves: [
      { rows: ['bloop:6', 'bloop:6'], act: 1.6, max: 2 },
      { rows: ['swoop:5', 'bloop:6', 'bloop:6'], act: 1.35, max: 2, carrier: 1 },
      { rows: ['shell:4', 'swoop:6', 'bloop:6'], act: 1.2, max: 3, carrier: 1 },
    ] },
  { id: 'glass', name: 'Glasswater', song: 'glass', boss: 'orrery', pods: ['fan', 'lance', 'pulse', 'shield'],
    blurb: 'Spindles burst into rings. Find the gap and slip through.',
    waves: [
      { rows: ['spindle:3', 'bloop:6', 'bloop:6'], act: 1.4, max: 2, carrier: 1 },
      { rows: ['swoop:6', 'spindle:4', 'bloop:6'], act: 1.2, max: 3, carrier: 1 },
      { rows: ['shell:4', 'spindle:4', 'swoop:6', 'bloop:6'], act: 1.05, max: 3, carrier: 1 },
    ] },
  { id: 'violet', name: 'Violet Shoals', song: 'violet', boss: 'twins', pods: ['fan', 'lance', 'pulse', 'shield', 'repair'],
    blurb: 'Lancers mark a red stripe before they fire. Step out of it.',
    waves: [
      { rows: ['lancer:2', 'splitter:5', 'bloop:6'], act: 1.1, max: 3, carrier: 1 },
      { rows: ['spindle:3', 'lancer:3', 'swoop:6', 'splitter:5'], act: 0.92, max: 3, carrier: 1 },
      { rows: ['shell:5', 'lancer:3', 'spindle:4', 'swoop:6'], act: 0.82, max: 4, carrier: 2 },
    ] },
  { id: 'corona', name: 'Corona Gate', song: 'corona', boss: 'corona', pods: ['fan', 'lance', 'pulse', 'shield', 'repair'],
    blurb: 'Everything at once, then the sun itself.',
    waves: [
      { rows: ['spindle:4', 'swoop:6', 'splitter:6', 'bloop:6'], act: 0.82, max: 4, carrier: 1 },
      { rows: ['lancer:4', 'shell:5', 'swoop:6', 'bloop:7'], act: 0.74, max: 4, carrier: 2 },
      { rows: ['shell:5', 'lancer:3', 'spindle:4', 'splitter:6', 'swoop:7'], act: 0.68, max: 5, carrier: 2 },
    ] },
];

// Past Corona Gate the run loops as Deep Sky: each loop adds heat.
export const DEEP = { name: 'Deep Sky', shotMul: 0.1, rateMul: 0.12, hpAdd: 1, maxHeat: 4 };

// Bosses. Each phase is a list of moves played in order, then repeated;
// `at` is the share of health where that phase starts. Moves:
//   fan    {n, spread, v, aim}   ring {n, v, rot}   spiral {arms, v, rate, dur, turn}
//   beam   {n, gap, charge, dur, w}   rain {n, v, dur}   summon {type, n}
//   rest   {dur}   lunge (Hullmaw: charges down at you, telegraphed)
export const BOSSES = {
  hullmaw: { name: 'Hullmaw', hp: 150, r: 44, pts: 8000, color: '#ff7b54', rim: '#ffd9c7', pod: 'fan',
    intro: 'A moon with a mouth. Its spray fans out from the jaw.',
    phases: [
      { at: 1, moves: [['fan', { n: 5, spread: 50, v: 135, aim: true }], ['rest', { dur: 0.9 }], ['fan', { n: 7, spread: 70, v: 125 }], ['rest', { dur: 1.1 }], ['summon', { type: 'bloop', n: 3 }], ['rest', { dur: 1.2 }]] },
      { at: 0.55, moves: [['fan', { n: 7, spread: 60, v: 140, aim: true }], ['rest', { dur: 0.6 }], ['lunge', {}], ['rest', { dur: 0.8 }], ['ring', { n: 12, v: 100 }], ['rest', { dur: 1.1 }]] },
    ] },
  orrery: { name: 'The Orrery', hp: 190, r: 34, pts: 12000, color: '#4cc9f0', rim: '#d0f4ff', pod: 'lance', orbs: 4, orbHp: 10, orbR: 13, orbDist: 66,
    intro: 'Its moons soak up your fire. Break them to reach the core.',
    phases: [
      { at: 1, moves: [['ring', { n: 12, v: 100 }], ['rest', { dur: 1.0 }], ['ring', { n: 12, v: 100, rot: 15 }], ['rest', { dur: 0.8 }], ['fan', { n: 3, spread: 18, v: 160, aim: true }], ['rest', { dur: 1.0 }]] },
      { at: 0.6, moves: [['spiral', { arms: 3, v: 105, rate: 7, dur: 3.2, turn: 95 }], ['rest', { dur: 1.2 }], ['fan', { n: 5, spread: 40, v: 150, aim: true }], ['rest', { dur: 0.9 }]] },
      { at: 0.25, moves: [['spiral', { arms: 4, v: 110, rate: 7, dur: 3.0, turn: -110 }], ['rest', { dur: 0.8 }], ['ring', { n: 16, v: 115 }], ['rest', { dur: 1.0 }]] },
    ] },
  twins: { name: 'Lantern Twins', hp: 140, r: 30, pts: 16000, color: '#c77dff', rim: '#f2dcff', pod: 'pulse', twin: true,
    intro: 'Two lanterns, one temper. Sink one and the other burns brighter.',
    phases: [
      { at: 1, moves: [['beam', { n: 2, gap: 120, charge: 1.1, dur: 0.6, w: 26 }], ['rest', { dur: 0.6 }], ['fan', { n: 5, spread: 44, v: 140, aim: true }], ['rest', { dur: 0.9 }], ['rain', { n: 14, v: 120, dur: 2.0 }], ['rest', { dur: 0.8 }]] },
      { at: 0.5, moves: [['beam', { n: 3, gap: 100, charge: 1.0, dur: 0.6, w: 26 }], ['rest', { dur: 0.5 }], ['ring', { n: 14, v: 115 }], ['rest', { dur: 0.6 }], ['fan', { n: 7, spread: 56, v: 150, aim: true }], ['rest', { dur: 0.9 }]] },
    ] },
  corona: { name: 'Corona', hp: 300, r: 48, pts: 25000, color: '#ffbe0b', rim: '#fff3c4', pod: 'repair',
    intro: 'The gate is a small angry sun. Its flares mark their lines first.',
    phases: [
      { at: 1, moves: [['spiral', { arms: 5, v: 100, rate: 6, dur: 3.0, turn: 70 }], ['rest', { dur: 1.0 }], ['beam', { n: 2, gap: 150, charge: 1.1, dur: 0.7, w: 28 }], ['rest', { dur: 0.6 }], ['fan', { n: 9, spread: 80, v: 135, aim: true }], ['rest', { dur: 1.0 }]] },
      { at: 0.6, moves: [['ring', { n: 20, v: 115 }], ['rest', { dur: 0.45 }], ['ring', { n: 20, v: 115, rot: 9 }], ['rest', { dur: 0.7 }], ['summon', { type: 'spindle', n: 2 }], ['beam', { n: 3, gap: 110, charge: 1.0, dur: 0.6, w: 26 }], ['rest', { dur: 1.0 }]] },
      { at: 0.3, moves: [['spiral', { arms: 6, v: 110, rate: 6, dur: 3.4, turn: -80 }], ['rest', { dur: 0.6 }], ['rain', { n: 18, v: 130, dur: 2.0 }], ['beam', { n: 2, gap: 170, charge: 1.0, dur: 0.7, w: 28 }], ['rest', { dur: 0.9 }]] },
    ] },
};

// One-line hints, shown the first time each thing matters (with slow-mo).
export const HINTS = {
  graze: 'Shots that brush past you charge SALVO. Only the dot in the cockpit can be hit.',
  salvo: 'SALVO is ready: tap the ⚡ button (or Space) to turn every shot into stardust.',
  carrier: 'Gold carriers hold a pod. Shoot them down before they leave.',
  pod: 'Same weapon pod: it levels up. A new one: swap weapon. A hit costs a level.',
  ring: 'Spindles glow, then burst a ring. Find the gap and slip through.',
  beam: 'A red stripe means a beam. Step out of the column.',
  boss: 'A boss! Watch its glow: every attack winds up first.',
  chain: 'Quick kills build a chain. The multiplier (and the music) climb with it.',
};

// Medals: earned once, kept forever. Each unlocks a perk to take into a run.
// `test(r)` reads the finished (or running) run's stats.
export const MEDALS = [
  { id: 'cinder', name: 'Ember Crossing', text: 'Clear Cinder Reach', perk: 'hull' },
  { id: 'graze', name: 'Close Shave', text: 'Graze 120 shots in one run', perk: 'static' },
  { id: 'chain', name: 'Full Chain', text: 'Reach a x8 chain', perk: 'fanstart' },
  { id: 'clean', name: 'Untouched', text: 'Beat a boss without being hit', perk: 'lancestart' },
  { id: 'dust', name: 'Stardust Storm', text: 'Turn 40 shots to stardust with one salvo', perk: 'wide' },
  { id: 'glass', name: 'Glass Breaker', text: 'Clear Glasswater', perk: 'magnet' },
  { id: 'violet', name: 'Lantern Snuffer', text: 'Clear Violet Shoals', perk: 'charge' },
  { id: 'deep', name: 'Into Deep Sky', text: 'Clear Corona Gate', perk: 'bounty' },
  { id: 'score', name: 'Six Figures', text: 'Score 100,000 in one run', perk: 'shield' },
];

export const PERKS = {
  none: { name: 'No perk', text: 'Fly as you are.' },
  hull: { name: 'Spare hull', text: 'Start with one more ship.' },
  static: { name: 'Static charge', text: 'Salvo meter starts half full, and refills half after each sector.' },
  fanstart: { name: 'Fan rack', text: 'Start with the Fan at level 2.' },
  lancestart: { name: 'Lance rack', text: 'Start with the Lance at level 2.' },
  wide: { name: 'Wide wake', text: 'Graze from 30% further away.' },
  magnet: { name: 'Lodestar', text: 'Pods and stardust drift to you.' },
  charge: { name: 'Quick capacitor', text: 'Salvo fills 25% faster.' },
  bounty: { name: 'Bounty', text: '+15% score.' },
  shield: { name: 'Bubble', text: 'Start with a shield.' },
};

// Starting later: a sector you have reached. You start with Pulse level 2
// (level 3 from sector 4) to make up for the pods you missed.
export const WARP = { weaponLevel: [1, 2, 2, 3] };

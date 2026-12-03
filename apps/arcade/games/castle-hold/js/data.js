// Every tuning table for Castle Hold. Pure data: no DOM, no canvas, so the
// rules (siege.js) and the tests read the same numbers the game plays with.

// ---------- the field (world units; the renderer scales to the screen) ----------
export const FIELD = {
  W: 1000,          // world width, wall on the left, the enemy comes from the right
  ground: 380,      // ground line
  wallX: 212,       // the wall's front face: enemies that reach it attack it
  spawnX: 1050,     // where enemies enter (just off the right edge)
  bombardX: 770,    // where bombards stop and shell the wall (out of every post's reach)
  dt: 1 / 60,       // fixed simulation step
};

// Posts: where defenders stand. `kind` says which defenders fit. Battlement
// and gallery posts shoot; yard posts are the melee skirmishers at the gate.
// `keep` posts only exist once that keep upgrade is built.
export const POSTS = [
  { id: 'b0', kind: 'bat', x: 44, y: 186 },
  { id: 'b1', kind: 'bat', x: 100, y: 186 },
  { id: 'b2', kind: 'bat', x: 176, y: 114 },
  { id: 'b3', kind: 'bat', x: 14, y: 138, keep: 'turret' },
  { id: 'g0', kind: 'gal', x: 128, y: 276 },
  { id: 'g1', kind: 'gal', x: 186, y: 276 },
  { id: 'y0', kind: 'yard', x: 252, y: 380 },
  { id: 'y1', kind: 'yard', x: 292, y: 380 },
  { id: 'y2', kind: 'yard', x: 332, y: 380 },
];
export const POST_KINDS = { bat: ['archer', 'gunner'], gal: ['cannon', 'gunner'], yard: ['spear', 'rider'] };

// ---------- defenders ----------
// Ranged: `range` from the post, `every` seconds between shots, `dmg`, `speed`
// of the shot. Cannon shells `splash`. Melee: hp, dmg, `every`, `reach` (how far
// out from its post it will go to meet something), `speed`.
export const UNITS = {
  archer: { name: 'Archer', cost: 50, kind: 'ranged', range: 430, every: 0.95, dmg: 12, speed: 640, shot: 'arrow', tip: 'Long reach, quick. Weak against armour.' },
  gunner: { name: 'Gunner', cost: 70, kind: 'ranged', range: 330, every: 1.5, dmg: 28, speed: 900, shot: 'ball', tip: 'Short reach, heavy hit. Punches through shields.' },
  cannon: { name: 'Cannon', cost: 100, kind: 'ranged', range: 540, every: 2.7, dmg: 34, speed: 420, shot: 'shell', splash: 48, minRange: 50, tip: 'Slow, splashes. Breaks rams and towers.' },
  spear: { name: 'Spear', cost: 60, kind: 'melee', hp: 70, dmg: 9, every: 0.8, reach: 70, speed: 60, brace: 2.2, tip: 'Holds the gate. Braces against riders.' },
  rider: { name: 'Rider', cost: 80, kind: 'melee', hp: 85, dmg: 14, every: 0.7, reach: 100, speed: 130, hunt: ['bombard'], huntReach: 620, tip: 'Rides out to silence bombards.', need: { garrison: 1 } },
};
export const MAX_LVL = 3;
export const LEVEL = { dmg: 0.35, range: 0.08, every: 0.1, hp: 0.3, cost: [0.8, 1.3] };
export const SELL_BACK = 0.6;

// ---------- the enemy ----------
// `armor` multiplies damage taken by the source (arrow, ball, shell, melee,
// volley, oil). `wallDps` is damage a second while hacking at the wall.
// `melee` / `every` is how hard it fights a yard defender.
export const FOES = {
  raider:   { name: 'Raider', hp: 34, speed: 42, wallDps: 3, melee: 7, every: 1.0, gold: 7, r: 12 },
  outrider: { name: 'Outrider', hp: 50, speed: 100, wallDps: 4, melee: 10, every: 0.9, gold: 11, r: 16, charge: { range: 80, wind: 0.7, dmg: 22 } },
  shield:   { name: 'Shieldwall', hp: 80, speed: 30, wallDps: 4, melee: 8, every: 1.1, gold: 12, r: 14, armor: { arrow: 0.35, ball: 1, shell: 1.4, volley: 0.5 } },
  ladder:   { name: 'Ladder crew', hp: 70, speed: 50, gold: 12, r: 14, armor: { arrow: 0.4, ball: 0.8, volley: 0.7 }, ladder: { rise: 1.9, climbers: 3, every: 2.4, climb: 3.2, dmg: 8 } },
  climber:  { name: 'Climber', hp: 22, speed: 0, gold: 3, r: 9 },
  ram:      { name: 'Ram', hp: 160, speed: 22, gold: 25, r: 30, armor: { arrow: 0.3, ball: 0.6, shell: 1.6, volley: 0.4, oil: 2.5, melee: 0.6 }, ram: { wind: 1.4, dmg: 16 }, unstoppable: true },
  tower:    { name: 'Siege tower', hp: 520, speed: 13, gold: 60, r: 40, armor: { arrow: 0.25, ball: 0.5, shell: 1.8, volley: 0.3, oil: 1.2, melee: 0.3, fire: 3.2 }, tower: { bridge: 2.2, dmg: 22, raiders: 4 }, unstoppable: true },
  bombard:  { name: 'Bombard', hp: 70, speed: 28, gold: 22, r: 18, armor: { melee: 1.4 }, bombard: { fuse: 1.3, flight: 1.5, every: 5, dmg: 9 }, melee: 5, every: 1.2 },
  warlord:  { name: 'Ironjaw', hp: 1400, speed: 16, gold: 150, r: 34, wallDps: 0, melee: 26, every: 1.4, armor: { arrow: 0.5, ball: 0.9, shell: 1.2, volley: 0.6, oil: 1.3 }, warlord: { horn: 9, wind: 1.5, rally: 4, speed: 1.5, guard: 0.6, smashWind: 2.0, smash: 30 } },
};
// how hard each defender hits each foe (on top of armour), so the counters read clearly
export const MATCH = {
  spear: { outrider: 1.6, raider: 1.0, shield: 0.8 },
  rider: { raider: 1.4, shield: 0.6, bombard: 1.5, ladder: 1.3 },
};

// ---------- your own tricks ----------
export const VOLLEY = { every: 16, delay: 0.9, radius: 60, dmg: 42, arrows: 26 };
export const OIL = { every: 22, delay: 0.45, from: 212, to: 300, dmg: 80 };
export const SHOVE = { time: 0.35 }; // the push, then the ladder topples

// ---------- the day: an upgrade tree bought with gold between nights ----------
export const TREE = {
  walls: [
    { id: 'thick', name: 'Thick walls', cost: 90, text: '+40 wall, and the wall mends 10 more each dawn' },
    { id: 'oil', name: 'Oil cauldron', cost: 150, text: 'Pour boiling oil on the gate (rams hate it)' },
    { id: 'iron', name: 'Iron gate', cost: 230, text: 'Rams, towers and Ironjaw hit 40% softer' },
  ],
  archery: [
    { id: 'long', name: 'Longbows', cost: 90, text: 'Archers reach 20% further' },
    { id: 'fire', name: 'Fire arrows', cost: 150, text: 'Archers burn through armour and siege towers' },
    { id: 'horn', name: 'War horn', cost: 230, text: 'Volleys recharge a third faster and hit harder' },
  ],
  garrison: [
    { id: 'stables', name: 'Stables', cost: 90, text: 'Riders can hold the gate yard' },
    { id: 'drill', name: 'Drill yard', cost: 150, text: 'Yard defenders have 40% more health' },
    { id: 'barracks', name: 'Barracks', cost: 230, text: 'Fallen yard defenders return at dawn, healed' },
  ],
};
export const BRANCHES = [['walls', 'Walls'], ['archery', 'Archery'], ['garrison', 'Garrison']];
export const REPAIR = { amount: 25, cost: 30 };
export const DAWN = { mend: 10, gold: 40, perNight: 10 };

// ---------- the keep: built with renown, kept between sieges ----------
export const KEEP = [
  { id: 'chest', name: 'War chest', cost: [40, 80, 140], text: '+30 gold at the start of a siege' },
  { id: 'mason', name: "Mason's lodge", cost: [50, 100, 160], text: '+20 wall' },
  { id: 'banners', name: 'Banners', cost: [60], text: 'Kills pay 10% more gold' },
  { id: 'bell', name: 'Alarm bell', cost: [90], text: 'Volleys recharge 20% faster, and start ready' },
  { id: 'veteran', name: 'Old guard', cost: [100], text: 'Every siege starts with a veteran archer on the walls' },
  { id: 'turret', name: 'West turret', cost: [120], text: 'A fourth battlement post' },
];
export const RENOWN = { perNight: 12, win: 40, flawless: 6 };

// ---------- seasons: the five sieges, each unlocked by holding the one before ----------
// Palettes feed the scenery; `hp`, `count`, `speed`, `gold` scale the enemy.
export const SEASONS = [
  { id: 'spring', name: 'Spring Siege', hp: 1, count: 1, speed: 1, gold: 1, renown: 1, weather: 'petals', song: 'spring',
    sky: ['#3a2a6e', '#b24f8a', '#ffb38a'], hills: ['#5b3f86', '#3f6e6a', '#2f5a3e'], grass: '#4f9a3a', earth: '#3a2416', tree: '#2d6a3a', accent: '#ff8fb8', moon: '#fff3c4' },
  { id: 'summer', name: 'Summer Siege', hp: 1.2, count: 1.15, speed: 1, gold: 1, renown: 1.4, weather: 'fireflies', song: 'summer',
    sky: ['#1f2f6e', '#c2485a', '#ffcf5a'], hills: ['#6a3f7a', '#8a6a2e', '#5a7a2a'], grass: '#7aa83a', earth: '#40281a', tree: '#3f7a2a', accent: '#ffe066', moon: '#fff7d6' },
  { id: 'autumn', name: 'Autumn Siege', hp: 1.4, count: 1.3, speed: 1, gold: 1.05, renown: 1.8, weather: 'leaves', song: 'autumn',
    sky: ['#2a1a4a', '#8a3a4a', '#ff9a4a'], hills: ['#5a2f5a', '#8a4a2a', '#a8642a'], grass: '#a8842e', earth: '#3a2010', tree: '#c0562a', accent: '#ff9f1c', moon: '#ffe0b0' },
  { id: 'winter', name: 'Winter Siege', hp: 1.65, count: 1.45, speed: 1.05, gold: 1.1, renown: 2.3, weather: 'snow', song: 'winter',
    sky: ['#0f1f4a', '#3a5a9a', '#9ad0ff'], hills: ['#2a3a6a', '#5a7aaa', '#dfefff'], grass: '#e8f4ff', earth: '#2a2a3a', tree: '#2f5a5a', accent: '#7ad7ff', moon: '#f0f8ff' },
  { id: 'blood', name: 'Blood Moon', hp: 1.9, count: 1.6, speed: 1.1, gold: 1.15, renown: 3, weather: 'embers', song: 'blood',
    sky: ['#1a0612', '#6a0f2a', '#e0402a'], hills: ['#3a0f2a', '#5a1a1a', '#2a1a1a'], grass: '#5a3a2a', earth: '#1a0a0a', tree: '#3a1a1a', accent: '#ff4d4d', moon: '#ff6a4a' },
];

// ---------- the seven nights of a siege ----------
// Groups are [start second, foe, count, gap seconds]. A season multiplies the
// counts (rounded); `extra` groups only join from that season on (index).
export const NIGHTS = [
  { name: 'First Torches', tip: 'Tap a glowing post on the wall to set an archer there.',
    groups: [[2, 'raider', 5, 2.4], [18, 'raider', 6, 1.8], [34, 'raider', 5, 1.4]],
    extra: [[1, [26, 'outrider', 2, 3]]] },
  { name: 'Riders at Dusk', tip: 'Spears at the gate brace against riders.',
    groups: [[2, 'raider', 6, 1.8], [14, 'outrider', 3, 2.5], [28, 'raider', 7, 1.4], [40, 'outrider', 4, 2]],
    extra: [[2, [30, 'shield', 3, 2]]] },
  { name: 'Ladders', tip: 'Tap a ladder to shove it off the wall.',
    groups: [[2, 'raider', 6, 1.6], [10, 'ladder', 2, 6], [26, 'outrider', 3, 2], [34, 'ladder', 3, 4], [44, 'raider', 6, 1.2]],
    extra: [[1, [20, 'shield', 2, 3]]] },
  { name: 'The Ram', tip: 'Cannon in the gallery break rams. Gunners help.',
    groups: [[2, 'shield', 3, 2.5], [8, 'raider', 6, 1.5], [20, 'ram', 1, 1], [30, 'ladder', 2, 5], [38, 'shield', 4, 2], [50, 'ram', 1, 1], [52, 'raider', 6, 1.2]],
    extra: [[2, [42, 'outrider', 4, 1.5]]] },
  { name: 'Guns in the Hills', tip: 'Bombards sit out of reach. Volley them, or send a rider.',
    groups: [[3, 'bombard', 2, 6], [6, 'raider', 8, 1.4], [20, 'outrider', 4, 1.8], [28, 'ladder', 2, 4], [36, 'shield', 4, 2], [46, 'bombard', 1, 1], [48, 'raider', 8, 1]],
    extra: [[1, [40, 'ram', 1, 1]]] },
  { name: 'The Tower', tip: 'Siege towers shrug off arrows. Cannon, fire arrows, oil.',
    groups: [[4, 'tower', 1, 1], [8, 'raider', 8, 1.5], [20, 'shield', 4, 2], [28, 'ladder', 3, 4], [38, 'ram', 1, 1], [44, 'outrider', 5, 1.5], [50, 'bombard', 1, 1], [56, 'raider', 8, 0.9]],
    extra: [[2, [30, 'bombard', 1, 1]], [3, [60, 'tower', 1, 1]]] },
  { name: 'Ironjaw', tip: 'When Ironjaw raises his horn, the host charges. Thin them before it sounds.',
    groups: [[2, 'raider', 10, 1.2], [10, 'warlord', 1, 1], [14, 'outrider', 6, 1.5], [24, 'ladder', 3, 4], [32, 'shield', 5, 1.8], [40, 'ram', 2, 8], [46, 'bombard', 2, 5], [56, 'raider', 12, 0.8]],
    extra: [[3, [36, 'tower', 1, 1]], [4, [64, 'outrider', 6, 1]]] },
];
// set pieces and new foes get a banner (and the first time ever, a hint card)
export const WARN = { tower: 'A SIEGE TOWER ROLLS IN', warlord: 'IRONJAW TAKES THE FIELD', ram: 'A RAM!', bombard: 'GUNS IN THE HILLS' };
export const HINTS = {
  raider: 'Raiders hack at the wall. Archers and spears stop them.',
  outrider: 'Outriders lower their lances before they charge. Spears brace and hit them twice as hard.',
  shield: 'A shieldwall laughs at arrows. Gunners and cannon go straight through.',
  ladder: 'Ladder crews raise a ladder against the wall. Tap it to shove it off before they climb!',
  ram: 'A ram pulls back before every blow. Cannon, gunners and boiling oil break it.',
  bombard: 'Bombards stop out of reach and lob shells (watch the fuse). Use the VOLLEY, or build Stables and send a rider.',
  tower: 'A siege tower drops a bridge at the wall and spills raiders. Cannon and fire arrows bring it down.',
  warlord: 'Ironjaw raises his horn before the host charges. Volley the crowd around him.',
  volley: 'Your VOLLEY is ready: tap it, then tap the field to rain arrows there.',
  oil: 'Your oil cauldron is ready: OIL scalds everything at the gate.',
};

// ---------- difficulty knobs that are not seasons ----------
export const START = { gold: 150, wall: 200 };
export const SCORE = { kill: 1 };

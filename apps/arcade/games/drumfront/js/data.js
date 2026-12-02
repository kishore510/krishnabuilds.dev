// Drumfront tuning tables. Pure data: no DOM, safe to import from node tests.

export const BPM = 120;
export const BEAT = 60 / BPM;
export const WIN_PERFECT = 0.07; // seconds either side of a beat
export const WIN_GOOD = 0.14;
export const FRENZY_AT = 6;      // combo that lights FRENZY (War drum perk lowers it)
export const GROUND = 362;       // logical y of the ground line (canvas is 450 tall)
export const START_X = 260;

export const DRUMS = {
  dum: { name: 'DUM', color: '#ff6b3d' },
  tak: { name: 'TAK', color: '#ffc83d' },
  ring: { name: 'RING', color: '#2ed3c6' },
};

// Each command is unique by its first two drums, so the tribe can react early
// (shields brace on GUARD's first RING; RETREAT is the only DUM-DUM).
export const CMDS = {
  march:   { name: 'MARCH',   seq: ['dum', 'tak', 'dum', 'tak'],   color: '#7ae582', chant: [['o', 0], ['e', 3], ['o', 0], ['e', 5]], help: 'Step forward' },
  strike:  { name: 'STRIKE',  seq: ['tak', 'tak', 'dum', 'dum'],   color: '#ff4d6d', chant: [['a', 7], ['a', 7], ['o', 3], ['o', 0]], help: 'Attack whatever is in range' },
  guard:   { name: 'GUARD',   seq: ['ring', 'dum', 'ring', 'dum'], color: '#4cc9f0', chant: [['u', 0], ['o', 3], ['u', 0], ['o', 3]], help: 'Shields up; they brace on the first RING' },
  retreat: { name: 'RETREAT', seq: ['dum', 'dum', 'ring', 'ring'], color: '#c77dff', chant: [['i', 7], ['i', 5], ['a', 3], ['a', 0]], help: 'Leap back and dodge everything, archers fire as you go' },
  rally:   { name: 'RALLY',   seq: ['tak', 'ring', 'tak', 'ring'], color: '#ffbe0b', chant: [['e', 5], ['a', 7], ['e', 5], ['a', 10]], help: 'Heal, and the next STRIKE hits double with fire' },
};
export const CMD_ORDER = ['march', 'strike', 'guard', 'retreat', 'rally'];

// gear[t] = [name, multiplier]; shield and brute gear adds health, the rest damage (mender: healing).
export const CLASSES = {
  shield: { name: 'Shieldbearer', hp: 44, dmg: 7, range: 115, melee: true, color: '#ff8c42', dark: '#c4541d', belly: '#ffd3a8',
    blurb: 'Front line. Braces hardest on GUARD.', gear: [['Wicker shield', 1], ['Hide shield', 1.3], ['Bone shield', 1.6], ['Ember shield', 2]] },
  spear: { name: 'Spear-thrower', hp: 26, dmg: 8, range: 300, color: '#ffd23f', dark: '#d39b00', belly: '#fff1b3',
    blurb: 'Throws a spear on every STRIKE.', gear: [['Wood spear', 1], ['Flint spear', 1.3], ['Bone spear', 1.65], ['Ember spear', 2.1]] },
  archer: { name: 'Archer', hp: 20, dmg: 4, range: 430, color: '#3ddc97', dark: '#16a06a', belly: '#c9ffe6',
    blurb: 'Longest reach. Two arrows a volley.', gear: [['Reed bow', 1], ['Hide bow', 1.3], ['Bone bow', 1.65], ['Ember bow', 2.1]] },
  brute: { name: 'Brute', hp: 62, dmg: 17, range: 95, melee: true, color: '#e85d75', dark: '#a4243b', belly: '#ffc2cc',
    blurb: 'Huge club, short reach. Smashes armour.', gear: [['Log club', 1], ['Stone club', 1.3], ['Bone club', 1.65], ['Ember club', 2.1]] },
  mender: { name: 'Mender', hp: 24, dmg: 3, range: 260, color: '#9b8cff', dark: '#5f4bd1', belly: '#e3ddff',
    blurb: 'Heals the hurt on RALLY and GUARD.', gear: [['Twig staff', 1], ['Hide staff', 1.3], ['Bone staff', 1.6], ['Ember staff', 2]] },
};
export const CLASS_ORDER = ['shield', 'brute', 'spear', 'archer', 'mender'];
export const DEFAULT_SQUAD = ['shield', 'shield', 'spear', 'spear', 'spear', 'archer', 'archer'];
export const BASE_SLOTS = 7;
export const GEAR_COST = [null, { amber: 20, hide: 2 }, { amber: 45, hide: 2, bone: 3 }, { amber: 90, bone: 4, ember: 2 }];
export const GEAR_TINT = ['#8a5a2b', '#9aa5b1', '#f1e3c6', '#ff7b00'];

export const PERKS = [
  { id: 'banner', name: 'Tribe banner', max: 3, cost: (l) => 40 + l * 40, text: () => 'One more warrior in the squad' },
  { id: 'drum', name: 'Bigger war drum', max: 2, cost: (l) => 50 + l * 60, text: () => 'FRENZY lights one combo sooner' },
  { id: 'herbs', name: 'Healing herbs', max: 3, cost: (l) => 25 + l * 25, text: () => 'RALLY heals 10% more' },
  { id: 'whet', name: 'Whetstone', max: 3, cost: (l) => 30 + l * 30, text: () => 'All damage +10%' },
];

// Enemies. every = beats between attacks once in reach; atk.tele = beats of warning.
// kind: front (first warrior), front3, all, random, random3. heavy attacks are the
// ones worth a GUARD or RETREAT; `crush` attacks only halve under GUARD.
export const ETYPES = {
  barricade: { hp: 34, w: 44, h: 74, amber: 3 },
  burrling:  { hp: 13, w: 30, h: 30, speed: 14, aggro: 430, reach: 40, every: 4, atk: { tele: 2, dmg: 4, kind: 'front' }, amber: 2 },
  spitter:   { hp: 16, w: 30, h: 38, speed: 10, aggro: 420, keep: 190, range: 250, every: 6, atk: { tele: 3, dmg: 5, kind: 'random', shot: 'spit' }, amber: 3 },
  thornback: { hp: 60, w: 74, h: 58, speed: 8, aggro: 400, reach: 60, every: 6, atk: { tele: 6, dmg: 15, kind: 'front3', heavy: true }, amber: 8 },
  hornshell: { hp: 46, w: 56, h: 44, speed: 9, aggro: 420, reach: 46, every: 5, armor: 0.3, atk: { tele: 2, dmg: 7, kind: 'front' }, amber: 7 },
  tower:     { hp: 64, w: 62, h: 130, range: 400, every: 6, atk: { tele: 6, dmg: 9, kind: 'random', heavy: true, shot: 'rock' }, amber: 6 },
  glider:    { hp: 14, w: 36, h: 26, air: 150, speed: 20, aggro: 520, keep: 110, range: 160, every: 6, atk: { tele: 4, dmg: 7, kind: 'random', dive: true }, amber: 4 },
  slide:     { hp: 1, w: 10, h: 0, hidden: true, range: 260, every: 1, atk: { tele: 6, dmg: 13, kind: 'all', heavy: true, crush: true }, once: true },
  tuskhog:   { hp: 26, w: 52, h: 38, prey: true, flee: 70, spook: 270, amber: 2, loot: { hide: [1, 2] } },
  longneck:  { hp: 90, w: 80, h: 130, prey: true, flee: 30, spook: 0, reach: 60, every: 3, atk: { tele: 2, dmg: 8, kind: 'front' }, amber: 5, loot: { bone: [2, 3], hide: [1, 1] } },
  bramble:   { hp: 1000, w: 150, h: 140, boss: true, range: 420, every: 4, amber: 60, loot: { ember: [2, 2] } },
  stormmaw:  { hp: 1500, w: 170, h: 150, boss: true, range: 440, every: 4, amber: 100, loot: { ember: [3, 3] } },
};
export const BOSS_MOVES = {
  bramble: {
    charge: { tele: 6, dmg: 19, kind: 'front3', heavy: true, name: 'charge', weight: 2 },
    thorns: { tele: 6, dmg: 9, kind: 'all', heavy: true, name: 'thorns', weight: 2 },
    stomp: { tele: 2, dmg: 8, kind: 'front', name: 'stomp', weight: 2 },
  },
  stormmaw: {
    flop: { tele: 6, dmg: 24, kind: 'all', heavy: true, crush: true, name: 'flop', weight: 2 },
    croak: { tele: 6, dmg: 11, kind: 'random3', heavy: true, name: 'croak', weight: 2 },
    tongue: { tele: 2, dmg: 10, kind: 'front', name: 'tongue', weight: 2 },
    summon: { tele: 4, dmg: 0, kind: 'none', name: 'summon', weight: 1 },
  },
};

// weather: motes | pollen | fireflies | wind | embers | rain | petals
export const THEMES = {
  dawn:   { sky: ['#ff7a2f', '#ffa53d', '#ffe08a'], sun: '#fff4c9', far: '#ff9a52', mid: '#f0662e', near: '#d24a2a', ground: '#3b1235', rim: '#ff9a52', path: '#5a1f4a', trees: 'acacia', weather: 'motes' },
  meadow: { sky: ['#ffb703', '#ffd166', '#fff3b0'], sun: '#ffffff', far: '#f4c95d', mid: '#e09f3e', near: '#9e5e1a', ground: '#2f1b0c', rim: '#ffd166', path: '#4a2c12', trees: 'baobab', weather: 'pollen' },
  lime:   { sky: ['#8fd61f', '#ccf24f', '#fbffc4'], sun: '#ffffff', far: '#9bd84a', mid: '#62b532', near: '#3a9136', ground: '#173b2c', rim: '#b8f05a', path: '#22513c', trees: 'shroom', weather: 'fireflies' },
  boss:   { sky: ['#5a189a', '#c9184a', '#ff8c42'], sun: '#ffd6a5', far: '#9d4edd', mid: '#7b2cbf', near: '#5a189a', ground: '#14061f', rim: '#c77dff', path: '#26103a', trees: 'thorn', weather: 'embers' },
  teal:   { sky: ['#10b7c9', '#56d9cf', '#e0fff4'], sun: '#fffbe0', far: '#3cc6c0', mid: '#1f9ea6', near: '#167a8c', ground: '#1a1840', rim: '#7ff0e0', path: '#2a2860', trees: 'spire', weather: 'wind' },
  sky:    { sky: ['#ff8fab', '#ffc2d1', '#fff0f3'], sun: '#ffffff', far: '#f7a1c4', mid: '#c77dff', near: '#9d4edd', ground: '#2d1047', rim: '#ffc2d1', path: '#40185f', trees: 'spire', weather: 'petals' },
  golden: { sky: ['#f77f00', '#fcbf49', '#eae2b7'], sun: '#fffbe6', far: '#e9a23b', mid: '#c86b1a', near: '#8c4510', ground: '#2a1408', rim: '#fcbf49', path: '#4a260e', trees: 'baobab', weather: 'pollen' },
  sunset: { sky: ['#ff3d7f', '#ff7a5a', '#ffd166'], sun: '#fff0b8', far: '#f2678a', mid: '#d6457a', near: '#a52f6b', ground: '#2b0b2f', rim: '#ff9fb4', path: '#4a1450', trees: 'acacia', weather: 'embers' },
  storm:  { sky: ['#14213d', '#3a0ca3', '#7209b7'], sun: '#e0e7ff', far: '#3f37c9', mid: '#2b2d80', near: '#1d1b5c', ground: '#0b0a1f', rim: '#7b8cff', path: '#1b1840', trees: 'thorn', weather: 'rain', night: true },
};

// type: march (reach the totem), hunt (reach the totem, prey drop materials), boss.
// unlockCmd / unlockClass are granted when the mission is first cleared... except
// commands, which a mission's own `cmds` list already includes.
export const MISSIONS = [
  { id: 'sunrise', name: 'Sunrise Trail', type: 'march', theme: 'dawn', song: 'savanna', cmds: ['march', 'strike'], goal: 2350, map: [0.09, 0.7],
    text: 'The tribe wakes. Drum them down the trail, smash the stake walls and chase off the burrlings.',
    tip: 'Drum on the beat, let the tribe chant back, then drum again straight away. Unbroken, that is a combo.',
    ents: [['barricade', 720], ['burrling', 1180], ['burrling', 1240], ['barricade', 1700], ['burrling', 1760], ['burrling', 1820], ['burrling', 1880]] },
  { id: 'tusk', name: 'Tusk Meadow', type: 'hunt', theme: 'meadow', song: 'meadow', cmds: ['march', 'strike'], goal: 2700, map: [0.19, 0.4],
    text: 'A hunt! Tuskhogs graze the meadow. They bolt when you get close, so march in and strike fast. Their hides make better gear at the forge.',
    tip: 'Hunts can be replayed any time for more hide.', unlockNote: 'The forge is open: better gear for every class.',
    ents: [['tuskhog', 760], ['tuskhog', 1120], ['tuskhog', 1180], ['burrling', 1500], ['tuskhog', 1760], ['tuskhog', 2100], ['tuskhog', 2160]] },
  { id: 'hollow', name: 'Thorn Hollow', type: 'march', theme: 'lime', song: 'hollow', cmds: ['march', 'strike', 'guard'], goal: 2950, map: [0.29, 0.68], unlockClass: 'brute',
    text: 'Thornbacks guard the hollow, and spitters lob goo from behind. When red pips count down over an enemy, drum GUARD.',
    tip: 'Your shields brace the moment you play the first RING.',
    ents: [['burrling', 760], ['burrling', 820], ['thornback', 1300], ['spitter', 1420], ['barricade', 1820], ['burrling', 1880], ['burrling', 1930], ['thornback', 2380], ['spitter', 2470]] },
  { id: 'bramble', name: 'The Bramblehorn', type: 'boss', theme: 'boss', song: 'boss', cmds: ['march', 'strike', 'guard'], map: [0.39, 0.36],
    text: 'The great thorn beetle blocks the pass. Read its charges and its thorn rain, and keep the beat.',
    tip: 'It hits harder below half health. GUARD whenever the red pips appear.',
    ents: [['burrling', 620], ['burrling', 680], ['bramble', 1050]] },
  { id: 'ridge', name: 'Slinger Ridge', type: 'march', theme: 'teal', song: 'ridge', cmds: ['march', 'strike', 'guard', 'retreat'], goal: 3200, map: [0.5, 0.64], wind: 0.25,
    text: 'Watchtowers sling rocks, and the cliffs shed boulders. GUARD only halves a rockslide: RETREAT dodges it completely.',
    tip: 'Wind blows along the ridge. A tailwind carries arrows further.',
    ents: [['burrling', 700], ['tower', 1250], ['burrling', 1310], ['slide', 1700], ['thornback', 1950], ['barricade', 2380], ['tower', 2470], ['slide', 2700], ['burrling', 2760]] },
  { id: 'cliffs', name: 'Glider Cliffs', type: 'march', theme: 'sky', song: 'cliffs', cmds: ['march', 'strike', 'guard', 'retreat', 'rally'], goal: 3300, map: [0.59, 0.33], wind: 0.2, unlockClass: 'mender',
    text: 'Gliders swoop from the clouds. Shields and clubs can’t reach them, so lean on spears and arrows. Learn RALLY to heal up.',
    tip: 'RALLY then STRIKE sets your weapons alight for double damage.',
    ents: [['glider', 900], ['burrling', 1000], ['glider', 1500], ['spitter', 1600], ['glider', 1650], ['tower', 2200], ['glider', 2350], ['thornback', 2700], ['glider', 2800]] },
  { id: 'flats', name: 'Longneck Flats', type: 'hunt', theme: 'golden', song: 'meadow', cmds: ['march', 'strike', 'guard', 'retreat', 'rally'], goal: 3000, map: [0.69, 0.66],
    text: 'Longnecks roam the flats: huge, slow and strong enough to kick back. Their bones make the best gear.',
    tip: 'Longnecks only kick when you are right under them.',
    ents: [['tuskhog', 700], ['longneck', 1150], ['tuskhog', 1600], ['tuskhog', 1650], ['longneck', 2100], ['spitter', 2300], ['longneck', 2600]] },
  { id: 'plain', name: 'Ember Plain', type: 'march', theme: 'sunset', song: 'plain', cmds: ['march', 'strike', 'guard', 'retreat', 'rally'], goal: 3700, map: [0.79, 0.35],
    text: 'Hornshells wear armour that shrugs off spears. Break it with brutes, or with a fire STRIKE after RALLY.',
    tip: 'Armour takes a third of normal damage; fire and clubs ignore it.',
    ents: [['burrling', 640], ['hornshell', 1000], ['spitter', 1100], ['thornback', 1500], ['tower', 1900], ['hornshell', 2300], ['hornshell', 2360], ['slide', 2700], ['barricade', 3000], ['tower', 3150], ['glider', 3200]] },
  { id: 'storm', name: 'Stormmaw', type: 'boss', theme: 'storm', song: 'storm', cmds: ['march', 'strike', 'guard', 'retreat', 'rally'], map: [0.9, 0.62],
    text: 'The storm toad rules the last valley. Its belly-flop crushes shields: RETREAT from it. Everything else, GUARD.',
    tip: 'Watch for the flop: it leaps off the top of the screen first.',
    ents: [['hornshell', 650], ['spitter', 720], ['stormmaw', 1150]] },
];
export const TRIAL = { id: 'trial', name: 'Drum Trial', type: 'trial', cmds: ['march', 'strike', 'guard', 'retreat', 'rally'], unlockAfter: 3, map: [0.12, 0.2],
  text: 'Endless waves on an endless road. How far can the tribe march before it falls?' };
export const TRIAL_THEMES = ['dawn', 'lime', 'teal', 'sunset', 'sky', 'golden', 'boss', 'storm'];
export const TRIAL_SONGS = ['savanna', 'hollow', 'ridge', 'plain', 'cliffs', 'meadow', 'boss', 'storm'];

export const VETERAN = { hp: 1.6, dmg: 1.4, loot: 2 };

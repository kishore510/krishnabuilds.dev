// Every tuning table for Trebuchet, pure data. The board is 7 tiles wide and
// 10 tall; the host comes from the top, your castle sits at the bottom.
export const COLS = 7, ROWS = 10;

// Tiles. `walk` is the move cost (0 = nobody walks it), `hp` makes it a
// structure, `perch` lets your squads stand on it (wall walks), `wall` marks
// what ladder crews and belfries go for.
export const TILES = {
  grass: { ch: '.', walk: 1 },
  road: { ch: ',', walk: 1 },
  forest: { ch: 'f', walk: 2 },
  water: { ch: '~', walk: 0, water: true },
  rock: { ch: '^', walk: 0 },
  bridge: { ch: '=', walk: 1 },
  court: { ch: '_', walk: 1 },
  rubble: { ch: 'r', walk: 1 },
  wall: { ch: '#', hp: 2, perch: true, wall: true, name: 'Wall' },
  tower: { ch: 'T', hp: 3, perch: true, wall: true, tower: true, name: 'Tower' },
  gate: { ch: 'G', hp: 3, perch: true, gate: true, name: 'Gate' },
  keep: { ch: 'K', hp: 4, keep: true, name: 'Keep' },
  house: { ch: 'H', hp: 1, name: 'House' },
  granary: { ch: 'B', hp: 2, name: 'Granary' },
  treb: { ch: 't', hp: 2, name: 'Trebuchet' },
  stakes: { ch: 's', hp: 1, name: 'Stakes' },
};
export const CH = Object.fromEntries(Object.entries(TILES).map(([k, v]) => [v.ch, k]));

// Your squads. Each can move once and act once a turn, in either order.
export const SQUADS = {
  archer: { name: 'Archers', hp: 2, move: 3, range: 2, dmg: 1, act: 'Shoot', text: 'Shoot a foe up to 2 tiles away (3 from a tower).' },
  pike: { name: 'Pikes', hp: 3, move: 3, dmg: 1, act: 'Shove', text: 'Hit a foe next to them and shove it back a tile. A shoved foe loses its turn; shoved into water, it drowns.' },
  mason: { name: 'Masons', hp: 2, move: 3, act: 'Build', text: 'Mend a wall, raise rubble back into wall, or drive stakes into open ground next to them.' },
};

// The host. `dmg` is what a blow does to a squad, `wreck` to a wall or
// building (defaults to dmg). `ai` picks how it plans its turn; `wood` burns twice as hard;
// `heavy` can't be shoved; `engine` counts for the engines oath.
export const FOES = {
  raider: { name: 'Raider', hp: 3, move: 2, dmg: 2, wreck: 2, ai: 'walk', text: 'Marches on the keep and hacks through whatever stands in the way.' },
  outrider: { name: 'Outrider', hp: 1, move: 4, dmg: 1, wreck: 1, ai: 'walk', text: 'Fast and frail: covers four tiles a turn.' },
  bowman: { name: 'Bowman', hp: 2, move: 2, dmg: 1, wreck: 0, ai: 'shoot', range: 3, text: 'Stops 3 tiles off and shoots the squad on the marked tile. Step off it and the arrow misses.' },
  pavise: { name: 'Pavise', hp: 4, move: 2, dmg: 2, wreck: 2, ai: 'walk', arrowproof: true, text: 'Hides behind a tall shield. Arrows do nothing: use pikes or stones.' },
  scaler: { name: 'Ladder crew', hp: 3, move: 2, dmg: 1, wreck: 1, ai: 'scale', text: 'Goes for a wall and climbs over it into your courtyard. A squad on that wall stops the climb.' },
  ram: { name: 'Ram', hp: 5, move: 1, dmg: 2, wreck: 3, ai: 'ram', wood: true, engine: true, text: 'Rolls for the nearest gate and hits it for 3.' },
  mangonel: { name: 'Mangonel', hp: 3, move: 1, dmg: 2, ai: 'lob', range: 5, wood: true, engine: true, text: 'Sets up 5 tiles out and lobs a rock at the marked tile. Move out of the way, or stone it.' },
  belfry: { name: 'Belfry', hp: 6, move: 1, dmg: 2, ai: 'dock', wood: true, engine: true, heavy: true, text: 'A rolling tower. Once against a wall it drops a raider inside every turn, unless a squad holds that wall.' },
  thunder: { name: 'Old Thunder', hp: 8, move: 0, dmg: 3, ai: 'bombard', engine: true, heavy: true, boss: true, text: 'A great bombard. It loads for a turn, then blasts three tiles for 3. A stone in its mouth spoils the shot.' },
};

// Trebuchet ammunition. Stones are endless; the others come in charges per siege.
export const AMMO = {
  stone: { name: 'Stone', dmg: 2, text: 'Hits one tile hard.' },
  scatter: { name: 'Scatter', dmg: 1, text: 'Hits the tile and the four around it for 1.' },
  fire: { name: 'Fire pot', dmg: 1, burn: 2, text: 'Sets five tiles alight for two turns. Wood burns double.' },
};
export const TREB_MIN = 3; // the arm can't drop anything closer than this

// Works open as you earn seals (one for holding a siege, one per oath kept).
export const WORKS = [
  { id: 'scatter', seals: 2, name: 'Scatter shot', text: 'Two scatter loads in every siege.' },
  { id: 'counter', seals: 5, name: 'Iron counterweight', text: 'Stones hit for 3.' },
  { id: 'fire', seals: 8, name: 'Fire pots', text: 'Two fire pots in every siege.' },
  { id: 'longbow', seals: 11, name: 'Yew longbows', text: 'Archers reach one tile further.' },
  { id: 'masonry', seals: 14, name: 'Dressed stone', text: 'Towers and gates start one stronger.' },
  { id: 'cellars', seals: 18, name: 'Deep cellars', text: 'The keep can take one more blow.' },
  { id: 'crew', seals: 22, name: 'Second crew', text: 'One more scatter load and fire pot each siege.' },
];

export const OATHS = {
  noLoss: 'No squad falls',
  walls: 'No wall, tower or gate falls',
  sealed: 'No foe sets foot inside',
  keep: 'The keep takes no damage',
  granary: 'Every granary stands',
  houses: 'Every house stands',
  engines: 'Destroy every engine',
  treb: 'The trebuchet never takes a hit',
  thunder: 'Silence Old Thunder',
};

// Looks per region: ground, accents, weather and song.
export const REGIONS = {
  meadow: { grass: '#7cc45a', grass2: '#6bb44d', dirt: '#d9a55b', water: '#3fa7d6', forest: '#2f7d4a', rock: '#9a8f86', stone: '#d8cbb6', court: '#e3c48f', sky: '#9fe0ff', weather: 'petals', song: 'meadow' },
  autumn: { grass: '#b9b14a', grass2: '#a9a03c', dirt: '#d98d4b', water: '#3d8fc4', forest: '#c4562c', rock: '#8f8278', stone: '#dccbb0', court: '#e6c08a', sky: '#ffd2a1', weather: 'leaves', song: 'autumn' },
  marsh: { grass: '#6fa86a', grass2: '#5e9a5c', dirt: '#b89466', water: '#3d8f8a', forest: '#2e6b52', rock: '#7f8a84', stone: '#cbc8b4', court: '#d6c597', sky: '#bfe3d2', weather: 'mist', song: 'marsh' },
  coast: { grass: '#8fca6a', grass2: '#7fbd5c', dirt: '#e2bd7a', water: '#2b86d1', forest: '#2f7d5a', rock: '#a69a8c', stone: '#e3d6bd', court: '#efd39b', sky: '#a8e6ff', weather: 'gulls', song: 'coast' },
  snow: { grass: '#e7eef5', grass2: '#d6e2ee', dirt: '#b8a594', water: '#5aa7d8', forest: '#3d6b6a', rock: '#8d8a9c', stone: '#cfcadb', court: '#d9d2c8', sky: '#c9dcf2', weather: 'snow', song: 'snow' },
  ember: { grass: '#8c6a4a', grass2: '#7c5c40', dirt: '#c9773e', water: '#d9542b', forest: '#4a3a3a', rock: '#5a4a4f', stone: '#b9a99a', court: '#c8a77a', sky: '#ff9a6b', weather: 'embers', song: 'ember' },
};

// The Chronicle: ten sieges. Maps are 10 rows of 7 tiles (see TILES.ch).
// `squads` are [type, x, y]; `waves[turn]` lists foes that arrive at the
// start of that turn as [type, x] (top row) or [type, x, y].
export const SIEGES = [
  {
    id: 'millbrook', name: 'Millbrook', region: 'meadow', hold: 6, keep: 5,
    blurb: 'A mill town and its little castle. Raiders only: learn how a turn works.',
    map: ['...,...', '.f.,.f.', '...,...', 'f..,..f', '...,...', '.^.,.^.', '#T#G#T#', '_______', '_t_K_H_', '_______'],
    squads: [['archer', 1, 6], ['pike', 3, 7]],
    waves: { 1: [['raider', 2], ['raider', 4]], 2: [['raider', 1], ['raider', 5]], 3: [['raider', 3], ['raider', 2]], 4: [['raider', 0]], 5: [['raider', 2], ['raider', 4]] },
    oaths: ['noLoss', 'keep'],
  },
  {
    id: 'hollowgate', name: 'Hollow Gate', region: 'meadow', hold: 7, keep: 4,
    blurb: 'Ladder crews will try to climb your walls. A squad standing on a wall keeps it shut.',
    map: ['.,.....', '.,..f..', '.,,,...', 'f..,..f', '...,...', '..f,.^.', 'T##G##T', '_______', '_H_K_t_', '__B____'],
    squads: [['archer', 0, 6], ['archer', 6, 6], ['pike', 3, 7]],
    waves: { 1: [['raider', 1], ['scaler', 5]], 2: [['bowman', 3], ['scaler', 0]], 3: [['scaler', 6], ['raider', 2]], 4: [['bowman', 1], ['raider', 5], ['scaler', 3]], 5: [['scaler', 1], ['scaler', 5]], 6: [['raider', 2], ['bowman', 4]] },
    oaths: ['sealed', 'granary'],
  },
  {
    id: 'ashford', name: 'Ashford Bridge', region: 'autumn', hold: 7, keep: 4,
    blurb: 'A moat with three bridges, and rams on the road. Anything shoved into the water drowns.',
    map: ['...,...', '.f.,.f.', '...,...', 'f..,..f', '=~~=~~=', '...,...', '#T#G#T#', '_______', '_t_K_H_', 'H_____B'],
    squads: [['archer', 1, 6], ['archer', 5, 6], ['pike', 3, 7]],
    waves: { 1: [['raider', 2], ['raider', 4], ['bowman', 3], ['raider', 0]], 2: [['ram', 3], ['raider', 1], ['raider', 5], ['bowman', 6]], 3: [['bowman', 5], ['raider', 1], ['raider', 3], ['raider', 2]], 4: [['ram', 3], ['bowman', 2], ['raider', 4], ['raider', 6]], 5: [['raider', 4], ['raider', 2], ['bowman', 0], ['raider', 6]], 6: [['ram', 3], ['raider', 3]] },
    oaths: ['walls', 'noLoss'],
  },
  {
    id: 'twinfords', name: 'Twin Fords', region: 'autumn', hold: 8, keep: 4,
    blurb: 'Two fords, two gates, and mangonels that mark where their rocks will land. Masons join you.',
    map: ['.......', '.f...f.', '.......', '==~~~==', '.,...,.', '.,.^.,.', '#G#T#G#', '_______', '_B_K_t_', '___H___'],
    squads: [['archer', 3, 6], ['pike', 1, 7], ['pike', 5, 7], ['mason', 3, 7]],
    waves: { 1: [['raider', 1], ['raider', 5], ['bowman', 3]], 2: [['mangonel', 3], ['raider', 6], ['raider', 2]], 3: [['bowman', 0], ['ram', 5], ['raider', 4], ['scaler', 2]], 4: [['raider', 2], ['bowman', 4], ['ram', 1], ['raider', 6]], 5: [['mangonel', 1], ['scaler', 6], ['raider', 3], ['pavise', 5]], 6: [['raider', 1], ['bowman', 5], ['raider', 0]], 7: [['raider', 3], ['pavise', 2], ['bowman', 4], ['raider', 5]] },
    oaths: ['engines', 'treb'],
  },
  {
    id: 'granaryhill', name: 'Granary Hill', region: 'meadow', hold: 8, keep: 4,
    blurb: 'The wall is already broken by the gate, and shield-bearers shrug off arrows. Keep the granaries.',
    map: ['...,...', 'f..,.f.', '...,...', '.^.,..f', '...,...', 'f..,.^.', '#T#Gr#T', '_______', '_B_K_B_', '__t_H__'],
    squads: [['archer', 1, 6], ['archer', 6, 6], ['pike', 4, 7], ['mason', 3, 7]],
    waves: { 1: [['pavise', 3], ['raider', 5], ['bowman', 1]], 2: [['raider', 1], ['scaler', 6], ['bowman', 4], ['raider', 3]], 3: [['pavise', 4], ['raider', 2], ['bowman', 0]], 4: [['ram', 3], ['raider', 5], ['pavise', 1], ['raider', 0]], 5: [['pavise', 2], ['bowman', 4], ['raider', 6]], 6: [['raider', 0], ['scaler', 1], ['bowman', 6], ['raider', 3]], 7: [['raider', 3], ['pavise', 5]] },
    oaths: ['granary', 'keep'],
  },
  {
    id: 'fenwatch', name: 'Fenwatch', region: 'marsh', hold: 8, keep: 4,
    blurb: 'Belfries roll out of the fen. Burn them, block them, or hold the wall they dock on.',
    map: ['.......', '.~..f..', '.....~.', '...f...', '.~.....', '.....~.', '##T#G##', '_______', '_H_K_t_', '__B____'],
    squads: [['archer', 2, 6], ['archer', 5, 6], ['pike', 4, 7], ['pike', 1, 7], ['mason', 3, 7]],
    waves: { 1: [['raider', 0], ['bowman', 6], ['belfry', 3, 1], ['raider', 3], ['raider', 5]], 2: [['scaler', 2], ['raider', 4], ['bowman', 1], ['raider', 6]], 3: [['belfry', 0, 1], ['raider', 5], ['bowman', 3], ['raider', 2], ['raider', 4]], 4: [['raider', 2], ['mangonel', 6], ['scaler', 4], ['raider', 0], ['bowman', 3]], 5: [['bowman', 4], ['scaler', 1], ['raider', 0], ['raider', 5]], 6: [['raider', 3], ['scaler', 5], ['bowman', 6], ['raider', 1]], 7: [['raider', 1], ['raider', 5]] },
    oaths: ['engines', 'noLoss'],
  },
  {
    id: 'crowsrest', name: "Crow's Rest", region: 'snow', hold: 8, keep: 4,
    blurb: 'A corner castle with a side gate. Outriders sweep in from the east as well as the north.',
    map: ['..,....', '.f,..f.', '..,....', '..,..^.', '..,....', '#TG#T..', '_____#.', '_t_K_G,', '_H___#.', '___B_T.'],
    squads: [['archer', 1, 5], ['archer', 4, 5], ['pike', 2, 6], ['pike', 4, 7], ['mason', 3, 8]],
    waves: { 1: [['raider', 2], ['outrider', 6, 5], ['bowman', 0]], 2: [['bowman', 4], ['outrider', 6, 8], ['scaler', 3], ['raider', 1]], 3: [['ram', 6, 4], ['scaler', 3], ['outrider', 6, 2]], 4: [['outrider', 6, 3], ['mangonel', 5], ['bowman', 1], ['raider', 2]], 5: [['raider', 1], ['raider', 6, 9], ['scaler', 4]], 6: [['outrider', 2], ['outrider', 6, 6], ['scaler', 4], ['bowman', 6, 8]], 7: [['raider', 3], ['outrider', 6, 5]] },
    oaths: ['sealed', 'houses'],
  },
  {
    id: 'saltmere', name: 'Saltmere', region: 'coast', hold: 9, keep: 4,
    blurb: 'Sea on the west flank. Everything they have, and a long night of it.',
    map: ['~~.,...', '~~.,.f.', '~~..,..', '~...,.f', '~.f.,..', '~...,..', '~T#G##T', '~______', '~_H_K_t', '~__B___'],
    squads: [['archer', 1, 6], ['archer', 6, 6], ['pike', 3, 7], ['pike', 5, 7], ['mason', 4, 7]],
    waves: { 1: [['raider', 3], ['bowman', 5], ['raider', 4], ['raider', 2]], 2: [['pavise', 4], ['scaler', 6], ['bowman', 2], ['raider', 5]], 3: [['mangonel', 5], ['raider', 2], ['outrider', 3], ['raider', 4], ['bowman', 6]], 4: [['ram', 4], ['outrider', 3], ['bowman', 6], ['raider', 2], ['raider', 5]], 5: [['belfry', 5, 1], ['bowman', 2], ['scaler', 6], ['raider', 3]], 6: [['pavise', 3], ['scaler', 6], ['raider', 5], ['raider', 4]], 7: [['mangonel', 3], ['bowman', 4], ['outrider', 5], ['raider', 2]], 8: [['raider', 2], ['pavise', 4]] },
    oaths: ['noLoss', 'walls'],
  },
  {
    id: 'highcairn', name: 'Highcairn', region: 'snow', hold: 9, keep: 4,
    blurb: 'A narrow pass. Their engines have to come through it one at a time, if you keep it that way.',
    map: ['^^.,.^^', '^..,..^', '^.f,..^', '^..,.^^', '^^.,..^', '^..,..^', '#T#G#T#', '_______', '_t_K_B_', '__H_H__'],
    squads: [['archer', 1, 6], ['archer', 5, 6], ['pike', 3, 7], ['mason', 4, 7]],
    waves: { 1: [['raider', 3], ['bowman', 2], ['raider', 4]], 2: [['ram', 3], ['mangonel', 4], ['raider', 2], ['scaler', 4]], 3: [['pavise', 2], ['bowman', 4], ['outrider', 3], ['raider', 3]], 4: [['belfry', 3], ['scaler', 2], ['bowman', 4], ['raider', 2]], 5: [['outrider', 3], ['outrider', 4], ['mangonel', 2], ['raider', 3]], 6: [['ram', 3], ['pavise', 4], ['bowman', 2], ['raider', 4]], 7: [['raider', 2], ['bowman', 3], ['scaler', 4], ['outrider', 3]], 8: [['raider', 3], ['pavise', 2], ['scaler', 4]] },
    oaths: ['engines', 'keep'],
  },
  {
    id: 'emberwall', name: 'Emberwall', region: 'ember', hold: 10, keep: 5,
    blurb: 'Old Thunder, the great bombard, has come for your keep. Spoil its shots and break it.',
    map: ['...,...', '.f...f.', '...,...', 'f..,..f', '...,...', '.^.,.^.', '#T#G#T#', '_______', '_t_K_H_', 'B_____H'],
    squads: [['archer', 1, 6], ['archer', 5, 6], ['pike', 3, 7], ['pike', 2, 7], ['mason', 4, 7]],
    waves: { 1: [['thunder', 3, 0], ['raider', 1], ['bowman', 5]], 2: [['pavise', 2], ['scaler', 6], ['bowman', 4], ['raider', 3]], 3: [['ram', 4], ['raider', 0], ['outrider', 3]], 4: [['mangonel', 6], ['outrider', 2], ['bowman', 5], ['raider', 1]], 5: [['belfry', 1, 1], ['raider', 4], ['scaler', 6]], 6: [['scaler', 0], ['pavise', 5], ['bowman', 3], ['raider', 2]], 7: [['bowman', 2], ['ram', 4], ['outrider', 5]], 8: [['outrider', 4], ['raider', 1], ['bowman', 5], ['scaler', 0]], 9: [['raider', 3], ['raider', 2]] },
    oaths: ['thunder', 'walls'],
  },
];

// Last Stand: one castle, no end. Opens once you hold Fenwatch.
export const LAST_STAND = {
  id: 'laststand', name: 'Last Stand', region: 'ember', hold: Infinity, keep: 6, opensAfter: 'fenwatch',
  blurb: 'No relief is coming. Hold as many turns as you can.',
  map: ['.......', '.f...f.', '...,...', 'f.^,^.f', '...,...', '..f,f..', '#T#G#T#', '_______', '_t_K_B_', '__H_H__'],
  squads: [['archer', 1, 6], ['archer', 5, 6], ['pike', 3, 7], ['pike', 2, 7], ['mason', 4, 7]],
  // foe "costs" for the wave budget, and the turn each first appears
  cost: { raider: 1, bowman: 1.2, outrider: 1, pavise: 2, scaler: 1.5, ram: 2.5, mangonel: 3, belfry: 4 },
  from: { raider: 1, bowman: 2, outrider: 3, scaler: 2, pavise: 4, ram: 3, mangonel: 6, belfry: 9 },
  budget: (turn) => Math.min(7, 1.6 + turn * 0.45),
  maxFoes: 14,
};

// One-line hints, shown once each the first time something turns up.
export const HINTS = {
  start: 'Tap a squad to move it, then tap a red-ringed foe to strike. Tap the trebuchet to aim a stone.',
  lob: 'Your stone lands after the foes move: aim where the arrow ends, not where they stand.',
  scaler: 'Ladder crew! Stand a squad on the wall it is heading for, or it climbs inside.',
  ram: 'A ram goes for the gate. Stone it, shove it, or stand pikes in the gateway.',
  mangonel: 'The red target is where its rock lands at the end of your turn. Step off it.',
  bowman: 'Bowmen mark the squad they will shoot. Move it off the marked tile, or kill the bowman first.',
  pavise: 'Arrows bounce off a pavise. Shove it or drop a stone on it.',
  belfry: 'A belfry unloads raiders over the wall it docks on. Hold that wall with a squad.',
  outrider: 'Outriders run four tiles a turn. Meet them early.',
  thunder: 'Old Thunder blasts the three marked tiles next turn. A stone on it while it loads or fires spoils the shot.',
  inside: 'A foe is inside the walls, heading for the keep!',
};

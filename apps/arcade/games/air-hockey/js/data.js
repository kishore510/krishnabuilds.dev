// Every tuning table for Air Hockey, pure (no DOM). The rules work in table
// coordinates: the playing surface is TW x TH with (0, 0) at its top-left
// corner; the rival defends the top goal and you defend the bottom one.
export const W = 360, H_MIN = 624, H_MAX = 800;
export const DT = 1 / 240; // fixed physics step
export const TW = 320, TH = 500, RAIL = 12; // surface and rail, in logical px
export const TABLE_X = (W - TW) / 2; // the surface's left edge on screen
export const HUD_H = 50, ZONE_MIN = 30, ZONE_MAX = 150, FOOT_MIN = 20;

export const PUCK = { r: 12, max: 1250, minHit: 240, drag: 0.22, wall: 0.88, slow: 22 };
export const MALLET = { r: 24, player: 2400 };
export const GOAL = { w: 116, x0: (TW - 116) / 2, x1: (TW + 116) / 2 };
export const MATCH_TIME = 120; // a match is two minutes; a draw is a draw
export const HIT = { e: 0.6, cool: 0.06 };
// curl: a glancing hit sets the puck spinning, and a spinning puck's path
// bends (its velocity turns `spin` radians a second); spin fades and a rail
// knocks half of it off and turns it round
export const CURL = { gain: 0.0021, max: 2.2, fade: 1.1, wall: -0.5, goal: 0.7 };
export const SMASH = 950; // a hit this fast is a smash
export const SERVE_WAIT = 0.9; // the rival's serve
export const GOAL_PAUSE = 1.5;

// Home tables. Each rival plays at home, and each table has a twist.
export const TABLES = {
  pier: {
    name: 'The Pier Arcade', twist: null,
    felt: '#1aa6b7', felt2: '#127f95', lines: '#e8fbff', rail: '#ff6f61', rail2: '#c8463b', glow: '#7ff3ff',
    sky: ['#1b1150', '#4b2a7a'], floor: '#3a2350', song: 'pier',
  },
  dock: {
    name: 'Dockside Shed', twist: 'bumpers',
    felt: '#e58a2e', felt2: '#b9661c', lines: '#fff3dc', rail: '#7d8b99', rail2: '#4f5a66', glow: '#ffd08a',
    sky: ['#2b1d14', '#5a3a22'], floor: '#3c2a1e', song: 'dock',
  },
  glass: {
    name: 'The Glasshouse', twist: 'springs',
    felt: '#3fbf7f', felt2: '#2a9462', lines: '#f2fff6', rail: '#d9a441', rail2: '#a87a22', glow: '#c6ff9e',
    sky: ['#0f3b3a', '#2f6e5a'], floor: '#1d3b2f', song: 'glass',
  },
  tent: {
    name: 'The Big Top', twist: 'turntable',
    felt: '#d94867', felt2: '#ab2f4d', lines: '#fff0f3', rail: '#ffd166', rail2: '#c99a2e', glow: '#ffb3c6',
    sky: ['#3a0f2e', '#7a1f4a'], floor: '#2f0f26', song: 'tent',
  },
  loft: {
    name: 'Lighthouse Loft', twist: 'gates',
    felt: '#3756c8', felt2: '#263f99', lines: '#e8eeff', rail: '#f2c14e', rail2: '#b98d27', glow: '#a9c1ff',
    sky: ['#070b2a', '#1d2766'], floor: '#151a3d', song: 'loft',
  },
};
// twists, in table coordinates
export const BUMPERS = [{ x: 62, y: TH / 2, r: 15 }, { x: TW - 62, y: TH / 2, r: 15 }];
export const BUMP = { e: 1.05, kick: 60 };
export const SPRING = 1.06; // the Glasshouse rails give back more than they take
export const TURN = { x: TW / 2, y: TH / 2, r: 62, spin: 2.4, period: 6 }; // spin a second while on it; turns the other way every period
export const GATE = { w: 32, h: 7, period: 3.4 };

// The rivals, in fixture order. AI shape (`docs` in CLAUDE.md): reaction
// delay, aim jitter, prediction; then personality: where they stand, how far
// forward they come, how hard they strike, which shots they like.
// `power` drives the other league results.
export const RIVALS = [
  {
    id: 'dot', name: 'Dot', title: 'The Wall', table: 'pier', power: 1,
    blurb: 'Stays home and blocks everything. Be patient: open her up with angles.',
    look: { skin: '#f1c7a5', hair: '#3b2a4f', hairStyle: 'bob', shirt: '#2ec4b6', shirt2: '#1a8f85', glasses: true, mallet: '#2ec4b6' },
    ai: { react: 0.2, jitter: 34, predict: 0.32, speed: 900, home: 46, reach: 0.34, strike: 520, style: { straight: 1 }, wait: 0.2, cover: 0.12 },
  },
  {
    id: 'bruno', name: 'Bruno', title: 'The Bruiser', table: 'dock', power: 2,
    blurb: 'Charges every puck and smashes it straight. After a charge his goal is open.',
    look: { skin: '#c98b61', hair: '#1f1a17', hairStyle: 'bald', shirt: '#ef6f3c', shirt2: '#b84a20', band: '#ffd23f', mallet: '#ef6f3c' },
    ai: { react: 0.17, jitter: 40, predict: 0.3, speed: 1100, home: 70, reach: 0.98, strike: 1150, style: { straight: 1 }, wait: 0, cover: -0.12 },
  },
  {
    id: 'lark', name: 'Lark', title: 'The Angler', table: 'glass', power: 3,
    blurb: 'Plays it off the rails. Watch where her bank shots come back.',
    look: { skin: '#8d5a3b', hair: '#f2d16b', hairStyle: 'pony', shirt: '#7ae582', shirt2: '#45b45a', visor: '#2a9d8f', mallet: '#5cd17a' },
    ai: { react: 0.15, jitter: 30, predict: 0.38, speed: 1050, home: 58, reach: 0.7, strike: 860, style: { bank: 0.75, straight: 0.25 }, wait: 0.15 },
  },
  {
    id: 'mimi', name: 'Mimi', title: 'The Trickster', table: 'tent', power: 4,
    blurb: 'Waits, feints, then curls it round you. Her shots bend.',
    look: { skin: '#f6d2b8', hair: '#8a4fff', hairStyle: 'curls', shirt: '#ffd166', shirt2: '#e0a92e', stars: true, mallet: '#b07cff' },
    ai: { react: 0.14, jitter: 28, predict: 0.4, speed: 1100, home: 60, reach: 0.75, strike: 900, style: { curl: 0.6, bank: 0.2, straight: 0.2 }, wait: 0.6 },
  },
  {
    id: 'vex', name: 'Vex', title: 'The Old Champ', table: 'loft', power: 5,
    blurb: 'Seen it all. Reads your shots and picks the gap. The gates narrow both goals.',
    look: { skin: '#e3b18f', hair: '#dfe6ee', hairStyle: 'quiff', shirt: '#24305e', shirt2: '#141c3d', tache: true, mallet: '#f2c14e' },
    ai: { react: 0.12, jitter: 22, predict: 0.45, speed: 1200, home: 54, reach: 0.82, strike: 1000, style: { straight: 0.4, bank: 0.35, curl: 0.25 }, wait: 0.3 },
  },
];
export const RIVAL = Object.fromEntries(RIVALS.map((r) => [r.id, r]));

// The league climbs through four tiers; topping the table wins the tier's cup
// and moves you up. Each tier sharpens every rival (never past `cap`).
export const TIERS = [
  { id: 'bronze', name: 'Bronze League', cup: 'Bronze Cup', col: '#d98a4b', banks: 0, cover: 0.45, react: 1.25, jitter: 1.4, speed: 0.82, predict: -0.08 },
  { id: 'silver', name: 'Silver League', cup: 'Silver Cup', col: '#c9d3df', banks: 1, cover: 0.62, react: 1, jitter: 1, speed: 1, predict: 0 },
  { id: 'gold', name: 'Gold League', cup: 'Gold Cup', col: '#ffc93c', banks: 1, cover: 0.76, react: 0.8, jitter: 0.75, speed: 1.12, predict: 0.06 },
  { id: 'diamond', name: 'Diamond League', cup: 'Diamond Cup', col: '#8ff0ff', banks: 2, cover: 0.88, react: 0.66, jitter: 0.55, speed: 1.22, predict: 0.1 },
];
export const AI_CAP = { speed: 1500, react: 0.07 };
export function aiFor(rivalId, tier) {
  const R = RIVAL[rivalId], T = TIERS[Math.max(0, Math.min(TIERS.length - 1, tier))], a = R.ai;
  return {
    ...a,
    react: Math.max(AI_CAP.react, a.react * T.react),
    jitter: a.jitter * T.jitter,
    speed: Math.min(AI_CAP.speed, a.speed * T.speed),
    strike: Math.min(AI_CAP.speed, a.strike * Math.min(1.15, T.speed)),
    predict: Math.max(0.1, a.predict + T.predict),
    banks: T.banks,
    cover: Math.max(0.2, Math.min(1, T.cover + (a.cover || 0))),
  };
}
// league points
export const PTS = { win: 3, draw: 1 };

export const HINTS = {
  first: 'Drag to move your mallet. You can’t cross the centre line.',
  serve: 'Your puck. Hit it when you’re ready.',
  curl: 'Swipe across the puck, not through it, and it curls.',
  curled: 'That one curled! A glancing swipe spins the puck.',
  bumpers: 'Bollards! The puck bounces off them harder than it hits them.',
  springs: 'Springy rails here: banks come off them faster.',
  turntable: 'The turntable in the middle spins any puck that crosses it.',
  gates: 'Gates slide across both goals. Time your shot for the gap.',
  table: 'Three points for a win, one for a draw. Top the table to win the cup.',
  clock: 'Ten seconds left!',
};

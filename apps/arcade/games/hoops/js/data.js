// Every tuning table for Hoops, pure (no DOM), shared by the rules, the page
// and the tests.
//
// The physics frame is fixed: 360 wide, the ball sits on its spot at
// BALL_Y and the rim rests at HOOP_Y. The page draws this frame lower on a
// taller phone (the extra height becomes sky, crowd and scoreboard), so
// every shot feels the same on every screen.
export const W = 360, H_MIN = 560, H_MAX = 820;
export const FRAME_H = 540;           // the physics frame's height
export const STEP = 1 / 120;          // fixed rules step
export const GRAVITY = 1500;
export const BALL_Y = 472, FLOOR_Y = BALL_Y + 23;
export const HOOP_X = 180, HOOP_Y = 220;
export const BALL_R = 23;
export const RIM = { half: 38, pointR: 6, rest: 0.5 };
export const BOARD = { half: 66, h: 64, gap: 10, rest: 0.45, corridor: 60 };

// A flick: its upward length is a power ratio (REF px gives 1.0, the shot
// whose apex sits APEX px over the rim), clamped so a short flick still
// carries and a wild one can't leave the screen. Launch speed is the
// square root of the ratio times the perfect speed, so the RISE scales
// linearly with the ratio (a 10% long flick is 10% too high, not 21%).
export const FLICK = { min: 18, ref: 140, minRatio: 0.65, maxRatio: 1.5, apex: 55, sensX: 1.6, maxVX: 420 };
export const BASE_RISE = (BALL_Y - HOOP_Y) + FLICK.apex;
export const PERFECT_VY = Math.sqrt(2 * GRAVITY * BASE_RISE);

export const TIME = 60;               // seconds a shootaround lasts
export const RETURN = 0.5;            // s before the next ball is on its spot

// Around the world: five spots across the floor, left corner to right
// corner. A make moves you on to the next (back and forth); a miss keeps
// you where you are. Corners are worth three.
export const SPOTS = [
  { x: 52, pts: 3, corner: true, name: 'Left corner' },
  { x: 112, pts: 2, name: 'Left wing' },
  { x: 180, pts: 2, name: 'Top' },
  { x: 248, pts: 2, name: 'Right wing' },
  { x: 308, pts: 3, corner: true, name: 'Right corner' },
];

// The streak multiplier: x2 from the third make in a row, x3 from the sixth.
export const MULT = [{ at: 0, m: 1 }, { at: 3, m: 2 }, { at: 6, m: 3 }];
export const SWISH_BONUS = 1;
export const CALL_BONUS = 5;          // points for landing the call (times the multiplier)

// Trick thresholds (frame px / px per s).
export const TRICK = { rainbow: 170, laser: 32, moving: 38, wind: 70 };

// The calls the chalkboard makes. `need` limits a call to courts that have
// the thing (a moving hoop, wind). `w` is how often it comes up.
export const CALLS = {
  swish: { name: 'Swish', how: 'Nothing but net', w: 3 },
  rainbow: { name: 'Rainbow', how: 'A sky-high arc, long flick', w: 2 },
  laser: { name: 'Laser', how: 'A flat arc, just over the rim', w: 2 },
  rattler: { name: 'Rattler', how: 'Kiss the rim, still drop in', w: 1 },
  moving: { name: 'Moving Target', how: 'Score while the hoop is moving', w: 2, need: 'move' },
  wind: { name: 'Wind Cheater', how: 'Score in a strong wind', w: 2, need: 'wind' },
};
export const CALL_SHOTS = 3;          // shots you get at each call

// The street tour. `key` is the score that opens the next court. Each
// court's hoop moves by `move` (amplitudes in px, speeds in rad/s; they
// grow with your makes on that court, up to the caps) and has `wind` px/s²
// at most (a new wind for each ball, shown by the flag).
export const COURTS = [
  { id: 'chalk', name: 'Chalk Yard', note: 'A still hoop to find your flick', key: 45,
    move: null, wind: 0, song: 'chalk',
    sky: ['#ffd89c', '#ffb37a'], ground: '#d9895a', line: '#fff4dc', accent: '#ff6b6b' },
  { id: 'roof', name: 'Tar Roof', note: 'Sunset wind across the rooftops', key: 60,
    move: null, wind: 120, song: 'roof',
    sky: ['#ff9a8b', '#7a4fa8'], ground: '#4b4a63', line: '#ffd166', accent: '#ffd166' },
  { id: 'pier', name: 'Pier End', note: 'The hoop sways on the old pier', key: 65,
    move: { ax: 48, ax1: 92, sx: 0.55, sx1: 1.5, ay: 0, ay1: 0, sy: 0, sy1: 0 }, wind: 0, song: 'pier',
    sky: ['#8fe3ff', '#3fa9d8'], ground: '#c99a62', line: '#fff7e8', accent: '#2ec4b6' },
  { id: 'hall', name: 'Old Hall', note: 'Side to side, up and down', key: 70,
    move: { ax: 40, ax1: 84, sx: 0.5, sx1: 1.4, ay: 16, ay1: 40, sy: 0.6, sy1: 1.6 }, wind: 0, song: 'hall',
    sky: ['#6b3d2e', '#3a2018'], ground: '#d99a4e', line: '#fff1cf', accent: '#ff9f1c' },
  { id: 'neon', name: 'Neon Night', note: 'Moving hoop, gusty wind, no key: just a best', key: 0,
    move: { ax: 40, ax1: 80, sx: 0.5, sx1: 1.35, ay: 12, ay1: 30, sy: 0.55, sy1: 1.4 }, wind: 90, song: 'neon',
    sky: ['#2a1050', '#0b0620'], ground: '#1d2b53', line: '#5ef2ff', accent: '#ff4fd8' },
];
// how much each make on a court grows the hoop's motion (0..1 over this many makes)
export const MOVE_RAMP = 24;
// the hoop starts still and begins to move after this many makes
export const MOVE_AFTER = 2;

// The Trick Card: twelve stickers, each won once, on any court.
export const STICKERS = [
  { id: 'swish', name: 'Clean Swish', how: 'Score without touching rim or board', icon: 'swish' },
  { id: 'rainbow', name: 'Rainbow', how: 'Score with a sky-high arc', icon: 'rainbow' },
  { id: 'laser', name: 'Laser', how: 'Score with a flat arc', icon: 'laser' },
  { id: 'rattler', name: 'Rattler', how: 'Hit the rim twice and still score', icon: 'rattler' },
  { id: 'corner', name: 'Corner Swish', how: 'Swish from a corner', icon: 'corner' },
  { id: 'moving', name: 'Moving Target', how: 'Score while the hoop is moving fast', icon: 'moving' },
  { id: 'wind', name: 'Wind Cheater', how: 'Score in a strong wind', icon: 'wind' },
  { id: 'buzzer', name: 'Buzzer Beater', how: 'Score with the ball in the air at the buzzer', icon: 'buzzer' },
  { id: 'trio', name: 'Splash Trio', how: 'Three swishes in a row', icon: 'trio' },
  { id: 'world', name: 'Around the World', how: 'Score from all five spots without a miss', icon: 'world' },
  { id: 'called', name: 'Called It', how: 'Land five calls in one shootaround', icon: 'called' },
  { id: 'ten', name: 'Ten Straight', how: 'Ten makes in a row', icon: 'ten' },
];

// One-line hints, each shown once.
export const HINTS = {
  flick: 'Swipe up from anywhere. Longer swipe = higher shot, sideways = aim.',
  short: 'Short! Swipe a little longer.',
  wide: 'Wide! Sideways swipe aims: less sideways from the wings, more from the corners.',
  call: 'The chalkboard calls a trick. Land it for bonus points.',
  spot: 'Make it and you move to the next spot. Corners are worth 3.',
  streak: 'Three in a row: points x2. Six: x3.',
  wind: 'Watch the flag: the wind pushes the ball. Aim into it.',
  move: 'The hoop is moving. Shoot where it will be.',
};

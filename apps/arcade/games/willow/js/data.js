// Every tuning table for Willow, pure data (no DOM), shared by the rules,
// the page and the tests. Distances are metres, times seconds, angles
// radians measured from straight down the ground (0) towards the off side
// (+, the right of the screen for our right-handed batters).

// ---------- the stage ----------
export const W = 360;            // logical width; the page follows the screen's height
export const H_MIN = 560, H_MAX = 780;
export const FRAME_H = 560;      // the fixed frame the camera draws into, at the bottom
// the camera sits behind the striker, looking down the pitch
export const CAM = { z: -9, y: 3, f: 820, hy: 100 };

// ---------- the ground ----------
export const PITCH = 20.1;       // stumps to stumps
export const RELEASE_Z = 18.6;   // where the ball leaves the bowler's hand
export const RELEASE_Y = 2.15;
export const CONTACT_Z = 1.2;    // where the bat meets it, in front of the pads
export const BAT_AT = { x: -0.42, z: 0.85 }; // where our batter stands
export const STUMPS = { half: 0.13, top: 0.72 }; // ball centre inside this hits them
export const BOUNDARY = 62;
export const GRAVITY = 9.8;

// ---------- timing ----------
// |swipe - arrival| inside PERFECT middles it, inside GOOD is clean, inside
// EDGE gets a nick, beyond is a miss. Scaled per delivery (WINDOW_SCALE).
export const TIMING = { perfect: 0.04, good: 0.085, edge: 0.13 };
export const WINDOW_SCALE = { yorker: 0.85, spin: 1.3, slower: 1.15 };
// a swipe must travel this far (logical px) to count; longer than LOFT_PX lifts it
export const SWIPE_MIN = 22, LOFT_PX = 100, RESOLVE_AFTER = 0.14;
// early sends it squarer to leg, late squarer to the off side
export const TIMING_TURN = 5.5;

// ---------- the shot ----------
export const SHOT = {
  groundV: [15, 22],     // ground speed = a + b * power (m/s)
  groundDecel: 7.2,      // m/s^2 on the outfield
  carry: [20, 48],       // lofted carry = a + b * power (m)
  loftAngle: 0.62,       // the ball's climb, for the picture and the hang time
  runSpeed: 6.4,         // a fielder's sprint
  react: 0.35,           // before a fielder moves
  dive: 1.6,             // a fielder's reach
  misfield: 0.12,        // a hard-hit ball (power > 0.85) can beat a stretching fielder
  runTime: 3.1,          // seconds for a run
};

// lengths: where it pitches (z, metres from the striker) and how high it
// reaches the bat, for pace and for spin
export const LENGTHS = {
  yorker: { pace: [1.5, 1.85], spin: [1.6, 1.9], h: [0.08, 0.16] },
  full: { pace: [2.9, 3.9], spin: [2.7, 3.4], h: [0.35, 0.55] },
  good: { pace: [5.6, 7.0], spin: [4.3, 5.2], h: [0.75, 0.95] },
  short: { pace: [9.0, 10.6], spin: [6.4, 7.3], h: [1.45, 1.8], spinH: [0.95, 1.1] },
};
export const LENGTH_NAMES = { yorker: 'Yorker', full: 'Full', good: 'Good length', short: 'Short' };

// ---------- the bowlers ----------
// style: medium, swing, fast, offspin, legspin. kmh: speed range. mix:
// weights of each length (and slower balls). acc: spread of the line
// (metres at the stumps, around just outside off). field: the fielders
// (angle in degrees from straight, + off side; radius m).
const RING_OFF = [[12, 24], [55, 27], [92, 26], [-60, 26], [-100, 27]];
const DEEP = [[30, 56], [-30, 56], [70, 55], [-75, 55]];
export const FIELDS = {
  medium: [...RING_OFF, ...DEEP],
  swing: [[160, 17], [12, 24], [55, 27], [95, 26], [-60, 27], [35, 56], [-35, 56], [-80, 55], [130, 52]],
  fast: [[160, 17], [60, 27], [100, 26], [-20, 25], [-70, 27], [30, 57], [-40, 56], [-110, 54], [130, 52]],
  offspin: [[10, 22], [50, 24], [-15, 22], [-60, 23], [-105, 25], [25, 56], [-25, 56], [-70, 55], [-140, 50]],
  legspin: [[10, 22], [-15, 22], [60, 24], [100, 25], [-75, 24], [20, 56], [-35, 56], [80, 55], [140, 50]],
  final: [[160, 17], [12, 24], [58, 26], [100, 25], [-65, 26], [30, 58], [-35, 57], [75, 55], [-100, 54]],
};
export const BOWLERS = {
  pike: { name: 'R. Pike', style: 'medium', kmh: [104, 112], mix: { full: 4, good: 5, short: 1 }, acc: 0.12 },
  hale: { name: 'D. Hale', style: 'medium', kmh: [100, 110], mix: { full: 5, good: 4, short: 1 }, acc: 0.14 },
  marsh: { name: 'S. Marsh', style: 'swing', kmh: [112, 120], mix: { full: 5, good: 4, short: 1 }, acc: 0.11, swing: 1.6 },
  wren: { name: 'T. Wren', style: 'medium', kmh: [106, 114], mix: { full: 3, good: 5, short: 2 }, acc: 0.12 },
  kaur: { name: 'A. Kaur', style: 'offspin', kmh: [76, 84], mix: { full: 3, good: 6, short: 1 }, acc: 0.1, spin: 1.5 },
  bell: { name: 'J. Bell', style: 'swing', kmh: [114, 122], mix: { full: 4, good: 4, short: 1, yorker: 1 }, acc: 0.11, swing: 1.9 },
  okafor: { name: 'D. Okafor', style: 'fast', kmh: [128, 138], mix: { full: 3, good: 4, short: 3, yorker: 2 }, acc: 0.12 },
  lund: { name: 'P. Lund', style: 'swing', kmh: [116, 124], mix: { full: 5, good: 4, short: 1, yorker: 1 }, acc: 0.1, swing: 2.2 },
  rossi: { name: 'M. Rossi', style: 'legspin', kmh: [72, 82], mix: { full: 3, good: 6, short: 2 }, acc: 0.12, spin: 1.9 },
  doyle: { name: 'K. Doyle', style: 'fast', kmh: [126, 134], mix: { full: 3, good: 4, short: 2, yorker: 2, slower: 2 }, acc: 0.11 },
  achebe: { name: 'B. Achebe', style: 'fast', kmh: [132, 142], mix: { full: 3, good: 4, short: 3, yorker: 3, slower: 1 }, acc: 0.1 },
  frost: { name: 'L. Frost', style: 'offspin', kmh: [80, 88], mix: { full: 3, good: 6, short: 1, yorker: 1 }, acc: 0.09, spin: 2.0 },
  varga: { name: 'G. Varga', style: 'swing', kmh: [128, 136], mix: { full: 4, good: 4, short: 2, yorker: 2, slower: 1 }, acc: 0.09, swing: 2.4 },
  iqbal: { name: 'H. Iqbal', style: 'legspin', kmh: [78, 86], mix: { full: 3, good: 6, short: 1, yorker: 1 }, acc: 0.09, spin: 2.3 },
  shaw: { name: 'C. Shaw', style: 'fast', kmh: [134, 144], mix: { full: 3, good: 4, short: 3, yorker: 3, slower: 2 }, acc: 0.09 },
};
export const STYLE_NAMES = { medium: 'Medium pace', swing: 'Swing', fast: 'Fast', offspin: 'Off-spin', legspin: 'Leg-spin' };

// ---------- the summer ----------
// Each fixture is the end of a chase: score `need` off `balls` with
// `wkts` wickets left. ring: how long the pitching mark shows, as a share
// of the ball's flight to the bounce (1 = all the way, 0 = never).
export const FIXTURES = [
  { id: 'thistle', club: 'Thistlecombe', ground: 'Mapledean Green', need: 18, balls: 18, wkts: 5, bowlers: ['pike', 'hale'], ring: 1, kit: '#b8323a', sky: 'noon', note: 'Gentle medium pace. Learn the swipe.' },
  { id: 'fernley', club: 'Upper Fernley', ground: 'Fernley Rec', need: 27, balls: 24, wkts: 5, bowlers: ['marsh', 'wren'], ring: 1, kit: '#2e5fa8', sky: 'noon', note: 'Swing: read the seam in the bowler\'s hand.' },
  { id: 'brack', club: 'Brackwater', ground: 'Brackwater Meadow', need: 33, balls: 24, wkts: 4, bowlers: ['kaur', 'bell'], ring: 0.85, kit: '#6b3fa0', sky: 'afternoon', note: 'Off-spin turns in to you after it lands.' },
  { id: 'ashby', club: 'Ashby Green', ground: 'Mapledean Green', need: 40, balls: 30, wkts: 4, bowlers: ['okafor', 'lund'], ring: 0.75, kit: '#1f3f78', sky: 'afternoon', note: 'Real pace: bouncers to pull, yorkers to dig out.' },
  { id: 'coldwater', club: 'Coldwater Mill', ground: 'The Mill Field', need: 45, balls: 30, wkts: 4, bowlers: ['rossi', 'doyle'], ring: 0.6, kit: '#c7652a', sky: 'golden', note: 'Leg-spin turns away. Watch for the slower ball.' },
  { id: 'saltmarsh', club: 'Saltmarsh St Clare', ground: 'Saltmarsh Links', need: 50, balls: 30, wkts: 3, bowlers: ['achebe', 'frost'], ring: 0.45, kit: '#2f7f7a', sky: 'golden', note: 'Quick and clever. The mark fades early.' },
  { id: 'final', club: 'Hallowmere', ground: 'County Ground, Hallowmere', need: 58, balls: 36, wkts: 3, bowlers: ['varga', 'iqbal', 'shaw'], ring: 0, kit: '#8c1f3c', sky: 'dusk', final: true, note: 'The County Cup final. No mark: read the shadow.' },
];
// the daily Super Over: the same for everyone on a day
export const SUPER = { balls: 6, wkts: 2, need: [13, 19], ring: 0.6, pool: ['okafor', 'lund', 'rossi', 'doyle', 'achebe', 'frost', 'varga', 'bell'] };

// our batters, in order; each wicket brings in the next
export const BATTERS = [
  { name: 'Ellis', skin: '#c98a5a', hair: '#3a2416' },
  { name: 'Okoro', skin: '#7a4a2e', hair: '#1c120c' },
  { name: 'Patel', skin: '#a8714a', hair: '#1c120c' },
  { name: 'Brennan', skin: '#e8b48c', hair: '#b5652a' },
  { name: 'Hughes', skin: '#d79e72', hair: '#6b4426' },
  { name: 'Mensah', skin: '#5e3a24', hair: '#120b08' },
];

// ---------- the scorebook's stamps ----------
export const STAMPS = [
  { id: 'four', name: 'Off the mark', how: 'Hit a four' },
  { id: 'six', name: 'Out of the ground', how: 'Hit a six' },
  { id: 'drive', name: 'Through the covers', how: 'Four through the off side along the ground, off a full ball' },
  { id: 'hook', name: 'Hooked a bouncer', how: 'Four or six to leg off a short ball' },
  { id: 'yorker', name: 'Dug out a yorker', how: 'Score off a yorker' },
  { id: 'sweep', name: 'Swept the spinner', how: 'Four behind square on the leg side off spin' },
  { id: 'leave', name: 'Good leave', how: 'Leave a swinging ball that would have missed' },
  { id: 'three', name: 'Three in a row', how: 'Three boundaries off three balls' },
  { id: 'sweet', name: 'Sweet spot', how: 'Middle five shots in one match' },
  { id: 'fifty', name: 'A fifty', how: '50 runs by one batter in a match' },
  { id: 'lastball', name: 'Last-ball win', how: 'Win a chase off the final ball' },
  { id: 'spare', name: 'Over to spare', how: 'Win with six or more balls left' },
  { id: 'nowicket', name: 'Not one down', how: 'Win a fixture without losing a wicket' },
  { id: 'super', name: 'Super Over hero', how: 'Win a daily Super Over' },
  { id: 'superx3', name: 'Three Super Overs', how: 'Win the daily Super Over on three days' },
  { id: 'cup', name: 'County champions', how: 'Win the County Cup final' },
];

// ---------- teaching, one line the first time each thing matters ----------
export const HINTS = {
  swipe: 'Swipe as the ball reaches you. The way you swipe is where it goes.',
  ring: 'The ring shows where the ball will pitch. Full balls reach you low, short ones high.',
  loft: 'A long swipe lifts it over the field. Short swipes keep it on the ground.',
  leave: 'Don\'t swipe to leave it. If it was going to hit the stumps, you\'re bowled.',
  early: 'Early: it went squarer to leg. Wait a touch longer.',
  late: 'Late: it went squarer to the off side. Swing a touch sooner.',
  swing: 'Seam tilted in the bowler\'s hand: the ball swings that way.',
  spin: 'The spinner\'s wrist: off-spin turns in to you, leg-spin away.',
  short: 'Short ball! Pull it to the leg side (swipe left) rather than driving.',
  yorker: 'Yorker at your toes: keep it on the ground, straight.',
  slower: 'Seam across the fingers: a slower ball. Wait for it.',
  caught: 'Fielders catch what lands near them. Look for the gaps on the map.',
  map: 'The map shows the field. Gaps are where the runs are.',
  shadow: 'No mark in the final: the ball\'s shadow shows its length.',
};

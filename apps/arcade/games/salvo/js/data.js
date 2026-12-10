// Every table Salvo plays from: the fleet, the orders, the five admirals,
// their waters, dares and lines, and the hints. Pure: no DOM.

export const W = 360, H_MIN = 640, H_MAX = 800;
export const N = 10; // the board is 10 x 10

// The fleet. Both sides sail the same five ships; `carries` is the order
// slot a ship holds (slot 0 rides on the flagship, 1 the frigate, 2 the
// gunboat), so losing the ship loses the order.
export const SHIPS = [
  { id: 'flag', name: 'Flagship', len: 5, slot: 0 },
  { id: 'frigate', name: 'Frigate', len: 4, slot: 1 },
  { id: 'ketch', name: 'Ketch', len: 3, slot: -1 },
  { id: 'gunboat', name: 'Gunboat', len: 3, slot: 2 },
  { id: 'skiff', name: 'Skiff', len: 2, slot: -1 },
];
export const FLEET_CELLS = SHIPS.reduce((a, s) => a + s.len, 0);

// Orders. `charge` is how many of your turns it takes to load (every turn
// counts, whatever you fire); using it empties it. The shell is always
// ready. `turns`: broadside and torpedo can be turned (across / down).
export const ORDERS = {
  shell: { id: 'shell', name: 'Shell', short: 'Shell', charge: 0, desc: 'One shot. Always loaded.' },
  sonar: { id: 'sonar', name: 'Sonar', short: 'Sonar', charge: 2, desc: 'Counts the ship parts still afloat in a 3 x 3 patch. Fires nothing.' },
  broadside: { id: 'broadside', name: 'Broadside', short: 'Broad', charge: 4, turns: true, desc: 'Three shots in a line. Tap the order again to turn it.' },
  twin: { id: 'twin', name: 'Twin shells', short: 'Twin', charge: 3, desc: 'Two shots, wherever you like.' },
  torpedo: { id: 'torpedo', name: 'Torpedo', short: 'Torpedo', charge: 5, turns: true, desc: 'Runs along a row (or up a column) and strikes the first ship it meets. Its wake shows clear water.' },
  mortar: { id: 'mortar', name: 'Mortar', short: 'Mortar', charge: 5, desc: 'Five shots in a cross.' },
};
export const ORDER_IDS = ['sonar', 'broadside', 'twin', 'torpedo', 'mortar'];
export const START_ORDERS = ['sonar', 'broadside'];
export const START_SLOTS = 2;

// The cells an order covers around (x, y). `dir` 0 across, 1 down.
export function pattern(id, x, y, dir) {
  if (id === 'broadside') return dir ? [[x, y - 1], [x, y], [x, y + 1]] : [[x - 1, y], [x, y], [x + 1, y]];
  if (id === 'mortar') return [[x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
  if (id === 'sonar') { const out = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) out.push([x + i, y + j]); return out; }
  return [[x, y]];
}

// The five admirals, in ladder order. Placement styles: 'loose' (anywhere,
// touching allowed), 'edges' (hugs the rim), 'spread' (never touching),
// 'cluster' (one half of the board), 'smart' (spread, off the busy middle).
// Aim: hunt 'random' | 'parity' | 'density'; `follow` is the chance a hit
// is chased properly; `jitter` the chance of a wild shot while hunting;
// `look` how many turns their orders wait before they use them well.
export const ADMIRALS = [
  {
    id: 'pebble', name: 'Skipper Pebble', animal: 'penguin', sea: 'ice', title: 'a cheerful rookie',
    blurb: 'Fires wherever the fancy takes him and forgets a hit as often as not.',
    place: 'loose', hunt: 'random', follow: 0.55, jitter: 0.5, orders: ['sonar'], charge: 0,
    reward: { order: 'twin' }, dare: { id: 'afloat3', text: 'Win with three ships still afloat' },
    color: '#3a86ff', song: 'ice',
  },
  {
    id: 'clatter', name: 'Captain Clatter', animal: 'crab', sea: 'reef', title: 'keeps to the edges',
    blurb: 'Hides her fleet along the rim and works the board in a checkerboard.',
    place: 'edges', hunt: 'parity', follow: 0.85, jitter: 0.25, orders: ['twin'], charge: 0,
    reward: { order: 'torpedo' }, dare: { id: 'flagFirst', text: 'Sink her flagship before any other ship' },
    color: '#ff5d3a', song: 'reef',
  },
  {
    id: 'murk', name: 'Madame Murk', animal: 'octopus', sea: 'deep', title: 'patient and sly',
    blurb: 'Spreads her fleet so no two ships touch, and listens with sonar before she strikes.',
    place: 'spread', hunt: 'density', follow: 0.92, jitter: 0.25, orders: ['sonar', 'torpedo'], charge: 0,
    reward: { slot: 3 }, dare: { id: 'quick', text: 'Win in 38 turns or fewer', turns: 38 },
    color: '#9b5de5', song: 'deep',
  },
  {
    id: 'gusto', name: 'Commodore Gusto', animal: 'pelican', sea: 'sunset', title: 'loud and loaded',
    blurb: 'Packs his fleet together and loads his orders a turn faster than anyone.',
    place: 'cluster', hunt: 'density', follow: 0.95, jitter: 0.12, orders: ['broadside', 'twin'], charge: 1,
    reward: { order: 'mortar' }, dare: { id: 'sharp', text: 'Win with half your shots on target', acc: 0.5 },
    color: '#ff9f1c', song: 'sunset',
  },
  {
    id: 'bulwark', name: 'Grand Admiral Bulwark', animal: 'walrus', sea: 'storm', title: 'the terror of the shoals',
    blurb: 'Reads every splash. Brings a mortar, a torpedo and twin shells.',
    place: 'smart', hunt: 'density', follow: 0.97, jitter: 0.1, orders: ['mortar', 'torpedo', 'twin'], charge: 0,
    reward: { title: true }, dare: { id: 'afloat2', text: 'Win with two ships still afloat' },
    color: '#4a4e69', song: 'storm',
  },
];

// Each admiral's waters: sea colours, the rim, weather and a sky tint.
export const SEAS = {
  ice: { deep: '#2a6fa8', light: '#5fb3e6', foam: '#e8f7ff', rim: '#d9eef7', rimDark: '#8fb8cc', sky: ['#9fd3f0', '#e3f4fb'], weather: 'snow' },
  reef: { deep: '#0f9bb0', light: '#3fd9d0', foam: '#f2fffb', rim: '#f2d58a', rimDark: '#c29a4a', sky: ['#5ad1e6', '#fff3c4'], weather: 'gulls' },
  deep: { deep: '#24366b', light: '#3f6d9e', foam: '#c9d8ff', rim: '#6b4f8a', rimDark: '#3f2c5c', sky: ['#2b2a5c', '#6b5a9e'], weather: 'fog' },
  sunset: { deep: '#28548a', light: '#e88a5a', foam: '#fff0d8', rim: '#a8643a', rimDark: '#6b3a20', sky: ['#ff8a5c', '#ffd166'], weather: 'wind' },
  storm: { deep: '#1f3344', light: '#4a6a7a', foam: '#d8e6ec', rim: '#5a5a6a', rimDark: '#30303c', sky: ['#1a2230', '#46566a'], weather: 'rain' },
};

// What they say. Keys: start, theyHit, theyMiss, youHit, youMiss, youSink,
// theySink, order, low (one ship left), win (they won), lose (they lost).
export const LINES = {
  pebble: {
    start: ['Ahoy! Is it my go? It is not. Off you pop.', 'I brought a sandwich and a fleet!'],
    theyHit: ['Ooh, I got one!', 'Was that a ship? It was a ship!'], theyMiss: ['Plop.', 'The sea moved, honest.'],
    youHit: ['Hey! That was my lunch boat.', 'Ow, ow, ow.'], youMiss: ['Ha! Fish only.', 'Missed me!'],
    youSink: ['Glub. Bye, little boat.', 'I liked that one.'], theySink: ['I sank a whole one!', 'Ha-HA!'],
    order: ['Ping-ping time!'], low: ['Er. One left. Be nice.'], win: ['I won? I WON!'], lose: ['Fair and square. Take my flag!'],
  },
  clatter: {
    start: ['Sideways is the best way. You will see.', 'My ships know every edge of this sea.'],
    theyHit: ['Snip!', 'Got your hull in my claw.'], theyMiss: ['Hm. Next square over.', 'Click-clack, try again.'],
    youHit: ['Grr. Lucky pinch.', 'You found an edge.'], youMiss: ['Wrong square, sailor.', 'Water. All water.'],
    youSink: ['Not my shell! Not my shell!', 'Snapped in two.'], theySink: ['Snip-snip, down it goes.', 'Crab one, you nil.'],
    order: ['Two claws, two shells!'], low: ['Back to the rocks!'], win: ['Pinched you good.'], lose: ['Take the flag. And the rim.'],
  },
  murk: {
    start: ['Shh. I am listening for you.', 'Deep water hides deep plans.'],
    theyHit: ['There you are.', 'I heard you creak.'], theyMiss: ['Patience.', 'The deep is wide.'],
    youHit: ['Hmm. Clever.', 'An ink stain on my pride.'], youMiss: ['Only bubbles.', 'You splash so loudly.'],
    youSink: ['Down into the dark it goes.', 'I had eight arms on that one.'], theySink: ['Gone below. Quietly.', 'One fewer.'],
    order: ['Listen...', 'Swim, little torpedo.'], low: ['The tide turns. Or does it?'], win: ['Into the deep with you.'], lose: ['Well played. My flag is yours.'],
  },
  gusto: {
    start: ['GUSTO IS HERE! Everybody load!', 'Bigger guns, louder bangs, faster loading!'],
    theyHit: ['KABOOM! Ha!', 'Right in the beak!'], theyMiss: ['Warming up!', 'That was a warning shot.'],
    youHit: ['OI! Rude!', 'My feathers!'], youMiss: ['Ha! Nowhere near!', 'Gusto laughs at you!'],
    youSink: ['MY BEAUTIFUL BOAT!', 'That one was paid for!'], theySink: ['GLUG GLUG GLUG!', 'Another for the pouch!'],
    order: ['ALL GUNS! NOW!', 'Load faster, you lot!'], low: ['Gusto... is... worried.'], win: ['GUSTO WINS! Of course!'], lose: ['Fine. FINE. Take it.'],
  },
  bulwark: {
    start: ['Forty years on these shoals. Show me something new.', 'I have read your splashes already.'],
    theyHit: ['As expected.', 'Your hull sings when it breaks.'], theyMiss: ['Noted.', 'That square is struck from my chart.'],
    youHit: ['Hm. A scratch.', 'You have an eye.'], youMiss: ['Sea water.', 'Not there.'],
    youSink: ['A ship lost. Not the war.', 'Hmph. Well aimed.'], theySink: ['Down she goes.', 'Strike that one off.'],
    order: ['Mortar crews, fire.', 'Torpedo away.'], low: ['So. It comes to this.'], win: ['The shoals keep their master.'], lose: ['Remarkable. The shoals are yours, Admiral.'],
  },
};

// One-line hints the first time something matters.
export const HINTS = {
  aim: 'Touch enemy waters to aim, let go to fire. Slide off the board to cancel.',
  place: 'Drag a ship to move it, tap it to turn it. Your flagship, frigate and gunboat carry your orders.',
  orders: 'An order is loaded when its pips are full. Tap it, then aim.',
  sonar: 'Sonar counts ship parts still afloat in the 3 x 3 patch. A 0 clears the whole patch.',
  turn: 'This order can turn: tap it again for across or down.',
  silenced: 'Sink the ship that carries an order and that order is silenced for good.',
  sunk: 'A sunk ship shows itself. Ships may sit side by side, so keep looking next to it.',
  low: 'One ship left: make every shot count!',
};

// Ranks on the Admirals' Table, from flags taken.
export const RANKS = ['Deckhand', 'Ensign', 'Lieutenant', 'Captain', 'Commodore', 'Admiral of the Shoals'];

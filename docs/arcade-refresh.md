# Arcade refresh plan

A plan to rebuild the arcade's older games to the standard Drumfront reached
in 1.87.0 (PR #208). One game per session. Each session reads this file, the
root `CLAUDE.md`, `apps/arcade/CLAUDE.md` and that game's own notes, then
follows the playbook below.

The game ideas in the table are starting points, written without opening
each game. Every session begins by playing and diagnosing its game, and
should change the plan where the diagnosis says otherwise.

## The playbook (what made Drumfront work)

### 1. Diagnose before building
- Play it in headless Chromium at a phone landscape size (915x412) and
  portrait (390x844), and take screenshots. Read the code end to end.
- Write down, plainly, why someone would not come back: dull palette,
  stick-figure art, no music, no feedback when something lands, nothing to
  unlock, chrome covering controls, letterboxing on wide phones.
- If the owner has named an inspiration, list what its *feel* comes from
  (colour, rhythm, feedback, progression), not its assets.

### 2. Keep it original
- Genre mechanics are fine; names, characters, art, music, level layouts and
  signature looks of the game that inspired it are not. Drumfront uses its own
  drums (DUM, TAK, RING), its own rhythms, colourful masked warriors and no
  lollipop trees. Do the same for every rebuild, especially games close to a
  famous one (see the flags in the table).

### 2a. Fit the game, and keep the arcade varied
This applies to every arcade game, new or refreshed, not only this list.
- **Landscape only where it helps the play.** Not every game needs it.
  Decide per game whether a wide screen improves the play (a runner sees
  further ahead, a fighter needs room) or hurts it (a vertical shooter or
  a stacker needs height, a one-thumb game wants the phone upright). Go
  landscape only when it helps, and write down why in the game's notes.
- **Levels and a level map only where they help the play.** A run-based
  arcade game can be better as one continuous run with a score to beat.
  Choose the structure that suits the game, not the last refresh's.
- **No two games alike.** Before choosing progression, meta and signature
  mechanics, look at the games already refreshed (the Progress table) and
  pick something different: a different structure (map of levels, one long
  run, a tournament, a collection), a different reason to come back
  (stars, medals, a logbook, a daily board) and a mechanic of the game's
  own. Copying the previous refresh's shape is a smell.

### 3. Visual bar
- Saturated palettes per level or region, bold dark outlines (`#2a0f2c`), a
  dark ground or frame strip that HUD text sits on, cream UI cards with hard
  drop shadows.
- Parallax scenery pre-rendered once into wide offscreen tiles, then blitted
  (cheap on phones). Weather or ambient particles per level.
- Everything reacts to the game's pulse (a beat, a step, a tick): bobbing,
  squash and stretch, swaying plants, a throbbing sun.
- Feedback for every action: particles, floating numbers, comic hit words,
  short screen shake, flashes. A "Calm effects" setting, plus
  `prefers-reduced-motion`, turns shake, flashes and most particles down.
- Fill the screen: logical height fixed, logical width follows the screen's
  shape (Drumfront: 450 tall, 640-1000 wide), and zoom the world so
  characters read at phone size. Portrait games flip it: logical width
  fixed, height follows the screen (Star Salvo: 360 wide, 560-760 tall).

### 4. Characters and animation
- A small pose rig (see `games/drumfront/js/rig.js`): a looping base pose
  (idle, walk, run, jump) blended with one-shot actions (attack, hit, cheer,
  hurt), springs on loose parts (hair, feathers, tails), blinking, mouths and
  eye expressions. Enemies get wind-up, attack, hurt and death states.
- Every enemy attack is telegraphed long enough to answer, and the answer is
  taught on screen the first time it matters.

### 5. Sound and music
- Synthesised with Web Audio unless the game already ships real audio.
  Music that layers up with how well you are playing (combo, speed, streak),
  a distinct song or variation per level, punchy effects for every action.
- Balance levels by rendering through an `OfflineAudioContext` in headless
  Chromium and comparing peaks: player actions loud, music under them.
- Time-critical input is judged on the event's `timeStamp` (see
  `heard()` in `games/drumfront/js/audio.js`).

### 6. A reason to come back
- Progression: levels on a map, three stars per level with three different
  criteria, a currency plus upgrades or unlocks, saved and validated in
  `localStorage` (with a migration from the old save key).
- Replay: an endless or daily mode with a best score, harder replays of
  cleared levels for better rewards.
- Teach in play: one-line hints the first time something new appears, and
  a briefing card per level.

### 7. Mobile and the shared chrome
- Landscape games: `data-fullscreen="landscape"`, an upright start screen
  whose Start calls `kbEnterFullscreen` (it locks landscape on Android and
  returns whether it did), and `kbSetChromeHidden(true)` plus
  `body.playing` during play so the guide link, pill and back button never
  cover controls.
- Portrait games go fullscreen too (owner's rule, 2026-12-10, for the
  room): `data-fullscreen="portrait"`, `kbEnterFullscreen` from every play
  button, the stage filling the safe area, and `kbSetChromeHidden(true)`
  during play, which in portrait also hides the corner back button. Hoops
  is the example.
- On-screen controls sit where nothing important is drawn; tap targets 44 px
  or more; nothing relies on hover.
- **Only a back button to the arcade.** No "Get the guide" link and no
  krishnabuilds pill or site switcher in any game (owner's rule,
  2026-12-11): both live on the arcade landing page only, and
  `game-embed.js` leaves them out of every game. Don't add links out of a
  game of its own either.

### 8. Structure
- A rebuild may split into `index.html` + `style.css` + ES modules in
  `games/<slug>/js/` with no build step (Drumfront precedent,
  `docs/decisions.md` 2026-12-02). Log a short decision when you do.
- Put the rules in a pure, DOM-free module and test them with `node:test` in
  `apps/arcade/scripts/<slug>.test.mjs`, added to the package's `test` script.
- Keep a `window.<game>` test handle so a headless bot can play.

### 9. Verify like a player
- Write a headless bot that plays every level through the test handle,
  including a sloppy bot (worse timing, ignores warnings) to check difficulty.
  Tune until a good bot wins comfortably and a careless one loses the hard
  parts.
- Screenshot every screen (title, map, menus, play, results) at landscape and
  portrait phone sizes, look at each one, and fix what overlaps or reads badly.

### 10. Ship
- Update the game's notes in `apps/arcade/CLAUDE.md`, `changelog.html`,
  the `GAMES` entry and `README.md` tagline, the card art
  (`assets/art/<slug>.svg`, checked by `scripts/card-art-check.mjs`), and
  bump `assets/version.js`.
- Check the game links nowhere but back to the arcade (no guide link, no site pill).
- Strip the game page's old head tags and re-run `node scripts/seo.mjs --inject`
  if the tagline changed.
- Run the package tests, then branch, PR, wait for CI, squash merge, and watch
  the deploy finish.

## The games

Sizes: **S** a polish pass (a session), **M** a rebuild of art, sound and
feel with light progression, **L** a full rebuild with new content. Flags
mark games that sit close to a well-known game, where originality needs
extra care.

### Wave 1: action games with the most to gain

| Game | Now | Refresh direction | Size |
| --- | --- | --- | --- |
| Jungle Runner (`jungle-runner`) | Jump logs, gaps and vines | Animated runner rig, layered jungle per biome, music that speeds up with the run, coins and unlockable outfits, daily run | M |
| Fin Dash (`fin-dash`) | Flap a fish through coral | Rich reef parallax and light shafts, squash and stretch fish, near-miss sparkle and combo, unlockable fish, zones that change colour as you go | M |
| Star Salvo (`star-salvo`) | Waves of divers from the stars | Flag: fixed-shooter classics. Own ship and alien designs, weapon power-ups, boss waves, layered synth music. Rebuilt as portrait and one continuous run (see 2a) | L |
| Chomp Alley (`chomp-alley`) | Pellets and a hunter in a maze | Flag: maze-chase classics. Own hero and hunters with distinct behaviours, themed mazes, power-up variety, maze progression with stars | L |
| Fuseblock (`fuseblock`) | Bombs, arena, door | Flag: bomb-arena classics. Character rig, juicy blasts, themed arenas, boss arenas, power-up economy across runs | M |
| Castle Hold (`castle-hold`) | Archers on the walls | Siege set pieces, enemy roster with telegraphs, upgrade tree between nights, campaign map | L |
| Plot Defender (`plot-defender`) | Defend the veg patch, 10 waves | Garden tower defence with animated pests and towers, level map, three-star waves, an endless garden | L |
| Trebuchet (`trebuchet`) | Build the right defence per threat | Merge with Castle Hold's direction or make it the physics siege game: aim and fire with satisfying arcs and collapsing structures | M |
| Safari Rescue (`safari-rescue`) | Lane dodge, rescue animals | Rebuilt as a sanctuary management sim with rescue missions, in six phases: see `docs/safari-rescue/plan.md` | L+ |
| Koala Climb (`koala-climb`) | Auto-climber | Animated koala, tree biomes and weather, acorn shop with skins, height milestones | M |

### Wave 2: arcade and sports

| Game | Now | Refresh direction | Size |
| --- | --- | --- | --- |
| Lane Racer (`lane-racer`) | Traffic, fuel, oil | Track themes, car rig with lean and smoke, music that builds with speed, cups with stars, garage upgrades | M |
| Regatta (`regatta`) | Buoy course, 3 courses | Water shader-style waves on canvas, wind you can read, more courses on a map, ghost of your best run | M |
| Brick Breaker (`brick-breaker`) | Classic breakout | Flag: brick-breaker classics. Themed level packs, power-ups, impact juice. Rebuilt upright as one festival night of twenty walls: fuses that chain, a charm stall between walls (pick one of three), feats that unlock charms, an Encore night (see 2a) | M |
| Burrow Bash (`burrow-bash`) | Whack the moles | Animated critters with personalities, combo and rhythm feel, garden themes, unlockable mallets | S |
| Crate Stack (`crate-stack`) | Time the drop | Juicy drops and wobble physics feel, themed towers, height milestones and skins | S |
| Garden Snake (`garden-snake`) | Caterpillar munching leaves | Flag: snake classics. Animated caterpillar that grows into a butterfly, music layers. Rebuilt upright as one life per run: molts, a robin, a twig to pupate on, and you become what you eat; the Meadow collects ten (see 2a) | M |
| ~~Slice Master~~ Chop Stall (`chop-stall`) | Keep the knife airborne, slice fruit | Flag: knife-flip and fruit-slicing classics (Slice Master shared a well-known game's name and loop). Rebuilt and renamed as Chop Stall: order tickets at a night-market food stall, SLICE / DICE / TAP to order, waste for wrong cuts, a menu that grows with fame (see `docs/decisions.md`, 2026-12-12) | L |
| Air Hockey (`air-hockey`) | Best of 7 vs CPU | Table themes, puck trails and goal celebrations, CPU personalities. Rebuilt upright as a league season of five rivals on their own tables, with curl and promotion through four tiers (see 2a) | S |
| Hoops (`hoops`) | Flick to shoot | Court themes, crowd and swish sounds, challenges with stars, trick shots | S |
| Salvo (`salvo`) | Fleet battle vs CPU | Flag: grid-battle classics. Animated sea and ships, shot effects, CPU personalities, campaign of admirals. Rebuilt upright as a ladder of five admirals with orders (see 2a) | M |

### Wave 3: puzzles and word games

These need warmth more than spectacle: tactile pieces, satisfying sound,
gentle music, themes to unlock and daily challenges with streaks.

| Game | Now | Refresh direction | Size |
| --- | --- | --- | --- |
| ~~Veg Merge (`veg-merge`)~~ | Retired in 1.118.0 | Not replaced: Willow took its slot in 1.118.0 and was withdrawn in 1.119.0 (see `docs/decisions.md`, 2026-12-11) | – |
| Shard Rush (`shard-rush`) | Match shards, cascades | Flag: match-3 classics. Gem shine and cascade juice, level map with goals, boosters | M |
| Mosaica (`mosaica`) | Stack and clear tiles | Flag: falling-block classics (keep its ceramic look, never their look or name). Kiln themes, effects, music that layers with lines. Rebuilt upright as one firing per run with gold seams and ash; the Courtyard lays every row you fire (see 2a) | M |
| Slide (`slide`) | Sliding tile puzzle | Picture packs, slide sounds, move-count stars. Rebuilt upright as a lantern show: twenty painted slides in five stories, tiles in place projected on a theatre screen, focus graded against an exact par instead of stars (see 2a) | S |
| Comet Watch (`comet-watch`) | Clear the sky patch by patch | Night-sky art and twinkle, satisfying reveals, daily board, streaks. Rebuilt upright as one sky a night that follows the real moon (dark and wide at new moon, small and moonlit at full), never a guess, a lens that cracks instead of losing at once, a moon log of nights and a catalogue of great comets (see 2a) | S |
| Solitaire (`solitaire`) | Klondike | Card backs and tables to unlock, smooth card flights, daily deal, win animation | S |
| Sudoku (`sudoku`) | Number logic | Calm themes, pencil marks polish, daily puzzle and streak. Rebuilt upright as a belfry: grids graded by a human-style solver, and a tower of nine technique bells cast and tuned by the logic you use (see 2a) | S |
| Inkgrid (`inkgrid`) | Fill the grid, reveal a picture | Picture packs and reveal animation, daily puzzle. Rebuilt upright as one river scroll: twenty panels in five stretches that share their edges, so a finished panel's ink carries into the next; each picture washes in colour and comes alive; seals for no hints instead of a daily (see 2a) | S |
| ~~Word Search~~ Crosstown (`crosstown`) | Find every word | Rebuilt and renamed at the owner's request as a crossword: a town at dusk where answers are streets that light up, a landmark spelt in circled squares, 32 neighbourhoods in eight quarters and a night shift (see `docs/decisions.md`, 2026-12-19) | M |
| Lexigrid (`lexigrid`) | A word a day | Flag: daily-word classics (the old one used their green / yellow / grey). Keyboard feel, streak and stats, share card. Rebuilt upright as a print room: a shuffled daily order (the old one was alphabetical), marks with shapes, a Proof Book with late editions and tile finishes (see 2a) | S |
| Word Circle (`word-circle`) | Swipe the circle | A real dictionary so circles never repeat, a road of places, bonus words and an ink economy, a Word Book, gentle music. Rebuilt upright (see 2a) | M |
| Globe Quiz (`globe-quiz`) | Capitals or flags | Animated globe, more categories, map progression, streaks. Rebuilt upright as one flight per run over a painted globe, with an Atlas of stamps (see 2a) | S |
| Losing the Plot (`losing-the-plot`) | Tap tiles before their timers run out | Rebuilt as an allotment sim of the whole growing year, in six phases: see `docs/losing-the-plot/plan.md` | L+ |

### Wave 4: recent games, polish only

Built in November to a newer bar. Give each an S polish pass using the
playbook's checklists (chrome, upright start, calm effects, feedback, music
layers), not a rebuild: Dojo Duel, Tennis, Wildcard, Nightrunner, Coral Drift,
Forest Explorer.

## Session starter

**"Refresh the next game"** means: take the first game in the priority
queue below that has no row in the Progress table; once the queue is done,
take the first game in the wave tables, top to bottom, that has no row.

Priority queue (the owner's order, 2026-12-03, for the weakest games):
1. Safari Rescue: done (six phases, `docs/safari-rescue/plan.md`, last
   phase in 1.95.0).
2. Koala Climb: done (1.96.0).
3. Plot Defender: done (1.98.0).

The queue is done, so the next game is the first in the wave tables, top to
bottom, with no row in the Progress table. Before starting, tell the owner
which game that is. When it ships, add its row (date, PR, version) to the
Progress table in the same PR, so the next session picks the one after.

Or name a game to jump the queue. The long form, if you want to spell it out
(replace the name):

> Rebuild **<Game>** (`apps/arcade/games/<slug>/`) following
> `docs/arcade-refresh.md`. Start with the diagnosis step: play it headless at
> phone landscape and portrait, screenshot it, and tell me in a few lines why
> it doesn't make someone come back. Then rebuild visuals, gameplay,
> characters and animation, and sound, keeping everything original. Use
> multiple files if it helps. Verify with a headless bot and screenshots, then
> update the docs, open a PR, and merge and deploy once CI passes.

## Progress

| Game | Session | PR | Version |
| --- | --- | --- | --- |
| Drumfront | 2026-12-02 | #208 | 1.87.0 |
| Jungle Runner | 2026-12-02 | #210 | 1.88.0 |
| Fin Dash | 2026-12-03 | #211 | 1.89.0 |
| Star Salvo | 2026-12-03 | #212 | 1.90.0 |
| Castle Hold | 2026-12-03 | #214 | 1.91.0 |
| Trebuchet | 2026-12-03 | #215 | 1.92.0 |
| Safari Rescue (six phases, `docs/safari-rescue/plan.md`) | 2026-12-04 | #224 | 1.95.0 |
| Koala Climb | 2026-12-05 | #225 | 1.96.0 |
| Regatta (jumped the queue at the owner's request) | 2026-12-05 | #226 | 1.97.0 |
| Plot Defender | 2026-12-05 | #227 | 1.98.0 |
| Shard Rush (jumped the queue at the owner's request) | 2026-12-05 | #228 | 1.99.0 |
| Hoops (jumped the queue at the owner's request) | 2026-12-10 | #236 | 1.102.0 |
| Lane Racer (jumped the queue at the owner's request) | 2026-12-10 | #237 | 1.103.0 |
| Chomp Alley | 2026-12-10 | #238 | 1.104.0 |
| Salvo | 2026-12-10 | #240 | 1.106.0 |
| Word Circle (jumped the queue at the owner's request) | 2026-12-10 | #241 | 1.107.0 |
| Burrow Bash (jumped the queue at the owner's request) | 2026-12-10 | #243 | 1.108.0 |
| Garden Snake (jumped the queue at the owner's request) | 2026-12-10 | #244 | 1.109.0 |
| Mosaica (jumped the queue at the owner's request) | 2026-12-11 | #245 | 1.110.0 |
| Lexigrid (jumped the queue at the owner's request) | 2026-12-11 | #246 | 1.111.0 |
| Globe Quiz (jumped the queue at the owner's request) | 2026-12-11 | #248 | 1.113.0 |
| Solitaire (jumped the queue at the owner's request) | 2026-12-11 | #249 | 1.114.0 |
| Sudoku (jumped the queue at the owner's request) | 2026-12-11 | #250 | 1.115.0 |
| Crate Stack (jumped the queue at the owner's request) | 2026-12-11 | #251 | 1.116.0 |
| Brick Breaker (jumped the queue at the owner's request) | 2026-12-11 | #252 | 1.117.0 |
| Fuseblock | 2026-12-11 | #255 | 1.120.0 |
| Air Hockey (jumped the queue at the owner's request) | 2026-12-11 | #256 | 1.121.0 |
| Chop Stall, was Slice Master (jumped the queue at the owner's request) | 2026-12-12 | #257 | 1.122.0 |
| Slide (jumped the queue at the owner's request) | 2026-12-12 | #258 | 1.123.0 |
| Inkgrid (jumped the queue at the owner's request) | 2026-12-12 | #259 | 1.124.0 |
| Comet Watch | 2026-12-18 | #305 | 1.125.0 |
| Crosstown, was Word Search (jumped the queue at the owner's request) | 2026-12-19 | #320 | 1.126.0 |

# Safari Rescue: design

The design for the sanctuary rebuild, written in phase 1. Every later phase
reads this before building. Numbers are first guesses; phase 6 tunes them
with bots. Where a phase finds something better, it changes this file in
the same PR and says why.

## The pitch

You run a small wildlife sanctuary on the savanna. Animals arrive because you
went out and rescued them, so every animal in the park has a story. The park
is a tycoon-style sim (habitats, visitors, money) seen from above, with the
animals drawn side-on and animated with care. The thing to come back for:
your own animals living well, the next rescue call, and the next chapter.

### Pillars

1. **Animals first.** The best-looking, best-moving thing on screen is
   always an animal. Behaviour tells you how it feels before any number does.
2. **Every animal was rescued.** No shop full of animals to buy. New animals
   come from rescues, births in the herd and, rarely, transfers in the story.
3. **Short sessions on a phone.** A useful thing to do in two minutes, a
   satisfying hour on a tablet. Nothing happens while the game is closed.
4. **Kind, not grim.** Animals in trouble get better. A neglected park
   struggles (animals droop, visitors leave, money runs short) but nothing
   dies on screen, and it can always recover.

## The loops

- **Seconds:** pan, look, tap an animal, place a trough, watch the herd
  react. Every action answers with a puff, a pop or a sound.
- **Minutes (a day, 150 s at 1x):** needs rise and fall, keepers make
  rounds, visitors come and go, money ticks in. Pins point at problems.
- **A season (12 days, about 30 min at 1x):** dry then wet. The ledger
  closes, reviews settle the star rating, the season brings its event
  (drought, rains and green-up, a migration passing through).
- **A rescue (2-4 min):** a call comes in, you choose to go, you play the
  mission, the animal comes home to the vet hut, recovers, joins a habitat
  or is released to the wild.
- **A chapter (3-5 seasons):** goals, a briefing, a few rescues that tell
  its story, new land or a new region at the end.

## Species for the first release

Five species. Each one changes how you build, not only how it looks.
Needs are 0-1 meters; "per day" is a game day.

| | Plains zebra | African bush elephant | Masai giraffe | Common warthog | Southern white rhino |
| --- | --- | --- | --- | --- | --- |
| Arrives | Chapter 1 (start herd) | Chapter 1 rescue (orphan calf) | Chapter 2 | Chapter 1 rescue | Chapter 2 rescue (orphan) |
| Food | Grass (grazes tiles), hay | Grass, browse (trees), hay | Browse only (tall trees, feeder on a pole) | Grass, roots (digs), pellets | Grass (short), hay |
| Water | Daily, trough or shore | Lots, likes a pool to spray | Daily, splays to drink, slow at it | Little, loves a mud wallow | Daily, wallows |
| Shade | Some | Lots (overheats) | Some | Burrow or shelter | Lots, mud for sun |
| Space per animal | 10 tiles | 30 tiles | 20 tiles, tall trees | 6 tiles | 24 tiles |
| Company | Herd of 4+ (stressed alone) | Family of 3+ (an orphan needs a keeper at first) | Group of 3+ | Sounder of 2+ | 1-3, calm alone |
| Fence | Standard | Strong (breaks standard) | Tall | Standard, low gaps matter (they dig under) | Strong |
| Signature behaviours | Grooming pairs, herd startle and gallop, dust roll | Trunk spray and dust bath, calves under mum, ear flapping in heat | Splay-legged drinking, browsing high, necking (playful) | Kneeling to graze, tail up when running, mud wallow | Wallow, horn rub on rocks, calf in front of mum |
| Visitor appeal | Medium | Very high | High | Medium (funny) | Very high |
| Release to the wild | After 4+ healthy days | After the calf grows (story) | After 4+ healthy days | After 3+ healthy days | Rarely (protected; story) |

Calves are drawn with baby proportions: big heads, long legs, short bodies,
fluffy manes or ears, and follow their mothers (or a keeper, for orphans).

### Needs and mood (phase 2 builds these)

- **Hunger, thirst, shade, space, company, health.** Each falls or rises
  over time and with what is in the habitat. Mood is the weakest two.
- **Behaviour is the readout.** Thirsty animals walk to water; hot ones rest
  in shade; stressed ones pace the fence, hold their ears back and bunch up;
  sick ones droop and lag behind. A pin appears only when a need stays low.
- **Health** falls slowly when other needs stay low and recovers with care
  and the vet. At zero an animal is moved to the vet hut automatically (it
  does not die), and the park takes a reputation hit.

## Habitats and buildings

A habitat is any area closed by fence (or by fence and water). It is
recognised automatically: close the ring and the ground inside gets a warm
wash and a name you can change. Animals can only be put in a closed habitat.

| Build | Cost | Footprint | Notes |
| --- | --- | --- | --- |
| Trail | $10 | 1x1 | Visitors and staff walk trails. |
| Fence | $15 | 1x1 | Standard. Strong fence $30 (elephant, rhino); tall $25 (giraffe). |
| Water trough | $250 | 2x1 | Refilled by keepers. |
| Pool | $600 | 3x2 | Elephants spray; others drink at its edge. |
| Mud wallow | $350 | 2x2 | Warthogs and rhinos. |
| Hay feeder | $300 | 1x1 | Grazers; keepers fill it. |
| Browse feeder | $400 | 1x1 | A tall pole feeder for giraffes and elephants. |
| Shade tree | $120 | 1x1 | Grows over two days. |
| Shelter | $700 | 2x2 | Shade and rest; sick animals go here. |
| Rocks | $80 | 1x1 | Rubbing post; enrichment. |
| Bench | $60 | 1x1 | Visitors rest. |
| Sign | $40 | 1x1 | Lifts the mood of visitors who read it. |
| Viewing deck | $500 | 2x1 | On a fence line; big appeal bonus. |
| Kiosk | $900 | 2x1 | Food and drink; you set prices. |
| Toilets | $700 | 2x1 | |
| Keeper hut | $800 | 2x2 | Keepers start their rounds here. |
| Vet hut | $1,500 | 3x2 | Recovery pens; needed before the first rescue. |
| Ranger post | $1,200 | 2x2 | Needed for rescues further out. |
| Lodge | starts built | 3x2 | The gate and ticket office. |

Removing something gives back half its cost; undo (the last 60 actions)
gives back all of it. Building near animals startles them.

## Visitors

- **Arrivals** at the gate every few seconds: `base 40 a day × star rating
  factor (0.5 at 1 star, 1.6 at 5) × season (dry 1.0, wet 0.7, migration
  1.4) × chapter factor`, capped by trail length.
- **Each visitor** has money ($20-80), energy, hunger, thirst, bladder and
  a wish list (see a particular species, see a calf, see a feeding). They
  walk the trails, stop where animals are in view, and score each sighting
  by species appeal, distance, how happy the animal looks and whether it is
  doing something (grooming, spraying, running).
- **Thought bubbles** show the strongest feeling ("Saw a calf!", "Need a
  loo", "Too pricey"). Tap a visitor to read their card.
- **Reviews:** each visitor leaves 1-5 stars on the way out. The park's
  star rating is the average of the last 100, nudged by reputation (rescues
  and releases raise it; neglect lowers it).

## Money: the first numbers

| | |
| --- | --- |
| Start money | $8,000 (sandbox and chapter 1) |
| Ticket | $18 default, $5-40; above $25 visitors start to grumble |
| Kiosk | snack $4, drink $3 (margin 60%) |
| Upkeep | 1% of build cost a day |
| Food | zebra $4/day, warthog $2, giraffe $8, rhino $10, elephant $16 |
| Wages (a day) | keeper $60, vet $110, ranger $80, guide $70 |
| Loan | $5,000 at 8% a season, up to two |
| Rescue | $150-400 in fuel and supplies; donations after a rescue ($200-1,500 by rating) |
| Release | no money, a big reputation boost |

A small park with 6 zebras, 2 keepers and 60 visitors a day should make
about $400 a day before building. The ledger shows income and costs per
season by line.

## Staff

- **Keepers** fill feeders and troughs, clean, and calm stressed animals.
  Each covers a few habitats from the keeper hut.
- **Vets** treat sick and rescued animals in the vet hut, and decide when an
  animal is ready to release.
- **Rangers** patrol and unlock rescues further out (one ranger post per
  distance ring). They also fix fences.
- **Guides** walk with visitor groups along a trail: a big boost to
  sightings and reviews on their route.

Staff are hired from the Money tab, walk the trails and can be tapped.

## Rescues

A banner announces a call. The briefing card shows the animal, the place,
the time limit and the cost to go. Accept, and the map gives way to the
mission screen (a side region of savanna seen from the same top-down
camera). The jeep drives with a thumb stick; dust trails it and bumps throw
it about; fuel is a soft limit.

1. **Fire line (herding):** a grass fire is moving across; drive behind the
   herd to push them through a gap toward the river. Zebras and warthogs.
2. **Mud flats (winching):** a calf is stuck in drying mud; position the
   jeep, run the winch, keep the line tension in the green while the calf
   struggles. Elephants and rhinos.
3. **Tracking:** an injured animal left a trail (prints, broken grass,
   tufts of fur; no blood, so it stays gentle) that fades; follow it, find the animal, dart it from close
   enough but not too close. Any species.

Later types if they earn it: snare removal, flood island, bottle-feeding an
orphan through its first nights.

After a rescue: the jeep comes home with the animal, a fanfare, the vet
hut. Recovery takes a few days. Then you choose: a habitat in the park, or
release to the wild with a send-off (visitors gather, reputation rises, a
page in the rescue story book).

## Story: chapters 1-2

Characters (our own): **Neema**, head ranger, practical and funny; **Dr.
Amani Otieno**, the vet, gentle and stubborn; **Old Joseph**, who ran the
place before you and leaves notes in the lodge.

**Chapter 1: The Dry Year.** You take over Kopje Springs, a run-down
sanctuary with a small zebra herd, one waterhole and a lodge that leaks.
Goals: build a second trough before the waterhole shrinks, open the gate
to visitors, build the vet hut, then the first rescue (a warthog litter
caught by a grass fire). The drought deepens; the chapter's climax is an
orphaned elephant calf found by the drying river, who becomes the park's
heart ("Tembo"). Ends with the first rains.

**Chapter 2: After the Rains.** Green-up brings visitors and a migration
passing the park's edge. Neema finds snares on the boundary: rangers and the
ranger post matter now. New land to buy across the river (riverine woodland)
opens giraffes. The climax: a rhino calf whose mother was lost to poachers
(told gently, off screen), the hardest rescue yet, and the question of
whether Tembo is ready to go back to the wild.

Each chapter has a briefing card, three to five goals, and two or three
story rescues among the random calls.

## Style guide

- **Look.** Top-down map, side-on animals and people, bold dark outlines,
  warm savanna palette, cream cards with hard shadows. Never isometric.
- **Ink** `#2a0f2c` for every outline, the HUD strip and card shadows.
- **Palette:** grass `#e8b955`, darker grass `#d9a548`, dry earth `#e9c88a`,
  tall grass `#d6a63f` with blades `#a8892a` and tips `#f3d27a`; water
  `#3fa7c9`, deep `#2b86ab`, light `#7fd3e6`, mud bank `#c99a55`; trail
  `#efd9a4`; wood `#a8743f` / `#7a4f28` / `#c9935a`; leaves `#4f7a2a` /
  `#6f9a36` / `#8fbf4a`; rock `#a99a8c`. UI: cream `#fff6df`, plum chip
  `#43213f`, money green `#7fc24a`, star gold `#f6cf6a`, visitor pink
  `#e85fa0`, animal brown `#c98a5a`, alert red `#e0533d`, water blue
  `#3fa7c9`, story purple `#7a4fc2`, good green `#2f9e6b`.
- **Zebra:** coat `#fbf7ee`, stripes `#231425`; foals `#f5ead6` with brown
  stripes `#6e4a33`.
- **Outline weights** (world units, before zoom): animals 1.1-1.5, fences
  and trails 2.6 (trails get an ink pass 2.6 wider than the fill), trees
  2-2.4, buildings 2. UI: 2-3 CSS px at phone scale.
- **Type:** the system font stack at 800-900 weight. HUD chips 13 px,
  card titles 16-17 px, body 11-12 px, never under 10 px at phone scale.
- **Cards:** cream, 2.5 px ink border, 12 px radius, a 4 px hard ink shadow
  down and right. Bars are 10 px pills with an ink edge. Buttons are pills
  with a 3 px ink shadow under them.
- **Pins:** a coloured teardrop with a white "!" and a cream label pill;
  blue for water, green for food, red for danger, gold for money, purple
  for story. Phase 6 checks them for colour-blind safety (icon shapes
  differ, not only colour).
- **Motion:** grass sways, water glints, trees breathe, animals blink and
  flick their tails; feedback pops are short and springy. Calm effects
  (setting, or `prefers-reduced-motion`) cuts sway, puffs and pin bobbing.

## Screen layouts

**Phone landscape (915 x 412, also 844 x 390).** The map fills the screen.
A 42 px ink HUD strip on top: money, stars, visitors, animals (chips drop
their words, then the stars and visitors, as the screen narrows), the
season and day in the middle, the speed buttons and the menu on the right.
Four tabs as cream cards in the bottom-left corner. The Build tray sits to
the right of the tabs. The inspect card is on the right (240 px wide),
over the map; the zoom buttons move left of it. Pins and toasts sit over
the map.

**Narrow (under 640 px wide).** The inspect card becomes a bottom sheet
above the tabs.

**Tablet (1180 x 820).** The same layout scaled by up to 1.35, the map
zoomed in to match, with much more map in view.

**Upright phone.** A start screen asks you to start, goes fullscreen and
locks landscape where the browser allows (Android), or asks you to turn the
phone (iOS). Turning the phone upright during play pauses.

## Originality

The genre (park building, visitor management, a money sim) is fair game.
We do not use the famous zoo and park tycoon games' names, characters,
isometric look, UI layout, guest-thought icons, music or signature
features. Our animals, people, places and story are our own. The rescue
missions are this game's own mechanic.

## Phase 1 build notes

- **Files (`games/safari-rescue/next/`):** `index.html`, `style.css`, and
  ES modules in `js/`: `data.js` (tables, palette), `grid.js` (the tile
  grid, terrain, placement rules, undo, habitats; pure), `herd.js` (zebra
  behaviour; pure), `camera.js` (pure), `save.js` (versioned save and
  migration; pure), `gfx.js`, `zebra.js` (the rig and its part sprites),
  `scenery.js` (cached terrain chunks, trails, fences, trees, troughs),
  `world.js` (draw order, ghost, loupe, pins, hit tests), `fx.js`,
  `audio.js`, `ui.js` (DOM: HUD, tabs, tray, card), `main.js` (loop, input,
  test handle `window.safari`).
- **Map:** 64 x 40 tiles of 32 world units. The river and waterhole are
  smooth shapes; a tile is water when its centre falls inside them.
- **Habitats:** ground joined eight ways (so a corner-only join is a gap),
  with fence and water as walls; a region that reaches the map's edge is
  open, any other is a closed habitat. You cannot remove (or undo) a fence
  that would let animals out.
- **The zebra rig:** part sprites (torso, neck with mane, head, ears, two
  leg segments; near and far shades) on a skeleton. The walk is a four-beat
  lateral sequence, the gallop gathers hinds then fores; feet are placed by
  two-bone IK so hooves stay planted (gait phase advances with distance).
  Stances: stand, graze, drink, alert, groom; one-shot idles: tail flick,
  head toss, ear twitch, weight shift, body shake, look round; springs on
  tail and ears.

## Phase 2 build notes

- **Files:** `herd.js` is gone. `animals.js` is the species-driven animal
  sim (pure): `makeZoo`, `arrive` (a group: adults, the first a mother, and
  calves), `startHerd`, `moveTo` (an animal and its calves), `stepZoo(park,
  zoo, dt, sky)`, `startle`, `problems` (pins), `advice`, `mood`, and the
  save pair `zooToSave` / `zooFromSave`. `sky.js` is the clock and weather
  (pure): `skyAt(time, seed)` gives the day, time of day, season, weather,
  heat, rain, cloud, wind, the sun's shadow and the light to multiply over
  the scene. `rig.js` is the shared rig (part sprites, two-bone IK legs,
  gait tables: walk, pace, trot, gallop, rotary, amble; stance table;
  springs; hooks for each species' own parts). `zebra.js`, `elephant.js`,
  `giraffe.js`, `warthog.js`, `rhino.js` hold each species' proportions
  (adult and calf), stances, gaits and extra parts (trunk, tusks, ossicones,
  horns, warts and so on). `beasts.js` picks the right one for drawing and
  portraits.
- **Species table** (`SPECIES` in `data.js`): speeds, strides, need rates,
  what each eats (`graze`, `browse`, `feeder`, `dig`) and how it cools
  (`shade`, `pool`, `wallow`), space per animal, company range, fence,
  arrival group, social habit (`groom`, `neck`, `dust`, `kneel`, `rub`),
  names and hit box. The numbers follow the species table above.
- **Needs** (`NEEDS`): hunger and thirst drain (thirst faster in the heat
  and when running); shade drains in the sun and recovers in shade, mud, a
  pool spray, at night and in rain; space and company drift towards what
  the habitat gives (tiles against `space` per animal, the group's size
  against `company`; a fence too weak for the species caps space). Health
  falls while a need sits under `low` and recovers while the weakest two
  average over `well`. Mood is the weakest two, capped by health. Health
  stops at `floor` (0.02): the vet hut that takes sick animals comes later.
- **Behaviour,** in order: very ill animals lie down (in shade if they can);
  calves stay at their mother's heel and nurse while she eats or drinks (a
  hungry or thirsty calf, or one that has lost her, fends for itself);
  thirst; heat (each species' `cool` list in order); food; social habits;
  wandering with the group. A startle makes everything near bolt, the
  closest first.
- **Habitats** now know their water, shade (trees, planted trees from half
  grown, shelters), browse, feeders, wallows, pools, rubbing rocks, grass,
  fence kinds and how much room their animals need (`habitatInfo`, kept in
  `zoo.hab` for regions with animals). Pins come from `problems()`: one per
  group, the worst first, shown only after a problem lasts `pinAfter`
  seconds; empty feeders get their own.
- **Builds:** strong and tall fences, pool, mud wallow, hay and browse
  feeders (each holds 1 and empties as animals eat; Refill costs $40 / $60),
  shade trees (grow over two days), shelter and rocks, at the costs in the
  table above. The tray has three pages: Trails & fences, Water & food,
  Shade & play.
- **Sky:** a game day is 150 sim seconds; a park opens at 7am. Seasons of
  12 days, dry then wet; each day's weather is drawn from the season's odds
  by seed (clear, hazy, hot, cloudy, showers, storm). The scene gets a warm
  dawn and dusk, a blue night with fireflies, cloud shadows, rain, heat
  shimmer, birds; shadows follow the sun. Sound: wind, rain and water beds,
  birds (a chorus at dawn), doves, cicadas in the heat, crickets and frogs
  at night, and each species' call.
- **Save** is `v: 2`: `animals` (species, calf, mother, the six needs)
  replaces `herd`, and objects keep their feeder fill and planting time.
  A `v: 1` save migrates its zebras.

## Phase 3 build notes

- **Files:** `trails.js` (the trail network, pure: `trailNet(park)` cached by
  `park.rev`, distance fields to the gate, each building kind or a tile,
  where each building is used from, `stepWalk` for anyone walking it),
  `visitors.js` (the crowd, pure), `staff.js` (the crew, pure),
  `economy.js` (the books, pure), `sandbox.js` (ready-made habitats and the
  sandbox park; the care bot uses its `settle`), `people.js` (drawing
  visitors and staff, thought bubbles).
- **The day:** the gate opens at 7am (`HOURS.open`, tod 0.3), the last
  visitors come in at about 3:30pm (`lastIn`), everyone heads for the gate
  from 5pm (`closing`) and the park shuts at 7pm (`close`), when the
  evening's bills are paid (wages, animal care, upkeep, loan interest).
- **Visitors** come in groups (a leader and followers who stay with them).
  How many a day: `VISITORS.base`, times the star rating, the season and
  the animals' appeal (`APPEAL`, calves count extra), capped by the trail
  length (`perTrail`, `max`). At the gate each group weighs the ticket
  against a fair price (`fair`: 12 + 3 per star); above it some turn back,
  and above `grumble` those who pay grumble. Children pay half. Inside they
  walk the trail network, preferring tiles they have not seen and decks,
  and stop when an animal is in view: what they see scores by the
  species' appeal, distance, the animal's mood and what it is doing
  (a calf, a dust bath, necking); a deck adds range and a guide nearby adds
  a third. Wishes (see the giraffes, a baby, a feeding) tick off as they
  happen. Needs (hunger, thirst, loo, energy) drain while they walk; they
  look for a kiosk (queue, prices against `SHOP`), toilets (two at a time)
  or a bench (shade helps). Leaving, they write a review (1-5) from their
  happiness, what they saw and what they lacked; the last
  `ECON.reviews` set the stars, nudged by how well the animals are kept
  (`econ.rep`). Thought bubbles show what they feel.
- **Staff** (`STAFF`, up to `MAX_STAFF`): keepers refill feeders under half
  full (paying for the feed) and keep lonely or stressed animals company;
  vets treat animals under `NEEDS.sick` (+`vetCure`); rangers mend worn
  fences; guides walk the trails, and visitors near them see more. They
  start at the lodge (no keeper hut yet), walk the trail to the tile nearest
  their job, then step off it to work.
- **Fence wear** (`WEAR`): every fence of a lived-in habitat wears each
  day, faster with elephants or rhinos and with stressed animals. Past
  `worn` the habitat's fence counts as unsafe (`fenceOk` fails, a red pin,
  stress) until a ranger mends it or you repair it from its card
  (`ECON.repair` a tile). Rangers go out from `fix`.
- **Money:** the balance is still `park.money`; building spends it
  directly and `note()` books it on the ledger, everything else goes through
  `book()`. Lines: tickets, kiosk sales, building, kiosk stock, wages,
  animal care, feed, upkeep (1% of what is built, a day), repairs,
  transfers, loan interest. The day's and the season's ledgers are kept;
  closed seasons (the last four) show in the Money tab. Loans of $5,000 at
  8% a season, up to two. New arrivals are paid transfers from another
  sanctuary (`ECON.transfer`) until rescues arrive.
- **Sandbox:** the starting herd plus a habitat for each other species
  (the right fence, water, shade, food, mud or pool), trails to each with
  a deck and a sign, a kiosk, toilets, benches and five staff, with $20,000.
  Chosen from the title screen or the menu (tap twice if a park is saved).
- **Save** is `v: 3`: `econ` (prices, ledgers, loans, reviews, the day),
  `staff` (role and name), `mode`, and `park.wear`. A `v: 2` save opens
  with fresh books and no staff; the lodge is added to an old park. The
  crowd is not saved: a reload starts the day's visitors afresh.
- **Bot:** `runPark()` in `scripts/safari-rescue-bot.mjs` runs a whole park
  for days. A well-run sandbox earns about $700-1,300 a day at 4.1-4.2
  stars with 75-120 visitors; a careless one ($28 ticket, no kiosk, loos or
  benches) falls below 3 stars and loses money as visitors stop coming.

## Phase 4 build notes

- **The swap:** the game moved up from `next/` to `games/safari-rescue/`
  (asset paths `../../assets/`, no `noindex`); the old lane game was
  deleted, and `_redirects` sends `next/` and `next/*` to the game. Its
  GAMES entry is now Strategy, with new card art, tagline and SEO tags.
- **Files:** `rescues.js` (pure: calls, blocking reasons, accepting,
  recovery, admitting sick park animals, finishing a mission, placing,
  release, the story book, save), `mission.js` (pure: the jeep and the
  three missions), `jeep.js` (drawing the jeep), `missionview.js` (the
  mission screen: ground, fire, mud, signs, the overlay, input and HUD),
  `rescueui.js` (banner, briefing, result, story book, send-off, curtain);
  `scripts/safari-rescue-pilot.mjs` plays missions for the tests.
- **Buildings:** the Rescue page of the Build tray has the vet hut ($1,500,
  3 x 2, a clinic and a straw yard where up to four patients rest in view)
  and the ranger post ($1,200, 2 x 2). Both must touch a trail. The vet hut
  is needed before any call can be taken; far calls (40% of random ones)
  need a ranger post. The sandbox has both.
- **Calls** (`RESCUE`): the first comes on day 1 at about 9am, then one
  every 1.2-2.6 days, only in open hours. A call waits half a day (story
  calls wait for ever), shows as a purple banner and a radio pin on the
  lodge, and costs $150-250 to go ($300-400 far out). The park pauses while
  you read the briefing; "Build it" opens the tray on the missing building.
- **Missions** (`mission.js`, its own tables at the top): a 1,200-1,500 x
  700 region seen from above, the camera following the jeep. The jeep
  turns towards the stick, slows in tall grass and badly in mud, bumps on
  termite mounds, and uses fuel; on an empty tank it crawls on fumes.
  - *Grass fire* (70 s): the herd flees the jeep and the flames; push it
    through the gap in the thorn line to the safe ground by the river.
    HORN scares everything near into a run. A calf can freeze in the smoke
    until the jeep sits still beside it. 60% must reach safety; up to three
    come home.
  - *Stuck in the mud* (75 s): park on the firm ring, then hold WINCH. The
    line's tension must stay in the green; the calf thrashes (it warns
    first) and the line slips if held in the red. The calf comes home.
  - *Injured animal* (120 s): prints, broken grass and fur fade from the
    oldest end; LOOK scans further. Once spotted, DART it from the green
    ring while stopped: too close and it bolts. Three darts.
- **After:** the result card names who is safe and books donations
  ($200-1,500 by stars and how cleanly it went) and fame. The jeep then
  drives in at the gate and along the trail to the vet hut with the
  patients hidden until it arrives. Recovery takes 2-3 days, half speed
  with no vet on staff. Then from the vet hut card: "To a habitat" (tap a
  closed habitat) or "Release" (a sundown send-off, fame, the page reads
  released). Orphan calves and rhinos cannot be released; a park animal
  can be released only if it was rescued.
- **Sick animals:** with a vet hut, a park animal at health 0.05 or below
  is taken in (a small fame loss) and recovers like a patient.
- **Story book:** a page per rescue (who, where, the day, a line about how
  it went, and where they are now), from the Animals tab, the vet hut card
  or an animal's Story button.
- **Transfers** are now only for a species you already keep; new species
  come by rescue.
- **Save** is `v: 4`: `rescue` (seed, next call time, the waiting call,
  the ward with each patient's recovery, the book, counts). A `v: 3` save
  gets a fresh rescue state.

## Phase 5 build notes

What phase 5 added, and where it lives.

- **Story** (`story.js`, pure; screens in `storyui.js`). The three people
  (`CAST`: Neema, Dr. Amani Otieno, Old Joseph) are drawn with the visitor
  and staff figure from `people.js`, head and shoulders on a warm card.
  `CHAPTERS` holds each chapter's briefing, goals, end and (chapter 2) a
  choice. A goal is either a check on the park (`check(ctx, st)`) with a
  grant, or a story rescue (`call`), met once a page with its `storyId` is
  in the story book. `after` gates a goal on others; story calls only come
  once their goal is open, in open hours, never expire and survive a
  decline. A failed story rescue is offered again 0.4 of a day later.
  - Chapter 1, *The Dry Year*: a second trough or a pool ($400), 25
    visitors ($300), a vet hut ($500), then the story calls in order: Red
    Ridge (fire, warthogs), Thorn Gully (track, a zebra mare) and Kito Pan
    (mud, the elephant calf, named Tembo), and the first rains ($500).
  - Chapter 2, *After the Rains*: Tembo in a habitat with a strong fence,
    water and shade ($600), 3.5 stars ($400), a ranger post with a ranger
    hired ($500, which reveals three snares on open ground near the north
    and east edges), the snares cleared ($600: tap a snare's pin; it needs
    a ranger on staff), Riverbank Woods bought ($1,000 back as a fund
    grant), then Fig Tree Bend (track, a giraffe) and Mbuni Plain (mud, far
    out, a rhino calf named Shaba). The end asks whether Tembo goes with a
    wild elephant family (a forced release, with a send-off) or stays.
  - After chapter 2: free play, with a line saying more chapters are coming.
  - Random calls stay off until Red Ridge is done, and only for species the
    story has opened (`allowed`): zebras and warthogs, elephants after Kito
    Pan, giraffes once the woods are bought, rhinos after Shaba.
  - `stepStory` sets `R.storyMode`, `R.allow` and `R.random` at the top of
    each step, from what was done before it, so a goal ticked off shows in
    them a step later.
  - Older saves: `catchUp` ticks off chapter 1's goals the park has already
    met, quietly; a park that has met them all starts at chapter 2.
  - Grants go in the accounts as a new income line, Grants.
- **Speech card** (`#say`): story lines queue and move on by themselves
  (3 s plus a little per character) or on a tap; under them sits at most one
  tutorial hint with an ✕. **Goals chip** (`#goals`) under the money shows
  `done/total` and the next goal; tap it for the chapter card. The chapter
  card pauses the park while open.
- **Tutorial** (`tutor.js`, pure): `HINTS` in order, each with `when` and
  `done`; `nextHint` returns the first not seen, not done and wanted now.
  Done or put away, a hint is seen for good (saved in the save's `hints`). The
  `did` flags (tapped an animal, the lodge, a plot; sped up; opened the
  goals or a tab) are set in `main.js`.
- **Land** (`PLOTS`, `grid.js`): three plots. Kopje Springs (west of the
  river, yours), Riverbank Woods (east of the river, north of
  `PLOT_SPLIT`, $6,000) and Kopje Hill (east, south of it, $4,000).
  `park.land` is the set owned; building on land you don't own is refused
  ("Not your land yet"). A new park starts with Kopje Springs only; a park
  from before phase 5 owns all three. Unowned land is hatched with a dashed
  edge, with a For sale board and a coin pin; tap either, or the land, for
  the plot card with a Buy button.
  - Each plot has its own look, added on top of the generated park
    (`plotLooks`, its own rng so older parks keep their layout): the woods
    turn dry ground green and add fever trees, figs and bushes; the hill
    is drier, with more rocks and a red-earth wash. Added scenery
    (`park.extra`) never sits under a building from a save or inside a
    habitat.
  - Scope change: the second region's species is the giraffe (the woods
    open giraffe rescues), not a sixth species. Kopje Hill is a third plot
    with no species of its own: room to grow.
- **Seasons** (`seasons.js`, pure; the levels come from `skyAt`):
  - *Drought*: the dry season's `drought` rises from day 4 to day 11 of the
    season (to 1 in the first dry season, 0.8 later). The waterhole dries
    from its rim in tenths (`park.dried`): those tiles stop being drinking
    spots, and the ground shows a cracked basin. A toast and a line from
    Neema at 0.45.
  - *Rains*: the first rain of each wet season sends the animals bolting
    about playfully (`frolic`), with hearts, a toast and a fanfare. The
    grass greens over the wet season's first three days (phase 1).
  - *Migration*: on days 4-8 of a wet season, a wave of 12 zebras and an
    elephant family (three and a calf) sets out mid-morning down a route of
    open ground from the north edge to the south (`migrationRoute`, a
    Dijkstra kept to a lane seven tiles in from the east edge, never
    through water, fences or a habitat). They walk and graze; a pin leads
    the camera to them. Visitors come 1.4x as often on those days. If
    habitats close off every way through, the herds go round (a toast).
- **Daily call** (`dailyCall`, `dailyDone` in `rescues.js`): once a real day
  (the device's date), once the vet hut is built and, in the story, after
  Red Ridge. The kind follows the weekday (`DAILY.types`) and the rest comes
  from the date, so it is the same for everyone; if no species the park may
  meet suits the weekday's kind, another kind is picked. It waits all day,
  even if declined. Answering pays a $300 bonus and builds a streak (days
  in a row), shown in the menu.
- **Music** (`music.js`): Web Audio, scheduled a quarter second ahead each
  frame. Voices: kalimba, warm pads, plucked bass, shaker, two hand drums
  and a breathy flute. Dry season in A minor, wet in C major, night a soft
  G at 70 bpm, a deep drought thins to pads, bass and a slow drum at 76 bpm;
  the day plays at 88. Layers come in with how well the park is doing
  (animals' mood and the stars): bass from 0.2, shaker from 0.4, drums from
  0.55, the flute above 0.75 (and at dawn). Missions have a driving E
  minor cue at 112. The menu's Music toggle saves with the settings.
- **Clear land** (owner's request): a tool on the Trails & fences page.
  Drag over an area (up to `AREA_MAX`, 12 tiles a side) to clear the
  bushes ($10), trees ($40) and boulders ($60) on land you own
  (`CLEAR_COST`); tiles with nothing on them are only outlined. A single
  bush, tree or boulder can also be cleared from its card. One drag is one
  undo step, which puts them back. Cleared tiles are saved
  (`park.cleared`), since scenery is otherwise made again from the seed.
  Trying to build on scenery says how to clear it.
- **Transfers** (1.94.1, owner's request): the Animals tab lists all five
  species. One you have met (living in the park, in the vet hut, or with a
  page in the story book) can be bought at `ECON.transfer`; the others are
  greyed out with "Rescue one first". New species still come by rescue.
- **Save** is `v: 5`: `story`, `seasons` (which events were announced),
  `daily` (last answered, offered, streak, best), and `park.land`. A v4
  save gets `null` for all three and catches up (above).
- **Test handle** additions: `ST`, `SE`, `story()`, `storyStep()`,
  `today()`, `checkDaily()`, `tutor()`, `chapters()`.

## Phase 6 build notes

Balance and polish, measured with bots and screenshots.

- **Season bot** (`scripts/safari-rescue-seasons.mjs`): `runSeasons({ days,
  seed, style, switchAt })` starts a new story park and steps everything
  `tick()` in `main.js` does (animals, crew, crowd, rescues, seasons,
  story, books), with a scripted player deciding every few sim seconds.
  Missions are played by the pilot's autopilot. `good` builds the second
  trough, kiosk, loos, benches, sign, deck and vet hut, hires a keeper
  (later a vet, a guide, a second keeper, a ranger), prices the ticket one
  under what visitors think fair, answers affordable calls, builds each
  rescued species a proper habitat (or releases what it cannot house),
  clears the snares and buys the woods. `careless` charges $28, builds the
  vet hut late and nothing else, hires nobody and puts every patient in the
  zebras' habitat. `node --no-warnings scripts/safari-rescue-seasons.mjs
  24 1` prints a line a day for good, careless and careless-then-good.
- **What it showed, and what changed.** Before: a good park was at 4.5
  stars with six zebras, made $1,000-2,000 a day and finished chapter 2 in
  one day (the story calls came back to back); a careless park still made
  money. Changes (all in `data.js` unless named):
  - Costs: upkeep 2% of what is built a day (was 1%); care zebra $10,
    warthog $5, giraffe $20, rhino $25, elephant $40 (was 4/2/8/10/16);
    wages keeper $80, vet $140, ranger $100, guide $90 (was 60/110/80/70).
    Patients in the vet hut now cost their care too (`careOf(zoo, ward)`,
    `stepEcon(..., ward)`).
  - Rating: reputation is capped at +0.3 (`ECON.rep`, was +0.5) with a
    gentler slope; fame per rescue 0.08, per release 0.15, at most 0.5,
    fading 8% each evening (was 0.1, 0.18, 0.6, 3%). Donations $150-900
    (was $200-1,500).
  - Visitors like variety (`VISITORS.variety`): a first sighting of a
    species lifts their day 1.3x, each repeat of a species they have seen
    less (1 / (1 + 0.45 per repeat)). A one-species park reviews about 3.5;
    a varied one with a deck and a guide about 4.2.
  - Story calls wait `RESCUE.storyGap` (1.2 days) after the last story
    rescue comes home (`story.js`).
- **Where it landed** (seeds 1-4, 24 days): a good park sits at 4.1-4.4
  stars, nets about $500-1,000 a day in season 1 and $900-1,500 with more
  species, never borrows, and has Tembo by day 4 and chapter 1 done at the
  rains. A careless one falls to about 2.4 stars, loses $100-170 a day by
  the end and is stuck in chapter 1. Careless until day 13 then good, it
  is back over 4 stars within three days and making money again. The
  tests run seeds 1 and 2.
- **Accessibility.** Every pin kind has its own glyph (drop, leaf, sun,
  squeeze arrows for cramped, heart for lonely, cross, fence, radio, coin,
  house for ready to go, chevrons for the migration, a wire noose for a
  snare, a queue, a bench, WC) and its label; danger pins (`col: 'bad'`)
  have a diamond head instead of a round one, so urgency never rests on
  colour. Every font under 11 px is `max(10px, ...)`, since the UI scale
  falls to 0.85 on small phones.
- **Layout fixes from screenshots** (915 x 412, 844 x 390, 1180 x 820, every
  screen): the call banner and toasts centre on the open map between an
  open panel (`body.paneling`) and an open card, so they never cover them
  or the zoom buttons; mission toasts sit under the hint card; the tray's
  pictures sit in the flow above their names; card titles keep clear of
  the close button; the title card keeps clear of the arcade's pill (its
  intro line hides on short screens). Portraits: `fit` on the giraffe's
  portrait box keeps its head in frame; the warthog's and rhino's boxes
  are wider, so tusks and horns stay in.
- **Performance.** With 40 animals and about 125 visitors, the game's own
  script takes 1.8-4.6 ms a frame in headless Chromium at 2x (the rest
  there is software rasterising, which a phone's GPU does). Zoomed out
  under `FAR_ZOOM` (0.55), people are drawn as a few rectangles
  (`farPerson` in `people.js`).
- **Sound.** Measured with an analyser on the master bus in headless
  Chromium: the music peaked as high as a tap and above the coin and the
  zebra's call. Master is now 0.8 (was 0.5), the music bus 0.15 (was
  0.28), and the coin, radio, zebra and warthog calls are louder. The
  player's actions now peak at 0.07-0.32 against the music's quiet bed.
- **Calm effects** already covered shake, particles, sway, pin bobbing,
  rain density and shimmer; no change was needed.

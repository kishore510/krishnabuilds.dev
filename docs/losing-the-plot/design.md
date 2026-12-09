# Losing the Plot: design

The design for the allotment rebuild, written in phase 1. Every later phase
reads this before building. Numbers are first guesses; phase 6 tunes them
with the year bots. Where a phase finds something better, it changes this
file in the same PR and says why.

## The pitch

You take on a neglected allotment in late winter. Each weekend you visit,
choose what matters most with the daylight and energy you have, and do the
jobs by hand: fork the ground, draw a drill and sprinkle seed, pull a weed
slowly so the root comes out whole. Then you go home, the week passes in a
moment, and the next visit opens on what grew, what the weather did and
what the weeds got up to. Over the years the plot gets better (or wilder),
and the committee keeps an eye on which.

### Pillars

1. **Real gardening, made playable.** Every rule is one a gardener would
   nod at: sowing windows, soil that must warm up, couch grass that comes
   back from every snapped bit of root. The game simplifies, it never
   invents.
2. **Below ground matters.** The side view cuts the soil away. Roots,
   tubers, nodules, rhizomes and worms are drawn as carefully as leaves,
   and most of the game's secrets are down there.
3. **Choices, not timers.** Nothing happens in real time while you are
   away, and nothing ticks while you think. A visit has a budget of
   daylight and energy; the week runs only when you go home.
4. **Gentle stakes.** Crops fail, weeds win a bed, the committee writes a
   letter, but every setback can be put right next visit.

## The loops

- **Seconds: a job.** Pick a tool, do the gesture: push the fork in and
  lever, drag a drill and sprinkle seed along it, pull a weed with a slow,
  even drag. Every job answers with a puff, a pop or a snap.
- **Minutes: a visit** (a Saturday morning, 3-8 minutes of play). Look
  over the plan view, pick the beds that matter, do jobs in the side view
  until the daylight or your energy runs out, then Go home.
- **A moment: the week passes.** The sim runs seven days of weather,
  growth, weeds and (phase 3) pests, and the next visit opens on a summary:
  seven day cards, then a line for each thing that changed.
- **A quarter: the committee walk-round** (weeks 13, 26, 39, 52): a nod, a
  friendly note or a letter.
- **A year: the plot remembers.** Weeds that seeded come up thick, rotation
  and fertility carry over, perennials come good. A harvest diary page per
  year (phase 4).

## The calendar

- 52 weeks, week 1 starting on 1 January. A visit is the Saturday of the
  week. Months by week: Jan 1-4, Feb 5-8, Mar 9-13, Apr 14-17, May 18-22,
  Jun 23-26, Jul 27-30, Aug 31-35, Sep 36-39, Oct 40-43, Nov 44-48, Dec
  49-52. "Early", "mid" and "late" split each month.
- The game starts in **week 8 (late February)** of year 1.
- **Climate** (a lowland English site; weekly means are interpolated from
  the monthly ones, with weekly noise of about 2.5 °C):

  | Month | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | Mean air °C | 4.5 | 5 | 7 | 9 | 12 | 15 | 17 | 16.5 | 14 | 10.5 | 7 | 5 |
  | Wet days / week | 3.5 | 3 | 3 | 2.5 | 2.5 | 2 | 2 | 2.5 | 2.5 | 3.5 | 3.5 | 3.5 |
  | Frost nights / week | 2.5 | 2.5 | 1.5 | 0.7 | 0.15 | 0 | 0 | 0 | 0 | 0.2 | 1 | 2 |

- **Frost dates:** the last frost is usually in week 19 (mid May), the
  first in week 43 (late October). Frost-tender crops (courgettes, runner
  beans) go out after week 21.
- **Soil temperature** lags the air: each day the soil moves 30% of the way
  towards the day's air temperature, damped further by wet soil. Bare, dug
  soil warms a little faster than turf; a cloche adds 2-3 °C (phase 3).
- **Weather the player sees:** each day of the week has a symbol (sun,
  cloud, rain, frost) and a temperature. Phase 2 adds dry spells (a high
  that sits for two to four weeks, more likely May-August) and wet weeks
  (a run of lows, more likely October-January), drawn from the same table.

## The plot

- A **ten-rod plot**, 25 m x 10 m, as one grid of 0.5 m cells, **50 x 20**.
  Both views draw this one grid. Each cell has a kind (bed, grass, path,
  shed, butt, compost, pond, perennial) and its own soil.
- **Layout:** the shed, water butt and three compost bays at the gate end
  (x 0-8); a grass path down the middle (y 9-10); **ten beds**, five above
  the path and five below, each **6 x 7 cells (3 m x 3.5 m)** with half a
  metre of grass between; the far end (x 45-49) for perennials (rhubarb
  and currants, phase 5). The pond arrives in phase 3.
- **Rows:** a row is one line of cells (one y) along a bed, 3 m long. Rows
  are 50 cm apart, which suits most crops; crops that want more space take
  every other row, the card says so. Plants sit at a position along the row
  (in cells, a float), so spacing within the row is real (beans 20 cm).
- **The side view** is a slice through the whole plot along one grid row:
  every bed, grass strip and path it crosses, with the shed, butt and
  compost drawn behind at their x. It scrolls along the slice and opens
  centred on the selected bed.
- **Bed state:** each cell is `turf` (neglected, matted), `rough`
  (forked once), `dug` (forked and turned) or `tilth` (raked fine, phase 2).
  A sown cell remembers the drill.

## Soil

Each cell holds four numbers, 0-1, plus the shared temperature:

| | What it is | Goes up | Goes down |
| --- | --- | --- | --- |
| **Moisture** | water in the top 30 cm | rain (about 0.06 a wet day), watering | drying days (0.02-0.06 a day by temperature), thirsty crops, weeds |
| **Fertility** | food for crops | compost (+0.15 a barrow), manure (+0.25), legumes' nodules (+0.02 a week in flower) | hungry crops (brassicas, potatoes, squash most) |
| **Structure** | crumb and drainage | compost, green manure, digging when moist | digging or treading when wet, bare soil in heavy rain |
| **Temperature** | soil °C (plot-wide, per cell offset later) | sunny weeks, cloches | cold nights, wet soil (slower to warm) |

- Soil colour shows its state: pale and cracked when dry, dark and crumbly
  when moist and in good heart, slick and grey-brown when waterlogged.
- **Phase 1** builds moisture, fertility and temperature; structure is
  stored and drawn but only digging changes it.

## Crops for the first release

Eleven crops across the rotation families. Sowing windows are weeks (the
card shows months). "Germ." is days to emerge at a warm-enough soil; cold
soil slows it. "Crop" is weeks from sowing to the first harvest in a
normal year. Spacing is within the row.

| Crop | Family | Sow (weeks) | Min soil °C | Germ. | Crop | Spacing | Needs and notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Broad bean** 'Longpod' | Legumes | 7-16, 42-47 | 5 | 10-21 | 14-16 (autumn: 30) | 20 cm, double rows | Hardy to -8 °C. Nodules fix nitrogen. Pinch the tops when in flower (blackfly). Pods ready when they bulge; over when black and leathery. |
| **Pea** 'Greenshaft' style | Legumes | 12-24 | 7 | 7-14 | 12-14 | 5 cm | Needs pea sticks or netting to climb. Mice eat the seed (phase 3). |
| **Runner bean** | Legumes | 21-25 (after frost) | 12 | 7-10 | 12 | 20 cm | Tender. Needs a wigwam of poles. Thirsty; flowers drop in drought. |
| **Kale** | Brassicas | 16-24 | 7 | 7-12 | 16-20 | 45 cm (every other row) | Hardy; picks all winter. Pigeons and cabbage whites (net it). Clubroot in acid, unrotated beds. |
| **Cabbage** (summer) | Brassicas | 10-18 | 7 | 7-12 | 18-22 | 45 cm (every other row) | Firm the soil. Bolts in drought. Collars against root fly. |
| **Carrot** | Roots | 14-27 | 7 | 14-21 | 12-16 | 5 cm, thin to 10 | Sow thinly; thinning lets carrot fly in. Fork splits them in stony or fresh-manured soil. |
| **Parsnip** | Roots | 9-20 | 7 | 21-28 | 30+ | 15 cm | Slow and fickle to come up; fresh seed only. Sweeter after frost. |
| **Beetroot** | Roots | 15-28 | 8 | 10-14 | 10-12 | 10 cm | Each "seed" is a cluster: thin to one. Bolts if sown cold. |
| **Onion** (sets) | Onions | 10-15 | 5 | (sets: 10-14) | 20-22 | 10 cm | Birds pull the sets out. Shallow roots: weeds hit them hard. Lift when the tops fall over. |
| **Potato** (first early) | Potatoes | 12-16 | 7 | (shoots: 21-28) | 12-14 | 30 cm, every other row | Earth up as they grow; frost blackens the tops. Blight in warm wet weeks (phase 3). Fork carefully. |
| **Courgette** | Squash | 20-24 (after frost) | 12 | 7-10 | 8-10 | 90 cm, one per 2 cells across 2 rows | Tender, hungry, thirsty. Pick at 15 cm or it becomes a marrow in a week. |
| **Lettuce** | Salads | 10-34 | 5 | 7-10 | 8-10 | 25 cm | Sow little and often. Bolts in heat and drought. Slugs' favourite. |

Each crop has stages, each drawn above and below ground: **sown**
(swelling seed), **sprouting** (root down, shoot up, below ground),
**seedling** (the first leaves: cotyledons for most, a hooked shoot for
beans and peas, a grass-like loop for onions), **young**, **growing**,
**flowering** (where it matters), **cropping** (the harvest ready) and
**over** (bolted, gone to seed, haulm dying back). Growth is counted in
**growing degree days** above a base temperature (beans 3 °C, most crops
5 °C, tender crops 10 °C), slowed by dry soil, low fertility and weed
competition.

### Broad bean (built in phase 1)

| Stage | Growing degree days (base 3 °C) | Above ground | Below ground |
| --- | --- | --- | --- |
| Sown | 0 | nothing | a fat bean, 5 cm down |
| Sprouting | needs soil 5 °C+; 0-70 | nothing | the radicle, then a hooked shoot pushing up |
| Seedling | 70-150 | the hook straightens; the first pair of grey-green leaflets | tap root with first laterals |
| Young | 150-280 | 3-5 leaf pairs, 15 cm | laterals, the first pink nodules |
| Growing | 280-420 | square stem to 60 cm, a side shoot from the base | a spread of laterals, nodules thick |
| Flowering | 420-560 | white flowers with black blotches up the stem | same |
| Pods | 560-700 | slim green pods held upright | same |
| Ready | 700-880 | fat pods bulging, starting to droop | same |
| Over | 880+ | pods black and leathery, leaves yellowing to black | roots browning |

An autumn-sown bean sits at the young stage through winter (very little
growth below 5 °C) and flowers in early May. A hard frost (-4 °C or
colder) nips the tops of plants past the young stage: they lose a little
growth but sprout again from the base. Seed in cold, wet soil (below 5 °C
and wet for three weeks) may rot before it comes up.

## Weeds

Weeds come from the **seed bank** (each cell has a number for annual weed
seed, raised when a weed sets seed and lowered as seedlings come up) and
from **perennial roots** already in the soil.

| Weed | Kind | How it spreads | Counter |
| --- | --- | --- | --- |
| **Groundsel** | annual | flowers and seeds in 5-6 weeks, all year; seed blows to nearby cells | hoe as seedlings; pull before the white puffs |
| **Chickweed** | annual | a sprawling mat; flowers and seeds through mild winters | hoe; it pulls easily |
| **Hairy bittercress** | annual | seed pods that pop when touched, flinging seed up to 1 m: pulling one in seed spreads it | hoe early; pull gently before the pods ripen |
| **Dandelion** | perennial | a tap root; any piece over 2 cm regrows in about 3 weeks; seed clocks blow far | fork it loose, then a slow pull; never let it flower |
| **Couch grass** | perennial | white rhizomes 5-15 cm down, creeping 5-10 cm a week in the growing season and branching into the next row; every node can shoot, so every snapped bit regrows | fork the bed and pick out every white bit; pulling in firm soil snaps it; mulch (phase 2) starves it |
| **Bindweed** | perennial | brittle white roots deep down; twines up crops in summer | dig out what you can, again and again; it weakens |

Annual seedlings are hoed (phase 2); a hoe swipe that goes too deep cuts
shallow-rooted crops (onions). Weeds compete: each weed in a cell slows the
crops in it, and a cell more than half covered stops them.

### Couch grass (built in phase 1)

- A couch plant is a set of **rhizome pieces**. A piece lies along one row
  between two positions, at a depth of 5-15 cm, with nodes every 4 cm and a
  **shoot** (a tuft of grass) every half metre or so.
- **Spreading:** each week with the soil above 5 °C, a piece's ends creep
  (about 0.12 cells, 6 cm, a week, more in a warm moist spring), new shoots
  rise from it, and in spring and summer it may send a branch into the next
  row. In winter it sits still.
- **Pulling** a shoot: the hand pulls the rhizome that runs from it. In firm
  soil only about 30 cm of it comes before it snaps; in forked (loosened)
  soil the whole loosened run comes out. Pull too fast and it snaps early.
  What is left in the ground stays, marked "snapped root: will regrow", and
  makes a new shoot in a week or two.
- **Forking** a cell loosens the soil and lifts any rhizome in it: the
  white roots show on the surface, and pulling them then gets them out
  whole. A cell with no rhizome left counts as clear.
- Couch in a bed cell takes moisture and fertility and stops a crop in the
  same cell growing well. A bed is **uncultivated** to the committee while
  more than a third of it is under weeds.

## A visit: daylight and energy

- **Daylight** is minutes of the morning you can stay: 180 in winter
  (weeks 1-8, 45-52), rising to 300 in June. Each job costs minutes, and
  walking costs a minute per 5 m. When the light goes, the visit ends.
- **Energy** is 100 at the start of a visit. Heavy jobs cost more of it
  than of daylight, so a day of digging ends early, a day of sowing and
  weeding does not.

| Job | Daylight | Energy |
| --- | --- | --- |
| Fork a cell (turf) | 7 min | 7 |
| Fork a cell (already dug) | 4 min | 4 |
| Draw a drill | 3 min | 1 |
| Sow (per seed) | 0.5 min | 0.2 |
| Pull a weed | 2 min | 1.5 |
| Pull couch (per 10 cm of root) | 0.5 min | 0.5 |
| Water a row (phase 2) | 3 min | 3 |
| Hoe a row (phase 2) | 4 min | 3 |
| Harvest a plant (phase 4) | 1 min | 0.5 |

- A visit in phase 1 is enough to fork 10-12 cells of turf, or clear a
  third of a bed of couch, or sow and weed a bed already dug.

## Money: the first numbers

The household runs on the plot, not on coins. Coins come from the gate's
**swap table** (phase 4): surplus left out for other plot-holders, who drop
coins in an honesty box. They buy seed, tools and materials.

- **Start:** £24, a fork, a hand trowel, the drill line, one packet of
  broad bean seed (24 seeds) and an old water butt.
- **Seed packets:** £1.50-£3.50 (24-500 seeds by crop). Seed potatoes £4
  for 10. Onion sets £2.50 for 50.
- **Tools and kit:** hoe £9, watering can £8, rake £10, netting £6 a bed,
  fleece £4 a bed, bean poles £5 for 10, a second water butt £20, compost
  bin £15, cold frame £35, greenhouse £180 (phase 4-5).
- **Swap table:** about £1 a bunch or kilo; a glut sells for less (the
  price halves after 5 of the same in a week). A good year one earns
  £80-150; year two pays for a greenhouse by the end of summer.
- **Rent:** £30 a year, due at the end of year (week 52). The committee
  waives it once in hardship.

## Pests and their counters (phase 3)

| Pest | When | Damage | Counters |
| --- | --- | --- | --- |
| Slugs and snails | wet weeks, out at dusk; worst on seedlings | eat seedlings whole, holes in lettuce | beer traps, picking off on a damp visit, a frog pond, a hedgehog log pile, collars |
| Pigeons | all year, worst in winter on brassicas | strip leaves to the ribs | netting |
| Cabbage white caterpillars | June-September | holes, then skeletons | netting (fine), picking off eggs and caterpillars |
| Carrot fly | May-June and August | rusty tunnels in roots | fleece or a 60 cm barrier, sow thinly (thinning releases the scent) |
| Blackfly and aphids | late spring | sticky tops, weak plants | pinch out bean tops, ladybirds and hoverflies (flowers nearby) |
| Potato blight | warm wet weeks, July-September | brown leaves, then rotten tubers | earth up, cut the haulm, lift early, resistant varieties |
| Powdery mildew | dry late summer | white leaves on courgettes and peas | water at the roots, accept it late on |
| Mice | autumn and late winter | eat sown peas and beans | sow in modules, traps |

## The committee

- The **walk-round** is in weeks 13, 26, 39 and 52. The secretary scores
  **cultivation**: the share of the ten beds that are worked (dug, sown or
  cropping) and less than a third under weeds. Perennials and paths count
  if kept tidy.
- **Year one** is forgiving: a third of the plot cultivated is a nod.
  From year two half, from year three two thirds.
- Below the bar: a **friendly note** (what to do, by when). Below it again
  at the next walk-round: a **warning letter** with a re-inspection in four
  weeks. Fail that: a **notice to quit** with four more weeks; meet the
  bar by then and it is withdrawn. Only if that fails is the plot lost
  (the game offers a fresh plot or a year's restart; nothing is deleted).
  A good walk-round clears one step.
- Phase 5 builds this; phase 1 shows the next walk-round's week on the
  week card.

## Year one: the story outline

The site is **Hollins Lane Allotments**: forty plots on a slope behind
houses, a gate with a swap table, a muddy car park and a trading hut open
on Sunday mornings. You have **plot 14**, empty for two years.

- **Neighbours.** **Ada** on plot 13 (seventies, forty years on the site,
  grows the best onions and says so; gives tips, swaps seeds) and **Tomasz**
  on plot 15 (young dad, keen, impatient, sows everything too early; you
  learn from his mistakes as much as from Ada's advice).
- **The committee.** **Gwen**, the secretary, walks the site with a
  clipboard. Firm, fair, keeps her word about second chances.
- **Later.** **Ravi**, the beekeeper by the top hedge (summer), and the
  holder of the half plot next door, who gives it up in year two.
- **Year one beats:** taking on the plot (late winter: clear a bed, sow the
  beans); first sowings and the first walk-round (spring: Gwen's nod or
  note); the dry spell (early summer: water butts, Ada's mulch tip); the
  first glut (late summer: the swap table); the autumn clear-up and garlic
  (autumn); a frosty last visit and the harvest diary page (winter).
- Phase 5 voices the tutorial through Ada, one hint at a time.

## Style guide

- **Look.** The plan view from straight above; the side view side-on with
  the soil cut away. Bold warm-dark outlines, a warm earthy palette, cream
  cards with hard shadows. Never isometric, never pixel art.
- **Ink** `#2b1a10` (a warm dark brown, not the plum of the other games):
  every outline, card shadows and the HUD text.
- **Palette:** sky `#bfdbe0` to `#f7e6c4` (morning); grass `#7fa646`,
  `#5f8a34`; soil `#7a4e2c`, subsoil `#5a3820`, deep `#432a18`, tilth
  `#8c5c34`, turf soil `#6b4426`, dry `#a07a52`, wet `#5c3d26`; wood
  `#a8743f` / `#7a4f2a`; roots and rhizomes `#f3ead2` / `#d8c9a2`; bean
  leaf `#7d9b6a` / `#a3bd8c` (grey-green, never Plot Defender's bright
  `#5cb85c` greens); couch `#8fae4e` / `#6d8f37`; worm `#d9838a`. UI: cream
  `#fbf3df`, cream dark `#efe0bd`, card head `#f3d48a`, accent orange
  `#e2753a`, good green `#5f9a3e`, warn amber `#e8b13a`, bad red `#d8543a`,
  water blue `#3f8fb5`.
- **Outline weights** (world units at zoom 1, side view): plants 1.4-2,
  roots 1.2, the gardener 2, scenery 2-2.5. Plan view 1.5-2 CSS px. UI: 2-3
  CSS px at phone scale.
- **Type:** the system font stack at 700-900. HUD chips 13 px, card titles
  16-17 px, body 12-13 px, never under 10 px at phone scale.
- **Cards:** cream, 2.5 px ink border, 12 px radius, a 4 px hard ink shadow
  down and right; a pale gold head band for titles. Buttons are pills; the
  main action is orange with **ink** text (5.4:1). Cream on orange is only
  2.8:1, so it was dropped in phase 2.
- **Contrast:** every text at least 4.5:1 against what is behind it and
  10 px or larger (checked in phase 2 with a script over every screen).
  Dark text tones: body ink `#2b1a10`, muted `#4a3a2c` or `#5a4636`, warn
  text `#8a3a10`, bad text `#9a2e1a`, good text `#2f5a1a`. Error toasts
  are cream on `#9a2e1a`. Plan view bed labels scale so their text stays
  11 px on screen at any zoom.
- **Markers:** a teardrop pin with an icon: red for weeds about to seed or
  a snapped root, blue for dry, amber for "ready", purple for the committee.
  Shapes differ as well as colours (phase 6 checks colour-blind safety).
- **Motion:** plants sway with the wind and droop when dry, the gardener
  breathes and blinks, a robin hops after the fork, worms wriggle away from
  it. Calm effects (setting or `prefers-reduced-motion`) stops sway, puffs,
  shake and the robin's hopping.

## Screen layouts

**Phone landscape (915 x 412, also 844 x 390).** Mock-ups in `mockups/`.

- **HUD row** on top (chips over the scene, not a strip): the date ("Sat ·
  Week 9 · early March"), the weather (air, soil, wet or dry), daylight and
  energy bars, coins, the Plan / Side switch and the menu. Chips drop their
  words as the screen narrows.
- **Tool rail** down the left in the side view (Look, Fork, Sow, Pull; Hoe,
  Can and Net arrive in phase 2-3), round 52 px buttons.
- **Card** on the right (250 px), cream, for whatever you tapped or the
  seed you are sowing. Under 640 px wide it becomes a bottom sheet.
- **Go home** bottom right, big and orange; **zoom** bottom left.
- **Plan view:** the plot fills the space between the HUD and the bottom;
  tap a bed to select a row and get a small card with "Side view ▸".
- **Week card:** a centred card over the dimmed scene with seven day cards
  and the lines of what happened, and Start visit.
- **Tabs** (Seed tin, Shed, Diary, Kitchen) as HUD chips from phase 2,
  opening one panel at a time on the right.

**Tablet (1180 x 820).** The same layout scaled by up to 1.35; the side
view shows more sky and soil (the ground line stays at about 55% down) and
the plan view more margin.

**Upright phone.** A start screen asks you to start, goes fullscreen and
locks landscape where the browser allows (Android), or asks you to turn
the phone (iOS). Turning it upright during play pauses.

## Originality

The genre (gardening and farming sims, seasons, a plot that grows) is fair
game. We use none of the famous farming and life sims' names, characters,
town, tile look, energy-bar look, crop sprites, calendar layout, music or
signature features (no shipping bin, no festivals, no romance, no
crafting). Our hook is our own: a real allotment's year, a side view that
cuts the soil away, hands-on jobs and a committee that might take the plot
back. Our veg is drawn apart from Plot Defender's (rounder, brighter,
cartoon faces): ours are the real plant at each stage, grey-greens and
botanical shapes, with no faces.

## Phase 1 build notes

Written at the end of phase 1 (2026-12-06). The prototype is at
`apps/arcade/games/losing-the-plot/next/` (noindex, no GAMES entry).

### Files

Same no-build ES module layout as Drumfront. Pure modules (tested by
`scripts/losing-the-plot.test.mjs`): `data.js` (every table: grid, beds,
features, calendar, climate, soil, crops, weeds, daylight, job costs,
walkrounds, palette), `weather.js` (calendar, seasons, daylight, seeded
weeks), `plot.js` (the grid, cells, new game, fork, drill, sow, visit
costs), `crops.js` (growth on degree days), `weeds.js` (couch rhizomes:
pull, snap, creep, regrow), `week.js` (`passWeek`: the week away and its
report), `save.js`. Drawing and input: `gfx.js`, `art.js` (broad bean
above and below ground, couch shoots and rhizomes), `gardener.js` (pose
rig with two-bone IK), `scenery.js`, `sideview.js`, `planview.js`,
`fx.js`, `audio.js`, `ui.js`, `main.js`.

### Numbers worth knowing

- **Grid:** 50 x 20 cells of 0.5 m. Ten beds of 6 x 7 cells, the path on
  rows 9-10, shed, water butt, compost and two perennials.
- **Side view units:** `CU` 90 per cell across; above ground `U` 1.8 per
  cm, below ground `BU` 3.0 per cm. Roots are drawn deeper than true on
  purpose, so the bit you care about (the rhizome, the tap root) reads on
  a phone. Default zoom `zBase` = 0.85 x height/412, range 0.7-3.2x;
  pinching out below 0.8 of it goes back to the plan.
- **Plan view:** 16 px per cell at zoom 1, painted once into a cached
  canvas that is redrawn when `app.ver` changes.
- **Broad beans:** base 3°C degree days, sprout needs soil at 5°C or more.
  Stage thresholds 25 / 70 / 150 / 280 / 420 / 560 / 700 / 880 GDD;
  heights 5 / 12 / 45 / 80 cm by seedling, young, growing, flowering.
  Growth is scaled by moisture, fertility and nearby couch. Seed rots after
  three cold, wet weeks; -4°C nips the tops.
- **Couch:** pieces `{y, x0, x1, depth, shoots, snapped}`. A pull frees
  ±0.6 cells of firm soil, or every forked (loose) cell joined to it. A
  pull with quality under 1 snaps; a snapped piece with no shoot sends one
  up in 1-2 weeks. Creep 0.12 cells a week scaled by warmth, branch 0.05.
- **Gestures (scaled by `--s`):** fork: drag down 78 px to push in, then up
  72 px to lever. Pull: the speed limit is 520 px/s in loose soil and
  330 in firm; tension over 1 for 0.08 s, or a yank to 1.35, snaps it.
- **Soil drying:** `dryPerDeg` 0.0018 (0.0025 dried a bed out in a fortnight
  without watering, which phase 1 cannot do).

### Speed

Plant and root sprites are cached per GDD bucket, variant, nip, droop and
zoom step; sway is a skew of the cached sprite. A full row of 14 beans in
June with couch takes about 24 ms per side-view frame in headless
software Chromium at dpr 2 (about 4 ms without plants), so a phone with a
GPU should hold 60 fps. Watch it when more crops share a row.

### Placeholder in phase 1

No tabs, no watering, no hoe; the coins chip never changes; the other ten
crops and the annual weeds exist only in the tables; the committee box
counts beds but nobody walks round; neighbours are scenery.


## Phase 2 build notes

Written at the end of phase 2 (2026-12-06).

### What was added

- **Weather** (`weather.js`): spells (`SPELLS` in `data.js`): a dry spell
  (high pressure, mostly May-August, 2-4 weeks, warmer, almost no rain)
  or a wet one (mostly October-January, 1-3 weeks), with a 4-week rest
  after each. `frostRisk(week)` is before week 21 and after week 42.
- **Crops** (`data.js` `CROPS`, twelve): broad bean, pea, runner bean,
  kale, cabbage, carrot, parsnip, beetroot, onion sets, potato, courgette,
  lettuce. Each has stages on degree days above its `base`, a `minSoil` to
  germinate, sowing windows (`sow`, and `tray` for the shed), `gap` (sowing
  distance) and `spacing` (after thinning), `tender` (frost kills it),
  `nip` (frost hurts the tops), `bolt` triggers (heat, drought, cold
  start), `thirst`, `hungry`, `wide` (shades the next row), `shallow`
  (the hoe cuts its roots), `clusters` (beetroot: 2-3 seedlings a seed).
- **Growth** (`crops.js` `growWeek`): below ground on soil warmth, above
  ground on air warmth times `growthFactor` (water, food, weeds, crowding).
  `p.q` is a running average of that factor: the plant's condition.
  Drought: `p.dry` counts parched weeks (2 kill a young plant, 4 an older
  one). Bolting runs a plant to "over". `sowAdvice` says why a sowing is
  early, late, cold or frost-risky.
- **Weeds** (`weeds.js`): groundsel, chickweed and hairy bittercress come
  up from each cell's seed bank (`cell.seed`) when the soil is disturbed
  and warm, flower and seed back into it (bittercress pods fling seed when
  pulled ripe). Dandelion: a tap root; a pull from firm soil gets 8 cm and
  any piece over 2 cm regrows in 3 weeks. Bindweed: roots 45 cm down,
  always snaps, comes back weaker each time (`vigor`). Mulch smothers
  annual seedlings and slows couch.
- **Jobs** (`plot.js`): `pullCrop` (thinning, clearing), `hoeRange` (a
  swipe; depth under 0.1 skims, over 0.7 cuts crop seedlings and onion
  roots), `fillCan`, `pour`, `waterRow`, `mulchRow`, `sowTray`,
  `plantOut` (a moved plant sulks: `p.shock`), `buySeed`.
- **Water** (`WATER`): a 10 L can; the butt holds 200 L and fills from
  5 L of roof per mm of rain; the trough is a long walk. A litre raises a
  cell's moisture 0.04, up to 0.9. Plants wilt under 0.25 (thirsty crops
  sooner) and are parched under 0.12.
- **Screens**: the Seed tin (packets, prices, sowing windows with a "Sow
  now / Not yet / Late / After frost" tag, trays in the shed with Plant
  out) and the Diary (every week's weather and report, newest first) in
  one side panel, opened from the HUD. The sow card picks the seed and
  sows trays. The row card in the plan view has Water, Hoe and Mulch
  quick jobs. Tools: Look, Fork, Sow, Pull, Hoe, Can (keys 1-6; S and D
  open the panel).
- **Art**: `art-crops.js` (every crop above and below ground, each stage,
  bolted and going over) and `art-weeds.js` (the five weeds, plus their
  plan-view marks). The plan view draws each crop by its habit.

### Gestures

- **Hoe:** drag along the row. Depth comes from the finger's height:
  `(worldY + 15) / 90`, so slicing is from just above the soil line to
  about 50 world units below it.
- **Can:** hold to pour 2.5 L a second where the finger is, drag along the
  row; an empty can refills from the butt (or the trough) on the next
  press.
- **Pull:** the nearest of a couch shoot, a weed or a crop plant. Only
  couch, dandelion and bindweed need the steady pull and show the meter;
  annuals and seedlings come up with a short drag. Pulling a crop in its
  prime asks twice.

### Save

`SAVE_VERSION` 2. `migrate()` gives a v1 save the weeds list, trays, an
empty can, six barrows of mulch, no spell, notes and an inventory with
every crop.

## Phase 3 build notes

Written at the end of phase 3 (2026-12-06).

### What was added

- **Pests** (`pests.js`, numbers in `data.js` `PESTS`): run once a week
  after growth (`pestsWeek`).
  - **Slugs and snails:** a population per bed (`S.slugs`, 0-1) that
    drifts towards what the week can feed: wet days, mulch, weeds and turf
    raise it, a dry week drops it to 0.08. On a wet week they eat
    seedlings whole and hole older leaves, by crop (`SLUG_TASTE`). After a
    wet week some are out on the soil (`S.slugsOut`) to pick off by hand.
    Counters: picking, wool collars, beer traps (two weeks of beer), frogs
    and the hedgehog.
  - **Pigeons:** strip unnetted brassicas, mostly in winter and spring.
    In the side view one sometimes lands on the row and pecks until
    shooed or the gardener comes near.
  - **Cabbage whites:** weeks 23-38, eggs on unnetted brassicas, then
    caterpillars (`p.cats`) eat until picked off. Ladybird and hoverfly
    flowers thin them a little.
  - **Carrot fly:** two flights (weeks 19-25 and 31-35), drawn by the
    scent of thinning; fleece keeps it out; Flyaway carrots resist.
  - **Blackfly:** colonies on bean tips; pinching out a bean in flower
    takes most of them, squashing takes some, the flower strip's
    ladybirds help.
  - **Potato blight:** warm, wet weeks from July. Spreads up the plant;
    when the tops die the tubers may rot, unless the haulm was cut first.
    Earthing up halves the risk. Sarpo Mira resists it.
  - **Powdery mildew** on courgettes and peas in a dry late summer;
    **mice** dig up cold-sown peas and beans; **clubroot** swells brassica
    roots where spores are in the soil (bed 9 from the start), less in
    limed soil and for plants raised in trays.
- **Protection** (`pests.js`): covers over a whole row of a bed
  (`S.covers`: a net or fleece), slug collars (`p.collar`), beer traps
  (`S.traps`), supports (`p.sup`: a runner without a pole and a pea
  without sticks sprawl and crop less). Fleece is also 2 degrees of frost
  cover and a little early warmth.
- **Wild corners** (`WILD`, `WILDLIFE`): a pond (£12, frogs from spring),
  a log pile (free, a hedgehog, awake weeks 13-44) and a wildflower strip
  (£2, sown March to June, in bloom June to early October; it self-seeds
  a few weeds into the nearest beds). Each costs a morning or so of the
  visit.
- **The soil over time** (`soil.js`): three compost bays (`S.heap`: bay 1
  greens and browns, bay 2 rotting, bay 3 is `S.mulch`). Pulled weeds
  (never seeding ones) and crops go on as greens, straw and autumn leaves
  as browns. Forking bay 1 into bay 2 starts it; a good mix (35-65%
  greens), warmth and a turn every few weeks make it ready in about 3
  months. Horse manure (`S.manure`) must stand 12 weeks; dug in fresh it
  forks roots (`cell.fresh`). Lime (`cell.lime`) lasts two years. Green
  manure (`greenman`) covers bare soil, keeps weed seed down, and forked
  in feeds and opens the soil. Heavy rain slumps bare dug soil.
- **Rotation** (`S.hist[bed][family] = year`): brassicas, potatoes,
  onions and roots grown in the same bed two years running grow at 86%
  (`TIRED`). The plot remembers the last holder's cabbages in bed 9.
- **Varieties** are seed ids (`VARIETIES`, `seedCrop(id)`): `sarpo`
  (potato, resists blight) and `flyaway` (carrot, resists fly). A plant
  keeps its variety in `p.var`.
- **Screens:** a Shed tab (kit with counts in use, the compost bays with
  Straw and Turn, the manure heap, wild corners to make) beside the Seed
  tin and Diary. The plant card lists trouble and has buttons (pick off,
  pinch, earth up, cut the haulm, collar, support). The soil card shows
  clubroot, lime, fresh manure and what grew there. The row card shows
  the rotation, covers and slugs, and quick jobs Earth up, Manure, Lime,
  Net, Fleece and Uncover. Tapping the compost bays or a wild corner
  (plan or side view) opens its card; tapping the shed opens the Shed.
- **Tools:** Kit (keys 7: a card picks net, fleece, collar or trap) and
  Pick (8). The rail is two columns on screens under 560 px tall.
- **Art** (`art-pests.js`): damage painted into each plant's cached sprite
  (holes, ragged brassicas, blight patches, mildew, fly tunnels in roots),
  live caterpillars, blackfly and ladybirds, slugs and snails, nets on
  hoops and fleece, beer traps, the pond with frogs, the log pile with the
  hedgehog, the flower strip with hoverflies, butterflies over unnetted
  brassicas, pigeons. Plan view: covers, traps, wild corners (dashed
  sites with a "+" until made) and pest pins.
- **Sandbox** (`sandbox.js`): "Try a summer plot" on the title starts a
  midsummer plot (week 27, eight beds growing, pests, covers, a pond with
  frogs, a log pile, compost) saved under `losingThePlotSandbox`. The menu
  has "Fresh summer plot" and "Back to my plot"; the real save is never
  touched.

### Balance

`scripts/losing-the-plot-bot.mjs` (6 years): the good gardener (who now
buys two nets and two fleeces before seed, picks slugs and caterpillars,
earths up, cuts blighted haulm, makes a log pile and turns the heap) gets
about 300 plants, 205 of them good, from 8 crops; the careless one about
115 and 39 good, losing about four times as many to slugs. Slug `eat` was
lowered from 0.22 to 0.15 after the first runs. Money is tight with £24
and no harvest income: kit competes with seed until phase 4's swap table.

### Save

`SAVE_VERSION` 3. `migrate()` gives a v2 save the pest fields (slugs,
kit at the starting counts, no covers or traps, no wild corners, the
rotation memory with bed 9's brassicas and its clubroot), an empty
compost bay 2, no manure, packets for every seed id, and drops the old
`mulchT`. `validate()` checks every new cell, plant and plot field.

## Phase 4 build notes

The harvest, the kitchen and the swap. The rebuild replaced the old game
at `/games/losing-the-plot/` in this phase (1.100.0); `next/` now
redirects there (`_redirects`).

### What was added

- **The harvest** (`harvest.js`, pure). `HARVEST` in `data.js` says how
  each crop comes in: `pick` (beans, peas, runners, kale, courgettes,
  again and again), `cut` (cabbage, lettuce, once), `pull` (roots and
  onions), `fork` (potatoes). `harvestable(S, p)` says what can be done
  now: ready, young (from `H.young`, at `youngF` of the crop) or gone over.
  `harvestPlant(S, p, { q, dx })` takes it: a crop's size is `sizeOf(p)`
  (condition `p.q`, less for holes, clubroot, carrot fly, mildew,
  blackfly, blight, no support).
  - Picking holds the plant back by `hold` degree days, so it keeps
    cropping; left unpicked a fortnight, pods set seed (`hold * 1.5` a
    week) and the plant goes over, and a courgette becomes a marrow. One
    pick a plant a visit (`p.lastPick`).
  - Pulling: a long root (`snaps`) pulled fast (`q < 1`) from firm soil
    snaps; snapped roots, carrot-fly tunnels and onions gone over don't
    keep (`ns`). Fork alongside first and it comes out whole. Parsnips use
    the steady-pull meter.
  - Lifting potatoes: the fork goes in `dx` cells from the plant. Under
    0.18 spears some (they go in as new potatoes that don't keep), over
    0.55 misses some (a missed patch sets `cell.vol` and a volunteer comes
    up in week 17), over 0.95 misses the lot. Mature (over, haulm cut or
    killed) gives maincrop that stores; earlier, new potatoes.
  - Seed saving: a bean, pea, runner or lettuce left two weeks after it
    goes over gives seed (`H.seed * size`) of its "Plot 14" variety
    (`SAVED_ID`): free, never in the shop, `vigour` 1.06.
- **The kitchen** (`kitchen.js`, pure). Produce comes in lots
  (`{p, n, age, rot, ns, cure}`) in `S.basket`, `S.larder`, `S.store` and
  `S.table`. `PRODUCE` gives each a unit, how long it keeps fresh, how it
  stores (sack, plait, box of sand, cured shelf), weeks curing, and its
  price at the gate. Going home runs `kitchenWeek` first: the swap table
  sells 6-12 of each thing (above 5 a glut, at half price; the rest comes
  home), the basket goes to the larder, the household eats `HOUSE.want`
  (5) meals, no more than 2 of a kind, soonest-to-spoil first and then
  the store; the larder ages and what is past `fresh` goes on the compost;
  the store cures, ages and rots (rot spreads `* 1.2 + 0.05` a week until
  sorted). The store holds 16 (46 with the lean-to).
- **Structures** (`build.js`, pure; `STRUCT`): a second water butt (£20,
  400 L), the shed's lean-to (£30, store room and 3 L more per mm of rain),
  a cold frame (£35, a third tray, and seedlings go out without sulking),
  raised-bed edging (£12 a bed: drains 15% faster, soil 1.2°C warmer,
  crumb at least 0.45). Bean poles and pea sticks were already in phase 3.
- **The year page** (`yearPage`, `closeYear`): at the turn of the year the
  week report carries `page` (what was picked, the best crop by value,
  firsts, meals, coins, seed saved, what it would have cost in the shops)
  and `S.pages` keeps the last 12 for the Diary.
- **UI** (`ui-kitchen.js`): the Harvest tool (key 9: tap to pick, cut or
  save seed; hold and pull for roots; fork beside a potato), the Pull tool
  also harvests a ripe root rather than thinning it, a Harvest line and
  button on the plant card, Pick row and Raise bed on the row card, the
  Kitchen tab (B) and its HUD chip with the basket count, Build in the
  Shed, harvest pages in the Diary and the year card after the week card.
  `art-build.js` draws the structures in both views; picked beans, peas
  and runners show fewer pods until the next week (`p.bare`), and the
  lifted clod shows the tubers.
- **The sandbox** now has beans, peas, cabbages, lettuces, courgettes and
  beetroot ready to harvest in week 26.
- **Fixes from the owner's phone:** the gardener and the tools in his
  hands are drawn at 0.78 (`GS` in `gardener.js`); the title, menu, week
  and year cards are flex columns whose long middle scrolls, so their
  buttons stay on screen at 1000 x 461 and below.

### Not done, on purpose

- **The greenhouse** and tomatoes (and so tomato seed saving) wait for
  phase 5's year-three goals, which name the greenhouse. Lettuce stands in
  as the fourth seed-saving crop.
- No rent yet: phase 5's committee and years bring it.
- Produce shows as coloured swatches in the Kitchen tab, not drawn icons:
  the crops themselves are drawn in the side view.

### Balance

`scripts/losing-the-plot-bot.mjs` (4 years) now harvests: the good
gardener picks weekly, pulls steadily, lifts maincrop once it is over,
stores what keeps, puts any surplus of 3 or more on the swap table and
buys a second butt. Year one ends with about 65 meals, £50-56 from the
gate (worth about £140 at gate prices in all) and about £38 in hand,
so the first year roughly pays for itself. The careless gardener gets 7
meals and nothing from the gate.

### Save

`SAVE_VERSION` 4. `migrate()` gives a v3 save an empty basket, larder,
store and table, a fresh year's stats, no pages, structures or raised
beds, and zero packets of the saved varieties. `validate()` checks every
lot (known produce, positive amounts, at most 60 a list, 80 in store),
the year stats and pages, structures, raised beds (and sets their cells),
`cell.vol`, and the plant marks `lastPick`, `picks`, `readyWk`, `overWk`,
`marrow`, `vol`, `bare`. Trays may now number 3 (with a cold frame).

## Phase 5 build notes

The committee, the neighbours, and the years (1.101.0).

### What was added

- **The walk-round** (`site.js`, pure; `COMMITTEE`, `WALKROUNDS` in
  `data.js`). Gwen walks round in weeks 13, 26, 39 and 52, judging the
  plot as the visit left it (`passWeek` runs `walkDue` / `walkRound`
  first). The score (`siteScore`) is each bed's `good` share from
  `bedState` (cells dug, or rough under a crop, times 1, 0.5 or 0 for weed
  cover under a third, under two thirds, or more), plus 0.25 a bed for
  each weeded perennial (at most 1.5), over the number of beds. The bar is
  a fifth at the first walk of all, then a third in year one, 45% in year
  two and 55% after, with a 2-point allowance. `S.com.step` is the ladder:
  0 clear, 1 a friendly note, 2 a warning letter, 3 a notice to quit, 4 the
  plot lost. A miss at a walk-round from clear is a note; from a note it is
  a warning with a re-inspection (`due`) six weeks on, which asks for 90%
  of the bar; failing that is a notice (another six weeks), and failing
  that loses the plot. Passing a re-inspection withdraws the letter (back
  to a note); a good walk-round takes one step off. Each letter
  (`{kind, year, week, score, bar, step, worst, text}`) is in Gwen's words
  and names the worst beds; the last 12 are kept in `S.com.letters`.
- **The way back**: a lost plot shows Gwen's letter and offers "Start the
  year again" (the copy saved as the year started, in `localStorage`
  `losingThePlotYear`, with the letters wiped) or a fresh plot.
- **Rent** (`payRent`, at the year's end): £30, plus £15 with the half
  plot. Short of it, the committee waives it once; after that what is
  missing is owed, and half of what is in hand each week goes towards it
  (`settleOwed`) until it is paid.
- **Goals by year** (`GOALS`, `checkGoals`, `goalList`, `briefing`): four
  a year, from "Make a start" (a third worked, a first harvest, 30 meals,
  £10 at the gate) through "The whole plot", "Perennials and a
  greenhouse" to "Keep it going" (a nod at every walk-round, asparagus,
  apples, 80 meals), repeated from year four. Each year opens with a
  briefing card (Gwen's portrait, the year's text, goals, last year's
  tally and the rent); the Diary shows this year's goals and the letters.
- **The neighbours** (`folk.js`, pure; `FOLK`): Ada (plot 13, the
  tutorial's voice), Tomasz (plot 15, keen and in a hurry), Gwen and Ravi
  the beekeeper. `folkWeek` runs as the calendar moves on and leaves chat
  lines in `S.folk.chat` (at most 6) for the gate card at the next visit:
  hellos, tips at the right moment (the last frost, the dry spell, with two
  barrows of leaf mould), Ada's onion sets, Tomasz's lesson about cold
  soil, his favour (water plot 15 on two visits for £10, then a tray of
  four courgettes the next spring), Ada's autumn seed swap (two of your
  plenty for a packet you lack), Ravi's bees (10% more beans, runners and
  courgettes the year they find your flower strip; `BEE_CROPS`), Gwen
  offering the half plot after a good walk-round from year two, Ada
  nudging towards perennials and the greenhouse, and Gwen bringing any
  letter. `answer(S, id, act)` takes a choice.
- **Perennials** (`perennials.js`, pure; `PERENNIALS`, `PER_SLOTS`): six
  beds at the far end for two rhubarb crowns, two blackcurrants, a row of
  asparagus and a family apple tree, planted while dormant (weeks 44-12).
  Each settles for `first` years (counted from the next spring if planted
  in autumn): rhubarb and currants a year, asparagus and the apple two.
  `perStage` gives the season's look; once settled they crop in season
  (rhubarb and asparagus each visit, lightly in their first cropping year,
  currants and apples once). Weeds creep in through the growing season
  (`PER_WEEDS`: 0.07 a week, 0.3 of that under mulch); over 0.6 they cost
  health, which costs yield. Pulling rhubarb more than 10 times a year
  tires the crown.
- **The greenhouse** (`greenhouse.js`, pure; `STRUCT.greenhouse`,
  `TOMATO`): £65, one more seed tray, and four tomatoes in the border (bought
  for £4 or from your own seed) between weeks 17 and 24. They grow on
  degree days 6°C warmer than outside, need watering every visit (20 L
  from the butt, or the trough walk); a dry week halves growth and splits
  fruit. They crop from 420 degree days, go over at 1150 and die at the
  first hard frost from week 45. Leave a plant to ripen two pickings and
  save 20 seeds, once a year.
- **The half plot next door** (plot 14a): rows 20-27 of the grid
  (`HALF`), wild until Gwen's offer is taken; then `takeHalf` makes beds
  11-13 (overgrown with couch and dandelions), the plan view grows to show
  them, and they count at walk-rounds. `bedsOf(S)` and `rowsOf(S)` give
  the beds and rows you hold.
- **The tutorial** (`tutorial.js`, pure): ten steps (plan, fork, couch,
  sow, home, seeds, water, hoe, harvest, kitchen), each shown by Ada in a
  bubble when its moment comes (`when`) and ticked off by doing it
  (`tutEvent`), or skipped with ✕. Toasts that say the same thing are held
  back while it runs. A menu toggle turns it off.
- **Music** (`music.js`): an eighth-note lookahead scheduler on the sound
  effects' output. Each season has a tempo, key, pentatonic scale and four
  chords (`SEASON_MUSIC`); a bar is a pad chord and a bass note under a
  plucked tune that wanders the scale. As the visit's daylight runs down
  the filter closes, the tune thins out and drops an octave at dusk.
  Winter is slow and bell-like. A menu toggle turns it off.
- **Drawing** (`art-site.js`): each perennial in both views through its
  stages (dormant buds, shoots, leaves, spears and ferns, flowers, green
  and ripe fruit, autumn colour), smaller while settling, with weeds
  showing round it; empty beds are pegged out with a + in the plan; the
  greenhouse from above and as glass you see into side-on, with the
  tomatoes on canes. The old static rhubarb and currant scenery is gone.
- **UI** (`ui-site.js`): SVG portraits; the gate card (one visitor at a
  time, their choices as buttons, Gwen's letters on paper); the briefing
  and plot-lost cards; Ada's tip bubble; the perennial and greenhouse
  cards (tap them in the plan, or at the far end in Side view, where the
  Harvest tool picks a perennial directly); the week card's committee
  line now gives the walk-round or re-inspection and the score against
  the bar.

### Balance

Run `node --no-warnings scripts/losing-the-plot-bot.mjs` or `playYear`.
The good bot now plants perennials when it can spare the money, hoes
first from year two, clears spent rows and digs out couch in every row.
Over three years ten seeds keep their plots (some get a note and clear
it); the careless bot goes note, warning, notice, lost in year one. The
later-year economy is weak (see the plan's notes for phase 6).

### Save

`SAVE_VERSION` 5. The grid grows from 20 rows to 28 (`MAIN_H` 20 plus the
half plot); `migrate()` appends the wild rows and gives a v4 save the
committee, goals, neighbours (Ada's hello already said), tutorial (all
done if the diary has three weeks or more), perennials, greenhouse and
half-plot fields. `validate()` checks the cells against the half plot,
every bed list against `ALL_BEDS`, and the new fields (letter kinds,
goal keys, known people and choices, perennial slots and kinds, tomato
plants). Year one's numbers are unchanged: the new beds and the soil's
random variation never touch the existing random sequence.

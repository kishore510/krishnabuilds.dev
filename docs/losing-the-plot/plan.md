# Losing the Plot: the allotment rebuild

Losing the Plot is being rebuilt from scratch, in six phases, into an
allotment sim that follows the whole growing year: digging, sowing,
weeding, watering, protecting, harvesting and saving seed, on one plot
that gets better (or wilder) year after year.

Every phase session reads this file first, then the root `CLAUDE.md`,
`apps/arcade/CLAUDE.md` and `docs/arcade-refresh.md` (its playbook and
visual bar apply here too). From phase 2 on, it also reads the design doc
that phase 1 writes (`docs/losing-the-plot/design.md`). Safari Rescue was
rebuilt the same way (`docs/safari-rescue/plan.md`); its plan and build
notes are worth a read for how the phases went.

## Why a rebuild, not a refresh

The old game (2026-07-11, one 1,100-line page, 360 x 540 upright) never
became what the owner wanted. It is a reaction game: a 4 x 2 grid of
tiles, each showing a need icon (water, feed, weed, harvest) on a timer,
and you tap the right tile before the timer runs out. Crops are a colour
and a growth bar; a "season" is 120 seconds; money buys upgrades that
make the timers kinder. Nothing about it is gardening: you never dig,
choose when to sow, see a weed spread its roots, or wait for a crop to
come good. Its progress is kept in `sessionStorage`, so it is gone when
the tab closes.

The owner wanted an allotment sim of the full lifecycle: preparing the
ground, sowing at the right time of year, battling weeds and pests,
watering through a dry spell and harvesting, with the plot remembering
what you did.

## Principles

These are the owner's rules for this project. Every phase follows them.

1. **One phase per session.** Each phase starts in a new session. That
   session reads this plan, does only its phase, and leaves the next phase
   for the next session.
2. **Merge and release after every phase.** Each phase ends with a PR that
   passes CI, is squash merged, and is deployed, so the owner can try it on
   their own phone and tablet. A phase is not done until the deploy has
   finished. The owner tests only on their phone, from the live site, and
   the site deploys from `main`: so every phase is squash merged to `main`
   and its deploy watched to the end in the same session, never left as an
   open PR or a branch to try.
3. **Update this plan in the same PR.** Add the phase's row to the Progress
   table, and write down anything the next phase needs to know (decisions,
   changes to the plan, loose ends) under "Notes for the next phase".
4. **Real gardening, made playable.** Crops grow the way they really do:
   each has a sowing window, germinates, needs thinning, flowers, crops,
   then bolts or goes over. Weeds behave like weeds: annuals set seed if
   left to flower, perennials spread underground and come back from a
   snapped root. The game simplifies, but never invents a rule a gardener
   would laugh at.
5. **The detail the game deserves.** Plants change shape as they grow, and
   you can tell a carrot seedling from a groundsel seedling once you know.
   See "Art and animation bar". Nothing ships as placeholder art except in
   the phase 1 prototype, and even there the first crop and the first weed
   are finished.
6. **Phone first.** Designed for a landscape phone (915 x 412), growing to
   a tablet. See "Phone rules" for why landscape.
7. **Not like the other games.** It must not play like Safari Rescue (a
   park map you build on, running in real time) or Plot Defender (pests
   on a path, the veg as the health bar, the village show and its
   ribbons). See "What makes it its own game".
8. **Original.** The genre is fine. The names, characters, look and
   signature features of the famous farming and life sims are not. Our
   look is the arcade's: bold dark outlines, a warm earthy palette, cream
   cards with hard shadows.
9. **Boring tech.** Plain `index.html` + `style.css` + ES modules in `js/`,
   no build step, canvas rendering (the Drumfront and Safari Rescue
   layout). The simulation lives in pure, DOM-free modules tested with
   `node:test`.

## What makes it its own game

- **Two views: the plan and the row.** From above, the **plan view**
  shows the whole plot at once: beds, paths, shed, compost, pond and
  perennials, what is in every bed and where the problems are. It is
  where you lay out beds, plan rotation and do bed-wide jobs (water a
  bed, net it, hoe it). Tap a row and **Side view** drops into it, drawn
  side-on with the soil cut away: plants above the line, roots, tubers,
  worms and slugs' hiding places below it. You see a carrot swell, a
  potato set tubers, and bindweed's white roots creeping under the path.
  Hand jobs (sowing a drill, thinning, pulling a weed, lifting potatoes)
  happen there. No other arcade game shows what happens under the
  ground, and the plan view keeps the side view from hiding the plot.
- **Visits, not a clock.** You play one visit to the plot at a time (a
  weekend morning). A visit has limited daylight and energy, so you
  choose what matters most today. When you go home, the week passes: the
  sim runs a week of weather, growth, weeds and pests in a moment, and
  the next visit opens on what happened ("It rained all week; the slugs
  had a party"). Nothing happens in real time while you are away.
- **Hands-on jobs.** Each job is a small gesture, not a tap on a timer:
  drag a drill along the row and sprinkle seed, swipe a hoe through
  seedling weeds (not too deep, or you cut the onions), pull a weed with a
  slow steady drag so the root comes out whole, tilt a can along a row,
  push a fork in and lever, tie a bean to its pole.
- **The plot remembers.** Soil fertility and structure change with what
  you grow and what you add. Weeds that seeded last year come up thick
  this year. Rotation matters across years. Perennials (rhubarb,
  asparagus, fruit bushes) take years to come good.
- **The title is the stakes.** The allotment committee walks the site
  each quarter. A tidy, worked plot gets a nod; a plot lost to weeds gets
  a friendly note, then a warning letter, and in the end you could lose
  the plot. It is gentle (every letter gives a fair chance to put it
  right), but it is the reason to keep on top of things.

## Where it lives and how it goes live

- **Phases 1-3: preview.** The new game is built in
  `apps/arcade/games/losing-the-plot/next/` and served at
  `https://arcade.krishnabuilds.dev/games/losing-the-plot/next/`. That
  page has `<meta name="robots" content="noindex">`, no entry in the
  `GAMES` list and no card. The old game keeps running at
  `/games/losing-the-plot/` until the swap.
- **Phase 4: the swap.** The new game moves up into
  `games/losing-the-plot/` (all paths relative, so the folder moves
  whole), the old page is deleted, and `next/` redirects to the game
  (`apps/arcade/_redirects`, as Safari Rescue did). The `GAMES` entry,
  README tagline, card art, SEO tags and changelog all change then.
- **Saves:** `localStorage` key `losingThePlotSave`, versioned, with a
  migration function from the first release on. The old
  `sessionStorage` keys (`losingThePlot*`) are ignored.
- **Tests:** `apps/arcade/scripts/losing-the-plot.test.mjs`, added to the
  package's `test` script in phase 1. A headless gardener bot
  (`scripts/losing-the-plot-bot.mjs`) arrives in phase 2 and grows with
  each phase.
- **Test handle:** `window.plot` from phase 1, so bots can drive it.

## Mock-ups

Phone landscape, 915 x 412. The style the game should hit, drawn for the
plan (2026-12-06); phase 1 refines them in the design doc.

The plan view in early June: the whole plot from above, ten beds in a
rotation, the shed, water butts, pond and three compost bays, perennials
at the far end, problem pins, and a row selected with its Side view
button.

![The plot from above](mockups/layout-phone.png)

The side view, a visit in early March: beans sown in autumn, a bed dug and being sown,
last year's weeds with their roots showing, the tool rail, and the card
for the seed being sown.

![A visit to the plot](mockups/plot-phone.png)

Close up, pulling a dandelion: drag slowly so the tap root comes out
whole.

![Pulling a weed by hand](mockups/pull-phone.png)

Going home: the week passes, and the next visit opens on what happened.

![While you were away](mockups/week-phone.png)

The SVG source is in `mockups/` (`layout.html`, `plot.html`,
`pull.html`, `lib.js`).
Render with `node render.cjs plot.html out.png 915 412 2` from that
folder (`plot.html#week` for the week summary).

## The game in one paragraph

You take on a neglected allotment in late winter: a ten-rod strip with a
leaning shed, a water butt, a compost bay and a lot of couch grass. Each
visit you choose your jobs: clear and dig a bed, make a seed bed, sow
when the soil is warm enough, thin and weed the seedlings, water in a dry
spell, net the brassicas before the pigeons find them, stake the beans,
and harvest at the right moment, before the lettuce bolts or the
courgette turns into a marrow. Between visits the weeks pass, with
weather you cannot control. The harvest goes to the kitchen, the store
and the gate's swap table (which pays for seeds and tools). Over the
years you build the soil with compost and manure, rotate the beds, plant
perennials, put up a greenhouse, and get to know the plot-holders on
either side, while the committee keeps an eye on whether you are still
on top of it.

## Art and animation bar

- **Plants that look like themselves.** Each crop is drawn at every stage
  of its life: seed leaves, true leaves, the growing plant, flowers, the
  crop, and going over (bolting lettuce, yellowing pea haulm, potato tops
  dying back). Leaf shapes follow the real plant: feathery carrot tops,
  onion tubes, broad bean pairs, the courgette's big lobed leaves.
- **Below ground too.** Roots grow with the plant; root crops swell; the
  soil's colour and crumb show its condition (pale and cracked, dark and
  crumbly, wet and slick).
- **Weeds with character.** Groundsel, chickweed, hairy bittercress (pops
  its seed when touched), dandelion (a tap root), couch grass and bindweed
  (white roots that snap). Each spreads its own way, and you learn to
  spot them as seedlings.
- **Movement.** Plants sway in wind and droop when dry, perk up when
  watered; the gardener (an original character, side-on) walks, kneels,
  digs and stretches; birds land, a robin follows the fork, slugs come
  out in the wet.
- **A living year.** Light and colour change through the year and the
  visit (frosty mornings, long summer light, autumn mist). Rain, wind,
  frost and heat all show. Neighbouring plots in the background change
  through the seasons too.
- **Feedback.** Every job gets a response: a clean root coming out with
  a satisfying pop, soil puffs, a can's splash, a basket filling. A "Calm
  effects" setting plus `prefers-reduced-motion` tones it down.
- **Performance.** Background and soil cross-section cached; plants drawn
  from cached part sprites per stage; a steady frame rate on a mid-range
  phone with the whole plot in view.

## Phone rules

- **Landscape** because the plot is a long strip, in the plan view and
  side-on, and the cross-section needs the width. A switch in the HUD
  (Plan / Side) moves between the views; the plan view fits the whole
  plot on a phone, and the side view scrolls along one bed. Written down in
  the game's notes in `apps/arcade/CLAUDE.md` when it ships.
  `data-fullscreen="landscape"`, an upright start screen whose Start
  calls `kbEnterFullscreen`, `kbSetChromeHidden(true)` and `body.playing`
  during play. `game-embed.js` with `data-guide="off"` and no
  `data-coffee-url`.
- Plan view: tap a bed or row to select it, pinch to zoom. Side view:
  drag to scroll along the bed, pinch or buttons to zoom to a close-up
  for the hand jobs. Pinching out of the side view goes back to the
  plan.
- Pick a tool from a tool rail, then do the job by hand on the bed. Tap
  a plant or patch of soil to inspect it, never hover: a cream card on
  the right in landscape, a bottom sheet if narrow.
- Daylight and energy shown in the HUD; a clear "Go home" button ends the
  visit, with a summary of the week that follows.
- One panel at a time; tabs for the Seed tin, the Shed (tools and
  materials), the Diary (calendar, notes and what the committee said)
  and the Kitchen (harvest, store, swap table).
- Problems surface as small markers on the plot (a dry bed, a weed about
  to seed, slug damage), never buried in menus.
- Tap targets 44 px or more. Saves after every job and on
  `visibilitychange`.

## The phases

Each phase lists what it builds and what "done" means. The phase session
may adjust its own scope where it finds a better way, and must write the
change down in this file.

### Phase 1: design and phone prototype

Build:
- `docs/losing-the-plot/design.md`: the core loop (visit, jobs, go home,
  the week passes); the calendar (52 weeks, the UK growing year); the
  first release's crop list (about ten, with sowing windows, days to
  germinate and to crop, needs and spacing); the weed list and how each
  spreads; soil model (moisture, fertility, structure, temperature);
  energy and daylight per visit; the economy's first numbers; pests and
  their counters; the committee's rules; the story outline for year one
  (the neighbours, the site); the style guide (palette, outline weights,
  type, cards); screen layouts for phone and tablet; and mock-ups at
  915 x 412.
- The preview page at `games/losing-the-plot/next/` with the module
  layout.
- Both views: the plan view of the whole plot (beds, paths, shed,
  compost), and the side view of a row with the soil cross-section,
  with the switch between them (tap a row, Side view; pinch out to the
  plan). The plot model is one grid that both views draw.
- The gardener walking to a bed and doing three jobs by hand: dig (fork
  in, lever), sow a row (drag the drill, sprinkle seed), and pull a weed
  (slow drag, the root comes out whole or snaps).
- **One crop and one weed, finished:** broad beans (sown in late winter,
  so they suit the start) through every stage above and below ground, and
  couch grass with its spreading roots. These set the art bar.
- The visit loop in its simplest form: daylight runs down as you work,
  Go home, a week passes, the next visit shows what grew.
- Pure modules for the plot grid, the soil and one crop's growth, with
  tests.

Done when: digging, sowing and weeding feel good by hand on a phone and a
tablet; screenshots at 915 x 412, 844 x 390 and 1180 x 820 look right;
tests pass; merged and deployed to the preview URL.

### Phase 2: the growing year

- The full calendar and weather: a year of weeks with seasons, frost
  dates, dry spells and wet weeks; soil temperature and moisture that
  follow them.
- The first release's crops (about ten across the families, for
  rotation: legumes, brassicas, roots, onions, potatoes, and the
  squash and salad odds), each with its whole lifecycle, sowing window
  and needs. Sowing outside the window fails or struggles, and the card
  says why.
- Thinning, transplanting (seed tray to bed), succession sowing, bolting,
  going over.
- The weeds: annuals that seed if they flower, perennials that spread by
  root and regrow from a snapped piece; the hoe for seedling weeds,
  pulling and forking for the rest, and mulch to keep them down.
- Water: the water butt fills with rain; carry cans; plants droop and
  recover, and suffer if dry too long.
- The Seed tin and Diary tabs.
- A headless gardener bot that plays a year: a good gardener gets a
  steady harvest, a careless one loses crops to weeds and drought.

### Phase 3: pests, protection and the soil

- Pests and diseases, gentle and real: slugs and snails (worse in wet
  weeks, out at dusk), pigeons on brassicas, cabbage white caterpillars,
  carrot fly, aphids and blackfly, potato blight in warm wet weeks,
  powdery mildew late in summer.
- Counters you build or do: nets, fleece, collars, beer traps, picking
  off by hand, pinching out bean tops, earthing up, resistant varieties.
- Wildlife that helps: a pond for frogs, a log pile for a hedgehog,
  flowers for hoverflies and ladybirds. The gardener's choice: a tidy
  plot or a wilder one, each with its own trade-offs.
- The soil over time: compost bay (greens and browns, turning, ready in
  months), manure, green manures, fertility used up by hungry crops,
  structure ruined by digging wet soil. Crop rotation across beds,
  remembered year to year (clubroot in brassica beds, for one).
- The Shed tab: tools, materials, structures (nets, poles, fleece).
- Saving and loading, versioned, with a migration path.
- A "plot in full swing" sandbox start so the owner can try a midsummer
  plot without playing from winter.

### Phase 4: the harvest, the kitchen, and the swap

- Harvesting by hand at the right moment (pick young, or let it grow on;
  lift potatoes with the fork, careful not to spear them).
- The Kitchen tab: fresh harvest for the household's weekly wants, the
  store (onions plaited, potatoes in sacks, squashes curing), gluts, and
  the gate's swap table for coins to spend on seeds, tools and
  structures.
- Seed saving from crops left to set seed (beans, peas, tomatoes), and a
  seed tin that grows with varieties you saved.
- Structures to build: raised beds, bean poles, a cold frame, a second
  water butt, the shed's lean-to, later a small greenhouse.
- The year's end: a harvest diary page per year (what grew, best crops,
  firsts) to look back on.
- **The swap** (see "Where it lives"): the new game replaces the old one
  at `/games/losing-the-plot/`, with new card art, tagline, SEO tags,
  changelog entry and version bump. The first public release.

### Phase 5: the committee, the neighbours, and the years

- The site's characters (original): the plot-holders either side, the
  committee secretary who walks the site, a beekeeper; they give tips,
  swap seeds and seedlings, ask a favour (water my plot while I'm away).
- Inspections each quarter: a cultivation score from what is worked,
  weeded and growing; notes, warning letters and the threat of losing
  the plot, always with a fair way back.
- Goals by year: year one is clear and crop a third of the plot, year two
  the whole plot, year three perennials and a greenhouse. A short
  briefing as each year starts.
- Perennials that take years: rhubarb, asparagus (no picking for two
  years), fruit bushes, a family apple tree.
- The chance to take on the half plot next door.
- Music: a gentle synthesised score that changes with the season and the
  time of the visit.
- A tutorial taught in play, one hint at a time, voiced by a neighbour.

### Phase 6: balance and polish

- A year bot that plays several years (good, careless, and careless then
  good) to tune growth, weeds, pests and the economy until choices
  matter: a well-kept plot thrives; a neglected one gets a warning letter
  but can be won back.
- Performance pass on a mid-range phone; Calm effects; accessibility
  (text sizes, colour-blind-safe markers, a hold-free option for the
  drag gestures).
- Screenshots of every screen at phone and tablet sizes, fixed until each
  reads well.
- Docs: notes in `apps/arcade/CLAUDE.md`, the arcade-refresh Progress
  row, changelog.

Later, only if it earns it: more crops and varieties, a second site with
different soil (heavy clay or sandy), chickens (if the committee allows),
bees, a photo of the plot to share.

## Session starter

To start a phase, open a new session and say:

> Do the next phase of the Losing the Plot rebuild, following
> `docs/losing-the-plot/plan.md`.

The session takes the first phase with no row in the Progress table,
tells the owner which one it is, builds it, then branches, opens a PR,
waits for CI, squash merges and watches the deploy finish. It ends by
giving the owner the URL to try.

## Notes for the next phase

- From phase 2, for phase 3: what was built and the numbers are in
  `design.md`, "Phase 2 build notes". Rules stay pure (`plot.js`,
  `crops.js`, `weeds.js`, `week.js`, `weather.js`); drawing never changes
  `S`.
- The save is `SAVE_VERSION` 2 (v1 saves migrate). Phase 3's pests, the
  compost bay, rotation memory and the Shed tab need new fields: bump to 3
  and migrate, never reset.
- Hooks already in place for phase 3: thinning carrots sets a cell's
  `scent` (carrot fly follows it, it fades in two weeks); `p.q` is a plant's
  condition, which phase 4 can turn into harvest size; `S.notes` is empty
  and free for diary notes; the compost heap makes a barrow of mulch every
  6 weeks (up to 8), a stand-in for the real compost bay.
- The good and careless gardeners (`scripts/losing-the-plot-bot.mjs`,
  `playYear(seed, style)`) are how the year was tuned. Re-run them after
  changing numbers in `data.js`: good about 270 good plants of 9 crops,
  careless about 70 of 5, mostly lost to drought and bolting.
- Ready crops just sit until they go over: harvesting is phase 4. The plan
  view shows a green tick pin on beds with something ready.
- Loose ends: the hoe's depth comes from the finger's height over the
  soil, which is a narrow band at the default zoom (zooming in helps);
  bean art is still phase 1's (it looks lighter than the new crops when
  pods are ready); the gardener holds the can with a fixed pose; the
  committee walk-round is still only a count.
- Perf: a full midsummer row of mixed crops and weeds holds 60 fps in
  headless Chromium at dpr 2; sprites are cached per crop, GDD bucket of
  12, variant (`v % 8`), nip, bolt and droop (cache cap 600).

- From phase 3, for phase 4: what was built and the numbers are in
  `design.md`, "Phase 3 build notes". New pure modules: `pests.js`,
  `soil.js`, `sandbox.js`. The save is `SAVE_VERSION` 3; phase 4's
  harvest, kitchen and store need version 4 and a migration.
- Money is the tight spot: £24 buys seed or kit, not both. Phase 4's swap
  table is where coins come from; until then the bot budgets two nets and
  two fleeces before seed.
- Hooks for phase 4: `p.tuberRot` (blighted potatoes that will rot in
  store), `p.fly` (carrots with tunnels, poorer to eat), `p.hit` and
  `p.club` (smaller harvests), `p.cut` (haulm cut: lift in two weeks),
  `p.var` (the variety, for the seed tin and seed saving), compost bay 3
  as `S.mulch`. Ready crops still sit until they go over.
- The bot (`playYear`) now also reports pest losses (`pest`). Re-run it
  after changing `PESTS`: good about 205 good plants, careless about 40.
- Loose ends: the committee walk-round still only counts beds; slugs out
  on the soil are placed when the visit starts and don't move; a pigeon
  only lands on the row you are looking at; the flower strip's
  self-seeding is light.

- From phase 4, for phase 5: what was built and the numbers are in
  `design.md`, "Phase 4 build notes". The game is live at
  `/games/losing-the-plot/` (the old one is gone; `next/` redirects).
  New pure modules: `harvest.js`, `kitchen.js`, `build.js`. The save is
  `SAVE_VERSION` 4; phase 5's characters, inspections and perennials need
  version 5 and a migration.
- Deferred to phase 5: the small greenhouse and tomatoes (its year-three
  goal names the greenhouse; `STRUCT` and `build()` take a new entry),
  and rent, which the committee should bring. Coins come from the gate's
  swap table now; year one roughly pays for itself (the good bot ends with
  about £38), so rent of about £30-40 a year fits.
- Hooks for phase 5: `S.pages` (a harvest page per year) for the
  briefing as each year starts; `S.yr` (this year's picks, meals, coins,
  firsts) for goals; neighbours can swap seed into `S.inv` (saved
  varieties are `VARIETIES[id].saved`) or buy from the swap table.
- The bot (`playYear`) reports `kitchen` (meals, coins, sold, spoiled,
  worth, store, built). Re-run it after changing `PRODUCE`, `HARVEST`,
  `SWAP` or `HOUSE`.
- Loose ends: the PLAN in the bot puts bed 2's potatoes on rows 12-18
  (bed 7's rows), an old quirk kept so the numbers compare; the bot
  never saves seed; the swap table's demand doesn't depend on the season.

- From phase 5, for phase 6: what was built and the numbers are in
  `design.md`, "Phase 5 build notes". New pure modules: `site.js` (walk-
  rounds, letters, rent, goals, briefing), `folk.js` (the neighbours),
  `perennials.js`, `greenhouse.js`, `tutorial.js`; drawing and DOM in
  `art-site.js`, `ui-site.js`, `music.js`. The save is `SAVE_VERSION` 5.
- **The multi-year economy is the main job for phase 6.** Year one works:
  the good bot meets all four goals with 65-96 meals and ends with £30-70
  in hand. From year two its meals fall to 20-50 a year, coins run down to
  nothing, rent ends up owed, and it meets 0-2 of each later year's goals;
  it never affords the greenhouse (£65) or the apple tree. Part of that is
  the bot (it replans badly once year one's beds are spent, and couch and
  weeds come back), part is the game (rent £30 against a thin gate). Look
  at both: the bot's later years first, then rent, gate prices and the
  greenhouse price.
- Numbers that are guesses: the walk-round bars (a third, 45%, 55%, with
  a 2-point allowance; a re-inspection asks for 90% of the bar, six weeks
  on), rent £30 (+£15 for the half plot), the perennial prices and yields,
  the greenhouse at £65 and the tomato numbers. With these, ten good-bot
  seeds keep their plots over three years (a few notes, all cleared) and
  the careless bot loses its plot in year one.
- Loose ends: the half plot's three beds are not in the bot's plan; the
  plan view's label pins can sit on bed names in the lower row; the
  asparagus ferns are simple; Tomasz's watering favour is a button at the
  gate, not a walk to plot 15; the music has no ambience (birdsong, rain)
  under it yet.

## Progress

| Phase | Session | PR | Version | Try it |
| --- | --- | --- | --- | --- |
| Plan | 2026-12-06 | #230 | (none) | (no build) |
| 1. Design and phone prototype | 2026-12-06 | #231 | (preview) | [/games/losing-the-plot/next/](https://arcade.krishnabuilds.dev/games/losing-the-plot/next/) |
| 2. The growing year | 2026-12-06 | #232 | (preview) | [/games/losing-the-plot/next/](https://arcade.krishnabuilds.dev/games/losing-the-plot/next/) |
| 3. Pests, protection and the soil | 2026-12-06 | #233 | (preview) | [/games/losing-the-plot/next/](https://arcade.krishnabuilds.dev/games/losing-the-plot/next/) |
| 4. The harvest, the kitchen, and the swap | 2026-12-06 | #234 | 1.100.0 | [/games/losing-the-plot/](https://arcade.krishnabuilds.dev/games/losing-the-plot/) |
| 5. The committee, the neighbours, and the years | 2026-12-09 | #235 | 1.101.0 | [/games/losing-the-plot/](https://arcade.krishnabuilds.dev/games/losing-the-plot/) |

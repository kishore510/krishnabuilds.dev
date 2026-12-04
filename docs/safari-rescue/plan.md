# Safari Rescue: the sanctuary rebuild

Safari Rescue is being rebuilt from scratch, in six phases, into a wildlife
sanctuary management game with a rescue story. It is meant to be the
arcade's flagship: the game people come back to.

Every phase session reads this file first, then the root `CLAUDE.md`,
`apps/arcade/CLAUDE.md` and `docs/arcade-refresh.md` (its playbook and
visual bar apply here too). From phase 2 on, it also reads the design doc
that phase 1 writes (`docs/safari-rescue/design.md`).

## Why a rebuild, not a refresh

The old game (2026-07-06, one 500-line page) was Lane Racer with less in
it: the same three-lane portrait dodge, one animal drawn as a striped oval,
no lives, a 42-second run and a best score kept only for the tab. Nobody
played it. The owner kept the idea of rescuing animals and chose to grow it
into a park-management sim in the spirit of the classic zoo and theme-park
tycoon games: animal management, visitor management and finance, tied
together by a story of rescues.

## Principles

These are the owner's rules for this project. Every phase follows them.

1. **One phase per session.** Each phase starts in a new session. That
   session reads this plan, does only its phase, and leaves the next phase
   for the next session.
2. **Merge and release after every phase.** Each phase ends with a PR that
   passes CI, is squash merged, and is deployed, so the owner can try it on
   their own phone and tablet. A phase is not done until the deploy has
   finished.
3. **Update this plan in the same PR.** Add the phase's row to the Progress
   table, and write down anything the next phase needs to know (decisions,
   changes to the plan, loose ends) under "Notes for the next phase".
4. **The detail the game deserves.** Animals must look like their species
   and move like them. See "Art and animation bar" below. Nothing ships as
   placeholder art except in the phase 1 prototype, and even there the
   zebra is finished.
5. **Phone first.** It is designed for a landscape phone (915 x 412) and
   grows to a tablet, never the other way round. See "Phone rules".
6. **Original.** The genre is fine. The names, characters, isometric look,
   UI and signature features of the famous zoo and park tycoon games are
   not. Our look is the arcade's: top-down map, side-on animals, bold dark
   outlines, warm savanna palette, cream cards with hard shadows (see the
   mock-ups).
7. **Boring tech.** Plain `index.html` + `style.css` + ES modules in `js/`,
   no build step, canvas rendering (the Drumfront layout). The simulation
   lives in pure, DOM-free modules tested with `node:test`.

## Where it lives and how it goes live

- **Phases 1-3: preview.** The new game is built in
  `apps/arcade/games/safari-rescue/next/` and served at
  `https://arcade.krishnabuilds.dev/games/safari-rescue/next/`. That page
  has `<meta name="robots" content="noindex">`, no entry in the `GAMES`
  list and no card. The sitemap only lists top-level game folders, so it
  stays out of search. The old game keeps running at
  `/games/safari-rescue/` until the swap.
- **Phase 4: the swap.** When rescues land, the new game moves up into
  `games/safari-rescue/` (all paths relative, so the folder moves whole),
  the old page is deleted, and `next/` redirects to the game. The `GAMES`
  entry, README tagline, card art, SEO tags and changelog all change then.
  Done in phase 4 (1.93.0): the game is at `/games/safari-rescue/` and
  `next/` and `next/*` redirect there (`apps/arcade/_redirects`).
- **Saves:** `localStorage` key `safariSanctuarySave`, versioned, with a
  migration function from the first release on. Old `safariRescueBest_*`
  keys are ignored.
- **Tests:** `apps/arcade/scripts/safari-rescue.test.mjs`, added to the
  package's `test` script in phase 1. A headless bot
  (`scripts/safari-rescue-bot.mjs`) arrives in phase 2 and grows with each
  phase.
- **Test handle:** `window.safari` from phase 1, so bots can drive it.

## The game in one paragraph

You run a wildlife sanctuary on the savanna. Rescue calls come in: a calf
stuck in a drying waterhole, a herd cut off by a grass fire, an injured
animal to track. You drive out and handle the rescue yourself in a short,
hands-on mission. Rescued animals come home to the sanctuary, where you
build habitats, water, food and shade for them, and trails, a lodge, a
kiosk and viewing decks for the visitors whose tickets pay for it all. You
hire keepers, vets, rangers and guides, set prices and keep the books
balanced through the seasons. Healed animals can be released back to the
wild, which is bittersweet and good for your reputation. A story in
chapters opens new land, regions and species.

## Mock-ups

Phone landscape, 915 x 412. The style the game should hit.

![The sanctuary](mockups/sanctuary-phone.png)

![A rescue mission](mockups/rescue-phone.png)

The SVG source is in `mockups/` (`park.html`, `rescue.html`, `lib.js`).
Render with `node render.cjs park.html out.png 915 412 2` from that folder.

## Art and animation bar

- **Resemblance.** Each species reads as itself at phone size: zebra
  stripes that follow the body (vertical on the trunk, horizontal on the
  legs, chevrons on the rump) and an upright mane; the African elephant's
  big ears, dipped back and tusks; giraffe patches, ossicones and sloping
  back; babies with baby proportions (big heads, long legs), not shrunken
  adults.
- **A rig per species.** Built on the Drumfront pose-rig approach
  (`games/drumfront/js/rig.js`): body parts on a skeleton, a looping base
  pose blended with one-shot actions, springs on loose parts (tails,
  manes, ears, trunks).
- **Gaits.** A walk and a run with the right leg order for the animal
  (giraffes pace, both legs on one side together; zebras and elephants
  walk diagonally), plus idles: tail flicks, ear twitches, head tosses,
  weight shifts, blinking.
- **Behaviours.** Grazing and browsing, drinking (giraffes splay their
  front legs), elephants spraying water and dust-bathing, zebras grooming
  each other, calves following their mothers, a herd startling together,
  lying down to rest in shade.
- **Mood in posture.** Relaxed animals graze and wander; stressed ones
  pace, hold ears back and bunch up; sick ones droop and lag.
- **A living world.** Swaying grass, shadows that turn with the sun, a
  day/night cycle with warm dawns and dusks, heat shimmer in the dry
  season, rain and green-up in the wet, birds lifting off the water, dust
  behind the jeep, visitors who point, take photos and cheer.
- **Feedback.** Every action gets a response: placement puffs, coin pops,
  happy hearts, review stars, a fanfare when a rescue lands. A "Calm
  effects" setting plus `prefers-reduced-motion` tones it down.
- **Performance.** Static scenery pre-rendered into tiles and blitted;
  animals drawn from cached part sprites; a steady frame rate on a
  mid-range phone with 40 animals and 150 visitors on screen.

## Phone rules

- Landscape, `data-fullscreen="landscape"`, an upright start screen whose
  Start calls `kbEnterFullscreen`, `kbSetChromeHidden(true)` and
  `body.playing` during play (see `apps/arcade/CLAUDE.md`).
  `game-embed.js` with `data-guide="off"` and no `data-coffee-url`.
- The map fills the screen: drag to pan, pinch to zoom (with zoom buttons
  as well), clamped to the park's edges.
- Tap to inspect, never hover. A cream card for the thing tapped, on the
  right in landscape, as a bottom sheet if the screen is narrow.
- Build by dragging from a tray onto snapping tiles, with a magnified
  preview above the thumb, a clear valid/invalid tint and one-tap undo.
- One panel at a time; four tabs: Animals, Visitors, Money, Build.
- Problems surface as tappable pins on the map, never buried in menus.
- Tap targets 44 px or more; text no smaller than the mock-ups.
- Time runs only while playing (pause, 1x, 2x, 3x) and stops when the
  page is hidden. Nothing happens while you are away, so nothing dies.
- Saves on every important change and on `visibilitychange`.

## The phases

Each phase lists what it builds and what "done" means. The phase session
may adjust its own scope where it finds a better way, and must write the
change down in this file.

### Phase 1: design and phone prototype

Build:
- `docs/safari-rescue/design.md`: the core loop; species list (five for
  the first release, with their needs and behaviours); buildings and their
  costs; the visitor model; the economy's first numbers; staff; rescue
  types; story outline for chapters 1-2; the style guide (palette,
  outline weights, type, UI cards); screen layouts for phone and tablet.
- The preview page at `games/safari-rescue/next/` with the module layout.
- The map: a tiled savanna park with river, terrain and scenery,
  pan, pinch-zoom and zoom buttons, clamped to the edges.
- Building placement from a tray: paths, fences and a water trough, with
  snapping, valid/invalid tint, magnified preview and undo.
- Tap to inspect anything placed.
- **The zebra, finished:** rig, walk, run, graze, drink, idles, and a
  small herd wandering inside a fence. This sets the art bar for every
  other animal.
- The HUD strip and tabs as in the mock-up (numbers can be static).
- Pure modules for the map grid and placement rules, with tests.

Done when: it feels good to pan, zoom, build and watch the zebras on a
phone and a tablet; screenshots at 915 x 412, 844 x 390 and 1180 x 820
look right; tests pass; merged and deployed to the preview URL.

### Phase 2: the animals come alive

- Five species with full rigs and behaviours (the zebra plus four from the
  design doc, likely elephant, giraffe, a small one such as meerkats or
  warthogs, and one more), calves included.
- Needs: hunger, thirst, shade, space, company of their own kind, health.
  Habitats, feeders, water, shade trees and shelters to build.
- Animal behaviour driven by needs (seek water when thirsty, rest in
  shade, herd up when stressed).
- Day/night cycle, weather, and savanna ambient sound (birds, insects,
  wind, water).
- The Animals tab and the full animal card (as in the mock-up).
- A headless bot that runs the sim for days and checks animals stay
  healthy when cared for and decline when not.

### Phase 3: visitors and money

- Visitors arrive at the gate, walk the trails, stop at viewpoints, and
  have mood, money and wants (see animals, eat, drink, rest, toilets,
  shade). Thought bubbles and reviews.
- Lodge, kiosk, toilets, benches, viewing decks, signs.
- Ticket price, shop prices, staff (keepers, vets, rangers, guides) with
  wages and jobs, upkeep, a season ledger, loans, star rating.
- The Visitors and Money tabs.
- Saving and loading, versioned, with a migration path.
- A sandbox start so the owner can play a full park before rescues exist.

### Phase 4: rescue missions, and the swap

- The rescue call flow: banner, briefing card, the mission, the return
  home with the animal.
- The jeep: driving with a thumb stick, dust, bumps, fuel.
- Three rescue types: herding a herd away from a grass fire, winching a
  calf out of mud, tracking an injured animal by its trail.
- The vet hut, recovery, and release to the wild with a send-off.
- The rescue story book: one page per animal you have rescued.
- **The swap** (see "Where it lives"): the new game replaces the old one
  at `/games/safari-rescue/`, with new card art, tagline, SEO tags,
  changelog entry and version bump. The first public release.

### Phase 5: story and progression

- Chapters 1-2 with goals, a briefing per chapter and a story told
  through the rescues and a few characters of our own.
- Land to buy, a second region with its own look and species.
- Seasonal events: drought, rains and green-up, a migration passing
  through.
- Music: a synthesised savanna score that changes with time of day and
  season, layered by how well the sanctuary is doing.
- A tutorial taught in play, one hint at a time.
- A daily rescue call as a reason to open the game each day.

### Phase 6: balance and polish

- A headless bot that plays whole seasons (good and careless players) to
  tune the economy until choices matter: a well-run park thrives, a
  careless one struggles but can recover.
- Performance pass on a mid-range phone; Calm effects; accessibility
  pass (text sizes, colour-blind-safe pins).
- Screenshots of every screen at phone and tablet sizes, fixed until each
  reads well.
- Docs: notes in `apps/arcade/CLAUDE.md`, the arcade-refresh Progress row,
  changelog.

Later, only if it earns it: more chapters and regions, predators (needs
care in a sanctuary), visitor events, a photo mode.

## Session starter

To start a phase, open a new session and say:

> Do the next phase of the Safari Rescue rebuild, following
> `docs/safari-rescue/plan.md`.

The session takes the first phase with no row in the Progress table,
tells the owner which one it is, builds it, then branches, opens a PR,
waits for CI, squash merges and watches the deploy finish. It ends by
giving the owner the URL to try.

## Notes for the next phase

- Phase 1: the mock-ups' palette and helper shapes in `mockups/lib.js` are
  a starting point for the style guide, not production art. The animals in
  them are rough; the zebra built in phase 1 must be far better.
- **From phase 1, for phase 2.**
  - Species chosen (design doc): plains zebra, African bush elephant, Masai
    giraffe, common warthog and southern white rhino. Phase 2 builds the
    four new rigs on `js/zebra.js`'s pattern: a `BODY` proportions table
    per age, part sprites made once, `poseFor` (gait blended by speed, IK
    feet, stances, one-shot idles), springs. Elephants and zebras walk the
    four-beat sequence in `WALK`; the giraffe needs a pace (same-side legs
    together), so give `footOffset` a pace table.
  - `herd.js` is zebra-only and its needs are simple (hunger and thirst
    drain, grazing and drinking refill; shade, herd and health bars on the
    card are placeholders). Phase 2 generalises it into a species-driven
    animal sim with the full needs list and moves the placeholders to real
    values. Keep it pure and keep the tests' "stays inside its habitat"
    check for every species.
  - Habitats are any closed region (`computeRegions` in `grid.js`). The
    first habitat, its waterhole, trough and shade trees come from `START`.
    Animals cannot be placed yet; phase 2 needs a way to move animals
    between habitats (or phase 3's sandbox start does).
  - The save already holds the park, the herd, time, camera and settings
    (`v: 1`). Any change to its shape bumps `SAVE_VERSION` and adds a step
    to `migrate()`, with a test.
  - Day/night, weather and ambient sound are all still to do; `audio.js`
    only has interface sounds. Shadows are a fixed offset (sun up and left).
  - The Visitors and Money tabs show a short "arrives later" note; the HUD's
    stars and visitor count are static.
  - Performance: 40 zebras on screen held 60 fps in headless Chromium. The
    terrain is cached in 8x8-tile chunks per zoom level (`scenery.js`);
    anything that changes (trails, fences, grass sway, glints) is drawn live.

- **From phase 2, for phase 3.**
  - Animals: `animals.js` and `SPECIES` in `data.js` (see design.md's
    "Phase 2 build notes"). Everything about a species is in its row; a new
    species needs a row, a rig module on `rig.js` and an entry in
    `beasts.js`. `MAX_ANIMALS` is 40.
  - Arrivals are a free button in the Animals tab for now ("New arrivals":
    pick a species, then tap a closed habitat). Phase 3 should give them a
    price, and phase 4 replaces most of them with rescues.
  - Health never reaches zero (it stops at `NEEDS.floor`); design.md says
    a very sick animal goes to the vet hut and the park loses reputation.
    That needs the vet hut and reputation (phases 3-4).
  - Feeders are refilled by hand from the feeder card. Keepers (phase 3)
    should do the rounds; the bot refills them each morning.
  - Visitor appeal per species is in `SPECIES[id].appeal`, unused so far.
    Visitors should notice behaviour (a spraying elephant, necking
    giraffes, a calf), not only species.
  - The care bot (`scripts/safari-rescue-bot.mjs`) builds a good and a
    cramped, bare habitat for each species and runs them for days; the
    tests check cared-for animals stay above 0.85 health and neglected ones
    fall below 0.5. Extend it with visitors and money in phase 3.
  - Performance: 40 animals of all five species in view ran at the same
    frame time as 18 in headless Chromium at 2x (software rendering, so
    slower than a phone). Animal sprites are made once per species, age
    and zoom (`warmSprites`).
  - Loose ends: the warthog's portrait is cropped slightly on the right;
    habitats have no names you can change yet ("Habitat 2", ...).

- **From phase 3, for phase 4.**
  - Visitors, staff and money are in `visitors.js`, `staff.js` and
    `economy.js` (design.md's "Phase 3 build notes"). Every number is in
    `VISITORS`, `SHOP`, `TICKET`, `STAFF`, `ECON` and `WEAR` in `data.js`;
    phase 6 tunes them with `runPark()` in the bot.
  - There is no keeper hut, vet hut or ranger post yet: staff start at the
    lodge, vets treat animals where they stand, and rangers' only job is
    fence wear. Phase 4's rescues need the vet hut (a very sick animal
    should go there, and a rescue recovers there) and ranger posts (they
    unlock rescues further out).
  - New arrivals are paid transfers (`ECON.transfer`) from the Animals tab.
    Phase 4 replaces most of them with rescues; keep a transfer for a
    lonely animal that needs company.
  - Reputation (`econ.rep`) follows the animals' average mood and the
    number of sick ones; reviews and stars come from visitors. Rescues
    should add to reputation too.
  - The crowd is not saved (a reload starts the day's visitors afresh);
    staff are saved by role and name only and start again at the lodge.
  - The tray's piece pictures overlap their names on short phone screens
    (all pages, from phase 2); worth a look in phase 6.
  - Performance: the sim with 110-120 visitors and 18 animals takes about
    0.1 ms a step headless. People are drawn as vector figures each frame;
    bubbles are capped (14, or 6 in calm mode) and only drawn zoomed in.

- **From phase 4, for phase 5.**
  - The game is public now: at `/games/safari-rescue/`, in `GAMES` under
    Strategy (it was Arcade), with new card art. Every change ships to
    players, so keep saves migrating (`SAVE_VERSION` is 4).
  - Rescues are in `rescues.js` (calls, the vet hut's ward, recovery,
    placing, release, the story book; pure) and `mission.js` (the three
    missions and the jeep; pure). Drawing is in `missionview.js` and
    `jeep.js`, the screens in `rescueui.js`, the wiring in `main.js`
    (`app.scene` is `park` or `mission`). See design.md's "Phase 4 build
    notes".
  - The first three calls are `STORY_CALLS` in `data.js` (Red Ridge fire,
    Thorn Gully tracking, Tembo at Kito Pan). They never expire, and a
    call out on a mission when the page closes comes back as a waiting
    call. Chapters 1-2 should take these over: chapter goals, briefings and
    characters, and calls that only come once a goal is met.
  - The daily rescue call (phase 5) can reuse `makeCall()` with a
    date-seeded rng and a fixed type per weekday.
  - New species now only come by rescue. Transfers stay, but only for a
    species you already keep (company for a lonely group). The second
    region's species will need their own rescue types or `MISSIONS` rows.
  - Fame (`econ.fame`) lifts the stars for rescues and releases and fades a
    little each evening; it is capped at `RESCUE.fame.max`. Phase 6 should
    tune it with the donation range against the park bot.
  - Mission balance: `scripts/safari-rescue-pilot.mjs` has an autopilot and
    an idle pilot; the tests check the autopilot wins each type on three
    seeds and idle loses. The autopilot wins with time to spare (fire
    12-26 s of 70, mud about 36 s of 75, track about 17 s of 120), so a
    person has room; phase 6 might add harder calls further out.
  - Music is still to do (phase 5): missions only have the engine, the
    horn, the winch and the animals' calls.
  - Loose ends: the giraffe's head is cropped at the top of portraits (the
    briefing, book and cards); the homecoming jeep follows the trail from
    the gate and can take a while on a big park (it gives up after 40 s).

- **From phase 5, for phase 6.**
  - The story is in `story.js` (chapters, goals, grants, story calls;
    pure) and `storyui.js` (the speech card, goals chip and chapter card);
    seasons in `seasons.js`, hints in `tutor.js`, music in `music.js`. See
    design.md's "Phase 5 build notes". `SAVE_VERSION` is 5.
  - Scope change: the second region (Riverbank Woods) brings the giraffe,
    already one of the five species, rather than a sixth species. Kopje
    Hill is a third plot to buy, with its own look but no species of its
    own. More species and regions stay on the "later" list.
  - Balance to check with the season bot: chapter 1's grants ($1,700) and
    the land prices ($6,000 woods, $4,000 hill) against a careful and a
    careless park; whether a first-time player has the trough up before
    the first drought (the waterhole is dry by day 11); the daily call's
    $300 bonus; and the migration's 1.4x visitors. The park bot
    (`runPark`) does not run the story or seasons yet: it should, through
    `ST.stepStory` and `SE.stepSeasons` as `tick()` in `main.js` does.
    The tests drive chapter 1 end to end with the mission autopilot
    (`storyPark` and `storyFor` in the test file); a season bot can reuse
    them.
  - The daily call is keyed to the device's date, so it can be had again by
    changing the clock; it only pays a small bonus, so this was left.
    In chapter 1 the weekday's mud call has no species the park may meet
    (mud is elephants and rhinos), so those days get another kind.
  - The music was checked for notes being scheduled and the toggle, not
    for balance against the sound effects on a phone speaker: worth a
    listen in phase 6, with the rain and engine sounds.
  - Clear land (added at the owner's request) costs $10-60 an item; check
    in phase 6 that clearing isn't a cheap way round where scenery is meant
    to matter (trees are shade inside habitats).
  - Snares need a ranger on staff to clear (a toast says so otherwise).
    Tembo leaving is a forced release; with Tembo gone, chapter 2's goal
    text still names him in the goals list (only seen if a player looks
    back).
  - Loose ends: the speech card can sit over the bottom right of the map
    on short phones (it moves up when a card or the build tray is open);
    the migration only uses open ground, so a big park with habitats
    against the east edge sends it round, with only a toast.

- **From phase 6 (the last phase).** The rebuild is done. What is left is
  on the "later" list above, plus these:
  - The season bot (`scripts/safari-rescue-seasons.mjs`, `runSeasons`)
    plays a new story park with everything `tick()` runs, as a good or a
    careless player (or careless then good, `switchAt`). Re-run it after
    any change to a number in `data.js`; the tests pin the outcome (see
    design.md's "Phase 6 build notes").
  - A good player saves enough in season 1 to finish chapter 2 within a
    few days of the rains. Story calls are now at least `storyGap` days
    apart; if chapter 2 should last longer, gate its goals on time or the
    migration rather than raising prices.
  - Not changed, and why: land prices ($6,000 woods, $4,000 hill: about
    eight days of a good park's savings), the daily call's $300 (a fifth
    of a good day), the migration's 1.4x (a clear bump the bot sees on
    those days), and Clear land's prices (clearing only takes shade and
    browse away, so there is nothing to exploit).
  - Still open: the speech card can sit over the bottom right of the map
    on short phones; the migration goes round a park closed off to the
    east; a test of sound balance on a real phone speaker.

## Progress

| Phase | Session | PR | Version | Try it |
| --- | --- | --- | --- | --- |
| Plan | 2026-12-03 | #216 | (none) | (no build) |
| 1. Design and phone prototype | 2026-12-03 | #217 | (preview) | [/games/safari-rescue/next/](https://arcade.krishnabuilds.dev/games/safari-rescue/next/) |
| 2. The animals come alive | 2026-12-03 | #218 | (preview) | [/games/safari-rescue/next/](https://arcade.krishnabuilds.dev/games/safari-rescue/next/) |
| 3. Visitors and money | 2026-12-03 | #219 | (preview) | [/games/safari-rescue/next/](https://arcade.krishnabuilds.dev/games/safari-rescue/next/) |
| 4. Rescue missions, and the swap | 2026-12-03 | #220 | 1.93.0 | [/games/safari-rescue/](https://arcade.krishnabuilds.dev/games/safari-rescue/) |
| 5. Story and progression | 2026-12-04 | #222 | 1.94.0 | [/games/safari-rescue/](https://arcade.krishnabuilds.dev/games/safari-rescue/) |
| 6. Balance and polish | 2026-12-04 | #224 | 1.95.0 | [/games/safari-rescue/](https://arcade.krishnabuilds.dev/games/safari-rescue/) |

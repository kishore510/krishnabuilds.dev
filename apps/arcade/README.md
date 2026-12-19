# Krishnabuilds Arcade

A small games hub at `arcade.krishnabuilds.dev`: 39 quick browser games,
each one a single self-contained HTML file under `games/<slug>/`. Static
site, no build step. The only backend is a small Cloudflare Worker
(`src/worker.js`) for the "Played N times" counter and Wildcard's online
tables (a Durable Object per table, `src/wildcard-table.js`).

**Maintainer guide:** [`CLAUDE.md`](CLAUDE.md) in this folder covers how to
add a game, the shared nav-bar/layout contract, card art, versioning, and
per-game notes. **Dojo Duel** (the biggest game) has its own section
there, "Dojo Duel notes", starting with what the game is to play.
History lives in [`BACKLOG.md`](BACKLOG.md) and [`changelog.html`](changelog.html).

## Games

The landing page is generated from the `GAMES` array in `index.html`; that
array is the source of truth. As of 1.79.0, by category, oldest first:

**Arcade** (16)

- **Fin Dash** (`games/fin-dash/`, 2026-07-06): Tap to swim down through five reefs: ten dives to three-star, plus open water and a daily dive.
- **Burrow Bash** (`games/burrow-bash/`, 2026-07-06): A whole day in a minute. Watch the soil, bonk what pops up, spare the hedgehog and fill your garden.
- **Jungle Runner** (`games/jungle-runner/`, 2026-07-06): Run, jump, slide and swing through five jungles: ten trails to three-star, plus endless and daily runs.
- **Koala Climb** (`games/koala-climb/`, 2026-07-06): Climb one old gum tree: swap sides, leap branches, munch leaves and meet its friends.
- **Brick Breaker** (`games/brick-breaker/`, 2026-07-06): A festival night of firework crates. Light the fuses, pick a charm at the stall, and break twenty walls to the finale.
- **Garden Snake** (`games/garden-snake/`, 2026-07-08): Hatch, munch and molt, dodge the robin, then pupate. What you eat decides which butterfly you become.
- **Crate Stack** (`games/crate-stack/`, 2026-07-08): Stack the ship's cargo on the quay. Lean it, balance it, and build named shapes before the tower topples.
- **Star Salvo** (`games/star-salvo/`, 2026-07-11): Brush past their shots to charge the salvo: four sectors, four bosses, one run.
- **Fuseblock** (`games/fuseblock/`, 2026-07-15): Blast your way down an old mine, roll boulders onto its critters, and free the twelve miners trapped below.
- **Chomp Alley** (`games/chomp-alley/`, 2026-07-15): Sneak a hungry raccoon through five night blocks. Eat every crumb, hide in bins, pinch hats and slip out the gate.
- **Drumfront** (`games/drumfront/`, 2026-07-17): Drum four-beat commands and your tribe sings them back. March, hunt and battle to the music across nine missions.
- **Chop Stall** (`games/chop-stall/`, 2026-12-12): A street-food stall at the night market. Read the tickets, slice, dice and catch to order, and grow your menu.
- **Dojo Duel** (`games/dojo-duel/`, 2026-11-05): Beat REN in a best-of-3 dojo duel: punch, kick, block and throw fireballs.
- **Nightrunner** (`games/nightrunner/`, 2026-11-27): Run the dark wood in 3D while your spells fire on their own. Pick your upgrades and outlast the Horned King.
- **Coral Drift** (`games/coral-drift/`, 2026-11-27): Scuba dive a sunlit coral reef in 3D. Manage your buoyancy and air, and photograph its sea life for your logbook.
- **Forest Explorer** (`games/forest-explorer/`, 2026-11-28): Explore a sunlit forest in 3D. Hop the stepping stones, climb the vines, find three hidden chests and reach the old gate.

**Racing** (2)

- **Lane Racer** (`games/lane-racer/`, 2026-07-07): A road trip to the sea: pick your roads, watch your fuel, and slingshot the traffic.
- **Regatta** (`games/regatta/`, 2026-07-11): Race three rival skippers on the wind: tack, ride the gusts and win the season.

**Puzzle** (10)

- **Slide** (`games/slide/`, 2026-07-11): A lantern show in twenty painted slides: slide each picture back together and bring it into focus.
- **Shard Rush** (`games/shard-rush/`, 2026-07-19): Match shards to light twelve stained-glass windows, then race the clock in Rush.
- **Mosaica** (`games/mosaica/`, 2026-07-26): Drop glazed tiles, fire full rows, and lay every row you fire in your own courtyard.
- **Comet Watch** (`games/comet-watch/`, 2026-07-30): Sweep the clouds and find the comets, no guessing needed. Tonight's sky follows the real moon, and every sky names a great comet.
- **Solitaire** (`games/solitaire/`, 2026-07-30): Klondike where every deal can be won. Each feat paints a card in your own deck, from pencil sketch to colour.
- **Sudoku** (`games/sudoku/`, 2026-07-31): Every digit rings a bell. Graded by logic, never a guess; cast a bell for each technique.
- **Inkgrid** (`games/inkgrid/`, 2026-07-31): A river in twenty ink panels: work out each picture from its number clues and wash it in colour, from the spring to the sea.
- **Crosstown** (`games/crosstown/`, 2026-12-19, was Word Search): A crossword town at dusk: every answer is a street. Light its lamps, name each landmark, and light up eight quarters.
- **Lexigrid** (`games/lexigrid/`, 2026-08-03): A new word a day, in a shuffled order. Six tries to set it in type.
- **Word Circle** (`games/word-circle/`, 2026-08-04): A road of word circles that never repeat. Swipe, spell and fill your Word Book.

**Strategy** (7)

- **Plot Defender** (`games/plot-defender/`, 2026-07-09): Pests are stealing your veg. Plant garden helpers, knock out the thieves and win ribbons at the show.
- **Losing the Plot** (`games/losing-the-plot/`, 2026-07-11, rebuilt as an allotment sim 2026-12-06): Take on an overgrown allotment a year at a time: dig and sow it, fight off the slugs and the couch grass, then pick, store and swap your harvest.
- **Trebuchet** (`games/trebuchet/`, 2026-07-11, rebuilt 2026-12-03): Read the host's plan, give your orders and hold the keep till dawn, one turn at a time.
- **Salvo** (`games/salvo/`, 2026-07-11): Out-shoot five rival admirals: sonar, broadsides and torpedoes, and every flag you take adds an order to your fleet.
- **Castle Hold** (`games/castle-hold/`, 2026-07-12): Seven nights under siege: man the walls, shove the ladders, rain volleys, build the keep. Rebuilt 2026-12-03.
- **Safari Rescue** (`games/safari-rescue/`, 2026-07-06, rebuilt 2026-12-03): Run a wildlife sanctuary: answer rescue calls, nurse the animals back to health, and give them a home or a send-off.
- **Wildcard** (`games/wildcard/`, 2026-11-23): Match the colour or the number, then empty your hand first. Play 1, 2 or 3 bots, or friends online.

**Sports** (3)

- **Air Hockey** (`games/air-hockey/`, 2026-07-06, rebuilt 2026-12-11): The Puck League: five rivals, each on a home table with a twist. Curl the puck past them, top the table and win the cup.
- **Hoops** (`games/hoops/`, 2026-07-11): Flick to shoot on a street tour of five courts. Land the chalkboard's trick calls and fill your Trick Card.
- **Tennis** (`games/tennis/`, 2026-11-08): Landscape, full screen. Run with the left thumb, swipe with the right to hit (topspin, flat, lob, drop, curveball). World Tour of seven opponents on hard, clay and grass, quick matches, and a ball-machine practice mode.

**Trivia** (1)

- **Globe Quiz** (`games/globe-quiz/`, 2026-07-07): Fly round a hand-painted globe naming capitals, flags and places. Every right answer paints a country in your Atlas.

## Structure

```
index.html              — landing page; one "cartridge" card per GAMES entry
games/<slug>/index.html — one self-contained file per game
assets/game-embed.js    — shared chrome every game page includes (nav bar, guide link, play ping)
assets/site-links.js    — link home + app switcher
assets/version.js       — the displayed version string
assets/art/<slug>.svg   — each game's card picture (rules in CLAUDE.md, "Card art")
assets/kb-tokens.css    — committed copy of the shared @krishnabuilds/tokens CSS; `pnpm lint` fails if it drifts
scripts/                — hand-run checks: card-art-check.mjs, dojo-duel-balance.mjs; tennis.test.js (node:test, run in CI)
src/worker.js           — play-count API + static-asset serving
wrangler.jsonc          — Cloudflare Worker config (deployed from GitHub Actions)
```

## Adding a new game

Follow "Adding a new game" in [`CLAUDE.md`](CLAUDE.md). It has the exact
embed script tag and support-link URL to copy, the `data-kb-play` attribute
the play counter needs, and the GAMES entry fields.

## Shipping

Arcade lives in the krishnabuilds.dev monorepo and follows the root
`CLAUDE.md`: work on a branch, open a PR, squash merge. Deploys run from
GitHub Actions on merge to `main`.

## Play-count counter

Each game's start button carries `data-kb-play`; `assets/game-embed.js`
sends `POST /api/play/<slug>` when it is clicked, and the landing page reads
`GET /api/plays` to show "Played N times" on each card and power the
Popular sort. Both routes are in `src/worker.js`, backed by the
`PLAY_COUNTS` KV namespace (wired up in July 2026) and a per-IP rate limit.
If the API is unreachable the landing page simply shows no counts.

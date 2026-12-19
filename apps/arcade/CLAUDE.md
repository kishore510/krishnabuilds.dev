# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A static games hub — no build step, no package manager, and a small Worker
(`src/`) as the only backend. Every
page is a single self-contained HTML file with inline `<style>`/`<script>`
(one exception: a game whose logic needs headless tests may split it into a
pure, DOM-free script next to its `index.html`; Tennis's and Wildcard's
`engine.js` are the two so far, see `docs/decisions.md`, 2026-11-08).
Drumfront is split into ES modules at the owner's request (see "Drumfront notes").
A second exception: the 3D games (Nightrunner, Coral Drift, Forest Explorer) load three.js
from jsDelivr (pinned) and their models from `games/<slug>/models/`; see
"Nightrunner notes", "Coral Drift notes" and `docs/decisions.md`, 2026-11-27.
Live at `arcade.krishnabuilds.dev`. Arcade now lives in the krishnabuilds.dev
monorepo and follows the root `CLAUDE.md`: work on a branch, open a PR,
squash merge; deploys run from GitHub Actions on merge to `main`.

## Every game: fit it, and keep the arcade varied

A standing rule from the owner for every game, new or refreshed (details in
`docs/arcade-refresh.md`, 2a):

- **Landscape only where a wide screen helps the play.** Otherwise keep the
  phone upright. Write down why in the game's notes.
- **Levels and a level map only where they suit the game.** A single run
  with a score to beat is often better.
- **No two games alike.** Before picking structure, the reason to come back
  and the signature mechanic, check what the other games already do and
  choose something different.
- **Fullscreen either way** (owner's rule, 2026-12-10). Portrait games go
  fullscreen too, for the room: `data-fullscreen="portrait"` on the embed
  (or `"landscape"`), `kbEnterFullscreen` from every button that starts a
  play, and the stage filling the safe area instead of sitting under the
  nav bar. Hoops is the portrait example. The portrait games refreshed
  before this rule (Star Salvo, Trebuchet, Koala Climb, Plot Defender,
  Shard Rush) still use the nav bar until they are brought in line.

## Commands

There's no build step — it's plain HTML/CSS/JS. The test suites are
Tennis's and Wildcard's engine tests and Wildcard's online room and limiter tests
(`pnpm --filter @krishnabuilds/arcade test`, or `node --test` on
`scripts/*.test.*` from `apps/arcade`), which CI runs.
Online Wildcard needs the Worker: `pnpm exec wrangler dev` from
`apps/arcade` serves the whole site with the tables on
`http://localhost:8787` (the plain `http.server` below has no API).
To preview locally:

```
python3 -m http.server 8080
```

then open `http://localhost:8080/` for the landing page or
`http://localhost:8080/games/<slug>/index.html` for a game directly.

To sanity-check inline `<script>` blocks parse without a browser:

```
node -e "new Function(require('fs').readFileSync('index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1])"
```

## Structure

```
index.html                    — landing page; lists every game as a "cartridge" card
assets/game-embed.js          — shared chrome every game page includes (nav bar, support link)
assets/site-links.js          — link home + app switcher, on the landing page only (games carry no site links, see "Adding a new game"); app list must match packages/ui. `kbSetChromeHidden(bool)` (game-embed.js) now only hides the corner back button in portrait fullscreen
assets/version.js             — single source of truth for the displayed version string
_redirects                    — 301s so each page has one address for search engines (`/games/<slug>/index.html` → `/games/<slug>/`, `/index.html` → `/`); link to folders, never to `index.html`
assets/art/<slug>.svg         — optional card pictures for the landing page (see "Card art")
games/star-salvo/            — Star Salvo (canvas vertical shooter, held upright; index.html, style.css and ES modules in js/; see "Star Salvo notes")
games/castle-hold/           — Castle Hold (canvas siege defence, landscape fullscreen; index.html, style.css and ES modules in js/; see "Castle Hold notes")
games/trebuchet/             — Trebuchet (canvas turn-based siege tactics, held upright; index.html, style.css and ES modules in js/; see "Trebuchet notes")
games/fin-dash/              — Fin Dash (canvas one-tap swimmer through five reefs, landscape fullscreen; index.html, style.css and ES modules in js/; see "Fin Dash notes")
games/burrow-bash/            — Burrow Bash (canvas critter-bonking day in a garden, held upright; index.html, style.css and ES modules in js/; see "Burrow Bash notes")
games/garden-snake/           — Garden Snake (canvas caterpillar's life in a raised bed, held upright; index.html, style.css and ES modules in js/; see "Garden Snake notes")
games/air-hockey/            — Air Hockey (canvas league of five rivals on their own tables, held upright; index.html, style.css and ES modules in js/; see "Air Hockey notes")
games/chop-stall/            — Chop Stall (canvas swipe-to-cut street-food stall: order tickets, a menu that grows with fame; held upright; index.html, style.css and ES modules in js/; see "Chop Stall notes")
games/jungle-runner/         — Jungle Runner (canvas side-scrolling runner, landscape fullscreen; index.html, style.css and ES modules in js/; see "Jungle Runner notes")
games/koala-climb/            — Koala Climb (canvas one-tree climber, held upright; index.html, style.css and ES modules in js/; see "Koala Climb notes")
games/regatta/                — Regatta (canvas sailing race against three rivals, landscape fullscreen; index.html, style.css and ES modules in js/; see "Regatta notes")
games/plot-defender/          — Plot Defender (canvas garden tower defence, held upright; index.html, style.css and ES modules in js/; see "Plot Defender notes")
games/shard-rush/             — Shard Rush (canvas match-3 that lights stained-glass windows, held upright; index.html, style.css and ES modules in js/; see "Shard Rush notes")
games/hoops/                  — Hoops (canvas flick-to-shoot street tour of five courts, held upright; index.html, style.css and ES modules in js/; see "Hoops notes")
games/brick-breaker/         — Brick Breaker (canvas firework-festival breakout: fuses, charms between walls, twenty walls to a finale; held upright; index.html, style.css and ES modules in js/; see "Brick Breaker notes")
games/safari-rescue/          — Safari Rescue (canvas wildlife sanctuary sim with rescue missions, landscape fullscreen; index.html, style.css and ES modules in js/; see "Safari Rescue sanctuary notes")
games/lane-racer/             — Lane Racer (canvas road trip across a five-leg atlas, held upright; index.html, style.css and ES modules in js/; see "Lane Racer notes")
games/chomp-alley/            — Chomp Alley (canvas stealth maze chase through five night blocks, held upright; index.html, style.css and ES modules in js/; see "Chomp Alley notes")
games/salvo/                  — Salvo (canvas fleet battle against a ladder of five admirals, held upright; index.html, style.css and ES modules in js/; see "Salvo notes")
games/word-circle/            — Word Circle (canvas word circles on a road that never repeats, held upright; index.html, style.css and ES modules in js/, with a generated dictionary; see "Word Circle notes")
games/globe-quiz/            — Globe Quiz (canvas globe and DOM answers: capitals, flags and places, a flight per run and an Atlas to paint; held upright; index.html, style.css, ES modules in js/, flag SVGs in flags/; see "Globe Quiz notes")
games/fuseblock/             — Fuseblock (canvas blast-and-dodge descent through an old mine, landscape fullscreen; index.html, style.css and ES modules in js/; see "Fuseblock notes")
games/mosaica/               — Mosaica (canvas tile kiln: drag pieces to columns, fire full rows, lay them in a Courtyard; held upright; index.html, style.css and ES modules in js/; see "Mosaica notes")
games/lexigrid/              — Lexigrid (canvas daily word in a print room: set type, stamp it in ink, keep a Proof Book; held upright; index.html, style.css and ES modules in js/; see "Lexigrid notes")
games/solitaire/             — Solitaire (canvas Klondike where every deal can be won, and a deck you paint card by card; held upright; index.html, style.css and ES modules in js/; see "Solitaire notes")
games/crate-stack/           — Crate Stack (canvas cargo tower on a quay with real balance, held upright; index.html, style.css and ES modules in js/; see "Crate Stack notes")
games/slide/                 — Slide (canvas lantern show: twenty painted slides to slide back together, projected on a theatre screen, five shows to watch; held upright; index.html, style.css and ES modules in js/, with a generated scramble bank; see "Slide notes")
games/inkgrid/               — Inkgrid (canvas picture-logic river scroll: twenty panels in five stretches that share their edges, washed in colour when finished; held upright; index.html, style.css and ES modules in js/, with a generated bank of givens; see "Inkgrid notes")
games/comet-watch/           — Comet Watch (canvas comet spotting under the real moon: sweep clouds, no guess ever needed, a nightly sky, a moon log and a catalogue of great comets; held upright; index.html, style.css and ES modules in js/; see "Comet Watch notes")
games/crosstown/             — Crosstown (canvas crossword drawn as a town at dusk: streets light their lamps, a landmark of circled letters, 32 neighbourhoods in eight quarters and a night shift; held upright; index.html, style.css and ES modules in js/, with a hand-written clue bank; see "Crosstown notes")
games/sudoku/                — Sudoku (canvas belfry: grids graded by a human-style solver, a tower of nine technique bells; held upright; index.html, style.css and ES modules in js/, with a generated puzzle bank; see "Sudoku notes")
games/dojo-duel/index.html    — Dojo Duel (canvas, landscape fullscreen 1v1 fighter vs CPU; see "Dojo Duel notes" below for its layout and tuning tables)
games/tennis/index.html       — Tennis (canvas, landscape fullscreen like Dojo Duel: left-thumb stick, right-thumb swipes; World Tour, quick match, practice; page, rendering, sound and input)
games/tennis/engine.js        — Tennis's pure logic (physics, swing, swipe gestures, rules, CPU, surfaces, tour; CONFIG tables at the top), tested by scripts/tennis.test.js
games/wildcard/index.html     — Wildcard (DOM, portrait card game vs 3 bots; see "Wildcard notes" below)
games/wildcard/engine.js      — Wildcard's pure rules, seeded deal and bots, tested by scripts/wildcard.test.js; also runs in the Worker for online tables
games/nightrunner/index.html  — Nightrunner (three.js 3D arena survival shooter; see "Nightrunner notes")
games/nightrunner/models/     — its CC0 glTF models (Quaternius, Kenney) and LICENSE.txt
games/coral-drift/index.html  — Coral Drift (three.js 3D scuba dive; see "Coral Drift notes")
games/coral-drift/models/     — its reduced CC0 / CC-BY models and scans, a sand texture, and LICENSE.txt (credits)
games/forest-explorer/index.html — Forest Explorer (three.js third-person 3D adventure level; see "Forest Explorer notes")
games/forest-explorer/models/ — its reduced CC0 / CC-BY models, Poly Haven textures and sky, and LICENSE.txt (credits)
games/losing-the-plot/        — Losing the Plot (canvas allotment sim, a week per visit, landscape fullscreen; index.html, style.css and ES modules in js/; see "Losing the Plot allotment notes")
games/drumfront/              — Drumfront (canvas rhythm-command march, landscape fullscreen; index.html, style.css and ES modules in js/; see "Drumfront notes")
src/worker.js                 — the Worker: static assets, play counts, Wildcard table routes, Lexigrid's tally
src/wildcard-room.js          — Wildcard online room rules (seats, host, bots, who is sent what), tested by scripts/wildcard-room.test.mjs
src/wildcard-table.js         — the WildcardTable Durable Object around wildcard-room.js (WebSockets, storage, alarms)
src/wildcard-limiter.js       — the WildcardLimiter Durable Object: new tables per IP per day and site-wide, tested by scripts/wildcard-limiter.test.mjs
src/lexigrid-tally.js         — the LexigridTally Durable Object: how everyone did on each day's Lexigrid word, tested by scripts/lexigrid-tally.test.mjs
games/<slug>/index.html       — next game goes here
```

This list is not every game. The `GAMES` array in `index.html` is the source
of truth, and `README.md` lists all 39 with their folders and taglines.

## Adding a new game

1. Create `games/<slug>/index.html` as a self-contained file (own `<style>`/`<script>`, no shared CSS/JS assumed beyond the embed script below). The only allowed split is a pure logic script beside it for headless `node:test` tests, as Tennis does with `engine.js` and `scripts/tennis.test.js`. **Include `<meta name="viewport" content="width=device-width, initial-scale=1">` in `<head>`** — without it, mobile browsers render the page at an implied desktop width and zoom the whole thing out to fit, which shrinks every element uniformly (this cost a long debugging session on Fin Dash's nav bar before the missing tag was found).
2. Before `</body>`, include the shared chrome:
   ```html
   <script src="../../assets/version.js"></script>
   <script src="../../assets/game-embed.js"></script>
   ```
   This injects a top nav bar ("← All games" + brand/version text), or with
   `data-fullscreen` a small corner back button, with no per-game CSS/markup
   needed. **A game links back to the arcade and nowhere else** (owner's
   rule, 2026-12-11, for every game): no "Get the guide" link and no
   krishnabuilds pill or site switcher in a game. Both live on the arcade's
   landing page only. `game-embed.js` enforces it for every game; don't add
   either back, and don't add links out of the game of its own. The old
   `data-guide` and `data-coffee-url` attributes are ignored.
3. Add one entry to the `GAMES` array near the bottom of `index.html`'s
   inline script (name, tagline, emoji, gradient `color`, `tags`, `path`).
   The card on the landing page is generated entirely from this array.
   Optionally add `art: 'assets/art/<slug>.svg'` for a card picture instead
   of the emoji (cards without it keep the emoji); see "Card art" below.
   Add `multiplayer: true` if people can play it together: it also shows
   under the Multiplayer filter tile (whatever its `category`) and its
   page's JSON-LD says `MultiPlayer`.
4. Add a bare `data-kb-play` attribute to whichever button actually begins
   a play — the button that's initially labelled "Start"/"Play" and gets
   relabelled "Play Again"/"Retry" for replays (every game follows this
   reuse pattern; see e.g. `games/fin-dash/index.html`'s `briefGo`/`resRetry`
   or `games/castle-hold/index.html`'s `nightBtn`). `game-embed.js` listens
   for clicks on `[data-kb-play]` to ping the play-count API — without this
   attribute a game's plays silently never get counted (page-load alone
   isn't a reliable proxy: it only ever caught the first attempt, missing
   every replay via the same reused button).
5. Ship it through the monorepo flow in the root `CLAUDE.md`: branch, PR,
   squash merge to `main`. The game is live once the GitHub Actions deploy
   for that merge finishes.

Then run `node scripts/seo.mjs --inject` from `apps/arcade`: it adds the game page's description, canonical link, share tags and JSON-LD from its GAMES entry (`scripts/seo.test.mjs` fails until you do). `sitemap.xml` is built from the games folder at deploy time, so it never needs editing.

That's the whole process for a new game.

## The nav-bar/game-area space contract (applies to canvas AND DOM games)

`game-embed.js`'s nav bar (top) and support link (bottom) take real
layout space rather than floating transparently over the game. Any game
that sizes its play area against `window.innerHeight` — a `<canvas>` via
`fitCanvas()` or a plain sized `<div>` via an equivalent
fit function — **must** reserve room for both or they'll
encroach on the game on mobile. The embed script publishes both measured
heights once it's actually in the DOM (it loads after the game's own
inline script, so the game can't assume these are known at first paint):

- `window.kbNavbarHeight` / `window.kbBottomReserve` (number, px) — read
  these inside your fit function and subtract both from `window.innerHeight`.
- `--kb-navbar-h` / `--kb-bottom-reserve` (CSS custom properties on
  `<html>`) — use in
  `body { padding-top: var(--kb-navbar-h, 0px); padding-bottom: var(--kb-bottom-reserve, 0px); box-sizing: border-box; }`
  so the game's own centering reserves the same space.
- A `kb-navbar-ready` event on `window`, fired once all of the above are
  set (and again on resize) — listen for it and re-run your fit function,
  since the real heights aren't known until after your first fit call.

The old Brick Breaker (canvas) and Burrow Bash (DOM) implemented this
until their rebuilds went fullscreen (the pre-1.117.0 Brick Breaker is in
git history): a fixed logical size (e.g. 360x480),
a fit function that computes `scale = min(innerWidth/W, availH/H)` and
sets the play area's pixel width/height from it, and a shared
`--game-scale` CSS custom property (set on the `#wrap` element) that
every bit of in-game UI sizes off via `calc(Npx * var(--game-scale, 1))`
— fonts, buttons, HUD text, everything. Follow this same pattern for new
games so they resize consistently.

## Card art

A GAMES entry's optional `art` points at `assets/art/<slug>.svg`; the card
shows that picture instead of its emoji. Every picture shares one style so
the shelf reads as a family. Follow these for every new one:

- **Canvas:** `viewBox="0 0 240 92"` (with `width="240" height="92"`). Grid
  view covers the label with it (92 px tall, 149-274 px wide); list view shows
  only the middle 118x92 at 1:1, fading the top and bottom into the card's
  `color`.
- **Safe zone:** the subject sits inside x 61-179, y 28-86. Above y 28 is the
  notch (top centre) and the New / Play badges (top corners); the strips
  outside x 61-179 are cropped on phones and in list view, so they only hold
  supporting detail (pattern, spare pills, the end of a path).
- **Budget:** under 10 KB per file (most come in at 2-4 KB) and 200 KB for
  all of them together. No external fonts, images or `url()`s; text uses the
  system font stack (`system-ui, -apple-system, 'Segoe UI', Roboto, Arial,
  sans-serif`) at weight 800.
- **Palette:** 2-3 colours from the game itself (its GAMES `color` and the
  hex values its canvas actually draws with), plus one accent, usually a warm
  amber/yellow (`#ffb703`, `#ffd166`, `#ffcf5a`) or whatever the game already
  uses to mean "this one". A cream or near-white is fine for highlights.
- **Layers, back to front:** a three-stop diagonal `linearGradient` built
  from the game's `color` (`x1=0 y1=0 x2=1 y2=1`); a faint pattern at about
  0.07-0.15 opacity that hints at the game's world (tiles, waves, grass,
  stars, shoji); a soft `radialGradient` glow behind the subject; then the
  subject in bold flat shapes with one highlight and a soft dark ellipse
  shadow under anything that stands on the ground.
- **Subject:** draw what you actually see when playing (look at the game's
  draw code and a screenshot, not just its emoji): its own objects, its own
  colours, caught mid-action (a shot in the air, a puck with a trail). Keep
  it to two to four objects that read at 160 px wide.
- **Original only:** nothing that copies another product's logo, characters
  or signature look (e.g. Lexigrid deliberately avoids the green / yellow /
  grey tile scheme that genre is known for).
- **Check:** `node apps/arcade/scripts/card-art-check.mjs` from the repo root
  (rules above, every file used by exactly one game, every card shows its art
  or emoji in grid and list view at 360 and 1280 px, a game with no `art`
  still falls back to its emoji, combined size report).

## Versioning

`assets/version.js` sets `window.KB_VERSION` and `window.KB_UPDATED`.
Bump both whenever you ship a change worth the user noticing, so the
homepage footer (`v{VERSION} · updated {DATE}`) and the game nav bar's
brand text confirm you're looking at the latest deploy rather than a
stale cached copy.

## Difficulty design pattern used across all games

Every *reflex/arcade* game exposes Easy/Hard. Globe Quiz is the deliberate
exception: it is trivia, not a reaction test. Its difficulty ramps inside
each flight instead (familiar countries first, then rarer ones, wrong
answers from the same continent, a clock that shortens to a floor of 7 s);
see "Globe Quiz notes".

In every reflex/arcade game, "harder" means retuning
spawn/reaction parameters, never removing the safety margin that keeps
the game fair:

- Ramps (speed, spawn rate, branch spacing) always have a hard cap so
  the game never becomes physically unreactable, no matter how long a
  run goes on.
- Procedurally-placed hazards (Jungle Runner's obstacles, Koala Climb's
  branches and hollows) are spaced using a minimum
  pixel/height gap derived from the player's actual jump arc or lane
  count, so a hazard is never unreachable-fair or unavoidable-unfair by
  construction, not by luck.
- Air Hockey's AI difficulty isn't a speed multiplier: `react` delays
  which recorded puck sample it reacts to (slow reflexes), `jitter` adds
  periodically re-rolled aim error, and `predict` is how far ahead of the
  puck's velocity it looks (since the 1.121.0 rebuild also `banks`, how
  many rails it can read, and `cover`, how well it keeps to the line to
  its goal). Reuse this shape (delay + jitter + prediction) for any future
  AI opponent rather than just scaling a single speed number.

## Two-body collision needs a post-hit cooldown, not just separation

Air Hockey's puck could get permanently wedged in a corner: near a wall,
"push the puck away from the mallet" and "push it into the wall" point
the same direction, so a stationary AI mallet and a cornered puck would
re-collide every single frame forever. Pushing the mallet back on
collision (not just the puck) looked like a fix but wasn't enough on its
own - if the AI's approach speed can close that recoil gap in a single
frame (easy near a wall, where mallet and puck are both pinned close
together), it re-collides before the puck's escape velocity had any real
frames to actually carry it away, producing an endless sub-pixel
oscillation right at the corner. The fix that actually holds: a short
cooldown (~8 frames then, 0.06 s now) during which the puck is immune
to *any* mallet collision, guaranteeing genuine travel time (the
rebuild keeps it per mallet as `cool`, `HIT.cool` in `data.js`). Apply this
same pattern - recoil alone is not sufficient - to any future game with
a body that gets repeatedly struck near a boundary.

## Dojo Duel notes

`games/dojo-duel/index.html` is the biggest single-file game here (a 1v1
fighter vs the CPU, landscape, fixed 60 Hz simulation on a 640x360 logical
canvas). It was built in seven small steps (see `BACKLOG.md`); every number
worth tuning is in one of the tables at the top of the script, so balance
changes should never need to touch the logic.

### The game at a glance

What a player sees, for anyone discussing or changing the game. Numbers
are the current values in the tables below; check those before quoting.

- **Premise:** you are KAI, fighting a CPU fighter in a dojo: REN on Easy
  and Hard, or one of four challengers. It plays in landscape only
  (portrait shows a rotate prompt and pauses).
- **Modes** (title screen picker, then one FIGHT! button): **Easy**,
  **Hard** (REN reacts faster, blocks more, and counters a spammed move),
  and **Practice** (a training dummy instead of REN; T cycles it between
  stand, block and low block). A second row picks a challenger, each with
  its own name, gi colour and intro line on the title screen:
  - **Rusher** (GORO, orange): presses in close and attacks a lot, blocks
    little.
  - **Turtle** (IWA, green): blocks almost everything, attacks rarely, and
    counters a repeated move for longer.
  - **Zoner** (SORA, purple): keeps its distance and spends its energy on
    fireballs, never on boosts.
  - **Sensei** (black and gold, the boss): Hard's reactions and counter
    state, plus more frequent and smarter power-ups (shields earlier).

  **Tournament** (first row, `TOURNAMENT` / `UPGRADES`): three fights in a
  row, GORO, then IWA or SORA (random; `?seed=N` repeats it), then the
  Sensei. One round wins each of the first two fights; the Sensei is best of
  3. After each won fight the player picks 1 of 3 random upgrades (longer
  Boost or Shield, cheaper Boost or Fireball, faster energy, +20 health, more
  energy at the start of each round). They last for the run, apply only to
  KAI and show as icons under KAI's name, with FIGHT n/3 under the clock.
  A loss ends the run (Knocked out), beating the Sensei makes you Champion;
  either way Play Again starts a fresh run. A run that reaches the Sensei
  takes about 2.5 minutes of game time; the most it can take is 5 rounds of
  60 s plus banners.
- **Arenas** (`ARENAS`): an Arena button under the opponent pickers cycles
  where you fight. Each recolours the dojo and changes one thing, for both
  fighters: 🏯 **Dojo** (the original, no change), 🧊 **Ice Dojo** (hits
  and blocks slide you about 3x as far), 🌙 **Moon Dojo** (low gravity:
  higher, floatier jumps) and ⛩️ **Temple** (energy refills 50% faster).
  Tournament puts each fight in a different random arena. Round 1's banner
  names the arena.
- **Match rules** (`ROUND`): best of 3 rounds with a 60 s clock. Knock the CPU
  out, or have more health when time runs out. A draw or double K.O.
  replays the round. Then a You win / You lose screen with Play Again and
  Change opponent.
- **Moves** (`MOVES`): Punch and Kick change with stance. Standing gives
  **Jab** and **Kick**, crouching gives **Low Jab** and **Sweep**, and in
  the air you get **Air Punch** and **Air Kick**.
- **Blocking:** hold back, or press Block. Crouch to block a Sweep and
  stand to block air attacks. Blocked hits still chip a little health.
- **Energy and power-ups** (`POWER`): a blue meter under each health bar.
  It starts each round at 35 of 100, refills about 2 a second plus 6 for
  each hit you land, and stops refilling while you block. It pays for
  six power-ups:
  - **Fireball** (40): a projectile that can be blocked.
  - **Boost** (40): 4 s of faster walking and quicker recovery.
  - **Shield** (60): soaks one hit, or lasts 2 s.
  - **Parry** (30): a brief stance (a 10-frame window after 2 frames).
    A hit in the window does nothing, stuns the attacker for 40 frames and
    refunds 15 energy; a parried fireball fizzles. Mistimed, it leaves you
    in an 18-frame recovery.
  - **Rage** (45): 4 s of dealing 1.4x damage and taking 1.3x.
  - **Dash strike** (25): a 10-frame wind-up, then an 80 px lunging punch
    (11 damage). It's -16 on block, so unsafe.

  The CPU plays by the same energy rules. REN (Easy, Hard) only uses the
  first three; the challengers use the new ones too (GORO dashes and rages,
  IWA and SORA parry, the Sensei uses all three).
- **Power loadout:** the player takes 3 of the 6 into a fight, picked under
  Powers on the title screen (next to the Arena button; default Fireball,
  Boost, Shield; remembered). Picking a fourth drops the oldest pick, and
  tapping a picked one swaps in the first unpicked one. Only
  those 3 show in the fight, on keys 1-3 in the order above. The CPU is
  unaffected and still has all six.
- **Controls:**
  - Touch: a left pad to move, jump and crouch; Punch, Kick, Block and
    Power buttons in the bottom-right corner; and the loadout's three power
    icons in a column beside them (key 1 at the bottom) to pick the
    power-up before pressing Power. Idle controls are outlines over a light
    fill and brighten while pressed; tap targets are 44 px or more. On touch
    only the fighters can't walk under the pad or buttons (the walls move
    in, at most 140 px a side).
  - The site-links pill and Get the guide link hide during a fight and
    come back on the title, pause, upgrade and result screens; the round
    back button always stays.
  - Keyboard: arrows or W A S D to move, J punch, K kick, L block, and 1 to
    3 for the loadout's power-ups.
  - Other keys: M mutes, H shows hitboxes, T sets the Practice dummy,
    Escape resumes.
  - The How to play panel opens on the first visit, and "?" brings it back.
- **Feel** (`FX`): hits freeze the action briefly (hitstop), flash the
  fighter white and stagger them. Kicks and K.O.s shake the screen. Comic
  POW! / WHAM! bursts appear on K.O.s and fireball hits.
- **History:** built in seven steps (1.56.0 to 1.63.0, PRs #54 onward),
  then the 1.64.0 fix that stops jab spam beating Hard, the four
  challengers in 1.68.0, Tournament mode in 1.69.0, Parry / Rage / Dash
  strike in 1.70.0, arenas in 1.71.0 and the touch declutter (power
  loadout, lighter controls, chrome hidden in a fight) in 1.72.0. Step by step in
  `BACKLOG.md`, player-facing notes in `changelog.html`.

### File layout (top to bottom)

- **CSS:** title / How to play / pause / result screens (they pad their
  bottom by `--chrome-overlap` so nothing sits under the shared bottom
  chrome; `CHROME_ROW`, 60 px), the in-fight top buttons, then the touch
  controls. `#controls` is fixed to the viewport and only shows in a fight,
  when the pill and guide link are hidden: the pad keeps a 54 px
  `--chrome-row` free for the back button under it, and the buttons on the
  right sit `--edge` (10 px) from the corner.
- **HTML:** `#rotateHint`, then `#wrap` (canvas, `#topBtns`, `#overlay`
  title screen with the "?" button and the `#loadout` picker, `#howto`, `#pause`, `#upgrade` (the
  tournament upgrade pick), `#result`), then
  `#controls` (pad, four action buttons, `#powers` holding the six icons;
  `setLoadout` keeps the loadout's three in the DOM).
- **Script, in order:** the tuning tables `POWER`, `AI_PRESETS`,
  `TOURNAMENT`, `UPGRADES`, arena
  constants, `MOVE`, `ARENAS`, `FX`, `ROUND`, `BOXES`, `MOVES`; then fighter update
  (`updateFighter`), energy and fireballs, hits (`applyHit`, `canBlock`),
  hit effects, input (keyboard maps, touch pad, buttons, loadout,
  `updateControls` and the touch-only `updateStage` walls), opponent modes,
  the seeded RNG, the CPU AI (`aiInput`), debug overlay, audio, layout
  (`fitCanvas`), drawing, then the game state, loop, pause and the
  `window.dojoDuel` test handle.

### The tables

- **`MOVES`** — frame data per attack: `startup` / `active` / `recovery`
  frames, `damage` / `chip`, `hitstun` / `blockstun`, `knock`, `height`
  (`mid`, `low` must be blocked crouching, `high` standing), `hitbox` in
  `BOXES` base units, and an opt-in comic `burst`. The fireball's row is
  built from `POWER.fireball`. A move is "+N on hit/block" by comparing the
  defender's stun with the attacker's remaining frames; that difference is
  what decides whether mashing it is safe.
- **`FX`** — hit feel only (hitstop per button, white flash, stagger pose,
  kick / KO screen shake, burst sizes, sparks, block slide). Nothing in it
  changes damage, stun or range.
- **`ROUND`** — best of 3, 60 s clock, banner lengths. Time-out goes to more
  health; a draw or double KO replays the round.
- **`POWER`** — the energy economy (`energy.start` fraction of `max`, `regen`
  per second, `onHit` bonus, no refill while blocking), each power-up's
  cost and numbers (`fireball`, `boost`, `shield`, `parry`, `rage`,
  `dash`), and `POWER.ai`, the rules for when the CPU reaches for one. Keep
  `shield.cost` above `energy.start * max`, or every round opens with a
  free shield. Parry and Dash strike are `MOVES` rows built from `POWER`
  (parry has no hitbox; its active frames are the window, see `parrying()`;
  dash has a `lunge`, px a frame through its active frames, and the threat
  ranges add the lunge). Rage scales landed damage through `rageMul()`.
  The new `POWER.ai` rules (`parryChance` / `parryLead`, `rageChance` /
  `rageRange` / `rageFinish`, `dashChance` / `dashMin` / `dashMax`) are
  off (chance 0) by default and only roll the RNG when on, so Easy and Hard
  play exactly as before; challengers turn them on in `powerAi`.
- **`AI_PRESETS`** — Easy / Hard (REN) and the challengers `rusher`,
  `turtle`, `zoner`, `sensei`, in the Air Hockey shape (delay + jitter +
  prediction, never a speed multiplier): `reactionFrames` (how old the
  CPU's view of the player is), `thinkInterval`, `error`, `blockChance`,
  `aggression`, `preferredRange`, `antiAirChance`, `powerUse`, and the
  counter state (`counterHits`, `counterWindow`, `counterFrames`,
  `counterBlock`, `counterSpace`, `counterPower`): once one move connects
  (hit or blocked) `counterHits` times within `counterWindow` seconds, as
  the CPU saw it, it spends `counterFrames` guarding more, backing off out
  of that move's reach and throwing a sweep (a kick against a sweep) timed
  for the player walking back in, with a shield when cornered or a
  fireball from range when energy allows. Easy has it off
  (`counterHits: 0`). A challenger row also carries `name`, `accent` (title
  screen), `colors` (gi), `intro`, and optionally `powerAi`, keys that
  replace `POWER.ai`'s for that opponent only (the Zoner never boosts; the
  Sensei shields at 40 health). Easy / Hard take REN's look from
  `REN_LOOK`. The CPU only
  sends the player's own inputs and pays the same energy costs. A reaction
  can only block an attack whose `startup` is at least `reactionFrames`
  (4 blocks the 4-frame jab, 5 can't; above 6 it can't react to sweeps).
- **`TOURNAMENT`** — the run: `fights` (each a `pool` of `AI_PRESETS` ids,
  one drawn per run with the run's seeded RNG, and `wins`, rounds needed),
  `choices` (upgrades offered after a win, never one already taken) and
  `pickDelayMs` (the cards ignore taps this long, so a punch mashed at the
  K.O. can't pick one).
- **`UPGRADES`** — each row's `mods` are summed into `player.mods` (the CPU
  keeps `NO_MODS`): `fireballCost` / `boostCost`, `boostFrames` /
  `shieldFrames`, `regen` (per second), `health` (max), `startEnergy`.
  `text` builds the card's line from `POWER`, so it stays right when POWER
  changes. Keep `energy.start * max + startEnergy` below `shield.cost`.
  The game reads costs, durations and health through `powerCost(f, id)`,
  `maxHealth(f)` and `f.mods`; `opponent` is the preset the CPU plays (the
  mode, or the current fight's) and `tour` the run (null outside it).

- **`ARENAS`** — `name`, `icon`, `tweak` (the short line on the Arena
  button and round banner), `mods` (any of `gravityMul`, `jumpVyMul`,
  `friction`, `regenMul`, merged over `ARENA_BASE` into `arenaMods` by
  `useArena`; physics reads `gravity()`, `arenaMods.*`), `palette` (the
  colours `drawArena` uses) and `decor` (`stars`, `shine` or none). No
  visual-only arenas: each new one needs a tweak.

### Testing and balance

- `?seed=N` fixes the AI's RNG, `?debug=1` (or H) shows boxes and state,
  `?touch=1` forces the touch controls. Keys 1-3 press `slot1`-`slot3`
  (the loadout); `press('power1')`..`('power6')` still name a power-up
  directly, which the balance harness uses, whatever the loadout.
  `dojoDuel.loadout` and `dojoDuel.stage` (the touch walls) are on the
  handle too. `window.dojoDuel` exposes the
  state, tables, `paused` + `step(n, keys)` for frame-stepping, `hold()` /
  `press()` for input, plus `pauseGame` / `resumeGame` and the audio
  context. Nothing in the game uses it.
- Balance is checked with `scripts/dojo-duel-balance.mjs` (run by hand,
  not wired into CI or lint):
  `node apps/arcade/scripts/dojo-duel-balance.mjs` from the repo root. It
  serves `apps/arcade` locally, loads the game in headless Chromium, sets
  `paused = true` and drives whole matches (seeds 1000-1059 by default)
  with scripted players through `hold` / `step`: one-move spammers (jab,
  kick, sweep mashed at their furthest reach about 10 times a second;
  fireball whenever affordable), a mid-skill bot (sees REN 14 frames late,
  blocks half) and a good bot (8 frames, blocks 80%). Options: `--rows`,
  `--matches`, `--first-seed`, and `--set hard.counterHits=5` (or
  `easy.*`, `rusher.*`, `sensei.powerAi.fireballRange=200`, `ai.*` for
  `POWER.ai`) to try a value without editing the game. Every bot has a row
  against each challenger (`jab-rusher` ... `good-sensei`); `--rows` takes
  `*` patterns such as `'*-sensei'` or `'good-*'`. Tournament rows
  (`good-tournament` etc.) play whole runs, picking a random upgrade after
  each win, and report runs won, how many won fight 1 and fight 2, and run
  length in game time. `window.dojoDuel` has `tour`, `opponent` and
  `pickUpgrade(i)` for this.
  Bots `dash`, `rage` (jab spam + rage) and `parry` (jab spam + mashed
  parry) cover the new powers; mid and good also punish a blocked move at
  -10 or worse (only the dash strike). `--powers` adds a column of what
  the CPU spent energy on per match and how many hits it parried.
  `--arena ice` plays the rows in that arena, and `--set ice.mods.friction=0.9`
  edits one. `?arena=moon` picks one in the page.
  60 matches a row is about +/-7 points of noise; check a change on a
  second seed range (`--first-seed 2000`) before trusting it.
- Balance targets (1.64.0, numbers in PR for that version): jab spam vs
  Hard 50% or less, kick / sweep / fireball spam lose to Hard, good bot vs
  Hard 15-35%, mid bot vs Easy above 90%. Jab spam still beats Easy, which
  has no counter state. Jab frame data was deliberately left alone.
  Challengers (1.68.0): jab / kick / sweep / fireball spam lose to Turtle,
  Zoner and Sensei, no challenger loses more than 50% to a single spammed
  move, good bot vs each 15-45%. Mid bot wins little against any of them
  (2-20%); they are meant to be harder than Easy.
  New powers (1.70.0): the same challenger targets hold, and dash, rage
  and parry spam lose to every opponent.
  Arenas (1.71.0): spam still loses everywhere. Ice makes REN and the
  challengers easier for the good bot (20-43%). Moon matches the Dojo,
  because neither the CPU nor the bots jump. Temple takes the good bot
  below 15% against Zoner and Sensei, because the bots never spend energy
  and the CPU does.
  Tournament (1.69.0) has no target yet. The good bot wins about 3-4% of
  runs, mostly because the single-round fights are a coin flip it often
  loses.

### Robustness

- Pause: a hidden tab (`visibilitychange`), `pagehide` (iOS lock / app
  switch) or turning to portrait pauses the fight, drops held touches and
  shows Resume (Escape also resumes). The loop doesn't tick while
  `suspended`, and resuming resets the frame clock so no time is skipped.
- Audio: iOS Safari only starts an AudioContext inside a gesture and
  suspends it again on lock or interruption, so every `touchend`, `click`
  and `keydown` creates or resumes it; the first time it plays a silent
  one-sample buffer to unlock older iOS.
- Multi-touch: the pad and each button capture their own pointer, so the
  pad, Punch / Kick / Block and the power icons work together.
- Storage: `sessionStorage` `dojoDuelDebug`, `dojoDuelMuted`;
  `localStorage` `dojoDuelHowtoSeen` (the How to play panel opens by itself
  until it's dismissed once) and `dojoDuelPowers` (the loadout, e.g.
  `fireball,boost,shield`; anything invalid falls back to the default).

## Wildcard notes

A Crazy Eights family card game (`games/wildcard/`): you against 1, 2 or 3
bots (title screen, saved as `wildcardBots`), or friends online (below), portrait, DOM rather than canvas. Our own name and card art; it must not take
the name, logo or look of any commercial card game.

- **Rules** live in `engine.js` (top comment): 108 cards, 7 each, first discard
  always a number, match colour or number/symbol, wilds pick a colour, Skip,
  Reverse (a Skip with two players), Draw two, Wild draw four (no stacking, no
  challenge), draw one and optionally play it, "Last card" or draw two.
- **Engine API:** `createGame({players, seed, first})`, `legalPlays`, `play`,
  `draw`, `pass`, `apply(state, seat, move)` (the one entry point a server
  will use), `viewFor(state, seat)` (only what that seat may see: its hand,
  counts, top card), `botMove(state, seat, 'easy'|'hard', rand)`. Every move
  returns `{ok, error, events}`; the page animates the events in order.
  Bots decide from `viewFor` only, so they can't see other hands.
- **Bots:** Easy plays a random legal card and forgets Last card 25% of the
  time. Hard keeps wilds, saves Skip / +2 / +4 for a player on 2 or fewer
  cards, sheds its biggest colour and high numbers. In 2,000 seeded games
  Hard wins about 35% against Easy's 15% (an even table is 25%); the test
  only checks Hard beats Easy.
- **Page:** a fixed 380x700 stage scaled with `transform` to fit the space
  left by the nav bar and guide link (`fit()` uses
  `documentElement.clientWidth/Height`, because on phones a stage that was
  briefly too wide grows `innerWidth` with it). Cards fly between seats with
  the Web Animations API; `prefers-reduced-motion` cuts them to nothing.
  Cards drawn into your hand sit in `incoming`, hidden in their slot, until
  their flight lands there, so one draw never shows two cards. Every seat
  has a `.count` pill ("6 cards", red at one or two).
- **Contrast:** card numbers are dark ink on the white centre gem or white
  on a dark ink corner chip (7.8:1 or better for every colour; never white
  straight on a card colour, which is 1.75:1 on saffron). Unplayable cards
  are dimmed with `--dim` (saturation and brightness, never opacity, so the
  ink stays dark).
- **Themes:** follows `prefers-color-scheme`; the menu's Theme picker saves
  `wildcardTheme` (`light` / `dark`, absent = auto) and sets
  `data-theme` on `<html>`, like `kb-tokens.css`. The page around the table
  stays dark in both, matching the shared nav bar and guide link.
- **Seats:** engine seats run clockwise from you (0). `POSITIONS` maps them
  to places at the table: 1 bot sits at the top, 2 bots left and right, 3
  fill all three. Bot names and faces belong to the place (Pip left, Bao
  top, Rio right), via `P(seat)`.
- **Storage** (`localStorage`, all guarded): `wildcardTheme`, `wildcardBots`,
  `wildcardLevel`, `wildcardMuted`, `wildcardStats` (`{games, wins}`),
  `wildcardHowtoSeen`, `wildcardName`, `wildcardTable` (`{code, id}`: your
  id at the last table you joined, so you get your seat back).
- **Test handle:** `window.wildcard` (`state`, `busy`, `online`, `E`,
  `newGame`, `step`, `setTheme`). Nothing in the game uses it.
- **Online play** (1.76.0, limits and reconnect 1.77.0, polish 1.78.0; decision in `docs/decisions.md`, 2026-11-23;
  what's left in `BACKLOG.md`). "Play friends online" on the title screen
  starts a table or joins one by its 4-character code (no vowels or
  look-alikes), and `?room=CODE` links open the join panel with the code
  filled in. 2-4 people; the host (first to join) picks the table size and
  bot skill, and bots fill empty seats when they deal (it takes two people;
  solo play stays offline).
  - **Worker** (`src/worker.js`): `POST /api/wildcard/rooms` makes a table
    and returns its code. Limits, in order: 3 per IP per minute
    (`ROOM_LIMITER`, error `busy`), then `WildcardLimiter`
    (`src/wildcard-limiter.js`, one object named `global`): 5 per IP per
    UTC day (`daily`) and 100 for the whole site (`full_today`), 429 with
    `retry-after` to midnight. IPs are hashed with a salt made fresh each
    day and dropped with that day's counts; no IP is stored or logged.
    Joining is never limited;
    `GET /api/wildcard/rooms/<code>/ws` is the table's WebSocket. Both need
    an `Origin` equal to the site's own (wrangler dev rewrites both to the
    route's host, so this works locally too).
  - **Table** (`src/wildcard-table.js`, Durable Object `WildcardTable`,
    SQLite-backed, WebSocket Hibernation): saves the room after every
    change; one alarm runs whatever `R.dueAt` says is next (a bot move
    900 ms after the last, or a turn running out) or deletes the table
    after 10 minutes with nobody connected or 2 hours without a change.
    Each socket may send 30 messages per 10 s (more closes it with 4429),
    and a table takes 12 sockets at most.
  - **Room rules** (`src/wildcard-room.js`, pure): the seat always comes
    from the connection, never the message; players get only `viewFor`
    their seat and `eventsFor` their seat (other players' drawn cards
    become nulls). Leaving the lobby frees the seat (host passes on to
    someone connected). In a game the seat stays yours: a dropped
    connection marks it `off` (shown as "away"), and a bot plays it
    (`auto`, "bot playing") once you've been away `GRACE_MS` (20 s) on
    your turn, or at once if you left on purpose (the page closes with
    1000 `left`). A connected player who sits on their turn for `TURN_MS`
    (45 s) gets a bot too. `hello` with the same id, `back`, or playing a
    card yourself hands the seat back and restarts your clock. Nothing is
    due while nobody is connected, so bots don't play to an empty room.
  - **Messages**: client `hello {id, name}`, `config {size | level}`,
    `start` (also deals again after a game), `move {move}`, `back`,
    `ping`; server `room` (seats with `bot` / `away` / `auto`, phase
    `lobby` / `playing` / `over`, `hostSeat`), `deal {view, resume}` (on a
    rejoin it comes before `room`), `update {events, view}`, `error
    {error}`, `pong`. `room`, `deal` and `update` carry `turnLeft`
    (`R.turnLeft`): ms before a bot takes the current turn, or null when
    no person's clock is running. A duration, not a time, so clocks don't
    need to agree.
  - **Page**: `fromView` turns a view into an engine-shaped state rotated
    so you are seat 0 (other hands and the deck are placeholders), so
    `render()` and `animate()` work unchanged. `step()` sends your move
    instead of applying it; server messages are handled one at a time in
    order (`online.queue`). Online games don't count towards
    `wildcardStats`. `wildcardName` stores your name. A lost connection
    (any close but 4xxx, which the server uses for gone / replaced /
    refused / too many messages) is retried with the same id over about a
    minute (`RETRY_MS`), showing "Reconnecting…"; `pageshow` from the
    back/forward cache reconnects too, and so does `visibilitychange`
    back to visible (`wake()`): a closed socket reopens at once, an open
    one is sent `ping` and replaced if no message comes in `PING_MS` (3 s).
    `#backBtn` ("I'm back") replaces the turn pill while a bot has your
    seat.
  - **Cues** (1.78.0): `online.deadline` is `turnLeft` added to when the
    message arrived (`performance.now()`, stamped before the queue). In
    the last `WARN_MS` (15 s) of your turn the pill goes red (`#turn.warn`)
    and counts down, ticking and buzzing at 10, 5, 3, 2, 1. Your turn
    buzzes (`navigator.vibrate`, not on iOS) and, in a hidden tab, puts
    "● Your turn" in front of the tab's title (`tabCue`). Muting (the
    top bar's 🔊 `#muteBtn` or the menu's Sound item, one setting) stops
    the buzz too. The log's `subject(seat)` says "Your bot" / "Bot
    for <name>" while a bot has a person's seat; `comings()` logs "<name>
    lost connection" and bubbles "<name> is back" from `room` changes.
    The table's `webSocketClose` closes its side too, so a page's own
    close completes at once.

## Nightrunner notes

The arcade's only 3D game (`games/nightrunner/`, 1.79.0; Easy/Hard, weapons,
relics, evolutions and chests 1.80.0; new monsters and a three-boss night
1.81.0; potions, campfire healing and Heartwood regen 1.82.0; the Ember
Shop 1.83.0; on-screen targeting, evolution and late-game rebalance and
shadow pools 1.85.0): a top-down arena survival shooter in
three.js. You move; weapons aim and fire on their own. Gems from kills fill
the XP bar (`xpNeed(lv)`), and each level offers 3 cards: a ready evolution
always comes first, a new weapon is always offered up to level 5, and the
rest are random from `offers()`. Reroll (3 on Easy, 2 on Hard) and Skip
(heal 15) sit under the cards. Waves come from a spawn director in
`update()` (rate `min(rateCap, rate0 + t/rateK)`, capped alive count, halved
while a boss is up) drawing types from `WAVES` by time, an orc elite every
`eliteEvery` s (paused during a boss) that drops a chest, and the bosses in
`NIGHT`: Orc Warlord at 150 s, Frost Yeti at 300 s, Horned King at 480 s.
Each waits for the one before it to die; the first two drop a chest, and
killing the last (`final`) wins the run. `INTRO` toasts a hint the first
time a new monster type appears.

- **Build:** up to `MAX_WEAPONS` (4) weapons and `MAX_RELICS` (4) relics,
  each to level 5. `WEAPONS` holds per-level stat arrays (index 0 is level 1,
  read with `wl(k)`), the card text for each level (`up`), and `evo`: the
  partner relic and the evolved weapon. A level-5 weapon plus any level of
  its relic offers the evolution card; a chest gives a ready evolution, or a
  random level-up of something you own. Pairs: Ember Bolt + Lodestone →
  Meteor Storm, Orbit Blades + Fleet Boots → Storm Halo, Frost Nova +
  Heartwood → Glacier Heart, Chain Lightning + Hourglass → Thunder Crown,
  Fire Trail + Bark Skin → Phoenix Path, Moon Glaive + Lucky Coin → Eclipse.
  Evolved numbers are inline in `updateWeapons()`. `RELICS` effects are the
  small functions after `freshState()` (`moveSpeed`, `magnetR`, `cdMul`,
  `armor`, `critChance`, `maxHp`).
- **Balance against standing still (1.85.0):** weapons only pick targets
  with `e.vis`, set every frame by `markVisible()` (the enemy's feet
  projected inside the view), so nothing is killed off screen; a winning
  fully evolved run used to clear waves before they appeared. Enemy hp also
  gains `LATE_HP*(t/300)^2` on top of the linear ramp. Lingering: staying
  within `LINGER_R` of one spot for `LINGER_T` s (after `LINGER_FROM`)
  spawns a shadow pool (`spawnShade`, `shades`) that warns for `SHADE_WARN`
  s, then hits for `SHADE_DMG` every half second for `SHADE_LIFE` s.
- **Healing:** potions (`dropPotion`, heal `POTION_HEAL`, gone after
  `POTION_LIFE` s, blinking for the last 5) drop from ordinary kills at
  `DIFF.potion` (tripled below 35% health), always from orc brutes (1) and
  the first two bosses (2). Standing within `FIRE_R` of a campfire
  (`firePos`) heals `FIRE_HEAL` a second, and Heartwood regenerates
  `HEART_REGEN` a second per level; both run in `update()`.
- **Ember Shop (meta progression):** embers drop as coins (`dropCoin`,
  `EMBER_DROP`: a chance per ordinary kill, handfuls from elites and
  bosses) and a run pays `embersFor(t, bossKills, won)` on top, times Greed
  and x1.5 on Hard (`endGame`). Quitting from pause pays nothing. Everything
  lives in one `localStorage` key, `nightrunnerSave`
  (`{embers, up, own, eq}`), read by `loadSave()`, which clamps levels and
  drops anything unknown or not owned, and written by `persist()`.
  `SHOP_UP` rows are permanent upgrades read through `U(id)` (Vitality in
  `maxHp`, Might in `hurtEnemy`, Swiftness and Magnetism in `moveSpeed` /
  `magnetR`, Fate in `freshState` rerolls, Greed in the payout; Guardian
  Ward and Second Wind in `hitPlayer`, with the ward bubble `wardMesh`).
  The Arsenal unlocks a starting weapon for `WEAPON_UNLOCK` (`eq.weapon`
  becomes the run's first weapon). `LOOKS` holds the cosmetics: hero skins
  (other CC0 heroes with the same rig, loaded on demand by `loadSkin`; the
  hero is `makeChar(heroKey())`), spell colours (recolour `boltMat` /
  `trailMat`) and lantern colours (`applyLook`). The screen is
  `#shopScreen`, built by `renderShop()` with three tabs.
- **Difficulty:** `DIFF.easy` / `DIFF.hard` (spawn ramp and cap, alive cap,
  enemy hp and damage multipliers, hp growth over time, boss hp, elite timing,
  rerolls, potion drop chance). The choice and best times are in `localStorage`
  (`nightrunnerLevel`, `nightrunnerBest_easy|hard`, `nightrunnerMuted`).
- **Fair hits:** enemies never hurt on contact. Every attack is a move
  (`startMove` → wind-up → `resolveMove`, run by `enemyAct`): the enemy
  stops and glows red for its wind-up, and area moves also draw a red disc
  (`teleDisc`: slam, explode) or lane (`teleLane`: charge) that brightens as
  the hit nears. `melee` hits only if you're still in reach (+0.15); `spit`
  and `volley` fire slow orbs (`fireShot`, dodgeable, dash-proof); `charge`
  locks its lane at the start of the wind-up, then dashes and hits once;
  `explode` bursts in its disc and kills the slime (killing it first
  defuses it). Nova stuns interrupt normal enemies' wind-ups; bosses can't
  be stunned. `ETYPES` rows carry `ai` (`spit` / `charge` / `explode`,
  default melee) and their numbers; boss rows carry `moves`, `slamR`,
  `shots`, `name`, `tint`, and `model` / `scale` when they reuse a model
  (the Warlord is a scaled orc). Boss hp and rest time are per difficulty
  (`DIFF.bosses`, `bossCd`). Elites show a health bar (`.ebar`); the
  current boss uses the top bar, and the camera pulls back (`camZoom`).

- **Stack:** three.js 0.170.0 by import map from jsDelivr (GLTFLoader,
  SkeletonUtils, EffectComposer + UnrealBloomPass + OutputPass). No build
  step and nothing vendored.
- **Models:** `models/*.glb`, CC0 (sources in `models/LICENSE.txt`), plain
  glTF with no meshopt, so no WebAssembly decoder. `MODELS` maps a key to
  a file and a target height; `loadAll` scales each to that height.
  Animated ones are cloned per enemy with `SkeletonUtils.clone`, each with
  its own mixer and its own cloned materials, so the white hit flash
  (`emissive`) is per enemy. Clip names drop the armature prefix
  (`CharacterArmature|Run` becomes `Run`).
- **Tuning:** `ETYPES` (enemy hp, speed, damage, XP, radius, windup,
  reach), `DIFF`, `WEAPONS`, `RELICS`, `xpNeed`, the bloom
  pass (strength .5, threshold .92) and exposure 1.15. Bloom and flashes
  were toned down once already because they washed the scene out.
- **Layout:** `#stage` sits between the nav bar and the guide link
  (`--kb-navbar-h` / `--kb-bottom-reserve`) and `resize()` reruns on
  `kb-navbar-ready`; screen-space HUD bits (health bar, damage numbers) are
  projected relative to the stage's rect.
- **Controls:** a floating joystick wherever you touch the stage, a DASH
  button (2.6 s cooldown, brief invulnerability), WASD / arrows and Space;
  P / Escape or the HUD button pauses, and a hidden tab or `pagehide` pauses.
- **Test handle:** `window.nightrunner` (`S`, `enemies`, `hero`, `SAVE`,
  `persist`, `renderShop`, `embersFor`, `hitPlayer`, `spawnEnemy`,
  `dropPotion`, `firePos`, `gainXp`, `apply`, `openLevelUp`, the tables). Nothing in
  the game uses it.

## Coral Drift notes

A first-person 3D scuba dive (`games/coral-drift/`, 1.84.0), the arcade's
second three.js game. Not a reflex game, so instead of Easy/Hard it has
**Relaxed** (the BCD trims you to neutral, air lasts longer) and
**Realistic** (you trim the BCD yourself). The goal is the logbook: hold a
creature in the middle of the view (`updateSpotting`, a 20° cone within the
species' `r`) for 1.1 s to photograph it, and swim near the three `PLACES`.
Logged ids persist in `localStorage` `coralDriftSave` (`{seen, places,
dives, deepest}`, validated by `loadSave`); also `coralDriftMode`,
`coralDriftMuted`.

- **Physics** (`PHYS`, `updateDiver`): forces in newtons on an effective
  110 kg. Lift in kg = BCD gas / P + wetsuit / P + lungs − weights, where
  P = 1 + depth/10 (Boyle's law: the BCD and wetsuit shrink as you go
  down, so buoyancy runs away in both directions). `S.bc` is BCD gas in
  surface litres; inflating takes it from the tank. Drag is linear plus
  quadratic, heavier vertically. Air use is SAC 14 L/min × (1 + 1.3 ×
  effort) × P × `airF` (the mode's speed-up, so a dive lasts minutes, not an
  hour); 12 L × 200 bar tank. Warnings: ascent faster than `PHYS.ASCENT`
  (0.4 m/s, scaled up from the real 9 m/min to suit the game's swim speed),
  low air (70 bar), reserve (30 bar); out of air ends the dive gently. A
  dive below 10 m earns a 30 s safety stop at 3-6 m. Breathing (a 4-phase
  cycle, faster with effort) drives the lung term, the sounds and the
  regulator bubbles. `coralDrift.simulate(sec)` steps the physics without
  rendering, for headless checks.
- **World:** a fixed seed, so the reef is the same every dive. `seabedExact`
  (sand + Gaussian bommies + a reef crest at z ≈ -58 + the wall past
  x ≈ 55) builds a 240 m heightfield; `seabed` samples it bilinearly at
  runtime. The arch is code (a noisy half torus); the wreck is a scan with a
  height grid (`wreckTop`) for collisions.
- **Models** (`models/`, credits in `LICENSE.txt`): Sketchfab CC-BY and CC0
  models, Smithsonian / museum scans and a Poly Haven sand texture, reduced
  with gltf-transform + meshoptimizer. Photogrammetry scans had their
  texture baked into vertex colours before simplifying (their UV atlases
  fall apart when simplified), so they carry no textures. Fish keep a small
  WebP texture and lose their rigs; the tail wiggle is in the shader
  (`FISH`), so a school is one instanced draw. `modelParts` turns, centres
  and scales a model at load (head to +z; `FISHM` holds each fish's head
  direction, length and tail-beat speed). Not used, because nothing real and
  freely licensed was found: manta (all non-commercial), moray, giant clam,
  sea star (the scan is a dried specimen; the star is drawn in code), and a
  good jellyfish (still drawn in code). Blue chromis and anthias are also
  still drawn in code (they are 13 cm specks).
- **Coral detail:** each coral type has a detailed and a light model
  (`name` / `name_lo`); `updateCoralLOD` re-sorts instances into the two
  every 2 m you move: detailed within `HI_R` (14 m), light out to `FAR_R`
  (60 m, where fog hides the rest). About 2,100 corals, ~0.7M triangles in
  view. Grass and sea stars are instanced in 40 m chunks.
- **Look:** `patch()` extends every material with optional sway, fish
  wiggle, ray wing flap, caustics (`CAUS`), a triplanar photo sand grain
  (`DETAIL`) and a little glow. The fog chunk is replaced so water absorbs
  red first, then green. Fog, sky dome, light shafts and lights darken with
  camera depth (`updateEnv`).
- **Sound** is all Web Audio: filtered-noise inhale, exhale rumble with
  rising "blub" bubbles, snapping-shrimp crackle, BCD hiss.
- **Test handle:** `window.coralDrift` (`S`, `startDive`, `endDive`,
  `simulate`, `input`, `logSpecies`, `groups`, `CORAL_MESH`, ...). Nothing in
  the game uses it.

## Forest Explorer notes

A third-person 3D adventure (`games/forest-explorer/`, 1.86.0), the third
three.js game: one hand-made level, Mossy Ford, about 2-4 minutes. Realistic
scenery (Poly Haven scans and photo textures, Sketchfab CC-BY trees and elk)
with Quaternius's stylised hero, animals, chest and coins; the mix was the
owner's pick from mock-ups (2026-11-28). Built for the best look on a good
phone, not the smallest download (about 8 MB of models and textures).

- **Level** (constants near the top of the script): the river runs along x
  (`riverZ(x)`), water at `WATER_Y`. Start on the south bank; thickets
  (`WALLS`) split that bank into a west pocket, the start and an east pocket.
  Route: `STONES` (jump between them) to the north bank, west over `LOG` to
  the west pocket's chest and back, climb the `VINES` up the ledge (`PLAT`,
  terrain raised 3 m by `plateauF`, only reachable by the vines), open the
  ledge chest, pull `LEVER` to lower `BRIDGE`, drop off the ledge's east end,
  cross the bridge to the east pocket's chest and walk through `GATE` to win.
  Chests are optional (each +5 coins); the gate ends the level. `CHECKS` are
  checkpoints, the latest one touched is where a fall into the river sends you.
- **Movement** (`MOVE`): camera-relative walking with acceleration,
  `jumpV` / `gravity` (about 3 m at full speed), coyote time and a jump
  buffer, `step` (the highest ledge you can walk up; anything higher is a
  wall, which is how the cliff works). `supportAt(x, z, y)` is the surface
  under you: terrain, stones (discs), the log and bridge (rotated boxes, the
  bridge only once lowered). `solids` are circles you can't walk through.
  Below `WATER_Y` near the river is a fall: lose a heart, back to the checkpoint.
- **Jump assist (1.86.1):** `HOPS` is the stones plus a landing point on each
  bank. When you're grounded, `hopTarget` picks the closest one 0.9-3.7 m away
  within about 55° of the stick (or your facing); JUMP then sets the speed that
  lands the arc on its centre and ignores steering until you land (`S.hop`).
  A ring (`showRing`) marks the target and a blob shadow shows where you'll
  come down. Added after the owner kept falling in on a phone.
- **Sword (1.86.1):** `sword.glb` (Quaternius, CC0) hangs from the hero's
  `WristR` bone (`SWORD.len`, `pos`, `rot`). ACT swings it whenever nothing
  is in reach to open, pull or climb (the button reads SWING): `swing()` plays
  `Sword_Slash`, and `strike()` lands `hitAt` s later on creatures within
  `reach` and the front `arc`. A hit stuns and pushes the creature; at 0 hp
  (foxes 1 on Easy, 2 on Hard via `DIFF.foxHp`, the bee 1) it plays `Death`,
  shrinks away and pays `bounty` coins. Stunned or defeated creatures can't hurt.
- **Creatures:** two foxes patrol the north bank (on Hard they chase you
  within `foxChase` while near home), a bee circles the east pocket. A touch
  costs a heart with knock-back and `HIT.invuln` s of flashing invulnerability.
  The elk and frog are scenery. `DIFF`: Easy 5 hearts and slower animals,
  Hard 3 hearts, chasing foxes and a faster bee.
- **Camera (`CAM`):** behind and well above the hero, looking `ahead` of
  them, higher and further back in portrait, so the river reads from the start
  pocket. Ferns stay 8 m from the river and grass is shorter near it.
- **Look and speed:** the sky is one equirect JPEG used as background and
  environment light. Terrain is one mesh with a `splat` attribute painting
  grass / pebbles / mud / leaves in `onBeforeCompile`; grass blades are one
  `InstancedMesh` swaying in the vertex shader; trees, ferns, sticks and rocks
  go through `instance()`, which makes one InstancedMesh per sub-mesh per
  18 m chunk so the camera and the hero-following shadow camera cull them.
  About 300 draw calls and 2M triangles a frame on High. **Quality** (`QUAL`):
  High (pixel ratio up to 1.75, 4096 shadow map, all grass), Medium (1, 2048,
  45% grass, trees cast no shadows), Low (0.8, no shadows, 20% grass). Pause
  cycles them and saves the pick; until you pick, each play steps down by
  itself between 3 and 25 s in (High under 45 fps, Medium under 30). The HUD
  shows the frame rate.
- **Fullscreen:** the embed script carries `data-fullscreen="landscape"` like
  Dojo Duel and Tennis, so there is no navbar; EASY / HARD / PLAY AGAIN call
  `kbEnterFullscreen` (fullscreen plus landscape lock where the browser allows;
  iOS Safari has neither). During play `body.playing` hides the corner back
  button (it sits where the left thumb walks) and `kbSetChromeHidden(true)`
  hides the guide link and pill; pause, results and the title show them.
- **Controls:** left half of the screen is a floating joystick, dragging on
  the right half turns the camera (it also drifts behind you while you walk),
  JUMP and ACT buttons (ACT is labelled OPEN / PULL / CLIMB when something is
  in reach). Keyboard WASD / arrows, Space, E, mouse drag or Q / R, P / Escape.
- **Storage:** `forestExplorerLevel`, `forestExplorerQuality`,
  `forestExplorerMuted`, `forestExplorerBest_easy|hard` (best time).
- **Test handle:** `window.forestExplorer` (`S`, `start`, `manual(on)` to stop
  the loop and `step(n, dt, draw)` to run it by hand, `setJoy`, `press`,
  `keys`, `info` (renderer stats), the level constants). Headless Chromium
  renders this scene in seconds per frame, so drive it with `manual(true)`
  and `step(n, 1/60, false)`. A scripted run of the whole route on Easy
  finishes in about 56 s of game time. Nothing in the game uses the handle.

## Drumfront notes

A rhythm-command march (`games/drumfront/`, rebuilt in 1.87.0; the July
version was a dark two-drum prototype). Inspired by the rhythm-army genre,
but everything is our own: names, drums, rhythms, characters and look. Keep
it that way (no Pata/Pon drums, no black one-eyed creatures, no lollipop
trees). It is the arcade's first multi-file 2D game (owner's call,
`docs/decisions.md` 2026-12-02): `index.html` + `style.css` + ES modules in
`js/`, no build step.

- **Files (`js/`):** `data.js` (every tuning table, pure), `rhythm.js` (the
  call-and-response rules, pure, tested by `scripts/drumfront.test.mjs`),
  `audio.js` (synth, drums, voices, effects, song scheduler), `songs.js`
  (region songs), `gfx.js` (canvas helpers, `V` = ctx / width / zoom),
  `rig.js` (the tribe's pose rig), `foes.js` (enemies, prey, bosses,
  telegraphs), `scenery.js` (sky, cached parallax layers, ground, weather,
  world map), `fx.js` (particles), `save.js` (progress + `app` screen state),
  `world.js` (simulation, combat, missions, Drum Trial, scene and HUD drawing),
  `ui.js` (DOM screens), `main.js` (layout, loop, input, test handle).
- **Loop:** drum a 4-beat command (`CMDS`: MARCH dum-tak-dum-tak, STRIKE
  tak-tak-dum-dum, GUARD ring-dum-ring-dum, RETREAT dum-dum-ring-ring,
  RALLY tak-ring-tak-ring; unique by their first two drums), the tribe
  chants it back for 4 beats while acting it out (`ACTIONS[cmd](k)` in
  `world.js`, k = beat 0-3), then drum again on the next beat to keep the
  combo. FRENZY at `FRENZY_AT` (6, minus the War drum perk) or three commands
  in a row with 3+ PERFECTs: x1.5 damage, extra attacks, the full song.
- **Answering attacks:** every enemy attack is telegraphed (red "!" and one
  pip per beat left). Heavy attacks during a combo only start on the tribe's
  first chant beat, so they land in the middle of your next drumming turn.
  Shields brace on GUARD's first RING (`brace`), and the tribe leaps back on
  RETREAT's second DUM (`leap`, dodge window to the end of its chant), so
  either answer is in time. `crush` attacks (purple "!!": rockslides, the
  Stormmaw's belly-flop) only halve under GUARD; RETREAT dodges them.
- **Timing:** `heard()` maps `performance.now()` (or an event's `timeStamp`)
  to the audio time reaching the ear via `getOutputTimestamp`; Tune timing
  stores the rest in the save (`offset`, ms). Windows: `WIN_PERFECT` 70 ms,
  `WIN_GOOD` 140 ms. Enemies act in `enemyBeat(b)` once per heard beat.
- **Content (`data.js`):** `MISSIONS` (9: march, hunt and boss types, with
  `ents` as `[type, worldX]`, `goal`, `wind`, `unlockClass`), `TRIAL` (the
  endless Drum Trial, waves in `world.js` `WAVES`), `ETYPES` (enemies:
  burrling, spitter, thornback, hornshell with `armor`, tower, glider (air:
  only spears, arrows and orbs reach it), slide (hidden rockslide trigger);
  prey: tuskhog, longneck; bosses: bramble, stormmaw with `BOSS_MOVES`),
  `CLASSES` (shield, brute, spear, archer, mender; gear tiers), `GEAR_COST`,
  `PERKS`, `THEMES` (palette, tree style, weather), `VETERAN` (replay
  multipliers). Classes unlock by clearing missions; the forge opens after
  the first hunt; the Drum Trial after the Bramblehorn.
- **Look:** canvas, logical height 450, width 640-1000 to fill wide phones;
  the world layer is zoomed by `V.Z` (up to 1.45). Parallax layers are
  pre-rendered per theme into 1600 px tiles (`scenery.js`), everything bobs
  on the beat (`pulse`). The rig: `poseFor` builds a pose from a base loop
  (idle, march, retreat leap, chant, brace, victory) blended with an action
  (throw, swing, shoot, cheer, cast, hurt); `springStep` lags feathers and
  horns. Calm effects (settings, or `prefers-reduced-motion`) drops shake,
  confetti and most weather.
- **Music:** all synthesised, 120 BPM for every song (the rhythm windows
  assume it). `songs.js`: key, chords, bass, percussion style (shaker,
  clave, taiko), arpeggio and lead voices, and a melody string per region.
  Layers by combo: kick + shaker + sparse bass (the metronome, always),
  then bass, claps and pad, then arpeggio and log drums, then the lead and a
  crowd shout in FRENZY. The chant is formant synthesis (`voice`); in FRENZY
  a second part sings a third above.
- **Storage** (`localStorage`): `drumfrontSave2` (amber, materials, stars,
  veteran clears, gear, perks, squad, trial best, settings, hints seen;
  validated in `save.js`, which also carries progress over from the old
  `drumfrontSave` once).
- **Held upright:** `#rotateHint` is a start screen whose Start (Resume when
  paused) calls `kbEnterFullscreen`, which now waits for fullscreen before
  locking landscape and returns whether it locked. If it didn't (iOS), it
  asks you to turn the phone and carries on to the map once you do.
- **Chrome:** `data-fullscreen="landscape"`; while playing,
  `kbSetChromeHidden(true)` and `body.playing` hide the guide link, pill and
  back button.
- **Testing:** `node --test scripts/drumfront.test.mjs` (in the package's
  test script). `window.drumfront` exposes `app`, `S`, `R`, `SAVE`,
  `begin(i, vet)`, `onDrum(drum, stamp)`, `heard`, `songTime`. A headless
  bot that calls `onDrum` with stamps on the beat plays whole missions;
  launch Chromium with `--autoplay-policy=no-user-gesture-required`.

## Jungle Runner notes

A landscape side-scrolling runner (`games/jungle-runner/`, rebuilt in 1.88.0;
the July version was a portrait one-hit runner). Same layout as Drumfront:
`index.html` + `style.css` + ES modules in `js/`, no build step. Original
characters, names, art and music.

- **Files (`js/`):** `data.js` (every tuning table, pure), `course.js` (run
  rules: seeded course generator, physics, collisions, pickups, stars; pure,
  tested by `scripts/jungle-runner.test.mjs`), `audio.js` (synth, sfx, song
  scheduler), `songs.js` (a song per biome plus the title), `gfx.js`,
  `rig.js` (the monkey's pose rig, springs, outfits), `scenery.js` (cached
  parallax layers per biome, ground with pits, weather, map), `fx.js`,
  `save.js`, `world.js` (runs a course, turns its events into sound and
  pictures, HUD), `ui.js` (DOM screens), `main.js` (layout, loop, input,
  test handle).
- **Rules (`course.js`):** a fixed 1/120 s step. `newRun(spec, opts)`,
  `press` / `release(run, 'jump' | 'slide')`, `step(run, dt)`; read
  `run.events` for what happened. Jump: tap hops (~90 px, `cutV`), hold rises
  to ~156 px, one double jump, coyote time and a jump buffer. Slide ducks
  under `low` hazards (branch, dart-bird). Vines catch you when you jump into
  them and release on a tap or at `VINE.release`. Three hearts (four with the
  upgrade), `invuln` after a hit; a fall into a pit costs a heart and
  respawns you. Magnet, glider leaf and dash are power-ups.
- **Fairness:** `makeCourse` spaces hazards by `speed * (PHYS.air + react)`,
  so each can be answered after the last; speed has a hard cap
  (`ENDLESS.speedMax`). The tests check the spacing, every gap's
  clearability and vine landings, and bots: a careful bot clears all ten
  trails (most at three stars), a 0.75 bot finishes trails 1-4, a 0.55 bot
  loses late trails.
- **Content (`data.js`):** `HAZ` (log, thorns, stump, gap, branch, bird,
  boulder, vine), `HINTS` (shown once per hazard type, with slow-mo),
  `BIOMES` (palette, trees, weather, song), `TRAILS` (10: length, speed
  range, `react`, hazard `mix`, power-ups, seed), `FRUIT_GOAL` and stars
  (finish, 75% of starfruit, no hits), `WILD` replays, `ENDLESS` /
  `DAILY` (date-seeded course, streak bonus), `POWERS`, `UPGRADES`,
  `OUTFITS`.
- **Music:** each biome's song speeds up with the run (`setTempo`) and adds
  layers with flow (0-3, built by running without a hit).
- **Input:** touch: the left 40% of the screen slides, the rest jumps
  (hold for height); keyboard Space / Up / W / X jump, Down / S / Z slide,
  P / Escape pause, M mute.
- **Chrome:** `data-fullscreen="landscape"` and `data-guide="off"`, with
  Drumfront's upright `#rotateHint` start screen; while playing,
  `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `jungleRunnerSave` (starfruit, stars per
  trail, wild clears, endless best, daily streak, outfits, upgrades,
  settings, hints seen; validated in `save.js`, which carries over the old
  `jungleRunnerBest_*` and `jungleRunnerMuted` keys once).
- **Testing:** `node --test scripts/jungle-runner.test.mjs` (in the
  package's test script). `window.jungleRunner` exposes `app`, `S`, `SAVE`,
  `begin(mode, i, wild)`, `press`, `release`, `openMap`, `openBrief`.

## Fin Dash notes

A one-tap swimmer (`games/fin-dash/`, rebuilt in 1.89.0; the July version
was a portrait flap game with Easy/Hard). Same layout as Jungle Runner:
`index.html` + `style.css` + ES modules in `js/`, no build step. Original
fish, names, art and music.

- **Files (`js/`):** `data.js` (every tuning table, pure), `reef.js` (run
  rules: seeded course generator, swim physics, hazards, pearls, stars;
  pure, tested by `scripts/fin-dash.test.mjs`), `audio.js` (synth, sfx,
  song scheduler, an under-water lowpass on the music), `songs.js` (a song
  per zone plus the title), `gfx.js`, `rig.js` (the fish's spring rig,
  patterns and faces), `scenery.js` (cached parallax layers per zone,
  surface, seabed, weather, map), `foes.js` (gates, urchins, jellies,
  puffers, eels, currents, pickups, finish line), `fx.js`, `save.js`,
  `world.js` (runs a course, turns its events into sound and pictures, HUD),
  `ui.js` (DOM screens), `main.js` (layout, loop, input, test handle).
- **Rules (`reef.js`):** a fixed 1/120 s step. `newRun(spec, opts)`,
  `press(run)` (a tap sets `vy` to `PHYS.swimV`), `step(run, dt)`; read
  `run.events`. Gravity with linear drag gives a terminal sink speed; the
  surface and seabed are soft walls (the seabed bounces, no damage). Three
  hearts (four with the upgrade), `invuln` after a hit, a knock away from
  the hazard. Magnet shell, Bubble (absorbs one hit) and Surge (faster,
  smashes hazards) are power-ups.
- **Fairness:** every pattern is built around a safe lane (`c.lanes`), and
  each lane's height is picked within reach of the last: up to
  `PHYS.climb` px/s higher, or `sinkIn(t)` lower (the sink from rest, times
  `sinkSafe`). Patterns are spaced by `speed * react`, speed has a hard cap
  (`ENDLESS.speedMax`), and hazards that move (jelly bob, puffer swell, eel
  lunge) are checked at their worst case. The tests check the lane is
  always open, its moves are reachable, and bots: a careful bot clears all
  ten dives plus Riptide with at most one hit, a 0.75 bot finishes dives
  1-4, a 0.5 bot loses most of dives 7-10.
- **Content (`data.js`):** `HAZ` (gate, urchin, jelly, puffer, eel,
  current), `HINTS` (once per hazard type, with slow-mo), `ZONES` (palette,
  gate style, weather, song; the trench is dark), `DIVES` (10: length,
  speed range, `gap` range, `react`, `squeeze` (how often a second hazard
  narrows the lane from the other side), hazard `mix`, power-ups, seed),
  `PEARL_GOAL` and stars (finish, 75% of pearls, no hits), `RIPTIDE`
  replays, `ENDLESS` (open water through every zone) / `DAILY`
  (date-seeded, streak bonus), `POWERS`, `UPGRADES`, `FISH` (7).
- **Music:** each zone's song plays through a lowpass and reverb, speeds up
  with the run (`setTempo`) and adds layers with flow (0-3, built by
  clearing hazards without a hit; near misses count extra).
- **Input:** tap anywhere (pointerdown on the stage), Space / Up / W / X /
  Enter swim, P / Escape pause, M mute.
- **Chrome:** `data-fullscreen="landscape"` and `data-guide="off"`, with
  the upright `#rotateHint` start screen; while playing,
  `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `finDashSave` (pearls, stars per dive,
  Riptide clears, endless best, daily streak, fish, upgrades, settings,
  hints seen; validated in `save.js`, which carries over the old
  `finDashBest_easy|hard` and `finDashMuted` session keys once).
- **Testing:** `node --test scripts/fin-dash.test.mjs` (in the package's
  test script). `window.finDash` exposes `app`, `S`, `SAVE`, `R`, `A`,
  `DIVES`, `ZONES`, `begin(mode, i, riptide)`, `openBrief`, `openMap`,
  `openShop`, `tap`. Nothing in the game uses it.

## Star Salvo notes

A vertical shooter held upright (`games/star-salvo/`, rebuilt in 1.90.0; the
July version was a small Easy/Hard wave shooter). Same file layout as Fin
Dash, but deliberately not the same shape of game (`docs/arcade-refresh.md`,
2a): **portrait, not landscape** (a vertical shooter needs height and one
thumb), and **one continuous run, not a level map** (an arcade score chase
suits it; Jungle Runner and Fin Dash already have maps, stars and dailies).
Its own hooks are grazing, the salvo, chains and medals with perks.
Original ship, creatures, bosses, names, art and music; nothing from the
fixed-shooter classics (no insect aliens, no capture beam, no dual fighter).

- **Files (`js/`):** `data.js` (every tuning table, pure), `sim.js` (the
  whole game's rules: phases, waves, enemies, bosses, shots, grazing, salvo,
  chain, pods; pure, tested by `scripts/star-salvo.test.mjs`), `audio.js`
  (synth, sfx, song scheduler), `songs.js` (a song per sector, a boss song
  and the title), `gfx.js`, `art.js` (the Kestrel's rig and pilot, the
  creatures, bosses, bullet sprites, beams, pods), `scenery.js` (cached
  nebula and planet tiles per sector, star streaks, warp), `fx.js`,
  `save.js`, `world.js` (runs the rules, turns events into sound, pictures,
  banners and medals, draws the HUD), `ui.js` (DOM screens), `main.js`
  (layout, loop, input, test handle).
- **Rules (`sim.js`):** fixed 1/120 s step. `newRun({H, seed, diff, perk,
  sector})`, set `run.input` (`tx`/`ty` a target point, or `dx`/`dy` with
  `focus`, and `salvo`), `step(run)` or `advance(run, s)`; read
  `run.events`. Phases: `intro` > `wave` x3 > `between` > `warning` >
  `boss` > `clear` > next sector; after the fourth sector the run loops as
  Deep Sky with `heat` (faster, denser fire, capped by `DEEP.maxHeat` and
  `ATTACK.maxShotV`). Lives end in `dying` then `over`.
- **The ship:** only the core dot in the cockpit (`SHIP.coreR`) can be hit;
  a shot passing within `grazeR` is a graze (+score, fills the salvo meter,
  `SALVO.need`). A full meter fires the salvo (⚡ button, a second finger,
  Space/X/Enter): every enemy shot becomes stardust (score), beams cancel,
  everything on screen takes `SALVO.damage`, and you get brief invulnerability.
  A hit costs a ship and a weapon level, resets the chain and clears shots
  near you. Kills within `CHAIN.window` build the chain (x1-x8); hits on a
  boss keep it alive.
- **Fairness:** every attack winds up: drops, dive fans and rings glow first
  (`ATTACK.charge`), beams mark their column for `ATTACK.beam.charge` s,
  Hullmaw's lunge marks a lane wider than its jaw until it is back up.
  `ATTACK.maxShotV` and `maxShots` cap fire whatever the heat. The tests
  check the caps and the beam marking, plus bots: a good pilot clears all
  four sectors on Cadet and Ace (also on the shortest screen), a sloppy one
  ends in sector 1-2, a mid one clears Cinder Reach. The bot
  (`scripts/star-salvo-bot.mjs`) also runs in the page for screenshots.
- **Content (`data.js`):** `ETYPES` (Bloop, Swoop, Shellnut, Spindle,
  Splitter, Lancer, gold Carrier with a pod), `SECTORS` (Cinder Reach,
  Glasswater, Violet Shoals, Corona Gate: waves as rows of `type:count`,
  `act` seconds between attacks, `max` at once, `carrier` count, `pods`),
  `BOSSES` (Hullmaw, the Orrery with shielding moons, the Lantern Twins,
  Corona: phases of moves `fan`/`ring`/`spiral`/`beam`/`rain`/`summon`/
  `lunge`/`rest`), `WEAPONS` (Pulse, Fan, Lance, three levels), `PODS`,
  `DIFF` (Cadet, Ace), `EXTEND` (score extends), `MEDALS` and `PERKS`
  (each medal unlocks one perk; one perk per run), `WARP` (starting at a
  reached sector gives a stronger gun; best scores only count from sector 1).
- **Layout:** logical width 360, height 560-760 following the screen
  (fixed for the length of a run), scaled to fit under the nav bar. The page
  hides the nav bar's dark fade (`.kb-navbar::after`) so the HUD strip
  reads. A phone held sideways gets a "turn it upright" card and pauses.
  During play `kbSetChromeHidden(true)` hides the app pill.
- **Input:** relative drag anywhere (the ship moves by your finger's offset
  x1.2, so your thumb never covers it); keyboard arrows / WASD, Shift to
  fly slowly, Space / X / Enter salvo, P / Escape pause, M mute.
- **Music:** each sector's song adds layers with the chain (x2 snare, bass
  and pad; x4 arpeggio; x6 lead); the boss song always plays at x4 or more.
  Levels were balanced by measuring peaks: music about 0.3-0.4, actions
  0.45-0.65, the guns a quiet tick.
- **Storage:** `localStorage` `starSalvoSave` (best score and furthest
  sector per pilot, furthest sector reached, medals, chosen pilot / start /
  perk, settings, hints seen; validated in `save.js`, which carries over the
  old `starSalvoBest` and `starSalvoMuted` session keys once).
- **Testing:** `node --test scripts/star-salvo.test.mjs` (in the package's
  test script). `window.starSalvo` exposes `app`, `S` (`S.run` is the
  rules' run), `SAVE`, `R`, `A`, `begin`, `openLaunch`, `openHangar`,
  `openTitle`, `pauseGame`, `resumeGame`, `salvo`. Nothing in the game uses it.

## Castle Hold notes

A siege defence (`games/castle-hold/`, rebuilt in 1.91.0; the July version
was a single wave defence with fixed slots). Same file layout as Star Salvo.
Original names, characters, art and music; no tower-defence path maze and
no borrowed heroes. Shaped differently from the other refreshes
(`docs/arcade-refresh.md`, 2a): **landscape** because the play is a wide
field (the castle on the left, the host marching in from the right), and
**no level map**: one siege of seven nights is the run, the siege is saved
at each dawn, and the reason to come back is the Keep (renown from every
siege, won or lost, buys permanent buildings) and five seasons that open in
turn. Its own mechanic is commanding by hand mid-fight: shove ladders, aim
volleys, pour oil, and place or sell defenders on any post at any time.

- **Files (`js/`):** `data.js` (every tuning table, pure), `siege.js` (the
  rules: siege and night state, defenders, foes, ladders, volleys, oil,
  dawn; pure, tested by `scripts/castle-hold.test.mjs`), `audio.js` (synth,
  sfx, song scheduler with layers), `songs.js` (a song per season, Ironjaw's
  boss song, the day and the title), `gfx.js`, `art.js` (the trooper pose
  rig, defenders, foes and engines, the castle with a cached stone layer,
  picker portraits), `scenery.js` (cached sky and hills per season, the
  world transform `view`, weather), `fx.js`, `save.js`, `world.js` (runs a
  night, turns events into sound and pictures, hit tests, HUD), `ui.js`
  (DOM screens and the defender picker), `main.js` (layout, loop, input,
  test handle).
- **Rules (`siege.js`):** fixed 1/60 s step. `newSiege({season, keep,
  seed})`, then each night `beginNight(s)` returns a run; `step(run)`, read
  `run.events`; `run.done` is `dawn` or `fall`. Player calls: `place`,
  `upgrade`, `sell` (posts in `POSTS`, which defenders fit in
  `POST_KINDS`), `shove(run, i)`, `volley(run, x)`, `pour(run)`; in the
  day `buyTree`, `repair`. Gold, the wall, defenders and the tree carry
  from night to night; `saveable` / `reviveSiege` round-trip the siege.
- **Fairness:** every heavy blow warns first and the tests hold the
  minimums: ladder rise (`FOES.ladder.ladder.rise`, a ring that fills,
  then TAP!), the outrider's lance, the ram's wind-up, the bombard's fuse,
  the tower's bridge, Ironjaw's horn and smash. Hints (`HINTS`) slow the
  night the first time each foe or trick appears.
- **Content (`data.js`):** `UNITS` (archer, gunner, cannon, spear, rider),
  `LEVEL` (3 levels), `FOES` (raider, outrider, shield, ladder crew and
  climbers, ram, siege tower, bombard, Ironjaw), `MATCH` (spears brace
  against riders, riders hunt bombards), `NIGHTS` (7, as timed groups;
  `extra` groups join from a given season), `TREE` / `BRANCHES` (walls,
  archery, garrison, three tiers each), `KEEP`, `RENOWN`, `SEASONS`
  (multipliers, palette, weather, song).
- **Balance (bots in `scripts/castle-hold-bot.mjs`):** good and mid win
  Spring, sloppy falls around night 4; with a full keep the good bot wins
  Summer to Winter and most Blood Moons. Night 5 (bombards) is the usual
  wall-breaker.
- **Chrome:** `data-fullscreen="landscape"` and `data-guide="off"`, the
  upright `#rotateHint` start screen; `kbSetChromeHidden(true)` and
  `body.playing` in the day panel and during a night (the panel's menu
  button leads back to the title).
- **Input:** tap a ladder to shove it, a post to open the picker, VOLLEY
  then the field to aim, OIL (after Walls tier 2). Keys: V volley, O oil,
  1-3 shove a ladder, P / Escape pause, M mute.
- **Storage:** `localStorage` `castleHoldSave` (renown, keep, seasons open,
  best night and wins per season, the siege in progress, settings, hints
  seen; validated in `save.js`, which turns the old `castleHoldBest`
  session score into a little starting renown once).
- **Testing:** `node --test scripts/castle-hold.test.mjs` (in the
  package's test script). `window.castleHold` exposes `app`, `S`, `SAVE`,
  `G`, `startSiege`, `openDay`, `beginNight`, `openPick`, `setAim`,
  `doVolley`, `doOil` and more. Nothing in the game uses it.

## Trebuchet notes

A turn-based siege (`games/trebuchet/`, rebuilt in 1.92.0; the July version
was a path tower defence much like Castle Hold). Same file layout as Star
Salvo. Original names, characters, art and music. Shaped apart from Castle
Hold (`docs/arcade-refresh.md`, 2a): **turn-based, not real-time**, so
**held upright** (a 7x10 grid and an order panel suit a phone in one hand),
and **a chronicle of ten short sieges** (6-10 turns each, their own map and
twist) with seals and oaths as the reason to come back, plus an endless
Last Stand. Its own mechanic: every foe shows its plan before you act, and
your trebuchet's stone lands after they move, so you aim at where they will
be.

- **Files (`js/`):** `data.js` (every table: tiles, squads, foes, ammo,
  works, oaths, regions, sieges and their maps and waves, the Last Stand,
  hints; pure), `rules.js` (the whole game's rules; pure, tested by
  `scripts/trebuchet.test.mjs`), `audio.js`, `songs.js` (a song per region
  and the title), `gfx.js`, `art.js` (ground and standing tiles, the
  trebuchet, squads and foes), `fx.js`, `save.js`, `world.js` (plays the
  rules' events as animation, draws the board, plans and forecast, turns
  taps into orders), `ui.js` (DOM screens and the order panel), `main.js`
  (layout, loop, input, test handle).
- **Rules (`rules.js`):** `newSiege(id, {works, seed})`; on your turn
  `move(s, id, to)` / `undo`, `act(s, id, at)` (from `targets(s, u)`:
  archers shoot, pikes shove, masons mend, raise rubble into wall or
  stake), `aim(s, at, ammo)` / `clearAim`; then `endTurn(s)`, and read
  `s.events`. Each squad moves once and acts once. The host's turn runs in
  a fixed order: foes move, your stone lands (stunned foes lose their
  strike, a hit on Old Thunder unloads it), foes strike, fire burns, then
  arrivals and new plans. `preview(s)` runs that on a copy, which is what
  the red badges and the panel's warning show; the tests check it matches
  `endTurn` exactly. A shoved foe is staggered for a turn (shoved into
  water it drowns, into something solid both take 1; belfries and Thunder
  brace). Foes walk flow fields to their goal (keep, wall, gate) and treat
  squads and other foes as costs, so they route round you. Win at
  `turn > hold` or by routing every foe; lose when the keep falls.
- **Content (`data.js`):** `SQUADS` (archers, pikes, masons), `FOES`
  (raider, outrider, bowman, pavise (arrowproof), ladder crew, ram,
  mangonel, belfry, Old Thunder; `dmg` hits squads, `wreck` hits walls),
  `AMMO` (stone, scatter, fire), `WORKS` (unlocked by total seals),
  `OATHS`, `REGIONS` (palette, weather, song), `SIEGES` (map strings,
  squads, `waves` by turn as `[foe, column]`, two oaths), `LAST_STAND`
  (a budget per turn). Seals: one for holding, one per oath kept.
- **Balance (bots in `scripts/trebuchet-bot.mjs`):** a one-turn look-ahead
  through `preview()`, with a share of random choices (`good` 0, `mid`
  0.33, `sloppy` 0.75, `random` 1, and `idle`). The good bot holds every
  siege, doing nothing loses every one, and a random commander loses most
  late sieges. Mid and sloppy usually hold, but sloppy earns fewer seals
  (1-2 a siege against mid's 2-3). `node --no-warnings
  scripts/trebuchet-bot.mjs mid,sloppy` prints a table (`SEEDS=6` for more
  seeds, `NOWORKS=1` without works).
- **Layout:** logical width 360, height 580-780 following the screen; the
  tile size shrinks to fit (34-48 px) and `#panel` fills what is left under
  the board (`--panel-top`). A phone held sideways gets the turn-it-upright
  card and pauses. During play `kbSetChromeHidden(true)` and
  `body.playing`.
- **Input:** tap a squad, then a blue tile to move or a ringed tile to act;
  tap the trebuchet, then a tile 3+ away to aim. Undo move, End turn and
  the ammo chips sit in the panel. Keys: arrows move a cursor, Space /
  Enter tap it, E ends the turn, U undoes, Escape deselects or pauses,
  M mutes.
- **Music:** each region's song adds layers with danger (what ending the
  turn would cost you, and foes inside the walls); war drums play during
  the host's turn.
- **Storage:** `localStorage` `trebuchetSave` (seals per siege, Last Stand
  best, settings, hints seen; validated in `save.js`, which carries over the
  old `trebuchetMuted` session key once).
- **Testing:** `node --test scripts/trebuchet.test.mjs` (in the package's
  test script). `window.trebuchet` exposes `app`, `S`, `SAVE`, `R`, `A`,
  `W`, `begin(id)`, `openChronicle`, `openBrief`, `openWorks` and more;
  the bot module also loads in the page for screenshots. Nothing in the game
  uses it.

## Koala Climb notes

A one-tree climber (`games/koala-climb/`, rebuilt in 1.96.0; the July version
was a two-lane tap game with a per-tab best). Same file layout as Star Salvo.
Original koala, critters, names, art and music. Shaped apart from the other
refreshes (`docs/arcade-refresh.md`, 2a): **held upright** because a tree is
tall and one thumb is enough; **one continuous climb, no levels**: a single
old gum tree in five bands (Fern Gully, Gum Canopy, Mist Crown, Storm
Boughs, then the endless Star Crown), each adding a hazard. The reasons to
come back are a **wardrobe** (furs, hats, three upgrades bought with banked
gum leaves), a **Field Guide** of ten friends of the tree (two per band; one
may sit on a side somewhere in its band, more often the ones you haven't
met) and your best height, marked on the trunk with a ribbon. Its own
mechanics: tap a half to swap sides of the trunk, tap your own side (or swipe
up) to leap, which costs a spring; leaves fill springs and build a munch
streak.

- **Files (`js/`):** `data.js` (every tuning table, pure), `climb.js` (the
  rules: speed, swapping, leaping, hazards, leaves and streak, the seeded
  pattern generator; pure, tested by `scripts/koala-climb.test.mjs`),
  `audio.js` (synth, sfx, song scheduler with layers), `songs.js` (a song
  per band and the title), `gfx.js`, `art.js` (the koala rig with springy
  ears, blinking, munch, leap, slip and cheer; hats; branches, possum
  hollows, gumnuts, magpies, leaves, blossoms, the ten critters),
  `scenery.js` (band palettes blended over 25 m, cached parallax tiles of
  distant gums, cached bark per band, milestone signs, the best ribbon,
  weather), `fx.js`, `save.js`, `world.js` (runs a climb, turns events into
  sound and pictures, hints, HUD), `ui.js` (DOM screens), `main.js`
  (layout, loop, input, test handle).
- **Rules (`climb.js`):** fixed 1/120 s step. `newRun({diff, seed, H,
  upgrades, met})`, then `tap(run, side)` (swap, or leap on your own side),
  `switchTo`, `leap`, `step(run)`; read `run.events`. Heights are world px
  (`PX_PER_M` = 30 to the metre); an object at `at` meets the koala when
  `run.h` reaches it. You count as on the new side once half the swap
  (`SWITCH.t`) has passed (`effSide`). Three paws (four with the upgrade);
  a slip gives `SLIP.invuln` of grace and slows the climb a moment.
- **Hazards:** branch (side), hollow (side; the possum is out for part of a
  `POSSUM.cyc` cycle, eyes glow first, "z z" while it naps), gumnut (shakes
  `NUT.shake` s, then falls; a leap does not dodge it), magpie (calls
  `MAGPIE.warn` s ahead and locks onto the side you are on then; swap or
  leap), gust (warns, then shoves you to the far side unless you are
  mid-leap; a branch waits there one swap later). Leaves, blossoms (a whole
  spring) and critters sit on a side.
- **Fairness:** every pattern keeps one side open at every height, and
  hazards on opposite sides are at least `reactAt()` apart (a swap's worth
  of climb at that height's speed); speed has a hard cap (`DIFF.vMax`). Nut
  and magpie patterns keep their stretch clear. The tests generate 1200 m
  of tree per seed and check all of it, plus bots
  (`scripts/koala-climb-bot.mjs`, which also loads in the page): a careful
  bot climbs past the Star Crown on Easy and Hard, a sloppy one falls in
  the middle bands (about 300-1000 m), an idle one at the first branch.
- **Music:** each band's song adds layers with the munch streak (shaker,
  bass and pad from the canopy on; marimba at x2; flute lead at x3) and
  changes on the next bar when you climb into a new band. Levels measured
  offline: music peaks about 0.25-0.4, actions 0.4-0.7.
- **Input:** tap the left or right half (pointerdown), swipe up to leap;
  keys Left / A, Right / D, Up / W / Space leap, P / Escape pause, M mute.
- **Layout:** logical width 360, height 560-760 following the screen
  (fixed during a climb); the koala sits `KOALA_FROM_BOTTOM` above the
  bottom, so everything above it is warning time. A phone held sideways
  gets the turn-it-upright card and pauses. During play
  `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `koalaClimbSave` (best per difficulty,
  leaves, wardrobe, upgrades, critters met, settings, hints seen; validated
  in `save.js`, which carries over the old `koalaClimbBest2_easy|hard` and
  `koalaClimbMuted` session keys once).
- **Testing:** `node --test scripts/koala-climb.test.mjs` (in the package's
  test script). `window.koalaClimb` exposes `app`, `S` (`S.run` is the
  rules' run), `SAVE`, `R`, `A`, `begin`, `openTitle`, `openWardrobe`,
  `openGuide`, `pauseGame`, `resumeGame`. Nothing in the game uses it.

## Regatta notes

A sailing race (`games/regatta/`, rebuilt in 1.97.0; the July version was a
drift-through-the-buoys game the owner disliked, rebuilt out of queue at
their request). Same file layout as Fin Dash. Original skippers, venues,
art and music. Shaped apart from the other refreshes
(`docs/arcade-refresh.md`, 2a): **landscape** because a course needs width
to lay out tacks and see the fleet; **no level map**: three seasons scored
on points, a daily race and sail designs are the reasons to come back. Its
own mechanic is the wind: speed depends on your angle to it, so you
zig-zag upwind, pick the tack that a shift or a gust favours, and keep out
of other boats' wind shadows. The owner asked that boats look like boats
and the sea life like real animals.

- **Files (`js/`):** `data.js` (every tuning table, pure), `race.js` (the
  rules: wind, gusts, shadows, the polar, tacking, marks, collisions, the
  rivals' AI, places and results; pure, tested by
  `scripts/regatta.test.mjs`), `audio.js` (synth, sfx, wind and water
  ambience, song scheduler with layers), `songs.js` (a song per venue and
  the title), `gfx.js`, `art.js` (boats drawn top-down with height: hull,
  deck, cockpit, the skipper hiking out, mast heeling to leeward, main and
  jib filling or flapping by `trimOf`, the burgee; marks, the committee
  boat, sail previews), `creatures.js` (humpback whales that surface, blow
  and dive with a raised fluke; dolphin pods that bow-ride you and leap;
  sharks as a body under the surface plus a dorsal fin; fish shoals that
  scatter from boats; turtles that dive when a boat comes near; gulls
  flying or perched, taking off as you pass), `scenery.js` (land outlines,
  shallows, surf, trees, houses, the lighthouse; the sea with depth,
  waves drifting downwind, gust cat's paws and glassy lulls; laylines,
  finish line), `fx.js`, `save.js`, `world.js` (runs a race, turns events
  into sound, pictures, hints and banners; camera, HUD, minimap, steer
  pad), `ui.js` (DOM screens), `main.js` (layout, loop, input, test
  handle).
- **Rules (`race.js`):** fixed 1/60 s step. `newRace(spec)` (spec from
  `seasonSpec(si, ri, seed)` or `dailySpec(date)`), `setHelm(race, v)`
  (-1..1), `tack(race)`, `step(race)`; read `race.events`. Speed is wind
  speed x `polar(twa)` x the boat's `eff`, with acceleration and drag for
  turning: inside `NOGO` (30 degrees) you stall ("in irons"), best upwind is
  `UPWIND` (about 45, computed from `POLAR`). `tack` turns through the wind
  to the same angle on the other side (a gybe downwind), losing a little
  speed (`MAN`). The wind shifts slowly side to side (`WINDS` `shift`,
  `per`), gust and lull patches drift downwind (`gustAt`), and a boat
  behind another in its downwind cone loses up to `SHADOW.cut` of its wind
  (`shadeOn`). Round each mark (`ROUND_R`) in order, then cross the line;
  bumping boats, marks and land slows you (with a cooldown, after the Air
  Hockey lesson). The race ends `END.afterYou` s after you finish (rivals
  still sailing are placed by progress), or `END.afterAll` s after the
  others if you're last.
- **Rivals (`SKIPPERS`):** Marlo (red: follows shifts, sails the layline),
  Gusty Grace (purple: hunts gusts), Old Tom (green: slow to react, sails
  wide). Their AI (`aiThink`, `aiHelm`) beats on the best angle and tacks
  at the layline, at a corridor's edge, on a shift or towards a gust;
  steers round islands by waypoints (`aiTarget`, `avoidCircles`, which also
  joins a rock to an island when the gap between is too narrow to beat
  through) and looks ahead for land, marks and the course edge
  (`blockedAhead`). Never a speed cheat: each season's `skill` (`eff`,
  `err` aim wobble, `react` delay, `tackLoss`) is the Air Hockey shape.
  `autopilot(race, skill)` lets the same AI sail your boat (bots, menu
  race, screenshots).
- **Content (`data.js`):** `VENUES` (Harbour Loop, Gull Point, Turtle Bay,
  Lighthouse Cup, Whale Sound, Storm Reach: marks, start line, land, rocks,
  water colours, which animals live there, `newThing` for the brief),
  `WINDS` (light, breeze, gusty, shifty, fresh, storm), `SEASONS` (Summer
  Series 4 races, Autumn Gales 5, Winter Storm Cup 5; `POINTS` 10/7/5/3; a
  podium, `PODIUM`, opens the next), `DAILY_SKILL`, `SAILS` (7 designs and
  how each is won), `HINTS` (shown once each).
- **Balance (`scripts/regatta-bot.mjs`):** sails whole seasons with your
  boat on autopilot at a skill (`node --no-warnings
  scripts/regatta-bot.mjs 1,0.75,0.5 10`). A sharp bot (1) wins nearly
  every season (Winter about 8 in 10), a decent one (0.75) wins Summer and
  usually podiums later, a sloppy one (0.5) gets through Summer but wins
  little after and never wins Winter. The tests also check that no boat
  stalls (no headway for 25 s) or keeps running aground at any venue in
  any wind.
- **Input:** drag on the left of the screen (a tiller slide, `PAD` px for
  full helm), tap the right side or the TACK button to tack; keys Left / A,
  Right / D steer, Space / Up / W / Enter tack, P / Escape pause, M mute.
- **Music:** each venue's song adds layers as you move up the fleet; wind
  and water ambience follow the wind speed and your boat speed.
- **Chrome:** `data-fullscreen="landscape"` and `data-guide="off"`, the
  upright `#rotateHint` start screen; while racing,
  `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `regattaSave` (season in progress with
  everyone's points, best place per season, races and wins, sails, daily
  best and streak, settings, hints seen; validated in `save.js`, which
  carries over the old `regattaMuted` session key once).
- **Testing:** `node --test scripts/regatta.test.mjs` (in the package's
  test script). `window.regatta` exposes `app`, `S` (`S.race` is the rules'
  race), `SAVE`, `R`, `A`, `SEASONS`, `VENUES`, `SKIPPERS`, `begin`,
  `openBoard`, `openBrief`, `openSails`, `openTitle`, `pauseGame`,
  `resumeGame`, `seasonSpec`, `dailySpec`, `tack`, `helm`. Nothing in the
  game uses it.

## Plot Defender notes

A garden tower defence (`games/plot-defender/`, rebuilt in 1.98.0; the July
version was a free-placement defence with lives, Easy/Hard and four maps
open from the start). Same file layout as Koala Climb. Original pests,
helpers, names, art and music; the helpers are garden creatures and
contraptions, never plants that shoot, and there are no lanes. Shaped apart
from the other refreshes (`docs/arcade-refresh.md`, 2a): **held upright**
(a tall plot with the path snaking down, one hand), and **the veg is the
health bar**: pests walk to a bed they like, munch, and carry a vegetable
back out the way they came; knock a thief out before it leaves and the veg
drops back. Eight plots across three seasons are judged like the village
show (a ribbon by the share of harvest kept), a first prize puts that plot's
veg on the **Show Bench**, and **Open Day** is endless. No Easy/Hard: the
plots ramp.

- **Files (`js/`):** `data.js` (every table: crops, pests, helpers, plots
  with their maps and waves, Open Day, ribbons, hints; pure), `rules.js`
  (the whole game's rules; pure, tested by `scripts/plot-defender.test.mjs`),
  `audio.js` (synth, sfx, song scheduler with layers), `songs.js` (a folk
  song per season, rain, Open Day and the title), `gfx.js`, `art.js` (crops,
  the six pests with their walk, eat, flee and hurt poses, the five helpers,
  portraits, the rosette), `scenery.js` (each plot painted once into an
  offscreen canvas: grass, path, fence, gates, beds, soil spots, trees, water
  butts, flowers; weather), `fx.js`, `save.js`, `world.js` (runs a plot,
  turns events into sound, pictures and hints; draws the field and HUD),
  `menu.js` (a plot playing itself behind the menus), `ui.js` (DOM screens
  and the dock), `main.js` (layout, loop, input, test handle).
- **Maps:** each plot is a 9 x 13 grid of 40 px cells in `data.js` (`E` gate,
  `#` path, `X` barrow, `o` soil spot, a crop letter for a bed, `t w f`
  decor). `parseMap` finds each gate's route to the barrow by BFS and each
  bed's stop on it (the path cell beside it). The tests check every map.
- **Rules (`rules.js`):** fixed 1/60 s step. `newGame({plot, seed,
  unlocked})`, then `place(G, spot, kind)`, `upgrade`, `sell`, `callWave`,
  `step(G)`; read `G.events`. A pest picks a liked bed with veg (weighted
  by how full), walks (`walk`), eats (`eat`, a ring fills over
  `PESTS.x.eat`), takes `bites` veg and flees back to its gate (`flee`,
  slower while carrying, `CARRY_SLOW`). If no liked bed is left it goes for
  the barrow at the path's end. Pigeons fly straight in from an edge
  (`fly`, `flyoff`) and only `air` helpers reach them in the air; moles dig
  under the path (`dig`, untargetable, molehills show where) and dive with
  the veg, so they must be hit while eating. Helpers target thieves first,
  then eaters, then the furthest along. The plot is `done` when every wave
  is seen off and `stripped` if nothing is left; `result(G)` gives the
  share kept and the ribbon (`RIBBONS`: 35 / 60 / 85%).
- **Helpers (`HELPERS`):** sprinkler (pulse, slows; slugs shrug it off),
  hedgehog (roams out from its log to nibble, x2.6 on slugs), scarecrow
  (flaps at birds, pushing incoming pigeons back), tomcat (pounces, long
  reach), bee skep (stings several, air or ground). Three levels each;
  digging one up returns 60%. Plots unlock them in turn (`unlock`).
- **Balance (`scripts/plot-defender-bot.mjs`):** `good` reads each coming
  wave and plants the right helper where it covers the beds those pests
  like, then upgrades; `mid` picks right but places at random; `sloppy`
  plants random helpers in random spots; `idle` plants nothing. `node
  --no-warnings scripts/plot-defender-bot.mjs good,mid,sloppy,idle 4`
  prints the share kept and ribbon per plot. Good wins first prize on the
  early plots and second on most later ones; idle is stripped everywhere.
- **Music:** each season's song adds layers: kick, shaker and full bass in a
  wave, a pluck arpeggio when the plot is busy, and the whistle tune while
  you have lost nothing this wave. Levels measured offline: music peaks
  about 0.3, actions 0.35-0.9.
- **Layout:** logical width 360, height 600-780 following the screen. The
  field (360 x 520) sits between the HUD strip (46) and the dock (92, DOM:
  wave button, helper picker, helper panel) and zooms down only on short
  screens. A phone held sideways gets the turn-it-upright card and pauses.
  During play `kbSetChromeHidden(true)` and `body.playing`.
- **Input:** tap a soil spot (or a helper) to open the picker or the
  helper's panel in the dock; Start / Go calls the next wave (early gives
  compost); ▶▶ doubles the speed. Keys: Space / Enter next wave, F speed,
  Escape closes the panel or pauses, P pause, M mute.
- **Storage:** `localStorage` `plotDefenderSave` (ribbons per plot, Open Day
  best, totals, settings, hints and pests seen; validated in `save.js`,
  which carries over the old `plotDefenderMuted` session key once).
- **Testing:** `node --test scripts/plot-defender.test.mjs` (in the
  package's test script). `window.plotDefender` exposes `app`, `S` (`S.G` is
  the rules' game), `SAVE`, `R`, `A`, `begin(id)`, `openTitle`, `openPlots`,
  `openBrief`, `openBench`, `selectSpot`, `pauseGame`, `resumeGame`; the bot
  module also loads in the page for screenshots. Nothing in the game uses it.

## Shard Rush notes

A match-3 (`games/shard-rush/`, rebuilt in 1.99.0; the July version was one
endless board with a per-move countdown, five identical hexagons told apart
only by colour, no music and a per-tab best). Same file layout as Koala
Climb. Original shards, names, pictures, art and music; nothing from the
match-3 classics (no candy, no jelly, no striped-wrapped names or looks).
Shaped apart from the other refreshes (`docs/arcade-refresh.md`, 2a): **held
upright** (a square bench under a tall window suits one thumb), and **a
collection, not a map with stars**: twelve stained-glass windows in three
halls (Dawn Chapel, Tide Hall, Night Vault) on a Gallery screen, each lit or
Radiant (one extra measure, not three stars). Its own mechanic is **the
window as the goal**: every coloured shard you clear flies up as a mote and
fills the next pane of its colour (bottom up), so the picture appears as you
play. **Rush** keeps the old score chase as a 75 s mode.

- **Files (`js/`):** `data.js` (every table: shards and their cuts, halls,
  windows with their pictures and bench masks, Rush, boosters, glints,
  hints; pure), `rules.js` (the whole game's rules; pure, tested by
  `scripts/shard-rush.test.mjs`), `audio.js` (Koala Climb's synth engine with
  glass-bell effects and layered songs), `songs.js` (a song per hall, Rush
  and the title), `gfx.js`, `art.js` (the six cuts drawn once into sprites,
  Beam/Nova/Prism, frost, slag, the arched window with lead lines),
  `scenery.js` (each hall's stone backdrop cached once, light shafts from
  the window onto the bench, dust), `fx.js` (chips, sparks, beams, comic
  words, the motes that fly to the panes), `save.js`, `world.js` (runs a
  window or a Rush: turns steps into animation, sound and motes; HUD; the
  menu's self-lighting window), `ui.js` (DOM screens and the booster tray),
  `main.js` (layout, loop, input, test handle).
- **Rules (`rules.js`):** a move is resolved at once into `steps` (each
  `cleared`, `melted`, `made`, `beams`, `spawns` and the bench `snap` after
  gravity); the view then plays them as a queue of acts. `newBoard({seed,
  colors, mask})` never starts with a match and always has a move; the
  random state lives on the board (`rs`) so `clone` works. Runs that share a
  shard join into one shape: 5 in a line makes a **Prism**, an L/T a
  **Nova** (3 x 3), 4 a **Beam** along the run. Specials caught in a clear go
  off in turn; swapping two specials is a combo (`cross`, `wide`, `big`, a
  Prism with a special turns that colour into it, two Prisms clear all).
  **Frost** (1-2 layers) can't be swapped and soaks one hit per step; a
  match also melts frost beside it. **Slag** has no colour, falls like a
  shard, can't be swapped and breaks beside a match or in a blast. No move
  left: the loose plain shards reshuffle. Boosters (`chisel`, `tongs`,
  `sunbeam`) use no move. `newLevel`/`levelMove` feed cleared shards to the
  window (`feed`: each pane takes `per` shards); `sunburst` turns the moves
  left into Beams for the finale; `rushScore`/`rushTime` score Rush.
- **Windows (`WINDOWS` in `data.js`):** a picture is 7 x 9 panes (letters
  `rbgypo` for the six shards, `k` clear glass, `.` stone; the arch crops the
  top corners), a bench mask is 8 x 8 (`f`/`F` frost, `s` slag). `per` is 2
  in the first two halls and 1 in the Night Vault (six colours). Windows open
  in order. `teach` names the lesson shown on the briefing card and in play.
- **Balance (`scripts/shard-rush-bot.mjs`):** `good` looks one move ahead on
  a copy of the bench with different new shards (no peeking) and values
  panes it still needs and specials; `mid` plays any legal move a third of
  the time; `sloppy` always does. `node --no-warnings
  scripts/shard-rush-bot.mjs good,mid,sloppy 40` prints win and Radiant
  rates. Moves were set to the good bot's 90th percentile plus three, and
  Radiant to about its median: good wins 93-100% (Radiant about half the
  time), mid 73-98%, sloppy under half from window 3 on. The first two
  windows are lessons and forgive. Re-run it after changing a picture,
  mask or move count.
- **Rush:** 75 s on a 5-colour bench; the clock only runs while it's your
  move. A match within `multWindow` s of the last raises the multiplier
  (to x5; it falls back a step per idle window). Beams, Novas, Prisms and
  long cascades win time back, and the small window above lights from your
  shards: finishing it gives `windowTime` s and a new picture. Score / 250
  is paid in glints.
- **Economy:** glints for a first light, a relight, each move left and a
  first Radiant; they buy boosters and, after running out of moves, +5
  moves (40). New saves start with 60.
- **Music:** each hall's song adds layers as the window fills (shaker, bass
  and pad from 12%; bell arpeggio from 45%; the glass-harmonica tune from
  75%) and for a moment after a long cascade; Rush layers with the
  multiplier. Same bus levels as Koala Climb (music about 0.3, actions
  0.4-0.8).
- **Layout:** logical width 360, height 600-780 following the screen (fixed
  during a game). Top to bottom: a 40 px name strip, the window between the
  Moves card and the "still needed" card (pane size 11-21 px), the 8 x 8
  bench of 40 px cells, and the booster tray (74, DOM). A phone held
  sideways gets the turn-it-upright card and pauses. During play
  `kbSetChromeHidden(true)` and `body.playing`.
- **Input:** swipe a shard into a neighbour, or tap one then an adjacent
  one; a booster arms from the tray and is then aimed with a tap (chisel, a
  row for sunbeam) or a swipe (tongs). Keys: arrows / WASD move a cursor,
  Enter / Space picks (then an arrow swaps), Escape cancels a booster or
  pauses, P pause, M mute. A hint wiggles a move after 7 s idle.
- **Storage:** `localStorage` `shardRushSave` (lit / Radiant per window,
  most moves left, glints, Rush best and plays, settings, hints seen;
  validated in `save.js`, which carries the old `shardRushBest` session key
  over as the Rush best, and `shardRushMuted`, once).
- **Testing:** `node --test scripts/shard-rush.test.mjs` (in the package's
  test script). `window.shardRush` exposes `app`, `S`, `SAVE`, `R`, `A`,
  `WD` (world.js: `tryMove`, `canPlay`, `arm`), `WINDOWS`, `HALLS`,
  `openTitle`, `openGallery`, `openBrief`, `beginWindow(k)`, `beginRush`,
  `pauseGame`, `resumeGame`; the bot module also loads in the page
  (`import('/scripts/shard-rush-bot.mjs')`) for screenshots. Nothing in the
  game uses it.

## Hoops notes

A flick-to-shoot basketball game (`games/hoops/`, rebuilt in 1.102.0; the
July version was one 60 s shootaround on a flat teal box with time bonuses,
thin beeps, no music and a per-tab best). It jumped the refresh queue at the
owner's request. Same file layout as Koala Climb. Original courts, crowd,
names, art and music. Shaped apart from the other refreshes
(`docs/arcade-refresh.md`, 2a): **held upright** (one thumb, and the arc
needs height); **a street tour of five courts opened by score keys**, not a
map with stars; **around the world**: five spots across the floor, a make
moves you on (back and forth), corners are worth 3; **the Call** is its own
mechanic: a chalkboard names a trick and you have three shots to land it;
the reason to come back is the **Trick Card** (twelve stickers, won once,
on any court) and a best per court. No Easy/Hard: the courts ramp. No time
bonuses: a shootaround is sixty seconds (they let a good player go on for
ever).

- **Files (`js/`):** `data.js` (every tuning table, pure), `shot.js` (the
  rules: the flick, the ball, rim and board, scoring, streaks, calls, the
  buzzer, the hoop's motion and the wind; pure, tested by
  `scripts/hoops.test.mjs`), `audio.js` (synth, ball/rim/net sounds, the
  crowd murmur, cheers, groans and oohs, a groove per court with layers),
  `gfx.js`, `fx.js`, `scenery.js` (each court's backdrop cached once per
  screen height; the wind flag), `art.js` (ball, stand, board, rim, a net
  that kicks, the crowd with cheer and ooh poses, sticker badges, the call
  board), `save.js`, `world.js` (runs a shootaround, turns events into
  sound, pictures and hints; HUD; the title's demo court), `ui.js` (DOM
  screens), `main.js` (layout, loop, input, test handle).
- **Physics (`shot.js`):** fixed 1/120 s step, a fixed frame (360 wide,
  ball at `BALL_Y` 472, rim at `HOOP_Y` 220) that the page draws lower on
  taller phones, so every shot is the same on every screen. Front-on 2D:
  the rim is two round points with open air between them; the board is
  solid only outside the rim's opening (`BOARD.corridor`); collisions only
  on the way down; a basket is a downward crossing of the rim line inside
  the gap. A flick's upward length is a power ratio (`FLICK.ref` px = 1.0,
  clamped 0.65-1.5) applied through a square root so the rise scales
  linearly; sideways length times `FLICK.sensX` is the ball's sideways
  speed. Wind is a sideways acceleration while the ball flies.
- **Scoring:** spot points (2, corners 3) plus 1 for a swish, times the
  streak multiplier (x2 from the 3rd make in a row, x3 from the 6th); a
  landed call adds `CALL_BONUS` x the multiplier. Tricks: swish, rainbow
  (apex 170+ px over the rim), laser (32 px or less), rattler (touched the
  rim), corner (a swish from a corner), moving (the hoop moving 38+ px/s),
  wind (70+), buzzer (in the air at the buzzer: the ball finishes).
- **Courts (`COURTS`):** Chalk Yard (still), Tar Roof (wind up to 120),
  Pier End (the hoop sways side to side), Old Hall (side to side and up and
  down), Neon Night (both, plus gusty wind and rain; no key). The hoop
  stays still for `MOVE_AFTER` makes on a court, then eases in and grows
  over `MOVE_RAMP` makes up to the caps; the wind changes with each ball.
  Keys: 45, 60, 65, 70.
- **Balance (`scripts/hoops-bot.mjs`):** the bot searches flicks with
  `trial()` (a copy of the game played forward); `fair` and `sloppy` add
  thumb wobble and allow for only half or none of the wind and the hoop's
  motion (`node --no-warnings scripts/hoops-bot.mjs 6 sharp,good,fair,sloppy`).
  A sharp bot scores several times every key, a fair one usually opens
  each court, a sloppy one rarely gets past Tar Roof. The tests also check
  that every spot can score on every court with the hoop at full swing.
- **Music:** a groove per court (`SONGS`): kick, clap and a sparse bass;
  hats and full bass from one make; keys at x2; a lead at x3. Crowd level
  per court. Levels measured offline (`scheduleTo` is for that): music
  peaks about 0.3-0.35, actions 0.35-0.7.
- **Input:** a swipe anywhere (pointerdown, pointerup): the aim shows a
  dotted start of the arc and a strength bar. Keys: P / Escape pause, M
  mute. A phone held sideways gets the turn-it-upright card and pauses.
- **Chrome:** portrait fullscreen (`data-fullscreen="portrait"`,
  `data-guide="off"`): no nav bar, `#wrap` fills the safe area and the
  stage is fitted to it (height 560-820 following the screen's shape).
  Every play button calls `kbEnterFullscreen`, which locks portrait on
  Android. During play `kbSetChromeHidden(true)` hides the site pill and
  the corner back button too; the way out is Pause, then Leave.
- **Storage:** `localStorage` `hoopsSave` (best per court, courts open,
  stickers, totals, last court, settings, hints seen; validated in
  `save.js`, which carries over the old `hoopsMuted` session key once; the
  old per-tab best scored differently and is not carried).
- **Testing:** `node --test scripts/hoops.test.mjs` (in the package's test
  script). `window.hoops` exposes `app`, `S` (`S.g` is the rules' game),
  `SAVE`, `R`, `A`, `COURTS`, `STICKERS`, `begin`, `openTitle`,
  `openCourts`, `openCard`, `pauseGame`, `resumeGame`, `persist`. Nothing in
  the game uses it.

## Lane Racer notes

A lane-changing road trip (`games/lane-racer/`, rebuilt in 1.103.0; the July
version was a letterboxed one-screen traffic dodge with Easy/Hard, beeps and a
per-tab best). It jumped the refresh queue at the owner's request. Same file
layout as Hoops. Original towns, cars, names, art and music. Shaped apart
from the other refreshes (`docs/arcade-refresh.md`, 2a): **held upright**
(the height is look-ahead, and one thumb taps the halves); **one road trip
across a Road Atlas**, not a level map with stars: ten towns in six layers
from Millbrook to Lighthouse Point, sixteen roads, and at each town you pick
one of two roads (sixteen routes, five legs each). **Fuel is the trip's
clock**: it burns by the second, cans and towns top it up. Its own mechanics
are the **slipstream** (sit behind a car until the meter fills, then pull
out to slingshot) and **near misses** building a style chain (x2 from 3,
up to x4). The reasons to come back are the atlas (roads driven, nine
postcards, one per town) and six cars with traits opened by postcards (no
currency), plus a best trip score. No Easy/Hard: later legs are faster
whichever way you go.

- **Files (`js/`):** `data.js` (every table, pure), `trip.js` (the rules:
  legs, speed, steering, spawning, fairness, slicks, bumps, cans, crashes,
  the slipstream, near misses, fuel, towns; pure, tested by
  `scripts/lane-racer.test.mjs`), `audio.js` (synth, a geared engine, sfx,
  a song per region with layers), `gfx.js`, `art.js` (the car rig with
  roll, steer, squash, brake lights, blinkers, dents and boost flames; slow
  vehicles, roadworks, slicks, bumps, cans, the town gate, postcards),
  `scenery.js` (a cached road tile per region, roadside props, night with
  headlight cones), `fx.js`, `save.js`, `world.js` (runs a leg, turns
  events into sound, pictures, toasts and hints; HUD with the fuel bar,
  dents, style pill, progress, and the brake pedal with its speedo),
  `ui.js` (DOM screens: title, town with the road choice, atlas, garage,
  pause, settings, result), `main.js` (layout, loop, input, test handle).
- **Rules (`trip.js`):** fixed 1/120 s step. `newTrip({car, seed})`, then
  `startLeg(trip, roadId)` (one of `choices(trip)`), `steer(trip, -1|1)`,
  `setBrake(trip, on)`, `step(trip)`; read and clear `trip.events`. Road
  space: an item's `d` is px ahead of your car; it closes at your speed
  minus its `v`. The tier is the town's layer (`TIERS`: vMax, vMin, accel,
  traffic speeds, gaps, `react`); points per metre are the region's `mult`
  plus 15% a tier (`legMult`). Slicks skid you (no steering, slower) above
  `SLICK.safe` of vMax, marked on the speedo; bumps slow you and cost a
  little fuel but never dent. A crash costs a dent, `CRASH.invuln` of grace
  and the chain; no dents left is a wreck. A town gives `FUEL.town` and
  fixes one dent; an empty tank coasts to a stop.
- **Fairness:** slow vehicles always drive at vMin + `SLOW_OVER`, so the
  brake answers anything that moves. Only things the brake can't answer
  (roadworks, stopped or queued vehicles: `unbrakeable`) count for the
  backstop: if every lane holds one arriving within `react` x
  `FAIR.horizon`, the furthest gives way. Traffic queues behind roadworks
  with hazards on; merging cars blink for `MERGE.warn` s and only move into
  a clear lane, never the last open one. Everything spawns at `SPAWN_D`,
  beyond the top of the tallest screen. The tests drive 16 routes and check
  every step.
- **Balance (`scripts/lane-racer-bot.mjs`):** `careful`, `decent` and
  `sloppy` drivers (think time, lane-leaving distance, slick and can
  handling, slipstream use, blunders a second). On the 16 routes a careful
  bot reaches the sea on 13-14, decent 11-12, sloppy 5-7; most failed
  trips are wrecks, a few run dry. `node --no-warnings
  scripts/lane-racer-bot.mjs 8 careful,decent,sloppy` prints a balance run.
- **Road Atlas screen:** each road is drawn in its region's accent
  (dashed until driven) with a key under the map; town names sit outside
  the map on a paper halo. The night roads (Neon Strip) are Brightwater to
  Ashford Cross, Ashford Cross to Glimmerton and Glimmerton to Lighthouse
  Point.
- **Regions (`REGIONS`):** Orchard Lanes, Saltflat Highway (few cans),
  Cliff Road (puddles), Pine Pass (ice, logs), The Motorway (four
  lanes, roadworks) and Neon Strip (night, headlights, roadworks). Each has its own
  palette, props, weather, slow vehicle and song.
- **Cars (`CARS`):** Pip (all-round), Buggy (shrugs off bumps), Camper
  (bigger tank, slower lane changes), Roadster (faster, thirstier), Estate
  (four dents), Comet (fills the slipstream faster, longer slingshot),
  opened at 1, 3, 5, 7 and 9 postcards.
- **Music:** a song per region (plus the title and town): kick and bass
  always, hats above 60% speed, keys above 85%, the lead while boosting or
  at style x2+; a low-pass on the music opens with speed. The engine is a
  geared synth that follows speed.
- **Input:** tap the left or right half to change lane; hold the pedal
  strip along the bottom (`PEDAL_H`) to brake, with another finger free to
  steer. Keys Left / A, Right / D, Down / S / Space brake, P / Escape
  pause, M mute. A phone held sideways gets the turn-it-upright card and
  pauses.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; during
  a leg `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `laneRacerSave` (best score and route, trips,
  arrivals, roads driven, towns reached, chosen car, totals, settings,
  hints seen; validated in `save.js`, which carries over the old
  `laneRacerMuted` session key once; the old per-tab best scored
  differently and is not carried).
- **Testing:** `node --test scripts/lane-racer.test.mjs` (in the package's
  test script). `window.laneRacer` exposes `app`, `S`, `SAVE`, `R`, `A`,
  `CARS`, `TOWNS`, `ROADS`, `REGIONS`, `persist`, `beginTrip`, `openTown`,
  `openAtlas`, `openGarage`, `openTitle`, `endTrip`, `pauseGame`,
  `resumeGame`, `carDef`. Nothing in the game uses it.

## Chomp Alley notes

A stealth maze chase (`games/chomp-alley/`, rebuilt in 1.104.0; the July
version was a letterboxed maze with classic-looking ghosts, tiny tiles, a
joystick band, beeps and a per-tab best). Same file layout as Hoops.
Original raccoon, hunters, names, art and music; nothing that looks like
the maze-chase classics (no round yellow hero, no ghosts, no blue hunters,
no fruit). The owner asked for the genre's corner power-up (1.105.0), so the
four corner feasts turn the tables, in the game's own look. Shaped apart from the other refreshes
(`docs/arcade-refresh.md`, 2a): **held upright** (a maze of 15 x 18 tiles
fits a phone's width, one thumb swipes); **one night through five blocks**
(Fish Row, Bakery Lane, Lantern Market, Chimney Tops, Carnival Lot), then
Encore rounds of all five, faster each loop, with lives carried (the gate
gives one back) and a score to beat; no level map or stars. Its own
mechanic is **being seen**: hunters only know where Nib is by sight (a clear
straight lane within range; the warden only along his lantern) or (the dog)
by scent; out of sight they search where they last saw him. **Corner
feasts** (one in each corner of every block) make Nib bold for `feastT` s
(shorter with the heat, never under `feastMin`): every hunter on the ground
turns `scared` and runs from him, and a bump pinches its hat. The reasons to come back are the **Den** (a keepsake per
block, shown at half the crumbs), **Notoriety** ranks from lifetime haul
that open six coats, the best night, and starting at any block reached.

- **Files (`js/`):** `data.js` (every table: `TUNE`, `HUNTERS`, `ITEMS`,
  `BLOCKS` with their maps, `KEEPSAKES`, `RANKS`, `COATS`, `HINTS`; pure),
  `alley.js` (the rules: movement, crumbs and the munch chain, sight,
  hearing, scent, hunter states, bins, pipes, items, pinching, the gate,
  catching, Encore heat; pure, tested by `scripts/chomp-alley.test.mjs`),
  `audio.js` (synth, sfx, a swung song per block plus the title, with
  layers and a muffled filter while hidden), `gfx.js`, `fx.js`, `art.js`
  (Nib with his ringed spring tail, the four hunters and their hats, marks,
  items, snacks, keepsakes), `scenery.js` (the maze layer cached per block:
  roofs, wall faces with windows, bins, pipes, the gate; sky and skyline),
  `save.js`, `world.js` (runs a night, turns events into sound, pictures
  and hints; the HUD, the lookout panel and the title's demo), `ui.js` (DOM
  screens), `main.js` (layout, loop, input, test handle).
- **Maps:** 15 x 18 strings in `BLOCKS` (`#` roof, `.` crumb, `o` a corner feast,
  `B` bin, `a`/`b` a drainpipe pair, `G` the gate). Bins are the only dead
  ends (a one-tile nook); the tests check every map is connected, has no
  other dead end, and that starts, posts, item spots and keepsakes are on
  lanes.
- **Rules (`alley.js`):** fixed 1/120 s step. `newNight({seed, start,
  have})`, `setWant(n, dir)`, `useItem(n)`, `step(n)`; read `n.events`.
  Phases `ready`, `play`, `caught`, `clear`, `over`. Nib turns at the next
  opening after a swipe and reverses at once. Hunter states: `wait`,
  `patrol`, `sniff`, `chase`, `search`, `tired`, `stunned`, `home`, `rest`,
  `bait`, `eat`, `crouch`, `pounce`, `scared` (Nib is bold: it flees along
  the way that leaves the most path between them, at `scaredSpeed`, and
  ignores sight; pinched, it rests at its post until the feast is over); the magpie `perch`, `mark`, `ground`,
  `leave` (only its landing is harmful). A bin hides Nib for `hideMax` s,
  then pops him out and stays shut for `binCool`; chasers that saw him go in
  wait at its mouth. Bumping a dazed hunter pinches its hat (200, 400, 800,
  1600 in a row; the run restarts at each feast) and sends it home. While
  bold, the magpie stays perched.
- **Fairness:** chase speed is capped at `pSpeed * CHASE_CAP` (0.9) at any
  heat, so a chaser never gains on Nib in a straight lane; heat grows
  `ENCORE_HEAT` a loop up to `HEAT_CAP`. Every pounce crouches first and
  every dive is marked `warn` s ahead.
- **Balance (`scripts/chomp-alley-bot.mjs`):** `careful`, `decent` and
  `sloppy` bots (think time, how much berth they give hunters, whether they
  hide, use items and go for a feast when hunters are near). On 10 seeds
  careful clears 1-7 blocks, decent 0-7, sloppy none (`node --no-warnings
  scripts/chomp-alley-bot.mjs 10 careful,decent,sloppy`).
- **Reading the hunters:** each is drawn at 1.25x with a ground ring in its
  own colour (`HUNTER_COLOR` in `art.js`: orange dog, pale blue warden, pink
  cat), red and pulsing in a chase, gold while scared (flickering in the
  last 2 s), faint when dazed or going home; the lookout portraits carry the
  same rings. Duchess is cream so she never reads as Nib. Bold Nib has a
  gold glow and a ring that runs down with the feast.
- **Layout:** logical width 360, height 600-800 following the screen; the
  HUD (58) on top, the maze (432) under it, the lookout panel (hunter
  portraits and what each is doing) in any spare height, and the bottom bar
  (74: munch chain, pocket button). A phone held sideways gets the
  turn-it-upright card and pauses.
- **Input:** swipe anywhere (14 px, re-anchoring so you can keep steering
  without lifting); keys arrows / WASD, Space / E use the pocket item,
  P / Escape pause, M mute.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; during
  a night `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `chompAlleySave` (best night, blocks reached,
  lifetime haul, nights, keepsakes, coat, start block, totals, settings,
  hints seen; validated in `save.js`, which carries over the old
  `chompAlleyMuted` session key once).
- **Testing:** `node --test scripts/chomp-alley.test.mjs` (in the package's
  test script). `window.chompAlley` exposes `app`, `S` (`S.n` is the rules'
  night), `SAVE`, `R`, `A`, `BLOCKS`, `HUNTERS`, `ITEMS`, `KEEPSAKES`,
  `COATS`, `begin(block)`, `openTitle`, `openDen`, `pauseGame`,
  `resumeGame`, `persist`. Nothing in the game uses it.

## Salvo notes

A fleet battle against a ladder of rival admirals (`games/salvo/`, rebuilt in
1.106.0; the July version was a letterboxed checkerboard with pill-shaped
ships, Easy/Hard, beeps, no music, the guide link and a per-tab "fewest
shots" best). Same file layout as Hoops. Original fleet, admirals, names,
art and music; nothing from the grid-battle classics (no grey warships, no
carrier/battleship/cruiser/submarine/destroyer set, no red and white pegs).
Shaped apart from the other refreshes (`docs/arcade-refresh.md`, 2a):
**held upright** (a turn-based board game for one thumb; the height stacks
enemy waters over your own); **a ladder of five admirals** at the
Admirals' Table, each opened by beating the one before, not a map with stars
or a run; its own mechanic is **orders**: besides the shell you bring
orders that load turn by turn, carried by your flagship, frigate and gunboat,
so sinking a ship silences its order (both ways). The reasons to come back
are **flags** (each beaten admiral adds an order or a slot to your loadout),
a **dare** medal per admiral and a best (fewest turns) per admiral. No
Easy/Hard: the ladder ramps.

- **Files (`js/`):** `data.js` (every table: `SHIPS`, `ORDERS`, `pattern`,
  `ADMIRALS`, `SEAS`, `LINES`, `HINTS`, `RANKS`; pure), `battle.js` (the
  rules, fleets and the admirals' aim; pure, tested by
  `scripts/salvo.test.mjs`), `audio.js` (synth, cannons, splashes, blasts,
  sonar, torpedoes, each admiral's babble, a song per admiral with layers),
  `gfx.js`, `fx.js` (adds splashes, smoke, bubbles, snow), `art.js` (the five
  ships from above, the admirals' faces and moods, order icons, flags,
  medals, marks), `scenery.js` (cached wave tiles per sea, the board and its
  rim, the deck, weather), `save.js`, `world.js` (the harbour, a battle's
  timeline, the admiral's turn, banter, hints, HUD, the title's sea), `ui.js`
  (DOM screens: title, Admirals' Table, harbour panel, pause, settings,
  result), `main.js` (layout, loop, input, test handle).
- **Rules (`battle.js`):** a battle is two sides, `p` and `e`; each side's
  `known` grid is what the other has learned (0 unknown, 1 clear, 2 hit,
  3 sunk). `newBattle({seed, admiral, fleet, loadout})`, then
  `act(B, who, order, x, y, dir, targets)` (or `play(B, who, move)`), which
  returns the move's events (`order`, `miss`, `hit`, `sunk`, `silenced`,
  `torpedo`, `sonar`, `loaded`, `win`). `check` says why a move is refused.
  Every carried order gains a charge each turn and empties when used; the
  admirals' `charge` bonus (Gusto) shortens theirs. The fleet is 5, 4, 3, 3,
  2 (17 cells); order slots ride on the flagship, frigate and gunboat.
- **Orders (`ORDERS`):** sonar (2: counts unhit ship parts in a 3 x 3, a 0
  clears the patch, fires nothing), broadside (4: three in a line, turns),
  twin (3: two anywhere), torpedo (5: runs a row from the left or a column
  from the bottom, marks its wake clear, strikes the first unhit ship part),
  mortar (5: a cross of five). You start with sonar and broadside and two
  slots; Pebble gives twin, Clatter the torpedo, Murk a third slot, Gusto
  the mortar.
- **The admirals (`ADMIRALS`):** placement style (`loose`, `edges`,
  `spread`, `cluster`, `smart`), aim (`hunt` random / parity / density,
  `follow` the chance a hit is chased, `jitter` the chance of a wild shot)
  and their orders. `choose(B, who, skill)` picks a move for either side
  from a density map (placements of the ships still afloat, weighted over
  hits and sonar readings); the bots use it with their own skill.
- **Balance (`scripts/salvo-bot.mjs`):** `sharp`, `fair` and `sloppy`
  player bots against each admiral with the loadout they'd have by then
  (`node --no-warnings scripts/salvo-bot.mjs 80`): sharp wins about 95, 80,
  70, 60 and 40%, fair 85, 75, 50, 50 and 30%, sloppy 50, 30, 5, 0, 0%.
  Dares: three afloat (Pebble), sink the flagship first (Clatter), 38 turns
  or fewer (Murk), half your shots on target (Gusto), two afloat (Bulwark).
- **Pacing:** a move's results stay hidden until its shell lands
  (`S.pend`); shells fly 0.55-0.8 s, a torpedo runs at 11 cells a second,
  sonar pings then counts. The admiral thinks for about half a second and
  announces an order before firing it. `S.speed` (handle only) runs it
  faster for headless checks.
- **Music:** a song per admiral plus the harbour and title (`SONGS`): kick,
  pad and root always; hats and the bass line once you've hit; keys once
  you lead; a lead line when they're down to one ship; a low pulse when
  you're down to two. Levels measured offline: music peaks about 0.31-0.34,
  actions 0.3-0.7, a sinking 0.9.
- **Layout:** logical width 360, height 640-800 following the screen: the
  admiral's strip (52), enemy waters (320, 32 px cells) on their sea, then
  the deck of your ship with the order plates, your waters (cells 14-20)
  and their fleet panel (each ship, the order it carries, pulsing red when
  loaded). The harbour uses the same board for placing and a DOM panel on
  the deck. A phone held sideways gets the turn-it-upright card and pauses.
- **Input:** touch enemy waters to aim (the order's pattern shows), let go
  to fire, slide off to cancel; tap an order plate to pick it, again to
  turn it. In the harbour drag a ship to move it, tap to turn it. Keys:
  arrows / WASD move a cursor, Space / Enter fire, 1-4 pick an order,
  P / Escape pause, M mute.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; in the
  harbour and a battle `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `salvoSave` (flags, dares, best turns per
  admiral, last admiral, loadout, your harbour layout, totals, settings,
  hints seen; validated in `save.js`, which carries over the old
  `salvoMuted` session key once; the old per-tab best counted a different
  game and is not carried).
- **Testing:** `node --test scripts/salvo.test.mjs` (in the package's test
  script). `window.salvo` exposes `app`, `S` (`S.B` is the rules' battle),
  `L`, `SAVE`, `R`, `A`, `ADMIRALS`, `ORDERS`, `SHIPS`, `openTitle`,
  `openTable`, `openHarbour`, `begin`, `pauseGame`, `resumeGame`, `persist`,
  `pickOrder`, `fireAt`, `myTurn`. Nothing in the game uses it.

## Word Circle notes

A swipe-the-letters word game (`games/word-circle/`, rebuilt in 1.107.0; the
July version was a letterboxed circle at the top of the screen, picking at
random from 29 hand-written puzzles, so circles kept repeating, with a clue
per word, three hints then Give Up, beeps and a per-tab best time). Same file
layout as Hoops. Original look, names, scenery and music; no crossword grid
(the board is plain columns of boxes), nothing from the genre's best-known
apps. Shaped apart from the other refreshes (`docs/arcade-refresh.md`, 2a):
**held upright** (one thumb swipes the circle, which sits at the bottom
within reach); **one endless road, never the same circle twice**: circles
grow from four letters to seven, eight to a stop, through eight places, then
round again; no stars, no timer, no score. Its own hooks are **bonus words**
(any real word the letters spell counts, and fills the ink jar; rare ones
earn extra) and the **Word Book**, every word you have ever found, which
opens tile sets as it grows. Plus a daily circle with a streak.

- **Files (`js/`):** `words.js` (the dictionary, generated, see below),
  `data.js` (every table: `specFor(n)` circle sizes, `DAILY_SPEC`, `PLACES`,
  `ECON`, `TILESETS`, `BOOK_MARKS`, `HINTS`; pure), `circle.js` (the rules:
  dictionary lookups, roots, making a circle, the road's order, the daily,
  playing a circle, the board layout; pure, tested by
  `scripts/word-circle.test.mjs`), `audio.js` (synth, letter plucks that climb
  a pentatonic scale, chimes, a gentle song per place with layers), `gfx.js`,
  `fx.js`, `scenery.js` (each place's backdrop cached once per screen height,
  the weather), `save.js`, `world.js` (input, the swipe, words flying into
  their boxes, bonus words into the jar, hints, HUD, the title's turning
  circle), `ui.js` (DOM screens: title, stop card, Word Book, pause,
  settings, result), `main.js` (layout, loop, input, test handle).
- **The dictionary** comes from SCOWL (by way of the `wordlist-english` npm
  package, MIT; SCOWL's own permissive notice is copied into `words.js`).
  `scripts/word-circle-words.mjs` builds it; it is not a repo dependency
  (the script's header says how to fetch the package). `FAMILIAR` is SCOWL
  sizes 10-20 (about 6,000 everyday words, 3-7 letters, every English
  spelling): board words and roots only come from it. `EXTRA` is sizes 35-50
  (about 18,000): bonus words only, and "rare". A blocklist (rot13 in the
  script) keeps rude, cruel and adult words out of both; `DEMOTE` moves odd
  short words ("hes", "ugh") to `EXTRA`. Change the lists there and rerun,
  never by hand. About 166 KB, 62 KB gzipped.
- **Circles (`circle.js`):** a root is a familiar word of the circle's
  length, one per set of letters (anagrams share a circle); plurals and -s
  verbs whose singular is familiar are skipped. `makeCircle(root, spec,
  seed)` puts the root and every other full-length anagram on the board,
  then takes other familiar words a length at a time, longest first, up to
  a count between `spec.min` and `spec.max`; every other word the letters
  spell (familiar or extra) is a bonus word. `wordsFrom` finds them with a
  letter-mask prefilter, then letter counts. About 2,900 roots make fair
  circles (272 of four letters, 601 of five, 1,061 of six, 948 of seven).
- **Never twice:** each save has a `seed`; `order(L, seed)` is a fixed
  shuffle of the roots of length L, and `SAVE.cursor[L]` is how far down it
  the road has gone. `roadCircle(n, seed, cursor)` takes the next root that
  fits the spec and moves the cursor on, so no root comes back until its
  length is used up (then the next lap reshuffles). The circle in play is
  saved by its root (`SAVE.cur`) and rebuilt with `makeCircle(root,
  specFor(n), seed + n)`, which gives the same board and letters.
- **Daily:** `dailyCircle(date)` walks a day at a time through a fixed
  shuffle of the fair 7-letter roots (`DAILY_SPEC`: 10-13 words), so it is
  the same for everyone and doesn't come back for years. Building that list
  takes about 0.2 s, so `main.js` warms it in idle time on the title.
- **Board (`layoutBoard`):** words sorted by length in columns of boxes;
  it picks the most columns whose boxes are within 10% of the biggest
  possible (up to 40 px). The card hugs the words so the scenery shows round
  it. The tests check every board fits the shortest screen with boxes of
  15 px or more.
- **Ink (`ECON`):** start 20; a bonus word new to the Word Book pays 1 (3 if
  rare), the jar pays 4 for every 8 bonus words, a road circle 2, the daily
  6 plus the streak (up to 6). Board words pay nothing (you need them
  anyway). 💡 Hint (3) shows the next letter of the picked word (tap its
  boxes) or of the word with the fewest letters hidden; showing the last
  letter finds it. 🔍 Lens (8) finds a whole word. ⟲ Shuffle is free. Hinted
  and lensed words don't go into the Word Book.
- **Word Book:** `SAVE.book` (space-separated, every word found by swiping,
  board or bonus) and `SAVE.rare`; `BOOK` / `RARE` are the sets.
  `TILESETS` open at 0, 150, 400, 800, 1,500 and 3,000 words.
- **Music:** a song per place plus the title and the daily: pad and a bell
  on the bar always; bass from a quarter of the board found; a music-box,
  harp or pluck arpeggio and a soft pulse from half; the tune from four
  fifths. Levels measured offline: music peaks about 0.13-0.32, actions
  0.27-0.62.
- **Layout:** logical width 360, height 600-800 following the screen (fixed
  during a circle). The HUD strip (44), the board card from 50 down to
  `H - 318`, the word being spelled at `H - 300`, the medallion centred at
  `H - 154`, and four round buttons in the corners round it (jar, lens,
  shuffle, hint). A phone held sideways gets the turn-it-upright card and
  pauses.
- **Input:** press a letter and swipe through the others (sliding back onto
  the previous letter takes it off), let go to try the word; tap a word's
  boxes to pick it for hints. Keys: type the letters, Enter tries, Backspace,
  Space shuffles, 1 hint, 2 lens, Escape pauses, 0 mutes.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; during a
  circle `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `wordCircleSave` (seed, road position and
  cursor, the circle in play, ink, jar, Word Book, daily date / done /
  streak / circle in play, tile set, totals, settings, hints seen;
  validated in `save.js`, which carries over the old `wordcircleMuted`
  session key once; the old per-tab best times are not carried).
- **Testing:** `node --test scripts/word-circle.test.mjs` (in the package's
  test script): the dictionary's tiers and blocklist, 240 road circles on
  three seeds (no repeats, fair, every word spellable), roads per seed, a
  month of dailies, every board fitting the shortest screen, and playing a
  circle. `window.wordCircle` exposes `app`, `S` (`S.p` is the rules' play),
  `SAVE`, `BOOK`, `C`, `A`, `PLACES`, `TILESETS`, `ECON`, `persist`,
  `beginRoad`, `beginDaily`, `openTitle`, `openBook`, `openStop`,
  `pauseGame`, `resumeGame`, `press`, `fit`. A headless bot can play by
  typing `S.p.c.words` on the keyboard. Nothing in the game uses it.

## Burrow Bash notes

A critter-bonking game in a garden (`games/burrow-bash/`, rebuilt in 1.108.0;
the July version was a DOM page: a flat green box with nine brown ovals, one
kind of mole, "+1", beeps, no music, Easy/Hard, a 30 s round, the guide link
and a per-tab best). Same file layout as Hoops. Original critters, names, art
and music. Shaped apart from the other refreshes (`docs/arcade-refresh.md`,
2a): **held upright** (one thumb, and a 3 x 3 garden of holes wants height,
not width); **one round is a whole day in a minute** (dawn, morning, noon,
dusk, then the night rush), with a best day and no levels, map or stars;
its own mechanic is **the tunnels**: every critter is telegraphed by a soil
bump that runs along a tunnel from a neighbouring hole to the one it will
pop from, and each critter has its own rule. The reason to come back is the
**Shed**: every round banks turnips (one per 40 points) for five more mallets
(each its own look, sound and comic word) and eight **ornaments that appear
in the garden you play in** and react to the game. No Easy/Hard: the day
ramps.

- **Files (`js/`):** `data.js` (holes, tunnels, critters, the day, pace,
  combo tiers, the Shed, hints; pure), `rules.js` (a round: the spawn
  schedule, each hole's state, bonks, combos, score, `hitTest`; pure, tested
  by `scripts/burrow-bash.test.mjs`), `audio.js` (synth: a bonk per mallet,
  pops, clangs, yelps, raspberries, the day's calls, a garden shuffle with
  layers), `gfx.js`, `fx.js` (adds dirt clods, a flying bucket, fireflies,
  bees, butterflies), `art.js` (holes and their lips, the soil bump, the five
  critters with faces and moods, mallets, ornaments, bunting, lanterns),
  `scenery.js` (the sky through the day; hills and the garden cached once
  per screen size; the night dimming), `save.js`, `world.js` (runs a round,
  turns events into sound, pictures and hints; HUD; the title's demo garden),
  `ui.js` (DOM screens: title, Shed, who's who, pause, settings, result),
  `main.js` (layout, loop, input, test handle).
- **Rules (`rules.js`):** `newRound({seed})`, then `step(R, dt)` and
  `bash(R, i)`, which return events (`tunnel`, `pop`, `hop`, `land`,
  `escape`, `spared`, `bonk`, `clang`, `ouch`, `stuck`, `whiff`, `early`,
  `phase`, `end`). A hole is `empty`, `tunnel` (the bump, `TELE` 0.42 s),
  `up`, `duck`, `bonked` or `hop`. A tap on an empty or ducking hole is a
  whiff; a tap on a bump, a bonked critter or Skip mid-air does nothing.
  Bonks within `QUICK` of the pop score half as much again; the combo gives
  x2 at 5, x3 at 12, x4 at 22; a whiff, an escape or bonking Prickle ends it.
- **Critters (`CRITTERS`):** Dig (10, one bonk), Tinhat (25, two: the
  bucket flies off and it stays up a little longer), Prickle (the hedgehog:
  leave it; a bonk ends the combo and sticks the mallet for `STUN` 0.6 s),
  Skip (20, hops once to a free neighbouring hole if missed; +10 caught
  there), Gilt (60, short stay, at most one out). Each part of the day
  (`DAY`) adds critters to the mix; `PACE` ramps the interval (0.85 to
  0.44 s, 0.32 s at night), how many are out (2 to 5) and how long they stay,
  all capped.
- **Balance (`scripts/burrow-bash-bot.mjs`):** bots with a reaction time,
  thumb travel, least gap between taps and a chance of bonking Prickle
  anyway (`node --no-warnings scripts/burrow-bash-bot.mjs 40`): sharp
  scores about 6,000, good 4,200, fair 2,400, sloppy 1,000. The Shed costs
  2,950 turnips in all, so a fair player fills it in about fifty rounds and
  buys something after their first.
- **Music:** one garden shuffle (`SONGS.day`), faster through the day
  (108 to 128 bpm, 140 at night, when it turns minor, `SONGS.night`). Kick
  and bass always; a banjo from the first bonk of a combo; marimba and
  tambourine at x2; a whistle at x3; a walking bass and doubled hats at x4.
  Levels measured offline: music peaks about 0.26-0.31, actions 0.4-0.6.
- **Input:** tap a critter (on `pointerdown`; the target covers the critter
  and the front of its mound). Keys: Q W E / A S D / Z X C or the number pad
  for the holes, P / Escape pause, M mute. A phone held sideways gets the
  turn-it-upright card and pauses.
- **Layout:** logical width 360, height 600-780 following the screen; the
  garden frame (540 tall: fence band, lawn with nine holes, the soil strip
  with the combo and turnips) sits at the bottom, so taller phones get more
  sky. The score and the day dial sit at the top.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; during a
  round `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `burrowBashSave` (best day, turnips, totals,
  the mallet in hand, mallets owned, ornaments placed, settings, hints seen;
  validated by `sanitize` in `save.js`, which carries over the old
  `burrowBashMuted` session key once; the old per-tab bests counted a
  different game and are not carried).
- **Testing:** `node --test scripts/burrow-bash.test.mjs` (in the package's
  test script). `window.burrowBash` exposes `app`, `S` (`S.R` is the rules'
  round), `SAVE`, `Rules`, `A`, `V`, `HOLES`, `CRITTERS`, `MALLETS`,
  `ORNAMENTS`, `begin`, `openTitle`, `openShed`, `showScreen`, `pauseGame`,
  `resumeGame`, `persist`, `tap`. Nothing in the game uses it.

## Garden Snake notes

A caterpillar's life in a raised bed (`games/garden-snake/`, rebuilt in
1.109.0; the July version was a flat brown 360x540 box under the nav bar:
three green dots, one kind of leaf, Easy/Hard, beeps, no music, a per-tab
best, the guide link, and "Munched itself!" even after hitting the wall).
Same file layout as Hoops and Burrow Bash. Flag: snake classics; the art,
names and music are its own, and the shape is far from them. Shaped apart
from the other refreshes (`docs/arcade-refresh.md`, 2a): **held upright**
(a tall bed of 15 x 21 cells, one thumb swipes); **one run is one life**:
hatch, eat, molt through five instars (skins), then crawl onto a twig to
pupate, with no levels, map or stars; it ends early at the fence, in a knot
or in the robin's beak. Its own mechanics: **you become what you eat** (the
plant eaten at least half the time decides the butterfly: real British
food-plant pairs; a mixed diet makes the Angle Shades moth), **the robin**
(a telegraphed shadow; under it the head ends the life, the body loses its
tail) and **the twig** as an exit you choose: pupate early and safe, or
stay out for bigger wings. The reason to come back is **the Meadow**: ten
to raise, the best wingspan of each, and each new kind of butterfly opens a
new plant to lay an egg on (the egg's plant always has a leaf out). No
Easy/Hard: the instars ramp.

- **Files (`js/`):** `data.js` (the bed, instars, plants and butterflies,
  wings, the robin, hints; pure), `rules.js` (a life: steering with a
  two-turn queue, leaves, molts, the twig, the robin, the outcome; pure,
  tested by `scripts/garden-snake.test.mjs`), `audio.js` (synth: munches
  pitched by plant, molts, the robin's chirp and peck, the chrysalis and the
  butterfly; a garden waltz with layers), `gfx.js`, `fx.js` (adds leaf
  crumbs, feathers, bees), `art.js` (nine leaves that wilt, the caterpillar
  with its egg's skin, spots and spines richer each instar, ten butterflies
  from above, the robin, the twig, the chrysalis), `scenery.js` (a sky and
  tint per instar, dawn to evening; the hedge and the bed cached once per
  scale), `save.js`, `world.js` (runs a life, turns events into sound,
  pictures and hints; HUD; the pupation scene; the title's garden with your
  butterflies over it), `ui.js` (DOM screens: title with the egg picker,
  Meadow, pause, settings, result), `main.js` (layout, loop, input, test
  handle).
- **Rules (`rules.js`):** `newLife({seed, plant, open})`, then `turn(R, x,
  y)` and `step(R, dt)`, which return events (`sprout`, `wilt`, `eat`,
  `molt`, `twig`, `shadow`, `peck`, `flyoff`, `pupate`, `end`). A life
  waits, still, for the first swipe. Molts at 6, 13, 21 and 30 leaves, each
  a little faster (0.19 to 0.126 s a cell, capped); the twig comes with the
  4th instar on an edge cell away from the head. Leaves last 15 s (brown
  over the last 4), and a leaf eaten within 3.5 s of sprouting scores half
  as much again; cabbage grows two. Leaves never sprout within a cell of the
  head. Pupating scores 10 a segment plus 200 for a butterfly; wings are
  Small, Fine from 28 segments, Grand from 36.
- **The robin (`ROBIN`):** from the 3rd instar, every 9-12 s (6-8 s by the
  5th). Its 3 x 3 shadow centres on a body segment at least three cells from
  the head and shows for 1.6 s; then the head under it ends the life, or the
  first segment under it and everything behind is pecked off (it always
  leaves three).
- **Balance (`scripts/garden-snake-bot.mjs`):** BFS bots that avoid
  trapping themselves (`node --no-warnings scripts/garden-snake-bot.mjs 40`):
  sharp holds out for Grand wings (about 100 s a life, seven pecks), good
  for Fine (about 45 s), fair pupates at once and sometimes misses the
  robin, sloppy is greedy, ignores the robin and turns late (a moth or the
  fence half the time). Tests check a careful bot raises its butterfly and a
  sloppy one often does not.
- **Music:** a 3/4 garden waltz (`SONGS.garden`), 94 bpm plus 4 each instar.
  Bass and a brush always; harp from the 2nd instar; glockenspiel from the
  3rd; flute from the 4th; strings and a shaker at the 5th. The robin's
  shadow muffles it. Levels measured offline: music peaks about 0.21-0.26,
  actions 0.36-0.77.
- **Input:** swipe anywhere; a turn fires as soon as the thumb has moved
  16 px (scaled), and one swipe can carry on into the next turn. Arrow keys
  or WASD; P / Escape pause, M mute; a tap skips the end of the pupation
  scene. A phone held sideways gets the turn-it-upright card and pauses.
- **Layout:** logical width 360, height 600-780 following the screen; the
  frame (540 tall: the bed and the strip under it with the diet bar, length
  and wings) sits at the bottom, so taller phones get more sky and hedge.
  The score and the five skin pips sit at the top.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; during a
  life `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `gardenSnakeSave` (best, lives, pupae, leaves,
  each butterfly raised with its count and best wings, the last twelve for
  the title's garden, the egg's plant, settings, hints seen; validated by
  `sanitize` in `save.js`, which carries over the old `gardenSnakeMuted`
  session key once; the old per-tab bests scored a different game and are
  not carried).
- **Testing:** `node --test scripts/garden-snake.test.mjs` (in the package's
  test script). `window.gardenSnake` exposes `app`, `S` (`S.R` is the
  rules' life), `SAVE`, `Rules`, `A`, `V`, `PLANTS`, `BUGS`, `begin`,
  `openTitle`, `openMeadow`, `showScreen`, `pauseGame`, `resumeGame`,
  `persist`, `steer`, `update`. Nothing in the game uses it.

## Mosaica notes

A tile kiln (`games/mosaica/`, rebuilt in 1.110.0; the July version was a
muddy brown 360x540 box under the nav bar: an 8 x 12 board whose top three
rows ended the run on touch (about ten drops for a new player), a 220 ms
flash for a clear, beeps, no music, a per-tab best, the guide link and a
"Phase 1 core loop only" note). Same file layout as Hoops and Garden Snake.
Flag: falling-block classics. Its pieces drop straight down a column you
choose, there is no falling timer, and nothing borrows their names, colours
or music; the look is its own glazed ceramic. Shaped apart from the other
refreshes (`docs/arcade-refresh.md`, 2a): **held upright** (a tall kiln,
and one thumb drags from the tray at the bottom); **one firing is one run**,
with the kiln heating from Warm to Blaze as you fire rows, a best per kiln
and no levels, map or stars; its own mechanics are **gold seams** (mend a
nearly full row: gold fills its gaps and it fires) and **ash** that rises
from the grate on a visible count. The reason to come back is **the
Courtyard**: every row you fire is laid, in its actual glazes, into a floor
of five rooms, ring by ring from the edge, and each finished room opens the
next kiln (with its own glazes, piece bag, pace and song) and sets a
medallion in its middle. No Easy/Hard: the heat ramps, and the later kilns
are the harder ones.

- **Files (`js/`):** `data.js` (every table: board, pieces, glazes with
  their motifs, kilns, heat, ash, scoring, gold, the Courtyard's rooms,
  hints; pure), `rules.js` (a firing: landing, drops, fired rows, heat,
  ash, gold, the end; pure, tested by `scripts/mosaica.test.mjs`),
  `audio.js` (synth: ceramic clacks pitched by height, the firing chord,
  gold, ash, heat; a song per kiln with layers), `gfx.js`, `fx.js` (adds
  glaze shards, motes, embers, ash puffs, gold dust), `art.js` (tiles drawn
  once per glaze into sprites, the white-hot overlay, icons, Courtyard rooms
  and their centrepieces), `scenery.js` (each kiln's sky and skyline, the
  brick dome, the board's back wall, the grate and the bench, cached once;
  the fire glow, coals and smoke live), `save.js`, `world.js` (runs a firing:
  the held piece, events into a queue of acts, hints, HUD; the title's kiln
  tiling itself), `ui.js` (DOM screens: title with the kiln picker,
  Courtyard, pause, settings, result), `main.js` (layout, loop, input, test
  handle).
- **Rules (`rules.js`):** `newFiring({seed, kiln})`, then `drop(F, slot,
  col, rot)`, `rotate` and `mend(F, row)`, which return events (`land`,
  `fire`, `gold`, `heat`, `ashOn`, `ash`, `mend`, `stuck`, `end`); each that
  changes the board carries the board `after` it, and the view plays them in
  turn. A piece lands where its lowest cell in each column meets the stack;
  one that would stick out of the top is refused. The tray always holds
  three, dealt from a shuffled bag of the kiln's pieces with a random glaze.
  Points: 100 / 300 / 600 / 1000 for 1-4 rows (+500 each beyond), +250 a
  Set (six or more tiles of one glaze in a fired row), +50 a step of streak
  (drops in a row that each fire), +40 a gold tile, all times the heat
  (1, 1.5, 2, 2.5, 3) and the kiln's own multiplier; +1 a tile placed.
- **Heat and ash:** a heat step every `heatEvery` rows (8; 6 in Moon
  Porcelain). Ash starts at the kiln's `ashFrom` heat (Ember from the first
  drop) and then rises every 12 / 10 / 9 / 8 / 7 drops by heat, with one gap
  (two from White Hot). Past Blaze the fire keeps building: every
  `heatEvery` rows more it comes one drop sooner (down to 2), and from the
  second step past it, with three gaps. Ash pushing a tile out of the top
  ends the firing ("overflow").
- **Gold seams (`GOLD`):** one to start, one more each 5 rows fired, two at
  most. A row can be mended with 5 or more tiles and up to 3 gaps. The
  firing ends ("stuck") only when no tray piece fits in any turn or column
  and no row can be mended; if a seam can help, a toast says so instead.
- **Balance (`scripts/mosaica-bot.mjs`):** `good` weighs rows, holes,
  height and bumps over every place and turn; `mid` plays one of its three
  best (and any legal drop 6% of the time); `sloppy` any legal drop without
  turning 30% of the time and only mends when stuck. `node --no-warnings
  scripts/mosaica-bot.mjs 16` prints rows, score and how each kiln ends:
  good fires about 90-110 rows a firing in every kiln, mid 25-50, sloppy
  under 15. Tests check good passes 60 and stays under 400. Re-run it after
  changing pieces, ash or heat.
- **The Courtyard (`ROOMS`):** Gate Path 14 rows (opens Harbour Blue),
  Fountain Court 30 (Olive Grove), Cloister Walk 48 (Ember Kiln), Bath House
  64 (Moon Porcelain), Moon Terrace 96: 252 rows in all. Each room is `w` x
  `h` tiles (8 a row), laid by `ringOrder` from the edge in. Rows fired once
  it is full only count in the totals (`extra`). The result card shows the
  room with this firing's tiles popping in.
- **Music:** a song per kiln (`SONGS`: Terracotta marimba in D, Harbour
  flute, Olive Grove mandolin waltz, Ember minor reed, Moon dorian glass
  bells). Bass and a hand drum always; chords from Hot; the tune from
  Fierce; a counter-line and fuller drums from White Hot; a pad and shaker
  at Blaze; a streak adds one layer. Levels measured offline: music peaks
  about 0.25-0.30, actions 0.44-0.79, small UI ticks about 0.17.
- **Input:** drag a piece from the tray (it floats above the finger and
  snaps to a column, with a ghost where it will land); let go over the board
  to drop it, over the tray to put it back. Tap a tray piece to turn it.
  Mend arms gold (the rows that can take it glow); tap one, or anywhere else
  to cancel. Keys: 1 / 2 / 3 pick a piece, arrows or A / D move it, Up / W /
  R turn, Down / Space / Enter drop, G mend (then Up / Down and Enter), P /
  Escape pause, M mute. A phone held sideways gets the turn-it-upright card
  and pauses.
- **Layout:** logical width 360, height 600-780 following the screen; the
  frame (548 tall: the 8 x 12 board of 36 px cells, the grate strip with the
  ash count, gold and Mend, and the tray) sits at the bottom, so taller
  phones get more of the dome and sky. The score card and the heat gauge sit
  at the top.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; during
  a firing `kbSetChromeHidden(true)` and `body.playing`. Leave on the pause
  card lets the fire go out: the rows fired are still laid.
- **Storage:** `localStorage` `mosaicaSave` (best per kiln, firings, rows,
  Sets, the Courtyard's rows as 8-letter glaze strings, the kiln picked,
  settings, hints seen; validated by `sanitize` in `save.js`, which carries
  the old per-tab `mosaica_best` over once as the Terracotta Yard best, and
  `mosaicaMuted`).
- **Testing:** `node --test scripts/mosaica.test.mjs` (in the package's
  test script). `window.mosaica` exposes `app`, `S` (`S.F` is the rules'
  firing), `SAVE`, `Rules`, `A`, `V`, `KILNS`, `GLAZES`, `begin`,
  `openTitle`, `openCourt`, `showScreen`, `pauseGame`, `resumeGame`,
  `persist`, `update`, `keySel`, `keyMove`, `keyTurn`, `keyDrop`, `armMend`,
  `mendRow`; the bot module also loads in the page
  (`import('/scripts/mosaica-bot.mjs')`). Nothing in the game uses it.

## Lexigrid notes

A daily five-letter word game (`games/lexigrid/`, rebuilt in 1.111.0; the
July version was one inline page: a 360x540 box under the nav bar in the
genre's own green / yellow / grey, beeps, the guide link, and a daily word
that stepped down an alphabetical list, so after one game you could guess
roughly what came next; the owner asked for it next for that reason). Same
file layout as Word Circle. Flag: daily-word classics. Its names, marks,
look and music are its own: a **print room**, where a guess is set in
wooden type and stamped in ink. Shaped apart from the other refreshes
(`docs/arcade-refresh.md`, 2a): **held upright** (a 5 x 6 grid over a
keyboard is a phone held in one hand); **one sheet a day**, no levels or
score; the reason to come back is the **Proof Book**, a calendar of every
sheet with stats, **late editions** (print any of the last 30 days you
missed; they don't count towards the streak) and **tile finishes** opened
by words printed. Each weekday has its own wall ink and song. No Easy/Hard;
**Strict press** (hits stay put, nears must be reused) is a setting.

- **Files (`js/`):** `words.js` (`ANSWERS`, 892 everyday words, and
  `VALID`, 4,710 guessable words; built once from SCOWL, see its header),
  `rules.js` (days, the daily order, scoring, keyboard marks, Strict press,
  progress for the music, stats and streaks, the share card; pure, tested
  by `scripts/lexigrid.test.mjs`), `data.js` (the marks' colours, the
  week's inks, tile finishes, hints), `audio.js` (Word Circle's synth engine
  with wooden key clacks, a press thunk per stamped tile, and a song per
  weekday with layers), `gfx.js`, `fx.js` (ink spatters, comic words,
  paper slips), `save.js`, `world.js` (the board, the stamp reveal, the
  keyboard, the HUD, hints, toasts, the title's demo row), `ui.js` (DOM
  screens: title, How to play, result with share, Proof Book, menu,
  settings), `main.js` (layout, loop, input, test handle).
- **The daily order (`rules.js`):** day 1 is 1 January 2024 on the
  player's own calendar (`dayNumber`, via UTC midnights so a clock change
  never moves a day). `answerFor(day)` takes lap `floor((day - 1) / 892)`
  and a fixed seeded shuffle of `ANSWERS` for that lap (`order`), the same
  for everyone; the next lap is shuffled afresh and never repeats a word
  across the seam. **`ANSWERS` is frozen:** adding, removing or reordering
  a word changes every past and future day. The tests pin its size and a
  few days. The words are in the page's source, as in every daily-word
  game; that is accepted.
- **Marks:** `hit` (teal, a bar under the letter), `near` (vermilion, a
  dot in the corner), `miss` (slate). Each has a shape as well as a colour,
  on the tiles, the keys, How to play and the result. Never the genre's
  green / yellow / grey.
- **A sheet** (`SAVE.days[n]`): `{ w, g, st, late?, strict? }`. The
  answer is stored with it, so a sheet always scores against the word it
  was played with. `st` is worked out again from the guesses on load.
  Strict press is fixed at a sheet's first guess. Stats (`R.stats`) count
  finished sheets; the streak counts consecutive days won on their own day,
  through yesterday if today isn't done yet, and joins the old game's
  streak (`SAVE.legacy`) where the history runs out.
- **Reveal:** each tile lifts and slams `STAMP_GAP` (0.26 s) after the
  last; on the slam the mark's ink floods in from the centre, with a thunk,
  a bell that climbs along the row on hits, ink spatter and a little
  shake. Calm effects (or `prefers-reduced-motion`) drops the lift, shake
  and most particles.
- **Music:** a song per weekday (`WEEK_SONGS`); `musicLevel` follows
  `R.progress` (hits count 1, known letters not yet placed a half): pad and
  bell, then bass from 1, the arpeggio and a soft pulse from 2.5, the tune
  from 4 and on a win. Levels measured offline: music peaks about 0.14-0.23,
  actions 0.3-0.6, the win 0.9.
- **Layout:** logical width 360, height 600-800 following the screen. The
  HUD (50), then the sheet (tiles 46-60 px, sized to what is left), then
  three rows of keys (46-54 px tall) at the bottom. A phone held sideways
  gets the turn-it-upright card.
- **Input:** on-screen keys answer on `pointerdown`; physical keys type,
  Enter sets, Backspace, Escape opens the menu, 0 mutes.
- **Proofreader's notes (1.111.0):** `R.analyse(sheet)` replays a sheet
  against the 892 answers: for each guess, the answers still possible
  before and after it, what it was expected to leave (`expected`: the sum
  of squared partition sizes over the set, a correct guess leaving none),
  the best pick among `ANSWERS` (`bestGuess`; the first turn's is the
  constant `OPENER`, ARISE at 19.32, checked by the test), a skill (0-99,
  how far the guess's expected leftover sits between none-narrowed and the
  best pick, on a log scale) and a luck (0-99, 50 even, actual left against
  expected). `code(g, t)` is the marks as one base-3 number for speed. The
  notes open from the result card (`#proof`).
- **Practice press (1.111.0):** `beginPractice` picks any answer except the
  next eight days' and keeps it in `SAVE.practice` (`practice: true`, day
  0), with its own `SAVE.pstats`; it never touches `SAVE.days`, the streak
  or tile finishes. The HUD and result card say "not counted".
- **Everyone's tally (1.112.0):** a daily sheet finished on its own day is
  POSTed once to `/api/lexigrid/tally` (`{day, g}`; `sheet.sent` marks it),
  and the result card shows `#resWorld` ("N printed it today · average ·
  you beat X%", from `R.compare`) and an Everyone tab (`#distTabs`) on the
  guess chart. Late editions only read `GET /api/lexigrid/tally/<day>`;
  practice sends nothing. Offline, or under `python3 -m http.server`, the
  card just shows your own record (`wrangler dev` serves the API). The
  Worker side is `src/lexigrid-tally.js`: the `LexigridTally` Durable
  Object (one, named `global`) keeps `t<day>` = `{players, dist, lost}`
  for good. `check` only counts a real finished sheet for a day within one
  of the server's UTC day, replayed with the game's own `rules.js`; four
  per IP a UTC day, IPs hashed with a daily salt and never stored. Tested
  by `scripts/lexigrid-tally.test.mjs`.
- **Accessibility:** each revealed row is read out through the `#sr`
  live region (`say`), toasts and hints are live regions, and every mark
  has a shape. Setting a word already on the sheet is refused.
- **Plays:** a play is counted at a sheet's first guess, by clicking the
  hidden `#playPing` (`data-kb-play`), so opening a finished sheet or the
  Proof Book never counts.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); the play button and calendar days call
  `kbEnterFullscreen`; on a sheet `kbSetChromeHidden(true)` and
  `body.playing`.
- **Storage:** `localStorage` `lexigridSave` (sheets by day, the old
  streak, finish, Strict press, settings, hints seen; validated by
  `sanitize` in `save.js`). The first load carries over the old
  `lexigrid_stats` streak, today's old sheet if it was won (with its own
  answer, as the old order gave a different word), and the per-tab
  `lexigridMuted` / `lexigridSeenHelp` keys.
- **Testing:** `node --test scripts/lexigrid.test.mjs` (in the package's
  test script): the frozen list, day numbers across clock changes, the
  shuffle (one lap uses every word once, not alphabetical, pinned days),
  scoring with repeated letters, Strict press, stats and streaks, the share
  card, the save and the migration, and bots (a sharp bot that only guesses
  words that fit wins over 96% of all 892 answers). `window.lexigrid`
  exposes `app`, `S` (`S.sheet` is the day's sheet), `SAVE`, `R`, `A`,
  `V`, `geo`, `key`, `type(word)`, `beginDay(n)`, `openTitle`,
  `openBook`, `openResult`, `today`. Nothing in the game uses it.

## Globe Quiz notes

A geography quiz round a hand-painted globe (`games/globe-quiz/`, rebuilt in
1.113.0; the July version was one inline page: a dark card under the nav
bar, 15 questions of capitals or flags with three answers each, emoji flags
that show as two letters on Windows, beeps, the guide link, and bests in
`sessionStorage` that went with the tab). Shaped apart from the other
refreshes (`docs/arcade-refresh.md`, 2a): **held upright** (a globe over
four stacked answers is a one-thumb phone game); **one flight per run**:
questions until three misses, no levels; the reason to come back is the
**Atlas**, a globe you paint country by country, with a stamp per kind of
question and gold for all three. The signature is the flight: each right
answer flies the plane there and the route stays drawn. No Easy/Hard: the
ramp is inside the flight.

- **Files (`js/`):** `countries.js` (the 193 UN members: ISO code, ISO
  numeric id for the shape, name, capital, continent, tier 1-3, and a marker
  position for the 28 too small for the map; continent colours), `world.js`
  (Natural Earth 1:110m shapes as TopoJSON arcs, generated by
  `scripts/globe-quiz-world.mjs` from world-atlas 2, do not edit), `geo.js`
  (decoding, orthographic projection and its inverse, point in country,
  centres, distances, the great-circle path; pure), `rules.js` (decks, the
  ramp, questions, scoring, the Atlas; pure), `save.js`, `audio.js`
  (Lexigrid's synth engine, a song per deck and one for the title), `gfx.js`,
  `fx.js` (Lexigrid's), `globe.js` (drawing the globe), `scene.js` (the
  flight: question timeline, camera, plane, HUD, the question card and
  answer buttons), `ui.js` (DOM screens: title, How to play, result, Atlas,
  menu, settings), `main.js` (layout, loop, input, test handle).
  `flags/` holds flag-icons' 4x3 SVGs for the 193 (MIT, `flags/LICENSE.txt`),
  one loaded per flag question.
- **Countries:** names are the common English ones (Turkey, Czechia, DR
  Congo, Côte d'Ivoire). Israel has no capital question (disputed); it takes
  two stamps. Places the map draws but never asks about (Antarctica,
  Greenland, Taiwan, Kosovo, Western Sahara, Palestine, other territories)
  are plain land, so the quiz stays out of disputes. Capitals are unique
  (the test checks).
- **Decks:** Capitals, Flags, Places (the globe lights the country and
  leans in by `zoomFor`: up to 4.5x, the globe keeping its size like a
  lens), and the Grand Tour (all three mixed, opens at 25 countries
  painted). For a flag the globe stays where it is until the answer, so it
  never gives the country away.
- **The ramp (`rules.js`):** `tierWeights(n)`: the first five questions
  are tier 1; tiers 2 and 3 come in by question 16. From question 8
  (`nearFrom`) the three wrong answers are from the same continent. The
  clock is `timeFor(n)`: 12 s, falling 0.2 s a question to a floor of 7.
  No country twice in a flight.
- **Scoring:** 100 plus up to 50 for time left, times the streak
  multiplier (`multFor`: ×2 from 3 in a row, ×3 from 6, ×4 from 10). Three
  misses (a time-out is a miss) land the flight. Distance flown is the
  great-circle sum between stops (centres from the map, `CENTRES`).
- **The Atlas:** `SAVE.stamps[code]` is a bitmask (1 capital, 2 flag,
  4 place). Painted with any stamp, complete with `fullMask`. Stamps are
  saved after every answer, so quitting mid-flight keeps them. The Atlas
  screen spins by drag (with a flick), zooms with buttons or the wheel, and
  a tap shows the country's flag, capital and stamps (`countryAt` inverts
  the projection; markers are hit within 14 px).
- **The globe (`globe.js`):** orthographic, redrawn each frame (about
  10,000 points, fine on phones). Hidden points are pushed onto the rim,
  which fills correctly without real clipping. Unpainted land is parchment,
  painted takes its continent's colour, complete gets a gold edge; a fresh
  country fills from its centre out. A curved country's mean point can fall
  outside it (Norway), so `shapeInfo` moves it to the nearest point inside.
- **Feel:** each deck has its own sky (`SKIES`) and song; the music's
  layers follow the streak (`musicLevel`: bass from 1, arpeggio and
  percussion from 3, the tune from 6). A right answer rings a chime that
  climbs with the streak, then the plane whooshes over and the country
  splashes with paint (a passport stamp for a new stamp, a fanfare for
  complete). A miss thuds, shakes and shows the right country in green; the
  last three seconds tick. Levels measured offline: music peaks about
  0.1-0.29, actions 0.24-0.64, the landing fanfare 0.9. Calm effects (or
  `prefers-reduced-motion`) drops the shake, flash, wave glints and most
  particles.
- **Teach in play:** one-time hints (first flight, first Places question,
  the near wrong answers, the first ×2, the first miss). The result card
  lists every miss with the right answer and its flag.
- **Layout:** logical width 360, height 600-800 following the screen. HUD
  (50), the globe (radius 80-150, from what is left), the question card
  (62, or 96-118 with a flag), four answers (47-52 tall) at the bottom. A
  phone held sideways gets the turn-it-upright card.
- **Input:** answers fire on `pointerdown`; keys 1-4 answer, Enter or a tap
  on the globe skips the rest of a reveal, Escape opens the menu (which
  stops the clock), 0 mutes. Hiding the tab mid-flight opens the menu.
- **Plays:** a flight's start clicks the hidden `#playPing`
  (`data-kb-play`), so the locked Grand Tour never counts.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); the deck buttons and Fly again call
  `kbEnterFullscreen`; during a flight `kbSetChromeHidden(true)` and
  `body.playing`.
- **Storage:** `localStorage` `globeQuizSave` (stamps, bests per deck,
  flights, km, settings, hints seen; validated by `sanitize` in `save.js`).
  The old game's bests were per tab and are gone; its `globeQuizMuted`
  carries over on the first load.
- **Testing:** `node --test scripts/globe-quiz.test.mjs` (in the package's
  test script): the table (flags, shapes or markers, unique capitals),
  centres inside their countries, the projection round trip, distances, the
  ramp, options, scoring, the Atlas, the save, and a careful bot against a
  guessing one. `scripts/globe-quiz-bot.mjs` prints balance per deck for
  four players (guesser about 1 stop, beginner 10, traveller 18, expert
  52); with `--page <url>` it flies every deck in headless Chromium through
  `window.globeQuiz` (`app`, `S`, `SAVE`, `R`, `choose(i)`, `right()`,
  `skip`, `startFlight(deck, seed)`, `openTitle`, `openAtlas`,
  `openResult`, `pickCountry`). Nothing in the game uses the handle.

## Solitaire notes

Klondike (`games/solitaire/`, rebuilt in 1.114.0; the July version was a
standard green-felt Klondike with small cards, beeps, no music and per-tab
bests). It jumped the refresh queue at the
owner's request. Same file layout as Globe Quiz. Our own card faces, court
busts, tables, names and music; no green felt and no bouncing-card cascade
on a win. Shaped apart from the other refreshes (`docs/arcade-refresh.md`,
2a): **held upright** (seven columns fit a phone's width, one thumb taps);
**no levels**: one deal at a time plus a Deal of the day. Its own hooks are
**every deal can be won** (a solver checks it before it is dealt, and gives
a par) and **your own deck**: all 52 cards start as pencil sketches, each
has its own feat, and doing it paints that card for good, in play and in
Your deck. A painted suit opens a table (with its own song) and a card back.

- **Files (`js/`):** `rules.js` (cards as ints 0-51: suit `floor(c/13)` in
  the order hearts, diamonds, clubs, spades, rank `c%13+1`; the deal, moves,
  stats, undo; pure), `solver.js` (pure), `feats.js` (`findDeal`, par, the
  52 `FEATS`, `TABLES`, `BACKS`; pure), `save.js`, `audio.js` (Globe
  Quiz's synth: paper sfx, a note per card home that climbs with rank, a
  song per table plus the title), `gfx.js`, `fx.js`, `art.js` (card faces
  drawn as vector suits, pips, aces with a motif and court busts, sketch or
  painted, cached as sprites per pixel ratio; backs; tables), `table.js`
  (layout, sprites with fly / flip / paint, input, hint, finish, the win
  rosette, HUD), `ui.js` (DOM screens: title, How to play, result, Your
  deck, menu, settings), `main.js` (fit, loop, input, keys, test handle).
- **Rules (`rules.js`):** a game is `{seed, draw, log}`; the log is move
  strings: `D` draw, `R` turn the stock over, `<from>><to>:<n>` with places
  `w`, `t0`-`t6`, `f0`-`f3` (foundation i holds suit i). Undo replays the
  log without its last move, so it is unlimited and exact. `bestMoveFor`
  is the tap: home first, then a column move that turns a card over, then
  any column move, never a whole column into an empty one. Draw 1 or
  Draw 3, unlimited passes.
- **Solver (`solver.js`):** depth-first with safe moves home made at once,
  pruning (a run is only split if the card it uncovers can go home; a king
  already at the bottom of a column never moves; only the first empty column
  is tried) and a visited set, `limit` nodes. `findDeal(seed, draw)` rerolls
  the seed (`seed + i*7919`) until the solver wins within `SOLVE_LIMIT`
  (40,000); par is the solver's line rounded up to a multiple of 5. About
  three deals in four solve at once, median about 1 ms. Hint runs it from
  the current position (or says the deal can't be won from here); Finish
  plays its line once every card is face up.
- **Daily:** seed from an FNV hash of `solitaire:` + the date, always
  Draw 1, the same for everyone.
- **Feats (`FEATS`):** one per card, checked `live` (after each move),
  `win`, or `paint` (counts of painted cards). Hearts teach the first steps,
  diamonds are the clock and the daily, clubs Draw 3 and table craft, spades
  streaks. The tens are paint 10/20/30/40 and the king of spades is "Paint
  the other 51 cards". A first win paints roughly 8-12 cards for a person
  (21 for the perfect bot).
- **Tables and backs:** studio (start), rose, lantern, ivy, tide; backs
  lattice (start), trellis, sunburst, acorn, stars and gilt (all 52).
- **Layout:** logical width 360, height 600-800 following the screen; HUD
  44 px, foundations in columns 0-3, waste in 5 (Draw 3 fans 14 px left),
  stock in 6; columns spread on tall screens (face-up step up to 27 px) or
  squeeze to fit; the button bar (Undo, Hint, Finish) is 66 px. A phone held
  sideways gets the turn-it-upright card.
- **Input:** tap a card to send it to its best place, or drag it; tap the
  stock to draw. Keys: U / Z / Backspace undo, H hint, F finish, Space / D
  draw, 1-7 tap a column, W the waste, Escape menu, 0 mute.
- **Music:** a song per table; layers follow flow (moves in a row without
  touching the stock). Levels measured offline: music peaks about 0.23-0.28,
  actions 0.23-0.67.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; during a
  deal `kbSetChromeHidden(true)` and `body.playing`. The hidden `#playPing`
  carries `data-kb-play`.
- **Storage:** `localStorage` `solitaireSave` (painted cards, wins per draw,
  dailies won, streak, bests per draw, table, back, settings, hints seen,
  and the deal in progress as seed and log, so a reload resumes it;
  validated by `sanitize` in `save.js`, which carries over the old
  `solitaireMuted` session key once).
- **Balance (`scripts/solitaire-bot.mjs`):** solver, careful, casual and
  sloppy players over 100 deals. Draw 1: solver 100%, careful 63% (nearly
  all its wins at or under par), casual 36%, sloppy 66% but about 70 moves
  over par. Draw 3: careful 23%, casual 14%, sloppy 26%.
- **Testing:** `node --test scripts/solitaire.test.mjs` (in the package's
  test script). `window.solitaire` exposes `app`, `S`, `SAVE`, `R`, `F`,
  `A`, `V`, `T`, `U`, `solve`, `persist`, `fit`, `newDeal`, `dailyDeal`,
  `resume`, `openTitle`, `openDeck`, `openResult`, `autoplay(n)`. Nothing in
  the game uses it.

## Sudoku notes

A belfry (`games/sudoku/`, rebuilt in 1.115.0; the July version was a grey
360x540 box under the nav bar with the guide link, beeps, no music, bests in
`sessionStorage` that went with the tab, and Easy / Medium / Hard that only
meant fewer clues, so a Hard could need a guess or be trivial). It jumped
the refresh queue at the owner's request. Same file layout as Solitaire.
Shaped apart from the other refreshes (`docs/arcade-refresh.md`, 2a):
**held upright** (a 9 x 9 grid wants the phone's width, and the keypad sits
under the thumb); **five grades, no map, no daily**: a grade opens after two
solves of the one before. Its own hooks are **graded by logic, never a
guess** (a human-style solver with nine techniques grades every grid and
can finish all of them) and **the tower**: one bell per technique, hanging
above the grid. Each digit you place is credited with the technique it
needed; the first credit casts that bell, and more tune it from iron to
bronze, silver and gold. Every digit is a handbell (a note and a colour of
its own), so the grid is an instrument. No Easy/Hard: the grade is the
difficulty.

- **Files (`js/`):** `logic.js` (cells, houses, candidates, a brute-force
  counter, the human solver and its nine techniques, grading, `creditFor`,
  `hintFrom`, the shuffles; pure), `bank.js` (60 grids per grade, generated
  by `scripts/sudoku-bank.mjs`, do not edit), `puzzle.js` (a grid in play:
  place, clash, finished houses, notes, undo, hints, the save record; pure),
  `data.js` (techniques and their bell tiers, grades with their hour, sky
  and song, digit colours, hints), `save.js`, `audio.js` (Solitaire's synth
  engine: handbells, tower bells, a song per grade plus the title), `gfx.js`,
  `fx.js` (Solitaire's), `board.js` (layout, the belfry and its bells, the
  grid, the keypad, input, look / why / do hints, the effects of each move),
  `ui.js` (DOM screens: title with the grades, How to play, result, the
  tower with worked examples, menu, settings), `main.js` (fit, loop, keys,
  test handle).
- **The solver (`logic.js`):** candidates are bitmasks (bit d for digit d).
  `nextStep` tries a hidden single in a box first (how people scan), then
  the techniques in order: 1 Single, 2 Hidden single (boxes first), 3 Pointing,
  4 Claiming, 5 Pair, 6 Hidden pair, 7 Triple, 8 X-Wing, 9 Y-Wing. Each
  returns a step: a placement or eliminations, plus what it points at
  (`house`, `houses`, `cells`, `digits`) for hints and the tower's examples.
  `humanSolve` takes the easiest step each time; a grid's grade comes from
  its hardest (`GRADE_OF_TECH`: I singles, II + Pointing / Claiming, III +
  pairs, IV + Triple / X-Wing, V + Y-Wing).
- **The bank (`scripts/sudoku-bank.mjs`):** seeded; full grid, then dig
  clue pairs in 180-degree symmetry, keeping a pair out only while the grid
  stays unique and no harder than the grade it's dug for; kept only when the
  solver finishes it, it leans on its own grade's techniques (two steps or
  more), and a Grade I grid keeps 32 clues or more. About 94,000 tries and
  two minutes for 60 a grade (IV and V are the rare ones). Each play shuffles
  its bank grid by a seed (`transform`: digits relabelled, bands, stacks,
  rows and columns within them reordered, maybe transposed), which keeps the
  grade; the save holds grade, bank index and seed. `SAVE.next` walks each
  grade's bank in a seeded shuffled order, lap after lap.
- **Credit (`creditFor`):** from the grid of correct digits before the
  move: the only place for the digit in its box (Hidden single), else the
  only digit the cell can take (Single), else the only place on its row or
  column (Hidden single); otherwise the hardest technique of the easiest line
  that reaches that cell (singles alone first, then one more technique at a
  time). 0 means no line of ours reaches it (a hunch): it rings no tower
  bell. Wrong digits earn nothing; hinted digits earn nothing (`noCredit`).
- **Bells (`TECH[t].tiers`):** uses to cast, then bronze, silver, gold, set
  from the bot's rates: a player placing singles in their own order (the
  `scanner`) rings about 9 Singles and 40 Hidden singles a grid, and one or
  two of a grade's own technique, so gold takes roughly 20-30 grids
  of a grade. The tower screen draws a worked example of each technique
  from the first bank grid that uses it (`exampleFor`).
- **Hints (`hint` in `board.js`):** a wrong digit comes first (look in its
  box, then which digit, then erase it). Otherwise `hintFrom` runs the
  solver to its next placement; the hint explains its hardest step (`key`):
  tap 1 lights the house to look at, tap 2 says why (`stepText`) and draws
  the pattern cells, the eliminated candidates crossed in red and the target
  glowing, tap 3 places the digit.
- **Input:** tap a cell, then a digit; or, with no empty cell selected, tap
  a digit to hold it (its key lifts) and tap every cell it goes in. Notes
  toggles pencil marks; holding Notes (or the menu) pencils in every
  candidate; placing clears that digit from the peers' notes (a setting).
  Tap a tower bell for its technique and tier. Keys: 1-9, arrows, N, U / Z,
  Backspace / Delete / 0 erase, H hint, Escape menu, M sound.
- **Feel:** each digit rings its handbell (a major pentatonic in the song's
  key, 1 lowest); a clash is a muffled bell with a clank and a shake; a
  credited move swings its tower bell (Singles very softly); a finished
  house lights its cells in their digit colours as the nine ring in order; a
  solve rings every row in turn, swings every cast bell, then "Rung!" and
  paper slips. Music per grade (dawn, morning, noon, dusk, night; `SONGS`)
  layers with how much of the grid is filled (bass from 22%, arpeggio and
  percussion from 50%, the tune from 80%). Levels measured offline: music
  peaks about 0.23-0.28, digits and clashes 0.42, a peal 0.4, a cast 0.92,
  a solve 0.79, small ticks 0.1-0.22. Calm effects (or
  `prefers-reduced-motion`) drops the shake, most swinging and particles.
- **Layout:** logical width 360, height 600-800 following the screen. HUD
  44, the belfry (what is left: two beams on 168 px or more, the four
  trebles above the five bigger bells; one row of small bells below that),
  the grid (38 px cells, 342 square), the tool bar (DOM, 50), the keypad
  (54-60 tall, each key with what's left of its digit). A phone held
  sideways gets the turn-it-upright card.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; in a
  grid `kbSetChromeHidden(true)` and `body.playing`, kept through the solve
  until the result card. The hidden `#playPing` carries `data-kb-play`.
- **Storage:** `localStorage` `sudokuSave` (uses per technique, solves and
  bests per grade, the bank walk, clean streak, bells not yet seen, settings,
  hints seen, and the grid in progress; validated by `sanitize` in
  `save.js`, which carries over the old per-tab `sudokuMuted` once).
- **Balance (`scripts/sudoku-bot.mjs`):** a logician (the solver's next
  placement each move, as a player following hints), a scanner (any cell
  that is a single now, in random order) and a spotter (singles only,
  guessing when stuck).
  Singles alone finish Grade I and fill only a quarter to two fifths of the
  others before a stall; the logician solves every grid with no hunches,
  about 0.1 ms a move including credit.
- **Testing:** `node --test scripts/sudoku.test.mjs` (in the package's test
  script): houses, the bank (unique, symmetric, graded, solvable), every
  solver step of all 300 grids checked against the solution, each technique
  on a hand-made position, shuffles, credit (a Y-Wing moment credits 9),
  hints, a grid in play, resume, bots, tiers, the save. `window.sudoku`
  exposes `app`, `S`, `SAVE`, `L`, `Pz`, `A`, `V`, `B`, `U`, `BANK`,
  `persist`, `fit`, `newGrid(grade, idx, tf)`, `resume`, `openTitle`,
  `openTower`, `openResult`, `openMenu`, `right(i)` (place cell i's digit as
  a player would) and `step(n)` (the solver's next placements, by hand).
  Nothing in the game uses it.

## Comet Watch notes

Comet spotting from a hill with a little observatory (`games/comet-watch/`,
rebuilt in 1.125.0; the July version was one inline page: a dark 360x540 box
under the nav bar, flat tiles, Easy / Medium / Hard, a mine ended the game,
random boards that could need a guess, beeps, no music and per-tab best
times in `sessionStorage`). Same file layout as Inkgrid. The genre is the
classic hidden-mine grid; its names, look and rules on top are its own:
clouds over a night sky, comets behind some of them, a lens that cracks.
Shaped apart from the other refreshes (`docs/arcade-refresh.md`, 2a): **held
upright** (a tall grid of clouds wants the phone's height, and the thumb
reaches every cell; a wide screen would only shrink the cells); **one sky a
night that follows the real moon**, not a map or levels: the moon's phase
on the player's date sets tonight's field (new moon: a dark 11 x 16 sky of
36 comets; full moon: a moonlit 8 x 10 of 12), the same sky for everyone.
Its own hooks are **no guess ever** (every sky opens with a patch and is
proved solvable from it by a human-style solver), **the lens** (sweeping a
comet cracks it instead of ending the night; three cracks cloud it over),
the **moon log** (this moon's nights round a ring, each at its real phase:
lit if watched, a gold ring if clean; a streak of nights) and the
**catalogue** (every cleared sky's great comet, named and drawn from its
seed, flies across the sky when it clears). **Free watch** plays any of the
four fields any time, with best times; it doesn't count for the moon log.

- **Files (`js/`):** `sky.js` (nights on the local calendar, the moon's age
  and illumination from a known new moon, phase names, lunations, `FIELDS`,
  `fieldFor(day)`, `nightSeed`, `cometOf(seed)` names and looks; pure),
  `logic.js` (neighbours, the solver: knowledge, `step` with rules `clear`,
  `full`, `pair`, `count`, `solve`; `makeSky` (seeded tries until solvable);
  a sky in play: `sweep`, `toggleMark`, `chord`, cracks, win, `hintFor`,
  `toSave` / `fromSave`; pure), `data.js` (teaching hints, the clock),
  `save.js`, `audio.js` (Inkgrid's engine: a puff and glass notes climbing
  ring by ring as open sky floods out, a chime for a mark, breaking glass
  for a crack, a shimmer for a clear, the great comet's whoosh; a song per
  field plus the title), `gfx.js`, `fx.js` (Inkgrid's, with cloud wisps,
  glass shards and falling stars), `board.js` (layout, the night backdrop,
  the hill and dome, cloud sprites, cells, cracks, hints, input, the clear
  and the cloud-over, the moon and comet drawings the screens reuse),
  `ui.js` (DOM screens: title, Free watch, How to play, result, moon log,
  catalogue, menu, settings), `main.js` (fit, loop, keys, the title scene,
  test handle).
- **The moon (`sky.js`):** night 1 is 1 January 2024 on the player's own
  calendar (UTC midnights of the local date, as Lexigrid). The moon's age is
  read at 22:00 UTC of the night from the new moon of 6 Jan 2000 18:14 UTC
  and a 29.530588853-day month (good to well under a day; tested against
  known full and new moons). Illumination under 0.15 is `dark`, under 0.5
  `deep`, under 0.85 `half`, else `moon`. A lunation's nights are those
  sharing `lunation(day)` (29 or 30).
- **No guess (`logic.js`):** the opening is a cell near the middle plus its
  eight neighbours, kept clear of comets. The solver reads only swept
  numbers: `clear` (a number with all its comets known), `full` (as many
  clouds left as comets needed), `pair` (two numbers within two cells that
  share clouds: if a needs `|a only|` more comets than b, a's own clouds are
  comets and b's own are clear; subset cases fall out of it) and `count`
  (comets left in the whole sky). `makeSky` reseeds until the solver clears
  the sky from the opening: about 1.3 tries on a moonlit sky and 4.7 on a
  dark one, under 2 ms. Same seed, same sky everywhere (integer PRNG).
- **Play:** tap a cloud in Sweep mode to sweep it; hold it (0.38 s) or use
  Mark to mark it; tap a number whose marks add up to sweep the rest round
  it (`chord`; a wrong mark cracks). Clear sky floods breadth-first, and the
  clouds puff away ring by ring with a rising note each. Marks are never
  needed to win: sweeping every clear cloud wins. A crack shows the comet,
  shakes, and leaves a crack in the glass; three lose the sky. Tonight's
  sky can be tried again after a loss, but a clean watch needs the first
  try, no cracks and no hints.
- **Hints (`hintFor`):** a wrong mark first; otherwise the solver's first
  deduction from the player's own swept cells and right marks, with why.
  Tap 1 lights the cells (green to sweep, gold to mark, blue the numbers it
  came from) with the text above the tool bar or at the top, away from the
  cells; tap 2 does it. Hints cost the clean watch, nothing else.
- **Layout:** logical width 360, height 600-800 following the screen. HUD
  46 (tonight's moon at its real phase, the sky's name and phase, comets
  left); the field (cells up to 36 px: 31 px for 11 x 16 on a 360 x 640
  phone); the hill (70: three lenses, the tool bar Sweep / Mark / Hint in
  DOM, the clock). The title shows tonight's moon big over the hill and
  dome. A phone held sideways gets the turn-it-upright card.
- **Feel:** each field has its own night (`LOOKS`: darker and starrier for
  darker skies, a galaxy haze, twinkling stars, shooting stars) and cloud
  colour; clouds breathe gently. A clear lights every comet gold nearest the
  last sweep first, then the great comet streaks off the top with
  "CLEAR SKIES!" and falling stars. A cloud-over fills the sky with fog from
  the hill. Music layers with how much clear sky is swept (bass from 22%,
  arpeggio and percussion from 50%, the tune from 80%). Levels measured
  offline: music peaks about 0.22-0.27, a single sweep 0.43, a wide opening
  0.9, a mark 0.43, a crack 0.58, a clear 0.78. Calm effects (or
  `prefers-reduced-motion`) drops the shake, flashes, breathing clouds,
  shooting stars and most particles.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; during a
  sky `kbSetChromeHidden(true)` and `body.playing`. The hidden `#playPing`
  carries `data-kb-play`.
- **Storage:** `localStorage` `cometWatchSave` (nights watched with time and
  clean, tries per night, Free watch bests per field, the catalogue (seed,
  night, field; up to 500), longest streak, settings, mode, hints seen, and
  the sky in progress as seed, field, night and cell states, so a reload
  resumes it; validated by `sanitize` in `save.js`, and `fromSave` drops a
  save that doesn't fit its sky). The old per-tab mute carries over once;
  the old per-tab best times are not carried over.
- **Balance (`scripts/comet-watch-bot.mjs`):** a logician (follows the
  solver) clears every sky with no cracks; steady (a hunch on 4% of moves)
  clears 88-100% with about 0.4-1.1 cracks; sloppy (a hunch a fifth of the
  time) clears 76% of moonlit skies but under 10% of deep and dark ones.
- **Testing:** `node --test scripts/comet-watch.test.mjs` (in the package's
  test script): nights, known moon phases, lunations, fields, names, the
  solver's rules against the truth, skies (seeded, solvable, open start), a
  sky in play, chords and wrong marks, hints, save and resume, the save
  file, the bots. `window.cometWatch` exposes `app`, `S`, `SAVE`, `L`, `A`,
  `V`, `B`, `U`, `SKY`, `persist`, `fit`, `playNight(day)`, `playFree(field,
  seed)`, `resume`, the `open*` screens, `tap(i, mode)`, `follow(n)` (show
  and do n hints) and `solve()` (sweep every clear cloud). Nothing in the
  game uses it.

## Crosstown notes

A crossword drawn as a little town at dusk (`games/crosstown/`, rebuilt in
1.126.0 from Word Search and renamed, the old address redirects; the July
Word Search was one inline page: a 360x540 box under the nav bar, six
categories of fifteen words, random letters, beeps and per-tab best times).
The owner asked for a crossword in its place. The genre is the freeform
crossword (criss-cross); the town, the landmark and the rest are its own.
Shaped apart from the other refreshes (`docs/arcade-refresh.md`, 2a): **held
upright** (a grid over a keyboard is a phone in one hand; the grid gets the
height); **a town that fills in**, not stars or a daily: 32 fixed
neighbourhoods in eight quarters (Harbour, Market, Park, Station, Theatre,
Workshop, School, Observatory Hill), each a crossword whose white squares are
streets and whose empty squares are houses, trees, gardens and ponds. Its own
hooks are **lit streets** (a street right letter by letter lights the lamps at
both its ends and the windows along it; gold if no help, white if a 💡 or ✓
touched it), **crossings** (one letter that finishes two streets) and the
**landmark** (circled squares hold its letters in no order; name it early from
its clue for an early bird, or after every street is lit to finish). **Night
shift** (open once the Harbour is lit) builds a fresh grid from any open
quarter. A letter wheel was considered and turned down (owner asked,
2026-12-19): it is Word Circle's mechanic and the look of the best-known
word-connect apps; the keyboard stays, with Easy streets as the assist.

- **Files (`js/`):** `bank.js` (the clue bank: 44-46 words per quarter, 3-9
  letters, written for this game, family-friendly, no words spelt differently
  in British and American English), `data.js` (`QUARTERS` with looks and
  songs, `specFor`, `SHIFT_SPEC`, `OPEN_AFTER`, `HINTS`), `cross.js` (the
  rules, pure: seeded `rng`, `buildGrid`, numbering, `pickMystery`,
  `neighbourhood(qi, n)`, `shiftPuzzle`, a puzzle in play, `toSave` /
  `fromSave`; tested by `scripts/crosstown.test.mjs`), `audio.js` (Comet
  Watch's engine: wooden taps climbing the scale along a street, a bell per
  lamp, a match strike for the lantern, the clock tower for the landmark; a
  song per quarter plus title and night shift), `gfx.js`, `fx.js` (sparks,
  comic words, motes, paper lanterns rising at the end), `save.js`,
  `board.js` (layout, the town pre-rendered once per puzzle, lamps, windows,
  the landmark tower, tiles, the landmark strip, clue bar, keyboard, input,
  the flow), `ui.js` (DOM screens: title, town map, How to play, result,
  menu, settings), `main.js` (fit, loop, keys, the title's lit CROSS/TOWN
  logo over a row of houses, test handle).
- **Grids (`buildGrid`):** 30 seeded attempts; each places a 5-8 letter word
  across, then repeatedly the word and spot (among the next 14 words) with
  the most crossings, keeping the grid compact and near square, within
  11 x 11. Usual rules: letters agree, no words side by side, nothing on
  either end, every word crosses one already placed. The best attempt by
  words placed, then crossings beyond a tree, then area. Grids are sparse
  (about one crossing per word, as a magazine criss-cross): clues carry
  most of the solving, crossings and the landmark help. The tests check every
  run of letters is exactly a placed word.
- **The town:** `neighbourhood(qi, n)` builds from the quarter's bank with
  `hashStr(id:n)`; words and landmarks of the quarter's earlier grids are put
  last (`pen`), and a landmark never repeats in a quarter. Sizes ramp 7-12
  streets (`specFor`). **Changing the bank or the generator changes every
  grid**, and a saved letter string that no longer fits is dropped by
  `fromSave`; done records keep their counts. A quarter opens when two of
  the one before are lit; neighbourhood n opens when n-1 is lit.
- **The landmark (`pickMystery`):** a bank word not on the grid (and not
  inside or containing a grid word), 4-7 letters, whose letters each get a
  different square, spread over at least three streets. Known letters show
  in the strip under the HUD (sorted, so their order gives nothing away).
  Tap the strip (or 3, /) to type a guess; a wrong one shakes the tower.
  While naming it, a tray of tiles above the clue bar (`drawTray`, hit boxes
  in `LY.tray`) lays out the circled letters found so far in a fixed
  shuffle, '?' for the rest; tap a tile to type it (used ones fade). Once
  every street is lit the tray holds them all, so the anagram is solved
  with the clue in view. It covers the grid's bottom rows, which aren't
  being edited then.
  💡 in landmark mode shows its next letter (named that way it counts as
  "with the lantern"). Grades: 3 early, 2 named, 1 lantern.
- **Play:** tap a square to pick its street, tap it again to turn; the clue
  bar's ‹ › step through clues (unsolved first), tapping its middle turns.
  A full street is checked at once: right locks and lights it, wrong
  wobbles. The cursor moves to the next empty square, and on to the next
  unsolved street. 💡 the right letter in this square (or the street's first
  wrong one); ✓ marks wrong letters in red. 💡 and ✓ are DOM buttons in
  `#topBtns` (`#lanternBtn`, `#checkBtn`, beside music and menu; disabled
  in `hooks.changed` when they can't help), not keys: the keyboard is
  letters and ⌫ only (1 and 2 still work on a real keyboard). Easy streets (a setting) fades
  keys not in the answer.
- **Layout:** logical width 360, height 600-800. HUD 44, landmark strip at
  46 (28 tall), the town from 80 to the clue bar (54) above the keyboard
  (three rows, keys 42-48 tall, letters about 31 wide). Cells up to 40 px,
  29 on a 360 x 640 phone at 11 x 11 (26 on the shortest screen). Hints show over the strip, toasts
  just above the clue bar.
- **Music:** pad and bell; bass from 20% of streets lit, arpeggio and
  percussion from 50%, the tune from 80%. Levels measured offline: music
  peaks about 0.15-0.18, a key tap 0.26, a wrong street 0.34, a lantern
  0.31, a lit street 0.71, the landmark 0.54, the finish 0.77.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; in play
  `kbSetChromeHidden(true)` and `body.playing`. The hidden `#playPing`
  carries `data-kb-play`, clicked when a puzzle starts fresh (not a resume).
- **Storage:** `localStorage` `crosstownSave`: `done` per neighbourhood (gold
  streets, streets, each street's 2 gold / 1 helped, landmark grade, best
  time), night shifts and their gold, totals, settings, hints seen, and
  `games`: every puzzle in play by key (letters, help, landmark, time,
  cursor), so each neighbourhood keeps its letters; `last` is the one played
  last. Validated by `sanitize`. The old per-tab mute carries over once; the
  old best times are not carried over.
- **Balance (`scripts/crosstown-bot.mjs`):** bots that know 85%, 65% and 40%
  of answers (working the rest out once 50-75% of their letters are in) all
  finish every neighbourhood; sharp lights about 88% gold with about 3-5
  lanterns a grid, steady about 65%, sloppy about 40%.
- **Testing:** `node --test scripts/crosstown.test.mjs` (in the package's
  test script): the bank, all 32 grids and 96 night shifts (fit, no stray
  words, connected, numbering, landmarks), seeding, play, crossings, the
  lantern and check, the landmark, save and resume, the save file and
  opening order, the bots. `window.crosstown` exposes `app`, `S`, `SAVE`,
  `X`, `A`, `V`, `B`, `U`, `D`, `persist`, `fit`, `playNb(qi, n)`,
  `playShift(qi, seed)`, `playOn`, the `open*` screens, `type(keys)`,
  `solveWord(wi)` and `solve()`. Nothing in the game uses it.

## Inkgrid notes

A river scroll (`games/inkgrid/`, rebuilt in 1.124.0; the July version was a
pale 360x540 box under the nav bar with the guide link, three bitmap banks
rotated at random so the picture was often sideways, beeps, no music and
per-tab best times in `sessionStorage`). It jumped the refresh queue at the
owner's request. Same file layout as Slide. Shaped apart from the other
refreshes (`docs/arcade-refresh.md`, 2a): **held upright** (a square grid
with its clues wants the phone's width under the thumb, and the scroll sits
above it); **one long scroll, not a map**: five stretches of a river (The
Spring at dawn, The Wood, The Mill, The Town, The Sea at night), each a strip
of four square panels from 8 x 8 to 12 x 12. A stretch unrolls when the one
before it is finished, and all four of its panels open at once. Its own
hooks are **shared edges** (neighbouring panels share a column: a finished
panel's edge is carried into its neighbours as locked squares, so the order
matters) and **the wash** (a finished picture fills with watercolour from the
last square out and comes alive on the scroll). No stars, no daily, no
Easy/Hard: a red **seal** for each panel inked with no hints, and best times.

- **Files (`js/`):** `scroll.js` (the five strips as letter art: a letter is
  ink and names its wash colour, `.` sky, `~` water, `,` land; `INK`,
  `LIGHTS`, `panelRows`; pure, shared with the bank script), `logic.js`
  (clues, `solveLine` (every placement of a line's blocks, by a memoised
  walk), `nextLine`, `lineSolve`, `countSolutions`, `findGivens`, `lineWhy`;
  pure), `bank.js` (generated by `scripts/inkgrid-bank.mjs`, do not edit),
  `puzzle.js` (a panel in play: cells, locks, strokes as undo steps, lines
  matching their clues, crossing their blanks, hints, the save record;
  pure), `data.js` (panels, hints, words), `save.js`, `audio.js` (Slide's
  engine: a brush and a wooden note per inked square, climbing by column; a
  pencil tick for a cross; a plucked chord for a finished line; water and a
  harp for the wash; a seal's thump; a song per stretch plus the title),
  `gfx.js`, `fx.js` (Slide's), `art.js` (the wash, ink outlines, life:
  water shimmer, swaying leaves, drifting smoke, bobbing boats, glowing
  lamps, stars at night; bare paper panels), `board.js` (layout, the scroll
  on its rollers with the panel in play drawn live, the grid and clues,
  strokes, hints, the wash), `ui.js` (DOM screens: title, How to play,
  result with the seal, the scroll of all stretches, menu, settings),
  `main.js` (fit, loop, keys, the title scene, test handle).
- **The art:** each strip is `4H - 3` cells wide; panel p is columns
  `p(H-1)` to `p(H-1) + H - 1`, so panels overlap by one column. Change the
  art in `scroll.js`, then rerun `node scripts/inkgrid-bank.mjs`; it throws
  if a strip is the wrong width or a panel loses its single answer.
- **The bank (`scripts/inkgrid-bank.mjs`):** for each panel, with no edges
  carried, the givens: stalled cells revealed (ink first, seeded) until line
  logic alone finishes the panel, then trimmed so none is spare. 0-4 per
  panel (most need none); rounds and line steps are printed for each.
  Carried edges only add knowledge, so a panel stays line-solvable with them.
- **Strokes (`board.js`):** a stroke takes its action from the first square
  and the mode (Ink: blank or crossed to ink, ink to blank; Cross: blank to
  cross, cross to blank) and locks to the row or column it first moves
  along, filling every square between (fast drags skip none); a bubble
  counts the run. A stroke is one undo step; the crosses a finished line adds
  join it. A line whose ink matches its clue greys its clue and (a setting,
  on by default) crosses its blanks; a clue turns red when its line's ink and
  crosses can no longer fit (`solveLine` returns null). Locked squares
  (givens and carried edges, drawn with a dot; carried ink is bluer) never
  change.
- **Hints (`hintFrom`):** a square that doesn't belong first (crossed ink or
  wrong ink, in reading order, with its row); otherwise the line that settles
  the most squares from the player's own squares, with why (`lineWhy`).
  Tap 1 lights the line and its squares, tap 2 does it. Showing a hint costs
  the panel its seal.
- **Feel:** an inked square squashes in with a spatter and its column's
  note; a finished line pops its clue, plucks its chord and sparkles; a
  finish washes the grid in colour from the last square (`washAt`), the grid
  lines fade, a comic word and paper slips, then the picture lives. Music
  per stretch (`SONGS`) layers with how much of the picture's ink is down
  (bass from 22%, arpeggio and percussion from 50%, the tune from 80%).
  Levels measured offline: music peaks about 0.15-0.17, a square 0.3, five in
  one frame 0.72, a cross 0.3-0.35, a line 0.66, the wash 0.79, a stretch
  0.56. Calm effects (or `prefers-reduced-motion`) drops the shake, the life
  animation and most particles.
- **Layout:** logical width 360, height 600-800 following the screen. HUD 44
  (stretch, panel, clock); the scroll (104-220 tall, the strip panned to the
  panel in play, with a breathing frame on it); the sheet with clues and
  grid (cells up to 36 px; 12 x 12 gets about 23 px on a 360 x 640 phone);
  the tool bar (DOM, 50: Ink / Cross, Undo, Hint). A phone held sideways gets
  the turn-it-upright card.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; during a
  panel `kbSetChromeHidden(true)` and `body.playing`. The hidden `#playPing`
  carries `data-kb-play`.
- **Storage:** `localStorage` `inkgridSave` (best time, solves and seal per
  panel, stretches whose finish was shown, settings, mode, hints seen, and
  the panel in progress as cells and carried edges, so a reload resumes it;
  validated by `sanitize` in `save.js`, which carries over the old per-tab
  `inkgridMuted` once). The old per-tab best times are not carried over.
- **Balance (`scripts/inkgrid-bot.mjs`):** a logician (one line at a time,
  never guessing) seals every panel, fresh or with both edges carried
  (carried edges save 10-25% of its strokes); steady (a hunch on 6% of
  turns) needs about one hint a panel and seals about 60%; sloppy (a hunch a
  third of the time) needs 3-7 and rarely seals.
- **Testing:** `node --test scripts/inkgrid.test.mjs` (in the package's test
  script): `solveLine` against brute force, the strips and shared edges, the
  bank (unique, line-solvable, no spare givens), a panel in play, carried
  edges, hints, the save, progress, the bots. `window.inkgrid` exposes
  `app`, `S`, `SAVE`, `L`, `Pz`, `A`, `V`, `B`, `U`, `BANK`, `STRETCHES`,
  `PANELS`, `persist`, `fit`, `playPanel(s, p)`, `resume`, the `open*`
  screens, `tap(i, mode)`, `follow(n)` (take and do n hints) and `solve()`
  (finish from the answer). Nothing in the game uses it.

## Slide notes

A lantern show (`games/slide/`, rebuilt in 1.123.0; the July version was a
dark 360x540 box under the nav bar with the guide link, three thin pictures,
beeps, no music and per-tab bests in `sessionStorage`). It jumped the refresh
queue at the owner's request. Same file layout as Sudoku. Shaped apart from
the other refreshes (`docs/arcade-refresh.md`, 2a): **held upright** (the
slide wants the phone's width, under the thumb, and the theatre screen fills
the height above it); **a programme, not a map**: five little picture-stories
of four slides each, in order, growing from 3 x 3 to 5 x 5 (a slide opens
once the one before is projected). Its own hooks are **the lantern** (every
tile in its place lights and is projected on the screen above, so you watch
the picture assemble; a solved slide comes alive, and a finished story plays
as a show with captions) and **focus** (each shuffle has an exact par from
IDA*; moves against par give Soft, Clear or Sharp, and the projection is
blurred to match on the title and in the show). No stars, no daily, no
Easy/Hard: the slide's size is the difficulty.

- **Files (`js/`):** `logic.js` (boards, line slides, solvability, the
  Manhattan + linear-conflict heuristic, IDA* `optimal`, weighted A*
  `quick`, `focusFor`; pure), `bank.js` (generated by
  `scripts/slide-bank.mjs`, do not edit), `puzzle.js` (a slide in play: tap,
  what lit and went dark, finished rows and columns, hints, the save record;
  pure), `data.js` (shows, plates, focus thresholds, hints), `art.js` (the
  twenty scenes, painted in a 100 x 100 space with a time argument so they
  animate; `still` caches the picture the tiles are cut from; `fromImage`
  crops a player's photo), `save.js`, `audio.js` (Sudoku's engine: wooden
  clacks, a glass note per tile that climbs the scale in reading order, a
  strum for a finished row or column, the projector and a fanfare for a
  solve, a song per show plus the title), `gfx.js`, `fx.js` (Sudoku's),
  `board.js` (layout, the theatre and projection, the carrier and glass,
  input, peek, hints, the solve), `ui.js` (DOM screens: title, How to play,
  result with focus lenses, programme, show player, lantern room, menu,
  settings), `main.js` (fit, loop, keys, the title and show scenes, test
  handle).
- **Boards (`logic.js`):** tile v belongs at index v-1, 0 is the gap (last
  cell when solved). A tap on any cell in the gap's row or column slides the
  whole line; every tile carried counts as a move, so par (in single tile
  moves) compares fairly. A swipe moves the tile beside the gap the way you
  swiped (`cellFor`); a tap acts on pointerdown when it can, so it feels
  instant, otherwise the release reads as a swipe.
- **The bank (`scripts/slide-bank.mjs`):** seeded random walks of the gap
  (always solvable), each solved by IDA* for an exact par: 80 at 3 x 3 (walks
  of 300, par 18-28), 60 at 4 x 4 (walks of 160, par 38-56), 40 at 5 x 5
  (walks of 62, par 38-58: a full 5 x 5 shuffle is out of reach for an exact
  par and would cost a person hundreds of moves). Scrambles with more than n
  tiles already home are skipped. About two minutes. `SAVE.next` walks each
  size's bank in a seeded shuffled order, lap after lap.
- **Focus (`FOCUS` in `data.js`):** Sharp at `ceil(par * sharp) + slack` moves
  or fewer, Clear at `ceil(par * clear) + slack`, else Soft: 3 x 3 1.5 / 2.6
  / +4, 4 x 4 1.8 / 3.2 / +6, 5 x 5 2.0 / 3.6 / +8. A hint caps the slide at
  Clear. Peeks are free. A slide keeps its best focus and fewest moves.
- **Balance (`scripts/slide-bot.mjs`):** careful (w 1.4) and casual (w 3)
  planners project Sharp every time (1.0-1.5 x par); sloppy (a third of its
  moves random) splits Sharp and Clear (about 2.2 x par); wander (half
  random, someone still learning) gets Clear or Soft (2.5-3.8 x par).
- **Layout:** logical width 360, height 600-800 following the screen. HUD 44
  (show, slide, moves, par, clock); the theatre (curtains, a fringed
  valance, the screen up to 272 px square, clear of the curtains, a beam with dust from the
  lantern); the carrier (344 square, 10 px wooden frame with brass corners,
  the glass 324); the tool bar (DOM, 50 tall: Hold to peek, Numbers, Hint).
  A phone held sideways gets the turn-it-upright card.
- **Feel:** a tile lighting gets a glint across its glass, sparks, and its
  note; a finished row or column strums; a solve closes the gaps, fades in
  the last piece, then the scene animates on the glass and the screen with
  "PROJECTED!" and paper slips. Blur uses the canvas `filter` where there is
  one, else the screen shrunk and drawn back up. Music layers with how much
  of the picture is lit (bass from 22%, arpeggio and percussion from 50%,
  the tune from 80%). Levels measured offline: music peaks about 0.22-0.29,
  a single slide 0.31, three in a line 0.76, a lit tile 0.57, a line 0.46,
  a solve 0.79. Calm effects (or `prefers-reduced-motion`) drops the shake,
  projector flicker, dust and most particles.
- **The lantern room:** any projected slide at 3, 4 or 5, or a photo the
  player picks (cropped square into a canvas, kept only for the visit,
  never saved or sent). Room plays don't touch the programme.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; during a
  slide `kbSetChromeHidden(true)` and `body.playing`. The hidden `#playPing`
  carries `data-kb-play`.
- **Storage:** `localStorage` `slideSave` (focus, best moves and time and
  solves per slide, shows watched, the bank walk, settings, hints seen, and
  the slide in progress as plate, size, bank index and tiles, so a reload
  resumes it; validated by `sanitize` in `save.js`, which carries over the
  old per-tab `slideMuted` once). The old per-tab bests are not carried over.
- **Testing:** `node --test scripts/slide.test.mjs` (in the package's test
  script): rules, solvability, line slides, the heuristic is admissible and
  IDA* optimal, the quick solver, the bank (valid, unique, exact par on every
  3 x 3), a slide in play, hints, focus, the programme tables, the save, the
  bots. `window.slide` exposes `app`, `S`, `SAVE`, `L`, `Pz`, `A`, `V`, `B`,
  `U`, `BANK`, `PLATES`, `SHOWS`, `persist`, `fit`, `playPlate(i, idx)`,
  `playRoom(art, n)`, `resume`, the `open*` screens, `tap(i)`, `solve(n, w)`
  (the quick solver's next n taps) and `best()` (the optimal line). Nothing in
  the game uses it.

## Crate Stack notes

A cargo tower on a quay (`games/crate-stack/`, rebuilt in 1.116.0; the July
version was a letterboxed pale box under the nav bar: three near-identical
tan rectangles that slid and were sliced off where they overhung, beeps, no
music, Easy/Hard and a per-tab best). It jumped the refresh queue at the
owner's request. Same file layout as Garden Snake. Original crane, cargo,
names, art and music; nothing is sliced off (that is the genre's best-known
mechanic) and the crane runs a trolley along a jib rather than swinging a
crate on a rope. Shaped apart from the other refreshes
(`docs/arcade-refresh.md`, 2a): **held upright** (a tower needs height, and
one thumb taps); **one tower per run**, no levels, map or stars, climbing
through four bands of sky (The Quay, Over the Roofs, The Cloud Line, Star
Freight), each with its own palette and key. Its own mechanic is **real
balance**: crates of different sizes and weights, overhangs allowed, and
the tower stands while the weight above every joint sits over where the two
crates touch. The reasons to come back are **Shapes** (ten named towers to
build, each won once: the Needle, Staircase, Zigzag, Lean-to, Ledge,
Mushroom, Piano on Top, Knife Edge, Storm Stack, Among the Stars), a best
score and tallest tower, and **the skyline**: your last towers and your best
stand on the quay on the title screen, as you built them. No Easy/Hard: the
trolley speeds up with height (capped) and wind joins from the Cloud Line.

- **Files (`js/`):** `data.js` (every tuning table: the stage, `CRANE`,
  `CARGO`, `PLINTH`, `BANDS`, `SWAY`, scoring, `SHAPES`, `HINTS`; pure),
  `tower.js` (the rules: the trolley, the queue of cargo, falling, landing,
  the statics, sway, wind, scoring, shapes, `predict`; pure, tested by
  `scripts/crate-stack.test.mjs`), `audio.js` (synth: a landing per
  material, the snug chime up a pentatonic scale, creaks, splashes, the
  topple, wind, gulls; a dockside stomp with layers and a key per band),
  `gfx.js`, `fx.js` (adds dust, splinters, spray, wind streaks), `art.js`
  (seven cargo crates with faces for the top crate and the one on the hook,
  the plinth, the climbing crane and its windsock, gulls, `drawTower`),
  `scenery.js` (the sky blended through the bands, sun and moon, stars, the
  far town cached once per scale in a day and a night copy, the steamer,
  clouds, the quay and harbour), `save.js`, `world.js` (runs a tower, turns
  events into sound, pictures and hints; camera, HUD, the weak-joint marker,
  the topple; the title's skyline), `ui.js` (DOM screens: title, Shapes,
  pause, settings, result with a picture of your tower), `main.js` (layout,
  loop, input, test handle).
- **Rules (`tower.js`):** fixed 1/120 s step. `newRun({seed})`, then
  `drop(r)` and `step(r)`; read and clear `r.events` (`hook`, `drop`,
  `land`, `overboard`, `topple`, `band`, `shape`, `windWarn`, `gust`,
  `calm`, `end`). Crate 0 is the stone plinth; x is a crate's centre at
  rest, y its bottom above the quay. The jib climbs with the tower, so every
  crate falls the same `CRANE.gap` (about 0.31 s). On landing the crate's
  place is its release x less the sway at the top (`swayAt`). Its own middle
  must be over the crate below, or it goes **overboard** (one of `LIVES`,
  3). Then every joint is checked (`joints`): the centre of mass of crates
  j..top against the overlap of crates j and j-1, as a margin (1 centred, 0
  at the edge); any below 0 **topples** the tower from the lowest such joint
  and ends the run (`r.toppled` keeps the tower as it stood, for the result
  and the skyline). A drop within `SNUG` px of the centre below snaps true
  and builds the streak (x2 from 3, x3 from 6, x4 from 10); an overhang of
  `DARING` of the crate's own width scores extra; a band reached pays
  `PTS.band`.
- **Sway and wind:** the top is a damped spring (`SWAY`), kicked by
  off-centre and heavy landings, damped less while the weakest joint is
  near its edge, plus a small idle sway on tall towers; capped at
  `SWAY.max` px. From the Cloud Line the wind warns for `WIND_WARN` s (the
  windsock fills and flaps), then a gust pushes falling crates sideways and
  the tower with them; a dotted line from the hook shows where it would
  carry the crate. The trolley's speed is `CRANE.v0` plus `perCrate` a
  crate, capped at `vMax`, and its travel covers the whole jib.
- **Cargo (`CARGO`):** tea chest, orange crate, wool bale (light, wide),
  fish box (flat), iron box (heavy, narrow; from the roofs), piano crate
  (heavy, widest; from the clouds), lamp crate (light, glows at night; at
  the stars). `nextCargo` weights them, never sends three alike or three
  heavy in a row, and the HUD shows the next one.
- **Balance (`scripts/crate-stack-bot.mjs`):** bots plan each drop by
  looking ahead with `predict` (or, sloppy, at where the top is now),
  then let go with a timing error (`sigma`); good bots lean the next crate
  against a weak joint. `node --no-warnings scripts/crate-stack-bot.mjs 10`:
  sharp reaches the 140-crate cap every time, good about 70 (35-120), fair
  about 45, sloppy about 20. `forward(r, n)` plays a run on to n crates and
  loads in the page, for screenshots.
- **Music:** a dockside stomp in 4/4 (`SONGS`, a key per band, 100 bpm plus
  6 a band): bass and a foot stomp and clap always; squeezebox off-beat
  chords from the first snug or the roofs; the whistle tune at x2; steel
  bells at x3; tambourine and the whistle an octave up at x4. Levels
  measured offline: music peaks about 0.25, landings 0.3-0.5, the band
  fanfare, overboard and topple 0.6-0.8.
- **Input:** tap anywhere (pointerdown); Space / Enter / Down drop, P /
  Escape pause, M mute. A phone held sideways gets the turn-it-upright card
  and pauses.
- **Layout:** logical width 360, height 600-780 following the screen
  (fixed during a run). The quay starts `QUAY_FROM_BOTTOM` above the bottom;
  once tall, the camera keeps the tower's top at `TOP_SCREEN_Y` (330), so
  the jib rides about 140 px below the HUD and the tower fills the rest. HUD
  strip (`HUD_H`, 58): score and best, crates, spares; under it the next
  crate and the snug badge.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`,
  `data-guide="off"`); every play button calls `kbEnterFullscreen`; during
  a run `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `crateStackSave` (best, tallest, runs,
  totals, shapes won, the last five towers and the best tower as
  `[x, cargo index]` per crate, settings, hints seen; validated by
  `sanitize` in `save.js`, which carries over the old `crateStackMuted`
  session key once; the old per-tab bests scored a different game and are
  not carried).
- **Testing:** `node --test scripts/crate-stack.test.mjs` (in the package's
  test script). `window.crateStack` exposes `app`, `S` (`S.r` is the rules'
  run), `SAVE`, `Rules`, `A`, `V`, `CARGO`, `SHAPES`, `begin`, `openTitle`,
  `openShapes`, `showScreen`, `pauseGame`, `resumeGame`, `persist`, `tap`,
  `update`. Nothing in the game uses it.

## Brick Breaker notes

A festival night of firework crates (`games/brick-breaker/`, rebuilt in
1.117.0; the July version was a letterboxed 360x540 box under the nav bar:
one wall of flat rectangles, beeps, no music, no power-ups, Easy/Hard and a
per-tab best). Same file layout as Crate Stack. Flag: brick-breaker
classics. Its crates, fuses, charms, characters, towns, wall layouts and
music are its own. Shaped apart from the other refreshes
(`docs/arcade-refresh.md`, 2a): **held upright** (the ember needs room to
fall, and one thumb steers); **one night per run**, twenty hand-made walls
through four towns (Harbour Fair, Lantern Lane, Hill Fort, Starfall Park),
ending in a finale. Its structure is a **roguelite run**: after every
second wall a stall offers **three charms, pick one** for the rest of the
night (no other refresh does this). The reasons to come back are **charms
unlocked by feats** (the Charm Hall), the furthest wall, a best score, and
the **Encore** night after your first win (mirrored walls, twine for paper
in a pattern, faster embers). Its own mechanic is **fuses**: fuse crates
blast their four neighbours when they break and light any fuse beside them,
so lines of fuses chain; iron only breaks to a blast. No Easy/Hard: the
ember speeds up wall by wall (capped), and the Encore is the hard mode.

- **Files (`js/`):** `data.js` (every tuning table: the stage, `EMBER`,
  `BOARD`, `CRATES`, `LAST`, `HEAT`, `GIFTS`, `CHARMS`, `PTS`, `TOWNS`,
  `WALLS`, `HINTS`; pure), `rules.js` (the rules: serving and launching,
  the ember's physics, crates, fuses and blasts, heat, gifts, the candle,
  the wick, lives, clearing, charms; pure, tested by
  `scripts/brick-breaker.test.mjs`), `audio.js` (synth: the board's knock,
  paper, twine, pots, iron, fuses, blasts, gifts, the falling whistle; a
  fairground waltz with layers and a key per town), `gfx.js`, `fx.js`
  (adds paper scraps, pot shards, smoke, firework shells and rockets),
  `art.js` (the six crates, fuse cords, Wick and the board, the ember and
  its trail, gifts, candle sparks), `scenery.js` (each town's sky, stars and
  moon, a skyline cached once per town and scale, bunting, the crowd, the
  rails' fairground bulbs), `save.js`, `world.js` (runs a night, turns
  events into sound, pictures and hints; HUD, wall banner, the title's
  rockets and Wick keeping an ember up), `ui.js` (DOM screens: title, Charm
  Hall, the stall, pause, settings, the end of the night), `main.js`
  (layout, loop, input, test handle).
- **Rules (`rules.js`):** fixed 1/120 s step. `newRun({seed, H, encore,
  wall, charms})`, then `setBoard(r, x)`, `launch(r)` and `step(r)`; read
  and clear `r.events` (`wall`, `launch`, `rail`, `board`, `hit`,
  `clank`, `break`, `fuse`, `blast`, `drop`, `gift`, `miss`, `candle`,
  `stick`, `powerEnd`, `fall`, `lost`, `heat`, `net`, `wick`, `wickEnd`,
  `clear`, `charm`, `end`). A 9 x 12 grid; `layout(i)` gives wall i
  (mirrored on odd encores). The ember bounces off the rails, the board
  (angle by where it lands, up to `maxBounce`) and the crate it overlaps
  most; it never runs flatter than `minAngle`, and after `stale` s without
  a break or a board touch its bounces wander a little, so it can't loop.
  Speed is `speed0` plus `perWall` a wall (to `wallCap`), plus a rally that
  grows with board touches, never past `cap`. Crates: paper 1 hit, twine
  2, pot 3, iron (only blasts), fuse (blasts after `FUSE_DELAY`; Star Fuse
  adds the corners), gift (always drops one). When `LAST.n` crates are left
  a wick on the top rail burns for `LAST.t` s and then they go up on their
  own, so nobody hunts the last crate. Wall bonus `PTS.wall + perWall * i`,
  plus `flawless`.
- **Heat:** each break adds 1 heat (a blast 0.5); each board touch keeps
  `HEAT.keep` of it (Warm Hands: `keepHands`). Hot (5) doubles points;
  Blaze (12) trebles them and the ember burns through one-hit crates
  without turning. The music adds a layer at Hot, Blaze and with three
  embers.
- **Gifts (`GIFTS`):** Long board, Three embers (cap `maxEmbers`), Sticky
  board (the ember waits; it goes after `catchHold` s), Roman candle,
  Slow match, Spare ember (rare). `GIFT.chance` a break, doubled per Lucky
  Wrap.
- **Charms (`CHARMS`):** six from the start (Long Board, Lucky Wrap, Star
  Fuse, Warm Hands, Long Wick, Spare Ember) and four by feat: Heavy Ember
  (reach Lantern Lane), Safety Net (a flawless wall), Lodestone (25 gifts
  caught, over any nights), Sparkler (a chain of six fuses). The stall
  comes after walls 2, 4, ... 18 (`stallAfter`); `charmsOffered` draws
  three unlocked charms not at their `max`.
- **Balance (`scripts/brick-breaker-bot.mjs`):** bots predict where the
  lowest falling ember meets the board (`landingX`) and aim it at what is
  left; skill is how often they look, a normal error that grows with speed
  and sideways motion, and lapses. `node --no-warnings
  scripts/brick-breaker-bot.mjs 8`: sharp and good finish the night every
  time (about 16 minutes), fair about half (5/8), sloppy reaches wall 3;
  in the Encore good finishes 7/8, fair reaches wall 2-3. Add `walls` for
  each wall's clear time with the sharp bot (30-130 s; Gatehouse is the
  slowest).
- **Music:** a fairground waltz in 3/4 (`SONGS`, a key and chords per town,
  138 bpm rising a little each wall): tuba-ish bass on one and organ
  chords on two and three, always; the glockenspiel tune at Hot or with
  three embers; a calliope counter-line and tambourine at Blaze; the tune
  an octave up and a twinkle at the top. Levels measured offline: music
  peaks about 0.19, breaks and the board 0.2-0.3, blasts, gifts and the
  falling whistle 0.25-0.5, the clear 0.75. Don't send noise bursts into
  the reverb: the convolver turns their onset into a spike (the falling
  whistle measured 1.7 before that was taken out).
- **Input:** drag anywhere and the board follows the drag, 1.25x (so the
  thumb never covers it); let go to launch a held ember. A mouse steers by
  hovering and launches on click; arrows or A/D steer, Space / Enter / Up
  launch, P / Escape pause, M mute. A phone held sideways gets the
  turn-it-upright card and pauses.
- **Layout:** logical width 360, height 600-780 following the screen
  (fixed during a run). HUD strip (`HUD_H`, 58): score, embers, the wall
  and town, the heat bar. Crates from `WALL_TOP`, the board
  `BOARD_FROM_BOTTOM` above the bottom with Wick under it.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`);
  every play button calls `kbEnterFullscreen`; during a night
  `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `brickBreakerSave` (best, Encore best,
  furthest wall, nights, wins, crates and gifts over all nights, feats, the
  night in progress, kept at the start of each wall for Carry on; settings,
  hints seen; validated by `sanitize` in `save.js`, which carries over the
  old `brickBreakerMuted` session key once; the old per-tab Easy/Hard bests
  scored a different game and are not carried).
- **Testing:** `node --test scripts/brick-breaker.test.mjs` (in the
  package's test script). `window.brickBreaker` exposes `app`, `S` (`S.r`
  is the rules' run), `SAVE`, `Rules`, `A`, `V`, `CHARMS`, `WALLS`,
  `begin`, `openTitle`, `openHall`, `showScreen`, `pauseGame`,
  `resumeGame`, `persist`, `update`, `aim`, `letGo`, `fit`. Nothing in the
  game uses it.

## Air Hockey notes

A league of five rivals (`games/air-hockey/`, rebuilt in 1.121.0; the July
version was best of 7 against "CPU" on a flat teal box letterboxed under the
nav bar, Easy or Hard, beeps for every sound, no music, a per-tab win count).
Same file layout as Brick Breaker. Original rivals, tables, names, art and
music. Shaped apart from the other refreshes (`docs/arcade-refresh.md`, 2a):
**held upright** (the table is long, your thumb plays from the bottom end and
the rival leans over the far one); a **league season** with a live standings
table: you and five rivals play everyone once, the other rivals' games are
simulated, three points for a win and one for a draw (no other game has a
league); topping the table wins the tier's **cup and promotion** (Bronze,
Silver, Gold, Diamond, where every rival is sharper). Each rival has a
personality and a **home table with a twist**. Its own mechanic is **curl**: a
glancing swipe spins the puck and its path bends, which the AI never
predicts. The reasons to come back are the cups, head-to-head records with
each rival, and bests (fastest hit, longest rally). No Easy/Hard: the tiers
are the difficulty. Matches are two minutes (first-to-N ran long when both
sides defended well), so draws happen and count.

- **Files (`js/`):** `data.js` (every tuning table: the table's size,
  `PUCK`, `MALLET`, `GOAL`, `CURL`, `TABLES`, the twists, `RIVALS` with
  looks and AI, `TIERS`, `aiFor`, `PTS`, `HINTS`; pure), `rules.js` (a match:
  physics, curl, twists, goals, serving, the clock and the AI; pure, tested
  by `scripts/air-hockey.test.mjs`), `league.js` (fixtures, simulated
  games, standings; pure), `audio.js` (synth: clacks pitched by the hit's
  speed, rails, posts, bollards, gates, the curl whistle, horn and crowd; a
  disco groove per table with layers), `gfx.js`, `fx.js` (shared with Brick
  Breaker, plus `confettiAt`), `art.js` (mallets, the puck and its stripe,
  the rivals' rig and portraits for the DOM), `scenery.js` (each hall and
  table cached once per size; bulbs, the turntable, the gates), `save.js`,
  `world.js` (runs a match, turns events into sound, pictures and hints;
  HUD; the title's rival-against-rival demo), `ui.js` (DOM screens),
  `main.js` (layout, loop, input, test handle).
- **Rules (`rules.js`):** fixed 1/240 s step, table coordinates (320 x 500
  surface, origin top-left; you are index 0 at the bottom). `newMatch({table,
  ai: [you, rival], seed, time})`, then `setTarget(m, x, y)` and `step(m)`;
  read and clear `m.events` (`serve`, `hit`, `wall`, `post`, `bump`, `gate`,
  `tick`, `goal`, `over`). Mallets move towards their targets at a capped
  speed and can't cross the centre line. A hit reflects the puck off the
  moving mallet (`HIT.e` 0.6, so a still mallet blocks rather than returns a
  smash), with a minimum speed and `PUCK.max`. Curl: the part of the mallet's
  motion across the puck sets `spin` (rad/s the velocity turns), which fades
  and halves and flips off a rail. A puck at rest in a goal mouth trickles
  in. A defender's touch that leaves the puck still heading in is a
  deflection: the goal is the shooter's, and only an untouched-since puck
  counts as an own goal.
- **Tables (`TABLES`):** The Pier Arcade (plain), Dockside Shed (two
  bollards on the halfway line that give back more than they take), The
  Glasshouse (springy side rails), The Big Top (a turntable in the middle
  that spins any puck crossing it, reversing every 6 s), Lighthouse Loft
  (a gate sliding across each goal, half a cycle apart).
- **AI (`aiThink`):** it sees the puck `react` seconds late, projects it
  `predict` ahead (reading `banks` rails), and guards an arc round its goal
  on the line to where the puck will be (`cover` blends that line with
  just following the puck). It strikes a puck on its side that is slow or
  not flying at it, from behind it, aimed by `style` (straight, bank off a
  rail, or curl), after a feint of up to `wait`. Every move but a strike
  keeps clear of a puck that is nearer its goal than the mallet (sweeping
  through it would knock it in); a puck too deep to get behind is swiped
  out sideways. Rivals: Dot (keeper, little reach), Bruno (charges to the
  centre line, hard, leaves gaps), Lark (banks), Mimi (feints and curls),
  Vex (all of it). `aiFor(rival, tier)` sharpens them per tier, capped by
  `AI_CAP`.
- **League (`league.js`):** circle-method fixtures, reordered so you meet the
  rivals in order (Dot first, Vex last), at their tables. Other games are
  Poisson goals from the rivals' `power`. Standings: points, goal
  difference, goals scored. Leaving a league match mid-game is a 3-0 loss.
- **Balance (`scripts/air-hockey-bot.mjs`):** the bots are the same AI with
  a player's skill (`node --no-warnings scripts/air-hockey-bot.mjs 2
  sharp,good,fair,sloppy`). Good wins the Bronze League and finishes about
  2nd in Diamond; fair wins or comes 2nd in Bronze; sloppy is mid-table in
  Bronze and bottom in Gold and Diamond. Bruno's games are the high-scoring
  ones, Lark's and Vex's the tight ones.
- **Music:** a four-on-the-floor groove per table (`SONGS`: key, tempo,
  chords and bass figure): kick, octave bass and soft chords; hats and claps
  from layer 1; an arpeggio at 2; the lead hook and open hats at 3. Layers
  come from the rally (one per five hits) plus one in the last twenty
  seconds. Levels measured offline: music peaks about 0.2, hits 0.3-0.5,
  goal horns and the result stinger about 0.6.
- **Input:** drag anywhere: the mallet follows the finger, held 34 px above
  it so the thumb never hides it (a mouse moves it directly). Coalesced
  pointer events keep a fast swipe's speed. P / Escape pause, M mute. A
  phone held sideways gets the turn-it-upright card and pauses.
- **Layout:** logical width 360, height 624-800 following the screen (fixed
  during a match). HUD strip 50, then the rival's room (30-150, the rival
  scaled to fit), the table (fixed size, so play is the same on every
  screen), and the floor.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`);
  every play button calls `kbEnterFullscreen`; during a match
  `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `airHockeySave` (tier, cups per tier, seasons,
  the season in progress, head-to-head per rival, totals, bests, settings,
  hints seen; validated by `sanitize` in `save.js`, which carries over the
  old `airHockeyMuted` session key once; the old per-tab Easy/Hard win counts
  are not carried).
- **Testing:** `node --test scripts/air-hockey.test.mjs` (in the package's
  test script). `window.airHockey` exposes `app`, `S` (`S.m` is the rules'
  match), `SAVE`, `Rules`, `League`, `A`, `V`, `L()`, `RIVALS`, `TABLES`,
  `begin`, `openTitle`, `openLeague`, `showScreen`, `pauseGame`,
  `resumeGame`, `persist`, `update`, `aim`, `fit`. Nothing in the game uses
  it.

## Chop Stall notes

A street-food stall at a night market (`games/chop-stall/`, new in 1.122.0
in place of Slice Master, which shared a well-known game's name and loop;
`/games/slice-master` redirects here; see `docs/decisions.md`, 2026-12-12).
Same file layout as Air Hockey. Original stall, dishes, art and music; no
bombs, no juice splashed on the background and no dojo, so it stays clear of
the best-known fruit-slicing game. Shaped apart from the other refreshes
(`docs/arcade-refresh.md`, 2a): **held upright** (one thumb swipes, the
tickets need the width across the top and the throws need height); **one
night per play** (100 s of service, no levels or stars), at one of four
markets in turn (Lantern Lane, Harbour Steps, Temple Row, Rooftop Bazaar:
sky, awning and song). Its own mechanic is **cutting to order**: each ticket
line says SLICE (one cut), DICE (three cuts before the pieces land; time
slows on it after the first, so you zig-zag) or TAP (catch an egg whole;
cutting it cracks it), and chopping anything no ticket wants is waste. The
reason to come back is **the menu**: fame (every coin you have ever taken)
adds dishes, twelve in all, and serving a dish thirty times masters it (half
as much again). No Easy/Hard: the menu growing is the difficulty.

- **Files (`js/`):** `data.js` (every tuning table: layout, `ING`, `CUTS`,
  `DISHES` with their fame, `MASTER`, `NIGHT` pace, `PAY`, `HINTS`; pure),
  `rules.js` (a night: tickets, throws, cutting, dicing, eggs, waste, pay,
  closing; pure and seeded, tested by `scripts/chop-stall.test.mjs`),
  `art.js` (each ingredient's outline, whole look and cross-section, drawn
  in code; a cut piece is the section clipped by its half-planes),
  `scenery.js` (the market cached once per size and market; lights and
  lanterns that pulse to the music's beat; the rail), `audio.js` (synth
  effects; a groove per market with layers), `fx.js`, `gfx.js` (shared with
  Air Hockey), `save.js`, `world.js` (runs a night, events into sound,
  pictures and hints; tickets, trail, HUD; the title's backdrop), `ui.js`
  (DOM screens), `main.js` (layout, loop, input, test handle).
- **Cutting (`rules.js`):** fixed 1/120 s step, logical coordinates (360
  wide). A swipe is fed as segments (`cutSegment`, every coalesced pointer
  sample); slower than `MIN_SPEED` (380 px/s) it doesn't cut. A piece is the
  ingredient's outline in its own space cut by half-planes `[nx, ny, d]`;
  `pieceGeom` samples the outline (`ING[].ext` for long shapes) for the
  piece's centre, size and share. The cut follows the swipe's line, kept
  off the very edge so both pieces are worth having; new pieces get a 0.12 s
  cooldown so one swipe can't cut them twice. Everything thrown up is a
  "lot": its first cut decides what it is for (the most urgent open ticket
  line that wants that ingredient, else waste). A slice serves at once; a
  dice serves at three cuts across its pieces, and every cut restarts its
  slow time (`NIGHT.hang` at `hangG` gravity); a dice that lands short frees
  its line again. Eggs are caught by `tap`. Served pieces fly to the ticket
  line and count when they land. Several good serves in one swipe pay
  `PAY.chain`.
- **A night (`NIGHT`):** up to three tickets on the rail, a new one 1.2-3 s
  after a slot empties; slices only for the first 12 s; patience
  `max(14, 22 - 0.08 t)` plus 3 s a line; gold tickets after 30 s (short
  patience, triple tip); throws aimed so nothing peaks above `APEX_MIN`
  (under the tickets), 62% of them something a ticket needs; volleys grow
  and quicken, with a late rush in the last 25 s, all capped. Three
  walk-offs shut the stall early (takings still count). Pay: 4 a slice, 7 a
  dice, 5 an egg, times 1.5 for a mastered dish, a tip of up to 10 for
  speed, and 2 off for waste.
- **Balance (`scripts/chop-stall-bot.mjs`):** bots swipe at things near the
  top of their arc through the pure rules (`node --no-warnings
  scripts/chop-stall-bot.mjs 8`). Good and fair take about 550-700 a night
  on any menu with no walk-offs; sloppy (slow, misreads a third of the
  time) takes about 500 on the first menu and is shut early on most nights
  with the full menu. The first new dish comes after a night, the last after
  roughly eight for a fair player.
- **Music:** a groove per market (`SONGS`: root, tempo, bass figure, hook):
  bass, kick, snare and shaker; the hook from 15 s; arpeggios in the rush;
  a counter-line while a chain is hot. The menus get a quiet version.
- **Input:** swipe anywhere to cut; a tap (pointer down) on an egg catches
  it. Coalesced pointer events keep a fast swipe's whole path. P / Escape
  pause, M mute. A phone held sideways gets the turn-it-upright card and
  pauses.
- **Layout:** logical width 360, height 620-800 following the screen (fixed
  during a night). The awning across the top (mute and pause sit on it), the
  rail and tickets from y 40, the lane, and the counter (124) with the HUD:
  takings, the clock and three bowls for walk-offs.
- **Chrome:** portrait fullscreen like Hoops (`data-fullscreen="portrait"`);
  every play button calls `kbEnterFullscreen`; during a night
  `kbSetChromeHidden(true)` and `body.playing`.
- **Storage:** `localStorage` `chopStallSave` (fame, nights, served per dish,
  bests, totals, settings, hints seen; validated by `sanitize` in `save.js`,
  which carries over the old `sliceMasterMuted` session key once; Slice
  Master's per-tab bests are not carried).
- **Testing:** `node --test scripts/chop-stall.test.mjs` (in the package's
  test script). `window.chopStall` exposes `app`, `S` (`S.n` is the rules'
  night), `SAVE`, `Rules`, `A`, `V`, `DISHES`, `begin`, `openTitle`,
  `openMenu`, `showScreen`, `pauseGame`, `resumeGame`, `persist`, `update`,
  `fit`, `pointerDown`, `pointerMove`, `pointerUp`. Nothing in the game uses
  it.

## Fuseblock notes

A blast-and-dodge descent (`games/fuseblock/`, rebuilt in 1.120.0; the July
version was a letterboxed 360x540 box under the nav bar: flat brown tiles,
blob characters labelled with their tier, a random checkerboard with the
exit hidden under a brick, letter power-ups, beeps and a per-tab best).
Same file layout as Brick Breaker. Flag: the bomb-arena classics. Nothing of
theirs: no door under a brick, no letter or icon power-ups, no bomber
characters, no level layouts; the hero is Pip, a sapper in a hard hat with
a red scarf, and the setting is a mine. Shaped apart from the other
refreshes (`docs/arcade-refresh.md`, 2a): **landscape** (the arena is a
wide 15 x 11 grid, and both thumbs are busy: a stick on the left, the charge
button on the right, with the arena between them); **one descent through
four seams**, each three hand-made chambers and a boss, then the endless
Deep; no level map or stars. Its own mechanics are **boulders** (a blast
sends them rolling; they flatten critters for double points and can hurt
Pip) and **the crew**: twelve miners are trapped, one in each normal
chamber; blast one free and reach them and they join **the camp** for good
and lend their kit to later descents (one slot, two once six are home). The
other reasons to come back are **shaft stops** (beating a seam's boss lets
you start the next seam, with a little more gear), a best score and the
deepest chamber. No Easy/Hard: the seams ramp.

- **Files (`js/`):** `data.js` (every table: Pip, charges, gear, critters,
  bosses, the crew, seams, the sixteen chambers as maps, the Deep's shapes,
  hints; pure), `rules.js` (the whole game: chambers and the Deep's
  generator, Pip's movement with corner assist, charges, blasts and
  chains, rubble, boulders, critters, bosses, falling rocks, pickups, the
  crew, the lift; `danger()` for the bots; pure, tested by
  `scripts/fuseblock.test.mjs`), `audio.js` (synth, sfx, a work song per
  seam with layers), `gfx.js`, `fx.js`, `art.js` (the miner rig shared by
  Pip and the crew, five critters, four bosses, charges, boulders, rubble,
  ore, gear icons, the lift), `scenery.js` (seam palettes, the cave
  backdrop and the board layer cached per chamber, rubble sprites, the
  title's camp with the mountain cut away to show the seams reached),
  `save.js`, `world.js` (runs a descent, turns events into sound, pictures,
  hints and toasts; draws the chamber y-sorted, the flames and the HUD),
  `ui.js` (DOM screens: title, shaft stops, camp, settings, pause, result),
  `main.js` (layout, loop, input, test handle).
- **Rules (`rules.js`):** fixed 1/120 s step. `newRun({seed, seam, kit,
  rescued})`, `setInput(r, x, y)`, `place(r)`, `detonate(r)`, `step(r)`;
  read `r.events`. Pip moves on the grid with corner assist (`PIP.assist`)
  and can step off a charge just dropped but not back on. A charge goes
  after `CHARGE.fuse` (Ash's kit: `quickFuse`), its fire runs `range` cells
  each way, stops at rock, the first rubble (which breaks) or a charge
  (which goes `CHARGE.chain` later), and shoves the first boulder it meets.
  A boulder rolls until something stops it, crushing critters (x2 points)
  and hurting Pip; one with nowhere to roll cracks, and a second blast
  breaks it, so a boulder never seals a chamber for good. Nothing rolls or
  lands on the lift. Rubble may hide gear (`GEAR_N` a chamber), ore or the
  miner. The lift opens when every critter (and the boss) is gone. A lost
  lamp sends Pip back at the cell nearest the start with no critter close
  by (`respawnAt`); the chamber keeps its state. Beating a boss gives a
  lamp back.
- **Gear (`GEAR`):** charge, range, boots, shove (walk into a charge to
  send it sliding), plunger (charges wait for the blue button; a forgotten
  one goes after `heldMax`), hard hat (takes one hit). Gear lying in a
  later blast burns.
- **Critters (`CRITTERS`):** Grubble (wanders), Skitter (rears up when it
  sees Pip down a clear line, then dashes until it bonks), Borer (tunnels
  through rubble, harmless and out of reach while inside it; shaking stones
  give it away), Glowmoth (flies over rock, out of reach both ways there;
  drawn to a lit fuse, so a charge lures it down), Fizzler (drops sparks:
  small charges of its own). Multi-kills in one blast score more (`MULTI`).
- **Bosses (`BOSSES`):** Rumblejaw (burrows under Pip; cracks warn where
  it surfaces; hit it while it's up), The Old Drill (charges down a striped
  lane; blasts only hurt it once it has crashed into rock), Queen Glowmoth
  (flies over everything laying sparks; catch her over floor), Cinderking
  (stomps; rocks fall where shadows grow, some as boulders to roll into
  him). Brindle's kit doubles blast damage to bosses.
- **Chambers:** 15 x 11 strings in `CHAMBERS` (`#` rock, `+` rubble, `o`
  boulder, `c` the miner in rubble, `P`, `L` lift, `B` boss, `gsbmf`
  critters). The tests check every map: walled, lift and miner reachable
  with the rubble gone, room to move at the start. Critters start well away
  from Pip, and none that can see or fly starts in Pip's row or column. The
  Deep (`chamberMap` past 16) builds a chamber from `DEEP_SHAPES` and the
  seed, places no boulder that would cut part of it off, and gets more
  critters as it goes; the tests check its connectivity over many seeds.
- **Balance (`scripts/fuseblock-bot.mjs`):** bots plan with `danger()`
  (when fire reaches each cell, through chains), keep a berth from critters
  counted in steps a critter could actually take, drop a charge only with a
  way out, and otherwise go for pickups, the miner, the lift or a spot to
  hit something. Skill is how often they look, their fire margin, berth and
  lapses (`sharp`, `good`, `fair`, `sloppy`; seeded). `node --no-warnings
  scripts/fuseblock-bot.mjs 10 [bot] [seam]`: sharp and good usually beat
  Rumblejaw and sometimes the whole mine (about 1 run in 10 from the top),
  fair reaches chamber 2-5, sloppy dies in the first chamber or two.
  Starting at Crystal Grotto or Ember Forge, good gets through about half
  the time. Bots are slower than people (1-3 minutes a chamber).
- **Music:** a miners' work song in 4/4 per seam (its own key, mode and
  tempo) plus the Deep, the title and a darker boss song. Layers by heat
  (`levelOf` in `world.js`: kills, gear and multi-kills raise it, it cools
  over time): plucked bass, a foot stomp and a pick's clink always; banjo
  chords from a little heat (or 20 s in); the harmonica tune and a shaker
  when warm; the tune an octave up and a tambourine when hot. A boss plays
  level 2, and 3 from half health. Levels measured offline: music peaks
  about 0.2-0.28, steps and pickups 0.15-0.33, blasts 0.55-0.6, a boss's
  fall 0.77.
- **Input:** a floating stick on the left half (the base follows a thumb
  that slides too far); the charge button, or a tap anywhere on the right
  half, drops a charge; BOOM (shown with the plunger) sets held charges
  off. Keys: arrows / WASD (the latest pressed wins), Space / X / Enter
  charge, Z / C / Shift plunger, P / Escape pause, M mute.
- **Layout:** logical height 400, width 640-900 following the screen. The
  HUD strip (30) holds lamps, gear, the chamber's name and depth, the
  score and the boss's health; the 495 x 363 arena sits centred under it,
  and the margins either side hold the thumbs, the hints (left) and toasts
  (right). On squarer screens (`#stage.narrow`) hints sit over the bottom
  of the arena.
- **Chrome:** `data-fullscreen="landscape"` and `data-guide="off"`, the
  upright `#rotateHint` start screen; during a descent
  `kbSetChromeHidden(true)` and `body.playing`. The title's Descend starts
  at once until a shaft stop is open, then leads to the stops (each stop's
  Go down carries `data-kb-play`; the title and result buttons carry it only
  while they start a descent directly).
- **Storage:** `localStorage` `fuseblockSave` (best, deepest chamber,
  descents, wins, bosses beaten, kills, ore, crew home, kit, settings, hints
  seen; validated by `sanitize` in `save.js`, which carries over the old
  `fuseblockMuted` session key once; the old per-tab best counted a
  different game and is not carried).
- **Testing:** `node --test scripts/fuseblock.test.mjs` (in the package's
  test script). `window.fuseblock` exposes `app`, `S` (`S.r` is the rules'
  run; set `S.auto` to a bot's `makeBot(name, seed)` to let it play in the
  page), `SAVE`, `Rules`, `A`, `V`, `begin(seam)`, `openTitle`,
  `openShaft`, `openCamp`, `showScreen`, `pauseGame`, `resumeGame`,
  `dropCharge`, `plunge`, `setKeys`, `persist`. Nothing in the game uses it.

## Safari Rescue sanctuary notes

Safari Rescue (`games/safari-rescue/`) is a wildlife sanctuary sim, built
in six phases from `docs/safari-rescue/plan.md` (design and per-phase build
notes in `docs/safari-rescue/design.md`). Phases 1-3 were an unlisted
preview at `next/`; phase 4 (1.93.0) swapped it in for the old lane-dodge
game, and `_redirects` sends `next/` to it. It is in GAMES under Strategy. Phase 6 (1.95.0), balance
and polish, finished the rebuild.

- **Landscape** because it is a map you pan across; **no levels**: one park
  that grows, with rescues (phase 4), two story chapters, land to buy,
  seasonal events and a daily call (phase 5) as the reason back. Missions are driven with a floating thumb stick on the left and one
  action button on the right, which needs the wide screen too.
- **Files (`js/`):** `data.js` (tables, `SPECIES`, `NEEDS`), `grid.js`
  (tiles, placement, undo, habitats; pure), `animals.js` (the five
  species' needs and behaviour; pure), `sky.js` (clock, seasons, weather,
  light; pure), `camera.js` (pure), `save.js` (pure), `gfx.js`, `rig.js`
  (the shared animal rig), `zebra.js`, `elephant.js`, `giraffe.js`,
  `warthog.js`, `rhino.js` (each species' proportions, stances and parts),
  `beasts.js` (picks the rig to draw), `trails.js` (the trail network and
  walking it; pure), `visitors.js`, `staff.js`, `economy.js` (the crowd,
  the crew and the books; pure), `sandbox.js` (ready-made habitats and the
  sandbox park; pure), `rescues.js` (calls, the daily call, the vet hut's
  patients, recovery, release, the story book; pure), `mission.js` (the
  jeep and the three rescue missions; pure), `story.js` (the chapters, their
  goals, grants and story calls, the cast; pure), `seasons.js` (drought,
  first rains, the migration; pure), `tutor.js` (the hints; pure),
  `people.js` (drawing visitors, staff and the cast), `jeep.js`,
  `missionview.js` (the mission screen), `rescueui.js` (banner, briefing,
  result, story book, send-off), `storyui.js` (speech card, goals chip,
  chapter card), `music.js` (the synthesised score), `scenery.js`,
  `world.js`, `fx.js`, `audio.js` (incl. ambience), `ui.js`, `main.js`. Same no-build ES
  module layout as Drumfront. Build notes per phase in
  `docs/safari-rescue/design.md`.
- **Storage:** `localStorage` `safariSanctuarySave`, versioned (`v`, now
  5), with `migrate()` in `save.js`; old `safariRescueBest_*` keys are
  ignored. A park from before phase 5 owns all its land and catches up on
  chapter 1 (`story.js` `catchUp`).
- **Testing:** `node --test scripts/safari-rescue.test.mjs` (in the
  package's test script). The care bot `scripts/safari-rescue-bot.mjs`
  builds habitats for every species and runs them for game days, cared for
  or neglected (`node --no-warnings scripts/safari-rescue-bot.mjs [days]
  [seed]`; the tests use its `run()`, and its `runPark()` runs a whole
  park with visitors, staff and money). `scripts/safari-rescue-pilot.mjs`
  plays missions (`autopilot`, `idle`) for the tests, and loads in the page
  for screenshots. The season bot `scripts/safari-rescue-seasons.mjs`
  (`runSeasons`) plays a new story park for whole seasons as a good or a
  careless player and is how the economy was tuned (design.md's "Phase 6
  build notes"); re-run it after changing any number in `data.js`.
  `window.safari` exposes `S`, `G`,
  `Z` (animals.js), `skyAt`, `start`, `place`, `undo`, `remove`, `setTool`,
  `ghost`, `select`, `setTab`, `lookAt`, `step`, `setTime`, `arrive`,
  `move`, `refill`, `newSandbox`, `hire`, `act`, `V3` (visitors.js), `St`
  (staff.js), `E` (economy.js), `RS` (rescues.js), `MV` (the mission
  view), `call()` (bring the next call in now), `openCall`, `rescueAct`,
  `ST` (story.js), `SE` (seasons.js), `story()`, `storyStep()`,
  `checkDaily()`, `tutor()`, `chapters()` and more. Nothing in the game uses it.
- **Chrome:** `data-fullscreen="landscape"`, `data-guide="off"`, an upright
  `#rotateHint` start screen; `body.playing` and `kbSetChromeHidden(true)`
  once started.

## Losing the Plot allotment notes

Losing the Plot (`games/losing-the-plot/`) is being rebuilt as an
allotment sim in six phases (`docs/losing-the-plot/plan.md`; design and
build notes in `docs/losing-the-plot/design.md`). Phases 1-3 were an
unlisted preview at `next/`; phase 4 (1.100.0) swapped it in for the old
farm game, and `_redirects` sends `next/` to it. It is in GAMES under
Strategy. Phase 5 (1.101.0) added the committee's walk-rounds and
letters, rent, goals by year, the neighbours, perennials, the greenhouse,
the half plot, Ada's tutorial and the music.

- **Landscape** because a plot is wide: the plan view shows all ten beds
  across, and the side view walks along a row with the soil cut away below.
  **No levels**: one plot through the years, a week per visit.
- **Files (`js/`):** pure rules `data.js`, `weather.js`, `plot.js`,
  `crops.js`, `weeds.js`, `pests.js` (pests, covers, traps, wild
  corners), `soil.js` (compost bays, manure, lime, green manure,
  rotation), `harvest.js` (picking, cutting, pulling, lifting, seed
  saving, marrows, volunteers), `kitchen.js` (basket, larder, store, the
  swap table, meals, the year page), `build.js` (second butt, lean-to,
  cold frame, raised beds, greenhouse), `site.js` (walk-rounds, letters,
  rent, goals, briefing), `folk.js` (the neighbours and their chat),
  `perennials.js`, `greenhouse.js` (tomatoes), `tutorial.js` (Ada's
  steps), `week.js`, `save.js`, `sandbox.js` (the
  midsummer sandbox plot); drawing and input `gfx.js`, `art.js` (broad
  bean, couch), `art-build.js` (structures), `art-site.js` (perennials,
  the greenhouse), `ui-kitchen.js` (the Kitchen
  tab, Build, harvest pages), `ui-site.js` (portraits, the gate, letters,
  briefing, plot lost, the tip bubble, perennial and greenhouse cards),
  `music.js` (the seasonal score),
  `art-crops.js` (the other crops), `art-weeds.js` (the five other weeds),
  `art-pests.js` (pest damage, critters, covers, wild corners),
  `gardener.js`, `scenery.js`, `sideview.js`, `planview.js`, `fx.js`,
  `audio.js`, `ui.js`, `main.js`. Notes per phase (the growing year;
  pests, protection and the soil; the harvest and the kitchen; the
  committee, the neighbours and the years) are in `design.md`.
- **The grid** is 50 x 28: rows 0-19 are plot 14 (`MAIN_H`), rows 20-27
  the half plot next door (`HALF`, beds 11-13, wild until taken). Loop
  over `bedsOf(S)` (beds you hold) or `ALL_BEDS` (lookups), not `BEDS`;
  the plan view's height follows `rowsOf(S)`.
- **A visit opens** with the plot-lost card (if `S.com.step` is 4), the
  year's briefing (if `S.brief < S.year`), then the gate card for
  `S.folk.chat`. Going home: the week card, the year page, then the same.
  The sandbox skips all of it.
- **Tools:** Look, Fork, Sow, Pull, Hoe, Can, Kit (nets, fleece, collars,
  traps), Pick, Harvest (keys 1-9); S, B, K and D open the Seed tin,
  Kitchen, Shed and Diary. The gardener is drawn at `GS` (0.78) of his
  rig's size: hand targets taken from world positions divide by it.
- **Storage:** `localStorage` `losingThePlotSave` (versioned, `migrate()`
  and `validate()` in `save.js`, now version 5), `losingThePlotSandbox` for the
  "Try a summer plot" sandbox, so it never touches the real plot, and
  `losingThePlotYear`, a copy of the plot as the year started, for "Start
  the year again" after losing it. Settings now include `music` and `tips`.
- **Testing:** `node --test scripts/losing-the-plot.test.mjs` (in the
  package's test script). The gardener bot
  `scripts/losing-the-plot-bot.mjs` (`playYear(seed, 'good'|'careless',
  weeks)`) plays a year headless (`node --no-warnings
  scripts/losing-the-plot-bot.mjs 4`) and also loads in the page, so a
  screenshot script can set `plot.S = playYear(...).S` for a midsummer
  plot. `window.plot` exposes `app`, `S`, `G`, `SV`, `PV`, `start`,
  `newGame(seed)`, `setMode`, `goSide`, `selectRow`, `setTool`, `fork`,
  `drill`, `sow`, `pull`, `hoe`, `waterRow`, `mulchRow`, `openTab`,
  `week`, `goHome`, `toScreen`, `planToScreen`, `enterSandbox`,
  `leaveSandbox`, `setKit`, `startCover` / `moveCover` / `endCover`,
  `pigeon`, `shoo`, `heapJob`, `buildCorner`, `plantJob`, `card.kitCard`,
  `card.compostCard`, `card.wildCard`, `harvestHand`, `ripeAt`,
  `startLift`, `kitchenJob`, `buildIt`, `showYear`, and for phase 5
  `gate`, `siteOpen`, `lostCard`, `yearSnapshot`, `answer(id, act)`,
  `per(q, slot)`, `gh(q)`, `card2.perCard(slot)`, `card2.ghCard()`,
  `refreshTip`, `tut(ev)`, `musicState` and more. Nothing in
  the game uses it. The tests also parse every module as an ES module
  (`node --check` alone reads them as CommonJS and misses errors).
- **Chrome:** `data-fullscreen="landscape"`, `data-guide="off"`, the
  upright `#rotateHint` start screen; `body.playing` and
  `kbSetChromeHidden(true)` once started.

## Mobile-first constraints learned the hard way

- Nothing that communicates "this is clickable" or "here's how you go
  back" may depend on `:hover` — touch devices never trigger it. Borders,
  glows, and badges on interactive elements must be visible at rest.
- Don't eyeball proportions from a description alone — a translucent bar
  can measure correctly in CSS pixels and still look broken because its
  background color nearly matches what's behind it. Prefer solid,
  high-contrast backgrounds plus an accent border for any chrome that
  needs to read clearly against a game canvas of unknown color.

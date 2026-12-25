# Decision log

Newest at the bottom. Each entry: date, decision, why.

## 2026-10-24 — Monorepo with pnpm + Turborepo

All web apps live in one repo using pnpm workspaces and Turborepo. pnpm is fast and strict about dependencies; Turborepo gives task orchestration and caching with very little config. Both are widely used, boring choices.

## 2026-10-24 — `apps/*` and `packages/*` layout

Deployable apps go in `apps/*`; shared code (`tokens`, `ui`, `config`) goes in `packages/*`. This is the conventional Turborepo layout, so tooling and docs work without customisation.

## 2026-10-24 — Independent Cloudflare deploys with path-filtered CI

Each app deploys to Cloudflare on its own. CI is path-filtered so changing one app does not rebuild or redeploy the others. Keeps apps decoupled and deploys fast.

## 2026-10-24 — Design system: tokens first, then a small `ui` package

Start with design tokens only. Add a small `ui` package later, and only extract a component once it is duplicated in two apps. Avoids building a component library nobody uses.

## 2026-10-24 — Stonks on GitHub Actions cron + D1 + read-only Worker dashboard

Stonks data refresh runs as a scheduled GitHub Actions workflow writing to Cloudflare D1, with a read-only Worker serving the dashboard. Removes the need for the always-on Pi. Credentials live in GitHub Secrets / Cloudflare secrets only.

## 2026-10-24 — Public repo

The repo is public, including its full git history. Consequences: no secrets or personal/financial data ever committed, and every app's history is scanned for secrets (and findings reported) before it is imported.

## 2026-10-24 — Squash merge only

PRs are squash merged to keep `main` history linear and one commit per change.

## 2026-10-24 — Two-layer tokens with CSS-variable theming via data-theme

`packages/tokens` has primitives (raw palette, spacing, type, radii) and semantic tokens (bg, surface, text, accent, etc.), each semantic token with a light and dark value pointing at primitives. A plain Node script generates `dist/tokens.css`. With no `data-theme` on `<html>` the page follows the OS setting; `data-theme="light"` or `"dark"` overrides it. The Portal toggle will only set that attribute, so adding it needs no token changes. No Style Dictionary or other new tooling.

## 2026-10-24 — Portal is Vite + React + TypeScript

The Portal uses the same stack as the other apps (React 19, TypeScript strict, Vite 8) so the whole monorepo shares one toolchain and shared components can later live in `packages/ui`. Astro and other static-site frameworks were rejected as an extra framework for a single landing page.

## 2026-10-24 — Portal deploys as a Worker with static assets, via GitHub Actions

The Portal deploys with `wrangler deploy` from a path-filtered GitHub Actions workflow on pushes to `main`, as a Cloudflare Worker serving static assets (not Pages or dashboard Git integration). Same tooling as Stonks will use later. Credentials live in GitHub Secrets only. API token is scoped to one account and zone, with a 1-year expiry.

## 2026-10-24 — Portal landing page: plain React + CSS, one app list

The landing page is plain React and CSS. A single typed array in `apps/portal/src/apps.ts` drives both the header menu and the app cards. No router, UI library or CSS framework. The header and app list stay local to `apps/portal` until a second app needs them. Stonks is intentionally left off the list until it goes live.

## 2026-10-24 — Cross-app consistency via shared tokens and header

All apps are migrated into this repo and share `@krishnabuilds/tokens`, plus a shared site header and app list in `packages/ui` (extracted when the first migrated app needs them). Each app lives on its own subdomain, so moving between apps is a full page load; the shared header is what makes it feel like one product.

## 2026-10-24 — Theme preference stored in a cookie on `.krishnabuilds.dev`

The theme preference is stored in a cookie scoped to `.krishnabuilds.dev`, not `localStorage`. `localStorage` is per subdomain, so a choice made in one app would not carry over to the others.

## 2026-10-24 — Inline head script applies the theme before first paint

`apps/portal/index.html` has a few lines of inline script that read the `kb-theme` cookie and set `data-theme` on `<html>` before the stylesheet paints, so a saved light/dark choice never flashes the OS theme first. It duplicates the cookie name and values in `src/theme.ts`, so the two must stay in sync. "System" is not stored: choosing it expires the cookie. The cookie gets `Secure` only on https, because browsers drop `Secure` cookies over plain http (for example a phone testing the dev server on the LAN).

## 2026-10-25 — Portal structure: grouped apps with story pages

The Portal organises apps into four groups named by verb: Create (Chalkline, Stickyard), Calculate (Sumyard, Stonks), Play (Arcade) and Tinker (hardware and experiments, e.g. the rover). Groups are kept to four or five; a new app must fit one, or adding a group is a deliberate decision. Names can change later.

Each app gets a short story page in addition to its launch link: why it was built, what it does, architecture, key decisions and trade-offs, how AI helped, and what would change. A "How this is built" page covers the platform (monorepo, tokens, independent deploys, CI, decision log, AI guardrails). The aim is a portfolio that shows how things are built, not just links.

The app list in apps/portal/src/apps.ts will gain group, status (live, beta, building, idea) and stack fields. No filtering, search or tags until there are around 10 apps. Content stays strictly about personal projects and generic lessons; no employer detail.

## 2026-10-28 — History imports use a merge commit

PRs are squash merged by default. The exception is importing an existing repo into the monorepo (for example Chalkline into apps/chalkline): that PR must use a merge commit so the original commit history is preserved. Squash and rebase merges are not allowed for imports.

## 2026-10-28 — Chalkline deploys to chalkline.krishnabuilds.dev as a Worker

Same pattern as the Portal: a Worker serving static assets, deployed by a path-filtered GitHub Actions workflow on pushes to main. Chalkline's tests run in CI and before each deploy.

## 2026-10-28 — Chalkline lint placeholder and TypeScript 7

Chalkline is on TypeScript 7 while the rest of the repo is on 6, and the shared ESLint config does not support 7 yet. Chalkline's lint script runs tsc --noEmit as a placeholder until typescript-eslint supports TypeScript 7.

## 2026-10-28 — No real personal financial data in the public repo

Sumyard's mortgage cross-check file must never contain figures from real statements, and no real balances, salaries or account details go into any file in this public repo. Real-figure checking is done locally and not committed.

## 2026-10-28 — Sumyard keeps Biome and deploys to sumyard.krishnabuilds.dev

Sumyard deploys as a Worker with static assets, same pattern as Chalkline and the Portal. It keeps Biome for linting, because the shared ESLint config is for the other apps and Sumyard is on TypeScript 7. Revisit when typescript-eslint supports TypeScript 7.

## 2026-10-28 — packages/ui starts with the site header and app list

Chalkline and Sumyard are both migrated, so the "extract once duplicated in two apps" rule is met for the header and the app list. packages/ui is source-only (each app's Vite compiles it) with plain CSS on the shared tokens. The Portal adopts it first; Chalkline gets a slim header with a link home and an app switcher, and Sumyard adopts it after, in separate PRs.

## 2026-10-28 — Chalkline gets site links inside its menu, not a header bar

Chalkline is a full-screen canvas tool and phone screen space is scarce, so it gets a link home and an app switcher inside its existing toolbar menu instead of an always-visible header. packages/ui provides an unstyled SiteLinks component that each app styles itself until the app adopts the shared tokens.

## 2026-10-28 — packages/ui components import only their own CSS

An app that uses one component should not ship another component's styles. packages/ui declares only its CSS files as side effects (`"sideEffects": ["**/*.css"]`), so importing SiteLinks from the package entry no longer pulls in SiteHeader's or ThemeToggle's CSS.

## 2026-10-28 — Sumyard gets site links; external-URL guard allows only the krishnabuilds.dev origins

Sumyard adopts the shared SiteLinks (home link and app switcher) in its existing chrome. Its build guard against external URLs now allows only https://krishnabuilds.dev and its subdomains, so links within the platform work while any other external URL still fails the build.

## 2026-10-28 — Arcade deploys from GitHub Actions to the existing Worker

Arcade moves from Cloudflare Workers Builds on its own repo to a path-filtered GitHub Actions deploy in the monorepo, to the same Worker (krishnabuilds-arcade) so the KV play counts and the domain carry over. Arcade stays plain static files plus one Worker with no build step; the assets upload uses an ignore list so only the site is published.

## 2026-10-28 — Arcade gets site links via a plain script, not packages/ui

Arcade has no build step and 34 standalone HTML games, so it cannot use the React SiteLinks component. It gets a dependency-free assets/site-links.js with the same links. The app list is duplicated there until a layout and tokens pass; keep it in sync with packages/ui.

## 2026-10-28 — Stickyard flattened into pnpm workspace members

Stickyard was an npm workspace (shared, web, worker). pnpm cannot nest workspaces, so its three packages and its root tooling package are plain members of the monorepo workspace, built and tested by Turborepo. Package names stay @stickyard/* for now, and it keeps TypeScript 5.9 and has no linter; both are revisited later. This PR converts only. The Worker (name `stickyard`) and the GitHub Pages site keep deploying from the old repo until the deploy PR.

## 2026-10-28 — Stickyard deploys as two Workers from one Actions workflow

The relay Worker keeps its name (stickyard) and workers.dev address so live rooms and the hardcoded web config keep working, and deploys with --keep-vars. The web app deploys as a Worker with static assets at stickyard.krishnabuilds.dev, after the relay so the new origin is allowed first. ALLOWED_ORIGINS lists both the new site and the old GitHub Pages origin until the old site is retired. Secrets (create passcode, signing key, creation switch) stay on the Worker and are never handled by this workflow.

## 2026-10-28 — Stickyard is live on the Portal with site links

Stickyard deploys from the monorepo as a relay Worker plus a web app Worker, is listed on the Portal as live in the Create group, and uses the shared SiteLinks inside its existing menu.

## 2026-10-29 — Stickyard creation switch lives at the repo root

The Stickyard creation kill switch (creation-switch.yml) was ported from the archived old repo to .github/workflows/ in the monorepo, because GitHub only runs workflows from the root. It is manual-only (workflow_dispatch), sets the Worker secret CREATION_ENABLED to true or false using the existing CLOUDFLARE_API_TOKEN, and shares the deploy-stickyard concurrency group so it cannot overlap a deploy. Existing rooms keep working when creation is off.

## 2026-10-29 — Arcade play counter validates against the games folder

POST /api/play/<slug> now counts a play only if /games/<slug>/ exists in the deployed assets, so the games folder is the allowlist and adding a game needs no Worker change. Slugs are limited to 40 characters with a strict format, and inherited property names like constructor are rejected. A per-play cleanup of stored keys was rejected because it would add one lookup per game on every play and risk the subrequest limit. Rate limiting and atomic counters are deliberately left out; a Cloudflare rate-limiting rule is the first step if abuse appears.

## 2026-10-30 — Stonks is rebuilt, not migrated

Stonks began as hand-copied scripts on a Raspberry Pi before Claude Code, so its code and history are not worth importing. It is rebuilt in `apps/stonks` using the concept only, with no git history imported. The architecture is unchanged: GitHub Actions cron, Cloudflare D1 and a read-only Worker dashboard. The old setup is a reference for a written spec that contains no secrets or real data. Existing data, if kept, moves into D1 directly and never via the repo.

## 2026-10-30 — Stonks collects broadly and filters at read time

Ingest stays wide: everything that passes only a provable-junk filter is stored, along with the filter inputs as columns. The result of each signal rule is stored per row, so rules can be changed and replayed over history without re-collecting. Strict views such as a price cap, US-only or UK-tradable are queries, not ingest gates.

## 2026-10-30 — Stonks outcomes are derived, with a control group

Win and loss outcomes are computed from stored price history rather than written by a separate tracker. Outcomes are computed for all collected rows, not just flagged ones, so flagged results can be compared against a baseline.

## 2026-10-30 — Stonks data source and limits are validated by spikes first

Data-source feasibility from GitHub Actions and D1 limits are checked with throwaway spikes before any slice is built. The result and any change of source are recorded here.

## 2026-10-30 — Arcade play counter gets a basic per-IP rate limit

POST /api/play/<slug> is limited to 20 requests per minute per client IP using the Workers Rate Limiting binding (PLAY_LIMITER in wrangler.jsonc), and returns 429 when over the limit. The check runs before the games-folder lookup and the KV write, so rejected requests are cheap. The binding is approximate and per Cloudflare location, which is enough for a fun counter, needs no dashboard setup and works on the free plan. This replaces the earlier choice to leave rate limiting out. Atomic counters are still out of scope.

## 2026-10-30 — Chalkline adopts the shared tokens for type scale and spacing only

Chalkline imports `@krishnabuilds/tokens/tokens.css` and takes its Tailwind type scale (xs to 2xl) and spacing base from the shared `--kb-*` variables, which had the same values. Its colours (paper and blackboard) and its 8 to 12px radii stay Chalkline's own, because the shared palette and radii differ and swapping them would change how the app looks. Screenshots of the app and its style sheet page at 360 and 1280px in light and dark were pixel-identical before and after. Theme handling is unchanged: Chalkline sets `data-theme` on `<html>` from its own setting, which the shared tokens also follow.

## 2026-10-30 — Stonks D1 schema keeps the daily table narrow

The D1 spike (Week 3, Spike 2 in `docs/plan.md`) found that about 1,900 rows a night at about 1 KB each with 3 indexes reaches the 500 MB Free-plan database cap in about 6.5 months, and that a full scan of a year's rows uses about a seventh of the daily read limit. So the schema follows these rules:

- **Narrow daily table**: one row per instrument per night, holding only numbers, flags and foreign keys (target about 200 bytes). No repeated names, descriptions or text blobs.
- **Separate instruments table**: name, exchange, sector and other slow-changing text are stored once and referenced by id.
- **Few, deliberate indexes**: start with (date) and (instrument_id, date) and add one only for a query that needs it. Each index adds a row written per insert and storage.
- **Nightly summary tables**: the dashboard and outcome views read small precomputed aggregates written by the nightly job, not full scans of the daily table.
- **Cold archive to R2**: rows older than a set window (for example 12 months) are exported to R2 and deleted from D1, keeping the database under 500 MB.

Moving to Workers Paid (10 GB, no daily caps) is the fallback if these are not enough; it is not needed for year one.

## 2026-10-30 — Sumyard adopts the shared tokens for type scale and spacing only

Sumyard follows Chalkline: it imports `@krishnabuilds/tokens/tokens.css` and takes its Tailwind type scale (xs to 2xl) and spacing base from the shared `--kb-*` variables, which had the same values. Its palette and radii stay its own, and Biome stays its linter. Screenshots of the home, mortgage and budget pages at 360 and 1280px in light and dark were pixel-identical before and after. Sumyard always sets `data-theme` on `<html>` before first paint, so the shared theme blocks agree with its own.

## 2026-10-30 — Stickyard web adopts the shared tokens for type scale and spacing only

The Stickyard web app imports `@krishnabuilds/tokens/tokens.css`. Its type sizes (xs to 2xl) and spacing steps xs to lg (shared steps 1, 2, 3, 4 and 6) now point at the shared `--kb-*` variables, which had the same values. Its colours, radii, 2xs and xl spacing and all component sizes stay its own. The relay Worker is untouched. Of 193 screenshots from `pnpm shots` (360, 768 and 1280px, light and dark, plus Help and About), every difference also appeared between two runs of the same code (QR codes for random room codes, live cursors, timestamps), so none comes from this change.

## 2026-10-30 — Chalkline joins the shared kb-theme cookie

Chalkline's theme now lives only in the shared `kb-theme` cookie on `.krishnabuilds.dev`, read and written through `getTheme`/`setTheme` in packages/ui, so a theme chosen in any app carries over. The `appearance` section is dropped from Chalkline's settings (settings version 4), so the theme is no longer in backups and "Clear local data" leaves it alone. On the first load of 0.32.0, a Light or Dark choice stored locally (in settings, or the older `chalkline.theme` key) is written to the cookie, and the local copy is removed only once the cookie holds it. If the cookie already holds a choice from another app, that choice wins. Chalkline still sets `data-theme` on `<html>` for System, because its own tokens need it; its pre-paint script reads the cookie first and falls back to the old local value until the migration has run.

## 2026-10-31 — Arcade uses a committed copy of the shared tokens CSS

Arcade has no build step, so it serves `apps/arcade/assets/kb-tokens.css`, a byte-for-byte copy of `packages/tokens/dist/tokens.css`, linked from the landing page. `pnpm --filter @krishnabuilds/arcade sync-tokens` refreshes it. Arcade's `lint` script (`scripts/check-tokens.mjs`, run by CI and before every Arcade deploy) fails if the copy has drifted, and the Arcade deploy workflow now also runs on changes to `packages/tokens`. Generating the file at deploy time was rejected: it is a build step in all but name and leaves local previews without the file. Loading the CSS from another app's site was rejected because it would tie Arcade to another deploy at runtime.

Adoption is visually safe: only the site links bar's text size and two gaps read the shared variables (`--kb-font-size-sm`, `--kb-space-1`, `--kb-space-2`), with identical px fallbacks on game pages, which don't link the file. Arcade's palette, fonts and games are unchanged, and the landing page pins `color-scheme` back to the browser default so the shared file doesn't change scrollbars or controls on dark-OS devices. Screenshots of the landing page and two games at 360 and 1280px in light and dark were pixel-identical before and after.

The app list in `assets/site-links.js` is still duplicated from `packages/ui` (`src/apps.ts`) and must be kept in sync by hand; generating it from the shared list is still a backlog item.

## 2026-10-31 — Stonks starts fresh in D1; no historical import

The new Stonks setup starts with an empty D1 database and does not import data from the Pi's SQLite. The old data came from code that may have had bugs, so it cannot be trusted as a baseline for outcomes and control-group comparisons. Starting clean also removes the staged one-year import (about 2.8 million rows written) and Slice 6 from the plan. The Pi's data is not committed to the repo in any form.

## 2026-10-31 — Repo stays public; signal parameters revisited if an edge is found

The monorepo stays public. The Stonks code is not valuable IP: a volume/price scanner is easy to replicate, and any real value would be in validated results and data, which never go in the repo. Public also gives unlimited GitHub Actions minutes for the nightly ingest. If forward data shows a real edge, the signal parameters move to private config before they are relied on. The repo has no open-source licence, so all rights are reserved by default.

## 2026-11-04 — Stonks is retired, not rebuilt

This supersedes "Stonks on GitHub Actions cron + D1 + read-only Worker dashboard" (2026-10-24) and "Stonks is rebuilt, not migrated" (2026-10-30), and the Stonks entries that follow from them. Both spikes passed: Spike 1 showed the nightly fetch works from a GitHub-hosted runner (about 6,200 tickers in 11 to 14 minutes, with no rate limiting), and Spike 2 showed D1 sizing is manageable with a narrow schema. The screening idea itself is not worth pursuing, so there is nothing to rebuild for. Several replacement ideas (grid carbon, allotment weather, river levels, train and road data) were assessed and not pursued, each because it had interesting data but no decision it would help with. The allotment weather spike (Spike 3) stayed on an unmerged branch, which is deleted rather than merged. The Raspberry Pi is switched off after the old code and data are archived outside the repo.

## 2026-11-04 — One shared accent colour

The accent in `packages/tokens` becomes #1f6aa5 (light) and #7cc0e6 (dark). Chalkline, Stickyard and Sumyard already used these values locally; they now map their local accent variables to the shared token. Arcade keeps its teal as an in-game colour, but its site-links bar uses the shared accent. Contrast is enforced by the token build (WCAG AA).

## 2026-11-04 — System font in the tokens; no external font requests

The shared tokens keep the system font stack. Apps that self-host Inter may keep it for now. Arcade stops using Google Fonts, so no app makes an external font request.

## 2026-11-04 — Minimal branding set

The brand is a text wordmark, "krishnabuilds", with one hand-written "kb" SVG favicon plus a 180×180 apple-touch icon, one shared 1200×630 share image, Open Graph and Twitter tags, and tab titles in the form "AppName · krishnabuilds".

## 2026-11-04 — Portal landing page and How this is built

Each app card on the Portal gets an illustrative, hand-written SVG preview (not a screenshot of the live app), alongside a stronger hero, links to story pages and a footer. A "How this is built" page renders this decision log, generated from `docs/decisions.md` at build time.

## 2026-11-05 — Stickyard and Sumyard join the shared kb-theme cookie

Stickyard (0.45.0) and Sumyard (0.32.0) follow Chalkline: the theme lives only in the shared `kb-theme` cookie on `.krishnabuilds.dev`, read and written through `getTheme`/`setTheme` in packages/ui, so a theme chosen in any app carries over. On first load, a Light or Dark choice stored under the app's old localStorage key is written to the cookie, unless the cookie already holds a choice from another app, which wins; the old key is removed only once the cookie holds the choice. Each pre-paint script reads the cookie first and falls back to the old key until the move has run. Both apps still set `data-theme` for System, because their own tokens need it. In Sumyard, Clear all data now leaves the theme alone (it belongs to every app), while backups still record it and a restore sets it; its storage guard allows only reading the cookie with the pre-paint pattern.

## 2026-11-04 — Stonks rebuild is shelved, may be revisited

Supersedes the Stonks rebuild decisions of 2026-10-24 and 2026-10-30 (GitHub Actions cron, Cloudflare D1, read-only Worker dashboard, narrow-schema guidance). The rebuild will not be built now.

What was proven: Spike 1 showed the nightly fetch works from a GitHub-hosted runner (about 6,200 tickers in 11 to 14 minutes across several runs on three trading days, no rate limiting, 100% data or legitimately empty). Spike 2 showed D1 sizing is manageable with a narrow schema, with the database size cap on the Free plan the main constraint for a full-universe import. The pattern (Actions cron, D1, read-only Worker) is reusable for other apps.

Why shelved: the screening idea itself is not something I want to build or run. Replacement ideas (grid carbon, allotment weather, river levels, train and road data) were also assessed and not pursued, each because it had interesting data but no decision it would help me make.

Revisit only if: there is a specific question or decision the app would help with, and the data to answer it is available without a paid plan or a hand-built data source. Starting point if revisited: the spike findings in docs/plan.md and the entries above; nothing in the repo needs restoring.

The running job on the Raspberry Pi and its old data are handled manually and are not part of this repo change.

## 2026-11-08 — Tennis game: two-file layout, logic tested headless

The Arcade tennis game (apps/arcade/games/tennis/) has its logic in a pure engine.js (no DOM) and its page, rendering and input in index.html. engine.js is a plain script that sets window.TennisEngine in the browser and uses module.exports in Node, so there is no type="module", no build step and it still works from a local file. It is the first Arcade game with a second JS file; the rule that games are single index.html files is relaxed only for logic that needs headless tests.

Physics tests live in apps/arcade/scripts/tennis.test.js (node:test, no dependencies), which the deploy already ignores. They are run by file path and are not in CI until Stage 3. The game is reachable by direct URL only until Stage 3: no landing-list entry, no data-kb-play and no version bump before then.

## 2026-11-08 — Tennis Stage 2: controls below the court, swing timing from event timestamps

The tennis touch controls (a floating joystick on the left, Topspin, Flat and Lob buttons on the right) sit in a deck below the court, not over it. The near player is drawn at the bottom of the court, so thumbs on the canvas would hide them. The deck's top overlaps only the canvas's decorative ad-board strip, so the court still fills most of a portrait phone.

Swing timing uses each tap's own event timestamp, mapped to simulation time, rather than the frame that handles the tap. A frame hiccup therefore doesn't change whether a shot was early or late. The swing state machine, contact judgement, quality and aiming live in engine.js and are covered by the headless tests. Player returns ask the aim solver to clear the net (`clearNet`): a deep, hard-hit flat ball from a low contact has no angle that both clears the tape and lands at the requested depth, so it is lifted to clear and lands a little longer.

## 2026-11-08 — Tennis Stage 2.1: drawn sizes set directly, tap timing judged on the tap

Tennis draws the player, ball and racket at sizes set in `CONFIG.render` (canvas px at the near baseline, scaled by perspective), not derived from real metres. The physics stays in metres. At true scale the ball is about 1/27 of the player's height, and on a phone it either vanishes or, as before, gets enlarged until it dwarfs the racket. The arcade compromise is about 1:9 (85 px player, 9 px ball, 22 px racket head).

Swing timing is judged on the tap, against the ideal tap (the moment that makes contact land as the ball reaches the player's contact plane). Early taps inside a buffer are queued and fire at the ideal moment. Late taps shorten the backswing, so contact still lands on time up to 90 ms late. Before this, contact came a fixed 160 ms after the tap, so tapping when the ball reached the player was always a late whiff, and that was most of the misses. A Perfect still needs the tap within 35 ms.

Practice feeds are chosen to be reachable from wherever the player stands: each candidate's flight is traced, and it has to come to a hittable height at a stance the player can run to in time. The same trace drives the landing ring, the swing cue, the soft assist and the miss reasons.

## 2026-11-08 — Tennis Stage 2.2: the drop shot's bounce uses a per-shot grip

The drop shot is physics, not a scripted arc, but backspin alone couldn't kill its bounce: the court's sliding friction caps how much speed a bounce can take off, whatever the spin. A shot can now carry `grip`, which multiplies the bounce friction for that ball. Only the drop sets it (2.2). This is the one physics change; everything else about the drop (speed that scales with the distance to the target, angles, backspin, landing band, risk) is CONFIG. The drop's bounce peaks at about half of topspin's from the same spot, and its second bounce comes about a third as far on.

## 2026-11-08 — Tennis Stage 2.3: the stroke is chosen by the situation, settings pause the game

Tennis net play keeps the four shot buttons. The engine picks the stroke from where the player stands and what the ball will do: a ball that reaches a player in MID or NET (within 10.4 m of the net) before bouncing is a volley, or a smash if it's high; anything else is a groundstroke after the bounce. The choice is made when the tap is planned, from the traced flight, so the swing's length (volley 70 ms backswing, smash 140 ms, groundstroke 160 ms) and timing windows match the stroke. Volleys and smashes have their own contact points, windows and reach in CONFIG, and the aim solver handles high contacts, downward launches and net clearance.

The settings (feed, pace, assist) are a pop-up from the gear button that pauses the game, not a row over the court: an always-open row hid the far end, where the opponent will be.

## 2026-11-08 — Tennis Stage 3: a real match, the CPU plays by the player's rules

Tennis now has matches against a CPU (Quick: one set, first to 3 games, tie-break at 3-3; Standard: first to 6, tie-break at 6-6), with the start menu, pause and match-over screens. Practice (the ball machine) stays, from the menu.

The far player sees the court turned 180 degrees, so it runs through the same swing planning, contact judgement, aim solver and physics as the near player; the physics is symmetric under that turn, so nothing is approximated. The CPU only moves a stick and taps shot buttons at times drawn from its difficulty's timing distribution. Difficulty is reaction delay, a speed cap (never above the player's), prediction error, timing spread, an unforced-error rate and aim margin and scatter, in the Air Hockey shape (delay, jitter, prediction), never a speed multiplier. A rally cap (the CPU's 30th shot is always out) means no point lasts forever.

Faults come from execution, not dice: the serve aims inside the box by a margin and is scattered by an amount that grows as the timing gets worse. Rules (scoring, serve order, the point referee) are pure functions with their own tests, and a seeded match is fully repeatable.

Three physics tweaks came with it: a livelier bounce (restitution 0.82, so the ball stays playable longer), a softer net cord (so a let can happen), and the aim solver searches again when a tape clip had fooled it.

The game is on the Arcade landing list from 1.73.0, and its tests run in CI from this stage: the Arcade package has a `test` script (`node --test scripts/tennis.test.js`), which the existing `pnpm turbo run test` step in `ci.yml` picks up. No workflow changed.

## 2026-11-08 — Story Maps: engine inside the app, Play group, all rights reserved

Story Maps (`apps/story-maps`, story-maps.krishnabuilds.dev) is a static site: a small Node build reads `manifest.json` and writes a hub page and one self-contained HTML page per story, deployed as a Worker serving static assets like the other apps.

The map engine is a workspace package inside the app, `apps/story-maps/engine` (`@krishnabuilds/story-maps-engine`), listed explicitly in `pnpm-workspace.yaml` as Stickyard's `shared` is. Only Story Maps uses it, so under the "extract once two apps need it" rule it moves to `packages/` only when a second app needs it. A new story is new data, never new engine code.

Story Maps joins the Play group on the Portal; no new group.

No licence file: all rights reserved, as for the rest of the repo, stated in the app README. Any third-party art or data needs its own attribution.

Fonts are the one exception to the self-contained-page rule. Yatra One and Tiro Devanagari Hindi (SIL OFL 1.1, from Fontsource) are served as same-origin woff2 files in `dist/fonts/`, Latin and Devanagari subsets only, with `unicode-range`, `font-display: swap` and a serif fallback stack. Inlining them would add hundreds of KB to every page; as files they are cached across pages, and no external font request is made. The OFL texts ship next to the files.

Pages inline a copy of the `kb-theme` pre-paint script, because they can't import `packages/ui`. A Story Maps test runs that copy against the real `getTheme` and `setTheme` and fails if they drift.

## 2026-11-08 — Explore, a fifth landing page group, for Story Maps

The Portal gets a fifth group, Explore, after Play. Story Maps moves there instead of Play: it is read, not played, and listing legends and archaeology next to the games would make it look like a game. Explore is a verb like the other four, and fits a map you explore and stories you explore. This supersedes the group choice in the Story Maps entry above. With five groups the cap from "Portal structure: grouped apps with story pages" is reached, so a sixth needs its own decision.

Story Maps is listed as "building" until its first story is built, so its card and its entry in the site header menu show without a link, and SiteLinks and Arcade's site-links.js leave it out.

## 2026-11-08 — Story Maps engine: three kinds of data, drawn in the browser

A built story is three kinds of data, read by one engine (`apps/story-maps/engine/src`): a **basemap** (`basemaps/<id>.json`: coastlines, rivers, ranges, forests, washes, labels), shared by every story set in the same region; the story's own **`story.json`** (places, steps, routes, travellers, timeline, realms, effects); and the shared **art library** (`art/glyphs.json`: hand-drawn SVG glyphs and traveller icons). A new story is new data; a new drawing goes in the art library, not in engine code. Rama's Journey and the planned Indian legends share the `south-asia` basemap.

The build checks each built story with the engine's own `validate` (places, phases, routes, realms, timeline order, cards at most about 60 words) and stops on any problem. It inlines the engine and the story's data into the story page, which draws the map in the browser. Drawing the SVG at build time was not done: the player measures the routes in the browser anyway, and the page stays one self-contained file.

The engine was written fresh from the rules in `apps/story-maps/CLAUDE.md`, using `docs/reference/rama-journey-map.html` for look and behaviour. That file's story text, places, kingdoms and drawings were moved into the data files; its code was not copied, and the Google Fonts and blur filter are gone. Story Maps is listed as live from 0.2.0.

## 2026-11-09 — Story Maps: a world basemap from Natural Earth

Stories that span the world (starting with The British Empire) share a `world` basemap. Unlike `south-asia`, its coastlines aren't hand-placed: they are Natural Earth's 1:110m land (public domain), simplified to about 2,500 points, with Antarctica left out and the Bering Strait sliver moved east of 180° so no coast is cut at the map edge. It was converted once with a throwaway script; from now on it is plain data, edited like any other basemap, and the generator is not kept in the repo. Powers areas in world stories are loose, hand-drawn regions cut to the same coastlines. Realms gain `pieces` with step ranges instead of one outline per chapter, so a long story doesn't repeat the same geometry dozens of times.


## 2026-11-09 — Story Maps: a catalogue, a timeline hub and entry pages

The Story Maps hub becomes a way to explore a growing list of dynasties, empires and events, not only the stories. A new `apps/story-maps/catalogue.json` holds regions, timeline lanes and entries (dynasty, event, legend, route), each with dates, region and lane. `manifest.json` stays the list of story maps; entries link to stories, and the build fails if any story has no entry. Entries are cheap to add and stories are expensive, so the catalogue can grow well ahead of the maps.

Every entry gets a static page at `/explore/<id>/`, built at deploy time: dates, a to-scale slice of its lane, its story map or "to come", before and after, and who ruled elsewhere at the same time (worked out from the dates, so it needs no upkeep). Real pages rather than in-page routes, so they can be shared and indexed. The pure functions behind them live in `hub/explore.js`, a classic script the build runs in Node and the hub inlines, so the build and the browser never disagree.

The hub has two views. The Timeline runs time down the page with regions as columns, because a sideways timeline cramps names on a phone; lanes with overlapping entries grow wider and the timeline scrolls sideways instead of shrinking names. Browse lists every entry with search and filters. Search was added now, at about 60 entries, because the owner asked for it with the list view.

A theme picker (Parchment, Night, Auto) sits in the Story Maps top bar. Parchment and Night are the existing light and dark Story Maps themes. Story Maps keeps its own cream parchment palette rather than the shared white one, as Chalkline and Sumyard keep theirs; the shared tokens still supply spacing, type and radii. It writes the shared `kb-theme` cookie with a copy of `setTheme` from `packages/ui`, as the pre-paint script does, and a test fails if the copy writes a different cookie. The story player keeps its own bar without the picker for now.

The first catalogue's dates are textbook approximations and still need checking against sources, entry by entry.

## 2026-11-09 — Story Maps: every catalogue entry has a summary

Each entry in `catalogue.json` has a required `summary`: what made it unique, its most iconic figures and its biggest achievements, at most 60 words, as for story cards. The build fails on a missing or over-long summary, so the rule holds for every entry and story added later. The Maurya Empire's summary is the model the owner approved; the rest were written to match it and follow the same content rules.

## 2026-11-11 — Story Maps: a Near East basemap at 70 units per degree

Mesopotamia, and later Egypt and Greece and Persia, share a `near-east` basemap from the Aegean to the Gulf of Oman. Like `world`, its coastlines and lakes are Natural Earth data (1:50m land and lakes, 1:10m rivers, all public domain), simplified once with a throwaway script that is not kept; from now on it is plain data. Natural lakes are holes in the land; modern reservoirs are left out.

Pins are 28 map units across and scale with the map, so cities closer together than a pin can't both be tapped. The cities of Sumer are only 50 to 60 km apart, so this map uses 70 units per degree (South Asia uses 20), and its stories keep their cameras to about 300 to 1,000 map units across, as other stories do. Where real sites are closer still (Ur and Eridu, Nineveh and Nimrud, Lachish and Jerusalem), the pins are moved a little apart and the story's note says so, rather than adding pin-collision logic to the engine. Realm areas in Mesopotamia are loose outlines cut to the same coastlines, as in The British Empire.

## 2026-11-12 — Story Maps: a Mesoamerica basemap at 140 units per degree

The Aztec Empire, and later the Maya, share a `mesoamerica` basemap from Sinaloa to Honduras and western Cuba. Like `near-east`, its coastlines, lakes and rivers are Natural Earth data (1:10m, public domain), simplified once with a throwaway script that is not kept; from now on it is plain data. Modern reservoirs are left out. Lake Texcoco and its neighbours were drained after the conquest and are not in Natural Earth, so the lakes of the Valley of Mexico about 1519 are one hand-drawn hole, a stylised outline after published reconstructions; Lake Pátzcuaro, too small for the 1:10m data, is drawn by hand as well.

The Valley of Mexico packs Tenochtitlan, Texcoco, Azcapotzalco, Chapultepec and Culhuacan into about 40 km, so this map uses 140 units per degree (Near East uses 70). Even so, those pins are moved a little apart and the story's note says so, as on the Near East map, rather than adding pin-collision logic to the engine.

## 2026-11-12 — Story Maps: Classic Maya names use the `emy` language tag

The Maya story's native names are mostly Classic Maya, read from inscriptions (Mutul, Lakamha', Oxwitik). The story sets `nativeLang` to `emy`, the ISO 639-3 code for Epigraphic Mayan, rather than a modern Maya language, and uses `yua`, `quc` and `itz` for Yucatec, K'iche' and Itza' names. Lake Petén Itzá, too small for the 1:10m data, is added to the `mesoamerica` basemap by hand, as Lake Pátzcuaro was.

## 2026-11-12 — Story Maps: Braj spread out on the South Asia map

The Life of Krishna needs Mathura, Gokul, Vrindavan and Govardhan as separate places, but they lie within about 30 km of one another, and on the `south-asia` map (20 units per degree) a pin is 1.4° across. The player never zooms in further than about 17° across, so pins that close would always overlap. The four are drawn about 1.6° apart, keeping their rough directions from one another, and Indraprastha, Hastinapura and Kurukshetra are moved north to make room. That moves real places by up to about 130 km, much further than the small nudges on the Near East and Mesoamerica maps, so the story's note says so. The alternatives were worse: one Braj pin would hide most of the story's geography, and a Braj basemap would need about 300 units per degree, too fine for a story that also reaches Dwaraka and Assam. No pin-collision logic is added to the engine.

## 2026-11-12 — Story Maps: the Near East map widened west for Greece

Greece and Persia needs mainland Greece, west of the `near-east` map's edge at 25°E. The map's land data already ran west to 18°E, so no new data was needed: the projection's left edge moves from 25°E to 19°E and the size from 2590 × 1610 to 3010 × 1871. Both grow together, so the map keeps its shape and the other stories on it (Mesopotamia, Egypt) frame their chapters as before; their cameras are in degrees and don't move. The map is still one basemap rather than a separate Aegean map, since the story runs from Olympia to Bactria.

A story's whole-map view came only from its basemap, which centres on Mesopotamia. A story can now set its own `overview` (`at` and `width` in degrees), a general engine feature rather than a special case; Greece and Persia uses it to frame Greece to Iran.

## 2026-11-12 — Portal landing page: one colour per app, groups as labels

The landing page looked plainer than the apps it links to, so each app now has its own colour on its card, borrowed from that app's palette (Chalkline teal, Stickyard purple, Sumyard green, Arcade amber, Story Maps saffron), with a fuller hand-written SVG scene drawn in it. The five colours are used only on this page, so they are local variables in the Portal's stylesheet, not shared tokens; the shared tokens still supply everything else. No new font, dependency or image: system fonts, plain CSS, and small CSS-only motion that is off under `prefers-reduced-motion`.

The five groups stay, in the same order, but as a label on each card rather than a heading: with five apps in five groups, most headings sat over a single card. This changes how groups are shown in "Portal structure: grouped apps with story pages", not the groups themselves. On wide screens the first two cards are larger; revisit the grid at around 10 apps, with filtering.

The hero shows three figures that are computed or fixed (apps live, decisions logged, ads and trackers), and the page ends with the three newest entries from this log. Counts that would go stale between Portal deploys, such as games or story maps, are left out.

## 2026-11-12 — Story Maps: a chapter shows only its own places

Every place in a story used to be drawn from the first chapter, with those not yet reached faded to half strength. Stories have grown to 25 to 35 places, and pins scale with the map, so a dense region (twelve Maratha places within about 3° of Pune) was a pile of glyphs and names at every zoom. A chapter now draws in full only its own place and the ends of its routes. Places from earlier chapters are small dots, still tappable; later places are not drawn until their chapter, and "Whole map" adds them as dots.

This is a rule about what to show, not pin-collision logic: the engine still places nothing automatically. The layout checks follow it, comparing pins and labels only within a chapter and warning above 5 places in full. Merging close places into one pin was rejected because each fort has its own chapter; pins of constant screen size were left out as a larger change that this makes unnecessary for now. The cost is that readers no longer see faded pins for what lies ahead; the timeline and the chapter list still show that.

## 2026-11-13 — Story Maps: three shelves, and subjects on them

Story Maps grows beyond history. The front page has three shelves: **Nature** (what happened: Universe, Earth, Life), **Humankind** (what people did: Chronicles, Legends, Philosophy) and **Science** (how we found out: Mathematics, Physics and Astronomy, Chemistry, Biology and Medicine, Invention). A shelf is only a heading; each subject is a section in `manifest.json` that names its shelf, so moving a subject or promoting one to its own shelf is a one-line edit. The split between Nature and Science settles overlaps: evolution is Life, Darwin working it out is Biology.

Three shelves rather than five (Cosmos, Earth, Life, Humankind, Science) because the three are of similar weight and each stands for one idea; the Nature subjects keep their order through time.

A subject appears on the front page once it has a story; until then it is named in one line as “to come”. No empty placeholder stories.

The atlas, timeline and Browse move from `/` to `/explore/`. They stay one catalogue for now. Splitting `catalogue.json` per subject, a “landmark” flag and a timeline scale for deep time are deferred until a second subject has enough entries to need them. The first cross-subject link is built: an entry page lists the people whose lives overlap it (“At work in these years”).

The engine's `cosmic` canvas is a sky basemap in plain units, used first as a diagram of time for The Big Bang. `earth-deep` is still to build.

## 2026-11-13 — Story Maps: people go in Lives, discoveries in Science

A life is told in **Lives**, a subject on the Humankind shelf; the discovery or idea is told in its own subject. Marie Curie is in Lives and Radioactivity is in Physics and Astronomy; Einstein, Darwin, Socrates and Ashoka will be Lives too. This ends the question of which science a person belongs to, and makes a Science story follow the idea from one person and place to the next. Philosophy stays as a subject for schools of thought. The catalogue gains the kind `discovery` beside `person`.

## 2026-11-13 — Tennis: landscape, a stick to run and swipes to hit

Tennis is now landscape and full screen (the Dojo Duel pattern: `data-fullscreen="landscape"`, a rotate prompt in portrait, chrome hidden during play). The court sits in the middle, so the left thumb (a floating stick that runs the player) and the right thumb (swipes that hit) never cover it. The four shot buttons are gone. The keyboard still works (arrows or WASD, H J K L).

The swipe is the shot (`classifySwipe` in engine.js, numbers in `CONFIG.swipe`): up is topspin, a fast flick is flat, a slow swipe is a lob, down is a drop, and a bent path adds sidespin so the ball curves in the air. Its direction aims and its length sets depth, so the movement stick no longer aims.

Running stays the player's job. A first version ran the player to the ball automatically and left only the swipe; the owner turned that down as not being tennis, and a bot confirmed it (with auto-running, a careless bot beat Hard 30 games to 1). What is left is the footwork assist from Stage 2: with the stick let go, the feet settle onto the spot for the coming ball. It defaults to Strong and can be set to Light or Off.

Striking is forgiving on timing and strict on risk. A swipe made any time the ball is on its way is held and played at the right moment, so being early is never a miss; the closer the release to the ideal moment the better the contact (`CONFIG.timing.touch`). A swiped shot that isn't Perfect is scattered around its target by an amount that grows as timing gets worse, and more for a flat drive than for topspin, so going for the lines is a real choice.

Also new: sidespin in the physics (the topspin lift law turned on its side, plus a sideways kick off the bounce; `solveCurved` aims off so the ball still lands on the target), three surfaces that change bounce height and grip (`CONFIG.surfaces`, applied per match by `configFor`), and a World Tour of seven opponents, each a CPU level with a few numbers replaced (`CONFIG.tour`). Hard and Medium gained `attack`, the chance a drive goes for the open court. Tour stars and lifetime numbers are kept in localStorage (`tennisTour`, `tennisStats`). All sound is synthesised with WebAudio; there are no audio files.

Difficulty was set with headless bots that run and swipe with human-like delays and errors, not with people: a beginner-like bot beats Easy, splits with Medium and loses to Hard. It needs checking against real play.

## 2026-11-14 — Story Maps gets a likes API

Story Maps stops being static-only: a small Worker (`apps/story-maps/src/worker.js`) serves the built site and a likes API, copying Arcade's play counter. All counts are one JSON blob in a KV namespace (`LIKE_COUNTS`), `GET /api/likes` is cached for 30 seconds, and `POST` / `DELETE /api/like/<id>` add or take back a like. Only built stories in `manifest.json` (bundled into the Worker) are accepted, so adding a story needs no Worker change. Writes are limited to 20 a minute per IP with the Workers Rate Limiting binding. There are no accounts: one like per reader is kept by the page in localStorage, which a determined reader can get round; that is accepted for a friendly counter. As in Arcade, the read-modify-write is not atomic, so two likes at the same instant can lose one. Counts are public, on story pages, front-page cards and Browse (which also gets a "Most liked" sort; Oldest first stays the default), and hidden while 0. Notifications of new stories (an RSS feed first, a hosted email service later) are left for when stories are added occasionally.

## 2026-11-14 — Story Maps counts reads; likes only from the end card

Every opening of a story page now counts as a read, repeat visits included, so readers don't have to finish. Reads are public beside likes: on the end card, front-page cards and Browse, which gains a "Most read" sort. Likes move to the end card only, so a like comes from someone who reached the end; the top bar shows the count but can't be tapped. Reads get their own KV namespace (story-maps-count, binding `READ_COUNTS`) and likes stay in theirs (`LIKE_COUNTS`), so the two never overwrite each other and can be reset separately. The rate limit is renamed `WRITE_LIMITER`, since it now covers every write. `GET /api/stats` replaces `GET /api/likes` and returns both. A read is a write, so the Free plan's daily KV write limit (shared with Arcade's play counts) now grows with traffic; at today's traffic it is far off, and a read that fails is simply not counted.

## 2026-11-14 — Story Maps: Explore opens on Timeline; ticks mean read

Explore's tabs are Timeline, Browse, Atlas, and it opens on Timeline. Most readers are on phones, where the atlas's world map is small; the timeline reads well at that size and is the heart of Explore. Atlas stays one tap away, and links to `#atlas` still open it.

A ✓ anywhere (Browse tiles, timeline blocks, front-page cards) now means you have read a story map, not that you opened an entry's page: a story's own tile when you reach its last chapter, a chapter tile when you reach that chapter. Entries without a story map get no tick, so a story map added later never looks already read. The counter beside the tabs counts story maps read. Story pages remember the furthest chapter reached so ticks survive going back.

## 2026-11-17 — Story Maps: a Mediterranean basemap at 40 units per degree

Rome (the Republic, the Empire and the Holy Roman Empire) needs Britain, Iberia, North Africa, Egypt, Anatolia and Mesopotamia on one map, and the `europe` map stops at 35°N and 32°E, which would cut off Alexandria, Antioch and Carthage's hinterland. A new `mediterranean` basemap runs from 11°W to 46°E and 28°N to 57°N at the same 40 units per degree as `europe`, with a stretch of 1.35 for its middle latitude. Like `near-east`, its coastlines and lakes are Natural Earth data (1:10m land, 1:50m lakes, 1:10m rivers, all public domain), simplified once with a throwaway script that is not kept; from now on it is plain data. The Tiber is too short for the river data and is drawn by hand. `europe` and `near-east` stay as they are.

## 2026-11-23 — Story Maps: a Wars and Campaigns subject

Wars get their own subject on the Humankind shelf, after Chronicles: Wars and Campaigns (`wars`). A war goes there when it is the subject of its story (The Kalinga War, the two World Wars); a battle that is one chapter of a dynasty (the three battles of Panipat, in The Mughal Empire and The Marathas) stays in that dynasty's story rather than being copied out. The Kalinga War moves from Chronicles; story pages live at `/<id>/` whatever their subject, so its address and its reads and likes are unchanged. No collections yet: Ancient and Modern can be split out once there are enough stories to need it.

## 2026-11-23 — Arcade: Wildcard, and how it goes online

Wildcard is a Crazy Eights family card game with our own name and card art, not a copy of a commercial game. It ships first as single player against 1, 2 or 3 bots (Arcade 1.75.0), and that mode stays offline and unlimited once online tables arrive. Its rules are a pure `engine.js`, like Tennis's, so the same file can run in the browser and in a Worker.

Online play follows Stickyard's pattern: one Durable Object per table, WebSocket Hibernation, the server as the only authority. Unlike Stickyard, players have hidden hands, so the server deals and shuffles and sends each player only `viewFor` their seat. It goes in the existing Arcade Worker rather than a new app.

Tables are joined by room code only; there is no public lobby, which is simpler and safer. There is no passcode either: everyone, the owner included, gets the same limit of 5 new rooms per IP per day, and joining is unlimited. The count lives in one small Durable Object, as Stickyard's `Limiter` does, because a daily count needs to be exact (KV isn't, and its free tier allows only 1,000 writes a day), and the Rate Limiting binding only works per minute. IPs are hashed with a daily salt and never stored or logged raw. A site-wide daily cap and idle-room expiry keep it inside the free tier if someone gets round the per-IP limit with a VPN. People sharing one IP (home Wi-Fi, mobile networks) share the allowance; that is accepted.

Slice 2 (Arcade 1.76.0) went live before the daily limit, with a per-minute limit on new tables (the Rate Limiting binding) and a same-origin check on both routes in the meantime. A player who disconnects mid-game is replaced by a bot, so one dropped phone can't stall a table; reconnecting to your seat comes with the daily limit in slice 3. Starting a table needs two people, so solo play never touches the server.

Slice 3 (Arcade 1.77.0) adds the daily limit as decided above, in a `WildcardLimiter` Durable Object, with the site-wide cap set at 100 new tables a day (a constant, easy to change once real use is known). The per-minute limit stays in front of it so a burst never reaches the one object. The daily salt is made by the object itself and thrown away at the next UTC day, so no secret is needed. A seat now stays its player's for the whole game: a bot plays it while they are away (after 20 s on their turn) or quiet (45 s), and they take it back by reconnecting or tapping "I'm back". When nobody at a table is connected, the game waits instead of bots playing it out.

## 2026-11-27 — Arcade: Nightrunner, the first 3D game

The owner wanted an action game whose visuals look clean and real, and shape-drawn canvas characters didn't get there. Nightrunner is 3D instead: three.js with free, professionally made, animated low-poly models (Quaternius and Kenney, both CC0, so they are safe in a public repo). A playable prototype was checked on a private page before it came here.

That breaks the arcade's "one self-contained HTML file" rule in two ways, accepted for this game only. three.js loads from jsDelivr, pinned to 0.170.0, through an import map rather than being vendored or bundled, so there is still no build step. The models live beside the page in `games/nightrunner/models/` (about 1.9 MB of .glb, with a LICENSE.txt naming every source). They came from the `@netforge/asset-library-files` npm package, whose NOTICE records each pack's CC0 licence, and were decoded from meshopt compression so the page needs no WebAssembly decoder. Quaternius's own downloads (Google Drive) and kenney.nl refused automated downloads.

## 2026-11-27 — Arcade: Coral Drift, a 3D dive built from real models and scans

The owner asked for a realistic scuba dive: real buoyancy and air physics, water sounds and a bright, colourful reef to explore. A first version drew everything in code and was judged too cartoonish, so the reef was rebuilt from free models and 3D scans of real coral, fish, a turtle, a ray and a sunken boat.

Coral Drift follows Nightrunner's exception to the single-file rule (three.js 0.170.0 by import map from jsDelivr, models beside the page in `games/coral-drift/models/`, about 3.4 MB). Sources: Sketchfab (CC-BY and CC0 only; non-commercial models were skipped, which is why there is no manta), Smithsonian scans and a Poly Haven texture (CC0). Every file is credited in `models/LICENSE.txt`. CC-BY needs that credit to stay with the files.

The raw downloads were up to 80 MB per model, so they were reduced with gltf-transform and meshoptimizer. Photogrammetry scans had their textures baked into vertex colours before simplifying, which kept them looking right at 300-6,000 triangles; each coral has a detailed and a light version, switched by distance. To download, the session's environment was allowed to reach Poly Haven and Sketchfab, with the owner's Sketchfab API token stored as an environment secret (never in the repo).


## 2026-11-28 — Arcade: Forest Explorer, realistic scenery with a stylised hero

The owner wanted a daylight 3D forest adventure that looks as real as Coral Drift. Mock-ups were made first: an all low-poly version, then a realistic one. The realistic hero was the problem: freely licensed realistic people on Sketchfab either have no animations or one, and the one model with run and jump ("Girl explorer") falls apart in three.js. The owner chose realistic scenery (Poly Haven CC0 scans and textures, Sketchfab CC-BY trees and elk) with Quaternius's stylised, fully animated hero and animals.

It follows the 3D games' exception to the single-file rule (three.js 0.170.0 from jsDelivr, models beside the page in `games/forest-explorer/models/`, credits in its `LICENSE.txt`). At about 8 MB it is the heaviest game; the owner said the target is the best experience on broadband and good phones, so assets were only stripped of what isn't seen (unused animations, the packs' extra meshes, quantized geometry, smaller texture files) and the game protects frame rate instead, with a Medium graphics setting it falls back to by itself.

## 2026-12-02 — Arcade: Drumfront rebuilt, split into modules

Drumfront was rebuilt as a full rhythm-command game (call-and-response
drumming, five commands, nine missions, hunts, a forge, two bosses and an
endless trial). The owner asked for a big overhaul and said it may break
the one-file rule, so it is `index.html` + `style.css` + plain ES modules in
`games/drumfront/js/`, still with no build step. The rhythm rules live in a
pure module tested by `scripts/drumfront.test.mjs`. Everything (art, music,
names, rhythms) stays original rather than copying the game that inspired
the genre.

## 2026-12-02 — Arcade: Jungle Runner rebuilt as modules; no guide link in games

Jungle Runner was rebuilt from a portrait one-hit runner into a landscape
side-scroller with trails, stars, endless and daily runs, outfits and
upgrades. It follows Drumfront's layout (`index.html` + `style.css` + ES
modules in `games/jungle-runner/js/`, no build step), with the run rules in
a pure `course.js` tested by `scripts/jungle-runner.test.mjs` (fair hazard
spacing from the jump arc, and bots that must clear or fail set trails).

The owner asked that games stop showing the "Get the guide" link, since the
landing page already carries it. `game-embed.js` takes `data-guide="off"`
to leave it out; Drumfront and Jungle Runner use it now, and every refresh
adds it (rule in `docs/arcade-refresh.md`). Games not yet refreshed keep the
link until their turn.

## 2026-12-03 — Arcade: Fin Dash rebuilt as modules

Fin Dash was rebuilt from a portrait flap game with Easy/Hard into a
landscape one-tap swimmer: ten dives through five reef zones, stars,
Riptide replays, open water and a daily dive, fish to unlock and upgrades.
It follows the Drumfront / Jungle Runner layout (`index.html` + `style.css`
+ ES modules in `games/fin-dash/js/`, no build step), with the run rules in
a pure `reef.js` tested by `scripts/fin-dash.test.mjs`. Fairness comes from
a safe lane that every pattern is built around, moved only as far as the
fish can climb or sink in the time available.

## 2026-12-03 — Arcade refreshes fit each game and keep the arcade varied

Owner's rule, logged in `docs/arcade-refresh.md` (2a): landscape only when a wide screen helps the play, levels and a level map only when they suit the game, and no two refreshed games with the same shape. Jungle Runner and Fin Dash had converged on landscape plus ten levels on a map with stars, a daily run and a skins shop. Star Salvo is the first under the rule: portrait, one continuous run through four sectors with bosses, and grazing, a salvo, chains and medals that unlock perks instead. Same multi-file layout as Drumfront (`index.html`, `style.css`, ES modules in `js/`, no build step).

## 2026-12-03 — Arcade: Trebuchet rebuilt as turn-based tactics

Trebuchet was a path tower defence much like Castle Hold. The owner wanted a
"defend the castle" strategy game with more variety and tension, and picked
turn-based tactics: a portrait 7x10 grid, every foe's next move shown before
you act, a few orders a turn, and ten short sieges with their own map and
twist, plus an endless Last Stand. Under the arcade-refresh rule (2a) it
differs from Castle Hold (real-time, landscape, one seven-night run) by being
turn-based, upright, and a chronicle of short sieges with seals and oaths as
the reason to return. Same multi-file layout (`index.html`, `style.css`, ES
modules in `js/`, no build step), with the rules in a pure `rules.js` tested
by `scripts/trebuchet.test.mjs` and played by bots in
`scripts/trebuchet-bot.mjs`.

## 2026-12-03 — Arcade: Safari Rescue becomes a sanctuary sim, built in phases

Safari Rescue was a copy of Lane Racer's three-lane dodge that nobody played.
Rather than retire it, the owner chose to grow its idea (rescuing animals)
into a wildlife sanctuary management game: animals, visitors and finance,
with hands-on rescue missions and a story. It is too big for one session, so
it is built in six phases (`docs/safari-rescue/plan.md`), one session each,
every phase merged and deployed so the owner can try it on their devices.
Phases 1-3 ship to an unlisted, noindex preview at
`/games/safari-rescue/next/`; phase 4 swaps it in for the old game. Same
multi-file layout as Drumfront (no build step), with the simulation in pure
modules tested with `node:test`. The owner also moved Safari Rescue, Koala
Climb and Plot Defender to the front of the arcade refresh queue as the
weakest games.

## 2026-12-03 — Arcade: Safari Rescue's sanctuary replaces the old game

Phase 4 of the rebuild swapped the sanctuary in at `/games/safari-rescue/`
(1.93.0). The old lane-dodge page is gone and the preview address redirects
to the game, so there is one address for search engines. The game moved from
the Arcade category to Strategy, next to Losing the Plot's farm economy,
because it is a management sim rather than a reflex game. Rescue tracking
follows prints, broken grass and fur, not blood, to keep it gentle for
younger players.

## 2026-12-05 — Arcade: Koala Climb rebuilt as one upright climb

Koala Climb was a two-lane tap game with no music, no saved progress and a
look close to the tap-a-side tree games. The rebuild keeps the phone upright
(a tree is tall, one thumb is enough) and keeps one continuous climb rather
than levels, so it differs from the map-and-stars runners. Its own pieces:
swapping sides of one gum tree, a leap that costs a spring, hazards that
each warn differently (falling gumnuts, napping possums, magpies that lock
onto your side, gusts), and a wardrobe and a Field Guide of the tree's
creatures as the reasons to return. Same multi-file layout as Star Salvo
(no build step), with the rules in a pure `climb.js` tested by
`scripts/koala-climb.test.mjs` and played by `scripts/koala-climb-bot.mjs`.

## 2026-12-05 — Arcade: Regatta rebuilt as a wind-driven sailing race

Regatta was a drift-through-the-buoys game the owner didn't like. It jumped
the refresh queue and is now a real sailing race against three rival
skippers: speed comes from your angle to the wind (a polar table with a
no-go zone), so you zig-zag upwind with tacks, read gusts, lulls and wind
shifts, and keep out of other boats' wind shadows. Shaped apart from the
other refreshes: **landscape**, because a course needs width to lay out
tacks and see the fleet; **no level map**: three seasons of races scored on
points (a podium opens the next season), a daily race, and sail designs as
the reasons to return. The owner asked that the boats look like boats and
the sea life like real animals (whales, dolphins, sharks, fish, turtles,
gulls), drawn top-down with height. Same multi-file layout as Fin Dash (no
build step), with the rules in a pure `race.js` tested by
`scripts/regatta.test.mjs`, and seasons played by `scripts/regatta-bot.mjs`.

## 2026-12-05 — Arcade: Plot Defender rebuilt around a harvest you can win back

Plot Defender was a free-placement tower defence with lives, beeps for sound
and no saved progress. The rebuild keeps the genre but shapes it apart from
Castle Hold (landscape, nights and a keep) and Trebuchet (turn-based): it is
**held upright** (a tall plot with the path snaking down suits one hand), you
plant on **marked soil spots** instead of guessing where placement is allowed,
and **the veg is the health bar**: pests walk to the beds they like, munch,
and carry a vegetable back out, so knocking out a thief returns it. Eight
plots are judged like a village show (ribbons by the share of harvest kept,
one measure rather than three stars), a first prize puts that plot's veg on a
Show Bench, and Open Day is endless. No Easy/Hard: difficulty rises plot by
plot. Same multi-file layout as Koala Climb (no build step), with the rules in
a pure `rules.js` tested by `scripts/plot-defender.test.mjs` and played by
`scripts/plot-defender-bot.mjs`.

## 2026-12-05 — Arcade: Shard Rush rebuilt around stained-glass windows

Shard Rush was one endless match-3 board with an 8-12 second countdown per
move, five identical hexagons told apart only by colour, no music and a best
kept per tab. It jumped the refresh queue at the owner's request. The rebuild
stays upright and shapes it apart from the other refreshes: **a collection,
not a level map with stars**. Twelve stained-glass windows in three halls,
each lit or Radiant (one extra measure), make up a Gallery. Its own mechanic
is that **the window is the goal**: every shard you clear flies up and lights
a pane of its colour, so the picture appears as you play. Each colour has its
own cut so the shards read without colour, the per-move countdown is gone
(Rush keeps a 75 s score chase where specials win time back), and glints buy
boosters. Same multi-file layout as Koala Climb (no build step), with the
rules in a pure `rules.js` tested by `scripts/shard-rush.test.mjs` and played
by `scripts/shard-rush-bot.mjs`.

## 2026-12-06 — Arcade: Losing the Plot becomes an allotment sim, built in phases

Losing the Plot was meant to be an allotment sim of the whole growing
season, but came out as a reaction game: tap the grid tile whose need
icon (water, feed, weed, harvest) is about to time out. The owner chose
to rebuild it, like Safari Rescue, in six phases
(`docs/losing-the-plot/plan.md`), one session each, every phase merged and
deployed. Phases 1-3 ship to a noindex preview at
`/games/losing-the-plot/next/`; phase 4 swaps it in. To stay apart from
Safari Rescue (a park map in real time) and Plot Defender (pests on a
path, the village show), it has a plan view of the whole plot and a side view of a row with the soil cut away, is played one
visit at a time with the week passing between visits, with jobs done by
hand, and the allotment committee's inspections as the stakes (the
title). Same multi-file layout, the simulation in pure modules tested
with `node:test`.

## 2026-12-10 — Arcade: Hoops rebuilt as a street tour with trick calls

Hoops was a single 60 s shootaround on a flat teal box, with thin beeps,
no music, time bonuses that a good player could ride and a best kept per
tab. It jumped the refresh queue at the owner's request (wave 2, size S,
but the diagnosis asked for more than a polish). It stays **upright** (one thumb, the arc
needs height) and keeps the front-on flick physics. Shaped apart from the
other refreshes: **a tour of five courts opened by score keys**, not a map
with stars; **the Call** as its own mechanic (a chalkboard names a trick,
land it in three shots for a bonus); **around the world** spots that move
you after every make; and a **Trick Card** of twelve stickers as the reason
to come back. The time bonuses are gone: sixty seconds is sixty seconds.
Same multi-file layout as Koala Climb (no build step), with the rules in a
pure `shot.js` tested by `scripts/hoops.test.mjs` and played by
`scripts/hoops-bot.mjs`.

## 2026-12-10 — Arcade: portrait games go fullscreen too

The owner wants every game to use the whole screen, portrait ones
included, for the room. `game-embed.js` gains `data-fullscreen="portrait"`:
the same no-navbar mode as landscape, locking portrait instead, and in
portrait `kbSetChromeHidden(true)` also hides the corner back button, which
would otherwise sit on the play area (the pause menu leads back to the
title, where it shows again). Hoops is the first. The portrait games
refreshed earlier keep the nav bar until each is brought in line.

## 2026-12-10 — Arcade: Salvo rebuilt as a ladder of admirals with orders

Salvo was a letterboxed checkerboard with pill-shaped ships, Easy/Hard, thin
beeps, no music, the guide link and a per-tab best counted in shots. It was
the next game in the refresh queue (wave 2, size M, flagged as close to the
grid-battle classics), so it keeps the genre's grid and alternating shots
and drops everything else: its own fleet (flagship, frigate, ketch, gunboat,
skiff, drawn from above as painted cartoon boats), five animal admirals with
faces, banter and habits of their own, and **orders** as the game's own
mechanic: sonar, broadsides, twin shells, torpedoes and mortars that load
turn by turn and ride on a ship, so sinking it silences them. It stays
**upright** (a turn-based board for one thumb) and goes fullscreen.
Shaped apart from the other refreshes: a **ladder of rivals** (beat one to
open the next) where each **captured flag adds an order or a slot** to your
loadout, plus a dare medal per admiral; no map, no stars, no run. Same
multi-file layout as Hoops, with the rules and the admirals' aim in a pure
`battle.js` tested by `scripts/salvo.test.mjs` and played by
`scripts/salvo-bot.mjs`.

## 2026-12-10 — Arcade: Word Circle rebuilt on a real dictionary

Word Circle picked at random from 29 hand-written puzzles (13 on Easy, 8 on
Medium and Hard), so the owner kept seeing the same circles. It now ships a
dictionary built from SCOWL (permissive licence, notice kept in the file),
generated by `scripts/word-circle-words.mjs` into a 166 KB module (62 KB
gzipped): 6,000 everyday words for the board and roots, 18,000 less common
ones that count as bonus words, with a blocklist for rude and cruel words.
Circles are built from it in the page, and each player's road walks a fixed
shuffle of the roots so none repeats (about 2,900 fair circles). The clue per
word went: it can't be written for generated words, and hints now show
letters. Shaped as one endless road through eight places with a Word Book
and bonus words, held upright and fullscreen; same multi-file layout as Hoops.

## 2026-12-10 — Arcade: Burrow Bash rebuilt as a day in the garden

Burrow Bash was a DOM page: a flat green box with nine brown ovals, one kind
of mole, a "+1", beeps, no music, Easy/Hard, a 30 s round, the guide link and
a per-tab best. The owner asked for it next (wave 2, size S). It is rebuilt
on a canvas with the same multi-file layout as Hoops, held **upright** (one
thumb, a 3 x 3 garden) and fullscreen. Shaped apart from the other
refreshes: **one round is a whole day in a minute**, dawn to the night rush,
with a best day rather than levels; its own mechanic is **the tunnels** (a
soil bump runs to the hole a critter will pop from) and **five critters with
their own rules** (two bonks for Tinhat, leave Prickle alone, Skip hops on,
Gilt is rare); and the reason to come back is the **Shed**, where turnips
banked from every round buy mallets and ornaments that appear in the garden
you play in. No Easy/Hard: the day ramps. Rules in a pure `rules.js` tested
by `scripts/burrow-bash.test.mjs` and played by `scripts/burrow-bash-bot.mjs`.

## 2026-12-11 — Arcade: Mosaica rebuilt as a tile kiln with a Courtyard

Mosaica was one inline page marked "Phase 1 core loop only": a muddy brown
box under the nav bar, an 8 x 12 board whose top three rows ended the run on
touch (about ten drops for a new player), a 220 ms flash for a clear, beeps,
no music and a per-tab best. The owner asked for it next (wave 3, size M,
flagged for falling-block classics). It is rebuilt with the same multi-file
layout as Hoops, held **upright** and fullscreen, keeping its ceramic look
and its own drop-down-a-column play. Shaped apart from the other refreshes:
**one firing is one run**, heating from Warm to Blaze; its own mechanics are
**gold seams** (mend a nearly full row) and **ash** rising on a visible
count; and the reason to come back is **the Courtyard**, where every row
you fire is laid in its own glazes and each finished room opens the next of
five kilns. Rules in a pure `rules.js` tested by `scripts/mosaica.test.mjs`
and played by `scripts/mosaica-bot.mjs`.

## 2026-12-11 — Arcade: Lexigrid's daily word comes from a frozen, shuffled list

Lexigrid picked the day's word by stepping down an alphabetical list of 505
words, so once you had played a day you knew roughly where tomorrow's word
sat in the alphabet. The owner asked for it to be refreshed next for that
reason. The day's word is now `ANSWERS[order(lap)[k]]`: a seeded shuffle of
the whole list per lap of 892 days, the same for every player, with no
server. The list grew from the old 505 to 892 by adding the five-letter
everyday words of Word Circle's SCOWL dictionary, less plurals, past
tenses, American-only spellings and a few unkind words. Because any change
to the list reshuffles every day, `ANSWERS` is frozen and the tests pin it.
A server-side word of the day would hide the list from the page's source,
but every daily-word game ships its list, and a Worker for this alone is
over-engineering. Rebuilt with the same multi-file layout as Word Circle
(print-room look, Proof Book with late editions and tile finishes, Strict
press), with rules in a pure `rules.js` tested by `scripts/lexigrid.test.mjs`.

## 2026-12-11 — Arcade: Lexigrid counts how everyone did, in a Durable Object

The owner asked for "how everyone else did today" on Lexigrid's result
card, and to see whether more people are playing. A finished daily sheet is
sent once to `POST /api/lexigrid/tally`, and the card shows how many printed
the word that day, their average and the share you beat, with an Everyone
tab on the guess chart. The counts live in one SQLite-backed Durable Object,
`LexigridTally` (`src/lexigrid-tally.js`), the same shape as Wildcard's
limiter: KV's read-modify-write would lose counts when two people finish at
once, and D1 would be a new database to create by hand. It deploys with the
Worker (migration `v3`), so there is nothing to set up. Only a real sheet
counts: the Worker imports the game's own `rules.js`, checks the day is
today somewhere in the world, and replays the guesses against that day's
answer. Each IP may send four a UTC day, hashed with a salt that is thrown
away daily; no IP and nothing about the player is stored. A day's counts
are kept for good (eight numbers a day), so `GET /api/lexigrid/tally/<day>`
shows how play grows over time.


## 2026-12-11 — Arcade: Globe Quiz ships real map shapes and flag SVGs

Globe Quiz's rebuild draws a real globe and real flags. The old emoji flags
showed as two letters on Windows, and a globe of blobs can't ask "which
country is this?". The shapes are Natural Earth's 1:110m countries (public
domain), taken from world-atlas 2 (ISC) into `js/world.js` (96 KB) by
`scripts/globe-quiz-world.mjs`. The game decodes the TopoJSON itself in
`geo.js`, with no d3 or other library. The flags are flag-icons' 4x3 SVGs (MIT, licence
in `flags/LICENSE.txt`) for the 193 UN members, about 1.2 MB in all, but
each is a separate file loaded only when its question comes up. Both were
fetched once and are committed; nothing loads from a CDN. The game asks
only about UN members, and disputed places are plain land.


## 2026-12-11 — Arcade: Veg Merge retired, Willow takes its place

Veg Merge was next in the refresh queue. It was a 2048 reskin, and a
refresh would still have been 2048 with veg on it. The Puzzle shelf had
eleven games and the garden theme was already used by Plot Defender,
Burrow Bash and Garden Snake, so the owner chose to retire it rather than
refresh it. In its place is Willow, a cricket batting game, because the
owner loves cricket and the Sports shelf had only three games. It is
inspired by the swipe-to-bat genre but everything is our own: the club,
grounds, players, names, art and music. It plays as one-thumb chases held
upright, with the bowler's tells and a daily Super Over (see "Willow
notes" in `apps/arcade/CLAUDE.md`). `/games/veg-merge` now redirects to
`/games/willow/`, and Veg Merge's files and card art are deleted (they
stay in git history). A shark game ("Lifeguard") came up at the same time
and went to `apps/arcade/IDEAS.md` instead: the ocean is already Fin
Dash's and Coral Drift's.


## 2026-12-11 — Arcade: Willow withdrawn

Willow shipped in 1.118.0 and came out again in 1.119.0 at the owner's
call: the batter and the scene looked too crude next to the rebuilt games.
A cricket game needs a strong engine and art (a convincing batter in
motion, a camera that follows the ball), which is more than one session
can build to the arcade's current bar. Veg Merge stays retired, so the
arcade has 39 games. Both `/games/veg-merge` and `/games/willow` now
redirect to the landing page. Willow's code is in git history (PR #253)
if cricket is tried again with a fuller plan.


## 2026-12-11 — Arcade: Air Hockey rebuilt as a league, with timed matches

Air Hockey jumped the refresh queue at the owner's request. The refresh
table suggested a tournament ladder, but Salvo already climbs a ladder of
admirals and Tennis has a tour, so it became a league season instead: you
and five rivals play everyone once, with a live standings table, and topping
it wins a cup and promotion through four tiers. Matches are two minutes
rather than first to N goals: when both sides defend well a first-to-five
match could run for many minutes, and a clock keeps every match short and
lets draws count in the table. It is split into `index.html`, `style.css`
and ES modules in `js/` like the other rebuilds, with the rules, the AI and
the league pure and tested (`scripts/air-hockey.test.mjs`).


## 2026-12-12 — Arcade: Slice Master becomes Chop Stall

Slice Master shared its name and its loop (flip the knife, slice, gamble on a
multiplier tower) with a well-known mobile game, so instead of the polish
pass the refresh table planned, it is rebuilt as an original game under a new
name: Chop Stall, a street-food stall at a night market. Order tickets hang on
a rail and say what each customer wants: SLICE (one cut), DICE (three cuts
before the pieces land; time slows after the first) or TAP (catch an egg
whole). Chopping anything no ticket wants is waste. That keeps it clear of the
best-known fruit-slicing game too: no bombs, no juice splashed on the
background, no dojo. The owner chose this direction from three options after
playing a prototype on a private page. The reason to come back is a menu that
grows with fame (everything you have ever taken) and dishes you master by
serving them, not levels or stars. It has no characters to animate, which was
what sank Willow; the cut itself (pieces really split along the swipe and
show their cross-section) carries the look. It moves to `/games/chop-stall/`,
with `/games/slice-master` redirected there, so its play count starts again.
Like the other rebuilds it is `index.html`, `style.css` and ES modules in
`js/`, with the rules pure and tested (`scripts/chop-stall.test.mjs`) and a
balance bot (`scripts/chop-stall-bot.mjs`).

## 2026-12-12 — Arcade: Slide becomes a lantern show

The refresh table planned picture packs and move-count stars for Slide, but
stars and level maps are what many refreshed games already use, so it is
shaped around a magic lantern instead. Each puzzle is a painted glass slide;
tiles in their place are projected on a theatre screen above the board, and
a solved slide animates. The twenty slides tell five four-slide stories,
played in order from 3 x 3 to 5 x 5, and a finished story plays as a show:
the reason to come back is the stories and sharpening each slide, not stars.
Grading by moves needs a fair target, so each shuffle comes from a generated
bank with an exact par (IDA* with Manhattan distance and linear conflicts),
and focus (Soft, Clear, Sharp) is measured against it; a full 5 x 5 shuffle
has no practical exact par, so 5 x 5 scrambles are shorter walks. The
lantern room adds the player's own photo, cropped in the browser and never
stored or sent. Like the other rebuilds it is `index.html`, `style.css` and
ES modules in `js/`, with the rules pure and tested (`scripts/slide.test.mjs`)
and a balance bot (`scripts/slide-bot.mjs`).

## 2026-12-12 — Arcade: Inkgrid becomes a river scroll

The refresh table planned picture packs and a daily puzzle for Inkgrid, but
a daily board is Lexigrid's hook and packs of pictures are close to Slide's
stories, so it is shaped around one long scroll instead. Twenty pixel
pictures make a single river in five stretches (8 x 8 up to 12 x 12), each
stretch a strip cut into four square panels that share their edge column.
That shared column is the game's own mechanic: a finished panel's edge is
carried into its neighbours as known squares, so all four panels of a
stretch open together and the order you ink them in matters. A finished
panel is washed in watercolour and animates on the scroll. The reason to come
back is the river itself and a red seal for each panel inked without hints,
not stars or a daily. The old game drew from a few bitmaps rotated at
random, so its pictures were often sideways and the reveal meant little; the
new pictures are fixed, and `scripts/inkgrid-bank.mjs` checks every panel
has one answer that line logic alone reaches, adding a few given squares
where it doesn't (0 to 4 per panel). Like the other rebuilds it is
`index.html`, `style.css` and ES modules in `js/`, with the rules pure and
tested (`scripts/inkgrid.test.mjs`) and a balance bot
(`scripts/inkgrid-bot.mjs`).

## 2026-12-12 — Blanketby: a bedtime story series

A new app, Blanketby (`apps/blanketby`, `blanketby.krishnabuilds.dev`): short, animated, original bedtime stories for toddlers, with ambient music and a narrated voice, built in phases (`docs/blanketby/plan.md`). Narration is made once per story with a text-to-speech service and served as static audio, because the browser's built-in speech voice sounds robotic and differs on every device, and live calls would need a key in the page. Music is generated in the browser with the Web Audio API, so there are no music files or licences. Everything is designed to wind a child down: dim warm colours, slow motion, a fade to black at the end, nothing playing next on its own, and a screen-off mode. No accounts, analytics or stored data about the child.

## 2026-12-12 — Blanketby: one picture per story, and a camera

Each Blanketby story is drawn as one SVG of the whole village, and each scene
is a camera position plus a few flags (lanterns lit, someone asleep) rather
than a separate picture per scene. The village stays the same place from
scene to scene, the camera can drift slowly between spots instead of cutting,
and a story's art is one file to draw and keep consistent. Flags are CSS
classes, so all motion is plain CSS that the player slows down as the story
goes on. The site is a Worker with static assets only, as there is nothing
to compute on the server.


## 2026-12-12 — Blanketby: the shelf remembers only the last story

Blanketby's home page is a shelf of stories, and it picks up where the parent
left off: the story last played goes first, and a story left part way through
offers to carry on from that scene. All it keeps is one small entry in
`localStorage` (`blanketby-last`: the story, the scene, whether it was read or
listened to, and whether it reached goodnight), on the device only. No list of
stories read, no play counts, nothing sent anywhere. Each new story copies the
village picture and changes only what its story needs, rather than sharing one
village file: a story stays one folder that can be drawn and checked on its
own.

## 2026-12-12 — Kathalu: Telugu village tales with painted pictures

A new app, Kathalu (`apps/kathalu`, `kathalu.krishnabuilds.dev`): original village folk tales in the spirit of the 1990s Telugu story magazines, told aloud in Telugu, with the words in Telugu and English. It is its own app rather than a Blanketby story because it is for a different audience and mood (bright daytime tales for any age, not toddlers winding down), in another language, and drawn another way. The first story is Bangaru Cheruvu (The Golden Lake).

The pictures are painted with an image model (one character sheet first, then each scene drawn from it so the people stay the same) and committed as JPEGs, because hand-drawn SVG could not give the painted magazine look. The motion is ours, in the page: a slow camera across each painting and weather drawn on a canvas over it (heat, dust, rain and lightning, sparkles, petals). As in Blanketby, the narration is recorded once with a text-to-speech service (ElevenLabs) and served as a static MP3; no key is in the repo. One recording covers the whole story, and everything on the page follows its playback time, so pausing and jumping to a scene need no timers. Caption timings come from a forced alignment of the recording. The Telugu fonts (Ramaraja and Mandali) are self-hosted from Fontsource, so pages make no requests to other sites.

## 2026-12-13 — Kathalu: narration moves to Gemini TTS

From the fifth story (Chillu Kunda), Kathalu's narration is recorded with Google's Gemini TTS (`gemini-3.8-flash-tts`, voice "Kore") instead of ElevenLabs. In a side-by-side test on the same Telugu paragraph it sounded more natural to the owner than Sarvam, and it follows a storyteller direction written in the prompt (pace, pauses, feeling per line); a 100-second story comes back whole in one request, and its cost is small next to ElevenLabs, whose monthly credits the fourth story used up. The earlier four stories keep their ElevenLabs recordings. As before, the recording is made once and served as a static MP3, and no key is in the repo. Caption times now come from cutting the recording at its pauses and transcribing each piece (Sarvam speech-to-text), which also checks that every word was read.

## 2026-12-16 — Kathalu: classic tales retold, and a library arranged by number, theme and series

Kathalu no longer keeps to original stories only. It also tells the classic tales Telugu families already know, Panchatantra and Tenali Ramakrishna first, in the owner's own words (written with Claude, read by the owner before they ship). These are traditional tales anyone can retell. What stays out: copying any particular modern book's or magazine's text or pictures; adapting a story that is still under copyright; the old magazines' names, look and their signature series (so no Vikramarka and Bethala); and the familiar TV and cartoon looks of Tenali Rama. Characters are painted our own way.

The home page is arranged so it stays the same length however many stories there are: the newest story large, then a shelf of series, then a row per theme of at most ten cards (a theme gets a row once it has two stories), with the full lists on `/themes/<id>/` and `/series/<id>/`. Each story now carries `number` (its place in the library, which sets newest-first order and suits a feed's episode numbers), `published`, `themes` from a fixed list, a one-line `summary`, and optionally `series` (`{ id, part }`) and a `youtube` link. A series is a set of stories in order; a theme is the kind of story; a story can be in both. YouTube is linked out to, not embedded, so pages still load nothing from other sites. Cards use a small WebP made at build time with `sharp`. Nothing is marked free or paid: if a paid tier comes, which stories stay free is a rule the build applies (such as the newest and part 1 of every series), not a field on each story, and story URLs never change, so shared links keep working.

## 2026-12-16 — Kathalu: listen counts in KV, a podcast feed, and Phase 6 before Phase 5

To decide later whether a paid tier is worth it, and to sort by the most loved stories, Kathalu counts listens the way Story Maps counts reads and Arcade counts plays: a small Worker (`apps/kathalu/worker/index.js`) next to the static site, with every story's count in one JSON blob in KV (`GET /api/listens`, `POST /api/listen/<id>`, 20 writes a minute per IP). Kathalu stops being static-only. A listen is counted on the first play of a story, not on opening the page, since a listener who never presses play hasn't heard it; "Then another" counts each story it plays. Counts are public, on cards and story pages, shown from 10 listens so a new story doesn't look lonely. There are no accounts and nothing about who listened is kept; the footer and About page say so.

The counts live in Story Maps' existing reads namespace (`story-maps-count`) under their own key, `kathalu-listens`, rather than a new namespace: the deploy already binds it, and the two apps never touch each other's keys. If they ever need separating, the blob can be copied to a namespace of Kathalu's own. As with Story Maps, the read-modify-write is not atomic (two plays at once can lose one), and the free plan's daily KV write limit is shared with Arcade and Story Maps; at today's traffic it is far off. Cloudflare Web Analytics was built first in the same PR and taken out again: the listen counts answer the question it was for, with no token for the owner to set and no script from another site.

"A new story every week" is a podcast feed (`/feed.xml`, plain RSS with the iTunes tags), not an email list: an email list means storing personal data, which waits for the paywall decision. The feed's episodes point at the same MP3s the pages play. A WhatsApp Channel is ready in the build but parked by the owner until the library has more stories.

The owner chose to build Phase 6 (finding listeners) before Phase 5 (multi-voice narration): Phase 6 has no dependency on it, and Phase 5 starts by waiting on the owner's listening test. When Phase 5 re-records stories, their files in the feed change; podcast apps simply fetch the new audio.

## 2026-12-17 — Kathalu: uploading to YouTube from the pipeline, private until the audit

Kathalu's videos go to its YouTube channel with `pnpm story youtube <id>`, using the YouTube Data API v3 (a resumable upload, then the thumbnail and the `.srt` as a caption track), instead of by hand. It authenticates as the channel with an OAuth refresh token from the environment, never the repo. Nothing uploads until the owner has seen the exact title, description, tags, thumbnail and captions: the dry run prints them with a code made from them, and the upload runs only with that code. Uploads are locked to private (`AUDIT_PASSED = false` in `tools/lib/youtube.mjs`, held by a test) because Google forces an unaudited app's uploads private anyway, and the owner wants it so until the audit passes; changing it is a reviewed PR that records the audit here. Videos are not marked made for kids (the stories are for families together, and "made for kids" turns off comments and the mini-player), and they declare the AI-made voice and pictures. It costs no money and no Gemini credit: about 2,052 of YouTube's 10,000 free daily API units a story. A privacy policy at `/privacy/` covers the site and the upload tool, for the OAuth consent screen and the audit.

## 2026-12-19 — Arcade: Word Search becomes Crosstown

The owner asked for Word Search to become a crossword. It is rebuilt as
Crosstown (new folder `games/crosstown/`, the old address redirects): a
freeform crossword drawn as a town at dusk, where each answer is a street
that lights its lamps when it is right. Clues are a hand-written bank per
quarter, not a dictionary, because good crossword clues can't be generated
and a large word list without clues makes unfair grids; grids are built
from the bank by a seeded generator, so the 32 neighbourhoods are the same
for everyone and night shifts are endless. The reason to come back is the
town map filling in and a landmark per neighbourhood (circled letters, named
early for an early bird), not stars or a daily, which other games already
use. The owner asked whether a letter wheel should replace the keyboard;
it stays a keyboard, because the wheel is Word Circle's own mechanic and the
signature look of the best-known word-connect apps, and Easy streets (keys
not in the answer fade) gives the same help without it.

## 2026-12-25 — Swara Slide counts plays

The portal gains a small Worker for one thing: `/api/swara/plays`, a count of how often Swara Slide has been started, shown on its start screen and in its settings. It reuses the arcade's KV namespace under its own key (`swara-plays`) rather than creating one. Only the number is stored; the IP address is used for the rate limit and not kept. As in the arcade, two starts at the same instant can lose one.

## 2026-12-25 — Swara Slide is launched

Swara Slide moves from an unlisted test link to a listed app: a card on the home
page, a write-up at /stories/swara-slide, the English and Telugu guide, sitemap
entries, and no more `noindex`. Its logo and icons are the ones in the entry below.
It warns once if the measured audio delay is 90 ms or more, the basic engine is
in use, or the device reports 2 GB of memory or less.

## 2026-12-25 — Swara Slide joins the homepage

Swara Slide is listed on krishnabuilds.dev and in the shared app links, as a beta because it still asks for feedback on its start screen. It stays at `/swara/` on the portal rather than getting its own app folder and subdomain: it is one static page, and moving it would lose players' saved settings and installed copies. Its logo is painted with an image model, and its homepage card is hand-drawn SVG like the other cards, so it follows the theme and moves. It keeps `noindex` for now.

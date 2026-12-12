# CLAUDE.md: Blanketby

Animated bedtime stories for toddlers at `blanketby.krishnabuilds.dev`. Follows the root `CLAUDE.md`; this file only adds what is specific to Blanketby. The plan, its phases and what each phase leaves for the next are in `docs/blanketby/plan.md`; the village and its residents are in `docs/blanketby/design.md`. Read both before changing a story.

## What this is

A static site with a small Node build step, served by a Worker with static assets only (no Worker code). Every page is one self-contained HTML file: `scripts/build.mjs` inlines the shared tokens CSS, `src/blanketby.css` and the `kb-theme` pre-paint script (`src/prepaint.js`; `test/prepaint.test.js` fails if it drifts from `packages/ui`). A story page also inlines its picture, its styles, its data and the player. Nothing else is loaded but the favicon and, once the parent taps Listen, the story's own narration files: no fonts, no analytics, no other requests. Pages are indexed since the launch in phase 3, except the 404 page.

Blanketby is always a dim, warm night, whatever the site theme.

## Commands

From the repo root: `pnpm turbo run build lint typecheck test --filter=@krishnabuilds/blanketby`. Preview with `python3 -m http.server 8080 -d dist` from `apps/blanketby`.

`pnpm narrate` (from `apps/blanketby`, on the owner's machine only) records a story's narration; see "Narration" below.

`pnpm shots <id>` (from `apps/blanketby`, after a build) saves phone screenshots of every scene, portrait and landscape, to `.work/<id>/` (ignored by git). It needs Playwright, which is not a dependency here; Claude Code cloud sessions have it.

## Layout

```
stories/<id>/story.json   title, description, refrain, status and scenes
stories/<id>/world.svg    the whole village for this story, in world units
stories/<id>/world.css    what each scene's flags do to the picture
stories/<id>/cover.svg    its book's little picture on the shelf (ids prefixed, as the shelf shows every cover on one page)
stories/shelf.json        every story id, in the order the shelf shows them; the build fails if one is missing
stories/<id>/narration/   optional: 01.mp3 and on, one per scene, and narration.json (voice, credit, each scene's length and hash)
src/page.html             the shell every page is rendered into
src/core.js               pure player logic (scene state, slowing down, timer, prefs); test/core.test.js
src/music.js              the ambient music, made live with Web Audio
src/player.js             the story page in the browser
src/shelf.js              the home page: puts the story played last first
src/blanketby.css         page styles
scripts/story.mjs         loads stories and checks them (word count, refrain, goodnight, narration up to date); test/story.test.js
scripts/narrate.mjs       records narration with a speech service (keys from the environment only)
scripts/voices.mjs        the speech services and the voices to sample
scripts/mp3.mjs           reads how long an MP3 is; test/mp3.test.js
scripts/seo.mjs           sitemap, robots.txt, canonical, link-preview and JSON-LD tags; test/seo.test.js
scripts/build.mjs         the build; stops on any story problem
scripts/shots.mjs         the screenshots above
public/                   favicon and og.png (the link-preview image, a screenshot of the village at dusk)
```

## How a story plays

- **One picture, one camera.** `world.svg` is the whole village; each scene's `camera` is `[cx, cy, zoom]` in world units, and the player drifts between them. The viewBox is a square around the camera, cropped to fill (`slice`), so keep what matters within about 280 / zoom of the camera's centre across, or a portrait phone cuts it off.
- **Flags carry on.** A scene's `on` and `off` add and remove classes on the stage, and `set` sets `data-` attributes (Moss's spot is `data-moss`). Both carry on into later scenes, so going back a scene undoes the later ones (`sceneState` in `src/core.js`).
- **It winds down.** Every looping animation runs slower as the story goes on (1x to 2.5x slower), and anything inside `data-stop-on="<flag>"` eases to a stop once that flag is on. The music gets slower, quieter and darker, and its tune rests near the end.
- **Two ways to play.** "Read it myself": the parent reads and taps Next. "Listen" (only when the story has narration): each scene's recording plays, the next scene follows after a pause that grows as the story goes on (`sceneGap` in `src/core.js`), and the music dips under the voice (`setDuck` in `src/music.js`). Pause holds the voice and the pause between scenes. If a recording can't play, the page quietly falls back to reading.
- **Screen off** is a black cover over the page, not the phone's lock, which would stop the sound on some phones. The Wake Lock keeps the phone awake under it; a tap shows a faint "Screen on".
- **The end.** "Goodnight" on the last scene, the end of the last recording, or the sleep timer fades the picture to black and the music out over 12 seconds. The timer never cuts the voice off mid-scene: it lets the scene finish first. Nothing plays next. A faint "Read again" (or "Listen again") appears well after.
- **Reduced motion** turns off looping animation and camera drift; fades stay.
- **Picking up again.** The player keeps the story and scene last played in `blanketby-last`. The shelf puts that story first ("Last time", or "Carry on from scene N"), and its cover offers to carry on from that scene, read or listened to as before (`readLast` and `resumeAt` in `src/core.js`). Reaching goodnight marks it done, so it starts from the beginning next time.
- **Stored:** only `blanketby-prefs` (music on or off, timer minutes) and `blanketby-last` (story, scene, listening, done) in `localStorage`.

## Narration

Recorded once, ahead of time, never generated in the page or in CI, and no key ever enters the repo. The owner runs `pnpm narrate samples` to compare voices, then `pnpm narrate <id> <service> <voice>`, and commits `stories/<id>/narration/`. Keys come from the shell or `apps/blanketby/.env.local` (ignored by git). Each scene's recording carries a hash of its words and the voice, so the build fails if the text changes after recording; `pnpm narrate <id>` then records only the changed scenes again. Record only approved text. The cover says the voice is computer-made, which every service's terms ask for (`docs/blanketby/plan.md`, notes from phase 2).

## Writing a story

A new story is a new folder: copy an existing story's `world.svg` and `world.css` (the village and its residents) and change only what the story needs, draw a `cover.svg`, and add its id to `stories/shelf.json`. Check every scene with `pnpm shots <id>`.

Follow "Writing the stories" in `docs/blanketby/plan.md` and the residents in `docs/blanketby/design.md`. The build checks 400 to 800 words, 6 to 14 scenes, the refrain said as its own line at least three times, and the series goodnight ending the last scene. A story is `"status": "draft"` until the owner approves its text, then `"approved"`.

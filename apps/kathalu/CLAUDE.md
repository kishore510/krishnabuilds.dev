# CLAUDE.md: Kathalu

Telugu village tales, told aloud, with painted pictures that move, at `kathalu.krishnabuilds.dev`. Follows the root `CLAUDE.md`; this file only adds what is specific to Kathalu.

**Plan:** the app is being improved in phases, and no new stories are added until they are done: follow `docs/kathalu/plan.md`.

## What this is

A static site with a small Node build step, served by a Worker whose only code is a listen counter (`worker/index.js`, see Finding listeners). Each story page inlines the shared tokens CSS, `src/kathalu.css`, the `kb-theme` pre-paint script (`src/prepaint.js`; `test/prepaint.test.js` fails if it drifts from `packages/ui`), the story's data and the player. It loads only its own pictures, its narration and the self-hosted fonts, and asks its own Worker for listen counts: nothing from other sites, no analytics, no cookies. What it remembers stays in `localStorage` on the device (`kathalu:resume`, where you stopped; `kathalu:autonext`, the "Then another" switch; `kathalu:words`, the words choice), and the footer says so.

The look is an old Telugu story magazine: a vermilion page, a turmeric frame round each picture, warm paper for the words. The same in light and dark, except the paper, which dims.

## Commands

From the repo root: `pnpm turbo run build lint typecheck test --filter=@krishnabuilds/kathalu`. Preview with a server that supports range requests (Cloudflare does; `python3 -m http.server` does not, so jumping between scenes fails there): for example `npx serve dist` from `apps/kathalu`, which has no listen counts, or `pnpm exec wrangler dev` after a build, which serves the Worker too with a local KV.

## Layout

```
stories/<id>/story.json     title, description, narration, lightning times, scenes and captions
stories/<id>/img/s1.jpg…    one painting per scene, 16:9 (1376x768)
stories/<id>/narration.mp3  the whole story, one recording
stories/<id>/draft.md       the draft it was made from (the pipeline's input; not read by the build)
characters/<who>.jpg, .json kept character sheets and looks, for characters who come back
series/<id>.json            a series: Telugu and English names and a one-line blurb
sets/<set-id>.json          a set: three linked stories as one YouTube video (the video only; the site doesn't read it)
src/page.html               the shell every page is rendered into
src/player.js               the story player (inlined)
src/motion.js               the camera, fades and lightning on the story's clock (inlined; the video tool runs it too)
src/fx.js                   the weather drawn over the pictures (inlined; the video tool draws it in headless Chromium)
src/life.js                 moving areas (flame, water, smoke, leaves, cloth) and light over a scene (inlined; the video tool draws it too)
src/home.js                 the home page's "Carry on" link (inlined)
src/all.js                  the All stories page's search, sort and filters (inlined, after fold and pick)
src/listens.js              listen counts on cards and story pages, and counting a play (inlined)
worker/index.js             the Worker: the static site and the listen counter; test/worker.test.js
src/kathalu.css             page styles
scripts/story.mjs           loads stories and series and checks them, and the THEMES list; test/story.test.js
scripts/translit.mjs        Telugu in easy English letters, at build time; test/translit.test.js
scripts/search.mjs          the search index (search.json), fold and pick for /all/; test/search.test.js
scripts/library.mjs         theme and series shelves, what to play next and the play order; test/library.test.js
scripts/site.mjs            the owner's settings: WhatsApp channel, contact (empty ones are left out)
scripts/feed.mjs            the podcast feed, feed.xml; test/feed.test.js
scripts/build.mjs           the build: story, home, All stories, theme, series, About and Privacy pages, card, preview (og.jpg) and lock-screen pictures, the feed and its cover, fonts, 404, sitemap, SEO tags
public/                     favicon and og.jpg (the site's link preview; each story gets its own from s1.jpg)
tools/story.mjs             the story pipeline (pnpm story …), not part of the build; tools/lib/ (video.mjs: the video's ffmpeg graph; overlay.mjs: the weather for the video; shots.mjs: a story's shots.md, its pictures and cut; film.mjs: a story with shots, drawn frame by frame for the video; layers.mjs: a beat's picture and depth's layers from a Gemini repaint; animation.mjs: the optional animated cut; set.mjs: a set's timeline, chapters, captions and joins, test/set.test.js; youtube.mjs: the upload, test/youtube.test.js), test/pipeline.test.js
```

## How a story plays

- **One recording, one clock.** Everything follows `audio.currentTime`: which picture shows, where the camera is, the weather, the caption and the progress bar. Pausing and jumping need no timers.
- **Scenes.** Each has a start time `t` (the first is 0), a picture, an effect `fx` (one of `EFFECTS` in `scripts/story.mjs`) and a camera `cam`: `[scale, x%, y%, scale, x%, y%]`, from the start of the scene to its end, eased. Scales are 1 or more; the player clamps the shift so no edge shows. Optionally `move: [at, scale, x%, y%]`, a second camera move from a line's start (`at`, seconds) to the scene's end, and `cut: "black"`, a fade through black into the scene where the story jumps in time or place; otherwise scenes crossfade. Optionally `areas` (one or two `{ kind, box }`: a flame, water, smoke, leaves or cloth whose own pixels bend a little inside a soft box) and `light` (one or two: `glow` at a point, `dusk`, `dawn`, a `flash` or a passing `shadow` at a time), drawn by `src/life.js` under the weather. Optionally a `beat` (`{ img, t, before? }`, a second picture with one change, faded in on a line, or out with `before`) and `depth` (`{ back, front }`, the people as a see-through layer on a camera that goes a little further than the background's); both are `img.k-layer` beside the scene's picture, and extra inputs in the video. `fx: "none"` draws no weather. A story may also have `shots` in its `story.json` (stories 33 and 34 so far): many pictures a scene, cut like a film, each `{ t, img, fx, cam, cut?, areas?, light? }` with `cut: "hard"` for a straight cut. The stage then plays the shots instead of the scenes' own pictures and fetches each picture about 20 s before it is needed; the scenes still give the dots, the words and the read-along pictures. They come from the story's `shots.md` (`tools/lib/shots.mjs`; `pnpm story shots <id> --write`), never by hand in `story.json`, and `pnpm story video` draws the same shots frame by frame (`tools/lib/film.mjs`). `clip` and `sound` on a shot are for the video only: a moving shot from the work folder. The numbers are in `src/motion.js`, which the video follows too (see "Staging" in `docs/kathalu/making-a-story.md`).
- **The site and the video match.** The YouTube video draws the same weather (`src/fx.js` in headless Chromium), fades and camera. An effect added to one goes in the other, or in neither.
- **Captions** are `[start, end, text]` in seconds, one sentence each, from the recording: cut at its pauses and each piece transcribed (Sarvam `saarika`, at most 30 s a request), or a forced alignment where one is to hand. Audio tags such as `[whispering]` are left out.
- **Words**: the caption and the story text below are in Telugu (the default), Telugu with English letters under it, or English, as chosen with the buttons under the player. The choice is a class on `<html>` (`k-w-te`, `k-w-both`, `k-w-en`) that the styles follow, so it outlasts a "Then another" swap. The English letters are made at build time (`scripts/translit.mjs`): the cues' go in the page data as `lat`, the scenes' in the story text.
- **Lightning** flashes at the times in `lightning`.
- **Reduced motion** turns off the camera, the fades, the weather, the moving areas, the light and depth; the pictures (and a beat) still change, with a cut.

## Bedtime

- **Lock screen** (Media Session): title, `art.jpg` (a 512x512 crop of `s1.jpg`, made at build time), play, pause, previous and next scene, seek.
- **Listen only** puts a black layer over the page and stops drawing; the audio plays on.
- **Then another** swaps the next story's page into this one (`header`, `main` and `footer` from a fetched copy, `pushState` to its URL) and plays it on the same `<audio>`: a new page could not start playing by itself, least of all with the screen locked. The order is `playOrder` in `scripts/library.mjs` (what "Next" shows, then the rest, newest first), skipping stories already played in the sitting. With the screen locked it starts at once; otherwise after a six-second countdown. Keep `k-data` inside `<main>` so it is swapped with the page.
- **Sleep timer** is a wall-clock deadline checked on `timeupdate`, which keeps firing with the screen locked. It fades `audio.volume`, which iOS ignores. Web Audio would fade on iOS too but is cut off in the background there, so it is not used.
- **Carry on** saves the time every 5 s and on pause; it is offered for 30 days.

## Making a story

With the pipeline: `pnpm story new|check|approve|paint|keep|record|time|make|assemble|stage|shots|video <id>` (`make` is paint, record and time in one go) and `set <set-id>` (three assembled stories joined into one YouTube video with bridges and chapters; `youtube <set-id> --set` uploads it) and `youtube <id>` (shows what would go to YouTube, then uploads it private only with the confirm code the owner said yes to) (and, only when the owner asks, the costly `animate <id> --go --budget=<pounds>` for an animated YouTube cut: about £8.60 a story, never past the owner's budget), from a `draft.md` in a work folder outside the repo (`$KATHALU_WORK`, default `~/kathalu-work`). The steps, the draft format and what each one costs are in `docs/kathalu/making-a-story.md`; a session can be told "Make the next Kathalu story" (the `kathalu-story` skill), which takes the next row of `docs/kathalu/backlog.md`, one story per session. The rules that hold whatever the tools do:

- **The stories.** An original village tale, or a classic (Panchatantra, Tenali Ramakrishna) retold in our own words. Never copy a particular book's or magazine's text or pictures, never adapt a story still under copyright, and keep clear of the old magazines' names, look and signature series (see the plan's principle 3).
- **The owner reads the Telugu** before it is recorded. `pnpm story approve` records their read against the exact words; run it only on their word. `record` and `assemble` refuse without it.
- **YouTube**: uploads are private until Google's API audit passes (`AUDIT_PASSED` in `tools/lib/youtube.mjs`, held by a test), and never without the owner's yes to the exact metadata (the confirm code). The OAuth consent screen links to `/privacy/`; keep that page true to what the tool does.
- **Keys** (`GEMINI_API_KEY`, `SARVAM_API_KEY`, and `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`) come from the environment and never enter the repo. The page never calls a service.
- **Voice**: Gemini TTS (`gemini-3.8-flash-tts`, voice `Kore`) through the native API, WAV to a 96 kbps mono MP3 at 44.1 kHz. The first four stories were recorded with ElevenLabs (`eleven_v4`, voice "Nalini"). Rayala Sabhalo Ramakrishna (Tenali 1) is narrated by `Achernar`, softer and younger than Kore, on the owner's choice (a draft's `voice:` sets it).
- **Character voices**: a quote marked `[who] "…"` in a scene's `te`, with a voice for `who` under Voices in the draft, is read in that voice; Kore reads the rest. Each scene is one multi-speaker request (`speakLines` in `tools/lib/services.mjs`), which takes no direction. The marks never reach `story.json` or the captions. Chillu Kunda is told this way (Algenib, Leda, Orus).
- **Speech tags before the quote** (the owner's rule, 2026-12-16): keep a voiced quote in one piece and put any tag before it (పాము నీరసంగా అంది, "…"), or leave a plain అన్నాడు out; never "…," అన్నాడు, "…". The voice already says who speaks, and a tag after or inside a quote sounds artificial. `pnpm story check` warns of any (see "Speech tags" in `docs/kathalu/making-a-story.md`).
- **Pictures**: a character sheet per person first, then each scene with the sheets of the people in it and one style picture; 16:9, no text, 1376x768 in the repo (`gemini-3.1-flash-image`).
- **Captions**: one sentence each, a quote kept with who said it, timed from the recording's pauses and a transcript of each piece (Sarvam `saarika`, at most 30 s a request). The transcript is also the check that every word was read. The four ElevenLabs stories were cut finer, at sentences inside quotes too; a retime with the pipeline would cut them the new way.
- **English letters**: names take their capital from the English text; where the English spells a name differently (Seethamma, not Seetamma), or a word reads badly, add it under Spellings in the draft (`translit` in `story.json`). A key matches the start of a word, so it covers "సీతమ్మకు" too; for a name whose endings change (సోములు, సోములూ), give the stem with its a (`సోముల: Somula`).
- `pnpm build` checks the story; then listen to it through once in the browser.

The page says the voice is computer-made and the pictures are AI-generated, and the About page says how a story is made.

## Finding listeners

- **Link previews**: each story's `og.jpg` is 1200x630 from `s1.jpg`; keep previews under 300 KB, past which WhatsApp shows none.
- **Share** (`#k-share`, in the row of buttons under the player, bound in `mount()` so it survives "Then another") uses the Web Share API, else copies the link.
- **Listen counts** (`worker/index.js`): `GET /api/listens` gives `{ "<id>": n }` (cached 30 s) and `POST /api/listen/<id>` counts one. The player posts once per story, on its first `play` event, so "Then another" counts each story it plays. All counts are one JSON blob under the key `kathalu-listens` in Story Maps' reads namespace (`story-maps-count`, bound here as `LISTEN_COUNTS`); never write Story Maps' `reads` key. An id is accepted only if `/<id>/` is a page on the site, so a new story needs no Worker change. Writes are limited to 20 a minute per IP (`LISTEN_LIMITER`, namespace 1003). `src/listens.js` fills every `[data-listens]` element from a story's first listen (`SHOW`), and the player refills after a swap. KV's free plan allows about 1,000 writes a day across the account, shared with Arcade and Story Maps; a listen that fails is simply not counted. Don't export anything but the default handler from the Worker: Cloudflare treats every named export as an entry point.
- **The feed** (`/feed.xml`) has an episode per story: its guid is the story URL, so never change a story's id. Its cover, `podcast.jpg`, is 1400x1400, the first four stories' opening pictures two by two. `itunes:owner` is added only when `SITE.contact` is an email; Apple and Spotify want one to claim the podcast.

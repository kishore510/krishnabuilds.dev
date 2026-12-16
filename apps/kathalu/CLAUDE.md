# CLAUDE.md: Kathalu

Telugu village tales, told aloud, with painted pictures that move, at `kathalu.krishnabuilds.dev`. Follows the root `CLAUDE.md`; this file only adds what is specific to Kathalu.

**Plan:** the app is being improved in phases, and no new stories are added until they are done: follow `docs/kathalu/plan.md`.

## What this is

A static site with a small Node build step, served by a Worker with static assets only (no Worker code). Each story page inlines the shared tokens CSS, `src/kathalu.css`, the `kb-theme` pre-paint script (`src/prepaint.js`; `test/prepaint.test.js` fails if it drifts from `packages/ui`), the story's data and the player. It loads only its own pictures, its narration and the self-hosted fonts: nothing from other sites, no analytics, no cookies. What it remembers stays in `localStorage` on the device (`kathalu:resume`, where you stopped; `kathalu:autonext`, the "Then another" switch; `kathalu:words`, the words choice), and the footer says so.

The look is an old Telugu story magazine: a vermilion page, a turmeric frame round each picture, warm paper for the words. The same in light and dark, except the paper, which dims.

## Commands

From the repo root: `pnpm turbo run build lint typecheck test --filter=@krishnabuilds/kathalu`. Preview with a server that supports range requests (Cloudflare does; `python3 -m http.server` does not, so jumping between scenes fails there): for example `npx serve dist` from `apps/kathalu`.

## Layout

```
stories/<id>/story.json     title, description, narration, lightning times, scenes and captions
stories/<id>/img/s1.jpg…    one painting per scene, 16:9 (1376x768)
stories/<id>/narration.mp3  the whole story, one recording
series/<id>.json            a series: Telugu and English names and a one-line blurb
src/page.html               the shell every page is rendered into
src/player.js               the story player (inlined)
src/home.js                 the home page's "Carry on" link (inlined)
src/kathalu.css             page styles
scripts/story.mjs           loads stories and series and checks them, and the THEMES list; test/story.test.js
scripts/translit.mjs        Telugu in easy English letters, at build time; test/translit.test.js
scripts/library.mjs         theme and series shelves, what to play next and the play order; test/library.test.js
scripts/build.mjs           the build: story, home, theme and series pages, card pictures, fonts, 404, sitemap, SEO tags
public/                     favicon and og.jpg (the link-preview image)
```

## How a story plays

- **One recording, one clock.** Everything follows `audio.currentTime`: which picture shows, where the camera is, the weather, the caption and the progress bar. Pausing and jumping need no timers.
- **Scenes.** Each has a start time `t` (the first is 0), a picture, an effect `fx` (one of `EFFECTS` in `scripts/story.mjs`) and a camera `cam`: `[scale, x%, y%, scale, x%, y%]`, from the start of the scene to its end, eased. Scales are 1 or more; the player clamps the shift so no edge shows.
- **Captions** are `[start, end, text]` in seconds, one sentence each, from the recording: cut at its pauses and each piece transcribed (Sarvam `saarika`, at most 30 s a request), or a forced alignment where one is to hand. Audio tags such as `[whispering]` are left out.
- **Words**: the caption and the story text below are in Telugu (the default), Telugu with English letters under it, or English, as chosen with the buttons under the player. The choice is a class on `<html>` (`k-w-te`, `k-w-both`, `k-w-en`) that the styles follow, so it outlasts a "Then another" swap. The English letters are made at build time (`scripts/translit.mjs`): the cues' go in the page data as `lat`, the scenes' in the story text.
- **Lightning** flashes at the times in `lightning`.
- **Reduced motion** turns off the camera and the weather; the pictures still change.

## Bedtime

- **Lock screen** (Media Session): title, `art.jpg` (a 512x512 crop of `s1.jpg`, made at build time), play, pause, previous and next scene, seek.
- **Listen only** puts a black layer over the page and stops drawing; the audio plays on.
- **Then another** swaps the next story's page into this one (`header`, `main` and `footer` from a fetched copy, `pushState` to its URL) and plays it on the same `<audio>`: a new page could not start playing by itself, least of all with the screen locked. The order is `playOrder` in `scripts/library.mjs` (what "Next" shows, then the rest, newest first), skipping stories already played in the sitting. With the screen locked it starts at once; otherwise after a six-second countdown. Keep `k-data` inside `<main>` so it is swapped with the page.
- **Sleep timer** is a wall-clock deadline checked on `timeupdate`, which keeps firing with the screen locked. It fades `audio.volume`, which iOS ignores. Web Audio would fade on iOS too but is cut off in the background there, so it is not used.
- **Carry on** saves the time every 5 s and on pause; it is offered for 30 days.

## Making a story

1. Write the story in Telugu, with an English line per scene: an original village tale, or a classic (Panchatantra, Tenali Ramakrishna) retold in our own words. Never copy a particular book's or magazine's text or pictures, never adapt a story still under copyright, and keep clear of the old magazines' names, look and signature series (see the plan's principle 3). The owner reads the Telugu before it ships.
   In `story.json` give it the next `number`, the `published` date, one or more `themes` from `THEMES`, a one-line `summary` for its card, and for a series `"series": { "id": "tenali", "part": 3 }`. Add a `youtube` link once it has a video.
2. Paint a character sheet first, then each scene with the sheet as its reference, so the people stay the same. Ask for 16:9, no text in the picture.
3. Record the narration once with Gemini TTS (`gemini-3.8-flash-tts`, voice `Kore`) through the native API: `POST https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent`, header `x-goog-api-key`, `responseModalities: ["AUDIO"]` and the voice in `speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName` (the OpenAI-compatible endpoint fails for TTS). Put the direction before the text: "Read this Telugu story aloud as a warm, unhurried village storyteller, like a grandmother telling a tale to children at bedtime, in natural spoken Telugu…", then a line per mood the story needs, ending "Say only the story." It comes back as a WAV (24 kHz, 16-bit mono); convert to a 96 kbps mono MP3 at 44.1 kHz. A story of 100 s comes back whole in one request; check the end all the same. The key is `GEMINI_API_KEY` in the environment and never enters the repo. The first four stories were recorded with ElevenLabs (`eleven_v4`, voice "Nalini"); for a long one there, record it in two halves at a scene break and join them with a short silence.
4. Time the captions: find the pauses (`ffmpeg -af silencedetect=noise=-40dB:d=0.3`), transcribe the speech between each pair, match the pieces to the sentences for `cues` (a sentence that shares a piece gets its share by length), and set each scene's `t` at its first sentence. The transcripts are also the check that every word was read.
5. Check the English letters: run the build and read the story with "తెలుగు + abc". Names take their capital from the English text; where the English spells a name differently (Seethamma, not Seetamma), or a word reads badly, add it to `translit` in `story.json` (`{ "సీతమ్మ": "Seethamma" }`). A key matches the start of a word, so it covers "సీతమ్మకు" too; for a name whose endings change (సోములు, సోములూ), give the stem with its a (`"సోముల": "Somula"`).
6. `pnpm build` checks the story; then listen to it through once in the browser.

The page says the voice is computer-made and the pictures are AI-generated.

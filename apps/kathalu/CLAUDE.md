# CLAUDE.md: Kathalu

Telugu village tales, told aloud, with painted pictures that move, at `kathalu.krishnabuilds.dev`. Follows the root `CLAUDE.md`; this file only adds what is specific to Kathalu.

## What this is

A static site with a small Node build step, served by a Worker with static assets only (no Worker code). Each story page inlines the shared tokens CSS, `src/kathalu.css`, the `kb-theme` pre-paint script (`src/prepaint.js`; `test/prepaint.test.js` fails if it drifts from `packages/ui`), the story's data and the player. It loads only its own pictures, its narration and the self-hosted fonts: nothing from other sites, no analytics, nothing stored.

The look is an old Telugu story magazine: a vermilion page, a turmeric frame round each picture, warm paper for the words. The same in light and dark, except the paper, which dims.

## Commands

From the repo root: `pnpm turbo run build lint typecheck test --filter=@krishnabuilds/kathalu`. Preview with a server that supports range requests (Cloudflare does; `python3 -m http.server` does not, so jumping between scenes fails there): for example `npx serve dist` from `apps/kathalu`.

## Layout

```
stories/<id>/story.json     title, description, narration, lightning times, scenes and captions
stories/<id>/img/s1.jpg…    one painting per scene, 16:9 (1376x768)
stories/<id>/narration.mp3  the whole story, one recording
src/page.html               the shell every page is rendered into
src/player.js               the story player (inlined)
src/kathalu.css             page styles
scripts/story.mjs           loads stories and checks them; test/story.test.js
scripts/build.mjs           the build, fonts, home page, 404, sitemap and SEO tags
public/                     favicon and og.jpg (the link-preview image)
```

## How a story plays

- **One recording, one clock.** Everything follows `audio.currentTime`: which picture shows, where the camera is, the weather, the caption and the progress bar. Pausing and jumping need no timers.
- **Scenes.** Each has a start time `t` (the first is 0), a picture, an effect `fx` (one of `EFFECTS` in `scripts/story.mjs`) and a camera `cam`: `[scale, x%, y%, scale, x%, y%]`, from the start of the scene to its end, eased. Scales are 1 or more; the player clamps the shift so no edge shows.
- **Captions** are `[start, end, text]` in seconds, one sentence each, from a forced alignment of the recording (ElevenLabs speech-to-text). Audio tags such as `[whispering]` are left out.
- **Lightning** flashes at the times in `lightning`.
- **Reduced motion** turns off the camera and the weather; the pictures still change.

## Making a story

1. Write the story in Telugu, with an English line per scene. Original stories only, in the spirit of the old magazines, never a retelling of a particular published one.
2. Paint a character sheet first, then each scene with the sheet as its reference, so the people stay the same. Ask for 16:9, no text in the picture.
3. Record the narration once (ElevenLabs, `eleven_v4`). Check the end of the recording: the first one for Bangaru Cheruvu stopped mid-sentence, so its ending was recorded separately and joined on with ffmpeg at a sentence break. For a story of three minutes or so, record it in two halves split at a scene break and join them with a short silence (Chintachettu Deyyam: 0.8 s); align each half and offset the second half's times. No key ever enters the repo.
4. Align the recording to get word times, group them into sentences for `cues`, and set each scene's `t` at the first word of its first sentence.
5. `pnpm build` checks the story; then listen to it through once in the browser.

The page says the voice is computer-made and the pictures are AI-generated.

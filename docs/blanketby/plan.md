# Blanketby: bedtime stories

Blanketby is a new app: a series of short, animated bedtime stories with
gentle ambient music and a warm narrated voice, made to help parents settle
toddlers (about ages 1 to 4) to sleep. Blanketby is a sleepy little village;
its residents are the recurring characters, so the stories read as a series.

It will live at `blanketby.krishnabuilds.dev`, in `apps/blanketby`.

Every phase session reads this file first, then the root `CLAUDE.md`.

## Principles

1. **One phase per session.** Each phase starts in a new session, does only
   its phase, and leaves the next phase for the next session.
2. **Merge and release after every phase.** Each phase ends with a PR that
   passes CI, is squash merged and deployed, so the owner can try it on their
   own phone. Update this plan in the same PR: tick the phase in Progress and
   write anything the next phase needs under "Notes for the next phase".
3. **Made to wind down, not to keep watching.** Every choice should make the
   child sleepier, never more alert:
   - Dim, warm palette with little blue light. No bright whites, no flashes.
   - Slow animation (SVG and CSS). Honour `prefers-reduced-motion`.
   - Each story slows down as it goes and ends with its character asleep.
   - When a story ends, the picture fades to black and the music fades out.
     Nothing plays next on its own.
   - A sleep timer, and a screen-off mode that plays the sound only.
4. **Original.** Every story, character, picture and tune is our own. No
   well-known characters, no retellings of other people's books.
5. **Private.** No accounts, no analytics, no personal data, nothing stored
   about the child. Anything kept on the device (last story, volume, timer)
   stays in `localStorage`. No likes or play counts at launch.
6. **Narration is recorded once, not generated live.** Each story's voice is
   an audio file made ahead of time and served as a plain static file. The
   page never calls a speech service, and no API key is ever committed (see
   the public repo rules in the root `CLAUDE.md`). The browser's built-in
   speech voice is not used: it sounds robotic and differs on every device.
7. **Music is made in the browser.** Ambient music is generated live with the
   Web Audio API (soft pads, a slow lullaby line, rain or waves), like the
   arcade's game sounds. No music files, so no music licences.
8. **Boring tech, small pages.** A static site with a small Node build step
   on Cloudflare, like Story Maps. Each story is its own page. No framework
   unless a phase shows a real need for one.
9. **Phone first.** Designed for a phone held in a parent's hand in a dark
   room, in portrait and landscape, then a tablet.

## Writing the stories

- 3 to 6 minutes read aloud (about 400 to 800 words).
- Repetition and rhythm: a refrain the child learns and can expect.
- Calm stakes. Nothing scary, no villains, no peril, no loud surprises.
- Each story follows a wind-down: a small, cosy event, then getting ready
  for bed, then everyone in Blanketby going to sleep one by one.
- Short sentences, easy to say slowly. Text and pictures for each scene.
- Claude drafts; the owner edits and approves every story before it ships.

## Phases

### Phase 1: the app and the first story (no narration)

- Propose the Blanketby cast (3 to 5 residents) and the village in a short
  design note, `docs/blanketby/design.md`, for the owner to approve before
  any story is written.
- Scaffold `apps/blanketby`: static build, Worker serving `dist/`, wrangler
  config with the `blanketby.krishnabuilds.dev` custom domain, a
  path-filtered deploy workflow like `deploy-story-maps.yml`, the shared
  tokens and the `kb-theme` pre-paint script.
- One complete story: animated scenes, scene-by-scene text, the generated
  ambient music, the end fade and a sleep timer.
- `noindex` and not in the Portal app list until phase 3.

### Phase 2: narration

- Compare short samples from two or three natural-sounding text-to-speech
  services (for example ElevenLabs, OpenAI and Azure neural voices) on the
  first story; the owner picks the voice. Check that the service's terms
  allow publishing the audio.
- A local script turns a story's text into its audio file and the timing of
  each scene. It reads the service key from the owner's local environment
  only; the key never enters the repo or CI.
- The scenes follow the narration; the music sits underneath it.
- Screen-off mode: sound only, with the screen black.

### Phase 3: the library and launch

- A home page: a shelf of stories, picking up where the parent left off.
- Two more stories, so the series starts with three.
- Add Blanketby to the Portal app list and the shared site links; remove
  `noindex`; SEO tags and a changelog.

### Later phases

- One new story per session, following "Writing the stories".
- Ideas, not commitments: the parent records their own voice for a story;
  a "goodnight Blanketby" ending that names each resident.

## Progress

| Phase | Status | PR |
| --- | --- | --- |
| 1. The app and the first story | Done | #262 |
| 2. Narration | Done | #263, #264 |
| 3. The library and launch | Done | #265 |

## Notes for the next phase

From phase 3 (2026-12-12):

- **Built and shipped:** the shelf home page (`src/shelf.js`), "Carry on from
  scene N" on the shelf and on a story's cover (`blanketby-last` in
  `localStorage`), a cover picture per story (`stories/<id>/cover.svg`) and
  the shelf's order (`stories/shelf.json`). Blanketby is on the Portal (the
  Explore group, in plum), in `packages/ui/src/apps.ts` and the arcade's
  `site-links.js` (arcade 1.124.1), and in the Portal's "How this is built"
  diagram. `noindex` is gone (the 404 page keeps it); every page has a
  canonical link, link-preview tags, `public/og.png` and JSON-LD, and the
  build writes `sitemap.xml` and `robots.txt`. `apps/blanketby/CHANGELOG.md`
  starts at 0.3.0.
- **Two new stories, approved and recorded (2026-12-12):** the owner
  approved Nell Bakes the Morning Buns and Granny Tuft's Big Blanket as
  written, and both were recorded through the ElevenLabs connector, as for
  Moss: Eleanor Grace (`U1xXYn8cDFT02st4a5oq`, `eleven_v4`), one take per
  scene, scenes 1 to 8 "[warmly]" and 9 to 13 "[calmly]" from the first
  resident falling asleep. Nell's is about 4.3 minutes, Granny Tuft's about
  3.9. Every take's word timings matched its scene's text. All three stories
  now offer Listen.
- **How a new story is drawn:** copy an existing story's `world.svg` and
  `world.css` and change only what the story needs (Nell's story changes the
  bakery window; Granny Tuft's, her round window and a moonlit wash on the
  hills). Close-ups of a window work at zoom 3.4.
- **Ideas left from the design note:** Pip counts the stars; soft rain on
  the Hush. Moss, Nell and Granny Tuft now each have a story of their own,
  so Pip is next.

From phase 2 (2026-12-12):

- **Built and shipped:** the narration script (`pnpm narrate`), the Listen
  mode in the player, the music dipping under the voice, pauses between
  scenes that grow as the story winds down, Pause, and Screen off. A story
  only offers Listen once it has `stories/<id>/narration/`, so until the
  voice is recorded the page plays exactly as in phase 1, plus Screen off.
- **The voice (done 2026-12-12):** the owner compared voices from ElevenLabs
  and picked Eleanor Grace (`U1xXYn8cDFT02st4a5oq`, model `eleven_v4`), on
  the paid Starter plan, which allows publishing. Moss Lights the Lanterns is
  recorded, about 4.5 minutes in all: scenes 1 to 8 read "[warmly]", 9 to 12
  "[calmly]" as everyone falls asleep. It was recorded through the ElevenLabs
  connector in a Claude session rather than `pnpm narrate`, so no key was
  needed; the hashes in `narration.json` are the same either way. To change
  the voice later, run `pnpm narrate <id> elevenlabs <voice>` with
  `ELEVENLABS_API_KEY` in `apps/blanketby/.env.local` (it reads every scene
  "[warmly]"), or record through the connector again. Voices tried and
  turned down: Melanie, Nala and Rowan (too breathy); Beth and Grandfather
  Joe were the other warm options.
- **Terms, as checked on 2026-12-12** (check again before publishing; the
  service's own terms win):
  - ElevenLabs: publishing needs a paid plan; free-plan audio is
    non-commercial only and must credit elevenlabs.io.
  - OpenAI: allowed, but listeners must be told clearly that the voice is
    AI-generated.
  - Azure neural voices: output may be used, including commercially, on a
    paid tier; follow Microsoft's code of conduct, which expects synthetic
    speech to be disclosed.
  Every story with narration says so on its cover ("Read by a computer
  voice from …"), which covers all three. The credit is written by the
  script into `narration.json`.
- **How stale narration is caught:** `narration.json` keeps a hash of each
  scene's words and the voice. If the text changes, the build fails and
  names the scenes; `pnpm narrate <id>` records only those again.
- **The sleep timer never cuts the voice off:** if it runs out mid-scene,
  the scene finishes, then goodnight.
- Phase 3's home page can read each story's length from its
  `narration.json` (the cover already shows "About N minutes").

From phase 1 (2026-12-12):

- The owner approved the cast in `docs/blanketby/design.md` (Moss, Nell,
  Granny Tuft, Pip). The first story, Moss Lights the Lanterns
  (`apps/blanketby/stories/moss-lights-the-lanterns/`, 12 scenes, about 600
  words), is `"status": "draft"`: the owner still edits and approves its
  text. Set it to `"approved"` once they have.
- How the app works is in `apps/blanketby/CLAUDE.md`. Without narration the
  parent reads aloud and taps Next; phase 2 makes the scenes follow the
  audio, so it will need a scene start time per scene (from the narration
  script) and an auto-advance mode beside the tap-through one.
- Music is `src/music.js`; it already takes a pace from 0 to 1 and fades
  out. Under narration it should duck a little (lower `level()`).
- The screen is kept awake with the Wake Lock API while a story plays; the
  screen-off mode in phase 2 is a black overlay over the page, not the
  phone's own screen lock, which would stop the audio on some phones.
- The Worker serves static assets only. `public/_headers` and a meta tag
  keep every page `noindex`; remove both in phase 3.
- The home page is a plain list for now; phase 3 replaces it with the
  shelf.

- The name was chosen on 2026-12-12. The owner checked that "Blanketby" is
  not in use elsewhere; it was picked over "Blanket Bay", which is a hotel.

# Swara Slide

A touch-playable synthesizer for Indian instrument sounds. Live at <https://krishnabuilds.dev/swara/> and listed on the krishnabuilds.dev homepage. Search engines may index it (write-up at `/stories/swara-slide`).

**Logo:** a note sliding over three strings in the shape of an S. Master: `docs/swara/logo.jpg` (made with `gemini-3-pro-image`); the page icons beside `index.html` are resized from it. The homepage card art is separate, hand-drawn SVG in `apps/portal/src/Preview.tsx`; the story page uses it as its banner. The picture shown when a link is shared is `apps/portal/public/swara/og.jpg` (1200 x 630, logo and name).

## Where the code is

One self-contained file: `apps/portal/public/swara/index.html` (plus its manifest and icons).
It has no build step and no dependencies, and ships with the portal deploy. **This file is the master copy.**

Inside it:

| Part | What it does |
| --- | --- |
| `<script id="engine">` | `makeEngine(sampleRate)`: all sound, with `msg()` and `render()`. Runs in an AudioWorklet, with a ScriptProcessor fallback. |
| Second `<script>` | Raags, keyboard layouts, touch handling, taals, settings, recording. |

## What it does

- Instruments: sitar, sarod, slide guitar, santoor, veena (plucked or struck string models); violin, sarangi, bansuri, harmonium, shehnai, saxophone, soprano sax, clarinet (sustained voices).
- 46 raags, Hindustani under their thaat and Carnatic under their melakarta, on a screen with search (`raagPanel`). A new raag needs its notes in `RAAGS` and a place in `FAMILIES`; `TWINS` pairs the two traditions, choice of Sa, octave shift, Sa Re Ga or C D E names (in Settings).
- Layouts: rows a fourth apart (default), one octave per line, big swar keys, raag grid.
- Held notes slide along a row and can move between rows without re-plucking.
- Gamak: a quick finger shake is detected (three turns close together, of similar size, so a slip during a slide does not count) and bypasses snap and glide. It eases in and out so the pitch never jumps. Depth is a setting.
- Sympathetic strings tuned to the raag and Sa.
- **Taraf pad** (off by default, remembered): held with one thumb, it opens those strings up under any instrument. Up rings more, right is brighter; notes bloom and ring on, and letting go puts the sound back. Copy notes does not record it, but the sound recording does.
- Continuous tanpura with three tones, first string, octave and tempo.
- Tabla: Teental, Keherwa, Dadra, Rupak, Jhaptal, Ektal, from recorded strokes, starting at 120 bpm. The right drum tunes to Sa or Pa, whichever is nearer its recorded pitch.
- A play counter: each Start adds one, kept in the arcade's KV namespace (key `swara-plays`) by the portal Worker.
- First-time walkthrough in English and Telugu (`swara-tour` in localStorage once dismissed; **? Help** reopens it).
- Picture guide at `/swara/guide/` (`apps/portal/public/swara/guide/`). When the top bar changes, retake its screenshots with `node docs/swara/guide-shots.mjs`.
- Touch sensitivity (off by default), recording, full screen, remembered settings.
- **Songs**: a song is a setup (Sa, raag, octave, up to four instruments, tanpura, Taraf pad, tabla rhythm and speed), and everything else is an extra. Opening one makes it ready to play: its instruments become buttons in the top bar, changes made there or in **Edit** are remembered with the song, and the **✕** button, which carries the song's name, closes it and puts the player's own settings back. **+ New song** needs only a name. The tabla waits to be tapped, because it cannot follow a recording. The code is `songMode` (the top bar) and `songs` (the list, Edit and recordings) in the page.
- **Find** (experimental): **Find my Sa** hears two held notes and needs them to agree; **Find Sa and raag** counts the notes in a song, from its recording or the microphone, and tries five answers out loud for the player to judge. Two always come from a Sa a fifth away, because C Yaman and G Bilawal are the same notes and Pa is easily taken for Sa. The sums are the `listen` script and the screen is `find`. Raags with the same notes cannot be told apart, so they are offered together. All on the device; microphone sound is never kept or sent. Check with `node docs/swara/find-check.mjs`.
- **Full screen** ends when a phone saves, shares, picks a file, asks about the microphone or switches app, and only a touch may start it again, so the next touch does (`backToFull`). The phone's own save and file screens turn as the phone likes.
- **Built-in songs** are the `songbook` script plus any tune in `tunes` it does not name. Facts only in the songbook: never notes, words or sound, and the owner confirms every entry before it is committed. A changed built-in song is stored on the device under `b:<id>`; **Reset to original** deletes that. **Copy setup** in Edit gives a setup as text.
- **Raag practice** (in Songs): aaroh, avroh and signature phrase, one note a beat, as `practice(...)` lines in `tunes`. `~` is a meend and `*` an andolan. It opens at the player's Sa with Learn on. Check phrases against a published source and say so there.
- **Learn** is a switch inside a song. It works from built-in notes, a recording, or either where a song has both:
  - *Lit-up notes* (`tunes` in the page): the keys light up, with a dashed ring on the next one; whole or one line, 30% to 150% speed, repeat. To add a tune, record it and use **Copy notes**, or write it in letters as Samaja Vara Gamana is; the comments there explain both. Then name it in a songbook entry with `tune`.
  - *A recording* from the device: split it into parts as it plays, repeat a part, skip about, slow it down at the same pitch. A part can have its own name, instrument and raag. Recordings are kept in this browser only (IndexedDB `swara-songs`), never uploaded, and never in a take. From an MP4 or MOV only the sound is kept, copied out without re-encoding (`soundOnly`).
- Share a take through the phone's own share sheet, where the browser can share files; saving the file always works.
- **Copy notes** on a take copies what was played as text: each note's time, length, strength and path in semitones from Sa, so slides and gamak are kept. The format is described above `finger()` in the page.
- The screen stays on while the tanpura, tabla or a recording is running.
- Settings shows the sound engine and the delay the device reports; key animation can be turned off.

The sitar is a steel string model (`steel()`) heard through a wooden body (`wood()`): it fades slowly while held, keeps its high overtones, and the sympathetic strings ring on brightly behind it. It was voiced by measuring recordings the owner liked; nothing was sampled from them. Avoid adding a sharp tap on every vibration to get the buzz: it sounds like phone interference.

The slide guitar is a string model through a small amp model (`box()` in the engine), voiced by measuring the harmonics of a recording the owner liked; nothing was sampled from it.

The soprano sax is harmonics shaped by one fixed curve (`HORN` in the engine), fitted the same way to a recording of a live player, with notes from about B upwards made softer at the top; nothing was sampled.

Instruments and tanpura are synthesised. The tabla strokes are CC0 recordings by freesound.org user dio_333,
taken from the Sonic Pi sample library (see its `etc/samples/README.md`), embedded in the page as base64.

## Decisions

- Web first; settle the feel before any native app.
- Settings store only what the player changed, so better defaults still reach everyone else.
- Keep our own look. Do not copy another app's code, sounds, presets, artwork or name.

## Also part of the app

- Write-up: the `swara-slide` entry in `apps/portal/src/stories.ts`.
- Guide: `apps/portal/public/swara/guide/index.html`, edited by hand (English and Telugu; the Telugu has not been checked by a native speaker).
- Play counter: `apps/portal/src/worker/index.js`.
- A one-off warning appears on devices likely to lag (delay of 90 ms or more, basic engine, or 2 GB of memory or less).

## Checking a change

```sh
node docs/swara/check.mjs   # instruments in tune and sounding; Taraf pad rings, stays in range and lets go; tunes fit their raag; song list entries can be opened
```

If you changed Songs, also run this (needs Playwright; give it a folder to get screenshots):

```sh
node docs/swara/song-check.mjs
```

Then try it on a phone: levels and tone can only be judged by ear.

## What is next

See [plan.md](plan.md).

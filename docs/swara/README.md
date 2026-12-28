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
- 32 raags, choice of Sa, octave shift, Sa Re Ga or C D E names (in Settings).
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
- **Learn** plays a tune with the keys lighting up and a dashed ring on the next one: whole or one line, 30% to 150% speed, repeat. Four tunes, in the `tunes` script in the page. To add one, record it and use **Copy notes**, or write it in letters as Samaja Vara Gamana is; the comments there explain both.
- **My song** (in Learn, **+ My song**): practise along with a song file from your own device. Split it into parts as it plays, repeat a part, skip back and forward, slow it down at the same pitch, and name or adjust parts in **Edit**. The file and its parts are kept in this browser only (IndexedDB `swara-songs`), never uploaded, and never in a recording. From an MP4 or MOV only the sound is kept, copied out without re-encoding (`soundOnly`). The code is `songs` in the page.
- **Song mode**: a song in My songs has its own Sa, raag, octave, up to four instruments, tanpura and tabla, set in **Edit**. While it is open its instruments are buttons in the top bar and the settings it has made are hidden; closing it (**Close song**, where Learn was) puts everything back. A part can bring its own instrument and raag. The tanpura starts with the song; the tabla waits to be tapped, because it cannot follow a recording. The code is `songMode` in the page.
- **Song list** (in Learn): songs whose setup ships with the app, in the `songbook` script in the page. Facts only: never notes, words or sound. **Copy setup** in Edit gives a song's setup as text. The owner confirms every entry before it is committed.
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

If you changed My song, also run this (needs Playwright; give it a folder to get screenshots):

```sh
node docs/swara/song-check.mjs
```

Then try it on a phone: levels and tone can only be judged by ear.

## What is next

See [plan.md](plan.md).

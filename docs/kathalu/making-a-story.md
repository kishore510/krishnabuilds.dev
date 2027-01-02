# Making a Kathalu story

A new story goes from a draft to the site in about an afternoon, with the
scripts in `apps/kathalu/tools/`. They are not part of the build: they call
Gemini, so they read its key from the environment (`GEMINI_API_KEY`). No key ever goes in the repo.

Everything in progress lives in a **work folder outside the repo**,
`$KATHALU_WORK/<id>/` (default `~/kathalu-work/<id>/`): the draft while it
is written, every painting and take, the transcripts and the videos. Only
what ships is copied into `apps/kathalu/stories/<id>/`.

Run every command from `apps/kathalu`. To start a session on it, say:

> Make this week's Kathalu story.

The `kathalu-story` skill (`.claude/skills/kathalu-story/SKILL.md`) takes
it from there.

## The steps

| Step | Command | What it does | Cost |
| --- | --- | --- | --- |
| Write | `pnpm story new <id>` | Starts `draft.md` in the work folder, with the next number and today's date | free |
| Check | `pnpm story check <id>` | Checks the draft and prints it scene by scene: each Telugu sentence, its English letters, then the English | free |
| **The owner reads** | `pnpm story approve <id>` | Records that the owner has read this exact Telugu. Run it only on their word | free |
| **Make** | `pnpm story make <id>` | Paint, record and time in one go, for a session that makes one story: skips any picture or take already made, waits out Gemini's per-minute limit, and ends with every picture on one contact sheet and the Gemini requests paid for | as the three steps |
| Paint | `pnpm story paint <id>` | Character sheets first, then every scene not yet painted (`gemini-3.1-flash-image`) | a few pence a picture |
| Record | `pnpm story record <id>` | The narration, Gemini TTS (`gemini-3.8-flash-tts`, voice Kore, with character voices if the draft has them), WAV to a 96 kbps MP3 | pennies |
| Time | `pnpm story time <id>` | Pauses, a transcript of each piece (Gemini Flash), the captions and scene times, and any word that didn't come back | pennies |
| Assemble | `pnpm story assemble <id>` | Writes `stories/<id>/`: `story.json`, the pictures at 1376x768, the narration and `draft.md`, then checks it and prints the English letters again | free |
| Beat, depth (optional) | `pnpm story beat <id> <n>`, `pnpm story depth <id> <n>` | Repaints scene n's picture once (Gemini) for its `beat:` or `depth:` line and makes the layers in `stories/<id>/img/`; the repaint is kept and used again unless `--again` | about 5p each |
| Stage | `pnpm story stage <id>` | Copies the draft's `fx`, `cam`, `cut`, `move`, areas, light, beat and depth into an assembled story's `story.json`, keeping its recording and timing: for restaging a story that is already in | free |
| Shots (long stories) | `pnpm story shots <id>`, then `--paint --budget=<pounds>`, `--write`, `--sheet` | The story cut like a film, from its `shots.md`: checks it with its cost, paints its pictures, puts the cut in the story, and draws every shot's first and last frame to look through. See "Shots" | about 5p a picture, 45p a moving shot; the rest free |
| Video | `pnpm story video <id>` | `<id>.mp4` (1920x1080, the whole story) and `<id>-short.mp4` (1080x1920, under a minute) for YouTube, with the site's weather, crossfades and camera, no captions in the picture, and `<id>.srt` to upload as captions | free, about 3 minutes plus the weather (about 1.3 times the story's length, drawn once) |
| YouTube | `pnpm story youtube <id>`, then on the owner's yes `pnpm story youtube <id> --confirm=<code>` | Shows the title, description, tags, the cover (the first picture with the title on it), captions (`<id>.srt`), privacy and made-for-kids, and a code; with the code, uploads the video **private**, then the thumbnail and the captions | free: no money, no Gemini; about 2,052 of YouTube's 10,000 free daily API units (upload 1,600, captions 400, thumbnail 50, reads 2) |
| Animate (optional) | `pnpm story animate <id> --go --budget=<pounds>`, then `pnpm story video <id> --animated` | A moving clip for each stretch of each scene (`gemini-omni-1.2-flash`), then `<id>-animated.mp4` from them for YouTube | **costly**: about 43p a clip, about £8.60 a story (more than everything else together); only when the owner asks, within their budget |

`record` and `assemble` stop until the owner has read the Telugu. The read
is tied to the words: change any Telugu (the title, the moral or a scene)
and they stop again until it is read again. Who speaks a line counts as
part of the read too: moving a speaker mark needs a new read, but changing
which voice a speaker has (under Voices) does not. The English and the
picture briefs can change freely.

## The draft

`draft.md` is plain text, one `key: value` a line; a value carries on over
the lines below it until a blank line. `stories/chillu-kunda/draft.md` is a
whole worked example.

```
id: chillu-kunda
title: చిల్లు కుండ
titleEn: The Leaky Pot
number: 5
published: 2026-12-13           its YouTube date; a later date keeps it off the site until 12:00 UK time that day
themes: clever, fields          one or more of THEMES in scripts/story.mjs
series: tenali 3                optional: series id and part
summary: One line for its card, 100 characters at most.
description: Two sentences for search engines and link previews.
place: Erramattipalle, a red-soil village in a dry year
moral: ఉన్నది కొంచెమైనా, తెలివిగా వాడితే అదే చాలు.
voice: Kore                     optional; Kore narrates every story
direction: A line for the storyteller about this story's moods (repeat for more).
style: stories/…/img/s1.jpg     optional: the picture whose look to paint in
youtube: https://youtu.be/…     optional, once it is up
cover: 8                        optional: the scene whose picture stands for the story
coverEn: 400                    optional: move the YouTube cover's English line down (200-560 of 720) onto a dark band, into a quiet part of a busy picture, `right` for the top right corner, or `left` for the middle of the left edge

## Characters
- veerayya: Who they are and how they look, every time: age, build, face, hair, clothes, colours.
- erramatti-children          a kept character: no look needed (see below)

## Spellings
- సీతమ్మ: Seethamma           how a word reads in English letters, where the rules get it wrong

## Voices
- veerayya: Algenib            optional: a Gemini voice for each speaker whose lines are marked

## Scene 1
fx: heat                        one of EFFECTS in scripts/story.mjs
cam: 1.04 0 0 1.22 -8 4         start scale x% y%, end scale x% y%
move: veerayya 1.32 0 13        optional: a second move, from veerayya's line (or "3": the 3rd sentence)
cut: black                      optional: fade through black into this scene
area: flame 45.8 64 2.8 9       optional, one or two: a moving area, kind x% y% w% h% of the picture
light: glow 50 69               optional, one or two: glow x% y%, dusk, dawn, flash <who|n>, shadow <who|n> x% y% w% h%
who: veerayya, erramatti-children
paint: What the picture shows, for the painter.
alt: The same, shorter, for someone who can't see it.
te: The Telugu of this scene, one paragraph; [veerayya] "…" gives a quote a voice.
en: The English line.
```

## Staging

How a scene moves, set in the draft and the same on the site and in the
video (`src/motion.js`). Nothing here moves a face, a mouth or a limb: life
comes from the camera, the light and the weather. **Make most scenes
lively** (the owner's call, 2026-12-19): most scenes get something that
visibly moves, such as a moving area, a light or a camera move on the
words, with only the odd scene left still. Don't stack every effect in
one scene.

- **The camera** (`cam`): from `[scale, x%, y%]` at the scene's start to the
  second three at its end, eased. A positive x% moves the picture right, so
  the camera looks further left; a positive y% looks higher.
- **Camera on the words** (`move`, optional): `move: <who> scale x% y%` ends
  the first move when that speaker's first marked line in the scene starts,
  and moves on from there to the end of the scene. "Hold wide, then push
  gently towards the speaker": make `cam`'s two ends equal or nearly so, and
  aim the move at the speaker's face (Chillu Kunda scene 3: `cam: 1.04 0 0
  1.1 0 3`, `move: veerayya 1.32 0 13`). `move: 3 …` starts it at the
  scene's third sentence instead. The time comes from the captions:
  `assemble` and `stage` find the sentence with the line in it and go that
  far along it by its letters (for Chillu Kunda, 49.72 s against 50.04 s in
  the recording). One or two scenes a story, not every one.
- **Between scenes**: a 0.6 s crossfade. `cut: black` on a scene where the
  story jumps in time or place fades the last scene out to black (0.5 s)
  and this one in from it (0.7 s). The weather fades with its picture.
- **Moving areas** (`area`, one or two a scene, in most scenes): after painting, look at each picture and put a rough box
  round something that would really move. `area: <kind> x% y% w% h%`, the
  box's top-left corner and size in percent of the picture (a 10% grid over
  the painting makes this quick: `ffmpeg -i s4.jpg -vf
  "drawgrid=w=iw/10:h=ih/10:c=yellow" grid.png`). The painting's own pixels
  bend a little inside the box, softened to nothing at its edge (`src/life.js`):
  - `flame`: flickers, stretches a little from its foot; box each flame
    tightly, not the lamp round it (Chintachettu Deyyam scene 4 boxes the
    lamp's two flames, not its brass spire);
  - `water`: a fine shimmer with a few glints;
  - `smoke`: soft puffs rising from the foot of the box (drawn, not bent);
  - `leaves`: sway, held still at the foot of the box;
  - `cloth`: sways, held at its top; in a box wider than tall (cloth
    streaming sideways) it ripples up and down, held at its left end, so
    put the fixed end on the left (the ghost's sheet in scene 2, its face
    left out of the box).
  Never box a face, a hand or a body: only a flame, water, smoke, leaves or
  cloth.
- **Nothing flies across the sky** (the owner's call, 2026-12-20): the
  weather draws no kite or bird of its own. A kite or a bird goes in a scene
  only where the story has one, painted into the picture.
- **Light** (`light`, optional, one or two a scene): `glow x% y%`, a lamp's
  or fire's warm light that breathes (use `fx: none` with it, not `lamp`,
  whose glow sits in a fixed place); `dusk` (warmth, then dark, creeping in
  over the scene) or `dawn` (the reverse); `flash <who|n>`, one lightning
  flash as that speaker's line or the nth sentence starts; `shadow <who|n>
  x% y% w% h%`, a soft shadow passing across the box, left to right, over
  2.5 s (someone passing a doorway). They suit the spooky shelf.
- **A beat** (`beat`, optional, two a story at most, kept for special stories (the owner's call, 2026-12-19)): the scene's
  picture again with one change, for its key moment (a straight face
  becomes a grin), crossfaded on a line. `beat: <before|after> <who|n> x% y%
  w% h%: the change`. `after`: the changed picture fades in as that line
  starts; `before`: it shows from the scene's start and fades back to the
  painting as the line starts (Dongala Thota scene 6: the thieves grin at
  the lifting lid, `before 4`, until "inside, stones and bits of brick!").
  Gemini repaints the whole picture, but only the box is used, softened over
  its outer tenth, so box the change and a little round it. Then `pnpm story
  beat <id> <n>` (about 5p) and look at `s<n>b.jpg` beside `s<n>.jpg`. Only
  a changed expression or a small thing moved: it is a picture swap, not
  animation.
- **Depth** (`depth`, optional, kept for special stories (the owner's call, 2026-12-19)): the people lifted off the
  background, so they drift a little against it as the camera moves (their
  camera goes 15% further). `depth: <who to paint out, and what is behind
  them>`, on a wide outdoor scene with a camera move, never with moving
  areas or a beat. `pnpm story depth <id> <n>` (about 5p) has Gemini paint
  the people out, takes the difference as their outline, and writes
  `s<n>-back.jpg` and `s<n>-front.png`. Look at the front's edges (it says
  how much of the picture the people cover): leave depth out if they are
  rough, since rubbery edges look worse than none. Dongala Thota scene 7 has
  it.
- **Reduced motion** on the site turns off the camera, the fades, the
  weather, the moving areas, the light and depth; a beat becomes a cut.

To restage a story that is already in, change its `stories/<id>/draft.md`
and run `pnpm story stage <id>`: the recording and the timing stay.

## Shots: a story cut like a film

A long story shows many camera shots a scene instead of one picture: the
wide painting, then closer pictures of the same moment, each held about five
seconds and changed on the words. Mother-in-Law's Pickle was the first (138
shots over 58 extra pictures); its `shots.md` is the worked example. Write
`shots.md` in the work folder once the story is assembled, so its times are
known. It is kept with the story, like the draft.

```
## Words
- avakaya: raw green mango pieces, skin on, in coarse brick-red masala …

## Pictures
- 4b: 4: Close, looking down into the wide mouth of the jar: {avakaya}
- 4c: 4 malli subbamma: The two women, heads together, in the store room …
- 8x: 8 edit: Change: the rice in the bundle is mixed orange-red with {avakaya}
- knock: clip s1: He pounds on the blue door, three heavy knocks …

## Scene 4
- 0 4a 1.25 60 40 > 1.06 50 50 | black | dust
- #2 4b 1.3 45 50 > 1.05 50 50
- 9.7 s4 1.75 58 32 > 1.9 58 30 | fade | area smoke 62 14 7 48 | light glow 50 88
```

- **Words**: a phrase used in several briefs, written once, so the pickle
  looks the same in every picture.
- **Pictures**: a name, its scene, who is in it (their sheets go with it),
  then the brief. `edit` repaints the scene's picture with one change.
  `clip <picture>` is a moving 8 second shot, about 45p, video only: the
  site shows its still picture. One, for the opening, is enough.
- **The cut**: when the shot starts (seconds into its scene, `#2` for the
  scene's second sentence, or `#2+1.5`), the picture (`s4` is the scene's
  own), then from and to: the scale and the point it looks at, x% y% of the
  picture. A straight cut unless it says `fade` or `black`. After that, any
  weather effect, `area` and `light` as in Staging (`flash 0.5` is half a
  second into the shot), and `clip knock 0.9` with how loud its own sound is
  (leave it off for silent; listen first, since clips sometimes speak).

The steps:

1. `pnpm story shots <id>` checks it, lists each scene's sentences with their
   times, and says what is still to paint and what that costs.
2. `pnpm story shots <id> --paint --budget=<pounds>`, with the limit **the
   owner agreed for the whole story**. Pictures, voices and clips paid for so
   far are counted in the work folder's `paid.json`; it paints nothing if the
   rest would pass the limit, and nothing at all without one. `--paint 4b`
   paints one again. If a story needs more than the limit, stop and ask.
3. Look at every picture: a person painted twice, an extra hand, written
   words, and whether it shows **what the words say at that moment** (the
   owner caught a fist on the wall when the story said door, and a festival
   meal of only rice and pickle).
4. `--write` puts the pictures and the cut in the story, `--sheet` draws each
   shot's first and last frame: look for cut-off heads. Both are free.
5. `pnpm story video <id>` draws it (about 10 minutes for a 12 minute story),
   then joins it (about 13 more). After a change only the changed shots are
   drawn again. `--no-clips` uses the stills where a moving shot's file is
   gone with its work folder.

A long story comes to about **£4 in all**: about 50 pictures (25 scenes and
25 closer ones) £2.50, voices 50p, one moving shot 45p, repaints 50p. (The
pickle story's 58 extra pictures came to more: it was made twice.) With fewer
pictures, use each in two or three shots at different scales.
Without a new budget from the owner, keep the total to £4.

## Pictures

- Each person in the story gets a character sheet (`sheet-<who>.jpg`) before
  any scene is painted, and each scene is painted with the sheets of the
  people in its `who`, so they look the same in every picture.
- Every picture is painted in the look of one style picture (the draft's
  `style`, else Chillu Kunda's first scene). The prompt says to take only
  its style; if things from it still turn up (a well, a cracked tank), set
  `style` to a quieter picture.
- `pnpm story paint <id> 3 5` repaints scenes 3 and 5; `pnpm story paint <id>
  sheet veerayya` repaints a sheet. Older takes go to `paint/takes/`; the
  plain `s3.jpg` is the one that ships. To ship an older take, copy it back.
- **Recurring characters**: `pnpm story keep <id> <who>` copies a sheet and
  its look into `apps/kathalu/characters/`. A later draft names them under
  Characters with no look, and gets the same sheet. Kept so far: Veerayya Tata and the three children of
  Erramattipalle (Chillu Kunda), and for the Panchatantra Vishnusharma, the
  three princes, and the crows Sthirajivi and Meghavarna (Paamu Veepu), and the owl Arimardana (Kaaki Gudlagooba); for the Tenali stories Tenali, King Krishnadevaraya and the royal priest Tathacharya (Rayala Sabhalo Ramakrishna); and the village children Chinni and Bujji (Sankranti Gaalipataalu); and for the Panchatantra the lion Bhasuraka and the silver-grey hare (Simham, Kundelu); and for the Tenali stories his wife Kamala and the pair of thieves (Totaku Neellu Posina Dongalu), and his ginger tabby cat (Paalu Taagani Pilli); and the boatman Rangayya and his daughter Kanakam (Revu Deyyam); and for the Panchatantra the dove king Chitragriva and Hiranyaka the mouse (Egirina Vala); and Ammamma and her grandson Seenu of Erramattipalle (Ugadi Pachadi).

### Check before painting, and again after

The owner's words after Before the Fridge (2 January 2027), where 17 pictures
were painted again: "You need to be more careful in future". Each picture had
been checked against its own brief, not against the words and its neighbours.
So, **before any paid picture**, the tool stops and writes `checks.md` in the
work folder: each picture's words beside its brief, with a `checked:` line to
fill in. Settle every "no" in the brief first. It asks again for any picture
whose words or brief change. Never fill them in without reading both:

1. **The moment.** Read the sentence spoken while the picture is on screen. Does
   it show that instant? A scare, then shame, is two pictures, not one. Anyone
   the words hide must be hidden.
2. **Who and how many.** The people the words name, and no others; a number in
   the words matches the crowd ("about thirty faces in three rows" for forty).
3. **The same thing looks the same.** List everything seen in more than one
   scene (a basket, a pit, a cat, a kitchen, someone's clothes that day) and
   write one fixed description; use the same words in every brief, and the first
   good painting as a reference for the rest.
4. **Time and weather.** Day, night, rain, and what the last scene left behind
   (a stream just after a flood is brown).
5. **Would they really?** Where do the guests sleep, would a bride wade in silk,
   does a hidden thing look hidden? Ask it of the plot while the Telugu can still
   change, before the owner reads it.
6. **The facts.** When a story teaches how something was done, look up its size,
   shape and use first, and put them in the brief.

**After painting, and before recording or video**, put all the pictures on one
sheet and go through the six again with the script open, zooming in on hands,
things held and walls. Show the owner that sheet, with what was found, once.

### The Panchatantra series

Every Panchatantra story is told by the teacher Vishnusharma to three
princes, so each one opens and closes with that frame. Name the kept
`vishnusharma` and `princes` under Characters (no look), voice them
`vishnusharma: Sadaltager` and `prince: Puck`, and keep each scene inside one
level of the story so its picture can show which level it is: the frame in
warm gold in the ashram, the story Vishnusharma tells in one colour (night
blue for the crows' war), and the tale told inside that in another (bright
green and lotus pink for the snake's pond). Say the level and its colours at
the start of each `paint` brief. `stories/paamu-veepu/draft.md` is the first.

**No ashram frame in new stories** (the owner's call, 2026-12-24): Ammamma
tells new Panchatantra tales to Seenu in one short line, and the tale starts
inside its trouble. The ashram notes here are for the stories already made.

**Covers from the tale, not the frame.** The ashram opening is the same
every time, so a Panchatantra story names a scene of the tale itself as its
`cover:` (the owner's call, 2026-12-18): a busy, curious moment with the
main animals in it that doesn't give the ending away, such as the frog king
riding the snake, or the hare leading the lion to the well. The cover scene
is the picture on the story's card, the home page's newest story, the link
preview (`og.jpg`), the lock screen and the YouTube thumbnail. Any story can
set one; without it, the first scene is used. A test holds every
Panchatantra story to a cover from inside the tale.

## The narration

### With character voices

Mark a quote with its speaker's id just before it, and give the speaker a
voice under Voices:

```
te: … వీరయ్య చిరునవ్వు నవ్వి ఇలా అన్నాడు: [veerayya] "చూస్తూ ఉండండి."
```

**Speech tags go before the quote, and a quote stays in one piece.** On the
page, "…," అన్నాడు, "…" is how written Telugu says who is speaking. Told
aloud with character voices, the voice already says it, and a tag after or
inside a quote breaks it into character, narrator, character, with the
narrator's plain "అన్నాడు" in the middle of the line. It sounds artificial.
So:

- Keep each quote whole: "మహారాజా, తెలివైనవాడు …", not "మహారాజా," అన్నాడు,
  "తెలివైనవాడు …".
- Put a tag that says something (how it is said, or that it is a thought)
  before the quote: పాము నీరసంగా అంది, "…"; పాము ఇలా అనుకుంది: "…".
- Leave out a plain అన్నాడు or అని అడిగాడు: the voice and the question mark
  carry it.

`pnpm story check` lists any tag after a voiced quote under "Speech tags".
They are warnings, for the owner's read, not problems. Chillu Kunda (made
before this) still has three. Paamu Veepu (Panchatantra 1) was re-recorded
this way on the owner's word.

The mark is taken out of the Telugu the page shows. `record` then sends
each scene as one multi-speaker request (Gemini takes 2 to 10 speakers in
one): the narrator (the draft's `voice`) reads everything unmarked, each
speaker reads the words inside their quote, and the scenes are joined with
a second of quiet. A quote with no mark is read by the narrator. A scene
with no marks still goes as a multi-speaker request, so the narrator sounds
the same all through the story.

- The multi-speaker request takes **no direction**: the draft's `direction`
  lines aren't used, and a speaker can't be told how to sound. Choose each
  voice for who they are (an old man, a child), not for one line.
- A take much longer than its words (the voice sometimes runs on) is taken
  again, up to three times.
- A 429 (Gemini's per-minute limit, not charged) is waited out and asked
  again, in every Gemini request, so a whole story records in one command.
  Still 429 after eight tries means the day's quota or the credit is used up.
- **Nothing is paid for without a limit** (the owner's ask, 2 January 2027,
  after The Ten-Day Bet's voices were paid for twice): `paint`, `record`, `make`
  and `shots --paint` need `--budget=<pounds>`, the limit the owner agreed for
  the whole story. Each says what it will make and what that costs, and doesn't
  start unless the limit covers all of it. Read that line before going on.
- `pnpm story record <id>` records only the scenes with no take yet.
  `--scene=3` records scene 3 again and joins it with the other scenes' last
  takes (`narration-s<n>.wav` in the work folder). `--again` records every
  scene again, and pays for every scene again.
- Phase 5 tried one voice a line, joined with ffmpeg, as well. It was
  dropped: short lines came back with the English direction read aloud, a
  line read twice, or a one-word line ("అన్నాడు") turned into a story of its
  own, and with no direction at all the speakers couldn't act.

Chillu Kunda is the worked example: Kore narrates, Algenib is Veerayya
Tata, Leda the children and Orus the villagers.

### One voice

The storyteller's direction comes first ("a warm, unhurried village
storyteller, like a grandmother telling a tale to children at bedtime"),
then the draft's `direction` lines, then "Say only the story", then the
Telugu, a paragraph per scene. A story of two minutes comes back whole in
one request; for a long one, `pnpm story record <id> --parts=2` records it
in halves at a scene break and joins them with a short silence. Listen to
the end of every take.

## The timing

`time` cuts the recording at its pauses, transcribes each piece (kept in
`transcripts.json`, so timing again is free) and lines the transcript up
with the story letter by letter. Each caption is one sentence; a quote
stays with who said it ("…?" అని పిల్లలు నవ్వారు). It then lists:

- **Not heard clearly**: words of the story mostly missing from the
  transcript. Listen for them: either the voice skipped them (record
  again) or the transcriber misheard (nothing to do).
- **Heard but not in the story**: words the voice may have added.

When the story is already on the site, `time` also says how far the new
captions are from the old ones.

Lightning (`lightning` in `story.json`) is still set by hand after
assembling; a remake keeps the old times.

## The video

`pnpm story video <id>` renders from the assembled story, on the same clock
as the page: each picture with its camera, the title for the first few
seconds, the narration, and the site at the end, with the same crossfades,
fades through black, second camera moves, moving areas, light, beats and
depth as the page. **The weather is
the page's own**: `tools/lib/overlay.mjs` draws `src/fx.js` frame by frame
in headless Chromium (Playwright, which the cloud container has; not a
dependency of the app) on the story's clock, at a desktop page's size and
twice its pixels, with a seeded random, and pipes the frames to ffmpeg as a
see-through video (`weather-<hash>.mkv` in the video folder) that is laid
over the pictures, lightning included. The moving areas are drawn from the
paintings themselves, laid as the video's camera lays them, so they sit
exactly over the picture. It takes about 1.3 times the story's length (134 s
for Chillu Kunda's 107 s), nearer twice with moving areas (324 s for
Chintachettu Deyyam's 180 s), and is drawn again only when the
scenes, the lightning or the effects' code change. `--no-weather` leaves it
out. **No captions are burned into the picture** (the owner's call,
2026-12-17): YouTube captions a video itself, and text a viewer can't turn
off gets in the way. Instead `<id>.srt` is written beside the videos, each
sentence in Telugu with its English letters under it: upload it to YouTube
as the Telugu captions, which viewers can turn on and off. Add `--captions`
to burn them in after all. The Short is the opening, cut after the last sentence that ends by
54 seconds, with the picture in a turmeric frame on the vermilion page and
"Hear how it ends at kathalu.krishnabuilds.dev". **The whole-story video
opens with the channel's sound signature** (the owner's call, 2026-12-19):
the veena (`tools/assets/veena.mp3`, three plucked notes made in code by
`tools/assets/veena.py`, the same on every episode) plays for 2 seconds as
the first picture fades in under a title card (the Telugu title large and
centred high on a soft shadow, the English title and series, and the
channel's name on a red tag); the narration, the weather and the captions
(`<id>.srt`) start 2 seconds in. `--no-intro` leaves it off; the Short has
none, since viewers swipe in the first second. **It
ends with the channel's end screen** (`tools/assets/end-screen.jpg`, the
owner's card, brightened on 2026-12-23 to match the channel's new logo and
banner, kept in `tools/assets/channel/`): 7 seconds after the story, faded in from black,
with a frame for "Next story" and a circle for "Subscribe". Since
2026-12-20 (the owner's call) it moves and a soft veena outro (from
`veena.py`) plays under it, quieter than the opening. Since 2026-12-23 the
palms and marigolds sway, petals fall, Seenu waves and the two labels
breathe: `tools/assets/end-screen.mp4`, made once by
`node tools/assets/end-screen.mjs` (which also writes the still) and
used as it is by every video. The frame and the circle stay still. YouTube's end
screen elements can't be set through the API, so the owner adds them in
YouTube Studio (Editor, End screen) and places them over the frame and the
circle; "Import from video" copies the layout from the last one, but only
between videos with the same card (the frame and circle moved on 2026-12-23). The Short has
none (Shorts have no end screens); `--no-end-screen` leaves it off. Upload with `pnpm story youtube <id>`
(below), or by hand.

**A teaser before the title** (the owner's call, 2026-12-30): the question that
keeps people watching should come in the first seconds. A story with shots can
keep a `teaser.json` beside its `story.json`: 15 s at most of its own pictures,
under one or two lines cut from its own recording (`from` and `to` in the
narration), then black, then the usual opening. No new Telugu and no cost. It
must not hint at the ending. `pnpm story video` puts it on the YouTube video
only, moves the captions along, and refuses words the story doesn't say there.
Transcribe each cut to check it starts and ends cleanly. `--no-teaser` leaves
it off. `stories/sankranti-chinna-kottu/teaser.json` is the example.

## Uploading to YouTube

`pnpm story youtube <id>` uploads the whole-story video to the channel with
the YouTube Data API (resumable upload), from `$KATHALU_WORK/<id>/video/<id>.mp4`
(`--animated` for `<id>-animated.mp4`). The OAuth client and refresh token
come from the environment (`YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`,
`YOUTUBE_REFRESH_TOKEN`), never the repo, and are never printed.

1. **Look first.** `pnpm story youtube <id>` calls no upload endpoint. It
   writes the cover (below) and the captions
   (`<id>.srt`) into `$KATHALU_WORK/<id>/youtube/`, prints everything that
   would be sent, and ends with a confirm code made from that exact
   metadata and those exact files.
2. **The owner says yes.** Show them the lot. Only on their yes:
   `pnpm story youtube <id> --confirm=<code>`. If anything changed since they
   saw it, the code no longer matches and nothing is sent.
3. It uploads, sets the thumbnail, adds the captions as a Telugu track
   viewers can turn off (nothing is burned in), then reads the video back
   and says its privacy. The video id goes in `youtube/uploaded.json`, and a
   second upload of the same story needs `--again`.

**The cover** (the thumbnail) is one of the story's paintings, full size:
the draft's `cover` scene (else the first), or another with `--cover=<n>` (a busy, happy scene sells a story
best, but mind it doesn't give the ending away). On it, in the owner's look
(2026-12-19): the Telugu title large and bold (Noto Sans Telugu Bold) at the
top left, cream with a thick dark-maroon outline; the English title and "A
Telugu village tale" (or "A Panchatantra tale", "A Tenali Ramakrishna tale"
for a series; on a second line when the English title is long, so it is never left off) on a deep-red band with a gold edge under it, or lower with the
draft's `coverEn:` (a pixel row of the 720-high cover, or `right` for the
top right corner, beside the title, where the sky is empty) where the picture's
middle is quiet; and the channel's name, **Telugu Kathala Mandapam** (తెలుగు
కథల మండపం), on a vermilion badge in the bottom left (YouTube's time label covers the
bottom right). `coverOneLine: true` keeps a long title on one smaller line,
where a second would cover a face. It is drawn with sharp,
ffmpeg and the fonts, so it is free (`coverLayout`, `buildCoverAss`,
`coverOverlaySvg` and `coverGraph` in `tools/lib/video.mjs`). If the owner
makes a cover of their own, `--picture=<file>` uploads that instead (made
1280x720; give it again with `--confirm`). Look at
`$KATHALU_WORK/<id>/youtube/thumbnail.jpg` before saying yes.

On YouTube the branding is the channel's, Telugu Kathala Mandapam, not
Kathalu: the cover, the description and the tags. The description still
links each story to its page on kathalu.krishnabuilds.dev.

**The description is in Telugu as well as English** (the owner's call,
2026-12-18: it is a Telugu stories channel). It opens with the Telugu
title and the first sentences of the story's first scene (read by the owner
already, and they give nothing away), then the English summary, and gives
the moral, the links, the captions note, the channel's blurb and the
credits in Telugu with the English under each, ending with #తెలుగుకథలు.
`test/youtube.test.js` holds the balance. To bring an uploaded story's
title, description and tags up to date, `pnpm story youtube <id> --update`
shows them and a code, and `--update --confirm=<code>` sends them on the
owner's yes (50 units; privacy, thumbnail and captions are left alone).
To give an uploaded story a new thumbnail from its cover scene,
`pnpm story youtube <id> --thumbnail` draws it and shows a code, and
`--thumbnail --confirm=<code>` sets it on the owner's yes (50 units; the
video, its text, privacy and captions are left alone).

The text speaks to families and grown-ups, not only children, and the
video is **not** marked made for kids (`selfDeclaredMadeForKids: false`).
It is not labelled as altered or synthetic content (`containsSyntheticMedia: false`): YouTube asks for that label on realistic content a viewer could mistake for real, and painted storybook scenes are not (the owner's call, 2026-12-18). The description says the voices are computer-made and the pictures AI-generated.

**Private only, for now.** Google forces an unaudited app's uploads private,
and the owner wants every upload private until the API audit passes. The
lock is `AUDIT_PASSED` in `tools/lib/youtube.mjs`, held false by a test:
changing it takes a reviewed PR, with the audit's date in
`docs/decisions.md`. There is no flag or variable that gets round it. Once
public, put the link in the draft's `youtube` and assemble again.

Before the dry run, render the video (`pnpm story video <id> wide`) and
let it finish: the dry run checks the file with ffprobe and refuses a
half-written one, and the confirm code covers the finished file.

`pnpm story youtube check` says whether the token works and which channel
it uploads to (1 unit). `pnpm story youtube test-clip --go` uploads a
5-second private test card, with a thumbnail and a caption, to prove the
whole path (about 2,052 units), and `pnpm story youtube test-clip --delete`
removes it (50 units; the token's `youtube.force-ssl` scope allows it).
Nothing in the tool deletes a story's video. Custom thumbnails need a phone-verified
channel; if one is refused, the upload still stands.

## Story sets: three stories, one YouTube video

From backlog #21 on, stories are made three at a time and go to YouTube as
one video (see "Story sets" in `docs/kathalu/plan.md`). Each story is made
as above, with its own draft, page and `story.json`; the set only adds the
video. A set is `apps/kathalu/sets/<set-id>.json`:

```json
{
  "id": "tenali-dasara",
  "title": "తెనాలి రామకృష్ణ: ఒక దసరా",
  "titleEn": "Tenali Ramakrishna: One Dasara at Vijayanagara",
  "about": { "te": "…one or two lines…", "en": "…the same in English…" },
  "voice": "Achernar",
  "stories": [{ "id": "first" }, { "id": "second" }, { "id": "third", "from": 2, "to": 7 }],
  "bridges": [
    { "te": "…", "en": "…", "img": "second/s1.jpg" },
    { "te": "…", "en": "…", "img": "third/s2.jpg" }
  ],
  "cover": "second/s4.jpg"
}
```

- `stories`: the three, in the order they are told. `from` and `to` (scene
  numbers) cut a story for the video only, to leave out a page's own
  opening and closing (the Panchatantra ashram frame, which the set's
  video shows once); its page keeps every scene.
- `bridges`: one before the second story and one before the third: one or
  two lines of Telugu (and the English, for the read-through), spoken by
  `voice` (Achernar unless named) over a picture (`<story>/<picture>`),
  with a slow push in. The video only: the pages don't have them, so each
  still stands alone. **The picture must match the bridge's words**: a
  bridge about the frame (the princes after lunch) goes over a frame
  picture, such as the next story's own opening scene that the set leaves
  out, never over the next tale's first scene, or the tale seems to start
  and then jump back (the owner's catch, Set A, 2026-12-20). The stories
  are cut just before their videos show the site's name, so it doesn't
  flash up between them.
- `open` (optional): the opening card's picture, else the first story's
  first. `cover`: the YouTube thumbnail's picture; `coverEn` as in a draft.
  `kind` (optional) for the card and cover: by default "Three Tenali
  Ramakrishna tales" (the series), else "Three Telugu village tales".
- `proof: true` marks a set made only to check the tool from stories
  already on the channel: it can't be uploaded.
- `hook` (optional, `{ "id": "<story>", "from": 144.6, "to": 156.6 }`): a
  4 to 15 second moment from one of the set's stories, played before the
  opening card, in seconds of that story's own narration (`story.json`'s
  cues). Viewers decide in the first seconds (the channel's retention fell
  most in its first 20, 2026-12-21), so pick a funny or tense line that
  stops before its payoff, from whole cues, never the ending.

- `search` (optional, `{ "te": "సంక్రాంతి కథలు", "en": "Sankranti Stories", "tags": ["Sankranti stories", …] }`): a set's own search words, such as a festival's, added to the description's second line and put first in the tags (Set C, 2026-12-21).

- `trailer` (required in every new three-story set, in place of a `hook`; Set C, 2026-12-21, the owner's call: a single cut-out moment read as a bad join, and the trailer is to open every upload): `{ "clips": [{ "id", "from", "to", "line" }, …], "te", "en", "panels": [{ "img", "x" }, ×3] }`. Two to four quick lines from the stories (1 to 6 s each, seconds of each story's own narration), each in its own voice over its own moving picture, under a corner tag "నేటి కథల్లో · In today's episode"; then the three stories side by side as tall panels (`x`: the percent across the picture to centre each on), their Telugu titles under them and the channel's badge over them, with the veena and a short narrated line (`te`, read by the owner like a bridge; about 2p; keep it to one short sentence, so the panels last about 4½ s). After it, a set's opening card lists its stories (6½ s).

  **The trailer is planned with the stories, not found afterwards.** A trailer only works if each story has a line worth cutting, so the drafts are written for it:
  - Each story carries one **trailer line**: a character's own spoken line (not the narrator), short enough to say in 1 to 6 seconds, that makes a listener want the rest: a cry, a worried question, a cheeky promise or a funny boast. It sets up the story's trouble and never gives away the ending or the twist. Set C's: "అబ్బా! చేదు!", "అమ్మమ్మా, ఇక బడికి ఎలా వెళ్లాలి?", "సరే అబ్బాయ్, నా గడ్డం చూడు. చెవి మాత్రం జాగ్రత్త!".
  - Put it in its own quotes in the draft, best as a caption of its own (a short sentence), with the narrator's lead-in before it, so the cut is clean; and put it in a scene whose picture shows that character, which is also the story's panel.
  - Write the set file's `trailer` with the drafts: each clip's `id` and `line` (from and to come later), the narrated `te`/`en` line (one short sentence naming what joins the three, e.g. "సీను ఆరు రుచులు ఎలా చూశాడో, వినండి!") and the three panels. The owner reads the trailer lines and the narrated line with the drafts and the bridges.
  - Once the stories are made, set each clip's `from` and `to` from the story's `cues` in `story.json`, trimmed to the spoken line alone (no narrator lead-in), and listen to each cut. `pnpm story set <set-id> --check` refuses a set with no trailer, or a clip whose seconds don't overlap the caption with its `line`. Sets A and B, made before trailers, carry `"madeBeforeTrailers": true`; never put that on a new set.

**Collections** (`"collection": true`, 2026-12-21): 2 to 12 stories already
on the site, joined as one long video for search and for families watching
on a TV (long compilations lead YouTube's results for "panchatantra telugu
stories"). No bridges and nothing recorded, so no Gemini credit and no
read; each story keeps its own 1.2-second veena and title card between
them, and plays whole (no `from` or `to`). Its kind is counted ("Eight
Panchatantra tales"), and it takes a `hook` too. The first is
`sets/panchatantra-neethi-kathalu.json`, the eight Panchatantra stories,
about 31 minutes. `pnpm story set <id>` renders each as `<id>-collect.mp4`.

The steps, once the three stories are assembled:

1. `pnpm story set <set-id> --check` prints the bridges in Telugu, English
   letters and English. The owner reads them like a story's Telugu; on
   their word, `pnpm story set <set-id> --approve`. A change to a bridge's
   Telugu or the voice needs a new read.
2. `pnpm story set <set-id>` (run it in the background; about 15 minutes
   for three 3–4 minute stories): records each bridge (one Gemini speech
   request, about 2p; recorded again only if its words or the voice
   change, or with `--again`), renders each story's own video with no
   opening and no end screen (`<id>-set.mp4` in its work folder, the
   weather drawn as for a single story; rendered again only when its
   `story.json` is newer), then joins them: the hook if there is one, a 3-second opening card (the
   set's title over a picture, with the veena), the first story, a bridge,
   the second, a bridge, the third, and the channel's end screen once, at
   the very end. Every part fades in from black and out to black. Into
   `$KATHALU_WORK/sets/<set-id>/`: `<set-id>.mp4`, `<set-id>.srt` (each
   story's captions moved to its place, and the bridges' lines),
   `chapters.txt` (a chapter per story, from the bridge that leads into it;
   the first at 0:00), `thumbnail.jpg` and `parts.json` (the timeline).
3. `pnpm story youtube <set-id> --set`: the dry run, as for a story: the
   title (search first, see below), a description
   in Telugu and English with the chapters and each story's summary, moral
   and page, tags from all three, the cover and a confirm code.
   `--picture=<file>` for the owner's own thumbnail. On the owner's yes,
   `--confirm=<code>`. The set's stories are not also uploaded one by one.

The planning (the timeline, chapters, captions and ffmpeg graphs) is
`tools/lib/set.mjs`, tested in `test/set.test.js`; the set's metadata is
`setMetadata()` in `tools/lib/youtube.mjs`.

### Titles for search (2026-12-21)

A new channel is found through search, so every title leads with the
Telugu title and then what people type into YouTube for that kind of tale
(`SEARCH` in `tools/lib/youtube.mjs`, from YouTube's own suggestions):
`కాకులకూ గుడ్లగూబలకూ పగ ఎందుకు? | పంచతంత్ర కథలు | Panchatantra Stories in
Telugu`, with the English title where it fits in 100 characters; a set
puts its count first (`3 పంచతంత్ర కథలు`). The description's second line
and the tags and hashtags carry the same search words. A long Telugu title
goes on two big lines on the cover rather than shrinking. To bring an
uploaded video's text up to date: `pnpm story youtube <id> --update`
(and `--thumbnail` for its cover), each on the owner's yes.

## The animated video (optional)

For a story the owner wants on YouTube with moving pictures, in place of
the camera moving over still ones. It costs far more than the rest of a
story put together (Panchatantra 2's 20 clips came to £8.58 on the owner's
bill; all of a story's pictures and voices come to pennies), so it is made
only when the owner asks, never offered as a matter of course, and never
past the budget they give.

- `pnpm story animate <id>` says how many clips the story needs and what
  they would cost in pounds, and makes nothing. Tell the owner the figure.
  Add `--go --budget=<pounds>` with the budget they name to make them:
  without a budget nothing is made, an estimate over the budget makes
  nothing, and it stops before any clip that could take the spend past it.
  Then each scene's painting goes to Gemini Omni (`gemini-omni-1.2-flash`, through the
  Interactions API, not `generateContent`) with its `paint` brief, and an
  8-second clip with its own sound comes back into the work folder's
  `clips/`. A scene of up to 16.5 s takes one clip; each 8 s more takes
  another, made from the last frame of the one before.
- Every clip's tokens go in `clips/clips.json`. Each clip came to about
  48,000 (46,336 of them video, the same every time): Kaaki Gudlagooba's
  20 clips were about 965,000 tokens and £8.58 on the owner's bill
  (December 2026; the first estimate here, £5, was far too low), and took
  about 30 seconds a clip. The estimate uses 900p a million tokens, from
  that bill, rounded up.
- Only the picture's brief goes in the prompt, never the story's lines:
  given them, the model reads them aloud. Each clip's sound is transcribed,
  and one with words in it is kept silent in the video.
- Look at frames from every clip. `pnpm story animate <id> 3 --go` makes
  scene 3's clips again (older ones go to `clips/takes/`).
- `pnpm story video <id> --animated` stitches them, free, on the
  narration's clock: each scene's clips forwards, then the last one
  backwards, filled to the scene's length, with the narration and the
  clips' own sound quietly under it (no captions, unless `--captions`).
- Gemini's per-minute limit (a 429) is waited out and asked again.

## Shorts

A full-screen Short (1080x1920, under a minute) from a story that is already
assembled, for YouTube only. Free. This is not `<id>-short.mp4` from `pnpm
story video`, which is only the wide picture in a tall frame; the owner
turned that look down (2026-12-28).

1. `pnpm short cues <story>`: the lines and their times. Pick one small
   moment that makes sense alone: a hook, a build, a laugh. 35 to 50 seconds.
2. Write `shorts/<name>.json`, copying one that is there (`goat.json`):
   - `cuts`: stretches of the narration, `from` and `to` in seconds, starting
     and ending just outside a line's times;
   - each cut's `shots`: `at` (seconds into the cut), `picture` (a file in
     the story's `img/`, no `.jpg`), and `from` and `to` as `[zoom, x%, y%]`,
     the point of the painting to centre on. At zoom 1 only about 31% of the
     painting's width shows, so aim at a face. `shake`: 1 strong, 2 gentle;
   - `hook`: the banner's two lines for the first five seconds, and `hookTop`
     (190 by default) to move it off a face;
   - `end` (the story's name on the end card), `title`, `full` (the full
     story's video id), `fullEn`, `tags`, `hashtags`.
3. `pnpm short make <name>`: under a minute, into `$KATHALU_WORK/shorts/`.
   Look at a frame from every shot. The owner checks the Telugu of the hook
   and title, and listens.
4. `pnpm short upload <name>` shows what would be sent; `--go` only on the
   owner's yes. It goes up private; the owner sets the date and the Related
   video in Studio. Commit the `youtube` id it writes, so it is never sent
   twice.

The words stay burned in on Shorts (the owner's call, 2026-12-28), never on
full stories. Not every video needs one. Post them **ahead** of a season, not
in it. The Papayya Short (`jMOc-bAALR8`) came from an earlier version of the
tool, so it has no recipe here.

## Before it ships

1. The owner has read the Telugu (`approve`).
2. `pnpm turbo run build lint typecheck test --filter=@krishnabuilds/kathalu`
   from the repo root.
3. Listen to it through once in the browser (`npx serve dist`), with
   "తెలుగు + abc", and fix any English-letter spellings under Spellings.
4. A minor version, a CHANGELOG line, and a PR.

## The proof

Phase 4 remade Chillu Kunda's captions with `time` and `assemble`. Every
scene time came back the same and the 25 captions were the same sentences,
on average 0.009 s from the old ones (0.24 s at most, where the new start
is where the voice actually begins). Everything else in `story.json` was
identical.

---
name: kathalu-story
description: Make a new Kathalu story (apps/kathalu), or a set of three linked stories as one YouTube video, or remake an existing one, with the story pipeline in apps/kathalu/tools. Use when asked to make, write or add a Kathalu story or set ("Make the next Kathalu set" takes the next set in docs/kathalu/backlog.md, "Finish the Kathalu set" carries one on from its branch, "Make the next Kathalu story" makes a single story), or to repaint, re-record or retime one.
---

# Make a Kathalu story

Read `docs/kathalu/making-a-story.md` (the steps and the draft format) and
`apps/kathalu/CLAUDE.md`. While `docs/kathalu/plan.md` still has phases to
do, it allows no new stories: say so and stop, unless the owner says
otherwise in this session. Remaking an existing story is fine.

**From backlog #21 on, one set of three per session** ("Make the next
Kathalu set": see "Sets" at the end of this skill, which changes some of
the steps below). "Make the next Kathalu story" still makes one story, when
the owner asks for one: the first backlog row with no PR: its shelf, idea,
length and scene count. Keep to its budget rules (about £1 a story at most) and keep the
session short: few turns, no long explorations. Start the next story in a
new session.

Work from `apps/kathalu`. If the lockfile is not installed yet, run
`pnpm install --frozen-lockfile` at the repo root first. The commands need
`GEMINI_API_KEY` in the environment; if it is missing, ask the owner for it
through the environment, never in chat or the repo.

## 1. Write (you)

- Take the idea from the backlog row. If there is none and the owner gives
  no idea, offer two or three in a line each and let them
  choose. An original village tale, or a classic (Panchatantra, Tenali
  Ramakrishna) retold in our own words. Never copy a book's or magazine's
  text or pictures, never adapt a story still under copyright, and keep
  clear of the old story magazines' names, look and signature series.
- `pnpm story new <id>`, then fill in the draft: the backlog row's length and
  scene count (no more than twelve scenes), simple spoken Telugu a child can follow. Reuse a
  kept character (`apps/kathalu/characters/`) where the story fits one.
- **Start inside the trouble, with easy names** (the owner's call,
  2026-12-24): no debate or introductions first; animals get names a
  five-year-old can say, or none, never Sanskrit ones; the lesson is one short line after the story
  has finished, never before; and Ammamma tells new
  Panchatantra tales to Seenu in one short line, with no ashram frame. See
  "For today's viewers" in `docs/kathalu/backlog.md`.
- **Speech tags before the quote**: keep each voiced quote in one piece and
  put any tag before it, or leave a plain అన్నాడు out; never "…," అన్నాడు,
  "…" (see "Speech tags" in `docs/kathalu/making-a-story.md`). When adapting
  the owner's script, propose these changes in the read-through.
- Set `cover:` to the scene whose picture should sell the story (cards, link
  previews, lock screen, YouTube thumbnail). A Panchatantra story must name
  a scene of the tale, never the ashram frame: a busy, curious moment with
  the main animals that doesn't give the ending away. Look at the contact
  sheet after `make` and change it if a better scene came out.
- Set `published:` to the video's date in the backlog. The site keeps the
  story hidden until 12:00 UK time that day and then puts it live by itself
  (`KATHALU_ALL=1 pnpm build` shows it locally before then).
- `pnpm story check <id>` until it has no problems and no speech-tag warnings.

## 2. The owner reads the Telugu (stop here)

Show the owner the whole `check` output (Telugu, English letters, English)
and ask them to read it. Fix what they say and show it again. **Run `pnpm
story approve <id>` only when the owner has said, in this session, that the
Telugu is right.** Never run it on your own judgement. `record` and
`assemble` refuse to run until then, and again after any change to the
Telugu.

## 3. Make: paint, record and time in one go

- For a Panchatantra story, first copy the ashram frame pictures
  (`stories/kaaki-gudlagooba/img/s1.jpg` and `s15.jpg`) to the work
  folder's `paint/s1.jpg` and `paint/s<last>.jpg`, so they are not painted
  again. For Tenali, reuse his kept regulars rather than new sheets.
- **Before any paid picture**, do the six checks in "Check before painting,
  and again after" in `docs/kathalu/making-a-story.md`, and do them again on
  one sheet of all the pictures before recording or video.
  The tool enforces the first: it writes `checks.md` and paints nothing until
  each `checked:` line is filled in. Fill one in only after reading both.
- **Every paid step needs `--budget=<pounds>`**, the limit the owner agreed for
  the whole story. Never raise it yourself. Read the "To record" or "To make"
  line it prints: if it lists more than you meant, stop.
- `pnpm story make <id>`: paints what is missing, records every scene not yet
  recorded (it waits out Gemini's per-minute limit by itself), times the
  captions, writes a contact sheet (`paint/contact.jpg`) and prints the
  Gemini requests paid for. Run it in the background and wait for it; don't
  poll in many small turns.
- Look at the contact sheet yourself. Repaint (`pnpm story paint <id> <n>`)
  only a picture that is really wrong: text in it, a person who doesn't
  match their sheet, things copied from the style picture, or something the
  brief didn't ask for. Each repaint is about 5p. Repaint what the owner
  asks.
- Offer to keep a character for later stories (`pnpm story keep <id> <who>`).
- Stage the scenes, looking at each painting (free): `cut: black` on a scene
  where the story jumps in time or place ("a week went by"), so it fades
  through black instead of crossfading. **Make most scenes lively** (the
  owner's call, 2026-12-19: things happening keep viewers, children above
  all, watching): give most scenes something that visibly moves, leaving
  only the odd scene still. In the scenes where a line is the moment,
  `move: <who> scale x% y%` pushes towards the speaker as their line starts
  (hold the first move still or nearly so). In most scenes, one or two
  `area:` boxes round whatever in the painting would really move: a flame,
  water, smoke, leaves or cloth (never a face, hand or body; box a flame
  tightly). Add `light:` where it helps (`glow` at a lamp, with `fx: none`;
  `dusk`; a `flash` or `shadow` in a spooky scene). Don't pile everything
  into one scene. Look at the painting with a 10% grid to read the
  boxes. See "Staging" in `docs/kathalu/making-a-story.md`.
  A `beat:` (one changed picture on the key line) and `depth:` (the people
  drifting against the background) cost about 5p each and are kept for special stories (the owner's call, 2026-12-19):
  not in every story. Add one when the owner asks for it, or, where a story
  has a clear punchline moment (a face that should change) or a wide
  outdoor scene with people moving through it, offer it to the owner with
  its cost and add it only on their yes. Then `pnpm story beat|depth <id>
  <n>`, look at the result, and leave depth out if its edges are rough.

## 4. Listen

- If "Not heard clearly" lists words, listen around their captions'
  times. Re-record if the voice skipped any; a misheard word needs nothing.
- Send the owner the contact sheet and the narration MP3 together, to look
  at and listen to before assembling.

## 5. Assemble, check, ship

- `pnpm story assemble <id>`. Add `lightning` times by hand if a scene
  has a storm.
- From the repo root: `pnpm turbo run build lint typecheck test
  --filter=@krishnabuilds/kathalu`. Fix spellings that read badly in the
  printed English letters under Spellings, and assemble again.
- The video and the YouTube upload come after the PR is open: step 6.
- **Never offer or run the animated video unless the owner asks for it.**
  It is by far the costliest step: Panchatantra 2's 20 clips came to £8.58
  on the owner's bill, against pennies for all the pictures and voices.
  If they ask: `pnpm story animate <id>` shows the clips and the cost in
  pounds and makes nothing. Tell them that figure and ask for a budget;
  then `--go --budget=<their pounds>`, which refuses if the estimate is
  over it and stops before any clip that could pass it. Look at frames from
  every clip, then `pnpm story video <id> --animated`, and tell them the
  tokens and pounds it printed.
- Bump the minor version in `apps/kathalu/package.json`, add a
  `CHANGELOG.md` entry in the same form as the stories before it, and
  fill in the story's PR in its `docs/kathalu/backlog.md` row, and
  follow the repo's branch and PR rules. Tell the owner the Gemini requests
  paid for (from `make`'s output) and roughly what they cost (about 5p a
  picture, 2p a voice request). The work folder stays outside the
  repo.

**A long story (the backlog's L rows) is cut like a film** (the owner's
call, 2026-12-27: strong visuals that match the narration, about £4 a
story). Agree the limit with the owner **before painting anything**, pass it
as `--budget=<pounds>` to `make` and to `shots --paint`, and stop and ask if
the story needs more. After `assemble`, write `shots.md` and follow "Shots" in
`docs/kathalu/making-a-story.md`: about 25 closer pictures beside the 25 scenes, a new shot about
every five seconds on the words, one moving shot for the opening. Check each
picture against the sentence it plays under, show the owner the sheets, then
make the video.

## 6. YouTube (only on the owner's yes)

Every new story goes to the channel, **Telugu Kathala Mandapam**, once the
owner says yes to exactly what will be sent. It costs no money and no
Gemini credit: about 2,052 of YouTube's 10,000 free daily API units. The
steps are in "Uploading to YouTube" in `docs/kathalu/making-a-story.md`.
Needs `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` and
`YOUTUBE_REFRESH_TOKEN` in the environment; if one is missing, say so and
skip this step. Never print them.

1. `pnpm story youtube check` (1 unit): the token works and names the
   channel. Stop and tell the owner if it fails.
2. `pnpm story video <id> wide` (free; about 3 minutes, plus drawing the
   site's weather in headless Chromium, about 1.3 times the story's length; the Short isn't
   uploaded). Run it in the background and **wait for it to finish**: a
   half-written MP4 is refused ("not a whole video").
3. The cover is the draft's `cover:` scene (the same picture as the
   site's card): a busy, warm scene with the main people in it that
   **doesn't give the ending away**. `--cover=<n>` overrides it, but keep
   the two the same: change `cover:` and assemble again instead. Gowri's Hotel used its last scene (`--cover=6`) by the owner's
   choice.
4. The dry run: `pnpm story youtube <id> --cover=<n>`. It calls no upload
   endpoint. Send the owner the cover
   (`$KATHALU_WORK/<id>/youtube/thumbnail.jpg`) as a file, and the title,
   description, tags, privacy (private), made for kids (false) and the cost
   in your message. Ask: upload this? Change what they ask (the text comes
   from `story.json` and `tools/lib/youtube.mjs`) and show it again.
5. **Only when the owner says yes in this session** to what you showed:
   `pnpm story youtube <id> --cover=<n> --confirm=<code>`, with the code the
   dry run printed. A changed file or text changes the code; show them
   again rather than re-running the dry run to get a new code yourself.
   Never upload on your own judgement, and never upload a story twice
   (`--again`) unless they ask.
6. Tell the owner the link and that it is **private**. The video ends
   with the channel's 7-second end screen; remind them to add the "Next
   story" and "Subscribe" elements over it in YouTube Studio (the API
   can't set them). Uploads stay
   private until Google's API audit passes (`AUDIT_PASSED` in
   `tools/lib/youtube.mjs`, held by a test; never change it unless the
   owner says the audit has passed, in its own PR). While private, don't
   add `youtube:` to the draft of a story already on the site; once the owner makes it public, add the
   link and assemble again. A story still waiting for its date takes the link
   once the owner has scheduled the video for that date.

What we learned making it (2026-12-17):

- **Branding on YouTube is the channel's, Telugu Kathala Mandapam**
  (తెలుగు కథల మండపం), not Kathalu: the cover's badge, the description, the
  hashtags and the tags. The description still links to the story's page
  on kathalu.krishnabuilds.dev.
- **The cover** is drawn, not painted (free), in the owner's look
  (2026-12-19): the painting full-bleed, the Telugu title large and bold at
  the top left with a dark-maroon outline, the English title and "A
  Panchatantra tale" (or the story's kind) on a deep-red band with a gold
  edge, and the channel on a deep red badge. Where the English band would
  cover the main animals or people, set `coverEn:` in the draft to move it
  into a quiet part of the picture (`coverEn: right` for the top right
  corner, beside the title). If the owner sends a cover of their
  own, upload it with `--picture=<file>`. The owner wants it to **read well at phone size**:
  keep text on the badge near-white on deep red (about 9:1), never gold or
  thin text on vermilion, and look at it shrunk to about 240 px wide before
  showing it.
- Text speaks to families and grown-ups, not only children; the video is
  not marked made for kids, and not labelled altered or synthetic content
  (painted storybook scenes aren't realistic); the description still says
  the voices are computer-made and the pictures AI-generated.
- **The description is in Telugu as well as English** (the owner's call,
  2026-12-18): `metadata()` in `tools/lib/youtube.mjs` builds it, with a
  test holding the balance. Keep it that way when changing the text; to
  fix an uploaded story's text, `pnpm story youtube <id> --update`.
- Captions go up as a Telugu track from the `.srt` (Telugu, English
  letters under it); nothing is burned into the picture.
- The channel takes custom thumbnails and caption tracks through the API.
- To prove the path again, `pnpm story youtube test-clip --go` uploads a
  5-second private card (about 2,052 units); `test-clip --delete` removes
  it (50 units). Nothing here deletes a story's video.

## Sets: three linked stories, one YouTube video

**First read "Next: long village stories" at the top of the backlog**: since
2026-12-23 those come before Sets D to K, so ask the owner which they want.

"Make the next Kathalu set" takes the first set in `docs/kathalu/backlog.md`
with no PR; "Finish the Kathalu set" carries on a set whose branch already
has some of its stories (fetch the branch, see which `stories/<id>/` are
in, and carry on from the first that isn't). Read "Story sets" in
`docs/kathalu/plan.md` and in `docs/kathalu/making-a-story.md`. The steps
above hold for each story, with these changes:

1. **Up front, before writing**: tell the owner the three stories, the
   thread that links them, the shared places and characters, and the cost
   by story (images at about 5p, speech requests at about 2p, plus 2p a
   bridge, plus 2p for the trailer's line): about £1.40 to £2 a set. Ask
   them to check their Gemini credit covers about **£2.50** with a margin,
   and wait for their yes. Name each story's planned **trailer line** too
   (see below).
2. **Write all three drafts before painting anything**, planned together:
   one place and stretch of time, kept characters across the three, one
   thread that pays off in the third. Each story still stands alone on
   its page: no "as you heard last time". Write `sets/<set-id>.json` too
   (the set's titles, `about`, the three ids, the two bridges, the
   cover and the `trailer`).
   **Every set opens with a trailer** (the owner's call, 2026-12-21, after
   Set C: it makes the hook for every upload), so write the stories for it:
   each story has one trailer line, a character's own short spoken line
   (1 to 6 s) that sets up its trouble without giving away the ending, in
   its own quotes, with the narrator's lead-in before it, in a scene whose
   picture shows that character. Put the three lines in the set file's
   `trailer.clips` as `line` (seconds come later), with the narrated `te`
   line (one short sentence naming the thread) and the three panels. See
   `trailer` in `docs/kathalu/making-a-story.md`. For Panchatantra, each page keeps its own short ashram open and
   close, and the set uses `from`/`to` to show the frame once.
3. **The owner reads all three drafts, the bridges and the trailer** (its
   three lines and the narrated line) (`pnpm story check
   <id>` for each, `pnpm story set <set-id> --check`). Approve each only on
   their word (`pnpm story approve <id>`, `pnpm story set <set-id>
   --approve`).
4. **Paint shared things once**: a new character's sheet is painted in the
   first story that has them and kept (`pnpm story keep`) before the next
   story is made, so the others name them with no look; a place in more
   than one story is painted once and copied to the other story's work
   folder as `paint/s<n>.jpg` before its `make`. From Set D on, write each
   story to the backlog row's length (3½ to 3¾ minutes, about 340 to 370
   Telugu words over 9 scenes) so the video comes to 11 to 12 minutes;
   see "Length" in `docs/kathalu/backlog.md`.
   A moral tale (Sets J and K, or a backlog row with a "Lesson") ends its
   last scene with "ఈ కథలోని నీతి: …", one short sentence of the lesson,
   in the draft the owner reads.
5. **Save each story as soon as it is assembled**: commit its
   `stories/<id>/` and push to the set's branch, before starting the next,
   so nothing paid for is lost if the session or the credit ends.
6. **One video**: once all three are assembled and built, `pnpm story set
   <set-id>` (in the background, about 15 minutes) records the bridges and
   the trailer's line and joins everything. Before it, set each trailer
   clip's `from` and `to` from the story's `cues`, trimmed to the spoken
   line alone, and listen to each cut; `--check` refuses a set with no
   trailer or a clip that misses its line. Send the owner the first 20
   seconds (trailer and opening card) to see before the upload. Look at a frame a second from 10 s before each join
   to 10 s after (the opening, each bridge, the end screen) and transcribe
   the audio there: each bridge over a picture that matches its words (a
   frame picture for words about the frame, never the next tale's first
   scene), read once with no English, and no site name between stories
   (the owner's catch on Set A, 2026-12-20) and send the owner the video's chapters and the
   cover; offer the MP4 if they want to watch it.
7. **YouTube, one upload for the set**: `pnpm story youtube <set-id> --set`
   is the dry run; upload with `--confirm=<code>` only on the owner's yes,
   as in step 6 above. The set's stories are not uploaded one by one.
   A set's or collection's cover carries two blocks of text, not three
   (the owner's call, 2026-12-21): the Telugu title and the channel badge,
   with `"coverEn": "none"` and `"coverBadge": "left"` in the set file.
   Look at the cover: if a two-line title covers a face, add
   `"coverOneLine": true` and redraw it with `--cover`.
8. **One PR and one version for the set**: a minor version, one CHANGELOG
   entry naming the three stories, the three backlog rows' stories and the
   set's PR and YouTube link in the backlog's set table.

A proof set (`"proof": true`, such as `sets/proof-tenali.json`) is for
checking the tool with stories already on the channel: `pnpm story youtube`
refuses it. With no Gemini credit, `pnpm story set <proof> --quiet-bridges`
joins it with silent bridges.


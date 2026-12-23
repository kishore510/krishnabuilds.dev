# Kathalu: getting ready to grow

Kathalu (`apps/kathalu`, `kathalu.krishnabuilds.dev`) has five stories and a
pipeline that makes a new one for well under £1. The aim is a story a week, a
library that parents and grown-up listeners keep coming back to, and perhaps
one day a small subscription. Before any more stories are added, the app is
improved in the phases below, so the library has room to grow and each new
story takes an afternoon, not a day.

**No new stories until every phase here is done.** Re-recording or
repainting an existing story as part of a phase is fine. (That held for
Phases 1 to 6, now done. The visuals phases V1 to V3 run alongside new
stories.)

Every phase session reads this file first, then the root `CLAUDE.md` and
`apps/kathalu/CLAUDE.md`.

## Who it is for

- **Telugu families abroad and across India** whose children speak some
  Telugu but rarely hear it told well, and many cannot read the script.
- **Grown-ups who grew up with the old Telugu story magazines** and miss
  that way of telling.

Bedtime is the main moment: a parent, a phone, a child, the lights low.

## Principles

1. **One phase per session.** Each phase starts in a new session, does only
   its phase and leaves the next one for the next session.
2. **Merge and release after every phase.** Each phase ends with a PR that
   passes CI, is squash merged and deployed. Update this plan in the same PR:
   add the phase to Progress and write what the next phase needs under
   "Notes for the next phase".
3. **Original stories and classic tales, in our own words.** Village tales
   of our own, and the classics Telugu families know (Panchatantra, Tenali
   Ramakrishna), retold in the owner's words and read by the owner before
   they ship. Never copy a particular book's or magazine's text or pictures,
   never adapt a story still under copyright, and never use the old
   magazines' names, look or signature series (no Chandamama, no
   Vikramarka and Bethala). Paint the classic characters our own way, not
   like their TV or cartoon versions.
4. **Private by default.** No accounts, no cookies, no ads. Anything the page
   remembers stays on the device (`localStorage`). Phase 6 added anonymous
   listen counts per story, recorded in `docs/decisions.md`.
5. **Recorded once, served as files.** Narration and pictures are made ahead
   of time and committed; the page never calls an AI service, and no key
   enters the repo. Tools that call services read their keys from the
   environment.
6. **Boring tech, small pages.** The static site and Node build stay. No
   framework, no database, unless a phase shows a real need.
7. **Phone first, bedtime first.** Every change should work one-handed in a
   dark room.
8. **Flag over-engineering.** If a phase starts to need a server, accounts
   or payments, stop and ask the owner.

## Phases

### Phase 1a: a home page that scales (done)

Today the home page lists every story in folder order. At a story a week it
would be a long, unordered list within three months.

- New story fields, checked by `scripts/story.mjs`: `number`, `published`,
  `themes` (from the fixed `THEMES` list), a one-line `summary` (100
  characters at most), and optionally `series` (`{ id, part }`, with the
  series in `series/<id>.json`) and `youtube`.
- The home page: the newest story large at the top, the series as book
  covers, then a row per theme (once it has two stories), newest first, ten
  cards at most. Each card shows the picture, the Telugu and English titles,
  the length and the summary. Quick links to every series and theme.
- A page per theme (`/themes/<id>/`) and per series (`/series/<id>/`, in
  part order), in the sitemap.
- At the end of a story, "Next" on the picture, and "Play another" below:
  the next part of its series or the next one in its first theme, and the
  newest.
- Small card images (a 640x360 WebP of `s1.jpg` made at build time with
  `sharp`) and lazy loading.

### Phase 1b: find any story (done)

Planned for about 20 stories; the owner asked for it at 15.

- An "All stories" page (`/all/`), linked from the home page and the story
  header: every story as a card, with sort (newest, oldest, shortest, A to
  Z) and filters (theme, series, length).
- Search on that page, on the device: the build writes a small index
  (`/search.json`: titles in Telugu and English, the English-letters
  spelling from Phase 3 if it has landed, summary, series, themes) and the
  page filters it as you type. No search service, nothing sent anywhere.
  "tenali" and "తెనాలి" find the same stories.
- A search button on the home page that opens it.

### Phase 2: bedtime listening (done)

- **Lock screen and headphone controls** (Media Session API): title, the
  story's picture as artwork, play, pause and skip between scenes.
- **Listen only**: a button that dims the page to black and keeps playing,
  for screen-down bedtime.
- **Play the next one**: an "and then another" switch; when a story ends,
  the next in its theme starts after a short pause. Off by default.
- **Sleep timer**: off, 15, 30 or 45 minutes; the sound fades out at the end.
- **Carry on where you stopped**: remember the story and time on the device.
- Check it on a real phone with the screen locked (iOS Safari and Android
  Chrome), not only in Playwright.

### Phase 3: Telugu in English letters (done)

Many children abroad understand Telugu but cannot read it.

- A build-time transliteration of the Telugu (`scripts/translit.mjs`, with
  tests) into easy-to-read English letters ("inta koddi neellato panta ela
  batukutundi"), not a scholarly scheme. Names follow the spelling used in
  the English text (Veerayya, not Vīrayya). A story can override a word.
- A caption choice, remembered on the device: Telugu, Telugu with English
  letters underneath, or English.
- The full story text below the player gets the same choice.

### Phase 4: a repeatable story pipeline (done)

Today a new story is made by hand in a session. Turn it into scripts so a
weekly story is quick and the same every time. The scripts live in
`apps/kathalu/tools/`, are not part of the build, and read keys from the
environment (`GEMINI_API_KEY`; Sarvam through its own key).

- **Write**: a story draft file format (`draft.md`): title, themes, scenes,
  and per scene the Telugu, the English line, the picture brief and the
  effect.
- **Paint**: the character sheet, then each scene with the sheet and a style
  reference (`gemini-3.1-flash-image`), into a review folder outside the repo.
- **Video**: render a story as an MP4 from the same clock (pictures,
  camera, captions, narration) with ffmpeg, and a vertical one-minute cut
  for Shorts, so each story can go on YouTube and link back here.
- **Record**: the Gemini TTS call with the storyteller direction, WAV to MP3.
- **Time**: pauses, transcription of each piece, sentence cues and scene
  times, and a report of any word that did not come back.
- **Assemble**: write `story.json` and copy the files in.
- A short `docs/kathalu/making-a-story.md`, and a project skill so a session
  can be told "make this week's Kathalu story".
- The owner (or a native reader) reads every story's Telugu before it ships;
  the pipeline stops for that review.
- Prove it by remaking one existing story's captions with the tool and
  checking they match.

### Phase 5: multi-voice narration (done)

- A narrator plus voices for the characters, using Gemini's multi-speaker
  TTS (two speakers a request) or one voice per line joined with ffmpeg,
  whichever sounds better in a test. The test is the first step: send the
  owner both before building anything.
- Mark speakers in the draft format; the pipeline records and times them.
- Remake Chillu Kunda this way as the proof (the narrator stays Kore).
- Ask the owner whether to re-record the four ElevenLabs stories in Gemini,
  so every story has the same narrator.

### Phase 6: finding listeners (done)

- **Link previews per story**: each story's own picture and summary when
  shared on WhatsApp (an `og:image` per story, made at build time).
- **A share button** (Web Share API, falling back to copying the link).
- **Cookie-free visit counts**: Cloudflare Web Analytics, page views only.
  Record the decision in `docs/decisions.md` and say so on the page.
- **"A new story every week"**: a podcast-style RSS feed of the narrations,
  and a link to a WhatsApp Channel the owner sets up. No email list yet:
  that means storing personal data, so it waits for the paywall decision.
- An "About" page: who makes it, how (AI voice and pictures, stories
  written and checked by people), and a contact.

## Visuals: more life than pan and zoom (added 2026-12-19)

The owner asked for pictures with a bit more life than pan and zoom, without
the animated video (`pnpm story animate`, about £8.60 a story) and without
scenes looking artificial or distracting. These phases follow the
principles above (one phase per session, merged and released), but **they
don't hold up new stories**: the backlog goes on alongside them, and a story
made between phases simply gets what has landed so far.

Where things stood before V1: the site's player moved each picture with its
camera (`cam`) and drew a weather layer over it (`fx`, in `src/player.js`).
The YouTube video (`tools/lib/video.mjs`) had the camera only, with hard
cuts between scenes; the weather layer wasn't in it. V1 (0.26.0) closed
that gap: see "Notes for the next phase".

**Rules for every V phase:**

- **Nothing that moves a face, a mouth or a limb.** That is what makes cheap
  animation look artificial. Life comes from the camera, the light, the
  weather and the small things that would really move: flames, water,
  smoke, leaves, cloth.
- **Restraint in a scene.** At most one or two moving areas a scene, and
  never two effects fighting in one scene. Across a story, though, most
  scenes have something moving (the owner's call, 2026-12-19, after V2:
  things happening keep viewers, children above all, engaged).
- **The site and the video match.** An effect added to one is added to the
  other, or is left out of both.
- **Reduced motion** on the site still turns all of it off.
- **Free first.** V1 and V2 spend no Gemini credit. V3 spends a little and
  says what before spending it.
- **The owner judges by eye.** Each phase remakes one existing story's video
  as the proof, and the owner watches it before merging.

### Phase V1: the video catches up, and the camera follows the words (done)

- **Weather in the video.** Draw the player's own `fx` layer frame by frame
  in headless Chromium (pre-installed in the cloud container) and lay it
  over the video, so the fireflies and rain on YouTube are the same ones as
  on the site. Prove it on one story first; if it is too slow or doesn't
  match, rebuild the effects in ffmpeg instead and say why.
- **Soft transitions.** A short crossfade (about 0.6 s) between scenes in
  place of the hard cut, and a slow fade through black where the story
  jumps in time or place (a draft mark on that scene). The same on the
  site.
- **Camera moves on the words.** A scene can have a second camera move,
  timed to a line, not only one move from its start to its end: hold wide,
  then push gently towards the speaker as their line starts. The speaker
  marks and timings already say when each line starts. Optional per scene;
  without it, a scene moves as now.
- Cost: no Gemini credit, only build time.

### Phase V2: small, local life, and the light (done)

- **Moving areas.** While making a story, Claude looks at each painting and
  marks one or two rough areas in the draft, each with a kind: a flame
  (flicker), water (a gentle shimmer), smoke (drifting up from a point),
  leaves or cloth (a very slight sway). Soft effects run only inside the
  area, so rough areas are enough. Many scenes have none.
- **Light over time.** A lamp-lit room whose light breathes, warmth creeping
  in as evening falls, a single lightning flash in a storm, a shadow passing
  a doorway: colour and brightness layers over time, chosen per scene.
  They suit the spooky shelf (story 17, the ghost at the ferry) especially.
- The `kathalu-story` skill gains the step: mark the areas and the light
  after painting, before timing.
- Cost: no Gemini credit.

### Phase V3: a second picture for the key moment, and depth (done: kept for special stories)

- **Two versions of a beat.** For a story's punchline, Gemini repaints the
  same picture with one change (a straight face becomes a grin, the cat
  turns away from the milk), and the scene crossfades between them on the
  line. About 5p an edit; one or two a story at most.
- **Depth, carefully.** Lift the characters off the background (a free
  local cutout model, or a background with the characters painted out,
  about 5p) so the foreground drifts slightly against the background as
  the camera moves. Wide outdoor scenes only, the movement kept tiny, and
  only where the cutout's edges are clean: rubbery edges look worse than
  none.
- Tried on one story. The owner decides whether each becomes part of the
  pipeline, is kept for special stories, or is dropped. **Decided
  (2026-12-19): both are kept for special stories**, offered with their
  cost where a story has a clear punchline moment or a wide outdoor scene,
  and added on the owner's yes or ask.

## Story sets: three linked stories, one YouTube video (added 2026-12-20)

Most Kathalu videos are 3 to 4 minutes. Full YouTube monetisation needs
1,000 subscribers and 4,000 public watch hours in the last 12 months, and
longer videos earn far more watch time per view (and are autoplayed more on
TVs, where families watch). So, from backlog #21 on, stories are made in
**sets of three linked stories**, one set per session:

- **On the site, nothing changes.** Each story is its own page, as now, in
  its series and theme shelves, and stands on its own: someone who opens
  one page gets a whole story, with no "as you heard last time".
- **On YouTube, one video per set**, about 10 to 12 minutes, with chapters
  so viewers can skip to any story. The set's stories are not also
  uploaded one by one (the owner's choice, 2026-12-20); the owner can still
  ask for a single story's upload.
- **The 20 stories made before this (#1 to #20) stay exactly as they are**,
  on the site and on YouTube. They are not put into sets or re-uploaded.

### What makes the three feel linked

- **One world and one stretch of time.** The three happen in the same place
  over one season or day (one Dasara at the court, one year in a village,
  one day at the ashram), told in order.
- **The same people.** Kept characters come back across the three; at
  least one carries a small thread through the set (a rival's grudge, a
  child growing up, a question the princes keep asking) that pays off in
  the third.
- **Bridges in the video only.** Between stories the video has a short
  narrated bridge, one or two lines over a picture that matches its words
  ("Dasara was not over yet. On the ninth day, a painter came to court…"),
  so the video plays as one tale. The site's pages don't have them, so each
  page still stands alone.
- **Planned together.** All three drafts are written before anything is
  painted, so the thread, the shared places and the shared characters are
  decided once.

### Cheaper per story

- **Character sheets once.** A new character in the set is painted once and
  kept (`pnpm story keep`), then named in the other two stories with no look.
- **Shared places.** A place that appears in more than one story (the
  court, the ashram, the village square) is painted once and its picture
  reused; the scene's `paint` brief is written to match. The Panchatantra
  ashram frame and the Tenali court reuse the pictures already in the repo.
- **Fewer pictures per story.** With shared places, a story needs about 7
  new scenes rather than 8 to 10.
- Roughly **£1.40 to £2 a set** (about 45p to 65p a story), against 60p to
  85p a story made alone. Bridges are a few pence of speech.

### Credits, and not losing work

- **Before painting, the session says what the set will cost** (images and
  speech requests, by story) and asks the owner to check their Gemini credit
  covers it, with a margin: about **£2.50** for a set.
- **Each story is saved as soon as it is finished.** Its `stories/<id>/`
  folder is committed and pushed to the set's branch the moment it is
  timed, so a session that ends early (or credit that runs out) loses
  nothing already paid for. A new session told **"Finish the Kathalu set"**
  carries on from the branch.
- If Gemini answers 429 (per-minute quota), wait a minute and record the
  missing scenes with `--scene=N`, as now.

### How to ask

In a new session on the krishnabuilds.dev environment, say:

> Make the next Kathalu set.

The session takes the first set in `docs/kathalu/backlog.md` with no PR,
tells the owner the three stories, the thread that links them and the
estimated cost, and waits for a yes. Then it writes the three drafts and
shows them; on the owner's approval it paints, records and times each
story (saving each as it goes), builds the site, renders the one video
with chapters and bridges, shows the YouTube dry run (title, description
in Telugu and English with chapters, tags, cover) and uploads it private
only on the owner's yes. One PR and one version for the set; merge and
deploy as now. It fills in the set's PR and YouTube link in the backlog.

### Longer sets and moral tales (added 2026-12-21)

- **11 to 12 minutes a video** from Set D on, for mid-roll ads once the
  channel is monetised (YouTube allows them from 8 minutes) and for watch
  time. Each story is 3½ to 3¾ minutes, about 340 to 370 Telugu words over
  9 scenes; the backlog's "Length" section has the sums. About £2 to £2.30
  a set; check the Gemini credit covers about £3.
- **Village moral tales** (నీతి కథలు, Sets J and K): each story turns on
  one trait (greed, jealousy, pride, honesty, kindness, gratitude) and
  ends with the old story-book closing line, read by the narrator as the
  last line of the last scene: "ఈ కథలోని నీతి: …", one short sentence
  saying the lesson plainly (the owner's choice, 2026-12-21). It is part
  of the story's Telugu, so the owner reads it with the rest, and it shows
  in the captions and on the page. Only stories made as moral tales carry
  it; other stories are not given one.

### Phase C1: the set step (done)

- `pnpm story set <set-id>`: reads `apps/kathalu/sets/<set-id>.json` (the
  set's title and titleEn, the three story ids in order, and each bridge's
  Telugu line and picture), renders each story's video, records the bridges
  (Gemini speech, a few pence), and joins them: an opening title card, the
  stories with their bridges, chapters, one end screen at the very end
  (each story's own end screen left out), one `.srt` (the stories' own,
  shifted to their place) and the set's cover, into `$KATHALU_WORK/sets/<set-id>/`.
  The site's build ignores `sets/`.
- `pnpm story youtube <set-id> --set`: the existing dry run and
  confirm-code upload, for a set.
- The `kathalu-story` skill learns "Make the next Kathalu set" and "Finish
  the Kathalu set": three drafts planned together, shared sheets and
  places, the cost up front, each story pushed as it is finished.
  "Make the next Kathalu story" still makes a single story when the owner
  wants one.
- Proof: a set made locally from three existing Tenali stories (rayala-sabha,
  dongala-thota, pilli-paalu) to check the joining, bridges and chapters,
  shown to the owner, **never uploaded** (those stories stay as they are).
  The first real set is the next one in the backlog.

## Later, not in this plan

### Most loved: sorting by listens

Once there are enough stories and listens to rank (the owner's call), use
the counts from `/api/listens`: a "Most loved" shelf on the home page, and a
"Most listened" sort on the theme and series pages, as Story Maps' Browse
has "Most read". The counts are fetched in the page, so the shelf is filled
in the browser, with the newest stories as the fallback when the API can't
be reached.

Started 2026-12-19 at the owner's ask: `/all/` has a "Most popular" sort
(0.25.0; `listens` in `pick`, the counts from `kathaluListens.get()` in
`src/listens.js`). The home shelf and the theme and series sorts are still
to do.

### A contact, and sending a story idea (parked)

Parked by the owner on 2026-12-16. Until then the About page's "Get in
touch" says a way to send a story idea is coming soon. When it comes back:
put an email address or a https:// link in `contact` in
`apps/kathalu/scripts/site.mjs`, and the About page shows it in place of
the note. An email also adds `itunes:owner` to the podcast feed, which
Apple Podcasts and Spotify need before they list it. It is public (in the
repo, the page and the feed), so use an address made for Kathalu. A form
for story ideas would need somewhere to keep what people send, which is
personal data: decide that with the paywall plan, not before.

### A WhatsApp Channel (parked)

Parked by the owner on 2026-12-16: not worth running until the library has
a good number of stories. When it comes back: the owner makes the channel
(WhatsApp, Updates, New channel) and puts its link in `whatsapp` in
`apps/kathalu/scripts/site.mjs`. The build already adds a "Follow on
WhatsApp" link to the home page, the About page and every footer once it is
set, so it is a one-line change and a release. Each week's post is the new
story's link, which shows its own picture from the link preview.

### A paywall

Decide only after about two months of weekly stories and the visit counts
from Phase 6. When it comes, it gets its own plan, and these notes go into it.

**Pricing**

- 99p a month loses about a fifth to card fees. Price yearly (about £9.99)
  or per family instead, and sell on the web, not through the app stores,
  which take 15–30%.
- Keep some stories always free (the newest, or one per theme), so a shared
  link always plays and people can try before they pay.
- Check that the AI services' terms allow selling what they made, and keep
  the page's note that the voice and pictures are AI-made.

**Signing in: magic links, no passwords**

The owner's choice: no passwords. A listener types their email and gets a
link that signs them in. Passwords are hard for this audience (parents and
grandparents) and something to store and reset.

- **A code in the same email.** People often open the link on another
  device, or in Gmail's or WhatsApp's built-in browser, and end up signed in
  where they don't listen. A six-digit code in the same email lets them sign
  in on the device in their hand. Links and codes last 15 minutes and work
  once.
- **Stay signed in for a long time**: a year on each device, renewed as they
  use it. Nobody should be asked to sign in at bedtime.
- **Several devices per family**: one subscription, signed in on each phone
  and tablet in the house. Set a generous limit, not one device.
- **Stripe Checkout collects the email**, so the payment and the sign-in
  share one identity from the start. Stripe's customer portal handles
  cancelling, changing card and receipts, so none of that is built here.
- **Deliverability is most of the work.** Send from the app's own domain
  through a proper sending service, with SPF, DKIM and DMARC set up, and
  test with Gmail, Outlook and iCloud. A link in spam is a support email.
- **The shape**: Stripe Checkout, a small Cloudflare Worker, and a D1 table
  of email, subscription status and sessions. No auth framework.
- **Personal data, for the first time**: a short privacy notice, a way to
  delete the account (and its email) from the account page, no marketing
  email without a separate yes, and the parent, never the child, as the
  account holder.
- **Locked stories stay friendly**: a locked story shows its first picture,
  title and a short sample of the narration, then one clear button. Never
  stop a story partway through.

### Experience ideas for the phases and beyond

The phases above carry most of these; they are listed here so none are lost.

- **Bedtime first** (Phase 2): lock-screen controls, listen only with the
  screen dark, play the next one, a sleep timer, carry on where you stopped.
  Nothing loud or bright at the end of a story.
- **Telugu for children who can't read it** (Phase 3): English letters under
  the Telugu, and English as a choice.
- **Easy to find the next story** (Phase 1): New this week, themes, lengths
  on every card, suggestions at the end of a story.
- **Recurring characters**: let a few people come back across stories
  (Veerayya Tata, the three children of Erramattipalle), so listeners have
  favourites. Keep each story whole on its own. Phase 4's draft format
  should let a story name its characters and reuse their character sheets,
  so they look the same every time.
- **One narrator**: Kore narrates every story, with character voices on top
  from Phase 5, so the library sounds like one storyteller.
- **Read by a native speaker**: every story's Telugu is read by the owner or
  a native reader before it ships (Phase 4).
- **Downloads for journeys** (after the paywall): keep a few stories on the
  device to play offline, on a flight or at a grandparent's house in a
  village with poor signal.
- **A "story of the week" message**: the WhatsApp Channel or feed from
  Phase 6 announces each new story with its picture, so people come back.

## Session starter

To start a phase, open a new session and say:

> Do the next phase of Kathalu, following `docs/kathalu/plan.md`.

The session takes the first phase with no row in the Progress table, tells
the owner which one it is, builds it, then branches, opens a PR, waits for
CI, squash merges and watches the deploy finish. It ends by giving the owner
the URL to try.

From backlog #21 on, stories are made three at a time: say "Make the
next Kathalu set" (or "Finish the Kathalu set" to carry one on); see
"Story sets" above.

## Notes for the next phase

- **Next: long village stories, not Set D (2026-12-23).** One 15-minute
  village story a video, one video a week from 26 January 2027, made from
  the Christmas holidays: see "Next: long village stories" at the top of
  `docs/kathalu/backlog.md`, which comes before the note on Set D below.
- **Set D, later.** Sets A to C are made. The owner is
  looking at January's viewing data first; then "Make the next Kathalu
  set" takes Set D (#33–35) in `docs/kathalu/backlog.md`, written to the
  longer length (see "Longer sets and moral tales"). Check the Gemini
  credit covers about £3 first.
- **From Phase C1** (0.34.0): `pnpm story set <set-id>` reads
  `sets/<set-id>.json` (titles, `about`, three stories with optional
  `from`/`to` scene cuts, two bridges, the cover), records each bridge
  once (Gemini speech, `--check`/`--approve` for the owner's read), renders
  each story's own wide video with `--no-intro --no-end-screen --name=set`
  (a child run of `pnpm story video`, kept until its `story.json` is
  newer), and joins: a 4½ s opening card with the veena, the stories with
  their bridges, one end screen, each part faded in and out through
  black, in one ffmpeg concat. Chapters start at each story's bridge (the
  first at 0:00); the `.srt` is the stories' captions moved to their place
  plus the bridges' lines. `pnpm story youtube <set-id> --set` is the dry
  run and confirm-code upload, with `setMetadata()` in
  `tools/lib/youtube.mjs`. A set with `proof: true` can't be uploaded;
  `--quiet-bridges` lets a proof set be joined with no Gemini credit. The
  pure parts are in `tools/lib/set.mjs`, tested in `test/set.test.js`.
  The proof is `sets/proof-tenali.json` (Rayala Sabha, Dongala Thota,
  Pilli Paalu), made locally and never uploaded.
- **The story backlog.** The visuals phases are done. New stories are
  staged with V1 and V2 as a matter of course (crossfades, `cut: black`,
  camera moves on the words, moving areas and light, livelier rather than
  sparer, as the owner asked), and V3's beat and depth are kept for special
  stories: offered with their cost where a story has a clear punchline
  moment or a wide outdoor scene, added on the owner's yes (the
  `kathalu-story` skill says so). Proved on Dongala Thota (Tenali 2):
  scene 6 has a beat and scene 7 depth.
- **From Phase V3** (0.28.0): a scene's `beat` (`{ img, t, before? }`) is a
  second picture faded in over the scene on its line (`before`: shown until
  the line, then faded out), and `depth` (`{ back, front }`) swaps the
  picture for two layers, the front (a PNG with alpha) on a camera
  `DEPTH` (0.15) further than the back's (`deeper()` in `src/motion.js`).
  Both come from one Gemini repaint of the scene's picture (`pnpm story beat
  <id> <n>`, `pnpm story depth <id> <n>`, about 5p each; the raw repaint is
  kept in the work folder's `paint/` and reused unless `--again`).
  `tools/lib/layers.mjs` makes the files: a beat uses the repaint only inside
  its box, feathered; depth takes the people's mask from where the painting
  and the empty plate differ, closes and bridges its gaps, fills holes, and
  fills the back's hole from the plate. The repaints came back aligned with
  the original (best match at no shift), which is what makes both work. In
  the video, the layers are extra inputs (`videoPictures()`), zoompanned and
  overlaid per scene before its fades. On the page they are `img.k-layer`
  beside the scene's picture; reduced motion shows the beat as a cut and no
  depth. Spent: two image edits, about 10p.
- **From Phase V2** (0.27.0): `src/life.js` draws a scene's `areas` (flame,
  water, smoke, leaves, cloth: the painting's own pixels bent inside a
  soft-edged box, in rows, or in columns for cloth in a wide box) and its
  `light` (glow, dusk, dawn, flash, shadow) under the weather, on the page
  and in the video's overlay. It needs the picture and the camera, so the
  overlay renderer loads the paintings as data URLs and lays them as
  zoompan does ("fill"; the page uses "cover"); `test/pipeline.test.js`
  holds that registration to the video's camera. Drawing takes nearer twice
  the story's length with areas (324 s for 180 s). Draft lines `area:` and
  `light:` may repeat; `staging()` turns `flash`/`shadow` speakers or
  sentence numbers into times with `lineStart()`. `fx: none` is new, for a
  scene whose light is a `glow`. **For V3**: a second picture for a beat
  could be a scene field (`alt2`-style picture plus a time from
  `lineStart`) crossfaded in `motion.js`'s `look()` and in the video's graph
  (an extra input overlaid with a `fade` at that time); depth needs the
  cutout as a picture with alpha, laid over the scene with its own, smaller
  camera move, again in both places. Chintachettu Deyyam is V2's proof (its
  draft was made from story.json in V2; never re-record from it: it is an
  ElevenLabs story). The visuals phases run alongside the
  story backlog and don't hold it up; "Do the next phase of Kathalu" takes
  the first V phase with no row in Progress.
- **From Phase V1** (0.26.0): the camera, fades and lightning are pure
  functions in `src/motion.js`, and the weather is `kathaluFx(rand)` in
  `src/fx.js`; both are inlined before the player and run by the video tool
  too (`MOTION` in `tools/lib/video.mjs` runs `motion.js` in `node:vm`;
  `tools/lib/overlay.mjs` draws `fx.js` in headless Chromium and pipes PNGs
  to ffmpeg as a see-through FFV1 video, cached as `weather-<hash>.mkv`). It
  was fast enough (about 1.3 times the story's length), so the ffmpeg
  fallback wasn't needed. **V2's moving areas and light layers belong in
  the same two places**: draw them in `fx.js` (or a sibling inlined the same
  way) from data in the scene, so the overlay renderer picks them up with
  nothing else to do, and add their scene fields to `overlayKey` so the
  cache redraws. Draft keys go in `SCENE_KEYS` in `tools/lib/draft.mjs` and
  reach `story.json` through `staging()`, which `assemble` and `pnpm story
  stage <id>` both use; check them in `problems()` in `scripts/story.mjs`
  and pass them to the page in `data.scenes` in `scripts/build.mjs`. The
  overlay draws at 960x540 CSS pixels, so sizes in `fx.js` are page
  pixels. Chillu Kunda is V1's proof (scene 3 `move`, scene 5 `cut:
  black`); story 17's ghost at the ferry is the natural V2 proof once it
  exists, else Chintachettu Deyyam (spooky shelf).
- **Phases 1 to 6 are done.** Phase 1b (0.24.0) added `/all/` and
  `/search.json` (`scripts/search.mjs`, `src/all.js`, `test/search.test.js`):
  a new story is in both with nothing to do. Search folds spellings
  (`fold`: th/t, aa/a, ee/i, oo/u, doubled letters), and Telugu typed in
  the script matches the Telugu titles, series and theme names, not the
  story text. New stories go on: "Make the next Kathalu story" (the `kathalu-story`
  skill), one story per session, from **`docs/kathalu/backlog.md`**: the
  owner's plan to 30 stories, with the budget (about £1 a story at most).
- **From Phase 5**: character voices are speaker marks in a draft's `te`
  (`[veerayya] "…"`) and a `## Voices` section; `record` sends each scene
  as one Gemini multi-speaker request (the model takes 2 to 10 speakers in
  one, not two as this plan first said). Kore narrates. That request takes
  no direction, so the draft's `direction` lines are not used for a voiced
  story, and voices are chosen by who the character is. One voice a line was
  tried and dropped (see `docs/kathalu/making-a-story.md`). Chillu Kunda
  is re-recorded this way (Algenib, Leda, Orus).
- **The four ElevenLabs stories stay as they are** (the owner's call,
  2026-12-16): Bangaru Cheruvu, Chintachettu Deyyam, Isuka Goollu and
  Pichhuka Moola keep their Nalini narration. New stories use Kore, with
  character voices where they help.
- **Videos are back, for YouTube** (2026-12-17): each new story's wide
  video goes to the channel, Telugu Kathala Mandapam, private, once the
  owner says yes to its cover and text (step 6 of the `kathalu-story`
  skill). Shorts are dropped (the owner's call, 2026-12-21: the channel
  grows through search; the established Telugu story channels make none). Chillu Kunda's Phase 4 videos have the old
  narration, so make them again before uploading it.
- **YouTube uploads** (2026-12-17): `pnpm story youtube <id>` shows the
  metadata and a confirm code, and uploads private only with that code
  (see "Uploading to YouTube" in `docs/kathalu/making-a-story.md`). Private
  until Google's API audit passes; the privacy policy the audit reads is
  `/privacy/`. The audit will want a contact on it, which waits on
  `contact` in `scripts/site.mjs`. On YouTube the branding is the
  channel's, Telugu Kathala Mandapam; the cover is drawn from a painting
  (`--cover=<n>`) and must read well at phone size.
- **The owner's checks still open**: Phase 2 on a real phone (lock screen,
  headphones, "Then another" while locked, the sleep timer), Phase 3's
  English-letter spellings and the Telugu theme names, and Chillu Kunda's
  new voices.
- **From Phase 6**: listens are counted by Kathalu's Worker in KV (see
  `apps/kathalu/CLAUDE.md`, Finding listeners), shown from the first listen. The
  contact and the WhatsApp Channel are both parked (see "Later, not in this
  plan"); leave `contact` and `whatsapp` in `apps/kathalu/scripts/site.mjs`
  empty until then. The feed is `/feed.xml`; its episode guid is the story
  URL, and it picks up a re-recorded narration with nothing else to do.
- **The pipeline** is `pnpm story <step> <id>` in `apps/kathalu`
  (`tools/story.mjs`, with `tools/lib/`), written up in
  `docs/kathalu/making-a-story.md`. Work in progress lives in
  `$KATHALU_WORK` (default `~/kathalu-work`), outside the repo.
- The Sarvam transcriber hears పైన as అయినా and sometimes writes names in
  English letters; a word on `time`'s lists is one to listen for, and a
  wider cut of that spot usually settles it.
- Node's `fetch` ignores `HTTPS_PROXY` unless run with `--use-env-proxy`,
  which `pnpm story` does; a session behind a proxy needs nothing else.

## Progress

| Phase | Session | PR | Version | Try it |
| --- | --- | --- | --- | --- |
| Plan | 2026-12-13 | #272 | (none) | (no build) |
| Plan: paywall and experience notes | 2026-12-13 | #273 | (none) | (no build) |
| 1a: a home page that scales | 2026-12-16 | #274 | 0.6.0 | https://kathalu.krishnabuilds.dev |
| 2: bedtime listening | 2026-12-16 | #275 | 0.7.0 | https://kathalu.krishnabuilds.dev/chillu-kunda/ |
| 3: Telugu in English letters | 2026-12-16 | #276 | 0.8.0 | https://kathalu.krishnabuilds.dev/isuka-goollu/ |
| 4: a repeatable story pipeline | 2026-12-16 | #277 | 0.9.0 | (tools only) https://kathalu.krishnabuilds.dev/chillu-kunda/ |
| 6: finding listeners | 2026-12-16 | #278 | 0.10.0 | https://kathalu.krishnabuilds.dev/about/ |
| 5: multi-voice narration | 2026-12-16 | #279 | 0.11.0 | https://kathalu.krishnabuilds.dev/chillu-kunda/ |
| 1b: find any story | 2026-12-19 | #308 | 0.24.0 | https://kathalu.krishnabuilds.dev/all/ |
| Plan: visuals phases V1–V3 | 2026-12-19 | #310 | (none) | (no build) |
| V1: weather in the video, crossfades, camera on the words | 2026-12-19 | #311 | 0.26.0 | https://kathalu.krishnabuilds.dev/chillu-kunda/ |
| V2: small, local life, and the light | 2026-12-19 | #312 | 0.27.0 | https://kathalu.krishnabuilds.dev/chintachettu-deyyam/ |
| V3: a beat and depth (kept for special stories) | 2026-12-19 | #313 | 0.28.0 | https://kathalu.krishnabuilds.dev/dongala-thota/ |
| Livelier staging: most scenes move | 2026-12-19 | #314 | 0.28.1 | (staging rule for new stories) |
| Plan: story sets, one YouTube video per three stories | 2026-12-20 | #326 | (none) | (no build) |
| C1: the set step | 2026-12-20 | #327 | 0.34.0 | (tools only) |

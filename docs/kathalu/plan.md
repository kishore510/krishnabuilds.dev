# Kathalu: getting ready to grow

Kathalu (`apps/kathalu`, `kathalu.krishnabuilds.dev`) has five stories and a
pipeline that makes a new one for well under £1. The aim is a story a week, a
library that parents and grown-up listeners keep coming back to, and perhaps
one day a small subscription. Before any more stories are added, the app is
improved in the phases below, so the library has room to grow and each new
story takes an afternoon, not a day.

**No new stories until every phase here is done.** Re-recording or
repainting an existing story as part of a phase is fine.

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
3. **Stories stay original.** In the spirit of the old magazines, never
   their names, look or stories. Do not use any magazine's name (such as
   Chandamama) in the app or anything that promotes it.
4. **Private by default.** No accounts, no cookies, no ads. Anything the page
   remembers stays on the device (`localStorage`). Phase 5 adds cookie-free
   visit counts; that is recorded in `docs/decisions.md` when it lands.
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

### Phase 1: a home page that scales

Today the home page lists every story in folder order. At a story a week it
would be a long, unordered list within three months.

- New story fields, checked by `scripts/story.mjs`: `published` (date) and
  `themes` (one or more from a fixed list, for example cleverness, kindness,
  animals, ghosts and spooks, farming and seasons, festivals). Give the five
  stories theirs.
- The home page: the newest story large at the top ("New this week"), then
  a row per theme, newest first. Each card shows the picture, the Telugu and
  English titles, the length ("2 min") and a one-line summary.
- A page per theme (`/themes/<theme>/`), linked from its row, in the sitemap.
- At the end of a story, show two more to play: the next one in the same
  theme and the newest one.
- Must stay fast with 100 stories: small card images (a thumbnail of
  `s1.jpg` made at build time) and lazy loading.

### Phase 2: bedtime listening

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

### Phase 3: Telugu in English letters

Many children abroad understand Telugu but cannot read it.

- A build-time transliteration of the Telugu (`scripts/translit.mjs`, with
  tests) into easy-to-read English letters ("inta koddi neellato panta ela
  batukutundi"), not a scholarly scheme. Names follow the spelling used in
  the English text (Veerayya, not Vīrayya). A story can override a word.
- A caption choice, remembered on the device: Telugu, Telugu with English
  letters underneath, or English.
- The full story text below the player gets the same choice.

### Phase 4: a repeatable story pipeline

Today a new story is made by hand in a session. Turn it into scripts so a
weekly story is quick and the same every time. The scripts live in
`apps/kathalu/tools/`, are not part of the build, and read keys from the
environment (`GEMINI_API_KEY`; Sarvam through its own key).

- **Write**: a story draft file format (`draft.md`): title, themes, scenes,
  and per scene the Telugu, the English line, the picture brief and the
  effect.
- **Paint**: the character sheet, then each scene with the sheet and a style
  reference (`gemini-3.1-flash-image`), into a review folder outside the repo.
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

### Phase 5: multi-voice narration

- A narrator plus voices for the characters, using Gemini's multi-speaker
  TTS (two speakers a request) or one voice per line joined with ffmpeg,
  whichever sounds better in a test. The test is the first step: send the
  owner both before building anything.
- Mark speakers in the draft format; the pipeline records and times them.
- Remake Chillu Kunda this way as the proof (the narrator stays Kore).
- Ask the owner whether to re-record the four ElevenLabs stories in Gemini,
  so every story has the same narrator.

### Phase 6: finding listeners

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

## Later, not in this plan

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

## Notes for the next phase

- Stories are in `apps/kathalu/stories/<id>/`; the home page is built in
  `scripts/build.mjs`, which has no notion of order or themes yet.
- The five stories, oldest first: bangaru-cheruvu, chintachettu-deyyam,
  isuka-goollu, pichhuka-moola (2026-12-12 and 13), chillu-kunda
  (2026-12-13, the first narrated with Gemini TTS).

## Progress

| Phase | Session | PR | Version | Try it |
| --- | --- | --- | --- | --- |
| Plan | 2026-12-13 | #272 | (none) | (no build) |
| Plan: paywall and experience notes | 2026-12-13 | (this PR) | (none) | (no build) |

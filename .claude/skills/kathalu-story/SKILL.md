---
name: kathalu-story
description: Make a new Kathalu story (apps/kathalu), or remake an existing one, with the story pipeline in apps/kathalu/tools. Use when asked to make, write or add a Kathalu story ("Make the next Kathalu story" takes the next row of docs/kathalu/backlog.md), or to repaint, re-record or retime one.
---

# Make a Kathalu story

Read `docs/kathalu/making-a-story.md` (the steps and the draft format) and
`apps/kathalu/CLAUDE.md`. While `docs/kathalu/plan.md` still has phases to
do, it allows no new stories: say so and stop, unless the owner says
otherwise in this session. Remaking an existing story is fine.

**One story per session.** "Make the next Kathalu story" means the first row
of `docs/kathalu/backlog.md` with no PR: its shelf, idea, length and scene
count. Keep to its budget rules (about £1 a story at most) and keep the
session short: few turns, no long explorations. Start the next story in a
new session.

Work from `apps/kathalu`. If the lockfile is not installed yet, run
`pnpm install --frozen-lockfile` at the repo root first. The commands need
`GEMINI_API_KEY` in the environment, and Sarvam's key unless a proxy adds it;
if one is missing, ask the owner for it through the environment, never in
chat or the repo.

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
- **Speech tags before the quote**: keep each voiced quote in one piece and
  put any tag before it, or leave a plain అన్నాడు out; never "…," అన్నాడు,
  "…" (see "Speech tags" in `docs/kathalu/making-a-story.md`). When adapting
  the owner's script, propose these changes in the read-through.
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
- `pnpm story video <id>` and send the owner both MP4s to upload, and the
  `.srt` for YouTube captions. No captions go in the picture unless the
  owner asks (`--captions`).
  Follow the channel rules in `docs/kathalu/youtube.md` (made for kids off,
  unlisted, for families and adults).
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

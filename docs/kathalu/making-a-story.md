# Making a Kathalu story

A new story goes from a draft to the site in about an afternoon, with the
scripts in `apps/kathalu/tools/`. They are not part of the build: they call
Gemini and Sarvam, so they read keys from the environment (`GEMINI_API_KEY`,
and `SARVAM_API_KEY` unless a proxy adds it). No key ever goes in the repo.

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
| Paint | `pnpm story paint <id>` | Character sheets first, then every scene not yet painted (`gemini-3.1-flash-image`) | a few pence a picture |
| Record | `pnpm story record <id>` | The narration, Gemini TTS (`gemini-3.8-flash-tts`, voice Kore), WAV to a 96 kbps MP3 | pennies |
| Time | `pnpm story time <id>` | Pauses, a transcript of each piece (Sarvam `saarika`), the captions and scene times, and any word that didn't come back | pennies |
| Assemble | `pnpm story assemble <id>` | Writes `stories/<id>/`: `story.json`, the pictures at 1376x768, the narration and `draft.md`, then checks it and prints the English letters again | free |
| Video | `pnpm story video <id>` | `<id>.mp4` (1920x1080, the whole story) and `<id>-short.mp4` (1080x1920, under a minute) for YouTube | free, about 3 minutes |

`record` and `assemble` stop until the owner has read the Telugu. The read
is tied to the words: change any Telugu (the title, the moral or a scene)
and they stop again until it is read again. The English and the picture
briefs can change freely.

## The draft

`draft.md` is plain text, one `key: value` a line; a value carries on over
the lines below it until a blank line. `stories/chillu-kunda/draft.md` is a
whole worked example.

```
id: chillu-kunda
title: చిల్లు కుండ
titleEn: The Leaky Pot
number: 5
published: 2026-12-13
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

## Characters
- veerayya: Who they are and how they look, every time: age, build, face, hair, clothes, colours.
- erramatti-children          a kept character: no look needed (see below)

## Spellings
- సీతమ్మ: Seethamma           how a word reads in English letters, where the rules get it wrong

## Scene 1
fx: heat                        one of EFFECTS in scripts/story.mjs
cam: 1.04 0 0 1.22 -8 4         start scale x% y%, end scale x% y%
who: veerayya, erramatti-children
paint: What the picture shows, for the painter.
alt: The same, shorter, for someone who can't see it.
te: The Telugu of this scene, one paragraph.
en: The English line.
```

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
  Characters with no look, and gets the same sheet. Veerayya Tata and the
  three children of Erramattipalle are kept already.

## The narration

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
as the page: each picture with its camera, the captions in Telugu with the
English letters under them, and the narration. The weather effects are left
out. The Short is the opening, cut after the last sentence that ends by
54 seconds, with the picture in a turmeric frame on the vermilion page and
"Hear how it ends at kathalu.krishnabuilds.dev". Upload both by hand, then
put the link in the draft's `youtube` and assemble again.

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

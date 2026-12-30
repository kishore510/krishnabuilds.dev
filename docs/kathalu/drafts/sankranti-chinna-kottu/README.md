# Next: A Tiny Sankranti Stall (story 34)

సంక్రాంతికి చిన్న కొట్టు, `sankranti-chinna-kottu`. Written, and the owner
said yes to its Telugu on 2026-12-30. Nothing is painted or recorded yet.
**Goes live Tuesday 12 January 2027, 12:00 UK**, on YouTube and the site.

## Start here

```
mkdir -p ~/kathalu-work/sankranti-chinna-kottu
cp docs/kathalu/drafts/sankranti-chinna-kottu/{draft.md,approved.json} ~/kathalu-work/sankranti-chinna-kottu/
cd apps/kathalu && pnpm story check sankranti-chinna-kottu
```

Then follow `.claude/skills/kathalu-story/SKILL.md` from step 3 and "Shots" in
`docs/kathalu/making-a-story.md`. Don't change the Telugu: `approved.json` is
tied to these exact words, and any change needs the owner to read it again.

## What was agreed

- **Film style**, like Mother-in-Law's Pickle: many shots, strong visuals, at
  most about £4 of Gemini. The owner tops up the credit first. Show the cost
  and agree the limit before painting (`--budget=`); stop and ask if it would
  go over.
- **About 10 minutes** (24 scenes, about 1,000 Telugu words), kept tight on
  purpose rather than padded to 12 to 14.
- **A real village tale for grown-ups, not a children's comedy.** The owner
  turned down a "who ate the ariselu?" mystery as too silly, and the ideas
  before it as too complicated. Warm, simple, easy to follow with half an eye.
- **Keep it apart from the pickle story**, out a week earlier: no villain
  (Seshayya is only cautious), no threat to the house, no contest.
- **Scene 20 hides who gives the ghee** (hands, bangles and the edge of the
  saree only). It is Ammamma; Seenu finds out in scene 23. Don't show her face
  or name her in the pictures, cover, description or a Short before that.
- Scenes 1, 23 and 24 are today; the rest is before Seenu was born. Raju and
  Lakshmi are about ten years older in the present.
- **YouTube words**: spell it "Sankranthi" (with "th") in the title and search
  words, which is how people type it. Uploads are private; the owner sets the
  date. No burned-in captions on the full story.
- **A Short for it**: ask the owner once the story is assembled. `pnpm short`,
  in "Shorts" in `docs/kathalu/making-a-story.md`.

## Dates

- By 2 January: credit added, painting starts. By the 6th: pictures and voices
  done. Upload private with a few days to spare.
- When the story is assembled into `apps/kathalu/stories/`, delete this folder.

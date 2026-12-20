# Kathalu: the story backlog, to 30 stories

The owner's plan (2026-12-17): grow Kathalu from 9 stories to **30**. That's
a month of bedtimes without a repeat, enough for the "All stories" page
(plan Phase 1b), and at least three stories on every theme shelf. The
backlog is spread over the village tales and two series. After 30, one new
story a week.

**One story per session.** A new session on the krishnabuilds.dev
environment, told "Make the next Kathalu story", takes the first row below
with no PR, makes it with the `kathalu-story` skill, and fills in the row's
PR in the same PR. The owner may name another row instead.

## Budget

Gemini costs the owner about **20p a minute of story**. Gowri's Hotel: 8
images and 6 voice requests for 2¾ minutes came to £0.54. Pictures are most
of it, so a story's cost is set by how many images it needs.

- **About £1 a story at most:** 10–12 scenes and 2–3 new character sheets,
  14 images in all. Most rows below need fewer.
- **Reuse before painting.** Name kept characters (`apps/kathalu/characters/`)
  with no look, so no sheet is painted. Keep a character who will come back
  (`pnpm story keep`).
- **Reuse frame pictures.** A Panchatantra story opens and closes in the
  ashram. Copy `stories/kaaki-gudlagooba/img/s1.jpg` and `s15.jpg` to the
  work folder's `paint/s1.jpg` and `paint/s<last>.jpg` before `make`, and
  write those scenes' `paint` briefs to match. A scene that has a picture is
  not painted again. Tenali stories do the same with a court scene, once
  there is one.
- **Repaint only what is really wrong**: a face that doesn't match its
  sheet, text in the picture, or a missing person. Record once: change no
  Telugu after recording, or the changed scenes are paid for again.
- **Never the animated video** unless the owner asks, with a budget
  (`--budget`). It is about £8.60 a story.
- **Tell the owner what was paid for.** `pnpm story make` ends with the count
  of Gemini requests, by model, and the times.

## The backlog

Costs are estimates: about 5p an image and 2p a voice request (from the
calibration; the split is still a guess). Panchatantra and Tenali stories
are the classic tales, retold in our own words. Every village tale is an
original.

| # | Shelf | Story | Themes | Length · scenes | New sheets | Est. | Completes | PR |
|---|---|---|---|---|---|---|---|---|
| 10 | Tenali | **How Tenali came to the court**: a poor young poet talks his way past the guards to King Krishnadevaraya | clever | 4 min · 10 | 3: Tenali, the King, a rival courtier; keep all three | £0.90 | | #297 |
| 11 | Village | **Sankranti kites**: two rival families and a tangled kite string that ties them together | festivals, together | 3 min · 7 | 2 | £0.60 | | #299 |
| 12 | Panchatantra | **The lion and the clever hare** (Book 1): a hare leads a greedy lion to his "rival" in the well | clever, animals | 4 min · 10, 2 ashram scenes reused | 2 | £0.75 | | #301 |
| 13 | Tenali | **The thieves who watered the garden**: Tenali gets burglars to dig his dry garden | clever, fields | 3 min · 8 | 1: the thieves | £0.55 | | #303 |
| 14 | Village | **The lazy son-in-law**: a newly married man who won't work, and his wife's clever plan | clever, kind | 3 min · 7 | 2 | £0.60 | | #304 |
| 15 | Panchatantra | **The crane and the crab** (Book 1): the crane who "rescued" the fish | clever, animals | 3 min · 8, 2 reused | 2 | £0.60 | | #306 |
| 16 | Tenali | **The cat that wouldn't drink milk**: the King gives every house a cat and a cow | clever, animals | 3 min · 8 | 1: the cat | £0.55 | | #315 |
| 17 | Village | **The ghost at the ferry**: a lantern on the river at night, and a brave boatman's daughter | spooky, kind | 3 min · 8 | 2 | £0.65 | | #317 |
| 18 | Panchatantra | **The dove king and the hunter's net** (Book 2): the doves fly off together, net and all | together, animals | 4 min · 10, 2 reused | 2 | £0.75 | | #318 |
| 19 | Tenali | **The guard's share**: Tenali asks for his reward in lashes, and gives the greedy guard half | clever | 3 min · 8 | 1: the guard | £0.55 | | #322 |
| 20 | Village | **The greedy landlord's well**: a landlord who sells a well but not the water in it | clever, fields | 3 min · 8 | 2 | £0.65 | | #325 |
| 21 | Panchatantra | **Four friends** (Book 2): a crow, a mouse, a tortoise and a deer save each other | friends, animals | 4 min · 10, 2 reused | 3 | £0.80 | Panchatantra 4–6 | |
| 22 | Tenali | **The brinjals from the royal garden**: a forbidden taste, and Tenali's alibi | clever, fields | 3 min · 8 | 0 | £0.50 | | |
| 23 | Village | **Ugadi pachadi**: a grandmother teaches the six tastes of life through one festival dish | festivals, kind | 2½ min · 6 | 1 | £0.45 | | |
| 24 | Panchatantra | **The monkey and the crocodile** (Book 4): "I left my heart in the tree" | clever, friends, animals | 4 min · 10, 2 reused | 2 | £0.75 | | |
| 25 | Tenali | **The painter's half-portraits**: a painter who paints only one side of faces | clever | 3 min · 8 | 1: the painter | £0.55 | | |
| 26 | Village | **The village that built a bridge**: monsoon floods cut off the school, and everyone gives one thing | together, fields | 3 min · 8 | 1, or Veerayya Tata and the Erramattipalle children | £0.50 | Village children | |
| 27 | Panchatantra | **The lion-makers** (Book 5), told gently: three learned men bring a lion to life, and the sensible one climbs a tree | clever, animals | 4 min · 10, 2 reused | 2 | £0.75 | | |
| 28 | Tenali | **The boasting pandit**: a visiting scholar challenges the court, and Tenali answers with a bundle of nothing | clever | 3 min · 8 | 1: the pandit | £0.55 | Tenali 4–7 | |
| 29 | Village | **The barber's apprentice**: a boy starts his own shop under a tamarind tree | clever, kind | 3 min · 8 | 2 | £0.65 | Earning a living | |
| 30 | Panchatantra | **The donkey who sang** (Book 5): a donkey who must sing in the cucumber field at midnight | animals, clever | 3 min · 8, 2 reused | 1: the donkey; reuse the jackal | £0.50 | Panchatantra 7–9 | |

About £13–14 in all, or £15–17 with repaints. At 30: 14 village tales,
9 Panchatantra (from four of its five books) and 7 Tenali stories. The
festivals shelf goes from none to two.

"Completes" names the YouTube collection a story finishes (see below).

## Village tales: what to vary

The owner wants the variety of the old story magazines, not only village
children: couples, someone starting a business, a clever servant, a greedy
landlord, festivals, the odd ghost. Mix lengths: 2½-minute bedtime stories
as well as 4-minute ones.

## YouTube collections

YouTube only: the site keeps one page per story and does not change.
Alongside each story's own video, stories are joined into themed
collections of three or four (about 10 to 15 minutes, with chapters), as
`docs/kathalu/plan.md` describes under "Collections". Each story is in one
of these; after 30, a series may also get one long collection of all its
stories. Every one of the 30 has a place below.

A session told **"Make the next Kathalu collection"** takes the first row
here with no PR whose stories all exist, tells the owner the stories and
title, and makes it on their yes (once Phase C1 has built the step). The
owner may name another row, or other stories. When a story session ships
the story in a row's "Ready after", it says in one line at the end that
the collection can now be made, and builds nothing unasked.

| Collection | Stories, in order | Ready after | Length | PR | YouTube |
|---|---|---|---|---|---|
| **Tenali 1–3**: తెనాలి రామకృష్ణ కథలు, 1 | rayala-sabha, dongala-thota, pilli-paalu | now | ~10 min | | |
| **Panchatantra 1–3**: పంచతంత్రం కథలు, 1 | paamu-veepu, kaaki-gudlagooba, simham-kundelu | now | ~12 min | | |
| **Clever village folk** | chillu-kunda, kobbari-lekka, illarikam | now | ~9 min | | |
| **Panchatantra 4–6** | abaddhala-konga, egirina-vala, four friends (#21) | #21 | ~11 min | | |
| **Village children**: together and kind | isuka-goollu, pichhuka-moola, bangaru-cheruvu, the bridge (#26) | #26 | ~12 min | | |
| **Tenali 4–7** | kaapalavaadi-vaata, brinjals (#22), half-portraits (#25), boasting pandit (#28) | #28 | ~12 min | | |
| **Earning a living**: grown-up tales of trade and money | gowri-hotel, baavi-neellu, barber's apprentice (#29) | #29 | ~9 min | | |
| **Panchatantra 7–9** | monkey and crocodile (#24), lion-makers (#27), donkey who sang (#30) | #30 | ~11 min | | |
| **Spooky village tales** | chintachettu-deyyam, revu-deyyam, a third spooky tale (after 30) | a new story | ~9 min | | |
| **Festival tales** | gaalipatalu, Ugadi pachadi (#23), a third festival tale (after 30, e.g. Deepavali) | a new story | ~8 min | | |

Three are ready now, so the first few weeks can make one a week alongside
the stories; after that, about one every three or four stories, keeping
the channel mostly single stories. The last two each wait for one story
after 30: a spooky tale and a festival tale are the first rows to add
then. Costs: joining is free (the stories are re-rendered from the repo);
an optional spoken opening line is a few pence, on the owner's yes.

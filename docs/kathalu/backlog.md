# Kathalu: the story backlog, to 30 stories

The owner's plan (2026-12-17): grow Kathalu from 9 stories to **30**. That's
a month of bedtimes without a repeat, enough for the "All stories" page
(plan Phase 1b), and at least three stories on every theme shelf. The
backlog is spread over the village tales and two series. After 30, one new
story a week.

**One story per session** for #10 to #20. A new session on the
krishnabuilds.dev environment, told "Make the next Kathalu story", took the
first row with no PR, made it with the `kathalu-story` skill, and filled in
the row's PR in the same PR.

**From #21 on, one set of three linked stories per session** (see "Story
sets" below and in `docs/kathalu/plan.md`): told "Make the next Kathalu
set", a session makes the first set with no PR. Each story still gets its
own page on the site; YouTube gets one video for the set. The owner may
name another set, or ask for a single story instead.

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

## Made one at a time (#10 to #20)

Costs are estimates: about 5p an image and 2p a voice request (from the
calibration; the split is still a guess). Panchatantra and Tenali stories
are the classic tales, retold in our own words. Every village tale is an
original.

| # | Shelf | Story | Themes | Length · scenes | New sheets | Est. | PR |
|---|---|---|---|---|---|---|---|
| 10 | Tenali | **How Tenali came to the court**: a poor young poet talks his way past the guards to King Krishnadevaraya | clever | 4 min · 10 | 3: Tenali, the King, a rival courtier; keep all three | £0.90 | #297 |
| 11 | Village | **Sankranti kites**: two rival families and a tangled kite string that ties them together | festivals, together | 3 min · 7 | 2 | £0.60 | #299 |
| 12 | Panchatantra | **The lion and the clever hare** (Book 1): a hare leads a greedy lion to his "rival" in the well | clever, animals | 4 min · 10, 2 ashram scenes reused | 2 | £0.75 | #301 |
| 13 | Tenali | **The thieves who watered the garden**: Tenali gets burglars to dig his dry garden | clever, fields | 3 min · 8 | 1: the thieves | £0.55 | #303 |
| 14 | Village | **The lazy son-in-law**: a newly married man who won't work, and his wife's clever plan | clever, kind | 3 min · 7 | 2 | £0.60 | #304 |
| 15 | Panchatantra | **The crane and the crab** (Book 1): the crane who "rescued" the fish | clever, animals | 3 min · 8, 2 reused | 2 | £0.60 | #306 |
| 16 | Tenali | **The cat that wouldn't drink milk**: the King gives every house a cat and a cow | clever, animals | 3 min · 8 | 1: the cat | £0.55 | #315 |
| 17 | Village | **The ghost at the ferry**: a lantern on the river at night, and a brave boatman's daughter | spooky, kind | 3 min · 8 | 2 | £0.65 | #317 |
| 18 | Panchatantra | **The dove king and the hunter's net** (Book 2): the doves fly off together, net and all | together, animals | 4 min · 10, 2 reused | 2 | £0.75 | #318 |
| 19 | Tenali | **The guard's share**: Tenali asks for his reward in lashes, and gives the greedy guard half | clever | 3 min · 8 | 1: the guard | £0.55 | #322 |
| 20 | Village | **The greedy landlord's well**: a landlord who sells a well but not the water in it | clever, fields | 3 min · 8 | 2 | £0.65 | #325 |

## Story sets (#21 to #30)

Each set is three stories in one world and one stretch of time, sharing
characters and places, with one thread that pays off in the third. The
site gets three pages; YouTube gets one video of about 10 to 12 minutes,
with short narrated bridges between the stories and chapters. Shared
sheets and places are painted once, so a set costs less than three
stories made alone. Make sure the Gemini credit covers the set's estimate
with a margin (about £2.50) before starting.

### Set A: Panchatantra, "One day at the ashram" (#21–23)

From morning to evening, Vishnusharma tells the princes three tales. The
thread: the princes argue about what matters most, good friends, quick
wits or great learning; each tale answers one, and by evening they see that
none is enough without plain sense.
The ashram frame opens the video once and closes it once (the pictures
already in the repo, reused); each story's site page keeps its own short
ashram open and close, so it still stands alone.

| # | Story | Themes | Length · new scenes | New sheets | Est. |
|---|---|---|---|---|---|
| 21 | **Four friends** (Book 2): a crow, a mouse, a tortoise and a deer save each other. Hiranyaka the mouse returns from The Net That Flew. Made: నలుగురు స్నేహితులు, `naluguru-snehitulu` | friends, animals | 4 min · 7 | 3: crow, tortoise, deer; Hiranyaka kept | £0.65 |
| 22 | **The monkey and the crocodile** (Book 4): "I left my heart in the tree". Made: కోతి, మొసలి, `kothi-mosali` | clever, friends, animals | 4 min · 7 | 2: monkey, crocodile | £0.55 |
| 23 | **The lion-makers** (Book 5), told gently: three learned men bring a lion to life, and the sensible one climbs a tree. Made: సింహాన్ని బతికించిన పండితులు, `simham-pandithulu` | clever, animals | 4 min · 7 | 2: the four men (one sheet), the lion | £0.55 |

Set A: about **£1.80**, plus bridges (a few pence). Video: "పంచతంత్రం:
ఆశ్రమంలో ఒక రోజు | Panchatantra: One Day at the Ashram", ~12 min.

### Set B: Tenali, "One Dasara at Vijayanagara" (#24–26)

The nine days of Dasara at Krishnadevaraya's court. The thread: Tathacharya
(kept), stung by Tenali, is behind each day's trouble (he tells the King of
the stolen brinjals, he brings the painter, he invites the pandit) and is
caught out in the third, on Vijayadashami. Tenali, the King and Kamala are
kept; the court picture is painted once and reused.

| # | Story | Themes | Length · new scenes | New sheets | Est. |
|---|---|---|---|---|---|
| 24 | **The brinjals from the royal garden** (Raajatota Vankaayalu): a forbidden taste, and Tenali's alibi | clever, fields, festivals | 3 min · 7 | 0 | £0.45 |
| 25 | **The painter's half-portraits** (Sagam Bommalu): a painter who paints only one side of faces | clever, festivals | 3 min · 6 | 1: the painter | £0.45 |
| 26 | **The boasting pandit** (Tilakashta Mahisha Bandhanam): a visiting scholar challenges the court, and Tenali answers with a bundle of nothing | clever, festivals | 3 min · 6 | 1: the pandit | £0.45 |

Set B: about **£1.40**. Video: "తెనాలి రామకృష్ణ: ఒక దసరా | Tenali
Ramakrishna: One Dasara at Vijayanagara", ~10 min.

### Set C: Village, "A year in Erramattipalle" (#27–29)

Spring to harvest in Erramattipalle, the village of The Greedy Landlord's
Well. The thread: one family, an Ammamma and her grandson Seenu, through
the year; at Ugadi she tells him life has six tastes, and he meets each of
them before the year is out. Veerayya Tata and the Erramattipalle children
are kept; the village square and the stream are painted once.

| # | Story | Themes | Length · new scenes | New sheets | Est. |
|---|---|---|---|---|---|
| 27 | **Ugadi pachadi**: Ammamma teaches Seenu the six tastes of life through one festival dish. Made: ఉగాది పచ్చడి, `ugadi-pachadi` | festivals, kind | 3 min · 6 | 2: Ammamma, Seenu; keep both | £0.55 |
| 28 | **The village that built a bridge**: monsoon floods cut off the school, and everyone gives one thing. Made: వాగు మీద వంతెన, `vagu-vanthena` | together, fields | 3 min · 7 | 0 | £0.45 |
| 29 | **The barber's apprentice**: Seenu's cousin Ramu starts his own shop under a tamarind tree. Made: చింతచెట్టు కింద దుకాణం, `chintha-kinda-kottu` | clever, kind | 3 min · 6 | 1: Ramu | £0.45 |

Set C: about **£1.45**. Video: "ఎర్రమట్టిపల్లెలో ఒక ఏడాది | A Year in
Erramattipalle", ~9 min.

### After the sets

| # | Story | Themes | Notes |
|---|---|---|---|
| 30 | **The donkey who sang** (Book 5): a donkey who must sing in the cucumber field at midnight | animals, clever | Opens the next Panchatantra set, with two stories added then; the jackal is reused |

| Set | Stories | Est. | PR | YouTube |
|---|---|---|---|---|
| A: One day at the ashram (on YouTube: Friends, Wits or Learning?) | 21, 22, 23 | £1.80 (made for about £2.30) | #328 | https://youtu.be/uyXiX0y6dNU (private) |
| B: One Dasara at Vijayanagara (on YouTube: Tathacharya's Tricks) | 24, 25, 26 | £1.40 (made for about £1.70) | #332 | https://youtu.be/t7xPCDcZEDM (private) |
| C: A year in Erramattipalle (on YouTube: Ammamma's Six Tastes of Life) | 27, 28, 29 | £1.45 (made for about £1.98, incl. 57p of beats and depth) | PRNUM | https://youtu.be/dNkAxnKO9kU (private) |

About £4.65 for the nine stories, or £5.50 to £6 with repaints. At 30:
14 village tales, 9 Panchatantra (from four of its five books) and 7
Tenali stories. The festivals shelf goes from none to five.

## Collections (no new stories)

Long videos of stories already made, for search and for families watching
on a TV (`collection: true` in `apps/kathalu/sets/`; see "Story sets" in
`docs/kathalu/making-a-story.md`). Spoken bridges only, about 2p each.

| Collection | Stories | Cost | YouTube |
|---|---|---|---|
| పంచతంత్ర నీతి కథలు · Panchatantra Moral Stories (20 min) | Panchatantra 1–5 (not Set A's three) | about 8p, 4 bridges | https://youtu.be/TBBvIBiWrWw (private) |

## Village tales: what to vary

The owner wants the variety of the old story magazines, not only village
children: couples, someone starting a business, a clever servant, a greedy
landlord, festivals, the odd ghost. Mix lengths: 2½-minute bedtime stories
as well as 4-minute ones.

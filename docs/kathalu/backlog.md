# Kathalu: the story backlog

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

## Next: long village stories (2026-12-23)

**This comes before Sets D to K.** The owner looked at five Telugu story
channels started in the last 13 to 16 months. The ones whose figures they
sent average about 100,000 to 200,000 views a video with 9,000 to 26,000
subscribers. Every video seen runs **14 to 46 minutes**, and they tell
everyday village and family tales for grown-ups (a clever wife, a small
business, three friends), with no Panchatantra or Tenali in what was seen.
Ours run 8 to 12 minutes. We only see channels that worked, so this is a
bet to test, not a rule.

- **One long story a video, about 15 minutes**, in place of three short
  ones: about 1,400 Telugu words over 24 to 28 scenes, with people and
  places reused. **About £4**, cut like a film ("Shots" in
  `docs/kathalu/making-a-story.md`), inside a limit agreed before painting.
- **Village and family tales first.** Panchatantra and Tenali carry on more
  slowly, for search: about one video in four.
- **A strong opening and a turn every two or three minutes**: a debt, a
  dare, a secret or a quarrel, then a clever way out. Longer means more
  story, never more description.
- **At most one collection for every five new videos**, and no story put
  out on its own just before a collection that has it.
- **Mostly village tales** (the owner's call, 2026-12-24): no more than one
  Tenali video a month, and never two Tenali or two Panchatantra in a row.
- Still our own plots and people: take the length and the kind of subject
  from those channels, never a story, title or picture.

**For today's viewers, not purists (the owner's call, 2026-12-24).** In the
first ashram video, half the (few) viewers had gone by about 25 seconds, with
the princes still debating, and most of the rest by about 50, as the mouse
Hiranyaka and the crow Laghupatanaka were named; a friend's child found the
names hard too. So, in every new story, Panchatantra above all:

- **Start inside the trouble**: the deer already in the net. No debate or
  introductions first.
- **Names a five-year-old can shout**, or just "the mouse", "the crow". No
  Sanskrit animal names (Hiranyaka, Laghupatanaka, Mantharaka).
- **The lesson comes last** (the owner's call): never at the start, in the
  middle, or in the title or cover. The story finishes first, then one short
  line. Those who stayed will listen; those who came for a story get one. In
  a set, each tale ends on its own ending, and the shared lesson waits for
  the end of the video.
- **Ammamma tells it to Seenu**, in one short line, in place of Vishnusharma,
  the princes and the ashram. Videos already made stay as they are.

**When (the owner's call, 2026-12-23): one video a week, Tuesdays at 12:00,
no gaps, and two finished videos in hand.** One long story is one plot from
start to finish, not several short tales. Videos are scheduled to 26
January 2027. L1 is made over the Christmas holidays, unhurried (the story
and its Telugu first, then the pictures and voices), and the rest in evening
sessions from January. **Open with the trouble**: How Tenali Came to the
Court lost most of its (few) viewers about 25 to 30 seconds in, where the
introductions end and nothing has gone wrong yet. Look at the figures around 12 January and again at the end of February, and change
this list if another length or shelf does better.

**The site and YouTube on the same day (the owner's call, 2026-12-27).**
Set `published:` in the draft to the video's date below, and merge the story
as soon as it is ready: the site leaves it out until 12:00 UK time that day,
and `deploy-kathalu.yml` rebuilds just after noon every day. If a video's
date moves in YouTube Studio, change `published:` to match. Add `youtube:`
once the video is uploaded and scheduled, so its link is there from the start.

| Goes live | Video |
|---|---|
| 29 December | The Well Is Yours, the Water Is Mine! (collection), scheduled |
| 1 January (Friday extra) | The thieves who watered the garden (Tenali, one short story), scheduled |
| 5 January | L1, Mother-in-Law's Pickle (https://youtu.be/jfPjthBDvBU), scheduled; moved up from 26 January |
| 12 January | L6, A Tiny Sankranti Stall (`sankranti-chinna-kottu`): made (0.46.0, PR #385), scheduled |
| 19 January | **The Ten-Day Bet** (`padi-rojula-pandem`, Tenali, 50 scenes, about 12 minutes): The Guard's Share and Set B, Tathacharya's Tricks, told again as one story with a bet running through it (the owner's call, 2027-01-01, so every video is a Tuesday one). Story 37, made (0.49.0), uploaded private: https://youtu.be/J_ZaSewbVpg. The two old videos stay private |
| 26 January | W1, Before the Fridge (`fridge-leni-kaalam`, story 35): made (0.47.0), put right (0.48.1): https://youtu.be/Yt1v20T3Yuw replaces the first upload |
| 2 February | Brains or Brawn? (`balama-teliva`): the five old Panchatantra tales told again by Ammamma; story 36, made (0.48.0), uploaded private: https://youtu.be/c-OInRCk404 |
| 9 February | **A village story, still to be chosen** (the owner's call, 2 January 2027): it comes before the Panchatantra finale, and the next money goes on it. The finale (Set D) moves later, so two Panchatantra videos don't run back to back |
| 16 February | Long: T1, The 17 horses (Tenali), moved up from 9 March |
| 23 February | A village set, to be chosen |
| 23 March | Set C, Ammamma's Six Tastes of Life, scheduled; moved back from 13 January, as it is an Ugadi story (Ugadi is 7 April) |
| From March | Decided after the look at the figures at the end of February. Waiting: L2 The three brothers of Pedapalli, L3 The miser and his servant, L4 A wedding in Erramattipalle, L5 Pullamma's market stall, T2 The two mothers (April) |

**February alternates (the owner's call, 2026-12-27):** a long story one
Tuesday, a set of three short ones (11 to 12 minutes) the next, at most £4 a
week, until the figures show whether long stories hold people. A long
story is 12 to 15 minutes, about 1,300 to 1,600 Telugu words over 24 to 28
scenes; L1 cost £3.10, then about £4 more to repaint it as a film. A single 4-minute story is an extra, never a week's
only video. Look at L1's first week (around 12 January) before paying for the
next long story's pictures and voices. Go to a long story every week if
people watch around half of each one and they clearly beat the other videos.

| # | Story | From | Est. | PR |
|---|---|---|---|---|
| L1 | **Mother-in-Law's Pickle** (అత్తమ్మ ఆవకాయ, `attamma-aavakaaya`), planned as The clever daughter-in-law: a family in debt sells pickle, and the moneylender is its best customer | new | £3 | #365 |
| L2 | **The three brothers of Pedapalli**: greed, jealousy and kindness, and one shared well in a drought | Set J as one story | £4 | |
| L3 | **The miser and his servant**: a master who counts every grain hires a servant who does exactly as he is told | spare idea | £4 | |
| L4 | **A wedding in Erramattipalle**: swapped horoscopes, a runaway cook and Seenu's small gift | Set I as one story | £4 | |
| L5 | **Pullamma's market stall**: a lost purse, a proud cart and a stray dog | Set K as one story | £4 | |
| L6 | **Kanakam's boat**: a season on the ferry until she crosses alone (best in November) | Set F as one story | £4 | |

Sets D (the Panchatantra finale) and H stay as they are below, for the one video
in four. Sets F, I, J and K are kept below for their plots.

**No atha-against-kodalu stories (the owner's call, 2026-12-27):** the
fault-finding mother-in-law may not ring true today. Families stand on the
same side, plots stay simple (an idea that grows, hard work, obstacles
overcome), and the trouble comes from outside.

L1 was made as **అత్తమ్మ ఆవకాయ · Mother-in-Law's Pickle**
(`attamma-aavakaaya`, 25 scenes, 1,292 words, 12 minutes): Subbamma can cook,
Malli can count, and they build the business together; the moneylender is
the pickle's best customer and doesn't know who makes it. The narration runs
at about 105 words a minute, so 15 minutes needs about 1,600 words. The plot
below is the old one.

### L1, first draft of the plot (replaced, see above)

1. The moneylender Rangayya at the door: pay by Sankranti or lose the house.
   Malli, a bride of one day, hears it; nobody had told her.
2. Her mother-in-law Subbamma finds fault with everything, but makes the best
   mango pickle Malli has tasted. Sell it? "Our family does not sell food!"
3. Malli and her husband secretly sell a jar in the next village, as
   "Ammamma's Pickle".
4. Orders pour in, and Malli's excuses for more pickle get sillier.
5. Subbamma, jealous of this famous pickle, marches to the market to beat it,
   tastes it, and knows it for her own.
6. She feels cheated and stops cooking, days before Sankranti. Rangayya
   offers a pittance for the recipe.
7. Malli says sorry and shows the account book: every rupee is under
   Subbamma's name.
8. They cook through the night and pay Rangayya before the village. He asks
   to buy a jar: "For you, double price!"

The viewer is in on the secret from step 3, which is what keeps them.

### W1, "Ammamma, why?" (అమ్మమ్మా, ఎందుకు?): one episode as a test (the owner's call, 2026-12-23)

Seenu asks a question about everyday life or the old days, and Ammamma
answers it. The spirit is the old children's comics that taught through
characters you wanted to meet again; the name, people and stories are ours.
It came from a Telugu channel eleven days old whose third video, on what
Telugu people ate 500 years ago, showed 481,000 views in a day.

- **First: how did people keep food fresh without a fridge?** It follows
  L1's pickles. About 15 minutes, about £3 like the other long ones.
- **The frame (the owner's idea):** the power goes while dinner is cooking.
  Seenu worries about the food in the fridge and asks how people managed
  before there were any; Ammamma tells the story by lamplight; at the end
  the power comes back. Suggested on top, not yet approved: the story is
  from Ammamma's own childhood, nobody notices the lights are back because
  they are all listening, and Seenu switches them off for one more story.
- **Shape:** Seenu's question; a story, not a lesson, in which someone's
  problem is solved by the answer; one surprise worth telling at dinner;
  then Seenu's next question, to lead on to another episode.
- **The cover asks the question**, and its picture makes the point alone.
- **Every fact is checked against sources**, noted with the story, and the
  owner reads them with the Telugu.
- **For the whole family, not only children:** a video YouTube takes as made
  for kids loses its comments, end screen and personalised ads.
- **Carry on only if people bite.** After two weeks, set it beside the other
  new videos at the same age. More views, and watched at least as long: make
  two more. About the same: one more, with a stronger question. Clearly
  fewer: stop.
- **Later questions, if it works:** why turmeric goes in everything; where
  the sparrows go at night; why there is a bommala koluvu at Sankranti; why
  a clay pot keeps water cool; a wedding before phones and cars; what
  children played before television.

**Approved by the owner (2027-01-01) and being made, limit £5 (raised from £4 by the owner for quality):**
`apps/kathalu/stories/fridge-leni-kaalam/` (27 scenes, about 1,100 words, about
12 minutes). Its corrected cut is on YouTube as private (2 January
2027, Seenu-at-the-fridge cover); the site puts
it live the same day. First aimed at 19 January, then moved by
the owner to 26 January; Tathacharya's Tricks stays on 19 January. The
Panchatantra collection is private again, with no date. It stays private:
`balama-teliva` replaces it (owner, 1 January).

For its shots (the owner, 2027-01-01): a cold open of 15 s at most from
Appanna's quarrel (scene 4) and "Dig" (17), never showing the paddy; slow
moves on 18, 19, 22 and 24 (depth layers do not work inside shots); close-ups of Baburao at Nayanamma's
feet (25) and the four grains in the saree knot (26). Scene 16 opens close on
Appanna with his head in his hands, then the empty pots, so it doesn't repeat
4. Scene 23 opens close on the bridegroom for his own line, and shows the
crossing only when Appanna brings the news. Scene 26 holds on the lit bulb
and fridge at "గుర్ర్ర్" before Seenu's line, then cuts to 27. It is the first of a
"before we had..." series (next: no fans): a playlist once there are two.

Facts checked, from what a search quoted of each page (the sites themselves
can't be opened from the cloud session):

- **The pit, as the corrected video has it** (2 January 2027): flat to the
  ground and out of sight until dug, rectangular, as deep as a man, walls of
  clay and straw, straw on top, a clay-and-dung lid. Pits are usually in front
  of the house; hers is under the eaves because she hid it. They wait for the
  air inside to clear before leaning in.
- **The pit (paathara, khoni)**: Uddanam; rectangular, plastered with straw
  and clay, straw against the soil's damp, sealed airtight with clay and cow
  dung (gktoday.in, vajiramandravi.com). Paddy kept "nearly six months" in one,
  a year's needs in another. One source says the method fails in damp coastal
  places, and none speaks of cyclones: that is why ours is on high ground,
  under the eaves. Don't claim in the description that it is stormproof.
- **Ash on pulses**: in an Assam study of pulses in earthen pots, wood ash did
  best, pigeon pea included (Indian Journal of Traditional Knowledge, 25700);
  NCIPM's pigeon pea guide has farmers mixing in dung-cake ash. That the weevil
  "can't move about" in it is the grandmother's own way of putting it.
- **Utti**: village homes hung milk and curd from the roof, away from cats
  (Telugu Wikipedia). Ants: no source.
- **Fridge**: Godrej began making them in 1958, so a rich town man could own
  one in the late 1960s.
- **Storms**: Cyclone Titli struck Uddanam on 11 October 2018; cyclones in
  other years spoiled paddy near harvest. Ragi rotis: the owner's word.

**Ideas for the fridge story (2026-12-31, suggested, not yet approved).**
Working plot, using the pointers from "What people are watching" below:

1. **Now.** The power goes. Seenu, at the fridge: "Everything will spoil!"
   Ammamma laughs: "Shall I tell you about the time we fed forty people for
   three days, with no fridge and no shop?"
2. **Then.** Ammamma is eight. The stream floods, and a wedding party is
   stranded at the poorest-looking house in the village. Her father panics:
   "There is nothing in this house!" Her grandmother only smiles.
3. **The secret, early.** The village has always whispered that the
   grandmother has gold buried in the yard. She won't say what is there.
4. **Food from odd places,** one to a turn: the pot hanging from the roof,
   out of the cat's reach; the pot of ash with something in it; the pickle
   and sun-dried vadiyalu; milk turned to curd.
5. **The boaster.** A rich guest brags about the ice box he has ordered from
   the city. His own basket of sweets is the first thing to spoil.
6. **The food runs out** on the last night, with the stream still high. The
   grandmother hands her son a spade: "Dig."
7. **The twist.** No gold: a sealed pit of grain. She went hungry once as a
   girl, and has put some away every harvest since.
8. **Now.** The lights have been back for a while and nobody noticed. Seenu
   switches them off: "One more." He asks the next question.

- **Cover:** the spade and the sealed pit, everyone leaning in, with the
  question. It must not show what is inside.
- **The answer is never a list:** each way of keeping food gets the family
  out of one spot of trouble.
- **Checked so far (web search summaries only; read the sources before
  writing):** underground grain pits (paathara) are a real practice in
  Uddanam, Srikakulam: about 1 to 1.5 m deep, clay and straw walls, sealed
  with thatch, mud and cow dung, and said to keep grain up to six months
  (gktoday.in, clarityupsc.com). Grain and pulses kept in pots with ash or
  husk is reported for India generally.
- **Still to check:** the hanging pot (utti) and overnight soaked rice
  (chaddannam) in a Telugu source; whether a pit stays dry through a flood
  (put it on high ground, or have the stream cut the road without flooding
  the yard); what an ice box was called, and the year this makes Ammamma
  eight.
- **Leave out the wet clay-pot cooler here:** it cools by drying, so it
  suits hot, dry weather, not days of rain. It fits the later question about
  the clay pot.

### What people are watching: notes to add to

The owner sends examples of what does well; add each one here. Take the
shape, never the plot, title or picture. Views alone don't show how long
people stayed.

**1. "The poor man's luck" (పేదవాడి అదృష్టం), Newbestprimestories, seen
2026-12-31:** 15:32, 77,000 views and 1,300 likes, dated 26 December. A
grumbling farmer calls his wife unlucky; her one kind act brings a job, then
land, then a box of gold, which turns out to be the landlord's test.

- **To use:** trouble inside 30 seconds; one act that causes everything
  after it; a turn every two or three minutes; mostly people talking; a
  family on the same side; a late twist that changes what came before.
- **To do better:** its best hook, the box, comes at 10:02, so show ours
  early. Its moral takes over a minute; ours is one line. Its wife is only
  good; ours should be clever and funny too.
- **Its description names a different story,** so the text is unlikely to be
  what brought the views.
- **For L3 (suggested):** the miser has a locked box the whole village
  gossips about: on the cover, seen in the first 30 seconds, opened near the
  end.

**2. What works for new Telugu channels (YouTube search data, 2026-12-31).**
15 searches by type of story, then up to 50 recent uploads from each of the 70
channels they turned up that began since July 2026 and had three or more
Telugu videos over 3 minutes (911 videos, all from before 24 December).
Channels nobody finds are missing from this, and some may be paid promotion
or run by bigger networks, so read it as a direction, not a promise.

| Type (from the title) | Videos | Channels | Median views | Over 10,000 |
|---|---|---|---|---|
| Life in the old days | 20 | 4, mostly one | 398,000 | 85% |
| Rain or cold season | 81 | 20 | 60,000 | 81% |
| Clever wife or woman | 27 | 12 | 53,000 | 85% |
| Tenali | 31 | 9 | 46,000 | 84% |
| A small business | 40 | 16 | 43,000 | 80% |
| Food | 79 | 33 | 38,000 | 71% |
| Ghost | 49 | 7 | 29,000 | 59% |
| Kings | 25 | 14 | 8,000 | 48% |
| Panchatantra and animals | 26 | 6 | 56 | 15% |

- **Length:** 3 to 8 minutes, median 308 views; 8 to 12, 2,820; 12 to 20,
  27,600; 20 to 40, 51,300. Partly the kind of channel, but it fits the plan
  for long stories.
- **New is not hopeless:** 31 of the 70 had over 10,000 views on their first
  long video; 27 had under 500.
- **The biggest Tenali video seen (3.1 million)** has Tenali settling
  brothers' quarrel over property, the same ground as T1.
- **Suggested, not yet approved:** make W1 (old days) and T1 (Tenali) next,
  ahead of any new Panchatantra; put rain or winter into village stories.

**3. Covers (24 of the most watched long videos from those channels, looked at
2026-12-31).** Village stories mostly show a whole, bright scene with two to
four people doing something, often with heaps of food, and one large title
that says what the story is about ("the clever wife's fish business"). Big
close-up faces are mainly on Tenali covers, often with a puzzle as the title.
Old-days covers are one painted scene with two large lines at the top left.
For ours: keep our paintings, make the words about twice as big, put them
where they cover no face, and leave the bottom right corner empty for
YouTube's time stamp.

### T1 and T2, long Tenali puzzles (the owner's call, 2026-12-24)

A three-month-old Telugu channel's Tenali story of 15:38, with a puzzle on
its cover (three fish shared among five people, uncut), showed 1.5 million
views in a month: three quarters of that channel's views, from one of its 56
videos. So, one long story with a question on the cover that viewers try to
answer themselves. Both are old tales told of many wise men; don't use the
fish one. The story sets the length: 12 to 13 minutes, not padded to 15.
About £3 each.

**T1, the 17 horses.** Cover: 17 గుర్రాలు, 3 కొడుకులు. ఎలా పంచాలి?

1. Three brothers about to come to blows, 17 horses between them.
2. Their father's will: half to the eldest, a third to the second, a ninth
   to the youngest. He was clever, so why shares that don't work?
3. They try to solve it, and it gets sillier: sell one, hide one, race.
4. A greedy trader offers to buy the lot cheaply; they nearly agree.
5. Tenali lends his own horse, making 18: 9, 6 and 2 are 17, and he rides
   his own home.
6. The twist (ours): their father meant it to be impossible, so they would
   have to sit down together and ask for help.

**T2, the two mothers.** Cover: అసలు తల్లి ఎవరు? Two women claim one little
girl. Use the gentler old Indian telling (the Jataka's), not a sword: each is
to pull her over a line, she cries out, and her real mother lets go. Check
the source first.

The crows of the city (Set H, #43) has less in it, so it stays in a set.

**Before L1:** there is already a Rangayya among the kept characters, so give
the moneylender another name. A single story's video has no `hook` or trailer (only sets
have them), so check that and a 25-scene draft in the tools first.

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

| Set | Stories | Est. | PR | YouTube |
|---|---|---|---|---|
| A: One day at the ashram (on YouTube: Friends, Wits or Learning?) | 21, 22, 23 | £1.80 (made for about £2.30) | #328 | https://youtu.be/uyXiX0y6dNU (private) |
| B: One Dasara at Vijayanagara (on YouTube: Tathacharya's Tricks) | 24, 25, 26 | £1.40 (made for about £1.70) | #332 | https://youtu.be/t7xPCDcZEDM (private) |
| C: A year in Erramattipalle (on YouTube: Ammamma's Six Tastes of Life) | 27, 28, 29 | £1.45 (made for about £1.98, incl. 57p of beats and depth) | #333 | https://youtu.be/gBwZJModY2o (private; replaced dNkAxnKO9kU with a trailer) |
| E: The King's temper (on YouTube: Tenali under the Pot) | 30, 31, 32 | £2.00 (made for about £2.60) | #336 | https://youtu.be/PRRr9Y4H-b4 (private) |
| D: The Panchatantra finale | 33, 34, 35 | £3 | | |
| F: One season on the ferry | 36, 37, 38 | £2.20 | | |
| G: parked (Panchatantra spares) | (39, 40, 41) | – | | |
| H: Guests at Vijayanagara | 42, 43, 44 | £2.15 | | |
| I: A wedding in Erramattipalle | 45, 46, 47 | £2.10 | | |
| J: The three brothers of Pedapalli (moral tales) | 48, 49, 50 | £2.15 | | |
| K: Market day at Kothapeta (moral tales) | 51, 52, 53 | £2.30 | | |

Sets A to C were estimated at about £4.65 and came to about £6. Sets D
to K, at 11 to 12 minutes each, are about £17.50 in all. At #53 there
would be 26 village tales, 14 Panchatantra and 13 Tenali stories.

## Sets D to K (#30 to #53): 11 to 12 minute videos

The owner's plan (2026-12-21): carry on in sets of three, each one
YouTube video of **11 to 12 minutes**, long enough for mid-roll ads once
the channel is monetised (YouTube allows them from 8 minutes) and for
watch time. Nothing is made until the owner says so: they will look at
January's viewing data first.

### Length: how to reach 11 to 12 minutes

Sets B and C came out at about 10 and 9 minutes, because their stories
were 2½ to 3¼ minutes. Set A's stories were 3¼ to 4 minutes, and it came
to about 12. The narrator reads about **95 Telugu words a minute**, so:

- **Each story: 3½ to 3¾ minutes**, about **340 to 370 words** of Telugu
  over **9 scenes** (about 40 words a scene). Three stories come to about
  10½ to 11¼ minutes.
- **The rest of the video**: the trailer (about 15 s), two bridges (about
  20 s each) and the end screen (7 s) add about a minute, so the video is
  11½ to 12¼ minutes.
- Count each draft's words and bring it into that range before the owner
  reads it, not after: Telugu changed after recording is paid for twice.
- **A trailer line in every story**: each set opens with a trailer cut
  from one short spoken line per story (see `trailer` in
  `docs/kathalu/making-a-story.md`), so plan each story with a character
  line that sets up its trouble, a cry, a worried question or a cheeky
  boast, without giving away the ending.
- Don't pad. Make a story longer with one more turn in the plot or one
  more exchange between the characters, not with description.

### Budget

A 9-scene story is about 9 new pictures (fewer where a place is reused)
and 9 voice requests. With 2 to 4 character sheets a set and a few
repaints, a set is about **£2.30 to £2.60**. Check the Gemini credit
covers about **£3** before starting. Sets that reuse kept characters (E,
F, I) are at the low end. The order can change: the moral sets (J, K)
can go earlier if the owner wants them sooner.

Every set's title is offered to the owner up front as a choice of two or
three, drawn from its thread and its cover, not from its frame (the
owner's catch on Sets A and B). The titles below are working titles.

### Set D: Panchatantra, the finale (#33–35)

**First draft written (2027-01-01), waiting for the owner to read its Telugu:**
`docs/kathalu/panchatantra-finale.md`. Story numbers 33 to 35 are taken now, so
these take the next free ones.

**The last Panchatantra set for now, and a tribute** (the owner's call,
2026-12-24: whatever it earns, the Panchatantra deserves the respect). The
three strongest of the well-known tales not yet told. Told for today: see
"For today's viewers" at the top. Give it the best covers, pictures and time.

The thread, suggested and not yet approved: **one mouth**. The jackal can't
hold in his howl, the crooks' mouths win over a man's own eyes, and the
tortoise can't keep his shut. Ammamma has one short line before each tale,
and the proverb నోరు మంచిదైతే ఊరు మంచిది (a kind mouth finds a kind town)
closes the third.

| # | Story | Opens on | Length · new scenes | New sheets | Est. |
|---|---|---|---|---|---|
| 33 | **The blue jackal** (Book 1): he falls in a dyer's vat, rules the forest as a strange blue beast, and howls | dogs at his heels, and a leap into the dark vat | 3¾ min · 9 | 2: jackal, forest animals (one sheet) | £0.90 |
| 34 | **The three crooks and the goat** (Book 3): three crooks convince a man that his goat is a dog | "Why are you carrying a dog?" | 3½ min · 8 | 2: the man, the crooks (one sheet) | £0.80 |
| 35 | **The talkative tortoise** (Book 1): two geese fly a tortoise to a new lake on a stick, if only he keeps his mouth shut | high in the air, and he is about to speak | 3¾ min · 9 | 2: tortoise, geese | £0.90 |

**The tribute**, after the third tale, about 20 seconds: Seenu asks who made
up these stories, and Ammamma says they are some two thousand years old, first
told by a teacher called Vishnusharma to three princes who hated lessons, and
since carried to children across the world. A few pictures from our own eight
tales pass by. Check the facts against sources first. Then the end screen.

Trailer lines: the jackal on his rock: "నేనే ఈ అడవికి రాజును!" (I am king of
this forest!); the first crook, all innocence: "కుక్కను భుజాన ఎందుకు
మోస్తున్నావు?" (why carry a dog on your shoulder?); the geese: "నోరు మాత్రం
తెరవకు!" (just don't open your mouth!).

Set D: about **£3** with the tribute (sets have come out about a third over
their estimates). It goes out on 9 February. In the description, link the
two earlier Panchatantra videos.

### Set E: Tenali, "The King's temper" (#30–32)

Made before Set D (the owner's call, 2026-12-22), so the two sets swapped
numbers.

One summer at the court. The thread: Krishnadevaraya's temper. In the
first tale Tenali saves him from being fooled; in the second he crosses
him to save a servant; in the third he is banished for it ("never show me
your face again") and wins his way back. Tenali, the King, Tathacharya and
Kamala are kept; the court picture is reused.

| # | Story | Themes | Length · new scenes | New sheets | Est. |
|---|---|---|---|---|---|
| 30 | **The red peacock**: Tathacharya brings the King a "rare red peacock" for a bag of gold, and Tenali brings a painter. Made: ఎర్ర నెమలి, `erra-nemali` | clever, animals | 3½ min · 8 | 1: the peacock | £0.70 |
| 31 | **The precious vases**: a servant breaks one of the King's four vases and is to be punished, until Tenali breaks the other three. Made: నాలుగు కూజాలు, `naalugu-koojaalu` | clever, kind | 3½ min · 8 | 1: the servant | £0.70 |
| 32 | **Don't show me your face**: banished from the King's sight, Tenali comes to court with a pot over his head. Made: నీ మొహం చూపించకు, `moham-choopinchaku` | clever | 3¾ min · 8 | 0 | £0.60 |

Trailer lines (one spoken line per story, to cut for the set's trailer; finalise the Telugu in the drafts): Tathacharya, smug: "ఇది ఎర్ర నెమలి, ప్రభూ!" (a red peacock, my lord!); the servant, trembling over the broken vase; the King, furious: "ఇంకెప్పుడూ నీ మొహం నాకు చూపించకు!" (never show me your face again!). Narrated line: how Tenali kept his head.

Set E: about **£2.00**. Title ideas: "రాయలవారి కోపం · The King's
Temper"; "కుండ కింద తెనాలి · Tenali under the Pot".

### Set F: Village, "One season on the ferry" (#36–38)

From the wedding season to Karthika Pournami on Rangayya's Godavari
ferry. The thread: Kanakam wants to take the big boat across alone, and
her father keeps saying "not yet"; each crossing teaches her one thing
(a calm head, a fair word, the river's ways), and in the third she
ferries the doctor across at night when Rangayya is ill. Kanakam and
Rangayya are kept from The Ghost at the Ferry; the ferry and the ghat are
painted once and reused.

| # | Story | Themes | Length · new scenes | New sheets | Est. |
|---|---|---|---|---|---|
| 36 | **The bridegroom's trunk**: a wedding party crosses, and a fussy uncle's trunk goes over the side | together, kind | 3½ min · 8 | 1: the wedding party | £0.70 |
| 37 | **The mango-seller's scales**: on market day across the river, a widow selling mangoes catches a trader's crooked weights | clever, kind | 3½ min · 8 | 2: the mango-seller, the trader | £0.75 |
| 38 | **Lamps on the river**: on Karthika Pournami, with the river full of floating lamps, Kanakam takes the boat across alone | kind, festivals | 3¾ min · 9 | 1: the doctor | £0.75 |

Trailer lines (one spoken line per story, to cut for the set's trailer; finalise the Telugu in the drafts): the fussy uncle: "నా పెట్టె! నా పెట్టె నీళ్ళలో పడింది!" (my trunk is in the river!); the widow, quietly: "ఈ తూకం సరిగా లేదు, అయ్యా" (these weights aren't right, sir); Kanakam alone at the oars: "నేనే తీసుకెళ్తా" (I'll take the boat myself). Narrated line: what the ferry carried that season.

Set F: about **£2.20**. Good for November (Karthika masam): add
`search` words for it. Title ideas: "కనకం పడవ · Kanakam's Boat";
"గోదావరి రేవు కథలు · Tales of the Godavari Ferry".

### Set G: Panchatantra, parked (2026-12-24)

Set D is the finale. Its crooks and tortoise came from here; the cat who
judged, the donkey who sang and the jackal and the drum are spare. Make
another Panchatantra set only if Set D does clearly well. The other famous
tales left: the pot of flour, the monkey and the wedge, and the mongoose and
the baby (sad, so not for small children).

### Set H: Tenali, "Guests at Vijayanagara" (#42–44)

Three visitors come to court in one winter, and each tests it.
Tathacharya fails each test and Tenali saves the King's face; in the
third, the King makes Tathacharya and Tenali answer together. The court is
reused.

| # | Story | Themes | Length · new scenes | New sheets | Est. |
|---|---|---|---|---|---|
| 42 | **The list of fools**: the King pays a horse-trader in advance, and Tenali puts the King at the top of his list of fools | clever | 3½ min · 8 | 1: the horse-trader | £0.70 |
| 43 | **How many crows?**: a scholar from the north asks the court how many crows there are in the city | clever, animals | 3½ min · 8 | 1: the scholar | £0.70 |
| 44 | **The root of the sweet**: a guest asks to see the plant sweets grow on, and Tenali shows him a sugarcane field | clever, fields | 3¾ min · 9 | 1: the guest | £0.75 |

Trailer lines (one spoken line per story, to cut for the set's trailer; finalise the Telugu in the drafts): the King, puzzled: "నా పేరు మూర్ఖుల జాబితాలోనా?" (my name on the list of fools?); the scholar, grand: "ఈ నగరంలో కాకులు ఎన్ని?" (how many crows in this city?); the guest: "తీపి చెట్టు ఎక్కడ పెరుగుతుందో చూపించండి" (show me where sweets grow). Narrated line: how the guests met Tenali.

Set H: about **£2.15**.

### Set I: Village, "A wedding in Erramattipalle" (#45–47)

One wedding, from the match to the bride's leaving, in Ammamma and
Seenu's village. The thread: Seenu is told he is too small to help, and in
the third tale it is his small gift that the bride takes with her.
Ammamma, Seenu, Veerayya Tata and the Erramattipalle children are kept;
the village square is reused. Weddings are some of the most-searched
Telugu topics; add `search` words (pelli, wedding).

| # | Story | Themes | Length · new scenes | New sheets | Est. |
|---|---|---|---|---|---|
| 45 | **The matchmaker's mix-up**: two families, two horoscopes swapped, and a match that works anyway | kind, together | 3½ min · 8 | 2: the matchmaker, the bride's family (one sheet) | £0.75 |
| 46 | **The cook who ran away**: the wedding cook vanishes the night before, and the whole village cooks for three hundred | together, festivals | 3½ min · 8 | 1: the cook | £0.70 |
| 47 | **The bride's goodbye** (Appagintalu): the bride leaves for her new home, and Seenu gives her the only thing he has | kind, festivals | 3¾ min · 9 | 0 | £0.65 |

Trailer lines (one spoken line per story, to cut for the set's trailer; finalise the Telugu in the drafts): the matchmaker, aghast: "అయ్యో! జాతకాలు మారిపోయాయి!" (the horoscopes got swapped!); someone at the door at dawn: "వంటవాడు పారిపోయాడు!" (the cook has run away!); Seenu, holding something behind his back: "అక్కా, ఇది నీకోసం" (sister, this is for you). Narrated line: Erramattipalle's wedding.

Set I: about **£2.10**.

### Village moral tales (నీతి కథలు): Sets J and K

The owner asked (2026-12-21) for village tales that teach one plain
lesson each, the way the old story books did: దురాశ (greed for more),
అసూయ (jealousy), గర్వం (pride), and kindness, honesty and gratitude.
"Telugu moral stories" and నీతి కథలు are among the most searched story
words, so these sets carry `search` words for them. Each story turns on
one trait and ends with the old story-book closing line, "ఈ కథలోని
నీతి: …", one short sentence read as the last line of the last scene (the
owner's choice; see "Longer sets and moral tales" in the plan). As with
every village tale, the stories are our own.

### Set J: Village, "The three brothers of Pedapalli" (#48–50)

Old Narasimhulu divides his land between his three sons before he dies,
and asks each to keep one promise. The thread: the eldest's greed and the
middle one's jealousy each nearly ruin a brother, and in the third tale,
in a drought year, the youngest's kindness brings all three back to one
well. One sheet for the three brothers and their father, painted once and
kept; the fields and the shared well painted once and reused.

| # | Story | Lesson | Themes | Length · new scenes | New sheets | Est. |
|---|---|---|---|---|---|---|
| 48 | **One more furrow**: the eldest moves the boundary stone a little every night to plough one more furrow, until he ploughs into the canal bank and floods his own field | దురాశ దుఃఖానికి చేటు: greed brings grief | fields, clever | 3½ min · 8 | 2: the brothers and father (one sheet), the neighbour; keep the brothers | £0.80 |
| 49 | **The loose wheel**: the middle brother, jealous of a neighbour's boy who always wins the bullock race, loosens his cart wheel the night before, then sees his own son set off in that cart | అసూయ తనకే చేటు: jealousy harms the jealous | kind, together | 3½ min · 8 | 1: the middle brother's son | £0.70 |
| 50 | **The youngest's seed**: in a drought the youngest shares his last seed and water with everyone, the brothers too, and the village repays him at harvest | చేసిన మేలు ఊరికే పోదు: kindness comes back | kind, fields | 3¾ min · 9 | 0 | £0.65 |

Trailer lines (one spoken line per story, to cut for the set's trailer; finalise the Telugu in the drafts): the eldest at night by the stone: "ఇంకొక్క సాలు, అంతే" (one more furrow, that's all); the middle brother with the wrench: "రేపు వాడు గెలవడు" (tomorrow he won't win); the youngest, holding out his seed: "ఉన్నది పంచుకుందాం" (let's share what there is). Narrated line: three brothers, three hearts.

Set J: about **£2.15**. Title ideas: "ముగ్గురు అన్నదమ్ములు · The Three
Brothers"; "దురాశ, అసూయ, దయ · Greed, Jealousy and Kindness".

### Set K: Village, "Market day at Kothapeta" (#51–53)

Three Saturdays at a weekly village market (సంత). The thread: Pullamma,
who sells sweets at the market's edge, sees each tale happen and has a word
in each; in the third, the people she was kind to in the first two stand
by her. Pullamma is painted once and kept; the market is painted once and
reused.

| # | Story | Lesson | Themes | Length · new scenes | New sheets | Est. |
|---|---|---|---|---|---|---|
| 51 | **The purse in the dust**: a porter boy returns a rich trader's purse, and the trader, to dodge the reward, says money is missing; the village elder judges | నిజాయితీ: honesty wins in the end | clever, kind | 3½ min · 8 | 3: Pullamma, the porter boy, the trader; keep Pullamma | £0.85 |
| 52 | **The proud cart**: a man with a painted cart and fine bullocks mocks an old potter's slow donkey, until his cart sinks at the river crossing | గర్వం పనికిరాదు: pride is no use | animals, together | 3½ min · 8 | 2: the cart man, the potter and his donkey | £0.75 |
| 53 | **The market dog**: Pullamma feeds a stray dog every Saturday that everyone else chases off, and one night thieves come for the stalls | కృతజ్ఞత: the grateful never forget | kind, animals | 3¾ min · 9 | 1: the dog | £0.70 |

Trailer lines (one spoken line per story, to cut for the set's trailer; finalise the Telugu in the drafts): the trader, cunning: "ఇందులో వంద రూపాయలు తక్కువ!" (a hundred rupees are missing!); the proud man: "ఆ గాడిద బండి ఎప్పటికి చేరుతుంది?" (when will that donkey cart ever get there?); Pullamma, to the stray: "రా, తిను" (come, eat). Narrated line: what market day taught Kothapeta.

Set K: about **£2.30**. Title ideas: "సంతలో నీతి కథలు · Moral Tales
from the Village Market"; "పుల్లమ్మ చూసిన కథలు · What Pullamma Saw".

More lessons for later village sets: laziness (సోమరితనం), lying (అబద్ధం),
patience (ఓర్పు), respect for elders, sharing, hard work, and
contentment (తృప్తి). A **village moral tales collection** from Sets J
and K plus earlier stories with a clear lesson (The Leaky Pot, The Greedy
Landlord's Well, The Lazy Son-in-Law, The Coconut Count) makes a long
video later for a few pence.

### Spare ideas

To swap in where the owner wants, or for later sets:

- **Village**: Gangireddu, the dancing bull who would not bow; Ammamma's
  lost glasses; a newly married couple's first tiffin cart; a clever
  servant and a miserly master; a ghost on the night bus.
- **Tenali**: Kali's boon, how young Tenali got his wit (a prequel); the
  black dog washed white; Tenali's starved horse.
- **Panchatantra**: the moon in the lake (the hare and the elephants);
  the mice who ate iron scales; the Brahmin's pot of flour.
- **A new series** (the owner's call; the series needs one small
  `series/<id>.json`): **Paramanandayya's disciples**, the
  guru and his twelve foolish pupils, a Telugu folk classic that's good for
  search; or **Maryada Ramanna**, the wise village judge. Both are
  traditional. Retell them in our own words, and don't copy their films.

### Collections between sets

Long videos from stories already made, at a few pence each (bridges only):
a **Tenali collection** of all seven (about 25 min, ~10p) is next, and
later a **bedtime village tales** collection. (The village one was made
first, 2026-12-23; the Tenali one waits, at most one collection for every
five new videos.)

## Collections (no new stories)

Long videos of stories already made, for search and for families watching
on a TV (`collection: true` in `apps/kathalu/sets/`; see "Story sets" in
`docs/kathalu/making-a-story.md`). Spoken bridges only, about 2p each.

| Collection | Stories | Cost | YouTube |
|---|---|---|---|
| పంచతంత్ర నీతి కథలు · Panchatantra Moral Stories (20 min) | Panchatantra 1–5 (not Set A's three) | about 8p, 4 bridges | https://youtu.be/TBBvIBiWrWw (private) |
| బావి నీది, నీళ్ళు నావి! · The Well Is Yours, the Water Is Mine! (26 min) | Village: #20, 14, 2, 8, 4, 3, 17, 1, none public on YouTube before it | about 14p, 7 bridges | https://youtu.be/_ybRYDvEJyA (private; to go out 29 December) |

## Village tales: what to vary

The owner wants the variety of the old story magazines, not only village
children: couples, someone starting a business, a clever servant, a greedy
landlord, festivals, the odd ghost. Mix lengths: 2½-minute bedtime stories
as well as 4-minute ones.

# Changelog

## 0.50.0 (2027-01-02): checks before anything is paid for

- `paint`, `record`, `make` and `shots --paint` need the owner's `--budget`, say what they will make and its cost, and don't start unless the budget covers all of it.
- No picture is painted until it has been checked against the words: the tool writes `checks.md`, each picture's words beside its brief, and asks again when either changes.
- A story read in one voice is no longer recorded twice by accident either (`--again` does).

## 0.49.0 (2027-01-02): The Ten-Day Bet

- Padi Rojula Pandem (The Ten-Day Bet), story 37: Tathacharya bets that he can get Tenali Ramakrishna out of court in ten days, or he will cook for everyone. Four old Tenali tales (the brinjals, the greedy guard, the half-faced paintings and the pandit with a cart of books) told again as one story. 50 scenes, 11 minutes 31 seconds, live on 19 January 2027.
- Most of the paintings are the ones the site already had, corrected by hand where they didn't match the words; 18 are new.
- Cut like a film: 246 camera shots. Its YouTube video opens with a 13-second teaser.

## 0.48.1 (2027-01-02): Before the Fridge, put right

- Before the Fridge: the crowd is about forty people in every picture, the grain pit is flat to the ground and hidden until it is dug, the weather and the people match from scene to scene, and the bride crosses the stream in a palanquin.
- Five scenes are recorded again: where forty guests slept and washed, how the pit is opened safely, how it is built, and why hers is under the eaves. It now runs 12 minutes 8 seconds, in 217 camera shots.
- `pnpm story record <id>` records only the scenes with no take yet, so a second run can't pay for the whole story again; `--again` records them all.

## 0.48.0 (2027-01-01): Brains or Brawn?

- Balama Teliva (Brains or Brawn?), story 36: a bigger boy takes Seenu's top, and Ammamma answers with five old Panchatantra tales in which the small one wins. 39 scenes, 9 minutes 53 seconds, live on 2 February 2027.
- The five tales are told again, with no ashram and no hard names, over the paintings the site already had; six scenes and one helper picture are new.
- Cut like a film: 181 camera shots. Its YouTube video opens with a 15-second teaser.
- Captions are timed from Gemini transcripts, not Sarvam's: one service and one balance, about 3p a story, with the same times to a fiftieth of a second.

## 0.47.0 (2027-01-01): Before the Fridge

- Fridge Leni Kaalam (Before the Fridge), story 35: the power goes, and Ammamma tells Seenu about the storm that left forty wedding guests at her door, with no fridge, no way to the shop, and a secret buried in the yard. 27 scenes, 11 minutes 51 seconds, live on 26 January 2027.
- Cut like a film: 207 camera shots over 46 paintings, with the storm as a moving shot.
- Its YouTube video opens with a 13-second teaser, before the title, in the story's own voices.

## 0.46.0 (2026-12-30): A Tiny Sankranti Stall

- Sankrantiki Chinna Kottu (A Tiny Sankranti Stall), story 34: a newly married couple put all they have into one cart of ariselu for Sankranti, sell nothing on the first day, and learn to watch the street before selling to it. 24 scenes, 9 minutes 35 seconds, live on 12 January 2027.
- Cut like a film from the start: 160 camera shots over 51 paintings, with rain and lightning, mist, steam, flames, blowing cloth and leaves, and marigold petals at the end.
- Achernar narrates, with Puck (Raju), Laomedeia (Lakshmi), Rasalgethi (Seshayya), Sadachbia (the conductor), Gacrux (Ammamma), Leda (Seenu), Zephyr (the hungry boy), Sulafat (the village women) and Orus (the men in the crowd).
- Its YouTube video opens with an 8.6-second teaser from the story's own pictures and voices, before the title: a story can keep one as `teaser.json` (`--no-teaser` leaves it off). The page on the site is unchanged.
- A story for a festival leads its YouTube title and tags with the festival's search words.

## 0.45.0 (2026-12-30): a maker for full-screen YouTube Shorts

- `pnpm short make <name>` cuts a full-screen vertical Short from a finished story's own pictures and narration, with a hook at the start, words on screen and an end card. It is free: no Gemini.
- `pnpm short upload <name>` shows what YouTube would be sent, and with `--go` uploads it private. A Short already on YouTube is refused.
- The recipes of six Shorts are in `shorts/`, to copy from.

## 0.44.0 (2026-12-27): film-style shots in the story tool

- `pnpm story shots <id>`: a story's camera shots are written in a plain-text `shots.md` beside its draft. The tool checks them, says what the pictures will cost, paints them, puts the cut into the story and makes sheets of every shot to look through.
- `pnpm story video <id>` now makes the video of a story with shots, drawn with the page's own camera, weather and light. Only shots that changed are drawn again.
- `--budget=<pounds>` on the paid steps stops before a story's requests, all together, would pass the owner's limit; shots are never painted without one.
- On the page, shots keep moving through each cut instead of starting and stopping, as in the video.

## 0.43.0 (2026-12-27): Mother-in-Law's Pickle, cut like a film

- Attamma Aavakaaya now has 138 camera shots over 58 new pictures, instead of one picture a scene: close-ups on the key lines, and the moments the story only told before (the loan paper and the thumbprint, the goat jumping the wall, the moneylender eating alone and remembering his mother).
- Its pictures match the words: the moneylender bangs on the door, not the wall; the avakaya is cut green mango in coarse red masala with garlic and oil; after the mangoes run out it is amla; and his meal is a full festival spread, not rice and pickle alone.
- Any story can have such `shots`. The page fetches each picture shortly before it is needed.

## 0.42.1 (2026-12-27): Mother-in-Law's Pickle on 5 January

- Attamma Aavakaaya goes live on 5 January 2027 instead of 26 January, in time for Sankranti, with its YouTube link.
- Its YouTube cover has no English band, which hid two faces.

## 0.42.0 (2026-12-27): Mother-in-Law's Pickle, the first long village story

- Attamma Aavakaaya (Mother-in-Law's Pickle), story 33: a family in debt turns one jar of mango pickle into a business, and its best customer is the moneylender who wants their house, and has no idea who makes it. 25 scenes and 12 minutes, the longest story so far and the first of the long village stories.
- Achernar narrates, with Laomedeia (Malli), Puck (Suri), Gacrux (Subbamma), Rasalgethi (Papayya), Sadachbia (Kotayya) and Algenib (Veerayya Tata). Staged with lamp flames, steam, rain and lightning, garlands and leaves, a camera push on the key line of nearly every scene, and two beats: Malli's tears turning into a laugh, and Papayya's smile turning into tears at the first mouthful.
- A story can now wait for its day: one dated ahead stays off the site, the search and the podcast until 12:00 UK time on that date, and the site rebuilds itself daily just after noon. This one is dated 26 January 2027, the day of its YouTube video.
- In the backlog: no mother-in-law-against-daughter-in-law stories, the owner's call.

## 0.41.2 (2026-12-24): clearer YouTube covers

- YouTube only: a story's cover has the channel's badge at the bottom left, as the sets' covers do, since YouTube's time label covers the bottom right. New covers for The Thieves Who Watered the Garden and The Guard's Share, without the English band.
- A draft can say `coverOneLine: true`, as a set can, to keep a long cover title off a face.
- Uploads mark the title and description as Telugu, not English.

## 0.41.1 (2026-12-23): the channel's new look

- YouTube only: a bright logo (Ammamma and Seenu), banner and description for the channel, kept in `tools/assets/channel/`, in place of the dark, small-lettered ones.
- A bright end screen to match, for videos made from now on: a village morning with Ammamma pointing at the next story and Seenu waving, palms swaying and marigold petals falling. The "Next story" frame and Subscribe circle sit higher than on the old card.

## 0.41.0 (2026-12-23): the village collection, and movement in six older stories

- A YouTube collection of eight finished village stories, బావి నీది, నీళ్ళు నావి! · The Well Is Yours, the Water Is Mine! (`sets/palle-kathalu.json`, 26 minutes): it opens on the quarrel at the well, with seven new narrated bridges.
- Six older stories now move, on the site as well as in the video (flames, water, leaves, smoke and light): The Lazy Son-in-Law, The Ghost in the Tamarind Tree, The Coconut Count, The Golden Lake, The Sand Houses and The Sparrows' Corner. No picture or recording changed.
- A set's `coverOneLine: true` keeps a long cover title on one smaller line, where two lines would cover a face.
- A set's description names every voice in one credit, the older ElevenLabs narrator too, instead of repeating the credit for each story.
- Next in the backlog: long village stories, one video a week from 26 January 2027.

## 0.40.0 (2026-12-22): Set E, Tenali under the Pot (Tenali 8, 9 and 10)

- The fourth story set, made before Set D at the owner's call: three linked Tenali Ramakrishna tales about King Krishnadevaraya's temper, which Ramakrishna cools once with rain, once by standing up to it, and once with a pot. Each is its own page on the site and stands alone; YouTube gets one video of the three, కుండ కింద తెనాలి · Tenali under the Pot, with a trailer, narrated bridges and chapters. The first set written to the longer length: nine scenes and about 3¾ minutes a story.
- Erra Nemali (The Red Peacock), the end of summer: Tathacharya sells the King a red peacock "born once in a hundred years"; Ramakrishna notices his red fingertips, finds the unpaid painter Pullayya, and brings four more, and the first rain washes all five blue.
- Naalugu Koojaalu (The Four Vases), the rains: the King will jail for life whoever breaks one of his four porcelain vases, and a pigeon startles the young servant Chinnayya into it; Ramakrishna breaks the other three with a stick, to save the three people who would have broken them.
- Nee Moham Choopinchaku (Don't Show Me Your Face): banished for a joke about the King's long poem, Ramakrishna comes to court with Kamala's tamarind pot over his head; it sticks, and the King himself has to break it.
- Achernar narrates all three, with the kept voices for Ramakrishna, the King, Tathacharya and Kamala, and new ones for Pullayya (Enceladus), Chinnayya (Puck) and the gate guard (Orus). Staged with a beat (the King scowling until he bursts out laughing at the pot), rain and water, lamp flames and glow, moving cloth and leaves, and the camera on the key lines.
- A set's opening card darkens its picture behind the list of stories, so the words read at phone size.
- The pipeline reads a digit in a transcript as the word that was said ("3" as "మూడు"), so a one-word line that is a number can be timed.

## 0.39.0 (2026-12-21): a trailer to open a set

- A set's video can open with a trailer instead of a single cut-out moment, which read as a bad join (the owner's catch on Set C): three quick lines from its stories, each in its own voice over its own moving picture, under a corner tag "నేటి కథల్లో · In today's episode"; then the three stories side by side as panels with their titles, the channel's badge and the veena, and a short narrated line. Set C's: Seenu's "అబ్బా! చేదు!", his "అమ్మమ్మా, ఇక బడికి ఎలా వెళ్లాలి?" at the flood, Veerayya Tata's "చెవి మాత్రం జాగ్రత్త!", then "సీను ఆరు రుచులు ఎలా చూశాడో, వినండి!" (about 2p).
- A set's opening card now lists its stories, numbered, in Telugu and English, and stays up 6½ seconds; a collection keeps the short card.
- A hook, where a set still has one, is tagged "త్వరలో · Coming up" with the story it is from.
- Set C was uploaded again with the trailer (private) in place of the first upload.
- Every new set now opens with a trailer (the owner's call): `set --check` refuses a three-story set without one (Sets A and B, made before, say `madeBeforeTrailers`), and a clip's `line` is checked against the story's captions. The stories are written for it: each has one short spoken trailer line, planned with the drafts and read by the owner with them. Sets D to K in the backlog each have their three trailer lines planned.

## 0.38.0 (2026-12-21): Set C, Ammamma's Six Tastes of Life (village tales 27, 28 and 29)

- The third story set: three linked village tales over one year in Erramattipalle, from Ugadi to the eve of Sankranti. At Ugadi, Ammamma tells her grandson Seenu that the six tastes of Ugadi pachadi are the six kinds of days a year brings, and by the end of the year he has met all six. Each is its own page on the site and stands alone; YouTube gets one video of the three, అమ్మమ్మ చెప్పిన ఆరు రుచులు · Ammamma's Six Tastes of Life, with narrated bridges, chapters and a hook (Veerayya Tata sitting down for his first shave from a young barber).
- Ugadi Pachadi (Ammamma's Ugadi Pachadi), spring: Seenu counts out jaggery, tamarind, neem flowers, raw mango, chilli and salt, then quietly picks the bitter neem out of his bowl; Ammamma tells him what each taste means, and by night he eats it all together. Six scenes, about 2½ minutes.
- Vaagu Meeda Vantena (The Village That Built a Bridge), the monsoon: the stream between the village and its school floods, and Veerayya Tata asks every house for one thing; Seenu, with nothing to give, gives his two hands, and the children cross a bamboo bridge to school. Six scenes, about 2¼ minutes.
- Chintachettu Kinda Dukaanam (The Barber under the Tamarind Tree), harvest: Seenu's cousin Ramu comes home from town and sets up a stool and a mirror under a tamarind tree, and nobody trusts him, until he offers buttermilk and reads the news aloud and Veerayya Tata sits down for a beard trim. On the eve of Sankranti Seenu counts all six tastes on his fingers. Six scenes, about 2½ minutes.
- Achernar narrates all three, with new voices for Ammamma (Gacrux), Seenu (Leda) and Ramu (Puck), and the kept Veerayya Tata (Algenib). Ammamma and Seenu are kept as characters. Staged with moving leaves, the flooded stream, lamp flames and glow, and the camera on the key lines, plus three beats (Seenu calm, then frightened, at the flood; Ramu glum until his idea; Veerayya Tata frowning until he sees his trimmed beard) and two scenes with depth (Ammamma drying Seenu's hair; the busy tamarind tree). Three more depth layers came out with rough edges and were left out.
- A set can carry its own search words (`search` in the set file), added to the description's second line and first in the tags; Set C uses Sankranti and Ugadi, for its Sankranti release.

## 0.37.0 (2026-12-21): Set B, Tathacharya's Tricks (Tenali 5, 6 and 7)

- The second story set: three linked Tenali Ramakrishna tales over the nine days of Dasara at Krishnadevaraya's court, while the royal priest Tathacharya plays one trick after another to shame Ramakrishna and is caught out on Vijayadashami. Each is its own page on the site and stands alone; YouTube gets one video of the three, తాతాచార్యుల ఎత్తులు · Tathacharya's Tricks, with narrated bridges, chapters and a hook (Ramakrishna asking the pandit about the book).
- Raajatota Vankaayalu (The Brinjals from the Royal Garden), the first days of Dasara: Kamala longs for the King's forbidden purple brinjals, Ramakrishna picks four by moonlight with their son Bhaskara, then "makes it rain" on the sleeping boy with a pot of water; called as a witness, the boy remembers a downpour on a cloudless night. Ramakrishna owns up, and the moral is to ask rather than take in secret. Seven scenes, about 3¼ minutes.
- Sagam Bommalu (The Painter's Half-Portraits), the fifth day: Tathacharya brings the painter Chitrasena, who paints every face side-on and says the other half must be imagined; Ramakrishna paints a wall of tails, ears, a hand, a leg and half a cartwheel. Six scenes, about 2¾ minutes.
- Tilakashta Mahisha Bandhanam (The Boasting Pandit), the ninth day and Vijayadashami: Tathacharya invites the pandit Vidyadhara from Kashi, who claims to have read every book; Ramakrishna asks him about one by that name, the pandit flees by night, and the silk-wrapped bundle turns out to be sesame sticks tied with a buffalo rope. Tathacharya owns up and Ramakrishna gives him jammi leaves. Six scenes, about 2½ minutes.
- Achernar narrates all three, with the kept voices for Ramakrishna, the King, Tathacharya and Kamala, and new ones for Bhaskara, Chitrasena and Vidyadhara. The Dasara court picture is painted once and opens all three. Staged with lamp flames and glow, moving leaves and garlands, cloth curtains, water poured in the moonlight, dusk light, and the camera on the key lines.

## 0.36.0 (2026-12-21): made for search

- YouTube titles now lead with the Telugu title and what people search for: `అబద్ధాల కొంగ | పంచతంత్ర కథలు | The Crane's Sweet Lies | Panchatantra Stories in Telugu`, with matching search words in the description, tags and hashtags, for Panchatantra, Tenali and village tales.
- A long Telugu title goes on two big lines on the YouTube cover instead of shrinking to a small single line, so it reads at the size of a search result.
- The videos get to the story sooner: a story's opening veena is 1.2 seconds, not 2, and a set's title card 3 seconds, not 4½. A set may open with a hook, a few seconds of its best moment before the title.
- Collections: up to twelve stories already on the site joined as one long video, each with its own title card and, if wanted, a spoken line before it, for search and for families watching on a TV. The first is Panchatantra Neethi Kathalu (పంచతంత్ర నీతి కథలు), Panchatantra 1 to 5 in 20 minutes, opening on the lion looking into the well, with four bridges (about 8p of Gemini credit); uploaded private for the owner to schedule.
- New cover options: the English band at the bottom left (`coverEn: bottom-left`) or left off (`coverEn: none`), and, on a set, the channel badge at the bottom left (`coverBadge: left`).
- Shorts are dropped.

## 0.35.1 (2026-12-20): smoother joins between a set's stories

- A set's bridges now go over a picture that matches their words. In Set A they had been spoken over the next tale's first painting while telling of the princes, so the tale seemed to start, jump back to the ashram, then start again; they now go over the ashram pictures (the princes after lunch, and at lamp-lighting). Each story is also cut just before its video shows the site's name, which had flashed up between stories.

## 0.35.0 (2026-12-20): Set A, Friends, Wits or Learning? (Panchatantra 6, 7 and 8)

- The first story set: three linked Panchatantra tales told by Vishnusharma from morning to evening, while the three princes argue about what matters most. Each is its own page on the site and stands alone; YouTube gets one video of the three, స్నేహమా? తెలివా? చదువా? · Friends, Wits or Learning?, with narrated bridges and chapters.
- Naluguru Snehitulu (Four Friends), the morning: the eldest prince says good friends matter most. The crow Laghupatanaka befriends Hiranyaka the mouse (from The Net That Flew), the tortoise Manthara and the deer Chitranga join them by the lake, and when the hunter carries off the slow tortoise, the deer plays dead with the crow on his head while the mouse gnaws the tortoise free. Eight scenes, about 4 minutes.
- Kothi, Mosali (The Monkey and the Crocodile), the afternoon: the middle prince says quick wits matter most. A monkey shares his jamun fruit with a crocodile, whose wife wants the monkey's sweet heart; halfway across the river the monkey says he left it up the tree. Eight scenes, about 3¼ minutes.
- Simhaanni Batikinchina Panditulu (The Lion-Makers), the evening, told gently: the youngest prince says learning matters most. Three scholars bring a lion back to life while their friend Subuddhi, with no learning but plenty of sense, climbs a tree first and pulls them up after him; by the end the youngest sees that friends, wits and learning are all no use without plain sense. Eight scenes, about 3½ minutes.
- Achernar narrates all three, with voices for Vishnusharma and now each of the three princes, the animals, the hunter, the scholars and Subuddhi. Four ashram pictures are reused from earlier Panchatantra stories. Staged with moving leaves and water in most scenes, lamp flames and glow in the evening, dusk light, a lightning flash as the lion roars, and the camera on the key lines.
- The set step now records each bridge the way a story's scenes are recorded: the narrator alone in a multi-speaker request with no direction, taken again if it runs long. The first takes, made with a spoken direction, read the direction aloud or the line twice. A set's YouTube description names its voices in one sentence, not once per story. A cover's English band can now go at the middle of the left edge (`coverEn: left`), and `pnpm story set <set-id> --cover` redraws a set's cover alone.

## 0.34.0 (2026-12-20): story sets, three stories in one YouTube video

- A new pipeline step, `pnpm story set <set-id>`, makes one YouTube video from three linked stories (Phase C1 of the plan): an opening card with the set's title and the channel's veena, the three stories each with its own pictures, weather and camera, a short narrated bridge before the second and the third over a picture from the story to come, and the channel's end screen once, at the very end. It writes the video's chapters (one per story, from 0:00), its captions (each story's moved to its place, with the bridges' lines) and its cover. `pnpm story youtube <set-id> --set` shows what would go to YouTube, in Telugu and English with the chapters, and uploads it private only with the owner's confirm code. A set is a small file in `sets/`; the bridges' Telugu is read by the owner before it is recorded, as a story's is.
- Proved on three Tenali stories already on the channel (How Tenali Came to the Court, The Thieves Who Watered the Garden, The Cat That Wouldn't Drink Milk), made locally and never uploaded. The website is unchanged: every story keeps its own page.

## 0.33.0 (2026-12-20): the twentieth story, The Greedy Landlord's Well

- Baavi Neellu (The Greedy Landlord's Well), a village tale: in a dry summer in Erramattipalle, the farmer Ramayya and his wife Lakshmi spend five years' savings on landlord Bhushanam garu's old well, and the very next morning he stops them at it with his stick: he sold them the well, he says, not the water, and every pot will cost a rupee. Lakshmi reads the paper by the lamp, and at the panchayat under the banyan tree, with Veerayya Tata as the elder, she agrees: the water is his, so he must take it out of their well today, or pay them rent for keeping it there. When his own well runs dry, she fills his pot for nothing. Eight painted scenes and a 3½-minute narration in Telugu: Achernar tells it, with voices for Ramayya, Lakshmi, Bhushanam garu and Veerayya Tata. Staged with something moving in every scene: neem and banyan leaves, the water in the well and the splash from the pot, the lamp's flame and glow, a towel on the hut wall, and the camera on the landlord's, Lakshmi's and Veerayya Tata's lines.

## 0.32.2 (2026-12-20): The Guard's Share, scene 7 repainted

- The Guard's Share's seventh picture had a headless half-body leaning behind the king's throne. It was repainted with everyone whole (the king now on the right, handing Ramakrishna the gold as Bheemanna marches off with his broom), and the king's stern-then-laughing beat was made again to match. The YouTube upload keeps the old picture.

## 0.32.1 (2026-12-20): a lamp-lit end screen with a soft veena

- The 7-second end screen after every whole-story YouTube video is no longer silent and still: its six oil lamps flicker and glow, and a slow, soft veena phrase (Pa, Ga, Ri, Sa in Mohanam, then the high Sa) plays under it over a low drone, quieter than the opening veena, fading out by the end. The "Next story" frame and the "Subscribe" circle stay still, so YouTube's end screen elements still sit on them. Only videos rendered from now on change; the website is unchanged.

## 0.32.0 (2026-12-20): the nineteenth story, Tenali 4, and no more stray kite and bird

- Kaapalavaadi Vaata (The Guard's Share), Tenali Ramakrishna part 4: Bheemanna, the greedy new guard at the palace gate, takes something from everyone who passes and turns away old Somayya Tata, who brings the first mangoes of his tree to the king every year. Ramakrishna carries the basket in himself, agreeing to give the guard half of whatever reward he gets, and when the king tells him to name it he asks for a hundred lashes, and for Bheemanna's fifty to be given first. Bheemanna falls at the king's feet before a single lash lands; he must give back all he took and sweep the stables for a month, and Ramakrishna gives the king's gold to the old farmer. Eight painted scenes and a 3¼-minute narration in Telugu: Achernar tells it, with voices for Tenali, the king, Tathacharya, the guard and the farmer. Staged with moving leaves in the mango and banyan trees and the camera on the key lines; in the last court scene the king's face is stern until he can't help laughing (a beat).
- The weather no longer draws a kite (with falling petals) or a white bird (with sparkles) flying across the picture, in every story: they turned up in scenes that had nothing to do with kites or birds, and the bird didn't look like one. Only YouTube videos rendered from now on change.

## 0.31.1 (2026-12-19): the channel's opening and end screen

- Every whole-story YouTube video now opens with the channel's sound signature: a short veena phrase (Sa, Pa, Sa) for 2 seconds while the first picture fades in under a title card (the Telugu title large, the English title and series, and Telugu Kathala Mandapam on a red tag), before the narration starts. The captions file moves with it. The website and the Shorts are unchanged.
- Every whole-story YouTube video now ends with the channel's own end screen for 7 seconds: Telugu Kathala Mandapam in the old-magazine frame, with a frame for the next story and a circle for subscribing, which the owner fills in with YouTube's end screen elements. The card's garbled Telugu "subscribe" was redrawn as సబ్‌స్క్రైబ్. The Short is left as it was.

## 0.31.0 (2026-12-19): the eighteenth story, Panchatantra 5

- Egirina Vala (The Net That Flew), Panchatantra part 5: the princes ask Vishnusharma why anyone needs friends, and he tells of Chitragriva, king of the doves. A hunter scatters rice under a net in a forest where nobody lives; the king smells a trick, but the hungry young doves swoop down and the net falls on them all. Instead of struggling one by one, the king has them fly up together, net and all, leaving the hunter running below, and takes them to his old friend Hiranyaka the mouse, who gnaws them free, the king's own cords last, at the king's wish. Ten painted scenes (the ashram frame pictures reused) and a 3½-minute narration in Telugu: Achernar tells it, with voices for Vishnusharma, the prince, the dove king, the young doves, the hunter and the mouse. Staged with something moving in every scene: leaves, river water, the lamp's flame and glow, and the camera on the dove king's and the mouse's lines. As the flock lifts the net into the sky, the doves, the net and the hunter drift against the forest (depth).
- Hiranyaka the mouse and Chitragriva the dove king are kept as characters, for Panchatantra stories to come (Hiranyaka is back in Four Friends).

## 0.30.0 (2026-12-19): the seventeenth story, The Ghost at the Ferry

- Revu Deyyam (The Ghost at the Ferry), an original village tale: after a summer storm, a lamp swings in the middle of the Godavari every night, and Lankapalem decides it is the ferry ghost. Kanakam, the boatman's eleven-year-old daughter, notices that it swings three times and stops, every time ("ghosts can't count"), and that old Subbayya Tata, who grows watermelons on the sandbank, hasn't been seen since the storm. She rows out with her father Rangayya and finds him stranded there. Eight painted scenes and a 3½-minute narration in Telugu: Achernar tells it, with voices for Kanakam, Rangayya, Subbayya and the villagers. Staged with something moving in every scene: lantern and lamp flames with their glow, the river's shimmer, palm and banyan leaves, dawn, and the camera on Kanakam's and Subbayya's lines. At the sandbank, the figure by the lantern is a black shadow until Subbayya speaks, when the picture fades to the old man himself (a beat).
- Kanakam and Rangayya are kept as characters, for village stories to come.

## 0.29.1 (2026-12-19): the series name on every YouTube cover

- A YouTube cover with a long English title used to drop "A Tenali Ramakrishna tale" (or "A Panchatantra tale") from its band. Now the series name goes on a second line instead, so every cover says which series it belongs to. The Cat That Wouldn't Drink Milk is the first with it.

## 0.29.0 (2026-12-19): the sixteenth story, Tenali 3

- Paalu Taagani Pilli (The Cat That Wouldn't Drink Milk), Tenali Ramakrishna part 3: rats overrun Vijayanagara, so King Krishnadevaraya gives every house a cat, and a cow to keep it in milk. Ramakrishna's kitten burns its nose on hot milk and never touches milk again, so the milk goes to Ramakrishna and Kamala and the cat lives on rats, while everyone else's cats grow fat and lazy. When the king calls the cats to court, Tathacharya laughs at the one thin cat, until a bowl of milk sends it up a pillar and a rat runs across the hall. Eight painted scenes and a 3¼-minute narration in Telugu: Achernar tells it, with voices for Tenali, Kamala, Tathacharya and the king. Staged with something moving in most scenes: stove flames and steam, a lamp's glow, cloth, leaves, the milk's shimmer and the camera on the words.
- The cat is kept as a character, for Tenali stories to come.

## 0.28.1 (2026-12-19): livelier stories

- New stories are staged with something moving in most scenes (flames, water, smoke, leaves, cloth, light or a camera push on the words), not just a few: the draft check no longer asks for most scenes to be still. Still nothing moves a face, mouth or limb.

## 0.28.0 (2026-12-19): a second picture for the key moment, and depth

- A scene can now change at its key moment: the same painting with one change, such as a face breaking into a grin, fades in (or out) on the line. The Thieves Who Watered the Garden tries it: the thieves grin as the trunk's lid lifts, and their grins fade as the bricks are found.
- Depth: in a wide outdoor scene, the people can be lifted off the background so they drift very slightly against it as the camera moves. The same story tries it as the thieves run off past Tenali.
- Both are on the site and in the YouTube video. With reduced motion, the changed picture appears with a cut and nothing drifts.
- Both are kept for special stories, not every one. Each costs about 5p of Gemini a scene (`pnpm story beat`, `pnpm story depth`).

## 0.27.0 (2026-12-19): small life in the paintings, and the light

- A scene can now have one or two small things that really move: a flame that flickers, water that shimmers, smoke that drifts up, leaves or cloth that sway. The painting's own pixels bend a little inside a soft-edged box, so nothing new is painted in, and no face, hand or body ever moves.
- Light over a scene: a lamp's warm light that breathes, dusk or dawn creeping in, a single lightning flash on a line, a shadow passing a doorway.
- The Ghost in the Tamarind Tree is the first story staged this way: the ghost's sheet ripples in the tree while the lantern glows, the brass lamp's flames flicker as Ammulu asks Tata her question, her clay lamp flickers by the dhoti swaying on the branch, and a torch burns on the way up the hill. Most scenes stay still.
- The YouTube videos get the same, drawn from the paintings themselves.
- With reduced motion, none of it moves.

## 0.26.0 (2026-12-19): softer changes between pictures, and the weather on YouTube

- Pictures now crossfade into each other over about half a second, on the story's clock, so jumping or pausing mid-change stays in step. Where a story jumps in time or place, it fades through black instead: The Leaky Pot does this at "A week went by".
- The camera can follow the words: a scene can hold wide, then push gently towards whoever speaks as their line starts. The Leaky Pot moves in on Veerayya Tata as he says "Wait and see".
- The weather on the YouTube videos is now the site's own: the rain, fireflies, lamp glow, dust, sparkles, petals, kite and lightning are drawn by the same code, frame by frame, and fade with their pictures. The videos have the same crossfades and camera too.
- With reduced motion, the pictures change with a plain cut, as before, and nothing else moves.
- Behind the scenes: the camera and fades live in `src/motion.js` and the weather in `src/fx.js`, shared by the page and the video tool; a draft scene can say `cut: black` and `move: <who> scale x y`, and `pnpm story stage <id>` restages a story without recording it again.

## 0.25.0 (2026-12-19): most popular first

- All stories can be sorted "Most popular": the most-listened stories first, from the listen counts the cards already show (newest first among stories with the same count). It is offered once the counts have loaded, so it never shows an empty ranking.

## 0.24.0 (2026-12-19): all the stories on one page, and search

- A new "All stories" page (`/all/`): every story as a card, newest first, with a search box, a sort (newest, oldest, shortest, A to Z) and filters for theme, series and length. The choices stay in the page's address, so a filtered list can be shared.
- Search runs on your device as you type; nothing is sent anywhere. It looks at the titles in Telugu, English letters and English, the summary, the place, the people in the story, and its series and themes, and is forgiving about spelling: "tenali", "thenaali" and "తెనాలి" find the same stories.
- A search button on the home page, an "All 15 stories" link at the start of the quick links, and "Home" and "All stories" at the top of every page.

## 0.23.1 (2026-12-19): a new look for the YouTube covers

- Behind the scenes: the YouTube cover's English line sits a little lower, clear of a stacked letter such as the ధ in అబద్ధాల, and a draft's `coverEn:` can move it down onto a dark band, into a quiet part of a busy picture. The Crane's Sweet Lies uses it, so the English title sits in the empty sand rather than over the crane.
- The YouTube covers take the owner's look: the Telugu title large and bold (Noto Sans Telugu Bold) at the top left with a dark outline, the English title on a deep-red band with a gold edge, and a bigger channel badge. Covers already on YouTube keep theirs.
- `pnpm story youtube <id> --picture=<file>` uploads a cover the owner made instead of drawing one. The Crane's Sweet Lies goes up with the owner's own.
- A series story's cover names its series: "A Panchatantra tale" or "A Tenali Ramakrishna tale", in place of "A classic Telugu tale".

## 0.23.0 (2026-12-19): the fifteenth story, Panchatantra 4

- Abaddhaala Konga (The Crane's Sweet Lies), Panchatantra part 4: the morning after the lion and the hare, the youngest prince asks Vishnusharma whether everyone who speaks sweetly is good. So he tells of an old crane, too old to catch fish, who stands sadly by a lotus lake and tells the fish that no rain will fall for twelve years. He sweetly offers to carry them, one a day, to a great lake beyond the hill, until the crab rides along, holding tight round his neck, and looks down. Eight painted scenes (the ashram opening and close reused from Kaaki Gudlagooba) and a 3¼-minute narration in Telugu: Achernar tells it, with voices for Vishnusharma, the prince, the crane, the crab and the fish.

## 0.22.0 (2026-12-18): the fourteenth story

- Illarikam Alludu (The Lazy Son-in-Law): in Kothapalli, Gopalam marries Sita, moves into her father's house and decides that a son-in-law is a guest, and guests don't work. While Narasayya sweats in the paddy, his son-in-law snores on the veranda cot ("no son-in-law came to our house; a cot with a moustache came!"). So Sita starts serving the meals: hills of rice and ghee for those who hold the plough, and one polite spoonful for the guest. Seven painted scenes and a 3-minute narration in Telugu: Achernar tells it, with voices for Gopalam, Sita and Narasayya.

## 0.21.0 (2026-12-18): the thirteenth story, Tenali 2

- Totaku Neellu Posina Dongalu (The Thieves Who Watered the Garden), Tenali Ramakrishna part 2: in a scorching summer Ramakrishna's garden is dying and his well is too deep to draw by hand, until he spots two thieves hiding by his house. He tells his wife Kamala, loudly, by the open window, that their jewels are going down the well in the old iron trunk, and the thieves spend all night emptying it while he quietly steers the water to his brinjals, okra and jasmine. Eight painted scenes and a 3-minute narration in Telugu: Achernar tells it, with voices for Tenali, Kamala, the thieves and King Krishnadevaraya.
- Kamala and the two thieves are kept as characters, for Tenali stories to come.

## 0.20.0 (2026-12-18): Panchatantra covers from the tale itself

- A story can name a cover scene, the picture that stands for it: its card, the home page's newest story, its link preview, the lock screen and its YouTube thumbnail. The Panchatantra stories now show their tales, not the ashram that opens every one: the frog king riding the snake (The Frogs Who Rode the Snake), the old crow swooping in on the owl's crowning (Why the Crows and the Owls Became Enemies), and the hare leading the lion to the well (The Lion and the Clever Hare). A test holds every Panchatantra story to a cover from inside the tale.
- Behind the scenes: `cover:` in a draft, used by `pnpm story youtube` as the thumbnail, and `pnpm story youtube <id> --thumbnail` gives an uploaded story a new thumbnail from it, on the owner's yes (50 units).

## 0.19.0 (2026-12-18): the twelfth story, Panchatantra 3

- Simham, Kundelu (The Lion and the Clever Hare), Panchatantra part 3: the morning after the crows and the owls, the youngest prince asks Vishnusharma whether the strongest always wins. So he tells of Bhasuraka, a lion with plenty of strength and little kindness, whom the frightened animals promise one of their own each day. When the little hare's turn comes it takes its time, peeps into an old well on the way, and arrives late with a tale of another lion who calls himself king of the forest, hiding in a stone fort. Ten painted scenes (the ashram opening and close reused from Kaaki Gudlagooba) and a 3¼-minute narration in Telugu: Achernar tells it, with voices for Vishnusharma, the prince, the lion, the hare and the old doe.
- It links to its video on YouTube ("▶ Watch on YouTube" on its page and its card).
- The lion Bhasuraka and the silver-grey hare are kept as characters, for Panchatantra tales to come.

## 0.18.1 (2026-12-18): Sankranti Kites on YouTube, and Telugu in the YouTube descriptions

- Sankranti Kites links to its video on YouTube ("▶ Watch on YouTube" on its page and its card).
- Behind the scenes: a story's YouTube description is in Telugu as well as English, on the owner's word (it's a Telugu stories channel): it opens with the Telugu title and the story's first sentences, and gives the moral, the links, the captions note, the channel's blurb and the credits in Telugu with the English under each. `pnpm story youtube <id> --update` brings an uploaded story's title, description and tags up to date (50 units), with the same look-then-confirm as an upload.

## 0.18.0 (2026-12-18): the eleventh story, and the first for the Festivals shelf

- Sankranti Gaalipataalu (Sankranti Kites): in Mamidipalle, Ramayya and Somayya haven't spoken for ten years, ever since they quarrelled over whose were the pods of the drumstick tree on the wall between their houses. At Sankranti each father sends his child up to the roof to cut down the other's kite, until the two strings tangle and both kites land in that very tree. Chinni and Bujji climb up and undo the knot instead of cutting it: "nobody has undone our fathers' knot in ten years; at least we can undo this one." Seven painted scenes and a 3-minute narration in Telugu: Achernar tells it, with voices for Chinni, Bujji and the two fathers.
- Chinni and Bujji are kept as characters, for village tales to come.

## 0.17.1 (2026-12-18): Tenali 1 on YouTube

- How Tenali Came to the Court links to its video on YouTube ("▶ Watch on YouTube" on its page and its card).

## 0.17.0 (2026-12-18): the tenth story, and Tenali Ramakrishna's first

- Rayala Sabhalo Ramakrishna (How Tenali Came to the Court), Tenali Ramakrishna part 1: Ramakrishna, a poor young poet from Tenali, walks all the way to Vijayanagara on the royal priest Tathacharya's promise, only to find the priest's door shut day after day. He talks his way past the palace guard in Tathacharya's own name, and when the priest tells the court that everything is illusion, Ramakrishna pulls his banana leaf away at lunch: "the food is maya, and so is your hunger." Ten painted scenes and a 4-minute narration in Telugu, with voices for Ramakrishna, King Krishnadevaraya, Tathacharya, the servant and the guard.
- The first story told by a new narrator, Achernar, a softer, younger voice than Kore, on the owner's choice. The pictures are brighter and more comic than the village tales, for the Tenali stories' wit.
- Tenali, the King and Tathacharya are kept as characters, for the Tenali stories to come.

## 0.16.0 (2026-12-17): a privacy page, and uploads to YouTube

- A Privacy page (`/privacy/`), linked from every footer and the About page: what the site keeps (almost nothing) and how Kathalu's YouTube uploads use Google's YouTube API Services, with links to YouTube's terms and Google's privacy policy.
- Behind the scenes: `pnpm story youtube <id>` shows a story's YouTube title, description, tags, cover (a painting with the title and the channel's name, Telugu Kathala Mandapam) and captions, and uploads it, private, only with the code the owner said yes to. No money and no Gemini credit; about a fifth of YouTube's free daily API allowance a story.

## 0.15.0 (2026-12-17): the ninth story, a couple and their little hotel

- Gowri Hotel (Gowri's Hotel): newly married Subbayya and Gowri open a little palm-thatched eatery by the ferry landing at Revupalem on the Godavari, and Gowri puts out a clay pot of cool vetiver water, free for anyone, while the big hotel across the path asks a coin even for water. In the summer heat the thirsty travellers drink at her pot and come in for her pesarattu, until Subbayya, left alone for a day, puts a price on the water. Six painted scenes and a 2¾-minute narration in Telugu: Kore tells it, with voices for Subbayya, Gowri, Kantayya and the travellers.

## 0.14.0 (2026-12-16): the eighth story, back to the village

- Kobbarikaayala Lekka (The Coconut Count): in Pachalanka, a green island village of coconut groves and canals in the Godavari, nobody has ever learned to count, and a smooth-talking trader buys the harvest with a sing-song count, two coconuts to every number, until nine-year-old Seethalu, fresh from the new school under the neem tree, drops one tamarind seed in her lap for every coconut. Twelve painted scenes and a 4½-minute narration in Telugu: Kore tells it, with voices for Seethalu, her grandfather Appanna Tata, Kotayya Shetti, Rao Mastaru and the villagers.
- An original village tale, told the new way: every voiced line plays in one piece, with any "how it was said" before it.

## 0.13.1 (2026-12-16): Panchatantra 2 on YouTube

- Why the Crows and the Owls Became Enemies links to its video on YouTube ("▶ Watch on YouTube" on its page and its card), the first story with moving pictures: each painting animated, with the narration and captions as on the page.

## 0.13.0 (2026-12-16): the seventh story, Panchatantra part 2

- Kaakulakoo Gudlagoobalakoo Paga Enduku? (Why the Crows and the Owls Became Enemies), Panchatantra part 2: the morning after part 1, the princes ask how the crows' war began, and Vishnusharma tells of the day the birds, tired of a king who never looked after them, nearly crowned the owl Arimardana, until the old crow Sthirajivi stopped them with the tale of a little hare who sent a herd of elephants away in the Moon's name. Fifteen painted scenes and a 4-minute narration in Telugu: Kore tells it, with the same voices as part 1 for Vishnusharma, the youngest prince and Sthirajivi, and new ones for the owl, the hare and the elephant king.
- Each level has its own look again: the ashram in warm gold, the birds' council in a cool rose-and-grey dawn, and the hares' tale in moonlit silver and deep night blue.
- The owl Arimardana is kept as a character, for the owls' later stories.

## 0.12.2 (2026-12-16): the frogs' story, told without the stops

- The Frogs Who Rode the Snake is re-recorded in eight scenes so each speaker's line plays in one piece: no more "మహారాజా," అన్నాడు, "…" breaking up a voice. Where a line needs telling how it is said, the narrator says it first ("పాము నీరసంగా అంది, …"). The Telugu and English text and the captions follow.
- Scene 8's picture (the crow king hugging Sthirajivi) is repainted with only the crows: the first had a snake and frogs at its edges.
- Behind the scenes: this is now the rule for every story with voices, and `pnpm story check` warns of a speech tag after a voiced quote.

## 0.12.1 (2026-12-16): Share and listens where you can see them

- **Share** is now in the row of buttons right under the player, next to "Listen only", instead of at the foot of the page among the theme tags.
- **Listen counts** show from a story's first listen ("1 listen", "4 listens"), on its cards and its title card, not only from ten.

## 0.12.0 (2026-12-16): the sixth story, and the first Panchatantra

- Paamu Veepupai Ooregina Kappalu (The Frogs Who Rode the Snake), Panchatantra part 1: the teacher Vishnusharma tells three bored princes of the old crow Sthirajivi, who won the crows' war against the owls by bearing shame, and Sthirajivi tells his king of the old snake who gave the frog king rides round the pond until no frogs were left. Sixteen painted scenes and a 5⅓-minute narration in Telugu: Kore tells it, with voices for Vishnusharma, the youngest prince, the two crows, the snake, the frog king and the little frog.
- A story inside a story inside a story, and each level has its own look: the teacher's ashram in warm gold, the crows' war in night blue, and the snake's pond in bright green and lotus pink.
- Vishnusharma and the three princes are kept as characters, so they open and close every Panchatantra story to come and look the same each time.

## 0.11.0 (2026-12-16): voices for the people in the story

- **Chillu Kunda is told with voices**: Kore still tells the story, and now the people in it speak for themselves: Veerayya Tata in an old man's voice, the children in a young one, and the worried villagers in theirs. The captions and the story text are the same as before.
- Behind the scenes: a story's draft can mark who says each quote, and the pipeline records each scene with all its speakers in one go (`pnpm story record`). See "With character voices" in `docs/kathalu/making-a-story.md`.

## 0.10.0 (2026-12-16): finding listeners

- **Link previews per story**: share a story on WhatsApp (or anywhere else) and the preview shows that story's own picture and summary, not the same picture for every story. Theme and series pages show their newest story's picture.
- **Share this story**: a button under each player opens the phone's share sheet, or copies the link where there isn't one.
- **A podcast feed**: every story's narration as an episode, newest first, at `kathalu.krishnabuilds.dev/feed.xml`, so a podcast app brings each new story as it comes out. The home page and every footer link to it.
- **About Kathalu**: a page on who makes it, how a story is made (written with an AI assistant and read by a person, a computer-made voice, AI pictures, the motion drawn by the page), and what the site keeps. A way to send a story idea is coming soon.
- **Listen counts**: each story counts how many times it is played (not just opened). The count shows on its cards, the newest-story box and the story's title card once it reaches 10 listens, ready for a "most loved" shelf later. Nothing about who listened is kept, and the footer and About page say so.

## 0.9.0 (2026-12-16): a story pipeline

- Behind the scenes: a new story is now made with a few commands (`pnpm story …`, in `tools/`), from one draft file to the finished story, so a story a week takes an afternoon. Write the draft, the owner reads the Telugu, paint, record, time the captions, assemble, and make the videos. See `docs/kathalu/making-a-story.md`.
- The pictures keep the people the same from scene to scene with a character sheet each, and characters can come back in later stories: Veerayya Tata and the three children of Erramattipalle are kept.
- Each story can be made into a video for YouTube, the pictures moving as on the page with the captions in Telugu and English letters, and a vertical one-minute Short.
- Chillu Kunda's captions were remade with the new tools as the proof: the same sentences and scene times, the captions on average a hundredth of a second from where they were.

## 0.8.0 (2026-12-16): Telugu in English letters

- For children (and grown-ups) who understand Telugu but can't read the script: under each player, choose the words: **తెలుగు**, **తెలుగు + abc** (the Telugu with easy English letters under it, "inta koddi neellato panta ela batukutundi"), or **English**. The captions and the full story text below follow the choice, and the page remembers it on this device, from one story to the next.
- The English letters are made when the site is built, not by any service: no marks over letters, long sounds doubled ("ee", "oo", "aa"), and names spelled as in the English text (Veerayya, Seethamma).
- Each story's header now gives its title in English letters too: "Chillu Kunda · The Leaky Pot".

## 0.7.0 (2026-12-16): bedtime listening

- Lock screen and headphones: each story shows its title and picture on the lock screen, with play, pause, skip a scene back or forward, and seek.
- **Listen only**: the page goes black and the story keeps playing. Tap to see the pictures again.
- **Then another**: a switch that plays the next story when one ends, in the same page, so it carries on with the screen locked. With the screen on there is a short countdown and a "Stop here". It goes through the library once and then stops. Off until you turn it on; the page remembers.
- **Sleep timer**: off, 15, 30 or 45 minutes. The sound fades out over the last half minute (on iPhone it stops without the fade, as Safari doesn't let a page change the volume).
- **Carry on where you stopped**: a story you leave part-way offers "Carry on from 1:23" (or start from the beginning), and the home page shows it at the top.
- What Kathalu remembers (where you stopped, the switch) stays on the device, in the browser's storage; nothing is sent anywhere, and the footer says so.

## 0.6.0 (2026-12-16): a home page that scales

- The home page now opens with the newest story, large, with its date, length, themes and a one-line summary, then a row per theme (Clever, Kindness, Fields and harvests so far), newest first, and quick links to every theme. Each card shows the picture, both titles, the length and the summary.
- A page per theme, such as `/themes/kind/`, and per series, `/series/<id>/`, ready for Tenali Ramakrishna and the Panchatantra; a series appears once its first story is in.
- At the end of a story, a "Next" link on the picture, and "Play another" below the player: the next part of its series or the next one in its theme, and the newest story. Each story page links to its themes.
- Cards load a small picture made at build time, lazily, so the home page stays light as the library grows.
- Each story now has a number, a date, themes and a summary, all checked by the build.

## 0.5.0 (2026-12-13): the fifth story

- Chillu Kunda (The Leaky Pot): in a year with no rain, the old potter Veerayya makes a pot with a hole in it, and the children laugh, until his brinjal patch is the only green one in the village. Six painted scenes and a 1⅔-minute narration in Telugu, the first told with Google's Gemini voice "Kore" rather than ElevenLabs.

## 0.4.0 (2026-12-13): the fourth story

- Pichhuka Moola (The Sparrows' Corner): a farmer's daughter spares one corner of the harvest for a sparrow's nest, and the next year the sparrows save the crop from a swarm of pests. A short one, three painted scenes and a one-minute narration in Telugu (ElevenLabs, voice "Nalini").
- A story of about a minute now says "about 1 minute", not "about 1 minutes".

## 0.3.0 (2026-12-12): the third story

- Isuka Goollu (The Sand Houses): two boyhood friends by the sea, one rich and proud, one poor and kind, and the cyclone that flattens both their houses. Eight painted scenes and a 3½-minute narration in Telugu (ElevenLabs, voice "Nalini"), with lightning in the storm.

## 0.2.0 (2026-12-12): the second story

- Chintachettu Deyyam (The Ghost in the Tamarind Tree): a wailing ghost in the village tamarind tree, a sorcerer selling amulets, and a girl with a clay lamp who goes to look. Eight painted scenes and a 3-minute narration in Telugu (ElevenLabs, voice "Nalini").
- A new weather effect, fireflies, for the night scene on the hill.

## 0.1.0 (2026-12-12): the first story

- Kathalu: Telugu village tales told aloud, at `kathalu.krishnabuilds.dev`.
- Bangaru Cheruvu (The Golden Lake): eight painted scenes, a slow camera and weather over each (heat, lamplight, dust, sun, clouds, rain and lightning, sparkles and an egret, petals and a kite), and a 2½-minute narration in Telugu (ElevenLabs, voice "Nalini").
- Telugu captions follow the voice a sentence at a time, with an English line per scene; the whole story is below the player in Telugu and English, and tapping a picture plays that scene.
- Play and pause, a bar to jump between scenes, Space and the arrow keys; motion is off with reduced motion.
- A home page listing the stories, a 404 page, a sitemap, robots.txt, link-preview tags and image, and JSON-LD.

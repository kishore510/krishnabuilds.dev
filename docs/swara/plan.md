# Swara Slide plan

Swara Slide is a good instrument; the next step is for it to teach people what to play.
One phase per session, each merged and tried on a phone before the next.

## Done

- [x] Keep the screen on while the tanpura, tabla or a recording is running
- [x] Share a take from the phone's share sheet

## Play along with a song (now, before the rest of Teaching)

The owner practises with a second device playing the song. These phases put it all on one.

### Song phase 1: Practise with your own song

- [x] Load a song from the device; it stays in the browser and out of recordings
- [x] Split it into parts while it plays; repeat a part; back, forward, next, previous; slower and faster
- [x] Parts can be named, moved and joined, and are remembered
- [x] The owner tried it on a phone with a screen recording (MP4)
- [x] Keep only the audio when a video is added, to save space (about 3 MB a song, not 90)
- [x] Then add it to the picture guide, and retake the Learn picture

### Song phase 2: Song mode

- [x] Each song remembers its Sa, raag, octave, tanpura, tabla and up to four instruments; a part can have its own instrument and raag
- [x] While a song is open, hide the settings it does not need and show large buttons to switch instrument

### Songs, not recordings, come first

- [x] **Songs** in place of Learn: a song is a setup, with or without a recording, and Learn is a switch inside it
- [x] Built-in songs can be changed (tanpura, Taraf, instruments and so on) and put back
- [ ] Listen, then play: a part plays, then the same length is left silent for the player

### Raag practice

- [x] Aaroh, avroh and signature phrase for Bhupali, Yaman, Durga, Bhairav, Malkauns and Bhairavi, with meend and andolan, at the player's own Sa
- [ ] The owner checks each by ear; then more raags
- [ ] Ear trainer: hear a phrase, choose between two raags, then see the phrase that gives it away

### Raags screen

- [x] Raags under their parent, Hindustani by thaat and Carnatic by melakarta, with search and recent ones; 13 common Carnatic raags added
- [ ] More raags as the owner asks for them

### Find Sa and raag (experimental)

- [x] Find my Sa from two held notes
- [x] Suggest a song's Sa and raag, then try each out loud
- [ ] Try it on the owner's real recordings with known answers; so far it has met two real clips and generated tunes. A performance of Jab Deep Jale Aana (C Yaman) was heard as G Bilawal, which is why both are now offered

### Song phase 3: Song list

- [x] A song list in the app, so a setup is there on every device, and a recording can be added to it
- [ ] Entries, one at a time: the owner names a song or sends a recording, Claude finds or measures the details, the owner confirms, then it is committed
- [x] First two, confirmed by the owner: Maate Mantramu and Vaishnava Jana To, then Tu Hi Re and five Yaman songs
- [ ] The owner's favourite songs with film, Sa, raag, tempo and a short note, for reference. Basic facts only, no notes of the tune
- [x] Say for each whether it was checked by ear or is a best guess

## Teaching (next, in this order)

Lessons, tunes and players' own recordings should share one note player and one format, so build that once.

### Phase 1: Play a tune with the keys lighting up

- [x] A small tune format: when each note starts, its length, pitch from Sa, strength and slides, plus the raag. Times are in ms, not beats, so a tune keeps the feel of the person who played it
- [x] A player that sounds each note and lights its key, in every layout, with pause, repeat and slower/faster
- [x] A **Learn** button with three starter tunes: a Sa Re Ga Ma pattern, Twinkle Twinkle and Vaishnava Jana To (the owner's pick)
- [x] Vaishnava Jana To, from the owner's own playing on Swara Slide (sent with Copy notes)
- [x] The owner listened to the tune and approved it

### Phase 2: Now you try

- [ ] The next key lights up and the tune waits until it is played
- [ ] Learn a line at a time, then the whole tune
- [ ] Encouragement, not scores, to begin with

### Phase 3: A small library of famous tunes

- [x] Samaja Vara Gamana (Tyagaraja): pallavi and anupallavi. Charanam still to add, and gamakas are not written in
- [ ] About ten tunes, easy to hard, in English and Telugu
- [ ] Candidates: more Sa Re Ga Ma practice patterns (sarali varisai), Raghupati Raghava, Ode to Joy, Jingle Bells, Happy Birthday
- [ ] Only traditional or out-of-copyright tunes, each one's status checked before it is added. No film songs without permission
- [ ] Someone who knows each tune checks the notes by ear

### Phase 4: Save and share your own notes

- [x] Record the notes as well as the sound, slides and gamak included (**Copy notes** on a take; also how the owner sends in tunes for the library)
- [ ] Play those notes back with the keys lighting up
- [ ] Name takes and keep them on the device
- [ ] Share one as a link that opens Swara Slide and plays it. Keep the notes inside the link, so there are no accounts and nothing is stored on a server; limit the length to suit
- [ ] Treat a shared link as untrusted: check every value, and show any name as plain text
- [ ] "Now you try" works on shared tunes too

### Phase 5: Raags that are more than scales

Several raags have the same notes today: Bageshri, Bhimpalasi and Kafi; Asavari and Darbari Kanada; Bihag and Kedar; Des and Khamaj.

- [ ] The way up and down (aroha, avaroha), and the two main notes marked on the keys
- [ ] One or two signature phrases each, using the Phase 1 player
- [ ] Start with five or six raags, checked by someone trained

## Backlog (no order yet)

- [ ] Improve the violin: the owner finds it needs work (its own session)
- [ ] Work offline (service worker)
- [ ] Pure tuning against the tanpura, and finer notes such as Darbari's low Ga
- [ ] Loop a take and play over it
- [ ] Computer keyboard and MIDI keyboard
- [ ] Larger keys when the phone is upright
- [ ] Tune the tanpura, tabla and instrument tones by ear

## Checks with people

- [ ] Watch two or three people use it, including a trained musician and a beginner
- [ ] A native speaker checks the Telugu

## Holding back for now

- Themes and more instruments: they add choice, not help.
- Native Android app (Kotlin screen, C++ audio with Oboe): only if the delay on real phones is too high.

# Story Maps backlog

What to build next, and what is built. The `new-story-map` skill updates this file with every story: it moves the story from **Next** to the top of **Built**. `test/manifest.test.js` fails if a built story is missing from **Built** or still listed under **Next**.

To change the plan, edit **Next**: the order is the order to build in.

## Next

The Indian Chronicles are complete.

Every subject now has a story. Lives to add, in this order:

- Adi Shankaracharya (`south-asia`: Kaladi to Kashi, the four mathas, Kedarnath; dates disputed, label tradition as tradition)
- Ramakrishna Paramahamsa (`south-asia`: Kamarpukur and Dakshineswar)
- Swami Vivekananda (`world`: the wandering years in India, Chicago 1893, Belur Math)
- Einstein (`europe`)

Biology and Medicine now has The Gene and fits the `world` map; Smallpox, from variolation to eradication, is the remaining biology story.

Suggested after those. These fit a map that already exists, so each is one session:

- The Hittites (`near-east`)
- Teotihuacan and the Toltecs (`mesoamerica`)
- The Mongol Empire (`world`)

These need a new map first, which is its own piece of work and its own PR:

- China, Qin to Qing (an East Asia map; also serves Korea and Japan)
- The Inca and the Andes (an Andes map)
- The Khmer, Srivijaya and Majapahit (a Southeast Asia map)
- Mali, Ghana and Songhai (a West Africa map)

### Wars and Campaigns

A war goes here when it is the subject of its story; a battle that is one chapter of a dynasty stays in that dynasty's story. In this order:

1. The Crusades (`mediterranean` or `near-east`)
2. The Seven Years' War (`world`: Plassey, Quebec, Europe)
3. The Boer Wars (needs a southern Africa map first; its own PR. The map also serves the Zulu War and Great Zimbabwe)

Then, on maps that already exist (one session each):

- The Anglo-Mysore Wars (`south-asia`; check the overlap with Hyder Ali and Tipu Sultan first)
- The Anglo-Sikh Wars (`south-asia`)
- The Revolt of 1857 (`south-asia`; partly told in Company, Crown and Freedom)
- The Indo-Pakistani Wars, 1947, 1965 and 1971 (`south-asia`)
- The Peloponnesian War (`mediterranean`)
- The Punic Wars and Hannibal (`mediterranean`; overlaps The Roman Republic)
- The Hundred Years' War (`europe`)
- The Thirty Years' War (`europe`)
- The Crimean War (`mediterranean`)
- The Spanish Civil War (`europe`)
- The Arab–Israeli Wars (`near-east`; sensitive, source carefully)
- The Iran–Iraq War (`near-east`)
- The Gulf Wars, 1991 and 2003 (`near-east`)
- The Cold War (`world`)

And once their map exists:

- The Vietnam War and the French Indochina War (Southeast Asia map)
- The Korean War; the Opium Wars, Sino-Japanese Wars and Chinese Civil War (East Asia map)
- The Zulu War and the Scramble for Africa (southern Africa or Africa map)
- The American War of Independence and the American Civil War; the Mexican–American War (a North America map)
- The Spanish conquest of the Inca (Andes map)
- The Falklands War (a South Atlantic map, or try `world`)
- The Russian Civil War and the Soviet–Afghan War (a Russia and Central Asia map)

The Mongol conquests are The Mongol Empire, above.

### Exploring the Solar System (Universe)

A series in the Universe subject, one story per world and the missions sent to it, following The Voyager Probes. The series is complete with Missions to the Sun.

Uranus and Neptune have had one visitor, Voyager 2, so they stay in The Voyager Probes. The Mars map came from MOLA heights on NASA's Mars Global Surveyor and the USGS gazetteer (see `README.md`). The Moon's came from NASA LRO's LROC mare boundaries and the USGS gazetteer (see `README.md`). The Jupiter map is a hand-drawn distance diagram (`basemaps/jupiter-system.json`): Jupiter to scale, then a logarithmic scale out from its cloud tops. The Saturn map is a hand-drawn distance diagram (`basemaps/saturn-system.json`) in the same style, with an enlarged Titan globe.

## Built

- Keeping Time (`keeping-time`), 2026-11-30
- Missions to the Sun (`sun-missions`), 2026-11-24
Newest first.

- Saturn and Titan (`saturn-titan`), 2026-11-23
- Missions to Jupiter (`jupiter-missions`), 2026-11-23
- The Napoleonic Wars (`napoleonic-wars`), 2026-11-23
- The Three Battles of Panipat (`panipat`), 2026-11-23
- The Second World War (`second-world-war`), 2026-11-23
- The First World War (`first-world-war`), 2026-11-23
- Missions to Mercury (`mercury-missions`), 2026-11-23
- Pluto and the Kuiper Belt (`pluto`), 2026-11-23
- Asteroids and Comets (`asteroids-comets`), 2026-11-23
- The Safavid Empire (`safavid`), 2026-11-22
- The First Caliphates (`caliphates`), 2026-11-22
- The Sasanian Empire (`sasanian`), 2026-11-22
- The Parthian Empire (`parthian`), 2026-11-22
- The Seleucid Empire (`seleucid`), 2026-11-22
- Missions to Venus (`venus-missions`), 2026-11-22
- Missions to Mars (`mars-missions`), 2026-11-22
- Missions to the Moon (`moon-missions`), 2026-11-22
- The Voyager Probes (`voyager`), 2026-11-22
- The Partition of India (`partition`), 2026-11-22
- Ashoka (`ashoka`), 2026-11-22
- The Ahom Kingdom (`ahom`), 2026-11-22
- The Sikh Empire (`sikh-empire`), 2026-11-22
- The Nayakas of Madurai (`nayaka-madurai`), 2026-11-22
- The Deccan Sultanates (`deccan-sultanates`), 2026-11-22
- The Later Pandyas (`pandya-later`), 2026-11-22
- The Yadavas of Devagiri (`yadava`), 2026-11-22
- The Hoysalas (`hoysala`), 2026-11-22
- The Gurjara-Pratiharas (`pratihara`), 2026-11-22
- The Pala Empire (`pala`), 2026-11-22
- The Chalukyas and Rashtrakutas (`chalukya-rashtrakuta`), 2026-11-22
- The Holy Roman Empire (`holy-roman-empire`), 2026-11-17
- The Roman Empire (`roman-empire`), 2026-11-17
- The Roman Republic (`roman-republic`), 2026-11-17
- The Gene (`the-gene`), 2026-11-17
- The Kakatiyas (`kakatiya`), 2026-11-16
- The Eastern Chalukyas of Vengi (`eastern-chalukya`), 2026-11-16
- The Vishnukundins (`vishnukundin`), 2026-11-16
- The Ikshvakus (`ikshvaku`), 2026-11-16
- The Portuguese Empire (`portuguese-empire`), 2026-11-14
- Life on Earth (`life-on-earth`), 2026-11-14
- The Making of Earth (`making-of-earth`), 2026-11-14
- Greek Philosophy (`greek-philosophy`), 2026-11-14
- Indian Philosophy (`indian-philosophy`), 2026-11-14
- The Eastern Gangas (`eastern-ganga`), 2026-11-14
- Charles Darwin (`darwin`), 2026-11-14
- Mahatma Gandhi (`gandhi`), 2026-11-14
- The Byzantine Empire (`byzantine`), 2026-11-14
- The Sun at the Centre (`sun-at-centre`), 2026-11-14
- The Journey of Zero (`zero`), 2026-11-14
- The Hunt for the Elements (`elements`), 2026-11-14
- Yellapragada Subbarow (`subbarow`), 2026-11-14
- Plato (`plato`), 2026-11-14
- Building Molecules (`building-molecules`), 2026-11-14
- Aristotle (`aristotle`), 2026-11-14
- Socrates (`socrates`), 2026-11-14
- Minoan Crete (`minoan`), 2026-11-14
- The Odyssey (`odyssey`), 2026-11-14
- The Iliad (`iliad`), 2026-11-14
- Hyder Ali and Tipu Sultan (`mysore`), 2026-11-14
- The Spanish Empire (`spanish-empire`), 2026-11-13
- Radioactivity (`radioactivity`), 2026-11-13
- The Big Bang (`big-bang`), 2026-11-13
- Marie Curie (`marie-curie`), 2026-11-13
- Harsha’s Empire (`harsha`), 2026-11-13
- The Silk Road (`silk-road`), 2026-11-13
- The Vakataka Dynasty (`vakataka`), 2026-11-13
- The Pallavas (`pallava`), 2026-11-13
- The Kushan Empire (`kushan`), 2026-11-13
- The Kalinga War (`kalinga`), 2026-11-13
- The Shunga Dynasty (`shunga`), 2026-11-13
- The Mahajanapadas and the Buddha (`mahajanapadas`), 2026-11-13
- The Marathas (`marathas`), 2026-11-12
- The Delhi Sultanate (`delhi-sultanate`), 2026-11-12
- The Mughal Empire (`mughal`), 2026-11-12
- Greece and Persia (`greece-persia`), 2026-11-12
- The Churning of the Ocean (`samudra-manthan`), 2026-11-12
- The Life of Krishna (`krishna`), 2026-11-12
- The Gupta Empire (`gupta`), 2026-11-12
- The Satavahanas (`satavahana`), 2026-11-12
- The Mahabharata (`mahabharata`), 2026-11-12
- The Three Crowned Kings (`three-crowned-kings`), 2026-11-12
- The Chola Empire (`chola`), 2026-11-12
- The Maya (`maya`), 2026-11-12
- The Aztec Empire (`aztec`), 2026-11-12
- The Nanda Dynasty (`nanda`), 2026-11-12
- The Vedic Age (`vedic`), 2026-11-12
- Pharaonic Egypt (`egypt`), 2026-11-12
- The Vijayanagara Empire (`vijayanagara`), 2026-11-12
- Mesopotamia (`mesopotamia`), 2026-11-11
- The Indus Cities (`indus`), 2026-11-11
- The Maurya Empire (`maurya`), 2026-11-09
- The British Empire (`british-empire`), 2026-11-09
- Company, Crown and Freedom (`company-crown-freedom`), 2026-11-09
- Rama’s Journey (`ramayana`), 2026-11-08

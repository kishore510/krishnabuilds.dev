# Changelog

## 0.123.0

- New story map in Lives: Adi Shankaracharya. His life as tradition tells it, from Kaladi on the Periyar and his teacher on the Narmada through Kashi, the debates at Prayag and Mahishmati, the four seats at Sringeri, Puri, Dwarka and Jyotirmath and the throne of wisdom in Kashmir to Kedarnath, then Vidyaranya and the Statue of Oneness. 16 chapters on the `south-asia` basemap, 6 people cards, no new glyphs; tagged Tradition, with the commentaries, the 1346 grant and the modern chapters tagged History.
- Catalogue: the Shankara entry is now Adi Shankaracharya and opens this story instead of The Indian Philosophy story.
- Backlog: Adi Shankaracharya moves to Built.

## 0.122.0

- New story map in Invention, the first in that subject: Keeping Time. How people measured the hours and counted the years, from Babylon’s sixties and Egypt’s 24 hours through the zero line at Ujjain, Su Song’s clock tower, the first town clocks, Jai Singh’s observatories and Harrison’s sea clocks, to Greenwich in 1884, Indian Standard Time and the atomic second. 16 chapters on the `world` basemap, 5 people cards, no new glyphs.
- Catalogue: a new Keeping time entry opens the story; new Varahamihira, Su Song, Sawai Jai Singh II, John Harrison, International Meridian Conference and Indian Standard Time entries open it at chapters 6, 8, 10, 11, 13 and 14.
- The Journey of Zero's end card now offers Keeping Time in place of The Sun at the Centre, which Keeping Time offers instead.
- Backlog: Invention now has a story; Keeping Time moves to Built.

## 0.121.0

- End card: "Follow another story" now also counts stories that name each other in their cards: 3 mentions or more, including short names such as "Chola" or "Mughal" on the same shelf. So The Maurya Empire now leads to Ashoka, and The Spanish Empire to the Aztec Empire. The ranking moved to `scripts/next.mjs`. The same picks are the first Related links on each story page and `/read/` page.
- `manifest.json`: an optional `next` on a story names one or two stories its end card offers first. 46 stories set it, where the rules picked poorly (Marie Curie → Radioactivity, Pala → Gurjara-Pratiharas, Maya → Aztec Empire) or to give a story its first link from another (Ahom Kingdom, Sikh Empire, Nayakas of Madurai, Yellapragada Subbarow and others).
- `pnpm story:check` prints what a story's end card offers and which stories offer it, and warns when either is weak. `test/next.test.js` fails when a story is offered only for sharing a shelf, or when no other story offers a built story. The new-story-map skill now reviews these links.
- End card: "Around this story" lists empires of the same years only for stories on the Humankind shelf. A Nature or Science story keeps its own entries, so Missions to the Moon no longer shows the Portuguese Empire.

## 0.120.1

- End card: “Follow another story” now stays on the reader’s subject. It offers stories from the same section first, or from the same shelf when they sit next to this story on the timeline or share its years; then the rest of the shelf; then other shelves. Before, it ranked only by shared years, so Missions to the Moon offered the Portuguese and British Empires, and The Gene offered the Roman Republic.

## 0.120.0

- New story map in Universe: Missions to the Sun. From the Helios probes inside Mercury’s orbit and Ulysses over the Sun’s poles through SOHO and Genesis at L1, to Parker Solar Probe’s Venus passes and dives through the corona, Solar Orbiter at the poles and India’s Aditya-L1. 13 chapters on the `solar-system` sky basemap (the closest passes and L1 drawn off scale, and a spot above the Sun standing for its poles), 1 people card (Parker), no new glyphs.
- Catalogue: a new Missions to the Sun entry opens the story; new Ulysses, SOHO, Parker Solar Probe and Aditya-L1 entries open it at chapters 2, 4, 9 and 12.
- Backlog: the Exploring the Solar System series is complete; Missions to the Sun moves to Built.

## 0.119.0

- New story map in Universe: Saturn and Titan. From Pioneer 11 and the Voyagers through Cassini’s 13 years in orbit, Huygens’ landing on Titan, the jets of Enceladus and the seas of Titan, to Cassini’s dives inside the rings and the Dragonfly drone planned for Titan. 14 chapters on a new `saturn-system` sky basemap (Saturn and its main rings to scale with the polar hexagon, the moons from Mimas to Phoebe on a logarithmic distance scale, the E ring, the magnetosphere’s edge and an enlarged Titan globe with its northern seas and dune fields), 3 people cards (Huygens, Cassini, Porco), no new glyphs. `CLAUDE.md` now lists `saturn-system.json`.
- Catalogue: a new Saturn and Titan entry opens the story; new Cassini–Huygens, The Huygens landing, The jets of Enceladus, The seas of Titan and Dragonfly entries open it at chapters 4, 5, 6, 7 and 14, and new Christiaan Huygens and Giovanni Domenico Cassini person entries at chapters 5 and 4.
- Backlog: Saturn and Titan moves to Built; Missions to the Sun is now first in the Exploring the Solar System series.

## 0.118.0

- New story map in Universe: Missions to Jupiter. From the Pioneer and Voyager flybys and Io’s volcanoes through Galileo’s probe and Europa’s hidden ocean to Juno at the poles, and JUICE and Europa Clipper on their way to the icy moons. 14 chapters on a new `jupiter-system` sky basemap (Jupiter to scale with its bands and the Great Red Spot, rings, the Galilean moons, the Io torus, outer moons and the magnetosphere’s edge, on a logarithmic distance scale), 2 people cards (Morabito, Kivelson), no new glyphs.
- Catalogue: a new Missions to Jupiter entry opens the story; new Comet Shoemaker–Levy 9, Galileo at Jupiter, Juno, JUICE and Europa Clipper entries open it at chapters 4, 5, 10, 13 and 14.
- Backlog: Missions to the Sun joins the Exploring the Solar System series, after Saturn and Titan.

## 0.117.0

- Every story now has a text page at `/<story>/read/`: the whole story, chapter by chapter, with each chapter's date, source, native name and a link to open it on the map, then the people cards, the story's note and related links. It is linked from the open story sheet (“Read the whole story as text”), the end card (“Read as text”) and the story's catalogue pages, and is listed in the sitemap.
- Search: the hidden copy of each story on its map page is now shorter: the title, description, chapter titles, a link to the text page and the related links. The full text lives on the text page, so the two pages don't carry the same text.

## 0.116.1

- Search: the hidden text copy of each story, for crawlers, now titles itself with an `<h2>` so each story page has one `<h1>`, and ends with plain links to the story’s subject page, its catalogue pages, the stories offered at its end and related entries, so crawlers find them without running scripts. The links skip keyboard focus. Nothing on screen changes.

## 0.116.0

- New story map in Wars and Campaigns: The Napoleonic Wars. From the siege of Toulon in 1793 through the army of Italy, Egypt and Acre, the coup of Brumaire, Marengo, the coronation, Trafalgar, Austerlitz, Jena, Tilsit, the rising in Madrid, Wagram, the Lines of Torres Vedras, the crossing of the Niemen, Borodino, Moscow and the Berezina, Leipzig, the abdication and Elba, the Hundred Days and Waterloo, to the Congress of Vienna, St Helena and the return of the ashes. 25 chapters on the `mediterranean` basemap, a Powers layer (France, the French client states, Britain, Spain, Austria, Prussia, Russia and the Ottoman Empire), 8 people cards, native names in French, Italian, Arabic, Spanish, Czech, German, Russian and Portuguese, no new glyphs.
- Catalogue: a new Napoleonic Wars entry opens the story; the Napoleonic French Empire entry now opens it at chapter 7.

## 0.115.0

- New story map in Wars and Campaigns: The Three Battles of Panipat. From Babur in Kabul through the first battle in 1526, Agra and Khanwa, Akbar’s coronation at Kalanaur, Hemu’s capture of Delhi and the second battle in 1556, to the Marathas at Attock, Barari Ghat, Bhau’s march north, the siege and the third battle in 1761, what followed, and Panipat today. 13 chapters on the `south-asia` basemap, a Powers layer (the Lodi Sultanate, the Mughal Empire, the Sur Empire, the Rajput confederacy, the Maratha Empire, the Durrani Empire, the Rohillas and Awadh), 8 people cards, native names in Hindi, Persian, Marathi and Pashto, no new glyphs.
- Catalogue: a new The Three Battles of Panipat entry opens the story and a new Second Battle of Panipat entry opens it at chapter 6. The First and Third Battle entries now open this story, at chapters 2 and 11, instead of The Mughal Empire and The Marathas.

## 0.114.0

- New story map in Wars and Campaigns: The Second World War. From Japan’s war in China and the Munich crisis through the invasion of Poland, Dunkirk, the Battle of Britain, Barbarossa, Pearl Harbor, Singapore, Midway, El Alamein, Stalingrad, the Holocaust and the Bengal famine to Imphal and Kohima, D-Day, the fall of Berlin, Hiroshima and Nagasaki and the United Nations. 18 chapters on the `world` basemap, a Powers layer (Germany and occupied Europe, Italy, Japan and its conquests, the Soviet Union, Britain and its empire, the United States, China), 8 people cards, native names in Chinese, German, Polish, French, Russian, Japanese, Arabic and Bengali, no new glyphs.
- Catalogue: a new Second World War entry opens the story; new Holocaust, Attack on Pearl Harbor, Battle of Stalingrad, Bengal famine of 1943 and Hiroshima and Nagasaki entries open it at chapters 12, 7, 11, 13 and 17.

## 0.113.0

- New story map in Wars and Campaigns: The First World War. From the shots in Sarajevo through Belgium, the Marne, Tannenberg, the Indian Corps at Ypres, Gallipoli, Verdun, the Somme and the siege of Kut, to America’s entry, Caporetto, Brest-Litovsk, Amiens, Palestine, the armistice at Compiègne and the Treaty of Versailles. 16 chapters on the `mediterranean` basemap, a Powers layer (Germany, Austria-Hungary, the Ottoman Empire, the occupied west and east, France and Britain, Russia, Italy), 7 people cards, native names in Serbian, German, Turkish, French, Arabic, Italian and Russian, no new glyphs.
- Catalogue: a new First World War entry opens the story; new Gallipoli campaign and Treaty of Brest-Litovsk entries open it at chapters 6 and 12.

## 0.112.0

- New subject on the Humankind shelf: Wars and Campaigns, with its own page at `/wars/`. The Kalinga War moves there from Chronicles; its address (`/kalinga/`) does not change. The battles of Panipat stay chapters of The Mughal Empire and The Marathas.

## 0.111.0

- New story map in Universe: Missions to Mercury. From Mariner 10’s swing past Venus and three flybys in 1974 and 1975, and the radar hunt for ice, through MESSENGER, the first craft to orbit the planet, to BepiColombo’s long road from Europe and Japan. 11 chapters on the `solar-system` basemap (Mercury drawn off scale, just outside the Sun), 2 people cards (Colombo, Solomon), no new glyphs (`rocky-planet` was added with Asteroids and Comets).
- Catalogue: a new Missions to Mercury entry opens the story; new Mariner 10, MESSENGER and BepiColombo entries open it at chapters 2, 6 and 9.

## 0.110.0

- New story map in Universe: Pluto and the Kuiper Belt. From Clyde Tombaugh’s discovery in 1930 through Charon, the first Kuiper belt object and the 2006 vote that made Pluto a dwarf planet, to New Horizons’ launch, its swing past Jupiter, the flights past Pluto and Arrokoth and where it is today. 11 chapters on the `solar-system` basemap, 4 people cards (Tombaugh, Burney, Luu, Stern), no new glyphs (`dwarf-planet` was added with Asteroids and Comets).
- Catalogue: a new Pluto and the Kuiper Belt entry opens the story; new New Horizons at Pluto and The Kuiper belt found entries open it at chapters 7 and 3.

## 0.109.0

- New story map in Universe: Asteroids and Comets. From Giotto at Halley’s Comet in 1986 through Galileo at Ida, NEAR at Eros, Stardust, Deep Impact, Hayabusa, Dawn at Vesta and Ceres and Rosetta and Philae, to Hayabusa2, OSIRIS-REx, DART’s hit on Dimorphos and the missions still on their way. 14 chapters on the `solar-system` basemap, 4 people cards (Shoemaker, Kawaguchi, Gerasimenko, Lauretta), native names in Japanese, new glyphs `comet`, `dwarf-planet` and `rocky-planet`.
- Catalogue: a new Asteroids and Comets entry opens the story; new Rosetta and Philae, Hayabusa and DART entries open it at chapters 9, 6 and 13.

## 0.108.0

- New story map in Chronicles: The Safavid Empire. From the Sufi shrine at Ardabil and Ismail’s crowning at Tabriz through Chaldiran, the Ardabil carpet and Humayun’s exile, to Shah Abbas’s Isfahan, the Armenians of New Julfa, Hormuz and Baghdad, the Afghan siege of 1722 and Nader Shah’s crowning on the Mughan plain. 14 chapters on the `near-east` basemap, a Powers layer (the Safavids, Aq Qoyunlu, the Ottomans, Portuguese Hormuz, the Hotaki Afghans, Russia, Nader’s Iran), 8 people cards, native names in Persian, no new glyphs.
- Catalogue: the Safavid Empire entry now opens the story.

## 0.107.0

- New story map in Chronicles: The First Caliphates. From Abu Bakr in Medina through the Rashidun conquests, Ali and Karbala, the Umayyads of Damascus and the Dome of the Rock, to the Abbasid revolution, the Round City of Baghdad, the House of Wisdom, Samarra, the Mongol sack of 1258 and the end of the caliphate in 1924. 18 chapters on the `near-east` basemap, a Powers layer (the caliphate, Mu’awiya’s Syria, the Sasanians, Eastern Rome, the Mamluks, the Mongols), 8 people cards, native names in Arabic, and a new place glyph, `minaret`, for the spiral minaret of Samarra.
- Catalogue: no entry of its own; the Rashidun, Umayyad and Abbasid Caliphate entries now open the story at chapters 1, 7 and 13.

## 0.106.0

- New story map in Chronicles: The Sasanian Empire. From Ardashir’s round city and Shapur’s capture of a Roman emperor through Mani, the walls of Derbent, Khosrow I’s great arch and the books brought from India, to the last war with Rome, the Arab conquest, the death of Yazdegerd III and Ferdowsi’s Book of Kings. 17 chapters on the `near-east` basemap, a Powers layer (Sasanians, Parthia, Rome, the Lakhmids, the caliphate), 8 people cards, no new glyphs.
- Catalogue: the Sasanian Empire entry now opens the story and names the Rashidun Caliphate as its successor.

## 0.105.0

- New story map in Chronicles: The Parthian Empire. From Arsaces and the horsemen of Nisa through Mithridates I’s conquests, Ctesiphon and the envoys of Han China, to the Roman disaster at Carrhae, the struggle for Armenia, Trajan at the Gulf, Hatra’s walls, the rise of Ardashir and Nisa dug up. 13 chapters on the `near-east` basemap, a Powers layer (Parthia, Seleucids, Rome, Armenia), 6 people cards, no new glyphs.
- Catalogue: the Parthian Empire entry now opens the story.

## 0.104.0

- New story map in Chronicles: The Seleucid Empire. From Alexander’s death at Babylon and Seleucus’s return through the elephants of Ipsus, the founding of Antioch and the march of Antiochus the Great to Bactria, to Rome’s victory at Magnesia, the Maccabees, the Parthian conquest of Mesopotamia, Pompey’s end of the dynasty and Dura-Europos dug up. 15 chapters on the `near-east` basemap, a Powers layer (Seleucids, Antigonus, Ptolemaic Egypt, Parthia, Rome), 6 people cards, no new glyphs.
- Catalogue: the Seleucid Empire entry now opens the story and names the Parthian Empire as its successor.

## 0.103.0

- New `venus` basemap for the Exploring the Solar System series: the whole of Venus (lon -180 to 180, lat -90 to 90) as a sky basemap whose units are longitude (east positive) and latitude, with heights shaded from Magellan radar altimetry and names, centres and sizes from the IAU/USGS gazetteer; the colours are painted. `scripts/venus/venus.py` rebuilds it.
- New story map in Universe: Missions to Venus. From Mariner 2’s flyby in 1962 through the Soviet Venera landers, Pioneer Venus and the Vega balloons to Magellan’s radar map, Venus Express, Japan’s Akatsuki, the disputed phosphine and the missions still to come. 18 chapters on the `venus` basemap, 4 people cards (Sagan, Babakin, Barsukov, Sagdeev), no new glyphs.
- Catalogue: a new Missions to Venus entry opens the story; new Venera 7, Vega balloons, Magellan and Akatsuki entries open it at chapters 3, 10, 11 and 15.

## 0.102.0

- New `mars` basemap for the Exploring the Solar System series: the whole of Mars (lon -180 to 180, lat -90 to 90) as a sky basemap whose units are planetocentric longitude (east positive) and latitude, with heights shaded from MOLA on Mars Global Surveyor and names, centres and sizes from the IAU/USGS gazetteer; the polar caps are hand-drawn. `scripts/mars/mars.py` rebuilds it. Sky shapes can now list `holes`, cut out with the even-odd rule, like land shapes.
- New story map in Universe: Missions to Mars. From Mariner 4’s first close-ups in 1965 and Mariner 9 in the dust, through Mars 3, Viking, Sojourner, Spirit and Opportunity, Phoenix, Curiosity, India’s Mangalyaan and InSight to Perseverance, Ingenuity, China’s Zhurong and the missions still to come. 21 chapters on the `mars` basemap, 4 people cards (Levin, Squyres, Annadurai, Steltzner), new glyphs `orbiter` and `helicopter`.
- Catalogue: a new Missions to Mars entry opens the story; new Curiosity rover, Mangalyaan, Ingenuity helicopter and Tianwen-1 and Zhurong entries open it at chapters 13, 14, 18 and 19.

## 0.101.0

- New story map in Universe: Missions to the Moon. From Luna 2’s impact in 1959 and the first far-side photographs, through Ranger 7, Luna 9’s soft landing, the Apollo landings and the Soviet robots Luna 16, Lunokhod 1 and 2 and Luna 24, to ice in the dark, China’s Chang’e 3, 4, 5 and 6, India’s Chandrayaan-3, Japan’s SLIM, Blue Ghost, Artemis II and the race for the south pole. 23 chapters on the `moon` basemap, 4 people cards (Korolev, Armstrong, Schmitt, Koch), new glyphs `lander` and `rover`.
- Catalogue: a new Missions to the Moon entry opens the story; new Apollo 11, Chang’e 4, Chandrayaan-3 and Neil Armstrong entries open it at chapters 5, 16, 18 and 5.

## 0.100.0

- New `moon` basemap for the Exploring the Solar System series: the whole Moon (lon -180 to 180, lat -90 to 90, 10 units per degree) as a sky basemap (cosmic canvas) whose units are selenographic longitude and latitude, the near side in the middle and the far side at both edges. Maria are simplified from NASA LRO's LROC Global Mare Boundaries; 16 large or well-known craters are drawn as rings from the IAU/USGS gazetteer; the South Pole–Aitken basin is a dashed ring; the limb as seen from Earth is marked at 90° W and 90° E. `scripts/moon/moon.py` rebuilds it. No story uses it yet.

## 0.99.0

- New story map in Universe: The Voyager Probes. From the Grand Tour line-up of 1965 and the launches of 1977, through Jupiter, Saturn, Uranus and Neptune, the Pale Blue Dot, the termination shock and the heliopause, to the failing memory of 2023, where the probes are today and where they are going. 15 chapters on a new `solar-system` sky basemap (a logarithmic distance diagram), new glyphs `gas-giant`, `ringed-planet` and `ice-giant` and the `probe` traveller icon, and 3 people cards.
- Catalogue: a new Voyager probes entry opens the story; new Pale Blue Dot and Carl Sagan entries open it at chapters 9 and 3.

## 0.98.0

- New story map in Chronicles: The Partition of India. From the Lahore Resolution and the Simla talks to the Cabinet Mission, Direct Action Day, Noakhali and Rawalpindi, the 3 June Plan, the referendums, the Radcliffe Line, independence in Karachi and Delhi, the trains, columns and camps of Punjab, Delhi and Calcutta in 1947, Junagadh, Kashmir and Hyderabad, Gandhi’s death, Chandigarh, Bangladesh in 1971 and the Attari–Wagah border. 23 chapters on the south-asia map, a Powers layer and 8 people cards.
- Catalogue: the Partition of India entry opens the story.

## 0.97.0

- New story map in Lives: Ashoka. The Maurya emperor’s life, from his birth at Pataliputra and the legends of Taxila, Ujjain and Devi of Vidisha, through the throne war and the conquest of Kalinga, to his edicts at Dhauli, Maski, Girnar and Shahbazgarhi, his journeys to Bodh Gaya and Lumbini, Mahinda’s mission to Sri Lanka, the lions of Sarnath, his last years and James Prinsep’s decipherment of Brahmi in 1837. 16 chapters on the south-asia map, a Powers layer and 5 people cards. 
- Catalogue: a new Ashoka entry opens the story.

## 0.96.0

- New story map in Chronicles: The Ahom Kingdom. Six centuries of Assam, from Sukaphaa’s crossing of the Patkai in 1228 and the maidams of Charaideo, through Suhungmung, Sankardeva’s satras, the paik system, Mir Jumla at Garhgaon and Lachit Borphukan at Saraighat, to Rudra Singha’s Rangpur, the Moamoria rebellion, the Burmese invasions, the Treaty of Yandabo in 1826 and Maniram Dewan in 1858. 13 chapters on the south-asia map, a Powers layer that changes lands chapter by chapter, and 6 people cards.
- Catalogue: the Ahom kingdom entry opens the story; new Lachit Borphukan and Battle of Saraighat entries open it at chapter 7.

## 0.95.0

- New story map in Chronicles: The Sikh Empire. From Guru Nanak at Kartarpur, the Harmandir and the founding of the Khalsa in 1699, through Banda Singh at Sirhind, the Great Massacre and the misls, to Ranjit Singh’s Lahore, the Treaty of Amritsar, Attock and the Koh-i-Noor, Multan, Kashmir, Peshawar and Jamrud, the two Anglo-Sikh wars, the annexation in 1849 and Duleep Singh’s exile. 20 chapters on the south-asia map, a Powers layer that changes lands chapter by chapter, and 7 people cards.
- Catalogue: the Sikh Empire entry opens the story; new Guru Nanak and Ranjit Singh entries open it at chapters 1 and 7.

## 0.94.0

- New story map in Chronicles: The Nayakas of Madurai. Vijayanagara's governors in the old Pandya country, from Kumara Kampana's conquest of Madurai in about 1371 and Viswanatha's palayam system, through Talikota, Roberto de Nobili, the Rock Fort and Tirumala Nayaka's palace, to the war of noses, Thanjavur and Ekoji, Rani Mangammal, Queen Meenakshi's fall to Chanda Sahib in 1736, the poligars and the towers of the Meenakshi temple. 13 chapters on the south-asia map, a Powers layer that changes lands chapter by chapter, and 6 people cards.
- Catalogue: the Nayakas of Madurai entry opens the story.

## 0.93.0

- New story map in Chronicles: The Deccan Sultanates. The Bahmani Sultanate and the five kingdoms that grew out of it, from the revolt at Daulatabad in 1347, the capitals at Gulbarga and Bidar and Mahmud Gawan's college, through Golconda's diamonds, the alliance and the battle of Talikota, Ibrahim II's songs, the Charminar, Chand Bibi and Malik Ambar, to the Gol Gumbaz, Aurangzeb's conquest of Bijapur and Golconda in 1687 and the Deccani inheritance. 16 chapters on the south-asia map, a Powers layer that changes lands chapter by chapter, and 4 people cards.
- Catalogue: the Deccan Sultanates entry opens the story, and the Bahmani Sultanate entry now opens it at chapter 1.

## 0.92.0

- New story map in Chronicles: The Later Pandyas. The far south from Maravarman Sundara Pandya's sack of Thanjavur in about 1219, through Jatavarman Sundara Pandya's golden roofs and crowning at Nellore, the Tooth Relic, Marco Polo on the pearl coast and the war of brothers, to Malik Kafur in 1311, the Madurai Sultanate and the Pandyas of Tenkasi. 9 chapters on the south-asia map, a Powers layer that changes lands chapter by chapter, and 3 people cards. With the Hoysalas and the Yadavas, a set of three kingdoms raided by Malik Kafur.
- Catalogue: the Later Pandyas entry opens the story.

## 0.91.0

- New story map in Chronicles: The Yadavas of Devagiri. Four centuries of the western Deccan, from the Seunas at Chandor and Bhillama V's rock fort, through Singhana II's astronomers and musicians, Chakradhar Swami, Hemadri and Dnyaneshwar's Marathi Gita, to Alauddin Khalji's raid in 1296, Malik Kafur, the end of the kingdom in 1318 and Daulatabad. 10 chapters on the south-asia map, a Powers layer that changes lands chapter by chapter, and 4 people cards.
- Catalogue: the Yadavas of Devagiri entry opens the story.

## 0.90.0

- New story map in Chronicles: The Hoysalas. Three centuries of southern Karnataka, from the tiger at Sosevur and Vishnuvardhana's victory at Talakad, through the temples of Belur, Halebidu and Somanathapura and the Hoysalas as guardians of the Cholas, to Malik Kafur at Dorasamudra in 1311 and Ballala III's death in 1343. 10 chapters on the south-asia map, a Powers layer that changes lands chapter by chapter, and 3 people cards.
- Catalogue: the Hoysala Empire entry opens the story.

## 0.89.0

- New story map in Chronicles: The Gurjara-Pratiharas. Three centuries of north India, from the Pratiharas holding back Arab armies from Sindh and Vatsaraja's gamble, through Nagabhata II's capture of Kannauj, the zero at Gwalior and the poets of Mahodaya, to the Rashtrakuta sack of Kannauj, the Chandelas' break-away, Mahmud of Ghazni and the Gahadavalas in about 1090. 9 chapters on the south-asia map, a Powers layer that changes lands chapter by chapter, and 3 people cards.
- Catalogue: the Gurjara-Pratihara dynasty entry opens the story.

## 0.88.0

- New story map in Chronicles: The Pala Empire. Four centuries of Bengal and Bihar, from the king chosen to end "the law of the fishes" and Dharmapala's race for Kannauj, through the monasteries of Vikramashila, Somapura and Nalanda, Mahipala's revival and the Chola raid to the Ganga, to Atisha's journey to Tibet, the Kaivarta revolt, the Senas and the fall of the monasteries in about 1200. 10 chapters on the south-asia map, a Powers layer that changes lands chapter by chapter, and 4 people cards.
- Catalogue: the Pala Empire entry opens the story.

## 0.87.0

- New story map in Chronicles: The Chalukyas and Rashtrakutas. Six centuries of the Deccan, from the Badami cliff inscription of 543 and the cave temples, through Pulakeshin II and Harsha on the Narmada, the Pallava capture of Vatapi and Pattadakal, to the Rashtrakutas at Ellora, Kannauj and Manyakheta, Takkolam, the sack of Manyakheta, and the Chalukyas of Kalyani to their break-up in about 1189. 16 chapters on the south-asia map, a Powers layer that changes lands chapter by chapter, and 5 people cards.
- Catalogue: the Chalukyas of Badami entry opens the story, with chapter entries for the Rashtrakuta dynasty and the Western Chalukyas.

## 0.86.0

- New story map in Chronicles: The Holy Roman Empire. From Charlemagne's crowning in 800 and Otto I in 962, through Canossa, Barbarossa and the Lombard League, Frederick II, Charles IV and the Golden Bull, the Council of Constance and the Habsburgs, to Luther at Worms, the Thirty Years' War, Westphalia, the Diet at Regensburg, Austerlitz and the end in 1806. 14 chapters on the mediterranean map, a Powers layer that changes lands chapter by chapter, and 6 people cards.
- Catalogue: the Holy Roman Empire entry opens the story, the Carolingian Empire entry opens its first chapter, and new chapter entries cover the Walk to Canossa, the Diet of Worms and the Peace of Westphalia.

## 0.85.0

- New story map in Chronicles: The Roman Empire. From Augustus and the Roman peace, through Teutoburg Forest, Britannia and Boudica, Pompeii, Trajan's conquest of Dacia and the empire at its widest, Hadrian's Wall, Alexandria and the grain fleet and Marcus Aurelius on the Danube, to the third-century crisis, Diocletian, Constantine, the sack of Rome and the last emperor in the West in 476. 14 chapters on the mediterranean map, a Powers layer that grows and shrinks chapter by chapter, and 6 people cards.
- Catalogue: the Roman Empire entry opens the story, with chapter entries for the Battle of Teutoburg Forest, the eruption of Vesuvius and the fall of the Western Roman Empire.

## 0.84.0

- New story map in Chronicles: The Roman Republic. From the traditional founding of Rome and the expulsion of the kings, through the consuls, the conquest of Italy, Pyrrhus, the three wars with Carthage (Hannibal's crossing of the Alps, Cannae, Zama and the fall of Carthage), to the Gracchi, Sulla, Caesar in Gaul, the Rubicon, the Ides of March and Actium. 14 chapters on the mediterranean map, a Powers layer that grows from Latium to the whole Mediterranean, and 6 people cards.
- Catalogue: the Roman Republic entry opens the story, with chapter entries for Carthage, the Battle of Cannae and the assassination of Caesar.

## 0.83.0

- New `mediterranean` basemap (lon -11 to 46, lat 28 to 57, 40 units per degree, stretch 1.35) for the Roman Republic, Roman Empire and Holy Roman Empire stories: Britain to Mesopotamia, the Baltic to the Atlas. Coastlines and lakes are Natural Earth data, simplified once; rivers are Natural Earth plus a hand-drawn Tiber. No story uses it yet.

## 0.82.0

- New story map in Biology and Medicine: The Gene. A story on genetics, from Mendel's peas to CRISPR, with a final aside on de-extinction. First story in Biology and Medicine. 12 chapters on the world map and 7 people cards.
- Catalogue: the Gene entry opens the story, with chapter entries for the structure of DNA, Dolly the sheep and CRISPR.
- Art: new `sheep` and `mammoth` place glyphs.

## 0.81.0

- New story map in Chronicles: The Kakatiyas. From vassals around Hanamakonda about 1000 CE, through the Thousand Pillar Temple at Warangal, Ganapatideva and the port of Motupalli, the Ramappa temple and Rudrama Devi, to the Delhi sieges of 1310 and 1323 and the arch that now sits on the Telangana emblem. 8 chapters on the south-asia map and 3 people cards, no Powers layer.
- Catalogue: the Kakatiya dynasty entry opens the story.
- Catalogue: new Telugu country lane in India, holding the Ikshvaku, Vishnukundin, Eastern Chalukya and Kakatiya entries so the Deccan and East lanes stay readable.

## 0.80.0

- New story map in Chronicles: The Eastern Chalukyas of Vengi. From Kubja Vishnuvardhana at Pishtapura about 624 CE, through Vengi between the Krishna and Godavari, the Rashtrakuta pressure, the first Telugu verses in stone at Addanki and the Chola marriage ties, to Nannaya at Rajamahendravaram and Kulottunga I taking the Chola throne in 1070. 8 chapters on the south-asia map and 4 people cards, no Powers layer.
- Catalogue: the Eastern Chalukya dynasty entry opens the story.

## 0.79.0

- New story map in Chronicles: The Vishnukundins. From the dynasty's rise in Telangana about 420 CE, through Govindavarman's monastery at Indrapalanagara, Madhavavarman II's horse sacrifices and the cave temples on the Krishna, to the Chalukya conquest of Pishtapura about 624 CE and what came after. 6 chapters on the south-asia map and 3 people cards, no Powers layer.
- Catalogue: the Vishnukundin dynasty entry opens the story.

## 0.78.0

- New story map in Chronicles: The Ikshvakus. From the Satavahanas' fading power and the Ikshvaku kings at Vijayapuri, through Chantamula's horse sacrifice, the royal women who paid for the Nagarjunakonda stupas, a bride from Ujjain, monks sent to far lands and the city of brick and limestone, to the end of the line about 325 CE and the valley under the Nagarjuna Sagar reservoir. 8 chapters on the south-asia map and 3 people cards, no Powers layer.
- Catalogue: the Ikshvaku dynasty entry opens the story.

## 0.77.0

- Contact: the footer on the front page, subject pages, Explore and entry pages has a "Suggest a story or send feedback" email link.

## 0.76.0

- Search: the build now writes `sitemap.xml` (every indexable page, with `lastmod` from `added`) and `robots.txt` (keeps crawlers off `/api/`, names the sitemap).
- Every indexable page has a canonical link and JSON-LD: `Article` on stories, `WebPage` on entries, `CollectionPage` on subjects, `WebSite` on the front page, and breadcrumbs on all but the front page.
- Story pages now hold each chapter's text in the page itself (a visually hidden copy, out of the reading order of assistive tech), not only inside the script that draws the map.
- Story page titles read "<Story>: an illustrated story map", so they no longer duplicate the matching entry page's title.
- Coming-soon story pages and subject pages with no story yet are `noindex` and left out of the sitemap.
- New `scripts/seo.mjs` (pure helpers) and `test/seo.test.js`.

## 0.75.0

- New story map in Chronicles: The Portuguese Empire. From the capture of Ceuta in 1415, down Africa’s coast and round the Cape to India, through Goa, Malacca, Macau, Brazil and the Atlantic slave trade, to the Carnation Revolution and the handover of Macau in 1999. 24 chapters on the world map, a Powers layer and 10 people cards.
- Catalogue: the Portuguese Empire entry opens the story, with a chapter entry for Vasco da Gama reaching India.

## 0.74.0

- New story map in Life: Life on Earth. From the first microbes and the oxygen they made, through complex cells, the Ediacaran creatures, the Cambrian explosion, the move onto land, the coal forests, the Great Dying, the first dinosaurs, feathers and flowers, the rise of mammals and whales, our upright ancestors and our own species, to how it was found. 17 chapters on the earth-deep map and 3 people cards.
- Basemap: earth-deep gains eras for 375, 300 and 125 million years ago. New glyphs: trilobite, fish, dinosaur.
- Catalogue: Life on Earth opens the story, with chapter entries for the Cambrian explosion and our species.

## 0.73.0

- New story map in Earth: The Making of Earth. From the molten Earth 4.54 billion years ago and the Moon-forming impact, through the first oceans and continents, the Great Oxidation, Rodinia, Snowball Earth, Gondwana, Pangaea and the Great Dying, the opening Atlantic, the asteroid at Chicxulub and India meeting Asia, to the ice ages, today's moving plates and how it was found. 15 chapters, the first on the earth-deep map, and 3 people cards.
- New basemap: earth-deep, twelve eras of the globe, six simplified from PaleoMAP PaleoCoastlines (CC BY 4.0) and the rest drawn by hand. New glyphs: volcano, snowflake, wave.
- Catalogue: The Making of Earth opens the story, with chapter entries for Snowball Earth, Pangaea and the Chicxulub impact.

## 0.72.0

- Engine: the earth-deep canvas. A deep basemap holds eras, snapshots of the globe in deep time, each with its own land, ice, labels and an optional wash over the map. Each chapter names its era and the map fades from one to the next. A place is drawn only in its own era's chapters, and a deep-time story's card draws its own ancient globe. No story uses it yet.

## 0.71.0

- New story map in Philosophy: Greek Philosophy. From Thales and the first search for natural causes in Miletus, through Pythagoras, Heraclitus, Parmenides and Democritus, Socrates, Plato's Academy and Aristotle, to Pyrrho's doubt, the Garden and the Porch, Rome, Plotinus, the last philosophers of Athens and Aristotle's long afterlife in Arabic and Latin. 14 chapters on the europe map and 3 people cards.
- Catalogue: Greek philosophy (a discovery) opens the story, with person entries for Pythagoras, Democritus, Epicurus, Zeno of Kition, Plotinus and Ibn Rushd.

## 0.70.0

- New story map in Philosophy, the subject's first: Indian Philosophy. From the doubting Hymn of Creation in the Rigveda, the Upanishads and Janaka's contest, through Mahavira, six rival teachers, the Buddha and the Greeks at Taxila, the six schools, Nagarjuna and Nalanda, to Shankara's four monasteries, Ramanuja, Madhva, the new logic of Mithila and Dara Shikoh's Persian Upanishads. 16 chapters on the south-asia map and 4 people cards.
- Catalogue: Indian philosophy (a discovery) opens the story, with person entries for Mahavira, the Buddha, Nagarjuna, Shankara, Ramanuja and Madhva.

## 0.69.0

- New story map in Chronicles: The Eastern Gangas. From Kalinganagara and the Chola bride who gave Chodaganga his name, through the conquest of Utkala, the Jagannath temple at Puri, Anangabhima III as Jagannath’s deputy, the war with Bengal and the Sun Temple at Konark, to Firuz Shah’s raid of 1360 and the Gajapati takeover of 1434–1435. 10 chapters on the south-asia map, a Powers layer that changes chapter by chapter and 3 people cards.
- Catalogue: the Eastern Ganga dynasty now opens the story.

## 0.68.0

- New story map in Lives: Charles Darwin. From Shrewsbury, Edinburgh and Cambridge, round the world on HMS Beagle (Brazil, Patagonia, the Andes, the Galápagos, Australia, the Cape) to London, Down House, Wallace's letter from Ternate, the Origin of Species, the Oxford debate and Westminster Abbey. 24 chapters on the world map and 8 people cards.
- Catalogue: Charles Darwin (a person) opens the story, with chapter entries for the voyage of the Beagle (an event) and On the Origin of Species (a discovery).

## 0.67.0

- New story map in Lives: Mahatma Gandhi. From Porbandar, Rajkot and London, through twenty-one years in South Africa (the night at Pietermaritzburg, the oath of 1906, Tolstoy Farm and the Great March of 1913) to Champaran, the Salt March, the Poona Pact, Quit India, Noakhali and his death at Birla House in 1948. 27 chapters on the world map and 7 people cards.
- Catalogue: Mahatma Gandhi (a person) opens the story, with chapter entries for the satyagraha in South Africa and the Salt March (both events).

## 0.66.0

- New story map in Chronicles: The Byzantine Empire. From Constantine’s new capital in 330, through Justinian and the Hagia Sophia, the plague of 541, Heraclius and the Arab conquests, Greek fire, the icons restored and Basil II, to Manzikert, the Fourth Crusade, the empire in exile at Nicaea, Mistra and the fall of the city in 1453. 13 chapters on the near-east map, a Powers layer that changes chapter by chapter and 8 people cards.
- Catalogue: the Byzantine Empire opens the story, with chapter entries for the Fall of Constantinople and three new events: the Plague of Justinian, the Battle of Manzikert and the Fourth Crusade.

## 0.65.0

- New story map in Physics and Astronomy: The Sun at the Centre. From Aristarchus’s Sun-centred idea and Ptolemy’s Earth-centred sky, through Aryabhata’s spinning Earth and the Maragha astronomers who mended Ptolemy, to Copernicus in 1543, Kepler’s ellipses, Galileo’s telescope and Newton’s gravity. 8 chapters on the world map and 5 people cards.
- Catalogue: The Sun at the centre opens the story, with person entries for Aryabhata, Copernicus, Kepler, Galileo and Newton.

## 0.64.0

- New story map in Mathematics, the subject's first: The Journey of Zero. From the Babylonian placeholder and the Maya's own zero, through the Bakhshali dot on birch bark and Brahmagupta's rules for zero as a number in 628 CE, to the Indian numerals reaching Baghdad, Leonardo of Pisa learning them at Bugia and the Liber Abaci of 1202. 7 chapters on the world map and 3 people cards.
- Catalogue: The journey of zero opens the story, with person entries for Brahmagupta, al-Khwarizmi and Fibonacci.

## 0.63.0

- New story map in Chemistry: The Hunt for the Elements. From Brand’s glowing phosphorus in 1669, Ytterby’s four elements, Lavoisier’s list and Davy’s electric battery, through Bunsen and Kirchhoff’s spectra and helium in the Sun, to Mendeleev’s table and the gaps it predicted, the noble gases and Moseley’s atomic numbers, then technetium, the transuranium elements and the superheavy elements of Darmstadt, Dubna and Wako. 17 chapters on the world map and 5 people cards.
- Catalogue: The hunt for the elements opens the story, with chapter entries for the periodic table, the noble gases and technetium (all discoveries).

## 0.62.0

- New story map in Lives: Yellapragada Subbarow. From the Godavari delta and Madras, through the voyage to Harvard, the Fiske–Subbarow phosphorus test and the finding of ATP, to Lederle Laboratories, where his teams made folic acid and developed aminopterin and methotrexate, a drug for elephantiasis and Aureomycin, the first tetracycline. 14 chapters on the world map and 3 people cards.
- Catalogue: Yellapragada Subbarow (a person) opens the story, with chapter entries for the Fiske–Subbarow phosphorus test and Aureomycin (both discoveries).

## 0.61.0

- New story map in Lives: Plato. From his birth in Athens, the Thirty and the death of Socrates, the Academy, the dialogues, the Republic and the cave, three journeys to Syracuse, Atlantis and the Laws, to Plotinus in Rome, the last Platonists of Athens, Plethon at Mistra, Ficino in Florence, Raphael’s School of Athens and the Academy dug up in 1929. 22 chapters on the europe map and 6 people cards.
- Catalogue: Plato (a person) opens the story.

## 0.60.0

- Subject pages: every subject has its own page at `/<subject>/` (for example `/lives/`, `/legends/`, `/chemistry/`), listing all its story maps newest first, grouped by collection where it has them, with a Share button (the phone's share sheet, or copy the link). A subject with no story maps yet still has a page that says so.
- Front page: each subject's heading links to its page, with a "See all and share" link, and each subject has an anchor (`/#lives`).
- The build refuses a story id that clashes with a subject page or with the site's own paths (`explore`, `fonts`, `api`).

## 0.59.0

- New story map in Chemistry, the subject's first: Building Molecules. From Wöhler's urea in 1828 and Kolbe's vinegar, through Perkin's mauve, Kekulé's benzene ring, Fischer's sugars, synthetic indigo and the Champaran planters, and aspirin, to Woodward's vitamin B12, Corey's retrosynthesis, the Taxol race, click chemistry and the medicines made in Hyderabad today. 14 chapters on the world map and 5 people cards.
- Catalogue: Building molecules opens the story, with chapter entries for mauveine, the benzene ring, aspirin and click chemistry (all discoveries).
- Art: two new glyphs, `benzene` and `pill`.

## 0.58.0

- New story map in Lives: Aristotle. From his birth in Stagira, twenty years at Plato’s Academy, the court of Hermias, the lagoon of Lesbos and the court of Macedon, to the Lyceum, his will at Chalcis, and the long journey of his books through Scepsis, Alexandria and Baghdad to the Lyceum dug up in 1996. 18 chapters on the near-east map and 6 people cards.
- Catalogue: Aristotle (a person) opens the story.

## 0.57.0

- New story map in Lives: Socrates. From his birth in Alopeke, the sieges and retreats of the Peloponnesian War, the Clouds, the oracle at Delphi and his questions in the agora, to the Thirty, the charge, the defence, the ship to Delos and the hemlock, and the Socratic schools, Plato’s Academy and the three Socrateses we read. 19 chapters on the near-east map and 6 people cards.
- Catalogue: Socrates (a person) opens the story.

## 0.56.0

- New story map in Chronicles: Minoan Crete. From the first farmers at Knossos and the gold of Mochlos, through the first palaces, the Phaistos Disc, Gournia, Zakros, the men of Keftiu in Egypt, Minoan ways overseas and the painted town of Thera, to the eruption, the Mycenaean takeover of Knossos, the Linear B tablets, Karfi, and the Greek tradition of Zeus's cave and the Minotaur, and how Evans and others dug it up. 20 chapters on the near-east map, a **Powers** layer (Egypt and Mycenaean Greece) and 7 people cards.
- Catalogue: the Minoan Crete entry now opens the story.
## 0.55.0

- Browse, Most read and Most liked: each story is ranked once, by the tile that carries its counts, so a story with many chapter tiles (Mesopotamia has 8) no longer fills the top and pushes the next story down. Under a filter, a story's counts move to its first tile still on show.

## 0.54.0

- Browse and the timeline: the ✓ now means you have read the story map, not that you opened the entry's page. A story's own tile shows "Chapter 3 of 16" while you read and "✓ You’ve read" at the end; a chapter tile (Sumer in Mesopotamia) shows it once you reach that chapter. Tiles without a story map get no tick, so a story map added later never looks already read.
- Story pages remember the furthest chapter you have reached, so a tick stays when you go back to an earlier chapter.
- The same marks everywhere: front-page cards say "✓ You’ve read · 16 chapters" or "Continue · chapter 3 of 16", and Browse's New story maps row now shows them too.
- Explore opens on Timeline, and the tabs are Timeline, Browse, Atlas: the atlas is small on a phone, where most people read. Links to `#atlas` still open it.
- Explore's counter now says how many story maps you have read ("3 of 36 story maps read") instead of how many entry pages you opened.

## 0.53.0

- Browse: a story with no entry of its own (Mesopotamia) now shows its reads and likes on its first chapter entry, so Most read and Most liked show why it is at the top.

## 0.52.0

- New story map in Legends, Greek epics: The Odyssey. From Troy, the Cicones and the Lotus-eaters, through the Cyclops, Aeolus, the Laestrygonians, Circe, the dead, the Sirens, Scylla and Charybdis, the cattle of the Sun and Calypso, to Telemachus’s journey, the Phaeacians, Odysseus’s return in disguise, the bow and the suitors, and the digs at Pylos and Ithaca. 25 chapters on the europe map and 5 people cards.
- Catalogue: The Odyssey opens the story, and the Iliad names it as what comes next, so each entry page links to the other and the Iliad’s end card offers the Odyssey first.
- End cards: a story now offers first the stories about the entries that come straight after its own (then before), as named in the catalogue or next in its timeline lane, before stories that share its years.

## 0.51.0

- Reads: every opening of a story counts as a read, repeat visits included. The count shows on the end card ("Opened N times"), on front-page cards ("340 reads · ♥ 12") and in Browse, which gets a "Most read" sort.
- Likes come only from the end card now, so they come from readers who reached the end. The heart in the top bar shows the count but can't be tapped.
- The API is now `GET /api/stats` (likes and reads together) plus `POST /api/read/<id>`; `/api/likes` is gone. Reads have their own KV namespace (story-maps-count); likes stay where they were.

## 0.50.0

- Likes: readers can like a story, from a heart in the top bar or a button on the end card, and take the like back. The count shows next to the heart and on the story's front-page card. One like per device, remembered on the device; no accounts.
- Explore, Browse: a new "Most liked" sort beside Oldest first and A to Z, and a ♥ count on story-map cards.
- A small Worker (`src/worker.js`) now serves the site and the likes API, backed by one KV key and a per-IP rate limit.

## 0.49.0

- New story map in Legends, in a new collection, Greek epics: The Iliad. From Homer and the judgement of Paris, through Helen’s flight from Sparta, the fleet at Aulis and the quarrel of Achilles and Agamemnon, to the deaths of Patroclus and Hector, Priam’s ransom, the fall of Troy and the digs at Hisarlık and Mycenae. 25 chapters on the near-east map and 6 people cards.
- Catalogue: The Iliad opens the story; Mycenaean Greece opens it at chapter 25.
- Art library: a new lyre glyph.

## 0.48.0

- New story map in Chronicles: Hyder Ali and Tipu Sultan. From a soldier’s son at Budikote, the siege of Devanahalli and the arsenal at Dindigul, through Hyder’s seizure of power, the treasure of Bednur, the Zamorin’s fire and the ride to Madras, Obavva’s pestle (tradition), Pollilur and Porto Novo, Hyder’s death and the Treaty of Mangalore, to Tipu’s court and envoys to Versailles, the harsher record in Kodagu and on the Kanara coast, the letters to Sringeri, the fall of Bangalore, the hostage princes, Citizen Tipu, the rockets in a well, the storming of Srirangapatna in 1799, the Wodeyars restored and Tipu’s Tiger. 23 chapters, a Powers layer (Mysore, the Company, the Marathas, Hyderabad, the Nawab of Arcot, Travancore and the kingdoms Hyder took) and 8 people cards.
- Catalogue: the Mysore under Hyder Ali and Tipu Sultan entry now opens the story.

## 0.47.0

- New story map in Chronicles: The Spanish Empire. From the fall of Granada and Columbus’s landfall in 1492, through Tordesillas, the first colony, the fall of Tenochtitlan, Magellan’s voyage and the taking of the Inca empire, to silver, the treasure fleets and the Manila galleons, the Habsburg wars, Bourbon Spain, independence in the Americas and the last colony in Africa in 1976. 24 chapters on the world map, a Powers layer (the Spanish and Portuguese empires, the Aztec and Inca empires, and the Dutch Republic) and 13 people cards.
- Catalogue: the Spanish Empire entry opens the story; Columbus reaches the Americas opens it at chapter 2 and Pizarro captures Atahualpa at chapter 7.
## 0.46.0

- Front page: four links under the heading, one to each shelf (with its number of story maps) and one to Explore, so nothing important sits below a long shelf. The Explore card inside the Humankind shelf is gone.
- Front page: a row of story cards too long to fit now has arrow buttons, for a mouse that cannot swipe.

## 0.45.0

- New subject on the Humankind shelf: Lives, for people followed from place to place. Marie Curie moves there from Physics and Astronomy; her address is unchanged. Science subjects now hold discoveries and ideas, not biographies.
- New story map in Physics and Astronomy: Radioactivity. From Röntgen’s X-rays at Würzburg and Becquerel’s fogged plate, through the Curies, Rutherford’s rays, changing atoms and nucleus, the neutron, the Joliot-Curies and Fermi’s slow neutrons, to Hahn and Strassmann’s barium, Meitner and Frisch’s walk in the snow and what followed. 14 chapters and 4 people cards.
- Catalogue: a new kind, `discovery` (one year, no lane). Radioactivity (1896) opens the story and Nuclear fission (1938) opens it at chapter 11.

## 0.44.0

- New story map in Universe, the first on the Nature shelf: The Big Bang. From the first instant, inflation, the first particles and nuclei and the first light, through the Dark Ages, the first stars and galaxies, the Milky Way, cosmic noon and the expansion speeding up, to the Sun, the Earth and Moon, the universe today and how the story was found. 15 chapters and 3 people cards. Each card ends with how we know.
- New sky map, `cosmos`, for the cosmic canvas: a diagram of time from the Big Bang on the left to today on the right.
- New story map in Physics and Astronomy, the first on the Science shelf: Marie Curie. From Warsaw under Russian rule and the Flying University, through Paris, Pierre, polonium and radium and two Nobel Prizes, to the X-ray cars of the First World War, the gram of radium from America, the Radium Institute in Warsaw and the Panthéon. 19 chapters and 5 people cards.
- New Europe map, from Ireland and Portugal to the Baltic states and the Black Sea, simplified from Natural Earth’s public-domain 1:50m coastlines, with the Seine, Rhine and Vistula drawn by hand.
- Art library: 16 new glyphs and 5 new traveller icons for the two stories.
- Catalogue: Marie Curie (a person) and The Big Bang (deep time) open their stories.

## 0.43.0

- New front page with three shelves: Nature (what happened), Humankind (what people did) and Science (how we found out). Each shelf lists its subjects with their story maps, newest first, and names the subjects still to come. Chronicles and Legends sit on Humankind.
- The atlas, the timeline and Browse move to their own page, Explore (`/explore/`). Story and entry addresses are unchanged.
- `manifest.json` gains `shelves`, and every section names its shelf. The empty Deep Time section is replaced by Universe, Earth and Life on the Nature shelf.
- Catalogue: two new kinds, `person` (one life, with birth and death years) and `deep-time` (older than the timeline, with `when` in words), and a fourth source tag, Science. Entry pages gain “At work in these years”: the people whose lives overlap the entry.
- Engine: the `cosmic` canvas is built. It draws a sky basemap (`kind: "sky"`): a dark ground with painted shapes, glows and stars, in plain units instead of longitude and latitude. A basemap far from the equator can set `projection.stretch` so its lands keep their shape. Stories can tag cards Science.

## 0.42.0

- New story map in Chronicles: Harsha’s Empire. From the Pushyabhutis of Thanesar, Rajyashri’s marriage to the Maukhari Grahavarman and the death of Prabhakaravardhana, through the murder at Kannauj, Rajyavardhana’s fall, Harsha’s accession, the Kamarupa alliance and the rescue in the Vindhya forest, to the move to Kannauj, the war with Valabhi, the stand on the Narmada against Pulakeshin II, Shashanka of Gauda and the Banskhera copper plate, Xuanzang at Nalanda, Kajangala, the assemblies of Kannauj and Prayag, Harsha’s plays, the Tang envoys, the usurper Aluonashun and the fight over Kannauj afterwards. 21 chapters, a Powers layer (the Pushyabhutis, Maukharis, Gauda, Kamarupa, the Chalukyas of Vatapi and the Maitrakas of Valabhi) and 10 people cards.
- Catalogue: the Harsha’s empire entry now opens the story.

## 0.41.0

- New story map in Chronicles: The Silk Road. From Zhang Qian’s mission west in 139 or 138 BCE, the Jade Gate at Dunhuang and the war for Ferghana’s heavenly horses, through silk in Rome, Palmyra’s caravans, Sogdian merchants, Kumarajiva of Kucha, the smuggled silkworms, Xuanzang’s journey and Tang Chang’an, to the battle of Talas, paper in Baghdad, the sealed library at Dunhuang, William of Rubruck at Karakorum, Marco Polo, plague at Caffa, Clavijo at Samarkand and the turn to the sea. 19 chapters, a Powers layer (Han and Tang China, Rome, Parthia, the Kushans, Sasanian Persia, Byzantium, the Abbasids, the Mongols and Timur) and 4 people cards.
- New camel traveller icon in the art library, used for the caravan in the Baghdad chapter.
- Catalogue: the Silk Road entry opens the story; the Han, Tang, Mongol and Yuan entries now open it at their chapters.

## 0.40.0

- New story map in Chronicles: The Vakataka Dynasty. From Vindhyashakti and a homeland nobody can place, Pravarasena I’s horse sacrifices and the Bharashiva marriage, through the split into two branches, Samudragupta’s pillar, Prabhavatigupta’s marriage and regency and her seal at Nagardhan, Ramagiri and Kalidasa’s cloud, Pravarasena II’s new capital and the Setubandha, to the dated lake at Hisse Borala, the Nala raid, Vyaghradeva at Nachna, Harishena and the painted caves of Ajanta, the end of the line and John Smith’s tiger hunt in 1819. 20 chapters, a Powers layer (the two Vakataka lines, the Guptas, the Western Kshatrapas, the Nagas of Padmavati, the Nalas and the Vishnukundins) and 8 people cards.
- Catalogue: the Vakataka dynasty entry now opens the story.

## 0.39.0

- New story map in Chronicles: The Pallavas. From the first Prakrit copper plates of Kanchi, Samudragupta’s pillar at Prayag and the Kadamba founder who left Kanchi’s college for the sword, through Simhavishnu’s revival, Mahendravarman’s cave temples and farce, Xuanzang in Kanchi, the long war with the Chalukyas of Badami and Narasimhavarman’s taking of Vatapi, to Rajasimha’s Shore Temple and Kailasanatha, the envoy to the Tang, Nandivarman II, the poet-saints, the battle of Sripurambiyam and the last Pallava king about 897, and the script that crossed the sea. 24 chapters, a Powers layer (the Pallavas, Guptas, Kadambas, Chalukyas of Badami, Rashtrakutas, Pandyas and Cholas) and 7 people cards.
- Catalogue: the Pallava dynasty entry now opens the story.

## 0.38.0

- New story map in Chronicles: The Kushan Empire. From the Yuezhi nomads reaching Bactria about 130 BCE, Kujula Kadphises uniting the five chiefdoms and taking Gandhara, and Wima Kadphises’s gold coins, through Kanishka’s Rabatak inscription, Bala’s Bodhisattva at Sarnath, the great stupa at Purushapura and the fourth council (tradition), to Gandhara and Mathura art, the Begram treasure, Vasudeva, the Sasanian conquest of Bactria and the Allahabad pillar. 13 chapters, a Powers layer (the Yuezhi, the Kushans, the Indo-Parthians, the Western Kshatrapas, the Satavahanas, the Sasanians and the Guptas) and 6 people cards.
- Catalogue: the Kushan Empire entry now opens the story.

## 0.37.0

- New story map in Chronicles: The Kalinga War. From the coastal land of Kalinga and Sisupalgarh, the Nandas’ hold on it and Pliny’s count of its army, through Ashoka’s march south and the battle by the Daya (tradition), the Thirteenth Rock Edict at Kalsi and in Greek at Kandahar, the special edicts at Dhauli and Jaugada that leave the confession out and Ashoka’s turn to the Buddha, to Kharavela’s inscription at Udayagiri and his march on Magadha, Prinsep’s reading of the Dhauli edicts and the Shanti Stupa. 13 chapters, a Powers layer (the Maurya Empire, Kalinga and the Satavahanas) and 4 people cards.
- Catalogue: the Kalinga War entry now opens the story.

## 0.36.0

- New story map in Chronicles: The Shunga Dynasty. From Pushyamitra’s killing of the last Maurya about 185 BCE, the two horse sacrifices and Agnimitra at Vidisha, through the Greek siege of Saketa, the horse on the Sindhu, Menander at Sagala and the Divyavadana’s persecution story, to Sanchi and Bharhut, Heliodorus’s pillar, the Kanvas, and Bharhut’s railing in Calcutta. 12 chapters, a Powers layer (the Shunga kingdom, the Kanvas, the Indo-Greek kingdoms and Vidarbha) and 8 people cards.
- Catalogue: the Shunga dynasty entry now opens the story, and a new Kanva dynasty entry opens it at chapter 11.

## 0.35.0

- New story map in Chronicles: The Mahajanapadas and the Buddha. From the sixteen great kingdoms of the Ganga plain, Gandhara under Persia and the first coins, through Udayana and Vasavadatta, the republics and Mahavira, to the Buddha’s life from Lumbini to Kushinagar, the first council, Magadha swallowing its rivals and Bodh Gaya today. 23 chapters, a Powers layer (Magadha growing, Kosala, Vatsa, Avanti, the Vajjis and Gandhara) and 5 people cards.
- Catalogue: the Mahajanapadas entry now opens the story.

## 0.34.0

- Maps are far less crowded. A chapter now draws in full, with its picture and name, only its own place and the places its routes start and end at. Places from earlier chapters shrink to small dots and later places wait their turn, so a busy region such as the forts around Pune in The Marathas no longer shows every name at once. A dot can still be tapped for its chapters, “Whole map” also shows the places still to come as dots, and on a computer pointing at a dot shows its name.
- Fixes to pins and names that still met in the same chapter: label sides in The Mahabharata, The Chola Empire and The Vijayanagara Empire, and small moves to Varanavata and Ahichchhatra (The Mahabharata), Rajagriha (The Nanda Dynasty), Kalyan (The Satavahanas) and Fatehpur Sikri (The Mughal Empire, whose note now says so).
- For maintainers: `pnpm story:check` judges pins and labels chapter by chapter, among the places that chapter shows in full, and warns when a chapter shows more than 5. The `new-story-map` skill carries the rule.

## 0.33.0

- New story map in Chronicles: The Marathas. From the Varkari saint-poets of Pandharpur and Shivaji’s birth at Shivneri, through the first forts above Pune, Afzal Khan at Pratapgad, Pavan Khind, the raid on Shaista Khan, the sack of Surat, Sindhudurg, Purandar and Agra, the coronation at Raigad and the southern campaign; Sambhaji, Rajaram at Gingee, Tarabai and Shahu’s return; Kanhoji Angre, Balaji Vishwanath’s march to Delhi, Baji Rao at Palkhed, Malwa and Bhopal, Vasai, the raids into Bengal and the flags beyond Attock; the third battle of Panipat, Madhavrao, Ahilyabai Holkar and Mahadji Scindia; the Treaty of Bassein, Assaye and the last Peshwa, to the UNESCO listing of the Maratha forts in 2025: 30 chapters, a Powers layer that changes chapter by chapter, and 8 people cards.
- Catalogue: the Maratha Empire entry now opens the story, and a new Third Battle of Panipat entry opens it at chapter 23.

## 0.32.0

- Browse: “New story maps” now lists every finished story map, newest first, however long ago it was finished, instead of at most 8 from the last 45 days. The New pill still marks only those from the last 45 days.
- For maintainers: `pnpm story:ref`, `story:check` and `story:shots`, the `new-story-map` skill and `BACKLOG.md`, for adding a story without reading the engine.

## 0.31.1

- Fix: entries that share a story map no longer look like copies of it. The Bhagavad Gita, the Battle of the Ten Kings and 24 other entries are now shown as “Part of <story>” and open the story at their own chapter (for example the Ten Kings at chapter 9 of The Vedic Age) instead of at chapter 1. The build stops if a second entry links to a whole story or a chapter doesn’t exist.
- Fix: the Browse “New” row showed most of the catalogue, placeholders included, in catalogue order. It is now “New story maps”: the 8 most recently finished maps from the last 45 days, newest first, from a new `added` time on each built story in `manifest.json`. Placeholder entries never show as New.
- The Early Tamil kingdoms entry is now The Three Crowned Kings (early Tamil kingdoms), matching its story map.

## 0.31.0

- New story map in Chronicles: The Delhi Sultanate. From the raids out of Ghazni and the battles of Tarain, through Muinuddin Chishti at Ajmer, the Qutb Minar, Bakhtiyar Khalji in Bihar and Bengal, Aibak at Lahore, Chinggis Khan on the Indus, Iltutmish and Razia, Balban and the Mongol frontier, Alauddin Khalji (Devagiri, Gujarat and Malik Kafur, the Mongols at Delhi, Ranthambore and Chittor, the fixed markets, Warangal and the far south), the Tughlaqs (‘Delhi is still far’, Daulatabad, the token coins, Ibn Battuta, the breakaway of Madurai, Vijayanagara, Bengal and the Bahmanis, Firuz Shah and Ashoka’s pillars), Timur’s sack of Delhi, the regional sultanates and the Sayyids, the Lodis at Jaunpur and Agra, Kabir and Guru Nanak, to Panipat in 1526 and the sultanate’s legacy: 30 chapters, a Powers layer that changes chapter by chapter, and 23 people cards.
- Catalogue: the Delhi Sultanate entry now opens the story.

## 0.30.0

- New story map in Chronicles: The Mughal Empire. From Babur’s boyhood in Ferghana, Samarkand won and lost and the kingdom at Kabul, through the first battle of Panipat, Khanwa and Babur’s gardens, Humayun’s defeats by Sher Khan, Sher Shah’s roads and rupee, Akbar’s birth at Umarkot and Humayun’s fall on the library stairs, Akbar’s reign (Hemu and the second Panipat, the Amber alliance, Chittor, the ride to Gujarat, Haldighati, Fatehpur Sikri, the House of Worship, Todar Mal and the Ain-i Akbari, Chand Bibi, Prince Salim’s revolt), Guru Arjan, Sir Thomas Roe and Nur Jahan, the gardens of Kashmir, the Taj Mahal and Shahjahanabad, the war of succession, Shivaji, Aurangzeb’s stricter rule, the Khalsa, Golconda and the plain grave at Khuldabad, to the successor states, Nadir Shah, the third Panipat, Shah Alam II, 1857 and the exile of Bahadur Shah Zafar, and the Mughal legacy: 39 chapters, a Powers layer that changes chapter by chapter, and 24 people cards.
- Catalogue: the Mughal Empire and the First Battle of Panipat entries now open the story.
- Art: a Mughal dome glyph and a four-part garden (char bagh) glyph.

## 0.29.0

- A guided tour for first-time visitors. On a first visit the hub and the first story opened each show a short tour: a few cards that light up one part of the page at a time (the story cards, Atlas, Timeline and Browse on the hub; the chapter buttons, the chapter card, the map, the timeline and the chapter list on a story). It can be skipped at any point, and Escape closes it.
- The tour can be taken again at any time: “How it works” beside the hub’s heading, and a “?” button on every story’s map, under the zoom buttons.
- It opens by itself only once per device for the hub and once for stories, and not on a story for someone who has already read chapters here. It lives in `hub/tour.js`; the engine is unchanged and still stores nothing.

## 0.28.0

- New story map in Chronicles: Greece and Persia, the Greek city-states and the Persian empire, and where they met. From the games at Olympia, Delphi and the colonies and the thinkers of Miletus, through Cyrus and the Medes, Croesus at Sardis, Babylon and Egypt, Darius at Behistun, Persepolis, the Royal Road, Scylax down the Indus and the bridge over the Bosporus, Athens’ democracy, the Ionian Revolt, Marathon, the silver of Laurion, Xerxes at the Hellespont, Thermopylae, Salamis, Plataea and Mycale, the Delian League, the Parthenon, Persian gold and Sparta’s victory, the Ten Thousand and Mausolus, to Philip of Macedon, Alexander at the Granicus, Issus and Gaugamela, the burning of Persepolis, the last Achaemenid, the weddings at Susa and Alexander’s death in Babylon, then the first marathon in 1896 and the digging of Persepolis: 34 chapters, a Powers layer that changes chapter by chapter, and 19 people cards.
- Engine: a story can set its own whole-map view (`overview`); otherwise it uses its basemap’s.
- Near East map: widened west to take in mainland Greece (the projection and size change together, so the other stories frame the same), with the Aegean Sea named, the Pindus mountains and forest in Macedonia.
- Catalogue: Classical Greece, Achaemenid Persia and Alexander’s empire now open the story.
- Art: a Greek temple glyph, and a trireme as a traveller.

## 0.27.0

- New story map in Legends: The Churning of the Ocean (Samudra Manthan), the fourth of the Indian legends. From the story Vishvamitra tells Rama at Vishala, Durvasa’s garland and the gods’ defeat, through Vishnu’s plan and the truce with Bali, Mandara uprooted and flown to the sea on Garuda, Vasuki as the rope, the tortoise (Kurma) and his temple at Srikurmam, the poison and Shiva’s blue throat (Kailasa, Neelkanth, Surutapalli), the treasures (Kamadhenu, the white horse, Airavata, the Kaustubha jewel, the coral tree, the apsaras, Lakshmi, Varuni, Dhanvantari), the pot snatched, Mohini, Rahu and the eclipses, and the war on the shore, to the coral tree at Dwaraka, the four drops of nectar and the Kumbh Mela towns (Haridwar, Prayagraj, Ujjain, Nashik), Harsha at Prayag in Xuanzang’s account and the Kumbh Mela today: 32 chapters and 10 people cards.
- The ocean of milk is set in the Bay of Bengal only so the churning has a place on the map; the story’s note says so.
- Catalogue: the Churning of the Ocean entry now opens the story.
- Art: glyphs for the churning, a tortoise and a pot (kumbha), and a pot of nectar as a traveller.

## 0.26.0

- New story map in Legends: The Life of Krishna, the third of the Indian legends. From the voice at Devaki’s wedding, the birth in Kamsa’s prison and Vasudeva’s crossing of the Yamuna, through Gokula (Putana, the butter thief, the mortar) and Vrindavan (Kaliya, Govardhan, the rasa dance, Radha in later tradition), Akrura’s chariot, the end of Kamsa, Sandipani at Avanti, Uddhava and the song of the bee, Jarasandha’s sieges, Dwaraka in the sea, Rukmini, the Syamantaka jewel, Naraka, Usha and Aniruddha, the schoolfriend’s flattened rice, the Pandava chapters (Subhadra, the Khandava forest, Jarasandha, Shishupala, the peace mission, the Gita, the charioteer’s war, Gandhari’s curse), to the iron club, the Uddhava Gita, the hunter’s arrow at Prabhasa and the sea taking Dwaraka, then the historical record (Heliodorus at Vidisha, the Gita Govinda, Vrindavan rediscovered): 37 chapters, a Kingdoms layer and 14 people cards.
- Catalogue: the Life of Krishna entry now opens the story; a new legend entry, the Bhagavata Purana, links to it.
- Art: a flute glyph, and Garuda and a basket-bearer as travellers.

## 0.25.0

- New story map in Chronicles: The Gupta Empire. From a divided north about 300 CE and Chandragupta I’s Licchavi marriage, through Samudragupta (Harishena’s poem on the Prayagraj pillar, the Naga kings uprooted, the southern campaign to Kanchi, tribute from the frontiers, Meghavarna’s monastery at Bodh Gaya, the horse sacrifice and lyre coins), Chandragupta II (Ramagupta and Dhruvadevi, the end of the Western Kshatrapas, the boar at Udayagiri, Prabhavatigupta among the Vakatakas, Faxian, the iron pillar, Kalidasa), Kumaragupta and Nalanda, the Mandsaur silk weavers, Skandagupta against the Hunas and the Sudarshana lake, to the Sarnath Buddhas, the Damodarpur land sales, Eran under Toramana, Aryabhata, the Deogarh temple, Goparaja’s memorial, Mihirakula, Yashodharman, the last Guptas and the “golden age” question: 30 chapters, a Powers layer that changes chapter by chapter, and 15 people cards.
- Catalogue: the Gupta Empire entry now opens the story.

## 0.24.0

- New story map in Chronicles: The Satavahanas, the Deccan dynasty that followed the Mauryas in the south. From Ashoka’s edicts in the Deccan, Simuka’s coins at Kotilingala, Queen Naganika at Naneghat, Kharavela’s challenge, the Sanchi gateway and the first caves at Ajanta, through the great hall at Karla, Hala’s Seven Hundred Verses, the Periplus on Kalyan, Paithan and Tagara, Roman bronzes at Kolhapur and Nahapana’s Kshatrapas, to Gautamiputra’s revival (the Jogalthembi hoard, Gautami Balashri’s inscription), Ptolemy’s two royal seats, Rudradaman at Junagadh, the marriage recorded at Kanheri, coins in two languages, Amaravati, the portraits at Kanaganahalli, Yajna Sri’s ship coins, the break-up about 225 CE and the Shalivahana era: 23 chapters, a Powers layer that changes chapter by chapter, and 11 people cards.
- Catalogue: the Satavahana dynasty entry now opens the story.

## 0.23.0

- New story map in Legends: The Mahabharata, the second of the Indian legends. From Vyasa and Ganesha at Mana, Shantanu and Ganga, Bhishma's vow, the princesses of Kashi and Karna set adrift to Champa, through the rival cousins (Drona's tournament, Ahichchhatra, the house of lac at Varanavata, Hidimba and Baka, Draupadi's choice at Kampilya), Indraprastha (the Khandava forest, Arjuna in Manipura and Dwaraka, Jarasandha, the royal consecration), the dice game and Draupadi in the hall, the exile (Kamyaka, Bhima and Hanuman, the yaksha's questions, the year in hiding at Virata's city), Krishna's peace mission and Karna's choice, the eighteen days at Kurukshetra from the Bhagavad Gita to the night raid, to Bhishma's teachings, the horse sacrifice, the end of the Yadavas at Prabhasa, the sea taking Dwaraka, the great journey and the critical edition: 39 chapters, a Kingdoms layer and 16 people cards.
- Catalogue: the Mahabharata entry now opens the story; a new legend entry, the Bhagavad Gita, links to it.
- Art: a burning-house glyph, for the house of lac.

## 0.22.0

- New story map in Chronicles: The Chola Empire, following The Three Crowned Kings. From Vijayalaya's capture of Thanjavur about 848, Aditya's defeat of the Pallavas, Parantaka's Madurai, the Uttaramerur elections, Takkolam and Sembiyan Mahadevi, through Rajaraja I (Kandalur Salai, Sri Lanka, Vengi, the Maldives, the great temple at Thanjavur, the land survey, the Chudamani Vihara) and Rajendra I (all of Sri Lanka, the march to the Ganges, Gangaikonda Cholapuram, the raid on Srivijaya, the embassies to China, Koppam), the Chalukya Cholas (Vijayabahu, Kulottunga I, the Kalingattupparani, Sekkizhar and Kamban, Kulottunga III), to the Pandya revival and the last Chola in 1279, and the bronzes, merchant guilds and living temples: 29 chapters, a Powers layer that changes chapter by chapter, and 14 people cards.
- Catalogue: the Chola Empire entry now opens the story.
- Art: a temple tower (vimana) glyph.

## 0.21.0

- New story map in Chronicles: The Three Crowned Kings, the early Tamil kingdoms of the Cheras, Cholas and Pandyas. From the urn burials of Adichanallur and the brick town at Keezhadi, through the south as others saw it (Megasthenes’ Pandaia, Ashoka’s second rock edict, the first Tamil-Brahmi inscriptions at Mangulam, Elara in Anuradhapura, Kharavela’s league of Tamil states), the Sangam age (the assemblies of poets, the poems of love and war, the Cheras of Vanci, Karikala at Venni, Puhar, Nedunjeliyan at Talaiyalanganam, Avvaiyar and Athiyaman), the pepper and pearl trade with Rome (Muziris, Pliny, the Muziris papyrus, Arikamedu, Korkai), to the Tale of the Anklet, Puhar lost to the sea, the Kalabhra interval and the printing of the poems by Damodaram Pillai and Swaminatha Iyer: 24 chapters, a Powers layer and 12 people cards.
- Catalogue: the Early Tamil kingdoms entry now opens the story.
- Art: a palm-leaf manuscript glyph and a merchant ship traveller.

## 0.20.0

- New story map in Chronicles: The Maya. From Aguada Fénix, the oldest Maya monument, El Mirador, the San Bartolo murals and highland Kaminaljuyu, through the Classic kingdoms (Tikal's first dated stela, the arrival of Sihyaj K'ahk' in 378, Copán's founder, Tikal's defeat in 562, Calakmul and the Snake kingdom, Pakal of Palenque, Dos Pilas, Lady Six Sky of Naranjo, Tikal's victory of 695, the Yaxchilan lintels, the beheading of 18 Rabbit, Copán's Hieroglyphic Stairway and the Bonampak murals), the southern collapse and the last Long Count date in 909, to Uxmal, Chichen Itza, Mayapan, Tulum, the K'iche' and the Popol Vuh, Columbus's trading canoe, the Spanish conquest from Champotón to the burning of the books at Maní and the fall of Nojpetén in 1697, and what remains: Stephens and Catherwood, the Caste War, the decipherment, the 2018 lidar survey and the Maya today. 35 chapters, a Powers layer that changes chapter by chapter, and 18 people cards.
- Mesoamerica map: Lake Petén Itzá, drawn by hand around the island of Nojpetén (Flores).
- Catalogue: the Maya civilisation now opens the story; new entries for the fall of Nojpetén (an event) and, in legends, the Popol Vuh.
- Art: new place glyphs (a Maya temple with a roof comb, a ballcourt) and travellers (a Maya warrior and a trading canoe).

## 0.19.0

- New story map in Chronicles: The Aztec Empire, the first in the Americas. From the migration out of Aztlan, the Seven Caves and Serpent Hill, through Chapultepec, Culhuacan and the eagle on the cactus (Tenochtitlan, by tradition 1325), the Tepanecs, the chinampas and Teotihuacan, the Triple Alliance of 1428 (Itzcoatl, Nezahualcoyotl, Moctezuma I, the flowery wars, the Purépecha, the Great Temple, Soconusco and the empire of tribute), to the Spanish conquest from Cozumel and Malintzin to Cholula, the Sad Night, smallpox and the fall of Tenochtitlan in 1521, and what remains: 34 chapters, a Powers layer that changes chapter by chapter, and 15 people cards.
- New Mesoamerica map, from Sinaloa and the Gulf of Mexico to Honduras and western Cuba, simplified from Natural Earth’s public-domain coastlines, lakes and rivers, with the lakes of the Valley of Mexico about 1519 and Lake Pátzcuaro drawn by hand. Stories of the Maya can use it too.
- Catalogue: the Aztec Empire and the Fall of Tenochtitlan now open the story; new entries for the Toltecs (Tula) and, in legends, the eagle on the cactus.
- Art: new place glyphs (stepped temple, eagle on a cactus, painted book) and travellers (a Mexica walker with the god’s bundle, an eagle warrior and a conquistador).

## 0.18.0

- New story map in Chronicles: The Nanda Dynasty. The rise of Magadha from Bimbisara’s hill-ringed Rajagriha, Anga, Ajatashatru’s war with the Vajjis and the fort at Pataligrama, Shishunaga’s victory over Avanti and the council at Vaishali, through the Nanda kings (the barber’s-son stories, Mahapadma the sole ruler, Kalinga in Kharavela’s inscription, the army the Greeks feared, the Nanda treasure and the court legends), Alexander’s halt at the Beas, to Chanakya’s vow, the fall of the Nandas about 322 BCE, Mudrarakshasa, Magadha’s nameless coins and what the Mauryas inherited: 21 chapters, a Powers layer that changes chapter by chapter, and 13 people cards.
- Catalogue: the Nanda dynasty entry now opens the story.

## 0.17.0

- New story map in Chronicles: The Vedic Age. From the Indo-European roots of Vedic Sanskrit, the Sinauli carts and the Mitanni treaty's Vedic gods, through the Rigveda's land of seven rivers (fire and soma, Indra, Vishvamitra and the rivers, the Battle of the Ten Kings, the Sarasvati), the Kuru kingdom, the four Vedas, Painted Grey Ware, iron, varna and the horse sacrifice, the fire carried east to Videha, Janaka's court and the Upanishads, to the sixteen great kingdoms, the Buddha and Mahavira, Sayana's commentary, Max Müller's printed Rigveda and the 1975 agnicayana at Panjal: 26 chapters, a Lands layer that changes chapter by chapter, and 12 people cards.
- Catalogue: the Vedic period now opens the story, and a new legend entry, the Battle of the Ten Kings, links to it.

## 0.16.0

- New story map in Chronicles: Pharaonic Egypt. From the standing stones of Nabta Playa, about 5000 BCE, and the first writing at Abydos, through the unification, the pyramids of Saqqara and Giza and the town that fed their builders, the Middle Kingdom's Nubian forts and the first alphabet, the Hyksos, Hatshepsut, Megiddo, Amarna, Kadesh and Abu Simbel, to Kush, Persia, Alexander, the Ptolemies and the last hieroglyphs at Philae, and the rediscovery from the Rosetta Stone to the Grand Egyptian Museum: 29 chapters, a Powers layer that changes chapter by chapter, and 17 people cards.
- Near East map: the Nile now runs south through Nubia to the map's edge, with its Rosetta and Damietta branches through the delta, from Natural Earth 1:10m rivers. Mesopotamia shows them too.
- Catalogue: new events for the Great Pyramid of Giza and the Battle of Kadesh, in the Egypt lane; the Pharaonic Egypt and Ptolemaic Egypt entries, which already named it, now open the story instead of "to come".
- Art: new place glyphs (pyramid, temple gateway, sun disc, lighthouse, stela).

## 0.15.0

- New story map in Chronicles: The Vijayanagara Empire. From Delhi's raid on Kampili in 1327 and the founding of the city of victory on the Tungabhadra, through the Bahmani wars, Madurai, Abdur Razzaq's visit and Krishnadevaraya's reign (Goa's horse trade, the Kalinga campaigns, Raichur, the court poets and Hampi's temples), to Talikota and the sack of 1565, the last capitals at Penukonda, Chandragiri and Vellore, the Madras grant of 1639 and the ruins' rediscovery: 24 chapters, a Powers layer that changes chapter by chapter, and 15 people cards.
- South Asia map: the Krishna, Tungabhadra and Kaveri rivers, which every story on this map now shows.
- Catalogue: the Vijayanagara Empire, the Bahmani Sultanate and the Battle of Talikota link to the new story.
- Art: a temple gateway tower (gopuram) glyph and a horse traveller.

## 0.14.0

- New **Atlas** on the hub, and the first thing you see: a world map and a year. Drag the year (or press play) and every civilisation and empire alive then appears as a circle on its heartland; tap one for its summary, its story map, and what came next in the same place. Circles mark a heartland and a rough reach, never a border. The atlas and the timeline share one year, so switching tabs keeps your place in time.
- Hub: a **Start with a story** row, one card per story map with a small map of where it happens. A story you have started shows how far you got and opens where you left off.
- Stories: the whole card is now readable without opening the sheet, the chapter buttons sit at the bottom under your thumb with Next as the main one, and on a phone you can swipe the card sideways to turn the page.
- Stories: the numbered chapter circles are replaced by a chapter list with titles and dates under each phase; open it from the chapter count on the map.
- Stories: dragging the timeline shows which chapter is under your finger.
- Stories: the chapter is in the address (`/maurya/#12`), so a chapter can be shared and a reload stays put, and a story offers to continue from the chapter you stopped at.
- Stories: the last chapter leads on to another story and to the catalogue entries around it, and a card that mentions another story map links to it.
- Stories: the layer button says what it does (Show powers, Hide powers), and the back arrow returns to wherever you came from.
- Catalogue: every civilisation and dynasty has `at` and `radius` for the atlas; entry pages have a Show on the atlas button.

## 0.13.0

- New story map in Chronicles: Mesopotamia. From the pillars of Göbekli Tepe, about 9500 BCE, and the first farmers, through Uruk and the invention of writing, Sumer, Akkad, Ur, Hammurabi's Babylon, the Amarna letters and Assyria, to Nebuchadnezzar, Cyrus, the last cuneiform tablets, the rediscovery from the 1840s and the damage since 2003: 27 chapters, a Powers layer that changes chapter by chapter, and 19 people cards.
- New Near East map, from the Aegean to the Gulf of Oman, with the Tigris, Euphrates, Nile and Jordan, simplified from Natural Earth's public-domain coastlines, lakes and rivers. Egypt and Greece and Persia can use it too.
- Catalogue: new entries for the invention of cuneiform, the Third Dynasty of Ur and Kassite Babylonia, in the Mesopotamia lane; Sumer, Akkad, the Old Babylonian kingdom, the Neo-Assyrian and the Neo-Babylonian empires now link to the new story.
- Art: new place glyphs (ziggurat, clay tablet, winged bull, gate) and a chariot traveller.

## 0.12.0

- Browse: a new **Civilisations** filter, alongside Dynasties & empires, Epics & legends, Events and Routes. The Indus, Pharaonic Egypt and classical Greece are now civilisations; civilisations sit on the timeline with the dynasties.
- New region: **The Americas** (Mesoamerica, Andes, North America): Olmec, Maya, Teotihuacan, the Aztec Empire, Chavín, Moche, Tiwanaku, the Inca Empire and the Mississippian culture, with the fall of Tenochtitlan and Pizarro's capture of Atahualpa.
- European empires overseas get their own lanes: the Spanish, Portuguese, French and Dutch empires join the British Empire, with Columbus in 1492 and Vasco da Gama in 1498.
- 59 new entries in all, filling gaps across the timeline: the Vedic period and the Mahajanapadas, the Sikh Empire, the Ahoms, the Eastern Gangas and Mysore under Hyder Ali and Tipu Sultan; Minoan Crete, Mycenaean Greece, Alexander's empire, Carthage, the Vikings, Napoleon, Kievan Rus', Muscovy and the Russian Empire; Sumer, Akkad, Babylon, the Hittites, Assyria, the Seleucids, Parthians, Rashidun and Umayyad caliphates and the Safavids; Kush, Ghana, Great Zimbabwe and Songhai; the Mongols and Timurids, Silla, Goryeo, Joseon, Heian, Kamakura, Ashikaga and Tokugawa Japan, Srivijaya, the Khmer Empire and Majapahit.
- East Asia is now East & Southeast Asia. As before, the dates are approximate and still need checking against sources.

## 0.11.0

- New story map in Chronicles: The Indus Cities. From the first farmers at Mehrgarh, about 7000 BCE, through the planned cities of Mohenjo-daro, Harappa, Dholavira and Rakhigarhi, their seals and unread script, crafts and the sea trade with Mesopotamia, to the decline after about 1900 BCE and the rediscovery in the 1920s: 20 chapters on the South Asia map, an Extent layer that grows and shrinks with the civilisation, and 10 people cards for the archaeologists who found it.
- South Asia map: the Indus and the five rivers of the Punjab (Jhelum, Chenab, Ravi, Beas and Sutlej), which every story on this map now shows.
- Art: new place glyphs (brick city, seal, village, beads) and travellers (ox cart, reed boat).

## 0.10.0

- Every catalogue entry now has a summary: a short paragraph on what made it unique, its most iconic figures and its biggest achievements, shown on its entry page and used as the page description. Browse search covers summaries too.
- The build requires a summary of at most 60 words for every entry, so every new entry needs one.

## 0.9.0

- New hub: a **Timeline** of dynasties, empires and events, with time running down the page and regions as columns (India split into North & Gangetic, Deccan and Deep South). Scroll through time: a line marks the year, and the strip above lists who ruled at that moment. Four zoom levels, with region filters. Every name is readable; lanes with entries side by side get wider and scroll sideways.
- **Browse**: every entry as a card, with search, region and kind filters, "Story maps only", sorting, "Pick up where you left off" and "New".
- **Entry pages** at `/explore/<id>/` for every dynasty, event, legend and route in the new `catalogue.json`: dates, region, a slice of the timeline, its story map (or "to come"), before and after, and who ruled elsewhere at the same time.
- **Theme picker** in the top bar: Parchment (the cream theme), Night or Auto. It uses the shared `kb-theme` cookie, so the choice carries across krishnabuilds.dev.
- The catalogue's dates are approximate and still need checking against sources entry by entry.

## 0.8.0

- New story map in Chronicles: The Maurya Empire. From the Nandas of Magadha and Alexander at the Indus, through Chandragupta, Bindusara and Ashoka's Kalinga war, edicts and dhamma, to the last Maurya about 185 BCE and the rediscovery of Ashoka's inscriptions: 22 chapters on the South Asia map, a Powers layer that grows and shrinks with the empire, and 11 people cards. Chapters are tagged Archaeology, History or Tradition by their sources.
- Art: new place glyphs (Ashokan pillar, inscribed rock, stupa) and travellers (Greek soldier, war elephant, monk).

## 0.7.2

- Powers: small holdings (ports and islands) are now small solid markers with a light edge, not large dashed discs, so they no longer look like painted regions. The British Empire's Portuguese, Dutch, French and British ports in India now read as ports.
- World map: the green landscape washes are fainter and more olive, and the one over northern India is gone, so scenery no longer looks like a power's territory.

## 0.7.1

- The British Empire: British India (1858 to 1947) now includes the whole of Jammu and Kashmir at the top of the map, as maps of the time show it. The coastline data splits it along today's lines, which left the north cut off.

## 0.7.0

- New story map in Chronicles: The British Empire. From John Cabot's voyage in 1497 to the handover of Hong Kong in 1997, on a world map: 36 chapters, a Powers layer showing the British Empire gain and lose lands chapter by chapter alongside the dominions and the Spanish, Portuguese, Dutch and French empires (plus Germany, the Belgian Congo, the United States and Japan while they matter), and 17 people cards. It follows how colonies passed between empires: Jamaica, New York, Gibraltar, Canada, the Cape, Ceylon, Malta and the German colonies.

## 0.6.0

- Engine: world maps. A new `world` basemap (every continent, simplified from Natural Earth's public-domain coastlines), land shapes with holes for inland seas such as the Caspian, and a thinner coastal glow for wide maps.
- Engine: realms that change over time. A realm can be made of pieces, each shown only in the chapters it belongs to, plus dots for ports and islands too small to outline; its label can move as it changes. This lets an empire gain and lose lands chapter by chapter.
- Engine: a story can show only the current chapter's routes instead of the whole journey so far, and can set the language of its native-language names (no longer always Hindi).
- Art: new place glyphs: flag, treaty, anchor and chain.

## 0.5.1

- Company, Crown and Freedom: the 1947 map now shows Jammu and Kashmir as part of India, labelled on the map, with a Powers card on its accession to India on 26 October 1947. India's card notes when Kashmir, Junagadh and Hyderabad joined.

## 0.5.0

- Tap any place on the map, at any point in the story, to see every chapter that happens there or whose route starts or ends there, with each chapter's text and a link to jump to it. Places you haven't reached yet work too. Pins can also be reached with the keyboard (Tab, then Enter). Dragging the map from a pin doesn't open it.

## 0.4.0

- New story map in Chronicles: Company, Crown and Freedom. The East India Company's arrival in 1600, its conquest of India, Crown rule after 1857, and the struggle for independence to 15 August 1947: 32 chapters, a timeline from 1600 to 1947, routes (the first ships, Plassey, 1857, the Salt March, the INA, partition), a Powers layer and 24 people cards.
- Engine: People cards. A story can list people; each chapter shows who appears in it, and a person's card has their dates, role, a short life and links to every chapter they appear in.
- Engine: a third source tag, History, for stories from the historical record.
- Art: new place glyphs (trading post, fort, battle, crown, spinning wheel, salt, memorial) and travellers (ship, Company soldier, sepoy, marcher, INA soldier, refugees).
- Chronicles now covers empires and recorded history, not only the ancient world.

## 0.3.0

- Zoom and pan the map without zooming the page: pinch and drag on phones; scroll wheel or trackpad pinch, drag and double-click on laptops; and + and − buttons (or the + and − keys) everywhere. While you hold the camera the story leaves it alone; the next chapter or Whole map takes it back.

## 0.2.1

- Fix: on laptops and desktops, a kingdom's card now shows its dynasty, capital, role and ties, not just the ruler.
- Narrow phones: the story's "when" label stays on one line; the title shortens instead.

## 0.2.0

- First story map: Rama’s Journey (the Ramayana), 16 chapters with routes, a timeline, Play/Back/Next and a kingdoms layer.
- The engine (`engine/src`) draws any story from data: a basemap, the story's own `story.json` and the shared art library.
- Story Maps is live on the krishnabuilds.dev app list and in the site links.

## 0.1.0

- New app: hub page listing Legends, Chronicles and Deep Time, with eight stories marked coming soon.
- One placeholder page per story and a 404 page, each self-contained, in the painted theme (light and dark, following the shared `kb-theme` cookie).
- Yatra One and Tiro Devanagari Hindi self-hosted (Latin and Devanagari subsets).
- Deploys to story-maps.krishnabuilds.dev.

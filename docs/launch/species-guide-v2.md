# Species Guide v2: Checked Against Sources (Dec 2026)

The species guide (`app/www/species-data.js`, rules in `app/www/species.js`) feeds Will It Fit?, auto-filled targets, "is this the
right species?" matching and the care cards. Version 1 (554 entries) was written mostly from memory and search snippets: the earlier
jobs could not open the care sites. This job could, so **every entry was checked against fetched pages**, and the guide grew to
**745 entries**.

| | Before | After |
|---|---|---|
| Entries | 554 | 745 (191 new) |
| Freshwater / brackish / saltwater | 406 / 15 / 133 | 584 / 17 / 144 |
| Entries with listed sources | 0 (sources were a separate doc, many "not read") | 745 (`src` keys, `checked: "2026-12"`) |
| Entries with a value corrected | | 235 (plus 17 with only search names changed) |
| Scientific names updated | | 48 (old name kept as a synonym) |
| Marked approximate (fewer than 2 reachable sources) | | 86 |

New entries by group: tetras, rasboras, barbs and danios 30 · livebearers, killifish and rainbowfish 33 · cichlids 25 · catfish, plecos
and loaches 38 · gouramis, wild bettas, gobies, puffers and oddballs 29 · shrimp, snails, crayfish and crabs 25 · saltwater 11.

## How It Was Checked

- **Sources reachable from the job:** Seriously Fish (species profiles with a "Quick facts" block: max standard length, tank size,
  °F, pH, dGH, temperament, social), FishBase (valid name, max length, habitat pH/dH/°C, "aquarium keeping" notes), Wikipedia and
  Aquarium Co-Op's care guides. PlanetCatfish answered 403, Shrimp Now is a parked domain, other sites were blocked, so
  invertebrates rest on Wikipedia and Aquarium Co-Op only.
- A script fetched and parsed Seriously Fish, FishBase and Wikipedia for every scientific name and synonym (Seriously Fish and FishBase
  both redirect an old name to the valid one, which also checked the names). Seven research helpers then went through one group each,
  entry by entry, with the parsed figures and the page text, and fetched Aquarium Co-Op guides and pages for new species.
- **Minimal churn:** a value was kept when it sat inside what the sources support (temperature within 2 °F per end, pH within 0.3, GH
  within 2, size within 15%, tank within the sources' recommendations). Otherwise it moved to the sources. Adult size is aquarium
  total length (standard length × about 1.2). Wild maximum lengths were not used where aquarium fish stay smaller (see below).
- **"About"** (`unc`): every field no source confirmed. KH is rarely published, so it stays "About" nearly everywhere it was before.
  Approximate entries have every number marked "About".
- **Provenance:** each entry has `src` (for example `"sf:petitella-bleheri"`, `"fb:Petitella-bleheri"`, `"wp:Petitella_bleheri"`,
  `"ac:rummy-nose-tetra"`) and `checked: "2026-12"`. The table `window.SPECIES_SOURCES` at the end of the data file maps a key to its URL;
  `SpeciesData.sources(sp)` returns the sites and the line the care card shows: **"Sources: Seriously Fish, FishBase, Wikipedia · Checked Dec 2026"**.
  The full URL list is `docs/launch/species-guide-sources.md`.

## Stephen's Own Animals

- **Betta:** every value confirmed (Seriously Fish, FishBase, Wikipedia, Aquarium Co-Op); nothing changed.
- **Axolotl:** confirmed coldwater, 60-68 °F, no tropical heater (Wikipedia: 61-64 °F ideal, above 75 °F dangerous). Only Wikipedia
  was reachable for it. GH, KH and the 29 gal smallest tank are "About". Wikipedia suggests about 40 gal for one adult; 29 gal was kept.
- **Endlicher's Bichir (Linguini):** scientific name is now *Polypterus endlicherii* (FishBase and Seriously Fish spelling; the old
  spelling still finds it). Size 30 in and 75-82 °F confirmed. Seriously Fish asks for an 84 × 48 in base. The smallest tank stays
  200 gal, now "About", because the earlier sources ranged 90-200 gal.
- **Cherry shrimp:** *Neocaridina davidi* and its values confirmed (Wikipedia, Aquarium Co-Op). Its main name is now **Cherry Shrimp**
  (id `neocaridina-shrimp` kept). The main color lines have their own entries now: Blue Dream, Blue Velvet, Yellow, Orange Sunkist, Green
  Jade, Chocolate / Black Rose, Snowball and Rili. Red grades (Red Cherry, Fire Red, Bloody Mary) stay with Cherry Shrimp.
- **Amano shrimp:** *Caridina multidentata* confirmed (old name *C. japonica* kept); larvae need brackish or salt water, so it doesn't breed
  in the tank. Group size 6 is now "About" (Aquarium Co-Op says a group isn't required).

## Notable Corrections (Old → New)

**Names** (old names kept as synonyms, so search and matching still find them):
- Corydoras follow the 2024 split: Panda, Sterbai, Julii, Habrosus, Adolfoi and others → *Hoplisoma*; Pygmy and Hastatus →
  *Gastrodermus*; Emerald and Skunk → *Brochis*; Bronze (and Orange Venezuelan) → *Osteogaster aenea*.
- Tetras: Serpae, Bleeding Heart, Black Phantom, Red Phantom, Rosy → *Megalamphodus*; Head-and-Tail-Light → *Holopristis ocellifera*;
  Diamond → *Makunaima pittieri*; Red Eye → *Bario sanctaefilomenae*.
- Denison Barb → *Dawkinsia denisonii*; Flying Fox → *Epalzeorhynchos kalopterum*; Indian Glassfish → *Chanda ranga*; Rainbow Shiner →
  *Hydrophlox chrosomus*; Red Rainbowfish → *Glossolepis incisa*.
- Jewel Cichlid → *Rubricatochromis bimaculatus*; T-Bar → *Amatitlania sajica*; Zebra Obliquidens → *Haplochromis latifasciatus*;
  Teacup Stingray → *Potamotrygon orbignyi*.
- Ghost Shrimp → *Palaemon paludosus*; Japanese Trapdoor Snail → *Heterogen japonica*; Red Claw Crab → *Parasesarma bidens*.
- Saltwater: Maroon Clownfish → *Amphiprion biaculeatus*; Flame Angel → *Centropyge loriculus*; Purple Dottyback → *Pictichromis
  porphyrea*; Sailfin Tang → *Zebrasoma velifer*; Antennata Lionfish → *Pteropterus antennatus*; Bartlett's Anthias → *Nemanthias
  bartlettorum*; Panther Grouper → *Chromileptes altivelis*; Fuzzy Dwarf Lionfish → *Neochirus brachyptera*.

**Groups:** 22 saltwater invertebrates (snails, conch, shrimp, crabs, urchins, starfish, sea hare, cucumber, clam, worm, Condy Anemone) were
labelled Fish. They are now Snail, Shrimp, Crab or Invert, so typing "shrimp" finds them and Will It Fit? no longer counts them in crowding.

**Split into their own entries** (were synonyms of a different species): Three Stripe Cory (*C. trilineatus*, from Julii), Dwarf
Petricola (*S. lucipinnis*), Black Kuhli Loach (*P. oblonga*), Butterfly Hillstream and Gastromyzon, Starlight Bristlenose (L183), Royal
Farlowella, Glass Bloodfin (*Prionobrama filigera*, from Bloodfin Tetra), the Neocaridina and Caridina lines above.

**Tank changes** (smallest US gallons):
- Up: Scissortail Rasbora 30→55 (now 5 in), Siamese Algae Eater 30→55 (Aquarium Co-Op), Red Bellied Piranha 125→180, Glowlight Tetra
  10→15, Yoyo Loach 40→55, Colombian Shark Catfish and Banded Leporinus 125→180, Clown Killifish 5→10, Frontosa 125→180, Motoro Stingray
  300→400, Green Terror 55→75, Demon Eartheater 90→125, Orange Chromide 30→55, Compressiceps 40→55, Brevis 10→20, Julidochromis 20→30,
  Dragon Goby 75→110, Needlenose Gar 125→180, Black Diamond and Pearl Stingray 350→400, Threadfin Rainbowfish 10→15.
- Down: Lionhead 55→30, Macmaster's Apisto 30→20, Zebra Obliquidens 75→55, Medaka 20→10, Red Neon and Gertrude's Blue-Eye 20→10,
  Celebes Rainbowfish 40→29, Blackcap Basslet 55→30.

**Adult sizes:** 115 corrected. The largest moves: Jewel Cichlid 4.5→6 in, Rainbow Cichlid 4→6, Jack Dempsey 8→10, Dojo Loach 8→11, Red Tail
Catfish 40→48, Iridescent Shark 36→48, Indian Glassfish 2.5→3.7, Red Eye Tetra 2.4→3.3, Blind Cave Tetra 3→4.5, Hi-Fin Banded Shark
54→42, Thunderbolt Crayfish 6→4, Pearl Stingray 31→24, White-Edged Betta 2→1.4, Mosquitofish 2.8→2. Where the sources gave a wild
record that aquarium fish rarely reach, an aquarium size was used and marked "About": Clown Knifefish 30 in (wild 39), Scat 12 (15),
Archerfish 10 (12), Golden Pencilfish 2.5 (3.1), Bumblebee Cichlid 6 (FishBase 5), Star Sapphire 8 (7).

**Water:** German Blue Ram 78-85 → 80-85 °F; Endler's 72-82 → 75-82 °F; Medaka 60-80 → 60-75 °F; Red Neon Blue-Eye 72-81 → 68-78 °F;
Mosquitofish 60-85 → 64-81 °F; Teacup Stingray 77-84 → 75-79 °F; Motoro 77-84 → 75-81 °F; Golden Wonder Killifish 72-79 → 75-81 °F;
Fancy Goldfish 65-74 → 65-72 °F; Archerfish GH 20-30; Silver Datnoid pH 7.5-9.

## Will It Fit? Before And After

`test/test1141.js` runs the same Will It Fit? checks with the old guide (saved as `test/fixtures/species-v1-fit.json`) and the new one.
It covers Stephen's seven tanks and every tank of the 100-tank big room, adding 34 common species to each and each tank's own species:
3,781 results. **20 changed (0.5%)**, all for these reasons:
- German Blue Ram, low end 78→80 °F: it no longer shares water with fish that top out at 79 °F. This is the one change in Stephen's own
  tanks (adding a ram to the Betta Sorority is now a conflict).
- Endler's low end 72→75 °F: Endlers and White Clouds (60-72 °F) share no temperature.
- Bronze/Albino Cory 2.5→3 in: the Cory Tank and 20 gal tanks with Albino Corys count as fuller, so crowding shows for an Angelfish,
  Axolotl, Bristlenose, Tiger Barbs or Fancy Goldfish. Those were already conflicts or worth-knowing there.
- Names: 7 big-room shrimp names (Blue Dream, Yellow Goldenback, Green Jade, Black Rose, Chocolate, Snowball, Carbon Rili) now link to
  their color line's own entry: the same species with the same care values.

Rows already linked in Stephen's tanks keep their ids; no id was removed or renamed.

## Still Approximate (86)

Fewer than two reachable sources, so every number shows "About". Most are invertebrates (Seriously Fish and FishBase don't cover them),
hybrids and trade-name fish:

acei-cichlid, african-clawed-frog, amiets-killifish, apricot-crayfish, arrow-crab, astraea-snail, babaulti-shrimp, black-devil-snail,
blood-parrot-cichlid, blue-eye-cichlid, blue-leg-hermit-crab, blue-linckia-starfish, blue-phantom-pleco, bubble-tip-anemone,
bumblebee-catfish, camel-shrimp, candy-cane-tetra, celebes-halfbeak, cerith-snail, chalinochromis, chocolate-chip-starfish,
chopstick-snail, colombian-ramshorn, condy-anemone, coral-banded-shrimp, electric-blue-acara, electric-blue-crayfish, emerald-crab,
fairy-wrasse, feather-duster-worm, fighting-conch, fire-belly-newt, fire-shrimp, flowerhorn-cichlid, gold-laser-cory, harlequin-shrimp,
hongi-cichlid, japanese-fire-belly-newt, japanese-trapdoor-snail, king-tiger-pleco, lapradei-bichir, limpet-nerite-snail,
long-spined-urchin, marbled-crayfish, matano-crab, maxima-clam, nassarius-snail, peacock-cichlid, peacock-mantis-shrimp,
peppermint-shrimp, piano-snail, pincushion-urchin, pistol-shrimp, pom-pom-crab, porcelain-crab, queen-arabesque-pleco, quilted-melania,
red-claw-crab, red-head-tapajos, red-striped-eartheater, red-swamp-crayfish, rosy-loach, rubber-eel, ruby-red-dragonet,
sally-lightfoot-crab, sand-sifting-starfish, saulosi-cichlid, scarlet-hermit-crab, scarlet-pleco, sea-hare, serpent-star, sexy-shrimp,
sixspot-sleeper-goby, skunk-cleaner-shrimp, spanish-ribbed-newt, springers-dottyback, taiwan-reef-cichlid, thunderbolt-crayfish,
tiger-tail-cucumber, trochus-snail, turbo-snail, tuxedo-urchin, umbee-cichlid, weitzmani-cory, whiptail-catfish, yabby.

Of these, Rosy Loach, Red Head Tapajos, Electric Blue Acara, Turbo Snail, Babaulti Shrimp, Candy Cane Tetra, Gold Laser Cory, Blue Phantom
Pleco, Taiwan Reef Cichlid and Sea Hare had no species page at all; their `src` is the genus (or parent species) page.

**Also weak:** saltwater temperature, pH and salinity are the standard reef ranges (72-80 °F, pH 8.0-8.4, 1.020-1.026) and mostly "About";
reef tank sizes could rarely be confirmed. Catalina Goby's cool range (60-72 °F) is from general knowledge.

## Open Questions For Later

- Dwarf Snakehead (*Channa gachua*) still lists *C. bleheri* and *C. andrao* as synonyms; Seriously Fish treats them as separate species.
  Its note about state lines wasn't checked.
- Aquarium Co-Op says Flagfish, Boesemani and Dwarf Neon Rainbowfish eat cherry shrimp; `pred` was left off to keep Will It Fit? stable.
- Japanese Trapdoor Snail still answers to "Chinese Mystery Snail" (a different species with the same care), so typing it finds something.
- Not added for lack of a reliable page: L002, L024, L129, L340, L397, Rainbow Emperor Tetra (its name is a synonym on Emperor Tetra).

## Tests

- `test/test1140.js`: 700+ entries, old ids kept, provenance on every entry (known site keys, real URLs, checked Dec 2026), sane ranges,
  Stephen's animals, old scientific names / L and C numbers / trade names still match, and the care card's sources line.
- `test/test1141.js`: the Will It Fit? before-and-after above.
- Updated for intended changes: test330 (size cap 320 → 460 KB, since the guide loads on first use; color lines), test331, test334, test335
  (Blue Dream now its own entry, Cherry Shrimp's new name), test470, test471 ("About" where a value is now less sure or now confirmed).


## v2.1: Second Sources (Dec 2026)

A second pass looked for a second site for the approximate invertebrates and amphibians, and for Stephen's Amano shrimp, nerite and
mystery snails (cherry shrimp already had four sources and no "About" field). One research helper searched all 273 Aquarium Co-Op blog
pages for every name and read the Wikipedia pages.

- **Sources:** Shrimp Now is still a parked domain, Fishkeeping World is blocked from the session, and Josh's Frogs' pages are a
  script-only shop with no care text, so the pass used the same four sites. Seriously Fish and FishBase don't cover invertebrates.
- **Rule:** a field is firmed (no more "About") only when two sites give values that agree. A Co-Op page that agrees with a stored value
  that Wikipedia doesn't give adds a second site but doesn't firm the field.
- **No values changed**, so Will It Fit? doesn't change at all (test1141 still shows only the v2 changes).
- **Stephen's animals:** Amano shrimp, nerite and mystery snail already had Wikipedia and their Co-Op care guides; no other page
  settles their KH, temperature, GH or group size, so those stay "About". Axolotl gains Co-Op's 40 gallon oddball guide
  (60-68 °F, pH 6.5-8.0, 9-12 in, all matching the guide); its tank size stays "About" (Co-Op's 40 gal is for two or three).
- **Not settled:** Co-Op says keep Electric Blue Crayfish below 70 °F (guide 65-78 °F) and Sulawesi Cardinal Shrimp in GH 6-12 (guide
  5-8); both stay as they were and "About". No Co-Op care values exist for the saltwater invertebrates or the newts.
- **Not covered:** the 30 approximate fish (hybrids, trade names, rare imports) were left for a later pass.

| | v2 | v2.1 |
|---|---|---|
| Approximate (sources doc) | 86 | 84 |
| Entries given a second site | | 4 |
| Values changed | | 0 |

### Firmed In v2.1 (4)

- `electric-blue-crayfish`: + Aquarium Co-Op 30 gallon oddball guide (4-6 in, 30 gal, keep one per tank: matches the guide); now two
  sites, no longer approximate; size, tank and group stay "About" (Wikipedia gives none of them).
- `red-claw-crab`: + Aquarium Co-Op brackish aquarium guide (salinity 1.004-1.012 around the guide's 1.005-1.008); now two sites, no
  longer approximate; salinity stays "About" (a general brackish range).
- `sulawesi-cardinal-shrimp`: + Aquarium Co-Op warm water fish guide (80-88 °F against Wikipedia's 81-88 °F, 1 in); its first site
  was two Wikipedia pages. Tank size stays "About" (Co-Op only).
- `axolotl`: + Aquarium Co-Op 40 gallon oddball guide (see above).

### Now Fully Two-Site

All four above have two sites (some fields still "About"). Still on one site but not marked approximate in v2 (a species page and its
genus page on Wikipedia): pinocchio-shrimp, cpo-crayfish, cajun-dwarf-crayfish, fiddler-crab, vampire-crab, pearl-stingray, opae-ula, panther-crab, yellow-goldflake-shrimp, sulawesi-harlequin-shrimp, pagoda-snail, rainbow-land-crab.

### Still Approximate (84)

`acei-cichlid`, `african-clawed-frog`, `amiets-killifish`, `apricot-crayfish`, `arrow-crab`, `astraea-snail`, `babaulti-shrimp`, `black-devil-snail`, `blood-parrot-cichlid`, `blue-eye-cichlid`, `blue-leg-hermit-crab`, `blue-linckia-starfish`, `blue-phantom-pleco`, `bubble-tip-anemone`, `bumblebee-catfish`, `camel-shrimp`, `candy-cane-tetra`, `celebes-halfbeak`, `cerith-snail`, `chalinochromis`, `chocolate-chip-starfish`, `chopstick-snail`, `colombian-ramshorn`, `condy-anemone`, `coral-banded-shrimp`, `electric-blue-acara`, `emerald-crab`, `fairy-wrasse`, `feather-duster-worm`, `fighting-conch`, `fire-belly-newt`, `fire-shrimp`, `flowerhorn-cichlid`, `gold-laser-cory`, `harlequin-shrimp`, `hongi-cichlid`, `japanese-fire-belly-newt`, `japanese-trapdoor-snail`, `king-tiger-pleco`, `lapradei-bichir`, `limpet-nerite-snail`, `long-spined-urchin`, `marbled-crayfish`, `matano-crab`, `maxima-clam`, `nassarius-snail`, `peacock-cichlid`, `peacock-mantis-shrimp`, `peppermint-shrimp`, `piano-snail`, `pincushion-urchin`, `pistol-shrimp`, `pom-pom-crab`, `porcelain-crab`, `queen-arabesque-pleco`, `quilted-melania`, `red-head-tapajos`, `red-striped-eartheater`, `red-swamp-crayfish`, `rosy-loach`, `rubber-eel`, `ruby-red-dragonet`, `sally-lightfoot-crab`, `sand-sifting-starfish`, `saulosi-cichlid`, `scarlet-hermit-crab`, `scarlet-pleco`, `sea-hare`, `serpent-star`, `sexy-shrimp`, `sixspot-sleeper-goby`, `skunk-cleaner-shrimp`, `spanish-ribbed-newt`, `springers-dottyback`, `taiwan-reef-cichlid`, `thunderbolt-crayfish`, `tiger-tail-cucumber`, `trochus-snail`, `turbo-snail`, `tuxedo-urchin`, `umbee-cichlid`, `weitzmani-cory`, `whiptail-catfish`, `yabby`.

### Name Fixes (v2.1)

- "Cherax boesemani", "Boesemani Crayfish" and "Rainbow Crayfish" found the Boesemani Rainbowfish. *C. boesemani* and *C. pulcher*
  (Thunderbolt) are separate species, so *C. boesemani* has its own entry now: **Boesemani Crayfish** (`boesemani-crayfish`, new; the guide
  has 746 entries). Blue Moon and Supernova moved to it from Thunderbolt Crayfish (Wikipedia lists them as *C. boesemani* color lines);
  "Thunderbolt Blue Moon" (a hybrid sold under that name) stays on Thunderbolt. Only Wikipedia covers it (size 5-6 in), so it is
  approximate and every number shows "About"; its care follows the closely related Thunderbolt. Kept alone like other big crayfish (test1165).


### Tankmate Fixes (v2.1)

QA found the axolotl and Comet Goldfish listed as each other's Good Tankmates, and Exodon with several. Two new optional fields
fix this class of error, and `warnings()`, Will It Fit? (`fit()`) and `mates()` all read them:

- `solo: true`: kept with its own kind only. Any other fish, amphibian, crayfish or crab with it is a conflict ("best kept with their own
  kind only"); snails and the animal's own group are fine. Set on 25: Exodon, Pea Puffer, Flowerhorn Cichlid, Electric Blue Crayfish, Marbled Crayfish, Red Claw Crayfish, Red Claw Crab, Fiddler Crab, Axolotl, African Clawed Frog, Fire Belly Newt, Fahaka Puffer, Mbu Puffer, Red Swamp Crayfish, Thunderbolt Crayfish, Yabby, Panther Crab, Red Eye Puffer, Red Tail Red Eye Puffer, Congo Puffer, Japanese Fire Belly Newt, Spanish Ribbed Newt, Apricot Crayfish, Matano Crab, Rainbow Land Crab.
- `grp` / `rivals`: kinds that fight. Male bettas (and Emerald, Mahachai and Peaceful Bettas, Paradise Fish) list `rivals: ["labyrinth"]`
  against the larger gouramis (`grp: "labyrinth"`; Honey, Sparkling, Chocolate and Licorice Gouramis are left out, as they are small and
  peaceful). The Labeo sharks (Red Tail, Rainbow, Black Shark Minnow, Flying Fox) are rivals of one another ("tend to fight").
- In Will It Fit?, 5 results on Stephen's tanks change, all correct: an electric blue crayfish in the Bichir or Axolotl tank, Fancy
  Goldfish with the axolotl, Tiger Barbs with the crayfish, a Dwarf Gourami with the sorority bettas (test1141 explains them).
  Existing tank tips: the Crayfish tank (electric blue crayfish with White Clouds) and the Murder Bowl (Exodons with feeder guppies) each
  get one more tip.
- Left as is after review: Malawi cichlids list Tanganyikans with the same water (mixing them is debated); Amazon Puffers list gouramis
  (they nip, but gouramis aren't marked long-finned); CPO and Cajun dwarf crayfish keep small fast fish (Co-Op's advice).

Good lists that changed (55 species; removed tankmates, then any that moved up into the top 8):

- **Exodon** (`exodon`): no longer lists Flying Fox, Severum, Yoyo Loach, Blood Parrot Cichlid, Angelicus Loach, Rainbow Shark, Banded Gourami, Amazon Puffer.
- **Buenos Aires Tetra** (`buenos-aires-tetra`): no longer lists Thunderbolt Crayfish; now lists Banded Gourami.
- **Blind Cave Tetra** (`blind-cave-tetra`): no longer lists Thunderbolt Crayfish; now lists Blue Panchax.
- **Tiger Barb** (`tiger-barb`): no longer lists Thunderbolt Crayfish; now lists Blue Panchax.
- **Rosy Barb** (`rosy-barb`): no longer lists Thunderbolt Crayfish; now lists CPO Crayfish.
- **Odessa Barb** (`odessa-barb`): no longer lists Thunderbolt Crayfish; now lists American Flagfish.
- **Iridescent Shark** (`iridescent-shark`): no longer lists Mbu Puffer; now lists Fire Eel.
- **Dojo Loach** (`dojo-loach`): no longer lists Spanish Ribbed Newt, Axolotl; now lists Sterlet.
- **Betta** (`betta`): no longer lists Banded Gourami, Three Spot Gourami, Emerald Betta; now lists Knife Livebearer, Honey Gourami, Blue Panchax.
- **Paradise Fish** (`paradise-fish`): no longer lists Three Spot Gourami; now lists White-Cheeked Goby.
- **Comet Goldfish** (`comet-goldfish`): no longer lists Spanish Ribbed Newt, Axolotl; now lists Empire Gudgeon, Ceylonese Combtail.
- **Fancy Goldfish** (`fancy-goldfish`): no longer lists Spanish Ribbed Newt; now lists Giant Danio.
- **Bumblebee Goby** (`bumblebee-goby`): no longer lists Fiddler Crab, Red Claw Crab.
- **Pea Puffer** (`pea-puffer`): no longer lists Three Spot Gourami, Lionhead Cichlid, Knife Livebearer, Black Skirt Tetra, Kribensis, Honduran Red Point, Turquoise Killifish, Banded Gourami.
- **Red Tail Shark** (`red-tail-shark`): no longer lists Rainbow Shark; now lists Common Pleco.
- **Rainbow Shark** (`rainbow-shark`): no longer lists Red Tail Shark; now lists Common Pleco.
- **Flowerhorn Cichlid** (`flowerhorn-cichlid`): no longer lists Gold Spot Sailfin Pleco, Gold Nugget Pleco, Chocolate Cichlid, Threadfin Acara, Red Striped Eartheater, Sunshine Pleco, Green Phantom Pleco, Magnum Pleco.
- **Electric Blue Crayfish** (`electric-blue-crayfish`): no longer lists Blind Cave Tetra, Redtail Splitfin, Lionhead Cichlid, Buenos Aires Tetra, Three Spot Gourami, Butterfly Splitfin, Rosy Barb, Swordtail.
- **Marbled Crayfish** (`marbled-crayfish`): no longer lists Blind Cave Tetra, American Flagfish, Buenos Aires Tetra, Tequila Splitfin, Lionhead Cichlid, Redtail Splitfin, Three Spot Gourami, Rosy Barb.
- **Red Claw Crayfish** (`red-claw-crayfish`): no longer lists T-Bar Cichlid, Lionhead Cichlid, Three Spot Gourami, Kissing Gourami, Zebra Obliquidens, Common Pleco, Rainbow Shark, Red Tail Shark.
- **Red Claw Crab** (`red-claw-crab`): no longer lists Bumblebee Goby, Dragon Goby.
- **Fiddler Crab** (`fiddler-crab`): no longer lists Bumblebee Goby, Dragon Goby.
- **Axolotl** (`axolotl`): no longer lists Pearl Cichlid, Spanish Ribbed Newt, Comet Goldfish, Bluegill, Fancy Goldfish, Dojo Loach, Chinese Snakehead, Assamese Snakehead.
- **African Clawed Frog** (`african-clawed-frog`): no longer lists Playfair's Panchax, Buenos Aires Tetra, American Flagfish, Redtail Splitfin, Blind Cave Tetra, Rosy Barb, Blue Panchax, White-Cheeked Goby.
- **Fire Belly Newt** (`fire-belly-newt`): no longer lists Rosy Red Minnow, Zebra Danio, Gold Barb, Pearl Danio, Peppered Cory, Bloodfin Tetra, Bluefin Killifish, Checker Barb.
- **Spotted Gar** (`spotted-gar`): no longer lists Mbu Puffer; now lists Lapradei Bichir.
- **Fahaka Puffer** (`fahaka-puffer`): no longer lists Redhead Cichlid, Featherfin Squeaker, Sailfin Pleco, Common Pleco, Senegal Bichir, Kissing Gourami, Nicaragua Cichlid, Giant Gourami.
- **Mbu Puffer** (`mbu-puffer`): no longer lists Channel Catfish, Giant Gourami, Florida Gar, Spotted Gar, Common Pleco, Iridescent Shark, Sailfin Pleco, Endlicher's Bichir.
- **Tiger Shovelnose Catfish** (`tiger-shovelnose-catfish`): no longer lists Mbu Puffer; now lists Giant Gourami.
- **Channel Catfish** (`channel-catfish`): no longer lists Mbu Puffer; now lists Six-Bar Distichodus.
- **Bluegill** (`bluegill`): no longer lists Axolotl; now lists Palmas Bichir.
- **Dragon Goby** (`dragon-goby`): no longer lists Red Claw Crab; now lists Bumblebee Goby.
- **Peaceful Betta** (`peaceful-betta`): no longer lists Betta; now lists Kribensis.
- **Guenther's Notho** (`guenthers-notho`): no longer lists Thunderbolt Crayfish; now lists Banded Gourami.
- **Red Swamp Crayfish** (`red-swamp-crayfish`): no longer lists Blind Cave Tetra, Three Spot Gourami, Lionhead Cichlid, Redtail Splitfin, Buenos Aires Tetra, Rainbow Cichlid, Honduran Red Point, Butterfly Splitfin.
- **Thunderbolt Crayfish** (`thunderbolt-crayfish`): no longer lists Lionhead Cichlid, Tiger Barb, Three Spot Gourami, Buenos Aires Tetra, Black Skirt Tetra, Red Hump Eartheater, Banded Gourami, Odessa Barb.
- **Yabby** (`yabby`): no longer lists Butterfly Splitfin, Blind Cave Tetra, Swordtail, T-Bar Cichlid, Three Spot Gourami, Rainbow Cichlid, Honduran Red Point, Zebra Obliquidens.
- **Panther Crab** (`panther-crab`): no longer lists Three Spot Gourami, Lionhead Cichlid, Zebra Obliquidens, Knife Livebearer, Honduran Red Point, Buenos Aires Tetra, Kissing Gourami, T-Bar Cichlid.
- **Rainbow Shiner** (`rainbow-shiner`): no longer lists Fire Belly Newt; now lists Everglades Pygmy Sunfish.
- **Chinese High-Fin Banded Shark** (`chinese-high-fin-banded-shark`): no longer lists Spanish Ribbed Newt; now lists Denison Barb.
- **Red Hump Eartheater** (`red-hump-eartheater`): no longer lists Thunderbolt Crayfish; now lists Three Spot Gourami.
- **Emerald Betta** (`emerald-betta`): no longer lists Betta; now lists Amiet's Killifish.
- **Mahachai Betta** (`mahachai-betta`): no longer lists Three Spot Gourami, Betta; now lists Kribensis, Wrestling Halfbeak.
- **Chinese Snakehead** (`chinese-snakehead`): no longer lists Axolotl; now lists Gangetic Leaffish.
- **Assamese Snakehead** (`assamese-snakehead`): no longer lists Axolotl; now lists Common Pleco.
- **Red Eye Puffer** (`red-eye-puffer`): no longer lists Rachov's Notho, Green Fire Tetra, Serpae Tetra, Tiger Barb, Kribensis, Golden Wonder Killifish, Cockatoo Apistogramma, Lionhead Cichlid.
- **Red Tail Red Eye Puffer** (`redtail-red-eye-puffer`): no longer lists Black Skirt Tetra, Green Fire Tetra, Lionhead Cichlid, Rachov's Notho, Tiger Barb, Three Spot Gourami, Blue Panchax, Golden Wonder Killifish.
- **Congo Puffer** (`congo-puffer`): no longer lists Three Spot Gourami, Lionhead Cichlid, Knife Livebearer, Kribensis, Golden Wonder Killifish, Banded Gourami, Firemouth Cichlid, Honduran Red Point.
- **Japanese Fire Belly Newt** (`japanese-fire-belly-newt`): no longer lists Rosy Red Minnow, Gold Barb, Spanish Ribbed Newt, Peppered Cory, Fire Belly Newt, Bluefin Killifish, Rainbow Shiner, Butterfly Hillstream Loach.
- **Spanish Ribbed Newt** (`spanish-ribbed-newt`): no longer lists Fancy Goldfish, Dojo Loach, Comet Goldfish, Japanese Fire Belly Newt, Australian Rainbowfish, Rubber Lip Pleco, Denison Barb, Axolotl.
- **Green Fire Tetra** (`green-fire-tetra`): no longer lists Thunderbolt Crayfish; now lists Three Spot Gourami.
- **Balzanii Eartheater** (`balzanii-eartheater`): no longer lists Thunderbolt Crayfish; now lists Banded Gourami.
- **Apricot Crayfish** (`apricot-crayfish`): no longer lists Black Skirt Tetra, Lionhead Cichlid, Three Spot Gourami, Buenos Aires Tetra, Tiger Barb, American Flagfish, Banded Gourami, Redtail Splitfin.
- **Matano Crab** (`matano-crab`): no longer lists Three Spot Gourami, Knife Livebearer, Honduran Red Point, Kissing Gourami, Zebra Obliquidens, Blue-Eyed Cichlid, Redhead Cichlid.
- **Rainbow Goodeid** (`rainbow-goodeid`): no longer lists Red Swamp Crayfish; now lists Empire Gudgeon.


## v2.2: LiveAquaria And Aquarium Glaser (Dec 2026)

Two research helpers checked the approximate and one-site entries (70 invertebrates and amphibians, 33 fish), Stephen's first, against
LiveAquaria (product pages: temperature, pH, maximum size, minimum tank, care level) and Aquarium Glaser (fish archive: size, temperature,
pH, notes). Planet Inverts is a parked domain.

- **Rule:** a field is firmed when two sites agree. Values move only where two independent sites agree and the stored value fits neither:
  Whiptail Catfish (Red Lizard, L010a) 73-79 → 76-82 °F and 5 → 4 in; Celebes Halfbeak 68-77 → 68-75 °F (Glaser and FishBase); Lapradei
  Bichir 30 → 29 in; Hongi 6 → 5 in; Fighting Conch 5 → 4 in; Pom Pom Crab 1.2 → 1 in; Condy Anemone 16 → 12 in.
- Will It Fit? doesn't swing: test1141 still shows only the explained changes (25 of 3,781, none from v2.2).
- **Not applied:** single-site suggestions (Red Head Tapajos size, Amiet's Killifish temperament, Pagoda Snail pH), Redstriped Eartheater
  (LiveAquaria's page is labelled *Gymnogeophagus*), Bumblebee Catfish (Glaser mixes two *Microglanis*), and disagreements (Blue Phantom
  and Queen Arabesque Plecos' temperatures, reef temperatures, where LiveAquaria gives 72-78 °F).
- **"Approximate"** means fewer than two sites (as in v2); a second site that disagrees leaves those fields "About".
- **Stephen's animals:** Betta and Endlicher's Bichir checked against Aquarium Glaser: values confirmed. (Seriously Fish asks for an 84 × 48 in
  base for an adult bichir, about 600 gal; the guide's 200 gal is a floor, already "About".) Nerite Snail adds two LiveAquaria pages; its
  temperature stays "About" (LiveAquaria 65-85 °F for the zebra nerite against Wikipedia's 72-79 °F). Cherry shrimp, Amano shrimp, mystery
  snail and axolotl: nothing new to add.

| | v2.1 | v2.2 |
|---|---|---|
| Entries given a source | | 33 (LiveAquaria 22 pages, Aquarium Glaser 19) |
| Fields firmed | | size 18, temperature 5, pH 2 |
| Approximate | 84 | 56 (55, plus the new Boesemani Crayfish) |

### Firmed In v2.2 (33)

- `betta` (Betta): +ag:fischarchiv/betta-splendens-pla-kat-hellboy-und-giant-halfmoon/
- `endlichers-bichir` (Endlicher's Bichir): +ag:fischarchiv/polypterus_endlicherii_nachzuchten_de/
- `whiptail-catfish` (Whiptail Catfish): +la:red-lizard-whiptail-l10a-plecostomus; t [73,79] → [76,82]; sz 5 → 4; firm ph,sz,t
- `bumblebee-catfish` (Bumblebee Catfish): +ag:fischarchiv/microglanis-poecilus/
- `rosy-loach` (Rosy Loach): +ag:en/fisharchive/physoschistura-mango-yunnanilus-sp-rosy-2/
- `red-head-tapajos` (Red Head Tapajos): +ag:fischarchiv/geophagus-pyrocephalus-tapajos-red-head/
- `red-striped-eartheater` (Red Striped Eartheater): +la:redstriped-eartheater-cichlid
- `electric-blue-acara` (Electric Blue Acara): +ag:fischarchiv/andinoacara-pulcher-neon-blue/; firm t,sz
- `acei-cichlid` (Acei Cichlid): +la:acei-cichlid; +ag:fischarchiv/pseudotropheus-sp-acei/; firm t,ph,sz
- `peacock-cichlid` (Peacock Cichlid): +la:red-peacock-cichlid; +ag:fischarchiv/aulonocara-stuartgranti-a-hansbaenschi/; +ag:fischarchiv/aulonocara-dragon-blood/; firm t,sz
- `lapradei-bichir` (Lapradei Bichir): +la:lapradei-bichir; +ag:fischarchiv/polypterus-lapradei/; sz 30 → 29; firm sz
- `blue-phantom-pleco` (Blue Phantom Pleco): +la:blue-phantom-l128-plecostomus; +ag:fischarchiv/l128-blue-phantom-3/
- `queen-arabesque-pleco` (Queen Arabesque Pleco): +la:tcn-queen-arabesque-pleco-l260; +ag:en/fisharchive/hypancistrus-sp-l260-queen-arabesque-2/
- `hongi-cichlid` (Hongi Cichlid): +ag:en/fisharchive/labidochromis-sp-hongi-red-2/; sz 6 → 5; firm sz
- `chalinochromis` (Chalinochromis): +ag:fischarchiv/chalinochromis-brichardi/; firm sz
- `amiets-killifish` (Amiet's Killifish): +ag:fischarchiv/fundulopanchax-amieti/
- `celebes-halfbeak` (Celebes Halfbeak): +la:celebes-half-beak; +ag:en/fisharchive/nomorhamphus-liemi-4/; t [68,77] → [68,75]; firm t
- `sixspot-sleeper-goby` (Sixspot Sleeper Goby): +la:sleeper-blue-dot-goby; firm sz
- `nerite-snail` (Nerite Snail): +la:zebra-nerita-snail; +la:horned-nerita-snail
- `fire-belly-newt` (Fire Belly Newt): +ag:fischarchiv/cynops_orientalis_de/; firm sz
- `black-devil-snail` (Black Devil Snail): +la:black-devil-snail; firm sz
- `colombian-ramshorn` (Colombian Ramshorn): +ag:fischarchiv/marisa-cornuarietis/; firm sz
- `bubble-tip-anemone` (Bubble Tip Anemone): +la:rose-bubble-tip-anemone; firm sz
- `sexy-shrimp` (Sexy Shrimp): +la:sexy-anemone-shrimp; firm sz
- `sand-sifting-starfish` (Sand-Sifting Starfish): +la:sand-sifting-sea-star; firm sz
- `blue-linckia-starfish` (Blue Linckia Starfish): +la:linckia-sea-star-blue-expert-only; firm sz
- `fighting-conch` (Fighting Conch): +la:fighting-conch; sz 5 → 4; firm sz
- `pom-pom-crab` (Pom Pom Crab): +la:pom-pom-crab; sz 1.2 → 1; firm sz
- `condy-anemone` (Condy Anemone): +la:haitian-reef-anemone; sz 16 → 12; firm sz
- `harlequin-shrimp` (Harlequin Shrimp): +la:harlequin-shrimp
- `emerald-crab` (Emerald Crab): +la:emerald-crab
- `fire-shrimp` (Fire Shrimp): +la:blood-red-fire-shrimp
- `pagoda-snail` (Pagoda Snail): +ag:fischarchiv/brotia-pagodula/

### Still Approximate (56)

`african-clawed-frog`, `apricot-crayfish`, `arrow-crab`, `astraea-snail`, `babaulti-shrimp`, `blood-parrot-cichlid`, `blue-eye-cichlid`, `blue-leg-hermit-crab`, `boesemani-crayfish`, `camel-shrimp`, `candy-cane-tetra`, `cerith-snail`, `chocolate-chip-starfish`, `chopstick-snail`, `coral-banded-shrimp`, `fairy-wrasse`, `feather-duster-worm`, `flowerhorn-cichlid`, `gold-laser-cory`, `japanese-fire-belly-newt`, `japanese-trapdoor-snail`, `king-tiger-pleco`, `limpet-nerite-snail`, `long-spined-urchin`, `marbled-crayfish`, `matano-crab`, `maxima-clam`, `nassarius-snail`, `peacock-mantis-shrimp`, `peppermint-shrimp`, `piano-snail`, `pincushion-urchin`, `pistol-shrimp`, `porcelain-crab`, `quilted-melania`, `red-swamp-crayfish`, `rubber-eel`, `ruby-red-dragonet`, `sally-lightfoot-crab`, `saulosi-cichlid`, `scarlet-hermit-crab`, `scarlet-pleco`, `sea-hare`, `serpent-star`, `skunk-cleaner-shrimp`, `spanish-ribbed-newt`, `springers-dottyback`, `taiwan-reef-cichlid`, `thunderbolt-crayfish`, `tiger-tail-cucumber`, `trochus-snail`, `turbo-snail`, `tuxedo-urchin`, `umbee-cichlid`, `weitzmani-cory`, `yabby`.


## Brood And Hatch Times (v2.2)

The Siphon Breeding view (`app/www/breeding.js`) reads `brood: [min, max]` days, `broodTyp` (the typical day) and `broodAbout` (shown as
"About") from the guide. Days run from spawning or berried (eggs carried) to hatching. For livebearers it is the gestation (birth to birth).
Firm means two sites agree; one site, or sites that disagree, gives "About" with the honest range. Pages are in each entry's `src`.

- **Firm (18):** two or more sites agree.
- **About (13):** one site, or sites that disagree. Cherry Shrimp is About: Wikipedia says 2-3 weeks and LiveAquaria about 30 days,
  so it shows 14-30 days, typically 26. Its 8 color lines (Blue Dream Shrimp, Blue Velvet Shrimp, Yellow Shrimp, Orange Sunkist Shrimp, Green Jade Shrimp, Chocolate Shrimp, Snowball Shrimp, Rili Shrimp) share the figure. Ramshorn and
  Bladder Snails are About: their second source is Co-Op's general "snail eggs take 1 to 4 weeks".
- **No figure found** (the view keeps its dwarf shrimp default for shrimp, nothing for the rest): Tangerine Tiger, Amano and Ghost Shrimp,
  Cockatoo and Agassiz's Apistogramma, Nerite, Malaysian Trumpet and Japanese Trapdoor Snails, CPO Crayfish. Amano Shrimp and Nerite
  Snail larvae need brackish or salt water and don't survive in a freshwater tank (Aquarium Co-Op), so neither breeds there.

- **Crystal Red Shrimp** (`crystal-red-shrimp`): 28-30 days, typically 30. Wikipedia: Expected hatching time is 28 days at 72 °F; LiveAquaria: Eggs carried under the tail hatch in about 30 days.
- **Taiwan Bee Shrimp** (`taiwan-bee-shrimp`): 28-30 days, typically 30. Wikipedia: Expected hatching time is 28 days at 72 °F; LiveAquaria: Eggs carried under the tail hatch in about 30 days.
- **Guppy** (`guppy`): 28-42 days, typically 30. Seriously Fish: Gestation is 4 to 6 weeks; FishBase: Gestation of four to six weeks; Aquarium Co-Op: Birth about every 30 days.
- **Platy** (`platy`): 28-30 days, typically 30. Seriously Fish: Gestation around 4 to 6 weeks; FishBase: 24 to 30 days gestation.
- **Endler's Livebearer** (`endlers-livebearer`): 23-30 days, typically 24. Seriously Fish: New broods every 23 to 24 days; Wikipedia: Birth about every 23 days; Aquarium Co-Op: Babies every 23 to 30 days depending on temperature.
- **Bristlenose Pleco** (`bristlenose-pleco`): 4-5 days, typically 5. Seriously Fish: Eggs hatch in 4 to 5 days; Wikipedia: Eggs hatch in 4 to 10 days.
- **Panda Cory** (`panda-cory`): 3-4 days, typically 4. Seriously Fish: Eggs hatch in 3 to 5 days; Wikipedia: About 3 to 4 days at 72 °F.
- **Sterbai Cory** (`sterbai-cory`): 3-5 days, typically 4. Seriously Fish: Eggs hatch in 3 to 5 days; LiveAquaria: Eggs hatch after 3 to 5 days.
- **Pygmy Cory** (`pygmy-cory`): 3-5 days, typically 3. Seriously Fish: Eggs hatch in 3 to 5 days; Aquarium Co-Op: Usually 2 to 5 days; Wikipedia: About three days.
- **Angelfish** (`angelfish`): 2-3 days, typically 3. Aquarium Co-Op: Eggs hatch in 2 to 3 days; LiveAquaria: Hatch after about three days.
- **German Blue Ram** (`german-blue-ram`): 2-3 days, typically 3. Seriously Fish: Incubation 2 to 3 days; Wikipedia: 40 hours at 84 °F; Aquarium Co-Op: Hatch in 3 to 5 days.
- **Bolivian Ram** (`bolivian-ram`): 2-3 days, typically 3. Seriously Fish: Incubation 2 to 3 days; Wikipedia: About 60 hours at 81 °F.
- **Betta** (`betta`): 1-2 days, typically 1. Seriously Fish: Eggs hatch in 24 to 48 hours; Wikipedia: Incubation 24 to 36 hours.
- **Convict Cichlid** (`convict-cichlid`): 3-4 days, typically 3. Seriously Fish: Eggs hatch in 3 to 4 days; Wikipedia: About 72 hours after fertilization.
- **Zebra Danio** (`zebra-danio`): 1-2 days, typically 2. Seriously Fish: Usually 24 to 36 hours; LiveAquaria: Eggs hatch within two days.
- **Cherry Barb** (`cherry-barb`): 1-2 days, typically 2. Seriously Fish: Hatch in 24 to 48 hours; FishBase: Hatch in 1 to 2 days; Wikipedia: One to two days.
- **White Cloud Mountain Minnow** (`white-cloud-mountain-minnow`): 2-3 days, typically 2. Seriously Fish: 48 to 60 hours; Wikipedia: 48 to 60 hours.
- **Mystery Snail** (`mystery-snail`): 14-21 days, typically 18. Aquarium Co-Op: 1 to 4 weeks depending on temperature; LiveAquaria: Two to three weeks depending on temperature.
- **Cherry Shrimp** (`neocaridina-shrimp`): 14-30 days, typically 26 (About). Wikipedia: Eggs take 2 to 3 weeks to hatch; about three weeks; LiveAquaria: Eggs carried under the tail hatch in about 30 days.
- **Tiger Shrimp** (`tiger-shrimp`): 28-30 days, typically 30 (About). Wikipedia: Gestation period is about 30 days.
- **Orange Eyed Blue Tiger Shrimp** (`blue-tiger-shrimp`): 28-30 days, typically 30 (About). Wikipedia: Gestation period is about 30 days.
- **Variatus Platy** (`variatus-platy`): 24-49 days, typically 28 (About). Seriously Fish: Gestation around 4 to 7 weeks; FishBase: Young born after 24 days.
- **Molly** (`molly`): 28-60 days, typically 35 (About). FishBase: 28 days gestation; Wikipedia: Month-long gestation; Seriously Fish: Gestation around 8 weeks; LiveAquaria: Gives birth every 60 to 70 days (listed as Poecilia latipinna).
- **Swordtail** (`swordtail`): 24-30 days, typically 28 (About). FishBase: Gestation of 24 to 30 days.
- **Bronze Cory** (`bronze-cory`): 3-5 days, typically 4 (About). Seriously Fish: Incubation normally 3 to 4 days; FishBase: Hatching after 5 days at 72 °F.
- **Peppered Cory** (`peppered-cory`): 3-4 days, typically 3 (About). Seriously Fish: Eggs hatch in around 3 days.
- **Kribensis** (`kribensis`): 2-3 days, typically 3 (About). Seriously Fish: Eggs hatch in 2 to 3 days.
- **Borelli's Apistogramma** (`borellis-apistogramma`): 1-2 days, typically 2 (About). Wikipedia: Female fans the eggs for 36 hours until they hatch.
- **Ramshorn Snail** (`ramshorn-snail`): 14-21 days, typically 21 (About). Wikipedia: Usually hatch in three weeks; Aquarium Co-Op: Snail eggs take 1 to 4 weeks by species and temperature.
- **Bladder Snail** (`bladder-snail`): 15-20 days, typically 18 (About). Wikipedia: Eggs hatch after 15 to 20 days; Aquarium Co-Op: Snail eggs take 1 to 4 weeks by species and temperature.
- **Rabbit Snail** (`rabbit-snail`): 28-42 days, typically 35 (About). Aquarium Co-Op: One baby about every 4 to 6 weeks.

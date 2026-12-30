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

- "Cherax boesemani", "Boesemani Crayfish" and "Rainbow Crayfish" found the Boesemani Rainbowfish. They are now other names on Thunderbolt
  Crayfish (`thunderbolt-crayfish`, *Cherax pulcher*), with Wikipedia's *Cherax boesemani* page as a source. Wikipedia lists Blue Moon
  and Supernova (already on that entry) as *C. boesemani* strains and says *C. pulcher* hybrids are sold as "Thunderbolt Blue Moon". The
  two have the same care, so they share one entry (test1165). Splitting *C. boesemani* into its own entry is left for later.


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
| Approximate | 84 | 55 |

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

### Still Approximate (55)

`african-clawed-frog`, `apricot-crayfish`, `arrow-crab`, `astraea-snail`, `babaulti-shrimp`, `blood-parrot-cichlid`, `blue-eye-cichlid`, `blue-leg-hermit-crab`, `camel-shrimp`, `candy-cane-tetra`, `cerith-snail`, `chocolate-chip-starfish`, `chopstick-snail`, `coral-banded-shrimp`, `fairy-wrasse`, `feather-duster-worm`, `flowerhorn-cichlid`, `gold-laser-cory`, `japanese-fire-belly-newt`, `japanese-trapdoor-snail`, `king-tiger-pleco`, `limpet-nerite-snail`, `long-spined-urchin`, `marbled-crayfish`, `matano-crab`, `maxima-clam`, `nassarius-snail`, `peacock-mantis-shrimp`, `peppermint-shrimp`, `piano-snail`, `pincushion-urchin`, `pistol-shrimp`, `porcelain-crab`, `quilted-melania`, `red-swamp-crayfish`, `rubber-eel`, `ruby-red-dragonet`, `sally-lightfoot-crab`, `saulosi-cichlid`, `scarlet-hermit-crab`, `scarlet-pleco`, `sea-hare`, `serpent-star`, `skunk-cleaner-shrimp`, `spanish-ribbed-newt`, `springers-dottyback`, `taiwan-reef-cichlid`, `thunderbolt-crayfish`, `tiger-tail-cucumber`, `trochus-snail`, `turbo-snail`, `tuxedo-urchin`, `umbee-cichlid`, `weitzmani-cory`, `yabby`.

## v2.3: Niche Catfish And Reef Corals (Dec 29 2026)

A tester who keeps uncommon fish found no black or harlequin lancer and no true jaguar catfish. This pass filled the catfish
niches the popularity-based passes missed, and the reef corals and anemones reef keepers look for first. Every value comes from
the pages in the entry's `src`: Seriously Fish quick facts (size, aquarium, temperature, pH, hardness), FishBase (environment and
maximum length), Wikipedia, LiveAquaria product facts (reef temperature, pH, salinity, light, flow) and Aquarium Glaser's fish
archive (L-numbers). Planet Catfish refused the requests (HTTP 403), so it isn't a source here.

- **Rules kept:** a value no source gives is stored as the genus's usual range and marked "About" (`unc`); KH is never in these
  sources, so it is always "About"; an entry with only one site is *approximate* (all its numbers "About"). FishBase's stock
  Corydoras hardness (2-25 dGH) counts as unsourced. An L-number is a synonym only when one of the entry's pages names it.
- **Names:** the harlequin lancer is *Bagroides melapterus* (Wikipedia: "harlequin lancer catfish"), so "Harlequin Catfish",
  "Harlequin Lancer", "Marble Lancer" and "Marbled Lancer" find it; the black lancer is *Bagrichthys macracanthus*. "Harlequin"
  alone is still the rasbora and "Jaguar" alone the cichlid (test5201).
- **Corals** are a new group (`g: "Coral"`, a Corals chip in Browse). The guide has no light or flow fields, so each note says
  them (from LiveAquaria where it has the coral); colony size and minimum tank are "About".
- **Loading:** the data file is now fetched on first use in Siphon (test5200), so its size doesn't slow the app's start.

| Group | Before | After | Added |
|---|---|---|---|
| Corydoras, Aspidoras, Scleromystax | 36 | 89 | +53 |
| Plecos and other loricariids (L-numbers) | 27 | 87 | +60 |
| Otocinclus and relatives | 2 | 10 | +8 |
| Banjo, glass and other catfish | 10 | 36 | +26 |
| Synodontis and other squeakers | 7 | 27 | +20 |
| Pims and heptapterids | 4 | 22 | +18 |
| Thorny catfish (doradids) | 2 | 14 | +12 |
| Reef clean-up crew (snails, hermits, cleaner shrimp) | 21 | 29 | +8 |
| Reef anemones | 2 | 8 | +6 |
| Bagrids (lancers, Mystus, Horabagrus…) | 0 | 18 | +18 |
| Driftwood catfish (Liosomadoras, Tatia…) | 0 | 12 | +12 |
| Corals (soft, LPS, SPS) | 0 | 41 | +41 |
| **Total** | 111 | 393 | +282 |

### Added In v2.3 (282)

- `black-lancer` (Black Lancer, *Bagrichthys macracanthus*): sf:bagrichthys-macracanthus, fb:Bagrichthys-macracanthus, wp:Bagrichthys_macracanthus
- `harlequin-lancer` (Harlequin Lancer, *Bagroides melapterus*): fb:Bagroides-melapterus, wp:Bagroides_melapterus
- `white-whisker-lancer` (White-Whisker Lancer, *Bagrichthys majusculus*): sf:bagrichthys-majusculus, fb:Bagrichthys-majusculus, wp:Bagrichthys_majusculus
- `jaguar-catfish` (Jaguar Catfish, *Liosomadoras oncinus*): sf:liosomadoras-oncinus, fb:Liosomadoras-oncinus, wp:Liosomadoras_oncinus
- `false-jaguar-catfish` (False Jaguar Catfish, *Liosomadoras morrowi*): sf:liosomadoras-morrowi, fb:Liosomadoras-morrowi, wp:Liosomadoras_morrowi
- `pantanal-cory` (Pantanal Cory, *Hoplisoma pantanalense*): sf:corydoras-pantanalensis, fb:Corydoras-pantanalensis, wp:Corydoras_pantanalensis
- `davidsandsi-cory` (Sands' Cory, *Hoplisoma davidsandsi*): sf:hoplisoma-davidsandsi, fb:Hoplisoma-davidsandsi
- `atropersonatus-cory` (Atropersonatus Cory, *Hoplisoma atropersonatum*): sf:hoplisoma-atropersonatum, fb:Hoplisoma-atropersonatum, wp:Hoplisoma_atropersonatum
- `napo-cory` (Napo Cory, *Hoplisoma napoense*): sf:corydoras-napoensis, fb:Corydoras-napoensis
- `oiapoque-cory` (Oiapoque Cory, *Hoplisoma oiapoquense*): sf:hoplisoma-oiapoquense, fb:Corydoras-oiapoquensis
- `ambiacus-cory` (Ambiacus Cory, *Hoplisoma ambiacum*): sf:corydoras-ambiacus, fb:Corydoras-ambiacus, wp:Corydoras_ambiacus
- `guapore-cory` (Guapore Cory, *Hoplisoma guapore*): sf:corydoras-guapore, fb:Corydoras-guapore, wp:Corydoras_guapore
- `haraldschultzi-cory` (Harald Schultz's Cory, *Hoplisoma haraldschultzi*): sf:corydoras-haraldschultzi, fb:Corydoras-haraldschultzi, wp:Corydoras_haraldschultzi
- `seussi-cory` (Seuss's Cory, *Hoplisoma seussi*): sf:corydoras-seussi, fb:Corydoras-seussi, wp:Corydoras_seussi
- `sychri-cory` (Sychri Cory, *Brochis sychri*): fb:Brochis-sychri, wp:Brochis_sychri
- `semiaquilus-cory` (Semiaquilus Cory, *Brochis semiaquilus*): sf:corydoras-semiaquilus, fb:Corydoras-semiaquilus, wp:Corydoras_semiaquilus
- `pulcher-cory` (Pulcher Cory, *Hoplisoma pulchrum*): fb:Corydoras-pulcher
- `polystictus-cory` (Polystictus Cory, *Hoplisoma polystictum*): sf:hoplisoma-polystictum, fb:Hoplisoma-polystictum, wp:Hoplisoma_polystictum
- `blue-cory` (Blue Cory, *Corydoras nattereri*): sf:corydoras-nattereri, fb:Corydoras-nattereri, wp:Corydoras_nattereri
- `ehrhardti-cory` (Ehrhardt's Cory, *Corydoras ehrhardti*): sf:corydoras-ehrhardti, fb:Corydoras-ehrhardti, wp:Corydoras_ehrhardti
- `narcissus-cory` (Narcissus Cory, *Brochis narcissus*): sf:corydoras-narcissus, fb:Corydoras-narcissus, wp:Corydoras_narcissus
- `pastaza-cory` (Pastaza Cory, *Brochis pastazensis*): sf:corydoras-pastazensis, fb:Corydoras-pastazensis, wp:Corydoras_pastazensis
- `leopardus-cory` (Leopardus Cory, *Brochis leopardus*): sf:brochis-leopardus, fb:Brochis-leopardus, wp:Brochis_leopardus
- `virginiae-cory` (Virginia's Cory, *Hoplisoma virginiae*): sf:corydoras-virginiae, fb:Corydoras-virginiae, wp:Corydoras_virginiae
- `araguaia-cory` (Araguaia Cory, *Hoplisoma araguaiaense*): fb:Hoplisoma-araguaiaense
- `burgessi-cory` (Burgess's Cory, *Hoplisoma burgessi*): sf:hoplisoma-burgessi, fb:Hoplisoma-burgessi
- `zygatus-cory` (Zygatus Cory, *Osteogaster zygata*): sf:osteogaster-zygata, fb:Osteogaster-zygata
- `tukano-cory` (Tukano Cory, *Hoplisoma tukano*): fb:Hoplisoma-tukano
- `coppename-cory` (Coppename Cory, *Hoplisoma coppenamense*): fb:Corydoras-coppenamensis
- `ourastigma-cory` (Ourastigma Cory, *Brochis ourastigma*): sf:corydoras-ourastigma, fb:Corydoras-ourastigma
- `fowleri-cory` (Fowler's Cory, *Brochis fowleri*): sf:corydoras-fowleri, fb:Corydoras-fowleri, wp:Corydoras_fowleri
- `simulatus-cory` (Simulatus Cory, *Brochis simulatus*): sf:corydoras-simulatus, fb:Corydoras-simulatus, wp:Corydoras_simulatus
- `aurofrenatus-cory` (Aurofrenatus Cory, *Hoplisoma aurofrenatum*): sf:corydoras-aurofrenatus, fb:Corydoras-aurofrenatus
- `osteocarus-cory` (Osteocarus Cory, *Hoplisoma osteocarum*): fb:Hoplisoma-osteocarum, wp:Hoplisoma_osteocarum
- `gracilis-cory` (Gracilis Cory, *Hoplisoma gracile*): sf:corydoras-gracilis, fb:Corydoras-gracilis
- `guianensis-cory` (Guiana Cory, *Hoplisoma guianense*): fb:Hoplisoma-guianense
- `delphax-cory` (Delphax Cory, *Hoplisoma delphax*): sf:corydoras-delphax, fb:Corydoras-delphax
- `ornatus-cory` (Ornate Cory, *Hoplisoma ornatum*): sf:corydoras-ornatus, fb:Corydoras-ornatus, wp:Corydoras_ornatus
- `caudimaculatus-cory` (Caudimaculatus Cory, *Hoplisoma caudimaculatum*): sf:hoplisoma-caudimaculatum, fb:Hoplisoma-caudimaculatum, wp:Hoplisoma_caudimaculatum
- `bondi-cory` (Bond's Cory, *Hoplisoma bondi*): sf:hoplisoma-bondi, fb:Hoplisoma-bondi, wp:Hoplisoma_bondi
- `sanchesi-cory` (Sanches' Cory, *Hoplisoma sanchesi*): fb:Hoplisoma-sanchesi
- `condiscipulus-cory` (Condiscipulus Cory, *Hoplisoma condiscipulum*): sf:corydoras-condiscipulus, fb:Corydoras-condiscipulus, wp:Corydoras_condiscipulus
- `britskii-cory` (Britski's Cory, *Brochis britskii*): sf:brochis-britskii, fb:Brochis-britskii, wp:Brochis_britskii
- `multiradiatus-cory` (Hognosed Brochis, *Brochis multiradiatus*): sf:brochis-multiradiatus, fb:Brochis-multiradiatus, wp:Brochis_multiradiatus
- `septentrionalis-cory` (Septentrionalis Cory, *Corydoras septentrionalis*): sf:corydoras-septentrionalis, fb:Corydoras-septentrionalis, wp:Corydoras_septentrionalis
- `crimmeni-cory` (Crimmen's Cory, *Hoplisoma crimmeni*): fb:Corydoras-crimmeni
- `acutus-cory` (Acutus Cory, *Hoplisoma acutum*): sf:corydoras-acutus, fb:Corydoras-acutus, wp:Corydoras_acutus
- `evelynae-cory` (Evelyn's Cory, *Hoplisoma evelynae*): fb:Hoplisoma-evelynae, wp:Hoplisoma_evelynae
- `prionotos-cory` (Prionotos Cory, *Scleromystax prionotos*): sf:scleromystax-prionotos, fb:Scleromystax-prionotos, wp:Scleromystax_prionotos
- `macropterus-cory` (Sailfin Cory, *Scleromystax macropterus*): sf:scleromystax-macropterus, fb:Scleromystax-macropterus, wp:Scleromystax_macropterus
- `kronei-cory` (Krone's Cory, *Scleromystax kronei*): sf:corydoras-kronei, fb:Corydoras-kronei
- `lacerdai-cory` (Lacerda's Cory, *Scleromystax lacerdai*): fb:Scleromystax-lacerdai
- `salmacis-cory` (Salmacis Cory, *Scleromystax salmacis*): sf:scleromystax-salmacis, fb:Scleromystax-salmacis, wp:Scleromystax_salmacis
- `spilotus-aspidoras` (Spotted Aspidoras, *Aspidoras spilotus*): sf:aspidoras-spilotus, fb:Aspidoras-spilotus
- `albater-aspidoras` (Albater Aspidoras, *Aspidoras albater*): fb:Aspidoras-albater
- `fuscoguttatus-aspidoras` (Dusky Aspidoras, *Aspidoras fuscoguttatus*): fb:Aspidoras-fuscoguttatus, wp:Aspidoras_fuscoguttatus
- `lakoi-aspidoras` (Lako's Aspidoras, *Aspidoras lakoi*): fb:Aspidoras-lakoi, wp:Aspidoras_lakoi
- `poecilus-aspidoras` (Poecilus Aspidoras, *Aspidoras poecilus*): fb:Aspidoras-poecilus
- `l129-pleco` (Colombian Zebra Pleco, *Hypancistrus debilittera*): fb:Hypancistrus-debilittera, wp:Hypancistrus_debilittera, ag:fischarchiv/l129-var-hypancistrus-debilittera/
- `furunculus-pleco` (Furunculus Pleco, *Hypancistrus furunculus*): fb:Hypancistrus-furunculus, wp:Hypancistrus_furunculus
- `l174-pleco` (L174 Pleco, *Hypancistrus yudja*): fb:Hypancistrus-yudja, wp:Hypancistrus_yudja, ag:fischarchiv/l66-ist-jetzt-hypancistrus-seideli/
- `l236-pleco` (L236 Pleco, *Hypancistrus sp. L236*): ag:fischarchiv/hypancistrus-l236xx/
- `l136-pleco` (L136 Pleco, *Hypancistrus sp. L136*): sf:hypancistrus-sp-l136
- `angelicus-pleco` (Angelicus Pleco, *Hypancistrus sp. L004*): sf:hypancistrus-sp-l004
- `lunaorum-pleco` (Lunaorum Pleco, *Hypancistrus lunaorum*): fb:Hypancistrus-lunaorum, wp:Hypancistrus_lunaorum
- `vittata-pleco` (Vittata Pleco, *Peckoltia vittata*): fb:Peckoltia-vittata, wp:Peckoltia_vittata
- `braueri-pleco` (Brauer's Pleco, *Peckoltia braueri*): fb:Peckoltia-braueri, wp:Peckoltia_braueri
- `lineola-pleco` (Lineola Pleco, *Peckoltia lineola*): fb:Peckoltia-lineola, wp:Peckoltia_lineola
- `sabaji-pleco` (Sabaji Pleco, *Peckoltia sabaji*): fb:Peckoltia-sabaji, wp:Peckoltia_sabaji
- `l147-pleco` (L147 Pleco, *Ancistomus sp. L147*): sf:peckoltia-sp-l147
- `l038-pleco` (L038 Pleco, *Peckoltia sp. L038*): sf:peckoltia-sp-l038
- `l076-pleco` (L076 Pleco, *Peckoltia sp. L076*): sf:peckoltia-sp-l076
- `l135-pleco` (L135 Pleco, *Peckoltia sp. L135*): ag:fischarchiv/peckoltia-sp-l135/
- `oligospila-pleco` (Oligospila Pleco, *Peckoltia oligospila*): sf:peckoltia-oligospila, fb:Peckoltia-oligospila, wp:Peckoltia_oligospila
- `cavatica-pleco` (Cavatica Pleco, *Peckoltia cavatica*): fb:Peckoltia-cavatica, wp:Peckoltia_cavatica
- `changae-pleco` (Changae Pleco, *Panaqolus changae*): fb:Panaqolus-changae, wp:Panaqolus_changae
- `nocturnus-pleco` (Nocturnus Pleco, *Panaqolus nocturnus*): fb:Panaqolus-nocturnus, wp:Panaqolus_nocturnus
- `tiger-panaqolus` (Tiger Pleco, *Panaqolus sp. L002*): ag:fischarchiv/panaqolus-sp-l2/
- `gnomus-pleco` (Gnomus Pleco, *Panaqolus gnomus*): fb:Panaqolus-gnomus, wp:Panaqolus_gnomus
- `purusiensis-pleco` (Purus Pleco, *Panaqolus purusiensis*): fb:Panaqolus-purusiensis, wp:Panaqolus_purusiensis
- `blue-eye-pleco` (Blue Eye Pleco, *Panaque cochliodon*): fb:Panaque-cochliodon, wp:Panaque_cochliodon
- `bathyphilus-pleco` (Bathyphilus Pleco, *Panaque bathyphilus*): fb:Panaque-bathyphilus, wp:Panaque_bathyphilus
- `titan-pleco` (Titan Pleco, *Panaque titan*): fb:Panaque-titan, wp:Panaque_titan
- `medusa-pleco` (Medusa Pleco, *Ancistrus ranunculus*): sf:ancistrus-ranunculus, fb:Ancistrus-ranunculus, wp:Ancistrus_ranunculus
- `hoplogenys-bristlenose` (Spotted Bristlenose, *Ancistrus hoplogenys*): fb:Ancistrus-hoplogenys, wp:Ancistrus_hoplogenys
- `cirrhosus-bristlenose` (Cirrhosus Bristlenose, *Ancistrus cirrhosus*): fb:Ancistrus-cirrhosus, wp:Ancistrus_cirrhosus
- `claro-bristlenose` (Dwarf Bristlenose, *Ancistrus claro*): sf:ancistrus-claro, fb:Ancistrus-claro, wp:Ancistrus_claro, ag:fischarchiv/ancistrus-claro/
- `tamboensis-bristlenose` (Tambo Bristlenose, *Ancistrus tamboensis*): fb:Ancistrus-tamboensis, wp:Ancistrus_tamboensis
- `megalostomus-bristlenose` (Megalostomus Bristlenose, *Ancistrus megalostomus*): fb:Ancistrus-megalostomus, wp:Ancistrus_megalostomus
- `triradiatus-bristlenose` (Triradiatus Bristlenose, *Ancistrus triradiatus*): sf:ancistrus-triradiatus, fb:Ancistrus-triradiatus, wp:Ancistrus_triradiatus
- `l091-pleco` (Three Beacon Pleco, *Leporacanthicus triactis*): sf:leporacanthicus-triactis, fb:Leporacanthicus-triactis, wp:Leporacanthicus_triactis
- `sugar-spot-pleco` (Sugar Spot Pleco, *Leporacanthicus joselimai*): sf:leporacanthicus-joselimai, fb:Leporacanthicus-joselimai, wp:Leporacanthicus_joselimai
- `heterodon-pleco` (Heterodon Pleco, *Leporacanthicus heterodon*): sf:leporacanthicus-heterodon, fb:Leporacanthicus-heterodon, wp:Leporacanthicus_heterodon
- `l048-pleco` (Pariolispos Pleco, *Scobinancistrus pariolispos*): fb:Scobinancistrus-pariolispos, wp:Scobinancistrus_pariolispos
- `l273-pleco` (Titanic Pleco, *Pseudacanthicus sp. L273*): ag:fischarchiv/pseudacanthicus-sp-l273-titanic/
- `spinosus-pleco` (Spinosus Cactus Pleco, *Pseudacanthicus spinosus*): fb:Pseudacanthicus-spinosus, wp:Pseudacanthicus_spinosus
- `beggini-pleco` (Beggin's Pleco, *Baryancistrus beggini*): sf:baryancistrus-beggini, fb:Baryancistrus-beggini, wp:Baryancistrus_beggini
- `l142-pleco` (Big White Spot Pleco, *Baryancistrus sp. L142*): sf:baryancistrus-sp-l142
- `punctatissimus-pleco` (Punctatissimus Pleco, *Spectracanthicus punctatissimus*): fb:Spectracanthicus-punctatissimus, wp:Spectracanthicus_punctatissimus
- `zuanoni-pleco` (Zuanoni Pleco, *Spectracanthicus zuanoni*): fb:Spectracanthicus-zuanoni, wp:Spectracanthicus_zuanoni
- `golden-pleco-hypostomus` (Golden Hypostomus, *Hypostomus luteus*): fb:Hypostomus-luteus, wp:Hypostomus_luteus
- `blue-eye-hypostomus` (Blue Eye Hypostomus, *Hypostomus soniae*): fb:Hypostomus-soniae, wp:Hypostomus_soniae
- `spotted-hypostomus` (Spotted Hypostomus, *Hypostomus punctatus*): fb:Hypostomus-punctatus, wp:Hypostomus_punctatus
- `orinoco-sailfin-pleco` (Orinoco Sailfin Pleco, *Pterygoplichthys multiradiatus*): fb:Pterygoplichthys-multiradiatus, wp:Pterygoplichthys_multiradiatus
- `nudiventris-pleco` (Nudiventris Pleco, *Parancistrus nudiventris*): fb:Parancistrus-nudiventris, wp:Parancistrus_nudiventris
- `asurini-pleco` (Asurini Pleco, *Pseudancistrus asurini*): fb:Pseudancistrus-asurini, wp:Pseudancistrus_asurini
- `lasiancistrus-pleco` (Schomburgk's Pleco, *Lasiancistrus schomburgkii*): fb:Lasiancistrus-schomburgkii, wp:Lasiancistrus_schomburgkii
- `anthrax-pleco` (Anthrax Pleco, *Pseudolithoxus anthrax*): fb:Pseudolithoxus-anthrax, wp:Pseudolithoxus_anthrax
- `dumus-pleco` (Dumus Pleco, *Pseudolithoxus dumus*): fb:Pseudolithoxus-dumus, wp:Pseudolithoxus_dumus
- `formosae-rubbernose` (Formosae Rubbernose, *Chaetostoma formosae*): sf:chaetostoma-formosae, fb:Chaetostoma-formosae, wp:Chaetostoma_formosae
- `thomsoni-rubbernose` (Thomson's Rubbernose, *Chaetostoma thomsoni*): fb:Chaetostoma-thomsoni, wp:Chaetostoma_thomsoni
- `milesi-rubbernose` (Spotted Rubbernose, *Chaetostoma milesi*): fb:Chaetostoma-milesi, wp:Chaetostoma_milesi
- `lanceolata-whiptail` (Lanceolate Whiptail, *Rineloricaria lanceolata*): sf:rineloricaria-lanceolata, fb:Rineloricaria-lanceolata, wp:Rineloricaria_lanceolata
- `parva-whiptail` (Dwarf Whiptail, *Rineloricaria parva*): sf:rineloricaria-parva, fb:Rineloricaria-parva, wp:Rineloricaria_parva
- `eigenmanni-whiptail` (Eigenmann's Whiptail, *Rineloricaria eigenmanni*): sf:rineloricaria-eigenmanni, fb:Rineloricaria-eigenmanni, wp:Rineloricaria_eigenmanni
- `panama-sturisoma` (Panama Sturisoma, *Sturisoma panamense*): fb:Sturisoma-panamense, wp:Sturisoma_panamense
- `lamontichthys` (Lamontichthys, *Lamontichthys filamentosus*): sf:lamontichthys-filamentosus, fb:Lamontichthys-filamentosus, wp:Lamontichthys_filamentosus
- `pseudohemiodon` (Pseudohemiodon, *Pseudohemiodon apithanos*): fb:Pseudohemiodon-apithanos, wp:Pseudohemiodon_apithanos
- `macrospilus-oto` (Macrospilus Oto, *Otocinclus macrospilus*): sf:otocinclus-macrospilus, fb:Otocinclus-macrospilus, wp:Otocinclus_macrospilus
- `vestitus-oto` (Vestitus Oto, *Otocinclus vestitus*): fb:Otocinclus-vestitus, wp:Otocinclus_vestitus
- `huaorani-oto` (Huaorani Oto, *Otocinclus huaorani*): fb:Otocinclus-huaorani, wp:Otocinclus_huaorani
- `mariae-oto` (Mariae Oto, *Otocinclus mariae*): fb:Otocinclus-mariae, wp:Otocinclus_mariae
- `red-fin-oto` (Red Fin Oto, *Parotocinclus maculicauda*): fb:Parotocinclus-maculicauda, wp:Parotocinclus_maculicauda
- `jumbo-oto` (Jumbo Oto, *Parotocinclus jumbo*): fb:Parotocinclus-jumbo, wp:Parotocinclus_jumbo
- `brazilian-oto` (Brazilian Oto, *Hisonotus leucofrenatus*): fb:Hisonotus-leucofrenatus, wp:Hisonotus_leucofrenatus
- `hypoptopoma` (Hypoptopoma, *Hypoptopoma gulare*): fb:Hypoptopoma-gulare, wp:Hypoptopoma_gulare
- `yellow-band-synodontis` (Yellow Band Synodontis, *Synodontis flavitaeniatus*): sf:synodontis-flavitaeniatus, fb:Synodontis-flavitaeniatus, wp:Synodontis_flavitaeniatus
- `granulosus-synodontis` (Granulosus Synodontis, *Synodontis granulosus*): sf:synodontis-granulosus, fb:Synodontis-granulosus, wp:Synodontis_granulosus
- `albertis-synodontis` (Albert's Synodontis, *Synodontis alberti*): sf:synodontis-alberti, fb:Synodontis-alberti, wp:Synodontis_alberti
- `brichards-synodontis` (Brichard's Synodontis, *Synodontis brichardi*): sf:synodontis-brichardi, fb:Synodontis-brichardi, wp:Synodontis_brichardi
- `schoutedens-synodontis` (Schouteden's Synodontis, *Synodontis schoutedeni*): sf:synodontis-schoutedeni, fb:Synodontis-schoutedeni, wp:Synodontis_schoutedeni
- `nigrita-synodontis` (Nigrita Synodontis, *Synodontis nigrita*): sf:synodontis-nigrita, fb:Synodontis-nigrita, wp:Synodontis_nigrita
- `ocellifer-synodontis` (Ocellated Synodontis, *Synodontis ocellifer*): sf:synodontis-ocellifer, fb:Synodontis-ocellifer, wp:Synodontis_ocellifer
- `notatus-synodontis` (One-Spot Synodontis, *Synodontis notatus*): sf:synodontis-notatus, fb:Synodontis-notatus, wp:Synodontis_notatus
- `greshoffi-synodontis` (Greshoff's Synodontis, *Synodontis greshoffi*): sf:synodontis-greshoffi, fb:Synodontis-greshoffi, wp:Synodontis_greshoffi
- `polli-synodontis` (Poll's Synodontis, *Synodontis polli*): sf:synodontis-polli, fb:Synodontis-polli, wp:Synodontis_polli
- `njassae-synodontis` (Malawi Squeaker, *Synodontis njassae*): sf:synodontis-njassae, fb:Synodontis-njassae, wp:Synodontis_njassae
- `bigmouth-synodontis` (Bigmouth Synodontis, *Synodontis contractus*): sf:synodontis-contractus, fb:Synodontis-contractus, wp:Synodontis_contractus
- `pleurops-synodontis` (Pleurops Synodontis, *Synodontis pleurops*): sf:synodontis-pleurops, fb:Synodontis-pleurops, wp:Synodontis_pleurops
- `soloni-synodontis` (Soloni Synodontis, *Synodontis soloni*): fb:Synodontis-soloni, wp:Synodontis_soloni
- `schall-synodontis` (Wahrindi, *Synodontis schall*): sf:synodontis-schall, fb:Synodontis-schall, wp:Synodontis_schall
- `membranaceus-synodontis` (Moustache Synodontis, *Synodontis membranaceus*): sf:synodontis-membranaceus, fb:Synodontis-membranaceus, wp:Synodontis_membranaceus
- `tessmanni-synodontis` (Tessmann's Synodontis, *Synodontis tessmanni*): fb:Synodontis-tessmanni, wp:Synodontis_tessmanni
- `paynes-catfish` (Payne's Synodontis, *Mochokiella paynei*): fb:Mochokiella-paynei, wp:Mochokiella_paynei
- `dwarf-synodontis` (Dwarf Synodontis, *Microsynodontis batesii*): sf:microsynodontis-batesii, fb:Microsynodontis-batesii, wp:Microsynodontis_batesii
- `african-suckermouth-catfish` (African Suckermouth Catfish, *Chiloglanis cameronensis*): fb:Chiloglanis-cameronensis, wp:Chiloglanis_cameronensis
- `striped-dwarf-catfish` (Striped Dwarf Catfish, *Mystus vittatus*): fb:Mystus-vittatus, wp:Mystus_vittatus
- `tengara-catfish` (Tengara Catfish, *Mystus tengara*): fb:Mystus-tengara, wp:Mystus_tengara
- `bleekers-mystus` (Bleeker's Mystus, *Mystus bleekeri*): sf:mystus-bleekeri, fb:Mystus-bleekeri
- `mysticetus-catfish` (Mysticetus Catfish, *Mystus mysticetus*): sf:mystus-mysticetus, fb:Mystus-mysticetus
- `long-whiskered-catfish` (Long-Whiskered Catfish, *Mystus gulio*): fb:Mystus-gulio, wp:Mystus_gulio
- `asian-redtail-catfish` (Asian Redtail Catfish, *Hemibagrus wyckioides*): sf:hemibagrus-wyckioides, fb:Hemibagrus-wyckioides, wp:Hemibagrus_wyckioides
- `yellow-mystus` (Yellow Mystus, *Hemibagrus nemurus*): sf:hemibagrus-nemurus, fb:Hemibagrus-nemurus, wp:Hemibagrus_nemurus
- `sun-catfish` (Sun Catfish, *Horabagrus brachysoma*): sf:horabagrus-brachysoma, fb:Horabagrus-brachysoma, wp:Horabagrus_brachysoma
- `collared-sun-catfish` (Imperial Catfish, *Horabagrus nigricollaris*): sf:horabagrus-nigricollaris, fb:Horabagrus-nigricollaris, wp:Horabagrus_nigricollaris
- `asian-bumblebee-catfish` (Asian Bumblebee Catfish, *Pseudomystus siamensis*): sf:pseudomystus-siamensis, fb:Pseudomystus-siamensis
- `stenomus-catfish` (Stenomus Catfish, *Leiocassis stenomus*): fb:Leiocassis-stenomus
- `yellow-catfish` (Yellow Catfish, *Tachysurus fulvidraco*): fb:Tachysurus-fulvidraco, wp:Tachysurus_fulvidraco
- `giraffe-catfish` (Giraffe Catfish, *Auchenoglanis occidentalis*): fb:Auchenoglanis-occidentalis, wp:Auchenoglanis_occidentalis
- `african-bullhead` (African Bullhead, *Lophiobagrus cyclurus*): sf:lophiobagrus-cyclurus, fb:Lophiobagrus-cyclurus, wp:Lophiobagrus_cyclurus
- `ornate-chrysichthys` (Ornate Chrysichthys, *Chrysichthys ornatus*): fb:Chrysichthys-ornatus
- `perugia-woodcat` (Perugia Woodcat, *Tatia perugiae*): fb:Tatia-perugiae
- `tatia-intermedia` (Intermedia Woodcat, *Tatia intermedia*): fb:Tatia-intermedia
- `aulopygia-woodcat` (Aulopygia Woodcat, *Tatia aulopygia*): fb:Tatia-aulopygia
- `striped-woodcat` (Striped Woodcat, *Trachelyopterichthys taeniatus*): fb:Trachelyopterichthys-taeniatus, wp:Trachelyopterichthys_taeniatus
- `zamora-woodcat` (Zamora Woodcat, *Auchenipterichthys coracoideus*): sf:auchenipterichthys-coracoideus, fb:Auchenipterichthys-coracoideus, wp:Auchenipterichthys_coracoideus
- `thoracatus-woodcat` (Thoracatus Woodcat, *Auchenipterichthys thoracatus*): fb:Auchenipterichthys-thoracatus, wp:Auchenipterichthys_thoracatus
- `dolphin-catfish` (Dolphin Catfish, *Ageneiosus magoi*): fb:Ageneiosus-magoi, wp:Ageneiosus_magoi
- `galeatus-woodcat` (Galeatus Woodcat, *Trachelyopterus galeatus*): fb:Trachelyopterus-galeatus
- `heckels-woodcat` (Heckel's Woodcat, *Centromochlus heckelii*): fb:Centromochlus-heckelii
- `tympanopleura` (Tympanopleura, *Tympanopleura atronasus*): fb:Tympanopleura-atronasus, wp:Tympanopleura_atronasus
- `spiny-catfish` (Spiny Catfish, *Acanthodoras cataphractus*): sf:acanthodoras-cataphractus, fb:Acanthodoras-cataphractus, wp:Acanthodoras_cataphractus
- `spinosissimus-catfish` (Spinosissimus Catfish, *Acanthodoras spinosissimus*): sf:acanthodoras-spinosissimus, fb:Acanthodoras-spinosissimus, wp:Acanthodoras_spinosissimus
- `amblydoras` (Amblydoras, *Amblydoras affinis*): fb:Amblydoras-affinis, wp:Amblydoras_affinis
- `nheco-catfish` (Nheco Catfish, *Amblydoras nheco*): fb:Amblydoras-nheco, wp:Amblydoras_nheco
- `hancocks-doradid` (Hancock's Doradid, *Platydoras hancockii*): fb:Platydoras-hancockii
- `orinoco-doradid` (Orinoco Raphael, *Orinocodoras eigenmanni*): fb:Orinocodoras-eigenmanni, wp:Orinocodoras_eigenmanni
- `mother-of-snails` (Mother-Of-Snails Catfish, *Megalodoras uranoscopus*): sf:megalodoras-uranoscopus, fb:Megalodoras-uranoscopus, wp:Megalodoras_uranoscopus
- `ripsaw-catfish` (Ripsaw Catfish, *Oxydoras niger*): sf:oxydoras-niger, fb:Oxydoras-niger, wp:Oxydoras_niger
- `granulated-catfish` (Granulated Catfish, *Pterodoras granulosus*): fb:Pterodoras-granulosus, wp:Pterodoras_granulosus
- `anadoras` (Anadoras, *Anadoras grypus*): fb:Anadoras-grypus, wp:Anadoras_grypus
- `scorpiodoras` (Scorpiodoras, *Scorpiodoras heckelii*): fb:Scorpiodoras-heckelii, wp:Scorpiodoras_heckelii
- `hassar-catfish` (Hassar Catfish, *Hassar orestis*): sf:hassar-orestis, fb:Hassar-orestis, wp:Hassar_orestis
- `blochs-pim` (Bloch's Pimelodus, *Pimelodus blochii*): fb:Pimelodus-blochii, wp:Pimelodus_blochii
- `ornate-pim` (Ornate Pim, *Pimelodus ornatus*): sf:pimelodus-ornatus, fb:Pimelodus-ornatus, wp:Pimelodus_ornatus
- `spotted-pim` (Spotted Pimelodus, *Pimelodus maculatus*): sf:pimelodus-maculatus, fb:Pimelodus-maculatus, wp:Pimelodus_maculatus
- `graceful-pimelodella` (Graceful Pimelodella, *Pimelodella gracilis*): fb:Pimelodella-gracilis
- `crested-pimelodella` (Crested Pimelodella, *Pimelodella cristata*): fb:Pimelodella-cristata
- `sailfin-pim` (Sailfin Pim, *Leiarius pictus*): sf:leiarius-pictus, fb:Leiarius-pictus, wp:Leiarius_pictus
- `marbled-pim` (Marbled Pim, *Leiarius marmoratus*): fb:Leiarius-marmoratus, wp:Leiarius_marmoratus
- `zebra-shovelnose` (Zebra Shovelnose Catfish, *Brachyplatystoma tigrinum*): sf:brachyplatystoma-tigrinum, fb:Brachyplatystoma-tigrinum, wp:Brachyplatystoma_tigrinum
- `juruense-catfish` (Juruense Catfish, *Brachyplatystoma juruense*): sf:brachyplatystoma-juruense, fb:Brachyplatystoma-juruense, wp:Brachyplatystoma_juruense
- `lima-shovelnose` (Lima Shovelnose Catfish, *Sorubim lima*): sf:sorubim-lima, fb:Sorubim-lima, wp:Sorubim_lima
- `vulture-catfish` (Vulture Catfish, *Calophysus macropterus*): fb:Calophysus-macropterus, wp:Calophysus_macropterus
- `perrunichthys` (Perruno Catfish, *Perrunichthys perruno*): fb:Perrunichthys-perruno, wp:Perrunichthys_perruno
- `sturio-catfish` (Sturio Catfish, *Platystomatichthys sturio*): fb:Platystomatichthys-sturio, wp:Platystomatichthys_sturio
- `bumblebee-toad-catfish` (Bumblebee Toad Catfish, *Pseudopimelodus bufonius*): sf:pseudopimelodus-bufonius, fb:Pseudopimelodus-bufonius
- `frog-catfish` (Frog Catfish, *Batrochoglanis raninus*): fb:Batrochoglanis-raninus
- `silver-catfish` (Silver Catfish, *Rhamdia quelen*): fb:Rhamdia-quelen
- `goeldiella` (Goeldiella, *Goeldiella eques*): fb:Goeldiella-eques, wp:Goeldiella_eques
- `whiteband-pim` (Whiteband Pim, *Pimelodus albofasciatus*): fb:Pimelodus-albofasciatus
- `mottled-banjo-catfish` (Mottled Banjo Catfish, *Platystacus cotylephorus*): sf:platystacus-cotylephorus, fb:Platystacus-cotylephorus, wp:Platystacus_cotylephorus
- `warty-banjo-catfish` (Warty Banjo Catfish, *Bunocephalus verrucosus*): fb:Bunocephalus-verrucosus
- `giant-glass-catfish` (Giant Glass Catfish, *Kryptopterus bicirrhis*): sf:kryptopterus-bicirrhis, fb:Kryptopterus-bicirrhis, wp:Kryptopterus_bicirrhis
- `minor-glass-catfish` (Lesser Glass Catfish, *Kryptopterus minor*): fb:Kryptopterus-minor, wp:Kryptopterus_minor
- `african-glass-catfish` (African Glass Catfish, *Pareutropius debauwi*): fb:Pareutropius-debauwi, wp:Pareutropius_debauwi
- `buffes-glass-catfish` (Buffe's Glass Catfish, *Pareutropius buffei*): sf:pareutropius-buffei, fb:Pareutropius-buffei, wp:Pareutropius_buffei
- `butter-catfish` (Butter Catfish, *Ompok bimaculatus*): sf:ompok-bimaculatus, fb:Ompok-bimaculatus, wp:Ompok_bimaculatus
- `bleekers-sheatfish` (Bleeker's Sheatfish, *Phalacronotus bleekeri*): sf:phalacronotus-bleekeri, fb:Phalacronotus-bleekeri, wp:Phalacronotus_bleekeri
- `moth-catfish` (Moth Catfish, *Hara hara*): fb:Hara-hara, wp:Hara_hara
- `sicula-catfish` (Sicula Catfish, *Erethistoides sicula*): fb:Erethistoides-sicula, wp:Erethistoides_sicula
- `bumblebee-stream-catfish` (Akysis Vespa, *Akysis vespa*): sf:akysis-vespa, fb:Akysis-vespa, wp:Akysis_vespa
- `prashadi-catfish` (Prashad's Catfish, *Akysis prashadi*): sf:akysis-prashadi, fb:Akysis-prashadi
- `glyptothorax` (Glyptothorax, *Glyptothorax trilineatus*): fb:Glyptothorax-trilineatus
- `cascarudo` (Cascarudo, *Callichthys callichthys*): fb:Callichthys-callichthys, wp:Callichthys_callichthys
- `pectorale-catfish` (Dwarf Hoplo, *Lepthoplosternum pectorale*): fb:Lepthoplosternum-pectorale, wp:Lepthoplosternum_pectorale
- `atipa-hoplo` (Atipa Hoplo, *Hoplosternum littorale*): fb:Hoplosternum-littorale, wp:Hoplosternum_littorale
- `walking-catfish` (Walking Catfish, *Clarias batrachus*): sf:clarias-batrachus, fb:Clarias-batrachus, wp:Clarias_batrachus
- `stinging-catfish` (Stinging Catfish, *Heteropneustes fossilis*): sf:heteropneustes-fossilis, fb:Heteropneustes-fossilis, wp:Heteropneustes_fossilis
- `striped-eel-catfish` (Striped Eel Catfish, *Plotosus lineatus*): fb:Plotosus-lineatus, wp:Plotosus_lineatus
- `brown-bullhead` (Brown Bullhead, *Ameiurus nebulosus*): fb:Ameiurus-nebulosus, wp:Ameiurus_nebulosus
- `stonecat` (Stonecat, *Noturus flavus*): fb:Noturus-flavus, wp:Noturus_flavus
- `black-bullhead` (Black Bullhead, *Ameiurus melas*): fb:Ameiurus-melas, wp:Ameiurus_melas
- `whale-catfish` (Whale Catfish, *Cetopsis coecutiens*): sf:cetopsis-coecutiens, fb:Cetopsis-coecutiens, wp:Cetopsis_coecutiens
- `marbled-whale-catfish` (Marbled Whale Catfish, *Helogenes marmoratus*): fb:Helogenes-marmoratus, wp:Helogenes_marmoratus
- `pencil-catfish` (Pencil Catfish, *Trichomycterus areolatus*): fb:Trichomycterus-areolatus, wp:Trichomycterus_areolatus
- `schilbe-catfish` (Silver Butter Catfish, *Schilbe intermedius*): fb:Schilbe-intermedius, wp:Schilbe_intermedius
- `zoanthids` (Zoanthids, *Zoanthus spp.*): wp:Zoanthus, la:colony-polyp-zoanthus-corals
- `palythoa` (Palythoa, *Palythoa spp.*): wp:Palythoa
- `discosoma-mushroom` (Mushroom Coral, *Discosoma spp.*): wp:Discosoma, la:lavender-mushroom-coral
- `rhodactis-mushroom` (Rhodactis Mushroom, *Rhodactis spp.*): wp:Rhodactis, la:hairy-mushroom-coral
- `ricordea-florida` (Ricordea Florida, *Ricordea florida*): wp:Ricordea_florida
- `ricordea-yuma` (Ricordea Yuma, *Ricordea yuma*): wp:Ricordea_yuma
- `giant-cup-mushroom` (Elephant Ear Mushroom, *Amplexidiscus fenestrafer*): wp:Amplexidiscus_fenestrafer, la:giant-cup-mushroom
- `hammer-coral` (Hammer Coral, *Fimbriaphyllia ancora*): wp:Fimbriaphyllia_ancora, la:hammer-coral-1
- `torch-coral` (Torch Coral, *Euphyllia glabrescens*): wp:Euphyllia_glabrescens, la:torch-coral
- `frogspawn-coral` (Frogspawn Coral, *Fimbriaphyllia divisa*): wp:Fimbriaphyllia_divisa, la:frogspawn-coral
- `duncan-coral` (Duncan Coral, *Duncanopsammia axifuga*): wp:Duncanopsammia_axifuga, la:duncanopsammia-coral
- `acan-coral` (Acan Coral, *Micromussa lordhowensis*): wp:Micromussa_lordhowensis, la:acan-brain-coral-4-5-wysiwyg
- `chalice-coral` (Chalice Coral, *Echinophyllia spp.*): wp:Echinophyllia, la:chalice-coral
- `montipora` (Montipora, *Montipora spp.*): wp:Montipora, la:montipora-coral-red-orange-2-5-wysiwyg
- `acropora` (Acropora, *Acropora spp.*): wp:Acropora, la:assorted-acropora-coral
- `pocillopora` (Pocillopora, *Pocillopora damicornis*): wp:Pocillopora_damicornis, la:green-cauliflower-pocillopora-coral
- `birdsnest-coral` (Birdsnest Coral, *Seriatopora hystrix*): wp:Seriatopora_hystrix, la:birdsnest-coral
- `stylophora` (Stylophora, *Stylophora pistillata*): wp:Stylophora_pistillata, la:stylophora-coral-frag
- `toadstool-leather` (Toadstool Leather Coral, *Sarcophyton spp.*): wp:Sarcophyton, la:green-polyp-toadstool-mushroom-leather-coral
- `finger-leather` (Finger Leather Coral, *Sinularia spp.*): wp:Sinularia, la:sinularia-finger-leather-coral
- `cabbage-leather` (Cabbage Leather Coral, *Sinularia dura*): la:green-cabbage-leather-coral
- `green-star-polyps` (Green Star Polyps, *Pachyclavularia violacea*): wp:Briareum_violaceum, la:metallic-green-starburst-polyp
- `pulsing-xenia` (Pulsing Xenia, *Xenia spp.*): wp:Xenia_(coral)
- `waving-hand-coral` (Waving Hand Coral, *Anthelia spp.*): wp:Anthelia_(coral), la:waving-hand-thick-stem
- `kenya-tree-coral` (Kenya Tree Coral, *Capnella spp.*): la:kenya-tree-coral
- `clove-polyps` (Clove Polyps, *Clavularia spp.*): wp:Clavularia, la:jasmine-polyp-rock
- `briareum` (Briareum, *Briareum asbestinum*): wp:Briareum_asbestinum, la:sea-stalk-briareum-waiting-on-photo
- `open-brain-coral` (Open Brain Coral, *Trachyphyllia geoffroyi*): wp:Trachyphyllia_geoffroyi, la:brain-coral-trachyphyllia
- `lobophyllia` (Lobophyllia, *Lobophyllia spp.*): wp:Lobophyllia, la:brain-coral-lobophyllia
- `favia-brain-coral` (Favia Brain Coral, *Dipsastraea spp.*): wp:Dipsastraea, la:favites-brain-coral-3-5-wysiwyg
- `goniopora` (Goniopora, *Goniopora spp.*): wp:Goniopora, la:flower-pot-coral-long-polyp
- `candy-cane-coral` (Candy Cane Coral, *Caulastraea furcata*): wp:Caulastraea_furcata, la:candy-cane-coral-frag
- `long-tentacle-plate-coral` (Long Tentacle Plate Coral, *Heliofungia actiniformis*): wp:Heliofungia_actiniformis, la:plate-coral-long-tentacle
- `doughnut-coral` (Doughnut Coral, *Cynarina lacrymalis*): wp:Cynarina, la:red-cynarina-button-coral
- `scolymia` (Scolymia, *Homophyllia australis*): la:australian-scolymia-coral-frag
- `elegance-coral` (Elegance Coral, *Catalaphyllia jardinei*): wp:Catalaphyllia, la:elegance-coral
- `bubble-coral` (Bubble Coral, *Plerogyra sinuosa*): wp:Plerogyra_sinuosa, la:bubble-coral-green
- `pipe-organ-coral` (Pipe Organ Coral, *Tubipora musica*): wp:Tubipora_musica, la:pipe-organ-coral
- `blastomussa` (Blastomussa, *Blastomussa wellsi*): wp:Blastomussa
- `galaxea` (Galaxea, *Galaxea fascicularis*): wp:Galaxea_fascicularis
- `sun-coral` (Sun Coral, *Tubastraea spp.*): wp:Tubastraea
- `ritteri-anemone` (Ritteri Anemone, *Heteractis magnifica*): wp:Heteractis_magnifica
- `sebae-anemone` (Sebae Anemone, *Heteractis crispa*): wp:Heteractis_crispa, la:sebae-anemone
- `long-tentacle-anemone` (Long Tentacle Anemone, *Macrodactyla doreensis*): wp:Macrodactyla_doreensis, la:long-tentacle-anemone
- `carpet-anemone` (Haddon's Carpet Anemone, *Stichodactyla haddoni*): wp:Stichodactyla_haddoni
- `mini-carpet-anemone` (Mini Carpet Anemone, *Stichodactyla tapetum*): wp:Stichodactyla_tapetum, la:mini-carpet-anemone
- `rock-flower-anemone` (Rock Flower Anemone, *Phymanthus crucifer*): wp:Phymanthus_crucifer
- `electric-blue-hermit-crab` (Electric Blue Hermit Crab, *Calcinus elegans*): wp:Calcinus_elegans, la:electric-blue-hermit-crab
- `halloween-hermit-crab` (Halloween Hermit Crab, *Ciliopagurus strigatus*): wp:Ciliopagurus_strigatus, la:halloween-hermit-crab
- `margarita-snail` (Margarita Snail, *Margarites pupillus*): wp:Margarites_pupillus, la:margarita-snail
- `reef-nerite-snail` (Reef Nerite Snail, *Nerita spp.*): wp:Nerita, la:nerite-snail
- `bumblebee-snail` (Bumblebee Snail, *Engina mendicaria*): wp:Engina_mendicaria, la:bumble-bee-snail
- `stomatella-snail` (Stomatella Snail, *Stomatella varia*): wp:Stomatella
- `pederson-cleaner-shrimp` (Pederson Cleaner Shrimp, *Ancylomenes pedersoni*): wp:Ancylomenes_pedersoni, la:pederson-cleaner-shrimp
- `anemone-shrimp` (Anemone Shrimp, *Ancylomenes holthuisi*): wp:Ancylomenes_holthuisi

### Not Added

- Undescribed L-numbers with no page at an allowed source: L097, L173, L211, L213, L250, L262, L270, L306, L340, L345, L397, L401, L411.
- Already in the guide under another entry: *Hypancistrus contradens* (Snowball Pleco), *Hypostomus plecostomus* (Common Pleco),
  *Dianema urostriatum* (Porthole Catfish).
- Fish that outgrow any home aquarium: *Wallago attu*, *Silurus glanis*, *Pangasius sanitwongsei*, *Sperata seenghala*; and the candiru.
- L-number synonyms no source page names (left out, not guessed): L030, L031, L075, L082, L124, L147b, L160, L172, L176, L199, L204, L206, L235, L240, L257, L271, L301, L349, L351, L445.

### Still Approximate (107)

`albater-aspidoras`, `angelicus-pleco`, `araguaia-cory`, `aulopygia-woodcat`, `l142-pleco`, `blood-parrot-cichlid`, `blue-eye-cichlid`, `candy-cane-tetra`, `coppename-cory`, `crested-pimelodella`, `crimmeni-cory`, `flowerhorn-cichlid`, `frog-catfish`, `galeatus-woodcat`, `glyptothorax`, `gold-laser-cory`, `graceful-pimelodella`, `guianensis-cory`, `hancocks-doradid`, `heckels-woodcat`, `tatia-intermedia`, `king-tiger-pleco`, `l038-pleco`, `l076-pleco`, `l135-pleco`, `l136-pleco`, `l147-pleco`, `l236-pleco`, `lacerdai-cory`, `ornate-chrysichthys`, `perugia-woodcat`, `poecilus-aspidoras`, `pulcher-cory`, `sanchesi-cory`, `saulosi-cichlid`, `scarlet-pleco`, `silver-catfish`, `stenomus-catfish`, `taiwan-reef-cichlid`, `tiger-panaqolus`, `l273-pleco`, `tukano-cory`, `umbee-cichlid`, `warty-banjo-catfish`, `weitzmani-cory`, `whiteband-pim`, `african-clawed-frog`, `japanese-fire-belly-newt`, `rubber-eel`, `spanish-ribbed-newt`, `babaulti-shrimp`, `chopstick-snail`, `japanese-trapdoor-snail`, `limpet-nerite-snail`, `piano-snail`, `quilted-melania`, `apricot-crayfish`, `least-dwarf-crayfish`, `marbled-crayfish`, `red-swamp-crayfish`, `texas-dwarf-crayfish`, `thunderbolt-crayfish`, `yabby`, `matano-crab`, `fairy-wrasse`, `ruby-red-dragonet`, `springers-dottyback`, `anemone-shrimp`, `camel-shrimp`, `coral-banded-shrimp`, `peppermint-shrimp`, `pistol-shrimp`, `skunk-cleaner-shrimp`, `astraea-snail`, `cerith-snail`, `nassarius-snail`, `stomatella-snail`, `trochus-snail`, `turbo-snail`, `arrow-crab`, `blue-leg-hermit-crab`, `porcelain-crab`, `sally-lightfoot-crab`, `scarlet-hermit-crab`, `chocolate-chip-starfish`, `feather-duster-worm`, `carpet-anemone`, `long-spined-urchin`, `maxima-clam`, `peacock-mantis-shrimp`, `pincushion-urchin`, `ritteri-anemone`, `rock-flower-anemone`, `sea-hare`, `serpent-star`, `tiger-tail-cucumber`, `tuxedo-urchin`, `blastomussa`, `cabbage-leather`, `galaxea`, `kenya-tree-coral`, `palythoa`, `pulsing-xenia`, `ricordea-florida`, `ricordea-yuma`, `scolymia`, `sun-coral`

## v2.4: Americas, Old World And Saltwater Sweeps (Dec 29 2026)

This pass widened the guide from the popular and niche lists to the wider trade: the freshwater fish of the Americas and the Old
World, and saltwater fish and invertebrates. The same rules as v2.3 hold: every value comes from the pages in the entry's `src`, a value no
source gives is the genus's usual range marked "About", and an entry with only one site is *approximate*. Per-entry pages:
[species-guide-sources.md](species-guide-sources.md).

| Group | Before | After | Added |
|---|---|---|---|
| Fish | 869 | 2998 | +2129 |
| Shrimp | 36 | 59 | +23 |
| Snail | 28 | 55 | +27 |
| Crayfish | 11 | 19 | +8 |
| Crab | 16 | 31 | +15 |
| Amphibian | 7 | 7 | +0 |
| Invert | 21 | 93 | +72 |
| Coral | 41 | 41 | +0 |
| **Total** | 1029 | 3303 | +2274 |

### Still Approximate (287)

`aborichthys-sp-ar01`, `aborichthys-sp-ar02`, `acanthopsoides-sp-a01`, `acanthopsoides-sp-a02`, `albater-aspidoras`, `angelicus-pleco`, `anguilla-loach`, `annamia-cf-thuathienensis`, `antuta-bulungan-betta`, `araguaia-cory`, `aulopygia-woodcat`, `l142-pleco`, `black-barred-danio`, `blood-parrot-cichlid`, `blue-eye-cichlid`, `blue-faced-peacock`, `breitbinden-apistogramma`, `burmese-red-tailed-garra`, `buxar-badis`, `candy-cane-tetra`, `cherry-fin-loach`, `coppename-cory`, `corica-loach`, `crested-pimelodella`, `crimmeni-cory`, `erromyzon-sp-er01`, `erromyzon-sp-er02`, `fire-and-ice-snakehead`, `five-stripe-snakehead`, `flame-red-rasbora`, `flowerhorn-cichlid`, `frog-catfish`, `galeatus-woodcat`, `gastromyzon-sp-sk01`, `gastromyzon-sp-sk02`, `gastromyzon-sp-sk03`, `gastromyzon-sp-sk04`, `giraffe-danio`, `glyptothorax`, `gold-laser-cory`, `graceful-pimelodella`, `grizzled-loach`, `guianensis-cory`, `half-banded-loach`, `hancocks-doradid`, `heckels-woodcat`, `hikari-danio`, `hugowolfeldi-loach`, `tatia-intermedia`, `kelleri-apistogramma`, `king-tiger-pleco`, `l038-pleco`, `l076-pleco`, `l135-pleco`, `l136-pleco`, `l147-pleco`, `l236-pleco`, `lacerdai-cory`, `laos-redtail-loach`, `lemaires-lamprologus`, `lepidocephalichthys-sp-le2`, `loktak-loach`, `multifasciata-loach`, `myanmar-barb`, `myanmar-redfin-barb`, `ndobhoi-cichlid`, `orange-head-geophagus`, `ornate-chrysichthys`, `oyo-killifish`, `pan04-kuhli-loach`, `parabotia-sp-pb01`, `pearly-labidochromis`, `perugia-woodcat`, `poecilus-aspidoras`, `potamotrygon-sp-itaituba`, `proteus-pike-cichlid`, `pulcher-cory`, `pumila-loach`, `purple-cypris-danio`, `rasbora-cf-dandia`, `rhinogobius-sp-cb`, `rhinogobius-sp-co`, `ring-loach`, `ruby-red-peacock`, `sanchesi-cory`, `saulosi-cichlid`, `scarlet-pleco`, `sentang-licorice-gourami`, `silver-catfish`, `snyderi-barb`, `speciosus-cichlid`, `spotted-butterfly-loach`, `stappersi-cichlid`, `stenomus-catfish`, `taiwan-reef-cichlid`, `tiger-panaqolus`, `l273-pleco`, `tukano-cory`, `umbee-cichlid`, `vietnam-white-cloud-minnow`, `vietnamese-marbled-hog-faced-loach`, `warty-banjo-catfish`, `weitzmani-cory`, `white-spotted-pike-cichlid`, `whiteband-pim`, `yongdokensis-loach`, `african-clawed-frog`, `japanese-fire-belly-newt`, `rubber-eel`, `spanish-ribbed-newt`, `babaulti-shrimp`, `big-claw-river-shrimp`, `candy-cane-shrimp`, `ninja-shrimp`, `red-line-shrimp`, `six-banded-shrimp`, `sulawesi-sponge-shrimp`, `typus-shrimp`, `batik-snail`, `chopstick-snail`, `florida-apple-snail`, `great-ramshorn-snail`, `japanese-trapdoor-snail`, `limpet-nerite-snail`, `piano-snail`, `pink-lady-nerite`, `quilted-melania`, `spixi-snail`, `acocil`, `apricot-crayfish`, `blue-kong-crayfish`, `hairy-marron`, `least-dwarf-crayfish`, `marbled-crayfish`, `red-brick-crayfish`, `red-swamp-crayfish`, `slough-crayfish`, `smooth-marron`, `swamp-dwarf-crayfish`, `texas-dwarf-crayfish`, `thunderbolt-crayfish`, `yabby`, `zebra-crayfish`, `levantine-freshwater-crab`, `matano-crab`, `tanganyika-crab`, `chinese-pond-mussel`, `golden-freshwater-mussel`, `painters-mussel`, `swan-mussel`, `bali-lunate-anthias`, `barred-rabbitfish`, `beaugregory`, `bicolor-foxface`, `black-axil-chromis`, `black-clown-goby`, `black-striped-cardinalfish`, `blue-sapphire-damselfish`, `butter-hamlet`, `chinstrap-jawfish`, `darwins-glow-fairy-wrasse`, `dragonface-pipefish`, `fairy-wrasse`, `gold-specked-shrimp-goby`, `golden-domino-damselfish`, `golden-neon-goby`, `hawaiian-cleaner-wrasse`, `hawaiian-whitespotted-toby`, `lined-butterflyfish`, `lizard-blenny`, `midnight-arothron-puffer`, `orange-stripe-bristletooth-tang`, `orangeback-bass`, `ornate-wrasse`, `radiant-wrasse`, `red-frogfish`, `red-mandarin`, `red-spotted-dottyback`, `redstripe-anthias`, `round-stingray`, `ruby-head-fairy-wrasse`, `ruby-red-dragonet`, `russells-lionfish`, `scarlet-fin-soldier`, `speckled-fowler-cardinalfish`, `springers-dottyback`, `striped-sweetlips`, `yellow-nose-shrimp-goby`, `yellowfin-damselfish`, `yellowtail-black-blenny`, `anemone-shrimp`, `atlantic-cleaner-shrimp`, `blue-banded-coral-shrimp`, `bullseye-snapping-shrimp`, `camel-shrimp`, `coral-banded-shrimp`, `gold-banded-coral-shrimp`, `kuekenthals-cleaner-shrimp`, `peppermint-shrimp`, `pistol-shrimp`, `skunk-cleaner-shrimp`, `spotted-cleaner-shrimp`, `tozeuma-ghost-pipe-shrimp`, `yellow-banded-coral-shrimp`, `yellow-line-shrimp`, `astraea-snail`, `babylon-snail`, `black-turban-snail`, `bleeding-tooth-nerite`, `cats-eye-turbo-snail`, `cerith-snail`, `chestnut-cowrie`, `nassarius-snail`, `queen-conch`, `spider-conch`, `stomatella-snail`, `trochus-snail`, `turbo-snail`, `anemone-hermit-crab`, `arrow-crab`, `blue-leg-hermit-crab`, `decorator-arrow-crab`, `dwarf-red-tip-hermit-crab`, `panamic-arrow-crab`, `porcelain-crab`, `sally-lightfoot-crab`, `scarlet-hermit-crab`, `seurats-hermit-crab`, `sponge-crab`, `staghorn-hermit-crab`, `strawberry-crab`, `trapezia-coral-crab`, `banded-longspine-urchin`, `bee-sponge`, `berghia-nudibranch`, `blue-and-pink-sea-star`, `campfire-feather-duster`, `caribbean-serpent-sea-star`, `chocolate-chip-starfish`, `daums-reef-lobster`, `dwarf-colored-feather-duster`, `electric-flame-scallop`, `fancy-banded-serpent-sea-star`, `fancy-brittle-sea-star`, `fancy-red-brittle-sea-star`, `fancy-tiger-striped-serpent-sea-star`, `feather-duster-worm`, `flying-scallop`, `carpet-anemone`, `knobby-fancy-brittle-sea-star`, `lettuce-sea-slug`, `lime-green-mantis-shrimp`, `long-spined-urchin`, `maxima-clam`, `multicolor-christmas-tree-worm-on-rock`, `orange-sea-star`, `peacock-mantis-shrimp`, `pincushion-urchin`, `purple-linckia-sea-star`, `purple-short-spine-pincushion-urchin`, `red-hawaiian-reef-lobster`, `red-linckia-sea-star`, `red-tuxedo-urchin`, `ritteri-anemone`, `rock-flower-anemone`, `sea-hare`, `serpent-star`, `shortspine-urchin`, `spiny-sea-cucumber`, `thorny-oyster`, `tiger-tail-cucumber`, `tree-sponge`, `tuxedo-urchin`, `upside-down-jellyfish`, `violet-jellyfish`, `west-indian-sea-egg`, `yellow-ball-sponge`, `blastomussa`, `cabbage-leather`, `galaxea`, `kenya-tree-coral`, `palythoa`, `pulsing-xenia`, `ricordea-florida`, `ricordea-yuma`, `scolymia`, `sun-coral`

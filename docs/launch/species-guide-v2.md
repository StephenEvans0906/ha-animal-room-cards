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

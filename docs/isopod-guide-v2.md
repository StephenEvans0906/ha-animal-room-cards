# Isopod guide v2 report (December 2026)

## v2.2 (Dec 2026, branch claude/guide-rooms3): second sources, and honest "About"
**The rule now holds for every species: a care value shown without "About" has two different sources behind it
(Wikipedia counts for names and size only). test1390 checks it.**

- **What was wrong:** 12 species showed difficulty, moisture, temperature, ventilation, protein, breeding, temperament or
  springtails as confirmed with only one care source, including the three most kept Porcellio (scaber, laevis, dilatatus).
- **New second sources:** three more Bio Dude pages (Dairy Cow and Clown care sheets, Giant Canyon product page,
  `thebiodude10`-`12`), one Reptile Centre page (`reptilecentre1`), and Josh's Frogs pages already in the table.
- **Confirmed by two sources:**
  - P. scaber: difficulty (Beginner), moisture (medium), breeding (Fast).
  - P. laevis: difficulty, moisture, protein (High), breeding (Fast), temperament (may eat molting isopods).
  - P. dilatatus: temperature, now 70-85 °F (Bio Dude 70-90, Josh's Frogs 70-85; v2 had 65-80, which no source gave).
  - A. klugii: breeding (Slow), from Bio Dude and Josh's Frogs.
- **Back to "About" (one source only):** 47 fields on the 12 species, e.g. scaber ventilation, protein, temperament and
  springtails; all of P. spatulatus, Philoscia muscorum and the Salmon and Mandarin Ducky Cubaris care.
- **Honest wider ranges, still "About":** scaber and laevis temperature 60-85 °F (Bio Dude ideal 72-82, tolerates
  65-90; Josh's Frogs 60-80 to 70-85 across its pages).
- **No `approx` entry changed:** none of the 41 genus-level entries gained two species-specific sources.
- **Sites that didn't help:** Backwater Reptiles (no isopods for sale), LiveAquaria (no isopods), Reptile Centre (one
  template line on every isopod page). The other v2 sites (Exuvium, Pangea, Smug Bug and others) weren't reachable
  from this session, so their pages couldn't be re-read.
- **For Stephen to decide (left as stored):**
  - P. dilatatus: Bio Dude rates it Intermediate and drier than "medium" (both now "About").
  - Venezillo parvus: stored Beginner and Fast as confirmed; the Bio Dude product page says "not for beginners due to
    their slow reproductive process".
  - A. klugii moisture: both sources lean dry (stored medium, "About").
  - Cubaris murina breeding: Josh's Frogs says both "slowly" and "fast" on different pages (left "About").
- **Two dead links:** `thebiodude2` and `joshsfrogs16` now return 404 (kept; the entries have other sources).
- **Tests:** test1060, test1061 and test1304 expect the new laevis / scaber values (60-85 °F, "About").

## Counts

| | Before (v1, Dec 24) | After (v2) |
|---|---|---|
| Species | 54 | 82 |
| Morphs | 28 | 84 |
| Springtail cultures | 0 | 5 |
| Total | 82 | 171 |
| Entries with sources | 0 | 171 |
| Marked approximate (`approx`) | (not tracked) | 41 |
| Distinct source URLs | 0 | 393 (409 after v2.1) |

All 82 v1 ids are kept. Two new Ardentiella ids were named `ardentiella-…` (the old `merulanella-…` ids stay for the entries that had them).

## What the app does with it
- Every entry shows "Sources: … · Checked Dec 2026" on its guide page and in a linked colony's guide block; a
  colony's care card names the sources too. Approximate entries say what is genus-level.
- Springtail cultures are entries with `kind: "springtail"`: a Springtails filter, searchable, "Add This Culture" opens
  Add A Species with Kind set to Springtails (the culture keeps the card's own springtail care). They are never offered as
  an isopod colony's species, and hidden when picking for a colony.
- Data still lazy-loaded (`isoguide-data.js`, about 130 KB with the source table). Tests: test1120 (data), test1121 (screens).

## Notable corrections (old → new)

- `porcellio-scaber`: sz: 0.6→0.7; brood: 20-60→25-90; unc: ['brood']→[]
- `scaber-dalmatian`: price: 2→1
- `scaber-spanish-orange`: syn updated; note updated; removed syn 'Orange Dalmatian' (it is a different morph, added as scaber-orange-dalmatian)
- `laevis-dairy-cow`: price: 2→1
- `laevis-milkback`: note updated; unc: ['price']→[]
- `laevis-panda`: note updated; price: 3→2; recommend removing or merging into Dairy Cow
- `porcellio-dilatatus`: sz: 0.8→0.7; t: [60, 80]→[65, 80]; unc: ['brood']→['brood', 'sz']
- `dilatatus-giant-canyon`: price: 2→1
- `dilatatus-magic-potion`: note updated; NOT verified as a real/sold morph; recommend removing
- `porcellio-expansus`: sz: 1.4→1.3; unc: ['sz', 'price']→['price']
- `porcellio-hoffmannseggi`: n: Porcellio Hoffmannseggi→Porcellio Hoffmannseggii; sci: Porcellio hoffmannseggi→Porcellio hoffmannseggii; syn updated; t: [68, 82]→[70, 82]; price: 4→3; note updated; unc: ['sz', 't']→['t', 'temper', 'price']
- `porcellio-bolivari`: moist: medium→dry; grad: A damp third, the rest dry→Mostly dry with one damp corner; spring: yes→caution; sz: 1.0→1.2; price: 2→3; syn updated; note updated; unc: ['temper', 'sz']→['t']
- `porcellio-ornatus`: sz: 0.8→0.9; t: [70, 85]→[68, 82]; unc: ['sz']→['sz', 'breed']
- `ornatus-high-yellow`: bn: None→High Yellow Ornatus; unc: ['price', 'n']→[]
- `ornatus-pied`: NOT verified as a real/sold morph; recommend removing
- `porcellio-haasi`: sz: 0.8→1.0; t: [70, 85]→[70, 82]; note updated; unc: ['sz', 'price', 'breed']→['price', 'breed']
- `porcellio-spinicornis`: t: [60, 78]→[65, 78]; syn updated; note updated; unc: ['price']→['price', 'brood']; old note wrongly said pale head
- `porcellio-duboscqui`: unc: ['price']→['moist', 't', 'breed', 'sz', 'temper', 'price', 'diff']
- `porcellio-magnificus`: t: [68, 82]→[70, 82]; sz: 1.2→1.3; syn updated; note updated; unc: ['sz', 'temper', 't']→['temper', 't']
- `porcellio-succinctus`: sz: 0.8→1.0; breed: Moderate→Slow; price: 3→4; t: [68, 82]→[68, 79]; note updated; unc: ['sz', 'price', 'breed']→['diff', 'price', 't']
- `porcellio-flavomarginatus`: t: [70, 85]→[68, 79]; unc: ['sz', 'price', 'breed']→['price', 'breed']
- `porcellio-silvestrii`: moist: medium→dry; grad: Half damp, half dry→Mostly dry with one damp corner; spring: yes→caution; sz: 0.6→1.0; t: [65, 80]→[65, 79]; note updated; unc: ['sz', 'price', 'diff']→['price', 'diff']
- `porcellio-spatulatus`: unc: ['sz', 'price', 'breed']→['sz', 'price', 'breed', 't']
- `armadillidium-vulgare`: brood 20-100→"" (Wikipedia says up to 40, UF says 100-200 eggs: conflict)
- `vulgare-magic-potion`: note: "orange and dark patches" was wrong → white with yellow patches and black speckling; syn adds US and Japanese lines
- `vulgare-jelly-bean`: syn adds Saint Lucia (same animal, the Jelly Bean nickname); price 3→2; unc price removed
- `vulgare-super-spotted`: NOT VERIFIED: no vendor listing found for "Super Spotted"; kept only because the id exists (src is species only); consider removing
- `vulgare-t-albino`: n stays; syn adds T Positive Albino; note "pinkish" → pale orange
- `vulgare-calico`: NOT VERIFIED: no vulgare Calico listing found; kept only because the id exists (src is species only); consider removing
- `armadillidium-maculatum`: brood 10-30→"" (no source); breed Slow→Moderate; sz 0.6→0.7 (18 mm); note drops "slow to build up"
- `armadillidium-klugii`: note reworded (base color and red edge); unc adds breed (sources: easy vs slow)
- `armadillidium-gestroi`: brood ""→20-50; t [65,80]→[65,78]; unc adds moist
- `armadillidium-esterelanum`: no keeper or sales source found; unc widened; note no longer claims "patterned"/"small"; consider removing
- `armadillidium-espanol`: identified as A. espanyoli (inferred: no listing uses "Espanol"): n, sci, syn, note; t [65,80]→[70,80]; price 3→2
- `armadillidium-granulatum`: diff Intermediate→Beginner; t [65,80]→[68,79]; sz 0.6→0.8 (sellers say 15-25 mm)
- `armadillidium-frontirostre`: sci frontirostre→pallasii (synonym per BioAtlas); syn adds Croatian Giant; sz 0.5→0.8; t [62,78]→[68,78]; price 3→2; note drops unverified black-and-yellow/Italy
- `armadillidium-werneri`: sz 0.6→0.8 (20-25 mm); t [65,80]→[68,78]; unc drops sz
- `armadillidium-peraccae`: sz 0.5→0.7 (18 mm); t [62,78]→[65,78]; breed Slow→Moderate; note drops "Italian, slow-breeding"
- `cubaris-murina`: t: [70, 82]→[70, 80]; brood: "10-30"→""; unc updated
- `murina-papaya`: price: 2→1; note: "Orange-cream murina; same easy humid care."→"Pale pink to peach murina; same easy humid care."
- `cubaris-rubber-ducky`: brood: "5-15"→""; sz: 0.6→0.7; unc updated
- `cubaris-amber-ducky`: diff: "Advanced"→"Intermediate"; breed: "Slow"→"Moderate"; price: 4→3; note: "An amber-colored relative of the Rubber Ducky; the same slow, stable care."→"An amber-colored duck-faced Cubaris; keep it humid and stable like the Rubber Ducky."; unc updated
- `cubaris-mandarin-ducky`: note: "An orange ducky-type Cubaris; slow and pricey, care as for Rubber Ducky."→"Sold under uncertain names, so check the scientific name on the label before buying."; unc updated
- `cubaris-panda-king`: diff: "Advanced"→"Intermediate"; breed: "Slow"→"Moderate"; sz: 0.6→0.5; price: 4→3; note: "Black and white Thai Cubaris; slow-breeding and costly, so start with a stable bin."→"Black and white Thai Cubaris and one of the easier designer Cubaris once the bin is stable."; unc updated
- `cubaris-jupiter`: sz: 0.5→0.6; note: "Banded, planet-like Cubaris; easier than the duckies."→"A banded, planet-like Cubaris that needs a stable humid bin and some patience."; unc updated
- `cubaris-shrimp`: note: "Pinkish, shrimp-colored Cubaris; moderate care, keep it humid."→"A rarely listed trade-name Cubaris, so ask the seller how they keep it."; unc updated
- `cubaris-lemon-blue`: sz: 0.5→0.7; note: "Blue-gray with yellow edges; slow and pricey Thai Cubaris."→"Blue-gray with yellow edges; a pricey Thai Cubaris that needs a stable humid bin."; unc updated
- `cubaris-cappuccino`: t: [70, 82]→[72, 80]; breed: "Moderate"→"Slow"; sz: 0.5→0.7; note: "Brown and cream Cubaris; moderate care in a humid bin."→"Brown and cream Cubaris that is slow to build up a colony."
- `cubaris-white-shark`: diff: "Advanced"→"Intermediate"; breed: "Slow"→"Moderate"; sz: 0.5→0.3; t: [70, 80]→[72, 80]; price: 4→3; note: "Pale gray and white Cubaris; slow-breeding and costly."→"A small pale Cubaris that likes it very humid and hides a lot."; unc updated
- `venezillo-parvus`: t: [68, 85]→[70, 80]; unc updated
- `armadillo-officinalis`: moist: "dry"→"medium"; grad: "Mostly dry with one damp corner"→"A damp third, the rest dry"; t: [70, 88]→[68, 80]; breed: "Slow"→"Moderate"; syn: ["Officinalis", "Desert Pill Bug"]→["Officinalis", "Desert Pill Bug", "Spanish Pill Bug"]; note: "A Mediterranean pill bug that likes it warm and dry; slow but long-lived."→"A large Mediterranean pill bug that dislikes a soggy bin, so keep part of it dry and airy."; unc updated
- `porcellionides-pruinosus`: brood 20-40→"" (no source gives a count)
- `pruinosus-white-out`: price 2→1
- `pruinosus-oreo-crumble`: price 2→1; note reworded; syn added
- `oniscus-asellus`: brood 20-60→"" (only an old egg average found)
- `philoscia-muscorum`: unc t,breed added
- `trachelipus-rathkii`: price confirmed; unc price→t
- `cylisticus-convexus`: sz 0.6→0.4 (Wikipedia 10 mm max); t 55-78→65-80; unc price→t
- `agabiformius-lentus`: t 65-82→70-80
- `trichorhina-tomentosa`: brood 2-6→"" (no source gives a count)
- `trichorhina-dwarf-purple`: sci Trichorhina sp.→Trichoniscidae sp.; g Trichorhina→Trichoniscus; t 70-85→70-80; sz 0.2→0.15; syn added
- `atlantoscia-floridana`: n Atlantoscia Floridana→Florida Fast; removed syn Dwarf Striped (unsupported); t 68-85→70-80; sz 0.25→0.3; pro Medium→Low; price confirmed
- `nesodillo-archangeli`: sci Nesodillo archangeli→arcangelii (FWS/ITIS and most vendors); sz 0.4→0.7 (sources 1.5-2 cm); t 70-82→70-80; price 3→2; sci and sz no longer unc
- `merulanella-ember-bee`: sci/g Merulanella→Ardentiella (2025 revision; id unchanged); t 70-80→70-78; vent Medium→High; sz 0.4→0.6 (14-23 mm); 'Thai' dropped from note
- `merulanella-ruby`: NOT VERIFIED as sold in the US (consider removing); genus→Ardentiella; t/vent/sz aligned with Ember Bee
- `laureola-sp`: t 70-82→72-78; vent Medium→High; price 3→4 (US listings $145-500); note now says spiky
- `spherillo-sp`: moist humid→medium (both checked Spherillo list 50-70% humidity); t 70-82→70-80; note reworded
- `pseudarmadillo-sp`: note: removed unverified 'Florida' (genus is Greater Antilles/Bahamas per Wikipedia); syn 'Caribbean Pill Bug' unverified

## New entries

- `scaber-orange-dalmatian`: Orange Dalmatian (Porcellio scaber)
- `scaber-piebald`: Piebald (Porcellio scaber)
- `scaber-orange-splash`: Orange Splash (Porcellio scaber)
- `scaber-orange-koi`: Orange Koi (Porcellio scaber)
- `scaber-giant-orange`: Giant Orange (Porcellio scaber)
- `scaber-lemonade`: Lemonade (Porcellio scaber)
- `scaber-red-calico`: Red Calico (Porcellio scaber)
- `scaber-melba-dalmatian`: Melba Dalmatian (Porcellio scaber)
- `laevis-white`: White (Porcellio laevis)
- `laevis-how-now`: How Now (Porcellio laevis)
- `laevis-caramel`: Caramel (Porcellio laevis)
- `dilatatus-rust`: Rust (Porcellio dilatatus)
- `expansus-orange`: Orange (Porcellio expansus)
- `expansus-white`: White (Porcellio expansus)
- `hoffmannseggii-sevilla`: Sevilla (Porcellio hoffmannseggii)
- `hoffmannseggii-white`: White (Porcellio hoffmannseggii)
- `ornatus-dark-south`: Dark South (Porcellio ornatus)
- `ornatus-witchs-brew`: Witch's Brew (Porcellio ornatus)
- `haasi-high-yellow`: High Yellow (Porcellio haasi)
- `porcellio-echinatus`: Porcellio Echinatus (Porcellio echinatus)
- `porcellio-nicklesi`: Porcellio Nicklesi (Porcellio nicklesi)
- `vulgare-t-negative-albino`: T- Albino (Armadillidium vulgare)
- `vulgare-punta-cana`: Punta Cana (Armadillidium vulgare)
- `vulgare-tangerine`: Tangerine (Armadillidium vulgare)
- `vulgare-sunset`: Sunset (Armadillidium vulgare)
- `vulgare-orange-dalmatian`: Orange Dalmatian Vulgare (Armadillidium vulgare)
- `maculatum-chocolate`: Chocolate Zebra (Armadillidium maculatum)
- `maculatum-yellow`: Yellow Zebra (Armadillidium maculatum)
- `klugii-pudding`: Pudding (Armadillidium klugii)
- `nasatum-peach`: Peach (Armadillidium nasatum)
- `nasatum-orange`: Orange (Armadillidium nasatum)
- `nasatum-pearl`: Pearl (Armadillidium nasatum)
- `werneri-orange`: Orange (Armadillidium werneri)
- `armadillidium-corcyraeum`: Armadillidium Corcyraeum (Armadillidium corcyraeum)
- `corcyraeum-silver`: Silver (Armadillidium corcyraeum)
- `armadillidium-depressum`: Armadillidium Depressum (Armadillidium depressum)
- `depressum-magic-potion`: Magic Potion Depressum (Armadillidium depressum)
- `armadillidium-versicolor`: Armadillidium Versicolor (Armadillidium versicolor)
- `armadillidium-marmoratum`: Armadillidium Marmoratum (Armadillidium marmoratum)
- `armadillidium-scaberrimum`: Sandstone (Armadillidium scaberrimum)
- `murina-glacier`: Glacier (Cubaris murina)
- `murina-anemone`: Anemone (Cubaris murina)
- `murina-florida-orange`: Florida Orange (Cubaris murina)
- `rubber-ducky-blonde`: Blonde Ducky (Cubaris sp. "Rubber Ducky")
- `panda-king-red-panda`: Red Panda (Cubaris sp. "Panda King")
- `panda-king-citrus`: Citrus (Cubaris sp. "Panda King")
- `parvus-dalmatian`: Dalmatian (Venezillo parvus)
- `parvus-kumquat`: Kumquat (Venezillo parvus)
- `officinalis-orange-crush`: Orange Crush (Armadillo officinalis)
- `cubaris-white-ducky`: White Ducky (Cubaris sp. "White Ducky")
- `cubaris-pink-ducky`: Pink Ducky (Cubaris sp. "Pink Ducky")
- `cubaris-platinum-ducky`: Platinum Ducky (Cubaris sp. "Platinum Ducky")
- `cubaris-red-tiger`: Red Tiger (Cubaris sp. "Red Tiger")
- `cubaris-pak-chong`: Pak Chong (Cubaris sp. "Pak Chong")
- `pak-chong-red`: Red Pak Chong (Cubaris sp. "Pak Chong")
- `cubaris-white-tiger`: White Tiger (Cubaris sp. "White Tiger")
- `cubaris-blue-pigeon`: Blue Pigeon (Cubaris sp. "Blue Pigeon")
- `cubaris-salmon`: Salmon (Cubaris sp. "Salmon")
- `pruinosus-orange-cream`: Orange Cream (Porcellionides pruinosus)
- `pruinosus-red-koi`: Red Koi (Porcellionides pruinosus)
- `porcellionides-floria`: Flowery Blue (Porcellionides floria)
- `asellus-mardi-gras`: Mardi Gras (Oniscus asellus)
- `asellus-mardi-gras-dalmatian`: Mardi Gras Dalmatian (Oniscus asellus)
- `asellus-bc-maple`: B.C. Maple (Oniscus asellus)
- `asellus-stardust-dalmatian`: Stardust Dalmatian (Oniscus asellus)
- `trachelipus-caucasius`: Trachelipus Caucasius (Trachelipus caucasius)
- `convexus-ukraine-pied`: Ukraine Pied (Cylisticus convexus)
- `trichorhina-key-largo`: Key Largo (Trichorhina sp. "Key Largo")
- `nagurus-cristatus`: Dwarf Gray Striped (Nagurus cristatus)
- `springtail-silver`: Silver Springtails (Entomobryomorpha sp.)
- `springtail-tropical-pink`: Tropical Pink Springtails (Coecobrya sp.)
- `springtail-orange`: Orange Springtails (Yuukianura aphoruroides)
- `springtail-temperate-white`: Temperate White Springtails (Folsomia candida)
- `springtail-tropical-white`: Tropical White Springtails (Collembola sp.)
- `arcangelii-shiro-utsuri`: Shiro Utsuri (Nesodillo arcangelii)
- `arcangelii-yeti`: Yeti (Nesodillo arcangelii)
- `arcangelii-purple-ghost`: Purple Ghost (Nesodillo arcangelii)
- `ardentiella-red-diablo`: Red Diablo (Ardentiella sp. "Red Diablo")
- `ardentiella-scarlet`: Scarlet (Ardentiella sp. "Scarlet")
- `sinodillo-vietnam`: Vietnam Sinodillo (Sinodillo sp. "Vietnam")
- `laureola-durian-spiky`: Durian Spiky (Laureola sp.)
- `spherillo-raffaelei`: Spherillo Raffaelei (Spherillo raffaelei)
- `spherillo-dream`: Dream (Spherillo sp. "Dream")
- `pseudarmadillo-spinosus`: Cuban Spiky (Pseudarmadillo spinosus)
- `cristarmadillidium-muricatum`: Crystal Pineapple (Cristarmadillidium muricatum)
- `officinalis-red`: Red (Armadillo officinalis)
- `officinalis-israel`: Israel (Armadillo officinalis)
- `venezillo-castle-black`: Castle Black (Venezillo sp. "Castle Black")
- `venezillo-red-antennae`: Red Antennae (Venezillo sp. "Red Antennae")

## Still approximate (genus-level values; shown with "About")

- `laevis-panda` Panda: Sources treat Panda as a synonym of Dairy Cow; no US listing found for a separate Panda morph
- `dilatatus-magic-potion` Magic Potion Dilatatus: No seller or source found for a dilatatus Magic Potion
- `hoffmannseggii-white` White: One US seller, listed as currently not available
- `ornatus-pied` Pied Ornatus: No listing found for a pied ornatus
- `porcellio-duboscqui` Porcellio Duboscqui: Care values are genus-level; no species care source found
- `porcellio-silvestrii` Porcellio Silvestrii: No US seller confirmed
- `porcellio-spatulatus` Porcellio Spatulatus: Temperature, size and breeding speed are genus-level
- `porcellio-nicklesi` Porcellio Nicklesi: Moisture, diet, protein and temperament are genus-level for large Spanish Porcellio
- `vulgare-super-spotted` Super Spotted: No current US listing found under this name; only the species care is confirmed
- `vulgare-calico` Calico Vulgare: No current US listing found under this name; only the species care is confirmed
- `armadillidium-esterelanum` Armadillidium Esterelanum: All care values, size and price are genus-level guesses
- `armadillidium-marmoratum` Armadillidium Marmoratum: Difficulty, moisture, temperature, ventilation, protein and springtails are genus-level
- `cubaris-amber-ducky` Amber Ducky: temperature, humidity, size and diet are genus-level; difficulty, breeding and price rest on one seller guide and EU listings
- `cubaris-mandarin-ducky` Mandarin Ducky: all care values are genus-level; no US listing found under the exact name Mandarin Ducky
- `cubaris-jupiter` Jupiter: humidity, substrate and diet are genus-level
- `cubaris-shrimp` Shrimp: no care sheet or listing found for this trade name; every care value is genus-level
- `cubaris-white-ducky` White Ducky: temperature, humidity, substrate and diet are genus-level Cubaris values; size, breeding and difficulty follow other ducky types
- `cubaris-pink-ducky` Pink Ducky: temperature, humidity, substrate and diet are genus-level Cubaris values; size, breeding and difficulty follow other ducky types
- `cubaris-platinum-ducky` Platinum Ducky: temperature, humidity, substrate and diet are genus-level Cubaris values; size, breeding and difficulty follow other ducky types
- `cubaris-red-tiger` Red Tiger: substrate, diet, humidity and temperament are genus-level Cubaris values; temperature is genus-level
- `cubaris-white-tiger` White Tiger: substrate, diet, humidity and temperament are genus-level Cubaris values; temperature is genus-level
- `cubaris-blue-pigeon` Blue Pigeon: size and difficulty are genus-level
- `cubaris-salmon` Salmon: temperature, size, substrate and difficulty are genus-level; one US seller listing
- `porcellionides-floria` Flowery Blue: substrate, diet, protein and breeding speed are genus-level
- `philoscia-muscorum` Philoscia Muscorum: temperature, moisture, ventilation, substrate, diet and breeding are genus-level
- `trachelipus-caucasius` Trachelipus Caucasius: temperature, substrate, diet, protein and breeding are genus-level
- `agabiformius-lentus` Agabiformius Lentus: substrate, diet, protein and breeding are genus-level
- `trichorhina-key-largo` Key Largo: all care values are from the genus (Dwarf White)
- `nagurus-cristatus` Dwarf Gray Striped: ventilation, protein and size are approximate
- `springtail-silver` Silver Springtails: the trade name covers several genera, so all care values are approximate
- `springtail-tropical-pink` Tropical Pink Springtails: ventilation is approximate
- `springtail-orange` Orange Springtails: diet, ventilation and breeding speed are approximate
- `springtail-tropical-white` Tropical White Springtails: all values are general tropical springtail care; the species is not identified
- `merulanella-ruby` Ruby: Everything is genus-level: no vendor or care source found for a "Ruby" line
- `ardentiella-red-diablo` Red Diablo: Care values are genus-level (Ardentiella)
- `laureola-sp` Laureola: Genus-level: trade lines differ
- `spherillo-sp` Spherillo: Genus-level: values drawn from Spherillo raffaelei and "Dream"
- `pseudarmadillo-sp` Pseudarmadillo: Genus-level: little care information is published
- `pseudarmadillo-spinosus` Cuban Spiky: Care rests on one seller listing
- `venezillo-castle-black` Castle Black: Vent, protein, breeding and size are genus-level
- `venezillo-red-antennae` Red Antennae: Everything but humidity is genus-level

## Kept but not confirmed as sold (ids must stay; consider retiring)

- `laevis-panda` (sources treat Panda as another name for Dairy Cow), `dilatatus-magic-potion` (no dilatatus Magic Potion found),
  `ornatus-pied`, `vulgare-super-spotted`, `vulgare-calico` (no current listing), `merulanella-ruby`, `cubaris-shrimp`,
  `cubaris-mandarin-ducky` (trade names with no care sheet), `armadillidium-esterelanum` (no keeper source).

## Looked at and left out

- Porcellio sexfasciatus (incl. Orange/Yellow/Tangerine): Now Porcellionides sexfasciatus (WoRMS), so not in Porcellio; no US listing or morph listing found. 'Tangerine Dream' found is Porcellio pseudornatus, EU seller
- Porcellio pseudornatus 'Tangerine Dream': Only a European listing found
- Porcellio sp. Morocco (Barbate-like): Single unidentified Smug Bug listing, no care data
- Porcellio sp. 'Sevilla Caramel': Only a European/UK listing found
- Porcellio scaber Yellow Dalmatian: No listing found
- Porcellio scaber Red Edge: No listing found
- Porcellio scaber Mutt / Party Mix: A seller mix of morphs, not a morph
- Porcellio scaber Yellow Snow: Only European listings found
- Porcellio scaber Moonstone: Only a European listing found
- Porcellio laevis Orange Dalmatian: Orange Dalmatian listings are P. scaber
- Porcellio laevis Albino: Only a European listing found
- Porcellio dilatatus Orange: Sold as Rust
- Porcellio ornatus Spotted / Yellow Chocolate: No US listing found
- Porcellio hoffmannseggii White Edge / Yellow Edge / Orange: No US listing found (orange only mentioned in passing)
- Porcellio bolivari Yellow Ghost / Orange / Black: Yellow Ghost only found at European/UK sellers; no listing for the others
- Porcellio haasi morphs other than High Yellow: No US listing found (Bardenas and Light are European listings)
- Porcellio duboscqui Orange/Spotted: No listing found
- Porcellio monticola 'Orange': Only a European listing found
- Porcellio pollinosus: Not in the Wikipedia Porcellio species list; no listing found
- Porcellio incanus / obsoletus / lamellatus / variabilis: Valid names but no US listing found
- Porcellio sp. 'Black and Yellow': No listing found under that name
- Saint Lucia (separate entry): Same animal as existing vulgare-jelly-bean; added as synonym
- Japanese Magic Potion (separate entry): A breeding line of Magic Potion; added as synonym
- Gem Mix / Lottery Mix: A seller mix of several morphs, not a morph
- Vulgare Peru IL locale: Single-seller wild-type locality
- Vulgare Mocca, Gold: Only a Netherlands seller listing found
- Vulgare Red Edge, Peach, Mardi Gras, Tortoiseshell, Orange Spotted, Yellow/Lemon, Gold Vigor, Spanish Orange: No US listing found for Armadillidium vulgare
- Nasatum Peppermint: No listing found
- Maculatum Chocolate Yellow: Only a Netherlands seller listing found
- Armadillidium granulatum Lemon / White Pearl / Creamsicle / Naranjito: No US seller found (EU/UK listings only)
- Armadillidium pictum, pulchellum: Real British species, no hobby or US listing found
- Armadillidium album, assimile: Real species, no hobby listing found
- Armadillidium flavoscutatum: No US seller found (Netherlands only)
- Armadillidium pallasii (separate entry): Covered by armadillidium-frontirostre, now sci A. pallasii
- Armadillidium klugii Montenegro (separate entry): Is the existing armadillidium-klugii
- Little Sea (as a separate line): trade name for ordinary Cubaris murina; kept as syn of cubaris-murina
- Crème Brûlée: no care sheet or listing found
- Vampire Crab: search returned only the freshwater crab, no isopod listing
- Mandarin (murina morph): only non-US listings surfaced; Exuvium treats Mandarin as Cubaris sp. Giant Mandarin, a different name from Mandarin Ducky
- Giant Mandarin: only EU listings surfaced
- Pearls (murina): only an EU listing surfaced
- Lemon Drop: only a UK listing surfaced
- Pink officinalis: only EU listings surfaced
- Platinum / Orange murina: no listing surfaced
- Black / Orange Rubber Ducky: not confirmed as a sold line
- Spanish Brown, Galaxy, Mocha, Ice Cream, Bee, Emperor, Sogi, Ruby Ducky: not searched individually and no listing surfaced in other searches; left out, not disproven
- Pink Springtails (separate entry): Same trade animal as Tropical Pink (Coecobrya sp., often mislabeled Sinella curviseta); merged as a synonym
- Powder Red / Coral / Powder Grey / Marble pruinosus: No US listing found
- Orange Dalmatian pruinosus: Mostly a Porcellio scaber trade name; only one pruinosus listing seen
- Porcellionides virgatus / sexfasciatus: Unsettled naming for virgatus; no US hobby listing found
- Trachelipus ratzeburgii: No US listing found
- Platyarthrus hoffmannseggii / Haplophthalmus danicus / Hyloniscus riparius / Burmoniscus: No US hobby listing found
- Dwarf Striped: Sold (Bugs In Cyberspace) without a species ID; not shown to be Atlantoscia or Nagurus (v2.1 restored it as an Atlantoscia alias, as in v1)
- Punta Cana: Real, but it is an Armadillidium vulgare line: for the Armadillidium group (https://joshsfrogs.com/sp/armadillidium-vulgare-punta-cana-isopods-10-count-jfavpc921)
- Merulanella/Ardentiella Phoenix, Yellow Phoenix, Tricolor, Blister, Volcano, Pink Lemonade, Black Hole, Pink Lambo: real trade names but only UK/EU listings found; no US seller confirmed
- Jungle Bee / Orange Bee / Black Bee: no listing found
- Laureola White Skull, Ivory Spiky, Gloworm, Panda Spiky: only UK/EU listings found
- Spherillo obscurus: only an EU listing found
- Nesodillo sp. Red Edge (Orange/White Phase), Red Skirt, Red Tiger: sold by Smug Bug as Nesodillo but widely as Cubaris Red Skirt / Red Tiger: leave to the Cubaris group (if not covered there, it can be added; US listings exist)
- Mandarin Ducky as Spherillo: no evidence; stays Cubaris
- Troglodillo lines: only UK/EU listings found
- Calmanesia, Hybodillo, Nagurus, Ctenorillo, Gabunillo, Tylos, Hemilepistus, Tura, Rhyscotus, Burmoniscus: no US sale confirmed within this search budget (not searched individually for all)
- Armadillo tuberculatus: only a UK listing found
- Clown Isopod: is Armadillidium klugii (Armadillidium group)

## v2.1 (December 2026): Josh's Frogs and Wikipedia cross-check

Newly reachable: Josh's Frogs (its live US catalog of 73 isopod and springtail products, each product page's care notes,
and its three care sheets), Reptiles Magazine and Wikipedia. Reptiles Magazine has no isopod articles (only bioactive
build posts), and the Wikipedia pages add taxonomy, not care values. All 171 entries were checked, the 41 approximate
ones first, in three genus groups. Josh's Frogs counts as one source however many of its pages agree.

| | v2 | v2.1 |
|---|---|---|
| Fields firmed (removed from `unc`, now two agreeing sources) | | 8 |
| Fields newly marked "About" (Josh's Frogs disagrees) | | 6 (plus 1 "About" range widened) |
| Entries now fully two-source (no `unc`, 2+ sources) | 33 | 33 (4 gained, 4 lost to a price disagreement) |
| Still approximate (`approx`) | 41 | 41 |
| Distinct source URLs | 393 | 409 (16 Josh's Frogs pages) |

Firmed (field: the second source):
- `scaber-lemonade`, `pruinosus-white-out`, `pruinosus-oreo-crumble`, `maculatum-yellow`: price (Josh's Frogs 10-count
  price in the same tier); these four are now fully two-source
- `porcellio-spinicornis`, `cubaris-white-shark`: price (same tier at Josh's Frogs)
- `armadillidium-klugii`: breeding speed (Josh's Frogs says they breed slowly)
- `klugii-dubrovnik`: the name (Josh's Frogs' klugii Metro Mix names Dubrovnik as a klugii line)

Newly "About" where Josh's Frogs disagrees (values kept or set to a range covering both):
- price: `laevis-orange` and `laevis-milkback` (Josh's Frogs tier 1, entry 2), `scaber-red-calico` (1 vs 2),
  `pruinosus-orange-cream` (2 vs 1), `vulgare-magic-potion` (2 vs 3), `cubaris-panda-king` (1 vs 3, now 2)
- temperature (already "About", range widened): `atlantoscia-floridana` 70-80 → 60-80 °F (Josh's Frogs: 55-78 on the product page, 60-80 on its care sheet)

Still approximate: all 41 stay. Josh's Frogs sells none of the genus-level species (no Porcellio duboscqui, silvestrii,
spatulatus or nicklesi, no Armadillidium esterelanum or marmoratum, no Ardentiella, Laureola, Spherillo,
Pseudarmadillo, Venezillo sp. or Nagurus, no colored Ducky lines, Jupiter, Tiger or Pigeon Cubaris, and only temperate
Folsomia springtails). Its Cubaris Salmon page is already v2's source and is still the only one. Its Rubber Ducky page
was not counted for the colored Ducky entries (they are separate trade lines). Its Cubaris pages all give 70-85 °F, which
matches the genus values the approximate Cubaris entries already use.

The 9 kept ids v2 couldn't confirm are sold: none confirmed. None of them is on Josh's Frogs, and no other seller page
could be fetched.
- `laevis-panda`, `dilatatus-magic-potion`, `ornatus-pied`, `vulgare-super-spotted`, `vulgare-calico`, `merulanella-ruby`,
  `cubaris-shrimp`, `cubaris-mandarin-ducky`, `armadillidium-esterelanum`: still not confirmed. Josh's Frogs sells Magic
  Potion only as Armadillidium vulgare (American and Japanese lines), which backs v2's note that a dilatatus Magic Potion
  is likely a mix-up.

US sale also confirmed (in Josh's Frogs' live catalog; new source added): `cubaris-rubber-ducky`, `porcellio-laevis`,
`laevis-dairy-cow`, `pruinosus-powder-orange`, `springtail-temperate-white`. Tests: test1122.

Magic Potion follow-up: the name "Magic Potion" (and "Magic Potion Isopods") now links straight to `vulgare-magic-potion`,
the Armadillidium vulgare morph Josh's Frogs sells (American and Japanese lines). The old `dilatatus-magic-potion` id
still resolves for colonies already linked to it, renamed "Unconfirmed Magic Potion Dilatatus", no longer answering to
the bare name, and listed after the vulgare morph in search. Tests: test1123 (and test1060/test1061, whose "asks which one"
example is now High Yellow).

Dwarf Striped follow-up: sellers use "Dwarf Striped" without a species, so the name now asks which one: Florida Fast
(Atlantoscia floridana, the v1 alias) or Nagurus cristatus (Dwarf Gray Striped). Equal fits are listed by name, so
Nagurus comes first. The full names still link by themselves. Test: test1124.

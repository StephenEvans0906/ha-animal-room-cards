# Reptile care guide v2 (Corkbark): report

Checked Dec 2026 on branch claude/guide-reptile. Data: `apps/reptile/www/rguide-data.js`. Sources and URLs:
[reptile-guide-sources.md](reptile-guide-sources.md). Tests: test1100 (shape, ranges, provenance, v1 ids), test1101
(search, aliases, old names, the sources line, "About"), test1102 (Care Guide screen).

## v4 (Dec 2026, branch claude/guide-rooms3): a third care source
**v4: 213 more fields confirmed by two care sites, on 178 entries, plus incubation times for 97 egg-laying species.
Still "About": rough green snake and Kuhl's flying gecko (no second care site anywhere reachable) and jungle carpet
python basking (the sites still disagree).**

- **New care sources:**
  - Reptile Centre (`rc`, UK): now on 126 entries. It has care sheets, a Ferguson-zone list and a lifespan article.
    °C were converted to °F and cm to inches.
  - Backwater Reptiles (`bw`) and LiveAquaria (`la`) are in the source table but gave no usable care values.
- **Counts:**
  - `unc` went from 3130 to 2917 field marks, not counting the new incubation fields. No field moved back to "About".
  - By field: zone 64, UVB 52, size 34, lifespan 18, enclosure 15, basking 12, humidity 4, diet 4, habitat 4,
    night 2, feeding 2, day 1, water 1.
  - Zones: 45 of them come from Reptile Centre's Ferguson-zone list, each paired with ReptiFiles. Where ReptiFiles
    gives only a basking UVI, it was read against Ferguson's basking ranges (zone 1 up to 0.6-1.4, zone 2 1.1-3.0,
    zone 3 2.9-7.4, zone 4 4.5-9.5) and needed to fit the zone Reptile Centre names.
- **The rule (unchanged):** a field leaves `unc` only when two different care sites give overlapping values; the
  overlap is stored, and enclosures keep the larger minimum. A field stays "About" when a third site clearly disagrees
  (giant day gecko lifespan: ReptiFiles and Reptile Centre say 15-20 years, a Reptiles Magazine sheet says 6-8).
  Size and lifespan may use Wikipedia as the second source.
- **test1390:** every husbandry field shown without "About" (temperatures, humidity, enclosure, feeding, UVB, zone) has
  two care sites in `src`. test1103 now counts the new sites. The v3 data had one gap, marginated tortoise UVB (Tortoise
  Trust only), and Reptile Centre now covers it.

### Stephen's animals (v4)
| Species | Confirmed in v4 | Still "About" |
|---|---|---|
| Jungle Carpet Python | UVB (Recommended), zone 2 | day, night, basking, enclosure |
| Green Tree Python | UVB | zone (Reptile Centre 1, ReptiFiles UVI 2-3) |
| Corn Snake | zone 2 | humidity, feeding |
| Veiled Chameleon | zone 3, incubation 180-270 days at 84 °F | night, humidity |
| Ball Python | incubation 60 days at 88 °F | feeding |
| Giant Day Gecko | zone 3, feeding | night humidity, lifespan |
| White's Tree Frog | size, UVB, feeding | night humidity, zone, name |
| Chubby Frog | size 2-3 in | enclosure, UVB, feeding, zone |
| Blue Poison Dart Frog | size | UVB, zone |
| California Kingsnake, Crested Gecko, other dart frogs, Pac-Man Frog | nothing new (incubation "About") | as in v3 |
| Rough Green Snake, Kuhl's Flying Gecko | nothing (no second care site) | everything |

- **Jungle carpet python basking:** ReptiFiles 95-100 °F, Reptiles Magazine 85-92 °F, Reptile Centre 88 °F (a sheet for
  all carpet pythons). Two of the three overlap near 88 °F, but ReptiFiles clearly disagrees, so it stays "About" at 90-95 °F.
- **Rough green snake:** only Reptiles Magazine has care pages. Its size range is now 22-45 in, still "About".
- **Kuhl's flying gecko:** no care page on any reachable site (Backwater only has a sale page).

### Incubation (new fields, for the clutch tracker)
- **Fields:** `inc` is `{days: [min, max], f: [lo, hi]}` (f = the °F the days apply to), or
  `{byTemp: [{f, days}, …]}` when the time depends on the temperature (crested gecko).
  `tad` is tadpole to froglet, in days. The clutch tracker on claude/corkbark-clutches reads `inc` (rbreed.js
  `incOf`); all 97 entries parse. The species card shows "Incubation" and "Tadpole Stage" rows.
- **97 entries have `inc` and 19 have `tad`.** The same two-site rule applies: 10 `inc` and 2 `tad` are confirmed, the
  rest show "About".
  - Confirmed `inc`: ball python, veiled chameleon, tokay gecko, Chinese cave gecko, Australian water dragon, and the
    Hermann's, Greek, red-footed, yellow-footed and leopard tortoises.
  - Confirmed `tad`: red-eyed and White's tree frogs.
- **Not counted:** Reptile Centre pastes "incubate at 84 °F, about 60 days" onto almost every egg-laying sheet,
  including uromastyx and leopard tortoise, where it is plainly wrong. That template line was never used as a source.
- **Leopard gecko:** 35-89 days with no temperature, "About". The source ties the length to the temperature but gives
  no bands, and its 80-90 °F figures are for sex ratios.
- **Fire-bellied toad:** both sources are worded almost the same, so they may not be independent. Its 3 days and
  about a month stay "About".
- **Genus-wide figures** (one article for several kingsnakes, milk snakes, carpet pythons, pine snakes or box
  turtles) stay "About".
- **Nothing found:** rough green snake, Kuhl's flying gecko, Pac-Man frog. Live-bearers (boas, garters, blue-tongued
  skinks, Jackson's chameleon, fire salamander) get no `inc`; test1390 checks that.

### Values that changed
- **Narrowed to the overlap:**
  - Greek and marginated tortoise basking: 90-92 °F. Reptile Centre gives 90 °F, Tortoise Trust 90-95 °F. Hermann's
    stays at 95-100 °F.
  - Reeves' turtle: basking 85-95 °F, water 75-80 °F, lifespan 20-25 years.
  - Moroccan uromastyx: basking 115-120 °F, lifespan 15-18 years.
  - Hog Island boa basking 86-90 °F, blood python 86-88 °F.
  - Gopher, bull and pine snakes: lifespan 15-20 years.
- **Larger enclosures** (the bigger of two minimums): green basilisk 4×4×6 ft (from 6×3×6), pictus gecko 3×2×2 ft.
- **Zones:** fire skink, Jackson's chameleon and checkered garter snake go from 3 to 2, and collared lizard goes from 4 to 3. Leopard gecko is zone 1 and tegus are zone 3, both
  now confirmed.
- **Size and other:** Spanish ribbed newt 8-12 in (was 6-8). African bullfrog day 75-80 °F. African dwarf frog size
  is 1-2.5 in, still "About".

### Conflicts to look at (left as they were)
- Reptile Centre puts ball python and Burmese python in zone 1; Corkbark has 2, which Reptiles Magazine supports.
- Green tree python: Reptile Centre gives 88 °F day and night; Corkbark's night is 70-72 °F.
- Kenyan sand boa: Reptile Centre wants at least 3 ft wide; Corkbark has 24×12×12 in.
- Tortoise lifespans: Reptile Centre puts 80-100 years on most sheets; Corkbark has ReptiFiles' 40-60.
- Indian star tortoise night: Reptile Centre 70 °F, Corkbark 75-80 °F.
- Crested gecko basking: Reptile Centre 75 °F, Corkbark 82-85 °F ("About").
- Veiled chameleon basking: Reptile Centre 100 °F, Corkbark 83-87 °F (ReptiFiles and Reptiles Magazine).
- Sulcata size: Reptile Centre about 39 in, Corkbark 18-30 in.
- Zones Reptile Centre gives that no second site confirms: White's tree frog 2 (Corkbark 1), golden poison frog 2
  (Corkbark 1), rough green snake 1 (Corkbark 2).
- The full lists are in the helpers' notes, summarized above.

### Sites that didn't help
- **Backwater Reptiles:** sale pages only, with no temperatures or humidity. Its care sheets are on its blog, whose
  domain is blocked.
- **LiveAquaria:** now sells aquarium animals only. The dwarf frog page has a size, nothing more.
- **Reptile Centre gaps:** no humidity percentages and almost no cool-to-warm day ranges. Its UVB line for snakes is the
  same template on every sheet ("do not require UVB ... we recommend providing some"). It counted towards
  "Recommended" only where ReptiFiles also recommends UVB.
- **Rejected as too weak:** Pac-Man frog enclosure (no source gives the stored width), white-lipped tree frog, western
  hognose, Parson's, bearded pygmy, chuckwalla and European glass lizard lifespans, and Australian water dragon UVB (a
  hatchling article).

## v3 (Dec 2026, branch claude/guide-reptile3): a second care source
**v3: 472 fields firmed up, 29 entries fully two-source, still approximate: rough green snake, Kuhl's flying gecko and
most salamanders, turtles, caecilians and rarely kept lizards and snakes (any field still in `unc`).**

- **New care sources:** Reptiles Magazine (`rm`, now on 130 entries) and Josh's Frogs (`jf`, on 61 entries), next to
  ReptiFiles (123) and Tortoise Trust (40). Four helpers (snakes, lizards with geckos and chameleons, turtles with
  tortoises, amphibians) fetched every matching care page, Stephen's animals first, then the 60 most kept species.
- **The rule:** a field leaves `unc` (loses "About") only when two different care sites give overlapping values. The
  overlap is stored, and enclosures keep the larger minimum. Where sites disagree, a conservative range stays, still
  marked "About".
- **Counts:** 143 entries changed and 472 fields firmed. `unc` went from 3598 field marks in v2 to 3130. 82 entries
  now have a confirmed day temperature (v2: 11).
- **Fully two-source:** 29 entries have every temperature and humidity field confirmed (v2: 0). Most are dart frogs,
  horned frogs and other frogs. The rest are ball python, green tree python, Pueblan and Sinaloan milk snakes, red-footed
  tortoise and axolotl.
- **Moved back to About:** marginated tortoise day / basking and yellow-footed tortoise day / night had only Tortoise
  Trust behind them, so by the two-source rule they show "About" again.
- **Test:** test1103 checks that every temperature or humidity shown without "About" has two care sites, that every
  entry keeps its provenance, and that 12+ of Stephen's animals have a confirmed day temperature.

### Stephen's animals
| Species | Care sites | Still "About" |
|---|---|---|
| Ball Python | ReptiFiles, Reptiles Magazine | feeding |
| Jungle Carpet Python | ReptiFiles, Reptiles Magazine | day temp, night temp, basking, enclosure, UVB, zone |
| Green Tree Python | ReptiFiles, Reptiles Magazine | UVB, zone |
| California Kingsnake | ReptiFiles, Josh's Frogs, Reptiles Magazine | night temp, feeding |
| Corn Snake | ReptiFiles, Josh's Frogs, Reptiles Magazine | humidity day, humidity night, feeding, zone |
| Rough Green Snake | none | day temp, night temp, basking, humidity day, humidity night, enclosure, UVB, feeding, zone, size, lifespan |
| Veiled Chameleon | ReptiFiles, Reptiles Magazine | night temp, humidity day, humidity night, zone |
| Giant Day Gecko | ReptiFiles, Josh's Frogs, Reptiles Magazine | humidity night, feeding, zone, lifespan |
| Crested Gecko | ReptiFiles, Josh's Frogs, Reptiles Magazine | basking, humidity night, feeding |
| Kuhl's Flying Gecko | none | day temp, night temp, basking, humidity day, humidity night, enclosure, UVB, feeding, zone, size, lifespan, habitat, diet |
| Blue Poison Dart Frog | Reptiles Magazine, Josh's Frogs | UVB, zone, size |
| Dyeing Dart Frog | Reptiles Magazine, Josh's Frogs | UVB, zone, size |
| Golden Poison Frog | Reptiles Magazine, Josh's Frogs | enclosure, UVB, zone, size |
| White's Tree Frog | Josh's Frogs, Reptiles Magazine | humidity night, size, UVB, feeding, zone, name |
| Pacman Frog | Josh's Frogs, Reptiles Magazine | size, enclosure, UVB, feeding, zone |
| Chubby Frog | Reptiles Magazine, Josh's Frogs | size, enclosure, UVB, feeding, zone |

- **Rough green snake:** only Reptiles Magazine has a care sheet. **Kuhl's flying gecko:** none of the four sites does.
- **Jungle carpet python:** the sites disagree on basking (ReptiFiles 95–100 °F, Reptiles Magazine 85–92 °F), so day,
  night and basking stay "About" at the kept 90–95 °F basking.

### Changes to look at
- **Ball python:**
  - Humidity is now 70–80% day and 75–85% night (v2: 60–75 / 65–85).
  - Basking is now 88–90 °F. Day stays at 75–90 °F, the whole gradient.
- **Narrower ranges from the overlaps:**
  - Crested gecko: day 74–78 °F, night 70–72 °F, humidity 60–70%.
  - Giant day gecko: day 77–80 °F, humidity 60–70%, enclosure 4×2×4 ft.
  - Chubby frog: day 74–78 °F, night 68–72 °F.
  - Pac-Man frog: day 75–78 °F.
  - White's tree frog: day 75–80 °F.
  - Dart frogs: 72–76 °F day, 68–72 °F night (Phyllobates 70–75 °F day).
- **Kept the larger tank** where one source allows a smaller one: Phyllobates dart frogs stay 36×18×18 in ("About"),
  and common musk turtle stays as it was.
- **Smaller values both sources agree on:**
  - Tomato frog enclosure: 18×18×12 in.
  - Oriental fire-bellied toad enclosure: 24×12×12 in.
  - Amazon milk frog lifespan: 8–10 years.
  - Leopard gecko basking: 90–92 °F.
- **Turtle basking:** red-eared, Cumberland and painted turtle basking is 90–95 °F (ReptiFiles' heating page also gives
  104 °F surface). Yellow-bellied and Cumberland sliders use red-eared slider numbers that ReptiFiles says cover all
  *Trachemys scripta*.
- **Disagreements left as "About":** giant day gecko lifespan (ReptiFiles 15–20 years, Reptiles Magazine 6–8),
  corn snake and California kingsnake feeding, and corn snake UVB zone (Reptiles Magazine 1, the app 2).
- **Source independence:** some Reptiles Magazine articles are written by Josh's Frogs staff. Red-eyed tree frog stays
  "About" for that reason.

## Counts
| Group | v1 | v2 |
|---|---|---|
| Snake | 49 | 100 |
| Lizard | 28 | 69 |
| Gecko | 14 | 33 |
| Chameleon | 3 | 13 |
| Turtle | 13 | 31 |
| Tortoise | 6 | 15 |
| Frog | 24 | 49 |
| Salamander | 7 | 21 |
| Caecilian | 0 | 2 |
| **Total** | **144** | **333** |

- v1 had 144 species. All of them were re-checked, every id is unchanged, and 119 of them changed at least one value.
- 189 species are new.
- Every entry now has `src` (short keys, URLs in the doc above) and `checked: "2026-12"`.
- The species page shows the sources, e.g. "Sources: ReptiFiles, Reptile Database · Checked Dec 2026".

## What "checked" means here (read this)
- **What was reachable:** ReptiFiles, Reptile Database, Tortoise Trust and Wikipedia. AmphibiaWeb answered with a bot
  check. Reptiles Magazine is blocked by the session's network settings.
- **What is confirmed:** taxonomy (Reptile Database or Wikipedia, sometimes both), size and some lifespans.
- **What stays "About":**
  - ReptiFiles is the only reachable care site, so temperatures, humidity, enclosure and feeding mostly have one source.
    By the two-source rule they stay in `unc` and show as "About …".
  - Species with no care page at all (most new amphibians, many new lizards and snakes) carry conservative estimates.
    Their values are kept from v1 or set from close relatives, and are marked approximate.
- **Single source:** 73 entries have one source kind only, mostly amphibians on Wikipedia alone. Every
  husbandry field is approximate for them.
- **To firm up the "About" values in a v3 pass:** allow reptilesmagazine.com and get through AmphibiaWeb's bot check (or
  use its data export). That gives a second care source.

## Decisions to look at
- **"Blackfoot" dart frog:** in the hobby this is the Phyllobates terribilis "Black Foot" / "Orange Blackfoot" captive
  line (Golden Poison Frog), not P. bicolor (Black-legged Dart Frog).
  - The Blackfoot aliases moved to `golden-poison-frog`.
  - An animal already saved with guide id `black-legged-dart-frog` keeps that link. If Stephen's frog is a terribilis,
    re-pick the species (Golden Poison Frog).
- **Phantasmal Poison Frog:** now *Epipedobates tricolor*, and *E. anthonyi* has its own new entry. Most hobby "tricolor"
  frogs are reportedly anthonyi.
- **Boas:** `boa-constrictor` is now the South American red-tail (*Boa constrictor*). BCI / Common / Colombian boa
  aliases moved to the new `central-american-boa` (*Boa imperator*). Hog Island Boa is separate.
- **Stimson's Python:** Reptile Database merges *Antaresia stimsoni* into *A. childreni*. v3 gives it its own name,
  *Antaresia stimsoni*, as the hobby and Wikipedia use it, so it no longer looks like Children's Python.
- **Gray and black rat snakes:** Reptile Database has *Pantherophis spiloides* under *P. alleghaniensis*. v3 gives the
  gray rat snake *Pantherophis spiloides*; the black rat snake keeps *P. alleghaniensis*.
- **Dwarf retics:** v3 names the entry for the Jampea dwarf form, *Malayopython reticulatus jampeanus*. Selayar
  (*saputrai*), Kayaudi and Madu stay as aliases, and a plain *Malayopython reticulatus* finds the reticulated python.
- **Ackie monitor basking:** surface 130–160 °F. ReptiFiles gives 158–172 °F surface; this keeps the lower part.
- **Thayer's / Variable Kingsnake:** these aliases sit on San Luis Potosi Kingsnake. Reptile Database files thayeri
  under *L. leonis*, which has no entry.
- **Generic names:** "Carpet Python", "Uro", "Map Turtle", "Ribbon Snake" and similar aren't aliases of any one entry,
  so the app asks the keeper to pick.

## Taxonomy changes (old names kept as aliases)
- Mexican Black Kingsnake → *Lampropeltis nigrita*
- Mali Uromastyx → *Uromastyx dispar maliensis*
- Sudan Plated Lizard → *Broadleysaurus major*
- Fire Skink → *Mochlus fernandi*
- Schneider's Skink → *Eumeces schneiderii*
- Yellow Rat Snake → *Pantherophis quadrivittatus*
- Kuhl's Flying Gecko → *Gekko kuhli*
- Giant Day Gecko → *Phelsuma grandis*
- White's Tree Frog → *Pelodryas caerulea* (2025; marked approximate, with *Litoria* / *Ranoidea caerulea* as aliases)
- Western Hognose: *Heterodon kennerlyi* (Mexican Hognose) is a separate species and now has its own entry.
- Milk snakes follow the 2014 split (*L. polyzona*, *L. annulata*, *L. micropholis*…).
- Barred Tiger Salamander → its own entry (*Ambystoma mavortium*).
- Mata Mata: *Chelus orinocensis* (2020 split) is an alias.

## Changes to v1 entries (old → new)
- **Ackie Monitor**: bask °F 120–140 → 130–160; RH day % 30–50 → 20–40; RH night % 40–60 → 30–50; enclosure 4×2×2 ft → 5×2.5×4 ft; adult feed 1–2 → 2–2 d
- **African Clawed Frog**: life yr 15–25 → 15–30
- **African Dwarf Frog**: size in 1–1.75 → 1–1.5
- **African Fat-tailed Gecko**: night °F 70–75 → 72–77; RH day % 50–60 → 50–70; RH night % 60–70 → 70–80
- **African Sideneck Turtle**: enclosure 75 gal (125+ gal for adults) → 100 gal (120+ gal for large adults)
- **Amazon Tree Boa**: size in 60–72 → 60–78
- **American Green Tree Frog**: night °F 65–75 → 68–75
- **Anthill Python**: size in 18–26 → 18–24
- **Argentine Black And White Tegu**: day °F 75–90 → 75–95; night °F 70–78 → 68–74; bask °F 100–115 → 125–135; RH day % 60–80 → 70–80; enclosure 8×4×3 ft → 8×4×4 ft; adult feed 2–4 → 3–4 d
- **Arizona Mountain Kingsnake**: bask °F 82–88 → 85–88; RH day % 35–50 → 40–50; enclosure 3×1.5×1 ft → 3×2×1.5 ft
- **Axolotl**: enclosure 20 gal long (40+ gal ideal) → 40 gal
- **Baird's Rat Snake**: size in 33–54 → 30–55
- **Ball Python**: day °F 76–90 → 75–90; night °F 72–80 → 72–78; bask °F 88–92 → 86–92; RH day % 55–70 → 60–75; RH night % 60–75 → 65–85; size in 36–60 → 42–60; life yr 20–30 → 15–30
- **Bearded Dragon**: night °F 65–75 → 60–75; bask °F 100–110 → 108–113; RH day % 30–40 → 30–60; RH night % 35–50 → 35–60; life yr 8–12 → 10–15; enclosure 4×2×2 ft → 6×2×2 ft; adult feed 1–2 → 2–3 d
- **Black-legged Dart Frog**: size in 1.25–1.75 → 1.5–2.2; enclosure 18×18×18 in → 36×18×18 in; level Beginner → Intermediate
- **Black Rat Snake**: day °F 75–85 → 72–85; RH day % 40–60 → 50–65; size in 48–72 → 42–72; enclosure 4×2×2 ft → 6×3×3 ft; adult feed 10–14 → 7–14 d
- **Blood Python**: size in 48–72 → 36–72; life yr 20–30 → 15–25
- **Blue Poison Dart Frog**: size in 1.25–1.75 → 1.4–2
- **Boa Constrictor**: night °F 72–80 → 70–78; bask °F 88–92 → 86–92; RH day % 55–65 → 55–70; RH night % 65–75 → 65–80; size in 60–108 → 84–120; enclosure 6×3×2 ft → 8×4×4 ft; adult feed 14–30 → 28–42 d
- **Borneo Short-tailed Python**: size in 48–72 → 36–60
- **Brazilian Rainbow Boa**: day °F 75–84 → 78–84; night °F 72–78 → 72–75; bask °F 84–88 → 86–90; RH night % 80–95 → 85–100; size in 60–72 → 48–72; enclosure 4×2×2 ft → 6×3×3 ft; adult feed 14–21 → 14–28 d
- **Budgett's Frog**: day °F 75–85 → 72–82; water °F 75–82 → 72–80; size in 3–5 → 2–4
- **Bull Snake**: size in 60–84 → 48–72
- **Burmese Python**: day °F 78–90 → 80–88; night °F 75–80 → 76–82; bask °F 90–95 → 90–92; size in 120–216 → 144–216; enclosure 10×5×3 ft → 8×4×4 ft; adult feed 14–30 → 28–42 d
- **California Kingsnake**: RH night % 50–65 → 50–60; enclosure 4×2×1.5 ft → 4×2×2 ft
- **Chahoua Gecko**: night °F 68–74 → 65–72; bask °F none → 82–85; RH day % 55–70 → 60–80; size in 9–11 → 10–12; enclosure 2×1.5×3 ft → 2×2×3 ft; adult feed 2–3 → 1–2 d
- **Children's Python**: day °F 78–88 → 78–90; night °F 72–78 → 70–78; RH day % 40–60 → 35–60; RH night % 50–70 → 45–70; size in 24–42 → 30–42; enclosure 3×2×1.5 ft → 3×1.5×1.5 ft
- **Chinese Fire-bellied Newt**: size in 2.5–4 → 2–4
- **Chinese Water Dragon**: day °F 77–88 → 77–86; night °F 72–78 → 75–77; adult feed 2–3 → 1–1 d
- **Chuckwalla**: day °F 80–100 → 80–95; night °F 68–78 → 65–78; bask °F 115–125 → 110–125; RH day % 20–35 → 20–40; adult feed 1–1 → 1–2 d
- **Coastal Carpet Python**: night °F 70–78 → 72–78; bask °F 88–94 → 90–95; RH day % 45–60 → 40–60; RH night % 55–70 → 50–70; size in 72–108 → 72–114; enclosure 6×3×3 ft → 8×4×4 ft; adult feed 14–28 → 14–28 d
- **Collared Lizard**: day °F 75–95 → 77–95; night °F 65–75 → 68–75; RH day % 20–40 → 30–50; RH night % 30–50 → 40–60; size in 9–14 → 8–14; enclosure 4×2×2 ft → 3×1.5×1.5 ft; adult feed 1–2 → 1–1 d
- **Colombian Rainbow Boa**: day °F 76–86 → 75–84; night °F 72–78 → 68–75; bask °F 86–90 → 86–88; RH day % 60–75 → 60–70; RH night % 70–85 → 80–95; enclosure 4×2×2 ft → 6×3×3 ft; adult feed 14–21 → 14–28 d
- **Common Garter Snake**: day °F 72–85 → 75–85; night °F 65–72 → 65–75; RH day % 40–60 → 35–60; RH night % 50–70 → 45–65; size in 18–36 → 20–40; enclosure 3×1.5×1.5 ft → 4×2×2 ft; adult feed 7–10 → 4–7 d
- **Common Musk Turtle**: bask °F 85–90 → 82–90
- **Corn Snake**: RH day % 40–55 → 45–65; RH night % 50–65 → 60–75; adult feed 10–14 → 14–21 d
- **Crested Gecko**: night °F 65–74 → 65–72; bask °F none → 82–85; RH day % 50–70 → 60–80; enclosure 18×18×24 in → 18×18×36 in; adult feed 2–3 → 2–3 d
- **Diamond Python**: enclosure 6×3×4 ft → 6×3×3 ft
- **Dumeril's Boa**: day °F 76–86 → 75–86; night °F 72–78 → 70–75; RH day % 50–65 → 40–60; RH night % 60–75 → 50–70; size in 48–78 → 60–84; life yr 20–30 → 15–25; enclosure 6×3×2 ft → 6×3×3 ft; adult feed 14–28 → 21–28 d
- **Dyeing Dart Frog**: size in 1.5–2.25 → 1.4–2.4
- **Eastern Box Turtle**: bask °F 85–92 → 84–90; size in 4–7 → 4–8; life yr 30–50 → 40–60; enclosure 6×3×2 ft → 5.5×3×1.5 ft
- **Eastern Hognose Snake**: bask °F 88–92 → 86–88; RH day % 40–60 → 50–60; size in 20–40 → 24–42; life yr 10–18 → 10–15; enclosure 3×2×1.5 ft → 36×18×16 in; adult feed 7–10 → 7–10 d
- **Eastern Mud Turtle**: size in 3–5 → 3–4
- **Emerald Tree Boa**: day °F 76–86 → 75–82; night °F 72–78 → 72–75; bask °F 86–88 → 85–88; RH day % 60–75 → 75–90; RH night % 75–90 → 80–95; size in 60–84 → 60–72; life yr 15–20 → 15–25; enclosure 3×2×4 ft → 6×2×4 ft; adult feed 21–30 → 14–28 d
- **Fire Skink**: bask °F 88–95 → 92–96; RH day % 60–75 → 60–70; size in 10–15 → 12–15; sci Lepidothyris fernandi → Mochlus fernandi; adult feed 2–3 → 3–4 d
- **Florida Kingsnake**: RH day % 50–65 → 45–60; RH night % 60–70 → 55–70; enclosure 4×2×1.5 ft → 4×2×2 ft
- **Gargoyle Gecko**: day °F 72–80 → 72–82; bask °F none → 82–84; enclosure 18×18×24 in → 18×18×36 in; adult feed 2–3 → 2–2 d
- **Giant Day Gecko**: day °F 75–85 → 77–85; night °F 68–75 → 72–77; bask °F 90–95 → 85–90; size in 8–12 → 9–12; life yr 10–20 → 15–20; enclosure 2×2×3 ft → 2×2×4 ft; adult feed 1–2 → 2–3 d
- **Gold Dust Day Gecko**: day °F 75–85 → 80–88; night °F 68–75 → 70–77; RH day % 55–70 → 50–70; size in 4–6 → 4–5; life yr 8–12 → 10–15; enclosure 18×18×24 in → 12×12×18 in; adult feed 1–2 → 2–3 d
- **Gold Tegu**: day °F 75–90 → 75–95; night °F 70–78 → 68–74; bask °F 100–115 → 125–135; RH day % 60–80 → 70–80; enclosure 8×4×3 ft → 6×3×3 ft; adult feed 2–4 → 3–4 d
- **Golden Gecko**: size in 7–9 → 6–8; adult feed 2–3 → 2–4 d
- **Golden Poison Frog**: size in 1.5–2 → 1.6–2.4
- **Gray-banded Kingsnake**: RH day % 30–50 → 40–50; RH night % 40–55 → 45–55; size in 24–40 → 30–48; enclosure 3×1.5×1 ft → 4×2×2 ft
- **Greek Tortoise**: enclosure 8×4×2 ft → 8×4 ft indoor; outdoor pen ideal
- **Green And Black Dart Frog**: size in 1–1.75 → 0.8–1.5
- **Green Anole**: enclosure 18×18×24 in → 24×24×24 in; adult feed 2–3 → 2–2 d
- **Green Iguana**: day °F 80–95 → 78–90; night °F 72–80 → 73–82; bask °F 100–110 → 110–120; RH night % 70–90 → 70–100; enclosure 12×6×8 ft → 10×5×6 ft
- **Green Tree Python**: day °F 76–86 → 75–86; night °F 72–78 → 68–75; bask °F 86–88 → 80–86; RH day % 55–70 → 50–70; RH night % 70–90 → 60–80; life yr 15–25 → 15–20; enclosure 3×2×3 ft → 3×2×2 ft; adult feed 14–21 → 14–28 d
- **Hermann's Tortoise**: size in 5–10 → 5–11; enclosure 8×4×2 ft → 8×4 ft indoor; outdoor pen ideal
- **Honduran Milk Snake**: day °F 76–86 → 76–85; night °F 70–76 → 70–75; RH night % 55–70 → 55–60; enclosure 4×2×1.5 ft → 5×2.5×2 ft
- **Indonesian Blue-tongued Skink**: day °F 75–88 → 75–85; night °F 70–78 → 70–75; bask °F 95–105 → 100–105; size in 18–26 → 18–24; enclosure 4×2×1.5 ft → 6×2×2 ft; adult feed 5–7 → 4–7 d
- **Jackson's Chameleon**: day °F 68–80 → 68–75; night °F 55–65 → 50–59; bask °F 82–85 → 80–85; size in 9–13 → 8–14; life yr 5–8 → 5–9; enclosure 2×2×4 ft → 18×18×36 in
- **Japanese Fire-bellied Newt**: size in 3.5–5 → 3–6
- **Jungle Carpet Python**: night °F 70–78 → 72–78; bask °F 88–92 → 90–95; RH day % 50–65 → 40–60; RH night % 60–75 → 50–70; enclosure 4×2×3 ft → 6×3×3 ft; adult feed 14–21 → 14–28 d
- **Kenyan Sand Boa**: bask °F 90–95 → 92–95; RH day % 30–50 → 30–45; enclosure 3×1.5×1 ft → 24×12×12 in; adult feed 14–21 → 14–28 d
- **Leachianus Gecko**: night °F 68–75 → 68–72; bask °F none → 86–88; RH day % 55–70 → 60–80; size in 10–15 → 9–17; enclosure 2×2×3 ft → 4×2×4 ft; adult feed 2–3 → 2–2 d
- **Leopard Gecko**: bask °F 92–97 → 94–97; adult feed 2–4 → 3–5 d
- **Leopard Tortoise**: bask °F 95–105 → 95–100; life yr 50–80 → 50–100; enclosure 12×6×2 ft → 12×6 ft indoor; outdoor pen ideal
- **Long-tailed Grass Lizard**: size in 10–14 → 10–12
- **Mali Uromastyx**: day °F 80–100 → 85–100; bask °F 115–125 → 120–130; RH day % 20–35 → 20–30; RH night % 30–50 → 20–40; sci Uromastyx maliensis → Uromastyx dispar maliensis; adult feed 1–1 → 1–2 d
- **Mexican Black Kingsnake**: RH night % 50–65 → 50–60; life yr 15–25 → 20–25; enclosure 4×2×1.5 ft → 4×2×2 ft; sci Lampropeltis getula nigrita → Lampropeltis nigrita
- **Mississippi Map Turtle**: water °F 72–80 → 73–80; enclosure 55 gal (75+ gal for adult females) → 75 gal (100+ gal for adult females)
- **Mourning Gecko**: night °F 68–75 → 68–72; bask °F none → 80–85; RH day % 60–75 → 60–70; RH night % 70–90 → 80–90; life yr 8–12 → 10–15
- **Nelson's Milk Snake**: night °F 68–75 → 70–75; RH night % 50–65 → 50–60; enclosure 3×1.5×1 ft → 4×2×2 ft
- **Northern Blue-tongued Skink**: day °F 75–90 → 70–85; night °F 68–75 → 65–75; bask °F 95–105 → 105–115; enclosure 4×2×1.5 ft → 6×2×2 ft; adult feed 5–7 → 4–7 d
- **Ornate Box Turtle**: bask °F 88–95 → 90–95; RH day % 50–70 → 40–60; RH night % 60–80 → 50–70; life yr 20–35 → 30–40; enclosure 6×3×2 ft → 4×2×1.5 ft
- **Ornate Uromastyx**: day °F 80–100 → 85–100; bask °F 115–125 → 120–130; RH day % 20–35 → 20–30; RH night % 30–50 → 20–40; adult feed 1–1 → 1–2 d
- **Pacific Gopher Snake**: size in 48–72 → 48–60
- **Pacman Frog**: size in 3–5.5 → 3–5; life yr 7–12 → 7–15; adult feed 5–10 → 4–7 d
- **Painted Turtle**: bask °F 88–95 → 95–100; water °F 70–78 → 70–76; size in 4–10 → 5–10; life yr 20–35 → 25–40; enclosure 55 gal (75+ gal for adults) → 100 gal; adult feed 2–3 → 2–3 d
- **Panther Chameleon**: day °F 72–82 → 72–77; night °F 65–72 → 60–70; RH day % 40–60 → 50–60; life yr 4–7 → 3–7; adult feed 1–2 → 2–2 d
- **Phantasmal Poison Frog**: size in 0.75–1.1 → 0.75–1; sci Epipedobates anthonyi → Epipedobates tricolor
- **Pictus Gecko**: size in 5–6 → 4–6
- **Pueblan Milk Snake**: day °F 75–85 → 78–85; night °F 68–75 → 70–75; RH night % 50–65 → 50–60; enclosure 3×1.5×1 ft → 3×2×1.5 ft
- **Rankin's Dragon**: life yr 6–10 → 10–15
- **Razorback Musk Turtle**: bask °F 88–92 → 85–90; water °F 74–80 → 73–80; life yr 30–50 → 20–50
- **Red-eared Slider**: bask °F 90–95 → 95–104; size in 8–12 → 6–11; enclosure 75 gal (125+ gal for large females) → 100 gal (120+ gal for large females)
- **Red-eyed Crocodile Skink**: day °F 74–82 → 75–82; night °F 70–76 → 72–75; RH day % 75–90 → 70–80; size in 7–10 → 6–8; life yr 10–15 → 10–10; enclosure 3×1.5×1.5 ft → 24×18×18 in; adult feed 2–3 → 2–2 d
- **Red-footed Tortoise**: day °F 78–86 → 80–86; bask °F 88–95 → 90–95; RH day % 65–80 → 70–85; RH night % 70–90 → 75–90; size in 10–16 → 12–16; life yr 30–50 → 40–60; enclosure 8×4×2 ft → 8×4 ft indoor; outdoor pen ideal; adult feed 1–1 → 1–2 d
- **Red Tegu**: day °F 75–90 → 75–95; night °F 70–78 → 68–74; bask °F 100–115 → 125–135; RH day % 60–80 → 70–80; enclosure 8×4×3 ft → 8×4×4 ft; adult feed 2–4 → 3–4 d
- **Reeves' Turtle**: enclosure 55 gal (75+ gal for adults) → 75 gal (90+ gal for large adults)
- **Reticulated Python**: day °F 78–90 → 76–88; night °F 75–80 → 74–78; RH day % 60–70 → 65–80; RH night % 65–80 → 70–90; life yr 18–25 → 15–25; enclosure 10×5×4 ft → 8×4×4 ft; adult feed 14–30 → 28–42 d
- **Rosy Boa**: night °F 68–75 → 65–75; bask °F 88–92 → 85–90; RH day % 30–40 → 30–50; RH night % 35–50 → 35–60; size in 24–36 → 24–44; enclosure 3×1.5×1 ft → 3×1.5×1.5 ft; adult feed 14–21 → 10–21 d
- **Rough Green Snake**: adult feed 2–3 → 1–2 d
- **Rough-scaled Sand Boa**: size in 18–32 → 20–36
- **Russian Tortoise**: day °F 70–85 → 75–85; night °F 60–70 → 60–72; life yr 40–60 → 40–50; enclosure 8×4×2 ft → 7×3.5 ft indoor; outdoor pen ideal
- **Satanic Leaf-tailed Gecko**: day °F 68–76 → 70–78; night °F 60–70 → 64–70; RH day % 65–80 → 70–80; RH night % 80–100 → 85–100; size in 3–5 → 3–4; enclosure 18×18×24 in → 18×18×18 in; adult feed 2–3 → 2–2 d
- **Savannah Monitor**: size in 30–48 → 30–40
- **Schneider's Skink**: sci Eumeces schneideri → Eumeces schneiderii
- **Sinaloan Milk Snake**: day °F 75–85 → 78–85; night °F 68–75 → 70–75; RH night % 50–65 → 50–60; enclosure 3×2×1.5 ft → 4×2×2 ft
- **Spanish Ribbed Newt**: size in 6–12 → 6–8
- **Spotted Python**: day °F 78–88 → 78–90; night °F 72–78 → 68–78; RH day % 45–60 → 30–60; RH night % 55–70 → 40–70; enclosure 3×2×1.5 ft → 3×1.5×1.5 ft
- **Spotted Turtle**: bask °F 82–90 → 86–90; water °F 68–77 → 70–78; enclosure 40 gal (75+ gal ideal) → 36×18×12 in (half land, half water)
- **Stimson's Python**: night °F 70–78 → 68–78; bask °F 88–95 → 88–92; RH day % 30–50 → 30–55; RH night % 40–60 → 40–65; enclosure 3×2×1.5 ft → 3×1.5×1.5 ft; sci Antaresia stimsoni → Antaresia childreni; adult feed 10–21 → 14–21 d
- **Strawberry Poison Frog**: size in 0.75–1 → 0.7–0.9
- **Sudan Plated Lizard**: night °F 68–75 → 65–72; bask °F 95–105 → 105–110; size in 16–24 → 16–22; life yr 15–20 → 10–20; sci Gerrhosaurus major → Broadleysaurus major; UVB Recommended → Required; adult feed 2–3 → 1–2 d
- **Sulcata Tortoise**: day °F 80–95 → 80–90; night °F 70–80 → 70–75; bask °F 95–105 → 95–104; enclosure 16×8×3 ft → 20×10 ft indoor; outdoor pen ideal
- **Texas Rat Snake**: day °F 75–85 → 72–85; RH day % 40–60 → 50–65; size in 48–72 → 42–72; enclosure 4×2×2 ft → 6×3×3 ft; adult feed 10–14 → 7–14 d
- **Three-toed Box Turtle**: bask °F 85–92 → 82–88; size in 4–7 → 5–7; life yr 30–50 → 40–60
- **Tiger Salamander**: size in 7–12 → 6–10; life yr 12–20 → 12–15
- **Tokay Gecko**: day °F 75–88 → 80–88; night °F 70–78 → 75–80; RH day % 60–70 → 60–80; enclosure 2×2×3 ft → 2×2×4 ft; adult feed 2–3 → 2–2 d
- **Veiled Chameleon**: day °F 72–82 → 72–78; night °F 60–70 → 55–65; bask °F 85–90 → 83–87; RH day % 30–50 → 40–50; RH night % 75–100 → 80–100; adult feed 1–2 → 2–2 d
- **Vietnamese Mossy Frog**: life yr 10–15 → 10–20
- **Western Hognose Snake**: day °F 75–88 → 75–85; night °F 68–75 → 65–75; size in 16–36 → 16–35; life yr 15–20 → 12–20; enclosure 3×2×1.5 ft → 36×18×16 in; adult feed 7–14 → 7–10 d
- **White's Tree Frog**: sci Ranoidea caerulea → Pelodryas caerulea
- **Woma Python**: size in 48–66 → 48–72
- **Yellow-banded Dart Frog**: size in 1.25–1.75 → 1.2–2
- **Yellow-bellied Slider**: size in 8–13 → 5–13; life yr 20–40 → 30–40; enclosure 75 gal (125+ gal for large females) → 100 gal (130+ gal for large females)
- **Yellow Rat Snake**: day °F 75–85 → 72–85; RH day % 40–60 → 50–65; size in 48–72 → 42–72; enclosure 4×2×2 ft → 6×3×3 ft; sci Pantherophis alleghaniensis quadrivittatus → Pantherophis quadrivittatus; adult feed 10–14 → 7–14 d

## New species
Aldabra Tortoise, Alpine Newt, Amazonian Poison Frog, American Bullfrog, American Toad, Amur Rat Snake, Andean Milk Snake, Anthony's Poison Frog, Arabian Sand Boa, Argentine Rainbow Boa, Armadillo Girdled Lizard, Asian Box Turtle, Asian Water Monitor, Banded Water Snake, Barking Tree Frog, Barred Tiger Salamander, Bearded Pygmy Chameleon, Bell's Hinge-back Tortoise, Bibron's Gecko, Bismarck Ringed Python, Black Pine Snake, Black Spiny-tailed Iguana, Blotched Blue-tongued Skink, Blue Spiny Lizard, Blue Tree Monitor, Bredl's Python, Brilliant-thighed Poison Frog, Brown Basilisk, Bug-eyed Frog, Burmese Mountain Tortoise, Butterfly Agama, Caiman Lizard, Calabar Burrowing Python, California Newt, Carpet Chameleon, Central American Banded Gecko, Central American Boa, Checkered Garter Snake, Chinese Cave Gecko, Common Snapping Turtle, Cuban False Chameleon, Cuban Tree Frog, Cumberland Slider, Darwin Carpet Python, Dekay's Brown Snake, Desert Iguana, Desert Kingsnake, Desert Spiny Lizard, Desert Tortoise, Diamondback Terrapin, Dumeril's Monitor, Durango Mountain Kingsnake, Dwarf Reticulated Python, Eastern Blue-tongued Skink, Eastern Fence Lizard, Eastern Kingsnake, Eastern Long-necked Turtle, Eastern Milk Snake, Eastern Ribbon Snake, Egyptian Uromastyx, Electric Blue Day Gecko, Elongated Tortoise, Emerald Tree Skink, Emperor Newt, European Glass Lizard, False Map Turtle, Fischer's Chameleon, Five-lined Skink, Flap-necked Chameleon, Florida Pine Snake, Florida Red-bellied Cooter, Florida Softshell Turtle, Four-horned Chameleon, Frog-eyed Gecko, Giant Leaf-tailed Gecko, Golden Mantella, Golfodulcean Poison Frog, Graceful Chameleon, Gray Rat Snake, Great Plains Rat Snake, Green Tree Monitor, Gulf Coast Box Turtle, Halmahera Blue-tongued Skink, Helmeted Gecko, Himalayan Crocodile Newt, Hog Island Boa, Indian Star Tortoise, Irian Jaya Blue-tongued Skink, Irian Jaya Carpet Python, Jamaican Giant Anole, Japanese Rat Snake, Japanese Sword-tailed Newt, Kei Island Blue-tongued Skink, Kimberley Rock Monitor, Kokoe Poison Frog, Lesser Siren, Lined Day Gecko, Lined Leaf-tailed Gecko, Loggerhead Musk Turtle, Long-nosed Horned Frog, Long-nosed Snake, Madagascar Giant Hognose Snake, Madagascar Ground Boa, Madagascar Tree Boa, Mandarin Rat Snake, Marbled Newt, Marbled Salamander, Marginated Tortoise, Mata Mata, Mediterranean House Gecko, Meller's Chameleon, Merauke Blue-tongued Skink, Mexican Burrowing Caecilian, Mexican Hognose Snake, Mexican Milk Snake, Moorish Gecko, Moroccan Uromastyx, Mossy Leaf-tailed Gecko, Mountain Horned Dragon, Mudpuppy, Nile Monitor, Northern Leopard Frog, Northern Map Turtle, Ocellated Lizard, Ocellated Skink, Olive Python, Ornate Horned Frog, Oustalet's Chameleon, Paddle-tail Newt, Painted Mantella, Pancake Tortoise, Parson's Chameleon, Peacock Day Gecko, Peninsula Cooter, Peters' Banded Skink, Pink-bellied Sideneck Turtle, Plains Garter Snake, Prairie Kingsnake, Red-headed Agama, Red-headed Poison Frog, Red-sided Garter Snake, Rhinoceros Iguana, Ringneck Snake, River Cooter, Rough-skinned Newt, Rubber Boa, Rubber Eel, Saharan Uromastyx, San Luis Potosi Kingsnake, Sandfish Skink, Sarasin's Gecko, Scarlet Kingsnake, Senegal Chameleon, Shingleback Skink, Smooth Green Snake, Smooth Knob-tailed Gecko, Smooth Newt, Solomon Island Ground Boa, Solomon Island Leaf Frog, Sonoran Gopher Snake, Southern Alligator Lizard, Speckled Kingsnake, Spiny Softshell Turtle, Splash-backed Poison Frog, Spotted Salamander, Standing's Day Gecko, Storr's Monitor, Striped Mud Turtle, Sumatran Short-tailed Python, Surinam Horned Frog, Taiwan Beauty Snake, Tanimbar Blue-tongued Skink, Texas Indigo Snake, Thick-tailed Gecko, Three-striped Poison Frog, Tiger-legged Monkey Frog, Timor Monitor, Timor Python, Variable Poison Frog, Viper Boa, Water Python, Western Banded Gecko, Western Ribbon Snake, White-lipped Tree Frog, Wood Turtle, Yellow-bellied Toad, Yellow-footed Tortoise, Yellow-headed Day Gecko, Yellow-striped Poison Frog.

## Still approximate
- Every entry lists its unconfirmed fields in `unc`.
- Weakest, mostly estimates:
  - Snakes: Argentine rainbow boa and Solomon Island ground boa sizes, Greer's and San Luis Potosi kingsnakes, all
    Pituophis husbandry.
  - Lizards: Peters' banded skink, blue spiny lizard and mountain horned dragon sizes, the new monitors and chameleons
    (husbandry).
  - Amphibians: all new frogs, salamanders and caecilians (Wikipedia only).
  - Chelonians: wood turtle, Gulf Coast and Asian box turtles, softshells, mata mata.

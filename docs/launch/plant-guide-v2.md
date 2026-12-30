# Plant guide v2 (Dec 2026)

Job: verify Siphon's plant guide (`app/www/plant-data.js`, rules in `app/www/plants.js`) and expand it to 300+ plants
commonly sold in the US. Branch `claude/guide-plants`, tests 1160-1162 (and test450's count range updated).

## Counts

| | Before (v1, Dec 23) | After (v2) |
|---|---|---|
| Plants | 167 | 303 (136 new; every v1 id kept) |
| Stem / crypt / sword / epiphyte | 78 / 14 / 11 / 16 | 121 / 31 / 18 / 42 |
| Grass / bulb / rosette / carpet / moss / floater | 9 / 10 / 2 / 8 / 12 / 7 | 18 / 17 / 6 / 14 / 20 / 16 |
| With a source page per entry | 0 (search summaries only) | 301 |
| Two or more care sources | n/a | 164 |
| Marked approximate (`approx`) | n/a | 180 |
| Legal / restriction line (`legal`) | in notes only | 14 |
| Usually safe with goldfish and cichlids (`tough`) | n/a | 66 |

Sources used per entry: Flowgrow 258, Tropica 165, Wikipedia 85 (names, range, legal status), Aquarium Co-Op 82.

## How it was checked

- Reachable sites only: tropica.com, www.flowgrow.de, www.aquariumcoop.com, en.wikipedia.org. Aquasabi and Dennerle
  redirect to hosts this session can't reach, so neither was used (Dennerle's line is therefore not covered
  directly; its common plants are covered through Tropica and Flowgrow).
- Tropica's and Co-Op's full plant catalogs were read from their store data (Tropica: 170 plant products, 157 with a
  care block of difficulty, growth, height, light, CO2 and hardness; Co-Op: 76 plants with skill level, placement,
  light, CO2, propagation). Flowgrow pages were found by scientific-name slug (light, optimum temperature, pH, CO2,
  growth, height, usage, propagation). Every v1 and new entry was matched to those pages automatically, then seven
  research helpers (Sonnet) checked each plant against its pages, fixed mismatched evidence, wrote care text and
  set the new fields. The supervisor merged, de-duplicated names and reviewed Stephen's plants.
- An entry is approximate when fewer than two of those sites gave care values that agree; Wikipedia doesn't count
  toward agreement for care values. The care card says "Approximate: few sources agree".
- Values are keeping consensus in our own words; no site's text or tables were copied.

## New fields (plant-data.js)

`src` (keys into the one `window.PLANT_SRC` table), `checked: "2026-12"`, `approx`, `tough`, optional `legal`.
Per-plant page URLs: `docs/launch/plant-guide-sources.md`. The care card shows "Sources: Tropica, Flowgrow ·
Checked Dec 2026", a Goldfish, Cichlids row (Usually Left Alone / Often Eaten Or Uprooted) and a Rules row.

## Notable corrections

- Taxonomy (old names kept as aliases, so search finds both): Java ferns Microsorum pteropus → Leptochilus pteropus;
  Hemianthus callitrichoides 'Cuba' → Micranthemum callitrichoides; Hemianthus glomeratus → Micranthemum
  glomeratum; Egeria densa → Elodea densa; Limnobium laevigatum → Hydrocharis laevigata; Nymphaea stellata →
  Nymphaea nouchali; Echinodorus swords (Amazon, Radican, Melon, Marble Queen, Dwarf Amazon) → Aquarius (Wikipedia
  and Flowgrow; trade names unchanged); Octopus Plant → Pogostemon quadrifolius (Tropica's name for it);
  Eleocharis 'Mini' → Eleocharis pusilla 'Mini'; Vallisneria 'Nana' in the trade → V. gracilis (Flowgrow, unc).
- Care values: 48 v1 entries changed 67 fields (growth 19, difficulty 17, CO2 12, light 7, height 7, temperature 4,
  pH 1) where the reachable sources agreed on something else. Examples: Dwarf Sagittaria light medium → low and
  growth medium → fast (Tropica, Flowgrow, Co-Op agree it grows anywhere), Monte Carlo difficulty easy → medium,
  Stargrass CO2 no → helps, Ammannia gracilis light high → medium.
- Names: variety names taken off base plants so they reach their own entry (Cryptocoryne wendtii Green / Red / Brown
  / Tropica / Mi Oya; Alternanthera 'Rosanervig'); "Salvinia Natans" taken off Salvinia minima (its own species
  now); "Anubias Nangi" no longer lands on Anubias Nana; "DS" now finds Dwarf Sagittaria.
- Legal: the federal noxious weed notes for Hygrophila polysperma (and 'Sunset', 'Ceylon'), Limnophila sessiliflora,
  Alternanthera sessilis and Salvinia auriculata are in `legal`; state restrictions for parrot's feather, water
  hyacinth, water lettuce, European and Amazon frogbit, Salvinia (Texas), anacharis and Cabomba.

## Stephen's plants

Dwarf Sagittaria (and "DS"), Dwarf Hairgrass, Vallisneria / Jungle Val / Corkscrew Val, Monte Carlo, Anubias Nana,
Java Fern, Cryptocoryne Wendtii and 'Flamingo', and all of his named Dutch and Murder Bowl plants still match the
same ids (test451, test1161). Dwarf Sag, hairgrass, Monte Carlo, Anubias Nana, Java Fern, vals: 3 care sources each.
Cryptocoryne Wendtii (base) has only Co-Op's page (Tropica sells it by variety), so it is approximate.

## Still approximate or weak

- No reachable page at all (values kept from v1 drafting, marked approximate, sources doc says so): Rotala
  'Tulunadensis', Myriophyllum 'Golden'.
- Genus-level values only (the trade variety has no page; src lists the genus pages): Bucephalandra 'Brownie
  Ghost', 'Theia', 'Skeleton King', 'Godzilla', 'Lamandau Mini Red'; Cryptocoryne 'Green Gecko'.
- To re-check by hand: Alternanthera sessilis federal-list wording and the "some states" lines for water lettuce,
  Amazon frogbit and water hyacinth (Wikipedia doesn't list the states); Bucephalandra 'Bukit Kelam' vs 'Wavy
  Green' (Tropica's page text may describe the same plant); Ludwigia 'Red' is close to Ludwigia Repens.
- "tough" is mostly judged from leaf texture; sources rarely say.
- All approximate ids: rotala-rotundifolia, rotala-colorata, rotala-blood-red, rotala-pearl, rotala-tulunadensis, rotala-macrandra-variegated, rotala-mini-butterfly, rotala-vietnam, rotala-florida, rotala-orange-juice, rotala-sunset, rotala-nanjenshan, ludwigia-repens, ludwigia-super-red, ludwigia-mini-super-red, ludwigia-palustris, ludwigia-arcuata, ludwigia-sphaerocarpa, ludwigia-cuba, ludwigia-pantanal, ludwigia-senegalensis, ludwigia-peruensis, alternanthera-reineckii, alternanthera-lilacina, alternanthera-sessilis, limnophila-sessiliflora, limnophila-aromatica, limnophila-hippuridoides, limnophila-rugosa, hygrophila-araguaia, hygrophila-53b, pogostemon-erectus, pogostemon-kimberley, pogostemon-yatabeanus, myriophyllum-golden, myriophyllum-tuberculatum, parrots-feather, cabomba-caroliniana, cabomba-furcata, bacopa-colorata, hedyotis-salzmannii, proserpinaca-palustris, didiplis-diandra, lindernia-rotundifolia, lobelia-cardinalis, brazilian-pennywort, creeping-jenny, cryptocoryne-wendtii, cryptocoryne-flamingo, cryptocoryne-willisii, cryptocoryne-pontederiifolia, cryptocoryne-cordata, lagenandra-meeboldii, cryptocoryne-wendtii-red, cryptocoryne-wendtii-brown, cryptocoryne-affinis, cryptocoryne-walkeri, cryptocoryne-pygmaea, cryptocoryne-purpurea, cryptocoryne-moehlmannii, cryptocoryne-green-gecko, cryptocoryne-tonkinensis, cryptocoryne-aponogetifolia, cryptocoryne-hudoroi, cryptocoryne-cordata-rosanervig, kleiner-baer, vesuvius-sword, radican-sword, melon-sword, marble-queen-sword, dwarf-amazon-sword, vallisneria-nana, dwarf-lily, banana-plant, barclaya-longifolia, nymphoides-taiwan, green-tiger-lotus, aponogeton-capuronii, aponogeton-rigidifolius, aponogeton-natans, crinum-natans, eriocaulon-vietnam, tonina-fluviatilis, echinodorus-reni, echinodorus-barthii, echinodorus-rose, echinodorus-uruguayensis, giant-hairgrass, umbrella-hairgrass, vallisneria-red, lilaeopsis-mauritiana, sagittaria-platyphylla, syngonanthus-macrocaulon, ammannia-crassicaulis, ammannia-pedicellata, ammannia-senegalensis, bacopa-salzmannii, cabomba-aquatica, cuphea-anagalloidea, elodea-canadensis, heteranthera-dubia, hottonia-palustris, hygrophila-compact, hygrophila-stricta, hygrophila-tiger, limnophila-heterophylla, limnophila-vietnam, ludwigia-brevipes, ludwigia-inclinata, ludwigia-ovalis, ludwigia-white, ludwigia-atlantis, ludwigia-repens-red, murdannia-keisak, myriophyllum-simulans, najas-indica, pogostemon-broad-leaf, potamogeton-gayi, rotala-mexicana, rotala-ramosior, rotala-bangladesh, rotala-spoon-leaf, rotala-ceylon, staurogyne-bihar, lindernia-india, hygrophila-ceylon, elatine-hydropiper, marsilea-minuta, littorella-uniflora, hydrocotyle-mini, hydrocotyle-tripartita-mini, staurogyne-porto-velho, java-fern-needle, java-fern-philippine, anubias-gigantea, anubias-pinto, anubias-golden, anubias-heterophylla, anubias-mini-coin, anubias-coin-leaf, anubias-kirin, anubias-nangi, anubias-afzelii, anubias-white, bucephalandra-black-pearl, bucephalandra-needle-leaf, bucephalandra-brownie-ghost, bucephalandra-wavy-green, bucephalandra-red, bucephalandra-theia, bucephalandra-skeleton-king, bucephalandra-godzilla, bucephalandra-lamandau, java-fern-petite, java-fern-latifolia, java-fern-fork-leaf, bolbitis-baby-leaf, blyxa-aubertii, water-sprite-broad, peacock-moss, subwassertang, mini-pellia, pearl-moss, willow-moss, singapore-moss, mini-christmas-moss, fissidens-nobilis, riccardia-graeffei, duckweed, water-lettuce, mosaic-plant, ricciocarpus, floating-water-sprite, water-hyacinth, azolla, wolffia, american-frogbit, european-frogbit, salvinia-natans, salvinia-auriculata.

## Dropped while checking (stubs that never shipped)

Rotala 'Yao Yai' (= 'Colorata'), Pogostemon quadrifolius (= Octopus Plant), Alternanthera 'Rosaefolia' (= 'Pink'),
Anubias 'Lanceolata' (= 'Glabra'), 'Congensis' (= Heterophylla), 'Bonsai' (= 'Petite'), Marsilea crenata (= minuta),
Eleocharis 'Belem' (= 'Mini'), Tonina 'Belem' (= Syngonanthus macrocaulon), Echinodorus horemanii (into Uruguay
Sword); no source found: Anubias 'Frazeri', Hygrophila 'Chai' and 'Pantanal', Echinodorus 'Kleiner Prinz', Cryptocoryne
nevillii and retrospiralis, Limnophila repens, Rotala 'Mini Type 2', Eriocaulon quinquangulare, Aponogeton
henkelianus, Nymphaea micrantha, erect moss, triangle moss; Lindernia anagallis (the trade plant is a Clinopodium).

## Helper notes (per group, unedited)


### s1 notes (42 in, 39 kept)

#### Corrections to existing entries
- alternanthera-reineckii-mini: growth slow → medium (Flowgrow, Tropica)
- ammannia-gracilis: light high → medium, co2 needed → helps, growth medium → fast (Flowgrow, Co-op); note reworded
- bacopa-australis: growth medium → fast, difficulty easy → medium (Flowgrow, Tropica)
- stargrass: co2 no → helps (Tropica, Co-op)
- anacharis: sci Egeria densa → Elodea densa (Wikipedia: Egeria densa redirects to Elodea densa)
- pearlweed: sci Hemianthus glomeratus → Micranthemum glomeratum (Wikipedia, Tropica)
- anacharis, cabomba-caroliniana: legal point moved from note to legal; new note
- alternanthera-sessilis: legal added; note reworded
- unc lists tightened or extended where sources were checked

#### Legal support
- alternanthera-sessilis: Wikipedia article says weed in parts of southern states and links a "Federal Noxious Weeds" fact sheet for it. The federal-list wording (7 CFR 360) is from background knowledge plus that link; worth one check.
- cabomba-caroliniana: Wikipedia says regarded as a weed in some US states (also EU trade ban, not mentioned in the app text). It does not say any US state bans it.
- anacharis: Wikipedia says "no longer sold in some areas due to its invasive potential".
- No other legal strings (elodea-canadensis is native to North America).

#### Synonyms moved or removed
- alternanthera-reineckii: removed Rosanervig names (own entry) and Rosaefolia names (moved to alternanthera-reineckii-pink). Scarlet Temple kept on the base species, though Co-op's page calls its plant var. 'Roseafolia'.
- alternanthera-reineckii-pink: gained the Rosaefolia names (Tropica: 'Pink' is also known as 'Rosaefolia')
- ammannia-senegalensis: removed "Red Ammannia" (belongs to ammannia-gracilis); added Copper Leaf Ammannia
- anacharis: removed "Elodea" (new elodea-canadensis entry) and "Elodea Densa" (now the sci name)
- pearlweed: removed "Baby Tears" (Co-op uses it for Micranthemum umbrosum; that entry is in another chunk and may want the syn)
- hygrophila-corymbosa keeps "Nomaphila Stricta" (old species name); 'Stricta' cultivar is its own entry

#### Dropped stubs (3 of 20)
- alternanthera-rosaefolia: duplicate of alternanthera-reineckii-pink (Tropica)
- hygrophila-chai: no page of its own on any reachable source; only the base species page was attached
- hygrophila-pantanal: no source at all (no Flowgrow, Tropica or Co-op page found)

#### Wrong or ignored evidence
- bacopa-colorata: only the base B. caroliniana Flowgrow page (used as species level, approx)
- bacopa-monnieri: Tropica page is the 'Compact' cultivar, ignored
- water-wisteria: Tropica Hygrophila odora 'Difformis' is a different plant, ignored
- hygrophila compact / 53B / Stricta: base species Flowgrow page ignored
- pearlweed: Co-op "Baby Tears" page is M. umbrosum, ignored
- willow-hygro: Flowgrow data is from its Hygrophila salicifolia page (older name)

#### Judgement calls
- tough judged from leaf texture and growth for all; true only for bacopa caroliniana, colorata, monnieri, hornwort, anacharis, elodea (hornwort, anacharis, elodea are eaten but grow back fast)
- water-sprite-broad: type stem → rosette, matching the existing water-sprite entry
- alternanthera-rosanervig uses Flowgrow's temperature (63 to 77 °F), cooler than the older Alternanthera entries (72 to 82 °F); those were left as is (one source only)
- cuphea-anagalloidea, heteranthera-dubia: kept but niche in US aquarium shops

#### Still approximate (one source, or sources disagree)
- One source: alternanthera-reineckii, lilacina, sessilis (Flowgrow gives no care values, only "not suited to aquariums"), ammannia-pedicellata, ammannia-senegalensis, bacopa-colorata, cabomba-caroliniana, cabomba-furcata, water-sprite-broad, cuphea-anagalloidea, didiplis-diandra, elodea-canadensis, heteranthera-dubia, brazilian-pennywort, hygrophila compact, 53B, Stricta
- Disagreement on difficulty or light: ammannia-crassicaulis, bacopa-salzmannii, cabomba-aquatica, hottonia-palustris

#### Corrections to existing entries
- hygrophila-araguaia: growth slow → medium (flowgrow, tropica)
- hygrophila-sunset: light medium → low (tropica; flowgrow species page is low to high)
- hygrophila-polysperma, hygrophila-sunset, limnophila-sessiliflora: federal weed text moved to `legal`, note rewritten
- mayaca-fluviatilis: co2 needed → helps (tropica Medium, coop "not required but preferred"); care reworded
- parrots-feather: added `legal` (wiki: banned in AL, CT, MA, ME, VT, WA), note rewritten
- lindernia-rotundifolia: note now about the 'Watermelon' variegated form (tropica, coop)
- lobelia-cardinalis, creeping-jenny: note rewritten

#### Syn moved or removed
- lobelia-cardinalis: removed "Lobelia Cardinalis 'Dwarf'", "Dwarf Lobelia", "Lobelia Cardinalis 'Mini'" (separate entry lobelia-mini)
- ludwigia-repens: removed "Red Ludwigia" (now only on ludwigia-repens-red)
- limnophila-heterophylla: removed "Asian Marshweed" (belongs to Ambulia, limnophila-sessiliflora)
- lindernia-rotundifolia: added "Lindernia Rotundifolia 'Variegated'" and "'Watermelon'"

#### Taxonomy
- No scientific name changes; no reachable source supported any.

#### Dropped stubs (2 of 14; 12 kept)
- lindernia-anagallis: flowgrow says the plant traded under this name is really a Clinopodium, and the true species is probably not kept in aquariums
- limnophila-repens: no flowgrow, tropica or coop page; no sign it is commonly sold in the US

#### Weak or caveated
- myriophyllum-golden: no reachable source at all (src and urls empty); values are the old draft, all in `unc`
- ludwigia-white, ludwigia-mini-super-red: only the base Ludwigia Palustris flowgrow page (not the cultivar)
- ludwigia-repens-red: close to a duplicate of ludwigia-repens (coop sells it as Ludwigia Repens 'Red'); kept, parent may prefer to merge
- hygrophila-tiger: flowgrow only; its text says it was hobbyist-traded and not sold by plant companies (may be dated), so US availability is uncertain
- ludwigia-palustris: the tropica page in evidence is a green cultivar, only a partial match
- limnophila-sessiliflora legal line: no reachable source states the federal listing (wiki only says invasive); it rests on the brief's own example and the old entry
- Tropica lists limnophila-sessiliflora and myriophyllum-mattogrossense placement as "floating"; ignored
- myriophyllum-simulans: wiki confirms species and range, not care values

#### Approximate (31 of 40)
- Only one care source: hygrophila-tiger, limnophila-aromatica, -heterophylla, -rugosa, -vietnam, ludwigia-arcuata, -brevipes, -inclinata, -cuba, -pantanal, -ovalis, -mini-super-red, -white, -atlantis, -repens, -senegalensis, -sphaerocarpa, creeping-jenny, parrots-feather, myriophyllum-simulans, -golden (none)
- Sources disagree on light, CO2 or difficulty: hygrophila-araguaia, limnophila-hippuridoides, -sessiliflora, lindernia-rotundifolia, lobelia-cardinalis, ludwigia-peruensis, -palustris, -super-red, -repens-red, murdannia-keisak

#### tough
- No source states fish-resistance; all values judged from leaf texture and regrowth. True only for hygrophila-polysperma, -sunset, -tiger, parrots-feather.

#### Possible additions (not added)
- Hygrophila Polysperma 'White' (tropica; same federal weed species), Lysimachia Parvifolia Red (in the tropica sitemap; page not read)

### s3 notes

#### Corrections to existing entries
- myriophyllum-tuberculatum: t [68, 82] → [64, 75] (flowgrow)
- myriophyllum-tuberculatum: care "Give strong light, CO2, soft water, and regular fertilizer." → "Give strong light, CO2, soft water and regular fertilizer." (flowgrow)
- hedyotis-salzmannii: syn ["Oldenlandia Salzmannii"] → ["Oldenlandia Salzmannii", "Bacopa Sp Pantanal"] (flowgrow)
- hedyotis-salzmannii: t [70, 80] → [64, 77] (flowgrow)
- hedyotis-salzmannii: note "Small pointed leaves creep or rise depending on light." → "Small pointed leaves creep or rise depending on the light." (flowgrow)
- pogostemon-deccanensis: note "Some shops mix up this needle-leaf plant with Pogostemon erectus." → "Often sold under the old name Pogostemon Erectus, which is a different species." (tropica, flowgrow)
- pogostemon-erectus: note "Its fine needle leaves form neat bright green columns in good light with CO2." → "The true species is probably not sold for aquariums; plants with this name are usually Pogostemon Deccanensis." (flowgrow)
- downoi: co2 "needed" → "helps" (flowgrow, tropica, wiki)
- downoi: growth "slow" → "medium" (flowgrow, tropica, wiki)
- downoi: care "Give it good flow, CO2, and steady fertilizing." → "Give it good flow, CO2 if you can, and steady fertilizer." (flowgrow, tropica, wiki)
- octopus-plant: sci "Pogostemon stellatus 'Octopus'" → "Pogostemon quadrifolius" (flowgrow, tropica, coop)
- octopus-plant: syn ["Pogostemon Stellatus 'Octopus'", "Pogostemon Octopus", "Pogostemon Stellatus Octopus"] → ["Pogostemon Stellatus 'Octopus'", "Pogostemon Octopus", "Pogostemon Stellatus Octopus", "Pogostemon Quadrifolius", "Pogostemon Quadrifolius Narrow"] (flowgrow, tropica, coop)
- octopus-plant: co2 "helps" → "no" (flowgrow, tropica, coop)
- octopus-plant: difficulty "medium" → "easy" (flowgrow, tropica, coop)
- octopus-plant: care "Give stems space, good flow, and steady nutrients." → "Give stems space, good flow and steady nutrients, and replant the tops to keep it tidy." (flowgrow, tropica, coop)
- rotala-pearl: t [68, 82] → [72, 82] (flowgrow)
- rotala-macrandra-variegated: growth "slow" → "medium" (flowgrow)
- rotala-florida: syn ["Rotala Ramosior Florida", "Rotala Florida", "Rotala Ramosior"] → ["Rotala Ramosior Florida", "Rotala Florida"] (flowgrow)
- rotala-sunset: syn ["Rotala Ramosior Sunset", "Rotala Sp Sunset", "Rotala Florida Sunset", "Ammannia Sp Sunset"] → ["Rotala Ramosior Sunset", "Rotala Sp Sunset", "Rotala Florida Sunset", "Ammannia Sp Sunset", "Ammannia Sp Sulawesi"] (flowgrow)
- rotala-sunset: growth "medium" → "slow" (flowgrow)
- rotala-rotundifolia: syn ["Dwarf Rotala", "Rotala Indica", "Rotala Rotundifolia Green", "Rotala Green", "Roundleaf Toothcup"] → ["Dwarf Rotala", "Rotala Rotundifolia Green", "Rotala Green", "Roundleaf Toothcup"] (flowgrow, tropica, wiki)
- rotala-rotundifolia: note "Often sold emersed-grown with round leaves; underwater leaves are narrower." → "Often sold as Rotala Indica and grown out of water with round leaves; underwater leaves are narrower." (flowgrow, tropica, wiki)
- rotala-blood-red: light "high" → "medium" (tropica, flowgrow)
- rotala-blood-red: care "Keep light strong and nitrate on the low side, without running out, for deep red." → "Use strong light and CO2 for deep red, and trim often so light reaches the lower stems." (tropica, flowgrow)
- rotala-colorata: difficulty "easy" → "medium" (flowgrow)
- rotala-hra: height [6, 16] → [2, 12] (tropica, coop, flowgrow)
- rotala-hra: note "Grows without injected CO2 but colors far better with it." → "Turns orange and creeps sideways under strong light with CO2." (tropica, coop, flowgrow)
- rotala-nanjenshan: growth "medium" → "fast" (flowgrow)
- rotala-vietnam: light "high" → "medium" (flowgrow)
- rotala-vietnam: growth "medium" → "fast" (flowgrow)
- rotala-vietnam: note "Similar to H'Ra but with finer color needs; low light leaves it mostly green." → "Needs strong light and CO2 to color up; in low light it stays mostly green." (flowgrow)
- staurogyne-repens: growth "slow" → "medium" (flowgrow, tropica, coop)
- tonina-fluviatilis: care "Needs very soft acidic water, rich soil, and strong CO2." → "Needs very soft acidic water, rich soil and strong CO2." (flowgrow)

#### Taxonomy
- octopus-plant: sci Pogostemon stellatus 'Octopus' → Pogostemon quadrifolius (Flowgrow: identified by Kasselmann 2013; Tropica agrees); old name kept in syn.
- rotala-ceylon (new): sci Rotala sp. 'Ceylon' → Rotala rotundifolia 'Ceylon' (Flowgrow; same page lists 'Pink' as a synonym).
- hedyotis-salzmannii: sci kept as Oldenlandia salzmannii. Flowgrow files it under Hedyotis salzmannii but says the genus is unsettled; marked unc sci.
- pogostemon-erectus: Flowgrow says the true species is probably not in the hobby (name used for P. deccanensis). Entry kept because tanks may link to it.

#### Synonyms moved or removed
- rotala-rotundifolia: removed 'Rotala Indica' (it is the scientific name of rotala-bonsai); the note now mentions the trade mix-up.
- rotala-florida: removed 'Rotala Ramosior' (now its own entry, rotala-ramosior).
- octopus-plant: gained the names of the dropped pogostemon-quadrifolius stub.
- rotala-colorata: keeps 'Rotala Yao Yai' and 'Yao Yai'.

#### Dropped stubs
- pogostemon-quadrifolius: same plant as octopus-plant.
- rotala-yao-yai: already a synonym of the live rotala-colorata entry; no source treats it as separate.

#### Still approximate
- Only base-species data: pogostemon-kimberley, rotala-mini-butterfly, rotala-florida, rotala-bangladesh, rotala-orange-juice, rotala-spoon-leaf.
- No care source at all (values are judgement; src and urls empty): rotala-mini-type-2, rotala-tulunadensis. pogostemon-erectus has a Flowgrow page with no care values.
- Sources disagree: rotala-rotundifolia (Tropica low light and CO2, Flowgrow higher), proserpinaca-palustris (Tropica Advanced/high, Flowgrow medium), rotala-blood-red.
- One source only: myriophyllum-tuberculatum, najas-indica, hedyotis-salzmannii, pogostemon-broad-leaf, pogostemon-yatabeanus, potamogeton-gayi, rotala-pearl, rotala-macrandra-variegated, rotala-mexicana, rotala-ramosior, rotala-sunset, rotala-colorata, rotala-ceylon, rotala-nanjenshan, rotala-vietnam, staurogyne-bihar, tonina-fluviatilis.

#### Other
- tough: false for all (soft stems); judged, sources say nothing. No legal field: no reachable source showed a US restriction for these.
- Evidence matches: stellatus base page was attached to kimberley and octopus (ignored for octopus); rotundifolia base page attached to several cultivars; Tropica Shinnersia page is the 'Weiss-Grün' cultivar; Tropica Proserpinaca is the Cuba form.
- No plants added.

### cs notes

#### Corrections to existing entries
- cryptocoryne-wendtii: syn removed Cryptocoryne Wendtii Green / Brown / Red / Tropica (each is now its own entry)
- cryptocoryne-lutea: syn removed Cryptocoryne Walkeri (now its own entry)
- cryptocoryne-parva: difficulty easy → medium (Tropica, Flowgrow); co2 helps → no (Tropica, Co-op)
- cryptocoryne-undulata: growth slow → medium (Tropica, Flowgrow)
- cryptocoryne-beckettii: growth slow → medium (Tropica, Flowgrow)
- cryptocoryne-albida: light medium → low, co2 helps → no, difficulty medium → easy, height 4-10 → 2-6 in (Tropica; Flowgrow agrees on light and difficulty); care reworded
- amazon-sword: growth medium → fast (Tropica, Flowgrow)
- pygmy-chain-sword: co2 helps → no (Tropica, Co-op)

#### Taxonomy
- Echinodorus species moved to Aquarius (Wikipedia Echinodorus and Aquarius pages, citing Kew POWO); old names kept in syn: amazon-sword, dwarf-amazon-sword (A. grisebachii), radican-sword, marble-queen-sword (A. cordifolius), melon-sword (E. osiris is a synonym of A. uruguayensis).
- melon-sword sci written as Aquarius uruguayensis 'Osiris' so it stays distinct from the Uruguay Sword; that form notation is my choice, not from a source (marked unc sci).
- Hybrid cultivars (Ozelot, Red Flame, Rubin, Reni, Rosé etc.) and × barthii keep Echinodorus: no source gives them an Aquarius name. Helanthium names unchanged.

#### Syn moved or removed
- echinodorus-quadricostatus: removed "Dwarf Chain Sword Quadricostatus" (Dwarf Chain Sword belongs to pygmy-chain-sword); n set to Quadricostatus Chain Sword
- Horemanii names moved to echinodorus-uruguayensis syn
- cryptocoryne-willisii keeps "Cryptocoryne Nevillii" (the trade name for it)

#### Dropped new stubs (4 of 28)
- cryptocoryne-nevillii: true species is not cultivated in aquariums (Flowgrow); trade "Nevillii" is willisii
- cryptocoryne-retrospiralis: true species rarely sold; trade plants under this name are mostly crispatula var. flaccidifolia (Flowgrow)
- echinodorus-horemanii: synonym of A. uruguayensis (Wikipedia); no care page found; merged
- echinodorus-kleiner-prinz: no evidence and no page found on Flowgrow, Tropica or Co-op

#### Approximate entries
- One care source only: wendtii (Co-op page is titled "Red"), flamingo, willisii, pontederiifolia, cordata (values cross-checked against var. siamensis page), kleiner-baer, vesuvius, uruguayensis, lagenandra, wendtii red, affinis, walkeri, pygmaea, purpurea, moehlmannii, tonkinensis, aponogetifolia, hudoroi, rosanervig
- wendtii brown: no page of its own; uses the Co-op species page
- green gecko: no reachable source at all (src empty); every care value is judged. Consider dropping if that is not acceptable.
- Sources disagree on light (Tropica low vs Flowgrow medium): radican, marble queen, melon, dwarf amazon, reni, barthii, rose

#### Other
- tough: judged from leaf texture (no source states it), false for most; true for usteriana and aponogetifolia and Kleiner Bär (Flowgrow lists them as cichlid proof).
- No legal entries: no reachable source showed a US restriction for these (not exhaustively checked).
- Evidence matches that are a variety, not the base: spiralis Tropica page is 'Red', undulata Co-op is 'Red' and Tropica is broad-leaf triploid, beckettii Tropica is 'Petchii', pygmy chain Tropica is 'Green', radican Tropica is 'Fluitans', ozelot also had Ozelot Green. Melon Co-op page covers osiris or Barthii (Red Melon).
- Flowgrow has no wendtii, wendtii green/red/brown, nurii, lagenandra meeboldii, green gecko pages (slugs tried).

### ep notes (43 kept: 16 existing, 27 of 31 new)

#### Corrections to existing entries
- java-fern: sci "Microsorum pteropus" → "Leptochilus pteropus"
- java-fern: syn ["Microsorum Pteropus", "Leptochilus Pteropus"] → ["Microsorum Pteropus"]
- java-fern-windelov: sci "Microsorum pteropus 'Windelov'" → "Leptochilus pteropus 'Windelov'"
- java-fern-windelov: syn ["Windelov", "Windeløv", "Windelov Java Fern", "Lace Java Fern"] → ["Windelov", "Windeløv", "Windelov Java Fern", "Lace Java Fern", "Microsorum Pteropus Windelov"]
- java-fern-narrow: sci "Microsorum pteropus 'Narrow'" → "Leptochilus pteropus 'Narrow'"
- java-fern-narrow: syn ["Narrow Leaf Java Fern"] → ["Narrow Leaf Java Fern", "Microsorum Pteropus Narrow"]
- java-fern-trident: sci "Microsorum pteropus 'Trident'" → "Leptochilus pteropus 'Trident'"
- java-fern-trident: syn ["Trident Java Fern"] → ["Trident Java Fern", "Microsorum Pteropus Trident"]
- java-fern-needle: sci "Microsorum pteropus 'Needle Leaf'" → "Leptochilus pteropus 'Needle Leaf'"
- java-fern-needle: syn ["Needle Leaf Java Fern", "Needle Java Fern"] → ["Needle Leaf Java Fern", "Needle Java Fern", "Microsorum Pteropus Needle Leaf"]
- java-fern-philippine: sci "Microsorum pteropus 'Philippine'" → "Leptochilus pteropus 'Philippine'"
- java-fern-philippine: syn ["Philippine Java Fern"] → ["Philippine Java Fern", "Microsorum Pteropus Philippine"]
- anubias-petite: syn ["Anubias Petite", "Anubias Bonsai", "Petite Nana", "Nana Petite"] → ["Anubias Petite", "Anubias Bonsai", "Anubias Nana Bonsai", "Petite Nana", "Nana Petite"]
- anubias-barteri: height [6, 12] → [10, 18]
- anubias-barteri: unc ["t", "ph", "height"] → ["ph"]
- anubias-gigantea: difficulty "easy" → "medium"
- anubias-gigantea: height [10, 24] → [20, 39]
- anubias-gigantea: unc ["t", "ph", "height", "difficulty"] → ["t", "ph", "height", "difficulty", "light", "co2"]
- anubias-golden: unc ["height"] → ["light", "height"]
- anubias-heterophylla: height [8, 16] → [10, 24]
- anubias-heterophylla: syn ["Anubias Congensis"] → ["Anubias Congensis", "Anubias Barteri Congensis"]
- bucephalandra: difficulty "medium" → "easy"
- bolbitis: unc ["ph", "height", "co2", "difficulty"] → ["ph", "height", "light"]
- all 16 existing: care rewritten to lead with "attach to wood or rock, don't bury the rhizome"; note rewritten to say something else; tough added.
- anubias-barteri height: Flowgrow, Tropica var. barteri and Wikipedia agree. heterophylla height: Flowgrow and Wikipedia.
- anubias-gigantea height and difficulty: Flowgrow (marsh plant, poorly suited to underwater life) and Wikipedia leaf sizes.
- bucephalandra difficulty medium → easy: Tropica (Red, Kedagang), Flowgrow and Co-op all say easy.

#### Possible changes left alone (one source only)
- anubias-pinto: Tropica says CO2 Low (no), difficulty Easy, height about 0 to 2 in; entry keeps helps, medium, 2 to 4.
- bolbitis: light stays low although Tropica says medium (Flowgrow: low to high); marked unc.
- java-fern-narrow: Tropica height about 4 to 8 in; entry keeps 6 to 12.

#### Taxonomy
- Microsorum pteropus → Leptochilus pteropus (Wikipedia). Old cultivar names kept in syn.
- Anubias lanceolata = synonym of A. barteri var. glabra (Flowgrow, Wikipedia).
- Anubias congensis = synonym of A. heterophylla (Flowgrow, Wikipedia).
- anubias-nangi sci set to "Anubias 'Nangi'" so it cannot match Anubias barteri var. nana; Co-op says it is a nana × gilletii hybrid.
- anubias-mini-coin: now "Anubias 'Mini Coin'" / Anubias barteri 'Mini Coin' (Tropica does not call it var. nana). id unchanged.
- schismatoglottis-prietoi: type epiphyte → rosette, foreground, rhiz false, tough false (judged: softer leaves); it grows planted with runners (Tropica, Co-op).

#### Dropped stubs
- anubias-lanceolata: duplicate of glabra; name added to glabra syn. Note Co-op does sell it under this name.
- anubias-congensis: duplicate of heterophylla; "Anubias Barteri Congensis" added there.
- anubias-bonsai: trade name of anubias-petite, which already has "Anubias Bonsai"; "Anubias Nana Bonsai" added.
- anubias-frazeri: no reachable source.

#### Still approximate
- java-fern-needle, java-fern-philippine: Flowgrow only.
- java-fern-petite, latifolia, fork-leaf: no page for the form; values from the regular species pages.
- anubias-golden, anubias-white: no page; values from regular nana pages (white's light, co2, difficulty judged).
- anubias-gigantea, pinto, mini-coin, coin-leaf, kirin, nangi: one care source (nangi temp and pH come from parent A. gilletii on Flowgrow).
- bucephalandra-black-pearl (Co-op only), red (Tropica only), needle-leaf (Tropica medium vs Co-op easy), wavy-green, bolbitis-baby-leaf (Flowgrow only).
- bucephalandra brownie-ghost, theia, skeleton-king, godzilla, lamandau: NO source; src and urls are empty; generic Bucephalandra values.
- Buce temps and pH for Tropica/Co-op-only varieties are judged.

#### Evidence issues
- Tropica "Bukit Kelam" page text actually describes 'Wavy Green' (likely the same or near-same plant). Both kept; wavy-green cites that page. Merge if preferred.
- Ignored: Tropica "Anubias barteri sp." (text is caladiifolia), nana 'Large', Java fern nano wood (it is Narrow).
- No legal entries apply in this chunk. Water sprite is not in this chunk.

### mf notes

#### Corrections to existing entries
- aponogeton-ulvaceus: difficulty easy → medium (Tropica, Flowgrow)
- aponogeton-boivinianus: difficulty medium → easy (Flowgrow, Co-op); growth medium → fast (Tropica, Flowgrow)
- lace-plant: difficulty hard → medium (Tropica, Flowgrow; Co-op says easy). Care text still warns about water quality.
- red-tiger-lotus: difficulty easy → medium (Tropica Nymphaea lotus, Co-op Tiger Lotus)
- crinum-calamistratum: difficulty medium → easy (Tropica, Flowgrow)
- java-moss: growth slow → medium (Tropica, Flowgrow)
- flame-moss: difficulty easy → medium (Tropica, Flowgrow)
- spiky-moss: growth slow → medium (Tropica, Flowgrow); note rewritten
- pellia: growth slow → medium (Tropica, Flowgrow)
- fissidens: difficulty medium → hard, co2 no → helps (Tropica, Flowgrow)
- riccia: difficulty easy → medium, co2 no → helps (Tropica, Flowgrow)
- amazon-frogbit, water-lettuce, salvinia: legal point moved from note to new `legal` field

#### Taxonomy
- red-tiger-lotus: sci Nymphaea zenkeri → Nymphaea lotus 'Red' (Wikipedia and Flowgrow: zenkeri is a synonym of lotus)
- dwarf-lily: Nymphaea stellata → Nymphaea nouchali (Wikipedia)
- marimo: Aegagropila linnaei → Aegagropila brownii (Wikipedia Marimo)
- amazon-frogbit: Limnobium laevigatum → Hydrocharis laevigata (Wikipedia)
- american-frogbit: Limnobium spongia → Hydrocharis spongia (Wikipedia)
- azolla: Azolla caroliniana → Azolla cristata (Wikipedia redirect; Flowgrow says hobby "caroliniana" is cristata)
- Old names are kept in syn.

#### Synonyms
- java-moss: removed Vesicularia Dubyana (now singapore-moss); added Bogor Moss
- salvinia: removed Salvinia Natans (own entry); added Common Salvinia
- lace-plant: added Aponogeton Henkelianus, Fenestralis Lace Plant (from dropped stub)
- mini-pellia: added Coral Pellia (Wikipedia). It keeps "Coral Moss" (Tropica's name), so the riccardia-graeffei stub's display name changed Coral Moss → Riccardia Graeffei.
- wolffia: kept "Wolffia Arrhiza" as a search name although it is a separate species; no own entry
- green-tiger-lotus keeps "Green Lotus"; "Tiger Lotus" stays on red-tiger-lotus

#### Dropped stubs (4 of 27; 85% kept)
- aponogeton-henkelianus: duplicate; a variety/synonym of Aponogeton madagascariensis (Wikipedia)
- erect-moss: no care data on any reachable source; rarely sold (judged)
- triangle-moss: no data; hobby "Triangle Moss" identity is doubtful (Flowgrow lists it as a Vesicularia sp., not Cratoneuron)
- nymphaea-micrantha: no care data; rarely sold in the US (judged)

#### Legal: support
- salvinia-auriculata (US federal noxious weed) and the azolla note about Azolla pinnata: taken from the brief and general knowledge of the federal list (7 CFR 360); no reachable page confirmed them. Worth a spot check.
- salvinia: Texas ban is on Wikipedia (Salvinia minima)
- european-frogbit: Washington and Minnesota (Wikipedia)
- water-hyacinth: the 1956 federal shipping ban was repealed in December 2020 (Wikipedia), so do not call it federally banned. The "some states" wording was not confirmed state by state.
- water-lettuce, amazon-frogbit: "some states" wording carried over from the live notes; Wikipedia pages do not list the states.

#### Still approximate
- Single care source: dwarf-lily, barclaya-longifolia, peacock-moss, subwassertang, duckweed, water-lettuce, ricciocarpus, pearl-moss, nymphoides-taiwan, floating-water-sprite, green-tiger-lotus, aponogeton-rigidifolius, aponogeton-natans, willow-moss, singapore-moss, mini-christmas-moss, fissidens-nobilis, water-hyacinth, azolla, american-frogbit, riccardia-graeffei
- Sources disagree: banana-plant (Flowgrow hard, Co-op easy), mini-pellia
- No care source, values judged: mosaic-plant, aponogeton-capuronii (Wikipedia says only soft acid water and shade), european-frogbit, salvinia-natans, salvinia-auriculata
- wolffia: care values come from the Flowgrow page for Wolffia arrhiza, a sister species
- peacock-moss: Flowgrow says it is the same moss as Spiky Moss; both kept because tanks link to both ids

#### Other
- tough judged from leaf texture: only the Crinums are true; all mosses, floaters and soft bulbs false
- Java moss Co-op "Mat" page (labeled Vesicularia sp.) not used; the Bogor Moss page was used instead
- The Flowgrow Salvinia natans page says plants sold under that name are probably S. molesta or S. auriculata

### Chunk gc notes

#### Corrections to existing entries
- dwarf-sagittaria: light medium → low (Tropica low, Flowgrow low to high); growth medium → fast (Tropica, Flowgrow); pH [6.5,7.5] → [6.5,8] (Flowgrow tolerates hard alkaline water); syn added "DS" (keeper's shorthand) and "Sagittaria Pusilla" (Flowgrow: likely the same plant); note and care rewritten. CO2 kept "no" although Tropica says Medium (Flowgrow: grows well without).
- dwarf-hairgrass: values kept (Tropica and Flowgrow say easy, Co-op says medium, so difficulty stays medium); care and note reworded.
- monte-carlo: difficulty easy → medium (Tropica, Co-op; Flowgrow says easy).
- vallisneria, italian-val, corkscrew-val, jungle-val: tough set true; care now mentions root tabs.
- jungle-val: light medium → low (Tropica low; Co-op says no high light needed).
- eriocaulon-vietnam: co2 needed → helps, difficulty hard → medium, growth slow → medium (Tropica only; marked unc).
- micro-sword: temperature [70,79] → [64,77] (Flowgrow optimum 15 to 24 °C).
- marsilea: co2 helps → no (Tropica low, Co-op low to none); height [1,3] → [1,4] (Tropica, Co-op).
- utricularia-graminifolia: height [1,2] → [1,3] (Tropica).

#### Taxonomy changes
- jungle-val: Vallisneria americana var. gigantea → Vallisneria americana (Wikipedia: no accepted varieties; plants sold as gigantea are mostly americana). Old name kept in syn.
- vallisneria-nana: sci → Vallisneria gracilis (Flowgrow: trade "nana" is V. gracilis; Wikipedia's species list does not include gracilis, so sci marked unc).
- dwarf-baby-tears: Hemianthus callitrichoides 'Cuba' → Micranthemum callitrichoides 'Cuba' (Tropica, Wikipedia).
- eleocharis-mini: Eleocharis sp. 'Mini' → Eleocharis pusilla 'Mini' (Tropica, Co-op); marked unc.
- syngonanthus-macrocaulon (new): sci Syngonanthus anomalus, macrocaulon in syn (Flowgrow, citing Plants of the World Online); type rosette → stem (Flowgrow).
- lobelia-mini (new): type rosette → stem (Tropica).

#### Syn moved or removed
- "Marsilea Crenata": removed from marsilea (hirsuta), now on marsilea-minuta (Wikipedia: M. crenata is a synonym of M. minuta). "Dwarf Four Leaf Clover" stays on marsilea only.
- "Bamboo Plant": removed from blyxa-aubertii (ambiguous trade name, also used for other plants; judged, not sourced).

#### Dropped new stubs (3 of 23; 20 kept)
- marsilea-crenata: synonym of marsilea-minuta (Wikipedia).
- eleocharis-belem: same plant as eleocharis-mini (Flowgrow); "Eleocharis Belem" and "Belem Hairgrass" are on eleocharis-mini. Integrator: make sure no other list still carries eleocharis-belem.
- tonina-belem: same plant as syngonanthus-macrocaulon (Flowgrow); names moved there.

#### Legal
- No legal fields: no reachable source showed a US federal or state restriction for any plant here (state lists were not checked one by one).

#### Tough (judged, not sourced, except jungle val: Tropica, and straight/corkscrew vals: Co-op)
- true: vals (except vallisneria-nana, thin leaves), dwarf-sagittaria, sagittaria-platyphylla. Everything else false.

#### Still approximate
- One source only: vallisneria-nana, eriocaulon-vietnam, elatine-hydropiper, giant-hairgrass, umbrella-hairgrass, hydrocotyle-mini, blyxa-aubertii, lilaeopsis-mauritiana, syngonanthus-macrocaulon, staurogyne-porto-velho.
- marsilea-minuta: care from Tropica only; temperature and pH are estimates.
- littorella-uniflora: Tropica (easy, low light) and Flowgrow (difficult, high light) disagree.
- sagittaria-platyphylla: Flowgrow care only; height is an estimate.
- vallisneria-red: no care source; values based on jungle val. Wikipedia used for the species only.
- hydrocotyle-tripartita-mini: no page for 'Mini'; values based on the 'Japan' pages. Possibly the same plant in trade: candidate to merge or drop.
- eriocaulon-quinquangulare: no reachable page at all (src is empty); values are genus estimates. Candidate to drop; kept only to stay above the 85% floor.
- Heights with no source (estimates): lilaeopsis-mauritiana, blyxa-aubertii, staurogyne-porto-velho.

#### Evidence that did not match
- Coop "baby-tears" page is Micranthemum umbrosum, not dwarf baby tears; not used.
- Flowgrow Vallisneria spiralis page used for Tiger Val, and Sagittaria subulata page for Needle Leaf: species pages, not the cultivar.


## v2.1: Second Sources (Dec 2026)

A second pass looked for a second care source for every approximate plant and for Stephen's own plants (Dwarf Sagittaria,
Dwarf Hairgrass, Anubias including Nangi, Java fern, crypts). Three research helpers worked by group (stems; crypts, swords,
bulbs, grasses and carpets; epiphytes, mosses and floaters).

- **Sources:** the same four sites. Aquasabi (aquasabi.com forwards to aquasabi.de, which the session can't reach) and Dennerle
  (dennerle.com sells no plants now) gave nothing; Aquarium Co-Op's blog answered some fetches with a bot check or 429.
- **Rule:** a field is firmed when two of Tropica, Flowgrow and Aquarium Co-Op agree (Wikipedia doesn't count). The stored value
  is kept when it sits inside both, otherwise it moves to the overlap, and the field leaves `unc` (no more ≈). Where they disagree
  the value stays as it was and stays ≈. Where three sources split two to one, the value was kept (Dwarf Hairgrass difficulty
  stays medium because Co-Op says medium).
- **Why so few plants left approximate:** Tropica and Co-Op publish no temperature or pH, so for nearly every plant Flowgrow is the
  only source for both, and an entry needs light, CO2, growth, temperature and pH confirmed to drop "Approximate". The pass firmed
  light, CO2, growth, difficulty and height instead.
- **Dropped as too weak:** Murdannia Keisak CO2 (Flowgrow gives a mg/l figure, no category); Brazilian Pennywort light low → medium
  (soft blog wording).

| | v2 | v2.1 |
|---|---|---|
| Entries with a field firmed | | 30 |
| Sources added to an entry | | 9 |
| Approximate | 180 | 180 |
| Two or more care sources | | 172 |
| Fully two-source (not approximate, no ≈ field) | | 3 |

### Firmed In v2.1 (30)

- `anubias-glabra`: height [4,12] → [4,8]; firm height (height: Tropica 4-8 in (description) / Flowgrow 4-8 in)
- `anubias-caladiifolia`: firm height (height: Tropica 4-6+ in (open-ended) / Flowgrow 4-15.5 in; stored 4-12 in fits both, kept)
- `anubias-coffeefolia`: height [4,8] → [6,10]; firm height (height: Tropica 6-10 in / Flowgrow 4-10 in (Co-Op: over 10 in); ph still only Flowgrow)
- `anubias-petite`: height [1,3] → [1,2]; firm height (height: Tropica under 2 in (about 1-2 in) / Co-Op about 2 in (its tissue-culture page says 2-4 in))
- `anubias-nana`: height [2,5] → [2,4]; firm height (height: Tropica 2-4 in / Flowgrow 2-4 in; ph still only Flowgrow)
- `bucephalandra-wavy-green`: +coop; firm height (height: Tropica 2-4 in / Co-Op 2-4 in (same taxon, B. pygmaea Bukit Kelam))
- `cryptocoryne-spiralis`: firm growth (light low: Flowgrow/Co-Op (Tropica 'Red' medium); growth medium: Tropica/Flowgrow; difficulty easy: Flowgrow/Co-Op)
- `cryptocoryne-balansae`: light medium → low; co2 helps → no; firm light,co2,growth,height (light low: Tropica/Flowgrow (Co-Op medium-high); co2 no: Tropica low/Flowgrow not necessary/Co-Op low-med; growth medium T/FG; height Tropica 8-12+ / Co-Op 7-23 in)
- `cryptocoryne-parva`: height [1,3] → [2,3]; firm light,difficulty,height (light medium, difficulty medium, growth slow: Tropica/Flowgrow; co2 no: Tropica/Co-Op; height Tropica 2-4+ / Co-Op couple inches)
- `dwarf-hairgrass`: height [3,6] → [4,6]; firm light,height (light medium: Flowgrow/Co-Op; growth medium: Tropica/Flowgrow; difficulty easy: Tropica/Flowgrow (Co-Op medium); height Tropica 4-6+ / Flowgrow 4-8 in; co2 disagrees (difficulty kept medium: Co-Op says medium))
- `dwarf-sagittaria`: firm height (light low, growth fast: Tropica/Flowgrow; co2 no: Flowgrow/Co-Op (Tropica medium); easy: Tropica/Co-Op; height Tropica 2-12+ / Flowgrow 2-24 in)
- `cryptocoryne-wendtii`: +tropica; firm height (Tropica (wendtii 'Green' cultivar) low/CO2 low/easy/4-12+ in / Co-Op low/none/easy/about 8 in)
- `cryptocoryne-willisii`: +flowgrow (Tropica x willisii low/slow/easy / Flowgrow x willisii 'nevillii' low/slow/easy)
- `lagenandra-meeboldii`: +flowgrow; firm height (Tropica slow/easy/4-8+ in / Flowgrow 'Red' slow/easy/4-8 in; light disagrees (low vs medium))
- `dwarf-amazon-sword`: height [3,6] → [2,4]; firm height (growth slow: Tropica/Flowgrow; height Tropica 2-4+ / Flowgrow usually 2-4 in; light disagrees)
- `green-tiger-lotus`: +coop; firm light,difficulty (Tropica N. lotus medium/CO2 low/medium / Co-Op tiger lotus (N. zenkeri, a lotus synonym) medium/none/medium)
- `echinodorus-reni`: firm height (height Tropica 6-12+ in / Flowgrow young 4, grown leaves 10 in; light disagrees (low vs medium))
- `giant-hairgrass`: +flowgrow (growth medium: Tropica / Flowgrow sp. 'montevidensis'; difficulty, height disagree)
- `alternanthera-reineckii`: +flowgrow; +tropica; height [6,16] → [8,16]; firm co2,growth,difficulty,height (Co-Op Scarlet Temple (var. roseafolia): medium skill, CO2 recommended / Flowgrow 'Rosaefolia': medium, medium growth, 8-15.5 in / Tropica 'Pink': medium, medium, CO2 medium, 8-12+ in)
- `rotala-rotundifolia`: height [6,20] → [8,20]; firm height (height: Flowgrow 8-31.5 in / Tropica 6-12+ in (light: Flowgrow medium vs Tropica low, left))
- `rotala-blood-red`: firm light,co2 (light/CO2: Tropica 'Blood Red' medium/medium / Flowgrow (species page) medium-high, 10-40 mg/l)
- `ludwigia-super-red`: firm height (height: Flowgrow 8-19.5 in / Tropica 4-12+ in (light, CO2, growth disagree, left))
- `ludwigia-peruensis`: firm co2,growth (CO2/growth: Tropica medium/medium / Flowgrow 20-40 mg/l, medium)
- `hygrophila-araguaia`: firm co2 (CO2: Tropica medium / Flowgrow 25-40 mg/l (light medium vs high, left))
- `cabomba-aquatica`: firm light (light: Tropica medium / Flowgrow medium-high (CO2, growth, difficulty disagree))
- `bacopa-salzmannii`: firm co2 (light/CO2: Tropica 'Purple' medium/medium / Flowgrow (species) medium-high, 10-40 mg/l)
- `ammannia-crassicaulis`: firm co2 (CO2: Tropica medium / Flowgrow 20-40 mg/l (light medium vs high, left))
- `lindernia-rotundifolia`: firm light (light: Co-Op 'Watermelon' medium / Flowgrow medium-high (Tropica says low))
- `ludwigia-repens-red`: firm light (light: Co-Op 'Red' medium-high / Flowgrow (species) medium-high)
- `hygrophila-compact`: +flowgrow (CO2: Tropica low (none) / Flowgrow 'Kompakt' 10-40 mg/l; t/pH only Flowgrow (75-82 °F, pH 5.5-7.5); light, growth, difficulty disagree)

### Now Fully Two-Source (3)

Every field backed by two care sources: `anubias-petite`, `anubias-caladiifolia`, `anubias-glabra`. New in v2.1: `anubias-glabra`, `anubias-caladiifolia`, `anubias-petite`.

### Still Approximate (180)

Unchanged list (see "All approximate ids" above): no approximate plant gained both a second temperature and a second pH source.
Stephen's Anubias Nangi stays approximate (its own Flowgrow page now replaces the *A. gilletii* page; temperature, pH and height
are Flowgrow only), as do Cryptocoryne Wendtii (base), Red and Brown (Co-Op only, or Tropica's 'Green' cultivar).

### Name Fixes (v2.1)

- "Baby Tears" is used in US stores for both HC Cuba (Dwarf Baby Tears) and Pearlweed. It no longer links either one silently: Pearlweed
  gets the other name "Baby Tears Pearlweed", so the search lists Dwarf Baby Tears, Pearlweed and Micranthemum Umbrosum ("Baby Tears
  Umbrosum") and the keeper picks. The full names still link their own plant (test1165).


## v2.2: LiveAquaria And Aquasabi (Dec 2026)

Stephen asked for more verification. The session could now reach www.liveaquaria.com (product pages list temperature, pH, light,
CO2, care level and size), www.aquasabi.de (light, CO2, growth, height) and www.aquariumglaser.de. Three research helpers went through
every approximate plant and every plant with three or more ≈ fields (264 entries), Stephen's first.

- **Same rule:** a field is firmed only when two independent sites agree. The stored value is kept when it sits inside both, else it
  moves to the overlap.
- **Not independent:** Aquasabi's temperature and pH are credited "Quelle: Flowgrow", so they never count as a second source next to
  Flowgrow (Aquasabi's own light, CO2, growth and height do).
- **Too narrow to firm:** where two ranges barely meet (under 6 °F or 1.0 pH in common, for example Flowgrow pH 5-7 against LiveAquaria
  6.5-7.5), the stored range stays and stays ≈, so a plant isn't shown as needing a narrow window it doesn't need (12 such fields).
- **Not firmed (wrong page):** cultivars checked only against a species or genus page (Bucephalandra Brownie Ghost, Theia and
  Lamandau; Java fern Petite, Latifolia and Fork Leaf; Anubias Golden; Crypt Wendtii Red; Radican Sword). Lace Plant keeps its cooler
  range (the overlap would have dropped it) and Dwarf Hairgrass keeps difficulty medium (Co-Op says medium).
- Aquarium Glaser has no plant pages the helpers could find.

| | v2.1 | v2.2 |
|---|---|---|
| Entries with a field firmed or a source added | | 95 |
| Fields firmed | | light 40, pH 21, height 18, CO2 18, temperature 15, difficulty 13, growth 2 |
| Sources added | | LiveAquaria 37, Aquasabi 63, Flowgrow 3 |
| Approximate | 180 | 176 |
| Fully two-source (not approximate, no ≈ field) | 3 | 8 |

**Stephen's plants now:** Dwarf Sagittaria (every field two-source); Dwarf Hairgrass (≈ co2, difficulty); Java Fern (every field two-source); Anubias Nana (every field two-source); Anubias 'Nangi' (still approximate; ≈ height, t, ph); Anubias Barteri 'Glabra' (every field two-source); Anubias Barteri 'Coffeefolia' (every field two-source); Anubias Nana 'Petite' (every field two-source); Cryptocoryne Wendtii (every field two-source); Cryptocoryne Wendtii 'Green' (≈ height); Cryptocoryne Wendtii 'Red' (still approximate; ≈ light, co2, growth, t, ph, height); Cryptocoryne Wendtii 'Brown' (still approximate; ≈ growth, height).

Why most stay approximate: temperature and pH. Tropica, Co-Op and Aquasabi give no independent figures, LiveAquaria sells few of the
approximate kinds, and Flowgrow remains the only source for most of them.

### Firmed In v2.2 (95)

- `java-fern`: +liveaquaria; +aquasabi; firm height (t/pH: LiveAquaria 68-82, 6-7.5 / Flowgrow 68-82 opt, 5-8. height: Tropica 6-12+ / Aquasabi 6-15.5 (LiveAquaria max 8).)
- `anubias-nana`: +liveaquaria; firm ph (t/pH: LiveAquaria 72-82, 6-7.5 / Flowgrow 72-79 opt (54-86 tolerance), 5-8.)
- `anubias-coffeefolia`: +liveaquaria; firm ph (pH: LiveAquaria 5.5-9 / Flowgrow 5-8. (LiveAquaria t 72-80, stored 72-82 left.))
- `anubias-nangi`: +aquasabi; height [3,8] → [2,8] (height: Co-Op "6 in or more" / Aquasabi 2-8 (Flowgrow 2-6): honest union, not firm. t/pH: no independent second source (Aquasabi copies Flowgrow).)
- `anubias-pinto`: +aquasabi; co2 helps → no; difficulty medium → easy; height [2,4] → [1,4]; firm co2 (co2: Tropica Low / Aquasabi no. difficulty: both easy. height: Tropica 0-2 / Aquasabi 2-4 (union). light: Tropica medium / Aquasabi low, unchanged.)
- `anubias-golden`: +aquasabi (light: Aquasabi Golden Heart low / Tropica nana low. height: Aquasabi 2-8 / Tropica nana 2-6+. [v2.2 review: compared with a species or genus page, not firmed])
- `bucephalandra`: +aquasabi; firm difficulty (difficulty: Aquasabi (sp. Red) easy / Tropica (sp. Red) easy, Co-Op very easy.)
- `bolbitis`: +aquasabi; firm height (height: Tropica 6-12+ / Aquasabi 6-23.5. light: Tropica medium / Aquasabi low, unchanged.)
- `anubias-mini-coin`: +aquasabi; height [1,4] → [1,2]; firm height (height: Tropica 1-4 / Aquasabi 0.5-2 (overlap).)
- `anubias-kirin`: +aquasabi; height [1,2] → [1,4] (height: Tropica 1-2 / Aquasabi 2-4 (union). t: Aquasabi text 72-82 only, not firm.)
- `anubias-afzelii`: +liveaquaria; +aquasabi; height [10,16] → [6,16]; firm ph; approx true → false (pH: LiveAquaria (sold as Congensis, sci. afzelii) 5.5-9 / Flowgrow 6-8.5. height: Flowgrow 12-16 / Aquasabi 6-12 / LiveAquaria max 16 (union).)
- `bucephalandra-red`: +aquasabi; firm height (height: Tropica Red 2-4 / Aquasabi Red 2-4.)
- `bucephalandra-brownie-ghost`: +aquasabi (light/co2/growth/difficulty: Aquasabi Brownie Ghost low/no/slow/easy / Tropica (sp. Red, genus stand-in) low/low/slow/easy. [v2.2 review: compared with a species or genus page, not firmed])
- `bucephalandra-theia`: +aquasabi (light/co2/growth/difficulty: Aquasabi Theia low/no/slow/easy / Tropica (sp. Red, genus stand-in) low/low/slow/easy. [v2.2 review: compared with a species or genus page, not firmed])
- `bucephalandra-lamandau`: +aquasabi (light/co2/growth/difficulty: Aquasabi Lamandau Mini Red low/no/slow/easy / Tropica (sp. Red, genus stand-in) low/low/slow/easy. [v2.2 review: compared with a species or genus page, not firmed])
- `java-fern-petite`: +aquasabi (growth/difficulty: Aquasabi Petit slow/easy / Tropica species slow/easy. height: Aquasabi Petit 4-12 vs stored 3-6, only suggested. [v2.2 review: compared with a species or genus page, not firmed])
- `java-fern-latifolia`: +aquasabi (growth/difficulty: Aquasabi Latifolius slow/easy / Tropica species. height: Aquasabi 6-15.5 / Tropica species 6-12+. [v2.2 review: compared with a species or genus page, not firmed])
- `java-fern-fork-leaf`: +aquasabi (growth/difficulty: Aquasabi Trident slow/easy / Tropica species slow/easy. [v2.2 review: compared with a species or genus page, not firmed])
- `christmas-moss`: +aquasabi; difficulty easy → medium; height [1,3] → [1,2]; firm difficulty,height (difficulty: Tropica medium / Aquasabi medium. height: Tropica 1-2 / Aquasabi 0.5-2 (overlap).)
- `weeping-moss`: +aquasabi; difficulty easy → medium; height [1,3] → [1,2]; firm difficulty,height (difficulty: Tropica medium / Aquasabi medium. height: Tropica 1-2 / Aquasabi 0.5-2 (overlap). light and growth disagree, unchanged.)
- `spiky-moss`: +aquasabi; height [1,3] → [1,2]; firm height (height: Tropica 1-4 / Aquasabi 0.5-2 (overlap).)
- `taiwan-moss`: +aquasabi; height [1,3] → [1,2]; firm height (height: Tropica 1-4 / Aquasabi 0.5-2 (overlap).)
- `fissidens`: +aquasabi; firm co2 (co2: Tropica medium (helps) / Aquasabi yes. light: Tropica medium / Aquasabi low, unchanged.)
- `mini-pellia`: +aquasabi; firm co2 (co2: Tropica medium (helps) / Aquasabi yes. light and difficulty disagree, unchanged.)
- `riccia`: +aquasabi; firm light,co2,difficulty (light/co2/difficulty: Tropica medium/medium/medium / Aquasabi medium/yes/medium.)
- `cryptocoryne-wendtii`: +liveaquaria; +flowgrow; firm ph; approx true → false (ph: Flowgrow 5-8 (C. wendtii 'Tropica') / LiveAquaria 6-8 (species))
- `cryptocoryne-wendtii-green`: +liveaquaria; +aquasabi; firm t,ph (t: Aquasabi Green 59-86 tolerance / LiveAquaria 72-82; ph: Aquasabi Green 5-8 / LiveAquaria 6-8 (species page))
- `cryptocoryne-wendtii-brown`: +liveaquaria; +flowgrow; +aquasabi; t [72,82] → [72,79]; firm t,ph,light,difficulty,co2 (t: Flowgrow braun 72-79 / LA 72-82; ph: 5-8 / 6-8; light, difficulty: Coop + LA low, easy; co2: Coop none / Aquasabi brown no)
- `cryptocoryne-wendtii-red`: +liveaquaria; +flowgrow (species-level (no Red page): t Flowgrow wendtii 72-79 / LA 72-82; ph 5-8 / 6-8; light Coop low / LA low to moderate [v2.2 review: another cultivar page, not firmed])
- `dwarf-sagittaria`: +liveaquaria; ph [6.5,8] → [6.5,7.5]; firm ph (ph: Flowgrow 5-9 / LiveAquaria 6.5-7.5)
- `dwarf-hairgrass`: +liveaquaria; t [64,79] → [70,77]; firm t (t: Flowgrow 68-77 / LA 70-83; difficulty: LA + Tropica easy (Coop says medium))
- `cryptocoryne-lucens`: +aquasabi; firm co2 (co2: Coop none / Aquasabi no)
- `ozelot-sword`: +liveaquaria; +aquasabi; firm co2,height (ph: Flowgrow 5-7 / LA 6.5-7.5; co2: Coop none / Aquasabi no; height: LA max 16 / Flowgrow 8-20, Tropica 8-12+)
- `red-flame-sword`: +liveaquaria; +aquasabi; height [8,16] → [8,12]; firm light,height (ph: Flowgrow 5-7 / LA 6.5-7.5; light: Coop + Aquasabi medium; height: LA max 11 / Flowgrow up to 12)
- `rubin-sword`: +liveaquaria; firm height,difficulty (ph: Flowgrow 5-7 / LA 6.5-7.5; height: LA max 24 / Flowgrow up to 24; difficulty: Coop + LA easy)
- `kleiner-baer`: +liveaquaria; ph [6,7.5] → [6.5,7.5]; height [8,12] → [10,18]; firm t,ph,light (t: Flowgrow 68-82 / LA 72-82; ph 5-7.5 / 6.5-7.5; light medium both; height disagrees: Flowgrow 10-12 / LA max 18)
- `radican-sword`: +liveaquaria (LA page is E. cordifolius 'Marble Queen' (same species): t Flowgrow 68-82 / LA 72-82; ph 5-8 / 6.5-7.5; light medium both (Tropica low) [v2.2 review: another cultivar page, not firmed])
- `marble-queen-sword`: +liveaquaria; firm ph,light; approx true → false (ph: Flowgrow 5-8 / LA 6.5-7.5; light: Flowgrow + LA medium (Coop low-medium))
- `melon-sword`: +liveaquaria; t [68,82] → [65,79]; firm t,light (t: Flowgrow 59-79 / LA 65-82; light: Flowgrow + LA medium (Coop low-medium))
- `lace-plant`: +liveaquaria (t: Flowgrow 63-81 / LA 72-82; ph: Flowgrow 4.5-6.5 / LA 6-7)
- `banana-plant`: +liveaquaria; t [68,80] → [68,79]; firm t,light,height (t: Flowgrow 68-79 / LA 68-82; ph 6.5-7.2 / 6-7.2; light medium both (Coop low); height: Flowgrow 2-6 / LA max 6)
- `pygmy-chain-sword`: +liveaquaria; ph [6,7.5] → [6.2,7.5]; firm ph,light,height (ph: Flowgrow 5-7.5 / LA 6.2-7.5; light medium both; height: Flowgrow 2.5-4 / Tropica 2-6 / LA max 6)
- `sagittaria-platyphylla`: +liveaquaria; ph [6,8] → [6.5,7.5]; firm ph,light (t: Flowgrow 68-75 / LA 72-82; ph 5-8 / 6.5-7.5; light medium both)
- `glossostigma`: +liveaquaria; t [68,79] → [72,79]; ph [5.5,7.5] → [6,7.5]; firm t,ph,light (t: Flowgrow 72-79 / LA 72-82; ph 4.5-7.5 / 6-7.5; light: Tropica + LA high)
- `water-sprite`: +liveaquaria; height [6,14] → [6,12]; firm height,difficulty (height: Tropica 6-12+ / LA max 12; difficulty: Coop + LA easy (Tropica medium). ph not firmed: LA 5.5-6.5 looks narrow against Flowgrow 5-8)
- `crinum-calamistratum`: +aquasabi; firm light (light: Coop + Aquasabi medium (Tropica low))
- `marsilea`: +aquasabi; firm light (light: Coop + Aquasabi medium (Tropica low))
- `utricularia-graminifolia`: +aquasabi; firm light (light: Tropica + Aquasabi medium)
- `eriocaulon-vietnam`: +aquasabi; firm light,co2,difficulty,growth (Tropica + Aquasabi: medium light, CO2 helps/yes, medium difficulty and growth)
- `ranunculus-inundatus`: +aquasabi; firm light,co2,difficulty (Tropica + Aquasabi: medium light, CO2 helps/yes, medium difficulty)
- `whorled-pennywort`: +aquasabi; firm co2 (co2: Tropica medium / Aquasabi yes)
- `hydrocotyle-tripartita-mini`: +aquasabi; growth medium → fast; firm light,difficulty,growth (Tropica + Aquasabi: medium light, medium difficulty, fast growth)
- `rotala-rotundifolia`: +aquasabi; co2 helps → no; firm light,co2 (light: Flowgrow medium / Aquasabi medium / Tropica low; co2: Aquasabi Nein / Tropica Low)
- `rotala-bonsai`: +aquasabi; firm light (light: Flowgrow high / Aquasabi medium / Tropica medium)
- `rotala-vietnam`: +aquasabi; firm light (light: Flowgrow medium / Aquasabi medium)
- `rotala-nanjenshan`: +aquasabi; +liveaquaria; ph [5.5,7] → [6.5,7.5]; firm light,t,ph (light: Flowgrow medium / Aquasabi medium / LiveAquaria medium; t: Flowgrow 72-82 / LiveAquaria 72-82; ph: Flowgrow 4.5-7.5 / LiveAquaria 6.5-7.5)
- `ludwigia-repens`: +aquasabi; +liveaquaria; t [64,80] → [72,79]; ph [5.5,7.5] → [6.5,7.5]; firm light,t,ph; approx true → false (light: Flowgrow medium / Aquasabi medium / LiveAquaria medium; t: Flowgrow 72-79 / LiveAquaria 72-82; ph: Flowgrow 5-7.5 / LiveAquaria 6.5-7.5)
- `ludwigia-super-red`: +aquasabi; co2 helps → no; firm light,co2 (light: Flowgrow medium / Aquasabi medium / Tropica low; co2: Aquasabi Nein / Tropica Low)
- `ludwigia-rubin`: +aquasabi; firm co2 (co2: Aquasabi Nein / Tropica Low)
- `ludwigia-arcuata`: +aquasabi; +liveaquaria; firm light (light: Flowgrow medium / Aquasabi medium / LiveAquaria medium; ph: Flowgrow 4.5-7 / LiveAquaria 6.5-7.5)
- `ludwigia-sphaerocarpa`: +aquasabi; firm light (light: Flowgrow high / Aquasabi high)
- `ludwigia-peruensis`: +liveaquaria (t: Flowgrow 72-77 / LiveAquaria 72-82; ph: Flowgrow 5-7 / LiveAquaria 6.5-7.5)
- `alternanthera-reineckii-mini`: firm height (height: Tropica 5-10+cm / Flowgrow 2-12 in)
- `alternanthera-reineckii-pink`: firm height (height: Tropica 20-30+cm / Flowgrow 8-15.5 in)
- `limnophila-aromatica`: +aquasabi; light medium → high; firm light (light: Flowgrow high / Aquasabi high)
- `water-wisteria`: +liveaquaria; t [72,82] → [75,82]; firm t,ph (t: Flowgrow 75-82 / LiveAquaria 74-82; ph: Flowgrow 6-7.5 / LiveAquaria 6.5-7.5)
- `hygrophila-corymbosa`: +liveaquaria; ph [6,7.5] → [6.5,7.5]; firm ph (ph: Flowgrow 5.5-7.5 / LiveAquaria 6.5-7.5)
- `hygrophila-pinnatifida`: +aquasabi; firm co2 (co2: Aquasabi Ja / Tropica Medium)
- `hygrophila-araguaia`: +liveaquaria; t [72,82] → [75,82]; firm t (t: Flowgrow 75-82 / LiveAquaria 72-82; ph: Flowgrow 4.5-7 / LiveAquaria 6.5-7.5)
- `hygrophila-53b`: +aquasabi; firm co2 (co2: Aquasabi Nein / Tropica Low)
- `myriophyllum-mattogrossense`: +aquasabi; firm co2 (co2: Aquasabi Ja / Tropica Medium)
- `cabomba-caroliniana`: +liveaquaria; firm light (t: Flowgrow 68-77 / LiveAquaria 72-82; ph: Flowgrow 5-7 / LiveAquaria 6.5-7.5; light: Flowgrow medium / LiveAquaria medium)
- `anacharis`: +liveaquaria; t [60,77] → [68,75]; firm t,ph (t: Flowgrow 68-75 / LiveAquaria 59-82; ph: Flowgrow 5-9 / LiveAquaria 6.5-7.5)
- `hornwort`: +liveaquaria; firm t,ph (t: Flowgrow 50-86 / LiveAquaria 59-86; ph: Flowgrow 6-9 / LiveAquaria 6-7.5)
- `bacopa-caroliniana`: +liveaquaria; ph [6,7.5] → [6.5,7.5]; firm ph (ph: Flowgrow 5-7.5 / LiveAquaria 6.5-7.5)
- `bacopa-monnieri`: +liveaquaria; firm ph (ph: Flowgrow 5-9 / LiveAquaria 6.5-7.5)
- `ammannia-gracilis`: +aquasabi; firm light (light: Flowgrow medium / Aquasabi medium)
- `mayaca-fluviatilis`: +aquasabi; firm light,difficulty (light: Flowgrow medium / Aquasabi medium / Tropica medium; difficulty: Flowgrow medium / Tropica medium)
- `lobelia-cardinalis`: +aquasabi; +liveaquaria; t [65,79] → [72,79]; firm t,light (t: Flowgrow 72-79 / LiveAquaria 68-84; light: Flowgrow medium / Aquasabi medium / Tropica low / LiveAquaria medium)
- `brazilian-pennywort`: +aquasabi; light low → medium; firm light (light: Flowgrow medium / Aquasabi medium)
- `creeping-jenny`: +aquasabi; firm light (light: Flowgrow medium / Aquasabi medium)
- `bacopa-australis`: height [2,12] → [4,15.5]; firm height (height: Tropica 5-30+cm / Flowgrow 4-15.5 in)
- `downoi`: firm difficulty (difficulty: Flowgrow medium / Tropica medium)
- `blyxa-japonica`: +aquasabi; firm co2 (co2: Aquasabi Ja / Tropica Medium)
- `staurogyne-repens`: +aquasabi; co2 helps → no; firm light,co2,difficulty (light: Flowgrow medium / Aquasabi medium / Tropica low; co2: Aquasabi Nein / Tropica Low; difficulty: Flowgrow easy / Tropica easy)
- `alternanthera-rosanervig`: firm height (height: Tropica 5-20+cm / Flowgrow 4-15.5 in)
- `ammannia-pedicellata`: +aquasabi; firm light (light: Flowgrow medium / Aquasabi medium)
- `cuphea-anagalloidea`: +aquasabi; firm light (light: Flowgrow high / Aquasabi high)
- `hottonia-palustris`: +aquasabi; firm light (light: Flowgrow medium / Aquasabi medium / Tropica low)
- `willow-hygro`: +liveaquaria; ph [6,7.5] → [6.5,7.5]; firm t,ph (t: Flowgrow 75-82 / LiveAquaria 72-82; ph: Flowgrow 5-8 / LiveAquaria 6.5-7.5)
- `ludwigia-brevipes`: +aquasabi; firm light (light: Flowgrow medium / Aquasabi medium)
- `ludwigia-atlantis`: +aquasabi; firm light (light: Flowgrow medium / Aquasabi medium)
- `pogostemon-broad-leaf`: +aquasabi; firm light (light: Flowgrow high / Aquasabi high)
- `rotala-ceylon`: +aquasabi; firm light (light: Flowgrow medium / Aquasabi medium)
- `staurogyne-bihar`: +aquasabi; firm light (light: Flowgrow medium / Aquasabi medium)

### Now Fully Two-Source (8)

`cryptocoryne-wendtii`, `dwarf-sagittaria`, `java-fern`, `anubias-nana`, `anubias-petite`, `anubias-coffeefolia`, `anubias-caladiifolia`, `anubias-glabra`.

### Still Approximate (176)

`rotala-rotundifolia`, `rotala-colorata`, `rotala-blood-red`, `rotala-pearl`, `rotala-tulunadensis`, `rotala-macrandra-variegated`, `rotala-mini-butterfly`, `rotala-vietnam`, `rotala-florida`, `rotala-orange-juice`, `rotala-sunset`, `rotala-nanjenshan`, `ludwigia-super-red`, `ludwigia-mini-super-red`, `ludwigia-palustris`, `ludwigia-arcuata`, `ludwigia-sphaerocarpa`, `ludwigia-cuba`, `ludwigia-pantanal`, `ludwigia-senegalensis`, `ludwigia-peruensis`, `alternanthera-reineckii`, `alternanthera-lilacina`, `alternanthera-sessilis`, `limnophila-sessiliflora`, `limnophila-aromatica`, `limnophila-hippuridoides`, `limnophila-rugosa`, `hygrophila-araguaia`, `hygrophila-53b`, `pogostemon-erectus`, `pogostemon-kimberley`, `pogostemon-yatabeanus`, `myriophyllum-golden`, `myriophyllum-tuberculatum`, `parrots-feather`, `cabomba-caroliniana`, `cabomba-furcata`, `bacopa-colorata`, `hedyotis-salzmannii`, `proserpinaca-palustris`, `didiplis-diandra`, `lindernia-rotundifolia`, `lobelia-cardinalis`, `brazilian-pennywort`, `creeping-jenny`, `cryptocoryne-flamingo`, `cryptocoryne-willisii`, `cryptocoryne-pontederiifolia`, `cryptocoryne-cordata`, `lagenandra-meeboldii`, `cryptocoryne-wendtii-red`, `cryptocoryne-wendtii-brown`, `cryptocoryne-affinis`, `cryptocoryne-walkeri`, `cryptocoryne-pygmaea`, `cryptocoryne-purpurea`, `cryptocoryne-moehlmannii`, `cryptocoryne-green-gecko`, `cryptocoryne-tonkinensis`, `cryptocoryne-aponogetifolia`, `cryptocoryne-hudoroi`, `cryptocoryne-cordata-rosanervig`, `kleiner-baer`, `vesuvius-sword`, `radican-sword`, `melon-sword`, `dwarf-amazon-sword`, `vallisneria-nana`, `dwarf-lily`, `banana-plant`, `barclaya-longifolia`, `nymphoides-taiwan`, `green-tiger-lotus`, `aponogeton-capuronii`, `aponogeton-rigidifolius`, `aponogeton-natans`, `crinum-natans`, `eriocaulon-vietnam`, `tonina-fluviatilis`, `echinodorus-reni`, `echinodorus-barthii`, `echinodorus-rose`, `echinodorus-uruguayensis`, `giant-hairgrass`, `umbrella-hairgrass`, `vallisneria-red`, `lilaeopsis-mauritiana`, `sagittaria-platyphylla`, `syngonanthus-macrocaulon`, `ammannia-crassicaulis`, `ammannia-pedicellata`, `ammannia-senegalensis`, `bacopa-salzmannii`, `cabomba-aquatica`, `cuphea-anagalloidea`, `elodea-canadensis`, `heteranthera-dubia`, `hottonia-palustris`, `hygrophila-compact`, `hygrophila-stricta`, `hygrophila-tiger`, `limnophila-heterophylla`, `limnophila-vietnam`, `ludwigia-brevipes`, `ludwigia-inclinata`, `ludwigia-ovalis`, `ludwigia-white`, `ludwigia-atlantis`, `ludwigia-repens-red`, `murdannia-keisak`, `myriophyllum-simulans`, `najas-indica`, `pogostemon-broad-leaf`, `potamogeton-gayi`, `rotala-mexicana`, `rotala-ramosior`, `rotala-bangladesh`, `rotala-spoon-leaf`, `rotala-ceylon`, `staurogyne-bihar`, `lindernia-india`, `hygrophila-ceylon`, `elatine-hydropiper`, `marsilea-minuta`, `littorella-uniflora`, `hydrocotyle-mini`, `hydrocotyle-tripartita-mini`, `staurogyne-porto-velho`, `java-fern-needle`, `java-fern-philippine`, `anubias-gigantea`, `anubias-pinto`, `anubias-golden`, `anubias-heterophylla`, `anubias-mini-coin`, `anubias-coin-leaf`, `anubias-kirin`, `anubias-nangi`, `anubias-white`, `bucephalandra-black-pearl`, `bucephalandra-needle-leaf`, `bucephalandra-brownie-ghost`, `bucephalandra-wavy-green`, `bucephalandra-red`, `bucephalandra-theia`, `bucephalandra-skeleton-king`, `bucephalandra-godzilla`, `bucephalandra-lamandau`, `java-fern-petite`, `java-fern-latifolia`, `java-fern-fork-leaf`, `bolbitis-baby-leaf`, `blyxa-aubertii`, `water-sprite-broad`, `peacock-moss`, `subwassertang`, `mini-pellia`, `pearl-moss`, `willow-moss`, `singapore-moss`, `mini-christmas-moss`, `fissidens-nobilis`, `riccardia-graeffei`, `duckweed`, `water-lettuce`, `mosaic-plant`, `ricciocarpus`, `floating-water-sprite`, `water-hyacinth`, `azolla`, `wolffia`, `american-frogbit`, `european-frogbit`, `salvinia-natans`, `salvinia-auriculata`.

## v2.3: Buce Plant And The Wider Trade (Dec 29 2026)

The guide grew from 303 to 913 plants sold in the US, with Buce Plant (`buceplant`) as a new source, most of all for Bucephalandra,
Anubias and other epiphytes. Same rule as before: an entry is approximate when fewer than two sites (Wikipedia not counting) gave care
values that agree. Per-plant pages: [plant-guide-sources.md](plant-guide-sources.md).

| Type | Before | After | Added |
|---|---|---|---|
| stem | 121 | 301 | +180 |
| crypt | 31 | 78 | +47 |
| sword | 18 | 98 | +80 |
| grass | 18 | 40 | +22 |
| bulb | 17 | 31 | +14 |
| rosette | 6 | 37 | +31 |
| carpet | 14 | 25 | +11 |
| epiphyte | 42 | 225 | +183 |
| moss | 20 | 51 | +31 |
| floater | 16 | 27 | +11 |
| **Total** | 303 | 913 | +610 |

### Still Approximate (721)

`rotala-rotundifolia`, `rotala-colorata`, `rotala-blood-red`, `rotala-pearl`, `rotala-tulunadensis`, `rotala-macrandra-variegated`, `rotala-mini-butterfly`, `rotala-vietnam`, `rotala-florida`, `rotala-orange-juice`, `rotala-sunset`, `rotala-nanjenshan`, `ludwigia-super-red`, `ludwigia-mini-super-red`, `ludwigia-palustris`, `ludwigia-arcuata`, `ludwigia-sphaerocarpa`, `ludwigia-cuba`, `ludwigia-pantanal`, `ludwigia-senegalensis`, `ludwigia-peruensis`, `alternanthera-reineckii`, `alternanthera-lilacina`, `alternanthera-sessilis`, `limnophila-sessiliflora`, `limnophila-aromatica`, `limnophila-hippuridoides`, `limnophila-rugosa`, `hygrophila-araguaia`, `hygrophila-53b`, `pogostemon-erectus`, `pogostemon-kimberley`, `pogostemon-yatabeanus`, `myriophyllum-golden`, `myriophyllum-tuberculatum`, `parrots-feather`, `cabomba-caroliniana`, `cabomba-furcata`, `bacopa-colorata`, `hedyotis-salzmannii`, `proserpinaca-palustris`, `didiplis-diandra`, `lindernia-rotundifolia`, `lobelia-cardinalis`, `brazilian-pennywort`, `creeping-jenny`, `cryptocoryne-flamingo`, `cryptocoryne-willisii`, `cryptocoryne-pontederiifolia`, `cryptocoryne-cordata`, `lagenandra-meeboldii`, `cryptocoryne-wendtii-red`, `cryptocoryne-wendtii-brown`, `cryptocoryne-affinis`, `cryptocoryne-walkeri`, `cryptocoryne-pygmaea`, `cryptocoryne-purpurea`, `cryptocoryne-moehlmannii`, `cryptocoryne-green-gecko`, `cryptocoryne-tonkinensis`, `cryptocoryne-aponogetifolia`, `cryptocoryne-hudoroi`, `cryptocoryne-cordata-rosanervig`, `kleiner-baer`, `vesuvius-sword`, `radican-sword`, `melon-sword`, `dwarf-amazon-sword`, `vallisneria-nana`, `dwarf-lily`, `banana-plant`, `barclaya-longifolia`, `nymphoides-taiwan`, `green-tiger-lotus`, `aponogeton-capuronii`, `aponogeton-rigidifolius`, `aponogeton-natans`, `crinum-natans`, `eriocaulon-vietnam`, `tonina-fluviatilis`, `echinodorus-reni`, `echinodorus-barthii`, `echinodorus-rose`, `echinodorus-uruguayensis`, `giant-hairgrass`, `umbrella-hairgrass`, `vallisneria-red`, `lilaeopsis-mauritiana`, `sagittaria-platyphylla`, `syngonanthus-macrocaulon`, `ammannia-crassicaulis`, `ammannia-pedicellata`, `ammannia-senegalensis`, `bacopa-salzmannii`, `cabomba-aquatica`, `cuphea-anagalloidea`, `elodea-canadensis`, `heteranthera-dubia`, `hottonia-palustris`, `hygrophila-compact`, `hygrophila-stricta`, `hygrophila-tiger`, `limnophila-heterophylla`, `limnophila-vietnam`, `ludwigia-brevipes`, `ludwigia-inclinata`, `ludwigia-ovalis`, `ludwigia-white`, `ludwigia-atlantis`, `ludwigia-repens-red`, `murdannia-keisak`, `myriophyllum-simulans`, `najas-indica`, `pogostemon-broad-leaf`, `potamogeton-gayi`, `rotala-mexicana`, `rotala-ramosior`, `rotala-bangladesh`, `rotala-spoon-leaf`, `rotala-ceylon`, `staurogyne-bihar`, `lindernia-india`, `hygrophila-ceylon`, `elatine-hydropiper`, `marsilea-minuta`, `littorella-uniflora`, `hydrocotyle-mini`, `hydrocotyle-tripartita-mini`, `staurogyne-porto-velho`, `java-fern-needle`, `java-fern-philippine`, `anubias-gigantea`, `anubias-pinto`, `anubias-golden`, `anubias-heterophylla`, `anubias-mini-coin`, `anubias-coin-leaf`, `anubias-kirin`, `anubias-nangi`, `anubias-white`, `bucephalandra-black-pearl`, `bucephalandra-needle-leaf`, `bucephalandra-brownie-ghost`, `bucephalandra-wavy-green`, `bucephalandra-red`, `bucephalandra-theia`, `bucephalandra-skeleton-king`, `bucephalandra-godzilla`, `bucephalandra-lamandau`, `java-fern-petite`, `java-fern-latifolia`, `java-fern-fork-leaf`, `bolbitis-baby-leaf`, `blyxa-aubertii`, `water-sprite-broad`, `peacock-moss`, `subwassertang`, `mini-pellia`, `pearl-moss`, `willow-moss`, `singapore-moss`, `mini-christmas-moss`, `fissidens-nobilis`, `riccardia-graeffei`, `duckweed`, `water-lettuce`, `mosaic-plant`, `ricciocarpus`, `floating-water-sprite`, `water-hyacinth`, `azolla`, `wolffia`, `american-frogbit`, `european-frogbit`, `salvinia-natans`, `salvinia-auriculata`, `aeschynomene-fluitans`, `alternanthera-aquatica`, `alternanthera-reineckii-green`, `alternanthera-reineckii-red`, `amblystegium-serpens`, `ammannia-pedicellata-2`, `ammannia-praetermissa`, `anubias-barteri-angustifolia`, `anubias-nana-round-leaf`, `aponogeton-eggersii`, `aponogeton-lanka`, `aponogeton-robinsonii`, `aponogeton-undulatus`, `bacopa-crenata`, `bacopa-lanigera`, `bacopa-madagascariensis`, `bacopa-monnieri-round-leaf`, `bacopa-myriophylloides`, `barbula`, `blyxa-aubertii-red`, `blyxa-japonica-alternifolia`, `bolbitis-heteroclita`, `bucephalandra-sordidula`, `bucephalandra-brown-red-narrow`, `bucephalandra-brown-red`, `cabomba-palaeformis-green`, `callitriche-palustris`, `ceratophyllum-demersum-mexiko`, `ceratophyllum-submersum`, `cryptocoryne-bullosa`, `cryptocoryne-ciliata`, `cryptocoryne-crispatula-flaccidifolia`, `cryptocoryne-crispatula-kubotae`, `cryptocoryne-keei`, `cryptocoryne-lingua`, `cryptocoryne-longicauda`, `cryptocoryne-palawanensis`, `cryptocoryne-retrospiralis`, `cryptocoryne-sivadasanii`, `cryptocoryne-walkeri-legroi`, `cryptocoryne-x-willisii-pigmea`, `cyanotis`, `drepanocladus-aduncus`, `echinodorus-aflame`, `echinodorus-altlandsberg`, `echinodorus-apart`, `echinodorus-aseng`, `echinodorus-bambi`, `echinodorus-brauner-elefant`, `aquarius-cordifolius-ovalis`, `echinodorus-dark-beauty`, `echinodorus-devil-s-eye`, `echinodorus-digital-art`, `echinodorus-dschungelstar-nr-1`, `echinodorus-europa`, `echinodorus-fantastic-color`, `echinodorus-foxtail`, `echinodorus-frans-stoffels`, `echinodorus-green-flame`, `echinodorus-harbich-red`, `echinodorus-harbich`, `aquarius-horizontalis`, `echinodorus-hot-pepper`, `echinodorus-indian-red`, `echinodorus-x-maculatus-leopard`, `echinodorus-x-maculatus`, `echinodorus-oriental`, `echinodorus-ozelot-green`, `aquarius-palifolius`, `echinodorus-rainers-felix`, `echinodorus-rainers-kitty`, `echinodorus-red-beauty`, `echinodorus-red-devil`, `echinodorus-red-special`, `echinodorus-regine-hildebrandt`, `echinodorus-rote-zora`, `echinodorus-roter-oktober`, `echinodorus-roter-pirat`, `echinodorus-rubin-narrow-leaf`, `echinodorus-sankt-elmsfeuer`, `echinodorus-smaragd`, `echinodorus-spidernet`, `echinodorus-tanzende-feuerfeder`, `pontederia-azurea`, `eichhornia-diversifolia`, `eichhornia-natans`, `elatine-gratioloides`, `elatine-triandra`, `eleocharis-fluctuans`, `eleocharis-xingu`, `elodea-nuttallii`, `fissidens-crispulus`, `fissidens-splachnobryoides`, `gratiola-officinalis`, `gymnocoronis-spilanthoides`, `helanthium-angustifolius-mini`, `helanthium-tenellum-parvulum`, `hemianthus-amano-pearl-grass`, `heteroscyphus-zollingeri`, `hydrilla-verticillata`, `hydrocotyle-vulgaris`, `hydropogonella-gymnostoma`, `hydrotriche-hottoniiflora`, `hygrophila-balsamica`, `hygrophila-corymbosa-angustifolia`, `hygrophila-corymbosa-aroma`, `hygrophila-corymbosa-red`, `hygrophila-difformis-wei-green`, `hygrophila-polysperma-big-leaf`, `hygroryza-aristata`, `hymenasplenium-obscurum`, `hyophila-involuta`, `mini-taiwan-moss`, `lagarosiphon-madagascariensis`, `lagarosiphon-major`, `lagenandra-ovata`, `spirodela-punctata`, `lemna`, `lemna-trisulca`, `lilaeopsis-carolinensis`, `lilaeopsis-macloviana`, `lilaeopsis-novae-zelandiae`, `limnophila-indica`, `limnophila-sulawesi`, `lindernia-grandiflora`, `ludwigia-helminthorrhiza`, `ludwigia-inclinata-green`, `ludwigia-inclinata-curly`, `ludwigia-palustris-x-repens`, `ludwigia-repens-x-arcuata`, `ludwigia-repens-mesakana`, `marsilea-angustifolia`, `marsilea-quadrifolia`, `marsilea-spp`, `mayaca-sellowiana`, `mayaca-santarem-red`, `java-fern-orange-narrow`, `java-fern-red`, `java-fern-short-narrow-leaf`, `java-fern-taiwan`, `java-fern-tropica`, `myriophyllum-aquaticum-green`, `myriophyllum-heterophyllum`, `myriophyllum-mezianum`, `myriophyllum-rubricaule`, `myriophyllum-spicatum`, `myriophyllum-tetrandrum`, `myriophyllum-ussuriense`, `najas-madagascariensis`, `najas-roraima`, `nechamandra-alternifolia-angustifolia`, `nuphar-japonica`, `nymphaea-x-daubenyana`, `nymphaea-nouchali-sri-lanka`, `nymphaea-pubescens`, `nymphoides-ezannoi`, `nymphoides-indica`, `nymphoides-thunbergiana`, `oldenlandia`, `ottelia-alismoides`, `ottelia-ulvifolia`, `philonotis-hastata`, `physostegia-purpurea`, `pogostemon-sampsonii`, `pogostemon-e-401`, `potamogeton-dentatus`, `potamogeton-perfoliatus`, `potamogeton-wrightii`, `ranunculus-limosella`, `riccardia`, `riccia-rhenana`, `rotala-hippuris`, `rotala-macrandra-butterfly`, `rotala-macrandra-green-narrow-leaf`, `rotala-macrandra-green`, `rotala-macrandra-mini-type-2`, `rotala-macrandra-narrow-leaf`, `rotala-mexicana-araguaia`, `rotala-enie`, `salvinia-cucullata`, `salvinia-molesta`, `salvinia-oblongifolia`, `saururus-chinensis`, `syngonanthus-inundatus`, `taxiphyllum-taxirameum`, `utricularia-aurea`, `utricularia-vulgaris`, `utricularia-gibba`, `utricularia-inflexa`, `utricularia-stellaris`, `vallisneria-mini-twister`, `vallisneria-australis-curly`, `vallisneria-australis-marmor`, `vallisneria-australis`, `vallisneria-caulescens`, `vallisneria-densiserrulata`, `vallisneria-neotropicalis`, `erect-moss`, `anchor-moss`, `creeping-moss`, `vesicularia-triangelmoos`, `aquarius-cordifolius-fluitans`, `ludwigia-palustris-green`, `macodes-petola`, `helanthium-tenellum-green`, `macodes-silver-mine`, `hygrophila-odora-difformis`, `cryptocoryne-undulata-broad-leaf`, `cryptocoryne-x-willisii`, `hygrophila-polysperma-white`, `macodes-skeleton`, `microsorum`, `ludwigia-polycarpa`, `hygrophila-corymbosa-thailand`, `hydrocotyle-sibthorpioides-variegata`, `alternanthera-reineckii-cardinalis`, `fissidens-fontanus-grande`, `lobelia-cardinalis-wavy`, `ludwigia-lacustris`, `bucephalandra-motleyana-red`, `floscopa-glomerata`, `fissidens-vietnam`, `vallisneria-rubra`, `java-fern-taiwan-narrow`, `anubias-nana-bolang`, `cryptocoryne-wendtii-compact`, `java-fern-greens`, `bucephalandra-aqua-artica`, `ceratophyllum-demersum-foxtail`, `anubias-nana-pangolino-green-tea`, `aquarius-uruguayensis-rataj`, `bucephalandra-antyovani`, `hygrophila-lancea-chai`, `cryptocoryne-wendtii-affinis-red`, `rotala-rotundifolia-myanmar`, `hygrophila-pinnatifida-uk`, `bucephalandra-serimbu-brown`, `anubias-nana-mini`, `callicostella-pancuraji`, `hygrophila-brown`, `anubias-nana-pangolino`, `rotala-rotundifolia-shimoga`, `helanthium-tenellum-madeira`, `nymphoides-flaccida`, `eriocaulon-polaris`, `anubias-barteri-compact`, `bucephalandra-bronze-tricolor`, `bucephalandra-melawi-fine-edge`, `limnophila-aromatica-wavy`, `echinodorus-ipica`, `nymphaea-gardneriana-santarem`, `taxiphyllum-giant`, `java-fern-latifolius`, `anubias-nana-green-white`, `hygrophila-green-olive`, `hygrophila-serpyllum`, `rotala-cambodia`, `cryptocoryne-spiralis-cooksche-form`, `riccia-fluitans-broad`, `lagenandra-nairii`, `anubias-glabra-variegated`, `bucephalandra-aragon`, `echinodorus-hadi-red-pearl`, `ammannia-multiflora`, `cryptocoryne-nurii-rosen-maiden`, `limnophila-wilsonii`, `anubias-glabra-small-leaf`, `vesicularia-tortoise`, `rotala-rotundifolia-laos`, `bucephalandra-catarina`, `hygrophila-corymbosa-stricta-green`, `anubias-nana-aquaflora-pangolino`, `bucephalandra-theia-green`, `rotala-rotundifolia-hong-kong`, `cabomba-palaeformis-rio-dulce`, `persicaria-pak-chong`, `eriocaulon-feather-duster`, `eriocaulon-breviscapum`, `rotala-sahyadrica`, `java-fern-green-gnome`, `ludwigia-inclinata-meta`, `bucephalandra-blue-green`, `lysimachia-parvifolia`, `lagenandra-keralensis`, `fontinalis-nord-thailand`, `cryptocoryne-wendtii-indonesia`, `hygrophila-triflora`, `lagenandra-meeboldii-green`, `bucephalandra-velvet-tricolor`, `ludwigia-marilia`, `hydrocotyle-tripartita-mini-variegated`, `rotala-rotundifolia-periya`, `anubias-nana-jade`, `cryptocoryne-wendtii-rubella`, `echinodorus-dschungelstar-nr-3-python`, `bucephalandra-filiformis`, `echinodorus-red-chili`, `samolus-valerandi-red`, `rotala-rotundifolia-assam`, `ludwigia-inclinata-twister`, `taxiphyllum-ferriei-weeping`, `anubias-nana-chili`, `cryptocoryne-wendtii-brown-indo`, `isoetes-lacustris`, `anubias-barteri-king`, `helanthium-tenellum-micro`, `bucephalandra-white`, `bucephalandra-shine-blue`, `bucephalandra-red-central`, `bucephalandra-pandora-queen`, `bucephalandra-maestro-blue`, `bucephalandra-kedagang-brown-long`, `bucephalandra-dark-velvet`, `bucephalandra-dark-phantom`, `bucephalandra-alamanda`, `cryptocoryne-balansae-pink`, `cryptocoryne-spiralis-nari`, `bucephalandra-white-jadite`, `bucephalandra-fairy-sparkle`, `bucephalandra-dark-sky`, `bucephalandra-little-dagger`, `bucephalandra-neo`, `staurogyne-repens-variegated`, `bucephalandra-artemis`, `cryptocoryne-striolata`, `echinodorus-ozelot-red`, `echinodorus-impai`, `echinodorus-jaguar`, `bucephalandra-sanggau`, `hygrophila-lancea-araguaia-sp-chai`, `eriocaulon-quinquangulare-red`, `anubias-nana-ovalis`, `bucephalandra-nanga-pinoh`, `bucephalandra-nanga-pinoh-tangerine`, `bucephalandra-freya`, `bucephalandra-cascade-king`, `anubias-barteri-var-broad-white`, `hydrocleys-nymphoides`, `java-fern-windelov-hybrid`, `echinodorus-ozelot-narrow-mini`, `bucephalandra-pearl-grey`, `elodea-najas`, `bacopa-monnieri-platinum`, `bucephalandra-mini-dark-needle`, `anubias-nana-peacock`, `bucephalandra-sekadau-bukit-betung`, `persicaria-hydropiper`, `myriophyllum-elatinoides-snowflake`, `cryptocoryne-spiralis-jwala`, `bucephalandra-aurora`, `bucephalandra-motleyana-red-under-leaf`, `alternanthera-amabilis-tricolor`, `bucephalandra-grappa-red`, `bucephalandra-velvet`, `anubias-barteri-var-round`, `bucephalandra-pygmy`, `cryptocoryne-thwaitesii-kirindoya-brown`, `bucephalandra-sekadau-giant-blue`, `cryptocoryne-spiralis-tiger`, `anubias-barteri-var-emerald-bloom`, `bucephalandra-brownie-phoenix`, `eriocaulon-buergerianum`, `rotala-manipurensis`, `hygrophila-pogonocalyx`, `bucephalandra-sanggau-mini-wavy`, `homalomena-broad-sekadau-south`, `homalomena-sekadau-south`, `homalomena-broad-cuneate-red-stem`, `cryptocoryne-schulzei`, `ophiopogon-pusillus`, `josefia-intricata`, `schismatoglottis-mamasa`, `homalomena-sub-hasei`, `homalomena-samurai`, `homalomena-jambi`, `aridarum-nakamotoi`, `java-fern-soft`, `rotala-araguaia-red-cross`, `pogostemon-helferi-platinum`, `bucephalandra-kedagang-mini-round`, `bucephalandra-green-broad-leaf`, `bucephalandra-brownie-adinda`, `anubias-nana-tropica`, `hygrophila-angustifolia-rubra`, `anubias-heterophylla-supernova`, `cryptocoryne-undulata-hybrid`, `echinodorus-yellow-sun`, `micranthemum-tweediei-pearl-white`, `cryptocoryne-wendtii-sindoor`, `bucephalandra-mini-coin`, `bucephalandra-kir-royale`, `bucephalandra-starglitz`, `bucephalandra-kedagang-mini`, `bucephalandra-velvet-3-color`, `echinodorus-red-wild-grass`, `echinodorus-iguazu`, `echinodorus-red-phoenix`, `echinodorus-chocolate-marble`, `pogostemon-stellatus-dassen`, `anubias-minima-on-christmas-moss-fiber-mat`, `bucephalandra-bronze-red`, `helanthium-tenellum-broad-leaf`, `ophiopogon-japonicus-green`, `vallisneria-spiralis-leopard`, `vallisneria-contortionist`, `scrophulariaceae`, `rotala-fujian`, `rotala-narrow-leaf-red`, `rotala-macrandra-mini-red`, `rotala-rotundifolia-platinum`, `rotala-macrandra-yellow`, `rotala-rotundifolia-red`, `potamogeton-crispus`, `pogostemon-helferi-downoi-red`, `rotala-coin-leaf`, `rotala-bossii`, `bucephalandra-red-blade`, `hygrophila-corymbosa-variegated`, `piptospatha-ridleyi`, `lilaeopsis-novaezelandiae`, `vesicularia-mini`, `lobelia-cardinalis-gigantea`, `ludwigia-inclinata-crystal`, `ludwigia-pink`, `limnophila-belem`, `java-fern-windelov-twisted`, `bucephalandra-kedagang-round`, `java-fern-gold-sparkle`, `java-fern-coral`, `java-fern-fishtail`, `java-fern-philippine-mini`, `java-fern-flaming`, `java-fern-trident-mini`, `java-fern-narrow-mini`, `java-fern-sunrise`, `java-fern-black-forest`, `java-fern-kiat`, `hydrocotyle-leucocephala-variegated`, `hygrophila-difformis-water-wisteria`, `homalomena-silver`, `homalomena-insignis`, `homalomena-humilis`, `glossostigma-elatinoides-platinum`, `aquarius-uruguayensis-variegated`, `echinodorus-yeni`, `aquarius-horizontalis-variegated`, `echinodorus-fancy-twist`, `helanthium-quadricostatus`, `echinodorus-bleheri-mother`, `echinodorus-magdalenensis`, `echinodorus-grandifolius`, `echinodorus-peruensis`, `aquarius-horizontalis-mini`, `cryptocoryne-yujii`, `cryptocoryne-wendtii-pink-flamingo`, `cryptocoryne-parva-mini`, `cryptocoryne-sri-lanka`, `cryptocoryne-silver-queen`, `cryptocoryne-ferruginea-sekadauensis`, `cryptocoryne-axelrodi`, `bucephalandra-sintang-green`, `bucephalandra-titan`, `bucephalandra-rainbow-marble`, `bucephalandra-variegated-marble`, `ceratopteris-siliquosa`, `bucephalandra-super-mini-catherinae`, `bucephalandra-thick-brown`, `bucephalandra-red-cherry`, `bucephalandra-sexy-pink`, `bucephalandra-rainbow-frost`, `bucephalandra-green-godzilla`, `bucephalandra-kayu-lapis`, `bucephalandra-kedagang-japan`, `bucephalandra-kedagang-green-long`, `bucephalandra-pink-lady`, `bucephalandra-magnum-blue`, `bucephalandra-peacock`, `bucephalandra-melawi-blue`, `bucephalandra-purple-adonis`, `bucephalandra-kishii-green-skeleton-king`, `bucephalandra-hades`, `bucephalandra-purple-blue`, `bucephalandra-krivbass`, `bucephalandra-brownie-phoenix-brown`, `bucephalandra-flamingo`, `bucephalandra-dark-green-wavy`, `bucephalandra-brownie-jade`, `bucephalandra-motleyana-giant`, `bucephalandra-catherinae-green`, `bucephalandra-brownie-hermes`, `bucephalandra-brownie-phantom`, `bucephalandra-kishii-dark-skeleton-king`, `bucephalandra-brownie-sugar`, `bucephalandra-deep-purple`, `bucephalandra-boyan-mini-narrow`, `bucephalandra-apple-leaf`, `bucephalandra-biblis-blue-sky`, `bucephalandra-broad-wavy`, `bucephalandra-arrogant-blue`, `bucephalandra-brownie-blue`, `bucephalandra-goliath`, `bucephalandra-brownie-firebird`, `bucephalandra-black-tears`, `bucephalandra-brownie-athena`, `bucephalandra-belindae`, `bucephalandra-brownie-brown`, `bucephalandra-black-mist`, `anubias-nana-white-rose`, `aridarum-caulescens-white-fang`, `bacopa-amplexicaulis`, `bacopa-monnieri-variegatus`, `aridarum-narrow`, `bolbitis-spp`, `aridarum-caulescens-sabertooth`, `anubias-barteri-spear-leaf`, `anubias-nana-petite-white`, `anubias-short-and-sharp`, `anubias-nana-stardust`, `anubias-barteri-nana-on-stone`, `anubias-nana-long-wavy`, `anubias-nana-jungle-star`, `anubias-nana-giant-stardust`, `anubias-glabra-dragon-claw`, `anubias-nana-chili-mini`, `anubias-nana-chili-jalapeno`, `anubias-barteri-var-petite-round`, `anubias-glabra-minima-variegated`, `anubias-barteri-var-gabon`, `anubias-barteri-wrinkle-leaf`, `anubias-barteri-striped`, `anubias-barteri-dark-angel`, `anubias-barteri-gigantea`, `anubias-barteri-var-butterfly`, `alternanthera-red-broad-leaf`, `alternanthera-reineckii-variegatus`, `alternanthera-reineckii-lila`, `alternanthera-reineckii-rosaefolia-mini`, `alternanthera-bettzickiana-green`, `alternanthera-bettzickiana-red`, `alternanthera-reineckii-bronze`, `ammannia-towuti`, `bucephalandra-pygmaea`, `chladophora-aegagropila`, `acorus-variegatus`, `cabomba-pulcherrima`.

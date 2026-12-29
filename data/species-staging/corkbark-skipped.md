# Corkbark staging: skipped candidates

Staged: **1133** new entries in `corkbark.json` (Snake 181, Lizard 263, Gecko 153, Chameleon 65, Turtle 108, Tortoise 21, Frog 251, Salamander 79, Caecilian 12).
Skipped: **115** of the 1248 hobby names on the candidate list. Each is listed below with the reason.

## How the staged entries were made (read before merging)

- No care page for these species could be fetched from the allowed care sites: ReptiFiles, Reptiles Magazine, Josh's Frogs, Tortoise Trust, Reptile Centre, Backwater Reptiles and LiveAquaria. AmphibiaWeb (Cloudflare check) and LLLReptile (403) were unreachable.
- Each entry therefore follows the guide's own pattern for entries with no care page (for example `yellow-headed-day-gecko`): husbandry values come from the closest relative already in the guide. **Every husbandry field, plus `len`, `life`, `diet` and `hab`, is listed in `unc`**, so the app shows them as "About …". `prey` is copied for snakes but isn't in `unc`, because `test1100` allows only real `unc` fields.
- `len` is a per-species adult range in the template's `lenU`, and it is in `unc`.
- `src` for reptiles is the Reptile Database page (`rdb:genus=…&species=…`), checked to resolve to that valid name. Where a Wikipedia article exists, `src` also has `wp:Title`, using the exact title after redirects. Amphibians have Wikipedia (every page was fetched, and candidates with no page were skipped). 51 amphibians also cite a Josh's Frogs or Backwater Reptiles listing or care sheet that names the species, matched by the scientific name on the page (`jf:sp/…`, `jf:care-sheet/…`, `bw:frogs/…`, `bw:toads/…`, `bw:newts/…`, `bw:salamanders/…`).
- `temp` comes from the relative. `note` is the relative's note when that note is general; where it was about one species, it was rewritten as a general note. Specialist feeders (eggs, snails, ants, lizards, snakes) have their own `diet` and `note`, and `lvl` is set to Advanced where they are hard to feed.
- Species much bigger than their template take a larger relative's enclosure (for example Masticophis, Hydrodynastes, Staurotypus and Abronia).
- `n` is the usual English or hobby name. 272 of the names don't appear word for word on the Reptile Database or Wikipedia page; most are patronym or locality names in the guide's style, such as "Koch's Giant Day Gecko". `sci` is the authoritative key.
- `checked` is "2026-12" and there is no `inc`. Ids, names, scientific names and synonyms are unique against the guide and each other (compared without case, accents or punctuation), so `match()` never sees a tie.
- Validation: every entry passes the rules in `test1020` and `test1100` (keys, enums, Title Case, ranges in °F, inches and %RH, `unc` field names) and `G.sources()` resolves every `src`. After merging into a scratch copy of the repo, the guide tests pass, including `test1020`, `test1100` (more than 75% of entries with 2+ sources) and `test1390`. The only failures are tests with hard-coded counts, which need their numbers bumped at merge: `test1280`, `test1311` and `test1102` for Corkbark, and `test1120` (springtail count) and `test1122` (entry, approximate and Josh's Frogs counts) for Leaflitter.

## Merge notes

- Josh's Frogs care sheets exist for `ventrimaculata-poison-frog`, `tiger-striped-leaf-frog`, `colorado-river-toad` and `dwarf-surinam-toad`, and they are cited in `src`. Their values are still marked "About" (taken from relatives), so they're good candidates for firming up later.
- Suggested synonyms for existing entries: add "Gekko ulikovskii" to `golden-gecko` (the Reptile Database lists it as a synonym of G. badenii). Add "Leiopython biakensis", "Leiopython meridionalis" and "Leiopython hoserae" to `white-lipped-python` (the Reptile Database lumps them in).
- `fischers-chameleon` is Kinyongia multituberculata, which is sold as "Fischer's". The true Kinyongia fischeri is staged as `nguru-blade-horned-chameleon`.
- `taiwan-beauty-snake` uses Orthriophis taeniurus, but the Reptile Database now uses Elaphe taeniura. The staged cave and Yunnan beauty snakes use Elaphe taeniura ridleyi and yunnanensis.
- Fox snakes: `fox-snake` is Pantherophis vulpinus, with gloydi as a synonym per the Reptile Database. `ramspotts-fox-snake` is P. ramspotti ("Western Fox Snake").
- Several staged species are recent splits whose Reptile Database synonym lists include an existing entry's name. Examples: Agama lionotus and A. agama, Anolis porcatus and A. carolinensis, Gopherus morafkai and G. agassizii, Graptemys ouachitensis and G. pseudogeographica. They are separate valid species. Check that the existing entries' `syn` lists don't claim them.

## Already in the guide (skipped)

- *Varanus ornatus*: already the guide's `nile-monitor`
- *Physignathus cocincinus*: already the guide's `chinese-water-dragon`
- *Sceloporus serrifer*: already the guide's `blue-spiny-lizard`
- *Ouroborus cataphractus*: already the guide's `armadillo-girdled-lizard`
- *Riopa fernandi*: already the guide's `fire-skink`
- *Lamprolepis smaragdina*: already the guide's `emerald-tree-skink`
- *Corucia zebrata*: already the guide's `solomon-island-skink`
- *Morelia azurea*: already the guide's `green-tree-python`
- *Corallus batesii*: already the guide's `emerald-tree-boa`
- *Lichanura orcutti*: already the guide's `rosy-boa`
- *Lampropeltis triangulum syspila*: already the guide's `eastern-milk-snake`
- *Thamnophis sauritus*: already the guide's `eastern-ribbon-snake`
- *Boaedon fuliginosus*: already the guide's `african-house-snake`
- *Chelus orinocensis*: already the guide's `mata-mata`
- *Nyctimystes infrafrenatus*: already the guide's `white-lipped-tree-frog`
- *Ranoidea caerulea*: already the guide's `whites-tree-frog`
- *Phelsuma madagascariensis*: covered by existing giant-day-gecko (lists Madagascar Day Gecko)
- *Liasis savuensis*: covered by existing water-python (lists Savu Python and L. mackloti savuensis)
- *Charina umbratica*: covered by existing rubber-boa (lists Southern Rubber Boa)
- *Lampropeltis polyzona campbelli*: covered by existing pueblan-milk-snake (lists Campbell's Milk Snake)
- *Pantherophis slowinskii*: covered by existing great-plains-rat-snake (lists Slowinski's Corn Snake)
- *Chrysemys dorsalis*: covered by existing painted-turtle (lists Southern Painted Turtle)
- *Terrapene ornata luteola*: covered by existing ornate-box-turtle (lists Desert Box Turtle)
- *Hyla chrysoscelis*: covered by existing gray-tree-frog (lists Cope's Gray Tree Frog)
- *Nyctixalus pictus* (Cinnamon Frog): already in guide as painted-bug-eyed-frog

## Invalid, lumped, extinct or unconfirmed names (skipped, not guessed)

- *Phelsuma edwardnewtoni* (Rodrigues Day Gecko): extinct (no living animals in the trade)
- *Gekko ulikovskii* (Golden Green Gecko): Reptile Database lists it as a synonym of Gekko badenii (already in the guide as golden-gecko; suggest adding the synonym)
- *Goniurosaurus kadoorieorum* (Kadoorie's Cave Gecko): not found in the Reptile Database under this name
- *Varanus auffenbergi* (Peacock Monitor): not found in the Reptile Database (current name unclear; not guessed)
- *Varanus baritji* (Black-spotted Ridge-tailed Monitor): not found in the Reptile Database (current name unclear; not guessed)
- *Lygosoma punctata* (Spotted Supple Skink): not found in the Reptile Database under this or the -um spelling
- *Furcifer lateralis major* (Giant Carpet Chameleon): not a recognized subspecies (Reptile Database); covered by carpet-chameleon
- *Leiopython biakensis* (Biak White-lipped Python): Reptile Database lumps it in Leiopython albertisii (already in the guide as white-lipped-python)
- *Leiopython meridionalis* (Southern White-lipped Python): Reptile Database lumps it in Leiopython albertisii (already in the guide as white-lipped-python)
- *Leiopython hoserae* (Hoser's White-lipped Python): Reptile Database lumps it in Leiopython albertisii (already in the guide as white-lipped-python)
- *Eryx tataricus* (Tartar Sand Boa): Reptile Database lists it as Eryx miliaris tataricus (folded into the new desert-sand-boa entry as a synonym)
- *Lampropeltis multifasciata* (Coast Mountain Kingsnake): Reptile Database lumps it in Lampropeltis zonata (new entry california-mountain-kingsnake carries the name)
- *Lampropeltis meansi* (Apalachicola Kingsnake): Reptile Database lumps it in Lampropeltis getula (already in the guide as eastern-kingsnake)
- *Pantherophis gloydi* (Eastern Fox Snake): Reptile Database lumps it in Pantherophis vulpinus (new entry fox-snake carries the name)
- *Orthriophis hodgsoni* (Hodgson's Rat Snake): not found in the Reptile Database under this or the -ii spelling
- *Erpeton tentaculatum* (Tentacled Snake): fully aquatic snake; no aquatic snake in the guide to take water temperatures from, and none on the allowed care sites
- *Pseudemys concinna floridana* (Coastal Plain Cooter): not a recognized subspecies (Reptile Database); covered by river-cooter / peninsula-cooter
- *Testudo marginata weissingeri* (Dwarf Marginated Tortoise): not a recognized subspecies (Reptile Database lists Dwarf Marginated Tortoise under T. marginata); covered by marginated-tortoise
- *Stigmochelys pardalis babcocki* (Tropical Leopard Tortoise): not a recognized subspecies (Reptile Database); covered by leopard-tortoise
- *Hypselotriton wolterstorffi* (Yunnan Lake Newt): extinct (Yunnan lake newt); animals sold under this name are other Cynops

## Out of scope (skipped)

- *Rhacodactylus leachianus henkeli* (Henkel's Leachianus): trade-name locality or line, not a taxon
- *Varanus bitatawa* (Northern Sierra Madre Forest Monitor): not in the pet trade (known from very few specimens)
- *Varanus komodoensis* (Komodo Dragon): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Smaug giganteus* (Sungazer): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Cyclura lewisi* (Blue Iguana): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Iguana delicatissima* (Lesser Antillean Iguana): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Brachylophus fasciatus* (Fiji Banded Iguana): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Lampropeltis triangulum hondurensis tangerine* (Tangerine Honduran Milk Snake): trade-name locality or line, not a taxon
- *Lampropeltis splendida sonoran* (Sonoran Desert Kingsnake): not in the pet trade in practice (no captive-care or seller page on the allowed sites)
- *Lampropeltis getula sticticeps* (Outer Banks Kingsnake): not in the pet trade in practice (no captive-care or seller page on the allowed sites)
- *Cuora trifasciata* (Golden Coin Turtle): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Cuora mccordi* (McCord's Box Turtle): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Cuora zhoui* (Zhou's Box Turtle): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Cuora pani* (Pan's Box Turtle): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Dermatemys mawii* (Central American River Turtle): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Gopherus flavomarginatus* (Bolson Tortoise): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Gopherus polyphemus* (Gopher Tortoise): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Pyxis arachnoides* (Spider Tortoise): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Chelonoidis niger* (Galápagos Tortoise): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Dendrobates tinctorius 'Citronella'* (Citronella Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'Powder Blue'* (Powder Blue Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'Cobalt'* (Cobalt Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'Yellowback'* (Yellowback Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'Bakhuis'* (Bakhuis Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'Alanis'* (Alanis Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'Patricia'* (Patricia Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'Oyapok'* (Oyapok Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'Matecho'* (Matecho Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'Nikita'* (Nikita Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'Regina'* (Regina Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'Brazilian Yellowhead'* (Brazilian Yellowhead Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'New River'* (New River Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates tinctorius 'Robertus'* (Robertus Dyeing Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates auratus 'Super Blue'* (Super Blue Auratus): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates auratus 'Costa Rican Green'* (Costa Rican Green Auratus): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates auratus 'Blue and Bronze'* (Blue And Bronze Auratus): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates auratus 'Microspot'* (Microspot Auratus): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates auratus 'Campana'* (Campana Auratus): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates auratus 'Pena Blanca'* (Pena Blanca Auratus): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates leucomelas 'Banded'* (Banded Leucomelas): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Dendrobates leucomelas 'Fine Spot'* (Fine Spot Leucomelas): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Oophaga pumilio 'Bastimentos'* (Bastimentos Strawberry Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Oophaga pumilio 'Cristobal'* (Cristobal Strawberry Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Oophaga pumilio 'Blue Jeans'* (Blue Jeans Strawberry Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Oophaga pumilio 'Isla Colon'* (Isla Colon Strawberry Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Oophaga pumilio 'Almirante'* (Almirante Strawberry Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Oophaga pumilio 'Escudo'* (Escudo Strawberry Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Ranitomeya imitator 'Varadero'* (Varadero Mimic Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Ranitomeya imitator 'Tarapoto'* (Tarapoto Mimic Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Ranitomeya imitator 'Intermedius'* (Intermedius Mimic Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Ranitomeya imitator 'Chazuta'* (Chazuta Mimic Poison Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Ranitomeya variabilis 'Southern'* (Southern Variabilis): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Phyllobates terribilis 'Orange'* (Orange Terribilis): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Phyllobates terribilis 'Mint'* (Mint Terribilis): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Mantella aurantiaca 'Red'* (Red Golden Mantella): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Atelopus zeteki* (Panamanian Golden Frog): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Conraua crassipes* (Buea Smalltongue Frog): not in the pet trade in practice (no captive-care or seller page on the allowed sites)
- *Leptodactylus fallax* (Mountain Chicken): critically endangered or legally protected (CITES I or national law); not in the general pet trade
- *Lepidobatrachus laevis 'Albino'* (Albino Budgett's Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Ceratophrys cranwelli 'Albino'* (Albino Pacman Frog): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Ceratophrys cranwelli x cornuta* (Fantasy Pacman Frog): hybrid
- *Ambystoma mexicanum 'Leucistic'* (Leucistic Axolotl): color morph or locale; the guide has one entry per species and does not model locales or morphs
- *Mertensiella caucasica* (Caucasian Salamander): not in the pet trade in practice (no captive-care or seller page on the allowed sites)
- *Lyciasalamandra luschani* (Luschan's Salamander): not in the pet trade in practice (no captive-care or seller page on the allowed sites)
- *Hynobius retardatus* (Hokkaido Salamander): not in the pet trade in practice (no captive-care or seller page on the allowed sites)
- *Onychodactylus japonicus* (Japanese Clawed Salamander): not in the pet trade in practice (no captive-care or seller page on the allowed sites)
- *Batrachuperus tibetanus* (Tibetan Stream Salamander): not in the pet trade in practice (no captive-care or seller page on the allowed sites)
- *Ranodon sibiricus* (Semirechensk Salamander): not in the pet trade in practice (no captive-care or seller page on the allowed sites)
- *Salamandrella keyserlingii* (Siberian Salamander): not in the pet trade in practice (no captive-care or seller page on the allowed sites)
- *Dicamptodon tenebrosus* (Coastal Giant Salamander): not in the pet trade in practice (no captive-care or seller page on the allowed sites)
- Front-fanged venomous snakes (vipers, elapids) and Heloderma were never put on the candidate list, because the guide has no venomous species. Rear-fanged colubrids are staged with a "mildly venomous, avoid letting it chew" note, as the guide does for hognoses.

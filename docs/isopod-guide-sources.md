# Isopod species guide: sources and method

`apps/isopod/src/isoguide-data.js` v2 (171 entries: 82 species, 84 morphs, 5 springtail cultures) was checked
in December 2026. Each entry's `src` keys point into `ISOPOD_GUIDE_SRC` at the end of the data file; the app shows them as
"Sources: … · Checked Dec 2026". Values are paraphrased, never copied. What changed from v1: `docs/isopod-guide-v2.md`.

## Method
- Taxonomy and adult size: Wikipedia (and the references it cites), plus the 2025 Merulanella revision for Ardentiella.
- Care values (moisture, temperature, ventilation, breeding, temperament, price): US breeder and shop care sheets and
  listings, read through web-search results (most shop sites can't be opened directly from the research machine), with
  European shops only as a second source. Ranges are where sources overlap; when they disagree the field is in `unc`
  (the app says "About").
- An entry with fewer than two sources keeps conservative genus-level values, lists them in `unc` and says so in `approx`.
- Morphs inherit their species' care; a morph's own sources show it is a real, sold line and how US sellers name it.
- Ranges are the comfortable keeping range in °F, sizes are adult length in inches, prices are US starter-culture tiers.

## v2.1 check (December 2026)
- Josh's Frogs product pages (care notes and 10-count prices) and its care sheets (`/care-sheet/caring-for-isopods`,
  `microfauna-part-i`, `microfauna-part-ii`) were read directly, plus Wikipedia. Josh's Frogs counts as one source however
  many of its pages agree; a field leaves `unc` only when it and another source agree. Reptiles Magazine has no isopod
  articles. Report: the v2.1 section of `docs/isopod-guide-v2.md`.

## Rules the data follows (unchanged from v1)
- Every bin keeps a moisture gradient; dry = mostly dry with one damp corner, medium = about half, humid = mostly damp.
- Brood sizes only where a source gives one, always shown as "About". Prices always say "Varies".
- Ids never change (colonies link by id); renamed species keep their old names as aliases.

## Sources (key → URL)

### Smug Bug (52)
- `smugbug1` https://www.smug-bug.com/available-animals/Porcellio-scaber-Piebald-p218577580
- `smugbug2` https://www.smug-bug.com/post/beginner-friendly-isopods
- `smugbug3` https://www.smug-bug.com/available-animals/Porcellio-bolivari-p154021017
- `smugbug4` https://www.smug-bug.com/available-animals/Porcellio-ornatus-High-yellow-p264498751
- `smugbug5` https://www.smug-bug.com/available-animals/Porcellio-ornatus-Witchs-Brew-p696958169
- `smugbug6` https://smug-bug.com/post/misconceptions-in-giant-isopod-care
- `smugbug7` https://www.smug-bug.com/available-animals/Porcellio-haasi-high-yellow-p145044079
- `smugbug8` https://www.smug-bug.com/available-animals/Porcellio-spinicornis-brickwork-isopod-p131686775
- `smugbug9` https://www.smug-bug.com/available-animals/Porcellio-magnificus-p192563762
- `smugbug10` https://smug-bug.com/available-animals/Porcellio-succinctus-p510650217
- `smugbug11` https://www.smug-bug.com/available-animals/Porcellio-spatulatus-p365739075
- `smugbug12` https://smug-bug.com/available-animals/Porcellio-echinatus-p511673251
- `smugbug13` https://www.smug-bug.com/post/vulgare-magic-potion-what-s-the-difference
- `smugbug14` https://www.smug-bug.com/available-animals/Armadillidium-vulgare-T-negative-albino-p161300492
- `smugbug15` https://www.smug-bug.com/available-animals/Armadillidium-vulgare-tangerine-p151812009
- `smugbug16` https://www.smug-bug.com/post/the-orange-mutation-in-different-isopod-species
- `smugbug17` https://smug-bug.com/available-animals/Armadillidium-vulgare-Sunset-p565746343
- `smugbug18` https://www.smug-bug.com/available-animals/Armadillidium-vulgare-Orange-dalmatian-p161295980
- `smugbug19` https://www.smug-bug.com/available-animals/Armadillidium-maculatum-Chocolate-p151741878
- `smugbug20` https://www.smug-bug.com/available-animals/Armadillidium-klugii-Pudding-p294904166
- `smugbug21` https://www.smug-bug.com/available-animals/Armadillidium-nasatum-Pearl-p138971051
- `smugbug22` https://www.smug-bug.com/available-animals/Armadillidium-cf-pallasii-formerly-frontisotre-p623043367
- `smugbug23` https://www.smug-bug.com/available-animals/Armadillidium-corcyraeum-p138963806
- `smugbug24` https://www.smug-bug.com/available-animals/Armadillidium-corcyraeum-Silver-p503658856
- `smugbug25` https://www.smug-bug.com/available-animals/Armadillidium-depressum-p151803012
- `smugbug26` https://www.smug-bug.com/available-animals/Armadillidium-depressum-Magic-Potion-p712110461
- `smugbug27` https://www.smug-bug.com/available-animals/Armadillidium-versicolor-Slovenia-p151857278
- `smugbug28` https://www.smug-bug.com/available-animals/Armadillidium-marmoratum-Marmorated-pill-isopod-p803919343
- `smugbug29` https://www.smug-bug.com/available-animals/Armadillidium-scaberrimum-Sandstone-formerly-A-omblae-p419806910
- `smugbug30` https://www.smug-bug.com/available-animals/Cubaris-murina-Florida-Orange-p504803019
- `smugbug31` https://www.smug-bug.com/available-animals/Cubaris-sp-Cappuccino-p418966370
- `smugbug32` https://www.smug-bug.com/available-animals/Venezillo-parvus-Kumquat-p382227070
- `smugbug33` https://www.smug-bug.com/available-animals/Venezillo-parvus-Lottery-ticket-p510792344
- `smugbug34` https://www.smug-bug.com/available-animals/Armadillo-officinalis-Orange-Crush-p804265509
- `smugbug35` https://www.smug-bug.com/available-animals/Cubaris-sp-Rubber-Ducky-Pink-p805226910
- `smugbug36` https://www.smug-bug.com/available-animals/Cubaris-sp-Red-tiger-stripes-p173932122
- `smugbug37` https://www.smug-bug.com/available-animals/Cubaris-sp-Pak-Chong-Red-p804837208
- `smugbug38` https://www.smug-bug.com/available-animals/Cubaris-sp-Blue-pigeon-p354924740
- `smugbug39` https://www.smug-bug.com/available-animals/Oniscus-asellus-Disco-Party-p509804219
- `smugbug40` https://www.smug-bug.com/available-animals/Trachelipus-rathkii-Rathkis-woodlouse-p136756477
- `smugbug41` https://www.smug-bug.com/available-animals/Trachelipus-caucasius-p510787570
- `smugbug42` https://smug-bug.com/available-animals/Agabiformius-lentus-p138963959
- `smugbug43` https://www.smug-bug.com/available-animals/Trichorhina-sp-Key-Largo-p151920270
- `smugbug44` https://www.smug-bug.com/available-animals/Nesodillo-arcangelii-Shiro-Utsuri-p565742339
- `smugbug45` https://www.smug-bug.com/available-animals/Nesodillo-arcangelii-Yeti-p354854462
- `smugbug46` https://www.smug-bug.com/available-animals/Nesodillo-arcangelii-Purple-Ghost-p804896860
- `smugbug47` https://www.smug-bug.com/available-animals/Sinodillo-sp-Vietnam-p225224269
- `smugbug48` https://www.smug-bug.com/available-animals/Spherillo-raffaelei-p814503545
- `smugbug49` https://www.smug-bug.com/available-animals/Cristarmadillidium-muricatum-Crystal-Pineapple-Isopod-p503911148
- `smugbug50` https://www.smug-bug.com/available-animals/Armadillo-officinalis-Red-p372961896
- `smugbug51` https://www.smug-bug.com/available-animals/Armadillo-officinalis-The-hissing-isopod-Israel-locale-p290928678
- `smugbug52` https://www.smug-bug.com/available-animals/Venezillo-sp-red-antennae-p589960790

### Exuvium (45)
- `exuvium1` https://exuvium.net/porcellio-scaber-dalmatian/
- `exuvium2` https://exuvium.net/porcellio-scaber-piebald-isopods-for-sale
- `exuvium3` https://exuvium.net/porcellio-laevis-caramel-isopods-for-sale
- `exuvium4` https://exuvium.net/porcellio-hoffmannseggii-ultra-white-antenna-hoffmannseggi-isopods-for-sale
- `exuvium5` https://exuvium.net/porcellio-bolivari/
- `exuvium6` https://exuvium.net/porcellio-isopods/
- `exuvium7` https://exuvium.net/porcellio-ornatus-witchs-brew-isopods-for-sale/
- `exuvium8` https://exuvium.net/porcellio-werneri-silverback-isopods-for-sale/
- `exuvium9` https://exuvium.net/porcellio-haasi-light-isopods-for-sale
- `exuvium10` https://exuvium.net/porcellio-haasi-high-yellow/
- `exuvium11` https://exuvium.net/porcellio-magnificus-isopods-for-sale/
- `exuvium12` https://exuvium.net/porcellio-flavomarginatus-isopods-for-sale
- `exuvium13` https://exuvium.net/porcellio-silvestrii
- `exuvium14` https://exuvium.net/porcellio-nicklesi-dark-white
- `exuvium15` https://exuvium.net/armadillidium-maculatum-chocolate
- `exuvium16` https://exuvium.net/armadillidium-gestroi
- `exuvium17` https://exuvium.net/armadillidium-espanyoli-marbleized-isopods-for-sale
- `exuvium18` https://exuvium.net/armadillidium-nasatum-peach-isopods-for-sale
- `exuvium19` https://exuvium.net/armadillidium-granulatum-lemon-isopods-for-sale
- `exuvium20` https://exuvium.net/armadillidium-depressum-magic-potion-isopods-for-sale
- `exuvium21` https://exuvium.net/armadillidium-scaberrimum
- `exuvium22` https://exuvium.net/cubaris-murina-glacier-whiteout-isopods-for-sale
- `exuvium23` https://exuvium.net/cubaris-murina-anemone-isopods-for-sale/
- `exuvium24` https://exuvium.net/cubaris-sp-amber-ducky-isopods-for-sale/
- `exuvium25` https://exuvium.net/cubaris-sp-mandarin-synonym/
- `exuvium26` https://exuvium.net/cubaris-spec-citrus-isopods-for-sale/
- `exuvium27` https://exuvium.net/cubaris-sp-lemon-blue-isopods-for-sale
- `exuvium28` https://exuvium.net/cubaris-sp-white-shark-isopods-for-sale
- `exuvium29` https://exuvium.net/armadillo-officinalis-tamarix/
- `exuvium30` https://exuvium.net/cubaris-pak-chong-isopods-for-sale/
- `exuvium31` https://exuvium.net/cubaris-spec-blue-pigeon-isopods-for-sale/
- `exuvium32` https://exuvium.net/oniscus-asellus
- `exuvium33` https://exuvium.net/oniscus-asellus-bc-maple-orange-isopods-for-sale/
- `exuvium34` https://exuvium.net/trachelipus-caucasius-isopods-for-sale
- `exuvium35` https://exuvium.net/agabiformius-lentus-morph-mix-isopods-for-sale/
- `exuvium36` https://exuvium.net/yuukianura-aphoruroides-orange-springtails-for-sale/
- `exuvium37` https://exuvium.net/nesodillo-arcangelii-shiro-utsuri
- `exuvium38` https://exuvium.net/nesodillo-arcangelii-purple-ghost-isopods-for-sale/
- `exuvium39` https://exuvium.net/merulanella-sp-ember-bee-isopods-for-sale
- `exuvium40` https://exuvium.net/merulanella-sp-red-diablo-isopods-for-sale
- `exuvium41` https://exuvium.net/laureola-durian-spiky-isopods-for-sale/
- `exuvium42` https://exuvium.net/spherillo-dream-isopods-for-sale-dryadillo-merulanella/
- `exuvium43` https://exuvium.net/spherillo-raffaelei-isopods-for-sale/
- `exuvium44` https://exuvium.net/cristarmadillidium-muricatum/
- `exuvium45` https://exuvium.net/armadillo-officinalis-israel-isopods-for-sale/

### Josh's Frogs (51)
- `joshsfrogs1` https://joshsfrogs.com/porcellio-scaber-lava-isopods-10-count.html
- `joshsfrogs2` https://joshsfrogs.com/sp/porcellio-scaber-koi-isopods-10-count-jfpodpskoi
- `joshsfrogs3` https://joshsfrogs.com/sp/porcellio-scaber-ghost-isopods-10-count-jfpodpsghost
- `joshsfrogs4` https://joshsfrogs.com/sp/porcellio-scaber-orange-dalmatian-isopods-10-count-jfodi921
- `joshsfrogs5` https://joshsfrogs.com/sp/porcellio-scaber-pied-isopods-10-count-jfpsp921
- `joshsfrogs6` https://joshsfrogs.com/sp/porcellio-scaber--orange-splash--isopods--10-count--jfpodpscaos
- `joshsfrogs7` https://training.joshsfrogs.com/sp/porcellio-scaber-orange-koi-isopods-10-count-jfpodpsorkoi
- `joshsfrogs8` https://joshsfrogs.com/sp/porcellio-scaber-giant-orange-isopods-10-count-jfc81516
- `joshsfrogs9` https://joshsfrogs.com/sp/porcellio-laevis--white--isopods--10-count--jfpodplaewhite
- `joshsfrogs10` https://joshsfrogs.com/sp/porcellio-laevis-laevis-orange-isopods-10-count-jfipli1121
- `joshsfrogs11` https://joshsfrogs.com/sp/porcellio-laevis-milkback-isopods-10-count-jfplmb921
- `joshsfrogs12` https://joshsfrogs.com/sp/porcellio-laevis-how-now-isopods-10-count-jfpodplhownow
- `joshsfrogs13` https://joshsfrogs.com/p/porcellio-dilatatus-giant-canyon-isopod-single-isopod-jfc81528
- `joshsfrogs14` https://joshsfrogs.com/sp/porcellio-dilatatus--rust--isopods--10-count--jfpodpdilrust
- `joshsfrogs15` https://joshsfrogs.com/care-sheet/microfauna-part-ii
- `joshsfrogs16` https://www.joshsfrogs.com/porcellio-ornatus-dark-south.html
- `joshsfrogs17` https://joshsfrogs.com/sp/armadillidium-vulgare-t-positive-albino-isopods-10-count-jfavtp921
- `joshsfrogs18` https://training.joshsfrogs.com/sp/armadillidium-vulgare-japanese-magic-potion-isopods-10-count-jfpodavuljap
- `joshsfrogs19` https://joshsfrogs.com/sp/armadillidium-vulgare-orange-vigor-isopods-10-count-jfavov1021
- `joshsfrogs20` https://joshsfrogs.com/sp/armadillidium-vulgare-t-negative-albino-isopods-10-count-jftnai921
- `joshsfrogs21` https://joshsfrogs.com/sp/armadillidium-vulgare-punta-cana-isopods-10-count-jfavpc921
- `joshsfrogs22` https://joshsfrogs.com/sp/armadillidium-vulgare-tangerine-isopods-10-count-jftan921
- `joshsfrogs23` https://joshsfrogs.com/sp/armadillidium-maculatum-chocolate-isopods-10-count-jfpodamchoc
- `joshsfrogs24` https://joshsfrogs.com/sp/armadillidium-klugii-pudding-isopods-10-count-jfpodakpudding
- `joshsfrogs25` https://joshsfrogs.com/sp/armadillidium-nasatum--orange--isopods--10-count--jfpodanasorange
- `joshsfrogs26` https://joshsfrogs.com/sp/cubaris-murina-little-sea-isopods-10-count-jfd58095
- `joshsfrogs27` https://joshsfrogs.com/sp/cubaris-murina-glacier-isopods-10-count-jfpodcmglacier
- `joshsfrogs28` https://joshsfrogs.com/sp/cubaris-murina--anemone-splash--isopods--10-count--jfpodcmuras
- `joshsfrogs29` https://joshsfrogs.com/sp/cubaris-sp---red-panda--isopods--10-count--jfpodcspredpanda
- `joshsfrogs30` https://joshsfrogs.com/care-sheet/caring-for-isopods
- `joshsfrogs31` https://joshsfrogs.com/sp/cubaris-sp---salmon--isopods--10-count--jfpodcsalmon
- `joshsfrogs32` https://joshsfrogs.com/sp/common-isopods-o-asellus-10-count-jfos921
- `joshsfrogs33` https://joshsfrogs.com/sp/o-asellus-mardi-gras-isopods-10-count-jfmg921
- `joshsfrogs34` https://joshsfrogs.com/sp/cylisticus-convexus-ukraine-pied-isopods-10-count-jfpodukpied
- `joshsfrogs35` https://joshsfrogs.com/sp/florida-fast-isopods-10-count-jfffi21
- `joshsfrogs36` https://joshsfrogs.com/sp/cubaris-sp---white-shark--isopods--10-count--jfpodwhiteshark
- `joshsfrogs37` https://joshsfrogs.com/sp/porcellio-scaber--lemonade--isopods--10-count--jfpodpscalem
- `joshsfrogs38` https://joshsfrogs.com/sp/p-spinicornis-brickwork-isopods-10-count-jfps921
- `joshsfrogs39` https://joshsfrogs.com/sp/porcellionides-pruinosus-white-out-isopods-10-count-jfwoi921
- `joshsfrogs40` https://joshsfrogs.com/sp/porcellionides-pruinosus-oreo-crumble-isopods-10-count-jfoci921
- `joshsfrogs41` https://joshsfrogs.com/sp/armadillidium-maculatum--german-yellow--isopods--10-count--jfpodamacgy
- `joshsfrogs42` https://joshsfrogs.com/sp/armadillidium-klugii--metro-mix--isopods--10-count--jfpodaklumet
- `joshsfrogs43` https://joshsfrogs.com/sp/porcellio-scaber--red-calico--isopods--10-count--jfpodpscarrc
- `joshsfrogs44` https://joshsfrogs.com/sp/porcellionides-pruinosus-orange-cream-isopods-10-count-jfppoc622
- `joshsfrogs45` https://joshsfrogs.com/sp/armadillidium-vulgare--american-magic-potion--isopods--10-count--jfpodavulamp
- `joshsfrogs46` https://joshsfrogs.com/sp/cubaris-sp---panda-king--isopods--10-count--jfpodcsppandaking
- `joshsfrogs47` https://joshsfrogs.com/sp/cubaris-sp---rubber-ducky--isopods--10-count--jfpodcspducky
- `joshsfrogs48` https://joshsfrogs.com/sp/porcellio-laevis--wild-type--isopods--10-count--jfpodplaewild
- `joshsfrogs49` https://joshsfrogs.com/sp/porcellio-laevis-dairy-cow-isopods-10-count-jfc81597
- `joshsfrogs50` https://joshsfrogs.com/sp/porcellionides-pruinosus-powder-orange-isopod-10-count-jfc81518
- `joshsfrogs51` https://joshsfrogs.com/sp/temperate-springtail-collembola-culture-8-oz-jfc81577

### Pangea (33)
- `pangea1` https://www.pangeareptile.com/products/porcellio-scaber-orange-isopods
- `pangea2` https://www.pangeareptile.com/collections/isopods/products/porcellio-scaber-calico-isopods
- `pangea3` https://www.pangeareptile.com/products/porcellio-scaber-spanish-orange-isopods
- `pangea4` https://www.pangeareptile.com/products/porcellio-scaber-ghost-isopods
- `pangea5` https://www.pangeareptile.com/products/porcellio-scaber-orange-dalmatian-isopods-10-pack
- `pangea6` https://www.pangeareptile.com/products/porcellio-laevis-milkback-isopods
- `pangea7` https://www.pangeareptile.com/products/porcellio-dilatatus-giant-canyon-isopods
- `pangea8` https://www.pangeareptile.com/products/porcellio-bolivari-isopods
- `pangea9` https://www.pangeareptile.com/products/armadillidium-vulgare-magic-potion-isopods-10-pack
- `pangea10` https://www.pangeareptile.com/products/armadillidium-vulgare-orange-vigor-isopods-10-pack
- `pangea11` https://www.pangeareptile.com/products/armadillidium-vulgare-saint-lucia-isopods-jelly-bean-isopods-copy
- `pangea12` https://www.pangeareptile.com/products/armadillidium-maculatum-zebra-isopods-10-pack
- `pangea13` https://www.pangeareptile.com/products/montenegro-clown-isopods-10-pack
- `pangea14` https://www.pangeareptile.com/products/armadillidium-klugii-dubrovnik-isopods-copy
- `pangea15` https://www.pangeareptile.com/products/granulated-isopods-10-pack
- `pangea16` https://www.pangeareptile.com/products/armadillidium-c-f-frontisotre-croatian-giants-isopods-10-pack
- `pangea17` https://www.pangeareptile.com/products/armadillidium-werneri-orange-isopods-copy
- `pangea18` https://www.pangeareptile.com/products/armadillidium-peraccae-isopods-10-pack
- `pangea19` https://www.pangeareptile.com/products/cubaris-murina-papaya-isopods-10-pack
- `pangea20` https://www.pangeareptile.com/products/cubaris-sp-blonde-rubber-ducky-isopods
- `pangea21` https://www.pangeareptile.com/products/cubaris-sp-jupiter-isopods-copy
- `pangea22` https://www.pangeareptile.com/products/cubaris-sp-white-shark-isopods
- `pangea23` https://www.pangeareptile.com/products/armadillo-officinalis-spanish-pill-bug-isopods
- `pangea24` https://www.pangeareptile.com/products/armadillo-officinalis-orange-crush-isopods-copy
- `pangea25` https://www.pangeareptile.com/products/cubaris-sp-blue-pigeon-isopods
- `pangea26` https://www.pangeareptile.com/products/porcellionides-pruinosus-powder-orange-isopods
- `pangea27` https://pangeareptile.com/products/porcellionides-pruinosus-white-out-isopods
- `pangea28` https://www.pangeareptile.com/products/porcellionides-pruinosus-orange-cream-isopods-copy
- `pangea29` https://www.pangeareptile.com/products/cylisticus-convexus-curly-isopods-copy
- `pangea30` https://www.pangeareptile.com/products/trichorhina-tomentosa-dwarf-white-isopods
- `pangea31` https://www.pangeareptile.com/products/trichoniscidae-sp-dwarf-purple-isopods
- `pangea32` https://www.pangeareptile.com/products/nesodillo-arcangelii-shiro-utsuri-isopods-copy
- `pangea33` https://www.pangeareptile.com/products/sinodillo-sp-formerly-merulanella-vietnam-isopods-copy

### Wikipedia (27)
- `wikipedia1` https://en.wikipedia.org/wiki/Porcellio_scaber
- `wikipedia2` https://en.wikipedia.org/wiki/Porcellio_laevis
- `wikipedia3` https://en.wikipedia.org/wiki/Porcellio_dilatatus
- `wikipedia4` https://en.wikipedia.org/wiki/Porcellio_hoffmannseggii
- `wikipedia5` https://en.wikipedia.org/wiki/Porcellio_spinicornis
- `wikipedia6` https://en.wikipedia.org/wiki/Porcellio
- `wikipedia7` https://en.wikipedia.org/wiki/Armadillidium_vulgare
- `wikipedia8` https://en.wikipedia.org/wiki/Armadillidium_maculatum
- `wikipedia9` https://en.wikipedia.org/wiki/Armadillidium_klugii
- `wikipedia10` https://en.wikipedia.org/wiki/Armadillidium_gestroi
- `wikipedia11` https://en.wikipedia.org/wiki/Armadillidium
- `wikipedia12` https://en.wikipedia.org/wiki/Armadillidium_nasatum
- `wikipedia13` https://en.wikipedia.org/wiki/Armadillidium_depressum
- `wikipedia14` https://en.wikipedia.org/wiki/Cubaris_murina
- `wikipedia15` https://en.wikipedia.org/wiki/Cubaris
- `wikipedia16` https://en.wikipedia.org/wiki/Venezillo_parvus
- `wikipedia17` https://en.wikipedia.org/wiki/Porcellionides_pruinosus
- `wikipedia18` https://en.wikipedia.org/wiki/Oniscus_asellus
- `wikipedia19` https://en.wikipedia.org/wiki/Philoscia_muscorum
- `wikipedia20` https://en.wikipedia.org/wiki/Trachelipus_rathkii
- `wikipedia21` https://en.wikipedia.org/wiki/Cylisticus_convexus
- `wikipedia22` https://en.wikipedia.org/wiki/Trichorhina_tomentosa
- `wikipedia23` https://en.wikipedia.org/wiki/Atlantoscia_floridana
- `wikipedia24` https://en.wikipedia.org/wiki/Folsomia_candida
- `wikipedia25` https://en.wikipedia.org/wiki/Merulanella
- `wikipedia26` https://en.wikipedia.org/wiki/Ardentiella
- `wikipedia27` https://en.wikipedia.org/wiki/Pseudarmadillo

### Insektenliebe (26)
- `insektenli1` https://insektenliebe.com/en/shop/product/porcellio-laevis-panda
- `insektenli2` https://insektenliebe.com/en/?p=150088
- `insektenli3` https://insektenliebe.com/en/shop/product/porcellio-spec-sevilla
- `insektenli4` https://insektenliebe.com/en/?p=150031
- `insektenli5` https://insektenliebe.com/en/keeping-reports/porcellio-magnificus/
- `insektenli6` https://insektenliebe.com/en/?p=150911
- `insektenli7` https://insektenliebe.com/en/?p=150020
- `insektenli8` https://insektenliebe.com/en/?p=3672
- `insektenli9` https://insektenliebe.com/en/?p=29689
- `insektenli10` https://insektenliebe.com/en/?p=3731
- `insektenli11` https://insektenliebe.com/en/?p=150909
- `insektenli12` https://insektenliebe.com/en/?p=3732
- `insektenli13` https://insektenliebe.com/en/?p=151239
- `insektenli14` https://insektenliebe.com/en/?p=149736
- `insektenli15` https://insektenliebe.com/en/?p=4972
- `insektenli16` https://insektenliebe.com/en/?p=150919
- `insektenli17` https://insektenliebe.com/en/?p=153120
- `insektenli18` https://insektenliebe.com/en/?p=151172
- `insektenli19` https://insektenliebe.com/en/?p=149854
- `insektenli20` https://insektenliebe.com/en/wp-json/wp/v2/product/150047
- `insektenli21` https://insektenliebe.com/en/?p=149959
- `insektenli22` https://insektenliebe.com/en/?p=149459
- `insektenli23` https://insektenliebe.com/en/shop/product/merulanella-spec-scarlet/
- `insektenli24` https://insektenliebe.com/en/shop/product/merulanella-spec-vietnam/
- `insektenli25` https://insektenliebe.com/en/shop/product/laureola-spec-ivory-spiky/
- `insektenli26` https://insektenliebe.com/en/shop/product/cristarmadillidium-muricatum/

### Terrarium Tribe (21)
- `terrariumt1` https://shop.terrariumtribe.com/products/lava-isopods-porcellio-scaber-lava
- `terrariumt2` https://terrariumtribe.com/orange-koi-isopods/
- `terrariumt3` https://terrariumtribe.com/porcellio-hoffmannseggi/
- `terrariumt4` https://terrariumtribe.com/porcellio-werneri/
- `terrariumt5` https://shop.terrariumtribe.com/products/zebra-isopods-armadillidium-maculatum
- `terrariumt6` https://shop.terrariumtribe.com/products/yellow-zebra-isopods
- `terrariumt7` https://terrariumtribe.com/?p=16462
- `terrariumt8` https://terrariumtribe.com/armadillidium-nasatum-peach/
- `terrariumt9` https://terrariumtribe.com/?p=12507
- `terrariumt10` https://shop.terrariumtribe.com/products/papaya-isopods-cubaris-murina
- `terrariumt11` https://terrariumtribe.com/panda-king-isopod/
- `terrariumt12` https://shop.terrariumtribe.com/products/red-panda-isopods
- `terrariumt13` https://shop.terrariumtribe.com/products/cappuccino-isopods
- `terrariumt14` https://terrariumtribe.com/powder-blue-isopods/
- `terrariumt15` https://shop.terrariumtribe.com/products/powder-blue-isopods-porcellionides-pruinosus
- `terrariumt16` https://terrariumtribe.com/dwarf-white-isopods/
- `terrariumt17` https://terrariumtribe.com/dwarf-purple-isopods/
- `terrariumt18` https://terrariumtribe.com/florida-fast-isopods/
- `terrariumt19` https://terrariumtribe.com/temperate-vs-tropical-springtails/
- `terrariumt20` https://terrariumtribe.com/shiro-utsuri-isopods/
- `terrariumt21` https://shop.terrariumtribe.com/products/shiro-utsuri-isopods-nesodillo-archangeli

### Reach.dog (20)
- `reachdog1` https://reach.dog/shop/jamjam-exotic/products/porcellio-expansus-orange
- `reachdog2` https://reach.dog/shop/jamjam-exotic/products/porcellio-expansus-white
- `reachdog3` https://reach.dog/shop/isopod-depot/products/armadillidium-vulgare-st-lucia-isopods
- `reachdog4` https://reach.dog/shop/the-world-of-isopods/products/t-albino-10-ct
- `reachdog5` https://reach.dog/shop/exotics-unlimited/products/yellow-zebra-isopods-armadillidium-maculatum-west-coast
- `reachdog6` https://reach.dog/shop/buddha-bugs/products/armadillidium-maculatum-yellow-zebra-isopod-for-sale
- `reachdog7` https://reach.dog/shop/isopod-specialist/products/armadillidium-gestroi-isopods
- `reachdog8` https://reach.dog/shop/isopod-depot/products/armadillidium-nasatum-peach
- `reachdog9` https://reach.dog/shop/holy-poly-isopods/products/anemone-isopods-cubaris-murina
- `reachdog10` https://reach.dog/shop/holy-poly-isopods/products/citrus-isopods-cubaris-sp
- `reachdog11` https://reach.dog/shop/rubber-ducky-isopods/products/white-sharks-orange-and-white-dwarf-isopods-cubaris-sp-6-count
- `reachdog12` https://acceptance.reach.dog/shop/isopod-depot/products/cubaris-sp-platinum-ducky-isopods
- `reachdog13` https://reach.dog/shop/iheartbugs-inc/products/porcellionides-pruinosus-red-koi
- `reachdog14` https://reach.dog/shop/isopod-depot/products/porcellionides-floria-flowery-blue-isopod
- `reachdog15` https://m.reach.dog/shop/the-world-of-isopods/products/bc-maple
- `reachdog16` https://reach.dog/shop/isopod-depot/products/nagurus-cristatus-dwarf-grey
- `reachdog17` https://reach.dog/shop/iheartbugs-inc/products/silver-springtails
- `reachdog18` https://reach.dog/shop/the-world-of-isopods/products/dreams
- `reachdog19` https://reach.dog/shop/jamjam-exotic/products/cuban-spikeys
- `reachdog20` https://reach.dog/shop/the-world-of-isopods/products/venezillo-sp-castle-black

### Richard's Inverts (20)
- `richardsin1` https://richardsinverts-store.com/products/porcellio-expansus-orange
- `richardsin2` https://richardsinverts-store.com/products/porcellio-ornatus-high-yellow
- `richardsin3` https://richardsinverts-store.com/products/porcellio-duboscqui-troglophila
- `richardsin4` https://richardsinverts-store.com/products/porcellio-succinctus-pastel
- `richardsin5` https://richardsinverts-store.com/products/porcellio-flavomarginatus
- `richardsin6` https://richardsinverts-store.com/products/porcellio-silvestri
- `richardsin7` https://richardsinverts-store.com/products/porcellio-echinatus
- `richardsin8` https://richardsinverts-store.com/products/armadillidium-werneri
- `richardsin9` https://richardsinverts-store.com/collections/isopods-armadillidium
- `richardsin10` https://richardsinverts-store.com/products/armadillidium-versicolor
- `richardsin11` https://richardsinverts-store.com/products/cubaris-sp-citrus-panda-king
- `richardsin12` https://richardsinverts-store.com/products/cubaris-sp-lemon-blue
- `richardsin13` https://richardsinverts-store.com/products/cubaris-sp-white-shark
- `richardsin14` https://richardsinverts-store.com/products/armadillo-officinalis-orange-crush
- `richardsin15` https://richardsinverts-store.com/products/cubaris-sp-pak-chong
- `richardsin16` https://richardsinverts-store.com/products/cubaris-sp-red-pak-chong
- `richardsin17` https://richardsinverts-store.com/products/merulanella-sp-ember-bee
- `richardsin18` https://richardsinverts-store.com/products/ardentiella-sp-scarlet
- `richardsin19` https://richardsinverts-store.com/products/laureola-sp-ivory-spiky
- `richardsin20` https://richardsinverts-store.com/products/pseudarmadillo-spinosus

### Roach Crossing (12)
- `roachcross1` https://www.roachcrossing.com/for-sale/non-roach/smooth-isopod-3/
- `roachcross2` https://www.roachcrossing.com/for-sale/non-roach/expanded-isopod/
- `roachcross3` https://www.roachcrossing.com/for-sale/non-roach/brickwork-isopod/
- `roachcross4` https://www.roachcrossing.com/for-sale/non-roach/magnificent-isopod/
- `roachcross5` https://www.roachcrossing.com/for-sale/non-roach/nickless-isopod/
- `roachcross6` https://www.roachcrossing.com/for-sale/non-roach/rubber-ducky-isopod/
- `roachcross7` https://www.roachcrossing.com/for-sale/non-roach/panda-king-isopod/
- `roachcross8` https://www.roachcrossing.com/for-sale/non-roach/pak-chong-roly-poly/
- `roachcross9` https://www.roachcrossing.com/for-sale/non-roach/white-tiger-isopod/
- `roachcross10` https://www.roachcrossing.com/for-sale/non-roach/flowery-blue-isopod
- `roachcross11` https://www.roachcrossing.com/for-sale/non-roach/skirted-isopod
- `roachcross12` https://www.roachcrossing.com/for-sale/non-roach/clean-up-crews/

### Rubber Ducky Isopods (12)
- `rubberduck1` https://rubberduckyisopods.com/products/high-yellow-isopods-porcellio-haasi-10-count
- `rubberduck2` https://rubberduckyisopods.com/products/marbelized-spanish-marble-isopods-armadillidium-c-f-espanyoli-10
- `rubberduck3` https://rubberduckyisopods.com/products/peach-perfect-beginner-isopods-armadillidium-nasatum-10-25-count
- `rubberduck4` https://rubberduckyisopods.com/blogs/news/official-rubber-ducky-isopods-care-guide-2020
- `rubberduck5` https://rubberduckyisopods.com/products/blonde-rubber-ducky-isopods-cubaris-sp-ultra-rare-6-count
- `rubberduck6` https://rubberduckyisopods.com/products/cappuccino-high-end-designer-isopods-cubaris-sp-6-count
- `rubberduck7` https://rubberduckyisopods.com/products/venezillo-parvus-dalmatian-dwarf-isopods-venezillo-parvus-10-count
- `rubberduck8` https://rubberduckyisopods.com/products/white-rubber-ducky-high-end-designer-isopods-cubaris-sp-6-count
- `rubberduck9` https://rubberduckyisopods.com/products/platinum-rubber-ducky-isopods-cubaris-sp-6-count
- `rubberduck10` https://rubberduckyisopods.com/products/cubaris-red-tiger-isopods
- `rubberduck11` https://rubberduckyisopods.com/products/white-tiger-designer-isopods-cubaris-sp-ultra-rare-6-count
- `rubberduck12` https://rubberduckyisopods.com/products/florida-fast-fastest-isopods-on-earth-atlantoscia-floridana-10-count

### Frog Daddy (11)
- `frogdaddy1` https://frogdaddy.net/products/porcellio-scaber-lemonade
- `frogdaddy2` https://frogdaddy.net/products/armadillidium-vulgare-saint-lucia
- `frogdaddy3` https://frogdaddy.net/products/armadillidium-vulgare-punta-cana
- `frogdaddy4` https://frogdaddy.net/products/armadillidium-nasatum-white-out
- `frogdaddy5` https://frogdaddy.net/products/armadillidium-depressum
- `frogdaddy6` https://frogdaddy.net/products/armadillo-officinalis
- `frogdaddy7` https://frogdaddy.net/products/cubaris-sp-pak-chong
- `frogdaddy8` https://frogdaddy.net/products/cubaris-sp-blue-pidgeon
- `frogdaddy9` https://frogdaddy.net/products/oniscus-asellus-mardi-gras-dalmatian
- `frogdaddy10` https://frogdaddy.net/products/oniscus-asellus-b-c-maple
- `frogdaddy11` https://frogdaddy.net/products/nagurus-cristatus-dwarf-gray-striped

### DubiaRoaches.com (10)
- `dubiaroach1` https://dubiaroaches.com/products/melba-dalmatian-isopods-porcellio-scaber
- `dubiaroach2` https://dubiaroaches.com/products/sevilla-isopods
- `dubiaroach3` https://dubiaroaches.com/products/armadillidium-vulgare-punta-cana
- `dubiaroach4` https://DubiaRoaches.com/products/armadillidium-vulgare-sunset
- `dubiaroach5` https://DubiaRoaches.com/products/granulated-isopods-armadillidium-granulatum
- `dubiaroach6` https://DubiaRoaches.com/products/armadillidium-peraccae
- `dubiaroach7` https://DubiaRoaches.com/products/sandstone
- `dubiaroach8` https://dubiaroaches.com/products/cubaris-murina-little-sea
- `dubiaroach9` https://dubiaroaches.com/products/red-koi-isopods-porcellionoides-pruinosus
- `dubiaroach10` https://dubiaroaches.com/products/orange-springtails-10ct-yuukianura-aphoruroides

### MorphMarket (10)
- `morphmarke1` https://shop.morphmarket.com/products/melba-dalmatian-isopods-porcellio-scaber
- `morphmarke2` https://shop.morphmarket.com/products/cubaris-murinapapaya
- `morphmarke3` https://shop.morphmarket.com/products/powder-blue-isopods-porcellionides-pruinosus
- `morphmarke4` https://shop.morphmarket.com/products/porcellionoides-pruinosus-oreo-crumble-isopods
- `morphmarke5` https://shop.morphmarket.com/products/red-koi-isopods-porcellionoides-pruinosus
- `morphmarke6` https://www.morphmarket.com/us/c/invertebrates/isopods/2187039
- `morphmarke7` https://www.morphmarket.com/us/c/invertebrates/isopods/2811919
- `morphmarke9` https://www.morphmarket.com/us/c/invertebrates/isopods/2050769
- `morphmarke10` https://www.morphmarket.com/us/c/invertebrates/isopods/3801574
- `morphmarke11` https://www.morphmarket.com/us/c/invertebrates/isopods/3297844

### The Bio Dude (9)
- `thebiodude1` https://www.thebiodude.com/blogs/isopod-and-springtail-clean-up-crew-guides-culturing-care-and-breeding/scaber-isopod-care-sheet
- `thebiodude2` https://www.thebiodude.com/products/porcellio-scaber-orange-isopods
- `thebiodude3` https://www.thebiodude.com/collections/all/products/porcellio-scaber-red-calico-isopods-free-shipping
- `thebiodude4` https://www.thebiodude.com/blogs/isopod-and-springtail-clean-up-crew-guides-culturing-care-and-breeding/giant-canyon-isopod-care-sheet
- `thebiodude5` https://www.thebiodude.com/blogs/isopod-and-springtail-clean-up-crew-guides-culturing-care-and-breeding/peraccae-isopod-care-sheet
- `thebiodude6` https://www.thebiodude.com/blogs/isopod-and-springtail-clean-up-crew-guides-culturing-care-and-breeding/panda-king-isopod-care-guide
- `thebiodude7` https://www.thebiodude.com/products/venezillo-parvus-dalmatian-isopod
- `thebiodude8` https://www.thebiodude.com/products/porcellionides-pruinosus-oreo-crumble-isopods
- `thebiodude9` https://www.thebiodude.com/blogs/isopod-and-springtail-clean-up-crew-guides-culturing-care-and-breeding/tropical-vs-temperate-springtails-key-differences-and-care-tips
- `thebiodude10` https://www.thebiodude.com/blogs/isopod-and-springtail-clean-up-crew-guides-culturing-care-and-breeding/dairy-cow-isopod-care-sheet (v2.2)
- `thebiodude11` https://www.thebiodude.com/blogs/isopod-and-springtail-clean-up-crew-guides-culturing-care-and-breeding/clown-isopod-care-sheet (v2.2)
- `thebiodude12` https://www.thebiodude.com/products/porcellio-dilatatus-giant-canyon-isopods (v2.2)

### The Great Invertebrate (9)
- `thegreatin1` https://thegreatinvertebrate.com/products/porcellio-scaber-dalmatian
- `thegreatin2` https://thegreatinvertebrate.com/products/porcellio-scaber-lemonade-morph
- `thegreatin3` https://thegreatinvertebrate.com/products/porcellio-laevis-dairy-cow
- `thegreatin4` https://thegreatinvertebrate.com/products/porcellio-ornatus-witches-brew
- `thegreatin5` https://thegreatinvertebrate.com/products/cubaris-murina-florida-orange
- `thegreatin6` https://thegreatinvertebrate.com/blogs/isopod-care-guides/a-guide-to-the-cubaris-murina-florida-orange
- `thegreatin7` https://thegreatinvertebrate.com/products/venezillo-parvus-dalmatian
- `thegreatin8` https://thegreatinvertebrate.com/products/trichorhina-sp-key-largo
- `thegreatin9` https://thegreatinvertebrate.com/products/nagarus-cristatus-dwarf-grey-striped-isopod

### Invertopia (5)
- `invertopia1` https://invertopia.co.uk/products/armadillidium-espanyoli-marbelized-isopods
- `invertopia2` https://invertopia.co.uk/products/armadillidium-peraccae-isopods
- `invertopia3` https://invertopia.co.uk/products/armadillidium-depressum
- `invertopia4` https://invertopia.co.uk/products/cubaris-sp-lemon-blue
- `invertopia5` https://invertopia.co.uk/products/crystal-pineapple-isopods-cristarmadillidium-muricatum

### Reptile Deli (5)
- `reptiledel1` https://reptiledeli.com/products/blonde-ducky-cubaris-isopods-6-count
- `reptiledel2` https://www.reptiledeli.com/products/red-panda-king-isopods-10-count
- `reptiledel3` https://www.reptiledeli.com/products/white-ducky-cubaris-1
- `reptiledel4` https://www.reptiledeli.com/collections/isopods-for-sale.oembed?page=2
- `reptiledel5` https://www.reptiledeli.com/products/temperate-springtail-culture

### Bantam.earth (4)
- `bantameart1` https://bantam.earth/peach-isopods-armadillidium-nasatum/
- `bantameart2` https://bantam.earth/cubaris-isopods/
- `bantameart3` https://bantam.earth/cubaris-jupiter-isopods/
- `bantameart4` https://bantam.earth/?p=13405

### eBay Listings (3)
- `ebaylistin1` https://www.ebay.com/str/isopodfactoryllc
- `ebaylistin2` https://www.ebay.com/str/exomorphs
- `ebaylistin3` https://www.ebay.com/itm/266728842284

### Bugs In Cyberspace (2)
- `bugsincybe1` https://bugsincyberspace.com/product-category/live-pet-bugs/isopods/
- `bugsincybe2` https://bugsincyberspace.com/?p=2205

### Garden State Pet Center (2)
- `gardenstat1` https://www.gardenstatepetcenter.com/products/cubaris-sp-white-ducky
- `gardenstat2` https://www.gardenstatepetcenter.com/products/ardientella-sp-ember-bee

### Isopod Seller (Ecwid) (2)
- `isopodsell2` https://store73991123.ecwid.com/100ct-Tropical-Pink-Springtails-Coecobrya-sp-p456837036
- `isopodsell3` https://store73991123.ecwid.com/100ct-Common-White-Springtails-Folsomia-Candida-p456837026

### Juice's Arthropods (2)
- `juicesarth1` https://juicesarthropods.squarespace.com/shop/p/yuukianura-aphoruroides-orange-springtails
- `juicesarth2` https://juicesarthropods.squarespace.com/shop/p/folsomia-candida-white-springtails

### MorphMarket Community (2)
- `morphmarke8` https://community.morphmarket.com/t/merulanella-sp-red-diablo/27495
- `morphmarke12` https://community.morphmarket.com/t/venezillo-sp-castle-black/36011

### Tydye Exotic (2)
- `tydyeexoti1` https://tydyeexotic.com/products/venezillo-parvus-dalmation-wild-type-mix-isopod-dwarf-rolling-species-live-arrival-guarantee
- `tydyeexoti2` https://tydyeexotic.com/products/cubaris-sp-pink-ducky-pink-ducky-isopods-adorable-pastel-pink-species-live-arrival-guarantee

### Bring On The Bugs (1)
- `bringonthe1` https://bringonthebugsbreakdowns.blogspot.com/2022/11/trachelipus-rathkii.html

### Caudata.org Forum (1)
- `caudataorg1` https://caudata.org/threads/silver-gray-black-springtail-tomocerus-sp-care-info.25358

### Croatian BioAtlas (1)
- `croatianbi1` https://species-bioatlas.bioportal.hr/species/2203629

### Farmstand Seller (1)
- `farmstands1` https://www.farmstandapp.com/?p=380231

### Internet Archive (1)
- `internetar1` https://archive.org/download/biostor-240088/biostor-240088.pdf

### Isopod Seller (Squarespace) (1)
- `isopodsell1` https://emu-cheetah-rzdw.squarespace.com/isopods-more

### Jack Of All Inverts (1)
- `jackofalli1` https://jackofallinverts.github.io/caresheets/pandaking.html

### Postpods (1)
- `postpods1` https://postpods.co.uk/blogs/isopods-useful-articles/iant-spanish-porcellio-care-guide

### RB Inverts (1)
- `rbinverts1` https://rb-inverts.blogspot.com/2024/09/venezillo-parvus-care-info.html

### Reptilian Arts (1)
- `reptiliana1` https://reptilianarts.com/products/cappuccino-isopods-6-count

### Terra Mater Gardens (1)
- `terramater1` https://www.terramatergardens.com/products/springtails-tropical-pink

### UF/IFAS EDIS (1)
- `ufifasedis1` https://edis.ifas.ufl.edu/publication/IN1099/pdf

### Reptile Centre (1)
- `reptilecentre1` https://www.reptilecentre.com/products/dairy-cow-isopods-complete-kit (v2.2)

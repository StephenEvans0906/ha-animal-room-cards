# Species sweep part C: saltwater fish and inverts, skipped listings

Staged 809 entries in `siphon-salt-inverts.json`. 227 candidate listings were skipped; they are listed below with the reason. Checked 2026-12.

Staged by group: Crab (salt) 17, Invert (salt) 71, Invert (fresh) 4, Snail (fresh) 6, Fish (salt) 653, Snail (salt) 24, Shrimp (salt) 16, Shrimp (fresh) 8, Crayfish (fresh) 8, Crab (fresh) 2.

## Sources and method

- LiveAquaria (Shopify collections plus the sitemap): marine fish, marine inverts, freshwater shrimp/crabs/snails/clams. The care values come from each product page's Quick Stats (temperature, pH, dKH, specific gravity, maximum size, minimum tank, temperament, diet, care level, reef compatible). The first `src` is the LiveAquaria page.
- FishBase summary pages give the valid scientific name (old names were moved to `syn`) and the maximum length. A LiveAquaria size under 40% of FishBase's maximum was treated as a typo, and FishBase was used instead.
- Wikipedia (`wp:`) is cited where the species has an article. Aquarium Glaser (`ag:`) is cited for freshwater inverts.
- shrimpnow.com and planetinverts.com are dead (parked domains), so they are not cited.
- 106 entries (popular marine fish that LiveAquaria doesn't list this month, plus freshwater and other inverts) are built from FishBase and Wikipedia sizes and names. Their water ranges, tank, temperament, diet and care come from the same genus in the guide or the staged set and are listed in `unc`.
- Any value that had no source is listed in `unc`. The guide has no reef-safe field, so the note says "Reef safe.", "Reef safe with caution." or "Not reef safe." when LiveAquaria gives a rating.
- Four large fish had their tank raised to pass test338 (fish of 12 in or more need at least 30 gal and twice their length; fish of 24 in or more need 125 gal), with `tank` added to `unc`: ghost-eel 50→80, painted-sweetlips 50→125, tessalata-eel 180→240, white-eyed-moray-eel 50→60.

## Merge notes

- I merged the staged entries into a scratch copy of `app/www/species-data.js` and ran the 88 tests that read the guide. All of them pass except these three:
  - **test330: the 460 KB size cap.** The merged file is about 849 KB (the current file is about 422 KB). The cap needs raising, or the guide needs splitting or lazy-loading.
  - **test700 and test1311: the species count in the store text.** The store/site copy states the guide's species count ("guide to N fish"); that count must be updated to the merged total.
- These checks hold on the merged copy: test330's "at least 250 species", test338's "coverage kept", and test1140 (sources, value sanity).
- Two pH ranges narrower than 0.3 (a test1140 rule) were widened to 8.1–8.4, with `ph` added to `unc`: auriga-butterflyfish (8.2–8.4) and deepwater-candy-basslet (8.1–8.2).

## Suggested synonyms for existing entries (freshwater shrimp and snail color lines)

These LiveAquaria color lines are not separate species. Add each as a `syn` of the existing entry:

- chocolate-shrimp: Black Sakura Shrimp, Chocolate Cherry Shrimp
- rili-shrimp: Black Rili Shrimp, Blue Carbon Rili, Black and Blue Rili, Red and Blue Rili
- orange-sunkist-shrimp: Orange Glass Shrimp, Pumpkin Shrimp, Mandarin Shrimp
- yellow-neocaridina-shrimp: Yellow Shrimp, Gold Back Yellow Fire Shrimp
- green-jade-shrimp: Green Jade Shrimp (already the entry's name)
- snowball-shrimp: Snowball Shrimp (Neocaridina zhangjiajiensis)
- neocaridina-shrimp: Sakura Shrimp, Pearl Tiger Stripe Shrimp (if not given its own line), Honey Bee Shrimp (Neocaridina, despite the name)
- crystal-red-shrimp: Red Crystal Shrimp, Crystal Black Shrimp, Red Christmas Crystal Shrimp, Black King Kong Crystal Shrimp, Diamond Shrimp
- taiwan-bee-shrimp: Blue Panda Shrimp, Red Panda Shrimp, Red Fish Bone Shrimp, Orange Bee Shrimp (check), Blue Glaze Shrimp, Red Glaze Shrimp
- amano-shrimp: Japonica Amano Shrimp
- nerite-snail / mystery-snail / rabbit-snail: LiveAquaria nerite color forms (onion, zebra, horned, tiger, olive and others), black and albino mystery snails, and gold rabbit snail (Tylomelania). See the "already in the guide" list.

## Already in the guide (176)

- Aiptasia Eating Filefish (*Acreichthys tomentosus*): already in the guide as aiptasia-eating-filefish
- Albino Mystery Snail (*Pomacea sp.*): already in the guide as mystery-snail
- Antennata Lionfish (*Pteropterus antennatus*): already in the guide as antennata-lionfish
- Arothron Dog Face Puffer (*Arothron nigropunctatus*): already in the guide as dogface-puffer
- Arrow Crab (*Stenorhynchus seticornis*): already in the guide as arrow-crab
- Assassin Snail (*Clea helena*): already in the guide as assassin-snail
- Astraea Turbo Snail (*Lithopoma tectum*): already in the guide as astraea-snail
- Azure Damselfish (*Chrysiptera hemicyanea*): already in the guide as azure-damselfish
- Banded Coral Shrimp (*Stenopus hispidus*): already in the guide as coral-banded-shrimp
- Banded Trochus Snail (*Trochus sp.*): already in the guide as trochus-snail
- Bartlett's Anthias (*Nemanthias bartlettorum*): already in the guide as bartletts-anthias
- Bicolor Angelfish (*Centropyge bicolor*): already in the guide as bicolor-angelfish
- Bicolor Blenny (*Ecsenius bicolor*): already in the guide as bicolor-blenny
- Bicolor Dottyback (*Pictichromis paccagnellae*): already in the guide as bicolor-dottyback
- Black Banded Cat Shark (*Chiloscyllium punctatum*): already in the guide as brownbanded-bamboo-shark
- Black Cap Basslet (*Gramma melacara*): already in the guide as blackcap-basslet
- Black Devil Snail (*Faunus ater*): already in the guide as black-devil-snail
- Black Longspine Urchin (*Diadema setosum*): already in the guide as long-spined-urchin
- Black Mystery Snail (*Pomacea sp.*): already in the guide as mystery-snail
- Black Sakura Shrimp: already in the guide as chocolate-shrimp
- Blonde Naso Tang (*Naso elegans*): already in the guide as naso-tang
- Blood Red Fire Shrimp (*Lysmata debelius*): already in the guide as fire-shrimp
- Blue Linckia Sea Star (*Linckia laevigata*): already in the guide as blue-linckia-starfish
- Blue Tang (*Paracanthurus hepatus*): already in the guide as blue-tang
- Blue Throat Triggerfish (*Xanthichthys auromarginatus*): already in the guide as bluejaw-triggerfish
- Bluestreak Cleaner Wrasse (*Labroides dimidiatus*): already in the guide as cleaner-wrasse
- Bristletooth Tomini Tang (*Ctenochaetus tominiensis*): already in the guide as tomini-tang
- Camel Shrimp (*Rhynchocinetes durbanensis*): already in the guide as camel-shrimp
- Carpenter's Flasher Wrasse (*Paracheilinus carpenteri*): already in the guide as carpenters-flasher-wrasse
- Catalina Goby (*Lythrypnus dalli*): already in the guide as catalina-goby
- Cerith Snail (*Cerithium sp.*): already in the guide as cerith-snail
- Chalk Bass (*Serranus tortugarum*): already in the guide as chalk-bass
- Chocolate Chip Sea Star (*Protoreaster nodosus*): already in the guide as chocolate-chip-starfish
- Clarkii Clownfish (*Amphiprion clarkii*): already in the guide as clarkii-clownfish
- Clown Mantis Shrimp (*Odontodactylus scyllarus*): already in the guide as peacock-mantis-shrimp
- Clown Tang (*Acanthurus lineatus*): already in the guide as clown-tang
- Clown Triggerfish (*Balistoides conspicillum*): already in the guide as clown-triggerfish
- Convict Tang (*Acanthurus triostegus*): already in the guide as convict-tang
- Copperband Butterflyfish (*Chelmon rostratus*): already in the guide as copperband-butterflyfish
- Coral Beauty Angelfish (*Centropyge bispinosa*): already in the guide as coral-beauty-angelfish
- Court Jester Goby (*Koumansetta rainfordi*): already in the guide as rainfords-goby
- Crocea Clam (*Tridacna crocea*): already in the guide as maxima-clam
- Derasa Clam (*Tridacna derasa*): already in the guide as maxima-clam
- Desjardini Sailfin Tang (*Zebrasoma desjardinii*): already in the guide as sailfin-tang
- Diamond Watchman Goby (*Valenciennea puellaris*): already in the guide as diamond-watchman-goby
- Dolabella Sea Hare (*Dolabella auricularia*): already in the guide as sea-hare
- Dwarf Blue Leg Hermit Crab (*Clibanarius tricolor*): already in the guide as blue-leg-hermit-crab
- Dwarf/Zebra Lionfish (*Dendrochirus zebra*): already in the guide as zebra-dwarf-lionfish
- Emerald Crab (*Mithraculus sculptus*): already in the guide as emerald-crab
- Emperor Angelfish (*Pomacanthus imperator*): already in the guide as emperor-angelfish
- Engineer Goby (*Pholidichthys leucotaenia*): already in the guide as engineer-goby
- Exquisite Firefish (*Nemateleotris decora*): already in the guide as purple-firefish
- Extreme Picasso Clownfish: already in the guide as percula-clownfish
- Feather Duster (*Sabellastarte sp.*): already in the guide as feather-duster-worm
- Fiddler Crab (*Uca sp.*): already in the guide as fiddler-crab
- Fighting Conch (*Strombus sp.*): already in the guide as fighting-conch
- Firefish Goby (*Nemateleotris magnifica*): already in the guide as firefish-goby
- Flame Angelfish (*Centropyge loriculus*): already in the guide as flame-angelfish
- Flame Hawkfish (*Neocirrhites armatus*): already in the guide as flame-hawkfish
- Flurry Clownfish (*Amphiprion ocellaris*): already in the guide as ocellaris-clownfish
- Four Stripe Damselfish (*Dascyllus melanurus*): already in the guide as four-stripe-damselfish
- Foxface Lo (*Siganus vulpinus*): already in the guide as foxface-rabbitfish
- Freshwater Clam (*Corbicula sp.*): already in the guide as asian-gold-clam
- Fuzzy Dwarf Lionfish (*Neochirus brachyptera*): already in the guide as fuzzy-dwarf-lionfish
- Ghost Shrimp (*Palaemonetes sp.*): already in the guide as ghost-shrimp
- Gold Mystery Snail (*Pomacea sp.*): already in the guide as mystery-snail
- Gold Rabbit Snail (*Tylomelania gemmifera*): already in the guide as rabbit-snail
- Green Mandarin (*Synchiropus splendidus*): already in the guide as mandarin-dragonet
- Green Reef Chromis (*Chromis viridis*): already in the guide as blue-green-chromis
- Harlequin Shrimp (*Hymenocera picta*): already in the guide as harlequin-shrimp
- Heniochus Black and White Butterflyfish (*Heniochus acuminatus*): already in the guide as heniochus-butterflyfish
- Horned Nerita Snail (*Clithon sp.*): already in the guide as nerite-snail
- Humu Picasso Triggerfish (*Rhinecanthus aculeatus*): already in the guide as picasso-triggerfish
- Japanese Trapdoor Snail (*Viviparus malleatus*): already in the guide as japanese-trapdoor-snail
- Kaudern's Cardinal (*Pterapogon kauderni*): already in the guide as banggai-cardinalfish
- Kole Yellow Eye Tang (*Ctenochaetus strigosus*): already in the guide as kole-tang
- Koran Angelfish (*Pomacanthus semicirculatus*): already in the guide as koran-angelfish
- Kuda Seahorse (*Hippocampus kuda*): already in the guide as lined-seahorse
- Lemonpeel Angelfish (*Centropyge flavissima*): already in the guide as lemonpeel-angelfish
- Leopard Wrasse (*Macropharyngodon meleagris*): already in the guide as leopard-wrasse
- Lightning Maroon Clownfish: already in the guide as maroon-clownfish
- Lined Seahorse (*Hippocampus erectus*): already in the guide as lined-seahorse
- Longhorn Cowfish (*Lactoria cornuta*): already in the guide as longhorn-cowfish
- Longnose Hawkfish (*Oxycirrhites typus*): already in the guide as longnose-hawkfish
- Lyretail Anthias (*Pseudanthias squamipinnis*): already in the guide as lyretail-anthias
- Lyretail Wrasse (*Thalassoma lunare*): already in the guide as lunare-wrasse
- Marbled Bamboo Cat Shark (*Chiloscyllium plagiosum*): already in the guide as brownbanded-bamboo-shark
- Marine Betta (*Calloplesiops altivelis*): already in the guide as marine-betta
- Maroon Clownfish (*Amphiprion biaculeatus*): already in the guide as maroon-clownfish
- Maxima Clam (*Tridacna maxima*): already in the guide as maxima-clam
- McCosker's Flasher Wrasse (*Paracheilinus mccoskeri*): already in the guide as mccoskers-flasher-wrasse
- Melanurus Wrasse (*Halichoeres melanurus*): already in the guide as melanurus-wrasse
- Mexican Turbo Snail (*Turbo fluctuosa*): already in the guide as turbo-snail
- Midas Blenny (*Ecsenius midas*): already in the guide as midas-blenny
- Miniatus Grouper (*Cephalopholis miniata*): already in the guide as miniatus-grouper
- Naso Tang (*Naso lituratus*): already in the guide as naso-tang
- Nassarius Snail (*Nassarius sp.*): already in the guide as nassarius-snail
- Neon Dottyback (*Pseudochromis aldabraensis*): already in the guide as neon-dottyback
- Neon Goby (*Elacatinus oceanops*): already in the guide as neon-goby
- Nerite Snail (*Nerita sp.*): already in the guide as nerite-snail
- Niger Triggerfish (*Odonus niger*): already in the guide as niger-triggerfish
- Olive Nerita Snail (*Neritina sp.*): already in the guide as nerite-snail
- Onion Snail (*Vittina natalensis*): already in the guide as nerite-snail
- Onyx Percula Clownfish (*Amphiprion percula*): already in the guide as percula-clownfish
- Orange Skunk Clownfish (*Amphiprion sandaracinos*): already in the guide as pink-skunk-clownfish
- Orange Spotted Goby (*Amblyeleotris guttata*): already in the guide as spotted-prawn-goby
- Orange Stripe Prawn Goby (*Amblyeleotris randalli*): already in the guide as randalls-shrimp-goby
- Orangetail Blue Damselfish (*Chrysiptera cyanea*): already in the guide as blue-devil-damselfish
- Orchid Dottyback (*Pseudochromis fridmani*): already in the guide as orchid-dottyback
- Pajama Cardinalfish (*Sphaeramia nematoptera*): already in the guide as pajama-cardinalfish
- Panther Grouper (*Chromileptes altivelis*): already in the guide as panther-grouper
- Peppermint Shrimp (*Lysmata wurdemanni complex*): already in the guide as peppermint-shrimp
- Pincushion Urchin (*Lytechinus variegatus*): already in the guide as pincushion-urchin
- Pink Skunk Clownfish (*Amphiprion perideraion*): already in the guide as pink-skunk-clownfish
- Pom Pom Crab (*Lybia sp.*): already in the guide as pom-pom-crab
- Porcupine Puffer (*Diodon holocanthus*): already in the guide as porcupine-puffer
- Powder Blue Tang (*Acanthurus leucosternon*): already in the guide as powder-blue-tang
- Powder Brown Tang (*Acanthurus japonicus*): already in the guide as powder-brown-tang
- Purple Dottyback (*Pictichromis porphyrea*): already in the guide as purple-dottyback
- Purple Firefish (*Nemateleotris decora*): already in the guide as purple-firefish
- Purple Tang (*Zebrasoma xanthurum*): already in the guide as purple-tang
- Pygmy (Cherub) Angelfish (*Centropyge argi*): already in the guide as cherub-angelfish
- Queen Angelfish (*Holacanthus ciliaris*): already in the guide as queen-angelfish
- Raccoon Butterflyfish (*Chaetodon lunula*): already in the guide as raccoon-butterflyfish
- Red Banded Snapping Shrimp (*Alpheus randalli*): already in the guide as pistol-shrimp
- Red Racer Nerite Snails (*Vittina waigiensis*): already in the guide as nerite-snail
- Red Scooter Dragonet (*Synchiropus stellatus*): already in the guide as scooter-dragonet
- Red Tail Triggerfish (*Xanthichthys ringens*): already in the guide as sargassum-triggerfish
- Reidi Seahorse (*Hippocampus reidi*): already in the guide as lined-seahorse
- Royal Gramma Basslet (*Gramma loreto*): already in the guide as royal-gramma
- Ruby Red Dragonet (*Synchiropus sycorax*): already in the guide as ruby-red-dragonet
- Saddle Valentini Puffer (*Canthigaster valentini*): already in the guide as valentini-puffer
- Sailfin Tang (*Zebrasoma velifer*): already in the guide as sailfin-tang
- Sailfin/Algae Blenny (*Salarias fasciatus*): already in the guide as lawnmower-blenny
- Sally Lightfoot Crab (*Percnon gibbesi*): already in the guide as sally-lightfoot-crab
- Sand Sifting Sea Star (*Astropecten polyacanthus*): already in the guide as sand-sifting-starfish
- Scarlet Reef Hermit Crabs (*Paguristes cadenati*): already in the guide as scarlet-hermit-crab
- Scarlet Skunk Cleaner Shrimp (*Lysmata amboinensis*): already in the guide as skunk-cleaner-shrimp
- Schooling Bannerfish (*Heniochus diphreutes*): already in the guide as heniochus-butterflyfish
- Scooter Blenny (*Synchiropus ocellatus*): already in the guide as scooter-dragonet
- Scopas Tang (*Zebrasoma scopas*): already in the guide as scopas-tang
- Sea Cucumber (*Holothuria sp.*): already in the guide as tiger-tail-cucumber
- Sea Hare (*Aplysia sp.*): already in the guide as sea-hare
- Sexy Anemone Shrimp (*Thor amboinensis*): already in the guide as sexy-shrimp
- Singapore Flower Shrimp (*Atyopsis moluccensis*): already in the guide as bamboo-shrimp
- Six Line Wrasse (*Pseudocheilinus hexataenia*): already in the guide as six-line-wrasse
- Sleeper Blue Dot Goby (*Valenciennea sexguttata*): already in the guide as sixspot-sleeper-goby
- Snapping Shrimp (*Alpheus sp.*): already in the guide as pistol-shrimp
- Snowflake Eel (*Echidna nebulosa*): already in the guide as snowflake-eel
- Spotted Watchman Goby (*Cryptocentrus cinctus*): already in the guide as yellow-watchman-goby
- Starry Blenny (*Salarias ramosus*): already in the guide as starry-blenny
- Stars and Stripes Puffer (*Arothron hispidus*): already in the guide as stars-and-stripes-puffer
- Super Storm Clownfish: already in the guide as ocellaris-clownfish
- Super Tongan Nassarius Snail (*Nassarius sp.*): already in the guide as nassarius-snail
- Tail Spot Blenny (*Ecsenius stigmatura*): already in the guide as tailspot-blenny
- Talbot's Damselfish (*Chrysiptera talboti*): already in the guide as talbots-damselfish
- Three Spot Domino Damselfish (*Dascyllus trimaculatus*): already in the guide as domino-damselfish
- Three Stripe Damselfish (*Dascyllus aruanus*): already in the guide as three-stripe-damselfish
- Tiger Blood Nerita Snail (*Neritina sp.*): already in the guide as nerite-snail
- Tiger Snapping Shrimp (*Alpheus bellulus*): already in the guide as pistol-shrimp
- Tomato Clownfish (*Amphiprion frenatus*): already in the guide as tomato-clownfish
- Tuxedo Urchin (*Mespilia globulus*): already in the guide as tuxedo-urchin
- Viper Shrimp (*Atya gabonensis*): already in the guide as vampire-shrimp
- Volitan Lionfish (*Pterois volitans*): already in the guide as volitans-lionfish
- Wartskin Angler (*Antennarius maculatus*): already in the guide as wartskin-frogfish
- Whitecheek Tang (*Acanthurus nigricans*): already in the guide as powder-brown-tang
- Yasha White Ray Shrimp Goby (*Gobiidae*): already in the guide as yasha-goby
- Yellow Clown Goby (*Gobiodon okinawae*): already in the guide as yellow-clown-goby
- Yellow Longnose Butterflyfish (*Forcipiger flavissimus*): already in the guide as yellow-longnose-butterflyfish
- Yellow Pyramid Butterflyfish (*Hemitaurichthys polylepis*): already in the guide as pyramid-butterflyfish
- Yellow Tang (*Zebrasoma flavescens*): already in the guide as yellow-tang
- Yellow Wrasse (*Halichoeres chrysus*): already in the guide as yellow-coris-wrasse
- Yellowhead Jawfish (*Opistognathus aurifrons*): already in the guide as yellowhead-jawfish
- Yellowtail Damselfish (*Chrysiptera parasema*): already in the guide as yellowtail-blue-damselfish
- Zebra Moray Eel (*Gymnomuraena zebra*): already in the guide as zebra-moray
- Zebra Nerita Snail (*Neritina sp.*): already in the guide as nerite-snail

## Freshwater dwarf shrimp color lines (24)

- Black King Kong Crystal Shrimp (*Caridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Black Rili Shrimp (*Neocaridina heteropoda*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Blue Glaze Shrimp (*Caridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Blue Panda Shrimp (*Caridina serrata*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Chocolate Cherry Shrimp (*Neocaridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Crystal Black Shrimp (*Caridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Diamond Shrimp (*Caridina cf. cantonensis*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Gold Back Yellow Fire Shrimp (*Neocaridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Green Jade Shrimp (*Neocaridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Honey Bee Shrimp (*Neocaridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Japonica Amano Shrimp (*Caridina japonica*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Mandarin Shrimp (*Neocaridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Orange Bee Shrimp (*Neocaridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Orange Glass Shrimp (*Neocaridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Pearl Tiger Stripe Shrimp (*Neocaridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Pumpkin Shrimp (*Neocaridina denticulata*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Red Christmas Crystal Shrimp (*Caridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Red Crystal Shrimp (*Caridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Red Fish Bone Shrimp (*Caridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Red Glaze Shrimp (*Caridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Red Panda Shrimp (*Neocaridina serrata*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Sakura Shrimp (*Neocaridina sp.*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Snowball Shrimp (*Neocaridina zhangiajensis*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)
- Yellow Shrimp (*Neocaridina davidi*): freshwater dwarf shrimp color line (handled by hand: see the shrimp lines section)

## mixed-species listing (2)

- Assorted Angler (*Antennarius sp.*): mixed-species listing
- Octopus - Assorted (*Octopus sp.*): mixed-species listing

## hybrid or designer line (the guide keeps these as synonyms of the parent species) (8)

- Black Neon Dottyback (*Pseudochromis aldabraensis x psuedochromis springeri*): hybrid or designer line (the guide keeps these as synonyms of the parent species)
- Electric Indigo Dottyback (*Pseudochromis fridmani x sankey*): hybrid or designer line (the guide keeps these as synonyms of the parent species)
- Electric Indigo Dottyback (*Pseudochromis fridmani x sankeyi*): hybrid or designer line (the guide keeps these as synonyms of the parent species)
- Hybrid Crocea Clam (*Tridacna crocea x squamosa*): hybrid or designer line (the guide keeps these as synonyms of the parent species)
- Hybrid Maxima Clam (*Tridacna maxima x squamosa*): hybrid or designer line (the guide keeps these as synonyms of the parent species)
- Lemonpeel Hybrid Angelfish (*Centropyge flavissima x c. vroliki*): hybrid or designer line (the guide keeps these as synonyms of the parent species)
- Mocha Clownfish (*Amphiprion ocellaris x a. ocellaris var.*): hybrid or designer line (the guide keeps these as synonyms of the parent species)
- Snow Storm Clownfish (*Amphiprion ocellaris var.*): hybrid or designer line (the guide keeps these as synonyms of the parent species)

## catfish (out of scope) (1)

- Coral Catfish (*Phetusus angularis*): catfish (out of scope)

## no species named on the page (2)

- Griessingeri Goby: no species named on the page
- Red Sea Moray Eel - Juvenile 1"D X 24"L: no species named on the page

## egg case, not a species listing (1)

- Shark Egg (*Chiloscyllium sp.*): egg case, not a species listing

## anemone (covered by the coral and anemone sweep) (5)

- Malu Sebae Anemone (*Heteractis malu*): anemone (covered by the coral and anemone sweep)
- Mini Carpet Anemone (*Stichodactyla tapetum*): anemone (covered by the coral and anemone sweep)
- Pizza Anemone (*Cryptodendrum adhaesivum*): anemone (covered by the coral and anemone sweep)
- Rose Bubble Tip Anemone (*Entacmaea quadricolor*): anemone (covered by the coral and anemone sweep)
- Tube Anemone (*Ceriathus sp.*): anemone (covered by the coral and anemone sweep)

## unnamed Haliotis listing; the named Abalone Snail (Haliotis asinina) is staged (1)

- Tropical Abalone (*Haliotis sp.*): unnamed Haliotis listing; the named Abalone Snail (Haliotis asinina) is staged

## Name collision (7)

- Bicolor Foxface (*Siganus uspi*): its name is taken by (staged) Bicolor Foxface and no other trade name is free
- Black-Axil Chromis (*Chromis atripectoralis*): its name is taken by (staged) Black Axil Chromis and no other trade name is free
- Exquisite Fairy Wrasse (*Cirrhilabrus exquisitus*): its name is taken by fairy-wrasse and no other trade name is free
- Green Clown Goby (*Gobiodon atrangulatus*): its name is taken by yellow-clown-goby and no other trade name is free
- Porcelain Anemone Crab (*Neopetrolisthes ohshimai*): its name is taken by porcelain-crab and no other trade name is free
- Porcelain Crab (*Petrolisthes galathinus*): its name is taken by porcelain-crab and no other trade name is free
- Turban Snail (*Tectus fenestratus*): its name is taken by turbo-snail and no other trade name is free

## Not staged by design

- Corals and anemones: dropped at the candidate stage by their LiveAquaria coral and anemone tags. They belong to the coral and anemone sweep.
- All freshwater fish and all catfish: out of scope.
- Pseudosesarma (Manarma) moeschii: no free trade name (the red-clawed crab names are taken). Cherax warsamsonicus: its name is already a syn (Hoa Creek Crayfish).

# Genetics Calculator: Gene Lists And Sources (Corkbark Pro, Dec 30 2026)

The calculator (`apps/reptile/www/rgenetics.js`) covers ball pythons and leopard geckos. Each gene has one inheritance
type. A morph name that isn't on these lists is shown back as "Not In The Gene List" and never guessed. Tests:
test5762 (the odds of known pairings) and test5763 (the screens).

## Ball Python

| Gene | Type | Two-copy form / note |
|---|---|---|
| Albino, Piebald, Clown, Hypo (Ghost), Desert Ghost | Recessive | |
| Axanthic (VPI) | Recessive | TSK, Jolliff and MJ axanthic are separate genes (said in the notes) |
| Lavender Albino | Recessive | A different gene from Albino (said in the notes) |
| Pastel, Enchi, Cinnamon, Black Pastel, Leopard, GHI | Incomplete dominant | Super Pastel, Super Enchi, Super Cinnamon, Super Black Pastel, Super Leopard, Super GHI |
| Yellow Belly | Incomplete dominant | Ivory |
| Fire | Incomplete dominant | Black-Eyed Leucistic |
| Banana (Coral Glow) | Incomplete dominant | Super Banana. Sex-linked (male / female makers): the odds are for the clutch, either sex |
| Mojave, Lesser, Butter, Russo, Phantom | Incomplete dominant, **one locus** (BEL complex) | A snake carries at most two. Any two of Mojave / Lesser / Butter / Russo, or a super of one, is Blue-Eyed Leucistic. Mojave + Phantom is Purple Passion; Phantom + Phantom is Super Phantom |
| Pinstripe | Dominant | Two copies look like one ("Homozygous") |
| Spider, Champagne | Dominant | A parent can't be picked with two copies: a homozygous Spider has never been proven to hatch (believed lethal), super Champagne is reported not to survive. "Super Spider" / "Super Champagne" typed in Morph reads as one copy and says why (Duet E18 #5) |

Named combinations: Bumblebee (Spider + Pastel), Killer Bee (Spider + Super Pastel), Lemon Blast (Pinstripe + Pastel),
Snow (Albino + Axanthic), Purple Passion (Mojave + Phantom). Anything else is named by its genes ("Pastel Mojave Clown").

Welfare notes shown with a pairing: Spider wobble; Champagne wobble; when both parents carry Spider or Champagne one
warning about the two-copy quarter instead (Spider never proven to hatch, super Champagne reported not to survive);
Super Cinnamon and Super Black Pastel kinks and "duckbill" heads when the pairing can make one (breeder reports; Duet
E18 #5); Super Lesser / Butter / Mojave being Blue-Eyed Leucistic.

Left out on purpose: Spider and Champagne are sometimes described as allelic (the "Spider complex"); the calculator treats
them as separate genes, which gives the same odds for every pairing except two-gene parents. Mystic, Special and the
Yellow Belly / Gravel / Spector complex aren't on the list yet.

## Leopard Gecko

| Gene | Type | Two-copy form / note |
|---|---|---|
| Tremper Albino, Bell Albino, Rainwater Albino | Recessive, three separate genes | Not compatible: a baby from two strains looks normal and is het for both (said in the notes) |
| Eclipse, Blizzard, Murphy Patternless, Marble Eye | Recessive | |
| Mack Snow | Incomplete dominant | Super Snow |
| Lemon Frost | Incomplete dominant | Super Lemon Frost |
| Enigma, White & Yellow | Dominant | |

Named combinations: Diablo Blanco (Tremper Albino + Eclipse + Blizzard, masterlist below), Raptor (Tremper Albino + Eclipse), Radar (Bell Albino + Eclipse), Typhoon (Rainwater Albino +
Eclipse), Total Eclipse (Super Snow + Eclipse), Blazing Blizzard (any albino strain + Blizzard).

Welfare notes: Enigma Syndrome; Lemon Frost skin tumors (iridophoroma), worse in supers.

Line-bred (polygenic) looks: Hypo, Super Hypo, Tangerine, Carrot Tail / Head, Baldy, Bold / Red / Reverse Stripe, Stripe,
Jungle, Aberrant, Bandit, High Yellow, Inferno, Electric, SHTCT(B). Read from Morph and said back as "Line-Bred, No Fixed
Odds" on the parent card and with the results; never counted as a gene (Duet E18 #6).

## Reading Morph And Hets (Duet E18 #2, #3)

Possible hets in the usual spellings keep their share: "66% Het X", "66 Het X", "Het X 66%", "Het X (66%)", and in the
Hets box "X (66%)". Any share the results print ("33%", "45%", "60%") reads back as the chance it stands for (the simplest
fraction printed as that share: 1/3, 5/11, 3/5), and Edit Genes keeps it. "Pos Het X", "Poss Het X", "Pos. Het X",
"Possible X", "Pos X" and "PH X" with no share count as 50%, and the parent card says so. A super's name is two copies:
"Super Yellow Belly", "Super Fire", "Black Eyed Leucistic" (with or without the hyphen).

## How The Odds Are Worked Out

Each gene (or locus, for the BEL complex) is a Punnett square of the two parents' gametes; the genes are multiplied
together. A 66% possible het parent is het two times in three, so it passes the gene a third of the time (50%: a
quarter). A baby's "possible het" is its chance of being het given that it doesn't show the gene, rounded down
(Het × Het: 66%; Het × 66% Het: 60%). Every pairing's shares add up to 100% (test5762 checks 80 random pairings).

## Sources

- MorphMarket Morphpedia: Fire (super = Black-Eyed Leucistic), Lesser and Butter (BEL complex), Banana, Eclipse, Enigma
  (dominant): https://www.morphmarket.com/morphpedia/ball-pythons/fire/ ,
  https://www.morphmarket.com/morphpedia/ball-pythons/lesser/ , https://www.morphmarket.com/morphpedia/ball-pythons/butter/ ,
  https://morphmarket.com/morphpedia/ball-pythons/banana , https://morphmarket.com/morphpedia/leopard-geckos/eclipse ,
  https://www.morphmarket.com/morphpedia/leopard-geckos/enigma/
- MorphMarket community, "Allelic Morphs aka Complexes [Ball Pythons]" (Mojave / Lesser / Butter / Russo / Phantom at one
  locus; Super Phantom; Purple Passion): https://community.morphmarket.com/t/allelic-morphs-aka-complexes-ball-pythons/113/110
- World of Ball Pythons, Lesser: https://www.worldofballpythons.com/morphs/lesser
- MorphMarket community, "Masterlist of every leopard gecko morph" (Raptor, Radar, Typhoon, Total Eclipse, Blazing
  Blizzard recipes): https://community.morphmarket.com/t/masterlist-of-every-leopard-gecko-morph-help-fill-in-the-blanks/12219
- Reptiles Magazine, "Leopard Gecko Genetics Unmasked" (the albino strains, Mack Snow / Super Snow):
  https://reptilesmagazine.com/leopard-gecko-genetics-unmasked/
- Guo et al. 2021, "Genetics of white color and iridophoroma in 'Lemon Frost' leopard geckos", PLOS Genetics
  17(6): e1009580 (semi-dominant, SPINT1, tumors): https://pmc.ncbi.nlm.nih.gov/articles/PMC8224956
- Rose & Williams 2014, "Neurological dysfunction in a ball python (Python regius) colour morph and implications for
  welfare", Journal of Exotic Pet Medicine 23: 234-239 (Spider wobble): https://www.repository.cam.ac.uk/handle/1810/245529
- Starck et al. 2022, "Malformations of the sacculus and the semicircular canals in spider morph pythons", PLOS ONE
  (inner ear in Spider): https://oa-fund.ub.uni-muenchen.de/227/1/Starck_et_al_2022_journal.pone.0262788.pdf
- Mallery & Carrillo 2016, "A case study of sex-linkage in Python regius" (Banana / Coral Glow sex-linked), Phyllomedusa:
  https://www.revistas.usp.br/phyllo/article/view/117124
- Enigma Syndrome inheritance and signs: https://www.furrycritter.com/pages/health/reptiles/leopard_gecko_enigma.htm and
  the MorphMarket Enigma page above
- Champagne wobble and super Champagne: breeder reports only (e.g. https://www.tumblr.com/pdapythons/144246058338/ball-python-morphs-with-known-issues);
  the app says "reported", not proven
- Bumblebee / Killer Bee / Lemon Blast / Snow / Ivory: https://reptiledirect.com/ball-python-morphs/ and
  https://www.morereptiles.com/ball-python-morphs/

Hobbyist and breeder sources disagree on some names and on whether some genes are allelic. Check a source before adding a
gene, and add a test in test5762 with its known odds.

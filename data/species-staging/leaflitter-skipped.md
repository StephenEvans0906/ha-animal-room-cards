# Leaflitter staging: skipped candidates

Staged in `leaflitter.json`: **37** entries (32 species, 3 morphs, 2 springtails). New source rows: `leaflitter-src.json`, an object in `ISOPOD_GUIDE_SRC` format, keyed `thebiodude13`–`thebiodude17`, `joshsfrogs52` and `wikipedia28`–`wikipedia41`. **Merge these rows into `ISOPOD_GUIDE_SRC` along with the entries**, or the `src` keys won't resolve. None of the keys clash with existing ones.

This is well short of the 100+ target. The allowed sources don't support more: almost every isopod and springtail that The Bio Dude, Josh's Frogs and Reptile Centre list is already in the guide (species, morphs and syn trade names). The remaining hobby species have only a Wikipedia page or a genus list, which gives no care data.

## How the staged entries were made (read before merging)

- **Morphs** (`laevis-confetti`, `pruinosus-party-mix`, `nasatum-lotto-mix`) carry only id, of, n, bn, syn, price, note, unc, src and checked, like existing morphs. `price` comes from the listing (1 is under $20, 2 is $20–40) and is in `unc`, because prices change.
- **Springtails** (`springtail-lilac`, `springtail-neon-albino`, both Ceratophysella sp.): moisture, temperature (75–85 °F) and fast breeding come from The Bio Dude's listings, which are a single seller, so they are in `unc`. Difficulty and ventilation follow Temperate White Springtails and are also in `unc`. `approx` explains this. No `sz`.
- **Species** (32 Armadillidium, Porcellio, Trachelipus, Venezillo and Philoscia): the name is confirmed by a Wikipedia species page, or by the Armadillidium or Porcellio genus page's species list when no species page exists (`src` is then the genus page). Care fields are copied from a congener already in the guide (A. vulgare, A. klugii, P. scaber, P. ornatus, T. rathkii, V. parvus, P. muscorum). All eight `test1390` care fields are in `unc`, and `approx` reads "all care values are genus-level, copied from …". `sz` is set only where Wikipedia gives a length (mm converted to inches). There is no `price` and no `brood`.
- Validation run: ids, names and synonyms are unique against the guide; enums and ranges are checked; every `src` key resolves; `checked` is "2026-12". After merging into a scratch copy of the repo, `test/test1390.js` passes. The only failures after merging are tests with hard-coded counts (`test1120` springtail count, `test1122` entry, approximate and Josh's Frogs counts), which need their numbers bumped.

## Merge notes

- Laevis "White Out" (Bio Dude) looks like the existing laevis "White" morph. Suggest adding "White Out" and "White Out Laevis" to its `syn`. It was not staged as a separate morph.
- Bio Dude "Lilac X Albino" mixed springtails were folded into `springtail-lilac` as synonyms, not staged separately.

## Skipped

- Bio Dude arid springtails: Folsomia candida, already in the guide as `springtail-temperate-white`.
- Bio Dude tropical springtails: Coecobrya cf. tenebricosa, covered by the existing tropical pink and tropical white entries.
- Sinella curviseta: already a `springtail-tropical-pink` synonym.
- Pseudosinella and Lepidocyrtus springtails: only a Wikipedia genus page, with no care source in the allowed sites. A blank entry would print "undefined" on the care card.
- No care source for the genus (Wikipedia page only, and no congener in the guide to copy from). Blank care fields would print "undefined" on the care card, so these were not staged:
  - Trichoniscus pusillus
  - Haplophthalmus danicus
  - Androniscus dentiger
  - Hyloniscus riparius
  - Ligidium hypnorum
  - Platyarthrus hoffmannseggii
  - Hemilepistus reaumuri
  - Eluma caelata
- No Wikipedia page, and not on the Armadillidium or Porcellio genus lists or any page from the allowed sources:
  - Porcellium collicola
  - Protracheoniscus politus
  - Lepidoniscus minutus
  - Leptotrichus panzerii
  - Porcellionides sexfasciatus
  - Chaetophiloscia elongata
  - Armadillo tuberculatus
- Ligia exotica: a wharf roach that lives on wet sea shores, not a terrarium cleanup-crew isopod.
- Millipedes and roaches: the guide has neither group, so no new categories were added, as instructed.

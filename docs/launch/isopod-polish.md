# Leaflitter Polish Pass (24 Dec 2026)

Branch `claude/isopod-polish` (from `claude/app-isopod`, with the approved icons from main). The same treatment Siphon got:
a design review with fixes, two careless-user test rounds, breeder features, and the studio row. Tests test1040-test1043.
Only `apps/isopod/src/`, `test/` and docs changed: the dashboard card (`cards/`), Siphon (`app/`), the reptile app and the
launcher icon files are untouched.

**Screenshots (412×915):** `docs/design/isopod-polish/before/` and `after/` (`capture.js` makes them again:
`node apps/isopod/scripts/build.js && node docs/design/isopod-polish/capture.js after && node docs/design/isopod-polish/capture.js after tools`).

## Design Review: What Changed

- **Theme from the new icon.** Moss green (#1d4227 → #07130a), gold #e2b65a, leaf #bdeca4 in the app only, through the
  card's own color variables, so the isopod theme's feel (serif headings, parchment care card, gold accents) stays.
  Backgrounds, cards, sheets, inputs, quick buttons, the toast and the app's own sheets all moved to the icon's greens.
- **Top bar.** The Leaflitter icon beside "Colonies" (as Siphon shows its icon on Tanks), plus a ⋯ Colony Tools button.
- **Bottom bar.** Line icons like Siphon's instead of emoji, a gold pill on the current tab, and a **badge on Today** with
  how many things Today lists (misting, protein / calcium / top-up, problems).
- **Colonies first, made the impressive page.** A stats strip (Colonies, Isopods, Due, Problems), filter chips from 4
  colonies up (All, Needs Care, Problems, Springtails, Quarantine; only the ones with something in them), and a
  **list view** grouped by species for big collections (each colony with its count, status and a quick 💧), remembered.
- **Log button.** A gold "+ Log" pill like Siphon's, with room under it so it never covers the last tile.
- **First five minutes.** "Welcome To Leaflitter" with the icon, three short steps, Add Species (gold), Try Sample
  Colonies, and Add Several Bins.
- **Tap targets.** 48 px on the card's small buttons in the app (quick buttons, Edit Care / Edit / Photo / Archive links,
  log row 📷 ✏️ ✕, money chips); the dashboard keeps its sizes.
- **More.** "More From One More Tank Studio": Siphon (its icon; opens Google Play) and Corkbark (its icon; Coming Soon).

## Breeder Features (apps/isopod/src/isobreed.js)

All from Colonies' ⋯ (Colony Tools), and Cull / Split also from the Log sheet. Every save goes through the card's own
scripts, recount, Undo and the free-tier gate: no rules of their own.

- **Add Several Bins:** species, optional morph or line, 1-50 bins, optional rough count each. Names
  "Dairy Cow (Line B) #1 … #N", continuing after the highest number already used. One toast with Undo for the batch.
- **Split Into New Bins:** from a colony, 1-20 new bins × how many in each, numbered after the source. Each is the card's
  Split (a Split / Split In pair), so delete and Edit Entry work as before. Refused when it's more than the colony holds.
  Undo takes back every split and removes the new bins.
- **Cull Or Sell Out:** Sold (price, buyer), Culled, Gave Away (a Traded), Died; How Many or "All N"; "Archive When
  It's Empty". One toast with the new count; Undo puts the count back and unarchives.
- **Morph / line names:** in the bin name, so they show everywhere (tiles, Today, log, money, search, export); the list
  view groups lines under their species.
- **Sales Log:** sales and trades with Sales / Sold / Taken In / Avg Each, fees and what was kept, Top Buyers, Best
  Sellers, a year picker, Show More, Export Money CSV and Open Money.

## Test Round 1 (Sonnet: rushed beginner with 2 colonies, breeder with 40 bins)

Fixed (test1042):
1. **DATA:** a colony never misted stayed "Tended" for ever. `isopod_add` checks a new bin off until Monday and Home
   Assistant's Monday reset unchecks it; the phone had no stand-in. The app now does that reset at start, on resume and
   on a new day (bins with a misting date follow their schedule as before).
2. **DATA:** the colony page's Split "Into" started on another colony, so a typed new bin name was ignored and the
   animals went to the wrong colony. It now starts on ➕ New Bin, and typing a name picks it.
3. **DATA:** a double tap on Today's Done logged the next colony too (the list moved up under the finger).
4. **BROKEN:** a double-tapped Save (Add, Sale, Replace Everything) landed on the bottom bar as the sheet closed, hiding
   the toast and Undo or dropping a typed sale.
5. **BROKEN:** Money's "Latest" wasn't newest first within a day.
6. **CONF:** a typed note left by a tab change was dropped silently; now it says Discarded Changes.
7. **COSM:** tap targets under 48 px on the card's buttons; the Log button covered the last tile with 40 colonies.

Left as they are (shared card behavior, the same on the dashboard; not changed here):
- "lots" / "about thirty" as a rough count is allowed by design and shows Not Counted.
- Deleting a log entry is tap twice with no Undo; deleting a Count Update makes "~30" an exact 30.
- "Bin" and "Colony" are both used in the card's wording; a Loss with blank How Many still says "Count Now".
- "$10.1" in some card toasts; "Fees more than the price?" isn't Title Case (shared.js).

## Test Round 2

(see below)

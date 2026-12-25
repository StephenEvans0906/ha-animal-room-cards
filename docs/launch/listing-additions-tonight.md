# Listing Additions From Tonight's Branches (25 Dec 2026)

Ready-to-paste lines for features being built on other branches tonight. None of them is in a listing yet: add a line
only after its branch is merged to `main`, and only once the merged code does what the line says (the rule: a listing names
only features that exist). Counts are characters as Play counts them (each bullet and emoji counts as one), each line
on its own, not counting the line break before it (add 1 for that).

Written on `claude/store-refresh` (ac197dd). Branch state was checked at 04:16 UTC:
- **Checked against code:** New Arrival Checklists (`claude/arrival-checklists`, commits 1713a90, 8fe37ef, 6ae1c75).
- **Drafts:** at 04:16 UTC these branches had no commits of their own yet: `claude/photo-timeline`,
  `claude/corkbark-share-growth`, `claude/leaflitter-charts-share`, `claude/stocking-planner`, `claude/topoff`. Their lines
  below are drafted from the feature names only. Check each one against the merged code and fix the wording before you
  paste it.

## Room Left In Each Description

| Listing | Now | Limit | Room |
| --- | --- | --- | --- |
| Siphon, Google Play (`store/listing.md`) | 3987 | 4000 | 13 |
| Siphon, App Store (`store/ios/listing.md`) | 3994 | 4000 | 6 |
| Corkbark (`store/reptile/listing.md`) | 3979 | 4000 | 21 |
| Leaflitter (`apps/isopod/store/listing.md`) | 2993 | 4000 | 1007 |

So Siphon and Corkbark need a trim for every line added. Ways to make room are at the end. Leaflitter has room for all of
its lines. After editing, update the `(N of 4000)` note and run `node test/test1311.js` (it checks the limits, the noted
counts and the guide counts).

## Siphon

| Line | Chars | Goes under | Status |
| --- | --- | --- | --- |
| `• New Arrival Checklist: acclimating, water, lights and first feeding steps for each new fish or shrimp, from the species guide` | 127 | Livestock That Stays Right | Checked (arrival.js: acclimate / drip, temp, pH or salinity, group, lights off, feed lightly, first water test) |
| `• Stocking Planner: plan a tank's stock before you buy, checked against its size, water and tankmates` | 101 | Livestock That Stays Right, after Will It Fit? | Draft |
| `• Top Off: log topping off evaporated water in one tap` | 54 | For Every Tank | Draft |
| `• Take Photo: take a photo with the camera right from the app, or pick one from your gallery` | 92 | Photos, Plants And Care | Draft |
| `• Photo Timeline: every photo of a tank, animal or colony in date order, to see it grow` | 87 | Photos, Plants And Care | Draft: say "tank" only for Siphon |

Siphon wording for the Photo Timeline: `• Photo Timeline: every photo of a tank in date order, to see it grow` (69).
On iPhone, word Take Photo the way the iPhone build does it (camera and Photos permissions; App Review reads it).

## Corkbark

| Line | Chars | Goes under | Status |
| --- | --- | --- | --- |
| `• New Arrival Checklist: warm side, humidity, UVB, hands-off days, first weigh and first feeding for each new animal, from the care guide` | 137 | For Every Animal | Checked (`ReptileModel.arrivalSteps`) |
| `• Share Animal: a picture of an animal with its species, morph and stats, ready to post` | 87 | For Every Animal | Draft |
| `• Growth charts: weight and length over time for each animal` | 60 | Snake Keeper Tools (or replace the Weight graph line) | Draft: check that length is really charted |
| `• Photo Timeline: every photo of an animal in date order, to see it grow` | 72 | For Every Animal | Draft |
| `• Take Photo: take a photo with the camera right from the app, or pick one from your gallery` | 92 | For Every Animal | Draft |

## Leaflitter

| Line | Chars | Goes under | Status |
| --- | --- | --- | --- |
| `• New Arrival Checklist for each new colony or culture, with steps from the species guide` | 89 | Care On Schedule | Checked (`isoarrive.js`) |
| `• Charts: each colony's count over time, and sales and spending by month` | 72 | Bins And Counts | Draft: Leaflitter already lists "A colony size graph", so merge rather than repeat |
| `• Breeder Money: profit per species and colony, with your best sellers` | 70 | Buying And Selling | Draft |
| `• Share Colony: a picture of a bin with its species, count and care, ready to post` | 82 | Bins And Counts | Draft |
| `• Photo Timeline: every photo of a colony in date order, to see it grow` | 71 | Bins And Counts | Draft |
| `• Take Photo: take a photo with the camera right from the app, or pick one from your gallery` | 92 | Bins And Counts | Draft |

## What's New Lines (Max 500 For The Whole Note)

Short forms for a release note, one per feature:
- `• New Arrival Checklists for new fish, animals and colonies.` (60; name only the app's own kind of livestock)
- `• Stocking Planner: plan a tank before you buy.` (47)
- `• Top Off in one tap.` (21)
- `• Take a photo right from the app.` (34)
- `• Photo Timeline: watch it grow.` (32)
- `• Share Animal and growth charts.` (33, Corkbark) · `• Charts, Breeder Money and Share Colony.` (41, Leaflitter)

`store/update2-whats-new.md` (Siphon) is at 480 of 500, so something has to come out before any of these go in.

## Making Room In Siphon And Corkbark

Ways to make room. Each of these keeps the meaning:
- Siphon: `• Calculators: water change, dosing, medication course, tank volume, hardness and salinity` →
  `• Calculators: water change, dosing, medication, volume, hardness and salinity` (saves 12).
- Siphon: `• Equipment with cleaning schedules: canisters, sponges, CO2, wavemakers` → `• Equipment with cleaning schedules` (saves 37).
- Siphon: `Made by a fish keeper with a room full of shrimp racks, for anyone with more than one tank.` can go (saves 91) if
  room is tight.
- Corkbark: `• Search every animal, entry, note, prey, morph and buyer` → `• Search every animal, entry and note` (saves 20).
- Corkbark: `• Feeding schedules: who is due or overdue, or log-only feeding for animals you don't schedule` →
  `• Feeding schedules: who is due or overdue` (saves 52).
- Corkbark: the closing line `Made by a keeper with a room full of animals. ` (46) can go, keeping the One More Tank line.

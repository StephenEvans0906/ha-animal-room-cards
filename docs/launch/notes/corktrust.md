# Corkbark trust fixes (corktrust)

From the simulated-user run (docs/launch/sim-corkbark.md). App: apps/reptile/www; dashboard card: cards/reptile-room-card.js.
Tests 6000-6003.

## Fixed

| # | What | Where |
|---|---|---|
| 1, 11 | Done For All: rows with no prey (and gravid / In Blue ones) start on Skip; the button counts what will be logged ("Log 9 Feeds", "Log 7 Feeds + 2 Refused"); each button is named for its animal ("Fed: Apollo"); "Refused Last 2" beside the name (#26) | rapp.js `bulkSheet` |
| 2 | A refusal during In Blue keeps feeding paused; only a feed or a shed ends it | rmodel.js `build`, card too |
| 3 | One calcium record: a dusted feed marks the Calcium / Vitamins job done; the Overview Dusting line counts Dusted care entries ("Dusted Last: Today") | rmodel.js careDue, rfeeders.js `dustFacts` |
| 4 | Quick Fed logs no powder (Fed With… still starts on the last one) | rapp.js `feedNow` |
| 5 | Edit Entry: Dusted off clears the powder, so "· Calcium" goes | rapp.js edit save |
| 6 | Breeding cards keep their order while the screen is open; re-sorted once left | rbreedui.js `screen` / `forget` |
| 7 | Rodent chips take the freezer size's grams when the names match (case and plural ignored) and pick that feeder; freezer feeds always save the feeder's name as prey | rapp.js |
| 8 | An early refusal never pulls the next feed earlier: the later of the schedule and refusal + retry | rmodel.js, card too |
| 9 | A Pre-lay Shed counts as a shed (Last Shed, shed list) | rmodel.js (not the card: test1435 keeps breeding out of it) |
| 10 | A Money sale for an active animal offers "Archive <Name> As Sold" from the toast | rapp.js |
| 11 | Gravid (Ovulation / Pre-lay Shed / Gravid with no clutch since, up to 90 days) pauses feeding like In Blue; a week after the clutch the first offer. A never-fed hatchling waits for its first shed (due the day after it; 21 days with none: due) | rmodel.js |
| 12 | Out Of Range: one Today row (not repeated under Needs Doing) with the reading's age, readings count for about a day, 2 °F / 3% of give, a short tip on the row and "What To Do" on the logging toast | rmodel.js, rapp.js |
| 14 | "Fed While You Were Away?" on Today when a feed is 3+ days overdue: pick the days per animal (schedule days pre-checked), one save, one Undo; Done For All has a Date; back-dated toasts say the date ("Logged (Jan 11): …") | rapp.js |
| 16 | What's Normal (free): plain tips for ball python, corn snake, leopard gecko, bearded dragon, crested gecko (group tips for other snakes and lizards) on the animal page, leading with the one that fits now, plus the guide's note; a ball python refusal toast adds the reassurance | rmodel.js `tipsFor`, rapp.js `normalHtml` |
| 17 | Temperature and Humidity charts on Growth (free): one line of readings over the target band as it steps between day, ramp and night; 24 Hours, 7 Days, 30 Days or 90 Days (Jan 1 2027: replaced the day and night lines chart) | rshare.js `hourChart`, rapp.js `readingCharts` / `hourCard` |
| 19 | Done For All: Weigh and Done For All: Shed sheets (More Options; Weigh This Clutch / Log Sheds on a clutch page) | rapp.js `batchSheet`, rbreedui.js |
| 21 | Refused (Today, the animal page) and Shed log at once with Undo; the toast's Add Details opens the entry | rapp.js `quickLog` |
| 23 | Hatchlings from Make Animals get a first feeder: a hatchling-sized freezer size (Pup / Pinky / Fuzzy / Hopper) when the mother eats rodents, else Rat Pup / Pinky Mouse, else the mother's prey and feeder | rbreedui.js |
| 24 | Hets on Add Animal and Edit | rapp.js |
| 25 | Animal rows show morph, hets and sex ("Pastel · Het Clown ♀"; species when no morph) | rapp.js `idLine` |
| 36 | Coming Up This Week lists care items and own jobs due in the week beside the next feed | rmodel.js `week`, rapp.js |

## Behavior changes older tests now follow

test1000, 1003, 1023, 1341, 1365, 2125, 2132: one-tap Shed and Refused (the form is under More), no powder on quick Fed,
back-dated toasts with the date, readings only in Today's Out Of Range row.

## Store and Pro text

Nothing to change: the Corkbark listings (store/reptile/listing.md, store/ios-corkbark/listing.md) and the Pro sheet already
say every feature is free up to 5 active animals; nothing lists charts or tips as Pro. The chart and tips were not gated.

## Rule 0 (Siphon, Leaflitter)

- Done For All count / Skip defaults, Weigh / Shed sheets, catch-up, In Blue, gravid, hatchlings, calcium, hets, morph rows:
  not applicable (Corkbark-only screens and records; neither app has a batch feed sheet or these records).
- Out Of Range: Siphon's water-test Out Of Range keeps the latest test until the next one (water values don't drift back
  on their own), so age-out and slack don't apply; Leaflitter's room temperature already says what to do (isoroom.js).
- Charts and tips: no Pro gate on charts or tips in Siphon or Leaflitter.
- Dashboard Reptiles card: #2 and #8 fixed there too; #9 left out on purpose (test1435: no breeding records in the card).

## Not done here

- Reminders / notifications and spreadsheet import / export / Bring Back All: other helpers.
- test890 (bundle over 1.65 MB) and test2401 (More groups) already fail on main before these changes.
- Full suite (Dec 31): everything else passes except Leaflitter tests 1042, 2700, 2701, 5006 and 5009 (Split / Into bins and
  cut-off text at 200%: Leaflitter files these changes don't touch). test3552 (More Options rows need kit icons) is fixed by
  adding ⚖️ scale and 🐍 shed to the shared kit's ROW_IC (apps/shared/appkit.js).

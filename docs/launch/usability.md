# Fresh-Eyes Usability Test (24 Dec 2026)

Branch `claude/launch-usability`, from `claude/launch-integrate`.

## How it ran
- The real app (`app/www`) in Chromium at 412x915. Persona A used 130% text (text-size-adjust, as in test495/496).
  The browser rig (`test/rig/lib.js`) was dressed as a **Google Play store build**: `build.json` said
  `store: "play", proForAll: false`, with a fake `NativePurchases` plugin giving the store prices ($4.99 / month,
  $39.99 / year with the 7-day trial, $99.99 lifetime) and a fake `LocalNotifications`. So the personas saw Siphon Free
  and the real Pro sheet.
- Each persona was a separate subagent. None had read the code or docs. Each one drove the app through a small
  command tool (`look`, `tap N`, `type`, `pick`, `scroll`, `back`, `choose <file>`, `shared`) and read screenshots.
  Each got a goal list and no hints.
- Round 1 used three personas (A: first betta tank; B: shrimp breeder with 40 tubs; C: 75-gallon reef). After the
  fixes, a fresh retest agent per persona ran the affected tasks again.

## Confusions, ranked (personas hit, severity)
| # | Confusion | Hit by | Severity | Status |
|---|---|---|---|---|
| 1 | Reminders: the guided setup said "Siphon reminds you when it's due", but phone reminders are Siphon Pro, and nothing said so when schedules were saved. The schedule fields sit in Edit Tank → Schedules with no word on where reminders show. | A, B | MAJOR | **Fixed**: the setup line now reads "Siphon shows it on Today when it's due." (with Pro: "…and Phone Reminders can notify you"). It doesn't name Pro on Free, because First Five Minutes (test497) keeps Pro out of the first run. The retest still learned that notifications are Pro only later, at More → Phone Reminders. Whether to say so during setup is Stephen's call. Schedules gained a hint: "Due tasks show on Today. Phone notifications come with Siphon Pro." (with Pro: "turn on More → Phone Reminders"). |
| 2 | Today's Upcoming left out a weekly water change logged today, because the window was 6 days. Persona B also saw "nothing upcoming". | A, B | MINOR→MAJOR (Today looked empty) | **Fixed**: the window is now 7 days. Retest A saw "Thu, Dec 31 · Water Change". A tank with no schedule at all now reads "Nothing Scheduled Yet" with where to set one, not "All Caught Up". |
| 3 | More → Siphon Pro was a **blank page** before the first tank (`#procard` is hidden with no tanks). | C (and found while building the harness) | MAJOR | **Fixed**: the Pro card shows when Siphon Pro is opened by name. Retest C saw the free-plan text and Unlock. |
| 4 | The free-limit box said Pro unlocks "…for one payment", but the sheet preselects the yearly subscription. | B | MINOR (trust) | **Fixed**: "for one payment" is gone. Retest B: "payment wording matches each plan". |
| 5 | The Log sheet had no Loss or Death. "Livestock" opens on Added, so a quick entry would add the dead shrimp. | B | MAJOR | **Fixed**: Loss sits beside Livestock on the Log sheet and opens the tank's Loss form. Retest B used + Log → Loss (B5 went 25 → 22). The expected kind list in test513 now includes "Loss". |
| 6 | Betta care card: "One male per tank" beside "Group: Fine Alone Or In Pairs"; "Diet: Carnivore" alone says nothing about what to feed. | A | MAJOR | **Fixed**: a non-peaceful fish with no schooling size reads "Fine Alone". Diet says what to feed ("Carnivore: Meaty Pellets, Frozen Or Live Foods", and likewise for each diet). |
| 7 | The reef test form had no Phosphate until it was added under Water Targets. | C | MAJOR | **Fixed**: the Saltwater preset tracks Phosphate (0–0.1 ppm). Retest C: "all five values had fields with no extra setup". |
| 8 | "Add Equipment" opened the whole Edit form with Equipment collapsed. | C | MINOR | **Fixed**: Equipment opens with an empty row, focused. Retest C: "fairly direct". |
| 9 | Import: a tub sheet (`Tub, Rack, Strain, Count, Gallons, Last Water Change, Notes`) put every row into one "New Tank". "Tub" was skipped and "Strain" was kept as a note. | B | MAJOR | **Fixed**: Tub / Tub Name / Bin are the Tank column, and Strain / Shrimp / Morph are Livestock Name. Retest B: "9 tubs came in separately with the right strain and count". |

| 10 | A dead snail (a Loss) was listed as "0 · Moved / Sold Out". | A (retest) | MAJOR (upsetting) | **Fixed**: the label now reads "Moved, Sold Or Lost" (row and "▸ N" button). The expected strings in test90 and test118 and the Help page changed to match. |

## Found, not fixed (and why)
- **Import of an inventory sheet (B, retest):** "Last Water Change" is read as the row's Date, and the water change
  itself isn't logged, even though "Gallons" was guessed as Water Change (Gallons): the preview showed 1 livestock
  entry per tub. "Gallons" (the tub's size) is guessed as gallons changed. An empty tub row (no strain) is dropped.
  The free limit keeps "the 3 most used" tubs active, and all 9 had 1 entry each, so the pick looked arbitrary.
  Fixing this needs importer logic for one-row-per-tank sheets (tank size, last water change as an entry), which is
  more than a wording fix, and the importer has its own tests (test181–189). Recommend a follow-up.
- **No bulk or duplicate tank add, no racks (B):** about 12 actions per tub, and the 3-tank free limit stops a
  breeder at tub 4. That's a product decision (a Duplicate Tank button, rack groups), not a small fix.
- **Reef gaps (C):** no coral species, salinity in SG only (no ppt), no "Reef" group (header reads "75 gal · Fish"),
  no Protein Skimmer / Return Pump equipment kinds, Water Insights cover nitrate only. These are data or feature
  additions.
- **Quick-action chip row scrolls sideways (A):** "10% Water Change · 30% Water…" is cut off at the edge, and A didn't
  know it scrolls. The house rule says chip rows wrap by content. Left alone because the Fold/tablet layout helper is
  editing layout CSS now. Flag it to them.
- **Floating "+ Log" covers content mid-scroll (A, C):** normal for a floating button, but both noticed. Same layout
  owner.
- **Betta temperature:** 75–80°F at setup (the tank's Betta preset) vs 76–82°F on the care card (the species).
  These are a tank target vs a species range. Fine, but worth aligning the Betta preset.
- **Betta popular picks (A, retest):** the guided setup's Betta kind suggests Ember Tetra and Amano Shrimp, while the
  betta's care card says "Semi-Aggressive · Eats Small Fish Or Shrimp". That's species data: recommend reviewing the
  Betta kind's picks. The Betta kind also sets "Water Preset: Tropical Community".
- **Loss form after logging (A, retest):** after a Loss is logged, the What box jumps back to the first animal
  ("Betta") with Loss still picked, which scared A.
- **Minor:** Quick Tips popped up mid-task (C). The Sun–Sat Fasting Days chips and "Quarantine Days" are unexplained
  (A). The search hint says "Cherry Barb" after Saltwater is picked (C). The Pro page leaves out the "Cloud Backup"
  that the More row promises (C, retest). The Money tab's "In / Net / Who" reads like accounting (A).

## Verdicts
- A (first tank): every task done. Reminders and care info were the doubts; both are fixed.
- B (breeder): "Not replacing my spreadsheet yet": bulk add, racks and inventory import.
- C (reef): "Would I pay? Not yet": reef-specific depth (corals, alk/Ca insights).

## Tests
- `test800`: Pro page with no tanks, Today Upcoming at 7 days and "Nothing Scheduled Yet", reminder hints (Free and
  Pro), no "one payment", Loss on the Log sheet, the care card's Group and Diet, the Saltwater preset with Phosphate,
  Add Equipment.
- `test801`: tub sheet headings (Tub/Bin → Tank, Strain/Shrimp/Morph → Livestock Name).
- `test513`: its expected Log sheet kinds now include "Loss".

# Duet campaign 3: everything since Dec 20, in all three apps (D1–D8)

Test the latest commit on branch `main` (e6ea6d4 or later). The ground rules are in docs/DUET.md. Read AGENTS.md first.

## Scope

- **Siphon:** Siphon has changed a great deal since your last round (ZR2, build 88). Since then:
  - the redesign;
  - two-way HA sync for the owner only;
  - the iPhone app;
  - the Pet Sitter Sheet;
  - water-test warnings and the journal PDF;
  - and on Dec 25, ten new features: Time Of Day On Water Tests, Graph Overlays, Cause Of Loss, Health Log, Away Dates, Cycling Tracker, Automatic Doses, Shopping List, Seasonal Schedules, Room Equipment, plus controller and ICP imports.
- **Corkbark** (apps/reptile) and **Leaflitter** (apps/isopod) have never had a Duet round. Their Dec 25 features are listed in docs/playbook/corkbark-gaps-2026-12.md and leaflitter-gaps-2026-12.md (see the AGENTS.md bullets).
- **Already accepted:** docs/KNOWN_ISSUES.md. Don't re-report those, but do say if one is worse than written.
- **Tools:** reuse every harness on `duet-reports`, plus the repo's own tools:
  - `npm test`;
  - scripts/phone-sweep.js;
  - scripts/phone-sweep-rooms.js (corkbark | leaflitter);
  - scripts/device/a11y.js;
  - test/iso-boot.js, and the Corkbark boot used by test2100+.

Each D item gets its own report (`reports/<date>-D<n>.md`). Label findings DATA, BROKEN, CONFUSING or POLISH, and put DATA and BROKEN first with a runnable repro. End each report with "Release blockers: none" or the list of blockers.

## D1. New data survives everything (most important)

For every new field and file in all three apps, check round trips. In Siphon:
- `extra.time`;
- `cause`;
- `health` entries;
- tank `away`, `cycling`, `autoDoses` and `seasons`;
- supply `shop` items;
- `kind:"gear"` room equipment and its `buyId`.

In Corkbark:
- `careOwn`;
- `settings.away`;
- cultures;
- dust;
- fecal;
- `checkup`;
- `forSale`;
- ship;
- `archivedWhy`;
- the handover file.

In Leaflitter:
- `line`, `gen`, `selFor` and `parent`;
- `what`;
- `ship` and `doa`;
- `sell`;
- `buyers.json`;
- `room.json`;
- the sitter `away` setting.

The round trips to check are:
- Full Backup → Restore → Undo Restore;
- the owner-only HA sync, both directions, with two devices editing the same record (Siphon and Leaflitter);
- export → import;
- older builds. Take this build's data into the previous release (Siphon 194, Corkbark 27, Leaflitter 29; check out 8546da2) and back again. Nothing may be lost or corrupted on the round trip back to this build.

Also check data from older builds opened in this build: nothing may be lost, double counted or prompted for.

## D2. Data-loss fuzz, all three apps

Use the Z2 approach: seeded, replayable, 10,000+ steps per app. Include the new actions:
- open and close health cases, including Lost → Undo;
- add, change and pause automatic doses;
- season rules;
- trips and I'm Back;
- whole-import Undo;
- room equipment ✓ Replaced, and the Money purchase;
- Corkbark Done For All Due and its Undo;
- culture jobs;
- For Sale → Log The Sale → archive as Sold;
- Leaflitter Split (including a refused one);
- Selected entries;
- the Buyer Book;
- DOA refunds.

Check the invariants after every step:
- no negative or NaN counts;
- Money totals equal the sum of their entries;
- the bottle mL Left equals the start amount minus manual and automatic doses;
- no thrown errors;
- every tap toasts or opens a form;
- export → import is identical.

## D3. Dates, trips, seasons and reminders

- **Time zones:** run in America/Phoenix, plus a zone with DST and one east of UTC, including days when DST changes.
- **Away Dates in all three apps:**
  - trips that cross a month or year end;
  - trips of one day;
  - overlapping trips;
  - a trip for chosen tanks only;
  - editing a trip that is under way;
  - reopening the Pet Sitter Sheet mid-trip.

  Nothing may show Late, and no reminder may fire on trip days. Welcome Back must list the right things.
- **Siphon Seasonal Schedules:** off-season, coming back, months with a different interval, and Feb 29.
- **Automatic Doses:** check the counts per day and the forecast date.
- **Cycling Tracker:** the stages and Looks Cycled.
- **Time Of Day:** ordering, including entries from the HA script that have no time.
- **Reminders and widget rows:** they must agree with what Today shows on the same day, and Room Equipment must be included.

## D4. Importers and hostile files

- **Siphon importer:**
  - Apex, GHL, Seneye and Hanna controller files, and ICP files. The sample files in test/fixtures/import are guesses: build variants a real export might have, such as other column orders, units, BOMs, CRLF, semicolons, decimal commas and timezone suffixes.
  - Readings To Keep, duplicate detection, whole-import Undo, and the free/Pro split for ICP.
- **Corkbark:** Import A Spreadsheet (animals, log and sensor CSVs) and the Hand Over Records file.
- **Leaflitter:** the restore of buyers and room readings.
- **Every importer, with hostile input:** huge files, deep nesting, `__proto__` keys, HTML or script in names, wrong types, empty files. Nothing may crash, hang over 5 s or inject script.

## D5. Corkbark full first round

- **Fresh user:** a brand-new keeper's first 10 minutes.
- **Then the core checks, in the style of Z1 and Z6:**
  - feeding with the freezer count;
  - sheds and weights;
  - care schedules, including Your Own Care Items;
  - quarantine;
  - brumation;
  - breeding and incubation, plus the Family Tree;
  - the Vet Sheet PDF;
  - the Pet Sitter Sheet;
  - QR labels, which must open the right animal from corkbark://a/<id>;
  - the free limit of 5 animals everywhere an animal can be created (add, import, restore, handover);
  - Pro on and off.
- **Wording:** check it against AGENTS.md, and look for anything confusing.

## D6. Leaflitter full first round

- **Fresh user**, then the same core checks:
  - counts and splits;
  - the free limit of 3 colonies everywhere;
  - Pro on and off.
- **The owner's hard rule: lines are never crossed or mixed.** Try to mix two lines or species through every path:
  - Split Into;
  - Edit Bin;
  - the dashboard card;
  - the HA `script.isopod_*` scripts;
  - import and restore;
  - a hand-made backup.

  Any way to mix them is a blocker.
- **QR labels:** the https link → leaflitter://colony/<id> must open the right colony. A bin that has been deleted must give a clear message.

## D7. Privacy, store and Pro promises

- **Personal data:** buyer names, notes and addresses, and Corkbark buyer and price data on handover, must never leave the phone except in the user's own backup file. They must not appear in:
  - share images;
  - the Available List;
  - problem reports;
  - HA sync: the Buyer Book is never synced. (Stephen's decision after D7 #2: sale buyer names and notes do go to the owner-only HA link, test builds only, to the owner's own Home Assistant, because its dashboard shows them; the privacy pages say so.)
  - logs or toasts.
- **Deep links:** QR and deep links can't be abused. Check unknown ids, injected text and very long links.
- **Manifests and plists:** check the new intent filters and URL types for exported components.
- **Store text versus code:** for each app, compare the store text and website (store/, site/) with the real Free/Pro gates. Siphon has Pro features; Corkbark and Leaflitter are free apart from the animal or colony limit. List every promise that the code breaks.

## D8. Fresh eyes: not cumbersome, accessibility, screens

- **The owner's rule:** adding features must not make an app cumbersome. Walk each app at 360px as two people: a beginner, and a big keeper (12 tanks / 15 animals / 25 bins). Report:
  - crowded screens;
  - features in odd places;
  - extra taps on the common path;
  - inconsistent words;
  - cards stacking up on Today.
- **Phone conditions:** large text (200%), a foldable, landscape, keyboard open and closed, and the status bar and nav bar insets.
- **Accessibility:** a screen reader pass and the axe checks.
- **Known issue:** the Siphon tank page's ⋮ menu sits outside the page dialog, so it isn't announced as part of it. Confirm this and say how bad it is.

## R5. Re-check the D1–D8 fixes, plus Maintenance Days

Test the latest `main`. Re-run every repro from reports/2026-12-26-D1 … D8 and give a table: finding → fixed / still broken / changed on purpose (check against AGENTS.md).
Then test the new **Maintenance Days** option in all three apps (More → Maintenance Days; per-item "Keep Exact Date" in Edit Tank / Edit Details / Edit Bin):
- every app's `maintSnap` gives the same answers for the same inputs (the shared vectors are in test2900, test2930 and test2960);
- Today, the widget, reminders, late counts and the Pet Sitter Sheet agree on the same day;
- trips still win; nothing drifts over months of logging; a job that isn't late is never made late;
- jobs more frequent than the maintenance days come around stay exact; medication, quarantine, hatch windows and cycling never move;
- the setting survives backup, restore and Undo Restore.
Known and accepted tonight: the dashboard cards don't move dates (the setting is phone only); a job that is already late can move earlier with Closest.
End with "Release blockers: none" or the list.

## D9. Every field takes only what works, old data, and upgrades from the first release

Asked by Stephen on 26 Dec 2026, after his Axolotl tank (size saved as the text "75g" with no volume number) showed gallon buttons instead of the new inch Top Off buttons. Test the latest `main`, all three apps plus the dashboard cards.

1. **Every input, every app.** List every field a person can type or pick in Siphon, Corkbark and Leaflitter (add/edit screens, Log forms, Several Tanks, settings, the importer's column mapping, Pet Sitter notes, HA voice scripts). For each, record: what type it stores, what it refuses, and what happens with junk (letters in a number, "75g", "1,5", "½", negative, 0, huge, emoji, only spaces, a date like "12/26", pasted text with line breaks). A field fails if the junk is saved and anything downstream (reminders, Today, widget, totals, dosing, inch Top Off, footprints, charts, CSV export, backup, sync, the dashboard) then shows wrong or missing results. A refusal must name the field and the fix in a toast ("Volume Must Be A Number").
2. **Old data.** Seed each app with the shapes older versions and the Home Assistant chat actually wrote: text sizes ("75g", "90 gal", "10g (rack)", "40g Breeder", "20g long", "about 31 gal cube (20x18x20 in)", "150g stock tank"), numbers stored as strings, counts of null, temperatures and humidity as text ranges ("88-90°F warm hide", "55-65%"), missing ids, missing `v`, dates in other formats, livestock rows without species, equipment with `every: null`. Check every feature works on each, or falls back plainly, and that nothing typed by the person is ever thrown away. Report every field where old text should be read as a number and isn't.
3. **Saving an old record.** Open each old-shape record in its Edit screen and save without changes, then with one change. Nothing the person typed may be lost (for example "40g Breeder" or "20g long" turned into "40 gal" / "20 gal" loses the shape, and the long footprint with it).
4. **Upgrading from the first release.** Install the first store release of each app (Siphon Play 1.0 / iOS 1.0; Corkbark and Leaflitter first releases), create data in it, then upgrade to `main`. Everything must carry over and every new feature (inch Top Off, standard footprints, Maintenance Days, Mixed Bin, line checks) must work on the carried-over data without the person editing anything.
5. **Two phones on different versions.** One phone on the first release and one on `main`, syncing the same Home Assistant lists: nothing the older phone writes may break the newer one, and the newer one must not write anything the older one destroys.

Give a table per app: field → type → junk tried → result → pass/fail. End with "Release blockers: none" or the list.

## R6. Re-check D9, and hunt each problem's whole class

Test the latest `main`. Re-run every repro from reports/2026-12-27-D9 (all parts) and give a table: finding → fixed / still broken / changed on purpose (check against AGENTS.md).
Then, because Stephen asked that every fix be checked for the whole class it belongs to, go looking for new cases of each class in all three apps and the dashboard cards:
- **Competing inputs:** any two boxes where filling both is ambiguous ("Or" fields, gallons vs inches, % vs amount, a box another box computes). Typing in one must clear the other, and what the result uses must be visible.
- **Two readers for one value:** any screen that reads a size, date, count, price, weight or temperature with its own code, so the same record reads in one place and not in another (for example "no size yet" next to results that use the size).
- **Saves that change what wasn't touched:** any Edit screen whose no-change save writes anything.
- **Junk that gets through:** any box, voice script copy or importer column that stores something a feature can't use.
List every case found, with the file and line. End with "Release blockers: none" or the list.

## R7. Re-check the R6 fixes, and hunt each class again

Test the latest `main`. Re-run every repro from reports/2026-12-27-R6 (all parts and confirm/) and give a table: finding → fixed / still broken / changed on purpose (check against AGENTS.md).
Then hunt the same four classes again in all three apps and the dashboard cards (competing inputs, two readers for one value, saves that change what wasn't touched, junk that gets through), listing every new case with file and line.
Also check the new "Due first" schedule rows in all three apps: the big line is the due status (Due In / Due Today / Overdue, colored by urgency), the small line says what was last done and the schedule, rows with two actions name which one is due, and rows with no schedule still lead with when it was last done.
End with "Release blockers: none" or the list.

## R8. Re-check the R7 fixes, and hunt each class again

Test the latest `main`. Re-run every repro from reports/2026-12-27-R7 (all parts and confirm/) and give a table: finding → fixed / still broken / changed on purpose (check against AGENTS.md).
Check the Due First rows' colors and size by reading the CSS cascade (specificity and order), not only class names, and render with Chromium if it is available.
Then hunt the four classes again in all three apps and the dashboard cards (competing inputs, two readers for one value, saves that change what wasn't touched, junk that gets through), listing every new case with file and line.
End with "Release blockers: none" or the list.

## R9

Re-run every R8 repro (all parts and confirm/) on the R8 fix build. Release blockers first: a Corkbark gear piece with Every
blank must save as No Schedule, and renaming a gear piece must change only its name (Last, kind and note kept). Then hunt
the four classes again in all three apps and the dashboard cards, the same way as R8. End with the release blockers line.
Also say, per app, whether you'd call Corkbark and Leaflitter release ready for a Google Play closed test.

## R10

Re-run every R9 repro (all parts and confirm/) on the R9 fix build. Blockers first: a Reptiles card gear rename changes
only its name (✓ since Last kept, kind/note/brand/id kept, swaps and duplicates handled like Corkbark); Corkbark Make
Animals and Edit Animal save with older long names; Leaflitter Edit Entry never deletes untouched fields and a Category
change can't bypass the line check. Then hunt the four classes again. End with the release blockers line and a plain
GO / NO-GO for starting the Google Play closed test of Corkbark and of Leaflitter on this build.

## R11. The release test: everything, on the new shared look

This is the last big round before Corkbark and Leaflitter go to Apple (TestFlight and App Review) and to Google Play
closed testing, and before Siphon's halfway beta update and iPhone 1.0.2, all from one build. The owner wants it massive:
everything that makes sense. Budget: about 70 credit (the owner has about 100 until Thursday; keep about 30 back).
What changed since R10: the shared look in all three apps (apps/shared/appkit.js; docs/design/ecosystem/AUDIT.md and the
round-a/b/c pictures), the R10 blocker fixes, and the iPhone release prep (codemagic.yaml, scripts/roomapp-ios/,
store/ios-corkbark/, store/ios-leaflitter/, iPhone wording in the billing files).

Run five parts in parallel, each on its own clean worktree, plus your own confirm/ of every blocker:
- **S, C, L (one per app, with its dashboard card):** re-run every repro from D9 through R10 (all parts and confirm/),
  hunt the four classes again, and walk EVERY flow on the new look in jsdom: add, edit, delete and undo every kind of item
  and log entry; every form's Cancel, Save and validation message; toasts confirm every action; Today ✓/Done; search;
  List / Photo Cards; Money (month switcher, tiles, Purchase, Sale, chart, Breakdown, See All Money); the detail page;
  More and the ⋮ menu; every empty state; Pro locks and the free limits (Siphon 3 tanks, Corkbark 5 animals, Leaflitter
  3 colonies); backup, Restore and Hand Over; the sitter sheet and trips. Anything that worked on R10 and doesn't now is a
  blocker.
- **U (upgrades and sync):** upgrade from every earlier build (including 2dc9f773 and the R10 fix build) to this one
  with nothing lost, view preferences included; two-phone sync; no-change saves write nothing; app and card readers agree.
- **K (the new look, new this round):** check the three apps actually match: the same kit parts, sizes, tap targets
  (48px), fonts, spacing and colors via --k-* tokens only; every button has an accessible name; nothing overlaps the
  tab bar, + Log, the toast or the safe areas; large text (2×) doesn't break the tab bar, headers or sheets. Also review the
  iPhone builds' text: no "Google Play", "Play Store" or Android wording on iPhone, and the store kits fit Apple's limits.
- Re-check Duet's R10 backlog (new findings 4-16) and say which are still open.

Browser tests and screen pictures are covered by the build session; say "covered by the build session" for those.
End with the release blockers line, then a plain GO / NO-GO for each: Corkbark to Apple and Google Play, Leaflitter to
Apple and Google Play, and Siphon's beta update and iPhone 1.0.2.

## R12. The short go/no-go: re-check the R11 fixes

Budget: about 30 credit (all that is left until Thursday). Keep it tight: no fresh full walk.
What changed since R11 (build cbd2e511 on main): the fixes for R11 blockers 1-7 and findings 8-14
(branches claude/r11-siphon, claude/r11-leaflitter, claude/r11-corkbark), plus two layout fixes found on GitHub's
machines: detail-page tabs stay on one row on a 412px phone with a wider font, and share chips wrap at 2× text.

- Re-run every R11 repro and your confirm/ of all 7 blockers; each must pass on this build.
- Re-check R11 findings 8-14 and say which are still open.
- One quick pass per app (Siphon, Corkbark, Leaflitter) over the areas the fixes touched: Siphon Today with nothing
  due; kit styles with no adoptedStyleSheets (iOS 16.0-16.3); Leaflitter counted purchases, the + Log band at page
  ends, list-row flags, focus after redraw, Money trade and fee counts; Corkbark trip tiles. Anything that worked on R11
  and doesn't now is a blocker.

Browser tests and screen pictures are covered by the build session; say "covered by the build session" for those.
End with the release blockers line, then a plain GO / NO-GO for each: Corkbark to Apple and Google Play, Leaflitter to
Apple and Google Play, and Siphon's beta update and iPhone 1.0.2.

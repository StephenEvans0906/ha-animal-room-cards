# Duet campaign 4: the last full week, all three apps at their store versions (E1–E14, then R13 and R14)

Test the latest commit on branch `main` (the commit you fetch, never older than the one named in DUET.md's queue). The
ground rules are in docs/DUET.md. Read AGENTS.md first. Already accepted: docs/KNOWN_ISSUES.md (don't re-report; say if
one is worse than written).

**Why this round:** Stephen's Duet credit ends for good on Jan 8, 2027. This week has about 500 credit (resets Jan 7,
then 500 for one last day). He wants it **super thorough**: use it. Budget per E item is about 30 credit; go over when a
part keeps finding things, and say so. Run items in parallel where you can (DUET.md rule 6: one session per item,
ports 8700 + item number).

**What's in the stores now (built from main on Dec 31):** Siphon iPhone 1.0.5 (iPad on), Play 1.0.12; Corkbark iPhone
1.0.2 (Govee), Play build 9; Leaflitter iPhone 1.0.2, Play build 10. Everything on main since Dec 28 (your R12) is new to
you: see `git log 9ed1663..main` and docs/launch/RELEASES.md's Log. The big ones:
- Siphon: free daily reminder summary, Pro per-task reminders, On These Days repeats, Log All, Loss button, Out Of Range
  warnings while logging, fish-in cycling advice, careful tankmates for bettas, fractions in number boxes, TalkBack and big
  text work, Back from a form to Log, Planned tanks as List / Photo Cards, Share Siphon, Press Back Again To Leave
  (Android), iPad layouts, update notice and What's New card.
- Corkbark: Govee sensors (Bluetooth and Govee Cloud; rgovee.js; readings saved every 30 min on the animal for the
  Temperature and Humidity charts; Log It de-dupe; the temp tile opens Add A Sensor), Done For All, Gravid / In Blue
  skips, one-tap Refused and Shed, feeding pauses, free charts, What's Normal tips, daily reminder, Add A Job with On These
  Days, spreadsheet import, Thaw card, What To Buy, weekly Automatic Backup, Cloud Backup, Genetics Calculator, care guide
  (1,466 species), keyboard-jump fix, popup rows wrap, Share, Press Back Again.
- Leaflitter: Log All Due and a bin-by-bin round, springtails don't count toward Free, Free for 5 colonies, Away Mode,
  Problems in words, breeding reserve and Sale Stock, trades and refunds apart, Pro claims / holds / shipping costs,
  nightly reminder summary, Add A Job with On These Days, import keeps lineage and Undo Last Import, Automatic and Cloud
  Backup, keyboard-jump fix, Share, Press Back Again.

**Tools:** every harness on `duet-reports`, plus `npm test`, scripts/phone-sweep.js, scripts/phone-sweep-rooms.js
(corkbark | leaflitter, `--conds base,big,small,fold`), scripts/phone-sweep-scenes-*.js, scripts/device/a11y.js,
test/iso-boot.js, test/reptile-app-rig.js (Corkbark boot; Pro = `db().settings.pro = true`), test/applook-rep-rig.js.

Each item gets its own report (`reports/<date>-E<n>.md`), findings labelled DATA, BROKEN, CONFUSING or POLISH, worst
first, each with a runnable repro. End each report with "Release blockers: none" or the list. **Rule 0:** when you find
something in one app, check the same thing in the other two and say so.

## E1. Every byte survives (all 3 apps)
Round trips for every field added since R12 and every older one: Corkbark `govee` (src, addr / device, hist points),
reminder settings, On These Days repeats, Log All entries, Loss, What's New "seen" state, view preferences. Through:
backup → restore, Automatic Backup, Cloud Backup (mock), export → import, Hand Over, the spreadsheet importers, and
**upgrades from every released store build** (Siphon iPhone 1.0, 1.0.1, 1.0.2, 1.0.3, 1.0.4 and Play 1.0.8–1.0.12;
Corkbark and Leaflitter 1.0, 1.0.1, Play builds 5/6/7/8): check out each build's commit (docs/launch/releases.json and the
Log), make real data on it, then open it with main. Nothing lost, nothing duplicated, no-change saves write nothing.
Govee history: 90 days of points round-trip, the thinning to hourly beyond 7 days is right, and the backup size stays sane
with 10 sensors.

## E2. Dates: the new year, time zones, DST, leap years
Today is the first real year rollover with users. Every date feature in all 3 apps across Dec 31 → Jan 1 2027 (and
2027 → 2028, and Feb 29 2028): due dates and Due In, streaks, On These Days, Maintenance Days, seasonal schedules, the
daily reminder summary, Away Dates and trips that span the year, ages (hatch dates, colony ages), charts across the year
boundary, the yearly journal PDF for 2026 and 2027, Money month switcher (December → January), "this year" totals. Then
phones that change time zone (Phoenix → Sydney → London), DST changes in zones that have them, and a phone clock that's
wrong by a day. Every finding with the exact fake clock that shows it.

## E3. Siphon: simulated keepers, day by day (long runs)
At least 8 different personas (a beginner with one betta, a planted-tank nerd testing weekly, a 30-tank fish room, a
shrimp breeder, a reef-curious freshwater keeper, a forgetful weekend keeper, a free user at the 3-tank limit, a Pro user
whose subscription lapses). Run each for 90-365 simulated days through the real UI (jsdom harnesses), doing what that
person would do, including mistakes, undo, and coming back after weeks away. Report what breaks, what gets slow, what
confuses, and every place they'd give up. Compare against what the store listing promises.

## E4. Corkbark: simulated keepers, day by day (long runs)
Same as E3 for reptiles and amphibians: a leopard gecko first-timer, a 40-snake ball python breeder (Genetics Calculator,
clutches, holdbacks), a chameleon keeper fighting humidity (Govee: a sensor on every enclosure, readings while open,
Log It, charts filling in, sensor moved to another animal, an animal archived with a sensor), a frog keeper with
cultures and dust, a free user at 5 animals, a Pro user who lapses, a keeper importing a spreadsheet of 120 animals, a
two-person household using backups to move data. 90-365 simulated days each.

## E5. Leaflitter: simulated keepers, day by day (long runs)
Same for isopods: a beginner with 3 starter cultures, a 60-bin breeder selling online (Sale Stock, claims, holds,
shipping costs, trades, refunds), a lines-purist who never mixes, a springtail culturist, a free user at 5 colonies,
someone away a month (Away Mode), someone importing with lineage and using Undo Last Import. Lines must never mix.

## E6. Corkbark Govee in depth
rgovee.js with mocked BLE (@capacitor-community/bluetooth-le) and a mocked Govee Cloud: permissions denied / revoked,
Bluetooth off, sensor out of range, two sensors with the same name, H5075 / H5074 / H5101 / H5110 / H5179 advert formats,
bad and edge values (0 %, 100 %, below freezing, 140 °F, °C phones), the 30-minute point rule, saving at most every 5 min
and on pause, Log It de-dupe within 10 minutes, the charts merging points and logged readings with day / night by the
animal's hours, the "Bluetooth reads only while Corkbark is open" note, free users never see Govee pitches, Cloud key
stored only on the phone. Also the Android manifest: no hardware required (test6205), Bluetooth permission text.

## E7. iPad, tablets, folds, small phones, big text
Siphon on iPad is new (1.0.5): 11" and 13", portrait and landscape, Split View and Slide Over widths (320, 507, 694),
the side rail, list + detail, forms as centred dialogs, keyboards over sheets. Corkbark and Leaflitter on iPad too.
Android tablets and folds (fold / unfold mid-form, mid-sheet). 320 px phones. Text at 1.3×, 1.6×, 2×. Nothing cut off,
covered (tab bar, + Log, toast, safe areas, status bar), or unreachable. Use the phone sweeps with every condition.

## E8. Accessibility for real
TalkBack / VoiceOver order and names on every screen and sheet, every control reachable and named, focus after every
action and redraw, live announcements for toasts, contrast in light and dark, tap targets ≥ 48 px, no meaning by color
alone (Due In colors), reduced motion respected. A blind keeper and a low-vision keeper doing a week of real tasks.

## E9. Pro, Free and the stores' rules
Free limits (Siphon 3 tanks, Corkbark 5 animals, Leaflitter 5 colonies; springtails not counted), what Free keeps when Pro
lapses with more than the limit, the trial, Restore Purchases, offer codes, the paywall wording on iPhone vs Android
(no "Google Play" on iPhone, no Apple wording on Android), Pro For Everyone never in a store build, prices match
(Siphon $4.99 / $39.99 / $99.99; Corkbark $3.99 / $29.99 / $69.99; Leaflitter $2.99 / $19.99 / $44.99). Privacy pages vs
what the code does (network calls, Govee, Cloud Backup). The store listings and What's New texts vs the apps.

## E10. Hostile input and importers
Every text field and importer with: emoji, RTL, 5,000-character names, HTML / script in names (and where they end up:
PDFs, share text, sitter sheet, notifications, CSV export), commas and quotes in CSV, wrong encodings, 50 MB files,
truncated JSON, a backup from the wrong app, a backup from the future (a higher version), duplicate ids.

## E11. Scale and speed
Siphon 50 tanks with 10 years of tests; Corkbark 500 animals with 5 years of feedings and 10 Govee sensors; Leaflitter 300
colonies with lineage 10 generations deep. Start-up time, every screen's render time, scroll, search, charts, backup and
restore time and size, storage quota near full. Report numbers and where it gets slow.

## E12. Reminders and notifications
The free daily summary and Pro per-task reminders in all 3 apps: the right items, the right time, quiet times, Away
Dates, time zone changes, 5+ grouped as one, tapping a reminder opens the right place, no duplicates after a restore or
reinstall, nothing scheduled for archived or deleted items, permissions denied.

## E13. Robustness
Offline everything; killed mid-save (every save path); two windows at once; rapid double taps on every button; Android
Back from every screen and sheet (Press Back Again To Leave only on the home screen); notification taps and share
intents into a cold start; low storage; a corrupted local store (does it recover from the journal / last backup?).

## E14. Fresh eyes against the competition
Walk each app top to bottom as a keeper who uses a competitor today (Siphon vs the top aquarium apps; Corkbark vs
ReptiTrak and similar; Leaflitter vs spreadsheets and isopod trackers). What's missing that they'd expect on day one,
what takes more taps than it should, wording that's unclear, anything inconsistent between the three apps (Rule 0),
Title Case labels, never "WC" or "tick". Rank the top 10 changes per app by how much a real keeper would care.

## R13a. Re-check the E1-E7 fixes (Ready: main 2bcff42b or later; about 50 credit)
Credit check (Stephen, Dec 31): 215 of 500 used by E1-E14, so about 285 left this week. Budget below keeps about 60 in reserve.
The E1-E7 fixes are merged (helper reports: claude/e-siphon, e-corkbark, e-govee, e-leaflitter, e-shared; tests 6400-6606).
Re-run every E1-E7 repro and confirm each fix; anything that worked before and doesn't now is a blocker. Hunt each fixed
problem's whole class once more. Not fixed on purpose (Stephen's call pending, don't re-report): E3 #5 Planned tanks in
the Free count, E3 #2 the 5-reminder cap, E2 #5 Feb 29 age rule, E4 #12 hatchlings at the limit, E4 #15 Log Only feeding,
E4 #16 Govee card on Free, E5 #6 Free wording, E6 #10 Cloud unit guess, Lights On / Off field, E7 #4 Android tablet flip.

## E15. Regression sweep after 60+ fixes (Ready: main 2bcff42b or later; about 40 credit)
About 60 fixes landed in one afternoon from five helpers working side by side. Walk each app's everyday flows end to end
(first run, add, log, Today, reminders, Money, backup and restore, Pro sheet, More) on a phone and an iPad size, looking
only for things that used to work and now don't, or two fixes that fight each other. Compare with the store builds.

## E16. Two phones, one keeper (Ready: main 2bcff42b or later; about 30 credit)
Cloud Backup and Restore between two phones in all three apps, Siphon's Home Assistant sync both ways, a restore onto a
phone that already has data, an older app reading a newer backup, and Pro bought on one phone then restored on the other.

## E17. Home Assistant side in depth (Ready: main 3ba1b19a or later; about 40 credit)
Credit check (Stephen, Dec 31 late): 256 of 500 used, about 244 left. Fix helpers are changing the apps tonight, so these
three items stay in areas the helpers aren't touching; don't re-report anything already in an E/R13a/E15/E16 report.
The dashboard cards (Fish, Reptile, Isopod rooms and the Morning Brief) against the apps: the same data must give the same
due dates, targets (day and night), Money, lines and wording. Siphon's Home Assistant link both ways at scale, with HA
restarts, a slow or offline HA, and two phones. The scripts the cards call: every button confirms success or failure.

## E18. Corkbark breeding and genetics in depth (Ready: main 3ba1b19a or later; about 30 credit)
Pairings, clutches, incubation, hatch-outs and the Genetics Calculator for the common morph sets (ball python, leopard
gecko, corn snake, crested gecko, bearded dragon): wrong odds, het/possible-het handling, line breeding, names and lineage
carried through, Free vs Pro limits on hatchlings, and what the share card and PDFs say.

## E19. Leaflitter sales, claims and Money in depth (Ready: main 3ba1b19a or later; about 30 credit)
Claims, holds, sales, shipping charged / postage paid, refunds, losses after shipping, Money by month and year, CSV export
for taxes, and how a split or rename moves sales history. Compare with what a keeper selling at expos would need.

## Stephen's Jan 1 decisions (don't re-report these as findings; check they're built as described)
Dec 31 (via Duet and confirmed in chat): Corkbark restore must ask for notification permission (blocker); the trial gap is
closed for everyone (a "Pick The N To Keep Active" chooser, nothing deleted); Siphon logging from Today is free; Planned
tanks don't count toward Siphon Free's 3 but can't be logged until Start This Tank; everyday bin names are one line;
renaming Line C into Line A is refused; E19 #1 (claims left under the old name after a rename) is a blocker.
Jan 1 ("Take your recommendations"): (1) Leaflitter's Line box alone may change to a label no other bin of that morph uses
(typo fix) and is refused if it would join an existing line; (2) Corkbark ~1 s a tap at 500 animals × 5 years is accepted;
(3) Play builds with Pro For Everyone stop honouring it 60 days after the build date, and the upload refuses that bundle for
production; (4) Siphon posts the 5 most overdue jobs plus "+N More Due Today"; (5) Feb 29 anniversaries are Feb 28 in other
years, everywhere; (6) Corkbark Edit Animal gets Lights On / Off (default 7 AM / 7 PM), used by Govee, Log It and the
dashboard cards; (7) Corkbark and Leaflitter forms are centred dialogs from 600 px wide; (8) hatchlings at the Free limit
stay Waiting, no Feed All for Log Only animals, Corkbark Free's Govee card can be hidden once, Leaflitter's listing names
what Pro adds. Jan 1, round 2 ("Yes" to all 7): the Sale form still prefills the last platform (a cleared box stays cleared);
bins with no guide link stay separate lines; the Money CSV columns don't change; the Reptiles card uses Corkbark's wording
everywhere ("Feeding Not Tracked", "N Days Ago", first feed date for never-fed animals); no corn snake / crested gecko /
bearded dragon genetics before launch; hatchling het fill-in is Pro only; pairing clutch mates or a parent with its
offspring shows a warning; "Super Raptor" reads as Raptor with a note; Spider can't be two copies; a possible het with no
number is 50%; buying Pro brings animals/colonies parked at the Free limit back automatically in Corkbark and Leaflitter.
Left for later (not blockers): Siphon Bring Back All for parked tanks; the nightly Android backup's other-phone check;
hand-set wrong phone clocks in backup ordering. Also left for later (not blockers): E7 #4 Siphon Android tablet layout flip when the keyboard opens.

## R13b. Re-check the E8-E19 and R13a/E15/E16 fixes (✅ ready: main e59daba1 or later; about 80 credit)
Same as R13a for E8-E19, R13a, E15 and E16: all merged on main at e59daba1 (helpers claude/f-siphon, f-corkbark, f-leaflitter,
f-perf, f-shared, merge-f, g-fixes, h-fixes, i-decisions). Check each blocker in reports/2026-12-31-E-summary.md first, then
each finding, marking it Fixed / Partly / Not Fixed / Regressed with a repro for anything not Fixed. Also check Stephen's
Jan 1 decisions above are built as described (round 2's card wording, clutch-mate warning and Pro auto bring-back are still
being built: skip those three and say so). Re-run Duet's E11 benchmarks and report before/after numbers.
Report to reports/2027-01-01-R13b.md on duet-reports, with a blocker list at the top.

## R14. Final go / no-go on the release candidate (Jan 7, the last day's credit)
The build Claude names in the queue: re-run R13a/R13b's repros, one full pass per app on the areas changed this week, upgrades
from every store build, and a plain GO / NO-GO per app per store for the Jan 8-9 submission.

New since R13b (built Jan 1; check these too):
- Corkbark Pro live readings (Govee): temperature and humidity on each animal's list row, the "Off Target Now" card on Today, and the Low / High / % In Band line under each chart. Free shows none of it. A stale sensor says "Sensor Not Reporting", never In Range.
- Corkbark and Leaflitter: buying Pro (or restoring it) brings back every animal or colony parked at the Free limit, with one toast and Undo. Anything archived by hand stays archived.
- Corkbark Breeding: pairing clutch mates, or a parent with its own offspring, shows one warning line on the pairing row and the Odds view. It doesn't block the pairing.
- Reptiles dashboard card (Siphon's dashboard): Corkbark's wording ("Feeding Not Tracked", "3 Days Ago", first feed date; "↑ $X vs Nov", a Fees row). The Fish and Isopod cards should be unchanged.
- Store builds must have no Home Assistant link or text (the owner test builds read Home Assistant sensors; that isn't in scope for Duet).

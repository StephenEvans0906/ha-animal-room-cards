# Competitor complaint check (2026-12-24)

Branch `claude/launch-competitor-gaps`, tests test850–test852. This report names other apps so the evidence can be checked.
None of their names go into the app or the store text.

## How the evidence was gathered (read this first)
- The sources are web search results for store pages, review sites and hobby forums. **Most of it is from search
  snippets, not pages read in full**: justuseapp, appshunter, chrome-stats and appfollow refused automated fetches.
  Read the linked page before quoting anything.
- **No Reddit evidence.** Reddit is closed to the crawler, so no r/Aquariums, r/PlantedTank, r/shrimptank or
  r/ReefTank threads were read. Hobby forums stand in for them: Reef2Reef, Aquarium Co-Op, PlantedTank.net,
  FishLore, UKAPS, ReefCentral and others.
- No usable reviews turned up for "Tank Journal", "Reef Tracker", "My Aquarium Manager" or ReefBuddy.
- The samples are small, and many reviews are old (2015–2021). The ranking is by how many different apps showed the
  same complaint.

Siphon was checked two ways: by reading the code, and by running the app in the jsdom harness (`test/app-boot.js`).
For the stocking check, `SpeciesData.fit` was run on made-up tanks.

## Complaints, ranked, and where Siphon stands

| # | Complaint (apps) | Siphon | Notes |
|---|---|---|---|
| 1 | **Data loss** after an update, a re-subscribe or a new phone (Aquarimate, Reef Buddy, Reefi, Aquarium Note, ReefBeat, Aquarium Log) | **Handled** | Data stays on the phone with no account. Siphon makes a weekly automatic backup, has a one-file backup and restore, CSV export, and Cloud Backup (Pro; restoring is free). The emulator checks that an update keeps the data (TESTING.md). Photos and backups belong to another helper. |
| 2 | **Reminders** that stop firing or fire in bursts (Aquarium Log, Aquarimate, Fishkeeper, AquaticLog, BlueIQ, UKAPS tracker) | **Not checked here** | Reminder reliability belongs to another helper. Siphon has reminders you can act on (Pro) and Today / widgets (free). |
| 3 | **Login or internet required**, broken password reset (Reef Buddy, Fishkeeper, AquaHome, AquaticLog, ReefBeat) | **Handled** | There is no account and everything works offline. |
| 4 | **Paywall and price**: paying twice, one free tank, data you can read but not edit (Aquarimate, AquaticLog, AquaCalculator) | **Handled** | 3 tanks are free. When Pro ends, nothing is deleted: the extra tanks are paused, and you can still read, share and export them (`_pausedHtml`). Restoring a backup is free. |
| 5 | **Crashes and slowness** (Aquarium Manager, Fishkeeper, AquaHome, Aquarium Note, ReefBeat) | **Not checked here** | This belongs to the performance helper. test54 covers crash safety while saving. |
| 6 | **Rigid logging**: can't change a test's date or time, can't add notes, can't log several a day (AquaHome, Aquarimate) | **Mostly handled** | The Water Test form has Date and Note, Edit Entry changes either one later, and you can log any number of entries a day. There is **no time-of-day field**, though (see "Too big for this branch"). |
| 7 | **Species data and stocking**: inaccurate entries, missing species, "7 Oscars in a 75 gal is fine" (AquaHome, Fishkeeper, Aquabuildr) | **Was partly handled → fixed** | Will It Fit? checked each species' minimum tank but never the fish together. 7 Oscars in a 75 gal came back "Looks Like A Good Fit", the same mistake a rival's 1-star review describes. **Fixed (test850).** Missing species: you can type any name for a livestock row; there just isn't a care card for it. |
| 8 | **A new water value applies to one tank only** (Aquarimate) | **Was partly handled → fixed** | Custom values (Copper, Silicate…) and hand-typed targets had to be typed again on every tank. **Fixed (test851).** |
| 9 | **Ads** (Aquarium Manager) | **Handled** | No ads. |
| 10 | **Support never answers** (Aquarimate) | **Handled in the app** | Send Feedback (siphon.app.help@gmail.com) includes the build number. Actually answering is up to Stephen. |
| 11 | **Units**: liters only, unclear US or UK gallons (Aquarimate, an Aquarium Calculator) | **Handled** | US units everywhere (gal, in, °F). Metric is left out on purpose because the app is US-only. |
| 12 | **No export** (Aquarimate, Aquarium Note had HTML/XML only) | **Handled** | Log, Money and water-test CSVs, a backup file, and import from a spreadsheet or another app. test785 round-trips the export. |
| 13 | **Abandoned app**, removed from the store (Aquarium Note 1) | n/a | Exports and backups mean users aren't locked in. |
| 14 | **Test-strip photo reading is inaccurate** (Test Strip Scanner, JBL ProScan) | **Not offered** | Siphon has no camera reading, so it can't misread one. Typing values stays the safe default. |
| 15 | **Can't mark a fish dead and keep its history** (Aquarium Assistant) | **Handled** | Loss entries lower the count and stay in the log. Rows at 0 move to a Gone list. |

## Fixed on this branch
1. **Will It Fit? counts every fish together** (`app/www/species.js` `crowd`, wording in `_fitLine` "crowd"; test850).
   - **The rule:** take the largest guide tank among the fish (meant for one fish, or one group of a schooling kind).
     Add 0.12 × adult length² gal for every other fish. Fish and amphibians count; shrimp and snail colonies don't.
   - **The result:** over 1.15× the tank is "worth knowing" ("A heavy load: … Plan on strong filtration and more water
     changes."). Over 1.5× is a conflict ("Too many fish for this tank: 7 Oscars suit 165+ gal; it is 75 gal.").
   - **Calibration:**
     - Fine: a 55 gal with 2 Angelfish, 15 Rummy-Nose, 6 Corydoras and a Bristlenose; 8 Neons in 10 gal; 2 Fancy
       Goldfish in 40 gal.
     - Worth knowing: a pair of Oscars in 75 gal.
     - A conflict: 7 Oscars in 75 gal, 30 Neons in 10 gal, 10 Fancy Goldfish in 40 gal.
   - **A tank that's already full:** adding a few small fish says "already heavily stocked" (worth knowing), not a new
     conflict. This applies to Stephen's own Murder Bowl and bichir tank (test fixtures).
   - **A tank too small for even one fish:** the size line says so, and the crowding line appears only if a tank big
     enough for one would still be crowded.
   - Stephen's other test tanks and the existing tests 470–473 keep their verdicts.
2. **Same As Another Tank** in Edit Tank's Water Preset menu (test851).
   - It lists every other tank that tracks water values, with how many ("Reef Display (3 Values)").
   - Picking one copies its values, targets and custom values, and its preset when it has one (so a marine tank stays
     salt). The toast says "✅ Copied 3 Water Values From Reef Display: Change Any Target, Then Save", and Save stores
     them.
   - It works in both the dashboard and the app layout.
3. **Test Timer** on the Water Test form (test852): 1 / 3 / 5 Min buttons for a liquid kit's wait.
   - Start and stop each show a toast. The time left survives a redraw because it's worked out from the end time.
   - Time's Up shows a toast and buzzes, even if the form was closed in the meantime.
   - Logging still works while it runs.
   - Limit: the countdown runs only while Siphon is open. A phone notification when Siphon is in the background would
     need the native reminders plugin (below).

## Too big for this branch (estimates)
- **Time of day on water tests**, for reefers who test alkalinity morning and evening: about 3–4 h. It touches
  the record format, the HA scripts and sync contract, the CSV and import, and the graphs.
- **A Test Timer that rings while Siphon is in the background**: about 2 h. It would schedule a one-off local
  notification through the existing reminders plugin (Android and iOS), and it belongs with the reminders helper.
- **Your own species with a care card** (for fish the guide doesn't have): about 4–6 h: the form, saving, search
  and Will It Fit? support.
- **Crowding on the tank's own Species Tips** (not just Will It Fit?): about 1 h, using the same `crowd`. I left it
  out so existing tanks don't suddenly get a new warning without Stephen deciding.

## What happy reviewers praise, and whether Siphon has it
| Loved | Siphon |
|---|---|
| Charts and trends of water values (most praised) | Yes: a graph per value, targets, falling KH/pH/GH warnings, nitrate insights (Pro) |
| Reminders that work | Yes (Pro phone reminders; Today and widgets free); reliability is another helper's area |
| Many tanks in one app | Yes (3 free, unlimited Pro; Log For Several Tanks) |
| Easy to use | Set Up My First Tank, one-tap logs, widget logging |
| A developer who answers | Send Feedback; depends on Stephen |
| Free for a tank or more, export usable in other tools | Yes: 3 free tanks; CSV with one row per entry |
| Photos, tracking everything | Yes: tank, livestock and plant photos; plants, gear, doses, money |
| Test timers | **Added on this branch** |
| Species and plant database | Yes: 554 species and 167 plants, with Will It Fit? |

## What forum users actually use instead
Spreadsheets, because they're fast to type into and you can make your own graphs. Also paper notebooks (no crash
risk, any number of entries), Word or Docs journals, and controller software. Siphon's answers to those: importing
from a spreadsheet (CSV or Excel), CSV export, notes on every entry, and keeping everything on the phone.

## Sources
- Aquarimate: https://apps.apple.com/us/app/id587215055 · https://appshunter.io/ios/app/587215055/reviews ·
  https://play.google.com/store/apps/details?id=com.wiselogic.aquarimate · https://www.plantedtank.net/threads/aquarimate-app.807018/
- Reef Buddy: https://apps.apple.com/us/app/reef-buddy/id1593580822 · Reefi: https://apps.apple.com/ca/app/reefi-aquarium-tracker/id6756351188
- Aquarium Note: https://www.reef2reef.com/threads/aquarium-note-app.870813/ · https://www.appbrain.com/app/aquarium-note/com.dyhwang.aquariumnote
- ReefBeat: https://www.reef2reef.com/threads/reefbeat-app-not-working.698093/ · https://www.reef2reef.com/threads/reefbeat-crashing.1106325/ · https://play.google.com/store/apps/details?id=com.hippotec.redsea
- Aquarium Log: https://www.appbrain.com/app/aquarium-log-tank-management/com.kosick.aquadiary.android
- Fishkeeper: https://apps.apple.com/us/app/fishkeeper/id6473835925 · https://play.google.com/store/apps/details?id=com.superb.fishkeeper
- AquaticLog: https://apps.apple.com/us/app/aquaticlog/id583895470 · https://appshunter.io/ios/app/583895470/reviews · https://chrome-stats.com/d/aquaticlog.mobile.android
- AquaHome: https://apps.apple.com/ca/app/aquahome/id1560830257 · https://chrome-stats.com/d/com.aquahome
- Aqueon BlueIQ: https://play.google.com/store/apps/details?id=com.central.blueiq.app
- UKAPS tracker: https://www.ukaps.org/forum/threads/aquarium-tracker-app-for-tracking-planted-tanks-parameters-logs-reminders.79049/
- AquaCalculator: https://apps.apple.com/us/app/id1247415345 · Aquarium Manager: https://apps.apple.com/us/app/aquarium-manager-tank-log/id614505498 · https://justuseapp.com/en/app/614505498/aquarium-manager/reviews
- Aquabuildr: https://apps.apple.com/us/app/aquabuildr/id1568234361?see-all=reviews
- Aquarium Assistant: https://play.google.com/store/apps/details?id=com.aitoros.aquariumassistant · https://forum.aquariumcoop.com/topic/50242-aquarium-tracker-app/
- Calculators and units: https://play.google.com/store/apps/details?id=com.november31.aquarium_calculator
- Strip scanners: https://apps.apple.com/us/app/test-strip-scanner/id6453356600 · https://play.google.com/store/apps/details?id=de.jbl.proscan
- What people use: https://www.reef2reef.com/threads/what-do-you-actually-use-to-track-your-water-parameters-im-shocked-by-how-bad-the-options-are.1149384/ ·
  https://www.reef2reef.com/threads/curious-%E2%80%94-what-do-you-all-actually-use-to-track-your-parameters.1152199/ ·
  https://www.reef2reef.com/threads/best-app-for-tank-tracking.1062207/ · https://www.reef2reef.com/threads/tracking-parameters.704900/ ·
  https://www.reef2reef.com/threads/spreadsheet-for-tracking-and-graphing-tank-values.972487/ · https://www.reefcentral.com/forums/showthread.php?t=2499807 ·
  https://forum.aquariumcoop.com/topic/190-aquarium-record-keeping/ · https://forum.aquariumcoop.com/topic/39779-favorite-tank-track-app/ ·
  https://www.fishforums.net/threads/best-app-for-aquariums.499122/ · https://www.fishlore.com/aquariumfishforum/threads/app-or-notebook-tank-logbook.265532/ ·
  https://www.ultimatereef.net/threads/reef-logbook-and-notekeeping-how-do-you-do-it.922474/

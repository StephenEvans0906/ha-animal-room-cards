# Import From Spreadsheet Or App: research and help text

Job: Spreadsheet Import (2026-12-23). The importer itself is `app/www/importer.js` (rules in AGENTS.md, tests 180–189).

## Which apps can export, and in what format

Research: one Sonnet helper with web search, 2026-12-23. Rule for a preset: only an app whose export headings are confirmed
from its own docs, a help page, or a real published sample file. **No app met it, so Siphon ships no app presets**: every
file goes through the general heading matcher, which handles the usual layouts (one row per test, one value per row with
units, purchases, livestock).

Limits of the research: the helper could not open reef2reef.com or aquaticlog.com from the session's network, and most
findings come from search result summaries, not the pages themselves. "Reported" below means a store listing or article
says the app exports; it does **not** mean the columns are known. Column headings are unconfirmed for every row.

| App | Platform | Exports? | Format | Columns confirmed? | Source |
|---|---|---|---|---|---|
| Aquarimate | iOS, Android | Not established (reviews ask for export) | Unknown | No | https://www.aquarimate.com/features/parameters/ |
| Aquarium Note | Android | Reported | HTML, XML, backup (no CSV found) | No | https://reefbuilders.com/2015/04/27/aquarium-note-android-free-log-app/ |
| Aquarium Log – Tank Manager | iOS | Reported | CSV (measurements, diary) | No | https://apps.apple.com/us/app/aquarium-log-tank-manager/id1621042664 |
| Aquarium Log: Water Tests | iOS | Reported | 4 CSV tables, JSON backup | No | https://apps.apple.com/ca/app/aquarium-log-water-tests/id6807072625 |
| Aquarium Log (dustline) | Android | Reported (paid) | CSV | No | https://play.google.com/store/apps/details?id=com.dustline.aquariumlog |
| My Aquarium (novaapps) | Android | Reported | CSV, PDF, backup | No | https://play.google.com/store/apps/details?id=de.novaapps.meinAquarium |
| AQma Aquarium Log | Android | Reported | CSV, PDF | No | https://play.google.com/store/apps/details?id=pl.aqma.aqma_aquarium_log |
| AquaticLog | Web | Conflicting (old Measurements export; Pro spending CSV) | Unknown | No | https://www.aquaticlog.com/faq |
| Apex Fusion / Apex | Web, controller | Partly (controller XML; Fusion CSV per a third-party guide) | XML / CSV | No | https://reeftanker.com/blog/neptune-apex-data-logging-guide/ |
| Trident (Neptune) | via Fusion | Unknown | Unknown | No | https://help.neptunesystems.com/getstarted/trident/faq/ |
| Hanna Lab | iOS, Android | Reported | CSV, PDF | No | https://play.google.com/store/apps/details?id=com.hannainst.hannalab |
| Red Sea ReefBeat | iOS, Android | Dosing log only (no water-test export found) | Unknown | No | https://redseafish.com/smart-hardware/reefdose/ |
| Triton ICP | Web | Reported | CSV, PDF | No | https://reefbuilders.com/2023/07/12/the-reef-builders-big-icp-test-review-by-sanjay-joshi/ |
| ATI ICP | Web | No CSV found | PDF | No | https://github.com/Thomasbonh/reef-icp |
| Seneye | Web/PC | CSV from support on request (reported) | CSV | No | https://github.com/The-Nautilus-Project/tnp-seneye-harvester |
| AquaHome | Android | Not established | Unknown | No | https://play.google.com/store/apps/details?id=com.aquahome |

Not established either way (searched, nothing found): Fishi, Aquarium Assistant, Tank Journal, ReefBuddy, Reef Tank
Manager, Reef Log, Aquarium Helper, MyAquarium, API, Tetra, Seachem and Salifert apps. That doesn't mean they can't export.

Hobbyist spreadsheets (Reef2Reef "My Reef Tracking", Aquarium Co-Op forum journal, Betta Fish forum sheet, paid Etsy
logs): no standard layout; the common pattern is a Date column plus one column per value (freshwater: pH, ammonia,
nitrite, nitrate, GH, KH, temperature; reef adds salinity, alkalinity, calcium, magnesium, phosphate), sometimes water
change % and notes. That is the importer's default layout, and its synonym table starts from these names.

### Getting presets later
Collect one real export per app (a tester's own file, or a sample on the app's help page), confirm the header line,
then add a `PRESETS` entry in `app/www/importer.js` plus the file in `test/fixtures/import/` and a test (test189).
Suggested order: Hanna Lab, Triton ICP, Apex Fusion, Aquarium Log, My Aquarium, AQma, AquaticLog.

## Help section text (for the website)

**Bring Your History Into Siphon**

Already keeping a log in a spreadsheet or another aquarium app? Bring it with you. Importing is free.

1. Save your log as a CSV file. In Excel: File → Save As → CSV (Comma Delimited). In Google Sheets: File → Download →
   Comma Separated Values (.csv). From another app, look for Export or Share As CSV in its settings. Siphon also reads
   Excel workbooks (.xlsx), and can bring in every sheet as its own tank.
2. In Siphon, open ⚙️ Backup & Phone Data and tap 📊 Choose A File under Import From Spreadsheet Or App.
3. Check the columns. Siphon guesses what each column holds (Date, Tank, pH, Nitrate, Water Change and so on) and shows
   a few values beside it. Change any guess that's wrong, keep a column as a note, or skip it. If your file doesn't say
   something Siphon needs, such as which tank it's for, or whether 03/04 means March 4 or April 3, it asks once.
4. Check the preview: how many tanks, tests and water changes will come in, which tanks are new (rename them, or import
   into a tank you already have), and any rows that were skipped and why.
5. Tap Import. Everything comes in at once, with an Undo button if you change your mind.

Good to know:
- Nothing on your phone is replaced; imported entries are added beside what's there.
- Importing the same file again skips the rows that are already in, so you can import an updated copy of your log.
- Temperatures in °C, hardness in ppm, alkalinity in meq/L and salinity in ppt are converted for you.
- Not sure how to lay out your sheet? Tap ⬇️ Download A Template for a CSV with the right headings and two example rows.
- On Siphon Free (3 active tanks), extra tanks from the file come in archived, with all their history; Siphon Pro brings
  them back.

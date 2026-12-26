# Since The Last Store Release

Made by `node scripts/since-release.js` on 2026-12-26 at `3368fbc8`. Each list is what that store's users don't have yet. Commits that only touch tests, docs or CI, and merges, are left out.

## Siphon

### Google Play: last 1.0.8 (versionCode 8), Closed testing, from `e2ac8b8` on 2026-12-24 (Live to closed testers)

109 user-facing commits since:

- 2026-12-26 `63b09177` Maintenance Days: show a changed rhythm on schedule lines; Corkbark trip ranges end on the last day away
- 2026-12-26 `d4b1ac38` Leaflitter Mixed Bin (Cleanup Crew): opt-in mixed bins take any species; their animals go only into Mixed bins; off only while one kind came in; not on the Available List or waitlist; isoLog, isopod_add and the HA prompt honor it (tests 3007, 3008)
- 2026-12-26 `4d1ef063` R5 Maintenance Days fixes: stable snap, later days worked out as that day, Undo Last Import keeps settings
- 2026-12-26 `5139621c` Leaflitter Keep Lines Pure (Duet R5 blockers 1-4, findings 10, 11, 12, 16)
- 2026-12-26 `80eec435` Leaflitter: Maintenance Days (due dates move onto chosen weekdays; Keep Exact Date per bin; tests 2960-2962)
- 2026-12-26 `47be5e04` Siphon: Maintenance Days (due dates move onto chosen weekdays; Keep Exact Date per tank; tests 2900-2902)
- 2026-12-26 `cdb7bb6c` Leaflitter: lines and species never mixed (Duet D6 B1-B5, #6, #7, #8, #10, #12-#14)
- 2026-12-26 `0cc597fd` D8: screen reader and screen flow fixes across the three apps
- 2026-12-26 `2e8f31c3` Leaflitter: Duet campaign 3 fixes (sync, restore, labels, trips, sales)
- 2026-12-26 `b23c3c91` Siphon data fixes from Duet campaign 3 (D1 #1 #2 #3 #9, D2 S1 S2)
- 2026-12-26 `62f80f2d` Importers: fix Duet D4 findings (Corkbark °C, zones, renamed tanks, hostile files)
- 2026-12-26 `dce32d0b` Away Dates, seasons, cycling, pump forecast and Pet Sitter Sheet fixes (Duet D3, D2 L4)
- 2026-12-26 `2ab027cd` D7: name every Siphon Pro gate, Pro sheet says why it opened, privacy pages and label links
- 2026-12-26 `edc5657d` Corkbark: unique animal ids, Restore keeps the free limit, samples left out of Make Animals' room, Dusting for insect eaters by guide, first feed from checklist / add day, Pro sheet says why, wording
- 2026-12-25 `bc782df0` Siphon flow after batch 4: new features stay out of the way until they matter (test2440)
- 2026-12-25 `e6ff60e8` Batch 4 follow-ups: Health undo, controller thinning, Room Equipment reminders and purchase, extras chunk
- 2026-12-25 `1fefbe8e` Away Dates / Cycling: guard app.js when ARC isn't there yet (test34); Add Tank box resets when the form closes; help spacing
- 2026-12-25 `0339e714` Leaflitter selling: keep the dashboard Sale form byte-identical; bin label manifest step after billing (test510, test1416, test1930)
- 2026-12-25 `4ae08437` Room Equipment and controller / ICP imports (gap report items 6 and 8)
- 2026-12-25 `ab2cc5e5` Leaflitter selling: Buyer Book + Waitlist, Available List, shipping + DOA, Bin Labels with QR, supply batches + Shopping List
- 2026-12-25 `58916bbe` Shopping List: empty line in sentence case (test505)
- 2026-12-25 `e6b31e01` Away Dates and Cycling Tracker (Siphon, free)
- 2026-12-25 `3e94266e` Leaflitter Room And Trips: Room Reading with Too Warm / Too Cold lines, Away Dates (test2240-2242)
- 2026-12-25 `85787bdb` Time Of Day on water tests (Free) and Graph Overlays (Pro) (test2000-2002)
- 2026-12-25 `7befd323` Cause Of Loss and Health Log (gaps 2 and 7)
- 2026-12-25 `a8a03d88` Corkbark Group A: Your Own Care Items, Away Dates, Done For All Due
- 2026-12-25 `378130c8` Siphon gaps 5 and 10: Automatic Doses (Pro), Shopping List, Seasonal Schedules
- 2026-12-25 `a00da6b4` store.js idle warm-up: requestIdleCallback checked on window (test1851)
- 2026-12-25 `4ae8d61b` Siphon Pro sheet: with no store billing it says why instead of waiting for prices (test1933)
- 2026-12-25 `6fd0e490` Siphon speed: a save reuses unchanged work (parsed entries, habits, FishLogic ids, idle fingerprints); pure date/name helpers memoized (test1932)
- 2026-12-25 `2fcca120` Screen readers: Money tables without half-made table roles, Leaflitter heading levels, Pet Sitter Sheet focus back on its opener (test1931)
- 2026-12-25 `9f2263a2` Device checks: Siphon applayout inset/aspect-ratio fallbacks, Leaflitter sheet focus from the last tap, report
- 2026-12-25 `2c0db90d` Device checks: screen reader fixes (Leaflitter dialogs and focus return, Corkbark current tab, Money header row), perf and a11y scripts, report (test1852)
- 2026-12-25 `9c5d83b8` Device checks: inexact reminders in Corkbark and Leaflitter, old-WebView CSS fallbacks and floor page (test1850, test1851)
- 2026-12-25 `0666a7a5` Siphon phone sweep: sheets and popups stay between the status bar and the taskbar, keyboard close no longer shifts a popup, 48px tap targets; reusable scripts/phone-sweep.js
- 2026-12-25 `fc0ee4ac` Phone-conditions sweep of Corkbark and Leaflitter: Corkbark sheets float centered (no drop when the keyboard closes) clear of the gesture bar and toast; Leaflitter sheets' backdrop reaches the bottom; Got It beside its title; 48px targets; Pet Sitter Sheet ends above the toast
- 2026-12-25 `4c57827d` Sheets stay clear of the status bar and taskbar: Leaflitter popups scroll inside themselves (backdrop to the bottom); the Pet Sitter Sheet header covers the status bar and Share ends above the taskbar (all three apps)
- 2026-12-25 `abeb4f81` Guides v2.2: LiveAquaria, Aquasabi and Aquarium Glaser as second sources
- 2026-12-25 `7ee8761f` Tankmates you can trust: solo and rival kinds never show as Good Tankmates
- 2026-12-25 `974b0a39` Pet Sitter Sheet in Siphon (sitter-siphon.js; More row and tank page ⋮; sitter.json in Full, automatic and Cloud Backup); toast above the sheet (html.sitter-open); run.js: test1450-1457; AGENTS.md and docs/playbook/sitter.md
- 2026-12-25 `9ae6ed84` QA night round 4: Leaflitter keeps a day's order outside Arizona; Edit Entry can't take out more than the bin holds
- 2026-12-25 `ae096c6b` Breeding: journal table, sync and backup tests, HA note, screenshots (test1423-1426)
- 2026-12-25 `7c1d4d5d` Supplies run-out: entries with no logged time count from the next day; backdated doses say nothing (test1411)
- 2026-12-25 `379c6f77` Siphon arrival checklist polish: same words as the other apps, Done dates, auto-check from a Water Test, rename/zero/archive/two-arrival/double-tap/broken-record cases, sync and backup proof, focus kept, big text (tests 1360-1363)
- 2026-12-25 `5fb4285f` Pet Sitter Sheet in Corkbark (rsitter.js; More row and an animal's Details button; settings in db.settings.sitter) and Leaflitter (isositter.js; More row and a colony's Sitter Sheet button; sitter.json + backup); core: days given as a list; tests 1453-1456
- 2026-12-25 `6596ace8` Supplies run-out: CO2 refill forecast, reminders, Today line, backups; docs and screenshots (test1414-1416)
- 2026-12-25 `89b01109` Photo Timeline in Siphon, Corkbark and Leaflitter: every photo kept, dates and ages, cover, captions, delete with Undo, Before & After with Share (tests 1330-1339)
- 2026-12-25 `68cad4ae` Breeding view in Siphon: Spawn and Fry Seen, per-animal Breeding cards, colony chart, room summary (test1420-1422)
- 2026-12-25 `a8d9d315` Supplies run-out: bottle size, mL Left from doses, New Bottle, forecast math (test1410, test1411)
- 2026-12-25 `3f699a47` Sitter sheet core: plain feed headline, fast days in How Often, sections kept on one page; docs/playbook/sitter.md
- 2026-12-25 `4aa55c98` Fish Room summary line: N Top Offs Due, counted apart from water changes (test1402)
- 2026-12-25 `db11c645` Siphon: the second toast button keeps Undo's own 48px hit-area rule (test750)
- 2026-12-25 `41dbc26c` Pet Sitter Sheet core: app/www/sitter.js (schedule math, sheet, text, PDF / image layout, shared screen); journal.pdf takes the creator name; test1450
- 2026-12-25 `9c858398` QA night round 3: Corkbark keeps a day's order outside Arizona; widget counts; Leaflitter quarantine on Today
- 2026-12-25 `08bc623a` Guides v2.1: Cherax boesemani finds the crayfish; Baby Tears offers HC Cuba and Pearlweed
- 2026-12-25 `df9a7610` Siphon: Top Off as its own log kind (gallons, own schedule, never a water change)
- 2026-12-25 `94727f52` Stocking Planner in Siphon: Plan A Tank / Plan Additions, whole-list check, Good Additions, Turn Into Tank (tests 1370-1375)
- 2026-12-25 `92542f59` Add Take Photo to every add-photo spot in the three apps
- 2026-12-25 `1713a90b` Siphon: New Arrival Checklist per arrived livestock row (offer card on the tank's Overview, add toast action, guide-based steps, Feed logs with Undo, stored on the tank as arrivals; tests 1360-1363)
- 2026-12-25 `b5a347eb` QA night: guide features meet the apps (Siphon kinds in search, no salinity on fresh tanks; Corkbark Compare marks)
- 2026-12-25 `a40c933b` Guides v2.1: second sites for 4 inverts, v2.1 report sections, tests 1163-1164
- 2026-12-25 `82680c02` Guides: tankmates / sharing / mixes, Compare 2, Use These Settings with Undo, Your Animals and Recently Viewed in Siphon, Corkbark and Leaflitter (tests 1290-1306)
- 2026-12-25 `ce1448d1` Plant guide v2.1: firm 30 entries with a second source
- 2026-12-25 `c666cffc` QA night: Siphon double tap on a log entry's X no longer deletes after a Today tap
- 2026-12-25 `418e728e` Plant guide v2: 303 plants checked against Tropica, Flowgrow, Aquarium Co-Op and Wikipedia
- 2026-12-25 `cddc2466` Siphon: opening a tank and Today -> Tanks under 100 ms in a big room with photos; Update 2 What's New
- 2026-12-25 `479f5fbc` Species guide v2: every entry checked against sources, 554 → 745 species
- 2026-12-25 `1a6bd641` Room apps sync: owner-only two-way Home Assistant sync in Corkbark and Leaflitter
- 2026-12-25 `92d3c721` Room apps sync, step 1: sign-in pages for Corkbark and Leaflitter, sync engine as a factory (Siphon unchanged), Browser and secure storage plugins
- 2026-12-25 `1ce90c77` Studio: new Corkbark/Leaflitter icons (green chameleon, side-view isopod on brown) and links to both privacy pages
- 2026-12-25 `b4dac544` Siphon: quick taps in a big room with photos
- 2026-12-24 `65fb26e5` Studio site page and Siphon's More From One More Tank Studio row
- 2026-12-24 `a76db087` Isopods: a Count Update dated before the bin was added leaves the count alone
- 2026-12-24 `66b50db3` Isopod rules: a Count Update dated before the bin was added doesn't replace its count; Undo of a 0-alive arrival leaves a new bin uncounted (test961; dashboard and Corkbark)
- 2026-12-24 `3146d9eb` Water Test form: Test Timer (1 / 3 / 5 Min) (test852); competitor gaps report
- 2026-12-24 `732daa1e` Shortcuts: keep the literal Logged From Widget toast (test160 reads it)
- 2026-12-24 `f94bf49c` Card size: minify the dashboard bundle, fetch guide data, Share Tank, Tank Journal and Calculators on first use
- 2026-12-24 `6ab20bdc` Security review: owner taps wait for build.json, widget picker checks its id, iconize guard, shipped-build checks (test860-861)
- 2026-12-24 `dcdd40a4` Usability retest fixes: Loss label, Today with no schedules, report
- 2026-12-24 `50e62feb` Shortcuts: Android long-press shortcuts, iPhone quick actions, Siri App Intents, Lock Screen widget; test881
- 2026-12-24 `2259801c` Edit Tank: Water Preset can copy another tank's water values (test851)
- 2026-12-24 `cb6b1311` Perf: tank cards' Since date worked out once per date
- 2026-12-24 `5193c1dd` Perf: app draws lists that arrive together once; no dashboard tile grid in the app; widget short names worked out once; test790
- 2026-12-24 `f7efdc42` Will It Fit? counts every fish together: crowding check (test850)
- 2026-12-24 `493752e7` Shortcuts: one open-note handler in the app (shortcutGo / card.shortcutOpen), test880
- 2026-12-24 `814dbace` Reminders: right time after a time-zone trip, no 2-hour snooze in the night, quick-boot phones, hand over changes when Siphon closes
- 2026-12-24 `39be192f` Fold and tablet: 3 columns on the Fold, test520/521 expect the rail when unfolded, bundle, captures
- 2026-12-24 `37e500f5` Export sizes only in the app: the dashboard's Export stays as it was (test510)
- 2026-12-24 `a082a110` Perf: Log For Several Tanks saves once (fish_batch) and redraws once; fish_log reads each entry's id once; review count stops at 10
- 2026-12-24 `60993da7` Import: a tub sheet imports one tank per tub
- 2026-12-24 `d16a9821` Photos and backups: tests 770-773, report, rebuilt dist
- 2026-12-24 `b148c359` Launch usability: fixes from three fresh-eyes personas
- 2026-12-24 `5f53d782` Android photos: a file per photo (shared keeper), photos out of Google's 25 MB backup, backup sizes shown
- 2026-12-24 `fbf21dc5` Data safety: random storage faults and restarts (test783); two store fixes
- 2026-12-24 `b2b07314` Fold and tablet layouts: nav rail, list + detail, centered dialogs, readable widths
- 2026-12-24 `c75babbd` Data safety: Replace Everything and Undo Last Import keep the phone's data (test782)
- 2026-12-24 `ec96ae3e` Perf: the fish model is built once, not once per call while a list is still loading; big fish room data + throttled harness
- 2026-12-24 `03c3411a` iPhone 1.0.1: no Home Assistant sign-in or sync code in the iOS bundle, version 1.0.1, release notes
- 2026-12-24 `473d8dcf` Data safety: backup round-trip fuzz (test780); restore keeps long log lines whole
- 2026-12-24 `815dcc0c` iPhone: a bottom sheet (Log, Sort, Find Species) sits above the keyboard
- 2026-12-24 `bd2d569d` Update 1: Move Livestock's empty bar, Just Track, one-card More screens, shorter Platform hint; notes
- 2026-12-24 `6cd02d12` Tank page: no + Log button on the Log tab, where it covered the form's own Log button on a small iPhone
- 2026-12-24 `04c685ee` Accessibility: widget content descriptions and VoiceOver labels in Title Case
- 2026-12-24 `613193af` Accessibility: heading levels follow the screen, 48px hit areas, hidden history chart
- 2026-12-24 `78c29a4c` Update 1: a widget or notification tick keeps its time of day in the log's order
- 2026-12-24 `249dfe37` Review proofing: iPhone subscription terms, Terms page for App Store, Due Today widget name, test700
- 2026-12-24 `320083fc` Reptile + Isopod follow-ups: empty states, named Hidden note, HA follow-ups doc
- 2026-12-24 `b695030d` Update 1: Share Tank names saltwater and brackish tanks; wording points at More → Backup & Restore
- 2026-12-24 `ff1e3c35` Android billing: Play's pending state is "2"; honest subscription line; payment hint on lapse (test720)

### App Store: last 1.0 (build 5010), from `096de95` on 2026-12-24 (Released on the App Store 2026-12-26 (approved and released by Stephen ~12:12 PM AZ))

115 user-facing commits since:

- 2026-12-26 `63b09177` Maintenance Days: show a changed rhythm on schedule lines; Corkbark trip ranges end on the last day away
- 2026-12-26 `d4b1ac38` Leaflitter Mixed Bin (Cleanup Crew): opt-in mixed bins take any species; their animals go only into Mixed bins; off only while one kind came in; not on the Available List or waitlist; isoLog, isopod_add and the HA prompt honor it (tests 3007, 3008)
- 2026-12-26 `4d1ef063` R5 Maintenance Days fixes: stable snap, later days worked out as that day, Undo Last Import keeps settings
- 2026-12-26 `5139621c` Leaflitter Keep Lines Pure (Duet R5 blockers 1-4, findings 10, 11, 12, 16)
- 2026-12-26 `80eec435` Leaflitter: Maintenance Days (due dates move onto chosen weekdays; Keep Exact Date per bin; tests 2960-2962)
- 2026-12-26 `47be5e04` Siphon: Maintenance Days (due dates move onto chosen weekdays; Keep Exact Date per tank; tests 2900-2902)
- 2026-12-26 `cdb7bb6c` Leaflitter: lines and species never mixed (Duet D6 B1-B5, #6, #7, #8, #10, #12-#14)
- 2026-12-26 `0cc597fd` D8: screen reader and screen flow fixes across the three apps
- 2026-12-26 `2e8f31c3` Leaflitter: Duet campaign 3 fixes (sync, restore, labels, trips, sales)
- 2026-12-26 `b23c3c91` Siphon data fixes from Duet campaign 3 (D1 #1 #2 #3 #9, D2 S1 S2)
- 2026-12-26 `62f80f2d` Importers: fix Duet D4 findings (Corkbark °C, zones, renamed tanks, hostile files)
- 2026-12-26 `dce32d0b` Away Dates, seasons, cycling, pump forecast and Pet Sitter Sheet fixes (Duet D3, D2 L4)
- 2026-12-26 `2ab027cd` D7: name every Siphon Pro gate, Pro sheet says why it opened, privacy pages and label links
- 2026-12-26 `edc5657d` Corkbark: unique animal ids, Restore keeps the free limit, samples left out of Make Animals' room, Dusting for insect eaters by guide, first feed from checklist / add day, Pro sheet says why, wording
- 2026-12-25 `bc782df0` Siphon flow after batch 4: new features stay out of the way until they matter (test2440)
- 2026-12-25 `e6ff60e8` Batch 4 follow-ups: Health undo, controller thinning, Room Equipment reminders and purchase, extras chunk
- 2026-12-25 `1fefbe8e` Away Dates / Cycling: guard app.js when ARC isn't there yet (test34); Add Tank box resets when the form closes; help spacing
- 2026-12-25 `0339e714` Leaflitter selling: keep the dashboard Sale form byte-identical; bin label manifest step after billing (test510, test1416, test1930)
- 2026-12-25 `4ae08437` Room Equipment and controller / ICP imports (gap report items 6 and 8)
- 2026-12-25 `ab2cc5e5` Leaflitter selling: Buyer Book + Waitlist, Available List, shipping + DOA, Bin Labels with QR, supply batches + Shopping List
- 2026-12-25 `58916bbe` Shopping List: empty line in sentence case (test505)
- 2026-12-25 `e6b31e01` Away Dates and Cycling Tracker (Siphon, free)
- 2026-12-25 `3e94266e` Leaflitter Room And Trips: Room Reading with Too Warm / Too Cold lines, Away Dates (test2240-2242)
- 2026-12-25 `85787bdb` Time Of Day on water tests (Free) and Graph Overlays (Pro) (test2000-2002)
- 2026-12-25 `7befd323` Cause Of Loss and Health Log (gaps 2 and 7)
- 2026-12-25 `a8a03d88` Corkbark Group A: Your Own Care Items, Away Dates, Done For All Due
- 2026-12-25 `378130c8` Siphon gaps 5 and 10: Automatic Doses (Pro), Shopping List, Seasonal Schedules
- 2026-12-25 `a00da6b4` store.js idle warm-up: requestIdleCallback checked on window (test1851)
- 2026-12-25 `4ae8d61b` Siphon Pro sheet: with no store billing it says why instead of waiting for prices (test1933)
- 2026-12-25 `6fd0e490` Siphon speed: a save reuses unchanged work (parsed entries, habits, FishLogic ids, idle fingerprints); pure date/name helpers memoized (test1932)
- 2026-12-25 `2fcca120` Screen readers: Money tables without half-made table roles, Leaflitter heading levels, Pet Sitter Sheet focus back on its opener (test1931)
- 2026-12-25 `9f2263a2` Device checks: Siphon applayout inset/aspect-ratio fallbacks, Leaflitter sheet focus from the last tap, report
- 2026-12-25 `2c0db90d` Device checks: screen reader fixes (Leaflitter dialogs and focus return, Corkbark current tab, Money header row), perf and a11y scripts, report (test1852)
- 2026-12-25 `9c5d83b8` Device checks: inexact reminders in Corkbark and Leaflitter, old-WebView CSS fallbacks and floor page (test1850, test1851)
- 2026-12-25 `0666a7a5` Siphon phone sweep: sheets and popups stay between the status bar and the taskbar, keyboard close no longer shifts a popup, 48px tap targets; reusable scripts/phone-sweep.js
- 2026-12-25 `fc0ee4ac` Phone-conditions sweep of Corkbark and Leaflitter: Corkbark sheets float centered (no drop when the keyboard closes) clear of the gesture bar and toast; Leaflitter sheets' backdrop reaches the bottom; Got It beside its title; 48px targets; Pet Sitter Sheet ends above the toast
- 2026-12-25 `4c57827d` Sheets stay clear of the status bar and taskbar: Leaflitter popups scroll inside themselves (backdrop to the bottom); the Pet Sitter Sheet header covers the status bar and Share ends above the taskbar (all three apps)
- 2026-12-25 `abeb4f81` Guides v2.2: LiveAquaria, Aquasabi and Aquarium Glaser as second sources
- 2026-12-25 `7ee8761f` Tankmates you can trust: solo and rival kinds never show as Good Tankmates
- 2026-12-25 `974b0a39` Pet Sitter Sheet in Siphon (sitter-siphon.js; More row and tank page ⋮; sitter.json in Full, automatic and Cloud Backup); toast above the sheet (html.sitter-open); run.js: test1450-1457; AGENTS.md and docs/playbook/sitter.md
- 2026-12-25 `9ae6ed84` QA night round 4: Leaflitter keeps a day's order outside Arizona; Edit Entry can't take out more than the bin holds
- 2026-12-25 `ae096c6b` Breeding: journal table, sync and backup tests, HA note, screenshots (test1423-1426)
- 2026-12-25 `7c1d4d5d` Supplies run-out: entries with no logged time count from the next day; backdated doses say nothing (test1411)
- 2026-12-25 `379c6f77` Siphon arrival checklist polish: same words as the other apps, Done dates, auto-check from a Water Test, rename/zero/archive/two-arrival/double-tap/broken-record cases, sync and backup proof, focus kept, big text (tests 1360-1363)
- 2026-12-25 `5fb4285f` Pet Sitter Sheet in Corkbark (rsitter.js; More row and an animal's Details button; settings in db.settings.sitter) and Leaflitter (isositter.js; More row and a colony's Sitter Sheet button; sitter.json + backup); core: days given as a list; tests 1453-1456
- 2026-12-25 `6596ace8` Supplies run-out: CO2 refill forecast, reminders, Today line, backups; docs and screenshots (test1414-1416)
- 2026-12-25 `89b01109` Photo Timeline in Siphon, Corkbark and Leaflitter: every photo kept, dates and ages, cover, captions, delete with Undo, Before & After with Share (tests 1330-1339)
- 2026-12-25 `68cad4ae` Breeding view in Siphon: Spawn and Fry Seen, per-animal Breeding cards, colony chart, room summary (test1420-1422)
- 2026-12-25 `a8d9d315` Supplies run-out: bottle size, mL Left from doses, New Bottle, forecast math (test1410, test1411)
- 2026-12-25 `3f699a47` Sitter sheet core: plain feed headline, fast days in How Often, sections kept on one page; docs/playbook/sitter.md
- 2026-12-25 `4aa55c98` Fish Room summary line: N Top Offs Due, counted apart from water changes (test1402)
- 2026-12-25 `db11c645` Siphon: the second toast button keeps Undo's own 48px hit-area rule (test750)
- 2026-12-25 `41dbc26c` Pet Sitter Sheet core: app/www/sitter.js (schedule math, sheet, text, PDF / image layout, shared screen); journal.pdf takes the creator name; test1450
- 2026-12-25 `9c858398` QA night round 3: Corkbark keeps a day's order outside Arizona; widget counts; Leaflitter quarantine on Today
- 2026-12-25 `08bc623a` Guides v2.1: Cherax boesemani finds the crayfish; Baby Tears offers HC Cuba and Pearlweed
- 2026-12-25 `df9a7610` Siphon: Top Off as its own log kind (gallons, own schedule, never a water change)
- 2026-12-25 `94727f52` Stocking Planner in Siphon: Plan A Tank / Plan Additions, whole-list check, Good Additions, Turn Into Tank (tests 1370-1375)
- 2026-12-25 `92542f59` Add Take Photo to every add-photo spot in the three apps
- 2026-12-25 `1713a90b` Siphon: New Arrival Checklist per arrived livestock row (offer card on the tank's Overview, add toast action, guide-based steps, Feed logs with Undo, stored on the tank as arrivals; tests 1360-1363)
- 2026-12-25 `b5a347eb` QA night: guide features meet the apps (Siphon kinds in search, no salinity on fresh tanks; Corkbark Compare marks)
- 2026-12-25 `a40c933b` Guides v2.1: second sites for 4 inverts, v2.1 report sections, tests 1163-1164
- 2026-12-25 `82680c02` Guides: tankmates / sharing / mixes, Compare 2, Use These Settings with Undo, Your Animals and Recently Viewed in Siphon, Corkbark and Leaflitter (tests 1290-1306)
- 2026-12-25 `ce1448d1` Plant guide v2.1: firm 30 entries with a second source
- 2026-12-25 `c666cffc` QA night: Siphon double tap on a log entry's X no longer deletes after a Today tap
- 2026-12-25 `418e728e` Plant guide v2: 303 plants checked against Tropica, Flowgrow, Aquarium Co-Op and Wikipedia
- 2026-12-25 `cddc2466` Siphon: opening a tank and Today -> Tanks under 100 ms in a big room with photos; Update 2 What's New
- 2026-12-25 `479f5fbc` Species guide v2: every entry checked against sources, 554 → 745 species
- 2026-12-25 `1a6bd641` Room apps sync: owner-only two-way Home Assistant sync in Corkbark and Leaflitter
- 2026-12-25 `92d3c721` Room apps sync, step 1: sign-in pages for Corkbark and Leaflitter, sync engine as a factory (Siphon unchanged), Browser and secure storage plugins
- 2026-12-25 `1ce90c77` Studio: new Corkbark/Leaflitter icons (green chameleon, side-view isopod on brown) and links to both privacy pages
- 2026-12-25 `b4dac544` Siphon: quick taps in a big room with photos
- 2026-12-24 `65fb26e5` Studio site page and Siphon's More From One More Tank Studio row
- 2026-12-24 `a76db087` Isopods: a Count Update dated before the bin was added leaves the count alone
- 2026-12-24 `66b50db3` Isopod rules: a Count Update dated before the bin was added doesn't replace its count; Undo of a 0-alive arrival leaves a new bin uncounted (test961; dashboard and Corkbark)
- 2026-12-24 `3146d9eb` Water Test form: Test Timer (1 / 3 / 5 Min) (test852); competitor gaps report
- 2026-12-24 `732daa1e` Shortcuts: keep the literal Logged From Widget toast (test160 reads it)
- 2026-12-24 `f94bf49c` Card size: minify the dashboard bundle, fetch guide data, Share Tank, Tank Journal and Calculators on first use
- 2026-12-24 `6ab20bdc` Security review: owner taps wait for build.json, widget picker checks its id, iconize guard, shipped-build checks (test860-861)
- 2026-12-24 `dcdd40a4` Usability retest fixes: Loss label, Today with no schedules, report
- 2026-12-24 `50e62feb` Shortcuts: Android long-press shortcuts, iPhone quick actions, Siri App Intents, Lock Screen widget; test881
- 2026-12-24 `2259801c` Edit Tank: Water Preset can copy another tank's water values (test851)
- 2026-12-24 `cb6b1311` Perf: tank cards' Since date worked out once per date
- 2026-12-24 `5193c1dd` Perf: app draws lists that arrive together once; no dashboard tile grid in the app; widget short names worked out once; test790
- 2026-12-24 `f7efdc42` Will It Fit? counts every fish together: crowding check (test850)
- 2026-12-24 `493752e7` Shortcuts: one open-note handler in the app (shortcutGo / card.shortcutOpen), test880
- 2026-12-24 `814dbace` Reminders: right time after a time-zone trip, no 2-hour snooze in the night, quick-boot phones, hand over changes when Siphon closes
- 2026-12-24 `39be192f` Fold and tablet: 3 columns on the Fold, test520/521 expect the rail when unfolded, bundle, captures
- 2026-12-24 `37e500f5` Export sizes only in the app: the dashboard's Export stays as it was (test510)
- 2026-12-24 `30995d55` Preview recording: widget on the first home page, no focus rings, toast put away before Today
- 2026-12-24 `a082a110` Perf: Log For Several Tanks saves once (fish_batch) and redraws once; fish_log reads each entry's id once; review count stops at 10
- 2026-12-24 `60993da7` Import: a tub sheet imports one tank per tub
- 2026-12-24 `d16a9821` Photos and backups: tests 770-773, report, rebuilt dist
- 2026-12-24 `b148c359` Launch usability: fixes from three fresh-eyes personas
- 2026-12-24 `5f53d782` Android photos: a file per photo (shared keeper), photos out of Google's 25 MB backup, backup sizes shown
- 2026-12-24 `fbf21dc5` Data safety: random storage faults and restarts (test783); two store fixes
- 2026-12-24 `b2b07314` Fold and tablet layouts: nav rail, list + detail, centered dialogs, readable widths
- 2026-12-24 `c75babbd` Data safety: Replace Everything and Undo Last Import keep the phone's data (test782)
- 2026-12-24 `ec96ae3e` Perf: the fish model is built once, not once per call while a list is still loading; big fish room data + throttled harness
- 2026-12-24 `e925a432` App Store preview video: scripted walk through recorded on the iPhone simulator
- 2026-12-24 `03c3411a` iPhone 1.0.1: no Home Assistant sign-in or sync code in the iOS bundle, version 1.0.1, release notes
- 2026-12-24 `473d8dcf` Data safety: backup round-trip fuzz (test780); restore keeps long log lines whole
- 2026-12-24 `815dcc0c` iPhone: a bottom sheet (Log, Sort, Find Species) sits above the keyboard
- 2026-12-24 `6c15203d` Sweep: skip iOS runtimes made for one model when picking the simulators
- 2026-12-24 `5ec0d894` Sweep: keep the pictures (SHOTS_DIR), a fresh result bundle per pass, where the field is when the keyboard is up
- 2026-12-24 `bd2d569d` Update 1: Move Livestock's empty bar, Just Track, one-card More screens, shorter Platform hint; notes
- 2026-12-24 `8bd8ad01` Sweep: SWEEP_ONLY defaults to all (Codemagic refuses an empty value)
- 2026-12-24 `6cd02d12` Tank page: no + Log button on the Log tab, where it covered the form's own Log button on a small iPhone
- 2026-12-24 `faafec11` iPhone screen sweep: every screen on the smallest and biggest iPhone, usual text and AX3, keyboard open on forms
- 2026-12-24 `04c685ee` Accessibility: widget content descriptions and VoiceOver labels in Title Case
- 2026-12-24 `613193af` Accessibility: heading levels follow the screen, 48px hit areas, hidden history chart
- 2026-12-24 `78c29a4c` Update 1: a widget or notification tick keeps its time of day in the log's order
- 2026-12-24 `249dfe37` Review proofing: iPhone subscription terms, Terms page for App Store, Due Today widget name, test700
- 2026-12-24 `320083fc` Reptile + Isopod follow-ups: empty states, named Hidden note, HA follow-ups doc
- 2026-12-24 `b695030d` Update 1: Share Tank names saltwater and brackish tanks; wording points at More → Backup & Restore
- 2026-12-24 `ff1e3c35` Android billing: Play's pending state is "2"; honest subscription line; payment hint on lapse (test720)

## Corkbark

### Google Play

Not released yet: everything is new.

### App Store

Not released yet: everything is new.

## Leaflitter

### Google Play

Not released yet: everything is new.

### App Store

Not released yet: everything is new.


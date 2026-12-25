# Since The Last Store Release

Made by `node scripts/since-release.js` on 2026-12-25 at `f2b1a84`. Each list is what that store's users don't have yet. Commits that only touch tests, docs or CI, and merges, are left out.

## Siphon

### Google Play: last 1.0.8 (versionCode 8), Closed testing, from `e2ac8b8` on 2026-12-24 (Live to closed testers)

45 user-facing commits since:

- 2026-12-25 `418e728` Plant guide v2: 303 plants checked against Tropica, Flowgrow, Aquarium Co-Op and Wikipedia
- 2026-12-25 `cddc246` Siphon: opening a tank and Today -> Tanks under 100 ms in a big room with photos; Update 2 What's New
- 2026-12-25 `479f5fb` Species guide v2: every entry checked against sources, 554 → 745 species
- 2026-12-25 `1a6bd64` Room apps sync: owner-only two-way Home Assistant sync in Corkbark and Leaflitter
- 2026-12-25 `92d3c72` Room apps sync, step 1: sign-in pages for Corkbark and Leaflitter, sync engine as a factory (Siphon unchanged), Browser and secure storage plugins
- 2026-12-25 `1ce90c7` Studio: new Corkbark/Leaflitter icons (green chameleon, side-view isopod on brown) and links to both privacy pages
- 2026-12-25 `b4dac54` Siphon: quick taps in a big room with photos
- 2026-12-24 `65fb26e` Studio site page and Siphon's More From One More Tank Studio row
- 2026-12-24 `a76db08` Isopods: a Count Update dated before the bin was added leaves the count alone
- 2026-12-24 `66b50db` Isopod rules: a Count Update dated before the bin was added doesn't replace its count; Undo of a 0-alive arrival leaves a new bin uncounted (test961; dashboard and Corkbark)
- 2026-12-24 `3146d9e` Water Test form: Test Timer (1 / 3 / 5 Min) (test852); competitor gaps report
- 2026-12-24 `732daa1` Shortcuts: keep the literal Logged From Widget toast (test160 reads it)
- 2026-12-24 `f94bf49` Card size: minify the dashboard bundle, fetch guide data, Share Tank, Tank Journal and Calculators on first use
- 2026-12-24 `6ab20bd` Security review: owner taps wait for build.json, widget picker checks its id, iconize guard, shipped-build checks (test860-861)
- 2026-12-24 `dcdd40a` Usability retest fixes: Loss label, Today with no schedules, report
- 2026-12-24 `50e62fe` Shortcuts: Android long-press shortcuts, iPhone quick actions, Siri App Intents, Lock Screen widget; test881
- 2026-12-24 `2259801` Edit Tank: Water Preset can copy another tank's water values (test851)
- 2026-12-24 `cb6b131` Perf: tank cards' Since date worked out once per date
- 2026-12-24 `5193c1d` Perf: app draws lists that arrive together once; no dashboard tile grid in the app; widget short names worked out once; test790
- 2026-12-24 `f7efdc4` Will It Fit? counts every fish together: crowding check (test850)
- 2026-12-24 `493752e` Shortcuts: one open-note handler in the app (shortcutGo / card.shortcutOpen), test880
- 2026-12-24 `814dbac` Reminders: right time after a time-zone trip, no 2-hour snooze in the night, quick-boot phones, hand over changes when Siphon closes
- 2026-12-24 `39be192` Fold and tablet: 3 columns on the Fold, test520/521 expect the rail when unfolded, bundle, captures
- 2026-12-24 `37e500f` Export sizes only in the app: the dashboard's Export stays as it was (test510)
- 2026-12-24 `a082a11` Perf: Log For Several Tanks saves once (fish_batch) and redraws once; fish_log reads each entry's id once; review count stops at 10
- 2026-12-24 `60993da` Import: a tub sheet imports one tank per tub
- 2026-12-24 `d16a982` Photos and backups: tests 770-773, report, rebuilt dist
- 2026-12-24 `b148c35` Launch usability: fixes from three fresh-eyes personas
- 2026-12-24 `5f53d78` Android photos: a file per photo (shared keeper), photos out of Google's 25 MB backup, backup sizes shown
- 2026-12-24 `fbf21dc` Data safety: random storage faults and restarts (test783); two store fixes
- 2026-12-24 `b2b0731` Fold and tablet layouts: nav rail, list + detail, centered dialogs, readable widths
- 2026-12-24 `c75babb` Data safety: Replace Everything and Undo Last Import keep the phone's data (test782)
- 2026-12-24 `ec96ae3` Perf: the fish model is built once, not once per call while a list is still loading; big fish room data + throttled harness
- 2026-12-24 `03c3411` iPhone 1.0.1: no Home Assistant sign-in or sync code in the iOS bundle, version 1.0.1, release notes
- 2026-12-24 `473d8dc` Data safety: backup round-trip fuzz (test780); restore keeps long log lines whole
- 2026-12-24 `815dcc0` iPhone: a bottom sheet (Log, Sort, Find Species) sits above the keyboard
- 2026-12-24 `bd2d569` Update 1: Move Livestock's empty bar, Just Track, one-card More screens, shorter Platform hint; notes
- 2026-12-24 `6cd02d1` Tank page: no + Log button on the Log tab, where it covered the form's own Log button on a small iPhone
- 2026-12-24 `04c685e` Accessibility: widget content descriptions and VoiceOver labels in Title Case
- 2026-12-24 `613193a` Accessibility: heading levels follow the screen, 48px hit areas, hidden history chart
- 2026-12-24 `78c29a4` Update 1: a widget or notification tick keeps its time of day in the log's order
- 2026-12-24 `249dfe3` Review proofing: iPhone subscription terms, Terms page for App Store, Due Today widget name, test700
- 2026-12-24 `320083f` Reptile + Isopod follow-ups: empty states, named Hidden note, HA follow-ups doc
- 2026-12-24 `b695030` Update 1: Share Tank names saltwater and brackish tanks; wording points at More → Backup & Restore
- 2026-12-24 `ff1e3c3` Android billing: Play's pending state is "2"; honest subscription line; payment hint on lapse (test720)

### App Store: last 1.0 (build 5010), from `096de95` on 2026-12-24 (In App Review)

51 user-facing commits since:

- 2026-12-25 `418e728` Plant guide v2: 303 plants checked against Tropica, Flowgrow, Aquarium Co-Op and Wikipedia
- 2026-12-25 `cddc246` Siphon: opening a tank and Today -> Tanks under 100 ms in a big room with photos; Update 2 What's New
- 2026-12-25 `479f5fb` Species guide v2: every entry checked against sources, 554 → 745 species
- 2026-12-25 `1a6bd64` Room apps sync: owner-only two-way Home Assistant sync in Corkbark and Leaflitter
- 2026-12-25 `92d3c72` Room apps sync, step 1: sign-in pages for Corkbark and Leaflitter, sync engine as a factory (Siphon unchanged), Browser and secure storage plugins
- 2026-12-25 `1ce90c7` Studio: new Corkbark/Leaflitter icons (green chameleon, side-view isopod on brown) and links to both privacy pages
- 2026-12-25 `b4dac54` Siphon: quick taps in a big room with photos
- 2026-12-24 `65fb26e` Studio site page and Siphon's More From One More Tank Studio row
- 2026-12-24 `a76db08` Isopods: a Count Update dated before the bin was added leaves the count alone
- 2026-12-24 `66b50db` Isopod rules: a Count Update dated before the bin was added doesn't replace its count; Undo of a 0-alive arrival leaves a new bin uncounted (test961; dashboard and Corkbark)
- 2026-12-24 `3146d9e` Water Test form: Test Timer (1 / 3 / 5 Min) (test852); competitor gaps report
- 2026-12-24 `732daa1` Shortcuts: keep the literal Logged From Widget toast (test160 reads it)
- 2026-12-24 `f94bf49` Card size: minify the dashboard bundle, fetch guide data, Share Tank, Tank Journal and Calculators on first use
- 2026-12-24 `6ab20bd` Security review: owner taps wait for build.json, widget picker checks its id, iconize guard, shipped-build checks (test860-861)
- 2026-12-24 `dcdd40a` Usability retest fixes: Loss label, Today with no schedules, report
- 2026-12-24 `50e62fe` Shortcuts: Android long-press shortcuts, iPhone quick actions, Siri App Intents, Lock Screen widget; test881
- 2026-12-24 `2259801` Edit Tank: Water Preset can copy another tank's water values (test851)
- 2026-12-24 `cb6b131` Perf: tank cards' Since date worked out once per date
- 2026-12-24 `5193c1d` Perf: app draws lists that arrive together once; no dashboard tile grid in the app; widget short names worked out once; test790
- 2026-12-24 `f7efdc4` Will It Fit? counts every fish together: crowding check (test850)
- 2026-12-24 `493752e` Shortcuts: one open-note handler in the app (shortcutGo / card.shortcutOpen), test880
- 2026-12-24 `814dbac` Reminders: right time after a time-zone trip, no 2-hour snooze in the night, quick-boot phones, hand over changes when Siphon closes
- 2026-12-24 `39be192` Fold and tablet: 3 columns on the Fold, test520/521 expect the rail when unfolded, bundle, captures
- 2026-12-24 `37e500f` Export sizes only in the app: the dashboard's Export stays as it was (test510)
- 2026-12-24 `30995d5` Preview recording: widget on the first home page, no focus rings, toast put away before Today
- 2026-12-24 `a082a11` Perf: Log For Several Tanks saves once (fish_batch) and redraws once; fish_log reads each entry's id once; review count stops at 10
- 2026-12-24 `60993da` Import: a tub sheet imports one tank per tub
- 2026-12-24 `d16a982` Photos and backups: tests 770-773, report, rebuilt dist
- 2026-12-24 `b148c35` Launch usability: fixes from three fresh-eyes personas
- 2026-12-24 `5f53d78` Android photos: a file per photo (shared keeper), photos out of Google's 25 MB backup, backup sizes shown
- 2026-12-24 `fbf21dc` Data safety: random storage faults and restarts (test783); two store fixes
- 2026-12-24 `b2b0731` Fold and tablet layouts: nav rail, list + detail, centered dialogs, readable widths
- 2026-12-24 `c75babb` Data safety: Replace Everything and Undo Last Import keep the phone's data (test782)
- 2026-12-24 `ec96ae3` Perf: the fish model is built once, not once per call while a list is still loading; big fish room data + throttled harness
- 2026-12-24 `e925a43` App Store preview video: scripted walk through recorded on the iPhone simulator
- 2026-12-24 `03c3411` iPhone 1.0.1: no Home Assistant sign-in or sync code in the iOS bundle, version 1.0.1, release notes
- 2026-12-24 `473d8dc` Data safety: backup round-trip fuzz (test780); restore keeps long log lines whole
- 2026-12-24 `815dcc0` iPhone: a bottom sheet (Log, Sort, Find Species) sits above the keyboard
- 2026-12-24 `6c15203` Sweep: skip iOS runtimes made for one model when picking the simulators
- 2026-12-24 `5ec0d89` Sweep: keep the pictures (SHOTS_DIR), a fresh result bundle per pass, where the field is when the keyboard is up
- 2026-12-24 `bd2d569` Update 1: Move Livestock's empty bar, Just Track, one-card More screens, shorter Platform hint; notes
- 2026-12-24 `8bd8ad0` Sweep: SWEEP_ONLY defaults to all (Codemagic refuses an empty value)
- 2026-12-24 `6cd02d1` Tank page: no + Log button on the Log tab, where it covered the form's own Log button on a small iPhone
- 2026-12-24 `faafec1` iPhone screen sweep: every screen on the smallest and biggest iPhone, usual text and AX3, keyboard open on forms
- 2026-12-24 `04c685e` Accessibility: widget content descriptions and VoiceOver labels in Title Case
- 2026-12-24 `613193a` Accessibility: heading levels follow the screen, 48px hit areas, hidden history chart
- 2026-12-24 `78c29a4` Update 1: a widget or notification tick keeps its time of day in the log's order
- 2026-12-24 `249dfe3` Review proofing: iPhone subscription terms, Terms page for App Store, Due Today widget name, test700
- 2026-12-24 `320083f` Reptile + Isopod follow-ups: empty states, named Hidden note, HA follow-ups doc
- 2026-12-24 `b695030` Update 1: Share Tank names saltwater and brackish tanks; wording points at More → Backup & Restore
- 2026-12-24 `ff1e3c3` Android billing: Play's pending state is "2"; honest subscription line; payment hint on lapse (test720)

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


# Reptile card: survey for the HA playbook

Line numbers: `cards/animal-room-cards.js` (RC) and `cards/shared.js` (SH). Read from code only; nothing was run, and the HA scripts and live data were not read.

## 1. Reptile card today
**Data**
- `todo.reptiles` (summary = real name): id, species, sex, prey, feedDays, freezerItem, preyPct, haTemp/haRh/tgt, morph, hets, lineage, source, acquired, price, temps, enclosure, notes, noFeedTracking, archived.
- `todo.reptile_log`: feed/refuse (prey, freezerItem, live/fromShop, preyG), blue, shed (quality), weight (grams), waste, handle, clean, vet, note, freezer (kind buy/pull/count, item, qty, price), expense, sale; date, sortKey, ts, id, animalId.
- `todo.reptile_freezer` (id, name, plural, source, vendor, unitCost, low, nextItem, unused), `todo.reptile_briefing` (Page Settings). Sensor `reptile_feeding_schedule`.
- Writes: `script.reptile_log`, `reptile_update` (changes, add), `reptile_assistant`, `page_settings_update`; plain todo update/remove for log edit/delete.

**Screens:** header + off-target alerts; Ask box; Feeding List (Pulled / Fed / Refused); animal tiles; Freezer (Bought / Recount); Money; Archived; animal popup (quick buttons, weigh, log form, temp/RH history, weight chart, Recent, Details); Edit Animal; Purchase (incl. new animal); Sale; `?animal=` links.

## 2. Already shared (checked that reptile calls it)
Money redesign (periods, breakdown, sort, chart, rename item; `_moneyTileHtml`/`_moneyModalHtml`); Purchase/Sale shells with "each" line; Log list with ✏️ edit and tap-twice ✕ (5 s disarm, double-tap guard); Undo after `_logVia`; Archive tap-twice; Back/Escape closes popup; typed values, scroll and focus kept across redraws (partly, see Risks); midnight redraw; uniform header; page settings; tap targets; Item modal; temp/RH history.

Present in shared.js but **not switched on** for reptiles: `_rules()` number/date checks, `_backdropClose` discard guard, Sale fees, Platform/From, name suggestions, category memory, sync stamps/delete markers.

## 3. Port list (S/M/L; DATA = touches stored data)

### Data safety & undo
- **Must: discard guard.** A tap outside, ✕ or Back throws away Edit Animal / Add / Sale / Purchase / Edit Entry. Fish `_formKey`/`_edSig`/`_backdropClose`/`_cancelOk` RC 2180-2221. M.
- **Must: double-save guard.** Fish `_once` RC 2142, `_logVia` busy block 1825, `_busyMark` 2048. S.
- **Must: keep Undo after Weigh** (Risk 1). S.
- Undo for new-animal purchase and archive (both call `_script` directly, no Undo). M, DATA.
- Delete/undo that puts side effects back (fish `_removeItemCore` 1975, `fx`): here, whether deleting a feed or weight should restore freezer count. Check the HA script first. M-L, DATA.
- Bad-record guard: `cleanTank`/`cleanLog` RC 928-975, `brokenTank` 976, `_tile` 3693. One odd record (e.g. numeric species) can blank the page. M.
- For the app later: `id/updated/v`, `reptile_deleted` markers (`SYNC_LISTS`, RC 1420; SH 684), pure `reptilelogic.js` (docs/APP_PLAYBOOK Phase 1). L, DATA. Decide whether this is in HA scope.
- Backup/CSV export (fish `_exportHtml`/`_exportData` 3625-3668): animals, weights, feeds, money. M.

### Forms & input guards
- **Must:** `_rules()` true + `readNum`/`readDate` everywhere (SH 590; fish 2158-2163): weight, prey g, freezer qty/price, feed days, prey %, price, acquired, log date (future and blank accepted now). M.
- **Must:** `_editShown`/`_editRequired`/`_editCheck` for Edit Entry (fish 2239-2260). Fixes Risk 2. S, DATA.
- **Must:** clearing a field must save (prey %, Risk 4). S, DATA.
- "Did You Mean…?" (`nameMatch`, SH) and duplicate-name check on add/rename. S.
- Sale/Purchase "What" or "For" as animal picker; pre-select when opened from one animal (`_soleFor`). S.
- Weight sanity check: warn on a large jump (fish "Fees more than price? Tap Save again" pattern). S.
- Restore an Add Animal button (Risk 6). S.
- Log form starts clean per kind: **already done** (`_skipIds`).

### Wording & capitalization
- **Must:** ⚠️ prefix on refusals (`_refuse`, fish 2159). S.
- Title Case for status ("Next Feed", "Feed Due Today", "No Feeds Logged", "In Blue, Feeding Paused"), summary, toasts, labels, placeholders; `agoT` RC 818 for "Fed today". S. (Tests may assert current strings.)
- Facts, not how-to: drop "e.g." clutter and long hints (Purchase hint, freezer price note). S.
- Save animal names, freezer and purchase names capitalized (`titleName` RC 821). Rename is DATA: scripts match by name. S.
- "No Schedule" quietly instead of "No feeds logged" noise where tracking is off. S.

### Layout & screen sizes
- **Must:** audit at phone width and large text: feed-list rows and three buttons, freezer grid, weight chart, Edit Animal `row2`. Fish fixes live in `F_THEME` (RC 4391+) and `data-fit` (`_moneyFit`, SH 1706); long names wrap. M.
- Live rows keep a fixed photo/name/count layout if photos are added (`.lsname`). S.

### Logging features
- Courses: medication/treatment (days, dose given today, finished) from `treat` (RC search "treatRun"), for vet meds. L, DATA (new log type: script change).
- Quarantine countdown: today it is only a regex on enclosure text. Start/end date with "Quarantine Done". M, DATA.
- Move between enclosures; breeding/eggs if wanted (ask owner). M-L.
- Dated equipment list per enclosure with action words (Bulb Changed, Checked), `GEAR_ACTS`/`_gearWord` RC 2385: **UVB bulb**, heat bulb, water bowl, substrate. L, DATA.
- Supplies with On Hand / Low / Expires (RC 3186-3300): substrate, supplements, feeder insects. M, DATA (new list).
- Online orders (RC 1853-1960): frozen feeder orders "Not Arrived Yet", freezer count on Arrived. M, DATA.

### Reminders / due logic
- Per-animal schedules for misting, water, spot clean, substrate change, calcium/vitamins, UVB replacement (fish feed/test/dose schedules, fast days). M-L, DATA.
- Rising/falling trend alert: weight over last 3 (fish `RISE_K`). Today compares only the last two. S.
- Bulk "tend all" action (fish rack water change `_saveRackWc` RC 3162): mist/water all. M.
- One due list for a future notification (`dueSchedule` RC 1548). Feed rules currently exist twice (card and HA sensor). M.

### Money
- Sale fees + Platform, purchase From (`fees`/`platforms`/`sellers` in `_saleCfg`/`_purchaseCfg`, RC 2392-2524). S, DATA (script must accept the fields; unverified).
- Category memory (`catFor`, `_lastCat` 2480) and name suggestions (`whatNames`). S.
- Unpriced entries listed as "No Price" (`unpriced`): now dropped from Money. S.
- By Animal section ignores the period (noted on screen already). M.

### Photos
- Animal banner, thumbnail, shed/weight photos: `_ph*` RC 3328-3525, `ARC.photos` SH 2143+. Stored per device only, not synced to HA. M.

### Search
- 🔍 over animals, log, notes (`searchModel` RC 1381, `_searchHtml` 3565, open-and-edit). M.

### Other
- Cache `_model()` (fish 1578-1590): reptile rebuilds on every render and Feed tap. S-M.
- Old entries reachable: Recent is 12, freezer history 12, no "Show More". S.

## 4. Not relevant
Water tests/parameter presets; water change % (replaced by clean/mist schedules); tank volume/dimensions; °F/°C and gallons toggles; livestock count replay/Move halves (one record per animal); shrimp estimate; plants and Tank Map (bioactive only, ask); dosing fertilizers; Siphon Pro, 3-tank limit, billing, samples, Quick Tips, Phone Data, Send Feedback, Android Back/app shell (app phase).

## 5. Risks
Bugs seen by reading (not reproduced):
1. RC 770-777: Weigh's prey % toast follows `_logVia`'s Undo toast and replaces it.
2. RC 261-279 + SH `_editLogHtml`/`_saveLogEdit`: a select with no matching option shows the first and saves it. A shed with no quality becomes "clean" after any edit; a `reading` entry (not in `R_FORM`) becomes "note"; an expense with no category gets "Supplies".
3. RC 525, 729-738: feed-list Pulled/Fed/Refused are never disabled while saving and `_logVia` doesn't block: double tap logs twice.
4. RC 692: emptying both prey % boxes sends nothing, so it can't be cleared.
5. RC 601 + SH `_restore` 1633: shed quality `fq` resets to Clean on any redraw (live update); `ed_nofeed` checkbox reverts too (only `.value` restored).
6. RC 726: handler for `#addanimal` but no such button is rendered; adding is only via Purchase → Animal.
7. RC 349-385: new animal saved, then expense logged separately (partial failure is toasted). Price "1,250" refused here but Edit Animal's Paid accepts any text.
8. RC 721: a freezer Recount/Bought has no date box; RC 739-745 `data-flbuy` is dead since the banner lost its button.
9. To verify in HA: whether Fed decrements the freezer itself (card counts only `pull`), and what `reptile_update` does to old log summaries on rename.
10. AGENTS.md says the Reptiles header has a 📈 Sensors button; the card has none.

**Parallel-edit collisions**
- Same file for both cards, and `dist/` is committed: rebuild after rebasing, never hand-merge `dist`.
- SH base class, `STYLE`, modals, Money, `_editLogHtml`: a change there changes Fish, Isopods and the Siphon app. Prefer reptile overrides; run full `npm test`.
- Lifting fish methods (`_once`, discard guard, `_ph*`, search) into SH edits the fish card. Fish `const`s (`titleName`, `agoT`, `toCsv`) sit later in the same closure and are usable from reptile methods without moving.
- `test/run.js` and test numbers; `page_settings_update` whitelist for new section keys.
- Isopod card shares SH too, so separate reptile and isopod chats should agree who edits SH.

**Suggested order:** data safety → guards → wording/layout → search/photos → new schedules and gear.

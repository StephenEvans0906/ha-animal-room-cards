# Isopod Card: Survey For The Playbook

Basis: read of the card, shared.js, parts of the fish card, and the live HA scripts `isopod_log`, `isopod_add`, `isopod_research` (read only). Nothing was run; bugs are found by reading.
Paths: `iso` = cards/isopod-room-card.js, `fish` = cards/animal-room-cards.js, `sh` = cards/shared.js. "Data" = touches stored data or HA scripts.

## 1. Isopod card today
- **`todo.isopods`** (bin; summary = species label and the only key): `{added, count (free text), notes, starterSize, starterPrice, care{}, researched, last_care, protein, calcium, mancae, problem, archived}`. Status `completed` = tended this week, also set on archive.
- **`todo.isopod_log`**: `{type:"event", id, date, sortKey, species, event, qty, price, what, cat, buyer, note}` (qty/price are strings), `{type:"week", week, done, missed}`, and summary-only lines (old ones, plus every "Added" that `isopod_add` still writes).
- **`todo.isopod_notes`**: Page Settings.
- **No** `updated` / `v` / `fx`, no deletion markers, no bin `id`.
- **Scripts**: `isopod_log` (writes log + bin; returns id), `isopod_add` (bin, "Added" line, starts research), `isopod_research` (AI care card), `isopod_assistant` (Ask box), `page_settings_update` (layout Undo). Direct writes: Edit Bin, Archive, Edit Entry, delete.
- **Screens**: bin tiles, bin popup (Misted + Fed, Protein, Calcium, Sale; status; weekly history; care card; log form; recent; details), Add Species, Edit Bin, Tend All, Purchase, Sale/Trade, Money, archived row.

## 2. Already shared (free, and used)
- Money tile and popup: periods, breakdown, drill-down, sort, Rename, Need A Look, month table, fit-to-width (iso:374, 393). Transactions show as plain log lines (no `richItems`).
- Purchase and Sale forms with "= each" line (iso:495-496). Platform, From, Fees and "Did You Mean" are **off**: the isopod configs don't opt in.
- Edit Entry and tap-twice delete with double-tap guard; Undo toast that goes stale safely; one bad log line doesn't stop the list.
- Android/browser Back and Escape close popups, focus handling, midnight redraw, typed values and scroll kept across redraws, Log form cleared on kind change (iso:523), layout settings, Ask box.
- **Not inherited** (lives only in FishRoomCard): number/date rules, unsaved-changes guard, double-save guard, name capitalizing, safe delete/undo, tile error guard.

## 3. Port list (must-haves first in each group; S/M/L)

### Data safety & undo
1. **MUST. Delete/Undo puts the bin back.** Today only the log line goes. Store `fx` (previous count, last_care, status, protein, calcium, mancae, problem) and reverse or recount on delete. Fish: `_removeItem` fish:1957-2040; rules in app/www/fishlogic.js (`fish_log_remove`). L, Data.
2. **MUST. Counts follow the log** (baseline + Count/Sold/Traded/Loss in date order), so edit, delete and backdate recount. Fish: fishlogic.js, `_commitEdit` fish:2067. L, Data.
3. **MUST. Backdating must not overwrite newer state** (bug R1). M, Data.
4. **MUST. Numeric count** with a defined meaning for text/ranges ("20-30", "lots"), and "Count Now N" in toasts. Fish: `_countNote` fish:2164, `_overCount` fish:2173 (refuse selling more than the bin holds). M, Data.
5. Stale-edit refusal and only-changed-fields save for Edit Bin (R4). Fish: `_saveTank` fish:2741-2760, `_formBase` fish:2201. S, Data.
6. One copy of the rules in `app/www/isopodlogic.js`, run by the dashboard too (APP_PLAYBOOK Phase 1; items 1-4 belong here). Fish: `_script`/`_fishRun` fish:1467-1546. L, Data.
7. Sync fields (`updated`, `v`, bin `id`, `isopod_deleted` markers, `SYNC_LISTS`); JSON entry for "Added". `_stamp`/`_tombstone` already in sh. M, Data.
8. Undo for Tend All (ids are returned, then dropped, iso:272-281); Fish pattern `_saveRackWc` fish:3162-3184. S.
9. Bad-record guard per tile. Fish: `_tile` fish:3693, `brokenTank` fish:976. S.
10. Export CSV + full backup (bins, log, settings, markers). Fish: `_exportHtml`/`_exportData` fish:3625-3668, `_download`/`_copy` fish:3668-3692. M.

### Forms & input guards
1. **MUST. Number and date rules** in every form (`_rules()`, `ARC.readNum`/`readDate`): blank, future or impossible dates, huge numbers. Fish: fish:2158-2162. S.
2. **MUST. Unsaved-changes guard** on Edit Bin, Edit Entry, Add, Purchase, Sale, log note; ✕ on an editor goes back one layer. Fish: `_formKey`.. `_cancelOk` fish:2180-2221, `_closeTo` fish:2228, `_viewKey` fish:2236 (also stops scroll carrying between popups). M.
3. **MUST. "Just Saved That" double-tap guard** on quick buttons and Log. Fish: `_once` fish:2142. S.
4. Edit Entry required fields and checks (no emptying a sale's price or a Count's number). Fish: `_editRequired`/`_editCheck` fish:2239-2258. S.
5. Edit Entry per event: a real Event/Bin picker and only relevant boxes (iso:61-70 shows Price and Buyer on a misting). Fish: `_editFields` fish:2288. M, Data.
6. Add Species near-duplicate check ("Rubber Ducky" vs "rubber duckies"): `nameMatch`/`_askName` in sh. S.
7. Busy guard on Research and Add; keep the Add form's text if it fails (iso:301-304). S.
8. Edit Bin: add starter size/price, and rename a bin with its log and weekly history following (none today; fish treats rename as the same record, fish:2741+). M, Data.

### Wording & capitalization
1. **MUST.** Title Case short toasts and labels: "Type the species name", "Enter the new count", "Every bin is already tended", "How many", "Starter size/price", "Nothing logged yet" (sh, shared). Refusals start with ⚠️ (`_refuse` fish:2159). S.
2. **MUST.** Species names saved capitalized (`titleName` fish:821; `_titleData` fish:1456), including Money Rename (`_moneySavedName` fish:2061). S, Data (names are the join key; rename log entries together).
3. Toast and log text in screen date format, not raw stored lines (`_nice` fish:2134). S.
4. Facts, not how-to: "Care research runs…", "History fills in…", "✏️ Edit to add". S.

### Layout & screen sizes
1. Check at 320-412 px and large text: four quick buttons (nowrap), bin tiles with long names, weekly cells, Money popup under I_THEME (its chips may fall back to HA's primary colour). Not checked visually. test52 is the fish model. S-M.
2. Long names wrap; counts shown with thousands separators (`fmtCount` fish:827). S.

### Logging features
1. **MUST. Purchase of isopods / starter price updates the bin and Money** (today neither: R2, R3); "New Bin" from a purchase. Fish: `_purchaseCfg` fish:2392. M, Data.
2. **MUST. Edit Bin count change logs a Count entry** (fish "Counts changed by hand", `_saveTank` fish:2741+). S once counts-from-log exists, Data.
3. Split moves animals into a new or existing bin, both halves edited/deleted together. Fish Move: `_moveHtml`/`_saveMove` fish:3082-3155. L, Data.
4. Online order "Not Arrived Yet" → Arrived (with dead on arrival) / Cancel, for starter cultures. fish:1853-1956. M-L, Data.
5. Sale form: list of bins' names, category follows bin, Platform and Fees (`_saleCfg` fish:2491, `_moneyPlatforms` fish:2487). Also From/Platform on Purchase. S, Data (`isopod_log` needs platform, fee, seller fields).
6. Springtail cultures as bins with a kind (count "Not Counted", own care prompt, no mancae). Own design; fish groups at fish:3722+. M, Data.
7. Supplies with low/expiry (leaf litter, substrate, moss, calcium). fish:3186-3300. M, Data (new list).
8. Quarantine for new or mite-hit bins; mite treatment as a course. fish:1701-1720. M, Data.

### Reminders / due logic
1. **MUST (for the app). Due logic in the card/rules.** Today "tended" is only the item status, reset by something in HA on Mondays (that automation not read). The phone needs `last_care` as a real date and a computed week; `last_care` is "Dec 10" text with no year. M, Data.
2. Per-bin schedules: misting (2×/week from `mist_schedule`, now only a flag, iso:355), protein, calcium, leaf litter/substrate top-up; blank = default, 0 = none. Fish: `_buildModel` fish:1584-1760, gear dates/action words. M-L, Data.
3. Header summary listing what's due, and `dueSchedule()` for phone notifications (fish:1548-1577). M.
4. Alerts that age out: mancae flag stays forever; open problem counted in the header; "No Count In 90 Days". S-M.

### Money
1. **MUST.** Purchases show How Many (R7). S.
2. **MUST.** Block Money Edit on summary-only entries (R5). S, but the fix may be in sh.
3. `richItems` Transactions, `hasSource`, unpriced entries listed under Need A Look, "General" treated as no bin. Fish passes these at its `_moneyModalHtml` call. S-M.
4. Money tile Auto / Always Big / Always Small (fish:2222-2227). S.

### Photos
1. Bin photo + tile thumbnail (colony progress over time). `ARC.photos` in sh; card code fish:3303-3560 (`_phBtn`, `_phBind`, rename/orphan handling). App only (`photos.available()`). M, Data (device-local, keyed by record id, so needs bin ids first).

### Search
1. Search bins and log (header 🔍), with edit/delete from results. fish:3565-3625. M. A third header button changes the header grid.

### Other
1. Sample bins and a welcome screen for an empty app (fish:3722+ `first`, app.js samples). S-M.
2. App without AI: research and Ask box optional (`ask:false` exists); hand-entered care card. Title hardcodes the owner's name (iso:475) and the research prompt describes one home. S-M.

## 4. Not relevant (skip)
- Water change %, water tests, rising trend: no tank water.
- Tank Map, plant list, Trim: not a planted layout.
- Dose amount/units, CO2, filter and gear buttons: no equipment to service.
- Shrimp estimate, berried, molt safety window: shrimp biology.
- "Change All Shrimp Tanks": Tend All covers it.
- °F/°C water parameters, tank size/volume: none logged per bin.
- Free-tank limit and Pro billing: store decision for the app phase, not the HA page.

## 5. Risks

### Existing bugs (by reading; not reproduced)
- **R1** `isopod_log`: a backdated Misted & Fed marks the bin tended **this week** and sets `last_care` to the old date; backdated Protein/Calcium/Mancae/Count likewise overwrite newer values.
- **R2** `isopod_log`: count is stripped to digits before subtracting, so "20-30" reads as 2030 and "1.5k" as 15. Card accepts any text (iso:291, 206).
- **R3** Starter price goes to the bin only, never to Money (iso:300; `isopod_add` logs a summary-only "Added" with no price).
- **R4** Edit Bin: a list push while the form is open restores the old typed values (sh `_restore`), then `_diff` compares with the new bin and writes the stale count back over e.g. a voice-logged sale (iso:212-225).
- **R5** Money drill-down / Need A Look offers Edit on summary-only entries (sh `_moneyItemHtml` ignores `_canEditLog`, iso:60). Saving would replace the old line with a near-empty record that drops out of Money.
- **R6** Undo / delete toasts succeed but the count, tended check, problem etc. stay (iso:177-199, 298-328; script has no reverse). Editing a log qty or date changes no bin either.
- **R7** `moneySpends` omits qty (iso:141-149), and Money falls back to `d.count`, which these entries don't have.
- **R8** Archive sets status `completed`; Unarchive sets `needs_action`, so a bin tended this week shows due again (iso:245).
- **R9** Bin join is exact species name; `isopod_add` duplicate check is case-sensitive (card's isn't), so a voice add could make two near-identical bins.

### Collisions if edited in parallel
- `cards/shared.js`: used by Fish (and Siphon) and Reptiles. Moving `titleName`, `_once`, the discard guard or the R5 fix there collides with the reptile session and needs fish tests. Prefer overrides inside the isopod file; give one session ownership of any shared change.
- `sh STYLE`, `FIT_RULES`, `MONEY`: same. `I_THEME` (iso:529-582) stays as is; new elements should use its variables.
- `dist/` is generated (conflicts on every merge: rebuild, don't hand-merge); `test/run.js` list and test numbers; AGENTS.md; the single dashboard resource pin; `page_settings_update` whitelist.
- HA script changes must keep names and fields (AGENTS rule 2); `isopod_assistant` also calls into this data.
- Existing isopod coverage to keep green: test3, test8, test16, test108.

## Not checked
`isopod_assistant`, `page_settings_update`, the Monday reset automation, real list data, app/www changes needed, screen rendering, tests.

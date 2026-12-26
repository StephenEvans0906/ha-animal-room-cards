Report for R5 part B
Commit tested: b9e0733

Part B re-runs every repro from `reports/2026-12-26-D3` (all four time zones it used) and `reports/2026-12-26-D4`, on latest `main`, and gives one verdict per finding.

## Release blockers

None from D3 or D4. Both D3 blockers and the D4 blocker are fixed.

## Verdicts

Columns: the finding, its verdict, then the evidence (the file in `out/`, or why it changed).

### D3. Dates, trips, seasons, reminders

Ran in America/Phoenix, America/New_York, Europe/Berlin and Asia/Tokyo. Results were the same in all four zones.

| # | Finding (D3 label) | Verdict | Evidence |
|---|---|---|---|
| 1a | Phone reminders notify the away tanks' own tasks today (BROKEN, blocker) | **Fixed** | `d3/siphon-away-r5-*`: sections 1-6, "no reminder on trip days". 122/122 pass in each zone. |
| 1b | Room Equipment reminds every day of a Whole Room trip | **Fixed** | Same file, sections 1 and 2. |
| 1c | A low supply is moved onto a trip day | **Fixed** | Same file, section 3: "no reminder on Dec 21". |
| 2 | Tanks list and tank page show Overdue and red while away (BROKEN, blocker) | **Fixed** | Same file: every "Tanks page …", "drawn as late" and "tank page …" line passes. That includes the Room Equipment section. |
| 3 | After a trip, water change and Room Equipment count the trip days as late, and disagree with the reminder | **Fixed** | Dec 23: 4 and 5 days. Jan 4: 1/1, 13, 18, 18. `new-siphon-trip-plan-vs-today.txt`: the plan made Jan 3 matches Today on Jan 4 row for row in all 4 zones. One count was changed on purpose (see the first note under the tables). |
| 4 | Seasonal Schedules: due dates jump at a month change | **Fixed** | `d3/siphon-schedule-*`: 12/12 pass in each zone. `siphon-pure-*`: the two "season alt" checks pass. |
| 5 | Cycling Tracker says Looks Cycled after two zeros 2 days apart | **Fixed** | `d3/siphon-cycling-*`: 3/3 pass. "Latest Dec 19: Ammonia 0 (Dec 12) · Nitrite 0 (Dec 12)" now gives each value its own date. |
| 6 | Pet Sitter Sheet keeps old dates and tanks after the trip is edited | **Fixed** | `siphon-away-r5` section 7: Back Dec 23, Lotl Lounge on the sheet. |
| 7 | Corkbark: gear and UVB bulbs stay late and remind on trip days | **Fixed** | `d3/corkbark-away-*`: 19/19 pass. In D3 it was 9 pass, 10 fail. |
| 8 | Overlapping Siphon trips: the room trip's Welcome Back never shows | **Fixed** | `siphon-away-r5` section 4: Welcome Back on Dec 23 and Dec 24 for the tanks that are home. |
| 9 | An animal or colony left off the Pet Sitter Sheet is still "with the sitter" | **Corkbark: fixed. Leaflitter: still broken** | See finding 1 below. |
| 10 | "Back" means different days in the three apps; Corkbark ignores a one-day trip | **Changed on purpose** | AGENTS.md "Pet Sitter Sheet": Back is the first day home in all three apps, and Leave = Back is a one-day trip (test2550, test2650). Checked in all three harnesses. |
| 11 | Leaflitter Colonies tiles say Protein / Calcium Overdue on trip days | **Fixed** | `d3/leaflitter-away-r5-*`: every "Colonies shows nothing Late/Overdue" line passes. |
| 12a | Automatic Doses: an uneven week forecasts too fast | **Fixed** (in the app) | `d3/siphon-autodose-app-*`: 3 mL a day, 40 days, Jan 29. |
| 12b | A pump that hasn't started has no forecast | **Fixed** (in the app) | Same file: 25 days, Jan 14. |
| 13 | AGENTS.md says Room Equipment isn't in reminders or widgets | **Fixed** | AGENTS.md:214-215 and :280 now describe it. |

How to read the D3 outputs:

- **The unchanged D3 harnesses still fail in places, and that is expected.** `siphon-away.js` gets 91 pass / 28 fail and `leaflitter-away.js` 29 / 8.
  - D3 wrote each trip with Back = the last day away.
  - Under the new rule that day is home. So "a reminder on the Back day" is now right.
  - The `-r5` copies write Back one day later. The days away are then exactly D3's, and D3's checks and numbers are unchanged apart from the three edits listed under "Harness changes".
- **`siphon-pure.js` still fails its two autodose checks.** It calls the bare `SUPRUN.forecast`, which the fix left alone. The fix is at the call site: `cards/animal-room-cards.js:3780`, `_supRun` with the pump's own mL a day through `forecastAt`. So 12a and 12b were re-checked in the card instead, with the repo's own `test/suprun-rig.js`.
- **The two Time Of Day notes D3 listed as not findings are unchanged:**
  - New York: 02:30 on the clocks-forward day;
  - Tokyo: an old record with no `sortKey`.

### D4. Importers and hostile files

Ran in America/Phoenix, as D4 did. The scripts set the zone themselves.

| # | Finding (D4 label) | Verdict | Evidence |
|---|---|---|---|
| 1 | Corkbark saves °C as °F for `Temperature_Celsius` / `℃` (DATA, blocker) | **Fixed** | `d4/d4-corkbark.txt` Part 1: every heading gives 75.2 °F. `d4/d4-corkbark-sheet.txt`: Govee file saved as `tempF: 75.2`. |
| 2 | Time-zone suffixes ignored | **Fixed** | `d4/d4-zones.txt`: Z, .000Z, +01:00, +0000 and " UTC" all give 2026-12-18 20:30. `d4-variants.txt`: Apex and Seneye UTC match the samples. Corkbark's UTC row is right too. |
| 3 | A renamed tank brings duplicates back | **Fixed** | `d4/d4-keep-dupes-undo.txt`: 24 new, 48 duplicates, 72 on the tank. The harness had to change (see "Harness changes"). |
| 4 | A thousands dot in a decimal-comma file is read as a decimal point | **Fixed** | `d4-variants.txt`: ATI Na 10780. `new-corkbark-thousands-dot.txt`: Corkbark reads 1.250 as 1250 g when the file has decimal commas. The case below is not a bug. |
| 5 | ICP lab results come in on Siphon Free through All Sheets | **Changed on purpose** | AGENTS.md:216: ICP import is free ("Stephen, 26 Dec 2026, the listings promise import is free"). `d4-icp-pro-gate.txt` now imports both ways, which is the intended result. |
| 6 | Small hostile .xlsx files crash or hang the app | **Fixed** | `d4/d4-hostile-siphon.txt`. The huge row and column numbers and the unclosed `<si>` / `<row>` / `<c>` files are refused in 1-6 ms. The 300 MB zip bomb is refused in 513 ms ("too big to read here"). `d4-xlsx-lastrow.txt`: a stray cell at row 1,048,576 takes 10 ms (it took 2.9 s before). |
| 7 | Two quadratic loops in `plan` | **Fixed** | Same file. 60,000 same-day rows: 1.9 s (killed at 30 s before). Tank blocks: 0.3 s (6.1 s before). |
| 8 | Corkbark Restore fails as a whole on one impossible date | **Fixed** | `d4/d4-corkbark-restore-one.txt`: "✅ Restored 1 Animal And 0 Log Entries · 1 Damaged Record Left Out". The mixed backup in `d4-corkbark-restore.txt` now restores 4 animals and 2 entries. |
| 9 | Leaflitter buyer `__proto__` / `Constructor` breaks the Sales Log | **Fixed** | `d4/d4-leaflitter-proto-buyer.txt` and `d4-leaflitter.txt` part 3 draw normally. A restored `__proto__` buyer is kept. |
| 10 | A tank called `__proto__` stops the whole import | **Fixed** | `d4/d4-hostile-app.txt` part 2 imports 2 tanks. `d4-hostile-siphon.txt` `csv-proto-tank-names` imports 4. |
| 11 | Leaflitter: a future room reading hides every new one | **Fixed** | `d4-leaflitter.txt` part 2: the 2099 reading is left out, and the new 72 °F reading is the latest ("✅ OK For Your Colony"). The 100,000-deep note no longer stops a restore. |
| 12 | Unix timestamps can't be read | **Fixed** | `d4-variants.txt`: epoch seconds and epoch ms match. Corkbark epoch row is right. |
| 13 | Corkbark ignores decimal commas, and a European sensor file imports nothing without saying why | **Fixed** | `d4-corkbark-sheet.txt`: "📥 Import 3", with 75.2 °F / RH 60.5 and weights 1250.5 g / 1262 g. |
| 14 | Seneye NH3 without light columns is stored as total ammonia | **Fixed** | `d4-variants.txt`: "no light columns" matches the sample (`c_free_ammonia`). |
| 15 | A test-kit log with 8 element symbols is taken for ICP | **Fixed** | `d4/d4-icp-kitlog.txt`: `icp: ""`, iodine 0.06 and iron 0.01 kept as the kit's values. |
| 16 | Corkbark Hand Over keeps wrong types, odd entry kinds and `mateId` / `clutchId` | **Fixed** | `d4/d4-corkbark-types.txt`: wrong-type fields dropped and unknown kinds dropped ("0 Entries"). `d4-corkbark.txt` Part 2: nothing lands on the buyer's Rex. |
| 17 | Wide files and huge cells are slow | **Fixed** | `d4-hostile-app.txt`: 10,000 columns draw in 468 ms with 302 selects (16 s before). `d4-hostile-siphon.txt`: a 28 MB cell takes 90 ms (9.4 s before). |

How to read the D4 outputs:

- **`d4-variants.txt` still shows two differences that were already there and were not D4 findings:**
  - the Seneye °F variant gives 77.04 against 77, from rounding when the variant was written;
  - the Hanna variant with phosphorus in ppm gives 0.05 against 45 ppb.
- **`csv-40MB-apex` still "HANGs" in `d4-hostile-siphon.js`.** The hang is the harness itself, not the app. Its generator calls `rows.join("")` on every one of 620,000 rows (quadratic), as it did in D4, which also didn't count it as a finding.
- **The rest is unchanged from D4:**
  - script injection: `window.__pwned = 0` everywhere;
  - Object.prototype never changed;
  - empty, binary and broken files refused with a message.

### Notes on the "changed on purpose" items

- **D3 #3, one count changed on purpose: Murder Bowl's water change on Jan 4.** It fell due on a trip day (Dec 30). D3 expected it to be 1 day late on the first day home; it is now Due (0).
  - Siphon's `lateDays` (`app/www/away.js:70-74`) counts a job that came due on a trip from the first day home. That is the rule AGENTS.md:276 gives for Corkbark ("from `away.home` what came due on the trip counts from that day").
  - Jobs that were already late before the trip keep those days (Black Rose 1, gear 13 / 18, RO/DI 18).
  - Today, the widget and the plan agree on it in all four zones.
- **D3 #10:** one definition of Back in `app/www/sitter.js:59-71` (`lastAway`, `firstHome`, `isAway`, `awayDays`), used by all three apps.
- **D4 #5:** AGENTS.md:216 and commit 62f80f2 ("ICP lab import is free: Pro gate and Pro wording removed (D4 #5, decided)").

## Findings (worst first)

### 1. CONFUSING (still broken, D3 #9, Leaflitter half): a colony left off the Pet Sitter Sheet is paused with the rest

Repro: `REPO=<checkout> node repro/new/leaflitter-skip.js`. Output: `out/new-leaflitter-skip.txt`. The same check is in `d3/leaflitter-away-r5-*`, and it is the only line that fails there, in all four zones.

Steps:
1. Two colonies, Rubber Ducky and Zebra, both due for care.
2. Pet Sitter Sheet: Leave Dec 23, Back Dec 28, "Pause Today And Reminders While I'm Away" ticked, Zebra unticked.
3. Open Today on Dec 25.

Expected: Zebra's care shows on Today and in the reminders, since nobody was asked to look after it. This is what Corkbark now does (AGENTS.md:276: "Animals left off the sheet (`sitter.skip`) aren't with the sitter: they show as usual") and what Siphon's chosen-tanks trip does.

Actual:
```
Today has the Away card: true
Today mentions Zebra (after the Away card): false
Zebra's tend button on Today: false
reminder plan, first 3: [["2026-12-28T09:00","Misting: Rubber Ducky, Zebra · Protein: Rubber Ducky, Zebra · ..."], ...]
widget count today: 0 rows: []
```
Nothing about Zebra shows or reminds until Dec 28.

Where:
- `apps/isopod/src/isoroom.js:137-141`: `trip()` reads only `from`, `to` and `away`, and never `skip`.
- `isoroom.js:149-161` (`plan`) and `apps/isopod/src/isolayout.js:176` / `:264` then pause every colony.
- The Leaflitter fix commit (2e8f31c) didn't take this up, and AGENTS.md's Leaflitter "Trips" text says nothing of the skip list.

### 2. POLISH (new): Siphon shows the same trip as "Dec 28 – Jan 4" and as "Dec 28 – Jan 3"

Repro: `REPO=<checkout> node repro/new/siphon-trip-wording.js`. Output: `out/new-siphon-trip-wording.txt`.

Steps: Away Dates, Whole Room, Leave Dec 28, Back Jan 4 (Back is the first day home, so the days away are Dec 28 – Jan 3).

Actual:
```
save toast:             ✅ Away Dates Saved: Dec 28 – Jan 4
Today Dec 20 (quiet):   ✈️ Away Dec 28 – Jan 4 · Whole Room
Today Jan 2 (away):     ✈️ Away · Back Jan 4 ...
Today Jan 4 (welcome):  👋 Welcome Back You were away Dec 28 – Jan 3. ...
```

- The quiet line before a trip reads as "away on Jan 4", the first day home.
- Welcome Back and the Pet Sitter Sheet ("Back … is your first day home") say otherwise.

Expected: the quiet line says the days away ("✈️ Away Dec 28 – Jan 3") or names Back ("✈️ Away Dec 28 · Back Jan 4"), like the Away banner does. The Away Dates list (`Dec 28 – Jan 4 · 7 Days Away`) and the save toast show the two dates as typed, which is less likely to mislead.

Where: `app/www/away.js:280`, `span(soon.from, soon.to)`. Compare `:276`, which uses `lastAway(back)`, and `:264`, which says "Back".

## Harness changes for R5 (D3 / D4 copies in `repro/`)

- **`repro/d3/siphon-away-r5.js` and `repro/d3/leaflitter-away-r5.js`.** Every trip is saved with Back one day after D3's last day away, so the days away are D3's. A one-day trip keeps Leave = Back. The expected Back dates on the sheet move one day (Dec 21, Dec 23 / Dec 31). Three more small edits, all in `siphon-away-r5.js`:
  - The strip regex also takes "Room Equipment · Overdue 8d" (the row's new word order) on a chosen-tanks trip, where Room Equipment isn't covered.
  - The quiet line is matched as "Dec 28 – Jan 4" (see finding 2).
  - Murder Bowl Jan 4 is expected 0 (see the first note under the tables).
- **`repro/d3/siphon-autodose-app.js` (new).** It checks D3 #12 in the card (`test/suprun-rig.js`), not through the bare `SUPRUN.forecast`.
- **`repro/d4/lib.js`.** It now passes `ctx.labels` to `plan`, built from each log entry's `importTank` exactly as `app/www/app.js:2820-2827` does. Without it, the pure harness can't see the D4 #3 fix.
- **Paths.** The default REPO is `/root/w/r5wB`, outputs go to `out/d3` and `out/d4`, and `repro/d3/run-all.js` also runs the `-r5` copies and the autodose check.
- **New repros:**
  - `repro/new/leaflitter-skip.js`;
  - `repro/new/siphon-trip-wording.js`;
  - `repro/new/siphon-trip-plan-vs-today.js`;
  - `repro/new/corkbark-thousands-dot.js`.

Run any of them as `REPO=<checkout> node repro/<dir>/<file>.js`, with `TZ=<zone>` for the D3 ones.

## Other runs

- **Repo tests:** 72 tests pass at this commit (`out/repo-tests.txt`). They are D3's and D4's lists plus the fix tests:
  - 2550-2555, 2600-2604, 2650-2651, 2750-2753;
  - 180-189, 2085, 2086, 2140-2147, 2220, 2241, 2242, 2105, 2106;
  - 310-312, 870-872 (javac), 1450-1457, 2000-2002, 2040-2043, 2050-2051, 2060, 2061, 2066, 2070, 2072, 2080, 2081.
  - `git status` in WT stayed clean.
- **Not run:** `npm test` as a whole and the build. That was left to the other parts, because this machine's CPUs are shared.
- **Can't check here:**
  - Playwright and Chromium aren't installed, so there was no real-browser run.
  - jsdom has no layout, so nothing here says how the screens look.
  - The native reminder and widget code was only checked through the plan and `widget.json` the web side hands over, plus test870-872.
- **Timings:** they are from this shared 4-CPU machine.

Release blockers: none

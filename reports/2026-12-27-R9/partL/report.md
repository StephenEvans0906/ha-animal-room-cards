Report for R9 part L
Commit tested: 558c103

Part L covers Leaflitter (`apps/isopod`) and the Isopod Grove dashboard card (`cards/isopod-room-card.js`). That includes the
JS copies of `script.isopod_log` / `script.isopod_add` (`IsopodLogic.isoLog`, `IsoScripts`), Restore From A Backup, the
Available List and the sales tools. It has three parts:
1. Every R8 part L repro re-run on 558c103, with R8 findings 10, 11, 13, 20 and 22.
2. The Due First colors and size, from the CSS cascade.
3. A new hunt for the four classes.

**How it ran**
- jsdom on a clean detached checkout of 558c103 (`/root/w/r9wL`). Nothing in it was changed.
  - The app ran through `test/iso-boot.js` (clock Thu Dec 24 2026, 10:00).
  - The app loads the dashboard card file itself (test3311: "the app's card is the dashboard card"), so the card findings
    hold on the dashboard too. I read that from the shared code; I didn't mount the dashboard separately for the new cases.
- The R8 part L repros were copied into `repro/`. The only edit is the default `REPO` (now `/root/w/r9wL`). Run one with
  `REPO=<checkout> node repro/<file>.js`, or all with `REPO=<checkout> sh repro/run-all.sh`. Set `SKIP_FIELDS=1` to skip
  `d9L-fields.js`, which takes about 13 minutes.
- New repros, each with its output in `out/`:

  | Repro | What it covers |
  |---|---|
  | `r9L-hunt.js` | Sections 1–8 below |
  | `r9L-entry-dates.js` | Edit Entry on sale dates in older shapes |
  | `r9L-voice.js` | `isopod_log` inputs R8 didn't cap |
  | `r9L-trip-maint.js` | Trips with Maintenance Days on |
  | `r9L-sitter-old.js` | Sitter trips saved in older date shapes |

- **The same hunt on the R8 build:** `out/r9L-hunt-e743c5c.txt`.
  - It was run on a worktree of e743c5c, with `REPO=<that worktree> OUTF=r9L-hunt-e743c5c.txt`.
  - Sections 1–3 match line for line (timestamps aside), so findings 1–3 are older than the R8 fixes.
  - It stops at section 4, because e743c5c has no `badDate`.
- **Baseline:** all of these tests pass on 558c103 (`out/baseline-tests.txt`):
  - test3400–3403 (the R8 Leaflitter fixes);
  - test3370–3374;
  - test3233 and 3340–3343 (Due First);
  - test3310–3318, 1201 and 3230–3232.

**What I couldn't run**
- Playwright and Chromium aren't installed. Nothing was rendered: no layout, pixels, wrapping, PNG export or real
  date-input sanitizing.
- Colors and size come from the cascade engine R8 checked against 9839512 (`repro/cascade-lib.js`), plus my own reading
  of the rules. jsdom's getComputedStyle isn't used for them.
- The live Home Assistant YAML scripts aren't in the repo, so only their JS copies were run. I couldn't check whether
  `docs/playbook/ha-prompt-2026-12-27-r8-leaflitter.md` has been applied.

**Owner's rules**
- **Nothing mixed two lines or species in a count, on any path.**
  - D9's 33 dressed-up names were refused again on every path: Purchase, `isopod_log` `what`, Split → New Bin and Edit Bin.
    `out/d9L-lines.txt` and `out/d9L-junkbin.txt` are the same as R8's.
  - "Orange Dairy Cow" and "Cubaris" into Dairy Cow are refused by:
    - the Purchase form;
    - `isopod_log` with Category "Isopods";
    - Edit Entry when the What changes;
    - Money → Rename: "⚠️ Renamed 0 Of 1: ⚠️ Lines Stay Separate: Cubaris Can't Go Into Dairy Cow".
- **Two side doors let such a purchase into a Dairy Cow bin's log as a record.** Neither counts the animals in, and the
  app's own line check flags both afterwards:
  - Edit Entry with only the Category changed (finding 2);
  - `isopod_log` with Category "isopods" spelled another way (finding 3).
- **Maintenance Days:** a 10-day job running every 7 days wasn't reported, per the owner's decision.

## R8 findings, re-run on 558c103

The R8 main report's numbers, with part L's own in brackets. "Changed on purpose" was checked against AGENTS.md:334
(Leaflitter R8) and commit 7a4f5fcd.

| R8 finding | Now | Evidence |
|---|---|---|
| **10** [L1] BROKEN: "Dec 99" shows "Due In NaNd", misting vanishes; "Feb 30" reads as Mar 2 | **Fixed** | Section 7, below |
| **11a** [L2] Restore keeps "13/45/2026", "Dec 99", "Feb 30" silently; Money puts them in no month or Dec 2025 | **Fixed** | The sheet now names them. Details below |
| **11b** [L5] Restore refuses the whole file when "🐛" → "Colony 🐛" collides | **Fixed** | Details below |
| **11c** [L4] Restore turns old lower-case "sold" / "loss" / "bought" into counting events | **Changed on purpose** (AGENTS.md:334) | Details below |
| **13** [L3] On a trip, a job due later in the trip reads "Due In 3d" in amber | **Fixed** | Details below |
| **20** [L6] `isopod_log` stores What / Buyer / Seller / Platform of any length | **Fixed in the JS copy** | Details below |
| **22** [L7] Schedule text has no 3,650-day cap; "0.4" means no schedule | **Fixed / changed on purpose** (AGENTS.md:334) | Details below |

**10 [L1].**
- The popup reads "Due Today · Dec 99 Isn't A Real Date · Every 7 Days", "Overdue 9d · Feb 30 Isn't A Real Date", "Due In 7d
  · 2026-02-30 Isn't A Real Date" and "Overdue 9d · 13/45/2026 Isn't A Real Date".
- The tile, Today, the Pet Sitter Sheet, reminders and the widget all list the same jobs.
- No NaN anywhere.

**11a [L2].** "4 Records Had Values No Form Takes… Dairy Cow: Misted & Fed Dec 99, Protein Feb 30, Calcium Jun 31, Mancae
Spotted Dec 0 · Dairy Cow Sold: Date 13/45/2026 · …".
- The colony keeps everything else.
- The three log entries are left out whole, as R6 left out "2026-02-30". Money now shows only the real $5 sale.
- `out/r8L-hunt.txt` section 4.

**11b [L5].**
- "Colony 🐛 2" / "Colony 0 2", each log with its colony ("two bins with one name: false"; `out/r8L-hunt.txt` section 3).
- "🐛" and "🐛 " (outer space) also come back apart, each with its own log (`out/r9L-hunt.txt` section 6).

**11c [L4].**
- The lines stay history as written: event "sold" / "bought" / "loss".
- The sheet names them: "3 Older Lines ("sold", "bought", "loss") Kept As History: They Don't Change A Count Or Money".
- Money stays $0 and the count stays 40, also after a backdated Count Update. That matches what the phone they came from
  showed.
- Edit Entry on these lines is new finding 1.

**13 [L3].**
- Every row due on any day up to the last night away reads "✈️ With The Sitter", in ink. The tile, Today and the Pet Sitter
  Sheet say the same (`out/r8L-hunt.txt` section 1, `out/r8L-cascade.txt`).
- The edges hold:

  | Case (trip Dec 22–30, last night away Dec 29) | Popup | Today | Sitter sheet |
  |---|---|---|---|
  | Job due Dec 29 | "With The Sitter" | — | Dec 29 |
  | Job due Dec 30, the day back | "Due In 6d" | "Coming Up Dec 30" | Dec 30 |

- With Maintenance Days on (Later, Earlier, Closest), the popup and the sheet use the same moved date
  (`out/r9L-trip-maint.txt`).

**20 [L6].**
- A 300- or 5,000-character `what` / `buyer` / `seller` / `platform` → "<Label> Can Be At Most 200 Characters".
- Exactly 200, and 200 with outer spaces, are kept (`out/r8L-hunt.txt` section 7, `out/r7L-voice.txt`, `out/r9L-voice.txt`).
- The live YAML needs the R8 prompt. I couldn't check that.
- Category and pair are still uncapped (new finding 3).

**22 [L7].**

| Stored `every.mist` | Now |
|---|---|
| "100000 days", "999 months" | No value: the default 7 applies |
| "0.4" | Daily ("Every 1 Day") |
| "1 year" | 365 |
| "2.5" | 3 |
| "1.5 weeks" | 11 |

- Edit Bin keeps each text, and no-change saves are clean (`out/r8L-hunt.txt` section 8, `out/r8L-nochange.txt`).
- One leftover wording point is POLISH 9.

**Every other R8 part L repro** gives the same output as on e743c5c once ids and timestamps are set aside. That covers
D9, R6, R7, R8's `r8L-contrast` and `r8L-nochange`, `confirm-css/cascade.js`, and the 594-line D9 field matrix
`d9L-fields.txt`, line for line.

Five outputs differ, and each difference is an R8 fix:
- **`r7L-duefirst.txt`, `r8L-cascade.txt`, `r8L-hunt.txt`:** the trip rows now read "With The Sitter" (13). `r8L-hunt.txt`
  also has 10, 11 and 22.
- **`r7L-voice.txt`:** the 5,000-character Buyer and What are refused (20).
- **`r7L-restore.txt`:** "Dup Note", dated "13/45/2026", is now left out and named (11a).

## Due First rows: colors and size by the CSS cascade

- **Repro:** `repro/r8L-cascade.js`, with `cascade-lib.js` (`out/r8L-cascade.txt`).
- **What it covers:**
  - 10 colony shapes and every row.
  - Five settings: the phone with no trip, Maintenance Days on, on a trip, large text, and the dashboard.
- **The engine:**
  - It parses every `<style>` in the shadow root and the page and matches with `element.matches` plus `:host`.
  - It weighs specificity, `!important`, order and inline style, follows `inherit` and resolves `var()`.

**The rules, as read in 558c103**
- `cards/isopod-room-card.js:2295`: `.muted, .tsub, .kv span:first-child { color: var(--w-soft) }`, specificity (0,2,1).
- `:2297`, which comes later:
  - `.kv span.duebig { color: inherit; font-size: 1.1em; font-weight: 700 }`, (0,2,1);
  - `.kv span.duebig.bad { color: #e2a45c }` and `.kv span.duebig.neg { color: #d9825b }`, (0,3,1).
- `cards/shared.js`:
  - `.kv { font-size: .93em }` (:2047);
  - `.bad { font-weight: 600 }` (0,1,0) (:2081);
  - `.neg` (0,1,0) (:2110).
  - Both of the last two are outweighed by the (0,3,1) rules.
- **The app's own CSS:**
  - Leaflitter doesn't load `cards/applayout.js` (`apps/isopod/src/index.html`), so R8's new `.kv span.duebig` line there
    doesn't apply.
  - `isolayout.js:138` sets only a border color on `.kv`.

| Big line | Winner | Color | Size / weight |
|---|---|---|---|
| Overdue | `.kv span.duebig.neg` | `#d9825b` | 16.37 px / 700 |
| Due Today to Due In 3d | `.kv span.duebig.bad` | `#e2a45c` | 16.37 px / 700 |
| Due In 4d+, "✈️ With The Sitter", "✅ Tended", no-schedule rows, "Dec 99 Isn't A Real Date" | `.kv span.duebig` (`inherit` from `.modal`) | ink `#e9e2cf` | 16.37 px / 700 |
| Small line under it (`.muted.small`) | — | `#b3ab94` | 11.90 px / 400 |

- **Contrast is unchanged from R8** (`out/r8L-contrast.txt`): every line is 4.7:1 or better.
- **Spec result: holds in every state, on the phone, with large text and on the dashboard.** The trip rows are now plain, as
  AGENTS.md rule 10 says.

## Release blockers

None.
- No count mixed two lines or species, and every R8 finding is fixed or changed on purpose.
- Finding 1 loses data, but only on lines that the older Home Assistant script or the HA chat wrote. The app's own forms
  never write them.

## New findings, worst first

### 1. DATA: Edit Entry with only the Note changed deletes the How Many, price and What of a line whose event no form offers
- **Repro:** `repro/r9L-hunt.js` section 1 (`out/r9L-hunt.txt`).
- **Which lines:** the older lower-case lines R8 now keeps as history on Restore ("sold 5 · $10", "bought 10 · $30 · …",
  "loss 3", "count update 55"), and older "Fed · carrot" / "Teleported 5" lines. App and dashboard.
- **Steps:**
  1. Have a log line "Dec 20 · Dairy Cow · sold 5 · $10" (event "sold", qty 5, price 10). Older `script.isopod_log`
     writes these until the R7 prompt is applied, and the HA chat too.
  2. Log tab → ✏️. The form shows only Date, Event ("sold"), Bin and Note.
  3. Type a Note → Save.
- **Expected:** only `note` changes.
- **Actual:**
  - "✅ Saved: Dec 20 · Dairy Cow · sold · checked in R9".
  - Stored: `qty 5 → undefined`, `price 10 → undefined`, and the line becomes "Dec 20 · Dairy Cow · sold · checked in R9".
  - "bought 10 · $30 · Orange Dairy Cow" loses qty, price and what. "Fed · carrot" loses "carrot". "Teleported 5" loses
    the 5.
  - A Save with nothing changed is clean ("No Changes"). The count and Money don't move, because these lines move nothing.
- **Where:** `cards/isopod-room-card.js:222-226`. `_isoStrip` keeps `I_EV_FIELDS[d.event] || I_EV_FIELDS.Note`, so an event
  not in `I_EV_FIELDS` (`:65`) is stripped to a Note's fields. It is called from `_commitEdit` at `:229`.
- **Same on e743c5c** (`out/r9L-hunt-e743c5c.txt`). R8 now keeps more lines in this shape, because Restore no longer puts
  them right.

### 2. BROKEN (owner's rule): Edit Entry lets a purchase become an Isopods purchase of another line in a Dairy Cow bin by changing only its Category
- **Repro:** `repro/r9L-hunt.js` section 2 ("only Category").
- **Steps:**
  1. Dairy Cow has "Bought 5 · $20 · Cubaris" with Category Supplies. The Purchase form takes that, as it should for a
     non-isopod purchase.
  2. Log tab → ✏️ → set Category to Isopods, change nothing else → Save.
- **Expected:** refused, as Edit Entry does when the What changes: "⚠️ Lines Stay Separate: Cubaris Can't Go Into Dairy
  Cow".
- **Actual:**
  - "✅ Saved: Dec 21 · Dairy Cow · Bought 5 · $20 · Cubaris", stored `cat "Supplies" → "Isopods"`.
  - The same happens from Category "isopods" (finding 3) with "Orange Dairy Cow".
  - The count stays 40, also after a backdated Count Update. The entry has no `fx.count`, so no animals are counted in.
  - The app's own line check then flags it: `lineIssues` gives `{kind: "buy", what: "Cubaris"}`, and a Restore of this
    phone's backup warns "1 Purchase Put Another Species Or Line Into A Colony: Check Those Colonies".
- **Where:** `cards/isopod-room-card.js:239`. The `_whatCheck` runs only when species, what or event changed, not
  `d.cat !== old.cat`.
- **Same on e743c5c.**

### 3. BROKEN (HA chat / script copy only): `isopod_log` reads Category exactly, so "isopods" skips both the Purchase line rule and the count; Category and pair take any text of any length
- **Repro:** `repro/r9L-hunt.js` section 3; `repro/r9L-voice.js` (`out/r9L-voice.txt`).
- **Actual (Category):**

  | `isopod_log` call | Category | Result | Dairy Cow count |
  |---|---|---|---|
  | Bought 10 "Orange Dairy Cow" into Dairy Cow | "Isopods", "Isopods " | Refused | — |
  | Bought 10 "Orange Dairy Cow" into Dairy Cow | "isopods", "ISOPODS", "Isopod" | "ok", stored in Dairy Cow's log | 40 |
  | Bought 10 "Starter Culture" | "isopods" | ok | stays 40 |
  | Bought 10 "Starter Culture" | "Isopods" | ok | 50 |

  - So a lower-case category silently doesn't add the animals.
  - Restore and the popup say nothing.
- **Actual (lengths):**
  - Category of 5,000 characters → stored.
  - A Sold with Category "Teleporters" → stored. The forms offer only `I_SALE_CATS` Isopods / Other.
  - `pair` of 5,000 characters on a plain Sold → stored.
- **Expected:** Category matched as the forms offer it (case and spaces ignored, or refused when it's not one of
  `I_BUY_CATS` / `I_SALE_CATS`), and capped like What (200).
- **Where:**
  - `app/www/isopodlogic.js:381` (the line rule) and `:400` (`buy`): `["", "Isopods"].includes(c)`, exact.
  - `:348`: `cat` and `pair` aren't length-checked. `:394-396` store them.
- The live YAML needs the same fix.

### 4. BROKEN (low): real dates in shapes the rest of the code reads ("12/19/26", "2026-12-19T10:00:00", "19 December 2026", "Dec 19th, 2026", "2026.12.19", "12-19-2026") are no date to Leaflitter, silently, while Edit Entry's date box reads them
- **Repro:**
  - `repro/r9L-hunt.js` section 4 (a colony's `last_care` / `protein` and a Sold in each shape);
  - `repro/r9L-entry-dates.js` (`out/r9L-entry-dates.txt`).
- **Who writes these:** older data, the HA chat or hand edits. "2026-12-19T10:00:00" is Home Assistant's own datetime
  shape.
- **Actual:**

  | Reader | Says |
  |---|---|
  | `careIso` | "" |
  | `badDate` | false |
  | `ARC.oldDate` (shared.js:176) | "2026-12-19" |
  | Popup | "Due Today · Never Logged" and "Overdue 39d · Never Logged" (counted from Added), with no "Isn't A Real Date" |
  | Money | The $50 sale is in no month or year (Money only by All Time) |
  | Sales Log | Not in 2026 |
  | Restore | Warns nothing |
  | Edit Entry date box | `type="date"` with "2026-12-19", the sale read as Dec 19 |

  - A note-only Save then rewrites the line "Dec 19 · Shape · Sold 2 · $50" to "12/19/26 · …" (the date itself is kept).
  - `isopod_log` refuses all of them ("Date Must Be A Date Like 2026-12-26"), which is good.
- **Expected:** one reader. Either `careIso` reads what `oldDate` reads, or these are named like the impossible days R8
  fixed ("badDateSay") and Restore names them.
- **Where:**
  - `app/www/isopodlogic.js:47-60` (`careIso`). `:63-64`: `DATE_SHAPE` / `badDate` don't match these shapes, so nothing
    names them.
  - `cards/shared.js:1663`: `_editDateOf` uses `oldDate`, and the Isopod card doesn't override it.
  - `cards/isopod-room-card.js:1057` (`_parseLog`).
  - Restore `dateBad`: `isopodlogic.js:455`.

### 5. CONFUSING (low): a quarantine saved with an impossible since ("Dec 99") is silently off, and the Available List offers the colony
- **Repro:** `repro/r9L-hunt.js` section 8 ("Q Bin").
- **Actual:**
  - The popup doesn't mention quarantine or the bad date.
  - Edit Bin's In Quarantine is unticked.
  - The tile has no quarantine chip.
  - The Available List offers "Q Bin · 10 ct · Ask · 28 Ready".
  - Restore does name it and leave it out ("Quarantine Since Dec 99 For 30 Days").
- **Expected:** said on the popup as the schedule rows now are ("Dec 99 Isn't A Real Date").
- **Where:** `app/www/isopodlogic.js:116-121` (`quarOf`: `careIso` → null, no word); `apps/isopod/src/isosell.js:179`; the
  popup.

### 6. POLISH: the Available List offers one line twice when two bins write the same Line differently
- **Repro:** `repro/r9L-hunt.js` section 8.
- **Steps:** "Dairy Cow" with Line "A", and "Dairy Cow #2" with Line "Line A".
- **Actual:** "Dairy Cow (A) · 10 ct · $25 · 18 Ready" and "Dairy Cow (Line A) · 10 ct · Ask · 13 Ready". The same happens
  for "B" / "Line B".
- **Expected:** one row. The app's own line check treats them as one line (`apps/isopod/src/isoapp.js:218` strips
  `^line `).
- Lines are never merged across, so the owner's rule holds.
- **Where:** `apps/isopod/src/isosell.js:176` (the key keeps "Line ").

### 7. POLISH: the Buyer Book counts sales that Money and the Sales Log's year leave out
- **Repro:** `repro/r9L-hunt.js` section 8.
- **Actual:** Lee has a $40 sale, a "Dec 99" sale ($70) and a "12/19/26" sale ($30).

  | Screen | Lee |
  |---|---|
  | Buyer Book | 3 entries, $140 |
  | Sales Log 2026 (its default) | "1 Entry · 10 Isopods $40" |
  | Money This Year | $40 |

- This follows from R8's rule that such lines are undated, and from finding 4.
- **Where:** `apps/isopod/src/isosell.js:73-75` (all rows) against `isobreed.js:283-286` (by year).

### 8. POLISH: Restore's no-letter rename leaves a Waitlist want on the old name, and names both colonies "🐛"
- **Repro:** `repro/r9L-hunt.js` section 6.
- **Actual:**
  - Kim's want for "🐛" stays "🐛". The Sales Log still says "Waiting For 🐛 · 2 Wanted", but no colony matches it any
    more, so the ⏳ Waiting chip is gone.
  - The sheet says "🐛: Renamed Colony 🐛 2 · 🐛: Renamed Colony 🐛" for "🐛" and "🐛 ", so you can't tell which is which.
  - "…So They Were Left Out" is said of colonies that were kept and renamed. That wording is R7's.
- **Where:** `apps/isopod/src/isoapp.js:286-300` (buyers aren't touched), `:273`.

### 9. POLISH: Edit Bin shows schedule text the row no longer uses
- **Repro:** `out/r8L-hunt.txt` section 8.
- **Actual:**

  | Edit Bin box | Row says |
  |---|---|
  | "100000 days" | "Every 7 Days" (the default, since R8's cap makes it no value) |
  | "0.4" | "Every 1 Day" |

  - The saves are clean.
- **Expected:** the box says what the row uses, or says the text isn't read. "100000 days" is shown in full with nothing
  marking it.
- **Where:** `app/www/isopodlogic.js:89` (`everyOf`); `cards/isopod-room-card.js:1343` (the box shows `d.every[k]` as stored).

## Cases by class, with file and line

**Competing inputs**
- **New:** Edit Entry's Category against its What (2; `isopod-room-card.js:239`).
- **Clean:**
  - Trip edges against Maintenance Days (`out/r9L-trip-maint.txt`).
  - A trip's last day against the day back (section 5).
  - An open-ended trip, with no end date: not away anywhere (`awayNow` null).
  - The Available List boxes (D9 matrix).
  - Arrived and DOA pre-fills (R8 repros).

**Two readers for one value**
- **New:**
  - Dates in `oldDate` shapes: Edit Entry against `careIso` (4; `shared.js:1663` / `isopodlogic.js:47`).
  - The Category spelling: the script against the card and `lineIssues` (3; `isopodlogic.js:381, :400`).
  - Quarantine since (5).
  - The Line spelling on the Available List (6; `isosell.js:176`).
  - Buyer Book against Money (7).
  - The Edit Bin box against the row (9).
- **Clean:**
  - Every R8 reader re-run.
  - Old-shape sitter trips ("12/22/2026", "Dec 22, 2026") now read the same by the sheet, `awayNow`, the tile, the popup and
    Today; "Dec 99, 2026" is no trip anywhere (`out/r9L-sitter-old.txt`).

**Saves that change what wasn't touched**
- **New:**
  - A note-only Edit Entry on a history line drops qty, price and what (1; `isopod-room-card.js:222-226`).
  - It also rewrites the line's date text for `oldDate` shapes (4).
- **Clean:**
  - A no-change Edit Entry on every history line and every odd date ("No Changes").
  - Note-only saves on "Dec 99", "13/45/2026", "Feb 30", "12/19/2026" and "Dec 19" keep the stored date
    (`out/r9L-entry-dates.txt`).
  - Every R6, R7 and R8 no-change and Notes-only case (`out/r6L-nochange.txt`, `r7L-nochange.txt`, `r8L-nochange.txt`,
    `r6L-dash-nochange.txt`, `d9L-dash-old.txt`).

**Junk that gets through**
- **New:**
  - `isopod_log` Category and pair (3).
  - Unnamed `oldDate` shapes (4).
- **Clean:**
  - The D9 field matrix, the same as R8.
  - `isopod_log`'s 200-character caps.
  - Restore names every impossible date, the free-name rename and the history lines.
  - `isopod_add`'s 80-character name.
  - Money → Rename runs the line check.

## Notes for the main session (not findings)
- **Live HA YAML:** findings 3 and 20 need the YAML `script.isopod_log` changed too (Code HA session).
- **Log CSV:** a sale stored "Dec 99" exports with an empty date column, while its line says "Dec 22". That is R8's undated
  rule, so I didn't rank it.
- **Memory:** nothing new worth saving.
- **Clean-up:** the e743c5c worktree used for the comparison was removed at the end.

Release blockers: none

Closed-test ready (Leaflitter): yes with caveats.
- No blocker, and nothing the app's own forms write loses data or mixes lines in a count.
- Findings 1–3 only hit lines from Home Assistant (older script or chat), but finding 2 also works on a purchase made in
  the app. Worth fixing before a build that HA users get.
- Not checked: real screens (no Chromium), the live HA scripts, and real store upgrades.

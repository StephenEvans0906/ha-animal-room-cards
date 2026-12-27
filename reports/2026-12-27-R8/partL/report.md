Report for R8 part L
Commit tested: e743c5c

Part L covers Leaflitter (`apps/isopod`) and the Isopod Grove card on the dashboard (`cards/isopod-room-card.js`), with the
JS copies of `script.isopod_log` / `script.isopod_add` (`IsopodLogic.isoLog`, `IsoScripts.isopodAdd`) and Restore From A
Backup. It has three parts:
1. Every R7 part L repro re-run on e743c5c, plus R7 findings 1, 3 and 31 for Leaflitter.
2. The Due First rows' colors, size and weight, worked out from the CSS cascade.
3. A new hunt for the four classes.

**How it ran**
- jsdom on a clean detached checkout of e743c5c (`/root/w/r8wL`). Nothing in it was changed.
  - The app ran through `test/iso-boot.js` (clock Thu Dec 24 2026, 10:00).
  - The dashboard ran on test1201's mount, the card on Home Assistant's lists.
- The R7 repros were copied into `repro/`. The only edit is `lib.js`'s default `REPO`. Run any of them with
  `REPO=<checkout> node repro/<file>.js`, or all with `REPO=<checkout> sh repro/run-all.sh`. Set `SKIP_FIELDS=1` to skip
  `d9L-fields.js`, which takes about 13 minutes.
- New repros: `r8L-cascade.js` (with `cascade-lib.js`), `r8L-contrast.js`, `r8L-hunt.js` and `r8L-nochange.js`. Their output
  is in `out/`.
- **Baseline:** these tests all pass on e743c5c (`out/baseline-tests.txt`):
  - test3370–3374 (the R7 Leaflitter fixes);
  - 3233 and 3340–3343 (Due First);
  - 3310–3318, 1201 and 3230–3232.

**What I couldn't run**
- Playwright and Chromium aren't installed. Nothing was rendered: no layout, no real colors or pixels, no PNG export, no
  real date-input sanitizing.
- **Colors and size.** jsdom's getComputedStyle doesn't apply specificity correctly, and a shadow root's `<style>` has no
  sheet. So `repro/cascade-lib.js` works out the cascade itself:
  - It parses every `<style>` in the card's shadow root and in the page with `rrweb-cssom`.
  - Matching: `element.matches`, plus `:host` / `:host(x)`.
  - It weighs specificity (`:host` counted as a pseudo-class; `:not` / `:is` take their strongest argument, `:where`
    counts 0), `!important`, source order and inline style.
  - It handles width media queries: 390 px for the phone, 1024 px for the dashboard.
  - It follows `inherit` up through the host, resolves `var()` with fallbacks, and reads the `font` shorthand for size and
    weight.
  - It is a cascade estimate, not a renderer.
  - **Check on the old build:** run on 9839512, it gives R7 finding 1 back: every due line grey `#b3ab94`, 14.88 px, weight
    400 / 600 (`out/r8L-cascade-9839512.txt`).
  - To re-run that check: `git -C <checkout> worktree add --detach <dir> 9839512`, link `node_modules` into `<dir>`, then
    `REPO=<dir> OUTF=r8L-cascade-9839512.txt node repro/r8L-cascade.js`.
- **The live Home Assistant YAML scripts** aren't in the repo. Only their JS copies were run.
- **The R7 `confirm/css` scripts.** I re-ran `cascade.js` (`out/confirm-css-cascade.txt`), but it uses jsdom's computed
  style, which this report doesn't rely on. `spec.js` only shows jsdom's specificity bug.
  `confirm/r6-nochange.js` is Corkbark's (part C).

**Owner's rules**
- **Nothing mixed two lines or species on any path.**
  - D9's 33 dressed-up names were refused again on every path: Purchase, `isopod_log` `what`, Split → New Bin, Edit Bin
    (`out/d9L-lines.txt` and `out/d9L-junkbin.txt`, the same as R7).
  - `isopod_log` now reads "bought" / "Bought " as Bought, so the Purchase rule runs on it. "Orange Dairy Cow" into Dairy
    Cow is refused ("Orange Dairy Cow isn't Dairy Cow's species, morph or line…"), and so is "Cubaris"
    (`out/r7L-event-case.txt`, `out/r7L-voice.txt`).
  - "split in", "Split In " and " Split" with no pair are refused too.
- **Restore** keeps a file's Bought "Orange Dairy Cow" / "Cubaris" lines and a cross-line Split In in Dairy Cow, but it
  names them: "2 Purchases Put Another Species Or Line Into A Colony: Check Those Colonies" and "1 Split Moved Animals
  Between Two Different Species Or Lines". No count changes (`out/r8L-hunt.txt` section 6).
  - These are the file's own history, so this is clean.
- **Maintenance Days:** a 10-day job running every 7 days wasn't reported, per the owner's decision.

## R7 part L findings, re-run on e743c5c

The numbers are R7 part L's own (the main R7 report's numbers in brackets). "Changed on purpose" was checked against
AGENTS.md lines 94–107 (rule 10) and 331 (Leaflitter R7).

| R7 finding | Now | Evidence |
|---|---|---|
| 1 BROKEN: Due First big line never shows its urgency color [R7 1] | **Fixed** | The cascade gives plain `#e9e2cf` (ink), amber `#e2a45c` and red `#d9825b` at 1.1em (16.37 px), weight 700, on the app and the dashboard (part 2 below) |
| 2 BROKEN: nothing to count from gives three answers [R7 9] | **Fixed** | "No Added" and "No Added Old Text": the tile says "🍤 Protein Due · 🦴 Calcium Due", the popup "Due Today" (amber) and Today lists Misting, Protein and Calcium today. With Maintenance Days on, the same (`out/r7L-duefirst.txt`) |
| 3 BROKEN: an open order in older date text can never be marked Arrived [R7 8] | **Fixed** | "Dec 20", "2026/12/20" and "December 20" → "📦 Arrived: 11 Dairy Cow · Count Now 51". The On Order row shows "Dec 20". "14 adults" pre-fills 14 and saves (`out/r7L-nochange.txt` section 2) |
| 4 BROKEN: Restore stores what the forms refuse [R7 14] | **Fixed** for every value R7 listed | Details in the note below. Values R7 didn't list still get through (new finding 2) |
| 5 BROKEN: `isopod_log` saves "sold", "Sold " and the like, which do nothing [R7 15] | **Fixed** | "sold" → stored "Sold", count 40 → 35, Money In $10. "protein" moves the Protein date. "Teleported" → "Teleported Isn't An Event The Log Takes…" (`out/r7L-event-case.txt`, `out/r7L-voice.txt`) |
| 6 BROKEN: a Treatment's course note vanishes for older date shapes [R7 16] | **Fixed** | "12/20/2026", "Dec 20", "2026/12/20" and "December 20, 2026" all show "🧪 mites: Day 5 Of 14" (`out/r7L-readers.txt`) |
| 7 CONFUSING: on a trip the popup says "Overdue" [R7 3] | **Fixed for what's due now** | It now reads "✈️ With The Sitter", plain (`out/r7L-trip.txt`). A job falling due later in the trip still reads "Due In 3d" in amber (new finding 3) |
| 8 BROKEN: `isopod_add` takes a 3,000-character name [R7 17] | **Fixed** | "A Species Name Can Be At Most 80 Characters" (`out/r7L-voice.txt`) |
| 9a POLISH: moved-date wording [R7 31] | **Fixed** | "Due In 4d (Maintenance Day)", "Due Today (Maintenance Day)" (`out/r8L-cascade.txt`) |
| 9b POLISH: a checked-off colony with no misting date says "✅ Due In 7d" for ever [R7 31] | **Changed on purpose** (AGENTS.md rule 10) | It now reads "✅ Tended · No Misting Date Yet · Every 7 Days" |
| 9c POLISH: "✅ Tended" with no mist schedule, never misted [R7 31] | **Changed on purpose** | With no schedule the row leads with its last date: "Never Logged · No Schedule", or "✅ Misted 4d Ago · No Schedule" |
| 9d POLISH: the small line has no verb [R7 30, 31] | **Fixed** | "Misted 3d Ago · Every 7 Days", "Fed Protein 4d Ago", "Gave Calcium 4d Ago", "Topped Up 4d Ago" |
| 9e POLISH: only the amber line is bold [R7 31] | **Fixed** | `.kv span.duebig` (0,2,1) sets weight 700 and outweighs shared.js `.bad`'s 600 (0,1,0). Every due line is 700 |
| 10 POLISH: Pet Sitter Sheet Save with nothing typed stores the trip dates [R7 32] | **Fixed** | "KEPT … Pet Sitter Sheet Save, nothing typed" (`out/r7L-nochange.txt` section 3) |
| 11 POLISH: Edit Entry's rebuilt line keeps "12/12/2026" [R7 32] | **Fixed** | "✅ Saved: Dec 12 · Zebra · Protein · checked in D9" (`out/d9L-editentry.txt`) |
| 12 POLISH: a new DOA report pre-fills Arrived Dead with the whole sale [R7 32] | **Fixed** | The box starts empty. Save with nothing typed → "⚠️ Type How Many Arrived Dead (0 If None)", nothing written (`out/r6L-nochange.txt` l8, l9) |

**Note on finding 4.** Each value R7 listed now comes out as follows (`out/r7L-restore.txt`):
- "🐛" and "0" → "Colony 🐛" and "Colony 0", named on the sheet.
- The bad DOA parts, the 2099 ship date and the 3,000-character tracking number, and Alive −5 / DOA 999 are dropped. The
  rest of each entry is kept.
- The line with "1e3" is left out and named. Money now shows Spent $10, not $5,000,010.
- The bad countBase values are dropped.
- "Teleported 5" is kept as history. AGENTS.md:331 makes that a deliberate change.

**The R6 and D9 repros.** All of them re-run with the same results as on R7 once ids and timestamps are set aside.
`d9L-fields.txt` (594 lines) is the same line for line. Four outputs differ, and each difference is an R7 fix:
- **`r6L-junk.txt`.** "Junk Dates" is now Due Today for Protein and Calcium. That is finding 2's fix: an unreadable Added
  leaves nothing to count from.
- **`r6L-nochange.txt`.** The DOA boxes start empty (finding 12).
- **`d9L-editentry.txt`.** The rebuilt line now reads the date (finding 11).
- **`d9L-count0.txt` and `d9L-supply.txt`.** Ids and timestamps only.

## Due First rows: colors, size and weight by the CSS cascade

- **Repro:** `repro/r8L-cascade.js` (`out/r8L-cascade.txt`).
- **What it covers:**
  - 10 colony shapes and every row: Misted + Fed, Protein, Calcium, Litter / Substrate.
  - Five settings: the phone with no trip, Maintenance Days on (Monday), on a trip, large text (`bigtext`), and the
    dashboard.
- **The markup:** `<div class="kv"><span>Label</span><span><span class="duebig [bad|neg]">…</span><br><span class="muted
  small">…</span></span></div>` (`cards/isopod-room-card.js:2092`, `dueFirst` at `:138-141`).

**Which rule wins** (`cards/isopod-room-card.js:2285-2287`, then shared.js and the app's own CSS):

| Big line state | Matching color rules (specificity, order) | Winner | Computed |
|---|---|---|---|
| Plain: "Due In 4d"+, "✈️ With The Sitter", "✅ Tended", a no-schedule "Misted 4d Ago" / "Never Logged" | `.kv span:first-child` (0,2,1), line 2285; `.kv span.duebig { color: inherit }` (0,2,1), line 2287, later | `.kv span.duebig`. It is equal in specificity and comes later. `inherit` takes the color from the value span. The value span has no color rule of its own (it is not a first child), so the color comes from `.modal { color: var(--w-ink) }` | `#e9e2cf` (ink): not the grey label color |
| Amber: "Due Today", "Due In 1d"–"Due In 3d" (`DUE_SOON = 3`, `:134`) | Those two, plus `.kv span.duebig.bad` (0,3,1); `.bad` (0,1,0), `:2320`; shared.js `.bad` (0,1,0), `:2081` | `.kv span.duebig.bad` | `#e2a45c` |
| Red: "Overdue Nd" | Those two, plus `.kv span.duebig.neg` (0,3,1); `.neg` (0,1,0), `:2322`; shared.js `.neg` (0,1,0), `:2110` | `.kv span.duebig.neg` | `#d9825b` |

**Size and weight**
- **Big line.** `.kv span.duebig { font-size: 1.1em; font-weight: 700 }` wins over shared.js `.bad`'s `font-weight: 600`.
  - The row is `.kv` `font-size: .93em` (shared.js:2047) of the body's 16 px, which is 14.88 px.
  - So the big line is **16.37 px, weight 700** in every state, on the phone, with bigtext and on the dashboard.
  - No `:host(.bigtext)` rule touches `.kv`.
- **The rest of the row:**

  | Part | Size | Weight | Color |
  |---|---|---|---|
  | Label | 14.88 px | — | `#b3ab94` |
  | Small line under the big line (`.muted` / `.small` .8em) | 11.90 px | 400 | `#b3ab94` |

- **The app's own CSS:** none of its rules sets a color or size on these spans. The only `.kv` rules are borders, flex and
  min-heights: `isolayout.js:138, :153` and `isopod-room-card.js:2307, :2362-2374`.

**Contrast** (`repro/r8L-contrast.js`, WCAG on the popup gradients' lightest and darkest stops):

| Line | Contrast |
|---|---|
| Plain | 10.4–15.0:1 |
| Amber | 6.2–9.0:1 |
| Red | 4.7–6.8:1 |
| Small line | 5.9–8.5:1 |

- Every line passes 4.5:1.
- Amber against red is CIEDE2000 14.4, which is clearly different. Under simulated deuteranopia it drops to 7.1.
- The words differ ("Overdue" / "Due"), so color isn't the only signal. Not a finding.

**Spec result: holds in every state.** Red when overdue, amber at 0–3 days, plain ink otherwise. "✈️ With The Sitter" and
the no-schedule rows are plain. One gap remains: rows falling due later in a trip (new finding 3).

## Release blockers

None.
- No two lines or species were mixed anywhere.
- Every R7 part L finding is fixed or changed on purpose.
- The new findings are BROKEN / CONFUSING / POLISH, and none loses data the person typed.

## New findings, worst first

### 1. BROKEN: a stored date with an impossible day shows "Due In NaNd", and the misting schedule disappears (app and dashboard)
- **Repro:** `repro/r8L-hunt.js` section 4 (`out/r8L-hunt.txt`).
- **Steps:** a colony whose `last_care` is "Dec 99" (any day over 31, such as "Dec 32"). Older data, the Home Assistant
  chat and Restore all keep such a value (see finding 2). Open the colony.
- **Expected:** the value is read as no date (Never Logged / due today), or refused when it is saved.
- **Actual:**
  - The popup reads "✅ Due In NaNd · Never Logged · Every 7 Days".
  - The tile says "🌿 Tended".
  - Today lists no Misting on any day.
  - Edit Bin and Edit Entry no-change saves are clean (`out/r8L-nochange.txt`).
- **Other shapes:**
  - "Feb 30" and "Jun 31" are read as Mar 2 and Jul 1: "Fed Protein 297d Ago", "Gave Calcium 176d Ago".
  - "Dec 0" shows "—".
- **Where:**
  - `app/www/isopodlogic.js:52-57` (`careIso`'s month-name branch): it builds `2025-12-99` with no `realDate` check.
    Line 49 returns any `dddd-dd-dd`, for example "2026-02-30", unchecked.
  - `cards/isopod-room-card.js:113` and `:121-122` (`dueOf`): `addDays` / `daysBetween` on that string give NaN.
  - `cards/isopod-room-card.js:123` (`dueWord`).

### 2. BROKEN: Restore still keeps dates no reader takes, and Money puts those sales in no month or in the wrong year
- **Repro:** `repro/r8L-hunt.js` section 4.
- **Steps:** More → Restore From A Backup with a file holding these values, then Replace Everything:
  - a colony with `last_care` "Dec 99", `protein` "Feb 30", `calcium` "Jun 31" and `mancae` "Dec 0";
  - Sold lines dated "13/45/2026" ($50) and "Dec 99" ($70);
  - a Bought dated "Feb 30" ($9).
- **Actual:**
  - The sheet says nothing ("warn []"). Every value is stored as written.
  - **Money:**
    - The "13/45/2026" sale (its line says "Dec 21") is in no month or year: This Month In is $5, not $55.
    - The "Dec 99" sale (its line says "Dec 22") is read as `2025-12-99` and counted in December 2025.
    - The "Feb 30" purchase shows as "Mar 2".
    - Both sales are listed undated under Latest ("Dairy Cow +$70", "Dairy Cow +$50").
  - **Log tab:** "13/45" and "Dec 99" aren't shown.
  - **The colony:** finding 1.
- **Expected:** `restoreJunk` names these and leaves them out, as it already does for "2026-02-30" and "2026-13-45".
- **Where:**
  - `app/www/isopodlogic.js:441` (`dateBad`): it checks only `dddd-d-d` shapes for impossible dates, and `careIso`
    passes the rest.
  - `cards/isopod-room-card.js:1050-1053` (`_parseLog`): `careIso(j.date) || ""`, then the raw `j.date`.

### 3. CONFUSING: on a trip, a job due later in the trip reads "Due In 3d" in amber, while the tile says With The Sitter and Today moves it to after the trip (app)
- **Repro:** `repro/r8L-hunt.js` section 1; `out/r8L-cascade.txt` ("phone, on a trip", colony "Soon 3d").
- **Steps:**
  1. Set Away Dates Dec 22–30 (today is Thu Dec 24).
  2. A colony was last misted Dec 20, so misting is due Dec 27, during the trip.
  3. Open it.
- **Actual:**

  | Reader | Says |
  |---|---|
  | Tile | "✈️ With The Sitter" |
  | Today | "Nothing shows as late while you're away… Care due on these days shows on Wed, Dec 30." |
  | Pet Sitter Sheet | Next Dec 27 |
  | Popup | "✅ Due In 3d" (Misted + Fed), "Due In 3d" (Protein) and "Due In 2d" (Calcium), all amber |
  | `dueSchedule` (the card's own plan) | Dec 26 and 27 |

  Only rows already due (`late >= 0`) say "✈️ With The Sitter".
- **Expected:** the popup agrees with the tile and Today for every job that falls in the trip, as AGENTS.md rule 10 says
  ("On a Pet Sitter trip a due row says 'With The Sitter' (not colored), as the tile and Today do").
- **Where:**
  - `cards/isopod-room-card.js:139`: `away && x.late >= 0`.
  - `:2081`: `withSitter` takes no trip end date.
  - `apps/isopod/src/isoroom.js:179`: the Today away card.

### 4. CONFUSING: Restore puts old lower-case lines right, so they now count in Money, but the colony's count stays as it was until a later recount moves it
- **Repro:** `repro/r8L-hunt.js` section 2.
- **Steps:**
  1. A backup holds Dairy Cow (count 40) and the lines an older `script.isopod_log` saved: "sold 5 · $10", "bought 10 ·
     $30 · Orange Dairy Cow" and "loss 3". The live YAML may still write these until the R7 HA prompt is applied.
  2. On the phone the backup came from, those lines move nothing: Money is empty and the count is 40.
  3. Restore it.
- **Actual:**
  - The events become "Sold", "Bought" and "Loss". The sheet names only the purchase's line.
  - **Money** changes: In $10, Spent $30.
  - **The count** stays 40, and the popup says 40, while the log now holds a Sold 5 and a Loss 3.
  - **A later recount:** the next backdated Count Update (40 on Dec 19) recounts on top and the count becomes 32.
  - **The history line** still reads "Dec 22 · loss 3".
- **Expected:** one answer. Either the count follows the corrected lines when they are put right (32, named on the
  sheet: "2 Entries Now Count: Sold 5, Loss 3"), or the lines stay history that moves nothing.
  - AGENTS.md:331 makes the event fix deliberate. Its effect on Money and on a later count isn't named anywhere.
- **Where:**
  - `app/www/isopodlogic.js:481` and `:516` (`restoreJunk` / `restoreFix`: `fix: true`).
  - `apps/isopod/src/isoapp.js:270`: "an event in another case… nothing to name".

### 5. BROKEN: Restore refuses a whole backup when its own rename collides ("🐛" → "Colony 🐛" next to a real "Colony 🐛")
- **Repro:** `repro/r8L-hunt.js` section 3.
- **Steps:** a backup with colonies "🐛" and "Colony 🐛" (or "0" and "Colony 0"). Split → New Bin took no-letter names
  before R6. Restore it.
- **Actual:** "This backup has two colonies named Colony 🐛, so their logs can't be told apart. Nothing was changed." The
  whole backup can't be restored.
  - Without the colliding colony the rename works: "Colony 🐛", its log with it.
- **Expected:** the renamed colony takes a free name ("Colony 🐛 2") and the file restores.
- **Where:**
  - `apps/isopod/src/isoapp.js:286`: `Colony ${was.trim()}`, with no check for a name already taken.
  - `apps/isopod/src/isoapp.js:306`: the duplicate check, which then refuses everything.

### 6. BROKEN (low): the `isopod_log` copy still takes What, Buyer, Seller and Platform of any length
- **Repro:** `repro/r8L-hunt.js` section 7; `out/r7L-voice.txt` ("Sold buyer 5000 chars", "Protein what 5000 chars").
- **Actual:** a 300- or 5,000-character `buyer`, `platform`, `seller` or `what` is stored as sent ("ok").
- **The other paths:**
  - The forms cap What and Buyer at 200 (`cards/shared.js:1374`, `:1500`, `:1508`).
  - `isopodAdd` now caps the name at 80.
- **Where:** `app/www/isopodlogic.js:326` (`tr`, no length), stored at `:380-381`. The live YAML `script.isopod_log`
  needs the same cap.

### 7. POLISH: schedule text no box takes is read without the 3,650-day cap the others use
- **Repro:** `repro/r8L-hunt.js` section 8.
- **Steps:** a colony whose `every.mist` is text the Edit Bin box doesn't take. The HA chat or hand edits write these.
- **Actual:**

  | Stored `every.mist` | Read as | Popup |
  |---|---|---|
  | "100000 days" | 100000 | "✅ Due In 99996d · … · Every 100000 Days" |
  | "999 months" | 29970 | "Every 29970 Days" |
  | "0.4" | 0 | No Schedule (the colony silently has no misting schedule) |
  | "2.5" | 3 | "Every 3 Days" |
  | "1.5 weeks" | 11 | "Every 11 Days" |

  Each box keeps the text, and no-change saves are clean (`out/r8L-nochange.txt`).
- **The other readers:**
  - Edit Bin takes whole 0–3,650 (`cards/shared.js:107`).
  - Restore drops anything over 3,650 (`app/www/isopodlogic.js:449`).
  - Corkbark treats over 3,650 as no schedule (AGENTS.md:314).
- **Where:** `app/www/isopodlogic.js:66-77` (`daysTxt` / `everyOf`: `Math.round`, no cap).

## Cases by class, with file and line

**Competing inputs**
- **New:** none.
- **Clean:**
  - **📦 Arrived Alive pre-fill.** It reads `qtyOf`: "14 adults" → 14, "~40" → 40, "1.5k" → 1500, "10-14" → 12; "lots"
    leaves the box empty. The fixed shapes save (`out/r7L-nochange.txt`).
  - **New DOA report.** It starts empty and refuses an empty save.
  - **Pet Sitter Sheet.** Its own pre-filled dates aren't stored. A restored reversed trip (from Dec 30 to Dec 1) is kept
    as stored but isn't away (`awayNow` null), and the sheet shows its own dates (`out/r8L-hunt.txt` section 5).

**Two readers for one value**
- **New:**
  - A trip against the popup (3; `isopod-room-card.js:139`).
  - An impossible date: the line's summary, Money, the popup and Today disagree (1, 2; `isopodlogic.js:49-57`,
    `isopod-room-card.js:113, :1050`).
  - A restored count against its corrected log (4; `isopodlogic.js:481`).
  - The schedule cap (7; `isopodlogic.js:66-77`).
- **Clean:**
  - Every R7 reader: tile, popup, Today, sitter, Monday reset, Money, the On Order row, Arrived's earliest date, the
    Treatment course and the rebuilt line (`out/r6L-readers*.txt`, `out/r7L-readers.txt`).
  - The Due First rows agree with the tile and Today for every dated shape off a trip, and with Maintenance Days on.

**Saves that change what wasn't touched**
- **New:** none.
- **Clean:**
  - **Edit Entry with nothing changed**, all "No Changes": events no form offers ("Misted", "Fed", "Teleported"),
    lower-case "sold", dates "13/45/2026", "Dec 99" and "Feb 30", qty "1.5k", an arrived order, a 300-character note.
  - **Edit Bin with nothing changed**, "No Changes" on all five shapes: "Colony 🐛", `every` "2.5" / "0.4" / "100000 days"
    / "1.5 weeks", impossible care dates, and a text countBase.
  - **Edit Bin with only Notes changed:** only `notes`, `updated` and `v` are written (`out/r8L-nochange.txt`).
  - Every R6 and R7 no-change case (`out/r6L-nochange.txt`, `out/r7L-nochange.txt`, `out/r6L-dash-nochange.txt`,
    `out/d9L-dash-old.txt`).

**Junk that gets through**
- **New:**
  - Restore dates (2; `isopodlogic.js:441`).
  - The NaN reader (1).
  - `isoLog` text lengths (6; `isopodlogic.js:326`).
  - The schedule cap (7).
- **Clean:**
  - Every box in the D9 field matrix: `out/d9L-fields.txt`, the same as R7.
  - `isoLog` refuses unknown events, exponent / hex / Infinity numbers, a date past today and "Dec 99".
  - `isopodAdd` caps names at 80.
  - Restore leaves out or names every value R7 listed.
  - Restore leaves a supply with a negative On Hand out whole, and names it ("Moss: On Hand -5 bags, Low At -1"). That is
    by design (`isoapp.js:258-259`).
  - A restored log line for a colony not in the file ("Ghost") is kept as history and moves nothing.

## Notes for the main session (not findings)
- **The live HA scripts.** Finding 6 needs the matching cap in the YAML `script.isopod_log` through the Code HA session.
  Finding 4 matters most while the live script still writes lower-case events.
- **Leftover R7 restore cases still kept:**
  - a bin note of 200,000 characters;
  - a log Note of 100,000 characters;
  - supply On Hand "999999999 bags" and Low At "1e9" / "0x10" (the card reads On Hand as 999,999,999);
  - a reversed sitter trip.

  None of these shows NaN or changes a count. I didn't rank them as findings.
- **Memory.** No new item worth saving.

Release blockers: none

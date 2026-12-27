Report for R7 part L
Commit tested: 9839512

Part L covers Leaflitter (`apps/isopod`) and the Isopod Grove card on the dashboard (`cards/isopod-room-card.js`). That
includes the JS copies of `script.isopod_log` / `script.isopod_add` (`IsopodLogic.isoLog`, `IsoScripts.isopodAdd`) and
Restore From A Backup. It has three parts:

1. Every R6 part L repro, re-run on 9839512, with a table of what happened to each finding.
2. A new hunt for the four classes.
3. A check of the new Due First rows.

**How it ran**
- Everything ran in jsdom on a detached checkout of 9839512 (`/root/w/r7wL`).
  - The app ran through `test/iso-boot.js`, with its clock set to Thu Dec 24 2026, 10:00.
  - The dashboard ran on test1201's mount: the card on Home Assistant's lists, run by the scripts' JS copies.
- The R6 repros were copied into `repro/` and run as they were. The only edit is the default `REPO` in `lib.js`. They
  run as `REPO=<checkout> node repro/<file>.js`.
- New repros, with their output in `out/`:
  - `r7L-duefirst.js`
  - `r7L-nochange.js`
  - `r7L-restore.js`
  - `r7L-voice.js`
  - `r7L-event-case.js`
  - `r7L-readers.js`
  - `r7L-trip.js`
- **Baseline.** The Leaflitter and Due First tests all pass on 9839512: test3233, 3310–3318, 1201 and 3230–3232
  (`out/baseline-tests.txt`).
- `d9L-fields.js` needs about 13 minutes on the shared machine. Under a 10-minute limit it timed out, so it was run again
  alone and finished (`out/d9L-fields.txt`).

**What I couldn't run**
- Playwright and Chromium aren't installed, so there was no real WebView. Layout and the PNG export weren't checked.
- **Colour.** jsdom works out no CSS for a shadow root: the card's `<style>` there has no `sheet`. So `r7L-duefirst.js`
  parses the card's own style text with `rrweb-cssom` (already in node_modules). It then picks the winning `color` rule
  for each due line by selector specificity, `!important` and source order, using `element.matches`.
  - This is an estimate of the cascade, not a rendering.
  - It leaves out media queries for min-width, hover and print.
- **The live HA YAML scripts** aren't in the repo. Only their JS copies were run.

**Owner's rules**
- **Nothing mixed two lines or species.**
  - D9's 33 dressed-up names were re-run ("Orange Dairy Cow", "Cubaris", "ZEBRA", a Cyrillic "Dаiry Cow", zero-width
    spaces and the rest). They went through Purchase, the voice script's `what`, Split → New Bin and Edit Bin → Line /
    Generation, and were all refused (`out/d9L-lines.txt`, `out/d9L-junkbin.txt`).
  - `isopod_log` Bought with `what` "Orange Dairy Cow" or "Cubaris" into Dairy Cow is refused (`out/r7L-voice.txt`).
  - Events in another case or with outer spaces ("bought", "Bought ", "split in", "Split In ") get past the script's line
    checks, but they move nothing: no count changes (finding 5). Edit Entry refuses to turn them into a real Bought or
    Split In (`cards/isopod-room-card.js:212-219`).
  - So no route found mixes lines.
- **Maintenance Days:** a 10-day job running every 7 days wasn't reported, per the owner's decision.

## R6 part L findings, re-run on 9839512

R6 numbers are part L's own. "Fixed" means the R6 repro now shows the expected result. Nothing was changed on purpose
away from a fix: AGENTS.md's new R6 entries (lines 306-310) describe each of these fixes.

| R6 finding | Now | Evidence |
|---|---|---|
| 1 DATA: Edit Bin no-change save deletes care targets when Moisture isn't one of three | **Fixed** | "Tgt Text" and "Moist Caps" → "No Changes", nothing written. `isopod_add` with "Humid"/"70-80" now stores `{"moist":"humid","t":[70,80]}`, and a no-change Edit Bin keeps it (`out/r6L-nochange.txt` 1-18, `out/r6L-junk.txt` section 2) |
| 2 DATA: Available List Copy writes into untyped colonies and overwrites another bin's price | **Fixed** | Nothing typed → "✅ Copied … (2 Lines)" with no "Prices Kept". Every bin's `sell` is the same before and after; Zebra #2 keeps $30 (`out/r6L-junk.txt` 4a). A typed field keeps only that field on its own line (`out/d9L-more.txt` 176-212) |
| 3 DATA: DOA Change / Change Shipping rewrite the stored dates | **Fixed** | Sale l3 DOA and shipping, l8 "Dec 16" shipping and l9 "Heat"/"1Z 999 AA1" → "No Changes". The two WROTE lines are first DOA reports on sales that had none: a real save (see finding 12) |
| 4 BROKEN: Edit Supply no-change save always writes | **Fixed** | App: "leaf litter", "Leaf Mix" and "Cuttlebone" ("Baked", " top shelf ") → "No Changes". Dashboard: both → "No Changes" (`out/r6L-dash-nochange.txt`) |
| 5 BROKEN: Edit Bin no-change save renames and logs | **Fixed** | "dairy cow", "Rubber  Ducky", " 40 ", outer-space notes and a 230-character name → "No Changes", on the app and the dashboard |
| 6 BROKEN: Restore stores what every form refuses | **Fixed for the fields R6 listed** | The R6 junk file is restored with the bad values left out and named: "10 Records Had Values No Form Takes", "5 damaged records left out" (`out/r6L-junk.txt` 1). Fields `restoreJunk` doesn't look at still get through (finding 4) |
| 7 BROKEN: `isopod_add` takes any `tgt` / `guide` | **Fixed** | `[150,200]`, `["abc",80]` → "Temperatures Must Be Whole °F From 40 To 100, Low Then High"; a guide that doesn't exist → "Guide Isn't One Of The Guide's Species" |
| 8 BROKEN: Photo Timeline puts a yearless Added in 2001 | **Fixed** | "Dec 7" → 2026-12-07, and the same for "December 15" and "12/01/2026" (`out/r6L-readers.txt`) |
| 9 BROKEN: Pet Sitter Sheet and card disagree on protein due | **Fixed** | US, yearless and ISO Added all give the sitter next 2026-12-15 (9 days late) or 2026-12-21, as the card does. "21 days" gives Dec 31 on both (`out/r6L-readers2.txt`) |
| 10 BROKEN: Monday reset doesn't read US / slash / yearless Added | **Fixed** | 4 of 4 unchecked (`out/r6L-readers2.txt`) |
| 11 BROKEN: temperature target, four readers | **Fixed** | The room check, popup, Edit Bin and sitter agree on every row (`out/r6L-junk.txt` 3) |
| 12 CONFUSING: quarantine since "Dec 20", two readers | **Fixed** | Tile, popup, Edit Bin tick, sitter and Available List all read "in quarantine" ("24 Days Left", "Day 5 Of 28") (`out/r6L-misc.txt`) |
| 13 BROKEN: Available List posts a Ready the bins can't fill | **Fixed** | Ready 500 → "⚠️ Dairy Cow: Ready Can Be At Most 8, What The Bins Can Spare At 10 Ct (Each Keeps 20)" |
| 14 CONFUSING: Edit Entry refuses "Pick A Date" on old dates; trims notes | **Fixed** | "2026-12-7" shows 2026-12-07 and "12/12/2026" shows 2026-12-12, both "No Changes". The note "  half a pinch  " is kept (`out/r6L-nochange.txt` 23-25, `out/d9L-editentry.txt`). The rebuilt line still prints the raw date (finding 11) |
| 15 CONFUSING: Cull price total or each; $0 is a trade | **Fixed** | Cull price 0 → "✅ Sold 10 Zebra · $0 (Free)", Sold with price 0 (`out/d9L-more.txt` 78) |
| 16 POLISH: Quarantine Days with the box unticked is ignored | **Fixed** | "⚠️ Tick In Quarantine To Use Quarantine Days" (`out/r6L-misc.txt`) |
| 17 POLISH: rebuilt line says "$1250.5" | **Fixed** | "$1,250.50" (`out/r6L-recheck.txt` b, `out/d9L-editentry.txt`) |
| 18 POLISH: $0 Sold line has no "$0" | **Fixed** | "Sold 10 · $0 · 10ct Starter" (`out/d9L-more.txt` 57) |
| 19 POLISH: "Now 1 bags" | **Fixed** | "Now 1 bag" (`out/d9L-supply.txt`, `out/r6L-recheck.txt` c) |
| 20 POLISH: Starter Size refusals worded two ways | **Fixed** | Both say "Starter Size Must Be 1 To 100,000" |
| 21 POLISH: `isopod_log` takes How Many 0 on Sold / Loss | **Fixed** | "How Many Must Be At Least 1" (`out/d9L-voice.txt` 20, 62) |
| 22 POLISH: Split → New Bin takes "🐛", "½", "0" | **Fixed** | "⚠️ A Bin Name Needs A Letter, Like Dairy Cow B". Add Species and Edit Bin rename now refuse the same names (`out/d9L-junkbin.txt`, `out/d9L-fields.txt` 3-11, 47-55, 267-275). Restore still lets them in (finding 4) |
| 23 POLISH: popup Added prints stored text | **Fixed** | "Added Dec 7" for "Dec 24, 2026"-style and ISO Added (`out/r6L-recheck.txt` a, `out/d9L-old.txt` 28-29) |

The D9 repros re-run with R6 (`d9L-*.js`) show no regressions.

The output differs from R6's in three places, and none of them is a regression:
- **`d9L-dash-old.txt`.** "Dates US" and "Dates Slash" now say Needs Tending. That dashboard mount uses the machine's
  real clock (Dec 27): last misted Dec 20 + 7 days = due today.
- **`d9L-sitter.txt`.** Its age regex now catches the Due First small line ("Every 7 Days").
- **`d9L-old.txt`.** The app's own backup round trip now drops `quarantine: true` and `kind: "Springtails"` (restoreFix).
  Neither value is read anywhere: the card reads only `kind === "springtail"`, and `quarantine: true` shows nothing, as
  R6 noted. So nothing on screen changes.

## Due First rows (spec check)

These are the colony popup's Status rows, on the phone app and on the dashboard: Misted + Fed, Protein, Calcium and
Litter / Substrate (`cards/isopod-room-card.js:2065-2066`, `dueFirst` at `:128-130`). Repro: `repro/r7L-duefirst.js`,
output `out/r7L-duefirst.txt`. It ran 12 colony shapes in four settings:
- Maintenance Days off;
- Maintenance Days on;
- a trip under way;
- the dashboard.

| Spec point | Result |
|---|---|
| **Big line text** is the due status | Holds: "Due In 11d", "Due In 1d", "Due Today", "Overdue 7d"; a checked-off colony leads with "✅ Due In 3d". A date moved onto a Maintenance Day reads "Due Mon (Maintenance Day)" or "Due Jan 18, 2027 (Maintenance Day)" (POLISH 9a) |
| **Urgency class** | The classes are right: plain more than 3 days out, `bad` (amber) at 0-3 days, `neg` (red) when overdue |
| **Urgency colour** | **Not shown.** The colour the line actually gets is the muted label grey on every row, on the app and the dashboard (finding 1) |
| **Small line**: last done and the schedule | "Last Dec 20 · Every 7 Days", "Never Logged · Every 14 Days", "Every 1 Day" singular. It gives a date, not "Nd Ago", and no verb, unlike the other apps (POLISH 9d) |
| **Two actions name the one that's due** | **Doesn't apply to Leaflitter.** It has one care event, "Misted & Fed", that does both (`apps/isopod/src/isositter.js:4`, `app/www/isopodlogic.js:106`). Protein and Calcium are their own rows with their own schedules |
| **No schedule** still leads with the last date | Holds: "✅ Dec 20", "Dec 15", "—". With no mist schedule and no misting ever logged, it reads "✅ Tended" (POLISH 9c) |
| **Agrees with the tile, Today and the Pet Sitter Sheet** | Agrees for every dated shape. Two exceptions: a colony with nothing to count from (finding 2), and a trip under way (finding 7) |

## Release blockers

None.
- No two lines or species were mixed anywhere.
- No R6 finding is still broken.
- The worst new findings are BROKEN, and none loses data:
  - the Due First colour (1);
  - a due status with three answers (2);
  - older open orders that can't be marked arrived (3);
  - restore and script junk (4, 5).

## New findings, worst first

### 1. BROKEN: the Due First big line never shows its urgency colour (app and dashboard)
- **Repro:** `repro/r7L-duefirst.js` (`out/r7L-duefirst.txt`).
- **Steps:** open any colony with a schedule, for example one last misted 14 days ago, then look at the Misted + Fed row.
- **Expected:** "Overdue 7d" in red (`neg`), "Due Today" or "Due In 1d" in amber (`bad`), and a plain line in normal text,
  as AGENTS.md item 10 says.
- **Actual:**
  - The span gets the right class, for example `<span class="duebig neg">Overdue 7d</span>`.
  - But the colour that wins is `var(--w-soft)`, the muted grey of labels and of the small line under it. It comes from
    `.kv span:first-child`. The due span is the first child of the row's value span, so that rule matches it.
  - `.kv span:first-child` has specificity (0,2,1). `.neg` and `.bad` have (0,1,0). So red, amber and plain all look the
    same, and the big line looks like a muted note.
  - Every one of the 27 due lines in the run is grey.
  - test3233 checks only the class names (`test/test3233.js:143-145`), so it passes.
- **Where:**
  - `cards/isopod-room-card.js:2265`: `.muted, .tsub, .kv span:first-child { color: var(--w-soft); }`.
  - `cards/isopod-room-card.js:2298`: `.bad`.
  - `cards/isopod-room-card.js:2300`: `.neg`.
  - `cards/isopod-room-card.js:130`: `dueFirst`.
- **Note for the other parts:** the same selector is in `cards/animal-room-cards.js:7593` (Siphon) and
  `cards/reptile-room-card.js:1923` (Reptiles card). Their `.duebig` spans sit in the same place, so they are probably hit
  too. Not checked here.

### 2. BROKEN: a colony with nothing to count a schedule from is "Due" on the tile, "Due In 14d" in the popup and on no day of Today (app and dashboard)
- **Repro:** `repro/r7L-duefirst.js`, the colonies "No Added" and "No Added Old Text".
- **Steps:** a colony with no readable Added date and no Protein or Calcium ever logged. This is `{count: 30}` alone, or
  Added "a while ago". Restore produces it too: R6's restoreFix drops an Added that is in the future.
- **Actual:** three readers of one `dueOf` give three answers.

  | Reader | Says | Reads |
  |---|---|---|
  | Tile | "🍤 Protein Due · 🦴 Calcium Due" | `x.due` |
  | Popup | "Due In 14d" and "Due In 30d", plain (amber/red rule says not urgent), "Never Logged · Every 14 Days" | `x.late` = −14 |
  | Today (`dueSchedule`) | Lists it on no day: `next` is always today + 14 | `x.next` |

  With Maintenance Days on, the popup reads "Due Jan 4, 2027 (Maintenance Day)" instead.
- **Expected:** one answer. Either it's due now on all three, or it's due on one real date on all three.
- **Where:**
  - `cards/isopod-room-card.js:117-120`: `from = last || added || today` and `due: !last && !added ? true : late >= 0`.
  - `:1951`: the tile, which uses `x.due`.
  - `:1723-1724`: Today, which uses `x.next`.
  - `:2066`: the popup, which uses `x.late`.

### 3. BROKEN: an open order dated in older text can never be marked 📦 Arrived, and its On Order row loses its date (app and dashboard)
- **Repro:** `repro/r7L-nochange.js` section 2 (`out/r7L-nochange.txt`); `repro/r7L-readers.js`.
- **Steps:**
  1. A colony has an open order (a Bought with `order: "open"`) dated "Dec 20", "December 20" or "2026/12/20". Restore
     keeps such dates as old text that isn't wrong (`restoreJunk`), and older builds and the HA side wrote them.
  2. Open the colony and tap 📦 Arrived. Leave the boxes as drawn (today's date, Arrived Alive = the order) and tap Save.
- **Expected:** the order is marked arrived.
- **Actual:**
  - **"Dec 20"** → "⚠️ That Arrived Date Is Before Dec ".
  - **"December 20"** → "⚠️ That Arrived Date Is Before Dece".
  - **"2026/12/20"** → "⚠️ That Arrived Date Is Before 2026".
  - No arrival date the date box can hold passes, so the order stays open for ever.
  - **"12/20/2026"** passes only by accident of string order. It would also let an arrival dated before the order through.
  - **The On Order row** reads "📦 11 Dairy Cow · $30", with no date, for every non-ISO shape. The log reads all of them as
    Dec 20.
- **Same class:** an order of "14 adults" pre-fills Arrived Alive with "14 adults". Save is refused "⚠️ Arrived Alive Must
  Be A Whole Number", although the row itself reads 14.
- **Where:**
  - `cards/isopod-room-card.js:545`: `min: d.date`, a raw string compared with `<` in `readDate`
    (`cards/shared.js:196-198`).
  - `cards/isopod-room-card.js:530-531`: `daysBetween(d.date, …)` and `prettyIn(d.date)`, raw.
  - `cards/isopod-room-card.js:533`: the box's `value="${d.qty}"`.

### 4. BROKEN: Restore still stores what the forms refuse, in the fields `restoreJunk` doesn't look at
- **Repro:** `repro/r7L-restore.js` (`out/r7L-restore.txt`).
- **Steps:** More → Restore From A Backup with a hand-made file, then Replace Everything.
- **Actual:** "✅ Restored: 9 Colonies, 7 Log Entries". The sheet names one bad value, a count of "999999999 adults". It
  says nothing of the rest, and each value below is stored as written.
  - **Bin names.** Bins named "🐛" and "0". Every form and `isopod_add` refuse these since R6 (`binNameErr`).
  - **Sale refund.** A sale's DOA report with `refund: 5000000` on a $10 sale. Money then shows **Spent $5,000,010** and
    Net −$4,998,981. The DOA form refuses a refund over the sale ("The Refund Can't Be More Than The Sale").
  - **Other DOA values.** `doa.n` 999999 on a sale of 5 (the form says "Only 5 Were In This Sale"). `refund: -50`.
    `doa.date` 2099-01-01.
  - **Shipping.** `ship.date` 2099-05-05, and a 3,000-character tracking number (the form's box is 40).
  - **Arrivals.** A Bought with `alive: -5` and `doa: 999`.
  - **Events.** An event no form offers ("Teleported 5").
  - **Exponent prices.** Price "1e3" becomes **$1,000**. The shared Store's `cleanRecord` reads it with `Number()`, so
    "0x10" would be $16. `restoreJunk` then passes it, and Money In shows +$1,000. Every Leaflitter box and `isoLog`
    refuse "1e3" ("Must Be A Number"), and `IsopodLogic.priceOf("1e3")` is null.
- **Clean:**
  - Two bins with one name are refused whole.
  - Names over 200 characters are cut.
  - The sitter file is capped (owner name 80, phone 40, notes 2000, item note 600).
- **Where:**
  - `app/www/isopodlogic.js:412-462` (`restoreJunk`): the log branch checks only `qty`, `price`, `fee` and `date`. Bins
    get no name check.
  - `apps/isopod/src/isoapp.js:262-275`.
  - `app/www/store.js:184`: `num(d.price)` is `Number("1e3")`.

### 5. BROKEN: `isopod_log`'s copy saves events in another case or with outer spaces, and they do nothing
- **Repro:** `repro/r7L-event-case.js` (`out/r7L-event-case.txt`); `repro/r7L-voice.js`.
- **Actual:** each of these is saved "ok", with its summary in the log:

  | Event sent | Saved as | What it changes |
  |---|---|---|
  | `"sold"` (5 at $10) | "Dec 24 · Dairy Cow · sold 5 · $10" | Count stays 40; no Money In |
  | `"Sold "` | the same, with the trailing space | Count stays 40; no Money In |
  | `"protein"`, `"Misted & Fed "` | as sent | No care date moves |
  | `"count update"` 0 | as sent | Count stays 40 |
  | `"bought"`, `"Bought "` (`what` "Zebra" / "Orange Dairy Cow") | as sent | No count; skips the line check, but harmless (owner's-rules section) |
  | `"split in"`, `"Split In "`, `"Arrived "` | as sent | No count; skips the pair rule, but harmless |
  | `"Teleported"` | as sent | Nothing |

  A voice request or automation that says "sold" gets a confirmation but no sale.
- **Expected:** the event is matched case-insensitively and trimmed, or refused as unknown.
- **Where:**
  - `app/www/isopodlogic.js:314`: `ev = String(input.event || "")`, with no trim and no list.
  - `app/www/isopodlogic.js:289` (`inputErr`).
- **The live script:** the YAML `script.isopod_log` needs the same check through the Code HA session.

### 6. BROKEN: two readers for a log date: a Treatment's course note vanishes for older date shapes (app and dashboard)
- **Repro:** `repro/r7L-readers.js` (`out/r7L-readers.txt`).
- **Steps:** a 14-day Treatment dated "12/20/2026", "Dec 20", "2026/12/20" or "December 20, 2026". Open the colony.
- **Expected:** "🧪 mites: Day 5 Of 14", as for "2026-12-20". The card model reads all five shapes as 2026-12-20.
- **Actual:** no course note.
- **Where:** `cards/isopod-room-card.js:484-487`: `addDays(x.d.date, …)` and `x.d.date <= today` on the raw date, not
  `careIso`.

### 7. CONFUSING: on a trip, Today says nothing is late, but the popup's big line says "Overdue" (app)
- **Repro:** `repro/r7L-trip.js` (`out/r7L-trip.txt`); `out/r7L-duefirst.txt` ("phone, on a trip").
- **Steps:** set Away Dates on the Pet Sitter Sheet to cover today. A colony was last misted 14 days ago.
- **Actual:**
  - Today says "✈️ Away Until Tue, Dec 29 · Nothing shows as late while you're away".
  - The tile says "✈️ With The Sitter".
  - The colony popup's Due First rows lead with "Overdue 7d", "Overdue 9d" and "Overdue 23d". These would be red once
    finding 1 is fixed.
  - The card's own comment says "on a trip day nothing is Due or Overdue, as on Today".
- **Where:**
  - `cards/isopod-room-card.js:2065-2066`: no trip check.
  - `:1936-1938` and `:1951`: the tile's trip check.
  - `apps/isopod/src/isoroom.js:159-175`: `plan`.

### 8. BROKEN: `isopod_add` takes a species name of any length
- **Repro:** `repro/r7L-voice.js` (`out/r7L-voice.txt`, "species 3000 chars").
- **Actual:** "ok". The bin's name is 3,000 characters.
- **The other paths:** Add Species's box is 80 (`cards/isopod-room-card.js:2012`), Edit Bin's is 200 (`:1303`), and
  Restore cuts at 200.
- **Where:** `apps/isopod/src/isoscripts.js:45-48`. It checks only that the name has a letter and holds one line.

### 9. POLISH: Due First edges (app and dashboard)
- **a. Moved dates.** A date moved onto a Maintenance Day isn't in the Due In / Due Today / Overdue form. It reads "Due
  Mon (Maintenance Day)", or with the full date and year, "Due Jan 18, 2027 (Maintenance Day)", as a long big line.
  `cards/isopod-room-card.js:126` (`dueWordM`).
- **b. A checked-off colony with no misting date** says "✅ Due In 7d · Never Logged · Every 7 Days" every day. Its next
  date is today + 7, and it moves forward each day. `cards/isopod-room-card.js:115`.
- **c. No mist schedule, never misted** reads "✅ Tended". `cards/isopod-room-card.js:2065`.
- **d. Small line wording.** "Last Dec 20 · Every 7 Days" gives a date and no verb. AGENTS.md item 10's example and the
  other two apps say "Cleaned 26d Ago" / "Dosed 3d Ago". `cards/isopod-room-card.js:130`.
- **e. Weight.** Leaflitter's amber is shared.js's `.bad`, which is also `font-weight: 600` (`cards/shared.js:2081`).
  "Due Today" is bold, but red "Overdue" (`.neg`) isn't.

### 10. POLISH: Pet Sitter Sheet → Save with nothing typed writes the pre-filled trip dates
- **Repro:** `repro/r7L-nochange.js` section 3.
- **Steps:** a stored sitter file has no trip dates. Open the sheet and tap Save.
- **Actual:**
  - `from` "" becomes "2026-12-25" and `to` "" becomes "2026-12-31". `away` stays off.
  - Everything else is kept: contacts with outer spaces, notes longer than the box, and item notes.
- **Where:** `app/www/sitter.js:515` and `:555`. This file is shared with Siphon and Corkbark.

### 11. POLISH: Edit Entry's rebuilt line keeps a raw older date
- **Repro:** `repro/d9L-editentry.js`.
- **Actual:** after a Note change on a Protein dated "12/12/2026", the toast and summary read "12/12/2026 · Zebra · Protein
  · checked in D9". The log shows Dec 12.
- **Where:** `cards/isopod-room-card.js:282`: `prettyShort(d.date) || d.date`, not `careIso`.

### 12. POLISH: a new DOA report pre-fills How Many Arrived Dead with the whole sale
- **Repro:** `repro/r6L-nochange.js` (sales l8 and l9).
- **Actual:** opening the DOA form on a sale of 2 with no report shows Arrived Dead "2". One tap on Save logs "☠️ DOA
  Report Saved: 2 Arrived Dead".
- **Where:** `apps/isopod/src/isosell.js:157`: `p.qty` as the box's value.

## Cases by class, with file and line

**Competing inputs**
- **New:**
  - Order Arrived Alive pre-filled with text the box refuses (3; `isopod-room-card.js:533`).
  - DOA Arrived Dead pre-filled with the whole sale (12; `isosell.js:157`).
  - The sitter's pre-filled trip dates saved by a contacts-only Save (10; `sitter.js:515`).
- **Clean:**
  - Available List Starter Size ↔ Ready (`out/r6L-junk.txt` 4c).
  - Edit Bin Temp Low / High against the text range's placeholders: one box alone → "Enter Both…" (`isoguide.js:618`).
  - The DOA refund against the sale (`isosell.js:420`).

**Two readers for one value**
- **New:**
  - `dueOf`'s `due` / `late` / `next` when there's nothing to count from (2; `isopod-room-card.js:117-120, 1723, 1951,
    2066`).
  - An order's date (3; `:530-531, :545`).
  - A Treatment's date (6; `:484-487`).
  - Trip against popup (7; `:2065-2066` against `:1937`).
  - "1e3" read as $1,000 by the Store and as null by `priceOf` (4; `store.js:184`).
  - The rebuilt line's date (11; `:282`).
- **Clean:** every R6 reader (schedules, °F range, moisture, quarantine, Added) agrees across the tile, popup, Edit Bin,
  sitter, Monday reset, Photo Timeline and Due First rows, for every dated shape.

**Saves that change what wasn't touched**
- **New:** the sitter Save (10).
- **Clean:**
  - Edit Entry on 16 more shapes, all "No Changes": lower-case events, "Dec 7" / "Dec 15" dates, "12.99 each", "$1.50"
    fees, "  Kim  ", platform "craigslist", cat "isopods", Selected "5 kept", a 2,500-character Note, an Arrived, an open
    order, "~40".
  - Summary-only lines have no ✏️, on purpose (`isopod-room-card.js:156`).
  - Edit Bin on 10 more shapes, all "No Changes": "line b"/"f2", text schedules, `maintExact: "true"`, "~1.5k",
    "December 1, 2026", string quarantine days, "medium " moisture, a care error with an unknown guide, "12.99 each" /
    "10 adults" starter (`out/r7L-nochange.txt`).
  - Every R6 no-change case.

**Junk that gets through**
- **New:**
  - Restore (4; `isopodlogic.js:412-462`, `store.js:184`).
  - `isoLog` events (5; `isopodlogic.js:314`).
  - `isopod_add` name length (8; `isoscripts.js:45`).
- **Clean:**
  - Every box in the D9 field matrix (`out/d9L-fields.txt`: 0 downstream NaN / undefined, and only improvements since R6).
  - `isoLog` and `isopodAdd` refuse "1e3", "0x10", "Infinity", "1.5e2", 1.5, −0, 1e9 and 0.001 with the forms' words.
  - The Sale form refuses the same strings.
  - `isopod_add`'s unsupported fields (`line`, `added`, `every`, `kind`, `mixed`, `notes`, `quarantine`) are ignored, not
    stored (`out/r7L-voice.txt`).
  - Leaflitter has no CSV importer.

## Notes for the main session (not findings)
- **The live HA scripts.** Findings 5 and 8 need the matching YAML change in `script.isopod_log` / `script.isopod_add`
  through the Code HA session.
- **The card's double-tap guard** (`_once`, `isopod-room-card.js:909`) is keyed per bin. Marking a second open order of
  the same bin Arrived within 1.5 s of the first is taken as a double tap. A person won't hit this; the repro waits 1.6 s.
- **A new memory item.** None.

Release blockers: none

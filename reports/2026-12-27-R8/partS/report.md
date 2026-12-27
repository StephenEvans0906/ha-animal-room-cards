Report for R8 part S
Commit tested: e743c5c

Scope: Siphon (app/www) and the Fish Room dashboard card (cards/animal-room-cards.js, cards/applayout.js, cards/calculators.js, cards/shared.js). Three parts:
1. Every R7 part S repro re-run on this commit, plus R7 findings 1, 10, 11 and 27 for Siphon.
2. The Due First rows' colors and size, worked out from the CSS cascade (specificity and order).
3. A new hunt for the four classes: competing inputs, two readers for one value, saves that change what wasn't touched, and junk that gets through.

How it ran:
- Every repro is in `repro/` and runs as `REPO=<checkout> node repro/<file>.js` from any directory. `DASH=1` runs the dashboard card where a repro says so.
- Output is in `out/`.
- WT (/root/w/r8wS) was not changed (`git status` is clean), and no extra worktrees were made.

## Release blockers

None in part S.

The worst new cases are three renames in Edit Tank (findings 2 to 4). Each one hides history instead of deleting it, and renaming back brings it back. So I didn't rank them as blockers.

## 1. R7 re-check

The R7 repros were copied to `repro/` and only the default REPO was changed. Three repros needed small updates, each because something changed on purpose:
- `r7s-duefirst.js`: Room Equipment's big line is now `span.duebig`, so the repro reads that too.
- `r8s-voice-ha.js`: a copy of `r7s-voice-more2.js` that passes `source: "ha"`. Commit 2ec46d7b made the future-date checks apply to the Home Assistant copy only, which is the path the card's own `_script` uses (animal-room-cards.js:1230).
- `css/`: R7's confirm/css scripts, re-run. They use jsdom's colors, which aren't trustworthy, so part 2 replaces them.

| R7 finding (part S / report #) | Now | Evidence |
|---|---|---|
| N1 / #4 DATA: Edit Tank no-change save rewrites dose / range / plant rows, gear words and Added, quarantine | **Fixed**. All 14 shapes say "No Changes", and one change writes only that field (app and dashboard identical). A change inside an odd row keeps that row's other boxes and the other rows (new check) | `out/r7s-edittank-shapes*.txt`, `out/r8s-edittank-rowchange.txt` |
| N2 / #10 Due First ignores Seasonal Schedules | **Fixed**. "Overdue 5d / Cleaned 15d Ago · Every 10 Days", "Off Season · Back In April" (not colored), dose "Every 3 Days" | `out/r7s-duefirst.txt` |
| N3 / #27 Room Equipment rows not Due First | **Fixed**. "Due In 28d" (plain), "Overdue 19d" (red `neg`), small line "Replaced 110d Ago · Every 3 Months" | `out/r7s-duefirst.txt` (Room Equipment) |
| N4 / #11 two-button row names the wrong button first | **Changed on purpose** (AGENTS.md item 10: the first button, which Today names, leads). The row reads "Checked 40d Ago · Every 30 Days · Refilled 35d Ago" and Today says "Check CO2". The numbers in the row don't add up (see finding 14) | `out/r7s-duefirst.txt` |
| N5 / #25 Edit Entry moves an entry of a gone tank to General | **Fixed**. The option is "deleted-tank" and the save says "No Changes" | `out/r7s-editentry-orphan*.txt` |
| N6 / #20 importer gallons / inches ignore the decimal comma | **Fixed**. "5,5" gives 5.5 gal (28%), "1,5" gives 1.5 gal, "0,5" gives 0.5 in. Price doesn't follow the same rule: see finding 5 | `out/r7s-import-comma.txt`, `out/r6s-import-cols.txt` |
| N7 / #21 old text read in one place, not another | **Fixed** for all five: fee "$3" is in Money; "7 days" runs a course; "2 mL" reaches Today ("Dose Prime · 2 mL"); Added "12/01/2026" gives Due In 11d; qDays "14 days" is 14 | `out/r7s-readers2*.txt` |
| N8 / #22 voice copies take junk | **Fixed** on the HA path for every R7 case: future dates, top-offs over the tank, zero amounts and counts, type "xyz", nameless rows, Min > Max, duplicate rows, words in yes/no fields. Without `source: "ha"` the date checks are off on purpose. What's left: finding 10 | `out/r8s-voice-ha.txt`, `out/r7s-voice-more2.txt` |
| N9 / #26 Automatic Doses lower case starts a new version | **Fixed**: "No Changes" | `out/r7s-autodose-nochange*.txt` |
| P1 Due First wording; no `.duebig` rule | **Mostly fixed**. `.duebig` is 1.1em and bold; a never-logged piece says "Never Logged"; a dose with no schedule says "Dosed Yesterday / No Schedule". Leftovers are in findings 11 and 14 | `out/r7s-duefirst.txt`, part 2 |
| P2 Started of a year or words | **Fixed** for "2025" and "Spring 2024" (counted from Jan 1, with a "Saved Before" note). Leftovers are in finding 13 | `out/d9s-old-fields.txt`, `out/r6s-readers.txt`, `out/r8s-started.txt` |
| P3 Supplies "1,5" has no Saved Before note | **Fixed**: "Saved Before: 1,5 (Can't Be Read; …)", and a no-change save says "No Changes" | `out/r8s-supnote.txt` |
| #1 Due First line never colored (Siphon) | **Fixed** on the dashboard. In the app, amber and red win, but the plain line stays muted (finding 11) | part 2, `out/r8s-cascade-*.txt` |

Every other R7 part S repro gives the same output as R7 (diff 0):
- d9s-import-junk, noid, old-sizes, several-dose, topoff-old, voice;
- r6s-calc-comma, edit-others, editentry-old, topoff-edit, voice-more;
- r7s-editentry-more, schednote;
- the four form fuzzers: log 559 cases, edit 310, several 45, money 94.

Two outputs changed, both on purpose:
- `d9s-old-fields` "Year Start" now reads "Water Change Due (None Logged Yet)" (P2's fix).
- `r6s-import-cols` now reads "1,5" (N6's fix).

Existing tests pass (`out/existing-tests.txt`): 3233, 3340-3343, 3350-3354, 35, 47, 3250-3257, 3176.

## 2. Due First colors and size, by the CSS cascade

Repro: `REPO=<checkout> node repro/r8s-cascade.js` writes `out/r8s-cascade-app.txt`; with `DASH=1` it writes `out/r8s-cascade-dashboard.txt`.

How it works:
- It boots the app (390px) or the dashboard card (1000px) and draws a tank page and Room Equipment.
- It takes every `<style>` in the card's shadow root in document order. In the app that is `STYLE` (shared.js), then `F_THEME`, then `APP.CSS` (applayout.js), then the extras (animal-room-cards.js:6232). The dashboard has no `APP.CSS` (:6235).
- For each element it finds every rule that sets color, font-size or font-weight. `element.matches()` decides whether a selector matches, and the script ranks the matches itself: `!important` first, then specificity, then order. With no color rule, it follows inheritance up to the parent.
- `@media` rules are applied at the given width. `@container` rules are listed, not applied (none of them touch these lines).
- Nothing was rendered: Chromium isn't installed.

Rules involved (the numbers are each rule's place in the cascade):
- `.kv span:first-child { color: var(--t-soft) }`, specificity 0,2,1: animal-room-cards.js:7648, #403.
- `.kv span.duebig, .rgrow span.duebig { color: inherit; font-size: 1.1em; font-weight: 700 }`, 0,2,1: :7650, #404.
- `.kv span.duebig.warnc` / `.neg` (and `.rgrow …`), 0,3,1: :7650, #405 / #406.
- App only: `.muted, .tsub, .kv span:first-child, .msub { color: var(--a-mu) }`, 0,2,1: applayout.js:143, #820. It comes after #404.
- App only: `.small { font-size: var(--fs-c) }` (13px): applayout.js:144. Dashboard: `.small { font-size: .8em }` (shared.js:2020).

| State | Dashboard: winning rule → color | App: winning rule → color |
|---|---|---|
| Due In 20d (plain), gear and dose | `.kv span.duebig {inherit}` #404 → `.modal` ink #e2f0f4 | **`.kv span:first-child {var(--a-mu)}` #820 → muted #a3bbc1.** Same specificity as #404 and later, so it wins |
| Due Today / Due In 2d (`warnc`) | `.kv span.duebig.warnc` 0,3,1 → #f2b84b | the same rule → `--a-warn` #f2b14c |
| Overdue (`neg`) | `.kv span.duebig.neg` 0,3,1 → #ef6b6b | the same rule → `--a-late` #ff8a7a |
| Off Season (no class) | #404 inherit → ink | #820 → muted |
| No schedule ("Checked 5d Ago", "Dosed Yesterday") | #404 inherit → ink | #820 → muted |
| Room Equipment plain / warnc / neg | `.rgrow span.duebig` #404 inherit → ink; .warnc / .neg amber / red | the span isn't a first child (`<b>` is), so #820 doesn't match → ink #e8eef0; amber / red |
| Small line (`muted small`) | `.muted` → muted, .8em | `.muted` #820 → muted, 13px |

Sizes:
- Big line: 1.1em on a `.kv` of .93em, which is 1.023 × the page's size. It is bold 700 in every state, in both the app and the dashboard.
- Room Equipment's big line: 1.1 × 16px = 17.6px in the app.
- Small line: about .74em on the dashboard, a fixed 13px in the app.
- So the big line is bigger and bold everywhere.

Result:
- The dashboard is right in every state.
- In the app, amber and red are right.
- In the app, a plain tank-page due line is muted: the same color as its small line and its label. Only size and weight set it apart. Room Equipment's plain line is ink. This is finding 11.

## 3. New cases, worst first

### 1. DATA (low; Home Assistant chat or older shapes): Away Dates, Edit Trip → Save with nothing changed rewrites every tank's trip list and cuts a long note
**Class:** saves that change what wasn't touched.

**Repro:** `REPO=<checkout> node repro/r8s-away-nochange.js` (`out/r8s-away-nochange.txt`).

**Steps:** two tanks with a Whole Room trip. Open Away Dates → the trip → Save, without touching anything.

**Expected:** "✅ Nothing To Change", and nothing written.

**Actual:** "✅ Away Dates Saved: Dec 28 – Jan 3", and both tanks are written:
- **First of two trips:** the list is reordered (the trip moves to the end).
- **A note over 140 characters:** cut to 140 (fish_tank_update stores any note). The rest of the text is lost.
- **A note with spaces around it:** trimmed.
- **A field the app doesn't write** (`by: "ha"`): dropped.

**Where:**
- app/www/away.js:226: the trip is rebuilt from the form, with the note cut by `check` (:81).
- :90-94: `listFor` removes the trip and pushes it to the end.
- So the comparison at :197 never matches.

### 2. BROKEN: renaming a Regular Dose in Edit Tank resets its schedule: "Never Logged · Overdue 35d"
**Class:** saves that change what wasn't touched; two keys for one value.

**Repro:** `REPO=<checkout> node repro/r8s-edittank-more.js`, case A2 (`out/r8s-edittank-more.txt`; the dashboard is identical, `-dashboard.txt`).

**Steps:** a dose "Winter Dose" every 14, dosed Dec 14, with a Seasonal rule "Every 3 Days In Dec". Edit Tank → rename it "Winter Ferts" → Save.

**Actual:**
- Before: "Overdue 3d / Dosed 6d Ago · Every 3 Days".
- After: "**Overdue 35d / Never Logged · Every 14 Days**".
- The Dose entries keep "Winter Dose", so the dose counts from the tank's start.
- The seasonal rule stays under `dose:winter dose`, where no screen shows it.

**Expected:** the dose's history and season follow the rename, as a piece of equipment's Filter Clean entries already do (`renamedFrom`, app/www/fishlogic.js:626-640).

**Where:**
- cards/animal-room-cards.js:2208-2210 and :6173: the last dose is found by name.
- :4397 and :2210: the season key `dose:${nameKey(x.what)}`.
- No `renamedFrom` is sent for dose rows (:3600-3640 region).

### 3. BROKEN: renaming a custom water value hides its readings
**Class:** saves that change what wasn't touched.

**Repro:** `r8s-edittank-more.js`, case B.

**Steps:** a custom value "Copper" made in the app (key `c_copper`), with a reading of 0.05 on Dec 10. Edit Tank → rename it "Copper (Seachem)" → Save.

**Actual:**
- The key becomes `c_copper_seachem`.
- The Water Tests row, the latest value and the graph lose every Copper reading ("latest per key: {}", "no Copper row").
- The readings are still in the log under `p_c_copper`, and renaming back brings them back.

**Expected:** the value keeps its key on a rename, as R7 made a non-`c_` key ("ph2") keep its key while its name is unchanged.

**Where:** cards/animal-room-cards.js:3611-3613: `had` matches only the new name, else `customKey(name)`.

### 4. BROKEN (low): renaming a piece of equipment drops its Seasonal Schedules rule
**Class:** saves that change what wasn't touched.

**Repro:** `r8s-edittank-more.js`, case A1.

**Steps:** "Winter Filter" every 30 with "Every 10 Days In Dec", cleaned Dec 5. Rename it "Winter Canister".

**Actual:**
- Before: "Overdue 5d / Cleaned 15d Ago · Every 10 Days".
- After: "**Due In 15d / … · Every 30 Days**".
- The rule stays under `gear:winter filter`, where no screen shows it. Its Filter Clean entries did follow the rename.

**Where:**
- app/www/fishlogic.js:626-640: renames log entries only, not `seasons` keys.
- The key is built at cards/animal-room-cards.js:2181 and :4396.

### 5. BROKEN: the importer's Price column ignores the file's decimal comma, so purchases with cents aren't imported
**Class:** two readers for one value (the comma rule).

**Repro:** `REPO=<checkout> node repro/r8s-import-junk.js` (`out/r8s-import-junk.txt`, "eu-money.csv").

**Steps:** a European file (semicolons) with Item, Price "12,50", "1.234,50", "7,5", Qty and pH "7,2".

**Actual:**
- pH reads 7.2.
- Every purchase is listed as "Price "12,50" Isn't A Price (**Left Out**)", and the **whole purchase** isn't imported. The summary says only "3 Water Tests", even though "Left Out" reads as if only the price was dropped.
- In a period file in the purchases layout, "12,50" skips the row ("Can't Read The Price").

**Expected:** Price follows the column's decimal comma (`dcCol`) as the gallons and test columns do (12.50, 1234.50). Otherwise the line should say the purchase was left out.

**Where:** app/www/importer.js:880 (`readValue(...)` without `dcCol[pc]`) and :882.

### 6. CONFUSING: on an Away Dates trip, the Due First rows say "Due Today" in amber while Today says "Sitter"
**Class:** Due First check (two answers for one job).

**Repro:** `REPO=<checkout> node repro/r8s-duefirst-away.js` (`out/r8s-duefirst-away.txt`).

**Steps:** a Whole Room trip Dec 18-27, today Dec 20. Old HOB was due Dec 8, Sponge Dec 19, Potassium Dec 8, Easy Green Dec 19, and there are two Room Equipment pieces.

**Actual:**
- Every row reads "**Due Today**" (`warnc`, amber).
- The tank's banners read "Old HOB Due Today" and "Potassium Dose Due Today".
- Room Equipment reads "Due Today" (amber).
- Today lists the same jobs as "Sitter" (late 0).

**Expected:** "With The Sitter" (not colored), as the tile and Today do (AGENTS.md item 10: "On a Pet Sitter trip a due row says 'With The Sitter'"). R7 made this so for Corkbark and Leaflitter (test3341, 3342), not for Siphon.

**Where:**
- cards/animal-room-cards.js:6113 (gear), :6179 (doses), :8899-8905 (Room Equipment): none of them look at `t.awayNow`.
- app/www/away.js:106-110 turns late into `left: 0`, which draws as "Due Today".

### 7. CONFUSING (low): Seasonal Schedules writes on a Save with nothing changed when the rule was saved in another shape
**Class:** saves that change what wasn't touched.

**Repro:** `r8s-edittank-more.js`, part D.

**Actual:** rules with months as text (`["4",…]`), months out of order, all 12 months, or the interval as text ("10") each toast "✅ Water Changes: Runs Apr–Oct" (with Undo) and rewrite the rule into the cleaned shape. The meaning doesn't change.

**Expected:** "No Changes".

**Where:** cards/animal-room-cards.js:4469 compares the raw saved rule with `SEASON.clean(...)`.

### 8. CONFUSING: the importer takes "1e3" as 1,000 where every form refuses it, and drops some cells without a line
**Class:** junk that gets through.

**Repro:** `r8s-import-junk.js` ("money-junk", "count-junk", "live-junk", "time-wc-fed", "custom-num").

**Actual:**
- Price "1e3" becomes **$1,000**.
- Qty "1e3" becomes 1,000, and a livestock Count "1e3" adds **1,000 Otos**.
- An Other Number "1e3" becomes 1000.
- The forms refuse "1e3" ("Count Must Be A Whole Number", "Price Must Be A Number": `out/r8s-probe-readers.txt`).
- Price "$5.999" is saved as $6, rounded without a word (the forms allow 2 decimals).
- Time cells "25:00", "abc" and "19h45" are dropped with no line under the summary.

**Where:**
- app/www/importer.js:451: the number pattern allows `e` notation.
- :891: `round(pr.v, 2)`.
- `readTime` :463-472: a time it can't read is dropped without a problem line.

### 9. CONFUSING (low): the importer's Tank Size takes text the card can't read, without a line
**Class:** two readers for one value.

**Repro:** `r8s-import-junk.js` ("size-col").

**Actual:**
- "1,5 gal" is saved as the tank's size text. The card reads no size (`rawTankGal` null), and nothing is listed.
- "abc" is listed as "Isn't A Size".

**Where:** app/www/importer.js:1172 (`okSize`: any non-zero digit) and :951.

### 10. CONFUSING (Home Assistant chat only): fish_tank_update stores `seasons` and `away` in any shape
**Class:** junk that gets through.

**Repro:** `r8s-voice-ha.js` ("seasons junk", "away dates junk", "dose unit 🐟").

**Actual:**
- These are all "OK · Updated", but the card ignores them:
  - months 13 or "abc";
  - interval -3;
  - a rule under a key in another case ("gear:Winter Filter" isn't read, `SEASON.of` :507);
  - a trip from "abc" to "12/26" (`away.js` `clean` drops it).
- A dose unit "🐟" is stored and shown.

**Where:** app/www/fishlogic.js:236-258 (`checkTankChanges` has no `seasons` / `away` check).

The live YAML needs the same change, through the Code HA session.

### 11. POLISH: in the app, a plain Due First line on a tank page is muted
**Class:** Due First, the CSS cascade (part 2).

**Actual:**
- The rule meant to un-mute it, `.kv span.duebig { color: inherit }` (cards/animal-room-cards.js:7650), loses to applayout.js:143's `.kv span:first-child { color: var(--a-mu) }`. Both are 0,2,1, and APP.CSS comes later.
- So "Due In 20d", "Off Season · …" and no-schedule lines are #a3bbc1, the same color as their small line and label.
- Room Equipment's plain line is ink.

**Expected:** what test3340 says ("the plain due line has the text color, not muted"). test3340 reads only the card file, so it passes.

**Possible fix:** `.kv span.duebig` after APP.CSS, or one more class in the rule.

### 12. POLISH: Room Equipment's Every takes 0-3,650 in any unit
**Class:** junk that gets through.

**Repro:** `REPO=<checkout> node repro/r8s-rg-junk.js` (`out/r8s-rg-junk.txt`).

**Actual:** "3650" with Months saves: "Due In 111076d · Every 3650 Months". Weeks gives 25,531 days. Equipment on a tank and the script copies refuse anything over 3,650 days.

**Where:** cards/animal-room-cards.js:8982 (`readNum(t, "days")` before the unit is applied).

### 13. POLISH: Started of a month in words counts from Jan 1, and Track Cycling is offered for old tanks
**Class:** two readers for one value.

**Repro:** `REPO=<checkout> node repro/r8s-started.js` (`out/r8s-started.txt`).

**Actual:**
- "Dec 2024", "12/2024" and "December 2024" count from **Jan 1, 2024**, while "2024-12" counts from Dec 1 (cards/animal-room-cards.js:243, `startApprox` reads the month only from YYYY-MM).
- "2024-2025" and "Nov '24" still read "Water Change In 7d" every day. They do have a "Saved Before … Schedules Count From The First Entry" note.
- Track Cycling is offered for every tank whose Started isn't a day, "Since 2019" included (app/www/cycling.js:82).

### 14. POLISH: Due First wording
- **Equipment with no schedule:** "No Schedule" is in the left subline (cards/animal-room-cards.js:6114), not under the big line as for doses (:6179) and as AGENTS.md item 10 says.
- **A doubled word in the banner:** "Winter Dose Dose Overdue 3d" (:6087).
- **A two-button row whose numbers don't add up:** "Overdue 5d / Checked 40d Ago · Every 30 Days · Refilled 35d Ago". The due date counts from the newer Refilled, but the line leads with Checked, as AGENTS.md item 10 asks. I'm noting it only; the order is on purpose.

## Clean
- **No-change saves:**
  - Edit Tank on R7's 14 shapes, and on one box changed inside an odd row (6 cases);
  - Edit Entry on 27 shapes;
  - Supplies on 12 shapes plus "1,5";
  - Room Equipment on 6 shapes;
  - Automatic Doses.
- **Removing a dose row** next to a hidden row and a "2 mL" row keeps both as saved (`r8s-edittank-more.js` C).
- **Competing inputs:** EITHER groups (test3176), Edit Tank's Volume against L × W × H (the hint names the one used), Edit Entry's Gallons / Inches. No new "Or" box.
- **Form refusals:** all 1,008 fuzz cases are unchanged from R7.
- **Script copies (HA path):** every R7 case is refused, naming the field.
- **Importer:** Qty, Count, Water Change % and Fed problems are listed; skipped rows are listed with reasons (`si_skipped`). A column's decimal comma is read consistently for test, custom, gallon and inch columns.

## Not tested / estimated
- **No rendering:** Playwright and Chromium aren't installed. Colors and sizes come from the CSS cascade I read (part 2). jsdom's `getComputedStyle` ignores specificity (R7 confirm/css), so `out/r7confirm-css-*.txt` aren't evidence. There was no layout check at 360px.
- **Live Home Assistant YAML:** the scripts aren't in the repo. Findings 10 and the R7 voice fixes need the YAML side checked through the Code HA session.
- **Room Equipment in the app's cascade check:** drawn from `_rgHtml()` into the card's `ha-card`, not from the Tanks tab itself.

Release blockers: none

Report for R10 part L
Commit tested: 594b96e

Part L covers Leaflitter (`apps/isopod`) and the Isopod Grove dashboard card (`cards/isopod-room-card.js`), including the
JS copy of `script.isopod_log` (`IsopodLogic.isoLog` through `IsoScripts`), Restore, Money → Rename, online orders and the
sales tools. It has four parts:
1. The two R10 blockers, on every event shape and every route.
2. Every R9 part L repro re-run on 594b96e, with the R9 report's Leaflitter findings 4, 5, 7, 15, 16 and 22.
3. The Due First colors and size, read from the CSS cascade.
4. A new hunt for the four classes.

**How it ran**
- jsdom on the clean detached checkout of 594b96e (`/root/w/r10wL`). Nothing in it was changed.
  - The app ran through `test/iso-boot.js` (clock Thu Dec 24 2026, 10:00).
  - The dashboard card ran on Home Assistant lists with the scripts' JS copies (test1201's mount, as in `d9L-dash-old.js`).
- The R9 part L repros are copied into `repro/`. The only edit is the default `REPO` (now `/root/w/r10wL`). Run one with
  `REPO=<checkout> node repro/<file>.js`, or all with `REPO=<checkout> sh repro/run-all.sh` (`SKIP_FIELDS=1` skips the
  ~13-minute `d9L-fields.js`).
- New repros, each with its output in `out/`:

  | Repro | What it covers |
  |---|---|
  | `r10L-blockers.js` | Both blockers: 144 one-box Edit Entry saves per mount (app and dashboard), 22 `isopod_log` shapes, every Category route |
  | `r10L-order.js` | Online orders: Edit Entry, `isopod_log` and Restore, then 📦 Arrived (new finding 1). Each case in a fresh app |
  | `r10L-hunt.js` | The R9 polish re-checks and the new hunt (sections 1–9) |

  - `r10L-blockers.js` writes `out/r10L-blockers.txt` (app). Its dashboard half was re-run alone after a harness fix:
    `DASH_ONLY=1 OUTF=r10L-blockers-dash.txt` → `out/r10L-blockers-dash.txt`.
  - `r10L-order.js` was also run on the R9 build (a worktree of 558c103, `OUTF=r10L-order-558c103.txt`). The output is the
    same, so new finding 1 is older than R9. That worktree was removed at the end.

- **Baseline:** all of these tests pass on 594b96e (`out/baseline-tests.txt`):
  - test3450–3454 (the R9 Leaflitter fixes);
  - test3400–3403 and 3370–3374;
  - test3233, 3340 and 3342 (Due First);
  - test3310–3318, 1201 and 3230–3232.

  None of them covers new findings 1 or 2.

**What I couldn't run**
- Playwright and Chromium aren't installed. Nothing was rendered: no layout, pixels, wrapping or real date-input sanitizing.
- Colors and size come from the R8 cascade engine (`repro/cascade-lib.js`) and my own reading of the rules.
  jsdom's getComputedStyle isn't used for them.
- The live Home Assistant YAML scripts aren't in the repo, so only their JS copies were run. I couldn't check whether the
  R9 prompt (`docs/playbook/ha-prompt-2026-12-27-r9-leaflitter.md`) has been applied, or what the live `isopod_log` does on
  an Arrived.

**Owner's rules**
- **Not held.** A count can now get another line in through an online order (new finding 1, a release blocker):
  1. Make an order of "Starter Culture" into Dairy Cow with the app's own Purchase form.
  2. In Edit Entry, change its Category to Supplies and its What to "Cubaris" in one save. No line check runs.
  3. 📦 Arrived counts 10 into Dairy Cow (40 → 50). Nothing flags it afterwards.
- **Every other route held:**
  - "Orange Dairy Cow" and "Cubaris" are refused into Dairy Cow by the Purchase form and by Edit Entry.
  - Edit Entry refuses them whether the Category alone changes (every stored category, look-alikes included), or the
    Category and What change together, or the Event becomes Bought, or the Bin changes. App and dashboard.
  - `isopod_log` refuses them with every spelling of Isopods, and refuses look-alikes as an unknown Category.
  - Restore warns about every isopods spelling.
  - Money → Rename refuses them.
  - D9's 33 dressed-up names were refused again on every path (`out/d9L-lines.txt` and `out/d9L-junkbin.txt` are the same
    as R9's).
- **Maintenance Days:** a 10-day job running every 7 days wasn't reported, per the owner's decision.

## Release blockers

1. **A purchase of another line reaches a bin's count through an online order.** New finding 1 (BROKEN, owner's rule). The
   app's own forms reach it.
2. **Edit Entry still changes untouched fields, and moves a count, on some stored shapes.** This is the R10 blocker "Edit
   Entry never deletes untouched fields", still broken for:
   - an Event with outer spaces (" Sold ", "Bought "), which Restore keeps as history and promises "They Don't Change A
     Count Or Money";
   - an empty or missing Event;
   - a Bin with outer spaces.

   New finding 2 (DATA). The lower-case, "Fed", "Teleported" and Home Assistant shapes R9 named are fixed.

## The R10 blockers

### Edit Entry never deletes untouched fields
- **Fixed for every shape R9 named.**
- **Note-only, Date-only and How Many-only saves**, on 48 shapes, app and dashboard (`out/r10L-blockers.txt` A,
  `out/r10L-blockers-dash.txt`). Each save changed only the box typed, plus the date's sortKey:
  - every form event, and "Added";
  - lower-case and upper-case history lines ("sold", "bought", "loss", "count update", "traded", "misted & fed",
    "protein", "SOLD");
  - events no form offers ("Fed", "Misted", "Teleported", "Watered");
  - older Home Assistant shapes: numbers as text, "12/19/2026" and "2026-12-19T10:00:00" dates, Category "isopods" and
    "Teleporters", `fx`, open / arrived orders with shipping, DOA reports, `noCount`, extra keys.
  - The lines keep every part ("Dec 20 · Dairy Cow · sold 5 · $10 · Starter Culture · → Lee · checked R10").
- **22 entries written by `isopod_log`** (A2): a Note-only save changes only the note.
- **R9's own repro** (`out/r9L-hunt.txt` section 1): all seven history lines keep qty, price and What.
- **Still broken** (8 of 144 saves on each mount: the same 4 shapes, under both Note-only and Date-only):
  - " Sold ", "Bought ";
  - an empty Event, no Event key;
  - plus Bins with outer spaces (`out/r10L-hunt.txt` section 8).

  See new finding 2.

### A Category change can't bypass the line check
- **Fixed on every route R10 named:**

  | Route | Result | Evidence |
  |---|---|---|
  | Edit Entry, only the Category (Supplies, Food, Substrate, Enclosure, Other, "supplies", "Teleporters", "Isopods\u200b", Greek "Ιsopods") into Isopods or None | All 36 refused "⚠️ Lines Stay Separate: Cubaris Can't Go Into Dairy Cow"; nothing written | B1, app and dashboard |
  | Edit Entry, Category + What, Event → Bought, General → Dairy Cow, Bin change | All refused | B2 |
  | `isopod_log` with Category "isopods", "ISOPODS", "Isopod", " isopods ", "IsoPods" | Refused by the line rule | B3 |
  | `isopod_log` with look-alikes (zero-width space, Greek Iota, full-width, "Isopods.", "Isopodss", "None", "Livestock") | Refused "Category Must Be One Of Isopods, Supplies, …" | B3 |
  | `isopod_log` with Supplies / "supply" / Other | Stored as a supply, not counted | B3 |
  | Restore, with Category absent, "Isopods", "isopods", "ISOPODS", "Isopod" | Warns "1 Purchase Put Another Species Or Line Into A Colony" | B4 |
  | Money → Rename, with Isopods, "isopods" or none | Refused | B5 |

- **Two gaps remain:**
  - Online orders: Category and What changed together, then 📦 Arrived counts. New finding 1, a blocker.
  - Restore keeps a look-alike Category ("Isopods\u200b"); Money → Rename then puts "Cubaris" on it. Not counted. New
    finding 3.

## R9 findings, re-run on 594b96e

The R9 main report's numbers, with part L's own in brackets. "Changed on purpose" was checked against AGENTS.md:337
(Leaflitter R9) and commit 4b8a9b81.

| R9 finding | Now | Evidence |
|---|---|---|
| **4** [L1] DATA: a Note-only Edit Entry deletes How Many, price and What on history lines | **Fixed** for every shape R9 named, app and dashboard. **Still broken** for an Event or Bin with outer spaces and for an empty Event (new finding 2) | `out/r9L-hunt.txt` §1; `out/r10L-blockers.txt` A, A2; `out/r10L-blockers-dash.txt` |
| **5** [L2] BROKEN: a Category-only change lets "Cubaris" into Dairy Cow as Isopods | **Fixed**. Every Category route is refused; the open-order route is new finding 1 | `out/r9L-hunt.txt` §2 ("HELD … Lines Stay Separate"); `out/r10L-blockers.txt` B1–B5 |
| **7** [L3] BROKEN: `isopod_log` reads Category exactly; Category and Pair uncapped | **Fixed in the JS copy**. "isopods" is stored as "Isopods" and counts (40 → 50). Line rule applies. 5,000-character Category / Pair refused. Sold "Teleporters" refused. Live YAML not checked | `out/r9L-voice.txt`; `out/r10L-blockers.txt` B3 |
| **15** [L4] BROKEN: "12/19/26", ISO with a time, "19 December 2026", "Dec 19th, 2026", "2026.12.19", "12-19-2026" are no date | **Fixed** | Details below |
| **16** [L5] CONFUSING: a quarantine since "Dec 99" is silently off and offered for sale | **Fixed** | Details below |
| **22** [L6] POLISH: Available List shows Line "A" and "Line A" twice | **Fixed** | Details below |
| **22** [L7] POLISH: Buyer Book counts undated sales Money leaves out | **Changed on purpose** (AGENTS.md:337) | Details below |
| **22** [L8] POLISH: Restore's rename leaves a Waitlist want behind; two colonies both named "🐛" | **Fixed** | Details below |
| **22** [L9] POLISH: Edit Bin shows schedule text the row doesn't use | **Fixed** | Details below |

**15 [L4].**
- `careIso` reads all seven shapes as 2026-12-19.
- The popup counts from them ("✅ Due In 2d · Misted 5d Ago").
- Money files the $50 sale on 2026-12-19, and the Sales Log has it in 2026.
- A Note-only save rewrites the line as "Dec 19 · Zebra · Sold 2 · $10 · checked".
- Evidence: `out/r9L-hunt.txt` §4, `out/r9L-entry-dates.txt`, `out/r10L-hunt.txt` §4.

**16 [L5].**
- The popup says "⚠️ Quarantine Since Dec 99 Isn't A Real Date: Fix It In Edit Bin" ("sometime" gets "\"sometime\" Isn't A
  Date").
- Edit Bin says "Quarantine was saved since Dec 99, which isn't a real date, so it is off…".
- The Available List has the tick off.
- A Notes-only Edit Bin save keeps the stored quarantine.
- Evidence: `out/r9L-hunt.txt` §8, `out/r10L-hunt.txt` §1.

**22 [L6].** One row, "Dairy Cow (A)", holds both bins ("Dairy Cow", "Dairy Cow #2"). Lines are still never merged across.
Evidence: `out/r9L-hunt.txt` §8.

**22 [L7].**
- Still 3 entries and $119 for Lee, but now says "2 Undated" (`people()` → `["Lee",3,119,2]`).
- Evidence: `out/r10L-hunt.txt` §2, `isosell.js:117`.

**22 [L8].**
- "1 Waitlist Want Follows Its Renamed Colony: Kim: 🐛 → Colony 🐛".
- The sheet names them apart (`"🐛 "` / `"🐛"`) and says "So They Were Renamed".
- The R7 wording changed to "So 9 Left Out …, 2 Renamed".
- Evidence: `out/r9L-hunt.txt` §6, `out/r7L-restore.txt`, `out/r8L-hunt.txt`.

**22 [L9].**
- Edit Bin now says:
  - "Misting: "100000 days" isn't read, so every 7 days (the default) is used."
  - "Protein: "0.4" is read as every 1 day."
- Evidence: `out/r10L-hunt.txt` §2.

**Every other R9 part L repro** gives the same output as on 558c103 once ids and timestamps are set aside. That covers 30
files: D9, R6, R7, R8 and R9's `r9L-sitter-old` / `r9L-trip-maint`, `r8L-cascade`, `r8L-contrast` and
`confirm-css/cascade.js`, and the 594-line D9 field matrix `d9L-fields.txt`, line for line (767 s).

Six outputs differ, and each difference is an R9 fix or on purpose:
- **`r9L-hunt.txt`:** findings 4, 5, 7, 15, 16, 22.
- **`r9L-entry-dates.txt`:** 15. A yearless "Dec 19" now shows in a date box as 2026-12-19, and the stored text is kept.
- **`r9L-voice.txt`:** 7.
- **`r7L-nochange.txt`:** Edit Entry's date box shows the yearless "Dec 7" as 2026-12-07 (`_editRead` = `careIso`; on
  purpose, AGENTS.md:337). The save is still "No Changes".
- **`r7L-restore.txt`, `r8L-hunt.txt`:** the Restore wording (22 [L8]).

## Due First rows: colors and size by the CSS cascade

- **Repro:** `repro/r8L-cascade.js` with `cascade-lib.js` (`out/r8L-cascade.txt`). It covers 10 colony shapes in five
  settings: the phone, Maintenance Days on, on a trip, large text, and the dashboard.
- **The engine:**
  - It parses every `<style>` in the shadow root and the page and matches with `element.matches` plus `:host`.
  - It weighs specificity, `!important`, order and inline style, follows `inherit` and resolves `var()`.
- **The output is the same as R9's line for line**, and so are `out/r8L-contrast.txt` and `out/confirm-css-cascade.txt`.

**The rules, read again in 594b96e.** No Due First CSS changed in 558c103..594b96e. Only the line numbers moved.
- `cards/isopod-room-card.js:2311`: `.muted, .tsub, .kv span:first-child { color: var(--w-soft) }`, specificity (0,2,1).
- `:2313`, which comes later:
  - `.kv span.duebig { color: inherit; font-size: 1.1em; font-weight: 700 }`, (0,2,1);
  - `.kv span.duebig.bad { color: #e2a45c }` and `.kv span.duebig.neg { color: #d9825b }`, (0,3,1).
- `cards/shared.js`:
  - `.kv { font-size: .93em }` (:2049);
  - `.bad { color: var(--warning-color) }` (0,1,0) (:2083);
  - `.neg` (0,1,0) (:2112).
  - The last two are outweighed by the (0,3,1) rules.
- **The app's own CSS:**
  - Leaflitter still doesn't load `cards/applayout.js`.
  - `apps/isopod/src/isolayout.js:139` sets only `.kv`'s border color.
  - R9's `.iso-bar` change (box-shadow) doesn't touch the rows.
- **R9's new quarantine warning** uses `div.note.course`, the same class as the existing quarantine and treatment lines. It
  isn't a Due First row.

| Big line | Winner | Color | Size / weight |
|---|---|---|---|
| Overdue | `.kv span.duebig.neg` | `#d9825b` | 16.37 px / 700 |
| Due Today to Due In 3d | `.kv span.duebig.bad` | `#e2a45c` | 16.37 px / 700 |
| Due In 4d+, "✈️ With The Sitter", "✅ Tended", no-schedule rows, "Dec 99 Isn't A Real Date" | `.kv span.duebig` (`inherit` from `.modal`) | ink `#e9e2cf` | 16.37 px / 700 |
| Small line (`.muted.small`) | — | `#b3ab94` | 11.90 px / 400 |

- **Contrast is unchanged** (4.7:1 or better).
- **Spec result: holds in every state, on the phone, with large text and on the dashboard.**

## New findings, worst first

### 1. BROKEN (owner's rule, release blocker): an online order's What and Category are never checked again, so 📦 Arrived counts another line, or supplies, into a bin
- **Repro:** `repro/r10L-order.js` (`out/r10L-order.txt`). Each case runs in a fresh app.
- **Steps:**
  1. Dairy Cow (count 40). Purchase → For Which Bin Dairy Cow, Category Isopods, What "Starter Culture", tick online order
     → Save. This is an open order; the count waits.
  2. Log tab → ✏️ on the order → set Category to Supplies and What to "Cubaris" → Save.
  3. Open Dairy Cow → On Order → 📦 Arrived, Arrived Alive 10 → Save.
- **Expected:** one of:
  - step 2 refused, as with Category Isopods ("⚠️ Lines Stay Separate: Cubaris Can't Go Into Dairy Cow");
  - an open order kept in Isopods, as the Purchase form requires ("An Online Order Needs A Bin And The Isopods Category");
  - or the arrival refused.
- **Actual:**
  - Step 2: "✅ Saved: Dec 21 · Dairy Cow · Bought 10 · $30 · Cubaris".
  - Step 3: "📦 Arrived: 10 Dairy Cow · Count Now 50". Dairy Cow now counts 10 Cubaris.
  - `lineIssues` is `[]`. The Restore sheet of this phone's backup warns nothing.
- **The same in every variant:**

  | Variant | Result |
  |---|---|
  | Category Other + What "Orange Dairy Cow" in one save | Counted |
  | Category Supplies first, What "Cubaris" in a second save | Counted. The second save runs no check, because the entry isn't Isopods any more |
  | `isopod_log` Bought 10 "Cubaris", Category Supplies, order "open" (the HA script copy; the form would refuse it) | Stored ok, then counted on arrival |
  | A restored backup with an open Supplies order | Counted |
  | A real supply order ("Cork Bark", Supplies) | 10 Cork Bark counted as animals |
  | Control: What "Cubaris" alone, Category kept Isopods | Refused, as it should be. The order stays "Starter Culture" and its arrival counts, as it should |

- **Where:**
  - `cards/isopod-room-card.js:240` and `:245`:
    - `isoBuy` is false once the Category isn't Isopods, so `_whatCheck` never runs on that save;
    - nothing keeps an open order in Isopods, as the form does at `:1201`.
  - `cards/isopod-room-card.js:575-597` (`_arrive`): no Category or line check on the order.
  - `app/www/isopodlogic.js:406-407` (isoLog Arrived): it checks only bin, open and used.
  - `app/www/isopodlogic.js:426`: it stores `order` on a Bought of any Category.
  - `app/www/isopodlogic.js:456`: the Arrived adds to the count.
  - `apps/isopod/src/isoapp.js:221-226` (`lineIssues`): it reads Bought entries of Isopods only, so neither the sync check
    nor Restore sees it.
- **Same on 558c103** (`out/r10L-order-558c103.txt`), so it is older than R9.
- The live YAML `isopod_log` needs the same check on Arrived. I couldn't see it.

### 2. DATA (release blocker, R10's Edit Entry blocker, still broken): a select box whose stored value has outer spaces, or an entry with no Event, is "changed" by every save. A Note-only save turns a history line into a counting one, drops its boxes and moves the count
- **Repro:**
  - `repro/r10L-blockers.js` part A (`out/r10L-blockers.txt`, `out/r10L-blockers-dash.txt`);
  - `repro/r10L-hunt.js` sections 8 and 9 (`out/r10L-hunt.txt`).
- **Who has these shapes:**
  - Older `script.isopod_log` (before R7 trimmed events) and the HA chat.
  - Restore keeps them on purpose. A backup with " Sold ", "Sold " and "Bought " lines restores with "3 Older Lines
    ("Sold", "Bought") Kept As History: They Don't Change A Count Or Money, As On The Phone They Came From" (section 9).
- **Steps:**
  1. Dairy Cow, count 40, has the line "Dec 20 · Dairy Cow · Sold 5" with event " Sold " (outer spaces), qty 5, price 10,
     buyer Lee and seller "Bug Shop".
  2. Log tab → ✏️ → type a Note → Save.
- **Expected:** only `note` changes. The line stays history that moves nothing.
- **Actual** (app and dashboard alike):

  | Stored value | After a Note-only (or Date-only) save |
  |---|---|
  | Event " Sold " | "✅ Saved: … Sold 5 · $10 · … · Dairy Cow Count Now 35". `event " Sold " → "Sold"`, `seller "Bug Shop" → undefined`, count 40 → 35 |
  | Event "Bought " | `event → "Bought"`, `buyer "Lee" → undefined`, `fee 1.5 → undefined` |
  | Event "Sold " (trailing space) | Becomes a Sold, count 40 → 35, `seller` deleted |
  | Event "" or no Event key | Becomes "Misted & Fed": `qty 5` and `what "carrot"` deleted, the colony's `last_care` set to that day (and `status` completed on a Date-only save) |
  | Bin "Dairy Cow " or " Dairy Cow" (Sold 5 / Loss 3) | Moved into Dairy Cow: count 40 → 35 / 37 |
  | Category "Supplies ", "Isopods ", " Supplies" | Trimmed. Harmless, but it is a write to a box nobody touched |

- **Why:**
  - `cards/shared.js:1694` reads every box with `el.value.trim()`.
  - `:1711` keeps a select only when the trimmed value equals the stored one (`String(this._editShown(k, old))`, not
    trimmed). So " Sold " ≠ "Sold" counts as a change.
  - `cards/isopod-room-card.js:229` (`_isoStrip`) then drops the boxes the "new" event lacks, and `_fixBin` recounts.
  - For an empty or missing Event, `cards/isopod-room-card.js:192` adds no option for it (`|| !d.event ? []`). The select
    falls on its first option, "Misted & Fed".
- **Same code on 558c103** (`shared.js:1692/1709`), so this is the part of R9 finding 4 that R9's fix didn't reach.

### 3. BROKEN (low; junk that gets through): Restore keeps a purchase's or sale's Category that no form or `isopod_log` takes, silently; with a look-alike of "Isopods", Money → Rename then puts another line's name on it
- **Repro:** `repro/r10L-hunt.js` section 6; `repro/r10L-blockers.js` B4 and B5.
- **Actual:**
  - A backup with a Bought of Category "Teleporters", "Isopods\u200b" (a zero-width space), Greek "Ιsopods", or 5,000
    characters, or a Sold of "Supplies" / "Teleporters", is restorable with no warning. The Category is kept as stored.
  - The R9 `isopod_log` refuses all of these ("Category Must Be One Of …", "Category Can Be At Most 200 Characters").
  - The look-alike reads "Isopods" on screen and in Edit Entry's Category box, but every check treats it as not isopods:
    - Restore doesn't warn about "Cubaris" in Dairy Cow (B4);
    - Money → Rename of a "Starter Culture" with that Category to "Cubaris" or "Orange Dairy Cow" saves: "✅ Renamed 1
      Entry To Cubaris" (B5).
  - Nothing is counted in: no `fx.count`, and `isoCat` is false.
- **Expected:** Restore names such a Category and leaves it out, as it does for other values no form takes (`restoreJunk`,
  KNOWN_ISSUES "Restore refuses junk"). Or it reads it the way `catOf` does.
- **Where:**
  - `app/www/isopodlogic.js:516-548` (`restoreJunk`, log events): there is no `cat` check.
  - `app/www/isopodlogic.js:155-157` (`catFold` / `isoCat` don't fold look-alikes; that is fine once Restore refuses them).

### 4. POLISH: a What that `isopod_log` stores on an event whose form has no What box (Treatment, Misted & Fed) drops off the line on a Note-only save, and a Treatment's course is named only from its note
- **Repro:** `out/r10L-blockers.txt` A2 ("Treatment mite treatment").
- **Actual:**
  - `isopod_log` Treatment 7 with What "mite treatment" → the line "Dec 20 · Dairy Cow · Treatment 7 · mite treatment".
  - A Note-only Edit Entry → "Dec 20 · Dairy Cow · Treatment 7 · checked R10". The record keeps `what`, but nothing shows it
    now.
  - The popup's course line reads `d.note || "Treatment"`, so this course is "🧪 checked R10: Day N Of 7".
- **Where:**
  - `cards/isopod-room-card.js:309` (`_summaryFor` strips a copy to the event's boxes);
  - `:518` (the course name is the note);
  - `app/www/isopodlogic.js:424` (`isoLog` stores `what` on any event).

### 5. POLISH (two readers): a Pet Sitter trip saved as "12-22-2026" / "12.22.2026" / "12-22-26" is no trip, while every other Leaflitter date reads those shapes
- **Repro:** `repro/r10L-hunt.js` sections 3 and 4.
- **Actual:**
  - Trip "12-22-2026" → "12-30-2026": `careIso` reads both, but `sitterLoad` from/to are "" and `awayNow` is null. So the
    colonies show as due, not "✈️ With The Sitter".
  - "12/22/26", ISO with a time, "22 December 2026", "2026.12.22" and "Dec 22nd, 2026" all work.
  - `careIso` against `ARC.oldDate` differs on "12-19-26", "12.19.2026", "12-19-2026", "Dec 19" and "Dec. 19":
    `oldDate` reads none of them.
- **Where:**
  - `app/www/sitter.js:47-50` (`dayOf` uses `ARC.oldDate`, `cards/shared.js:173`);
  - `app/www/isopodlogic.js:58-59` (`careIso` takes "-" and "." in m/d/y).
- The shared reader is part S's (R9 S8). This is only the Leaflitter side. Leaflitter uses `oldDate` nowhere else
  (`_editRead` is overridden).

## Cases by class, with file and line

**Competing inputs**
- **New:**
  - An open order's Category and What against its arrival (1; `isopod-room-card.js:240, :245, :575-597`;
    `isopodlogic.js:406`).
- **Clean:**
  - Edit Entry's Category against What, Event and Bin (B1, B2, app and dashboard).
  - The Purchase form's Category against What.
  - Trips against Maintenance Days (`out/r9L-trip-maint.txt`).
  - The Available List boxes (D9 matrix).
  - Quarantine Days with In Quarantine unticked: no refusal on a Notes-only save of a bad-since bin (`r10L-hunt` §1).

**Two readers for one value**
- **New:**
  - An order's Category: the Purchase form requires Isopods, while `isoLog` and Arrived take any, and `lineIssues` sees
    only Bought (1).
  - A look-alike Category: on screen it reads Isopods, to the checks it is not isopods (3).
  - Treatment What against note (4).
  - Trip dates, `oldDate` against `careIso` (5).
- **Clean:**
  - Every R9 date shape: `careIso`, `badDate`, Money, Sales Log, Edit Entry, Restore (`r10L-hunt` §4).
  - Quarantine since: `quarOf` / `quarBad` on the popup, Edit Bin and Available List.
  - Line "A" / "Line A".
  - The Buyer Book and Money: undated sales are named.
  - Edit Bin's schedule text against the row.
- **Noted, not ranked** (`r10L-hunt` §4, §5):
  - A two-digit year "12/22/99" reads as 2099 ("Due In 26668d" on a colony's last care written that way in place). Restore
    names and drops it, and `isoLog` refuses it.
  - "2026-12-22T03:00:00Z" reads as Dec 22, the day as written, not the Phoenix day.

**Saves that change what wasn't touched**
- **New:** Edit Entry on outer-space Event / Bin / Category and on an empty Event (2; `shared.js:1694, :1711`;
  `isopod-room-card.js:192, :229`).
- **Clean:**
  - Note-, Date- and How Many-only saves on 44 of 48 shapes, app and dashboard.
  - The 22 `isopod_log` shapes.
  - A Notes-only Edit Bin save on a bad-since quarantine.
  - Every R6–R9 no-change repro (`out/r6L-nochange.txt`, `r7L-nochange.txt`, `r8L-nochange.txt`, `r6L-dash-nochange.txt`,
    `d9L-dash-old.txt`).

**Junk that gets through**
- **New:**
  - Restore keeps a Category no form or `isoLog` takes, of any length (3).
  - `isoLog` takes an open order of a non-Isopods Category (1).
- **Clean:**
  - `isoLog` Category, Pair, What, Buyer, Seller and Platform caps.
  - Every Category spelling (B3).
  - The D9 field matrix.
  - Restore names every impossible date, a future last care and the history lines.

## Notes for the main session (not findings)
- **Live HA YAML:** findings 1 (Arrived and order Category) and R9's finding 7 need the YAML `script.isopod_log` too
  (Code HA session). I couldn't check whether the R9 prompt has been applied.
- **Memory:** nothing new worth saving.
- **Clean-up:** the 558c103 worktree used for the comparison was removed at the end.

Release blockers:
1. An online order whose Category is moved off Isopods (or made by `isopod_log` as Supplies) can be renamed to another
   line ("Cubaris", "Orange Dairy Cow") with no line check, and 📦 Arrived then counts those animals into the Dairy Cow bin.
   Nothing flags it afterwards (finding 1; `isopod-room-card.js:240-245, :575-597`, `isopodlogic.js:406-407`).
2. Edit Entry still changes untouched fields. On a stored Event with outer spaces (" Sold ", "Bought "), an empty Event, or
   a Bin with outer spaces, a Note-only save:
   - turns the history line into a counting entry (Dairy Cow 40 → 35);
   - deletes Seller / Buyer / Fee or How Many / What.

   That breaks Restore's own promise for those lines (finding 2; `shared.js:1694, :1711`, `isopod-room-card.js:192, :229`).

Closed test (Leaflitter): NO-GO.
- The owner's hard rule fails in a count (blocker 1). The app's own Purchase form and Edit Entry reach it in two saves, and
  nothing warns afterwards.
- The R10 Edit Entry blocker isn't fully closed (blocker 2). It changes counts and deletes fields on lines Restore keeps as
  history.
- Not checked: real screens (no Chromium), the live HA scripts, and real store upgrades.

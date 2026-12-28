Report for R11 part L
Commit tested: c1ebc77

Part L covers Leaflitter (`apps/isopod`) and the Isopod Grove dashboard card (`cards/isopod-room-card.js`): the JS copy of
`script.isopod_log`, Restore, online orders, Money, the sales tools, and the new look (`apps/shared/appkit.js` as Leaflitter
loads it).

**How it ran**
- jsdom on the clean detached checkout of c1ebc77 (`/root/w/r11wL`). Nothing in it was changed.
- There are two app boots. Both use a clock fixed at Thu Dec 24 2026, 10:00.
  - **iso-boot:** `test/iso-boot.js`, as D9–R10 ran. It loads no app kit.
  - **The new look:** `repro/kitboot.js`. It is the same boot with every script `index.html` loads, in its order. That
    includes `lib/appkit.js`, the photo timeline and `appupdate.js`, plus the guide data the app loads lazily.
  - **The repo's own Leaflitter tests never load the kit in jsdom.** Only the browser tests do. So every flow below was
    also run on `kitboot.js`.
- The dashboard card ran on Home Assistant lists with the scripts' JS copies (test1201's mount).
- For comparisons, a worktree of 594b96e (the R10 build) was used under OUT. It was removed at the end.
- Repros are in `repro/`. Run any one with `REPO=<checkout> [KIT=1] node repro/<file>.js`. Output goes to `out/`, or to
  `out-kit/` for the kit run of the old repros.
  - Run all the old repros with `REPO=<checkout> sh repro/run-all.sh`.
  - Run them on the new look with `KIT=1 OUTDIR=out-kit SKIP_FIELDS=1 REPO=<checkout> sh repro/run-all.sh`.
  - The repo's tests, plain and on the kit: `sh repro/r11L-tests.sh`. To run a single repo test on the kit:
    `REPO=<checkout> node -r repro/kithook.js <checkout>/test/testNNN.js`.

| New repro | What it covers |
|---|---|
| `r11L-blockers.js` | Both R10 blockers by every route (Edit Entry one and two saves, `isopod_log`, a real Restore, Cork Bark, look-alike and lower-case Category, an arrived order edited and reopened, a counted purchase), plus 14 stored shapes × Note-only and Date-only |
| `r11L-dash.js` | The same on the dashboard card, through its own Purchase form |
| `r11L-hunt.js` | The new look's own readers: list rows and Photo Cards, Log day headings and filter chips, kit Money against See All Money, List / Photo Cards kept, the free limit, the month switcher |
| `r11L-crawl.js` | Every tab, every button, two levels deep: 298 taps on the new look, 323 on 594b96e. Compared by `r11L-crawl-compare.js` |
| `r11L-detail.js` | The colony page's tabs (Overview, Growth, Log, Details) and every button in them |
| `r11L-focus.js` | Where focus goes after a redraw on the colony page: 594b96e, c1ebc77 on iso-boot, and the new look |
| `r11L-compare.js` | Every old repro's output against R10's, ids and stamps set aside |
| `r11L-tests.sh`, `kithook.js` | The repo's 147 Leaflitter jsdom tests, as written and on the new look |

**Covered by the build session:** how screens look (layout, sizes, wrapping, 48px boxes, overlap with the tab bar, + Log and
the toast) and real focus rings. Chromium isn't installed here. Colors were read from the CSS cascade
(`repro/cascade-lib.js`), not from jsdom's getComputedStyle.

**Not checked here:**
- The live Home Assistant YAML `script.isopod_log`. Only its JS copy ran, so the R10 HA prompt
  (`docs/playbook/ha-prompt-2026-12-27-r10-leaflitter.md`) is unverified.
- Real store builds and upgrades (part U).
- iPhone wording (part K).

**The owner's rule** ("Orange Dairy Cow" or "Cubaris" never goes into a Dairy Cow bin):
- **Held** on every order route and every Category route R10 named.
- **Not held** for a purchase that was already counted (blocker 1 below). The app's and the dashboard's own forms reach it
  in three saves.

**Maintenance Days:** a 10-day job running every 7 days wasn't reported, per the owner's decision.

## Release blockers

1. **BROKEN (owner's rule, in a count): a counted purchase moved off Isopods in Edit Entry takes another line's name, and
   then counts more of it into the bin.** New finding 1. It is older than R10: the same on 594b96e. It is the same class as
   R10 blocker 2, whose fix covered only open orders.
2. **BROKEN (regression, accessibility): on the new colony page, focus is lost after every redraw.** Examples are ticking a
   New Arrival Checklist step and tapping the Misted + Fed pill. On 594b96e focus stayed on the button. New finding 2.
3. **BROKEN (regression, information on the main list): on the new look, the colony list drops a colony's problem and
   mancae, and Photo Cards drop every flag.** On 594b96e the tiles showed "⚠️ Grain Mites", quarantine, On Order and the
   others. New finding 3.

Blockers 2 and 3 lose no data, and each fix is small. They are listed because the R11 rule says anything that worked on
594b96e and doesn't now is a release blocker.

## The two R10 blockers: fixed

**R10 blocker 2: an online order changed to Supplies or Other with What "Cubaris" or "Orange Dairy Cow", then 📦 Arrived.**
Fixed on every route. Evidence: `out/r11L-blockers-kit.txt` and `out/r11L-blockers.txt` (sections 1a, 1b, 1c, 1e),
`out/r11L-dash.txt`, `out/r10L-order.txt`. Each case ran in a fresh app.

| Route | 594b96e | c1ebc77 |
|---|---|---|
| Edit Entry, one save: Category Supplies, Other or Food plus What Cubaris or Orange Dairy Cow | Saved, then Arrived counted 10 (40 → 50) | "⚠️ An Online Order Stays In Isopods: Cancel The Order And Log The Purchase Again For Another Category"; nothing written |
| Two saves, in either order | Counted | Each save refused (Category message, or "⚠️ Lines Stay Separate: Cubaris Can't Go Into Dairy Cow") |
| `isopod_log` open order with Supplies or Other (Cubaris, Orange Dairy Cow, Cork Bark) | Stored, counted on arrival | "An Online Order Needs A Bin And The Isopods Category" |
| `isopod_log` open order with Isopods, "isopods" or no Category, What Cubaris or Orange Dairy Cow | Refused | Refused by the line rule |
| A real Restore (readBackup, then Replace Everything) of an open Supplies or Other order (Cubaris, Orange Dairy Cow, Cork Bark), then 📦 Arrived | Counted | "⚠️ Only Isopods Arrive Into A Colony: This Order Is Supplies. Set Its Category To Isopods In Edit Entry, Or Cancel The Order"; count 40 |
| Restore of an open order, Category "isopods" or none, What Cubaris or Orange Dairy Cow | Counted | Restore warns "1 Purchase Put Another Species Or Line Into A Colony"; Arrived refused "⚠️ Lines Stay Separate"; `lineIssues` names it |
| An order that arrived as "Starter Culture" is edited to Supplies + Cubaris, its Arrived deleted, the order reopened, then 📦 Arrived again | Counted | `lineIssues` ["buy:Cubaris"] after the edit; the second Arrived refused; count 40 |
| Dashboard card, Purchase form online order, then Edit Entry to Supplies + Cubaris | Counted | Refused; Arrived counts "Starter Culture" only |
| Control: the order as made, or What "Dairy Cow" | Counted 10 | Counted 10, as it should |

**R10 blocker 3: Edit Entry Note-only saves on Event " Sold ", "Bought ", empty or missing, Bin "Dairy Cow ".**
Fixed in the app and on the dashboard.
- Evidence: `out/r11L-blockers-kit.txt` section 2, `out/r10L-blockers.txt` A and A2, `out/r10L-blockers-dash.txt`,
  `out/r10L-hunt.txt` sections 8 and 9.
- 14 stored shapes, each with a Note-only and a Date-only save:
  - Events " Sold ", "Bought ", "Sold ", "  Loss", "", none, " sold ", "Sold\u00a0" and "\tTraded";
  - Bins "Dairy Cow " and " Dairy Cow";
  - Categories "Supplies " and " Isopods";
  - Platform " eBay ".
- In every case only `note`, or only `date` and `sortKey`, changed, and the count stayed at 40. On 594b96e, 26 of these 28
  saves changed untouched fields or the count. Example: " Sold " → "Sold", `seller` deleted, count 40 → 35.
- **Changed on purpose:** an empty or missing Event now reads "Not Set" in the box and in the line. The line's text is
  rewritten from "Dec 20 · Dairy Cow · ?" to "Dec 20 · Dairy Cow · Not Set 5 · carrot · checked". That is why
  `r10L-blockers.js`'s own strict line check still prints ✗ for those two shapes. No stored field changes.

## Earlier findings, re-run (D9 through R10)

All 39 old part L repros were re-run on c1ebc77 with iso-boot (`out/run-all.log`, every one rc=0) and compared with R10's
output (`out/r11L-compare.txt`).

**What stayed the same**
- 32 outputs are identical.
- The 594-line D9 field matrix (`d9L-fields`) is identical line for line (772 s).
- `confirm-css/cascade.js` is identical.
- So D9 1–14, R6 1–16, R7 1–12, R8 1–7 and R9 1–9 are exactly as R10 left them:
  - fixed;
  - or, for R9 #7 (the Buyer Book says "2 Undated"), changed on purpose.

**The outputs that differ**
- `r10L-order.txt`, `r10L-blockers.txt`, `r10L-blockers-dash.txt`, `r10L-hunt.txt`: the R10 blockers, now fixed (above).
- `r7L-voice.txt`: a sortKey that differs by milliseconds, nothing else.
- `r8L-hunt.txt`, `r9L-hunt.txt`: Today's rows now carry a "Protein Due" line. That is a wording change in the kit-polish
  commits, on purpose.

**The same repros on the new look** (`KIT=1`, `out-kit/`, compared in `out/r11L-compare-kit.txt`)
- Every one ran (rc=0).
- No case flips between ok and ✗ against iso-boot. The only differences are how rows read:
  - "🌘Dairy Cow~40Needs Tending · Protein Overdue" in place of the tile;
  - ✕ drawn as an icon, so it isn't in the text;
  - the colony page's tabs.
- The no-change repros (`r6L-nochange`, `r7L-nochange`, `r8L-nochange`, `r6L-dash-nochange`) are identical: on the new look,
  saves with nothing changed still write nothing.
- The Due First cascade on the new colony page (`out-kit/r8L-cascade.txt`) gives the same colors and sizes as R10:

  | Line | Color | Size |
  |---|---|---|
  | Overdue | `#d9825b` | 16.37px / 700 |
  | Due within 3 days | `#e2a45c` | 16.37px / 700 |
  | Plain | ink | 16.37px / 700 |

  Only the row order changed: the Misted, Protein, Calcium and Count rows move into the hidden `.k-intile` rows that feed
  the status tiles. The tiles' own colors are part K's.

**The R10 report's new findings (main report 15 and 16)**

| R10 finding | Now | Evidence |
|---|---|---|
| L1 (blocker): online order route | **Fixed** | Above |
| L2 (blocker): Edit Entry on spaced or empty shapes | **Fixed** (the "Not Set" wording is on purpose) | Above |
| L3 / main 15: Restore keeps a Category no form takes ("Teleporters", "Isopods\u200b", Greek "Ιsopods", 5,000 characters) | **Still open** | `out/r10L-hunt.txt` §6 (same as R10). Money → Rename still puts "Cubaris" on a look-alike "Isopods\u200b" purchase (`out/r10L-blockers.txt` B5, the 2 ✗ lines). Not counted. 📦 Arrived on such an order now says "This Order Is Isopods​", which reads as Isopods: confusing, but safe. `isopodlogic.js:516-548` |
| L4 / main 16: an `isopod_log` What on a Treatment drops off the line after a Note-only save | **Still open** | `out/r10L-blockers.txt` A2: "Treatment 7 · mite treatment" → "Treatment 7 · checked R10". `isopod-room-card.js:309`, `:518` |
| L5 / main 16: a sitter trip saved "12-22-2026" is no trip | **Still open** | `out/r10L-hunt.txt` §3: `sitterLoad` gives ["",""] and `awayNow` is null; "12/22/26" and the others work. `app/www/sitter.js:47-50`. The reader is shared with part S |

## The new look: every flow, in jsdom

**Crawl** (`out/r11L-crawl-kit.txt`, `out/r11L-crawl-594b96e.txt`, `out/r11L-crawl-compare.txt`)
- Data: the app's sample colonies, plus one colony of the keeper's own with an open order, a sale, a supply purchase and a
  supply.
- Every button, row and select on Colonies, Today, Log, Money and More was tapped in a fresh app, then every button of each
  popup or sheet that opened.
- **Results:**
  - 0 page errors;
  - 0 "NaN", "undefined", "null" or "[object Object]" on screen;
  - 0 buttons without an accessible name (594b96e: 0 as well).
- **Screens 594b96e reached and the new look didn't from the same taps:** Species Guide, Care Card, Bin Label and the Pet
  Sitter Sheet from a colony. On the new look they sit under the colony page's Details tab. `out/r11L-detail.txt` opens each
  one from there:
  - "Bin Label: Dairy Cow" opens "Bin Label";
  - "Pet Sitter Sheet: Dairy Cow" opens the sheet;
  - ✅ Yes, Use Its Care: "✅ Guide Linked: Dairy Cow · Targets Medium · 60–85°F · Care Card Filled";
  - Share Colony opens.
- Today and Money reach more screens on the new look: Search, and + Log's "What Happened?" sheet.

**The repo's 147 Leaflitter jsdom tests**
- As written: 147 of 147 pass (`out/tests-plain.txt`).
- On the new look (`out/tests-kit.txt`, failures kept in `out/tests-kit/`): 13 fail.
  - 12 are the tests' own selectors, or changes on purpose:
    - `.tile` / `.iso-stats` / the old Latest card: tests 1041, 1042, 1043, 1181, 1183, 1384, 2753, 954, 960;
    - the main heading now reads "Leaflitter": test952;
    - the first `.sect` on the page is now Status: test1350;
    - `min-height: var(--k-tap)` from `.k-btn`, which jsdom doesn't resolve: test2961. `#appsheet .mdchips button
      { min-height: 48px }` (1,1,1) outranks `button.k-btn` (0,1,1), so they are 48px, by the cascade.
  - One is real: test1368 "focus stays on the step after the redraw" (new finding 2). Its other ✗ (the checklist's 48px
    rules) is only because the style moved: the rules are still in the shadow root.

**Areas walked, each with its result**

| Area | Result | Evidence |
|---|---|---|
| Add, edit, delete and undo of entries and orders | **Clean**, except new finding 1 | `r11L-blockers` sections 1–2, the kit run-all |
| Every form's Cancel, Save and validation | **Clean** | Purchase: "⚠️ An Online Order Stays In Isopods…"; Log: "⚠️ Enter The New Count"; Add at the limit: "⭐ The Free Version Keeps 3 Active Colonies: Archive One, Or See Pro In More"; the D9 field matrix |
| Toasts | **Clean**: every save, delete, arrival, view switch and guide link toasts | e.g. "✅ Showing Colonies As Photo Cards", "🗑️ Deleted: … · Order Open Again" |
| Today ✓ and Done, Tend All | **Clean** | The crawl |
| Search | **Clean** | The crawl: Search opens from Colonies, Today, Log and Money |
| List / Photo Cards | Choice kept in `isopod/view` across a restart. An older build's "tiles" shows Photo Cards, "list" shows List, nothing stored shows List | `r11L-hunt` S4. Upgrade defaults are part U's |
| List / Photo Cards rows | **What they show: new finding 3** | `r11L-hunt` S1 |
| Money | Tiles and See All Money agree on In, Spent and Net, including fees, a trade, a $0 gift and an open or cancelled order (In $50, Spent $69, Net −$19) | `r11L-hunt` S3 |
| Money's count lines and ‹ | New findings 4 and 5 | `r11L-hunt` S3, S7 |
| The colony page, More and the ⋮ menu (Colony Tools) | **Clean**: every row opens its screen | The crawl, `r11L-detail` |
| Empty states | **Clean**: first run "Welcome To Leaflitter", "No Money Logged Yet", "Nothing Logged Yet", no NaN anywhere | The crawl, `r8L-hunt` |
| Pro and the free limit (3 colonies) | **Held** on the new look: Add refused at 3, More shows "3 of 3 free colonies used", the Pro sheet lists the plans | `r11L-hunt` S6; repo tests 950s on both boots |
| Backup, Restore and Hand Over | **Clean**. Restore warns as R10 does, with Replace Everything and the sheet | `r11L-blockers` 1c, `d9L-restore`, `r7L-restore` |
| Available List, orders and sales | **Clean** | `d9L-fields` (identical), the crawl |
| Sitter sheet and trips | **Clean** on both boots, apart from the R10 L5 shape | `r9L-sitter-old`, `r9L-trip-maint`, `r7L-trip` in `out-kit/` |

## New findings, worst first

### 1. BROKEN (owner's rule, release blocker): a counted purchase can be renamed to another line through a Category change, and its How Many then counts more of that line into the bin
- **Repro:**
  - `repro/r11L-blockers.js` sections 1d and 1f (`out/r11L-blockers-kit.txt`, `out/r11L-blockers.txt`,
    `out/r11L-blockers-594b96e.txt`);
  - `repro/r11L-dash.js` (`out/r11L-dash.txt`).
- **Steps** (app or dashboard):
  1. Dairy Cow, count 40.
  2. 🧾 Purchase: For Which Bin Dairy Cow, Category Isopods, What "Starter Culture", How Many 10, $30, no online order. Save.
     Toast: "✅ Logged: … Bought 10 · $30 · Starter Culture · Count Now 50".
  3. Edit Entry on it: set Category to Supplies and What to "Cubaris" in one save. Toast: "✅ Saved: Dec 21 · Dairy Cow ·
     Bought 10 · $30 · Cubaris". The same works with Other + "Orange Dairy Cow", or with Category first and What in a second
     save.
  4. Edit Entry again: How Many 30.
- **Expected:** one of these:
  - step 3 refused, as with Category Isopods kept: "⚠️ Lines Stay Separate: Cubaris Can't Go Into Dairy Cow", and as an open
    order is now refused: "Stays In Isopods";
  - or step 4 counts nothing, because the entry is no longer isopods;
  - and in any case `lineIssues`, the sync check and Restore name it.
- **Actual:**
  - Step 4: "✅ Saved: Dec 21 · Dairy Cow · Bought 30 · $30 · Cubaris · Dairy Cow Count Now 70". That is 20 more animals
    recorded as "Cubaris" counted into Dairy Cow. The dashboard is the same (50 → 70).
  - `lineIssues` is `[]`, and this phone's backup Restore warns nothing.
  - The entry keeps `fx.count`, so every reader still counts it.
  - Control: a Supplies "Cork Bark" purchase that was never counted, How Many → 30, leaves the count at 40.
- **Where:**
  - `cards/isopod-room-card.js:242-245`: `isoBuy` = `isoCat(d.cat) || isoOrder`, so an entry that was counted (`old.fx.count`)
    gets neither the "stays in Isopods" refusal nor `_whatCheck` once its Category isn't Isopods.
  - `app/www/isopodlogic.js:163` (`buyCounts`): it counts any Category that has `fx.count`.
  - `apps/isopod/src/isoapp.js:231` (`lineIssues`): it reads Bought entries of Isopods, or arrived orders, only.
- **Fix suggestion:** treat a counted Bought (`buyCounts(old)`) like an open order. Either it stays in Isopods, or it runs the
  line check whatever its Category. And let `lineIssues` include `fx.count` entries.
- **Same on 594b96e**, so not a regression. It is the counted-purchase sibling of R10 blocker 2.

### 2. BROKEN (regression, accessibility, release blocker under the R11 rule): on the new colony page, focus is lost after a redraw
- **Repro:** `repro/r11L-focus.js`.
  - `out/r11L-focus-594b96e.txt` (594b96e), `out/r11L-focus.txt` (c1ebc77 on iso-boot), `out/r11L-focus-kit.txt` (the new
    look).
  - The repo's own test1368 fails on the kit boot (`out/tests-kit/test1368.txt`).
- **Steps:**
  1. Add a colony "Mystery Isopods" and open it.
  2. Start the New Arrival Checklist.
  3. Focus its first step and tap it.
  4. Also: focus the Misted + Fed quick action and tap it.
- **Expected:** focus stays on the step, or the button, after the page redraws, as on 594b96e ("focus on BUTTON
  data-nacstep=0"; "focus now BUTTON 💧 Misted + Fed").
- **Actual:** on the new look `shadowRoot.activeElement` is null after both taps. A TalkBack or keyboard user lands back at
  the top. The step is still ticked and "✅ Logged: Dec 24 · Mystery Isopods · Misted & Fed" toasts.
- **Where:** `apps/isopod/src/isolayout.js:754-840`.
  - `kitDetail` rebuilds the hero and pills.
  - `kitTiles` and `kitTabs` move the card's nodes into `.k-dpanel`s with `appendChild` after each draw. That is after the
    card's `_focusBack` (`cards/shared.js` `_restore`) has put focus back, and moving a focused node blurs it.
- **Fix suggestion:** focus the same key again after `kitTabs`.
- Real focus in a browser: covered by the build session.

### 3. BROKEN (regression, display, release blocker under the R11 rule): the main colony list on the new look drops flags the R10 tiles showed
- **Repro:** `repro/r11L-hunt.js` S1 (`out/r11L-hunt.txt`).
- **Steps:** colonies with a problem ("Grain Mites: on the lid"), a quarantine, an open order, mancae Dec 20, a springtail
  culture, protein overdue. Look at Colonies in List, then in Photo Cards.
- **Expected:** each colony's row says what its R10 tile said ("🌿 Tended | About 30 · 🍤 Protein Overdue · 🦴 Calcium
  Overdue · ⚠️ Grain Mites").
- **Actual:**
  - **List:** "Tended · Protein Overdue · Calcium Overdue". The problem is gone, and so is mancae ("👶 Dec 20"). The row's dot
    stays green for a colony with mites.
  - **Photo Cards:** only "Tended" or "Needs Tending" on every card. Problem, quarantine ("26 Days Left"), On Order,
    Springtails, Protein Due and Overdue are all gone.
  - The stats strip still says "1 Problem", and Today lists it. The main list no longer says which colony has it.
- **Where:** `apps/isopod/src/isolayout.js`:
  - `kRowBin` keeps only flags matching `/Due|Overdue|Quarantine|Springtails|On Order|No Count|\d+×/` or `/^[A-Z].*:/`, and
    a problem is written without its ":" part (`isopod-room-card.js:2011`);
  - `kCardBin` shows `x.stat` only;
  - `kBin` sets the dot from Overdue or due only.

### 4. CONFUSING (two readers): Money's kit tiles count a trade as a Sale and a sale's fee as a Purchase
- **Repro:** `repro/r11L-hunt.js` S3, second part.
- **Steps:** December only. A sale of $50 with a $6.50 fee, and a trade. Open Money.
- **Actual:**
  - The kit tiles say "$50 In · 2 Sales" and "$6.50 Spent · 1 Purchase".
  - See All Money says "1 Sale · 1 Trade" and lists no purchase.
  - Amounts agree. Only the count lines don't.
- **Where:**
  - `apps/shared/appkit.js:509-513` (`sums` counts every `in` entry as a sale and every out entry, fees included, as a
    purchase);
  - `apps/isopod/src/isolayout.js:455-456` (the fee is pushed as its own out entry).

### 5. POLISH: Money's ‹ month switcher has no first month
- **Repro:** `r11L-hunt.js` S7.
- **Actual:** with the earliest entry in Nov 2026, 40 taps on ‹ reach "August 2023" and ‹ is still on, over empty $0 months.
  The card's own Money stops at the month of the first entry (AGENTS.md, `MONEY.first`).
- **Where:** `apps/shared/appkit.js:526` (`monthNav`, only the › end is limited). Siphon and Corkbark share it.

### 6. POLISH: the Log page's filter chips leave some events out
- **Repro:** `r11L-hunt.js` S5.
- **Actual:**
  - Arrived, Treatment, Selected and Note are under no chip but All.
  - Counts holds Mancae Spotted (which moves no count) but not Sold, Traded, Loss, Bought or Arrived (which do).
- **Where:** `apps/isopod/src/isolayout.js:56` `LOGF`.

### 7. POLISH: Money's Latest shows a trade as "+$0"
- **Repro:** `r11L-hunt.js` S3: "Dairy Cow · Dec 21 · Traded · Kim +$0".
- **Actual:** the older Latest and See All Money say "Trade".
- **Where:** `isolayout.js:455` (`amt` = price) and `appkit.js` `latestRows`.

## Cases by class

**Competing inputs**
- **New:** Category against a counted entry's How Many (finding 1).
- **Clean:**
  - Category and What on an open order, in one save or two;
  - an arrived order edited, then reopened;
  - Bin changes;
  - Restore against Arrived;
  - Maintenance Days against trips;
  - the Available List boxes (D9 matrix identical).

**Two readers for one value**
- **New:** the kit Money counts against See All Money (finding 4); the list row against the tile (finding 3).
- **Clean:**
  - the kit Log day headings read every R9 date shape as See All Money and Today do: "12/19/26", "2026-12-19T10:00:00",
    "Dec 19", "19 December 2026" and "2026.12.19" all fall under "Dec 19"; "2026-02-30" and "sometime" fall under Undated;
  - kit Money In, Spent and Net against See All Money;
  - the Due First colors on the new page.
- **Still open:** R10 L4 and L5.

**Saves that change what wasn't touched**
- **New:** none.
- **Clean:**
  - 28 Note-only and Date-only saves on the R10 blocker shapes;
  - every no-change repro, on iso-boot and on the new look.

**Junk that gets through**
- **New:** none.
- **Still open:** R10 L3 (Restore keeps a Category no form takes).

## Notes for the main session (not findings)
- **Live HA YAML:** the order rule needs the same check in the live `script.isopod_log` (R10 prompt). The counted-purchase
  route (finding 1) is Edit Entry and the card only, so the YAML isn't needed for it.
- **The repo's tests never boot Leaflitter with the kit in jsdom.** `repro/kithook.js` runs any of them on the new look
  unchanged, and that is how test1368 caught finding 2. A kit variant of `test/iso-boot.js` in the runner would catch the
  next one.
- **Memory:** nothing new worth saving.
- **Clean-up:** the 594b96e worktree under OUT was removed at the end.

Release blockers:
1. A counted purchase (Isopods "Starter Culture" into Dairy Cow) can be moved to Supplies or Other and renamed "Cubaris" or
   "Orange Dairy Cow" in Edit Entry. Its How Many then counts more of that line into the bin (50 → 70), and nothing warns.
   This happens on the app and on the dashboard, and the same on 594b96e (finding 1; `isopod-room-card.js:242-245`,
   `isopodlogic.js:163`, `isoapp.js:231`).
2. Regression: on the new colony page, focus is lost after a redraw (a checklist step, the Misted + Fed pill). It stayed on
   594b96e, and test1368 fails on the kit boot (finding 2; `isolayout.js:754-840`).
3. Regression: the new colony list drops a colony's problem and mancae, and Photo Cards drop every flag the R10 tiles showed
   (finding 3; `isolayout.js:310-318` `kRowBin` / `kCardBin`).

Leaflitter to Apple (TestFlight and App Review): NO-GO.
- Blocker 1 breaks the owner's hard rule in a count through the app's own Purchase and Edit Entry, in three saves, with
  nothing flagging it afterwards.
- Blockers 2 and 3 are small regressions on the new look, but the R11 rule counts them.
- Both R10 blockers are fixed. 0 errors in 298 taps, and every old repro holds on the new look.
- Not checked here: real screens, the live HA scripts, real upgrades.

Leaflitter to Google Play closed test: NO-GO, for the same reasons (one shared build).
- With finding 1 fixed (a few lines in `_commitEdit` and `lineIssues`), and 2 and 3 fixed or accepted by the owner, my part
  would call both GO.

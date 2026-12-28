Report for R12 part C
Commit tested: 9ed1663

Part C covers Corkbark (apps/reptile) and the Reptiles dashboard card (cards/reptile-room-card.js). It is a short go/no-go
that re-checks the R11 fixes. There was no fresh walk and no broad hunt.

**How I tested**
- Corkbark ran in jsdom on the R11 part C boot (`repro/lib.js`). It loads index.html's scripts in order, the shared kit
  `appkit.js` included (configure.js copies it in).
- The card ran on the R11 card rig (`repro/card-rig.js`).
- The repo's Corkbark rig now loads the kit too: test/reptile-app-rig.js:20 throws if `APPKIT` is missing (test3602 ok).
- Every R11 part C repro was copied from reports/2026-12-28-R11/partC/repro into `repro/`. The only change is the
  default REPO, now /root/w/r12wC.
- `REPO=<checkout> sh repro/run-all-r12.sh` runs everything, one process at a time (about 11 minutes).
- `out/r11-vs-r12.list` and `out/r11-vs-r12.diff` compare every output with R11's run on c1ebc77.
- Two new repros are in `repro/r12/`.
- I ran 16 repo tests, all exit 0 (`out/tests.txt`):
  - test3640-3647, the Corkbark R11 fixes;
  - test3601-3608, the kit and rigs.
- I didn't change any file in WT. `git status` is clean.

**Covered by the build session:** rendering, screen pictures, tap targets, 2× text, overlap with + Log's band, the
detail-tab row and share-chip wrap in pixels, and axe in Chromium. I read colors, sizes and the tab and chip rules from
the cascade, by script and by hand. jsdom's getComputedStyle ignores specificity.

**Not run here:**
- an iPhone WebView, so I read iPhone Text Size and the window color from CapacitorView.swift;
- StoreKit purchases;
- the live Home Assistant scripts.

## Release blockers

None. Every output that worked on c1ebc77 still works on this build. The only output differences are the R11 fixes and
wording that changed on purpose (below).

R11 blocker 7 (C 1): on a Pet Sitter trip, the tiles said "7d Late". **Fixed.**
- `repro/r11/r11-tiles.js` is also my confirm/C file (`confirm/C/r11-tiles.txt`). It now gives:
  - on the trip, Rex's Feeding tile says "With The Sitter" with class `k-tile`, not colored;
  - the frog's Misting and Gear tiles say "With The Sitter";
  - with no trip, the tiles say "Overdue 7d", "Overdue 5d" and "Overdue 4d" in red.
- No tile says "Nd Late" (out/r11-tiles.txt).

## R11 repros, output by output (out/r11-vs-r12.list: 51 the same, 20 differ, 1 new)
- **The same as R11, byte for byte:** the d9 set (c1-fields and c1-table 0 FAIL), r6-*, r7-card / ckedit / corkbark /
  import / sitter, confirm/css, r8-* other than r8-duefirst, every r9-*, r10-gear / makeanimals / samples, d5 (other than
  docs and fresh-screens), and the card.
- **The D5 FAIL lines are the same 4 old ones as in R11:** d5-feed ×2, d5-limit and d5-dupid.
- **Wording changed on purpose (R11 #14):** the tiles now say "Overdue Nd", not "Nd Late". This shows in:
  - d9/c2-old and d9/c7-comma;
  - r7-script;
  - d5-docs and d5-fresh-screens;
  - the c2-old widget stamp.
- **Changed by the R10 / R11 fixes (AGENTS.md :320):**
  - r7-duefirst and r8-duefirst: Misting and Calcium due later in the trip now say "With The Sitter", where they said
    "Due In 1d" / "Due In 3d". A UVB bulb due after the trip keeps "Due In 17d", as R8 #13 says.
  - r11-sitter-new: on Dec 27 of the trip, Thermostat (due Dec 31) says "With The Sitter", not "Due In 4d". **R10 #14 is
    fixed.**
  - r10-misc, r10-oldlong and r10-script: an Every-only change on a 70-character gear name now saves ("✅ Saved Rex",
    stored every 90) in Corkbark, card use_logic and the script copy. **R10 #12 is fixed.**
  - r10-temps: "30-36" reads 86–97°F and "24-27 (75-80°F)" reads 75–81°F, where both read as °F before. **R10 #11 is
    fixed.**
  - r11-blue: for a "Logged, No Schedule" animal 20 days in blue, the card says status none, "Last Fed 30d Ago", with no
    alert, as Corkbark does.
  - r11-fsect: the collapsed section now opens.
  - r11-cascade: every rule of styles.css parses ("left out: none"), so r8-cascade runs again (`out/r8-cascade.txt`).
  - r11-hunt and r11-walk "Month ←": with money in December only, ‹ is now disabled and the page stays on December. This is
    R11 #14's "Money's ‹ stops at the first month with money" (test3607).
  - The walk's other 222 steps give the same toasts, errors and stored changes as R11. The only other differences are new
    local ids. Real taps are the same as R11's, with 51 synthetic both times.

## R11 findings (Corkbark parts)

| R11 finding | Now | Evidence |
|---|---|---|
| 9: store kit notes | **Fixed.** Stale "Before Submitting" items cleared; the privacy page's On An iPhone section is live (site/reptile-privacy.html:74). | store/ios-corkbark/listing.md:30-31, :170-174 |
| 9: App Store screenshots | **Still open, as the kit says.** "Plan, Not Made Yet"; App Review needs them, TestFlight doesn't. The plan's reason ("the look is being redone on the claude/kit-* branches") is stale now that the look is on main. The kit's own "check the store build once more for Google Play / Android" step is still to do. I didn't do it. | store/ios-corkbark/screenshots.md:1-5 |
| 12: refusal in a collapsed section | **Fixed.** Feeds Every "abc" with Feeding collapsed, and a blank Name with Basics collapsed: the section opens and the box has focus. | out/r11-fsect-new.txt; rapp.js:1519-1520; test3642 |
| 12: In Blue for "Logged, No Schedule" | **Fixed.** The card reads feedMode "log" as never due: no safety net, no late (card :234, :256). | out/r11-blue.txt line 18; test3643 |
| 13: iPhone Text Size | **Fixed, by reading.** CapacitorView.swift sets `webkitTextSizeAdjust` to 88-150% from the phone's Text Size, on load and on a change, and fires `resize`. rapp.js:2840 refits text and nav on resize. Not run (no iPhone). | apps/reptile/ios/App/App/CapacitorView.swift:30-64 (textPercent :53); test3646 |
| 13: delete-button reds | **Fixed as asked**: `--k-late`, with no reds of their own. But Delete's text contrast dropped (new finding 1). | styles.css:112-113 |
| 13: #161310 behind the page | **Fixed.** The window is #06140a (= --k-bg), as in capacitor.config.json and theme-color. No #161310 is left under apps/reptile. | CapacitorView.swift:16 |
| 13: `.k-fabband` inside `.fab { }` | **Fixed.** It is its own rule at styles.css:49, and every rule parses. Band z 24 sits under + Log (25), the nav (30) and sheets (50); it has no overlap with the bar (20) at the top. | out/r11-cascade.txt line 1 |
| 14: "Nd Late" vs "Overdue Nd" | **Fixed.** Every tile state (out/r12-tiles.txt, 0 FAIL) | rapp.js:690, :694 |
| 14: draw speed (estimate) | **Mostly fixed.** One kit pass per draw (test3647). | out/r11-perf-new.txt |

Draw speed, jsdom with 150 animals and 3,000 entries (out/r11-perf-new.txt). These are jsdom times on a shared 4-CPU box,
not a phone's; the build session's phone checks are the real measure.

| | R12 | R11 (c1ebc77) | R10 (594b96e) |
|---|---|---|---|
| Boot | 618 ms | 806 ms | 508 ms |
| Today | 401 ms | 738 ms | 342 ms |
| Animals | 136 ms | 249 ms | 87 ms |
| ✓ Fed | 184 ms | 315 ms | 185 ms |

R10 findings 15 and 16 (the script copy, POLISH leftovers): unchanged, still open (r10-script, r10-misc, r10-gear: the
same as R11 apart from the gear-name lines above).

## The quick pass over what the fixes touched

**Trip tiles and the animal page tiles in every state: clean.**
- `REPO=<checkout> node repro/r12/r12-tiles.js` (out/r12-tiles.txt): 124 ok, 0 FAIL.
- It covers a snake and a frog. The frog shows the Misting and Gear tiles.
- **With no trip:** Due Today (amber), Tomorrow, In 3d, Overdue 5d (red), never fed (Overdue 715d), In Blue, Paused
  (brumating) and "3 Weeks Ago" (Logged, No Schedule).
- **A trip that starts later:** still Overdue, in red.
- **On the trip, a job due now or later in the trip:** "With The Sitter", not colored, the same as the hero and the rows.
- **On the trip, a job due on the Back day or after:** "In 6d", "In 7d" or "In 12d", the same as the rows.
- **A skipped animal, or "I'm Back" pressed early:** the normal Overdue lines.
- **Back Dec 31:** Overdue 1d counts from Back day, the same as the hero ("Feed Overdue Since Yesterday") and the Welcome Back
  card.
- **The Back day itself:** Due Today.

**Detail tabs on one row (appkit.js:320), read by the cascade: clean.**
- Corkbark's tabs are `<div class="tabs k-tabs">`. The kit's new `@media (max-width: 440px)` rule gives them 6px side
  padding.
- **Estimate**, since there's no layout here:
  - Overview, Growth, History, Photos and Details at 14px / 600 come to about 276px. With 6px padding that is about
    336px, inside the 396px a 412px phone gives the row. That holds up to about 122% text.
  - Past that, Corkbark's own `.bigtext` (rapp.js:2824, on when innerWidth / rem < 21, about 123% on 412px) takes over.
    `.bigtext .tabs button` (0,2,1) outranks the kit's media rule (0,1,1), so padding goes back to 12px and the row wraps.
    That is the "big text still gets a second row" the fix intends. There is no gap between the two ranges.
- The pixels are covered by the build session.

**Share chips wrapping: clean, and not touched by the fix.**
- The fix is Siphon's `.shchips > .segb` (cards/applayout.js:391).
- Corkbark's Share sheet uses `.fchips` buttons (rapp.js:891-896). The kit makes them `k-chip`, with white-space normal and
  max-width 100% (appkit.js:160), or `k-btn sec k-wrap` when long.
- Corkbark's own `.fchips button` and `.qb` set no nowrap. They wrapped on R11 too.

## Findings

### 1. POLISH (accessibility, new in this build from the R11 #13 fix): Delete buttons' text is 3.72:1, below AA
- **Repro:** `REPO=<checkout> node repro/r12/r12-delete-contrast.js` (out/r12-delete-contrast.txt). It reads styles.css
  and the kit's CSS by specificity and order.
- **Steps:**
  1. Edit Rex.
  2. Look at "Delete Rex". The same holds for Delete on a supply, a bulb and a photo.
- **Expected:** at least 4.5:1, as on c1ebc77 (#ffb4a8 on #3a1d1a, 9.01:1).
- **Actual:**
  - `.k-btn.btn.danger` (0,3,0) beats the kit's `.k-btn.sec` (0,2,0).
  - Its text is #dc664d (--k-late) on #173822 (--k-surface-3). That is 3.72:1 for 16px / 600 text.
  - The armed "Tap Again" state is #1a0703 on #dc664d, 5.63:1, which passes.
- **Where:** apps/reptile/www/styles.css:112.
- **Fix idea:** a lighter red for the text only, or the armed look's dark-on-red.
- **Reach:** display only. The button still works. Whether axe in the build session flags it depends on whether its pass
  opens a sheet with a Delete button.

### 2. POLISH (store kit): the screenshot plan's reason is stale
- **Where:** store/ios-corkbark/screenshots.md:3 says the screenshots wait for the look on the claude/kit-* branches. The
  look is now on main.
- **Still to make:** the screenshots (App Review needs them; TestFlight doesn't) and the kit's "Google Play / Android"
  check. Both are listed as to do.

Release blockers: none

Corkbark to Google Play (closed test): GO. Every R11 part C repro and the blocker 7 confirmation pass, and the whole walk
matches c1ebc77 step for step. The only open items are display POLISH (finding 1) and the R10 leftovers 15-16.

Corkbark to Apple (TestFlight): GO, on the same evidence. For App Review, the screenshots aren't made yet (finding 2,
R11 #9). I couldn't check the iPhone WebView (Text Size, read from the code only) or StoreKit purchases.

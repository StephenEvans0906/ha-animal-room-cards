Report for R11 part S
Commit tested: c1ebc77

Scope: Siphon (app/www) and the Fish Room dashboard card (cards/animal-room-cards.js, applayout.js, calculators.js, shared.js), on the new shared look (apps/shared/appkit.js).
1. Every Siphon repro from D9 through R10 re-run on this commit (R10 part S's 65 runs, which carry D9–R9 and part U's Siphon sync repros, plus R10's own r10s-* repros). The R10 findings I own (combined 8, 9, 10, 13, 15, 16) marked fixed, still broken or changed on purpose.
2. The four classes hunted again, aimed at what changed since 594b96e. For Siphon that is app/www/app.js, index.html, cards/applayout.js (+355 lines) and the kit. animal-room-cards.js, calculators.js, fishlogic.js and the importer are unchanged since 594b96e.
3. Every Siphon flow walked in jsdom on the new look, with the whole app booted the way a phone loads it. The same walk ran on 594b96e to compare.

How it ran:
- `repro/s-boot.js` loads every `<script>` of app/www/index.html in its order, `card/appkit.js` included. test/app-boot.js, which the repo's 93 jsdom app tests use, leaves the kit out (finding 3).
- Shells:
  - `REPO=<checkout> sh repro/run-all-r11.sh`: every R10 part S repro (about 23 minutes);
  - `sh repro/run-new-r11.sh`: the new walk and the r11s-* repros (about 4 minutes);
  - `sh repro/kit-suite.sh`: the 93 app-boot tests with and without the kit (about 11 minutes).
- Single scripts run as `REPO=<checkout> node repro/<file>.js`. Output is in `out/`. Files ending `-on-594b96e` came from a 594b96e worktree with `NOKIT=1`; I removed that worktree at the end.
- WT is unchanged (`git status` clean). The 30 existing Siphon tests R10 listed all pass (`out/existing-tests.txt`).

## Release blockers

### 1. BROKEN (blocker, Android and iPhone): Today breaks whenever nothing is due today, and takes the Log tab and the Tanks screen down with it
**Class:** new-look code that only runs with the kit loaded.

**Repro:** `REPO=<checkout> node repro/r11s-today-empty.js` (`out/r11s-today-empty.txt`) and `repro/r11s-today-after.js` (`out/r11s-today-after.txt`).

**Steps:**
1. Have one tank with nothing due today and nothing logged today. Three ordinary cases:
   - A: a water change every 30 days, done Dec 20;
   - B: a tank with no schedule;
   - C: due in 2 days.
2. Tap Today.

**Expected (594b96e, and this build without the kit):** Today shows "All Caught Up", "Nothing Scheduled Yet" or "Nothing Due Today" with Upcoming.

**Actual (this build with the kit, as on a phone):**
- Every tap throws `TypeError: K.empty is not a function`.
- The Today tab never opens. The screen stays on "Siphon: Tanks", with Tanks still marked selected.
- **The Log tab can't be opened either.** It switches through Today first (app.js:472).
- **The Tanks screen left showing stops working.** The card's tab is now "today", so every redraw throws again. Tapping a tank opens nothing, and + Log opens nothing (`r11s-today-after.txt` steps 1–2). Only tapping the Tanks tab recovers.
- Case D, something due today, works. So does any day once something was logged that day.
- **Who meets it:** every keeper who is all caught up. It also happens from the Today widget's header (app.js:1440).

**Where:**
- cards/applayout.js:690: `K = !!W.APPKIT` makes K a boolean.
- The same function then calls `K.empty(...)` at :731, :732 and :735. logHtml (:671) and the other kit paths use `const K = W.APPKIT`.

**Fix check:** with only that word changed (`K = W.APPKIT`, in a scratch copy, since removed):
- all four cases pass;
- the full flow walk passes with 0 ✗ (`out/s-walk-with-onechange-fix.txt`).

**Why the tests missed it:** finding 3. With the kit loaded, test800 fails on this same error.

### 2. BROKEN (blocker for iPhone 1.0.2 only, iOS 16.0–16.3): the kit's styles are lost inside the card where the WebView has no adoptedStyleSheets
**Class:** an older-WebView fallback that a redraw undoes.

**Repro:** `REPO=<checkout> node repro/r11s-kit-style-fallback.js` (`out/r11s-kit-style-fallback.txt`). jsdom has no adoptedStyleSheets, so it takes the same fallback.

**Actual:**
- `APPKIT.mount(card.shadowRoot)` falls back to a `<style data-appkit>` at the end of the card's shadow root (apps/shared/appkit.js:452-456). app.js calls it at :203.
- The card's next draw replaces its shadow root's HTML (animal-room-cards.js:6284), so the style is gone at once: 0 kit `<style>` in the card after start and after every draw.
- `mount()` never adds it again: it keeps a WeakSet and answers `mounted: true`.
- The page's own kit style in `<head>` stays. So the tab bar keeps the kit look, but every kit part inside the card has no kit CSS: `.k-hero`, `.k-tiles`, `.k-row`, `.k-pcard`, `.k-empty`, `.k-sheet`, `.k-kv`, the Money tiles, and so on.

**Who meets it:**
- Siphon's iPhone build allows iOS 16.0 (app/ios/scripts/project.rb:13, `IPHONEOS_DEPLOYMENT_TARGET 16.0`).
- WebKit added adoptedStyleSheets in Safari 16.4 (my knowledge; I didn't run WebKit). So iPhones on iOS 16.0–16.3 take this fallback.
- Android's WebView has had adoptedStyleSheets since Chrome 73, so Android isn't affected.

**What I couldn't check:** how it looks. No WebKit runs here, and the build session's iPhone checks use a current simulator. It worked on R10's look, which had no kit.

**Expected:** the kit's styles in the card on every iOS the build allows. Either raise the minimum to iOS 16.4, or have the fallback style survive a redraw (for example, mount it again after the card draws).

## R10 re-check (Siphon findings) and every earlier repro

| R10 finding (combined # / part #) | Now | Evidence |
|---|---|---|
| 8 / S2: Edit Entry refuses any save on a Treatment kept with Days "7 days"; text inches, gallons and amounts drop out of the summary ("Prime ·  mL") | **Still broken**, output identical to R10 | `out/r10s-summary-kept*.txt` |
| 9 / S1, S3: a gear swap (or a rename onto a removed piece) logs a Filter Clean nobody did; a dose renamed onto a removed dose merges (two saves) or keeps the wrong history (one save) | **Still broken**: "Logged: Right Cleaned (Dec 18)", G1–G5 identical | `out/r10s-rename-gone*.txt` |
| 10 / S4: importer, a % cell of "yes", text or "10 gal" plus gallons makes two water changes; "N Values Left Out" heading | **Still broken**: "8 Water Changes" from 5 rows | `out/r10s-import-compete2.txt` |
| 13 / S5: rename "Copper" and add a new "Copper" in one save is refused; "Iron" and "Iron!" too | **Still broken**: "⚠️ Copper Is Listed Twice", "⚠️ Iron! Is Listed Twice" | `out/r10s-custom-onesave*.txt` |
| 15 / S6: the sync and the card keep -5 gal, "500 in", 99,999,999 gal, -40 mL, pH -3, 500°F, 2.5 fish, a gear Last in 2099; ranges 10× the forms' | **Still broken**, identical | `out/r10s-sync-ranges.txt` |
| 15 / S7: `fish_tank_update` takes a trip id another tank uses, and a 1,000-character dose name | **Still broken**: Beta's `trip1` is stored, "→ OK" | `out/r10s-voice-r10.txt` |
| 16 / S8: dose rows saved twice by R8 both show the first row's schedule | **Still broken**: both "Every 3 Days" | `out/r10s-dose-twice-old*.txt` |
| 16 / U (sitter.js, shared): a trip saved "12-22-2026" or "12.22.2026" is no trip | **Still open in Siphon too**: ARC.oldDate and the sitter's dayOf read "12-28-2026" and "28/12/2026" as nothing | `out/r10s-olddate.txt` |

The R10 commit log (`594b96e..HEAD`) has no Siphon logic change, so none of these was changed on purpose.

**Every earlier repro gives the same output as on R10 (diff 0)**, so every D9–R9 finding R10 called fixed stays fixed. That covers:
- the d9s-*, r6s-*, r7s-*, r8s-* and r9s-* repros, app and dashboard;
- the four form fuzzers (log, edit, several, money);
- r8s-cascade;
- part U's sip-clean-table.

Two harness notes:
- **sip-sync-clean:** its rows moved by one day only because the dashboard half reads the real date (R10 noted the same harness drift).
- **css-cascade:** only its line numbers moved; 0 FAIL.

**The Due First colors and size, with the kit's CSS:** I ran part U's resolver on the Siphon app with the kit loaded (`out/u-css-cascade-with-kit.txt`, 0 FAIL). jsdom drops the kit style from the card (blocker 2), so I also read the kit's own rules by hand:
- `.k-kv > :last-child:not(:first-child)` is (0,3,0). It sets the outer span to ink at weight 600.
- The due line is a span inside that one, with its own rules: `.kv span.duebig` (0,2,1) for 700, 1.1em and inherit, and `….warnc` / `….neg` (0,3,1).
- So in Chromium the colors and the 700 weight stay as R10 measured.

## The flow walk on the new look (`repro/s-walk.js`, `out/s-walk.txt`; 594b96e in `out/s-walk-on-594b96e.txt`)

Each flow taps the app's own buttons. Data is read from the phone's files after each step.
- **Empty states** (no tanks: the welcome on every tab; one tank with nothing logged: Tanks, Log, Money, the tank page's four tabs): fine, **apart from Today: blocker 1**.
  - Explore With A Sample Tank adds one tank ("✅ Sample Tank Added…").
  - Money's empty state's Purchase opens the form.
- **Add A Tank:**
  - Save with no name: "⚠️ Give It A Name", nothing saved;
  - ✕ saves nothing;
  - Save: "✅ Added Test Tank".
- **Free limit, 3 tanks:** the fourth Add A Tank shows the Pro sheet ("Siphon Free covers 3 tanks…"); 3 tanks are saved.
- **Pro locks (Free):**
  - Money Last Year: "Totals before 2026 come with Siphon Pro", no tiles;
  - Last Month stays free;
  - Tank Journal opens the Pro sheet;
  - Today's "Log These From Here With Siphon Pro" opens the Pro sheet, the same as on 594b96e.
- **Every Log kind** through + Log (Water Change, Top Off, Fed, Test, Filter, Trim, Treat, Health, Dosed, Note, Livestock, Loss, Purchase, Sale):
  - each required field's message ("⚠️ Enter The Percent Changed", "⚠️ Enter At Least One Test Result", "⚠️ Type The Medicine", "⚠️ Pick A Symptom Or Say What You See", "⚠️ Type The Product", "⚠️ Type The Note First", "⚠️ Enter How Many", "⚠️ Choose What You Bought", "⚠️ Choose What You Sold");
  - then one entry, a "✅ Logged: …" toast, and Undo from the toast taking it back.
- **Tank page quick buttons** (Fed, 30%, Top Off, Top Off 1 In, Cleaned gear, Test, Filter, Dosed, Treat): one entry each.
- **Edit Entry** (from the Log tab):
  - Save with no change: "No Changes", nothing written;
  - Cancel writes nothing;
  - a note saves;
  - 500% is refused "⚠️ Percent Must Be 1 To 100";
  - ✕ arms "Tap Again To Delete …" and the second tap deletes. There's no Undo on a delete, as on R10: the tap twice is the confirm.
- **Edit Tank:**
  - Save with no change: "No Changes";
  - ✕ after a change asks "⚠️ Not saved yet. Tap again to discard" and writes nothing;
  - a volume change saves.
- **Today** (with things due):
  - Done arms "Tap Again To Log", then logs one entry, listed under Done Today;
  - Undo works;
  - a group's Log All logs both tanks.
  - The new Tanks header strip (Due Today / Overdue) agrees with Today and its badge, also during a Whole Room trip (`out/r11s-strip-trip.txt`).
- **The Log tab (new):**
  - 60 rows, then "Show More (17 Older)" shows the rest;
  - the chips (All / Water / Tests / Livestock / Money) filter and say aria-pressed;
  - newest first, with day headings;
  - Several Tanks logs one water change per tank.
- **Search** from Tanks, Today, Log and Money finds "Ember".
- **List / Photo Cards:** "✅ Showing Tanks As Photo Cards / A List", kept in `fishroom/pref.tankView`. Each tank's status is the same in both views.
- **Money:**
  - the kit tiles match MONEY.totals (In $10 · Spent $12.50 · Net −$2.50, with "vs Nov");
  - ‹ to November ($8 Spent), stopping at the first month, › back;
  - the period sheet and This Year;
  - ↩ This Month;
  - a chart bar picks its month;
  - Breakdown by Category, Tank, Item and Who, and a row opening;
  - See All Money opens Transactions;
  - Purchase: empty is refused "⚠️ Say What You Bought", then saves, and Spent becomes $37.49;
  - Sale saves;
  - Money's + Log offers Purchase or Sale.
- **The detail page:**
  - the hero and four tiles;
  - Overview / Water / Livestock / Log;
  - ⋮ (Edit Tank, Share Tank, Move Livestock);
  - every button has a name.
- **The ⋮ menu:** all nine items open their screen.
- **More:** all 13 rows open their screen or sheet, and Back returns.
- **Backup:**
  - Export → Full Backup → Share makes `siphon-backup-2026-12-28.json` ("✅ Shared …");
  - on a fresh phone, Paste Backup → Check Backup ("2 Tanks, 7 Log Entries") → Import restores every tank and entry.
- **Away Dates:**
  - a Back date before Leave: "⚠️ Not Saved: The Back Date Is Before The Leave Date";
  - Cancel;
  - Save: "✅ Away Dates Saved: Jan 5 – Jan 9";
  - Delete arms, then "✅ Trip Deleted".
- **Pet Sitter Sheet:**
  - Save Details: "✅ Sitter Details Saved";
  - Pick All / None;
  - Share PDF: "✅ Shared Pet Sitter Sheet…".
  - Copy As Text can't copy in jsdom (no clipboard).
- **Hand Over:** Siphon has none (only Corkbark's code mentions it).
- **iPhone words:** the whole app booted as iOS (ios.js, `SiphonIOS`) shows no "Google Play", "Play Store", "Android", "Google Drive" or "Google Account" on any tab, More screen, the tank page, the ⋮ menu or the Pro limit (`out/r11s-iphone-words.txt`). The same check on Android finds the expected Play words, so the check works.
- **Names with markup and &** in the kit's own parts (hero, strip, Log rows, Money's Latest, ⋮, + Log chips): no markup, no "&amp;" (`out/r11s-hostile-kit.txt`).
- Compared with 594b96e, every ✓ is the same. The extra ✓ lines cover the new parts (the Log tab, Money's search, the view switch). The only new ✗ is blocker 1.

## Findings (after the blockers), worst first

### 3. CONFUSING (test coverage): the 93 jsdom tests that boot Siphon run it without the kit, so the phone's new-look code paths are only checked in Chromium
**Repro:** `REPO=<checkout> sh repro/kit-suite.sh` (`out/kit-suite.log`, `out/kit-test*-{kit,nokit}.txt`).

**Steps:** run every test that uses test/app-boot.js twice: as it is, and with `apps/shared/appkit.js` loaded first, as index.html loads it.

**Actual:**
- Without the kit: all pass, apart from test1363, which needs Chromium.
- With the kit, 9 fail:
  - test800 on blocker 1's `K.empty` error;
  - the other 8 (511, 513, 515, 517, 710, 1080, 2552, 2851) on markup the kit changes on purpose: the quick buttons moved out of `.tpanel`, the header strip's "0 Overdue" label, kitify's classes in a redraw comparison.
- So Today's empty state, and every other `W.APPKIT ?` branch in applayout.js, never runs in the jsdom suite.

**Expected:** the app tests boot as the phone does (index.html's script list, kit included), or a kit variant of the app-boot tests runs in the suite.

**Where:** test/app-boot.js:29 (the script list has no appkit.js).

### 4. POLISH: a name the user typed that starts with an emoji the kit has an icon for is drawn with the kit's line icon instead
**Repro:** `REPO=<checkout> node repro/r11s-user-emoji.js` (`out/r11s-user-emoji.txt`).

**Steps:** a tank "🌱 Grow Out" and a purchase "📦 Bulk Order".

**Actual:**
- + Log's tank chip shows the kit's leaf icon instead of the user's 🌱.
- Money → Breakdown → Item shows the box icon instead of 📦.
- The emoji stays in a hidden span, so a screen reader reads the name as before.
- Tanks, Today, Log, the tank page and Photo Cards keep the user's emoji.

**Expected:** an item's own emoji is never swapped. appkit.js:593-598 says "An item's own emoji (an animal, a colony) is never one of them".

**Where:** apps/shared/appkit.js:645-652 (kitify: any button's first text). The + Log tank chips come from cards/applayout.js:943.

### 5. POLISH: a log row's ✕ comes back as the plain "✕" character after "Tap Again To Delete" times out
**Repro:** `REPO=<checkout> node repro/r11s-x-reset.js` (`out/r11s-x-reset.txt`).

**Actual:** drawn as the kit's line icon; "Tap Again To Delete" after one tap; 5 seconds later the plain "✕" character, until the next redraw. The name stays right ("Delete Sat, Dec 26 · …").

**Where:**
- cards/shared.js:1974 (`b.textContent = "✕"`).
- kitify turns a ✕ into the icon only for buttons it hasn't kitted yet (apps/shared/appkit.js:621-624).

### 6. POLISH (read in code): the "⚠️ Can't Show This One" row's ✕ has no name with the kit
**Where:**
- cards/shared.js:1639: the fallback delete button has no aria-label.
- kitify swaps its "✕" for an aria-hidden svg (apps/shared/appkit.js:624), so a screen reader gets an unnamed button.

Only an entry that fails to draw gets this row, so I didn't build one. Every other button on every screen walked has a name.

### 7. CONFUSING (iPhone 1.0.2 release prep, not code)
- **The iPhone version is still 1.0.1:** app/ios/scripts/project.rb:13, `MARKETING_VERSION 1.0.1`. Apple refuses a new build under an already-released version, so it must become 1.0.2 before Siphon To TestFlight.
- **What's New doesn't mention the new look:** app/www/whatsnew.json's entry for play 1.0.9 / ios 1.0.2 lists Maintenance Days, Away Dates and Top Off. docs/launch/RELEASES.md:6 says to "lead with the new look".

## Clean
- **Data in the new parts:** the Log tab, the strip, Money's kit tiles and Latest, and the List / Photo Cards switch only read. Every save goes through the card's unchanged forms.
- **No-change saves:** Edit Entry and Edit Tank write nothing. All 1,008 R10 fuzz cases are unchanged.
- **kitify and the app's logic:** it only adds classes, hides leading emoji in spans and replaces a bare ✕. Nothing in the card or app.js reads a button's text to decide what to do (checked by grep: the only text compare, app.js:1016 `pgo` "Import", has no emoji).
- **Tap twice and Android Back still work with the kit:** test514 passes with the kit loaded.
- **cards/shared.js's one change** (a select's shown value trimmed, for Edit Entry): the R10 Edit Entry repros give the same output.

## Covered by the build session (browser only)
- Pixels, layout at 360px and 2× text.
- Nothing under the tab bar, + Log or the toast.
- 48px tap targets.
- The kit's real cascade in Chromium.
- iPhone simulator screens.

jsdom has no layout. Colors and size above come from reading the CSS rules and the resolver, not from pixels.

## Not tested
- **Blocker 2's visual effect:** needs WebKit on iOS 16.0–16.3.
- **Cloud and iCloud backup, phone reminders, widgets and Google Play / App Store billing:** native.
- **Money Breakdown Rename and Sort Tanks' options:** opened, not changed.
- **Restore over existing data (Replace Everything):** only Restore into an empty phone ran.
- **The live Home Assistant YAML scripts:** as in R10, only the JS copy.

Release blockers:
1. Today breaks when nothing is due today (cards/applayout.js:690; Android and iPhone).
2. iPhone 1.0.2 only: the kit's styles are lost inside the card on iOS 16.0–16.3 (apps/shared/appkit.js:452-456 with animal-room-cards.js:6284; minimum iOS 16.0).

**Siphon's beta update (Play, halfway through the closed test): NO-GO.**
- Blocker 1 makes Today, Log and the Tanks screen unusable for any keeper who is caught up.
- It worked on 594b96e. The fix is one word, and with it my whole walk passes (0 ✗), so it becomes GO after that fix and a re-run.

**Siphon iPhone 1.0.2: NO-GO.**
- Blocker 1, as on Android.
- Blocker 2 on iOS 16.0–16.3: raise the minimum iOS to 16.4, or make the fallback survive a redraw.
- The version must become 1.0.2 (finding 7).
- iPhone wording itself is clean.

Corkbark and Leaflitter: not in part S. applayout.js is Siphon's only, but appkit.js's mount() fallback is shared. Parts C and L should check whether their own redraws drop a fallback `<style data-appkit>` on iOS 16.0–16.3.

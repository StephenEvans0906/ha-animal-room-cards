Report for R12 part S
Commit tested: 9ed1663

Scope: Siphon (app/www) and the Fish Room card (cards/animal-room-cards.js, applayout.js, shared.js), plus the shared kit (apps/shared/appkit.js). Logic and data in jsdom, with the kit loaded in every boot. CSS was read by the cascade (selectors, specificity, order), not measured. Browser tests and screen pictures are covered by the build session. WT is unchanged (`git status` clean), and no extra worktree was made.

How to run: `REPO=<checkout> sh repro/run-all-r12.sh`. It takes about 35 minutes. Its three numbered steps can also run one at a time. Outputs are in `out/`. Repros changed from R11:
- `repro/r12s-today-after.js` replaces `r11s-today-after.js`. The R11 script taps the tank list that the broken Today left on screen, so on a fixed build it stops with a null click (`out/r11s-today-after.txt`, exit 1). The copy taps Today's own Log Something and + Log instead.
- `repro/kit-suite-r12.sh` runs the repo's app-boot tests as they are. R11's kit-suite.sh patched app-boot.js to add the kit, and it no longer needs to.
- `repro/run-rest-r12.sh` runs the end of run-all-r10.sh: the edit, several and money fuzzers, and part U's three harnesses. They ran apart so each run stayed under 20 minutes.
- `repro/r12s-kit-redraws.js` is new (below).
- Only the default REPO changed elsewhere.

## Release blockers

None. R11's two Siphon/kit blockers pass. Nothing that worked on c1ebc77 fails now.

### R11 blocker 1 (Today with nothing due): fixed
- `out/r11s-today-empty.txt`: all four cases pass with no error. Today opens, and the Log tab opens after it:
  - A shows "All Caught Up";
  - B shows "All Caught Up", the same as on 594b96e. The case label says "Nothing Scheduled Yet", but the boot's tank update gives the tank a feeding schedule;
  - C shows "Nothing Due Today" with Upcoming;
  - D is the control (something due).
- `out/r12s-today-after.txt`: after Today with nothing due, all of these work with 0 errors:
  - Today's Log Something opens the log sheet;
  - + Log opens;
  - the Tanks tab and the tank page open;
  - Today again after a log.
- The fix is cards/applayout.js:692 (`K = W.APPKIT && typeof W.APPKIT.empty === "function" ? W.APPKIT : null`).
- `out/s-walk.txt`: 0 ✗. It is identical to R11's walk with the one-word fix (`s-walk-with-onechange-fix.txt`), apart from generated ids and timestamps.
- test3600 passes.

### R11 blocker 2 (kit styles lost with no adoptedStyleSheets, iOS 16.0-16.3): fixed (in jsdom)
- **The fix:** apps/shared/appkit.js:460. A MutationObserver on the shadow root puts the fallback `<style data-appkit>` back at the end after every `shadowRoot.innerHTML`. Its callback is a microtask, so the style is back before a paint.
- **R11's repros** (jsdom takes the same fallback):
  - `out/r11s-kit-style-fallback.txt`: 1 kit `<style>` in the card after start and after a redraw, and the tank page's kit rows now have kit rules.
  - Part K's `out/K-kit-fallback.txt` (exit 0): Siphon and Leaflitter shadow roots each keep 1 kit `<style>` after a redraw: "ok: every root that draws kit parts keeps the kit's CSS". `out/K-kit-fallback-impact.txt`: "kit <style> present: true" in both cards.
- **New** `out/r12s-kit-redraws.txt`: across 8 redraws of each card and 4 Leaflitter tab taps there is exactly one kit `<style>`, always the last `<style>` in the root. So the kit's rules come after the card's own, as adopted sheets do. No duplicates and no errors.
- **The cascade in the card now includes the kit:**
  - `out/r8s-cascade-app.txt` differs from R11 only because the kit rules now take part. For example, the plain due line resolves to `--k-ink` from `.k-kv > :last-child:not(:first-child)` (0,3,0).
  - Amber and red still come from `.kv span.duebig.warnc/.neg` (0,3,1), at weight 700. That matches R11's hand reading. 0 FAIL.
- The iOS minimum stays 16.0 on purpose (store/ios/release-1.0.2.md; app/ios/App/App.xcodeproj/project.pbxproj:611).
- **Not checked here:** pixels on real WebKit 16.0-16.3. The build session covers that only if it has a 16.0-16.3 simulator.

## R11 findings (Siphon and kit parts)

| R11 finding | Now | Evidence |
|---|---|---|
| 8. The repo's jsdom rigs don't load the kit | **Fixed** | See below |
| 9. iPhone 1.0.2 release prep | **Fixed for Siphon**. Still open (an owner step, not code): Corkbark's and Leaflitter's App Store screenshots aren't made ("Plan, Not Made Yet", store/ios-corkbark/screenshots.md:1, store/ios-leaflitter/screenshots.md:1). App Review needs them; TestFlight doesn't. | See below |
| 13. Look polish (Siphon and kit parts) | **Fixed, apart from one POLISH item** | See below |
| 14. Other polish (Siphon and kit parts) | **All fixed** | See below |

**Finding 8:**
- test/app-boot.js:11 and :29 load apps/shared/appkit.js by default (`kit = true`). Only test3602 passes `kit: false`, on purpose.
- test/iso-boot.js:11 lists appkit.js in index.html's order, and test/d9leaf.js boots through iso-boot.
- test/reptile-app-rig.js:20 throws if the kit didn't load.
- The 99 app-boot tests, run as the repo has them (`out/kit-suite-r12.txt`): 98 pass, and test800 is one of them. test1363 passes its jsdom checks and then fails at its last step, `bigText()`, which launches Chromium (not installed; `out/kit12-test1363.txt`). That step is covered by the build session.
- I didn't run the Leaflitter or Corkbark suites. That is parts L and C.

**Finding 9:**
- MARKETING_VERSION is 1.0.2 in app/ios/scripts/project.rb:13 and in project.pbxproj:612 and :729.
- whatsnew.json's 1.0.2 / Play 1.0.9 entry leads with the new look and repeats no 1.0.1 line (compared with c1ebc77's entry).
- store/ios/release-1.0.2.md exists.
- Both iPhone store kits' "Before Submitting" now say what 0500b934 did. Corkbark's privacy note says the iPhone section is live (store/ios-corkbark/listing.md:31).

**Finding 13:**
- Fixed:
  - the kit has no #f2b14c, #3a2400, #1a0703 or #a9b4ff, and no `--k-spent` (Spent bars use `--k-late`, appkit.js:266);
  - every text size is on the kit's scale, except emoji or glyph boxes;
  - Tank Journal ‹ Prev / Next are 48px (applayout.js:222).
  - test3606 and test3608 pass.
- Still open (POLISH, unchanged): Money's month bars are about 27px wide. appkit.js:259 has 12 columns with a 2px gap, estimated on a 360px page with 16px padding. The buttons are 48px tall (:260), and the 48px ‹ › do the same job. Width is a layout estimate, covered by the build session.

**Finding 14:**
- The user's own emoji stays. `out/r11s-user-emoji.txt`: "0 button(s) where a name the user typed lost its own emoji", against 2 on R11.
- A log row's ✕ comes back as its line icon after "Tap Again To Delete" times out (`out/r11s-x-reset.txt`).
- The "Can't Show This One" row's ✕ is named (cards/shared.js:1639, `data-said="This Entry"`, aria-label "Delete …").
- Money's ‹ stops at the first month in every app (test3607).
- Tests 3604, 3605 and 3607 pass.

**R10 backlog in Siphon (8, 9, 10, 13, 15, 16): still open, unchanged.** All 14 r10s-* runs, app and dashboard, give R11's output. Only generated ids differ, in r10s-rename-gone. No Siphon logic file changed since c1ebc77: fishlogic, sync, the importer and app.js aren't in `git diff c1ebc77..HEAD`.

## Every other R11 part S repro

- **R10's whole set** (the D9–R9 repros, the four form fuzzers and part U's Siphon harnesses, 65 runs) gives R11's output (diff 0 after taking out ids and paths), with two exceptions explained:
  - **r8s-cascade-app:** the kit rules now take part (blocker 2 fixed), as above.
  - **u-css-cascade:** Siphon's and the Fish card's lines are identical. Only Leaflitter's lines changed: its one red and one amber are on purpose (commit 2533ee62, R11 finding 13). 0 FAIL.
- **The r11s-* repros:**
  - r11s-hostile-kit, r11s-strip-trip and r11s-iphone-words are identical to R11;
  - r11s-user-emoji and r11s-x-reset are fixed, as above.

## The quick pass over what the fixes touched

- **Today and the Log tab with nothing due:** clean (above). Today's new Log Something button opens the log sheet.
- **The kit fallback on redraw, Siphon and Leaflitter cards:** clean in jsdom (above).
- **Detail tabs on one row** (commit 43f06c5d, read by the cascade):
  - appkit.js:320 sets 6px side padding under `@media (max-width: 440px)` on `.k-tabs > [role="tab"]` (0,2,0).
  - That outranks Siphon's `.ttab` (0,1,0) at applayout.js:459, which has 10px. It comes after the base kit rule at :315 (0,2,0, 12px), so it wins on a 412px phone.
  - The tank page's tablist gets `k-tabs` (applayout.js:925). The selected underline follows (left and right 6px).
  - Whether five tabs fit with a wider font is layout: covered by the build session.
- **Share chips wrapping** (commit 43f06c5d):
  - applayout.js:391 `.shchips > .segb { white-space: normal; max-width: 100%; overflow-wrap: anywhere }` (0,2,0) comes after the same selector's `white-space: nowrap` at :269, so it wins.
  - The kit's chip rules that kitify may add (appkit.js:156-160, at most (0,1,1)) also end in `max-width: 100%; white-space: normal` (:160), so nothing puts nowrap back.
  - animal-room-cards.js:7612 `.shchips .segb` sets no white-space.
  - The wrap at 2× text on a screen is covered by the build session.

## Covered by the build session
- Browser tests and screen pictures: pixels, tab and chip wrapping on a 412px phone at 2× text, real 48px targets, the Chromium cascade, and test1363's big-text step.
- The iPhone simulator, and 16.0-16.3 WebKit only if the build session has such a simulator.

## Not tested
- Leaflitter's and Corkbark's own suites and flows (parts L and C).
- The live Home Assistant YAML scripts.
- Real store builds and purchases.

Release blockers: none

- Siphon's beta update (Google Play): **GO**. R11 blocker 1 is fixed (Today, Log and Tanks with nothing due, walk 0 ✗). Every earlier Siphon repro is unchanged from R11, and What's New is rewritten for the new look.
- Siphon iPhone 1.0.2: **GO** (for TestFlight and review). Blockers 1 and 2 are fixed in jsdom, and the version, What's New and release notes are ready. The look on a real iOS 16.0-16.3 phone wasn't run here.

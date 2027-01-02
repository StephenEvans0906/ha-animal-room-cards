# Store Releases: Rhythm And Checklist

## Remind Stephen At The Next Store Release
- **Corkbark and Leaflitter (owner, Dec 27):** no closed test or store build on the old look. Order: shared look rounds A-C merged → Duet R11 (massive, about 70 credit) → fixes → Corkbark and Leaflitter straight to Apple (TestFlight + App Review) AND Google Play closed tests (14 days, 12 testers) together. Siphon's halfway update and iPhone 1.0.2 ship from the same build. iPhone prep: claude/roomapps-ios, docs/launch/roomapps-ios-checklist.md.
- **Until the shared look is finished (rounds A-C):** no APK links or install asks to Stephen. Duet tests the builds; the look stays on claude/kit-* branches and merges to main once, finished. Only a closed-test blocker gets its own build.
- **Rewrite app/www/whatsnew.json for the layout release** (Play 1.0.9 / iPhone 1.0.2): its current 3 lines already shipped to iPhone in 1.0.1; lead with the new look.
- **Play closed-test update (Stephen, 2026-12-27):** keep collecting changes; ONE beta update halfway through the 14-day closed test, Jan 2, 2027 (a scheduled reminder in the supervisor session tells Stephen and pings him). iPhone 1.0.2 goes out at the same time. Not as soon as the layout lands.
- **Next store release waits for the shared layout (Stephen, 2026-12-27):** no Siphon 1.0.2 (App Store) or new Play build until every shared-look round is done and Duet-checked. Then one release per store with the new layout, the R6-R9 fixes, Due First, the keyword pass (store/keywords-2026-12-27.md) and the corrected guide counts. Big changes in progress means no store builds in between.
- **Siphon Play listing (when Siphon leaves closed testing for production, about Jan 9, 2027):** paste the new Full Description from `store/listing.md` into Play Console (Grow → Store presence → Main store listing). Changed 2026-12-25: the Maintenance Days line, ICP import free, and the Pro features named. Also paste the iPhone description from `store/ios/listing.md` into App Store Connect with the next iPhone version.
- **iPad versions of all three apps (Stephen, 2026-12-28):** after Corkbark's and Leaflitter's first App Store approval (turning it on during a review restarts it). Today they're iPhone-only (`TARGETED_DEVICE_FAMILY = 1` in `app/ios/scripts/project.rb` and the room apps' projects), so an iPad shows a phone-sized window. The layout already adapts (the Android fold and tablet rules, `docs/launch/fold-tablet.md`). Prepared (Dec 30): one switch per app in `store/ipad.json` (all off; `scripts/ipad-family.js` sets the device family in every build), the iPad words, the layouts checked at iPad sizes, and 13" iPad screenshots in each `screenshots-v2/ipad-13`. How to turn it on: `docs/launch/ipad.md`. Then one App Store update per app.
- **Watch for: screen drawn too wide after folding (Stephen's Fold, 2026-12-28, Leaflitter test build):** once, the Pro sheet ran off the right edge and the More header sat under the status bar, about the time Stephen folded and unfolded. Browser tests (every width, large text, 880px → 370px) and Stephen's retry on the Fold (open Pro unfolded, fold, unfold) didn't show it again. Not a release blocker. If it comes back, get the exact steps and look at MainActivity's fold handling (it recreates only when the density changes) in all three apps.

Two tracks:

| | Stephen's phone (test APKs) | Testers and customers (Google Play, App Store) |
|---|---|---|
| How it updates | Every push to `main` builds a new test APK | Only when Stephen uploads a store build |
| How often | Any time | One release every 1-2 weeks, batched |
| Cost / wait | Free, minutes | Play review (hours to a few days), Apple review (about 1-2 days), Codemagic Mac minutes for iPhone (250 free a month) |
| Home Assistant sync | Yes (owner unlock) | Never (store builds cut it out) |

## Rhythm
- Day to day: everything goes to `main` and Stephen's test APKs first.
- Every 1-2 weeks: one store release per app with what has been on Stephen's phone for at least two days without problems.
  The iPhone gets the same version in the same week (one Codemagic build, about 7-12 minutes).
- Hotfix out of turn only for: a crash, lost or wrong data, Pro or purchases broken, or something a store asks to fix.
  Everything else waits for the next release.
- Before Play production (about Jan 9-10, 2027) closed-test uploads are fine to repeat; after it, each upload reaches everyone.

## What's new since the last release
`node scripts/since-release.js` writes `docs/launch/SINCE-RELEASE.md`: per app and store, the user-facing commits since the
last store build recorded in `docs/launch/releases.json` (tests, docs, CI and merges left out). Read it before writing What's New.
`node scripts/notes-check.js <app> <store>` checks the notes against the same list (step 4); uploads can't go out until it passes.

## Checklist (Claude does 1-6 and 10; Stephen does 7-9)
1. Pick the release commit on `main`: all CI green (test, apk, emulator), on Stephen's phone for 2+ days, no open data bugs.
2. Run `node scripts/since-release.js` and read the list for the app.
3. Write What's New: Google Play at most 500 characters (count in Play Console before saving) and the App Store text (no
   Android-only items, nothing about apps that aren't out). Keep them in `store/` (e.g. `store/update2-whats-new.md`) and
   in the iPhone release notes file. Plain words, Title Case feature names, no hype.
   Also add the 3 biggest lines to the app's in-app What's New file (`app/www/whatsnew.json`, `apps/reptile/www/whatsnew.json`,
   `apps/isopod/src/whatsnew.json`): a new entry at the top with the store version it ships in (`play` / `ios`), at most 3
   short sentences, no "WC" or "tick". People who update see it once; a fresh install never does.
4. **The notes check (it blocks the upload).** Each upload has a coverage file, `docs/launch/notes/<app>-<store>-<version>.json`
   (Play: `<app>-play-next.json`, the version comes from the run number): `since` is that store's last build in
   `releases.json` (Play: the `pending` one if there is one), and every user-facing commit since then maps to the line of
   What's New that covers it (a phrase copied from the notes) or `"skip: <reason>"` (internal, dashboard only, other app
   only, Home Assistant only, covered by "many fixes"...). Run `node scripts/notes-check.js <app> <store> [--version x.y.z]
   [--commit <build's commit>]` until it says OK: it fails on a commit with no entry, a `TODO`, a skip with no reason, a
   line that isn't in the notes' fenced block, or an entry outside the range (a stale file). The same check runs in
   `siphon-ios-submit` (and inside `scripts/ios-submit-siphon.js` before any request to Apple), `roomapps-submit`
   (and `scripts/roomapp-ios/submit.js`), and in `play` / `roomapps-play` after the bundle is built and before it is
   published. Emergency hotfix only: the Play workflows' `skip_notes_check` input publishes anyway, with warnings in the
   log, the run summary and the release notes; write the coverage file afterwards. Never edit notes that were already
   submitted to make the check pass: list the gap and put it in the next update.
5. Check the store-only rules: Pro for everyone only for closed testing; no test-build words or Home Assistant in the bundle
   (the workflows check this); version numbers only go up (Play: versionCode = the play workflow's run number).
6. Ping Stephen with the exact steps for this release, and Codemagic minutes left if it's an iPhone release.
7. Google Play (Stephen): Actions → `play` (Siphon) or `roomapps-play` (Corkbark / Leaflitter) → Run workflow on `main`
   (tick Pro for everyone only for closed testing) → download the `.aab` from the release it makes → Play Console → the track
   (Closed testing now) → Create new release → upload → paste What's New inside `<en-US>` … `</en-US>` → Send for review.
8. App Store (after Apple approved the previous version): **Claude starts the TestFlight build itself** through the Codemagic API (the session's proxy adds the token for api.codemagic.io; app id 6b2d1e01831393209a709786; `POST /builds` with workflowId `siphon-testflight`, branch `main`); Stephen never needs to open Codemagic. Then Stephen:
   App Store Connect → new version → pick the build → paste What's New → Submit for review. Never while a version is in review.
   **Corkbark / Leaflitter on iPhone:** the same, with workflowId `corkbark-testflight` / `leaflitter-testflight` (same
   Codemagic app id, branch `main`; PRO_FOR_ALL stays "false" except for a tester build). The app's own App Store Connect
   record, and its What's New from the room app's file in `store/ios-corkbark/` / `store/ios-leaflitter/`. First time only:
   Stephen's Apple steps in `docs/launch/roomapps-ios-checklist.md`, and `corkbark-check` / `leaflitter-check` green first.
   Record it under `corkbark.ios` / `leaflitter.ios` in `docs/launch/releases.json`.
9. Tell Claude what went out (or forward the store's "approved" emails).
10. Record it: update `docs/launch/releases.json` (version, build, commit, date, status), re-run `since-release.js`, add a line
   to the log below, commit.
11. Bump `latest` in `site/app-versions.json` after the store version is live (the app, then `play` or `ios`), and push
    to `main` (the Pages workflow publishes it to https://stephenevans0906.github.io/ha-animal-room-cards/app-versions.json).
    Phones on an older store version then see one dismissible "<App> <version> Is Available · Update" banner, once per new
    version. Only after the version is live for everyone: a staged rollout that hasn't reached a phone would point it at
    an update it can't get yet. Leave `min` alone (see Emergency below).

## Emergency: Update Required (raising `min`)
`min` in `site/app-versions.json` is the oldest version allowed to open. Normally it is the oldest released version, so
nobody is blocked. Raise it only for a real emergency, rarely: a version that loses or damages records, or a store or
legal problem that can't wait. Every phone below it shows a full-screen Update Required screen (after making a backup the
normal way, with Export My Data so nobody is locked out of their records) until it updates.
1. Make sure the fixed version is live in that store for everyone first (otherwise people are blocked with nowhere to go).
2. Set `min` to the fixed version and write `reason`: one short plain sentence for the screen (at most 300 characters),
   e.g. "This version can lose a log entry when it saves. The update fixes it."
3. Push to `main`; phones pick it up at their next launch or resume (they read the file at most every 6 hours).
4. Lower `min` back to the oldest released version once the emergency is over, and clear `reason`.
Never blocked whatever the file says: test builds from GitHub (they keep their own update check), a phone that is offline,
a fetch error, bad JSON, a missing entry or a request slower than about 4 seconds. An iOS entry with no App Store `id` (or
`url`) shows nothing at all.

## Keep This Log Current (Stephen, Dec 29 2026)
The log fell 5 days behind once (Dec 24-29). From now on step 10 happens in the same sitting as the upload, not later:
- Starting a store build (Codemagic or a Play workflow) and recording it in `releases.json` and the Log are one job.
- Every status change (in review, approved, released, rejected) updates the row the same hour.
- Before any new store upload, run `node scripts/since-release.js`; if `releases.json` doesn't match what the stores
  show, fix it first. Rule 0 applies: check all three apps' rows each time.
- When a user-facing change lands on `main`, add its commit to the next-update coverage file
  (`docs/launch/notes/`) of every app and store it touches, with its notes line or `"skip: <reason>"` (`"TODO"` until
  the notes are written). AGENTS.md Rule 0: a change in one app, check the other two. After recording a release in
  `releases.json`, start the next file for that store from the new commit (`node scripts/notes-check.js` says which).

## Log
| Date | App | Store | Version / build | Commit | Notes |
|---|---|---|---|---|---|
| 2026-12-24 | Siphon | Google Play (closed testing) | 1.0.8 / 8 | e2ac8b8 | First closed-test build; Pro for everyone |
| 2026-12-24 | Siphon | App Store | 1.0 / 5010 | 096de95 | Submitted; in App Review |
| 2026-12-27 | Siphon | App Store | 1.0.1 / 5021 | 42ce1fd | Released 2026-12-27 |
| 2026-12-28 | Siphon | Google Play (closed testing) | 1.0.9 / 9 | 9211d25 | Published to closed testers |
| 2026-12-28 | Corkbark | Google Play (closed testing) | 1.0 / 5 | f87bdf5 | Live, no testers joined yet |
| 2026-12-28 | Leaflitter | Google Play (closed testing) | 1.0 / 6 | f87bdf5 | Live, no testers joined yet |
| 2026-12-28 | Corkbark | App Store | 1.0 / 5030 | e22d587 | Submitted; issue reply, resubmitted; Waiting for Review; manual release |
| 2026-12-28 | Leaflitter | App Store | 1.0 / 5031 | e22d587 | Submitted; issue reply, resubmitted; Waiting for Review; manual release |
| 2026-12-29 | Siphon | Google Play (closed testing) | 1.0.10 / 10 | 237256f | In Google review. Missing the a628d89a fixes (tankmate memory, wide-font cut-offs): next update |
| 2026-12-29 | Siphon | App Store | 1.0.2 / 5032 | 237256f | Not submitted: CI found real bugs; replaced by the a628d89a build |
| 2026-12-29 | Siphon | App Store | 1.0.2 / 5033 | a628d89 | Submitted 10:06 PM AZ; pulled back 10:22 PM (notes left out Your Own Jobs and reminder taps) |
| 2026-12-29 | Siphon | App Store | 1.0.2 / 5034 | 7ea6f9c | Submitted 10:22 PM AZ (siphon-ios-submit --resubmit); releases automatically after approval |
| 2026-12-30 | Siphon | App Store | 1.0.2 / 5034 | 7ea6f9c | Approved ~7:20 AM AZ, Ready for Distribution (released automatically) ~7:30 AM AZ |
| 2026-12-29 | Siphon | Google Play | 1.0.10 / 10 | 237256f | Published to closed testers (seen live Dec 30 by the PC session) |
| 2026-12-30 | All 3 | Google Play | listing | - | New phone screenshots (v2, real photos) submitted for review ~8:30 AM AZ; not labeled AI. Siphon icon and feature graphic declared AI |
| 2026-12-30 | Corkbark, Leaflitter | App Store | 1.0 / 5030, 5031 | e22d587 | Released (manual); Pro products approved; all 3 apps in 174 countries (no mainland China); worldwide offer codes made |
| 2026-12-30 | Corkbark, Leaflitter | App Store | 1.0.1 / 5036, 5037 | ab24e9ea | Submitted ~7:25 PM AZ with new screenshots (iPhone 6.9", 6.5", iPad 13"); iPad on; manual release |
| 2026-12-30 | Siphon | App Store | 1.0.3 / 5035 | 10eecbe | Submitted ~10:15 AM AZ (siphon-ios-submit, after a dry run); v2 iPhone screenshots (6.9" and 6.5") uploaded with it; releases automatically after approval. Branch siphon-ios-1.0.3 = 1.0.2's code (7ea6f9c) + version bump only; notes: a small maintenance update. main's app changes since 7ea6f9c go in 1.0.4 |
| 2026-12-30 | Siphon | App Store | 1.0.3 / 5035 | 10eecbe | Released (automatic after approval), Ready for Distribution by ~9:56 PM AZ |
| 2026-12-30 | Siphon | App Store | 1.0.4 / 5039 | 0fb5573e | Submitted ~10:00 PM AZ; pulled back and resubmitted ~10:45 PM AZ with the old 6.1" screenshot set emptied (iPads and small iPhones showed old shots); releases automatically after approval |
| 2026-12-30 | Corkbark, Leaflitter | Google Play | closed test | - | Testers Community Starter plan bought for each ($30 total) and submitted; new feature graphics and tester changes in Google review. Siphon's new screenshots, feature graphic and description published |
| 2026-12-30 | All 3 | Google Play | listing | - | Promo videos on YouTube (Unlisted) and linked in each Play listing, sent for review: Siphon https://www.youtube.com/watch?v=khixb_noZkQ, Corkbark https://www.youtube.com/watch?v=1pnOAKFzufU, Leaflitter https://www.youtube.com/watch?v=rEh05oxkXyc. Not declared AI. Corkbark and Leaflitter feature graphics and closed-test changes (all countries, Testers Community group) approved and published |
| 2026-12-30 | Siphon | Apple Ads | keywords | - | Exact group: "aquarium app" $1.00 to $0.25; aquarium tracker, fish tank tracker, aquarium log $0.75; added water change reminder and fish compatibility at $0.75. Budget $4.50/day, Discovery $0.50 unchanged. Check in a few days: tracker may show less; the two new ones (popularity 1/5) are not negatives in Discovery |
| 2026-12-31 | Siphon | App Store | 1.0.4 / 5039 | 0fb5573e | Released (approved ~8:27 AM AZ, automatic release) |
| 2026-12-31 | Leaflitter | App Store | 1.0.1 / 5037 | ab24e9ea | Released (approved ~8:21 AM AZ; released by ios-auto-release.js). From now on every app releases automatically after approval |
| 2026-12-31 | Siphon | App Store | 1.0.5 / 5040 | 072a186f | Submitted ~10:25 AM AZ: iPad on (13" iPad screenshots with the 6.9" and 6.5" sets); releases automatically after approval |
| 2026-12-31 | All 3 | Google Play (closed testing) | Siphon 1.0.12 / 12, Corkbark 1.0 / 9, Leaflitter 1.0 / 10 | 25463a7 | Built (Pro for everyone, closed test only); upload waiting on the PC session (handoff-play-batch-dec31.md) |
| 2026-12-31 | Leaflitter | App Store | 1.0.2 / 5042 | 55097aa9 | Submitted ~10:50 AM AZ; releases automatically after approval. Corkbark 1.0.2 is built and goes in once 1.0.1 is out of review |
| 2026-12-31 | All 3 | App Store | availability | - | Mac ("Designed for iPad") and Apple Vision Pro turned off for Siphon, Corkbark and Leaflitter (Stephen; PC session). Still 174 countries, nothing else changed |
| 2026-12-31 | All 3 | Google Play (closed testing) | Siphon 1.0.12 / 12, Corkbark 1.0 / 9, Leaflitter 1.0 / 10 | 25463a7 | Uploaded by the PC session. Siphon published 11:07 AM, Corkbark 11:04 AM, Leaflitter in Google review (publishes by itself). Play warnings: no deobfuscation file (all 3); Corkbark 18 devices dropped by implied Bluetooth/location features, fixed on main for the next build |
| 2027-01-01 | Leaflitter | App Store | 1.0.2 / 5042 | 55097aa9 | Released (approved ~11:00 AM AZ, automatic release ~11:02 AM AZ) |
| 2027-01-01 | All 3 | Google Play (closed testing) | Siphon 1.0.12 / 12, Corkbark 1.0 / 9, Leaflitter 1.0 / 10 | - | Play Console check (read only): all 3 live to testers; Leaflitter published Dec 31 11:10 AM, not in review. Nothing waiting for review, no policy issues on the apps or the account, no rejection emails |
| 2027-01-01 | Siphon | Apple Ads | Siphon Search Test | - | Discovery group: exact negatives added (draw aquarium, drawaquarium, drawquarium, vivarium) so game and reptile searches stop using the budget; nothing else changed. Results check Jan 5 |
| 2027-01-01 | Siphon | Apple Ads | Siphon Search Test | - | Discovery group: fish compatibility and water change reminder added as exact negatives; all 17 Exact keywords are now Discovery negatives (21 in all); nothing else changed |
| 2027-01-01 | All 3 | Google Play + Apple | checks | - | Play: 12 testers opted in on each app (Siphon 8 days, Corkbark and Leaflitter 2 days; 14 days ~Jan 7 and ~Jan 13); Play's line stops at the 12 minimum, Testers Community shows 15/15 for all 3 (3 spares each). No pre-launch reports generated. Payments profile fine. Apple: Paid Apps Agreement, bank, tax and DSA active; Small Business Program request from Dec 24 still pending. No TestFlight feedback |

## After Duet R11 (Stephen, Dec 27 2026)
- Split the GitHub test run across 3 machines (a matrix in .github/workflows/test.yml, each running a third of test/run.js),
  about 17 min down to 6-7 min per build. Stephen approved this one exception to "don't edit test.yml". The apk workflow
  still waits for the whole test run to pass (all three parts) before publishing. Do it after R11, not during it.

**Room app decisions (Stephen, 2026-12-30), from docs/launch/review-corkbark.md and review-leaflitter.md:** Corkbark gets Siphon's weekly automatic backup free and Cloud Backup in Pro, plus a genetics calculator in Pro (ball python and leopard gecko first). Leaflitter's free limit goes from 3 to 5 colonies (update the app, store listings, site and paywall copy together). Leaflitter's Claimed, Held and Paid sale states are Pro. All small and medium free fixes from both reviews get built.

**Siphon 1.0.4 plan (Stephen, 2026-12-30):** no real-device round before it. Build 1.0.4 (TestFlight + Play beta) once the free daily reminder and "On These Days" repeats land, and submit to Apple as soon as 1.0.3 is live. Free users get one daily summary reminder; per-task reminders with Log It and Snooze stay Pro. "On These Days" lets any combination of the 7 days be picked (not only weekdays), in all three apps where the same schedule model exists.

**Leaflitter decisions (Stephen, 2026-12-30, from docs/launch/sim-leaflitter.md):** springtail cultures do not count toward Free's 5 colonies; the breeding reserve is per line (species + morph) across its bins, with a "Sale Stock" switch on bins meant only for selling; sales get Shipping Charged and Postage Paid, in Pro.

**Corkbark 1.0 and Leaflitter 1.0 approved by Apple (Dec 30, 2026, 3:46 PM AZ).** Stephen: release both now (handoff-roomapps-release.md), then submit 1.0.1 for both as soon as the simulated-user fixes land, with the v2 screenshots and preview videos.

**Corkbark decisions (Stephen, 2026-12-30, from docs/launch/sim-corkbark.md):** the temperature and humidity chart is free; short "what's normal" species tips are free; when an import goes over the free limit (both room apps), the user picks which stay active. Free limit stays 5.

**Money decision (Stephen, 2026-12-30):** a Category of Other no longer shows in Needs A Look; only a blank category does (all three apps).

**Queued (Stephen, 2026-12-30): second evaluation of Corkbark and Leaflitter once the review fixes land.** Different angle from the first: (1) simulate 30-60 days of real use day by day (feeds, sheds, refusals, splits, deaths, sales, travel gaps, a phone swap with restore), looking for data loss, wrong due dates, clutter and dead ends; (2) run each app with real-shaped data: Stephen's actual collection (private, scratchpad realrep/, never committed) and Jennie's actual bins as recorded in her HA isopod page; (3) edge cases: 0, 1 and 150 animals or bins, long names, odd species, offline, time zones, free-limit edges, Pro expiry; (4) the HA link (sync both ways); (5) a fresh-eyes first-run review by a helper that hasn't seen the code. Then the Thursday Dec 31 Duet round puts both apps on real iPhones and Androids.

# Time Estimates: Quoted vs Actual

Every job gets an estimate when it starts. Log it here when it ends and use the ratios to calibrate.
Times are UTC in this log (Stephen is Arizona time = UTC-7; quote him local time). "Ratio" = actual / quoted midpoint (under 1 = I overestimated).

| Date | Job | Started | Quoted | Actual | Ratio | Note |
|---|---|---|---|---|---|---|
| 2026-12-23 | Pre-launch audit (helper) | 14:32 | ~1h15m (push ~15:45) | 1h01m (15:33) | 0.8 | two full test runs of ~45 min each dominated |
| 2026-12-23 | App design review (docs + mockups) | 15:26 | 2h-2h30m | 13m | 0.1 | docs/mockups only, no CI; I quoted human time |
| 2026-12-23 | Plant Guide | 15:27 | "within the hour or so" (~1h) | 46m (16:13) | 0.8 | |
| 2026-12-23 | Check Before You Buy | 15:25 | ~1h | 1h26m (16:51) | 1.4 | review fixes + full suite before push |
| 2026-12-23 | Smart Reminders | 15:25 | ~1h | 1h35m (17:00) | 1.6 | rebases after others landed |
| 2026-12-23 | First Five Minutes | 15:25 | ~1h | 1h50m (17:15) | 1.8 | broken node_modules symlink cost a test run |
| 2026-12-23 | Wording Sweep | 15:37 | (not quoted) | 2h10m (17:47) | – | touched every file; waited on others for final pass |
| 2026-12-23 | Redesign B to main | 15:52 | 2-3h, then at 16:30 "~1h" | 1h41m (17:33) | 0.67 / 1.6 | first quote too high, second too low: ignored CI reruns (~15 min each) |
| 2026-12-23 | Combined build (from 17:03 "45-60 min") | 17:03 | 45-60m | 3h14m (20:17, build 168) | 3.7 | stuck queued run (15m), emulator found 3 harness bugs + 1 real app bug (tap shield on Date.now) |
| 2026-12-23 | Emulator fix round (from 18:37) | 18:37 | 45-75m (12:25-12:55 AZ) | 1h40m (20:17) | 1.7 | 5 emulator iterations at ~10m each |
| 2026-12-23 | Fold, bar overlap, no-photo cards (quoted 1:20 PM AZ, re-quoted 1:50) | 20:20 | 55-85m then 2:45-3:15 PM AZ | 1h42m (3:02 PM AZ, build 171) | 1.2 | landed inside the re-quoted window |
| 2026-12-23 | System-bar insets + Tanks compact rows and Sort (quoted 3:55-4:25, then 4:45-5:15 PM AZ) | 22:10 | 45-60m, then +60m | 1h12m (4:22 PM AZ, build 173) | 0.6 | finished ~25m before the window; sort job was faster than quoted |
| 2026-12-23 | Log picker, sale toast, branding, status colors, one main button (quoted 5:05-5:30, then 5:20-5:45 PM AZ) | 23:26 | 40m + additions | 1h18m (5:44 PM AZ, build 175) | 1.1 | one emulator round caught a real accessibility bug in the new button |
| 2026-12-23 | Full audit, 6 parallel auditors (quoted 6:20-6:40 PM AZ) | 00:47 | 30-40m | 40m (6:27 PM AZ report) | 1.0 | on time |
| 2026-12-23 | Audit hotfix: Log sheet first tap (quoted 7:00-7:15 PM AZ) | 01:28 | 20-35m | 23m (6:51 PM AZ, build 176) | 0.8 | |
| 2026-12-23 | Audit fixes + metric + Log For Several Tanks (quoted 9:45-10:30 PM AZ) | 01:55 | 1h50m-2h35m | 2h03m (8:58 PM AZ, build 178) | 0.85 | one emulator re-run; new apk.yml test gate worked |
| 2026-12-23 | Store + website refresh for build 178 (quoted 9:45-10:15 PM AZ) | 03:58 | 45m-1h15m | 25m (9:23 PM AZ) | 0.5 | docs/site only; overestimated |
| 2026-12-23 | Swap Betta Sorority example out of store/site (quoted 9:45-9:55 PM AZ) | 04:30 | 15-25m | 14m (9:44 PM AZ) | 0.8 | |
| 2026-12-23 | Desert Home and x-ray Truck pages (quoted ~10:35 PM AZ) | 04:43 | 30-45m | 24m (10:07 PM AZ) | 0.6 | separate small file; CI ~6m; written without a helper |
| 2026-12-23 | Chip overlap fix (quoted 10:50-11:10 PM AZ) | 05:02 | 50m-1h10m | 1h20m (11:22 PM AZ, build 180) | 1.2 | grew to 7 extra large-font fixes |
| 2026-12-23 | Species guide coverage 290->554 (quoted 1:45-3:15 AM AZ) | 06:12 | 2h30m-4h | 38m push, 58m with emulator (12:10 AM AZ, build 181) | 0.25 | way overestimated a data-only job |
| 2026-12-24 | Edit Tank rows + equipment names + Find Species (quoted 12:00-12:30 AM AZ) | 06:25 | 30-60m | 1h09m (12:34 AM AZ, build 182) | 1.2 | |
| 2026-12-24 | Tank page Overview spacing (quoted 1:00-1:15 AM AZ) | 07:35 | 25-40m | 34m (1:09 AM AZ, build 183) | 1.0 | |
| 2026-12-24 | Subscriptions + paused tanks (quoted 3:00-4:15 AM AZ) | 08:09 | 2h50m-4h05m | 1h18m (2:27 AM AZ, build 184) | 0.4 | overestimated; one harness-only emulator rerun |
| 2026-12-24 | iPhone first compile to TestFlight on Codemagic (quoted 7:30-8:45 AM, revised 8:30-9:30 AM AZ) | 13:30 | 1-2h | 2h17m (8:47 AM AZ, build 5008; 6 check rounds + 1 key fix) | 1.4 | first quote low; GitHub Macs unavailable all night before this |
| 2026-12-24 | App Store prep: screenshots, listing, privacy page, paid build 5010 | 08:50 | 45m-1h15m | 34m to build uploaded (9:24 AM AZ), including approval waits | 0.6 | parallel work beat the quote |
| 2026-12-24 | Reset-day batch 1: 7 helpers (review-proofing, iPhone sweep, Android paid, update 1, accessibility, marketing, reptile+isopod follow-ups) | 11:10 | 2-3.5h | 2h33m to last report (iPhone sweep, 12:43 PM AZ); most finished in ~25m | 0.7-1.0 | the sweep's Codemagic waits were the long pole |
| 2026-12-24 | Reset-day batch 2: 7 helpers (photos/backup, data safety, performance, usability, Fold, preview video, iOS 1.0.1) | 12:36 | 40-90m | 1h00m (performance, 1:36 PM AZ) | 0.9 | first quote that landed inside its range |
| 2026-12-24 | Reset-day batch 3: 5 Siphon helpers (competitors, security, reminders, shortcuts, card size) | 13:13 | 40-90m | 51m (competitors, 2:04 PM AZ) | 0.8 | inside range |
| 2026-12-24 | Reptile + Isopod apps, first installable versions | 13:13 | 3-5h | 35m (isopod, build 4) and 54m (reptile, build 3) | 0.2 | big overestimate: app shell + playbook reuse is fast |
| 2026-12-24 | Combined Siphon build of 19 branches (merge, tests, APK, pin) | 14:04 | quoted done 3:30-4 PM AZ | APK build 188 at ~2:35 PM AZ, dashboard pinned 2:50 PM AZ | 0.6 | one emulator check needed a harness fix |
| 2026-12-24 | Name swap: isopod app → Leaflitter, reptile app → Corkbark (2 helpers) | 15:28 | 20-40m (3:50-4:10 PM AZ) | 10m (both green 3:38 PM AZ; Corkbark build 13, Leaflitter build 15) | 0.3 | renames on prepared config files are quick; quote 10-20m next time |

| Evening batch: icons, 2x polish, 2x guides, Siphon perf, studio, pricing + 2 merges and an icon/theme redo (24 Dec) | 15:48 | 45-90m helpers, ~5:30-6:15 PM all built | ~105m to push (17:31), builds after | 1.3 | Two mid-run design changes (theme swap, isopod redraw x2) added ~30m; parallel branches always conflict in shared files (run.js, rapp.js): budget 15-20m per merge pair |
| 2026-12-24 20:52 AZ | 6 feature helpers (photo timeline, Corkbark share+growth, Leaflitter charts+share, arrival checklists, stocking planner, room-app first 5) | 60-90 min each, all done by 11:15 PM | helpers done 10:30 PM to 11:15 PM; with QA, sitter, guides and Siphon brood times merged, pushed 11:36 PM, builds 191/24/26 green 11:47 PM, emulators green 12:10 AM (one stale Corkbark first-run check fixed) |
## Calibration so far
- Docs-only or mockup jobs: ~15 minutes. Don't quote human time.
- A feature helper that writes code + tests and pushes to main: ~1h30m (range 45m-1h50m), longer when several helpers rebase over each other.
- Every CI test run on GitHub: ~15 minutes. A failed run costs a fix plus another ~15 minutes; assume at least one rerun on big changes.
- APK build + emulator check: ~10 minutes when it passes (apk ~4m, emulator ~6m).
- First emulator run of a big UI change: assume it fails and needs 3-5 rounds of ~10-15 minutes each.
- Startup of a run right after re-enabling a workflow can stick in the queue: check at 3 minutes.
- Integration after several helpers (merge, rebase, final tests): add ~30-45 minutes.
| 2026-12-25 10:35 AZ | 2 testing helpers (data safety: updates/store builds/backup; device: reminders/older phones/speed/screen reader) | 60-90 min, done 11:35 AM-12:05 PM | both reported by ~12:15 PM; in 8546da2 (builds 194/27/29) |
| 2026-12-25 13:05 AZ | Feature batch: 10 per app (11 build helpers, 1 follow-up, 3 flow reviews), one combined build | 90-150 min, done 2:35-3:35 PM (later said 4:00-4:45 with flow reviews) | 2h47m: on main 3:41 PM (e6ea6d4), all builds green 3:52 PM. Build helpers 33-57 min each; the merge ate ~45 min (one branch missed, bundle over its gzip cap). |
| 2026-12-25 18:43 AZ | Duet campaign 3 fixes: 8 helpers (about 110 findings, 16 blockers), then merge | 60-90 min helpers + 45 min merge, done 8:30-9:15 PM | helpers 32-54 min; merged and green 7:57 PM. Maintenance Days added (3 helpers, 21-45 min); everything on main 8:50 PM, all builds green 9:16 PM |
| 2026-12-26 09:15 AZ | Duet R5 fixes: 2 helpers (Leaflitter lines, Maintenance Days stability), then merge and one build | 40-70 min helpers + 30 min merge, done 10:30-11:30 AM | helpers 48-60 min, plus Mixed Bin and rhythm-note follow-ups (25-40 min); on main 11:17 AM, all builds green 11:41 AM |
| 2026-12-26 16:44 AZ | Top Off in inches (gallons behind it): 1 helper, then merge and one build | 35-60 min helper + 20 min merge, done 5:40-6:10 PM | helper 28 min, plus standard footprints and a catch-up merge (47 min); on main 6:18 PM, Siphon build green 6:42 PM |
| 2026-12-26 19:48 AZ | Update notice, emergency minimum version, What's New card (all 3 apps) | 60-90 min helper + 25 min merge and builds, done 9:15-9:45 PM | merged into the D9 build below (on main 10:47 PM, builds green 10:55 PM) |
| 2026-12-26 20:16 AZ | D9 fixes: 4 helpers (Siphon saving, Siphon logging and scripts, Corkbark, reptile card and Leaflitter), merged with the update/What's New helper into one build | 75-120 min helpers + 40 min merge and builds, done 10:30-11:15 PM (widened at 8:30 PM to the whole classes: +20-30 min, so 10:50-11:45 PM); iPhone build in TestFlight about 45 min later | helpers done 10:20 PM (h4's sweep added ~70 min); on main 10:47 PM, all builds green 10:55 PM; iPhone build 5021 valid in TestFlight 11:20 PM |
| 2026-12-26 23:21 AZ | Due first: schedule rows lead with Due In, colored by urgency (all 3 apps), 1 helper; held for the combined build with Duet R6 fixes | 60-90 min helper, branch ready 12:25-12:55 AM | 44 min (branch ready 12:04 AM) |
| 2026-12-26 23:54 AZ | Duet R6 fixes: 4 helpers (Siphon, Corkbark, Reptiles card, Leaflitter), merged with Due first into one build | 90-150 min helpers + 45 min merge and builds, done 2:10-3:10 AM; iPhone build after | helpers 36-64 min; on main 1:20 AM, all builds green 1:35 AM (beat the quote); iPhone build waits for 1.0.1 review |
| 2026-12-27 05:50 AZ | Duet R7 fixes: 4 helpers (Due First polish incl. colors, Siphon, Corkbark + card, Leaflitter), one build | 60-120 min helpers + 30 min merge and builds, done 7:20-8:20 AM | helpers 35-73 min, done 7:40 AM AZ (one Leaflitter build rerun for a Maven blip); on time |
| 2026-12-27 10:32 AZ | Duet R8 fixes: 3 helpers (Corkbark 2 blockers + card, Siphon, Leaflitter), one build | 60-100 min helpers + 30 min merge and builds, done 12:00-12:45 PM | helpers 23-56 min, done 12:25 PM AZ; on time |
| 2026-12-27 12:22 AZ | Ecosystem look audit: side-by-side screens of all 3 apps, shared kit plan (no code) | 45-75 min, done 1:10-1:40 PM | audit 34 min, draft +6 min (added mid-task), done 12:40 PM AZ; early |
| 2026-12-27 12:45 AZ | Shared look round A (steps 1-5: kit base, toast, buttons, header, tab bar with Log tab), merged with R9 fixes, one build | 90-150 min helper; merged AFTER the closed-test build (R9 fixes ship first) | helper 77 min, done 2:02 PM AZ; on time |
| 2026-12-27 1:00 PM AZ | Duet R9 fixes: 3 helpers (Reptiles card blocker + Corkbark, Siphon, Leaflitter), one build; the Corkbark/Leaflitter closed tests start from it if R10 is GO | 60-100 min helpers + 30 min merge and builds, done 2:30-3:10 PM | helpers 40-71 min, build done 2:44 PM AZ; on time |
| 2026-12-27 2:03 PM AZ | Shared look round B (steps 6-9: rows, sheets, main list with photo avatars + Photo Cards, Money tiles with graphs kept), branch only | 90-150 min helper, done 3:35-4:35 PM; ships with round A in the halfway update | helper 98 min, done 3:41 PM AZ; on time |
| 2026-12-27 3:41 PM AZ | Shared look round C (steps 10-12: detail page, empty states, cleanup + round A/B leftovers), branch only; then merge A-C to main once | 90-150 min helper, done 5:10-6:10 PM | helper about 66 min, done 4:47 PM AZ; then two polish rounds (owner: detail pages still differed) |
| 2026-12-27 3:49 PM AZ | Duet R10 blockers only: 2 helpers (Corkbark long father name + R9 cap regressions + rename chain; Leaflitter online order line check + Edit Entry spaces), one build; then start both closed tests | 40-80 min helpers + 30 min merge, Duet repros and build, done 5:00-5:40 PM | helpers 27-32 min, verified 4:50 PM AZ; early (closed tests now wait for the new look, owner) |
| 2026-12-27 4:19 PM AZ | Corkbark + Leaflitter iPhone release prep (Codemagic workflows, App Store kits, owner checklist), branch only | 60-120 min helper, done 5:20-6:20 PM | helper 22 min, done 4:41 PM AZ; early |
| 2026-12-27 6:31 PM AZ | Full look audit of every page, sheet and pop-up in all three apps (same helper as the polish round, same branch), then merge, iPhone checks and Duet R11 | 2-2.75 h helper, done 8:30-9:15 PM; R11 ready about 9:30-10:00 PM | helper done 9:30 PM AZ (two extra decision rounds); full suite 828 ok; pushed 9:48 PM AZ, but GitHub-only font failures (3 rounds), the first Siphon Android check on the new look (2 check fixes) and a test902 catch pushed R11 ready to 1:47 AM AZ: about 3.75 h late on the 10:00 PM quote. Lesson: quote the final build stretch separately (60 min) and run the Android checks before calling it ready |
| 2026-12-28 8:00 AM AZ | Duet R11 fixes: 3 helpers (Siphon + shared look + test rigs + iPhone 1.0.2 prep; Leaflitter; Corkbark), plus the 3-machine test split (me), one build | helpers 60-100 min (done 9:00-9:40 AM), then the final build stretch quoted separately: 60-75 min (merge, full suite, GitHub builds, Android + iPhone checks), R12 ready 10:00-10:55 AM | (fill in) |

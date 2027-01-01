# Duet: run the test queue

You're testing the Siphon fish-tank app in the repo StephenEvans0906/ha-animal-room-cards. Read this file from branch `main` (it used to be `counts-from-log`; that branch is old now). Read AGENTS.md first. You test all three apps now: Siphon (fish), Corkbark (reptiles, apps/reptile) and Leaflitter (isopods, apps/isopod).

**When Stephen says "You're up" (or anything like it), that is the whole instruction:** fetch `main`, re-read this file fresh (Claude adds new items between runs) and run the queue as below. Never ask him to paste a prompt.

1. **Run every item in the queue below that isn't marked ✅ or ⏸ (⏸ means wait), one after another, top to bottom, without stopping to ask.** If Stephen named items ("run F" or "run J and K"), run only those.
2. Each item's prompt is in the file it points to. Follow that prompt in full, then push its report (step 5) before starting the next item, so Claude can start fixing while you work. If an item can't be done (a tool is missing, say), push a short report saying why and go on to the next one.
3. Rules for every run:
   - Don't contact outside services. Don't change or push any code.
   - Report each finding with:
     - a label: DATA, BROKEN, CONFUSING or POLISH;
     - exact repro steps, ideally a runnable test file;
     - expected versus actual;
     - the file and line.
   - Put the worst findings first. Say plainly when an area is clean.
4. Start your report with `Report for <item>` and the commit you tested.
5. **Hand the report over without Stephen pasting it.**
   - Save the report as `reports/<YYYY-MM-DD>-<item letter or round>.md`, with your repro files next to it in `reports/<same name>/`.
   - Commit them to the branch `duet-reports`; it already exists; fetch it first. Push only that branch, and only files under `reports/`.
   - Tell Stephen in one line after each push ("Report pushed: reports/<name>.md"), and keep going.
6. **Parallel sessions:** several Duet sessions may run at once, each told one item ("run D3"). Then:
   - Run only your item.
   - Write only under `reports/<date>-<your item>*`.
   - Push with `git pull --rebase origin duet-reports`, then push. If the push is refused, repeat up to 5 times.
   - Never force-push, and never edit another session's files.
   - Use your own scratch folder, and your own ports for any local server: 8700 + your item number (D3 → 8703).
7. When the queue is done, finish with one line per item: its report file and its worst finding.
   - If you can't push, give the report in chat as before.

## Claude's side (standing rule from Stephen, 26 Dec 2026)

Whenever it becomes Duet's turn (a fix build is green and a queue item moves from ⏸ to ready, or a new item is queued), Claude tells Stephen right away: in chat, and by phone ping (`notify.mobile_app_stephen_s_phone`, title "🛠️ Workshop: needs you", message "Duet's turn: tell Duet You're up", data channel "Workshop" and tag "workshop", at any hour: no quiet channel, Stephen's call on 26 Dec 2026: "If I'm up, I'll do it. If not whatever."). This ping is on top of the usual Workshop ping limits. Claude never schedules reminders or polls for Duet's reports; Stephen says "You're up" to Claude when Duet is done.

## Queue

Claude updates this queue after each report.

| Item | Prompt | Status |
|---|---|---|
| R14. Final go / no-go on the release candidate (Jan 7) | docs/duet-campaign4.md, section R14 | ⏸ until Claude names the build |
| R13b. Re-check the E8-E19 and R13a/E15/E16 fixes | docs/duet-campaign4.md, section R13b | ✅ Ready (main e59daba1 or later; about 80 credit) |
| E19. Leaflitter sales, claims and Money in depth | docs/duet-campaign4.md, section E19 | Ready (main 3ba1b19a or later; about 30 credit) |
| E18. Corkbark breeding and genetics in depth | docs/duet-campaign4.md, section E18 | Ready (main 3ba1b19a or later; about 30 credit) |
| E17. Home Assistant side in depth | docs/duet-campaign4.md, section E17 | Ready (main 3ba1b19a or later; about 40 credit) |
| E16. Two phones, one keeper | docs/duet-campaign4.md, section E16 | ✅ 2026-12-31 (reports on duet-reports; fixes in progress) |
| E15. Regression sweep after 60+ fixes | docs/duet-campaign4.md, section E15 | ✅ 2026-12-31 (reports on duet-reports; fixes in progress) |
| R13a. Re-check the E1-E7 fixes | docs/duet-campaign4.md, section R13a | ✅ 2026-12-31 (reports on duet-reports; fixes in progress) |
| E1. Every byte survives: upgrades from every store build, backups, imports (all 3 apps) | docs/duet-campaign4.md, section E1 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E2. Dates: the new year, time zones, DST, leap years | docs/duet-campaign4.md, section E2 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E3. Siphon: simulated keepers, day by day (long runs) | docs/duet-campaign4.md, section E3 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E4. Corkbark: simulated keepers, day by day (long runs) | docs/duet-campaign4.md, section E4 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E5. Leaflitter: simulated keepers, day by day (long runs) | docs/duet-campaign4.md, section E5 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E6. Corkbark Govee in depth | docs/duet-campaign4.md, section E6 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E7. iPad, tablets, folds, small phones, big text | docs/duet-campaign4.md, section E7 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E8. Accessibility for real | docs/duet-campaign4.md, section E8 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E9. Pro, Free and the stores' rules | docs/duet-campaign4.md, section E9 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E10. Hostile input and importers | docs/duet-campaign4.md, section E10 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E11. Scale and speed | docs/duet-campaign4.md, section E11 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E12. Reminders and notifications | docs/duet-campaign4.md, section E12 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E13. Robustness | docs/duet-campaign4.md, section E13 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| E14. Fresh eyes against the competition | docs/duet-campaign4.md, section E14 | ✅ 2026-12-31 (reports on duet-reports; fixes: E1-E7 merged in 2bcff42b, E8-E14 in progress) |
| R12. The short go/no-go: re-check the R11 fixes (about 30 credit) | docs/duet-campaign3.md, section R12 | ✅ 2026-12-28: Siphon GO (beta update + iPhone 1.0.2); Corkbark and Leaflitter NO-GO on 1 small blocker each, both fixed on 5dbecdcb with tests 3670-3671 built from Duet's repros. Duet paused for the week (about $16 left); no re-check needed |
| R11. The release test: everything, on the new shared look (massive) | docs/duet-campaign3.md, section R11 | ✅ 2026-12-28: NO-GO all (7 blockers, findings 8-14); all fixed in R12 |
| R10. Re-check the R9 fixes and give the closed-test go/no-go for Corkbark and Leaflitter | docs/duet-campaign3.md, section R10 | ✅ 2026-12-27: NO-GO both (3 blockers); fixed: Duet's 3 blocker repros pass on the merged code (only the repro's own '?' line check and the zero-width Category, new finding 15, still print ✗); closed tests wait for the new look + R11 (owner) |
| R9. Re-check the R8 fixes (Corkbark gear blockers first), and hunt each class again | docs/duet-campaign3.md, section R9 | ✅ 2026-12-27, fixed in 2dc9f773; closed test: yes with caveats |
| R8. Re-check the R7 fixes (and the Due First colors), and hunt each class again | docs/duet-campaign3.md, section R8 | ✅ 2026-12-27, fixed |
| R7. Re-check the R6 fixes (and the Due-first rows), and hunt each class again | docs/duet-campaign3.md, section R7 | ✅ 2026-12-27, fixed |
| R6. Re-check D9, and hunt each problem's whole class | docs/duet-campaign3.md, section R6 | ✅ 2026-12-27, fixed |
| D9. Every field takes only what works, old data, upgrades from the first release | docs/duet-campaign3.md, section D9 | ✅ 2026-12-27, fixing (4 helpers) |
| R5. Re-check the D1–D8 fixes, plus Maintenance Days | docs/duet-campaign3.md, section R5 | ✅ 2026-12-26, fixed |
| D1. New data survives everything (all 3 apps) | docs/duet-campaign3.md, section D1 | ✅ 2026-12-26, fixed |
| D2. Data-loss fuzz, all 3 apps | docs/duet-campaign3.md, section D2 | ✅ 2026-12-26, fixed |
| D3. Dates, trips, seasons, reminders | docs/duet-campaign3.md, section D3 | ✅ 2026-12-26, fixed |
| D4. Importers and hostile files | docs/duet-campaign3.md, section D4 | ✅ 2026-12-26, fixed |
| D5. Corkbark full first round | docs/duet-campaign3.md, section D5 | ✅ 2026-12-26, fixed |
| D6. Leaflitter full first round (lines never mixed) | docs/duet-campaign3.md, section D6 | ✅ 2026-12-26, fixed |
| D7. Privacy, store and Pro promises | docs/duet-campaign3.md, section D7 | ✅ 2026-12-26, fixed |
| D8. Fresh eyes: not cumbersome, accessibility, screens | docs/duet-campaign3.md, section D8 | ✅ 2026-12-26, fixed |
| ZR2. Re-check the ZR fixes (build 88) | docs/duet-recheckZR.md | ✅ 2026-12-20, fixed (7b6af5d) |
| ZR. Re-check the Z fixes (build 87) | docs/duet-recheckZ.md | ✅ 2026-12-20, fixed; released (build 88) |
| Z1. Full regression | docs/duet-final.md, section Z1 | ✅ 2026-12-19, fixed; released (build 87) |
| Z2. Data-loss hunt (fuzz) | docs/duet-final.md, section Z2 | ✅ 2026-12-19, fixed; released (build 87) |
| Z3. Sync chaos | docs/duet-final.md, section Z3 | ✅ 2026-12-19, fixed; released (build 87) |
| Z4. Upgrade paths | docs/duet-final.md, section Z4 | ✅ 2026-12-19, fixed; released (build 87) |
| Z5. Security and privacy | docs/duet-final.md, section Z5 | ✅ 2026-12-19, fixed; released (build 87) |
| Z6. Pro and free limits | docs/duet-final.md, section Z6 | ✅ 2026-12-19, fixed; released (build 87) |
| Z7. Robustness and performance | docs/duet-final.md, section Z7 | ✅ 2026-12-19, fixed; released (build 87) |
| Z8. Fresh eyes, accessibility, store look | docs/duet-final.md, section Z8 | ✅ 2026-12-19, fixed; released (build 87) |
| W1. Fresh-user walkthrough of build 83 | docs/duet-walkthrough83.md | ✅ 2026-12-19, fixed; released |
| N1R. Re-check the N1 fixes | docs/duet-recheckN1.md | ✅ 2026-12-19, fixed; released |
| N1. New features (plants, photos, treatment, quarantine, trend, search) | docs/duet-batch1.md | ✅ 2026-12-19, fixing |
| Round 9 (counts confirmation) | docs/duet-round9.md | ✅ 2026-12-18, fixed |
| I. Play Store readiness | docs/duet-campaign.md, section I | ✅ 2026-12-18, fixing |
| F. Fresh-user walkthrough | docs/duet-campaign.md, section F | ✅ 2026-12-18, fixing |
| E. Security and robustness | docs/duet-campaign.md, section E | ✅ 2026-12-18, fixing |
| A. Sync engine | docs/duet-campaign.md, section A | ✅ 2026-12-18, fixing |
| B. Backup, restore and import | docs/duet-campaign.md, section B | ✅ 2026-12-18, fixing |
| C. Money | docs/duet-campaign.md, section C | ✅ 2026-12-18, fixing |
| D. Dates, time zones and schedules | docs/duet-campaign.md, section D | ✅ 2026-12-18, fixing |
| G. Dashboard card versus app parity | docs/duet-campaign.md, section G | ✅ 2026-12-18, fixing |
| H. Scale and performance | docs/duet-campaign.md, section H | ✅ 2026-12-18, fixing |
| R1. Re-check the campaign fixes | docs/duet-recheck.md | ✅ 2026-12-18, fixed |
| R2. Final check before release | docs/duet-recheck2.md | ✅ 2026-12-18, fixing |
| J. Upgrading to this release | docs/duet-campaign2.md, section J | ✅ 2026-12-18, fixing |
| K. Voice script parity | docs/duet-campaign2.md, section K | ✅ 2026-12-18, fixing |
| Q. Code review for real bugs | docs/duet-campaign2.md, section Q | ✅ 2026-12-18, fixing |
| P. App shell and lifecycle | docs/duet-campaign2.md, section P | ✅ 2026-12-18, fixing |
| O. Accessibility | docs/duet-campaign2.md, section O | ✅ 2026-12-18, fixing |
| R3. Re-check campaign 2 fixes | docs/duet-recheck3.md | ✅ 2026-12-18, fixed |
| R4. Re-check the R3 blockers | docs/duet-recheck4.md | ✅ 2026-12-18, fixed |
| R5. Re-check the R4 blockers | docs/duet-recheck5.md | ✅ 2026-12-19, fixed |
| R6. Re-check the R5 blockers | docs/duet-recheck6.md | ✅ 2026-12-19, fixed |
| R7. Re-check the R6 blockers | docs/duet-recheck7.md | ✅ 2026-12-19, fixed |
| R8. Re-check the R7 blockers | docs/duet-recheck8.md | ✅ 2026-12-19, fixed |
| R9. Re-check the R8 blockers | docs/duet-recheck9.md | ✅ 2026-12-19, fixed; released |

When every item is ✅ and there's nothing new to run, say so and stop.

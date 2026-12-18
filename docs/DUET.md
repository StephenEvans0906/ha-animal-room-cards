# Duet: run the next test

You're testing the Siphon fish-tank app in the repo StephenEvans0906/ha-animal-room-cards. Read this file from branch `counts-from-log`. Read AGENTS.md first.

1. Open the queue below and take the **first item not marked ✅ or ⏳**. If Stephen named an item ("run F"), run that one instead.
2. Its prompt is in the file it points to. Follow that prompt in full.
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
   - Commit them to the branch `duet-reports`; create it from `counts-from-log` if it doesn't exist. Push only that branch, and only files under `reports/`.
   - Then tell Stephen in one line: "Report pushed: reports/<name>.md".
   - If you can't push, give the report in chat as before.

## Queue

Claude updates this queue after each report.

| Item | Prompt | Status |
|---|---|---|
| Round 9 (counts confirmation) | docs/duet-round9.md | ⏳ report not received yet (if you have it, push it as reports/2026-12-18-round9.md) |
| I. Play Store readiness | docs/duet-campaign.md, section I | ✅ 2026-12-18, fixing |
| F. Fresh-user walkthrough | docs/duet-campaign.md, section F | ✅ 2026-12-18, fixing |
| E. Security and robustness | docs/duet-campaign.md, section E | ✅ 2026-12-18, fixing |
| A. Sync engine | docs/duet-campaign.md, section A | ✅ 2026-12-18, fixing |
| B. Backup, restore and import | docs/duet-campaign.md, section B | ✅ 2026-12-18, fixing |
| C. Money | docs/duet-campaign.md, section C | ✅ 2026-12-18, fixing |
| D. Dates, time zones and schedules | docs/duet-campaign.md, section D | ✅ 2026-12-18, fixing |
| G. Dashboard card versus app parity | docs/duet-campaign.md, section G | ✅ 2026-12-18, fixing |
| H. Scale and performance | docs/duet-campaign.md, section H | ✅ 2026-12-18, fixing |
| R1. Re-check the campaign fixes | docs/duet-recheck.md | |

When every item is ✅ and there's nothing new to run, say so and stop.

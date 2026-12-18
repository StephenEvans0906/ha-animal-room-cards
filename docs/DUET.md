# Duet: run the next test

You're testing the Siphon fish-tank app in the repo StephenEvans0906/ha-animal-room-cards. Read this file from branch `counts-from-log`. Read AGENTS.md first.

1. Open the queue below and take the **first item not marked ✅ or ⏳**. If Stephen named an item ("run F"), run that one instead.
2. Its prompt is in the file it points to. Follow that prompt in full.
3. Rules for every run:
   - Don't contact outside services and don't push anything.
   - Report each finding with:
     - a label: DATA, BROKEN, CONFUSING or POLISH;
     - exact repro steps, ideally a runnable test file;
     - expected versus actual;
     - the file and line.
   - Put the worst findings first. Say plainly when an area is clean.
4. Start your report with `Report for <item>` and the commit you tested, so Stephen can paste it straight back to Claude.

## Queue

Claude updates this queue after each report.

| Item | Prompt | Status |
|---|---|---|
| Round 9 (counts confirmation) | docs/duet-round9.md | ⏳ running |
| I. Play Store readiness | docs/duet-campaign.md, section I | |
| F. Fresh-user walkthrough | docs/duet-campaign.md, section F | |
| E. Security and robustness | docs/duet-campaign.md, section E | |
| A. Sync engine | docs/duet-campaign.md, section A | |
| B. Backup, restore and import | docs/duet-campaign.md, section B | |
| C. Money | docs/duet-campaign.md, section C | |
| D. Dates, time zones and schedules | docs/duet-campaign.md, section D | |
| G. Dashboard card versus app parity | docs/duet-campaign.md, section G | |
| H. Scale and performance | docs/duet-campaign.md, section H | |

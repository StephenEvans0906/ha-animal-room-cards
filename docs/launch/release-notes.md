# Siphon: Release Notes For The Next Closed-Test Release

Written 2026-12-23 from the git log on `main` (Cloud Backup `c15e2b0`, widgets `51d9d90`, Share Tank `ea9d8c8`, widget
wording `0bf99d7`).
Update the "What's New" text before you paste it if more features land before you build the bundle (see the pending list at
the end).

## What's New (Paste Into Play Console, Max 500 Characters)

Paste between `<en-US>` and `</en-US>`. 434 characters.

```
Thanks for testing Siphon! New in this build:
• Cloud Backup (Pro): nightly backup to Google Drive or a folder you pick, with restore on a new phone
• Three new widgets: Next Up, Tank and Water Tests
• Log tasks right from the widget (Pro)
• Share Tank: a picture of your tank to post
Testers get Siphon Pro free. Please open Siphon every day or two, log something, and tap Send Feedback (Backup & Phone Data) if anything feels wrong.
```

## Tester Changelog (Fuller, For The Google Group Post)

**Siphon closed test, build of December 23, 2026**

Backup
- **Cloud Backup (Siphon Pro).** In Backup & Phone Data, choose Google Drive (one backup file, kept up to date; Drive keeps
  older versions) or any folder (dated copies: the last 7 days and 4 weeks). It runs every night and shortly after you log
  things. No Google sign-in: you pick the place in Android's own file picker, and Siphon can only see that one file or folder.
- **Restore on a new phone.** Restoring is free (not Pro): pick the backup and Siphon shows what it will bring back before it
  does anything, and keeps a safety copy so you can Undo Last Import.
- **Clear warnings** if the backup can't run: permission lost, folder gone, two failed tries in a row, or no backup for
  3 days.
- The weekly automatic backup on the phone is still there.

Widgets
- **Next Up** (1×1 or 2×1): the one task that is most overdue.
- **Tank** (2×2 and bigger): one tank you pick, with its last water change, the next one due, test values out of range and
  today's tasks.
- **Water Tests** (2×2 and bigger): one tank's last water test against its targets, with Falling and Swing warnings.
- **Due Today** is still there. On every widget, Siphon Pro lets you log a task right there: tap, tap again to confirm,
  tap once more to undo.
- Widgets redraw at midnight, so "today" is always today.

Water
- Warnings when KH, pH or GH keeps falling, or pH or temperature swings between tests.
- Water insights (Pro): how fast nitrate builds after a water change, when it reaches your target, and how often to change
  water to stay under it.

Share Tank
- In a tank, tap 📸 Share Tank for a picture of it to post: its photo (or a drawn scene), stock, plants, gear and a few fun
  stats. Square, Story or Landscape, four colour themes; Share it or Save To Photos. Water values are never on it.

Getting started
- **Try Sample Tanks** on an empty Siphon shows three made-up tanks; **Clear Samples** removes them in one tap (a sample you
  renamed or logged on is kept as yours).

Fixes
- Widget ticks are never lost, even if the app was closed.
- Many small layout and wording fixes from the last test round.

Known issues
- Tablet layouts aren't tuned yet.
- If you uninstall Siphon, the phone's data goes with it: turn on Cloud Backup first (or Export, then Full Backup).

## Still Coming (Not In This Build)

Add a line to "What's New" only when the feature is on `main` before you run the **play** workflow: spreadsheet and app
import, a guided first tank, actionable reminders (Done / Snooze on the notification), calculators and species info.


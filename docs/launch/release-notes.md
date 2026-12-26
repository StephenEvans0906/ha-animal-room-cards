# Siphon: Release Notes For The Next Closed-Test Release

> **Out of date:** this was the text for Play build 8 (1.0.8), already released to testers on Dec 24. The text for the next release is in `store/update2-whats-new.md` (Play) and `store/ios/release-1.0.1.md` (iPhone).

Written 2026-12-23 from the git log on `main` (Cloud Backup `c15e2b0`, widgets `51d9d90`, Share Tank `ea9d8c8`, widget
wording `0bf99d7`, onboarding `115a928`, spreadsheet import `d7b6590`, species guide `edefc0b`, reminders `c47fc74`, calculators `19c9142`).
Update the "What's New" text before you paste it if more features land before you build the bundle (see the pending list at
the end).

## What's New (Paste Into Play Console, Max 500 Characters)

Paste between `<en-US>` and `</en-US>`. 496 characters.

```
New in this build:
• Guided first tank, or explore a sample tank
• Import from a spreadsheet (CSV or Excel)
• Guides: 554 species, 167 plants; Will It Fit?
• Calculators: water change, dosing and more
• Cloud Backup (Pro), new widgets, Share Tank
• Reminders (Pro): Log It from the notification
• Tank Journal (Pro): a printable PDF of a tank's year
• Report A Problem: you see it all before sending
Testers get Pro free. Please open Siphon every day or two; Send Feedback: More, Help & Feedback.
```

## Tester Changelog (Fuller, For The Google Group Post)

**Siphon closed test, build of December 23, 2026**

Backup
- **Cloud Backup (Siphon Pro).** In More, Backup & Restore, choose Google Drive (one backup file, kept up to date; Drive keeps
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
  stats. Square, Story or Landscape, four color themes; Share it or Save To Photos. Water values are never on it.

Getting started
- **Set Up My First Tank**: a guided setup, about a minute, skip any step. Or **Explore With A Sample Tank** first (it's
  never counted, never backed up, and Remove Sample Tank clears it).
- **Import From Spreadsheet Or App** (free, in More): bring water tests, water changes, livestock and purchases over from CSV or Excel
  (Google Sheets and Excel exports work). Siphon shows a preview first, and Undo puts it back.
- **Faster first tank:** pick your fish from Popular Picks for the kind of tank (or search the species guide) and type
  How Many right there; Siphon logs them so the counts are right from day one. A first-time app shows just the welcome,
  without the empty buttons around it.
- **Little moments:** your first tank and your first water change get a short, quiet celebration (once, and it closes by
  itself). The tour shows once per phone and lets you log your real water change while it points at the button.
- **Sane Back button:** in the setup, Back goes to the step before (your answers stay); during the tour it ends the tour.
- An import started from the welcome now lands on your imported tanks.
- Large text: the tour never covers the button it points at, and Backup & Phone Data no longer scrolls sideways at the
  biggest font size.

Reminders
- **Reminders you can act on (Siphon Pro):** one notification per task that's due, with **Log It**, **In 2 Hours**,
  **Tomorrow** and **Open**. Logging from the notification shows up in Siphon and on the widgets.
- **Smart Reminders: your usual rhythm (free).** No setup: once a task has been logged 4 times, Siphon learns how often you
  really do it (water changes, each filter or piece of gear, water tests, each dose, feeding) and says so gently when it's
  been longer than usual: "You usually change Black Rose's water every 6 days. It's been 9." It shows on the tank's tile
  and in its popup under **Your Usual Rhythm**. One-off gaps (a missed week) don't count, and it follows you when your
  habit changes. Where a task already has a schedule, it says both on one line and offers **Use My Usual 6 Days** (with
  Undo). Never on archived, planned or sample tanks.
- **Usual Rhythm nudges on your phone (Siphon Pro, with Phone Reminders):** the same nudges join that day's one reminder,
  at your reminder time (never a notification of their own, at most a few times). Turn them off with **🔁 Usual Rhythm**
  in Phone Reminders.

Calculators (free)
- Water change, dosing, medication course, tank volume and a unit converter, filled in from the tank you're in. Save the
  answer to the tank's size or its doses, or start a treatment from it.

Species guide
- 554 built-in species (fish, shrimp, snails, crabs and more): Siphon suggests a match as you type livestock, shows a care
  card, warns about tankmates (Species Tips), and offers Suggested Targets for your water tests with Use These.
- **Will It Fit? (check before you buy).** In any tank, tap 🛒 Will It Fit? under Livestock, search the guide and pick how
  many: Siphon shows Conflicts, Worth Knowing and Good To Go for that tank, naming each tankmate involved (fin nippers and
  long fins, bullies, predators both ways, group size, tank size, fresh or salt) and the water range they all share. It also
  shows a one-line check under Added and Purchase as you type a new fish. Free; **Which Of My Tanks Fits Best?** ranks
  every tank (Siphon Pro).

Plant Guide (free)
- 167 built-in aquarium plants (stems, Rotala and Ludwigia varieties, crypts, swords, vals, carpets, Anubias, Java Fern,
  Bucephalandra, mosses and floaters): Siphon offers "Add Care Info For X?" for the plants in your Tank Map (your plant
  names stay as they are), shows a care card with light, CO2, growth, temperature, height and how to propagate, and
  gives Plant Tips: a plant that needs CO2 in a tank without it, more light than the tank's Light For Plants, a carpet
  that needs stronger light, a temperature target outside its range, crypts that may melt after planting, and Anubias
  or Java Fern whose rhizome shouldn't be buried. Tips can be hidden or turned off.

Fixes
- Tasks logged from a widget are saved the next time Siphon opens, even if the app was closed.
- Many small layout and wording fixes from the last test round.

Known issues
- Tablet layouts aren't tuned yet.
- If you uninstall Siphon, the phone's data goes with it: turn on Cloud Backup first (or Export, then Full Backup).

## Still Coming (Not In This Build)

Add a line to "What's New" only when the feature is on `main` before you run the **play** workflow. Nothing is pending as of 2026-12-23.


# Known Issues

These are rare cases, almost all of them when **two devices edit the same tank while out of sync** (for example,
the phone offline and the dashboard used at the same time). Counts stay right in every case below unless it says
otherwise; what can go wrong is a name or which row an entry is shown under. The fix in each case is a quick
Count or rename on one device.

## When two devices edit while out of sync
- **A row removed on one device and renamed on the other:** after the sync the rename can be lost when the phone's
  copy wins. The count is right.
- **A chain of renames (A → B → C) on the losing device:** only the last name may survive, or the row may keep its
  old name. The count is right.
- **Two rows swapped by name on the dashboard while the phone was offline:** the phone may show the old names
  until the next edit. Counts follow the rows, not the names.
- **A row removed on one device while the other logs a Sale or Loss for it:** the row stays removed. Only an Added or
  Count logged after the removal brings it back.
- **Clocks that disagree between devices:** "newer wins" uses each device's clock. A device whose clock is off by some
  amount can lose an edit made up to that long after the other device's edit of the same setting (a clock 2 hours behind
  loses an edit made half an hour later, with no message; Duet E16 #4). Phones that set their clock from the network
  are off by seconds at most.
  A clock set wrong by hand is not detected or warned about (deferred until after launch: Stephen, Jan 1 2027).
- **A rename on the losing device that matches an existing name:** the kept row becomes "Name 2".

## Counts in unusual histories
- **A one-row tank:** old entries with no fish name count toward the only row, judged when the row is first touched.
  If a second row is added later, those old entries stay with the first row.
- **Two rows with the same word in their names** (for example "Red Cherry" and "Red Cherry Grow-Outs"): an old
  voice entry with only "cherry" goes to the first row containing the word.
- **Text counts ("lots", "a few"):** a text count lasts until the next number Count. The day it starts uses the
  device's time zone, so two devices in different time zones can disagree by a day on very old entries.
- **A Count dated before older entries (backdated):** it applies at its own date; entries after it still count on top.
  The Count's note may read oddly ("was N") because N is worked out at the time it was typed.
- **More sold or lost than the row had, then a backdated Added:** the order of entries can make the row read lower than
  expected. A Count fixes it.

## Other
- **Two phones backing up to one Cloud Backup file** (all three apps, Android): the nightly backup doesn't check whether
  another phone wrote the file since this phone's last copy, so the last phone to back up wins and a later restore can
  miss the other phone's changes (Duet E16 #1). Deferred until after launch (Stephen, Jan 1 2027); use one phone per
  backup file until then.
- **Photos stay on the device** that took them, except in the phone apps signed in to the Home Assistant link and on the dashboard's App tabs (`layout: "app"` with the add-on), which share them through Home Assistant's media folder (docs/launch/roomapps-photosync.md).
- **Pro in the store builds:** all three apps sell Pro through Google Play Billing (and the App Store on iPhone) once a build without `proForAll` / `pro_for_all` goes to production; the closed test's builds give every tester Pro.

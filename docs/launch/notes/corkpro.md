# Corkbark Pro features (Dec 30 2026): commits to fold into the next-update coverage files

Stephen's Dec 30 approval: Siphon's weekly Automatic Backup, free, and Cloud Backup in Pro, ported to Corkbark (and to
Leaflitter, which had neither); a Genetics Calculator in Corkbark Pro (ball python and leopard gecko). Each line: short
sha · app(s) · one plain-English user-facing line for the notes. Not yet in any coverage file; the notes helper folds them in.

- bee9e4d3 · Corkbark, Leaflitter · New, free: a weekly Automatic Backup. Once a week the app keeps a copy of your animals (colonies), log and freezer (supplies) on the phone, plus the copy before it, and Backup & Restore (Leaflitter: More → Automatic Backup) can restore or share either one.
- bee9e4d3 · Corkbark · New in Corkbark Pro: the Genetics Calculator. Pick a female and a male ball python or leopard gecko, from a pairing on the Breeding screen ("🧬 Odds") or on their own (More → Genetics Calculator), and see every possible baby with its odds: recessives, hets and 66% / 50% possible hets, super forms, dominant genes and named combinations, with health notes (Spider wobble, Champagne, Enigma Syndrome, Lemon Frost tumors, Blue-Eyed Leucistic pairings). Free shows an example and a button that opens the Pro sheet.
- bee9e4d3 · Corkbark · The Pro sheet lists what Pro adds: the Genetics Calculator, Cloud Backup (on Android) and no animal limit.
- 14f76d46 · Corkbark, Leaflitter · New in Pro (Android): Cloud Backup, as in Siphon. Every night and after changes, your animals (colonies), log, settings and photos are backed up to one file on Google Drive or to a folder you choose, and a new phone restores from it. Restoring is free; Free users see what it does and a button that opens the Pro sheet. Corkbark: Backup & Restore. Leaflitter: More → Cloud Backup.
- 483d53d2 · Leaflitter · The Cloud Backup sheet shows its title once.
- d19359cf · Corkbark · The Genetics Calculator row in More has a line icon like the other rows.

Not user-facing (for the record):
- 14f76d46 · Siphon · drivebackup.js's rules now take another app's names (forApp); Siphon's own behaviour, names and words are unchanged (tests 140-146). Its native Cloud Backup code is copied into Corkbark and Leaflitter with only the names changed (apps/shared/android/roombackup.js).

Cloud Backup needs the RoomBackup plugin, which only the Android builds have: on iPhone (Corkbark, Leaflitter) there is no
Cloud Backup card or row, and the Pro sheet doesn't list it, as Siphon on iPhone.

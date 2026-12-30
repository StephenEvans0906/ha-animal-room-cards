# Leaflitter weekly round (leaftend, Dec 30 2026): commits to fold into the next-update coverage files

From docs/launch/review-leaflitter.md: a keeper with about 25 bins wants a fast weekly round. Everything here is free.
Each line: short sha · app(s) · one plain-English user-facing line for the notes. Not yet in any coverage file
(leaflitter-play-next.json, leaflitter-ios-1.0.1.json); the notes helper folds them in.

## Commits

- 755aa71f · Leaflitter (and the Isopod Grove dashboard card) · A colony added this week and never misted no longer shows "Tended" or "✓ This Wk"; a colony with a job overdue says which one in its red status line; the Due count on Colonies matches the Today badge; Litter / Substrate Top-Up is due every 30 days unless you set it, so it reaches Today; the Arrival Checklist's protein step follows the colony's protein schedule; "Springtails" asks which springtail and takes its care from the guide.
- 1394c57f · Leaflitter · The Pet Sitter Sheet uses the same Top-Up days as Today.
- 21416439 · Leaflitter (and the Isopod Grove dashboard card's Edit Bin) · Today's Tending Round: bin by bin in rack order, each bin's due jobs as one-tap toggles (a second tap takes it back) plus Looks Fine, All Done for each rack, and an "18 Of 54 Done" line; done bins stay, struck through; By Job keeps the old list. New Rack Or Shelf on each colony (Edit Bin, or Racks And Shelves for all at once) and Sort Colonies (Rack Or Shelf, Name, Most Due First). + Log opens a Log sheet like Siphon's: pick a colony and what you did, 2 taps; Several Colonies logs one thing for many at once, with one Undo. The colony page's Log tab is now History; its Misted + Fed, Protein and Calcium buttons open menus (Misted Only, Fed Only, the last foods), and Top-Up and Looks Fine are one tap. Count Estimate (count one patch by tally or on a photo, times the patches in the bin) and Breeding Pace on the Growth tab. Today asks once to turn on reminders.
- 259a18c4 · Leaflitter, Corkbark · Leaflitter: a bin with two or more jobs has its own All Done, and the round's rows are tighter. Leaflitter and Corkbark: the floating + Log is no longer drawn over a colony's or animal's History tab, where it covered the first entry's Edit and Delete. A spreadsheet import's Rack column now sets each colony's Rack Or Shelf.
- (no user-facing change) a91804fe, 23e1b263: merges of main, dist rebuilt.

## Weekly round, taps (25 bins, 5 racks, 55 jobs due)

- Before: Tend All 1 + Protein 12 + Calcium 24 + Problem Cleared 1 = 38 taps; Top-Up had no schedule (5 taps a bin from the colony's Log form, about 125 for 25 bins).
- After: All Done on each rack 5 + Problem Cleared 1 = 6 taps; or bin by bin, one tap a bin (a bin's All Done or its one job) = about 25 taps; or each job on its own = 55 taps. Top-Up is in the round; Top-Up for every bin at once from + Log (Several Colonies, Select All, Top-Up, Log For 25 Colonies) = 5 taps.

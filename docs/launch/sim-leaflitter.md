# Leaflitter: Simulated User Run

- **Personas:** 5 simulated keepers: First-Time Beginner (2 bins, Free), Weekly Keeper (25 bins, Pro), Seller (25 bins, Pro Lifetime), Rare Collector (80 bins, Pro), Casual Burst Logger (3 bins, Free).
- **Days simulated:** 245 in total (45, 60, 60, 45 and 50 days), all on origin/main 2f7e24df.
- **Money and stock trust:** the per-bin breeding reserve hides sale stock, a trade can count as cash income, and a sale with no bin picked doesn't lower the count.
- **Collectors may quit at import:** Species and lineage columns are dropped, every schedule starts overdue, there is no way to undo an import, and the export can't be imported back.
- **Hidden or misleading key actions:** 4 of 5 personas were caught by "Tend All" doing only misting. Archive, Away Dates, Maintenance Days and the rack editor were all hard to find.

## Already In Progress

Not ranked below; these are being fixed now.

- **Reminder Flood:** one notification per bin plus a summary (up to 56 in a weekend), not the one daily summary the sheet promises. Hit by all 4 personas with reminders on; the Seller and Collector turned reminders off because of it.
- **Reminders Planned Too Few Days Ahead.**
- **"On These Days" Repeats.**

Related small items that the reminder work may want to pick up: #17 (the More row says "Off" after turning reminders on) and #29 (the summary count is off by one).

## Ranked List

Size: S = under a day, M = a few days, L = a week or more.

### Money, Stock And Data Trust

**1. Breeding Reserve Hides Sale Stock**
- Severity: Bug · Personas: Seller (1) · Size: M
- What happens: the Available List keeps 20 animals back in every bin, so splitting a line into starter bins to sell drops it to 0 Ready (Milkback: 60 animals in 3 bins, 0 Ready). A typed Ready is refused ("Ready Can Be At Most 0") and claims are refused, so a buyer waited 54 days.
- Fix: count the reserve per line, not per bin; add a "Sale Stock (No Reserve)" switch on a bin; let a typed Ready override.

**2. Trades Count As Cash Income**
- Severity: Bug · Personas: Seller (1) · Size: S
- What happens: on a Traded sale, picking the bin fills "Total Received $" with the line price, and Money counted +$35 for a cashless trade.
- Fix: leave money fields blank when the type is Traded; mark any prefilled money field so it is visibly a guess.

**3. Sale With No Bin Doesn't Lower The Count**
- Severity: Bug · Personas: Seller (1) · Size: S
- What happens: a quick expo sale typed as "calico vulgare" with no bin picked saved as General, so the count stayed the same and the list could oversell. "Needs A Look" didn't flag it (it flagged a purchase marked Other instead).
- Fix: match What to a bin (the app already matches names elsewhere) or ask before saving to General; flag isopod sales with no bin in Needs A Look, and stop treating Other as missing.

**4. Refunds And Money Export Are Inconsistent**
- Severity: Bug · Personas: Seller (1) · Size: S
- What happens: Breeder Money files a DOA refund under "Fees" ($14.62) while the Sales Log ignores it ($3.94). The Money CSV puts the refund in the original sale's month and shows `14.620000000000001`.
- Fix: show Refunds as their own figure everywhere; export each refund as its own dated row; round to cents.

**5. Import Drops Species And Lineage**
- Severity: Bug · Personas: Collector (1) · Size: L
- What happens: a "Species" column (even the template's own) goes into Notes as text, so no bin gets a species or guide link. Parent, Source and Shelf are "Not Used", and Line / Generation / From can't be imported at all. There is no column mapping.
- Fix: add a mapping step (one dropdown per column), map Species to the species field with an auto guide link for exact matches, and add Line / Generation / From to the template. Put unmapped columns in Notes, one per line, and don't copy mapped columns into Notes as well.

**6. No Way To Take Back An Import**
- Severity: Missing · Personas: Collector (1) · Size: M
- What happens: once the Undo toast is gone, 80 wrongly imported bins can only be removed by clearing the whole app. There is no multi-select delete and no erase in Phone Data.
- Fix: keep "Undo Last Import" in the import sheet and Phone Data for a few days; add delete to the multi-select.

**7. Export Can't Be Imported Back**
- Severity: Missing · Personas: Collector (1) · Size: M
- What happens: the Bins CSV has no Species, Rack, Line, Generation or From columns, so it can't round-trip. The collector said this would make them cancel.
- Fix: export the same columns the importer reads, plus lineage.

**8. Split Loses Lineage And Can Go Into The Wrong Species**
- Severity: Bug · Personas: Collector, Beginner (2) · Size: M
- What happens: the new bin is named after the parent's bin code ("R1-S1-1 Rubber Ducky A #2"), with no rack, notes, line, source or generation, and the sheet has no name or rack field. The "Into" list offers a Dairy Cow bin for a Powder Orange split, which the guide says won't happen.
- Fix: add Name and Rack to Split; copy line, source and rack, and add 1 to the generation; only list same-species bins in "Into".

**9. Buyer Page Says "Paid You $0" For A Paid Claim**
- Severity: Bug · Personas: Seller (1) · Size: S
- What happens: the Buyer Book header says "Paid You $0" next to a claim marked "Paid · $80".
- Fix: count paid claims, or say "Paid, Not Logged Yet: $80".

**10. Store Listing Gives Two Species Counts**
- Severity: Bug · Personas: Beginner, Casual (2) · Size: S
- What happens: the iOS promo text says 201 species and the description heading says 166. The app says 201.
- Fix: change the description in `store/ios-leaflitter/listing.md` to 201 (check the Android listing too).

**11. Guide Match Ignores The Genus**
- Severity: Bug · Personas: Collector (1) · Size: S
- What happens: "Porcellio laevis Orange Cream" was matched to Orange Cream (*Porcellionides pruinosus*). The prompt says "several with this name" but shows one.
- Fix: score the genus too and warn when it differs; say "Is This It?" when there is one match.

**12. Springtails Filed As Isopods In Money**
- Severity: Bug · Personas: Beginner (1) · Size: S
- What happens: a springtail culture purchase shows as "Isopods · White Springtails" under the Isopods category.
- Fix: use the colony's kind for the Money category.

**13. Shipping Details Possibly Dropped On A Plain Sale**
- Severity: Bug (needs a check) · Personas: Seller (1) · Size: S
- What happens: Heat Pack and carrier filled in on a plain Sale weren't saved ("Not Marked As Shipped"); the same section saved from a claim. The harness may have filled a collapsed section.
- Fix: check on a device that filled shipping fields are never silently dropped.

### Things That Make People Quit

**14. "Tend All" Only Does Misting**
- Severity: Friction · Personas: Beginner, Casual, Seller, Collector (4) · Size: S
- What happens: "Tend All" logs Misted + Fed only, then greys out while protein and other jobs are still due. The button that does everything is a small "✓ All Done", which reads like a status.
- Fix: make Tend All do every due job (or let you pick jobs), keep it enabled while anything is due, and drop or rename the second button ("Mark All Done").

**15. Imported Schedules All Start Overdue, On The Same Night**
- Severity: Friction · Personas: Collector (1) · Size: M
- What happens: after import, every protein, calcium and top-up job is overdue (dated from Acquired, up to 352 days): 240 due on day 1. They stay lined up for good: 169 due on day 31.
- Fix: offer "I'm Caught Up, Start Schedules Today" at import, or read Last Protein / Last Calcium columns, and spread the first dates.

**16. Archive Looks Like It Does Nothing**
- Severity: Bug · Personas: Beginner (1) · Size: S
- What happens: tapping Archive scrolls to the top and turns the now-hidden button into "Tap Again To Archive", which then reverts. It took 3 tries, and it's the step the Free-limit sheet tells you to take. Checking an Arrival Checklist item jumps to the top the same way.
- Fix: keep the scroll position (likely one shared re-render cause); confirm with a sheet or a toast that has an Archive button.

**17. Daily Reminder Row Says "Off" Right After Turning It On**
- Severity: Bug · Personas: Beginner, Seller (2) · Size: S
- What happens: after the "Reminders On" toast, More still says "Daily Reminder Off" until the app is reopened.
- Fix: re-render the row when the sheet closes.

**18. Jargon In Buttons, And Tapping An Unknown Job Logs It**
- Severity: Friction · Personas: Beginner (1) · Size: S
- What happens: the beginner couldn't find a "babies" button and logged a Note instead of "Mancae Spotted". Tapping "Top-Up" to find out what it meant logged a substrate top-up as done.
- Fix: plain words first, jargon in brackets: "Babies (Mancae) Spotted", "Top Up Leaf Litter", "Protein (Fish Flakes)", "Calcium (Cuttlebone)", the same in buttons, Today and notifications.

**19. Expired Holds Are Silent**
- Severity: Friction · Personas: Seller (1) · Size: M
- What happens: a hold ending raises no alert or badge anywhere; "Hold Ended" only shows 3 taps deep in the claims sheet. It happened twice.
- Fix: show ended holds on Today, a reminder on the hold's last day, and a badge with claimed / held / ended / paid-to-ship counts.

**20. Away Dates Hidden In The Pet Sitter Sheet**
- Severity: Friction · Personas: Casual (1) · Size: S
- What happens: "Pause Today And Reminders While I'm Away" lives in Pet Sitter Sheet; a keeper with no sitter found it a month after a 2-week trip.
- Fix: give Away its own More row and a "Going Away?" link on Today; after a 7+ day gap, offer "Mark The Gap As Away" on first open.

**21. Calcium Nags When Cuttlebone Is Always In**
- Severity: Friction · Personas: Beginner, Casual (2) · Size: S
- What happens: a 30-day "Calcium Overdue" job appears while the guide says calcium is "always in". Turning it off means Edit › Care Schedule › 0.
- Fix: make Calcium a "Kept In" check (or off) by default when the guide says always in.

**22. Maintenance Days Is Hard To Find And Doesn't Explain Itself**
- Severity: Friction · Personas: Weekly Keeper, Collector (2) · Size: S
- What happens: the setting that makes a weekly round work is only in More, under a name that didn't read as "care day". Schedules that don't fit (2/week misting, 3-day misting) silently keep off-day dates and reminders.
- Fix: ask "Which Days Do You Tend?" when reminders are turned on; consider "Care Days"; say on the bin when a schedule can't fit the chosen days.

**23. Rack Setup One Bin At A Time (The Fast Editor Is Hidden)**
- Severity: Friction · Personas: Weekly Keeper, Collector (2) · Size: S
- What happens: the Weekly Keeper spent about 125 taps setting racks through each bin's Edit sheet. The Collector found the one-screen "Set Racks And Shelves" editor, but only under Sort › Rack Or Shelf. Add A Colony has no rack field.
- Fix: link the editor from Colony Tools and the Several Colonies sheet; add a Rack field (with racks already used) to Add A Colony and Add Several Bins.

### Taps Saved

**24. No "All Done" For A Whole Job Or A Whole Rack's Check**
- Severity: Friction · Personas: Weekly Keeper, Collector (2) · Size: M
- What happens: By Job groups ("Protein (25)") have no do-all button, so a protein night for 80 bins is 20 shelf taps. The mold/mite "Looks Fine" check isn't part of a rack's All Done (25 single taps in week 1).
- Fix: an All Done on each By Job group; Looks Fine as a rack and round action.

**25. Several Colonies Sheet Forgets, And The Bin Picker Can't Search**
- Severity: Friction · Personas: Weekly Keeper, Seller (2) · Size: M
- What happens: Several Colonies mode and its selection reset each time, so each extra weekly job is 5-6 taps; there's no "select Rack A" and one job per log. In single mode the colony chip row shows only 3 of 29 bins with no search.
- Fix: remember the mode and selection; add rack chips; allow several jobs per log; add search to single mode.

**26. Problem Status Shows Only A Date**
- Severity: Friction · Personas: Weekly Keeper, Collector, Casual, Beginner (4) · Size: S
- What happens: after logging mites or mold, the bin and its row say a red "Jan 17", not what the problem is. "Problem Cleared" is only on Today, not on the bin page.
- Fix: "Grain Mites Since Jan 17" with a Mark Cleared button on the bin's problem banner.

**27. Selling Tools Are 3 Taps Deep**
- Severity: Friction · Personas: Seller (1) · Size: S
- What happens: Claims, Available List and Buyer Book all sit under Money › Sales Log, and tab taps don't close an open sheet.
- Fix: a Selling shortcut on Colonies or Today (see Decisions); let tab taps close sheets.

**28. Seller Retyping: Buyers, Shipping Defaults, Prices, List Choices**
- Severity: Friction · Personas: Seller (1) · Size: M
- What happens: typing "Priya" made a duplicate of "Priya S" that can't be renamed, merged or deleted. Platform, carrier and heat pack aren't remembered. Claim and sale prices don't reach the Available List, and lines removed from the list come back the next day.
- Fix: buyer suggestions plus rename/merge/delete; remember the last shipping values; default list prices from the last claim or sale; save each line's include choice.

**29. Summary Notification Count Is Off By One**
- Severity: Bug · Personas: Weekly Keeper (1) · Size: S
- What happens: "25 Colonies To Tend" while Today showed 26 due (a bin on its own schedule was left out). Today also said "0 Of 1 Done" with 2 bins listed.
- Fix: build the summary and Today's count from the same list (worth folding into the reminder work).

**30. Waitlist Doesn't Turn Into Claims**
- Severity: Missing · Personas: Seller (1) · Size: M
- What happens: counting a bin or releasing a claim doesn't say who's waiting; a bin page shows "1 Waiting: Priya S" with no Claim button; a refused claim doesn't offer the waitlist.
- Fix: one-tap waitlist → claim; offer the waitlist when a claim is refused.

**31. Misted + Fed On A Bin Page Opens A Menu**
- Severity: Friction · Personas: Beginner, Casual (2) · Size: S
- What happens: the list card logs in one tap, but the bin page opens a 3-item menu; the Casual keeper tapped Back thinking it had logged.
- Fix: one tap logs; the menu goes on the chevron or a long-press.

**32. Undoing A Done Job By Accident Hides It**
- Severity: Bug · Personas: Weekly Keeper (1) · Size: S
- What happens: one stray tap on a struck-through "Done" chip undoes it, and the chip then disappears from Today, so it must be logged again from the bin.
- Fix: keep undone chips on the round for the session.

**33. Count Fields Accept Different Input**
- Severity: Friction · Personas: Beginner, Casual (2) · Size: S
- What happens: Add accepts "about 20" but Count Update refuses "maybe 15"; Starter Size refuses "10+" and looks like the same question as Rough Count.
- Fix: one parser for every count field; merge or explain Starter Size.

**34. Shipping Money And Heat Pack Supplies**
- Severity: Missing · Personas: Seller (1) · Size: M
- What happens: no field for shipping charged or postage cost; a heat pack on a sale doesn't come off the heat pack Supply; a purchase doesn't add to Supplies; a trade has no "received" side; shipping a batch is the same 9 steps per order.
- Fix: shipping charged / postage on sales, Supply links for heat packs, and a "Ship All Paid" batch.

**35. Labels One Bin At A Time, Without Lineage**
- Severity: Missing · Personas: Collector (1) · Size: M
- What happens: each label is its own PDF with name, date and QR only; batch printing is only offered in a toast after Add Several Bins.
- Fix: print labels for a shelf, rack or selection from Colony Tools, with optional Line · Gen · From and Rack lines.

**36. Linking Guides And Counting Are Per Bin**
- Severity: Friction · Personas: Collector (1) · Size: M
- What happens: guide links take 3 taps × 80 bins, with "Use For <Bin>" at the bottom of a long page; a shelf count is 5-6 taps per bin.
- Fix: a species/line grid like Set Racks And Shelves; a Count Session grid to type counts down a shelf.

**37. Free-Limit Sheet Has No Way To Archive**
- Severity: Friction · Personas: Beginner (1) · Size: S
- What happens: hitting 5 colonies says "Archive One" with no link; Archive is at the bottom of the Details tab. A springtail culture counting toward the 5 was a surprise.
- Fix: list colonies with an Archive button inside the sheet, and say what counts (see Decisions).

### Polish

**38. Mold And Mites Come With No Advice**
- Friction · Beginner (1) · S · Show the species' Watch Out tip after logging mold or mites.

**39. Weekly Tending Strip Stays Empty**
- Bug · Beginner (1) · S · "No Weekly History Yet" after 5 weeks of logs; check what feeds the strip.

**40. Room Over Time Shows Splits And Imports As Arrivals**
- Bug · Beginner, Collector (2) · S · Mark split-ins as splits (the legend's "Split Out" never appears); don't plot import dates as growth.

**41. Toasts And Bottom Bars Cover Forms**
- Friction · Beginner, Casual, Weekly Keeper (3) · S · Toasts sit over fields and follow you to another bin; the Add sheet's Cancel/Add bar covers Rough Count and What I Paid; the "+ Log" button covers the last card on small screens. Shorter toasts, cleared on page change; pad lists.

**42. Square List Image: Last Row Hits The Footer**
- Bug · Seller (1) · S · Reserve the footer's height. Also catch Copy As Text's raw clipboard error and suggest Share.

**43. Log Tab Order And Grouping**
- Friction · Collector, Weekly Keeper (2) · S · Imported entries show in reverse file order; one weekly round is about 104 separate entries. Sort by date; group bulk logs into one entry.

**44. Wording And Format Fixes**
- Polish · Several (4) · S · "Cubaris Sp." (keep "sp." lowercase); "~" on exact counts; "Problem Cleared" reads like a status ("Mark Cleared"); "Ready" reads like days ("Starters Ready"); "Avg $4" is per isopod (show per starter); the Money chart's top label reads like a year total; notifications say "Misting" where the button says "Misted + Fed"; "Added Springtails (Springtails)" should name the culture; "white springtails" silently picked Temperate White.

**45. Smaller Gaps**
- Polish · Several · S each · Coming Up is one 70-name paragraph (group by shelf); What's New stops at 1.0.1; the import picker says nothing about formats; the restore confirm shows "84 1050 0" with no labels; "Tended" shows next to "No Misting Date Yet"; a purchase links to one bin only; Automatic Backup stuck on "Checking…" in one run (likely the harness; the Casual run's weekly backup worked; check on a device).

## Decisions For Stephen

- **Do springtail and cleanup-crew cultures count toward the Free 5 colonies?** Recommendation: don't count them; the Beginner hit the limit only because of one, and it reads as unfair rather than as a reason to pay.
- **Breeding reserve model (per bin today).** Recommendation: move to a per-line reserve plus a per-bin "Sale Stock" switch, since selling is Pro's main draw and the current model breaks it.
- **Is full export (with species, rack and lineage) a Free feature?** Recommendation: yes, export stays free and complete; it's a trust promise, and the Collector named lossy export as their reason to cancel.
- **Invest in collector records (column-mapping import, lineage on splits and labels)?** Recommendation: yes, start with the import mapping; 80-bin collectors are certain Pro payers and import is their first hour.
- **Give Selling its own entry outside Money.** Recommendation: a Selling shortcut on Today/Colonies with a badge, not a new tab; it keeps the tab bar the same for Free users.
- **Plain words or hobby words in the main buttons?** Recommendation: plain words first, hobby term in brackets, across buttons, Today and notifications.
- **Add shipping money and supply tracking to sales (Pro).** Recommendation: yes, add shipping charged and postage to Pro sales; leave Supplies linking for later.
- **Free vs Pro for small keepers.** Recommendation: keep Free at 5 colonies; the two small-collection personas were happy on Free and wouldn't pay, which is the intended shape.

## Worked Well

- Guide matching on Add ("dairy cows", "powder orange") with the care card filled in; the Arrival Checklist for first-timers.
- Count Estimate quick tally ("6 × 8 = About 48"), loved by both small-collection personas.
- Rack/shelf grouping on Today with a per-rack All Done (13-19 taps for a 25-bin weekly round), and the Set Racks And Shelves editor.
- Problem Cleared coming back on the next round; the "Already Saved" double-log guard; Undo on every save.
- Seller flow: a Paid claim → Log Sale fills everything, cuts the count, offers Remove From Waitlist; tracking, Copy Tracking and Buyer Reports DOA with refund; Available List merges split bins and guards against over-claiming.
- Backup → new phone → restore was perfect (84 bins, 1050 entries, lineage, Pro); the weekly automatic backup ran with no setup.
- Coming back after 2 weeks showed a calm "Overdue 8d" list, not a wall of red; loss chips (Too Hot / Dried Out / Too Wet).
- The Free-limit message was honest and kept the half-filled form.

# Corkbark: Simulated User Run

- **Personas:** 5 simulated keepers: First-Time Ball Python Owner (1 snake, Free), Spreadsheet Migrator (40 mixed animals, Pro Monthly, large text), Weekly Feeder (15 mixed animals, Pro Yearly), Ball Python Breeder (12 adults plus 14 hatchlings, Pro Lifetime), Parent Of A Kid's Leopard Gecko (1 gecko, Free).
- **Days simulated:** 278 in total (40, 40, 60, 93 and 45 days), all on origin/main 2f7e24df.
- **Records that are wrong:** Done For All logged feeds that never happened, a refusal during In Blue silently ended In Blue, the two calcium trackers disagree by six weeks, and one-tap Fed quietly adds the last dusting.
- **Reasons people may quit:** hatchlings and gravid females nagged to feed, humidity warnings repeated with no advice, no catch-up after a week away, and no breeding reminders at all for the breeder.
- **Biggest tap costs:** no batch Weigh or Shed, no bulk edit for intervals, prey or Log Only, and Refused and Shed each open the full form.

## Already In Progress

Not ranked below; these are being fixed now.

- **Notification Flood:** one notification per animal plus a summary (17 in 3 days for 12 animals, 13-18 every evening for 40). Becoming one daily summary. Hit by the Migrator, Weekly Feeder and Breeder; the Breeder would have turned reminders off by week 2.
- **Reminders Planned Too Few Days Ahead:** the Weekly Feeder got no Sunday reminder unless they opened the app mid-week and missed a whole feeding day. The Parent saw the same thing from the other side: reminders stopped after about 6 days without opening the app. Please check the fix covers both.
- **"On These Days" Repeats.**
- **Spreadsheet Import:** Last Fed, Feed Every, Prey, Last Shed and Weight not landing; the app's own export not importing back; Bring Back All after buying Pro; the Pro sheet stuck on "Loading prices"; Import on the welcome screen.

Related small items the work above may want to pick up: #13 (reminder says "Due Today" when it is overdue), #21 (thaw list in the feeding-day notification), #33 (care-guide defaults on import) and #34 (the "Not Used" warning sits below the fold).

## Ranked List

Size: S = under a day, M = a few days, L = a week or more.

### Records And Trust

**1. Done For All Logs Feeds That Didn't Happen**
- Severity: Bug · Personas: Breeder (1) · Size: S
- What happens: every row starts as Fed, including rows below the fold. Two hatchlings that had refused were logged as Fed ("9 Fed" when 7 were visible), and a gravid female was logged as fed.
- Fix: put the count on the button ("Log 9 Feeds"), and start gravid females, In Blue animals and animals with no prey on Skip.

**2. Refused While In Blue Ends In Blue**
- Severity: Bug · Personas: First-Time Owner (1) · Size: S
- What happens: logging a refusal during blue cleared In Blue. Feeding un-paused, Next Feed came back and Last Shed reset, with no shed logged. The owner started doubting the app after this.
- Fix: only a logged Shed (or an explicit "Out Of Blue") ends In Blue; a refusal during blue keeps the pause.

**3. Two Calcium Trackers Disagree**
- Severity: Bug · Personas: Parent (1) · Size: M
- What happens: Overview › Enclosure said "Dusting · Calcium Last: 6 Weeks Ago" right above "Dusted Today · Every 2 Days". A feed logged with calcium dusting also doesn't mark the Calcium job done, so it gets logged twice or Today nags.
- Fix: make calcium one record: any dusted feed or Dusted care entry updates both the Overview line and the Calcium job.

**4. One-Tap Fed Reuses The Last Dusting**
- Severity: Bug · Personas: Parent (1) · Size: S
- What happens: after one Fed With… with calcium, every quick Fed was logged "Fed · Calcium" until the parent picked Plain. The log claims calcium on days none was given.
- Fix: quick Fed logs no dusting; if a default is wanted, show it on the button ("Fed · Calcium").

**5. Turning Dusted Off In Edit Doesn't Clear It**
- Severity: Bug · Personas: Parent (1) · Size: S
- What happens: Edit Entry › Dusted off › Save; the switch stays off but the Log row still reads "6 Mealworms · Calcium".
- Fix: clear the dust type when the switch is turned off.

**6. Breeding Cards Jump, So Taps Land On The Wrong Pair**
- Severity: Bug · Personas: Breeder (1) · Size: S
- What happens: logging a lock moved that card to the top, so a second quick tap logged another lock on the wrong pairing.
- Fix: keep the order while the screen is open; re-sort when it's left.

**7. Freezer Feeds Record The Wrong Or No Prey**
- Severity: Bug · Personas: Breeder (1) · Size: S
- What happens: the "Rat Pup 12 g" chip sets 12 g though the freezer's Rat Pup is 10 g, so Today flagged "Prey Too Big 17%". Feeds logged from the freezer through Done For All save the grams but no prey name.
- Fix: take the weight from the freezer size when the names match, and always save the feeder's name as the prey.

**8. Early Refusal Pulls The Next Feed Earlier**
- Severity: Bug · Personas: First-Time Owner (1) · Size: S
- What happens: offered early out of worry, refused, and the next feed moved from Jan 22 to Jan 20.
- Fix: next feed = the later of the regular schedule and refusal + retry days.

**9. Pre-Lay Shed Doesn't Count As A Shed**
- Severity: Bug · Personas: Breeder (1) · Size: S
- What happens: after a logged Pre-Lay Shed the page says "Last Shed: Not Yet".
- Fix: count pre-lay sheds as sheds.

**10. A Sale Leaves The Animal Active**
- Severity: Bug · Personas: Migrator (1) · Size: S
- What happens: a sale logged in Money "For: Ziggy" left Ziggy active with feed reminders until archived by hand. (For Sale › Log The Sale does archive.)
- Fix: when a Money sale names an animal, offer to archive it as Sold.

### Things That Make People Quit

**11. Hatchlings And Gravid Females Nagged To Feed**
- Severity: Bug · Personas: Breeder (1) · Size: S
- What happens: hatchlings were "Feed Overdue" with notifications before their first shed, and a gravid female got a feed nag every evening.
- Fix: base a hatchling's first feed on its first shed; treat Gravid like In Blue (feeding paused).

**12. Out Of Range Warnings Repeat, Linger And Give No Advice**
- Severity: Friction · Personas: First-Time Owner (1) · Size: M
- What happens: one low humidity reading showed as three rows on Today, stayed for days with no age shown, and 79 °F against a 75-78 °F target counted as "Too Warm". The care guide lists ranges but nothing on how to fix them, so the app added to the worry.
- Fix: one row with the reading's age, expire after about a day, 1-2 °F of slack, and a short tip from the row ("Humidity low? Bigger water bowl, cover part of the screen top, damp moss hide").

**13. Overdue Reminders Say "Due Today"**
- Severity: Bug · Personas: First-Time Owner (1) · Size: S
- What happens: the reminder said "1 Thing Due Today — Water Change" while Today said "Overdue 2d".
- Fix: use overdue wording in the notification. Fold into the daily summary work.

**14. No Catch-Up After Time Away**
- Severity: Friction · Personas: Parent, Migrator (2) · Size: M
- What happens: after a week of the kid feeding without logging, backfilling took about 4 actions per day, the toast didn't show the date, and "Feed Overdue 7d" looked alarming. Done For All has no date, so a sitter's feeds two days ago couldn't be logged in one go.
- Fix: on a long gap, offer "Fed while you were away? Pick days"; add a Date row to Done For All; show the date in back-dated toasts.

**15. No Breeding Reminders**
- Severity: Missing · Personas: Breeder (1) · Size: M
- What happens: in 93 days, not one breeding notification against hundreds of feeding ones. No expected lay window after the pre-lay shed, no candling nudge, no hatch-window notification, though the Breeding screen knows all the dates.
- Fix: add lay window, candling and hatch window to the daily summary, and show the expected lay date on gravid cards.

**16. Short "What's Normal" Notes Per Species**
- Severity: Missing · Personas: First-Time Owner (1) · Size: M
- What happens: a refusal got no reassurance, and nothing explains blue phase signs or the shed cycle for a first-timer.
- Fix: a few plain tips per common species in the guide, plus a one-line note after a ball python refusal ("Refusals are common; check weight and temps").

**17. No Temperature And Humidity Chart**
- Severity: Missing · Personas: First-Time Owner (1) · Size: M
- What happens: about 40 readings could only be scrolled as a list. Growth shows weight, sheds and feeds only.
- Fix: day and night lines over the target band on Growth.

**18. Large Text Breaks The Layout**
- Severity: Friction · Personas: Migrator (1) · Size: M
- What happens: at 200% text on a small phone the title wraps "Corkb/ark", tiles break mid-word ("Feed/s Over/due"), tab labels cut off, the toast covers half the list and each animal card is about 1.5 screens tall.
- Fix: shrink the title at large text, avoid mid-word breaks, and add a compact list mode.

### Taps Saved

**19. No Batch Weigh Or Shed**
- Severity: Missing · Personas: Breeder, Migrator, Weekly Feeder (3) · Size: M
- What happens: 14 hatchling weights, 14 first sheds and 8 pre-sale weights, each about 5 taps through a 26-long list. Weigh days for 40 animals were the same.
- Fix: "Done For All: Weigh" and "Done For All: Shed" sheets, also reachable from a clutch page.

**20. No Bulk Edit**
- Severity: Friction · Personas: Migrator, Weekly Feeder, Breeder (3) · Size: M
- What happens: setting intervals and prey for 40 animals was about 200 actions; switching 9 animals to Log Only was about 45 taps; 14 hatchlings needed 14 Edits to set a feeder.
- Fix: multi-select on Animals to set interval, prey, feeder or Log Only; also "apply to all Ball Pythons" and "apply to this clutch".

**21. Refused And Shed Open The Full Form**
- Severity: Friction · Personas: Breeder, Weekly Feeder, Parent, Migrator (4) · Size: S
- What happens: Fed and In Blue are one tap, but Refused (from Today) and Shed open the whole log form with freezer fields.
- Fix: log them straight away with Undo; keep "More Details" for notes.

**22. Freezer Sizes Don't Link To Matching Prey**
- Severity: Friction · Personas: Breeder, Weekly Feeder (2) · Size: S
- What happens: the freezer said "No Animal Eats These Yet" while 12 snakes had prey "Medium Rat", and "Medium Rat" didn't match "Medium Rats", so every snake was linked by hand.
- Fix: match by name (ignore case and plurals) and offer "Link the 12 animals that eat Medium Rat?"

**23. Hatchlings From Make Animals Have No Feeder**
- Severity: Friction · Personas: Breeder (1) · Size: S
- What happens: Done For All showed new hatchlings as "Prey Not Set" with no way to pick one there.
- Fix: ask for the first feeder on the Make Animals sheet, and allow a prey picker inside Done For All.

**24. Hets Missing On Add And Edit**
- Severity: Missing · Personas: Breeder (1) · Size: S
- What happens: Hets exist only on the hatchling sheet, so adults' hets went into Morph and a hatchling's hets can't be corrected later.
- Fix: add Hets to Add Animal and Edit.

**25. List Rows Don't Show Morph Or Sex**
- Severity: Friction · Personas: Breeder (1) · Size: S
- What happens: Animals and For Sale showed "Ball Python" 26 times with nothing to tell them apart.
- Fix: show morph and sex on the row when set ("Hera · 100% Het Clown ♀").

**26. Refusal Streak Not Shown When Feeding**
- Severity: Friction · Personas: Weekly Feeder (1) · Size: S
- What happens: the batch Feeding sheet never says an animal refused last time, and the warning only appears at 3 in a row.
- Fix: show "Refused Last 2" next to the name in Done For All; a softer warning at 2.

**27. Due Date Doesn't Say Why**
- Severity: Friction · Personas: Weekly Feeder (1) · Size: S
- What happens: "Feeding Tomorrow · Last 9 Days Ago · Every 14 Days" didn't add up; the refusal retry was only visible in History.
- Fix: name the reason ("Retry After Refusal Dec 31").

**28. Feeding Day Is Hidden In Settings**
- Severity: Friction · Personas: Weekly Feeder (1) · Size: S
- What happens: the animal's Feeding Days row only offers Every N Days and payday; the Sunday Feeding Day was found by luck in More › Settings.
- Fix: offer "Our Feeding Day (Sunday)" on that row, or link to the setting.

**29. Arrival Checklist For Animals Already Kept**
- Severity: Friction · Personas: Breeder (1) · Size: S
- What happens: Today showed 12 "New Arrival Checklist Ready" rows for long-kept animals with Last Fed dates.
- Fix: skip the checklist when the animal already has history, or add "Dismiss All".

**30. Add And Start Another Forgets Feeding Fields**
- Severity: Friction · Personas: Breeder (1) · Size: S
- What happens: species and stage carry over, but Feeds Every resets to 21 and prey and sex reset.
- Fix: carry the feeding fields over too.

**31. Prey Size Target Buried**
- Severity: Friction · Personas: First-Time Owner (1) · Size: S
- What happens: "Aim for 35-53 g" sits in Overview › Enclosure, while the Small Rat being fed is 65 g and the app never says so. Prey was left blank for a juvenile ball python.
- Fix: show the target on the Fed sheet, highlight the matching chip, and prefill prey from the species and stage.

**32. Thaw List Arrives Too Late**
- Severity: Friction · Personas: Weekly Feeder (1) · Size: S
- What happens: the thaw list only appears on Today on feeding day, and the notification doesn't mention it.
- Fix: include the thaw list in the daily summary, with an optional "thaw tonight" reminder the evening before.

**33. Imported Animals Get No Care-Guide Defaults**
- Severity: Friction · Personas: Migrator (1) · Size: S
- What happens: imported species that match a guide got no interval, so a ball python and a boa both showed "Every 7 Days".
- Fix: apply the guide's defaults on import, as when adding by hand.

**34. Dropped Import Columns Warned Only At The Bottom**
- Severity: Friction · Personas: Migrator (1) · Size: S
- What happens: "Not Used: …" is the last line of the preview, below the fold at large text.
- Fix: put unmapped columns near the top, highlighted, or allow column mapping.

**35. Freezer "What To Buy" Ignores Delivery Time**
- Severity: Friction · Personas: Weekly Feeder, Breeder (2) · Size: S
- What happens: "2 Left (About 2 Weeks) · Order Within 2 Weeks" is too late for mail order, and "32 Left (About 1 Week) · Enough For The Next 3 Weeks" is hard to read.
- Fix: count delivery time into the deadline, and say it plainly ("Buy 11 to last 3 weeks").

**36. Coming Up This Week Leaves Out Care Jobs**
- Severity: Friction · Personas: Parent (1) · Size: S
- What happens: only the next feed shows, not tomorrow's water change or dusting.
- Fix: list care jobs there too.

### Seller And Breeder Extras

**37. Hand Over Records Is JSON Only**
- Severity: Missing · Personas: Breeder (1) · Size: M
- What happens: a buyer gets a JSON file, not a readable feeding, shed and weight card.
- Fix: a PDF or image card.

**38. Genetics Results Can't Be Shared**
- Severity: Missing · Personas: Breeder (1) · Size: S
- What happens: no copy or share on results for an ad; For Sale notes don't prefill parents or meal count; the For Sale picture uses hatch weight unless weighed first.
- Fix: Copy and Share on results; prefill For Sale notes with parents and meals.

**39. Sale Form Limits**
- Severity: Friction · Personas: Breeder (1) · Size: S
- What happens: "Shipped On can't be in the future" and there's no shipping cost field.
- Fix: allow future ship dates and add shipping cost.

**40. Clutch Page Gaps**
- Severity: Friction · Personas: Breeder (1) · Size: S
- What happens: incubator details aren't remembered between clutches, the clutch page doesn't show hatch dates, there's no Pipped event, and Hatch Rate counts slugs ("88% (7 Of 8)").
- Fix: remember the last incubator, show the dates, add Pipped, and show fertile-egg hatch rate alongside.

**41. No Money Per Pairing Or Clutch**
- Severity: Missing · Personas: Breeder (1) · Size: M
- What happens: Seasons have no money per pairing or clutch and no sold vs held-back counts.
- Fix: add both to the season view.

### Polish

**42. User Text Gets Title-Cased**
- Severity: Bug · Personas: First-Time Owner, Migrator (2) · Size: S
- What happens: "Digital hygrometer x2" became "Digital Hygrometer X2"; "Frozen rats (bulk)" became "Frozen Rats (Bulk)".
- Fix: never change what the user typed.

**43. Unnamed Buttons For Screen Readers**
- Severity: Friction · Personas: First-Time Owner, Breeder (2) · Size: S
- What happens: Done For All buttons are read only as "Fed" / "Refused" / "Skip"; Edit Entry and Delete Entry don't say which entry; Sex and Feeding Days chips have no name.
- Fix: add the animal or entry to each label ("Fed: Apollo").

**44. Food Chips In The Wrong Order**
- Severity: Polish · Personas: Parent (1) · Size: S
- What happens: a leopard gecko's form starts with Fruit Flies and Springtails; Mealworms is selected below the fold.
- Fix: sort chips by the animal's prey and species diet.

**45. Floating "+ Log" Covers Content**
- Severity: Polish · Personas: First-Time Owner (1) · Size: S
- What happens: it covers the checklist's "0 Of 6 Done" and the weight chart's next arrow.
- Fix: add bottom padding.

**46. Two Buttons Called "More"**
- Severity: Polish · Personas: Migrator (1) · Size: S
- What happens: the animal page's More and the bottom More tab share a name; tapping twice opened the log sheet.
- Fix: rename the animal page one to "Log More…".

**47. Small Freezer And Supplies Prefills**
- Severity: Polish · Personas: Weekly Feeder, Parent (2) · Size: S
- What happens: Bought leaves How Many blank though the bag size is set; Restocked doesn't offer to log the cost; the batch feed never asks for the feeder's gram weight.
- Fix: prefill the bag size, offer "Add Cost?" from the Restocked toast, ask for grams when a feeder size is linked.

**48. App Always Opens On Animals**
- Severity: Polish · Personas: Weekly Feeder (1) · Size: S
- What happens: on feeding day they always go to Today first.
- Fix: open on Today when something is due.

**49. Genetics Calculator Placement**
- Severity: Polish · Personas: Breeder (1) · Size: S
- What happens: it sits under Guides & Printouts and uses a lizard icon for ball pythons.
- Fix: list it under Breeding and use a snake icon.

## Decisions For Stephen

- **Free Limit Of 5 Animals:** both big-collection personas bought Pro without hesitating and both single-animal personas were happy on Free. Recommendation: keep 5, but let an importer choose which 5 stay active instead of the first 5 rows.
- **Temperature And Humidity Chart, Free Or Pro:** the persona who needs it most has one snake. Recommendation: make it Free; it builds the trust that brings people to Pro later.
- **Species Tips, Free Or Pro:** the First-Time Owner said they might pay for tips. Recommendation: short "what's normal" tips Free for the top species; don't gate reassurance.
- **Breeder Tools As A Direction:** the pairing → clutch → hatchlings → sale chain is what made the Breeder buy Lifetime. Recommendation: invest here (breeding reminders, hets, batch weigh, readable handover) right after the trust fixes.
- **Family Sharing:** the Parent would only pay for a second phone or a kid profile. Recommendation: note it for later; not before the trust fixes.
- **Prices:** no persona pushed back on Monthly, Yearly or Lifetime; the Weekly Feeder said renewal depends on reliable reminders. Recommendation: keep current prices and fix reminders before any price test.

## Worked Well

- **Done For All › Feeding:** Fed / Refused / Skip per animal made 15 and 40 animal rooms manageable; feeding day took 4 taps.
- **Schedule logic:** In Blue pauses feeding, Refused retries after N days, Regurgitated says "Let It Rest, Next Meal Smaller", and the thaw list leaves resting animals out.
- **Thaw list and freezer counts:** "Pulled All 5" and the freezer count dropping as you feed.
- **Breeding chain:** Odds / Lock / Gravid cards, a correct sex-filtered Genetics Calculator, the hatch-window banner, Make Animals → Add All 7, clean handling of an all-slug clutch, and Log The Sale archiving as Sold with exact money totals.
- **New keeper setup:** species fills in care info, the Arrival Checklist fills itself in from real logs, the Pet Sitter Sheet worked out the right feed day.
- **Growth chart:** weight with shed markers; the kid loved "Up 5 g in 18 days".
- **Backup and restore:** the phone swap brought back every animal, all log entries, Pro, the reminder time and due dates.
- **Log-style import:** 90 dated entries in, with duplicates skipped.
- **No lost data:** Undo and Tap Again worked every time.

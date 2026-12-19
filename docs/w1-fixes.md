# W1 fixes (from Duet's fresh-user walkthrough of build 83)

Report: `git show origin/duet-reports:reports/2026-12-19-W1.md`; area reports and repro scripts under
`reports/2026-12-19-W1/<area>/` on that branch. Numbers below are the report's item numbers. AGENTS.md rules apply.
Add regression tests for every DATA/BROKEN item.

## Helper A: log edits and counts (fishlogic.js, card edit paths)
- **1** Editing a Move half (from anywhere): count and date changes apply to both halves (both entries updated in one
  step, counts replayed); changing a half's tank or type is refused: "Delete The Move And Move Again".
  Deleting a half whose partner is missing deletes just that half with a clear toast, never more.
- **2** Editing an Added (count down, tank, date, type) runs the same "Only N On <date>" check as Loss/Sale against the
  entries after it (Loss, Sale, Move Out) and refuses with the later entry named.
- **12** Edit Tank on an existing tank: a NEW livestock row is logged as Added (not Count), with the Paid box shown, and
  its price goes to Money. Changing an existing row's number stays a Count.
- **29** Saving keeps the livestock order as the user has it.
- **3** Shrimp tile line counts only shrimp rows (not `NOT_SHRIMP`); other rows listed after ("25 Shrimp · 3 Nerite Snail").
- **7** A row at 0: not shown on the tile, not offered in the Move picker, no quarantine line; in the popup it's muted
  with "0 · Moved / Sold Out"; Search shows it as "(0)". Counts logic unchanged.
- **30** A row's photo follows a full Move (rekey to the new tank's row) when the source row goes to 0.

## Helper B: schedules, reminders, treatment, quarantine, tiles (card + app.js reminders)
- **4** New tanks store `added` (today) when first saved; every schedule (WC, gear, tests, doses) counts from the
  last log, else Started, else `added`. Existing tanks without either: count from the first log entry, else today.
- **8** Never-logged gear/tests/doses on a tank are due `every` days after the tank's start (as above), not today.
- **11** Every new tank asks about water-change reminders (same prompt as the first).
- **9** The Treatment form has "✅ Dosed Today" (ticked by default); ticked counts as that day's dose.
- **17** After a course ends the popup shows "Finished <What>: N Of M Doses Given" for 7 days.
- **37** Treatment tile badge: "💊 <What> Day N Of M ✅" when dosed today.
- **10** Header summary counts rising warnings ("1 Rising"); reminders include them.
- **13** No product: one-tap 🧪 Dosed opens the Dose form. A Trim on a tank with plants needs a plant or text (toast).
- **14** Quarantine Days typed without the switch: refused with "Tick Quarantine Tank To Use Quarantine Days".
- **15** Tile badge names the row ("🩺 Kuhli Loach: 6 Days Left"); popup row "In Since <date> · Day N Of M"; the clear day
  is a reminder/due item "Quarantine Done: <tank>".
- **16** Phone reminders name up to 3 tanks per kind ("WC Due: Planted 29, QT 10") and pass `largeBody` too.
- **22** An archived tank hides the Log Something form ("Archived: Unarchive To Log"); fix the "Tap 📊 Test" hint
  wherever the button isn't shown.
- **38** Due-day subtitle: "WC Due Today" (no "Next <today>").
- **34** "💧 Change" → "💧 Change All Shrimp Tanks"; its popup lists the tank names.
- **36** "Strain / Line" only shown for Shrimp group tanks (kept if it already has a value).

## Helper C: plants, search, onboarding, wording (card + app.js/index.html for onboarding)
- **5** Once a tank has a plant list, the old Plants note isn't shown in the popup; Edit Tank → More Notes shows it as
  "Old Plants Note" (editable, can be cleared).
- **6** Save during the plant review saves the reviewed list (same as Use These).
- **28** Review text: "Tap Use These, Then Change Any Of Them"; each row also says where in words ("Back Left, Back Center").
- **24** Note reader: "on (the) wood/driftwood/branch" → On Wood tag, "on (the) rock(s)/stone" → On Rock, removed from
  the name; "on the trunk" → On Wood only (Emersed only from the word "emersed"); an unclosed "(" doesn't create a plant
  from its inside.
- **25** Search finds plants from an unreviewed note, marked "From Your Notes".
- **26** / **31** No photo button on plants that aren't saved yet; show "Save To Add Photos".
- **18** Search matches the line it shows (formatted text, current tank and animal names, buyer, pretty date) as well as
  the stored text; "purchase" finds Purchases.
- **19** Simple plural folding (trailing "es"/"s" on both sides, "loaches" → "loach"); "wc" finds Water Change; "No Matches"
  adds "Try Fewer Words".
- **20** An animal result scrolls to and highlights its row.
- **21** A tank entry opened from Search has Delete (tap twice), like the General editor.
- **23** Search also matches tank notes, Lights, Equipment notes and plant notes (as a Tanks result, "Matched In Notes").
- **42** Fold ß → ss (and Ø/ø → o, Ł/ł → l).
- **27** The welcome screen (no tanks yet) has "Moving From Another Phone? Restore A Backup" opening Backup & Phone Data.
- **39** Importing photos that are all already there: "No New Photos (All N Already Here)".
- **40** Android Back with a plant's history open closes the history first.
- **41** The delete button's armed text is always "Tap Again To Delete"; its spoken label uses the pretty date and the
  shown type name.
- **32** / **33** / **35** Title Case slips listed in first-hour/report.md item 12; Export line "Tanks, Log, Supplies And
  Photos (JSON)"; "Fish Room" → "Siphon" in user-visible text.

Skipped: 43 (perf at large Money lists).

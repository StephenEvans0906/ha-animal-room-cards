# W1 area 4: Search and history (build 83, c16fc48)

Helper D. Worktree `/root/w/w1w-D` (detached at c16fc48, not changed). Phone-only, local mode, the real app shell
(`app/www/index.html` + card + store/fishlogic/localhass/haauth/sync/app.js) in jsdom with fake Capacitor plugins. The
Android back button is the real `App.addListener("backButton")` handler from app.js.

**How the room was made.** I built everything through the UI as a new user would (`repro/room.js` → `out/room.txt`), moving
the clock a day at a time from Dec 3 to Dec 19 (16 days):
- **Planted 29.** Made with three plants from the grid (Java Fern on wood, Rotala 'Blood Red', Monte Carlo) and a
  regular Easy Green dose. Neon Tetra and Otocinclus were added with prices. Logged on it: feeds, 8 doses, 3 tests with
  nitrate going 10 → 20 → 30, 3 water changes, a note, a Loss, a Trim of Rotala, a filter clean and a Count. Süßwassertang
  was added on day 11 and Monte Carlo was removed on day 15. 25 entries in all.
- **Shrimp Rack 10.** Cherry Shrimp added, a Birth, a 💵 Sale of 10 to "Club", feeds and a water change.
- **QT 10** (quarantine). Kuhli Loach added with an accented note ("Señor Díaz's tank"), then ↪️ Moved to Planted 29
  (which asked "Quarantine Isn't Finished … Move Anyway?").
- **Betta Bowl.** A Betta added, then a Loss, then the tank was archived.
- A 🧾 Purchase not tied to a tank (General): Fluval 207 Filter, $89.99.

Every step gave a toast and none failed.

Scripts are in `repro/`, outputs in `out/`. Run with `REPO=<checkout> node /root/w/w1-D/repro/<file>.js` from any
directory. The room is rebuilt through the UI the first time for each checkout and cached in `out/room-files-<hash>.json`.

To move the clock I override `Date`/`Date.now` in the jsdom window and call the card's own `_render()`, the way a midnight
redraw does. The scripts read `card._state` only to label where they are (and an entry's id); every action is a real
click, field or key. jsdom has no layout, so I did not check widths at 360 px.

**Worst first.** 2 DATA, 0 BROKEN, 7 CONFUSING, 4 POLISH. Search and Back themselves work (see Clean at the end). The
data problems come from editing a found entry that other entries depend on.

---

## DATA

### 1. Editing one half of a Move changes only that half: fish appear or vanish, and a later delete loses all of them
`repro/s8_edit_move_half.js` → `out/s8_edit_move_half.txt`

This is a natural fix to want: "one loach died on the way", so the user opens the move from Search and changes its count.
1. Search "kuhli" → tap "Moved In · Kuhli Loach · 5" → change How Many to 4 → Save. The toast says "Kuhli Loach Now 4".
   QT 10's Moved Out still says 5, so one loach is gone with no Loss logged.
2. The same with the Moved Out half: change it 5 → 3 → Save. Now QT 10 = 2 **and** Planted 29 = 5, so 7 loaches exist
   when 5 were bought.
3. After step 1, delete the edited Moved In with ✕ twice. The toast says "Tank Put Back · Other Half Not Found: Check
   QT 10". Planted 29's row is gone and QT 10 stays at 0, so **all 5 loaches have vanished** from the room.

- **Expected:** a Move is one thing. Deleting either half deletes both ("Deleted The Move: 5 Kuhli Loach Back In QT 10",
  step 3 of the same script, works). Editing should follow the same rule: either update both halves together, or refuse
  and say "Edit The Move: Delete It And Move Again".
- **Actual:** `fish_edit` saves only the entry it was given. `_removePartner` finds the other half only when count, date,
  animal and both tanks still match exactly, so after any edit it never finds it.
- **Where:** `app/www/fishlogic.js:809` (`fishEdit`, no partner handling) and `cards/animal-room-cards.js:1631-1638` (the
  partner match needs `String(o.count) === String(d.count)` and the same date).

### 2. Editing an Added that a later Loss or Move Out depends on is saved silently, and the counts stop adding up
`repro/s7_edit_breaks_move.js` → `out/s7_edit_breaks_move.txt` (also `s4_words.js`, last part)

For comparison, logging a Loss of 13 Neon Tetra when the tank has 11 is refused: "⚠️ Only 11 Neon Tetra In Planted 29".
But edit (from Search) the Dec 3 "QT 10 · Added · Kuhli Loach · 5", which the Dec 13 Move Out of 5 depends on:

| Edit to the Added | Toast | Kuhli Loach after |
|---|---|---|
| How Many 5 → 2 | "✅ Saved: … Kuhli Loach · 2 · $25" | QT 10 = 0, Planted 29 = 5 (5 fish from 2 bought) |
| Tank QT 10 → Shrimp Rack 10 | "✅ Saved … Kuhli Loach Now 5" | Shrimp Rack 10 = 5, Planted 29 = 5 (**10 from 5**) |
| Date → Dec 18 (after the move) | "✅ Saved … Kuhli Loach Now 5" | QT 10 = 5, Planted 29 = 5 (**10 from 5**) |

- **Expected:** the same check a new Loss gets: "⚠️ Only 2 Kuhli Loach In QT 10 On Sun, Dec 13: Check The Date", with the
  editor kept open.
- **Actual:** the check runs only on the edited entry when that entry is itself a Loss or Sale (editing that Loss up to 9
  when only 6 were added *is* refused, `s8` step 4). Later entries are clamped at 0 without a word.
- **Where:** `app/www/fishlogic.js:874-878`. The fix would be to replay the row with the edit applied and refuse if any
  later Loss, Sale or Move Out would go below 0.

---

## CONFUSING

### 3. Search matches the hidden stored summary, not the line it shows, so words on the screen find nothing
`repro/s4_words.js` → `out/s4_words.txt`, `repro/s1_queries.js` → `out/s1_queries.txt`

The result line is drawn from the entry (date "Dec 9", today's tank name, "Purchase", "→ Club"). The match runs on
`l.summary` (ISO date, the tank's name at the time it was logged, "Expense", no buyer):
- **"purchase"** → No Matches, though the line says "General · Purchase · Fluval 207 Filter" and the button is
  🧾 Purchase. **"expense"** finds it, and that word appears nowhere on screen.
- **A renamed tank.** After QT 10 → Hospital Tank, "hospital fed" → No Matches. "qt" lists 7 entries that all read
  "Hospital Tank · …", and "qt 10 fed" finds "Hospital Tank · Fed".
- **A buyer.** "club" doesn't find the Sale whose line ends "→ Club" (it finds only a note that has "Club" in it).
- **Dates.** "dec 9", "dec" and "wed" → No Matches, though every line starts "Dec 9". The hidden "2026-12-09" finds both of
  that day's entries.
- **A renamed animal.** After Otocinclus → Oto Catfish in Edit Tank, "oto catfish" finds the row but none of its history.
  "otocinclus" finds the history but no row. The count follows the rename correctly (5).

Expected: what you can read on a result is what you can search for. Fix idea: run `hit()` on the drawn line
(`_formatLog(l, {tanksById})`) plus `what`, `note` and `buyer`, plus the row's old names (`base.names`), keeping the
summary too so old tank names still work. Where: `cards/animal-room-cards.js:1240` (match), `:1876` (summary keeps
"Expense"), `:1886-1899` (the drawn line).

### 4. Plurals and the app's own short words find nothing, and "No Matches" gives no hint why
`out/s1_queries.txt`
- **Plurals:** "neons", "tetras", "kuhli loaches" → No Matches, even with "Neon Tetra" and "Kuhli Loach" in the room. A
  fishkeeper says "my neons".
- **The app's own words:** "wc" → No Matches, though the user taps "💧 30% WC" every week. "no3" → nothing.
  "quarantine" → nothing, though QT 10 is a quarantine tank.
- **Misspellings:** "otocinlcus" and "rotalla" → just "No Matches".

Fix ideas:
- Try each word without a trailing "s" or "es" when it finds nothing.
- Treat "wc" as "water change", and the short value names (no3, nh3, no2, po4, ph) as their full names.
- Under "No Matches", add one line: "Searches tank, animal and plant names and the log. Try part of a word." (Title Case
  for "No Matches" stays.)

Where: `cards/animal-room-cards.js:1225` (words), `:2921` (No Matches).

### 5. Tapping an animal result lands at the top of the tank with nothing about that animal, and an animal has no history anywhere
`repro/s5_browse.js` → `out/s5_browse.txt`, `repro/s2_open_back.js` → `out/s2_open_back.txt`
- Search "otocinclus" → tap the Livestock result "Otocinclus | 5 · Planted 29". The whole Planted 29 popup opens at its
  top (status, quick buttons). Nothing is scrolled to, opened or highlighted. A plant result opens that plant's history,
  so the same tap on an animal is expected to do the same.
- Browsing without Search: the livestock rows in a tank popup have no tappable part except 📷 (`Livestock row:
  Otocinclus5 | tappable bits: none`). Plant names in the Tank Map open a history (added, where, trims, removed). Animals
  have nothing like it. The only way to see "when did I add or lose otos?" is to search the name and read the Log group.
- Expected: a tap on a livestock name (and on its Search result) opens its history, like plants: added, losses, births,
  moves, counts, with ✏️/✕.
- Where: `cards/animal-room-cards.js:3198` (`lsHtml`), `:2948` (the result tap sets only `open`).

### 6. A tank entry opened from Search shows an editor with no Delete
`repro/s3_edit_delete.js` → `out/s3_edit_delete.txt` step 3

Search "behind the filter" → tap the Loss. The tank opens with that entry already in the editor (Cancel, Save). There is
no ✕ for it: `✕ for this entry while the editor is open: 0`. To delete it, the user has to know to tap Cancel, find the
same line in the list, and tap ✕ twice. A General entry's editor in Search *does* have "Delete This Entry ✕" (N1R fix),
so the two editors behave differently. Expected: the same Delete row under the editor in the tank popup and in Money.
Where: `cards/shared.js:895` (the editor replaces the line, buttons and all), compare `cards/animal-room-cards.js:2910-2916`.

### 7. An archived tank still offers the whole Log Something form, and its words point to buttons that aren't there
`repro/s6_more.js` → `out/s6_more.txt` step 1, `out/s5_browse.txt` end

Open the archived Betta Bowl (from the main page or Search):
- The banner says "🗄️ Archived. Its history is kept." and ♻️ Unarchive replaces the quick buttons.
- But the full Log Something form is still there. Logging a Note works ("✅ Logged: … Betta Bowl · Note") and the tank
  stays archived and hidden, so a new user can log to a tank they retired without noticing.
- The Water Tests block says "Not Tested Yet: Temp, pH, Ammonia, …" and "No tests logged yet. Tap 📊 Test to log one.",
  but there is no 📊 Test button on an archived tank.

Expected: either no log form on an archived tank (history only, plus Unarchive), or a line above it, "Logging here keeps
it archived". Drop the test nudges on archived tanks. Where: `cards/animal-room-cards.js:3244` (form always drawn),
`:3226`, `:3205`.

### 8. Words typed in Edit Tank (Notes, Lights, a plant's Note) can't be found
`repro/s9_notes_fields.js` → `out/s9_notes_fields.txt`

A plant note "tied to driftwood with cotton thread", tank Notes "CO2 at 1 bubble per second…" and Lights "Fluval Plant 3.0"
are all saved. "driftwood", "cotton", "co2", "bubble", "fluval plant" and "lights" all give No Matches. This matches the
spec (BATCH1_SPEC §9 searches names and log only), but the placeholder says "Tanks, Livestock, Plants, Log". A user who
wrote "where did I note my CO2 rate?" expects the tank to come up. Fix idea: also match tank text fields and plant notes,
showing the tank or plant result. Where: `cards/animal-room-cards.js:1233-1235`.

### 9. A tank whose animals all moved out still lists them, the same way as animals that were never counted
`out/s5_browse.txt` (main page), `out/s1_queries.txt` "kuhli"

After moving all 5 Kuhli Loach out, the QT 10 tile says "QT 10 … Kuhli Loach", which reads as "has loaches". Search shows
"Kuhli Loach | 0 · QT 10" next to the real "5 · Planted 29", and a new user may tap the wrong one. `stockLine` drops the
number when it's 0, so an emptied row looks exactly like an uncounted one. Expected: "0 Kuhli Loach" (or leave rows at 0
off the tile), and "None Left" on the Search result. Where: `cards/animal-room-cards.js:805`, `:1234`/`:2926`.

---

## POLISH

### 10. Android back with a plant's history open closes the whole tank, not the history
`out/s5_browse.txt`: "Android back with plant history open → [main page]"

Open Planted 29 normally → tap Rotala in the Tank Map (its history opens inline with a Close button) → Android back. The
whole popup closes. Inline editors close first on Back, so this panel is expected to as well. From Search it's fine: Back
returns to Search. Where: `app/www/app.js:759` (`goBack` knows `lecancel/edcancel/mvcancel/close`, not `plhistclose`).

### 11. The delete button changes its words, and its spoken label reads the raw stored summary
`out/s3_edit_delete.txt` steps 3 and 4
- **First tap:** the button turns into "Delete?" (`cards/shared.js:1131`). After any redraw the same armed button says
  "Tap Again" (`:913`), and the Search editor says "Tap Again" too. Pick one.
- **The spoken label never changes.** It stays "Delete 2026-12-07 · Planted 29 · Loss · Otocinclus · 1" after the first
  tap, so TalkBack never hears that a second tap is needed. It reads the ISO date and, for a purchase, "Expense"
  (`aria-label` from `l.summary`, `cards/shared.js:913`, `cards/animal-room-cards.js:2915`). Use `_readable(l.summary)`
  and update the label with the text.

### 12. ß isn't folded, so a real German plant name is hard to find (carried over from N1R #6)
`out/s1_queries.txt`: "Süßwassertang" is found by "süßwassertang" and "Sußwassertang", but not by "susswassertang" or
"suesswassertang", which is how most people type it on a US keyboard. Fold ß→ss (and ø, æ, œ, ł) by hand.
`cards/animal-room-cards.js:1223`.

### 13. Search → a General purchase still draws every sale and purchase (N1R #1, unchanged)
`moneySaleN: 9999, moneyBuyN: 9999` is still at `cards/animal-room-cards.js:2944`. At this room's size (6 purchases, 1
sale) it can't be seen. I'm only noting that it's still there.

---

## Clean (checked and fine)

- **Back from every kind of result** (`out/s2_open_back.txt`). I tried 10 kinds by ✕, Esc and the real Android back:
  tank, livestock, plant, removed plant, a recent log entry, a log entry older than the newest 12, a General purchase
  (Money), an archived tank, a livestock row of an archived tank, and an archived tank's entry. Each returns to Search
  with the query and results kept, and the next one closes Search. A log result takes one more step, which closes the
  editor first. Android back on the main page minimizes the app. A changed editor asks "⚠️ Not Saved Yet. Tap Again To
  Discard", then "Discarded Changes", and the note is left as it was (`out/s6_more.txt` steps 3 and 4).
- **Edit from Search shows everywhere** (`out/s3_edit_delete.txt` step 1). Added Otocinclus 6/$18 → 5/$15 toasts
  "… Otocinclus Now 4". The tank row says 4, the Recent line says "5 · $15", and the Search results refresh on Back
  ("Otocinclus | 4"). Money's All Time Spent goes $217.99 → $214.99, Planted 29 goes $48 → $45 and Fish goes $88 → $85.
  A date edit keeps the entry in view.
- **Delete from Search shows everywhere** (steps 3 and 4). The Loss delete toasts "🗑️ Deleted: … Otocinclus Now 5", the
  count goes back to 5, and Search re-runs to "No Matches". The General Fluval purchase deleted from Money: Spent $214.99
  → $125, Equipment is gone, and "Every Purchase (5)". Deleting either half of a Move deletes both ("Deleted The Move: 5
  Kuhli Loach Back In QT 10").
- **Finding things.** Fish, plant and tank names, words in a note, part of a name ("oto", "blood red"), several words in
  any order ("neon planted"), accents both ways ("senor"/"señor", "diaz"), "$89" / "89.99", "30%", archived tanks marked
  "Archived", removed plants marked "Removed". A new entry is searchable at once. Enter in the box does nothing harmful,
  and spaces alone show nothing. The 🔍 button has `aria-label="Search"` and focus goes to the box.
- **Recent list** (`out/s5_browse.txt`). It shows 12, with "Showing the newest 12 of 25" and Show More (12 → 24 → 25,
  then the button goes). Notes show under their lines. The neighbourhood view from Search says "Showing entries around
  the one you picked" with Show Newest.
- **Plant history.** Where, Added (the day the plant was added in Edit Tank, e.g. Süßwassertang "Mon, Dec 14"), Trims
  ("1 · Last Tue, Dec 8 … 20 stems, 10 sold"), Removed date for Monte Carlo, Close.
- **Edit Entry refusals.** Editing a Loss above what the tank had at its date is refused ("⚠️ Only 6 Otocinclus On Mon,
  Dec 7: Check The Date") and the editor stays open.

Not checked: widths at 360 px (no layout in jsdom). The result rows wrap (`.offrow` is flex-wrap with
`overflow-wrap: anywhere`, per N1R). I also didn't time anything at large sizes; this room is small.

# Room Apps QA: Corkbark And Leaflitter After The Merges (25 Dec 2026)

Branch `claude/roomapps-qa`, from main after both apps had their polish and care guide / breeder tools branches merged
together on 24 Dec. Tests test1180-test1183. Nothing in `apps/reptile/www/rguide-data.js` or `apps/isopod/src/isoguide-data.js`
changed (other helpers rewrite those).

## 1. Cross-Feature Careless-User Rounds (4 Sonnet Testers, Real Chromium Taps)

Corkbark: a rushed beginner (ball python, leopard gecko, pacman frog, chameleon) and Stephen with 19 animals. Leaflitter: a
rushed beginner and a breeder with 40 bins. Each round targeted the seams between the two merged branches.

### Corkbark: fixed (test1180)
1. **DATA:** the care guide branch added a computed prey-size object under `prey`, overwriting the keeper's Prey text:
   Fed saved no prey, Edit showed "[object Object]" and saved it. It's `preySize` now; a broken "[object Object]" reads as blank.
2. **DATA:** deleting (or lowering) a freezer buy after pulls left the count below 0 ("Small Rats (-2 Left)"). The count is
   replayed in order and never goes below 0.
3. **BROKEN:** Undo of Feeding Day, After A Refusal, Save Payday and Clear Payday said "Undone" and changed nothing (the
   setting changed before the Undo snapshot).
4. **DATA:** a new animal named like a deleted one (same id) took over its purchase, freezer pulls and photo. Delete now lets
   go of the kept entries (`animalName` keeps the name) and a new animal never starts with a photo.
5. **CONF:** a Life Stage tap overwrote typed Feeds Every and prey size. Only boxes still as the guide filled them change;
   the toast says when yours were kept.
6. **BROKEN:** retyping the species after a guide pick kept the old species' schedule, targets and Type (a "Leopard Gecko"
   saved as a snake with ball python targets). What the guide filled goes, and the Type is guessed again.
7. **DATA:** Every N Days → Don't Track → Every N Days lost the interval (came back as 7). The box keeps it.
8. (From the store helper, the same bug as 1, wider) the earlier `prey` field was null for every animal but a weighed snake,
   so frogs and geckos lost their Prey too (empty Prey box, no food chip preselected, quick Fed saved none, search and CSV).
   test1180 covers a frog, a gecko and a weighed snake through the Log sheet, quick Fed, Details, search and the CSV.
   The Freezer card's "… Each" and "Last Restock …" lines ran together; each has its own row now.
9. **DATA (rare):** a name "constructor" became "function Object() …" (Title Case looked words up in a plain object).

### Leaflitter: fixed (test1181)
1. **DATA:** splits dropped the guide link, care targets and care card (both the colony page's Split and Colony Tools →
   Split); a springtail culture split from its page became an isopod colony. New bins now take kind, guide, targets and care.
2. **BROKEN:** Add Several Bins never linked the guide. It takes the guide's care when the guide is sure of the species,
   and the toast names it.
3. **BROKEN:** the guide screen's search went blank while typing ("dair", "rubber du", "cubar"); names typed together
   ("rubberducky") found nothing. It finds from the first letters now (linking stays strict).
4. **CONF:** a name with extra words linked another species silently ("Red Panda" → Panda, "Lemon Ducky" → Rubber Ducky).
   Those now ask "Which one is it?"; the Add toast names the species it linked.
5. **CONF:** None Of These was forgotten when the name was edited. It stays chosen.
6. **BROKEN (free tier):** a split into an existing colony was refused at 3 of 3 when a name was left in the new bin's box.
7. **CONF:** an emptied filter came back on its own when the next problem was logged. It's let go.
8. **COSM:** guide rows overlapped at large text (the card's 70 px `.grow` sparkline rule hit the guide's rows).
9. **COSM (from the store helper):** the care card was the dashboard's light cream on the dark brown app. In the app it's the
   theme's brown card with parchment text (12.9:1) and leaf-green headings (11.2:1); the dashboard keeps its parchment.

### Left (reported, not changed)
- Leaflitter: a $0 sale from the card's own Sale / Trade form stays a sale with no price (Cull Or Sell Out already logs it as
  Gave Away); shared card behavior, the same on the dashboard.
- Leaflitter: Unlink has no Undo (its toast says the care card stays).
- Corkbark: on an existing animal opened for Edit, the first Life Stage tap still refills from the guide (there's no record
  of which values the guide wrote earlier); typed values are kept from then on.
- Corkbark: Care Guide search with one letter says "No Species Found".

Worked in all four rounds: Undo after every log kind, double taps, guide-linked adds, frog weight on/off, payday + refusal +
quarantine on Today and the widget, sheds in blue to stuck, the freezer at zero from Fed and the Log sheet, backup and
restore with every new field (and an old backup without them), Sales Log totals through Undo / delete / edit across years,
list vs grid with every filter, a 40-bin backup.

## 2. Widgets (Android And iPhone)

Before / after sheets (a faithful copy of the Android layouts drawn in Chromium; this container has no KVM, so no emulator):
`docs/design/roomapps-widgets/before/` and `after/` (`corkbark-pixel-4x5.png`, `corkbark-samsung-5x5.png`,
`leaflitter-pixel-4x5.png`, `leaflitter-samsung-5x5.png`), each at 2x2, 4x2 and 4x4 on a dark and a light wallpaper, in five
states: a busy day, the free tier, all caught up, no animals yet, never opened. Made again with
`node docs/design/roomapps-widgets/render.js`, which also checks every line fits whole and writes the pickers' previews.

What changed (both apps, the same design):
- **Theme:** Corkbark forest green #06140a with a thin orange edge and orange title; Leaflitter brown #140b06 (was the
  lighter #22160d surface) with a leaf-green edge and its serif title. Corkbark's Android "ok" green now matches the iPhone.
- **The app icon** top right (hidden on the smallest Samsung 2x2, where the text needs the room).
- **Readable at a glance:** a date / colonies line under the title ("Thu, Dec 24 · 2 Late"), a colored state dot per row,
  the name in white and the task in its state color (late red / coral, due amber, upcoming green).
- **Nothing clipped:** the old Corkbark layout put 5 one-line rows in a fixed box, so a 2x2 cut rows in half and long rows
  ran off the edge. Now the Java reads the widget's size: 2-cell and tall (4x4) widgets get two-line rows, 4x2 one-line
  rows (task on the right), and only as many rows as fit (1 to 8), with "+N More". It redraws when resized. On 2 cells the
  title is "Due Today" with the count under it, and "+N More" replaces the time.
- **Later days:** Corkbark's widget kept "Feed Due Today" from the day it was last drawn; it now gets today and the next 6
  days (as Leaflitter already did) and asks to open the app after that.
- **Empty states:** headline plus a sentence, centered: "Open Corkbark To Load", "Add Your First Animal", "Every Colony Is
  Tended", "Open Leaflitter To Update"…; Leaflitter's "All Caught Up 🌿" lost its decorative emoji.
- **Free tier:** neither app gates the widget; free users see the same widget (the sheets show a 5-animal / 3-colony day).
- **Tap targets:** the whole widget opens the app. TalkBack reads one summary ("Corkbark, 8 Due Today. Bowser, Feed 3 Days
  Late. …"); the icon and dots are hidden from it.
- **Pickers:** drawn preview PNGs (`drawable-nodpi/widget_preview_due.png`, `iso_widget_preview.png`) instead of the app
  icon (Corkbark) and an empty layout (Leaflitter). Leaflitter can now be 2x2 (it needed 3 cells) and starts at 4x2.
- **iPhone:** Corkbark adds the large size, today's part of the week, the date / count line, "+N More" and a sentence-case
  description; Leaflitter shows days late (coral), a real "+N More" (the count was capped at 5 before) and the brown
  background. The widget extension has no copy of the app icon (adding an asset catalog needs the Xcode project edited on a
  Mac), so the iPhone widgets have no logo. Checked by reading and a brace balance test, not compiled (no Mac).

On a real device: the reptile-emulator run on this branch (Corkbark test build 21, run 51704942403) bound the new widget in
the test home screen at 384×330 dp and it drew with no error: "Nothing Due Today | Fri, Dec 25 | All Caught Up | Updated
1:56 AM", with TalkBack's summary "Corkbark Test, Nothing Due Today. All Caught Up." (Leaflitter's APK check doesn't host
widgets.)

## 3. Accessibility (TalkBack, Contrast, 200% Text)

Checked with axe-core (WCAG 2.1 A/AA) on every main screen and sheet of both apps at 412×915, a tap-size scan, and a
word-cut / overflow probe at 130% and 200% text at 360 and 412 wide (scratch tool, not in the repo). After the fixes axe
reports nothing for Corkbark, and for Leaflitter only the shared Money tile's long label (cards/shared.js, Siphon's too).

Fixed (test1183):
- **Corkbark chips:** 16 choice rows used `role="radio"` with `aria-pressed`, which isn't allowed (TalkBack read them wrong).
  They're toggle buttons in a group now, announcing pressed / not pressed.
- **Sheets trap focus and return it:** Corkbark's page behind a sheet is inert while it's open, and focus goes back to the
  button that opened it (or the screen title). Leaflitter's card dialogs (Colony Tools, guide, colony page) do the same.
- **Headings:** Corkbark's section titles are level-2 headings under the screen's h1.
- **Contrast:** the Today badge was white on red (3.4:1); dark text on the red now (5.9:1).
- **Labels:** Leaflitter's colony log form select and date had no name; the Today tab's aria-label hid its visible name
  (now visible text plus a hidden ", 3 Due"); the studio rows' labels didn't match what they show.
- **Tap targets:** Corkbark's log row ✕ was 43 px wide; 48 now.
- **200% text:** both apps set `bigtext` when the screen is under ~21 lines of text wide: two-column facts and form rows
  stack, Corkbark's tabs wrap, Leaflitter's stats go two-up and tiles one-up, the bottom tab labels shrink to fit instead of
  "Col…", the top bar drops the logo and the "Add" word, and the studio rows wrap. No word is cut mid-word on any audited
  screen at 130% or 200% (before: "Saturd/ay", "Coloni/es", "Tracke/r", "Springta/ils", "Detail").

## Builds
Corkbark test build 21 and Leaflitter test build 24 (both from 1007c84) built and passed their emulator checks on GitHub.
The last commit (care card colors, the freezer line break, more tests) came after those builds; the next APK build has it.

## Tests
test1180 (Corkbark seams), test1181 (Leaflitter seams and widget rows), test1182 (widgets: data, layouts, sizes, themes,
wording, iPhone), test1183 (accessibility). Updated: test907 (iPhone sizes), test1022/test1024 (`preySize`), test1023 (stage
toast), test1041 (the Today tab's count), test1061 (Add toast names the species).

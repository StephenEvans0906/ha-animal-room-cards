# Siphon Pre-Launch Audit (December 23, 2026)

Build checked: main at 0113002 (after build 156). Pictures are in `docs/launch/audit/`.

## Summary

- **One real blocker found and fixed:** on almost every new phone, the **automatic backup and Cloud Backup never ran**.
  Siphon thought the phone's data looked "damaged" because two lists (supplies and deleted items) don't have a file until
  you add your first supply or delete something. A Pro buyer would have seen "⚠️ Backup Didn't Work: The phone's data
  looks damaged" right after paying, and a lost phone would have meant lost data. Fixed and tested (test431).
- **The Tank Journal is now cleaner and better ordered:** photos come right after livestock, the cover lists who lives
  in the tank, planted tanks show their plants, flat water charts became one compact table, empty and filler sections
  are left out (test430).
- **The store listing, tester posts and Play Console notes** now mention the Tank Journal and match what's really Free
  and Pro. A few wrong or risky sentences were fixed (see below).
- **Nothing else blocks launch.** Price ($6.99 one-time), Free = 3 active tanks and "289 species" match the code
  everywhere. Play builds: Pro for everyone only when ticked, owner sync and the Home Assistant link off, in-app review
  only on Play. Performance with 26 tanks and 5,000 entries is fine (first screen 1.5 s on a slowed-down CPU, tank popup
  about a quarter of a second).
- How it was checked: four helper reviews (app screens in the browser at phone size, widgets and Android code, all the
  written content, and data-loss / Free-Pro gates), each finding checked again before acting; the journal I rendered
  and looked at page by page myself.

## What I Fixed

### 1. Automatic backup and Cloud Backup (blocker)
A list with no file at all now only counts as "missing" when it's the tank list next to other lists, or when the last
Home Assistant sync knew records in it. Damaged files still count. Checked in the real app in the browser: after adding
a tank and a water change and reopening, Phone Data showed "Automatic Backup: None Yet"; now it shows a backup made.
(`app/www/store.js`, test431.)

### 2. Tank Journal
| Before | After |
|---|---|
| ![](audit/journal-cover-before.png) | ![](audit/journal-cover-after.png) |
| ![](audit/journal-water-before.png) | ![](audit/journal-photos-water-after.png) |
| ![](audit/journal-calendar-before.png) | ![](audit/journal-water-upkeep-after.png) |
| ![](audit/journal-photos-before.png) | (Photos now follow Livestock: see the middle "after" page) |

- **New order:** Cover, Livestock (with the plant list), Photos, Water, Maintenance, Money, Notes. Photos come early
  because they're the part people look at first.
- **Cover:** tiles with nothing to count ("Born Here 0") are left out and the rest fill each row; under them, "Living
  Here" lists the stock ("11 Ember Tetras · 8 Pygmy Corydoras · …") and "Growing Here" the plants, in the room left.
- **Plants:** a planted tank's plant list is now in the journal (with the date each was added, when known).
- **Water:** a value that read the same at every test (ammonia 0 all year) is one line in a table ("Same Every Test")
  instead of a flat chart. The water change lines are drawn only on the nitrate (and phosphate / TDS) charts, where they
  explain the line; elsewhere they were clutter. The water change calendar starts at the month of the first water
  change, not January.
- **Filler left out:** sections with nothing in them; a "Feeding · 1 Time" row (feedings show from 3 up); a tank with
  nothing logged gets one line instead of an empty page. A plant trim with no plant named says "All Plants", not
  "Plants · Plants".
- **Photos:** the photo already big on the cover isn't repeated; with three photos or fewer the first gets a row of its
  own; a row that would sit alone on a new page is drawn a bit smaller to stay on the page. Never cropped.
- Doses And Feeding columns no longer touch; All Tanks says "Oldest Started Aug 1, 2024".
- Result: the sample tank's journal went from 5 pages to 4. Samples re-made: `docs/playbook/journal-samples/`.

### 3. App screens
| Before | After |
|---|---|
| ![](audit/species-prompt-before.png) | ![](audit/species-prompt-after.png) |
| ![](audit/sample-banner-before.png) | ![](audit/sample-banner-after.png) |

- "🔎 Is Axolotl Axolotl?" with "Axolotl → Axolotl" now reads "🔎 Add Care Info For Axolotl?" when the row already has
  the species' name.
- The sample tank banner no longer touches the Money tile.
- Species tips and care cards show ranges with a proper dash ("70–79°F"), like the rest of the app.
- Names in quotes are capitalized when saved ("R. Macrandra 'mini Butterfly'" → 'Mini Butterfly'); capitals already
  typed are never lowered (CO2, FX6, ZY-6000BP).
- Equipment names show capitalized in the tank popup ("Sponge filter" → "Sponge Filter"), and a piece's last-clean
  record still counts after Edit Tank re-saves the name with capitals.
- The Siphon Pro sheet now lists "Hide the small Made With Siphon mark on Share Tank pictures" (it was Pro already,
  just not listed).

### 4. Android
- Phone Reminders show as off when only Siphon's "Phone Reminders" notification channel is switched off in Android
  settings (before, the app said "Next Reminder: …" and nothing ever arrived).
- The Tank photo widget's dark shading is a little stronger in the middle, so the white text and the red/amber pills
  read on bright photos.
- Widget picker text: "coloured" → "colored".
- The Play build's release notes now say plainly whether the bundle is **Pro For Everyone (closed test only)** or
  **Pro is paid (safe for production)**, so the wrong bundle can't be promoted by mistake.

### 5. Store listing, website and launch docs
- `store/listing.md` and the press page: added the Tank Journal; Share Tank sizes named as in the app (Square, Story or
  Landscape); the Pro line now includes the Tank Journal.
- `docs/launch/release-notes.md`: What's New now mentions the Tank Journal and Report A Problem (496 of 500
  characters); "Widget ticks are never lost" (a "tick" word and a promise we can't make) became "Tasks logged from a
  widget are saved the next time Siphon opens, even if the app was closed."
- `docs/launch/testers.md` Post J was wrong twice: it said testers would have to archive down to 3 tanks (they won't:
  nothing is archived) and told them to turn on Cloud Backup to keep data after Pro ends (Cloud Backup is Pro). Fixed.
- `store/PLAY_CONSOLE.md`: the Pro lists (including the note for Google's reviewers) now match the app; "widget
  tick-off" is gone.
- `docs/launch/checklist.md` and `data-safety.md`: FOREGROUND_SERVICE is already removed from the app, so the
  expected-permissions list no longer includes it.
- "four colour themes" → "four color themes" (site home, What's New page, release notes).

## For Stephen To Decide (Not Changed)

These are judgment calls. My recommendation is in **bold**.

1. ✅ **Done since** (another session, 19e76e9: "WC" spelled out everywhere). Was: **"WC" on the main page and tank tiles** ("1 WC Due", "WC In 1d", "💧 30% WC"), next to "Water Change" elsewhere.
   New users may not know "WC". **Spell it out in the header and tiles ("Water Change In 1d"); keep "WC" only on the
   small quick buttons if space needs it.** Picture: `audit/decide-wc-wording.jpg`.
2. ⏳ **In progress** (another session: AGENTS.md rule 4 now says sentence case for sentences, with a sweep). Was: **Whole sentences written in Title Case** (the 💡 nitrate insight, species tips, "No Supplies Tracked Yet. Add food…",
   reminder status lines). AGENTS.md says sentences stay normal case, but the app does this in many places, so it's a
   sweep, not a fix. **Do one sweep to sentence case for anything that's a full sentence; keep toasts and buttons in
   Title Case.** Picture: `audit/decide-sentence-case.jpg`.
3. **Settings are hard to find.** The only way in is "⚙️ Backup & Phone Data" at the very bottom of the main page
   (several screens down with many tanks), and that page is 13 cards long with backup, purchase, settings and help
   mixed. On Free it has no button to make a backup file there (it says "open Siphon and tap Export, then Share"; Cloud Backup's Back Up Now is Pro).
   **Add a ⚙️ button to the Siphon header and group the page into Backup, Settings and Help.** Picture:
   `audit/decide-phone-data-page.jpg`.
4. **Empty first screen** shows Purchase, Sale, Search, Calculators, ➕ Tank, Money, Supplies and Export around the
   welcome card, and "Welcome", "No Tanks Yet" and "Welcome To Siphon" say the same thing. **Hide those until the first
   tank exists.** Picture: `audit/decide-empty-start.jpg`.
5. **Edit Tank is very long** (each water value takes three rows; about six screens), and equipment labels say "Button
   Says" / "Second Button". **Put value, min and max on one row; rename to "Log It As" / "Also Offer".** Picture:
   `audit/decide-edit-tank-length.jpg`.
6. **Tap targets under 48 px** on Money's header buttons, arrows and tabs (38–40 px), the sort headings (32 px), and the
   tank popup's Add Photo / Share Tank / Tank Journal links (36 px). **Raise them to 48 px; it's a small CSS change but
   touches many screens, so worth a look on a phone first.**
7. **Large text (130%)**: Money's tabs cut off ("Categ…") and Purchase / Sale lose their words. **Let the tabs scroll.**
   Picture: `audit/decide-font-scale-money.jpg`.
8. ✅ **Done since** (8481ac0: Remove asks first, naming the count, when you logged entries on it). Was: **Removing the sample tank** is one tap with a 10-second Undo, even when the person logged real entries on it (the
   toast does count them). Entries on the sample are also left out of backups. **Ask a second tap when there are real
   entries on it.**
9. **Reminder wording "Log It And Snooze"**: the notification's buttons are actually "Log It", "In 2 Hours" and
   "Tomorrow". "Snooze" is a fair summary; **leave it** unless you want exact names.
10. **The Tank Journal cover** still has some white space on tanks with few animals (the "Living Here" list fills part
    of it). **Leave it.**
11. ✅ **Done since** (b5318bd: shown as "Invertebrates" everywhere). Was: **The "Invert" group label** on the main page (journals already say "Invertebrates"). **Show "Invertebrates" as the
    heading** (display only; stored data unchanged).
12. **Dark theme only.** There's no light theme. **Fine for launch.**

## Remaining Risks

- **Android Auto Backup and many photos (not checked on a phone):** Android stops its own backup of an app at 25 MB, and
  photos are kept inside the app's WebView storage. With lots of photos, Android's backup (not Siphon's Cloud Backup)
  might quietly stop. Worth one check with `adb shell bmgr backupnow` on a phone with many photos.
- **A Pro buyer restoring on a new phone before Google Play answers** could have tanks past 3 archived; buying or
  restoring Pro later doesn't unarchive them by itself (they can be unarchived by hand; nothing is lost).
- **Not tested here:** the Play purchase itself, real notifications, sharing, widgets on a real launcher beyond the
  emulator checks, and Cloud Backup to Google Drive on a real phone. The emulator run on each build covers update,
  first tank, restore and the widget.
- **Smaller notes from the reviews**, left as they are: the Today widget doesn't redraw right away when resized (it does
  within 30 minutes); a few widget tap areas are 40 dp; notifications say "3d Overdue" while widgets say "3d Late".

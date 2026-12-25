# Phone-conditions sweep: Corkbark and Leaflitter (25 Dec 2026)

Earlier audits ran on a plain browser screen and missed what the owner found on real phones: Leaflitter popups scrolling
under the status bar, the page peeking under a popup beside a toast, the Pet Sitter Sheet's Share behind a Samsung
foldable taskbar, a bottom sheet jumping to the bottom when the keyboard closed. This sweep puts every screen, sheet and
popup of both apps through those conditions, automatically, and fixes what it found.

## The script

```
node scripts/phone-sweep-rooms.js <corkbark|leaflitter> <out dir> [--quick] [--only scene,scene] [--conds base,big]
```

- Builds the app's www (`apps/reptile/scripts/configure.js` or `apps/isopod/scripts/build.js`), serves it locally and drives
  it in Chromium (Playwright), as a phone (`isMobile`, touch). A stand-in for the Android shell: Capacitor Filesystem kept in
  localStorage (so the apps run their phone code paths), Share, notifications, App with the Back button, a fixed clock.
- Insets the way both Android shells pass them: `--sat/--sab/--sal/--sar` on `<html>` (MainActivity.java; both apps take the
  larger of these and `env(safe-area-inset-*)`, so iPhone is the same check).
- Scenes: `scripts/phone-sweep-scenes-corkbark.js` (47) and `scripts/phone-sweep-scenes-leaflitter.js` (44): welcome and
  first run, samples banner, every tab, animal/colony pages and their tabs, every add / edit / log sheet, photo source,
  share card, care guide and its pages, vet sheet, edit log entry, freezer, supplies, breeding, arrival checklist, Pet
  Sitter Sheet, Pro, backup / restore / Phone Data / privacy, search, tools (bulk, split, cull, sales), money pages and
  charts, empty states.
- Conditions (each a folder of screenshots): `base` 412x915, status bar 32, gesture bar 24; `small` 360x740, 3-button bar
  48; `fold` 344x882 (Z Fold cover screen), status bar 40; `unfold` 884x1104 with a 70px Samsung taskbar; `land` 1104x884,
  camera cutout 36 on the left, taskbar 70; `big` 360x740 at 2x text with 40-character animal / colony and species names;
  `heavy` 60 animals / colonies with long logs, a tall status bar (48) and the taskbar.
- For each scene: a screenshot as it opens; when it scrolls, the app's own toast shown and screenshots scrolled to the middle
  and the end; when it's a popup with a text box, the box focused, the viewport shrunk 45% (keyboard up, bottom inset gone)
  and restored (keyboard closed, box still focused); then Android Back.
- `report.md` / `report.json` in the out dir, issues grouped by kind:
  - **inset**: a button or text drawn under the status bar, cutout, or (where it can't scroll clear) the bottom bar.
  - **peek**: the page showing beside an open popup (sampled at the edges and in the inset areas).
  - **toast**: the toast over a popup's button that can't be scrolled clear of it, or over the floating Log button.
  - **keyboard**: the focused box out of view with the keyboard up or after it closes, the primary button out of reach,
    focus lost, or the popup dropping to the bottom when the keyboard closes.
  - **back**: Back closing more or less than the topmost popup, or leaving the app with one open.
  - **covered**: a tap target whose center is under something else (content under a fixed bar is fine while scrolling can
    bring it out; closed `<details>` are skipped).
  - **small**: a tap target under 48x48 (a checkbox counts its label row).
  - **contrast**: text under 4.5:1 (3:1 large) against its real background (gradients: their worst stop; photos skipped).
  - **overscroll**: an html/body background that would flash at the scroll ends.
- Its own screenshots are at deviceScaleFactor 1; `SWEEP_DSF=2` for pictures people look at. A full run of one app is
  about 12 minutes; `--quick` (base and big) about 4.

## What it found and what was fixed

| # | App | Problem (condition) | Fix |
|---|-----|---------------------|-----|
| 1 | Corkbark | Every sheet was a bottom sheet: with the keyboard up it sat above it, and when the keyboard closed a short sheet (Search, Add Size, Add Supply) dropped ~400px to the bottom of the screen (the Leaflitter bug, same cause) | Sheets float in the middle, inside the insets (`styles.css .overlay/.sheet`, as Leaflitter's popups), rounded all round, scrolling inside themselves |
| 2 | Corkbark | The sticky Cancel / Add Animal / Save Changes row sat 8-20px inside the gesture bar (`bottom: calc(-20px - var(--ib))`) | The sheet clears the insets itself; the sticky row ends at the sheet's edge (`bottom: -20px`) |
| 3 | Corkbark | With a sheet open the toast (at the top) covered the sheet's title, ✕ and first row | `rapp.js fitToast()` keeps `--toasth` in step with the toast (a MutationObserver, so every way it shows or hides counts); the sheet starts below it |
| 4 | Corkbark | The floating ✏️ Log button sat under the toast | It rises over it (`--toastlift`), as in Leaflitter |
| 5 | Corkbark | At 2x text, cards scrolled under the top bar showed through its 96% background | Opaque bar `#07120a` (same look) |
| 6 | Corkbark | Today's rows 45px tall | 48px |
| 7 | Corkbark | Animals summary text 4.25:1 on its lightest corner | `#9bb6a3`, 4.97:1 |
| 8 | Leaflitter | The app's own sheets (Pro, Daily Reminder, Phone Data, Privacy) ended their backdrop above the toast, so the page and tabs showed beside the toast (`#appsheet inset: 0 0 var(--arc-overlay-bottom)`) | Backdrop to the bottom; the sheet ends above the toast with padding (`index.html`), as the card's popups now do |
| 9 | Leaflitter | Photo source sheet (📷 Take Photo / Choose From Photos): Cancel 8px inside the gesture bar (it used `env()` only, which the Android shell doesn't fill), its buttons under the toast, and the sheet (z-index 99998) hid the toast's Undo | App-only padding `max(--ib, --arc-overlay-bottom)` (`isolayout.js`; the dashboard's copy in `cards/shared.js` is untouched); the toast at z-index 100000 |
| 10 | Leaflitter | First-colony card: Got It alone on a row of its own | Got It beside the card's title (`.iso-hhead`) |
| 11 | Leaflitter | Toast Undo 44px; popup Cancel / Save 44px; money page chips 32-38px tall (and "Bin" 44px wide on small screens), period button 40px; export links 44px; guide "All" chip 47px wide | 48px in the app (`index.html`, `isolayout.js`; the card's dashboard look unchanged) |
| 12 | Leaflitter | At 2x text the tab names cut to "Col… Tod… Mo…" | Smaller tab-name size under large text, whole names |
| 13 | Leaflitter | Top bar 94% with blur and tabs 97%: the same show-through risk as #5 | Opaque `#140b06` |
| 14a | Leaflitter | The Pro sheet showed the text `/*@end-test*/` under its buttons on test builds (a build marker inside an HTML template; store builds strip it) | Marker moved inside the `${}` expression (`isoapp.js`), as Corkbark does |
| 14 | Both (sitter.js) | Pet Sitter Sheet: with a toast showing, its last buttons (Copy As Text) ended under the toast | One rule: the page's end clears `max(gesture bar + 40px, --arc-overlay-bottom + 16px)`; Corkbark now sets `--arc-overlay-bottom` too (Leaflitter already did) |

Checked and holding up (the earlier branch's fixes): Leaflitter's card popups float centered and scroll inside themselves
with the keyboard up and down at every size, never under the status bar or cutout, their backdrop reaching the bottom
and the popup ending above the toast; the Pet Sitter Sheet's header covers the status bar and its Share clears the
taskbar (unfold, land, heavy); Back closes only the topmost popup everywhere (a tool or Share opened from a popup goes
back to that popup; the Pet Sitter Sheet closes to the page it came from).

### Shared files touched

- `app/www/sitter.js`: one CSS value, `#sitterov .stwrap` bottom padding (fix 14). Nothing else.
- Nothing else under `app/www`, nor `cards/`.

## For the owner to decide

- **Corkbark sheets are now centered, not bottom sheets** (fix 1), matching Leaflitter. That is what stops the jump when the
  keyboard closes; the drag-handle bar on top is hidden since they no longer slide from the bottom. If you prefer bottom
  sheets back for the sheets with no text boxes (Log, photo source), that's a one-line CSS change.
- **Money chart bars** (Leaflitter Breeder Money page: 12 month bars 28px wide) and the money table's sort headers
  ("In" 29px, "Spent" 34px, "Net" 38px wide) are under 48px wide. They are 48px or more tall, the period button above
  picks the same months, and making them wider would crowd the table at 360px. Left as they are.
- Corkbark's animal cards in landscape on an open fold stay at their phone width (lots of space either side). Not broken;
  a wider grid is a design choice.

## Before and after

In `docs/design/phone-sweep/` (2x, base 412x915 unless noted):

- `corkbark-search-keyboard-closed-before.png` / `-after.png`: the Search sheet after the keyboard closes.
- `corkbark-add-animal-before.png` / `-after.png`: the sticky Add Animal row and the gesture bar.
- `corkbark-log-toast-before.png` / `-after.png`: the Log sheet with a toast.
- `leaflitter-pro-toast-before.png` / `-after.png` (2x text): the page beside the toast under the Pro sheet.
- `leaflitter-first-colony-before.png` / `-after.png`: Got It.
- `leaflitter-sitter-toast-before.png` / `-after.png`: the Pet Sitter Sheet's end with a toast.

## Results

- Before (the branch this started from), on the scenes in the pictures: Corkbark's Search dropped 388px when the keyboard
  closed, Cancel / Add Animal sat in the gesture bar and the toast covered the sheet's ✕; Leaflitter showed the page beside
  the toast under Pro, Copy As Text under the toast and a 44px Undo (11 issues). The first full run found 215 (Corkbark, base only) and 149 (Leaflitter, base only), most of them
  the same few causes on many elements.
- After, full run of all 7 conditions: **Corkbark 0 issues** (47 scenes x 7); **Leaflitter 16, all the chart bars and sort
  headers above** (44 scenes x 7). Not reached: the heavy state's edit-log scenes in both apps (the History list's first
  ✏️ is below where the scene looks; the same sheet is checked in the other six conditions).
- Not covered by the script: real keyboards (the viewport is shrunk instead, as Android's adjustResize does), the
  WebView's own text zoom (2x is `text-size-adjust`), and iPhone notch shapes (env() insets follow the same rules).
- Tests: test1750 (Corkbark: floating sheets, sticky row, Log button over the toast, toast room variables, 48px Today rows,
  contrast, opaque bar) and test1751 (Leaflitter: Got It, 48px targets, opaque bars, big-text tab names, photo source sheet,
  the app sheets' backdrop, toast above the photo sheet, the Pro sheet's markers, sitter.js's end, and the sweep scripts
  parse); test956 updated for the popups that now reach the bottom (its check of the old `bottom: var(--arc-overlay-bottom)`
  already failed on the starting branch).

# Siphon Phone-Conditions Sweep (2026-12-25)

Earlier audits ran on a plain desktop-sized screen with no system bars, so they missed bugs the owner then found on
real phones. This sweep ran every Siphon screen under phone conditions instead. The script is reusable:

```
node scripts/phone-sweep.js siphon <out dir> [--phones=p360,unfold884] [--scenes=edit-tank,log-several] [--dpr=2] [--strict]
```

It writes a screenshot of each state to `<out>/<phone>/`. The bars are drawn in pink so you can see what the phone covers.
It also writes `report.md` and `report.json`. The full run takes about 25 minutes: 8 phones × 45 scenes. Pass
`--phones`/`--scenes` for a quick check. `scripts/phone-sweep-page.js` holds the scenes and the checks, and runs inside the
page. Only `siphon` has scenes so far.

## What was checked
- **Phones:** 360×740 (status bar 24, gesture bar 24), 412×915 (status bar 48), Fold folded 344×882, Fold open 884×1104 with
  the Samsung taskbar (70), Fold open in landscape 1104×884 (taskbar 70, camera cutout 48 on the left), 2x text
  (`text-size-adjust: 200%`, which is what Android's font scale does to the WebView), 50 tanks with 40-letter names and long
  logs on a small phone with the taskbar, and a first run with no tanks (welcome screen). The insets are passed the same way
  MainActivity passes them, as `--sat/--sab/--sal/--sar`.
- **Scenes (45):** Tanks and its menu, Sort, Search, Add/Edit Tank (with a dose row), every tank tab (Overview, Water,
  Livestock, Photos timeline, Log), Move Livestock, Share Card editor, Pet Sitter Sheet (`sitter.js`), Will It Fit, Today,
  the Log sheet (one tank, several tanks, Water Change, Water Test, Livestock), Money and + Add, Purchase, Sale, Breeding,
  Plan A Tank, Species & Plant Guide, Calculators, Export, More, Pro paywall, More → Siphon Pro, Backup & Restore (Phone Data),
  Restore by pasting, Reminders, Import, Quick Tips, Help, Report A Problem, About/Privacy, the first-tank guide, and the
  welcome screen.
- **In each state** (scrolled to the top, the middle and the end) the sweep checks for:
  - text or buttons drawn under the status bar, gesture bar, taskbar or cutout that you can't scroll clear;
  - tap targets under 48px, or covered at their middle (`elementFromPoint`);
  - contrast below 4.5:1 for body text or 3:1 for large text;
  - a toast covering a button;
  - a light page background behind overscroll;
  - a sheet whose last button can't be scrolled above the bar.
- **With the keyboard:** the WebView is made 45% shorter with the field focused, and the field is scrolled into view the way
  Android does it. The sweep checks that the field stays on screen and isn't covered. Then it restores the height with the
  field still focused and checks that the sheet didn't jump.
- **Android Back:** it must close only the top layer, or show a toast (the unsaved-changes guard). It must never leave the app
  while a layer is open.

## Fixed
1. **The Log sheet ran under the status bar and off the bottom** when it was taller than the screen: Log with several tanks
   on a small phone, or with 2x text. Bottom sheets now start below the status bar and scroll inside themselves, and nothing
   of the page shows below them (`cards/applayout.js`, `.overlay.bsheet`). Picture: `docs/design/phone-sweep/log-sheet-small-phone.png`.
2. **Popups slid under the status bar on an open Fold or a tablet.** Edit/Add Tank, Purchase, Sale and Report A Problem
   scrolled the whole dimmed backdrop, so the form's fields went under the clock. The form box now sits between the status
   bar and the taskbar (and the cutout) and scrolls inside itself (`applayout.js`, the 600px+ dialog rules). Picture:
   `fold-open-add-tank.png`.
3. **A popup jumped after the keyboard closed** on a Fold in landscape. The keyboard makes the screen short enough for the
   phone layout, where the backdrop scrolls. When the keyboard closed, the dialog layout came back but kept that scroll, so
   the form's top was pushed 290px off the screen. Those backdrops now use `overflow: clip`, which is never a scroll box, so
   no offset can stay behind. Picture: `fold-landscape-after-keyboard.png`.
4. **The Save bar floated about 140px above the bottom** of the wide-screen form box, held up by the phone layout's 112px of
   bottom room. It now sits at the box's bottom.
5. **The + Log button sat on the Samsung taskbar** on the Fold open and on tablets, where the bottom bar becomes a side rail
   and `--navh` is 0. It now clears `--ib` itself.
6. **A focused field ended up under the sticky Cancel/Save bar** (Edit Tank → Regular Doses → Amount with the keyboard up).
   Popups now have `scroll-padding` (on the backdrop for phones, on the form box for wide screens), so a field brought into
   view stops above the Save bar and below the header.
7. **Report A Problem and the Pro sheet could reach under the status bar** with the keyboard up on a phone with a tall status
   bar: `max-height` was 94vh/92vh and ignored the inset. Both now stay below the inset (`app/www/index.html`).
8. **Tap targets raised to 48px:**
   - tank tabs (Log was 46px wide);
   - Show More / Show Newest in a tank's log (44px tall);
   - the first-tank guide's Back/Skip/Next (44px);
   - the welcome screen's links (Use The Full Tank Form, Have A Backup? Restore It, Import From A Spreadsheet: 44px);
   - Share / Save To Photos on the share card (44px).

   These are app-only CSS in `applayout.js`: the dashboard card keeps its 44px, because test510/test1416 require the Home
   Assistant dashboard to stay pixel-identical.

`test/test1700.js` is a new node test without jsdom. It pins these CSS rules and checks that the sweep's scripts parse.

## Files touched (look here if you also change them)
- `cards/applayout.js`: the app layout only (Siphon). Fixes 1–6 and the 48px tap targets (fix 8).
- `app/www/index.html`: `#probsheet .sheet` and `#prosheet .sheet` max-height.
- **Not touched:** `cards/animal-room-cards.js`, `cards/shared.js`, `app/www/sitter.js`, `app/www/journal.js`, `apps/reptile`, `apps/isopod`. The Pet
  Sitter Sheet passed every check, with its header covering the status bar and Share above the taskbar (fixed earlier today).
  Leaflitter's popups (`apps/isopod`, the other helper's) use `overflow: hidden` on the backdrop. If its layout ever changes
  with the screen height, as Siphon's 600px+ rules do, it can get the same stuck-offset jump as fix 3; `overflow: clip` is
  the cure.

## Left for the owner to decide
- **Money's month bars are 26px wide** (12 bars on a 360px phone). They are chart bars. The month table and the period
  arrows reach the same data, so I left them. Making each bar's tap area 48px would need fewer months on a small phone.
- **Back on Edit Tank with unsaved changes** shows the "tap again to discard" guard instead of closing. That is on purpose,
  and the sweep counts it as handled.
- **Fold in landscape, tank page (list + detail):** at the very end of the Livestock tab, the floating + Log button can cover
  part of the last button. It is seen in one scene only, so it isn't worth a change yet.
- **Not reached by the sweep:** Tank Journal (its Open button didn't show in the test-build stand-in) and a widgets settings
  screen (Siphon's More has no such row in this build). The journal preview has its own tests.
- **Contrast:** no body text failed. The only hits were the Pet Sitter preview's tiny SVG page, where `color` isn't what
  is drawn (the sweep now skips SVG text).

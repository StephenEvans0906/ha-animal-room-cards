# Siphon audit: accessibility and layout robustness (a11y-layout)

Method: the real app/www UI (card served from cards/) in Playwright Chromium via `scripts/store-shots.js` `serve()` / `openApp()`, made-up store data, clock fixed at Dec 20 2026. An in-page checker walks the document and every shadow root (`lib.js`). It flags tap targets under 48x48 CSS px, elements covered at their center (`elementFromPoint`), overlapping targets, missing accessible names, images without alt, WCAG contrast (alpha and opacity blended over the real background), sideways scroll, and clipped text. It also scrolls every scroll box to the end to check what is left under the bottom bar or floating button.

Every walk visits 22 screens: Tanks, Today, Money (Breakdown and Transactions), Money Add menu, More plus 5 More screens, a tank page (Overview, Water, Livestock, Log), the Log sheet, the tank ⋮ menu, Share Tank, Add A Tank, Search and the Tanks ⋮ menu.

Walk configurations: 320x640, 360x800, 412x915, 600x960, 900x1000 (Fold), 915x412 landscape, 360 with `--sat:24px` / `--sab:48px`, 915x412 with `--sal/--sar:48px`, and text zoom 130% and 200% (`text-size-adjust`, which is what Android WebView textZoom does; the app has no fontScale handling of its own).

Stress run: 61 tanks, one tank named with 40 characters, 200 livestock rows and 2,000 log entries, with timed taps.

Scripts and raw JSON results are in this folder: `walk.js`, `focus.js`, `focus2.js`, `stress.js`, `side.js`, and `*.json`. Screenshots are `<config>-<screen>.png`, and `-end` is the same screen scrolled to the bottom.

No P1 findings.

---

## P2

### 1. Many tap targets are under 48 px (Stephen's 48px rule) — VERIFIED
Measured at 360x800 (sizes in CSS px):
- **Edit / Delete on every log row and General Purchases row**: 44x44 (`button.del`). Tank page Log tab: 24 of them on screen. Tanks screen, General Purchases: 10. Source: `cards/animal-room-cards.js:5806` (`.rx, .lbtns .del { min-width: 44px; min-height: 44px }`) and `:5792` (40px).
- **Money period bar**: Previous Month and Next Month are 44x40. The period button is 224x40. Source: `cards/shared.js:2004` (`.mstep` min-height 40px) and `:1996` (`.mperbtn` min-height 40px).
- **Money chart bars** (each one can be tapped): 26x112 at 360 width. Source: `cards/shared.js:2027`.
- **Money > Transactions filter chips** "All (4)", "In (1)", "Out (3)": 32 px tall.
- **Share Tank**: the Show and Fun Stats chips are 40 px tall (`cards/animal-room-cards.js:5557`). The Colors rows and Layout cards are 44 px (`:5552`, `:5547`).
- **Livestock row photo thumbnail** "View Photos: Female Bettas": 28x28 (`cards/animal-room-cards.js:5726`).
- **"Show More"** under the log: 328x44.
- **More > Help & Feedback, "🗑️ Clear Log"**: 112x40 (`app/www/index.html:180`). **More > About, "🔒 Privacy Policy"**: 145x44.
- **Spelling suggestion "✓ Yes" / "Not This"**: 40 px tall (`button.primary.small`, `button.qb.small`).

Evidence: `w360.json` (key `small`), `w360-money.png`, `w360-money-tx.png`, `w360-share.png`, `w360-tank-log.png`.

Fix: in `cards/applayout.js` (app only, so the HA dashboard stays as it is), add `min-height: 48px; min-width: 48px` for `.del`, `.mstep`, `.mperbtn`, `.mchip.segb`, `.shchips .segb`, `.shtheme`, `.shlayouts .segb`, `.small` buttons, `#probclear` and `#privacy`. For the 28px thumbnail, keep the picture small but give it a 48x48 hit area with padding or a `::before`.

### 2. At 200% text size, the Log sheet labels collide and Share Tank's layout cards overlap — VERIFIED
- **Log sheet**: the kind labels are wider than their grid cells. "Livestock", "Photo", "Purchase" and "Sale" run into each other, and "Water Change" is cut off at the left edge of the screen. Evidence: `f200-logsheet.png`. Source: `.kgrid` is 4 fixed columns (`cards/applayout.js:375`); the only fallback is 3 columns below 340px.
- **Share Tank > Layout**: "Story" and "Landscape" overlap ("StoryLandscape"), and "Instagram" breaks as "Instagra m". Evidence: `f200-share.png`. At 130% "Landscape" already spills past its card (107 px of text in a 103 px box; `f130-share-layout.png`). The Share sheet also scrolls sideways (377 > 360).
- **Tank Overview tiles**: "Tomorrow" breaks mid-word as "Tomorro / w" (`f200-tank-overview.png`).
- At 130% (Android "Large") everything else holds up (`f130-*.png`).

Fix: base the kind grid on text size (for example `grid-template-columns: repeat(auto-fill, minmax(5.5em, 1fr))`) and allow labels to wrap at spaces only (`overflow-wrap: normal; hyphens: manual`). Stack the Share layout cards in one column, or let them wrap, when they don't fit. Use `overflow-wrap: break-word` instead of `anywhere` on the tile values.

### 3. Landscape (915x412): the floating Log button covers live controls at rest — VERIFIED
- On a tank page, "+ Log" sits on top of the **Log tab** of the tab strip (`land-tank-overview.png`).
- On Today, it covers the first Due Now check circle (`side-today.png`; the same check is reported covered in `r1.json` at 360x800).
- The bottom bar (80 px plus inset) and the floating button together take about 35–40% of a 412 px tall screen.

Nothing is stuck there for good: the end-of-scroll check finds nothing left under the button or the bar on any screen at any size. But the first view hides a tab and a task check.

Fix: in landscape with height under about 480 px, use the mini floating button (`.xfab.mini`) from the start, or offset it above the tab strip. Consider a shorter bottom bar (about 64 px) when `max-height: 480px`.

### 4. The main app bar ignores the left and right insets (--sal / --sar) — VERIFIED
With `--sal` and `--sar` set to 48px in landscape:
- **Tanks**: the logo sits at x=16 and ⋮ at 863–911, under a side camera cutout or a Samsung taskbar.
- **Today**: the date and title sit at x=24 and Search at 863–911.

The tank page header is padded correctly, because `.overlay` pads by `--il` / `--ir`, and the lists below are centered. Evidence: `side-tanks.png`, `side-today.png`. Source: `cards/applayout.js:182`, `.appbar { padding: var(--it) 4px 0 var(--sp4) }`.

Fix: `padding: var(--it) calc(4px + var(--ir)) 0 calc(var(--sp4) + var(--il))`. Give the Today header the same treatment.

### 5. Escape with the Money period panel open closes the whole Money tab — VERIFIED
Steps: Money, tap "December 2026 ▾", then press Escape.

Result: the app jumps to Tanks, focus is lost to `<body>`, and `moneySheet` stays `true`, so the panel is still open the next time Money opens. Evidence: `focus-period-open.png`, `focus-period-afteresc.png`.

Cause: Android Back (`goBack` in `app/www/app.js:1612`) correctly closes the panel first. The keyboard Escape handler in `cards/shared.js:513` (`_tapWatch`) skips that step and clicks `#close`.

This hits keyboard users (Chromebooks, DeX, Bluetooth keyboards). Also, Enter on the period button leaves focus on the button instead of moving it into the panel.

Fix: in `_tapWatch`, before the `close` list, close the period panel when `s.modal === "money" && s.moneySheet`, then return focus to `#mperbtn`.

### 6. Focus is not kept inside menus and sheets — VERIFIED
Tab-key results from `focus.js` and `focus2.js`:
- **Tanks ⋮ menu**: after its 4 items, Tab moves focus into the page behind the scrim (the floating Log button, the bottom bar, Search) while the menu stays open. 21 of 25 Tab presses landed outside the menu.
- **Money Add menu**: Tab reaches the bottom bar.
- **Log sheet, tank ⋮ menu, Share Tank**: Tab cycles out to the document body.
- **Escape stops working**: once focus has left the card's shadow root, Escape no longer closes anything. In that state Search stayed open and focus stayed on `<body>`.

What works: Escape and Back close every sheet and menu, and focus returns to the opener for the Log sheet, both ⋮ menus, Add A Tank and Search. The one exception is Share Tank, where focus returns to the page title instead of the Share button.

Fix:
- Close menus (role=menu) on Tab, as the Material and ARIA menu pattern does.
- For sheets, keep focus inside: put `inert` on the content behind them (the app already does this for `#appnav`), or wrap focus from the last element back to the first.
- Listen for Escape on `document`, not only on the shadow root.
- After Share Tank closes, put focus back on `#sharebtn`.

### 7. The livestock row thumbnail crops the user's photo — VERIFIED in code and screenshot
Stephen's rule: never crop the user's photos. The livestock row thumbnail uses `.phthumb:not(.phbanner) img { object-fit: cover }` in a 28px circle (`cards/animal-room-cards.js:5727`), visible in `w360-tank-livestock.png`.

This is a small avatar of a crop the user made, so Stephen may accept it. Raising it because the rule has no exceptions.

Fix: `object-fit: contain` on a blurred or tinted backdrop, as the rest of the app does, or confirm with Stephen that row avatars are exempt.

---

## P3

- **Placeholder text contrast is 3.48:1**: the Chromium default `#757575` on the `#10232a` field (Add A Tank: Name, L / W / H, Started note, schedules, food; Money and Search fields). The L / W / H fields show only their placeholder as a visible label; they do have aria-labels "Length", "Width", "Height". Evidence: `addtank-top.png`, `ph.js`. Fix: `input::placeholder { color: var(--a-mu) }` (`#a3bbc1`, about 9:1).
- **Duplicate accessible names**: "Log" (tank Log tab and the Log button in the Log tab form), "Share Tank" (header icon and ⋮ item, which is fine), "Save" (Add A Tank header and bottom bar). Fix: rename the form button, for example "Log It" or "Save Entry", so TalkBack users can tell it from the tab.
- **Sideways chip rows with no hint**: Money's Category / Tank / Item / Who / Platform row is cut off as "Platfor" at 360–412 wide, as are the Tanks filter chips ("Amphibian 1") and the tank page quick buttons. They scroll, but nothing shows that they do. Fix: an edge fade, or let the Money segment row wrap.
- **⋮ menus scroll sideways by 4 px**: content 224 px wide in a 220 px box (`div.amenu`, every configuration).
- **No-photo tank rows**: the Add Photo button (48x48) is laid over the row's own button. It works because the camera draws on top, but the two targets share an area.
- **Long names**: a 40-character name ("Grandmother's Planted Amazon River Ta") wraps cleanly in the tank hero and is cut with an ellipsis in the sticky top bar, which is fine. At 200% even "Betta Sorority" is cut to "Betta Sor…" in the top bar; the hero repeats the full name, so this is acceptable.
- **Slow devices**: every tap was fast (see "Looks good"), but on the big tank one card `_render()` costs 31–39 ms on this desktop CPU. Expect roughly 150–250 ms on a low-end Android phone, which is under the 300 ms bar but with little room left.
- **Log writes slow down with history**: with 2,000 entries, each new log write took about 25 ms when seeding (50 s for 2,000 through the app's own scripts), because the whole file is rewritten every time. That is invisible to a user for one tap.
- **200% text**: Livestock row counts and photo buttons wrap onto a second line (`f200-tank-livestock.png`). Readable, but untidy.

---

## Looks good
- **Accessible names**: every visible button, tab, input, select and summary has one on all 22 screens and in every configuration. Icon-only buttons have aria-labels (Search, Add A Tank, More Options, Back, Edit / Delete "<date · tank · entry>", "View Photos: …"). No `<img>` is missing alt.
- **Contrast**: every text node checked (about 1,000 across the screens) passes AA. The lowest is the Money green `#43a047` on `#0a181e` at 5.47:1. Muted `#a3bbc1` is about 9:1, amber and red status colors pass, and the toast (`#0a181e` on `#dcebec`, action `#00675e`) passes. Text over photos was not measured (those elements were skipped).
- **Bottom bar**: 4 targets of 90x80 (80x80 at 320). The badge is decorative and aria-hidden, and the Today tab says "Today, 7 Due". Arrow keys move between tabs.
- **Insets**: with `--sat:24px` / `--sab:48px`, the top bar, tank page header, bottom bar, floating buttons, toast and save bars all move clear (`ins-*.png`).
- **No page-level sideways scroll** at 320, 360, 412, 600, 900 or 915 wide, at 100%, 130% or 200%, except inside Share Tank at 200%.
- **End-of-scroll clearance**: on every screen in every configuration, the last row scrolls clear of the bottom bar and floating button.
- **Fold (900x1000) and tablet (600)**: the bottom bar is centered at 640 max width, the tank page uses 4 summary tiles in a row, and Money stretches cleanly (`fold-*.png`).
- **Back / Escape**: closes the Log sheet, both ⋮ menus, Money Add menu, Add A Tank, Search, Share Tank and the tank page. Focus returns to the opener everywhere except Share Tank (finding 6).
- **Stress data** (61 tanks, a 40-character name, 200 livestock rows, 2,000 log entries):
  - The Tanks screen switches to compact rows, and the Log tab pages "newest 12 of N".
  - Livestock shows all 200 rows and the "200 Rows Match The Species Guide" banner.
  - Measured tap-to-paint times (desktop): bottom bar tabs 64–108 ms, open the big tank 144 ms, tank tabs 93–115 ms, open the Log sheet 115 ms. All under the 300 ms bar.

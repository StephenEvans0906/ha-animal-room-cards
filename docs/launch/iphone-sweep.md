# iPhone screen sweep (24 Dec 2026)

Every screen and sheet of the paid (Siphon Pro) iPhone build, with made-up tanks, on the real simulator. The real keyboard was
opened on each form. Pictures are in `docs/design/ios-sweep/`.

## How it ran
- **Tooling (new):** `app/ios/scripts/sweep-page.js` sets up 58 scenes in the page. The UI test `test7Sweep` takes each picture,
  tapping the form's field first so iOS opens its own keyboard. The page then measures each scene: text cut off or off the
  screen, things under the status bar or home indicator, a sheet whose last button can't be reached, and the keyboard over the
  field. `app/ios/scripts/sweep.sh` runs it as the Codemagic workflow `siphon-sweep` (`SWEEP_PASSES` and `SWEEP_ONLY` give
  shorter runs). `scripts/ios-sweep-local.js` runs the same scenes in Chromium at SE and Pro Max sizes, at 100% and 150% text,
  to take a free look first.
  - **The keyboard check reads wrong on iOS:** when iOS slides the page up, it reports "keyboard covers the field" for boxes that
    are visible. The pictures were the judge for the keyboard.
- **Phones:** iPhone SE (3rd generation) and iPhone 18 Pro Max, both on iOS 27.2.
  - **No iOS 16 to 18:** Codemagic's Xcode image has only iOS 27.0 and 27.2 runtimes, so no older iOS was tested.
    `sweep.sh` uses an older runtime by itself when the Mac has one.
- **Text sizes:** SE at the default size, Pro Max at AX3 (the app caps the page at 150% from AX2 up). SE at AX3 and Pro Max at
  the default size ran in Chromium only, to stay inside the minutes budget. The default-size Pro look matches today's App Store
  pictures run.
- **Widgets:** every family (small, medium, large) at SE and 17 sizes, from today's `siphon-check` run (build 6). They are in
  `widgets-se.jpg`. They're fine: no clipped numbers, titles keep their size. The "4 ml" in those pictures was already changed
  to "4 mL" on main.
- **Codemagic:** about 45 Mac minutes in total. One run lost its pictures because of a script slip, and one config run failed in
  under a minute.

## Fixed (branch `claude/launch-iphone-sweep`)
1. **A tank's Log tab had a floating + Log button over its own form** (`1-log-tab-fab.jpg`). On the SE it covered the form's
   Log button, and on the 17 Pro it covered the Note box. The Log tab now has no floating button; the other tabs keep it.
   Changed in `cards/applayout.js`. Tested by test710. One line was added to test520: it opens Overview before tapping + Log.
2. **Bottom sheets stayed behind the keyboard** (`2-sheet-keyboard.jpg`). In Several Tanks → Water Change, the Percent box and
   the "Log For 6 Tanks" button were hidden on both phones. iOS doesn't shorten the page for the keyboard. Now `ios.js` sets
   `--kb` from the visual viewport (iPhone only) and brings the box being typed in into view, and `.overlay.bsheet` lifts by
   `--kb`. This also covers the Log sheet's tank search, Sort and Find Species. Tested by test711.
   - **Not yet seen on the simulator:** the "after" picture is from Chromium with the measured keyboard height (303 pt on the
     SE). The minutes budget was used up before a confirming simulator run. Check it in the next `siphon-check` run, or do
     Several Tanks → Water Change on a real iPhone.

## Seen, not changed (worth one look on a real iPhone)
- **Leftover suggestion strip** (`3-suggestions-strip.jpg`). Purchase, Sale and other boxes with suggestions (`<datalist>`)
  show iOS's own suggestion list over the next fields; that part is normal iOS. In the sweep, the strip of suggestions ("Ich
  Medicine · Fancy Guppies · Water…") then stayed on screen over the next 5 to 8 screens, on both phones.
  - **Why it may not happen to people:** the sweep closed each form from script while the box still had focus, and a person's
    tap on Save takes the focus away first.
  - **If a tester sees it:** turn the suggestions off on the iPhone build, or move the focus off the box before a form closes.
    That changes typing for everyone, so it isn't done here without a real-phone sighting.
- **The header goes under the clock while typing** (`4-keyboard-pan.jpg`). On a full-screen page (tank page, Edit Tank, Log),
  iOS slides the whole page up to show the box above the keyboard, so the page's top bar sits under the status bar until the
  keyboard closes. The box being typed in always stayed visible. This is iOS's usual way with web pages; changing it means
  resizing every page to the keyboard, too risky to do untested right before launch.
- **Long tank names at AX3 on an SE:** the top bar shortens the name with "…", for example "Planted Com…". The big heading
  right under it shows the full name.
- **Measured but fine:** no text cut off or running off the screen. Nothing sits under the Dynamic Island or the home indicator
  at rest. Sheets scroll to their last button (Report A Problem included). The chip rows wrap or scroll sideways as designed.
  The month bars on Money are 27 pt wide; they sit side by side and are tall, so they were left as they are.

## Files
- `docs/design/ios-sweep/1-…4-*.jpg`: before and after pictures.
- `all-se-default.jpg`, `all-promax-ax3.jpg`: every scene.
- `measured-*.json`: what each scene measured, plus where the keyboard was.

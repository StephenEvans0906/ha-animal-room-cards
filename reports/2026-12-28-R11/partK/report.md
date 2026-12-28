Report for R11 part K
Commit tested: c1ebc77

Part K is new this round: the shared look (apps/shared/appkit.js, the three apps' own CSS, docs/design/ecosystem/AUDIT.md) and the
iPhone release text. Everything below was run in jsdom with a CSS cascade of my own (`repro/cascade.js`: selectors,
specificity, order, `!important`, `:host`, inheritance through shadow hosts, `var()` / `calc()` / `min()` / `max()`, and the
kit's sheet always last, as Chromium's adoptedStyleSheets are), because jsdom's getComputedStyle ignores specificity. jsdom has
no layout: heights and widths are estimated from min-height / height / padding / line-height, and what that can't decide is
listed as covered by the build session. No outside service was contacted; no code was changed.

What ran (all in `repro/`, `REPO=<checkout> sh repro/run-all.sh`, output in `out/`):
- `crawl.js` walked 37 Siphon, 41 Corkbark and 34 Leaflitter screens (the 5 tabs, the ⋮ sheet, Add, the Log sheet, Search,
  the detail page and each of its tabs, and up to 12-24 taps from each), 1,682 controls: names, roles, tap targets, and which
  rule wins each look property of 45 kit parts (`out/analysis.txt`). The same walk on the three iPhone builds (`--ios`).
- `tokens.js`: every hard-coded color, size and font in the kit and each app's own CSS, with file and line (`out/hardcoded-*.tsv`).
- `overlap.js`, `bigtext.js`, `navfit.js`, `bargap.js`, `textsize.js`: the end of each page against + Log, its band and the tab
  bar; text that can't grow at 2×; the smallest text.
- `contrast.js`: each app's `--k-*` text pairs against WCAG AA. `axe.js`: axe-core's naming rules on the main screens and sheets.
- `ioswords.js`: builds the three iPhone web folders the way codemagic.yaml does (scripts/roomapp-ios/web.sh, app/ios/scripts/web.sh)
  and lists every string (not comments) naming Google Play / Play Store / Android / APK. `storekit.js`: the App Store kits
  against Apple's limits, counted here. The repo's own iPhone-word and kit-limit tests (test530, 700, 1311, 1933, 2800, 3521,
  3522, 3530, 3531, 3532, 3534) were run too: all pass (`out/test*.txt`).
- `confirm/`: a second, independent check of each blocker.

## Release blockers

### 1. BROKEN (iPhone on iOS 16.0-16.3; Siphon 1.0.2 and Leaflitter): the kit's CSS is lost inside the cards' shadow roots
`APPKIT.mount(root)` adopts a constructable stylesheet, and on a WebView without one falls back to appending a
`<style data-appkit>` to the root and marks the root done (apps/shared/appkit.js:444-456). Safari gained `new CSSStyleSheet()` /
`adoptedStyleSheets` in 16.4, and all three iPhone projects allow iOS 16.0 (app/ios/App/App.xcodeproj/project.pbxproj:611,
apps/reptile/ios/App/App.xcodeproj/project.pbxproj:349; Package.swift `.iOS(.v16)`; Leaflitter's comes from Capacitor's template).
Siphon's and Leaflitter's cards then redraw with `this.shadowRoot.innerHTML = ...` (cards/animal-room-cards.js:6284,
cards/isopod-room-card.js:2187, :2193), which removes that `<style>`, and mount() never adds it back. jsdom has no
adoptedStyleSheets, so it runs exactly this path.
- Repro: `REPO=/root/w/r11wK node repro/kit-fallback.js` (exits 1). Output (`out/kit-fallback.txt`):
  `siphon <fish-room-card> shadow root APPKIT.mounted=true kit <style>=0 kit parts=61 → UNSTYLED ... (25 kinds)`;
  `leaflitter <isopod-room-card> shadow root APPKIT.mounted=true kit <style>=0 kit parts=98 has .k-nav → UNSTYLED ... (34 kinds)`;
  still 0 after one more redraw. Corkbark has no shadow root and keeps its kit style.
- What it does to the screen (`confirm/kit-fallback-impact.txt`, the cascade with and without the kit): Leaflitter's header
  buttons lose their 48px size, fill and round shape; its colony rows go from 72px cards to 44px bare rows; + Log, the stat
  strip, the List / Photo Cards switch and the headings lose the kit's look. Siphon's tank rows, chips, stat strip, header
  buttons and headings the same. On R10 (594b96e) the kit wasn't in the apps, so these phones drew the old look correctly:
  this worked on R10 and doesn't now.
- Expected: the kit's look on every iPhone the build installs on. Fix either way: raise IPHONEOS_DEPLOYMENT_TARGET to 16.4 in all
  three apps (app and widget targets, and Package.swift), or have mount() / kitify() put the `<style data-appkit>` back when it
  is gone. Android is not affected (minWebViewVersion 80 has adoptedStyleSheets).
- Only decidable on a 16.0-16.3 device or simulator for the pixels; the cause and the missing sheet are certain from jsdom and
  the sources. The build session's iPhone checks run the newest simulator, which takes the adoptedStyleSheets path.

### 2. BROKEN (Leaflitter, Google Play and Apple): the last 64px of Today, Log and Money stay behind + Log's opaque band
+ Log now shows on Today, Log and Money, always with the kit's opaque band (APPKIT.fabband: from the tab bar up to + Log's top
and 16px more, apps/shared/appkit.js:110; Leaflitter's band is z-index 20, over the page, apps/isopod/src/isolayout.js:183).
Those three pages kept the old end padding, `max(var(--ib) + 88px, var(--k-toastclear))` (isolayout.js:62); only the colonies
list got `--ib + 160px` (isolayout.js:194). With no toast showing (`--k-toastclear` is 0, isoapp.js:54-55, fitToast), the band reaches
176px from the bottom (24px gesture bar) and the page ends 112px from it.
- Repro: `REPO=/root/w/r11wK node repro/overlap.js` → `leaflitter ib=24 today page div.iso-app end padding 112px (from: .iso-app)
  | tab bar 88px, + Log top 160px, band top 176px → SHORT BY 64px: the last 64px of the page stay under + Log's opaque band at
  its end` (the same for log and money, and at a 34px iPhone inset). Siphon and Corkbark clear on all five tabs.
- What the user meets: at the end of Log the last entry, at the end of Today the last day's row, at the end of Money the last
  row (the "Money in and out, profit and average price per species ›" row) are mostly hidden and can't be scrolled into view.
- On R10 (594b96e) + Log was drawn only on the colonies page (isolayout.js:264 there), so these pages ended in the open:
  `confirm/leaf-end-confirm.txt`. Worked on R10, doesn't now.
- Why test3541 (build session) passes: test/overlap-rig.js:45 skips anything wholly behind the band (`behindBand`), at the
  page's end too, so a row hidden by the band counts as fine. Expected: Today, Log and Money end at least `--ib + 160px` up
  (as the colonies list), or the band's top; and the rig should count content behind the band at the end.

## Findings, worst first

3. **CONFUSING (Siphon iPhone 1.0.2 and Play 1.0.9 release text): What's New repeats 1.0.1.** app/www/whatsnew.json's entry
   for ios 1.0.2 / play 1.0.9 has three lines (Maintenance Days, Away Dates, Top Off by the inch) and all three are already
   in 1.0.1's App Store What's New (store/ios/release-1.0.1.md:12-23); nothing names the new look. There is no
   store/ios/release-1.0.2.md, and MARKETING_VERSION is still 1.0.1 (app/ios/App/App.xcodeproj/project.pbxproj:612, :729).
   docs/launch/RELEASES.md:6 already lists the rewrite as a to-do. Repro: `node repro/storekit.js` (last lines).
4. **CONFUSING (the iPhone kits): stale "still to fix" notes.** store/ios-corkbark/listing.md:170-178 and store/ios-leaflitter/listing.md:166-172
   still have "Before Submitting (Fixes Still To Make In The App)": Google Play words in rbilling.js / isobilling.js and the
   Studio row opening Google Play. Commit 0500b934 made those fixes (test3530-3532 pass, and the iPhone walk below finds none).
   Corkbark's kit also says its privacy page "names Android's backup only: add the iPhone wording first"
   (store/ios-corkbark/listing.md:31), but site/reptile-privacy.html:74-84 now has "On An iPhone". The owner may hold the
   submission for fixes already made.
5. **CONFUSING (Apple, Corkbark and Leaflitter): no App Store screenshots yet.** store/ios-corkbark/screenshots.md and
   store/ios-leaflitter/screenshots.md are "Plan, Not Made Yet". App Review needs at least the 6.9" set; TestFlight doesn't.
   The sizes listed are right for an iPhone-only app (6.9": 1320 × 2868 or 1290 × 2796; 6.5": 1284 × 2778 or 1242 × 2688;
   no iPad set with TARGETED_DEVICE_FAMILY = 1). Apple also takes 1260 × 2736 for 6.9" (from what I know of Apple's current
   list; not looked up, no outside service).
6. **POLISH (Leaflitter at big text): its tab labels and header title are cut, the other two fit or wrap.** Siphon (app.js:445,
   APPKIT.fitNav) and Corkbark (rapp.js:2822-2831, styles.css:242) scale the tab labels down to fit their tab; Leaflitter never
   calls a fit (`node repro/navfit.js`: `leaflitter nav.iso-nav.k-nav: --k-navk=(never set) --navk=(never set)`), so with the
   kit's `nowrap` + `…` (appkit.js:101) "Colonies" and "Money" end in "…" at 2× (about 95 and 72px of text in a 68-78px tab;
   estimate). Its header title is `nowrap` + `…` too (`.iso-bar h1`, isolayout.js:68), where Siphon's and Corkbark's wrap
   (`node repro/bigtext.js`). How much is cut is screen-only: covered by the build session.
7. **POLISH (iPhone, Corkbark and Leaflitter): the phone's Text Size is ignored.** Siphon's CapacitorView.swift:59-71 passes
   Settings › Text Size to the page (88-150%); Corkbark's (apps/reptile/ios/App/App/CapacitorView.swift) and Leaflitter's
   (apps/isopod/native/ios/CapacitorView.swift) don't, so their text never grows on an iPhone (Android's font scale does reach them).
8. **POLISH (the look: where an app rule beats the kit).** From `out/analysis.txt`, the kit's parts are drawn by the kit's own
   rules in all three apps except:
   - Leaflitter's primary pills are weight 800 (`.iso-btn.gold`, isolayout.js:120, beats `button.k-btn`'s 600 on specificity);
     Siphon's and Corkbark's are 600.
   - Leaflitter's fixed bar is 64px + the status bar, but the page starts at `--it + 60px` (isolayout.js:62) plus the wrap's
     10px (:63): content starts 6px under the bar's edge, 12px in the other two (AUDIT.md's rule). `node repro/bargap.js`.
   - Leaflitter's `--k-surface-2` (#22160d) is darker than its `--k-surface` (#2e1f14) (apps/isopod/src/index.html:12), so its
     row avatars, hero box and tonal buttons are darker holes in a card where Siphon's and Corkbark's are a raised step;
     its `--k-ok` is the same color as `--k-accent`. `node repro/contrast.js` (first line per app).
   - Leaflitter's detail-page quick pills wrap (`.quick .qb { white-space: normal }`, cards/isopod-room-card.js:2396) where
     Corkbark's stay one line in the kit's sideways row; Siphon's tank page keeps them one line (applayout.js:470).
   - Corkbark's Delete buttons keep their own reds (`.k-btn.btn.danger` #3a1d1a / #ffb4a8, `.arm` #b84a35 / #fff,
     apps/reptile/www/styles.css:111-112), not `--k-late`.
9. **POLISH (the kit's own literals and fonts).** The kit is written against `--k-*` except: the Pro hero's avatar is Siphon's
   amber #f2b14c on #3a2400 in all three apps (appkit.js:368-369; Corkbark's own warn is #e8a640, Leaflitter's #e3a857);
   #1a0703 text on `--k-late` (appkit.js:66, :106; 5.6-8.5:1, fine); `--k-spent` falls back to #a9b4ff in all three because no
   app sets it (appkit.js:265, :267); and its type sizes 15 / 12 / 11 / 20 / 24 / 26px sit outside the scale it declares
   (13 / 14 / 16 / 18 / 22 / 30, appkit.js:17, :24). These are the same in every app, so they don't make the apps differ.
   Fonts: Leaflitter's display font "Cormorant Garamond" is not bundled anywhere (no @font-face in the repo), so it shows as
   Georgia on an iPhone and the phone's serif on Android, which is what Corkbark's Georgia / Iowan / Palatino stack shows too:
   on phones the two room apps' titles are the same font (the round pictures may show Cormorant if the build machine has it).
10. **POLISH (tap targets under 48px).** Every other control reached is 48px or more (the kit's min-heights, Siphon's 48px
    `::before` hit areas at applayout.js:390-391 counted). Under: the Money chart's month bars are about 28px wide (12
    columns, `.k-bar-m`, appkit.js:258-260; Corkbark, Leaflitter); the ‹ › month buttons beside them are 48px and do the same,
    so WCAG 2.5.8's equivalent-control exception covers them. Siphon's Tank Journal ‹ Prev / Next › are 40px tall
    (`.jnpgs .link`, cards/animal-room-cards.js:7587) with no hit-area extension (the journal's chips have one).
11. **POLISH (iPhone, Corkbark): the native color behind the page is the old brown.** apps/reptile/ios/App/App/CapacitorView.swift:15
    sets #161310 for the view, web view and scroll view; the page and capacitor.config.json's ios.backgroundColor are #06140a.
    Seen at launch before the page draws and in the rubber-band area. Leaflitter's matches (#140b06). Screen-only: covered by
    the build session's iPhone check.
12. **POLISH (Leaflitter's iPhone project): the iPhone-only setting isn't checked.** apps/isopod/scripts/ios.js:46 replaces
    `TARGETED_DEVICE_FAMILY = "1,2";` with 1 and doesn't check that anything matched; if Capacitor's template writes it another
    way, the app quietly also runs on iPad and App Store Connect asks for iPad screenshots. The template isn't installed here
    (decidable only on the Mac build); an assert after the replace would settle it.

## The four checks, by area

**(1) The three apps match.** Same kit parts on every main screen (bar, tab bar, + Log with its band, toast, rows and cards,
chips, groups, stat strip, List / Photo Cards switch, sheets with the kit's head and foot, hero, pills, underline tabs,
tiles, key / value rows, empty state, Pro hero), with the kit's sizes (48px taps, 64px bar and tab bar, 56px + Log, 72px
cards) and the kit's fonts and colors, which differ only through each app's `--k-*` palette, except items 6, 8 and 9.
Siphon's own Money chart and Breakdown, its `.amenu.k-msheet` ⋮ sheet and `details.esect` forms are the documented
exceptions (AGENTS.md, docs/design/ecosystem/audit/left-different.md), as are Leaflitter's `.mbar` chart and the display weight.
Hard-coded values (file and line in `out/hardcoded-<app>.tsv`): the kit 186 declarations (sizes and spacing of its own parts,
items 9); Siphon 2,345, Corkbark 549, Leaflitter 708, shared card files 639. Nearly all are the cards' and apps' older rules
for parts that aren't the kit's (the dashboard cards keep their own look) or app palettes in non-kit variables (`--a-*`,
`--w-*`, `--sand`, ...). Rules written on a `.k-*` selector: Siphon 55, Corkbark 33, Leaflitter 12; most are `:not(.k-...)`
fallbacks for the old markup; the ones that change a kit part's look on screen are the ones in item 8. Contrast: every kit
text pair passes AA in all three palettes (lowest: Corkbark's late text 4.91:1). Clean otherwise.

**(2) Accessible names.** Every control on the 112 screens has a name (aria-label, its words, or a label), none is only an
emoji, no field relies on its placeholder, and nothing clickable lacks a role (Corkbark's growth chart is a tap area, but
its ‹ › Previous Point / Next Point buttons and live value give the same). axe-core's naming rules (button-name, link-name,
label, select-name, aria-*-name, nested-interactive, aria attributes, image-alt) report nothing on a visible element (its 4
hits are hidden elements: Siphon's `#update` and `#tips`, Corkbark's `#toastgo`, Leaflitter's `#appsheet`). Clean.
Reading order, focus moves and TalkBack / VoiceOver output: covered by the build session (scripts/device/a11y.js).

**(3) Overlap, safe areas, big text.** By the CSS: the toast is above everything in all three (z 1002 / 2147483600 / 100000),
sits above + Log and drops to the bottom only while a sheet is open; + Log never covers the tab bar; Siphon's and Corkbark's
pages end clear of + Log's band and the tab bar on all five tabs at a 24px and a 34px bottom inset; Leaflitter's colonies
list and More too, its Today, Log and Money not (blocker 2). Every fixed kit part takes the insets (`--k-it`, `--k-ib`,
`--il`, `--ir`), each app works its insets out as `max(env(safe-area-inset-*), the native value)`, and all three pages have
`viewport-fit=cover`. Big text: the tab bar, headers and sheets use min-heights (no fixed heights) and their titles and
buttons wrap, except items 6 (Leaflitter's labels and title); the money tiles' numbers are `nowrap` + `…` by the kit's design
in all three. Covered by the build session (screen-only): the actual pixels at the page ends with real text, how much a
`nowrap` line is cut at 2×, overlap during animations and with the keyboard open, notches and landscape.

**(4) iPhone text.** On the three iPhone builds (built as codemagic.yaml builds them, booted as iOS: `SiphonIOS` on, the store
"ios" stamp), no reached screen, label or toast names Google Play, Play Store, Android or APK (Siphon 37 screens, Corkbark 41,
Leaflitter 35). Every such string left in the iPhone folders (`out/ios-words.tsv`, 166) sits behind an iPhone check (Corkbark
`iosApp()`, Leaflitter `iosApp()` / `IOS`, the billing files' iPhone word lists) or Siphon's ios.js swaps, or is
webview-update.html, which only shows its Android text on a WebView without `?.` (never an iPhone). codemagic.yaml and
scripts/roomapp-ios/ show no text to users. The store kits fit Apple's limits, counted here: Corkbark name 24/30, subtitle
28/30, promotional 157/170, keywords 99/100 bytes, description 3,937/4,000, What's New 310; Leaflitter 25, 29, 149, 95, 3,422,
311; Siphon 1.0.2 (store/keywords-2026-12-27.md + store/ios/listing.md) 28, 29, 161, 98, 3,991, and no What's New yet (item 3).
No paste-ready text names another store; no keyword repeats the name or subtitle. Clean apart from items 3-5 and 12.

## Earlier repros and the R10 backlog
Part K has no earlier findings of its own. The nearest earlier pass, Z8 (2026-12-19, Siphon's look and accessibility), tested
screens the kit has since replaced, so it wasn't re-run. Duet's R10 backlog (findings 4-16) is data and wording in the parts
S, C, L and U; none of it is in part K's area.

## Covered by the build session
The pictures (round-a/b/c, the 183-screen look audit, test3549-3557), every Chromium test of the look (test3410-3414,
3460-3463, 3480-3482, 3540-3548, test522 / 523 / 1363 / 1369 / 1386 at 2× text), scripts/device/a11y.js, the iPhone simulator
checks (codemagic.yaml siphon-check, corkbark-check, leaflitter-check). Not run here: Chromium and Playwright aren't installed.
Not tested at all: a real iOS 16.0-16.3 device or simulator (blocker 1's pixels) and the generated Leaflitter Xcode project (item 12).

Release blockers: 1. the kit's CSS lost in the cards' shadow roots on iOS 16.0-16.3 (Siphon 1.0.2, Leaflitter iPhone);
2. Leaflitter's Today, Log and Money end 64px under + Log's band.

## GO / NO-GO (look and store-text side)
- Corkbark to Google Play (closed test): GO. Nothing in the look blocks it; its kit is in the page (no shadow root), its pages clear + Log.
- Corkbark to Apple: GO for TestFlight. App Review: GO once the 6.9" screenshots are made (item 5) and the kit's stale notes
  are cleared (item 4); iPhone words clean, limits fit. On iOS 16.0-16.3 it keeps its look.
- Leaflitter to Google Play (closed test): NO-GO: blocker 2 (the end of Today, Log and Money can't be seen).
- Leaflitter to Apple: NO-GO: blockers 2 and 1 (unstyled on iOS 16.0-16.3), and no screenshots yet.
- Siphon beta update (Google Play): GO from the look side (blocker 1 is iPhone-only; Siphon's pages clear + Log). Rewrite
  What's New first (item 3).
- Siphon iPhone 1.0.2: NO-GO: blocker 1 (existing iPhone users on iOS 16.0-16.3 would lose the look the 1.0.1 build drew),
  and its What's New repeats 1.0.1 (item 3).

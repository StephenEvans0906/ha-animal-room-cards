# Accessibility Pass (Launch, 24 Dec 2026)

Branch `claude/launch-accessibility`, tests `test750` (app screens) and `test751` (home screen widgets).

## How it was checked
- **Automated audit in Chromium** (390×844, a phone): the app (`app/www/index.html` with `card/applayout.js`, the same boot as
  `test/app-boot.js`, sample tanks) was driven through Today, Today with a circle armed, Tanks, the Tanks menu, a tank
  page (all four tabs), its menu, the Log sheet (one tank and Several Tanks), Log forms, Edit Tank, Share Tank, Money,
  Money's Add menu, More and the Siphon Pro sheet. Each screen was run through **axe-core** (WCAG 2.0/2.1 A and AA plus best
  practice, shadow DOM included), a **tap-size scan** (every control's box, 44pt and 48dp) and a **focus check** (where
  focus lands after each step). The audit script is a scratch tool, not in the repo (it needs axe-core, which isn't a dependency).
- **Contrast**, worked out from the color tokens: every text and icon color of the app layout (`--a-tx`, `--a-mu`,
  `--a-ac`, `--a-warn`, `--a-late`, `--a-ok`, `--a-spent`) on every surface (`--a-bg`, `--a-s1/2/3`) and the More page's
  colors on theirs. Lowest: late red on the raised surface `--a-s3`, 5.20:1; muted text on `--a-s3`, 5.92:1. All pass AA
  (4.5:1). axe found no contrast failure on any screen. Nothing changed.
- **Code read** of the Android widgets (`SiphonWidget*.java`, `res/layout/widget_*.xml`) and iPhone widgets
  (`app/ios/App/Shared/SiphonWidgetViews.swift`, `SiphonLook.swift`).

## Already in place (checked, kept)
- Icon-only buttons (back, close, menu, search, add, FABs, sheet close) have Title Case `aria-label`s; line icons are
  `aria-hidden`; tank thumbnails and decorative art are hidden; photos have `alt`.
- Dialogs and sheets: `role="dialog"`, `aria-modal`, named by their title; the page behind is `inert`; focus moves to the
  title when a sheet opens and back to the button that opened it when it closes; Tab wraps inside sheets; Escape closes.
- Toasts: `#toast` is a polite live region that stays in the page (visually hidden, not `display: none`) so TalkBack and
  VoiceOver announce each message. Today's first tap ("Tap Again To Log: …") is announced the same way.
- Today's circles: "Log: Water Change, Black Rose", "Tap Again To Log: …" once armed, "Done" on a done row; the progress
  bar is a named `progressbar` with "N Of M Done". Log sheet: tank chips are a `radiogroup` of `radio`s with
  `aria-checked`; Several Tanks uses `checkbox`es; disabled kinds carry `aria-disabled`.
- Charts: the water chart is `role="img"` with a summary ("Nitrate Over Time, 1 Of 2 Tests In Range"); Money's bars are
  buttons named "December 2026: In $0, Spent $0".
- Reduced motion: `prefers-reduced-motion: reduce` turns off transitions and animations in the app layout and the shell.
- Not color alone: due and late states say it in words ("Water Change Overdue 1d", "6d Late", "Due Today"); an out-of-range
  value has ⚠️ (read as "warning") on the tank page and ↑ / ↓ on the Water widget.
- Widget pictures were already marked decorative (`contentDescription="@null"`) or named ("Open Siphon"); iOS icons and
  check circles were already `accessibilityHidden`.

## Changed
1. **Heading levels follow the screen** (`ARC.APP.headLevels`, run after every app redraw). The card's section headings
   are levels 3 and 4 for the dashboard (page title at 2). In the app a tank page's title is an `h1`, so Equipment,
   Last Test, Livestock and Log Something jumped from 1 to 4. Now a section is one level under the title of its screen or
   sheet (tank page sections 2, Edit Tank's 3, the Tanks list's groups 2). The dashboard is unchanged.
2. **48px hit areas, same look.** Controls the card's own rules draw under 48px now get an invisible 4px margin to tap:
   Share Tank's chips (40px), its Colors buttons and Share (44px), the species guide's "✓ Yes" / "Not This" (40px)
   and the snackbar's Undo (40px). ("Not This" had `overflow: hidden`, which clipped the hit area; it is now visible.)
3. **Dashboard temperature / humidity history**: the line chart is `aria-hidden`; the line under it already says "Low ·
   high · % of readings in the green target band".
4. **Android widgets** (TalkBack): each Today row and Tank widget row has one content description: the task, its tank,
   how late, and what a tap does now ("Water Change, Black Rose, 6 Days Late, Tap Twice To Log"; "…, Logged, Tap To
   Undo"). The round check was a blank TextView. Next Up's small and wide faces read in full (their lines are cut to fit).
   Each Water tile reads "Nitrate, 25 ppm, High, Target ≤ 20 ppm" (only the color and ↑ said High before). The tank picker
   marks the picked row selected, so TalkBack says "Selected". Helper: `WidgetKit.said(...)`.
5. **iPhone widgets** (VoiceOver): row labels are Title Case and match Android ("…, Tap Twice To Log", "…, Tap To Open"
   added for rows that open their tank); Water tiles add ", Above Target" / ", Below Target" and the target; Next Up's
   Siphon Pro face reads as one button with its full words.

## Not changed, and why
- **Money's month bars are 28px wide** (12 bars across a phone). They pass WCAG 2.2's 24px minimum (2.5.8 AA) and the
  same months are in the table under the chart; widening them would change the chart.
- **axe "label in name" notes** on tank rows, Today rows and the Today tab ("Today, 5 Due"): the names start with the
  visible words and add the status ("Black Rose, 40 gal, Water Change Overdue 1d"). That is what TalkBack should say;
  axe flags it because of punctuation and the hidden badge. Voice Access and Voice Control still match the visible name.
- **Out-of-range values on the tank page** keep ⚠️ (spoken "warning") rather than an added hidden word, so the dashboard's
  text and its tests stay the same.
- The Swift and Java changes were checked by reading, the source tests (`test751`) and a `javac` run of `WidgetKit.said`;
  there is no Android SDK or Xcode in this container. The APK build and the iOS workflow compile them.

## Worth a check on a phone (Stephen or a tester)
- TalkBack on a Today widget row: it reads the whole sentence, and double-tap twice logs.
- VoiceOver on the iPhone Next Up widget (Siphon Pro): one element, full words.
- TalkBack in the app: swipe through a tank page; headings jump (TalkBack's heading navigation) lands on each section.

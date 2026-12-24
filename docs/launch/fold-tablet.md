# Fold and tablet layouts (Android)

Branch `claude/launch-fold-tablet`, 24 Dec 2026. Captures: `docs/design/fold-tablet/` (`before/`, `after/`,
side-by-side `compare-*.jpg`; re-make with `node docs/design/fold-tablet/capture.js <before|after|compare>`).
Sizes: Fold cover 370x860, Fold inner 880x720, tablet 800x1280 and 1280x800 (CSS px = dp).

## Rules
Phone sizes are untouched: every new rule sits behind a width **and** height query, so a phone held sideways
(under 500px tall) keeps the phone layout. The Fold cover captures are pixel-identical before and after.

| Size class | Query | What changes |
|---|---|---|
| Medium | `(min-width: 600px) and (min-height: 500px)`: Fold inner upright, tablet upright | Log and Sort sheets become centered dialogs (max 560px wide); full-screen forms (Add / Edit Tank, Purchase, Calculators, Share...) become centered dialogs (max 720px) over a scrim; Money at most 880px wide. Small dialogs and the photo viewer are unchanged. |
| Expanded | `(min-width: 840px) and (min-height: 500px)`: Fold inner sideways, tablet sideways | The bottom bar becomes a **navigation rail** on the left (`--navw`, `--navh` is 0 so nothing keeps room at the bottom); Today / Tanks headers line up with their lists; Tanks up to 1180px wide with as many 230px+ columns as fit (3 on the Fold, 4 at 1280); a tank opens as **list + detail**: the list (one column, 300-400px) stays on the left and keeps working (tap another tank to switch), the tank page fills the right, and the rail stays usable (Today / Money close the tank). |

The same expanded query lives in three places that must stay in step: `cards/applayout.js` (shadow-root CSS),
`app/www/index.html` (the rail) and `app/www/app.js` (`WIDE`: `navFit` sets `--navh: 0`, `navCover` keeps the rail
uncovered for a tank page). The card tells app.js whether its page is a tank page (`siphon-apptab` detail `tpage`).

## Unfolding with the app open
- Android: `MainActivity` already declares `configChanges` for screenSize / smallestScreenSize / screenLayout /
  orientation, so unfolding does not restart the activity (no lost sheet or typed text), and `onConfigurationChanged`
  re-lays out the WebView and re-sends the system insets. No forced orientation. `resizeableActivity="true"` is now
  explicit (it was already the default).
- Web: a width change keeps the same thing at the top of the screen (app.js `keepPlace`: notes the card under the
  app bar after each scroll, scrolls it back into the same place after the resize), not the same pixel offset.
  Open tank pages, sheets and forms stay open; the rail / bottom bar and the list + detail switch live.

## Tests
- test820: phones (370x860, 360x740, 860x400 sideways) keep the bottom bar, full-screen tank page and bottom sheet;
  tablet upright: bottom bar, centered Log sheet and Add Tank, Money at most 880.
- test821: 880x720 and 1280x800: rail, page beside it, columns, list + detail with a working list and rail, Today's
  title aligned, dialogs, Money beside the rail.
- test822: unfold / fold live: same card at the top, rail / bar switch, tank page + Log sheet survive both ways.

## Check on the Fold
1. Unfold with Tanks scrolled: the same tank stays at the top; the rail appears on the left.
2. Inner screen: open a tank, the list stays on the left; tap another tank; tap Today on the rail.
3. Open the Log sheet / Edit Tank on the inner screen (centered dialogs), then fold mid-form: the form stays, typed text kept.
4. Nothing hidden behind the gesture bar or the taskbar at the bottom, on both screens.

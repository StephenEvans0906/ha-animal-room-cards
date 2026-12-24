# Closed-Test Update 1 (Branch `claude/launch-update1`)

Written 2026-12-24. The Google Play closed test needs a few visible updates; this is the first one, built early from what we
already knew. It is small on purpose: fixes and polish, no redesign. Tests: test730–test732.

## What's New (Paste Into Play Console, Under 500 Characters)

```
Fixes and polish from your feedback: Share Tank now says Saltwater or Brackish for reef and brackish tanks, entries ticked off on the widget or a notification stay in time order in the log, and a few screens read more clearly at large text sizes. Thank you for testing Siphon!
```

(301 characters.)

## What Changed

**Bugs**
- **Share Tank called every Fish tank "Freshwater"**, reef and brackish included. The style line was meant to follow the
  tank's water, but the card never handed it over. It now passes the water as Will It Fit? reads it: the preset, else a
  salinity target, else what the tank's species mostly are (so a tank set up from saltwater species also says Saltwater).
  The Tank Journal gets it the same way. No water values are passed to the image (test730).
- **Widget and notification ticks were listed out of order.** A tick is logged when Siphon next opens, with the day it was
  ticked, but its sort key used the time it was logged: a 9 PM tick taken at 7 AM was listed before that day's noon entry.
  The queue's tap time (`at`, already written by Android and iPhone) now sets the time of day in the sort key when it's on
  that day; `ts` stays the order logged, so counts are unaffected (test731). This is the Siphon side of the Reptile chat's
  sort-key concern; the rest of the fish sort key was already right (device clock in the app, Phoenix on the dashboard).
- **Move Livestock showed an empty amber bar** under Date: the quarantine question box was hidden with `hidden`, but the
  app's `.banner { display: flex }` drew it anyway. Hidden banners now stay hidden everywhere in the app layout (test732).

**Wording and layout**
- Cloud Backup's warnings said "Backup & Phone Data", a screen that no longer exists; they now say More → Backup & Restore.
  The restore hint ("open Siphon and tap Export, then Share") now says "open Siphon on the other phone and tap Export in
  More → Backup & Restore".
- Edit Tank's toasts said "Saved With The Tank" before anything was saved; now "Saves With The Tank" (Cancel still throws
  the choice away).
- Add A Tank: "📋 Just Track (No Reminders)" ran to four lines with a lone ")" at large text; now "📋 Just Track" under
  "Water Change Reminders?" (help page updated).
- More screens with one card (Siphon Pro, Phone Reminders, Import, About, Tank Journal) no longer repeat the screen title as
  the card heading. Phone Reminders' "Remind Me At" gets a gap from the paragraph above.
- The Sale form's Platform hint is shorter ("e.g. Facebook, AquaBid"), so it isn't cut off at large text.
- Today's screen-reader line says "1 Day Overdue" (was "1 Days"). Re-picking the sort that's already chosen in Sort Tanks
  now confirms with its toast instead of doing nothing.
- Feedback card: "It opens your email app…" instead of "It goes straight to the developer".
- Siphon Pro sheet: "Past years in Money: Last Year, All Time and each of their months" (was "every earlier month", which
  read as if Free had no earlier months at all).

## How It Was Found

- The open items in docs/launch/audit.md and the 23 Dec full audit (docs/audit/2026-12-23/) were checked against today's
  code: both P1s and nearly every P2 were already fixed, as were audit.md's settings entry, empty first screen, Edit Tank
  length and Money tabs at 130%. Still open from them: the "Backup & Phone Data" toasts (fixed here) and Android Auto
  Backup past 25 MB (see below).
- Every screen was captured in the browser rig at 412×915, at normal text and at 130% (text zoom emulated), including Sort
  Tanks, Will It Fit?, the Pro sheet, Share Tank, Money, Import and Move Livestock, and reviewed.
- No TODO / FIXME left in app/www.

## Left As They Are (And Why)

- **Android Auto Backup past 25 MB of photos** (open from the audit): photos and the data both live in the WebView's
  storage, so excluding the photos would also exclude the data. Siphon's own backups (Cloud Backup, Export) carry photos.
  Needs a native change and a phone to check; not for this update.
- Tap targets, focus rings and screen-reader labels: the accessibility helper's job. iPhone layout: its own helper.
- At 130% text: the livestock row's count and camera drop below a long name; the Edit Tank title wraps to two lines;
  the Purchase form's "incl. shipping/tax" hint is cut; Share Tank's "Save To Photos" wraps beside "Share". All readable,
  each a layout change on a shared screen, better done with the accessibility pass than here.
- Import's "Choose A File" shows the chart/test icon (the app swaps 📊 for its line icon); a file icon would mean a new
  icon in the set. Cosmetic.
- Two Save buttons on Add / Edit Tank (header and bottom bar): by design so Save is always reachable.
- The Pro plan cards show no price in the browser rig: prices come only from the store (decided 2026-12-24).

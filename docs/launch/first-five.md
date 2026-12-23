# First Five Minutes: Before And After

Goal: a brand-new Siphon user gets from install to their first tank and first log faster, and with more delight, than in
any aquarium app. Measured 2026-12-23 on a fresh install: before (main as of `f72fdf8`) and after this job (main at `d5fd0fe`, with
Redesign B's new layout).

## How It Was Measured

- **Browser rig** (`node scripts/first-five.js <label> [--scale 130|200]`): the real app code (`app/www`) on a 5-inch
  phone (360 × 640), driven through each path. It counts taps (a select box is 2 taps, Android's file picker 3: Choose A
  File, Downloads, the file), typed characters and new screens, and saves a screenshot of every step into
  `first-five/<label>/`. Seconds are **modeled** for a person: 1.5 s a tap, 0.35 s a typed character, 2.5 s to read each
  new screen.
- **Emulator** (`.github/workflows/first-five.yml`, `scripts/emulator/first_five.py`): the real APK on an Android 15
  emulator, a fresh install each time, with the on-screen keyboard on. It counts taps, records which keyboard each box
  gets, checks Android back in the setup, and repeats the path at font scale 1.3 and 2.0 on a 5-inch screen
  (720 × 1280 at 320 dpi). Its wall-clock time includes the automation's own waits, so it is an upper bound.
  Results: see "On The Real APK" below.

## The Numbers (Rig, 5-Inch Screen)

| Path | Before | After |
|---|---|---|
| **A.** Install → first tank of your own **with fish counted** → first water change logged | 20 taps, 17 characters, ~51 s | **13 taps, 13 characters, ~39 s** |
| **B.** Install → import from another app (spreadsheet export) → see your tanks | 7 taps, ~23 s, ends on Phone Data (a dead end: find Back) | **6 taps, ~19 s, ends on your tanks** |
| **C.** Install → look at the sample → remove it | 5 taps, ~13 s | 5 taps, ~13 s (unchanged; Quick Tips show once while exploring, by design) |

Where path A's 7 taps went:
- Before, the setup left your fish **Not Counted**: counting them meant opening Log Something → Added → the fish → How
  Many → Log afterwards (6 taps and a select box). Now **Popular Picks** for the kind of tank add a species in one tap and
  its **How Many** box opens the number pad right away: the count is logged as Added (today) when the tank is created.
- The tour's first stop now **is** the first water change: tapping the real 💧 30% Water Change under it logs it and the tour moves on
  (before, the tap logged it but the tour stayed, so Next was one more tap).

## What Changed

**Clear start**
- A brand-new app shows only the app name and the welcome. Before, empty Purchase / Sale / 🔍 / 🧮 / ➕ Tank buttons, a
  Money tile and an empty Supplies section surrounded it, and on a 5-inch phone Explore With A Sample Tank was below the
  fold (before: `before/A-01-start.jpg`; after: `after/A-01-start.jpg`). Everything comes back with the first tank.
- An import started from the welcome lands on your imported tanks, with the Undo toast.

**Smart defaults, fewer taps**
- Step 2's Popular Picks (6 per kind, from the species guide: Neon Tetra, Harlequin Rasbora, Bronze Cory… for Community
  Fish; Cherry/Neocaridina, Amano, Ghost Shrimp… for Shrimp; Ocellaris Clownfish… for Saltwater), then the search.
- How Many uses the number pad (`inputmode=numeric`); size boxes use the decimal pad; the name box's Enter goes to the
  next step; dates are today. Water-change suggestion and size chips were already there.
- What's typed is kept exactly: "2.5" or "-3" fish are refused with a plain message on that step, never turned into 25.

**Delight (quick, once, skippable)**
- The first tank of your own: 🎉 Your First Tank, a check that pops in and a few bubbles rising (1.7 s; none with
  Android's reduce-motion setting). Later tanks get the plain Ready screen.
- The first entry you log: "First Water Change Logged · Next One Due Wed, Dec 30" (a banner that closes itself after
  4 seconds or with a tap; inside the tour's bubble while touring). Once per phone; existing users never see it.
- The tour shows once per phone. After it, Ready says **Open <Tank>** and goes straight there.

**No dead ends, sane Back**
- Back in the setup goes to the step before with your answers kept (before: it asked to close the whole setup).
- Back during the tour ends the tour and leaves you in your tank.

**Big text and small screens** (font scale 1.0, 1.3, 2.0 at 360 × 640; tests 495, 496)
- The tank's three quick water change buttons ("💧 30% Water Change" since the wording sweep) clipped "Change" at 2.0;
  they now go one per row when there's no room (found by test495 on CI's font).
- Before, at 2.0 the tour's bubble covered 💧 30% Water Change, the very button it asked you to tap, and Phone Data
  (including the import) scrolled sideways because the feedback e-mail address didn't wrap
  (`before-font200/`). Now the button is scrolled near the top, the bubble sits under it, ends above the toast and
  scrolls inside itself with Next / Done always visible, and the address wraps.
- Nothing on any first-run screen sticks out, clips its text or is a tap target under 36 px at any of the three sizes
  (the Tank Map's plant chips in the sample tank are 28 px tall: the plants work's design, left to it).

**Siphon Free on day one**
- Nothing in the first run says Pro, Upgrade or a price (test497), and Backup & Phone Data (where Import From A
  Spreadsheet opens) hides its Siphon Pro card until the first tank exists. The 3-tank limit shows only on the 4th tank, as a
  box that offers archiving a tank (free) and a way back to your tanks, next to Get Siphon Pro. The sample tank never
  counts.

**Never broken**
- Existing users never see the welcome or the setup (it only shows with no tanks at all, archived ones included), nor
  the first-entry moment (marked as seen at their first log). The owner's Home Assistant sync and its unlock are not
  touched. No stored data changes shape: How Many writes ordinary Added entries.

## Screenshots

`first-five/before/`, `first-five/after/` (5-inch, font scale 1.0), `-font130/` and `-font200/` for the bigger text.
Names are `<path>-<step>-<what>.jpg`, in the order taken. The "after" sets were taken on main after Redesign B
landed (the new app layout), so they show the app as it will ship; the first-run flow and its numbers did not change
with the redesign.

## Reviews

Two Sonnet reviews (a code review for data loss and button wiring, then a first-time-user / looks pass over these
screenshots). Fixed: an existing user whose log held only priced Added entries could get the first-entry moment; the
import-from-welcome flag survived Android back; "2.5" in How Many became 25; the tour bubble hid its step text over the
toast; the first-entry moment showed twice; chips broke words in half at 2.0; the toast wording; Pro card before the first
tank. Left as they are (not this job's, or decided before): big toasts at font scale 2.0 cover a lot of the screen (tap
closes them; an earlier decision); the import screens' own wording; imported tanks with no water change schedule read
"All Tanks Current" (no schedule = nothing due); the bare 🔍 / 🧮 header buttons (now replaced by Redesign B's tab bar).

## On The Real APK (Android 15 Emulator)

Run with `.github/workflows/first-five.yml` (by hand). The `apk` workflow was switched off this afternoon, so the
"after" APK was built inside that workflow from `d5fd0fe` (nothing published; `app-latest` untouched); "before" is the
last published build (apk run 51379345035, commit `350b1c9`).

| | Before (published build) | After (this job) |
|---|---|---|
| A. Fresh install → first tank with fish → water change (font 1.0) | 14 taps, ~100 s wall-clock with the automation's waits; the fish saved **Not Counted** | Welcome, step 1, Back and Popular Picks checked (below); the rest not measured on the device (see the note) |
| Android Back on setup step 2 | stays on step 2 and asks to close the whole setup | **goes to step 1, the name kept** (`device-after/A-02-after-back.jpg`) |
| C. Fresh install → sample → remove (font 1.0) | 5 taps, ~22 s | 5 taps, ~22 s; nothing left of the sample |
| Crashes / uncaught JavaScript errors | none | none |

Screenshots: `first-five/device-after/` (the welcome at font scale 1.0 and 2.0 on a 5-inch screen, step 1 after Back,
step 2 with Popular Picks, the sample path).

Note, left for a later pass on the harness (not the app): on the device the redesigned setup is a full-screen sheet, and
`input swipe` didn't scroll it, so the script couldn't reach Popular Picks below the fold to finish path A; and Gboard
can't be switched off on this emulator image, so its autocomplete changed typed names ("Lagoon's"). Path A after, the
big-font legs and keyboard types are therefore measured in Chromium (above; the WebView is Chromium and Android's font
scale reaches it as the same text zoom), and keyboard types by the page itself (`inputmode=numeric` / `decimal`,
test491).

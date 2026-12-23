# Siphon: 30-Second Promo Video Plan

For the store listing's YouTube video (Play Console → Main store listing → Video). Built only from **real app screens**
recorded on the emulator (the emulator chat's `.github/workflows/emulator.yml` / `app/scripts/emulator-check.py` setup).
No mock-ups, no device frames needed, no voice-over: captions carry it, and it must make sense with the sound off.

## Google's Rules For The Video (Checked 2026-12-23)

- A YouTube link to **one** video (not a playlist or channel, no `&t=` time code), **public or unlisted**.
- **Monetization off** (no ads on it) and **not age-restricted**.
- Landscape (16:9) is what Play shows best; record the phone in portrait and place it on a 16:9 canvas (below).
- The same metadata rules as the listing: no "free", "#1", "best", prices or sale words, no "download now" calls to
  action, no testimonials.
- Source: https://support.google.com/googleplay/android-developer/answer/9866151 (read through Google search excerpts;
  open it to confirm before uploading).

## What To Record (Exact Flows For The Emulator)

Record at 1080×2400 (or the emulator's native size), 30 fps, with `adb shell screenrecord` (max 3 minutes per file).
Set the emulator up first so every clip shares the same data:

**Setup before recording**
1. Fresh install of the latest test APK, Siphon Pro on (test builds are Pro).
2. Turn on Android's "Show taps" (Developer options) so viewers see what is tapped.
3. Load data: the made-up store data used by `node scripts/store-shots.js` (restore it as a backup), so names and numbers
   match the screenshots. Then **Clear Samples** isn't needed. Use 4–6 tanks with real-looking names and history.
4. Set the clock to a morning on a day when a water change and a feeding are due.
5. Home screen: put **Siphon: Due Today** (4×2) and **Siphon: Tank** (2×2) on it, plain dark wallpaper.
6. Dark theme, system font size default, notifications cleared, status bar showing a tidy time (demo mode:
   `adb shell settings put global sysui_demo_allowed 1` then the `demo` broadcast for clock 09:41, full battery, no
   notifications).

**Clips (record each as its own file, keep it short and slow; 2–3 seconds of stillness at the start and end of each)**

| Clip | Flow to record | Length needed |
|---|---|---|
| R1 | Home screen with the widgets → tap a task on Due Today → tap again to confirm (it shows done) | 5 s |
| R2 | Open Siphon → the tank list (days since the last water change on each tank) → slow scroll | 4 s |
| R3 | Tap a tank → **Water Change** → pick the amount → save → the toast and the counter resetting to 0 days | 5 s |
| R4 | In a tank → log a **water test** (enter 3 values) → save → open the **nitrate graph** with the target line | 6 s |
| R5 | Livestock in a tank: log 3 sold → the count updating; scroll to the shrimp colony estimate | 4 s |
| R6 | Backup & Phone Data → **Cloud Backup** status line ("Backed Up …") → tap **Back Up Now** → success toast | 4 s |
| R7 | A tank → **📸 Share Tank** → switch Square → Story → Landscape | 4 s |
| R8 | (spare) Maintenance: an equipment cleaning schedule ticking over to done; Money line for the year | 4 s |

Don't record the Google Play purchase screen (it's Google's screen, and prices change). Don't show the Home Assistant
link (it isn't in Play builds).

## Shot List And Captions (30 Seconds)

Canvas 1920×1080, background deep teal `#0F1E26` with the same soft gradient as `store/feature-graphic.png`. The phone
recording sits at the right, scaled to about 900 px tall with 36 px rounded corners (no device frame). Captions at the
left in white, 64 px bold, accent words in `#6FD3C5`; one caption on screen at a time; each caption stays at least
2 seconds. Music: a calm, royalty-free track from the YouTube Audio Library, low volume (optional).

| Time | Picture | Caption |
|---|---|---|
| 0:00–0:03 | Feature-graphic style title card: icon tile, "Siphon" | **Every Tank, One Logbook** |
| 0:03–0:07 | R2: the tank list scrolling | Every tank, rack and tub **in one place** |
| 0:07–0:11 | R3: logging a water change | Log a water change **in seconds** |
| 0:11–0:16 | R4: water test → nitrate graph | Water tests with **targets and graphs** |
| 0:16–0:19 | R5: livestock counts updating | Livestock counts that **follow what you log** |
| 0:19–0:23 | R1: ticking a task on the home screen widget | What's due, **right on your home screen** |
| 0:23–0:26 | R6: Cloud Backup "Back Up Now" | Nightly backup to **your own Google Drive** |
| 0:26–0:28 | R7: Share Tank switching formats | Share your tank **with one tap** |
| 0:28–0:30 | End card: icon tile, "Siphon", "Aquarium & Fish Tank Log" | **No account. No ads.** |

Notes
- 0:19 and 0:23 show Pro features (logging from the widget, Cloud Backup). That's fine in a promo, but don't caption them as
  included for everyone; if Google review asks, the listing says which features are Siphon Pro.
- "No ads" on the end card states a fact, not a price or promotion; drop it if Google's review objects.
- Keep the first 3 seconds strong: Play autoplays the video muted over the feature graphic.

## Making It

1. The emulator chat records R1–R8 into `docs/launch/video/` (or a release asset if they're big; don't commit files over
   ~20 MB).
2. Edit in any editor (CapCut, Clipchamp, DaVinci Resolve, or `ffmpeg` with the caption PNGs). Export 1920×1080, H.264,
   30 fps, under 30 seconds.
3. Upload to YouTube as **Unlisted**, Made for kids: No, monetization off. Title "Siphon: Aquarium & Fish Tank Log".
4. Paste the plain `https://www.youtube.com/watch?v=…` link in Play Console → Main store listing → Video, and save.

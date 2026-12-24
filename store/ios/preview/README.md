# Siphon: App Store App Preview (iPhone)

`siphon-preview-886x1920.mp4` is the app preview video for the iPhone slots in App Store Connect, and
`siphon-preview-poster.png` is the frame to pick as its poster. US, English (U.S.).

## What it shows
Footage captured from the real app on the iPhone Pro Max simulator, with the same made-up tanks and Stephen's own
tank photos as the screenshots (no hands, no device frame):

29.5 seconds, five scenes, each with a short caption in the screenshots' style:

1. All Your Tanks At A Glance: the Tanks screen, scrolled a little
2. Every Tank, Its Whole Story: Planted Community's overview
3. Log A Water Change In Seconds: + Log → Water Change → 30% → Log (the "Logged" message confirms it)
4. Today's Tasks, Grouped For You: Today
5. Show Off Your Tank: Share Tank, switching to the Light colors

The last two seconds say "More than 3 tanks and some features need Siphon Pro." Apple asks previews to say when a
purchase is needed. The footage shows six tanks with Pro on, the same as the screenshots. No prices are shown.

**No widget in this cut.** The recorder adds the Siphon widget to the home screen (it worked in the second
recording). But when the app came back to the front it showed "Siphon Pro Ended": the simulator has no App Store, and
the stand-in "Pro is bought" answer from `preview-page.js` didn't hold after the app had been in the background. The
Mac minutes for this job ran out before a fix could be tried. Next time, `preview-page.js` should apply the stand-in
again when the app returns, and close that sheet if it shows. Then add a home screen scene ("Log Tasks From Your
Home Screen") in `KEEP`/`CAPS` of `scripts/store-preview-ios.js`.

## Specs (Apple's App Preview specifications, checked 2026-12-24)
| | This file | Apple |
|---|---|---|
| Size | 886 × 1920, portrait | 886 × 1920 for the 6.9", 6.5" and 6.3"/6.1" iPhone slots |
| Length | 29.5 s | 15 to 30 seconds |
| Frame rate | 30 fps | 30 fps at most |
| Video | H.264 High, level 4.0, .mp4 (10 Mbps target; the mostly still screens come out near 4 Mbps) | H.264 up to High 4.0, 10 to 12 Mbps; .mov, .m4v or .mp4 |
| Audio | silent stereo AAC, 256 kbps, 48 kHz | stereo AAC 256 kbps, 44.1 or 48 kHz (previews play muted by default) |
| File size | 14 MB | 500 MB at most |

The simulator's 1320 × 2868 screen is scaled to 886 × 1920 without cropping (a 0.3% squeeze, too small to see).

## Upload (Stephen)
Version 1.0 is already in review, and a version in review can't have its previews changed, so this goes on **1.0.1**:

1. App Store Connect → Apps → Siphon → **+ Version or Platform** → iOS → 1.0.1 (or open 1.0.1 if it exists).
2. **Previews and Screenshots** → iPhone → the **6.9" Display** tab (the medium-display "iPhone with Dynamic Island"
   slot takes the same 886 × 1920 file if it asks separately).
3. Drag `siphon-preview-886x1920.mp4` into the **App Previews** row (above the screenshots). It processes for a few
   minutes, up to a day.
4. When it shows, hover it → **Edit Poster Frame**, and pick the moment that matches `siphon-preview-poster.png`
   (2 seconds in: the Tanks screen with "All Your Tanks At A Glance").
5. Save. It goes out with 1.0.1 when that is submitted.

## Making it again
- Codemagic workflow **siphon-store-preview** (simulator only, nothing is uploaded): `app/ios/scripts/preview.sh` builds
  the app, `app/ios/scripts/preview-page.js` walks through it, `SiphonUITests/test7StorePreview` puts the widget on the
  home screen off camera and does the home screen part, and `simctl io recordVideo` records. Artifact:
  `shots/preview/raw.mov`.
- Then here: `node scripts/store-preview-ios.js <raw.mov>` (the cut points, captions and poster time are at the top of it, set for this recording, Codemagic build 6b2d75f03bf4666d270e9cf6).

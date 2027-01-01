# iPad: how to turn it on (Siphon, Corkbark, Leaflitter)

Stephen's decision (Dec 28, docs/launch/RELEASES.md): iPad versions of all three apps. Everything is ready; nothing ships
until one value per app is flipped. Today all three are **iPhone only** (`TARGETED_DEVICE_FAMILY = 1`), so an iPad shows
the iPhone app in a phone-sized window.

## The switch
`store/ipad.json`:

```json
{ "siphon": false, "corkbark": false, "leaflitter": false }
```

`true` = iPhone and iPad (`TARGETED_DEVICE_FAMILY = "1,2"`). Every iOS build applies it with `scripts/ipad-family.js`:
Siphon's `app/ios/scripts/web.sh` and Corkbark's `scripts/roomapp-ios/web.sh` after `npx cap sync ios`, Leaflitter's
`apps/isopod/scripts/ios.js` when it makes the project (after the widget target is added). `app/ios/scripts/project.rb` reads
the same value. With iPad on, a build stops if the app's Info.plist doesn't offer all four orientations on iPad.

**When to flip:**
- **Siphon:** decided Dec 31 2026 (Stephen: yes): iPad goes out in **1.0.5**. 1.0.4 (build 5039) was approved and released
  Dec 31, so `store/ipad.json` siphon is now true (the project says `"1,2"`). Build 1.0.5 and submit it with
  `screenshots: true` so the 13" iPad set in store/ios/screenshots-v2/ipad-13 goes up with it (store/ios/release-1.0.5.md).
- **Corkbark and Leaflitter:** only **after their first App Store approval**. A new device family on a build that is in review
  restarts the review. Flip it for their next version (1.0.1), never on a build Apple is looking at.

**How to flip (per app):**
1. Set its value in `store/ipad.json` to `true`.
2. Run `node scripts/ipad-family.js siphon` (or `corkbark`; Leaflitter's project isn't committed, its build makes it) so
   the committed Xcode project matches, and commit both. (`npm test` fails if they disagree: test5600. The build would set
   it anyway.)
3. Add the iPad screenshots in App Store Connect (below), then build and submit that version as usual (Codemagic).
4. App Store Connect → the app → Pricing and Availability: decide on **"Make this app available on Mac (Designed for iPad)"**.
   It's on by default once an app runs on iPad. The apps work there (the words say "Mac"), but nobody has looked at them on a
   Mac: untick it unless Stephen wants it. **Done Dec 31 2026: Mac and Apple Vision Pro are off for all three apps (Stephen).**

## Orientations and multitasking
- iPad: all four orientations (`UISupportedInterfaceOrientations~ipad`: portrait, upside down, both landscapes) and no
  `UIRequiresFullScreen`, so Split View, Slide Over and Stage Manager work. That's what Apple asks of an iPad app and what
  we want: the layouts follow any width (below). Siphon's Info.plist got the `~ipad` list (Corkbark's and Capacitor's
  template, which Leaflitter uses, already had it).
- iPhone: unchanged (portrait and both landscapes, as before).
- Capacitor 9's bridge reads only the plain list, so on an iPad the app itself turns to portrait and both landscapes;
  upside down is the one it may not turn to (Apple accepts this; the system still shows it in Split View).

## Layouts on an iPad (the web side)
The Android fold and tablet rules (`docs/launch/fold-tablet.md`) do the work: medium at 600 px+ wide and 500 px+ tall (sheets
and forms as centred scrolling dialogs, in all three apps: Corkbark and Leaflitter too since Jan 1 2027, before that only
from 840 px; test6600), expanded at 840 px+ (a side rail, wider grids, list + detail). iPad sizes in points:

| iPad | Upright | Sideways | Layout |
|---|---|---|---|
| 11" (834 x 1194) | medium: bottom bar, 2-column grids, dialogs | expanded: rail, list + detail | |
| 13" (1032 x 1376) | expanded (rail) | expanded | |
| Split View / Slide Over (about 320, 507, 694 wide) | phone (under 600) or medium | | |

Checked in Chromium at all of these (Playwright's WebKit can't be downloaded here; no iPad simulator without a Mac); what was
fixed is in `docs/launch/notes/ipad-prep.md`. Only a real iPad can confirm: the keyboard (and a hardware keyboard) over
sheets, Stage Manager resizing live, the safe areas with the iPad's own status bar and home indicator, and pencil / pointer.

## Words
On an iPad the apps say "iPad" where they said "phone" about the device itself: "On This iPad", "Backup & iPad Data",
"iPad Reminders", "a backup moves your tanks to another device", and the iPhone build's own "this iPhone" lines. One rule in
the shared kit (`apps/shared/appkit.js`, `deviceKind` / `deviceText` / `deviceWords`) does it for all three apps, only on
iOS on an iPad (or a Mac running the iPad app: "Mac"). Android, an iPhone and the dashboard keep their words. Store text,
listings and tests keep "Phone Data" (the iPhone's name for it).

## App Store Connect: screenshots
An iPad app needs **13" iPad screenshots** (display type `APP_IPAD_PRO_3GEN_129`, **2064x2752** or 2048x2732 portrait; Apple
shows them on the smaller iPads too). Each set is the same eight images as the iPhone set, in the same v2 look and order,
laid out for the iPad's 3:4 shape: the real App Store build running at a 13" iPad's 1032 x 1376 pt (expanded layout) with an
iPad's WebView user agent, so the screens say "iPad"; each image draws an iPad with the whole screen and the feature cropped
from it. The scripts stop if a screen still says "phone" or "iPhone" about the device. `scripts/store-shots-ipad.js` has the
size, the drawn iPad and the rendering (as `scripts/store-shots-tablet.js` does for Play's tablets):

| App | Folder | Made by |
|---|---|---|
| Siphon | `store/ios/screenshots-v2/ipad-13/` | `node scripts/store-shots-v2.js --ipad` |
| Corkbark | `store/ios-corkbark/screenshots-v2/ipad-13/` | `node scripts/reptile-store-shots-v2.js --ipad` |
| Leaflitter | `store/ios-leaflitter/screenshots-v2/ipad-13/` | `node scripts/isopod-store-shots-v2.js --ipad` |

`compare-ipad.png` beside each folder shows the iPad set over the iPhone set. Drawn in Chromium (as the other sets); look at
them once on a real iPad build before uploading in case WebKit draws a screen differently.

Upload them by hand (App Store Connect → the version → Previews and Screenshots → iPad → 13-inch), or with the listing
scripts: `scripts/roomapp-ios/shots.js` knows the `ipad-13` set and `sizes(app)` adds it only for an app with iPad on in
`store/ipad.json` (listing.js for Corkbark / Leaflitter, ios-submit-siphon.js for Siphon), so nothing iPad goes to Apple
before the switch. Note that listing.js reads `store/ios-<app>/screenshots/`; copy the `ipad-13` folder there (or point it at
screenshots-v2) when the v2 set becomes the listing.

## App Review note (add to the version's notes)
> This version adds iPad support. The app adapts to the iPad's width in every orientation and in Split View and Slide Over:
> wider grids and forms as centred windows. No account is needed; all data stays on the device.

(Siphon can add: "On wide screens a side bar replaces the tab bar, and a tank opens beside the list." Corkbark and
Leaflitter keep their tab bar.)

(Keep the usual Pro / sample-data lines the review notes already have.)

## Widgets on iPad
The widget extensions ride along with the app's device family (each build sets the widget target too). Their families are
`systemSmall`, `systemMedium`, `systemLarge` and the Lock Screen `accessory*` ones: all available on iPadOS 17+ Home Screen
and Lock Screen. `systemExtraLarge` (iPad only) isn't offered: the widgets' layouts weren't drawn for it, and they look
right as they are. Worth a look on a real iPad: the medium and large widgets are wider there than on an iPhone.

## Notifications
Reminder notifications are written by the app's JavaScript and don't name the device; nothing to change.

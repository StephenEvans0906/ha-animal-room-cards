# Photos and backups (Android and iPhone)

Branch `claude/launch-photos-backup`, 2026-12-24. Tests: test770-test773.

## What was there

- **Tanks, log, supplies**: JSON files in the app's private folder (`files/fishroom/`, Capacitor Filesystem `DATA`). Each list is
  written twice (`<list>.json` and the `.new` spare), plus the weekly automatic backup (`auto-backup.json`, `.new`, `.prev`, pretty-printed, no photos).
- **Photos**: base64 JPEG `data:` URLs in the WebView's IndexedDB (`siphon-photos`, `cards/shared.js` `ARC.photos`), at most
  1280 px on the long side, JPEG quality 0.8, 12 per tank/row/plant. Never cropped. On Android this lives under `app_webview/`.
- **iPhone only**: `photoKeeper` (ios.js) already kept a file per photo in `Documents/photos/` because iOS may clear WebView storage.
- **Export A Backup File** (card → Export → Full Backup): lists + every photo. Above 50 MB it asks first.
- **Cloud Backup (Pro)**: lists in dated copies + photos in a separate rolling `siphon-photos-….json` (2 kept). Includes photos.
- **Google's device backup**: `data_extraction_rules.xml` / `backup_rules.xml` excluded the sign-in, sync memory and the
  Cloud Backup staging folder, but **not** the WebView's IndexedDB.

## Measured

Photo size after Siphon's own shrinking, measured in Chromium (`toDataURL("image/jpeg", 0.8)` at 1280×960 from a 12 MP frame):
about **480,000-530,000 characters** per photo as a data: URL (360-400 KB of JPEG). Real camera photos land in the same range or a bit lower.

Heavy but realistic phone: 26 tanks, 2 years of log (about 10,800 entries), 40 supplies (test771 builds it with the real Store):

| | Size |
|---|---|
| Lists, one compact copy | 2.6 MB |
| Backup file without photos (pretty) | 3.2 MB |
| `files/fishroom/` on disk (2 copies of each list + 3 weekly copies) | about 15 MB |
| 26 photos / 86 photos / 150 photos | 13 MB / 43 MB / 75 MB |
| Export with 86 photos | about 46 MB |
| **Google's cloud backup before this change, 86 photos** | **about 60 MB: over the 25 MB limit** |
| **Google's cloud backup now (any number of photos)** | **about 9 MB** |

Where it broke:
- **Google's cloud backup (25 MB per app)**: past the limit Android backs up **nothing at all** for the app (it doesn't drop the
  biggest files), so tanks and log were lost too. With heavy data it broke at about 25 photos; with light data at about 45.
- **localStorage**: not involved on the phone (only the browser preview keeps lists there; photos were never in it).
- **IndexedDB quota**: Chromium WebView allows a share of free disk (many GB); not a practical limit.
- **Export / Cloud Backup**: no hard limit; the file is built as one string and passed over the Capacitor bridge, so very large
  files (well over 100 MB) could run a low-memory phone out of memory. Export already asks above 50 MB; now it also offers Backup Without Photos.

## What changed

1. **Photo files on Android too** (`app/www/photokeeper.js`, shared by Android and iPhone; ios.js now hands its `photoKeeper` to it).
   Every photo also gets its own file `files/photos/p_<key>_<time>.json` (`{key, at, data}`), the same format and names the
   iPhone's first build wrote, so existing iPhone files are read as they are. IndexedDB stays the copy the card reads.
   - **Migration**: at start-up (8 s after opening, so opening stays quick) every photo without a file gets one. Nothing in IndexedDB is ever removed or changed by this: the old copy stays.
   - A new photo's file is written right after it is saved. Remove / Remove Several / move to another key / the 13th photo
     (oldest drops) take exactly their own files away.
   - **No loss rule**: a file is deleted only when its own photo is removed here, never because the page's storage came up
     short (the iPhone's earlier keeper deleted every file whose photo it didn't see). A failed write is noted in the Problem Log and retried with the next change.
   - New phone: when IndexedDB has no photos at start-up, the files are put back (restore only adds) and a toast says how many.
   - The photos are now on disk twice (about 500 KB each in IndexedDB and in its file). Accepted: safety over space.
   - `ARC.photos.index()` (id, key, time, size without the data, read one photo at a time) and `ARC.photos.get(id)` were added
     so the keeper and the size display never hold every photo in memory.
2. **Google's backup rules** (`data_extraction_rules.xml` cloud backup, and `backup_rules.xml` for Android 11 and older):
   leave out `app_webview/Default/IndexedDB`, `app_webview/IndexedDB`, `files/photos`, `files/widget` (made again when Siphon
   opens) and the two spare weekly copies. The lists, their `.new` spares, `meta.json` and the latest weekly copy stay in.
   **Phone-to-phone transfer** (Android 12+, no 25 MB limit) keeps everything, photos included.
3. **Export**: the Export popup shows each backup's size ("· 26 Photos · About 13 MB") and offers **Backup Without Photos**
   (Siphon app only). Full Backup is unchanged (asks above 50 MB).
4. **Backup & Restore (Android)** says: "Backup files and Cloud Backup include your photos. Google's own phone backup keeps your
   tanks and log but not your photos (setting up a new phone straight from the old one brings them too)." The iPhone already
   has its iCloud Backup card ("Your tanks, log and photos are part of this iPhone's own iCloud Backup…"); the line stays hidden there.

## iPhone

Same app/www. iOS keeps using the files it already has (same names and format). The only behavior change on iOS: a photo file
is no longer deleted when its photo is merely missing from the page's storage (only when the photo is removed), which is safer.
`Documents/` is in the iPhone's iCloud backup by default. No native iOS code changed. **iPhone check wanted**: add a photo,
delete one, merge a plant that has a photo, then set up from an iCloud backup (or reinstall and restore): the photos come back.

## Not changed, and why

- **Photos as binary .jpg files** (25% smaller than base64 JSON): would change the iPhone's existing file format and the card's
  IndexedDB code shared with Home Assistant; the saving is small next to the risk right before launch.
- **Putting photos in Google's cloud backup while they fit** (a custom BackupAgent that adds them under ~20 MB): native code
  that can only be checked on a real phone with `bmgr`; all-or-nothing failure if a guess is wrong. Photos are covered by Cloud
  Backup, backup files and phone-to-phone transfer instead.
- **Moving the card off IndexedDB**: the card also runs on the Home Assistant dashboard (browser), where IndexedDB is the only store.
- The weekly automatic backup stays pretty-printed and without photos (it says "No Photos").

## For Stephen (real phone checks)

1. Android 12+: open the new build once with some tank photos, wait 10 s, then
   `adb shell run-as app.siphon.tanks ls files/photos | wc -l` should equal the number of photos.
2. `adb shell bmgr backupnow app.siphon.tanks` then `adb logcat | grep -i "quota\|backup"`: no quota error. (If the WebView keeps
   IndexedDB somewhere other than `app_webview/Default/IndexedDB`, check with `run-as app.siphon.tanks find app_webview -maxdepth 3`.)
3. Restore check: Settings › Google › Backup on a second phone, or `bmgr restore`: tanks and log come back, photos don't; then
   restore a backup file and see the photos come back.

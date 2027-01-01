# Photo Sync: Siphon, Corkbark, Leaflitter and the dashboard's App tabs

Photos taken in the phone apps show on the dashboard's App tabs (`layout: "app"` cards with the add-on
`dist/app-look.js`), and photos added on those tabs reach the phones. Code: `apps/shared/photosync.js` (one file for
all three apps and the add-on). Tests: test4400 (names, plan, sizes, words), test4401 (a whole run against a pretend
Home Assistant, all three apps' stores), test4402 / test4403 (the add-on with a pretend `hass`). Screens from a real
(local, test) Home Assistant: `docs/design/photosync/`.

## Where the photos live
Home Assistant's own media folder (Media → My Media), in `onemoretank/<app>/`:

| App | Folder | One file per photo |
| --- | --- | --- |
| Siphon | `onemoretank/siphon/` | `<tank id>__<time>.jpg`, `<tank id>.row.<row id>__<time>.jpg` (livestock), `<tank id>.plant.<plant id>__<time>.jpg`, `<log id>.entry__<time>.jpg` (Health Log) |
| Corkbark | `onemoretank/corkbark/` | `<animal id>__<time>.jpg` (the animal's photo timeline) |
| Leaflitter | `onemoretank/leaflitter/` | `<colony id>__<time>.jpg`, `<colony id>.row.<log entry id>__<time>.jpg` |

- `<time>` is the photo's own time (milliseconds), the same number the phone keeps, so both sides know a photo as one.
- `__cover` before `.jpg` marks the photo picked as the cover **when it isn't the newest** (the newest is the cover
  otherwise). Picking another cover renames the files (upload under the new name, then remove the old).
- Ids keep `A-Z a-z 0-9 -`; any other character is written `=` + two hex digits (UTF-8). Files that don't follow the
  pattern (your own pictures in the folder) are never touched.
- JPEG, longest side at most 1600 px, quality 0.8 (photos the apps took are 1280 px already and go as they are).
- No list file: the names are the whole format. The phone keeps `photo-sync.json` (which Home Assistant, which photos
  the last photo sync saw on both sides, and the On/Off switch).

## What syncs when
- **Phone → Home Assistant, Home Assistant → phone:** during every Sync with Home Assistant (on start, on resume, after
  a change, 🔄 Sync Now), right after the records, and only on a phone signed in to the Home Assistant link (test
  builds of Corkbark and Leaflitter, Siphon with the link). Photos Home Assistant lacks go up; photos only Home
  Assistant has come down (kept at their own time, so the timeline order is right).
- **Deletes:** a photo deleted on one side since the last photo sync is deleted on the other. Corkbark's dashboard
  waits until Undo has run out before removing the file.
- **Deletes made on the phone are noted** (`gone` in `photo-sync.json`, kept until a photo sync has the photo gone from
  Home Assistant, at most 500, a year): a noted delete is always honoured, the phone's last photo and deletes made
  offline included. Undo puts the photo back on the phone, so nothing goes. (Before Jan 2027 the phone's only photo,
  once deleted, read as a wiped phone and was copied back on every sync: test7200, test7201.) A noted delete also asks
  the app for a sync once Undo has run out (9 s), so it reaches Home Assistant before a reinstall (which has no photos,
  and copies Home Assistant's back) could bring it back (test7202).
- **At most 20 uploads and 20 downloads a sync;** the rest go next time ("📷 5 Photos More Next Sync").
- **Dashboard:** the App tab lists the folder (kept 30 seconds; a change made on the tab shows at once), shows each
  photo through a signed link (`auth/sign_path`, never the file's bare path), adds by upload, and removes from the
  folder. Photos kept in that browser only (as the dashboard always had) still show beside them.
- The sync line says what happened, e.g. "📷 2 Photos Sent, 1 Received" or "📷 3 Photos Not Sent: Home Assistant
  Only Takes Photos From An Admin User". Nothing is said when nothing changed.

## Safety rules (the phone's photos come first)
- A **first photo sync** with a Home Assistant (or after switching to another one) never deletes anything on either
  side: the phone's photos go up, Home Assistant's come down. A photo is never deleted from the phone because Home
  Assistant doesn't have it.
- A photo is deleted on one side only when the last photo sync saw it on **both** sides and the other side has lost it
  since.
- If one side has lost **every** photo (and the phone noted none of them as deleted), or more than 5 and more than a third of what the last sync saw (a wiped folder,
  a restored phone), nothing is deleted: they are copied back instead.
- A photo whose upload failed isn't remembered as sent, so it is never deleted from the phone; it is tried again at
  the next sync. A failed photo never fails the record sync.
- A refusal every photo would get (not an admin, signed out) stops after the first try instead of failing 20 times.

## Failures
| What happens | What the phone says | What it does |
| --- | --- | --- |
| Home Assistant unreachable | "📷 Photos Not Synced: Can't Reach Home Assistant" | Nothing changes; next sync tries again |
| Signed in as a non-admin user | "📷 N Photos Not Sent: Home Assistant Only Takes Photos From An Admin User" | Downloads still work; uploads wait |
| Media folder off (`media_source` not loaded) | "📷 Photos Not Synced: Home Assistant Has No Media Folder (Media Source Is Off)" | Nothing changes |
| One upload fails (disk full, too big) | "📷 1 Photo Not Sent: …" | The rest go; that one is tried next sync |
| A download fails | "📷 1 Photo Not Received: …" | Tried next sync |
| Dashboard upload refused | Toast "⚠️ Couldn't Save The Photo: Home Assistant Only Takes Photos From An Admin User" | Nothing kept |

## Needs
- **An admin user.** Home Assistant only accepts media uploads and deletes from administrators. The phone's sign-in and
  the dashboard user must be admins to add or delete photos; a non-admin can still see them.
- **Media source on** (it is with `default_config:`) and a local media folder (the default `/media`, or `media_dirs:`
  with a `local:` entry). Home Assistant's own upload limit is 10 MB per file; the apps send far less.
- Photos count toward Home Assistant's disk and its backups (the media folder is in full backups).

## Limits
- Captions stay in Corkbark (the dashboard can't edit them; files have no caption).
- Corkbark syncs its animals' photo timelines (a photo of an animal that phone doesn't have stays in Home Assistant);
  Siphon syncs tank, livestock, plant and Health Log photos; Leaflitter syncs colony and log-entry photos.
- One Home Assistant per phone (as for records). Photos are matched by name and time, not by content: the same picture
  added on both sides separately is two photos.
- A dashboard browser lists at most what Home Assistant's media browser returns for the folder (no paging).
- iPhone builds have no Home Assistant link, so no photo sync.

## How to turn it off
- **One phone:** in the app's Home Assistant section (Siphon: Backup & Phone Data → Home Assistant; Corkbark and
  Leaflitter: the Home Assistant screen under More), tap **📷 Photo Sync: On** → Off (a toast confirms). Records keep
  syncing; photos stay on that phone. Tap again to turn it on; it carries on from what the last photo sync knew.
- **One dashboard card:** add `ha_photos: false` to the card's config. The App tab then shows only that browser's own
  photos (Corkbark's tab: its Photos tab is hidden and a photo tap says "📷 Photos Are Kept In The Corkbark App").
- **Without the add-on, or a card without `layout: "app"`:** nothing changes; those cards never read the folder.
- **Everywhere:** turn it off on each phone, then delete `onemoretank/` in Media → My Media if you want the files gone.
  (Deleting the folder while phones still sync is treated as a wiped folder: the phones copy their photos back.)

## Merge notes
- `apps/shared/photosync.js` is new; `app/scripts/copy-card.js` copies it to Siphon's `www/card/photosync.js` and
  `app/www/index.html` loads it. Corkbark's and Leaflitter's test-build `link.js` include it
  (`apps/reptile/scripts/configure.js`, `apps/isopod/scripts/build.js`). The add-on lists it in
  `build/applook-{fish,iso,rep}.json`.
- Cards read their photo store through `this._P()` (cards/shared.js); the add-on points it at Home Assistant's folder
  for `layout: "app"` cards only.

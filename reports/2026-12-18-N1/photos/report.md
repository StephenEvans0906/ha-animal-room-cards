Report for N1, part 2 (Photos). Commit tested: 6df3647 (worktree a checkout of counts-from-log at 6df3647, branch counts-from-log).

How it was run: the real fish card and the real phone app shell (index.html + app.js on a fake Capacitor) in jsdom,
with an IndexedDB stand-in that behaves like the real one where it matters (a failed request aborts and rolls back its
transaction; an optional byte quota). jsdom has no image decoder or canvas, so `ARC.photos.resize` was driven with a
stubbed `Image` and canvas acting as a browser would. Every script is under `reports/2026-12-18-N1/photos/repro/`, output in
`reports/2026-12-18-N1/photos/repro/out/`. Run any one with `node reports/2026-12-18-N1/photos/repro/<name>.js` (reads the code from `$REPO`, default
`a checkout of counts-from-log at 6df3647`). Nothing in the repo was changed.

Counts: DATA 2 · BROKEN 4 · CONFUSING 3 · POLISH 6

---

## DATA

### D1. Storage full while saving a 13th photo deletes the oldest photo, and the new one isn't saved
- Repro: `repro/p2-full-storage-loses-oldest.js` (output `out/p2.txt`).
- Steps: a tank has 12 photos and the phone's storage is nearly full. Add a photo; at "This Has 12 Photos Already. Remove The
  Oldest To Make Room?" tap OK.
- Expected: when the save fails, nothing changes (the toast says it wasn't saved).
- Actual: toast `⚠️ Couldn't Save The Photo: The quota has been exceeded.`, photos 12 → 11. The oldest is gone and the
  new one isn't there.
- Why: `add()` deletes the oldest in one transaction, then adds in a second one. The delete is already committed when
  the add fails. `cards/shared.js:1311-1316`. (Delete and add should go in one `readwrite` transaction, as `restore()`
  already does at line 1342.)

### D2. Importing a backup with photos silently deletes the phone's own photos, and Undo Last Import can't bring them back
- Repro: `repro/p3-import-drops-phone-photos.js` (output `out/p3.txt`).
- Steps: the phone has 6 photos of tank "Main 40". Import (Replace Everything) a backup that has 12 photos of the same
  tank, all taken later (for example the old phone's backup). Then tap Undo Last Import twice.
- Expected: the preview says the photos are "kept on this phone", so the phone's own photos should stay, or at least the
  import should ask. Undo Last Import should put the phone back as it was.
- Actual: `restore()` keeps only the 12 newest per key, so all 6 of the phone's photos are deleted with no question
  (result: "13 photos restored"). Undo Last Import restores the lists but not the photos. The 6 photos are gone for good, and
  the imported photos stay. A photo for tank `tb`, which the undo removed from the lists, stays stored with nothing to
  show it.
- Where: the cap and drop are in `cards/shared.js:1335-1342`. The import is `app/www/app.js:249`, which runs after the
  Undo copy is saved at line 223. That copy holds only the lists (`store.lists`). The undo is `app/www/app.js:845`, which
  restores lists only.
- Clean parts of the same script: importing the same backup twice adds nothing ("0 photos restored", 13 → 13).
  An old backup with no `photos` section imports fine and leaves the phone's photos alone (13 → 13).

## BROKEN

### B1. A backup file can put its own HTML and script into the app: a photo's `data` isn't escaped (worst finding)
- Repro: `repro/p1-backup-photo-injects-html.js` (output `out/p1.txt`).
- Steps: import (or paste) a backup whose `photos` entry has
  `data: 'data:image/png,"><b id="pwn">injected</b><img src="'` or `'data:image/png;base64,AAAA" onerror="…" x="'`.
  Open the tank.
- Expected: the photo is refused, or escaped like every other string from data (AGENTS rule 8).
- Actual: `parseBackup` and `photos.restore` only check that the string starts with `data:image/`, so both pass
  (`photos passed on: 2`). The banner's HTML becomes
  `<img src="data:image/png,"><b id="pwn">injected</b><img src="" …>`. The injected element appears in the banner and in
  the full-screen viewer, and the viewer's `<img>` gets `onerror="window.__pwned=1"`. In the Android app that runs
  script in the app's own page, which can reach the Capacitor plugins and the saved Home Assistant sign-in. Backups are
  files people share.
- Where: `cards/animal-room-cards.js:2479` (thumbnail/banner) and `:2561` (viewer) build `<img src="${data}">` with no
  `esc()`. The validation is in `app/www/store.js:120` and `cards/shared.js:1326`. Fix: `esc()` the src. Also accept only
  `data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+` on import, or set `img.src` from code.

### B2. Plant photos are saved but never shown: they can't be viewed or deleted
- Repro: `repro/p6-plant-photos-never-shown.js` (output `out/p6.txt`).
- Steps: Edit Tank → open a plant → 📷 → pick a photo (toast "✅ Photo Saved"). Look at the plant row, the Tank Map, and
  the plant's history (tap its name).
- Expected (BATCH1_SPEC 4+8): "Livestock rows and plants show a small round thumbnail when they have one", and the photo
  can be opened in the viewer and deleted.
- Actual: there is no `[data-thumb="plant:…"]` anywhere: 0 in the plant editor, 0 in the editor rows, and 0 in the
  popup with the history open. The photo is stored (`plant:scape:p1` = 1) but nothing shows it, so it can't be viewed or
  deleted. Each new plant photo adds to storage and to backups. The 📷's label "Photos Of Java Fern" suggests you can see
  them.
- Where: the plant 📷 is only in `_plEditorHtml` (`cards/animal-room-cards.js:1914`). `_tankMapHtml` / `_plHistHtml`
  (`:1961-1985`) and the plant rows in `_plBodyHtml` (`:1899`) have no `_phThumb`.

### B3. A livestock row's photo disappears the first time the row is logged on (rows from before row ids)
- Repro: `repro/p4-row-photo-key-drifts.js` (output `out/p4.txt`).
- Steps: a tank from an earlier build has row "Neon Tetras" (no `base`; every existing tank). Add a row photo: the
  thumbnail shows. Log Added 1 Neon Tetras.
- Expected: the photo stays on the row.
- Actual: the key changes from `row:ta:r-ta-neontetra` to `row:ta:r-ta-neontetras` and the thumbnail is gone. The photo is
  still stored under the old key, so it's in backups but can't be seen or deleted. The same happens to "Otocinclus"
  (`…otocinclu` → `…otocinclus`) and "🐟" (`r-ta-` → `r-ta-u2qsf`). "Cherry Shrimp" is unaffected (no plural "s").
- Why: the card's fallback `_phRid` (`cards/animal-room-cards.js:2456`) uses the card's `nameKey`, which removes plurals
  and keeps emoji raw. When the row is first touched, fishlogic gives it `base.rid` from `stableRid`
  (`app/www/fishlogic.js:544`), which only lowercases and turns emoji-only names into code points. The comment at :2455
  says it is meant to be "the same name-based id fishlogic would make". Rows that get their id later with a suffix
  (`-2`, an old removed row's name) drift the same way.
- Related, verified in `repro/p5-rename-and-shared-keys.js` (`out/p5.txt`): two emoji-only rows on one tank ("🐟" and
  "🦐") both get the key `row:ta:r-ta-`. A photo added to one shows on both rows.
- Clean parts: a rename keeps the photo, both for a row with `base.rid` and for a row without one (p5). A tank rename keeps
  the tank banner (p9).

### B4. Dashboard: browser/phone Back closes the tank popup underneath and leaves the photo viewer open
- Repro: `repro/p7-viewer-back-escape-focus.js`, case 2 (output `out/p7.txt`).
- Steps: on the Home Assistant dashboard (no `ARC.appBack`), open a tank, tap its banner to open the viewer, then press
  Back.
- Expected: Back closes the viewer first, as it does in the app (case 1: viewer, then popup, verified clean).
- Actual: `afterBack: {viewer: true, popup: false}`. The popup's history entry is used up, so the next Back leaves the
  dashboard page while the viewer is still on screen.
- Where: `_arcPop` (`cards/shared.js:1077`) closes the popup. Neither it nor `_closeTo` (`cards/animal-room-cards.js:1654`)
  checks `this._pv`. The app's fix is only in `app/www/app.js:757`.

## CONFUSING

### C1. After tapping ‹, › or Delete in the viewer, Escape no longer closes it, and closing doesn't return focus
- Repro: `repro/p7-viewer-back-escape-focus.js`, cases 3 and 4.
- Actual: the viewer has focus when it opens (fine). Each tap redraws the bar with `innerHTML`
  (`cards/animal-room-cards.js:2560`), so the focused button is removed and focus falls to `<body>`. Escape then reaches
  neither the viewer nor the card: `afterEscape: {viewer: true, popup: true}`. After ✕, focus stays on `<body>`
  (`_phClose`, `:2534`), not on the photo that opened it, which is still on the page. Keyboard and switch users lose
  their place. Focus also isn't kept inside the viewer (`aria-modal` without a focus trap).

### C2. Photos left behind with no way to see or delete them: removed rows, discarded new plants, drifted keys
- Repro: `repro/p4-row-photo-key-drifts.js` (removed row) and `repro/p6-plant-photos-never-shown.js` (new plant, then
  Cancel).
- Actual: after Guppy is removed in Edit Tank, `row:ta:r-ta-guppy` stays stored and no element shows it. A new Guppy
  row gets a new id (`r-ta-guppy-app…`), so the old photo doesn't come back (consistent with the row-id rules). A photo
  taken for a plant added in Edit Tank, before Cancel, stays stored under a plant id that was never saved. All of these
  count toward storage and go into every backup. There is no cleanup and no "unattached photos" list.

### C3. "Included In Backups", but the automatic weekly backup has no photos
- Repro: `repro/p3-import-drops-phone-photos.js`, last line (`fishroom/auto-backup.json | has photos: false`).
- The Export popup says "Photos Stay On This Phone (Included In Backups)". Only Export → Full Backup includes them.
  `autoDoc` (`app/www/app.js:988`) and the Undo Last Import copy (`:223`) don't. Restoring the automatic backup brings
  back no photos. Either say "Included In Full Backup" or include them.

## POLISH

1. **A canvas failure shows a raw JavaScript error.** If `getContext("2d")` returns null, the toast is
   `⚠️ Couldn't Save The Photo: Cannot set properties of null (setting 'fillStyle')` (`repro/p8-resize-limit-race.js`;
   `cards/shared.js:1354`). It should say something like "this phone couldn't shrink that photo".
2. **Two saves close together pass the 12 limit.** On a tank with 11, both saves read 11 and both add, so 13 are stored and
   both toast "✅ Photo Saved" (p8). The count and the add aren't in one transaction (`cards/shared.js:1309-1316`).
3. **Every failed photo write leaves an unhandled promise rejection.** `tx()` awaits the request first, so the
   transaction's `done` promise is left unawaited when it rejects (p2: `unhandled promise rejections:
   ["The quota has been exceeded."]`; `cards/shared.js:1293`). In the app this logs the same failure in the problems log a
   second time. Also, a full disk reads "The quota has been exceeded." rather than "the phone's storage is full".
4. **A backup can bring in a photo of any size.** `restore()` accepts a 20 MB data URL as is, with no shrinking and no
   limit (p8: `restoreOf20MBPhoto: 1`; `cards/shared.js:1326`). Each one then shows in thumbnails and goes into every later
   backup.
5. **The dashboard says "This Phone".** In a desktop browser on the dashboard, the Export popup also says "Photos Stay On
   This Phone (Included In Backups)" (`cards/animal-room-cards.js:2641`; test83 runs the card without the app and sees
   that text). A neutral "On This Device" fits both.
6. **Screen-reader wording.** Every row thumbnail is labelled just "View Photos", without the row name
   (`cards/animal-room-cards.js:2480`). The 13th-photo question is a sentence written in Title Case ("This Has 12 Photos
   Already. Remove The Oldest To Make Room?", `:2511`); AGENTS rule 4 keeps sentences in normal case.

---

## Clean (verified)
- **Add, view, delete** (`repro/p9-clean-checks.js`, `out/p9.txt`, plus test83's own flow): "✅ Photo Saved" and
  "✅ Photo Deleted" toasts; Delete needs a second tap ("Tap Again To Delete", which resets after 4 s); deleting the last
  photo closes the viewer and hides the banner; the viewer survives a redraw.
- **12 limit:** the 13th asks; No changes nothing ("⚠️ Photo Not Saved: Nothing Was Removed"); Yes keeps 12 (as long as
  storage isn't full, see D1).
- **Corrupt image:** "⚠️ Couldn't Save The Photo: can't read that photo".
- **Huge image:** a 20 MB, 12000×9000 file is drawn at 1280×960 and saved.
- **Other files:** a file with no MIME type is accepted as an image; a PDF is refused ("that isn't a photo").
- **Escaping in labels:** row and tank names with `<b>` / `<img onerror>` are escaped in the 📷 labels. The viewer date
  is escaped. Only the image data is not (B1).
- **Storage:** IndexedDB `siphon-photos`/`photos` only. A photo save leaves all four lists byte-for-byte unchanged. Nothing
  in `sync.js`, `localhass.js` or `fishlogic.js` touches photos, so nothing goes to Home Assistant. A plain storage-full
  save (under 12) fails cleanly with a toast and changes nothing.
- **Backups:** with no photos, the file is unchanged. With photos, every photo is included, and parse and restore give
  the same keys, times and order. Over 50 MB asks "Include Photos?", and No makes it without them (test83). Import twice
  adds nothing. An old backup with no photos imports and leaves photos alone.
- **Escape and Back:** Escape with focus in the viewer closes only the viewer. In the app, Android Back closes the viewer
  first, then the popup (the recent fix holds).
- **Renames:** tank, row (with or without `base`) and plant renames keep the photo key (ids, not names).

## Not verifiable here (need a real phone)
- **HEIC:** whether the WebView decodes HEIC from a Samsung camera. If not, it reads "can't read that photo".
- **Copy with photos:** Full Backup → Copy puts the whole backup with photos (often several MB) on Android's clipboard
  through the Capacitor Clipboard plugin. Android's clipboard has a ~1 MB transaction limit.
- **Android Auto Backup:** WebView IndexedDB isn't excluded in `backup_rules.xml` / `data_extraction_rules.xml`. Android
  stops backing up an app whose data passes 25 MB, which would also stop the cloud copy of the lists.
- **Large file writes:** `Filesystem.writeFile` of a 40–50 MB UTF-8 string over the Capacitor bridge on Share.

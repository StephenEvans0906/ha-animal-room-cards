Report for N1R, part 2 (Photos). Commit tested: 7d3005c (worktree a checkout of counts-from-log at 7d3005c, branch counts-from-log).
Judged against docs/batch1-fixes.md (supervisor decisions) where it differs from BATCH1_SPEC. The N1 report copied in
with the scripts is kept as `report-n1.md`.

How it was run: the real fish card in jsdom on the app's local data, and the whole phone app (index.html + app.js) on a
fake Capacitor, as in N1. New harness `repro/h2.js` (h.js is unchanged) adds two things the N1 harness lacked:
- the page loads `app/www/fishlogic.js` into `window`, as the dashboard bundle (`build/build.js`: shared → fishlogic →
  cards) and the app both do. The card's photo row key uses `window.FishLogic.ridFor`, so without it the card falls back
  to a name-only key that no shipped setup uses.
- an IndexedDB stand-in that runs transactions one after another, as real IndexedDB does for overlapping readwrite
  transactions. It rolls a failed transaction back, and it can fail any chosen request (getAll, delete, add) or the commit.

Every script is under `reports/2026-12-19-N1R/photos/repro/`. New output is in `repro/out/`, and the N1 output is kept in
`repro/out-n1/`. Run one with `node reports/2026-12-19-N1R/photos/repro/<name>.js`; it reads the code from `$REPO`, default
`a checkout of counts-from-log at 7d3005c`. Nothing in the repo was changed, and npm build/test was not run.

**Release blocker: yes, one (DATA-1 below).** Every N1 photos DATA and BROKEN item is fixed. The new DATA item comes
straight from the "restore never deletes" decision meeting the 13th-photo swap: after a restore leaves more than 12
photos on a key, one new photo deletes all the extras, behind a question that says "12".

Counts: N1 items: 12 fixed (B1, D1, B2, B3, B4, C1, POLISH 1–6), 3 changed as decided
(D2, C2, C3), 0 still broken.
New findings: DATA 1 · BROKEN 1 · CONFUSING 0 · POLISH 3.

---

## N1 items

| N1 item | Status | Evidence (N1R script → output) |
|---|---|---|
| B1 backup photo data injects HTML/script | **Fixed** | `p1b` (N1's p1 with null guards): `photos passed on: 0`, `restored: 0`, nothing injected. `p10`: 37 odd inputs; both copies of the rule (store.js and shared.js) agree on all of them. A bad row already stored by an older build is left out of `list()`/`all()`, and the banner `src` is esc'd (`p10` "banner"). The N1 `p1` now crashes on purpose: there is no banner to read. |
| D1 failed 13th-photo save loses the oldest | **Fixed** | `p2b` (N1's p2 with data that passes the new check; N1's data had `-` in it, which is now refused up front): 12 → 12, oldest kept, toast `⚠️ Couldn't Save The Photo: the storage on this device is full`, no unhandled rejection. `p11`: a failure at getAll, delete, add or commit each leaves 12 with the oldest kept. |
| D2 import deletes phone photos | **Changed as decided** ("restore adds only… Undo Last Import doesn't touch photos. Fix the preview wording to match") | `p3`: the phone's 6 photos survive (6 + 12 = 18 on tank:ta). Preview: `13 photos (added to this phone's photos; none are removed)`. Undo: `… Photos aren't changed.` Importing twice adds 0. A backup without photos leaves photos alone. **But see DATA-1:** the 18 then get cut to 12 by the next photo taken. |
| B2 plant photos never shown | **Fixed** | `p6`: 2 thumbnails in the editor and its rows, 1 in the plant's history. `p13`: the history thumbnail opens the viewer ("1 / 2"), and Delete works (`✅ Photo Deleted`, 2 → 1). A removed plant's photo shows in its history. The Tank Map name chips have no thumbnails (the history under them does). **But see BROKEN-1** (merged plants). |
| B3 row photo key drift (and emoji rows sharing a key) | **Fixed** | `p4b`: Neon Tetras, Cherry Shrimp, 🐟 and Otocinclus keep their key and thumbnail after their first log. `p5b`: 🐟 and 🦐 now get two keys (`r-ta-u2qsf`, `r-ta-u2rv4`), and the photo shows on one row only. `p15`: an Edit Tank number change as first touch keeps both keys; a row whose plain id is already gone gets `-2` before and after. The N1 `p4`/`p5` without FishLogic still show 🐟 drifting; that fallback only runs on a page without FishLogic, and no shipped page lacks it. One leftover is POLISH-3. |
| B4 dashboard Back leaves the viewer open | **Fixed** | `p7b`: Back 1 → viewer closed, popup open, its history entry put back, focus on the thumbnail; Back 2 → popup closed. N1 `p7` case 2: `afterBack {viewer:false, popup:true}`. |
| C1 viewer focus / Escape | **Fixed** | `p7b`: focus stays on ›, or on Delete after the first tap ("Tap Again To Delete"), and Escape closes the viewer both times. Escape also works after a real delete. ✕ and Escape return focus to the thumbnail that opened the viewer. Tab cycles close → prev → del → next → close, and Shift+Tab goes back. (The N1 `p7` crashes at case 4 because Escape now closes the viewer the script expected to still be open.) |
| C2 photos with no way to see or delete them | **Changed as decided** ("Settings/Export shows 'N Photos Not Attached To Anything' with a Delete button (confirm, toast)") | `p12` A: the line shows "4 Photos Not Attached To Anything". It deletes exactly the removed row, the deleted tank, the never-saved plant and the old drifted key, and keeps tank, rows (with id and without), plant, removed plant, archived tank and its row, planned tank and its emoji row. The question is in sentence case, the toast is `✅ Deleted 4 Photos`, No gives `Nothing Deleted`. `p14`: a storage failure in the middle deletes none and toasts. Singular "1 Photo Not Attached To Anything". **But see BROKEN-1.** |
| C3 weekly backup has no photos | **Changed as decided** ("Photos Stay On This Device (Included In Exported Backups)"; "it's not in the weekly auto backup") | `p14`: Export shows exactly that line. `p3`: `fishroom/auto-backup.json` has no photos, as decided. |
| POLISH 1 canvas failure shows a raw JS error | **Fixed** | `p8b`: `⚠️ Couldn't Save The Photo: this device couldn't shrink that photo`. |
| POLISH 2 two quick saves pass 12 | **Fixed** | `p8b`: two saves at 11 → 12 stored. `p11`: two saves at 12 → 2 questions, still 12; Yes then No → one saved, one `Photo Not Saved: Nothing Was Removed`. (The N1 `p8` still prints 13 because its IndexedDB stand-in ran transactions side by side, which real IndexedDB doesn't.) |
| POLISH 3 unhandled rejection; "quota exceeded" wording | **Fixed** | `p2b`/`p11`: `unhandled promise rejections: []`, and a full disk reads "the storage on this device is full". |
| POLISH 4 backup brings in a photo of any size | **Fixed** | `p8b`: a 20 MB restored photo is shrunk (`shrunk: true`). One that can't be decoded is left out (`0`); see POLISH-2 below. |
| POLISH 5 "This Phone" on the dashboard | **Fixed** | `p14`: "On This Device". |
| POLISH 6 screen-reader wording | **Fixed** | `p13`/`p16`: "View Photos: Java Fern", "Add Photo: …". The 13th question is now in sentence case (`p11`: "This has 12 photos already. Remove the oldest to make room?"). |

Other N1 clean areas re-run and still clean: `p9` (add/view/delete toasts, a second tap to delete, escaping in labels, a
photo save leaves the lists unchanged, tank rename, backups with and without photos).

---

## New findings

### DATA-1. After a restore leaves more than 12 photos on a key, one new photo deletes every photo past 11, under a question that says "12" (release blocker)
- Script: `repro/p11-thirteenth-photo-one-transaction.js`, last case (output `out/p11.txt`).
- Steps: the phone has 6 photos of tank Main 40. Import a backup with 12 more photos of it (the D2 case: the phone now has
  18, as decided). Take one new photo of the tank. At "This has 12 photos already. Remove the oldest to make room?" tap OK.
- Expected: the question says what will go. If one photo is removed, it is the oldest one.
- Actual: `{"restored":12,"before":18,"question":"This has 12 photos already. Remove the oldest to make room?","toast":"✅ Photo Saved","after":12,"removedByOneNewPhoto":7}`.
  Seven photos are deleted by one tap, with no undo. The question gets the number from `MAX_PER_KEY` and not from the
  real count, so the user is never told the key has 18.
- Where: `cards/shared.js:1340-1342`: at `have.length >= 12` with `dropOldest`, it deletes `have.slice(MAX_PER_KEY - 1)`,
  which is every photo past the 11th. The question is at `cards/animal-room-cards.js:2673`. The import preview promises
  "none are removed" (`app/www/app.js:178`), and that only holds until the next photo is taken.
- Fix idea: when the key is over the limit, either drop only the oldest one (the key stays over 12, consistent with "the
  limit applies to new photos taken, not to restores"), or ask with the real numbers ("This has 18 photos. Remove the
  7 oldest…?").

### BROKEN-1. A plant merged into another (sync join or Edit Tank's "Merged 2 Rotala Rows") loses its photos from view, and Export then offers to delete them as "not attached to anything"
- Scripts: `repro/p12-unattached-photos-delete.js` cases B and C, and `repro/p13-plant-photos-view-delete.js` "merged
  Rotala" (outputs `out/p12.txt`, `out/p13.txt`).
- Steps: on the phone, add plant "Rotala" (id p2) and take its photo. The other device also has "Rotala" (p1, older),
  for example because both read the old Plants note, which the decisions name as the usual case. Sync: the join merges
  them into p1 with `ids: ["p2"]`. The same happens with two same-name plants saved in Edit Tank ("✅ Saved Main 40 ·
  Merged 2 Rotala Rows").
- Expected: the merged plant shows the photos of both plants, as its history already shows both plants' trims
  (`_plHistHtml` uses `ids`). Export doesn't call them unattached.
- Actual: the merged Rotala's history shows no photo (`photosShown: []`; the photo is still stored under `plant:…:p2`).
  Export says "1 Photo Not Attached To Anything". The question says the photos "aren't attached to any tank, livestock
  or plant", which isn't true here. Tapping Delete removes the photo for good (`photo of the merged Rotala still stored: 0`).
- Where: `_phAttached` adds only `plantKey(t.id, p.id)` (`cards/animal-room-cards.js:2769`). The history thumbnail
  (`:2104`), the editor row (`:2001`) and the editor (`:2031`) read only `p.id`'s key. The merge is in
  `app/www/sync.js` `mergePlants` and the card's `mergePlants` (`:1061`).
- Fix idea: treat `plantKey(t.id, x)` for every `x` in `p.ids` as attached. Then either show those keys' photos with the
  plant (list the union), or move the photos to the kept id when a merge happens on this device.

### POLISH-1. Tapping Delete twice quickly asks twice and toasts "✅ Deleted 3 Photos" twice; the second deletes nothing
- Script: `repro/p14-export-wording-and-delete-taps.js` (`{"asks":2,"toasts":["✅ Deleted 3 Photos","✅ Deleted 3 Photos"],"left":0}`).
- Why: the handler has no busy guard, and `removeMany` returns how many ids it was given, not how many it removed
  (`cards/shared.js:1352`; handler `cards/animal-room-cards.js:2787-2793`). In a real browser the window is small,
  because `confirm` blocks.

### POLISH-2. A restored photo that is too big and can't be shrunk is dropped without a word
- Script: `repro/p8b-resize-limit-race.js`, last line (`restoreOf20MBThatCantBeDecoded: 0`).
- The preview counted it ("1 photo"), and the result says "0 photos restored." with no reason. The same line can't tell
  "already here" apart from "left out" (`cards/shared.js:1368`, `app/www/app.js:249`). Something like "1 photo left out
  (too big to shrink)" would help.

### POLISH-3. Two old rows whose names give the same letters ("Neon Tetra" and "Neon-Tetra") share one photo key until one is touched, then the other loses the photo
- Script: `repro/p15-row-key-edge-cases.js`, last line. Before: both rows have key `r-ta-neontetra`, and a photo added to
  one shows on both. After the second row's first log it owns `r-ta-neontetra`, and the first moves to `-2` without
  its photo.
- Why: `stableRid` keeps only letters and digits (`app/www/fishlogic.js:544`), and `ridFor` hands out `-2` in the order
  rows are touched. This is rare: the names must differ only in punctuation or spaces.

---

## Clean (verified by running)
- **Data-URL check** (`p10`): accepts only jpeg/png/webp/gif base64 with at most 2 `=` of padding. Refused: svg+xml (base64
  and plain), bmp, avif, heic, `image/jpg`, any uppercase (`DATA:IMAGE/PNG`, `image/PNG`, `BASE64`), a space, newline,
  CR/LF, leading space or trailing newline, `"`, `>`, `javascript:` before or after, `#`, `%22`, `;charset=`, `;name=`,
  no `;base64`, an empty payload, padding only, URL-safe `-_`, a Cyrillic lookalike, NUL, U+2028 and a non-string.
  store.js and shared.js agree on all of them. The check is linear: 60 MB takes 86 ms valid and 132 ms invalid.
- **One-transaction 13th photo** (`p11`): all or nothing at every failing step, the card's toast is right, and there are no
  unhandled rejections.
- **Unattached Delete** (`p12` A, `p14`): it never takes a photo of a tank (active, archived or planned), a row (with id,
  without id, emoji), a plant or a removed plant. It deletes all or none, and No deletes nothing. It isn't shown before
  data has loaded. After Undo Last Import, the undone tank's restored photos count as unattached, which is expected
  from the decisions.
- **Restore/import twice** (`p3`, `p17`): the second import adds 0, and a file listing the same photo twice adds it once.
  Two restores at the same moment would add duplicates (`p17`: 10 instead of 5), but nothing in the UI can do that: the
  only caller is the app's Import, whose button disables itself (`app/www/app.js`, `$("pgo").disabled = true`).
- **Escaping on new UI** (`p16`): a plant named `Fern"><img id="pwn" onerror=…>` is inert in the history thumbnail,
  the viewer, and the editor's thumbnail and 📷.
- **Title Case:** "N Photos Not Attached To Anything", "🗑️ Delete", "Nothing Deleted", "✅ Deleted N Photos", "⚠️ Couldn't
  Delete The Photos: …", "View Photos: …", "Add Photo: …", "Photos Stay On This Device (Included In Exported Backups)".
  Sentences (the two questions) are in normal case.

## Not verifiable here (need a real phone), unchanged from N1
HEIC decoding in the WebView, Copy-with-photos against Android's ~1 MB clipboard limit, Android Auto Backup over 25 MB,
and very large `Filesystem.writeFile` through the Capacitor bridge.

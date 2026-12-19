# W1 area 3: Upgrade path (build 82 backup → build 83 → photos → second phone)

Tested commit `c16fc48` (build 83), in the worktree `/root/w/w1w-C`. I only read the worktree and changed nothing there.
I played a new fishkeeper on a phone only, in local mode with no Home Assistant, using the real app shell in jsdom.

**How the build-82 backup was made.** I did not write it by hand. `repro/a_make82.js` boots the real **build 82** app
(`ad00794^` = `6ca9a80`, the last state before feature batch 1: no photos, no `plants2`) from git history. It then:
- adds three tanks with its own Add Tank form. Two of them get a messy free-text Plants note typed into More Notes →
  Plants: numbered list, `sp.`, parentheses, a `Background plants:` heading, `Oct. 31`, `x3`, an unclosed `(`.
- logs four days of ordinary things: feeds, a dose, a test, a water change, a trim, a loss, a birth, a Move out of
  quarantine, a purchase and a supply.
- exports with ⬇️ Export → Full Backup → Share.

The file is `out/backup82.json`. Its shape is `{format:"fish-room-backup", version:1, exported, lists:{tanks, log,
supplies, notes, deleted}}`. It has 3 tanks, 22 log entries and 1 supply. Tanks have `plants` text, no `plants2`, and
there is no `photos` key.

**Steps in build 83** (`repro/b_upgrade.js`, `repro/c_extra.js`). Everything was done by tapping real ids and
buttons:
1. On a fresh phone: ⚙️ Backup & Phone Data → 📂 Import File (and 📋 Paste Backup) → Import → 🐟 Open Siphon.
2. In the tank popup, tap 🌱 Check N Plants From Your Notes → review → Use These N → fix one name → Save, for both
   planted tanks.
3. Add photos: 📷 Add Photo on the tank banner, 📷 on the Neon Tetra row, and 📷 on Rotala from its Tank Map history.
4. ⬇️ Export → Full Backup → Share, then import that file on a second fresh phone. Then import it again, log a Loss on
   the photographed row, and restore the old build-82 file over the reviewed tanks.

**The one internal piece swapped:** jsdom can't decode or draw images, so `ARC.photos.resize` (canvas) returns a small
JPEG data URL made from the file's name. The picker, `add`, `list`, `all`, `restore`, the thumbnails, the viewer and the
backup are all the app's own code.

## Data: clean

I checked whether anything is lost or doubled anywhere on the path, and found nothing:
- **Counts, log and plants survive the upgrade.** After importing the build-82 file, the livestock counts are exactly
  build 82's: Neon 11, Oto 3, Rasbora 4, Cherry 35, Nerite 2, QT Rasbora 4. All 22 log entries are there and the Plants
  notes are untouched.
- **The second phone gets everything.** Phone 2 matches phone 1 exactly for:
  - tanks, livestock, plant lists (ids and `upd` included) and notes;
  - the log (22 = 22);
  - the 3 photos (same key, time and bytes).
- **Thumbnails show on phone 2:** the tank banner, the Neon row and Rotala's history.
- **Importing the same file twice doubles nothing:** still 3 photos, 3 tanks and 22 entries.
- **Row photos keep working.** On phone 2, logging a Loss on the photographed Neon row keeps its photo (its rid
  `r-planted-40-neontetra` came from build 82 and doesn't drift).
- **The automatic and undo controls behave on a fresh phone.** After the first import, Undo Last Sync and Restore
  Automatic Backup stay hidden. After a replace, Undo Last Import is offered.

## Findings, worst first

### 1. CONFUSING (borders on BROKEN): tapping Save while the plant review is showing saves nothing and says "No Changes"
- **Repro:** import `backup82.json` → open Planted 40 → 🌱 Check 11 Plants From Your Notes → read the 11 plants → tap
  the form's Save at the bottom (`repro/c_extra.js` §2).
- **Expected:** the panel says *"Nothing is saved until you tap Save"*, so Save should keep the 11 plants. At the least
  it should say they weren't kept.
- **Actual:** the toast says **"No Changes"** and `plants2` stays unset. The popup closes and the review is offered again
  next time.
- **Why it matters:** a new user believes they accepted the list. Only "Use These 11" (a button in the middle of a long
  form) makes the list.
- **Where:** `cards/animal-room-cards.js:2039` (panel text). `:2332` keeps `plants2` only when there's a list, `skip=1`
  or an existing list. `:2411` is the "No Changes" toast.

### 2. BROKEN (by spec, but stuck for a user): the old Plants note can never be edited or removed, and stays on the tank forever
- **Repro:** import → review → Use These → Save. Then open the tank, or remove or rename plants later (`c_extra.js` §5;
  `b_upgrade.js` B3).
- **Expected:** if the note is still shown, I can change or clear it. Or it stops showing once the plant list exists.
- **Actual:** the tank popup keeps showing the whole old text under **"Plants Note"**. That includes the stray
  "needs trimming every week" text and plants the user has since removed.
- **No way to change it:** Edit Tank's More Notes no longer has a Plants box ("More Notes (Stock, Equipment, Lights,
  Notes)"), and there's no other editor.
- **Same before the review:** the note can't be corrected, so a badly read note can only be fixed plant by plant after
  "Use These".
- **Where:** `cards/animal-room-cards.js:3177` (info row "Plants Note") and `:2199-2200` (More Notes without plants).
  `docs/PLANTS_SPEC.md` says the note stays, but not that it becomes read-only for ever.

### 3. CONFUSING: the note reader turns common phrasing into wrong names, a bogus plant, or wrong tags
Seen in the review of the Shrimp 10 note (`b_upgrade.js` B4, `c_extra.js` §4):
- **`Java moss on the wood`** → a plant named "Java moss on the wood" with no On Wood tag. Only "on the trunk" is
  understood; "on wood", "on driftwood" and "on rock"/"On Rock" (an existing tag) aren't. On the Tank Map it sits under
  Not Placed Yet with that long name.
- **`hornwort (floating, needs trimming every week`** (unclosed paren) → two plants: "hornwort" (note "floating", **no
  Floating tag**) and **"needs trimming every week"**. That second one is a "plant" that shows on the Tank Map and in
  Search results.
  - The supervisor rule says an unclosed "(" ends at the item end. Here, the comma inside it ends the item.
  - A word like "floating" inside the note isn't used as a tag.
- **`Anubias nana petite on the trunk`** / **`Java fern (Windelov) on the trunk`** → tagged **On Wood + Emersed**. That
  follows the spec. But a new user who wrote "on the trunk" means tied to driftwood underwater, so the Emersed tag is
  wrong for them, and nothing on the review says why it was added.
- **`Monte Carlo carpet`** keeps "carpet" in the name. "Carpet" is only read as a section word at the start of an item.
- **The Planted 40 note was otherwise read well:** all 11 plants are right; the numbered list, `sp.`, `Oct. 31` (→ added
  2026-10-31), `x3` and the parentheses notes were all handled; the Background, Mid and Front rows and the Floating tags
  are correct.
- **Where:** `cards/animal-room-cards.js:1161` (section words), `:1194` (wood+emersed only for "on the trunk" or
  "emersed"), and `:1151` / `:1112` (a "(" is counted only when closed on the line, so the comma splits).

### 4. CONFUSING: plants from an imported note are invisible to Search until the tank is reviewed
- **Repro:** import `backup82.json` → 🔍 → type "rotala" (`c_extra.js` §1).
- **Expected:** Planted 40, since Rotala is in its Plants note, which the popup shows.
- **Actual:** "No Matches". Search reads plant names only from `plants2`, and words in a plant's note ("kedagang")
  aren't searched either.
- **Why it matters:** right after an upgrade, the user's plants seem to have gone.
- **Where:** `cards/animal-room-cards.js:1235`.

### 5. CONFUSING (photo detached): a plant photo taken before the plant list is saved ends up attached to nothing
- **Repro:** review → Use These → tap a plant → 📷 (toast "✅ Photo Saved") → Cancel Edit Tank ("Discarded Changes")
  (`c_extra.js` §3).
- **What happens:** the photo is kept under that plant's id, but the plant was never saved. Export then shows "1 Photo
  Not Attached To Anything 🗑️ Delete".
- **Reviewing again doesn't bring it back:** every read of the note gives new random ids (`plantId()`), so the photo
  never re-attaches.
- **Same after restoring an older backup:** restore the build-82 file over a reviewed tank whose plant has a photo, then
  review again. Ludwigia gets a new id, its photo shows nowhere, and Export shows "2 Photos Not Attached To Anything".
  Undo Last Import should bring the old ids back (not tested).
- **Expected:** either 📷 waits until the plant is saved (as Edit Tank's rows wait for Save), or the toast says the photo
  is kept only if you Save.
- **Where:** `cards/animal-room-cards.js:2079` (📷 in the plant editor), `:2710-2730` (`_phPick`/`_phSave` save at
  once), and `:1208` (`id: plantId()` on every parse).

### 6. CONFUSING: a new phone with a backup has no obvious way to restore it
- **What the first screen shows:** "Welcome To Siphon — Add a tank to start…", with **➕ Add Your First Tank** and **🐟 Try
  Sample Tanks** only.
- **Where the restore is:** at the very bottom, below ➕ Supply and ⬇️ Export, under **⚙️ Backup & Phone Data**.
- **Why it matters:** someone moving to a new phone is likely to tap Add Your First Tank. If they make one tank and then
  restore, the import turns into **Replace Everything**.
- **Expected:** a small "Have A Backup? Restore It" on the welcome block.
- **Where:** `cards/animal-room-cards.js:3069` and `app/www/index.html:66`.

### 7. CONFUSING: the review panel promises edits it doesn't allow, and doesn't say where each plant goes
- **The promise:** the panel says "you can change any of them first". But its rows are plain text; you can change them
  only after **Use These 11**.
- **Placement is a picture only:** where each plant goes is shown only by a mini 3×3 picture. That picture has no words
  and no `aria-label` (the editor rows' aria-label is just "Edit Rotala rotundifolia"). So "Back row" or "Middle row"
  isn't readable to a screen reader, and is hard to read at phone size.
- **Where:** `cards/animal-room-cards.js:2039-2042`.

### 8. POLISH: a second import says "0 photos restored." just after its preview promised 3 photos
- **Repro:** import `backup83-photos.json` on phone 2, then import it again (`b_upgrade.js` C2).
- **What it says:** the preview reads "3 photos (added to this phone's photos; none are removed)". The result then reads
  "✅ Imported … **0 photos restored.**", which sounds like they were lost.
- **Better:** "3 Photos Already On This Phone".
- **Where:** `app/www/app.js:178` and `:249`.

### 9. POLISH: Export's Full Backup line doesn't mention photos, and the photo line reads as a contradiction
- **The two lines:** the Full Backup row says "Tanks, log and supplies (JSON)", while the line under it says "Photos Stay
  On This Device (Included In Exported Backups)".
- **The worry:** a new user can't tell whether *this* backup has their photos. It does: 3 photos, 14.6 KB here.
- **Jargon:** "(JSON)" is jargon on a phone.
- **Better:** "Tanks, Log, Supplies And Photos".
- **Where:** `cards/animal-room-cards.js:2960-2961`.

## Not checked or not an issue
- **Layout at 360 px** can't be measured in jsdom. By length:
  - "🌱 Check 11 Plants From Your Notes" (34 characters) fits one line on its full-width button.
  - "Found 11 Plants In Your Notes: Check Them" and the import preview's detail line will wrap, which is fine.
  - The Tank Map repeats every back-row plant in all three back cells ("Ludwigia sp. 'Super Red'" ×3). That is by
    spec, but it will be crowded at 360 px.
- **Plant history.** A build-82 Trim (no plant named) doesn't appear in any plant's history ("Trims None Logged Yet").
  That's expected, since old trims carry no names.
- **The Import tap** shows its result as a message on the data page, not a toast. That's consistent with the rest of
  that page.

## Files
- **Scripts** (`repro/`, run from anywhere with `REPO=<checkout> node /root/w/w1-C/repro/<file>.js`):
  - `lib.js`: the boot harness, fake IndexedDB and clock, the build-82 reader (`git show ad00794^:…`, falling back to
    `old82/`).
  - `a_make82.js`: builds `out/backup82.json` with build 82.
  - `b_upgrade.js`: the main walk.
  - `c_extra.js`: the corners.
- **Output** (`out/`):
  - `a_make82.txt`, `b_upgrade.txt`, `c_extra.txt`;
  - `backup82.json` (the build-82 file);
  - `backup83-photos.json` (phone 1's export with photos).
- **Build-82 sources** (`old82/`): the files used.

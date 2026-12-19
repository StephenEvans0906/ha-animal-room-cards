# W1-A: First Hour (area 1) and Words and Looks (area 5), build 83 (c16fc48)

Checkout: `/root/w/w1w-A` (detached c16fc48). The real app shell ran in jsdom: `app/www/index.html` plus the eight scripts,
fake Capacitor plugins, and a fake IndexedDB for photos (`test/test89.js`'s, read from the repo). I acted as a new
fishkeeper, phone-only, starting empty. I tapped real buttons and filled real fields by id.

**Two stand-ins:**
1. jsdom has no canvas, so `ARC.photos.resize` returns a small JPEG data URL. The 📷 button, the file picker it opens,
   the save, the thumbnail and the viewer are all the real code.
2. jsdom has no layout, so the 360 px checks are estimates from the CSS.

**Repro scripts** (from any directory; run walk1 first, because walk2 and walk3 start from the state it saves):
```
REPO=/root/w/w1w-A node /root/w/w1-A/repro/walk1.js   # the first hour, step by step   → out/walk1.txt
REPO=/root/w/w1w-A node /root/w/w1-A/repro/walk2.js   # every screen, words census     → out/walk2.txt
REPO=/root/w/w1w-A node /root/w/w1-A/repro/walk3.js   # the taps a new user gets wrong → out/walk3.txt
REPO=/root/w/w1w-A node /root/w/w1-A/repro/walk4.js   # plants saved without Done      → out/walk4.txt
```
`DUMP=1` prints every text seen (`out/walk1-dump.txt`, `out/walk2-dump.txt`). The harness is `repro/lib.js`.

**What I did:** added three tanks:
- Planted 20: Planted (CO2) preset, WC 7, test 7, 3 livestock rows, a sponge filter, Easy Green every 7 days, and 4 plants
  using the grid and the tags.
- Shrimp 10: Neocaridina preset, 25 shrimp, Java Moss on rock.
- QT 10: Quarantine Tank, 21 days.

Then:
- Logged Added ×2 into QT 10.
- Took photos of the tank, a livestock row and a plant (from its Tank Map history), viewed one, and armed Delete.
- Logged a test with Ammonia 0.25 and Nitrate 40 (out of range).
- Tapped the regular dose, and double-tapped it.
- Trimmed: once with nothing picked, once with Rotala + Java Fern.
- Started a 7-day Paraguard course and tapped Dosed Today.
- Moved all 8 rasboras out of QT 10, through the "Quarantine Isn't Finished" warning.
- Later: added snails through ✏️ Edit, and Ember Tetras through 🧾 Purchase.
- Opened every log type's form, Edit Tank, Move and Edit Entry on each tank, and Purchase, Sale, Money, Search, Supply,
  Export, Add A Tank and Backup & Phone Data. Switched to °C.

Things that worked well and need no change:
- Every save gave a toast (none silent; the list is at the end of `out/walk1.txt` / `out/walk2.txt`).
- The preset filled the targets.
- The out-of-range alert showed on the tile, the header and the popup.
- The quarantine warning on Move was clear and took a second tap.
- Plants on the grid and tags showed on the Tank Map, and trims showed in a plant's history.
- Photo saved / viewed / Tap Again To Delete all worked.
- The double tap on a dose was caught ("Already Saved … Tap Again To Save Another").
- Quarantine Days 0 was refused.
- °C converted the targets and boxes.

---

## DATA

### 1. A shrimp tank's tile counts snails (and anything else) as shrimp
- **Repro:** walk1 §3 and §12. Make Shrimp 10 (Group Shrimp) with Blue Dream Shrimp 25. Then ✏️ Edit, + Add Livestock
  Nerite Snail 3, Save.
- **Expected:** the tile says 25 shrimp. The code already knows snails aren't shrimp: `NOT_SHRIMP` and the estimate leave
  them out.
- **Actual:** the tile reads **"28 shrimp"**. Until a Count is logged there's no estimate, so the tile adds up every
  counted row, snails, fish and Otocinclus included. A new keeper with a snail or a few otos in the shrimp tank gets a
  wrong shrimp number on the main page from day one.
- **Where:** `cards/animal-room-cards.js:803` (`stockLine`: `total` is every counted row). Compare `:947` (`NOT_SHRIMP`)
  and `:1428-1437` (the estimate, which filters).

## BROKEN

None found in area 1 or area 5. Every step did what its button said. The blank entries in 5 below are saved on purpose,
not crashes.

## CONFUSING

### 2. After moving every fish out of the quarantine tank, it still lists them
- **Repro:** walk1 §11. QT 10 → ↪️ Move all 8 Harlequin Rasbora to Planted 20 (through Move Anyway).
- **Expected:** the rasboras are gone from QT 10, or at least shown as 0.
- **Actual:**
  - The QT tile reads **"4 Amano Shrimp, Harlequin Rasbora"**. A 0 count prints the bare name, which looks exactly like
    "fish here, not counted".
  - The popup keeps **"Harlequin Rasbora 0 · 🩺 Clear On Sat, Jan 9"**, a quarantine date for fish that aren't there.
  - The Move picker still offers the 0 row (walk3 P5), and Search lists "Harlequin Rasbora 0 · QT 10".
  - A new user will think the move half-worked.
- **Where:**
  - `cards/animal-room-cards.js:805`: `x.count ? `${x.count} ${x.name}` : x.name` treats 0 like "not counted".
  - `:3197`: `qLine` shows the clear date for a 0 row.
  - The Move picker comes from `t.livestock` (`_moveHtml`, `:2440`).

### 3. A brand-new tank is "due" on everything the second it's saved
- **Repro:** walk3 P7 (and walk1 §2). First tank with a Canister, Test Every 14, Dose Prime every 7. Save.
- **Expected:** schedules start from today. At most a gentle "not logged yet".
- **Actual:**
  - The header immediately says **"Gear Due On 1 Tank · 1 Test Due · 1 Dose Due"**.
  - The tile carries "🧽 Canister Never Logged · 📊 Test Due · 🧪 Dose Due".
  - The popup opens with three ⚠️ alerts ("Sponge Filter Never Logged", "Water Test Never Logged", "Easy Green Dose
    Never Logged").
  - For someone who just set the tank up, the app's first message is three warnings they haven't earned. It also teaches
    them to ignore the badges.
- **Where:** `cards/animal-room-cards.js:1459` (`dueOf`: `due: left === 0 || !lastD`, so never logged = due now), used
  for gear, tests and doses.

### 4. Logging a treatment course doesn't count today's dose
- **Repro:** walk3 P2. Shrimp 10 → 💊 Treat → Fritz Maracyn, 5 days → Log.
- **Expected:** a new user doses the tank, then logs "Treatment, 5 days", and expects today done.
- **Actual:** the box shows "Day 1 Of 5" with an un-ticked **💊 Dosed Today**. The header says **"1 Treatment Due"** and
  the tile badge is orange, right after they logged it. They must find and tap Dosed Today as a second step. Nothing on
  the form says the Treatment entry only starts the course.
- **Where:** `cards/animal-room-cards.js:1474-1479`. `dosedOn` counts only `dose` entries; the course's own `treat`
  entry isn't one.
- **Note:** batch1-fixes defines what counts as dosed but doesn't address the start day.

### 5. One-tap ✂️ Trim and 🧪 Dosed save empty entries; the Trim form does too
- **Repro:** walk3 P1 and walk1 §9.
  - QT 10 has no plants and no regular doses. Tapping ✂️ Trim logs "Trim" at once, and 🧪 Dosed logs "Dose" at once,
    both with nothing in them.
  - In Planted 20, ✂️ Trim → Log with no plant picked saves a bare "Trim" too.
- **Expected:** these ask what was trimmed / dosed. The Dose form itself refuses a blank product ("Type The Product").
- **Actual:**
  - Blank entries appear in the log: "Dec 19 · Trim", "Dec 19 · Dose".
  - The blank Dose counts for no regular dose and no treatment.
  - On a tank with a course running, a new user can tap 🧪 Dosed (grey, near 💊 Treat) instead of the course's
    💊 Dosed Today, and the course still reads "not dosed".
- **Where:** `cards/animal-room-cards.js:3208` (`data-ft="trim"` / `data-ft="dose"` buttons), `:3457` (`quick("ft")` logs
  straight away), `:3511-3519` (trim submit: no refusal when nothing is picked or typed).

### 6. Quarantine Days typed without ticking Quarantine Tank is silently thrown away
- **Repro:** walk3 P3. ➕ Tank: QT 2, type Quarantine Days 30, don't tick the box, Save.
- **Expected:** the box is ticked for them, or a toast asks.
- **Actual:** "✅ Added QT 2". It's saved as a normal tank with no quarantine. The Quarantine Days box is always shown,
  even with the switch off.
- **Where:** `cards/animal-room-cards.js:2188-2189` (field always rendered), `:2343-2347` (`qOn` false → `qDays`
  dropped).

### 7. Only the first tank asks about water change reminders; later tanks quietly get none
- **Repro:** walk3 P6. With one tank already there, ➕ Tank: Betta 5, Save.
- **Expected:** the same question as the first tank ("Water Change Reminders?").
- **Actual:**
  - No question. Blank Water Change Every = no reminders.
  - The tile then says nothing about water changes ("Betta 5 · No Livestock Listed"). Tanks 1 and 2 by contrast showed
    "No Water Change Logged".
  - A new user who answered "Remind Me" on tank 1 will assume tank 2 reminds them too.
- **Where:** `cards/animal-room-cards.js:2184` (`isNew && !this._items(F_TANKS).length`).

### 8. Adding fish later through ✏️ Edit logs a "Count", not an Added, and asks nothing about price
- **Repro:** walk1 §12. Shrimp 10 → ✏️ Edit → + Add Livestock Nerite Snail 3 → Save.
- **Expected:** the same as adding fish in Add A Tank: an Added, with a Paid box.
- **Actual:**
  - The toast reads "✅ Saved Shrimp 10 · Count Logged".
  - The entry is `count 3 "Set in Edit Tank"`.
  - The "Paid $ For These" box exists in the row but CSS hides it on existing tanks, so the spend never reaches Money.
  - "Count Logged" means nothing to a new user.
  - 🧾 Purchase does this right (walk2: Ember Tetra ×6 $18 → Added, livestock updated, in Money), but nothing in Edit Tank
    points there.
- **Where:** `cards/animal-room-cards.js:2414-2434` (hand counts logged as `count`), `:3659`
  (`.modal:not(.newtank) .erow .rpaid { display: none }`).

### 9. Livestock order changes on the first save
- **Repro:** walk1 §2 / walk3 P8. In Add A Tank, type Neon Tetra 10, Otocinclus 3, Nerite Snail (no count). Save.
- **Expected:** the order as typed.
- **Actual:** the saved order is Nerite Snail, Neon Tetra, Otocinclus. Rows with a count are logged as Added entries and
  appended after the rows without one. Small, but it looks like the app shuffled the list.
- **Where:** `cards/animal-room-cards.js:2227` (`startAdds.push(...); continue`).

## POLISH

### 10. A row's photo stays behind on a Move
- **Repro:** walk1 §6 and §11. Photograph Harlequin Rasbora in QT 10, then move all 8 to Planted 20.
- **Actual:** the photo stays on QT 10's 0 row. Planted 20's Harlequin Rasbora row has none.
- **Where:** photo keys are per row id, `cards/animal-room-cards.js:2659`.

### 11. Plants in Add A Tank can't get photos until the tank is saved
- **Actual:** there's no 📷 in the plant row editor of a new tank (walk1 §2: "📷 in plant rows of a NEW tank? false"),
  and nothing says the photo comes after Save. Photos work from the Tank Map / Edit Tank afterwards.
- **Where:** `cards/animal-room-cards.js:2018` (`tank: ""` when new), `:2079`.

### 12. Title Case slips on screen
- Tile **"25 shrimp"** / "≈N shrimp" (`cards/animal-room-cards.js:803`).
- Alert **"Ammonia 0.25 ppm (target 0)"** / "(target 0–20)" (`:3191`).
- **"Not Recorded (✏️ Edit to add)"** (`:3213`).
- Water value option **"Pick a value"** (`:1020`).
- Export **"One year, for taxes"** (`:2959`).
- Money, By Tank: **"$40 spent"** (`cards/shared.js:620`, `:623`).
- Toast **"Filled in 7 water values. Change any target, then Save."** (`:3373`).
- Toast tail **"· Ember Tetra added to this tank's livestock"** (`:1923`).
- The Move note **"Moved from QT 10" / "Moved to Planted 20"**, shown under the entry in Recent and Search
  (`app/www/fishlogic.js:790`).
- Not visible but read aloud: Edit/Delete aria labels use raw dates ("Delete 2026-12-19 · …").

### 13. Developer jargon
- Export → Full Backup reads "Tanks, log and supplies **(JSON)**" (`cards/animal-room-cards.js:2960`).
- Nothing else found. No "undefined", "null", "NaN", "[object", ids, or script names anywhere on screen in the walk.

### 14. "💧 Change" by the Shrimp heading is unclear
- It logs a water change on every shrimp tank. The label doesn't say that, and its popup says only "1 tank" without
  naming them (`cards/animal-room-cards.js:2511-2512`).

### 15. Old name "Fish Room"
- The phone-only path is clean: the title is "Siphon" and the welcome reads "Welcome To Siphon".
- Left over:
  - The popup error fallback with no tank (Money / Search / Export failing to draw) titles itself **"Fish Room"**
    (`cards/animal-room-cards.js:3252`, `esc(t ? t.name : "Fish Room")`).
  - For Home Assistant users only (the card is hidden on a phone-only install, `app/www/app.js:779`):
    `app/www/index.html:92` "your Fish Room page", `app/www/app.js:704` and `:781`.
  - The card's own default title and the dashboard picker name (`:3069`, `:3258`, `:3815`) are correct for the
    dashboard.

### 16. "Strain / Line" sits in every Add A Tank form
- It's a breeder's term, between Size and Started. A new fishkeeper won't know what goes there (`:2190`). It could live
  under More Notes.

---

## Area 5 checks that came out clean
- **Every save toasts:** yes, in all four scripts, including refusals.
  - Opening forms and popups gives no toast, as expected.
  - Photo saves toast "✅ Photo Saved".
  - The Move warning toasts and changes its button to "Move Anyway".
- **Title Case:** every button, title, label and option was Title Case except the slips in 12. The census is in
  `out/walk2.txt`; the full text is in the `*-dump.txt` files. Placeholders ("e.g. Cherry shrimp") and aria labels were
  left as sentence case; I didn't count those.
- **360 px:** I can't measure without layout. By estimate from the CSS, nothing overflows:
  - Overlay 8 px + modal 16 px leaves 312 px.
  - `.quick .qb` buttons wrap in the fish theme (`cards/animal-room-cards.js:3735`), so long dose names ("🧪 Flourish
    Excel", walk3 P9) and the first tank's "🔔 Remind Me Every 7 Days" / "📋 Just Track (No Reminders)" wrap instead of
    being cut.
  - `.kv` labels wrap (`:3759`), edit rows use `minmax(0, 1fr)`, and tile names and alerts use `overflow-wrap: anywhere`.
  - Tiles fall to one column (minmax 165 px).
  - Not checked: real font metrics, emoji widths, and the Android system font size setting.
- **Old names:** none on the phone-only path, except the error fallback in 15.

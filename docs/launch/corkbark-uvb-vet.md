# Corkbark: UVB Bulbs, Brumation And The Vet Sheet (2026-12-25)

Branch `claude/corkbark-uvb-vet`. Tests: test1440–test1447 (plus test1202 now copies `cards/journal.js` into its scratch
repo). Screenshots, the Vet Sheet's pages and a sample PDF: `docs/design/corkbark-uvb-vet/` (`node docs/design/corkbark-uvb-vet/capture.js`).
All three features are free (the Vet Sheet is one animal; Siphon's Pro journal covers a year of every tank).

## What Was There
- Per-animal **Gear** (up to 3 items, "Replace Every N Days", a Replaced button and `gear` log entries). The Add Animal
  form's first Gear placeholder was "UVB Bulb".
- **Enclosure** is free text on the animal (no enclosure records).
- **In Blue** pauses feeding for snakes; the daily reminder, the widget and Today come from `ReptileModel.build`.
- No hatch date, no brumation, nothing printable.

## UVB And Heat Bulbs
- On the animal's record: `bulbs: [{id, kind: "uvb" | "heat", type: "t5" | "t8" | "compact" | "mvb", brand, strength, installed, months?, name?}]`, up to 4.
- **Replace By** = the date it went in + the typical lifespan: T5 HO 12 months, T8 6, Compact 6, Mercury Vapor 12
  (`ReptileModel.BULB_TYPES`). The sheet says it's typical manufacturer guidance; Replace After (Months) is editable per
  bulb and only stored when it differs. Month ends clamp (Aug 31 + 6 months = Feb 28).
- **Reminder 3 weeks before** (`BULB_SOON` = 21): a blue "Replace By … (In N Days)" row on Today and the animal page;
  it isn't counted as due. On the day it's due (badge, widget, reminder); after, "Replace By …, N Days Ago".
  The daily phone reminder names it once on the day it turns Soon and every day from its Replace By day.
- **Bulb Changed** (animal page and Today) logs a `bulb` entry (`bulb` = the bulb's id). The model takes the newer of the
  typed date and the newest entry, so Undo, deleting the entry or editing its date all just work. Toast: "Logged: Pip
  Arcadia T5 HO 6% UVB Changed · Replace By Dec 24, 2027" with Undo. A double tap logs once.
- **Heat / basking bulbs**: a name and Last Changed; no Replace By, never reminded.
- **Extends Gear**: adding the first UVB bulb to an animal whose Gear has a "UVB …" item takes that item's last date as
  Went In and removes the Gear row (the toast says "Moved From Gear"), so nothing is reminded twice.
- Edit (tap the bulb), Remove (tap twice) with Undo; checks: no future dates, Went In needed for UVB, 1–60 months.

## Brumation
- **Brumation** log entries (`type: "brum"`, `phase: "start" | "end"`) make the periods; history is the entries, so
  they show in History, can be edited or deleted, and travel in backups and the owner's sync like any entry.
- Start from Details (❄️ Start Brumation), End from the animal page card. Both offer the other animals in the **same
  enclosure** (the Enclosure typed in, case and spaces ignored): "Start For Pickle Too".
- While brumating: status "Brumating Since Dec 1, Feeding Paused"; no feed due / late, no feed rows, not in Coming Up or
  the daily reminder; "N Refusals In A Row" and "Losing Weight" notes are held back; freezer weeks leave it out; care
  schedules carry on. Today asks for a **weigh-in once a week** (weight-tracked animals), and the page shows the
  **weight change since the start** in plain numbers ("−14 g (−0.49 oz) Since Nov 30: 610 g → 596 g"; the base is the
  newest weight on or before the start, within 60 days).
- Ending it: "Brumation Ended For Pip: Feeding Reminders Are Back On" (Undo); the first feed is due a week after the end
  (or one schedule when shorter, still rounded to the Feeding Day). Past Brumations are listed in Details with days and
  weight change.
- Not done: there was no "longer than usual since last meal" note in the app to pause; if one is added, it should check `a.brum`.

## Vet Sheet
- Details → 🩺 Vet Sheet: a preview, Covers (Last 6 / 12 Months), Photo (Include / Leave Out), ‹ Prev / Next ›,
  📄 Share PDF and 🖼️ Share As Image. Choices are kept in `corkbark/pref.vet`. Works for archived animals.
- `apps/reptile/www/rvet.js` (`window.CorkbarkVet`, pure: `facts`, `build`, `make`, `svg`) lays the pages out with
  **Siphon's journal writer**: `scripts/configure.js` copies `cards/journal.js` to `www/journal.js` (gitignored, like
  reptilelogic.js), and both load the first time a Vet Sheet opens. `journal.js` isn't changed: Corkbark swaps the PDF's
  Creator / Producer to its own (the Info object is last, so only `startxref` moves; test1444 checks every offset).
- Contents: name, species / morph, hets, sex, type, life stage, **Hatched date and age** (the one optional `hatched` field
  Share Animal added to the Add / Edit sheet), owned since, breeder, current weight, feeding, brumating / quarantine; a weight table with the change
  from each weighing before; feeding counts, refusals and the longest run, average gap, prey and prey sizes; sheds with
  problem sheds; last poop / urate (Waste entries); enclosure, targets, last reading, UVB with bulb age and Replace By,
  heat bulbs, brumation now and past; medications with doses logged; vet visits; notes; the photo whole (never cropped);
  a ruled **Questions For The Vet** box that fills the rest of its page; "Made With Corkbark" small on every page.
- Facts only: no verdict words (test1444 checks). Weights in g with oz, temperatures in °F.
- Its own simple tables (no charts): the growth-chart helper's chart code isn't used.
- Share As Image draws every page onto one tall PNG through a canvas; where the phone can't, the toast says to share the PDF.
- Only the animal's one photo goes on (Photo Timeline, if it lands, can pass more: `ctx.photos`; extra photos go in a
  Photos part, whole). Only JPEG photos (what the app saves) can go into the PDF; others are left out.

## Checks
- Store build: `scripts/roomapp-store.js` cut is clean with `rvet.js` and `journal.js` in it, and the cut app makes a
  Vet Sheet (test1447). `reptile-apk.yml` also builds on a change to `cards/journal.js`.
- Dashboard: nothing changed in `cards/` or `dist/`; test510 passes; test1447 checks the bundle has none of this.
- Backups: test1446 round-trips bulbs, hatch date and the new entries; an older backup restores and works.
- Home Assistant: see `corkbark-uvb-vet-ha.md`.

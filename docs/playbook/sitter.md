# Pet Sitter Sheet (Siphon, Corkbark, Leaflitter)

Free in all three apps. One sheet for whoever looks after the tanks, animals or colonies while the keeper is away.
Opened from More → Pet Sitter Sheet, or from one tank's / animal's / colony's ⋮ menu (then only that one is picked).

## What the sheet holds
- Dates away (Leave / Back, at most 60 days) and which items to include (default: every active one).
- Contacts: the keeper (shown as "Me"), a backup contact, and one emergency contact whose label each app picks
  (Siphon "Fish Store Or Vet", Corkbark "Emergency Vet", Leaflitter its own). Free-text notes, plus a note per item.
- One section per item: its photo, whole and small (fit inside an 84 pt box at its own shape, never cropped or
  stretched), what to feed, how much (plain words), how often, which days of the trip, other care on a schedule
  (misting, fresh water, top off…), daily checks (lights on / off times when known, temperature in °F, humidity),
  "Please Don't" and "Call Me If" lists (the keeper's own first, then the kind's defaults in `SitterSheet.KINDS`),
  care-guide facts (labeled "From The Care Guide") and the item's note.
- A day-by-day checklist on its own PDF page, with a box per task to check off on paper.
- Share as a PDF (US Letter), as one tall image (PNG, phone width), or Copy As Text (with ☐ boxes).

## Rules
- The keeper's own schedule always wins. Guide data only fills a gap (no schedule at all) and is labeled
  "(Care Guide)"; a general amount the app made up is labeled "(General Tip)". Nothing is guessed silently.
- Feeding days come from the item's own next due date and its every-N-days, fast days (Siphon) and Feeding Day
  (Corkbark weekly schedules); a due date already past is the first day of the trip; no next due: the first day.
- A schedule whose next meal is after the trip says "No Feeding Needed" and the date ("The next meal is due Sun,
  Jan 10, after the trip."); "don't feed" (Corkbark feeding mode None) says "Please don't feed while I'm away.";
  nothing set up at all says "Feeding Not Set Up. Ask me before feeding." and never picks days.
- Settings live in each app's own storage, are in its backups, and never go to Home Assistant.
- The PDF says the app's own name as its creator (journal.js's `pdf()` reads `doc.creator` / `doc.producer`).

## Code
- `app/www/sitter.js` (`window.SitterSheet`): rules (`days`, `trip`, `dates`, `often`, `build`, `text`, `norm`),
  layout (`lay` → the same display ops `cards/journal.js` writes; `doc` / `pdf` / `svg` for Letter pages; `png` paints
  the long layout onto a canvas), and the shared screen (`open(host, {only})`, `back()`, `close()`, `isOpen()`).
  Tests: test1450 (core).
- Each app's adapter turns its data into the item shape described at the top of sitter.js and gives `open` a host
  (items, item(id, from, to), load / save settings, sharePdf / sharePng, copy, toast, theme).

## Per app
| App | Adapter | Opened from | Emergency label | Settings | Tests |
|---|---|---|---|---|---|
| Siphon | `app/www/sitter-siphon.js` | More; tank page ⋮ | Fish Store Or Vet | `sitter.json`; backups as `sitter` | 1451, 1452 |
| Corkbark | `apps/reptile/www/rsitter.js` | More; animal Details button | Emergency Vet | `db.settings.sitter` (in the backup) | 1453, 1454 |
| Leaflitter | `apps/isopod/src/isositter.js` | More; colony Sitter Sheet button | Breeder Or Shop | `sitter.json`; backup field `sitter` | 1455, 1456 |

test1457: the dashboard bundle has no sitter code; both room-app store builds carry it and pass scripts/roomapp-store.js.
Screenshots: docs/design/sitter-sheet/.

## Left out: Vacation Mode
Pausing reminders for the trip and a "While You Were Away" summary were looked at in all three apps. Each has one place
the reminder days could be dropped, but the sitter checks boxes on paper, not in the app, so on return the summary would
only list everything as overdue; Today, widgets and statuses would also need changes (Siphon's are in the shared card).

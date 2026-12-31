# importfix: spreadsheet import, export, split and lineage (Leaflitter, Corkbark)

Dec 30, 2026. The simulated users l-collector (Leaflitter) and c-migrate (Corkbark) found the importers losing data. Their
files are in `test/fixtures/import/`. Tests: 5980–5982 (Leaflitter), 5985–5987 (Corkbark).

## Leaflitter (apps/isopod/src)
- **Import reads it all** (`isoimport.js`): Species (it links the care guide), Morph, Line, Generation, From / Source, Split
  From / Parent, Selected For, Rack and Shelf (joined into Rack Or Shelf), Kind, Problem, Quarantine, Archived, the own
  schedules, and every heading of the app's own Bins export. Any other column goes into each colony's notes as
  "Heading: value". A species the guide doesn't know stays in the notes as typed ("Species: …").
- **Columns step** in the preview: each column → a field, Add To Notes, or Not Used. It is prefilled from the heading.
  Not Used and "Added To Each Colony's Notes" lead the sheet.
- **I'm Caught Up: Start Schedules Today**: a checkbox that is on by default when the file has no tending dates.
  Undated schedules start today, so nothing starts overdue.
- **Undo Last Import lasts**: More › Your Data shows "↩️ Undo Last Import" (N colonies, the date) until the next import.
  It removes those colonies and their entries.
- **Select** on the Colonies list: archive or delete several at once (delete takes two taps). Both offer Undo.
- **Export → Bins · CSV** adds Species, Rack Or Shelf, Line, Generation, From, Selected For, Split From, Problem,
  Quarantine, Archived, Starter Size / Price and the own schedules. Export → import → export gives the same file
  (test5980). In the app's export, a plain Count beside Count As Typed is read only as a fallback.
- **Split** (the bin's own Split and Colony Tools › Split Into New Bins):
  - the new bin keeps the line, From, Selected For, rack and notes, and moves one generation on (F2 → F3);
  - Colony Tools takes a typed name and a Rack Or Shelf;
  - "Into" offers only bins of the same species and line. Splitting into another line is still refused underneath.

## Corkbark (apps/reptile/www)
- **Import reads** Last Fed (a back-dated Fed with the prey), Feed(s) Every (the interval, schedule mode), Feeding Mode, Prey,
  Last Shed (a back-dated Shed), Weight (a back-dated Weigh, dated Last Weighed, else the row's latest date, else today),
  Breeder / Source, and Freezer Feeder (matched to a freezer size by name, otherwise named as skipped). It also reads Day /
  Night Temps, Lineage, Enclosure Type / Size and Archived.
  - The preview's Columns Read lists only what is really imported. Not Used leads the sheet.
  - With no interval column, the care guide's feeding comes in for a species it knows. The guide also supplies its link,
    targets and prey %. The guide loads while the preview is open.
- **Export → Animals · CSV** adds Feeding Mode and Last Weighed. Export → import → export gives the same file (test5986).
- **Bring Back All N**: animals an import parked at the free limit are marked `archivedWhy: "limit"` ("Over The Free
  Limit"). Once Pro, the Archived screen and the Pro sheet bring them all back in one save, with Undo.
- **Pro sheet stuck on "Loading prices…"** (opened from Archived › Bring Back): every opening of the Pro sheet now asks the
  store for prices when it has none, at most once per 20 s.
- **Welcome screen**: 📥 Import A Spreadsheet.

## Free limit on imports (Stephen, Dec 30 2026)
The free limit stays at 5: Corkbark counts 5 animals, Leaflitter 5 colonies (springtail cultures and samples don't count).
When an import goes over it, the preview lists the new ones with checkboxes:
- the first 5 start picked, a counter reads "5 Of 5 Free", and a sixth can't be ticked;
- the rest go to Archived, and Bring Back All returns them after Pro.

## Rule 0
- Siphon's importer (`app/www/importer.js`) is shared for file, number and date reading and wasn't changed. Siphon already
  had its own Columns step and lasting Undo Last Import. Its import tests (180–189) pass.
- Corkbark doesn't yet have a lasting Undo Last Import row (it has the toast's Undo) or multi-select on Animals. Those are
  left for a follow-up.

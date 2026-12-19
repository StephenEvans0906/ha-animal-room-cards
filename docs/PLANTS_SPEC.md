# Plants: spec (build after the count rebuild is released)

Agreed with Stephen on Dec 19, 2026.

## Data

- **Where it lives:** each tank record gets `plants2: [{ id, name, cells: ["bl","bc",…], tags: ["wood","rock","floating","emersed"], note?, added?, gone? }]`.
- **Grid cells:** a 3×3 top-down grid. The cells are front, middle and back × left, center and right: `fl fc fr ml mc mr bl bc br`. A plant can be in several cells.
- **Tags:** On Wood, On Rock, Floating and Emersed. They can be used with cells or on their own.
- **Plants with no name yet:** a name like "Unknown: red stem by the trunk" is allowed (it starts with "Unknown"). Rename it later and it keeps its history.
- **Removing a plant:** sets `gone: date` and keeps it in the record. A Removed list in the tank popup can restore it.
- **The old free-text Plants note stays.** On first open, the plant list is filled from it (see Migration).

## Screens

- **Edit Tank:** a Plants section (replacing the Plants text box in More Notes).
  - Each row shows the name, a mini 3×3 grid icon and the tags.
  - Tap a row to edit: name, the tap grid (multi-select), tag chips and a note.
  - "+ Add Plant" adds a row.
- **Tank popup:** a **Tank Map**: the 3×3 grid with the plant names in each cell, plus a strip for Floating, On Wood, On Rock and Emersed. Tap a plant to see its history (its trims, when it was added).
- **Trim log:** gains a "What" field that picks from the tank's plants, with free text allowed.
  - Several plants can be picked in one Trim.
  - Optional count / note ("20 stems, 10 sold").
  - Summary: "Trim · Rotala 'Blood Red', Ludwigia".
- **Wording:** every save toasts. Titles and labels use Title Case.

## Migration (first open of a tank with a Plants note and no plants2)

- **Splitting the note:** it is split on commas, semicolons and periods. Words that start a section set the row:
  - "Back" / "Background" → back row;
  - "Mid" / "Middle" → middle row;
  - "Front" / "Foreground" / "Carpet" → front row;
  - "Stems" / "Crypts" → middle row;
  - "on the trunk" / "emersed" → wood + emersed tags.
- **Cells:** a plant under a section gets that whole row (all three cells). Stephen adjusts the corners.
- **Kept as typed:** names in parentheses and notes ("added Oct 31") go into the plant's note.
- **Review before saving:** the result is shown for review ("Found 18 Plants In Your Notes: Check Them") before it's saved, never silently.

## Sync and backup

- `plants2` is part of the tank record, so sync and backups carry it with no new list.
- **Both sides edit the plants before a sync:** each plant carries `upd` (ms, set on every change); per plant id the newer `upd` wins, whichever tank record won. Plants added on the losing side are joined by id (`joinGone`). Active plants with the same name (case and spaces ignored) become one: the older is kept, with the others' cells, tags, notes, names and ids (Supervisor, Dec 2026, batch 1).

## Not now

Plant stock for sellers (stems, pots), lighting hours, photos, and plant-ID lookups.

# Supplies running out: Home Assistant notes

For Stephen's Home Assistant chat. **Nothing needs changing in Home Assistant.**

The run-out work (Siphon, tests 1410-1416) only adds optional fields to each supply's JSON description in
`todo.fish_supplies`, which the card already writes itself with `todo.update_item` (no script involved):

| Field | What it is |
|---|---|
| `size`, `sizeU` | Bottle size and its unit: `"mL"`, `"fl oz"` or `"lb"` (a CO2 cylinder) |
| `ml0`, `mlAt`, `mlDay` | mL in the bottle at `mlAt` (ms) / `mlDay`; mL Left = `ml0` minus later Dose entries naming it |
| `qAt`, `qDay` | When On Hand (`qty`) was last set; later Doses in a counted unit (tabs…) come off it |
| `refills` | A CO2 cylinder's own refill dates (only when no CO2 piece is linked) |
| `lowDays` | Running Low Under (days); default 14 |
| `remind` | `true`: "Running Out Soon" on the phone reminder a week before |

- They round-trip through Home Assistant untouched: the app's sync copies whole descriptions, and the dashboard card
  (same code, once its resource points at a commit with this work) reads them.
- The Dose entries themselves are unchanged (`script.fish_log`, `amount` / `unit` as before), so no script edits.
- An older dashboard card (resource still on an earlier commit) keeps every field it doesn't edit, so nothing is lost.
  Only while the two disagree: an older card's −/+ on a tabs supply doesn't stamp `qAt`, so the newer one may take
  doses since the earlier stamp off again. Pointing the dashboard resource at the merged commit ends that.

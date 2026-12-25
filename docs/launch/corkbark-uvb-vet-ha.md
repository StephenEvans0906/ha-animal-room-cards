# Corkbark UVB / Brumation / Vet Sheet: Home Assistant Notes

Owner-only HA sync is test-only. No Home Assistant script changes are needed, and none were made.

- **New animal fields** (`todo.reptiles` description JSON): `bulbs` (array) and `hatched` (YYYY-MM-DD). The sync sends
  whole records, and the Reptile Room card keeps fields it doesn't know through its own edits (test1200), so they
  round-trip. The dashboard card doesn't show them.
- **New log types** (`todo.reptile_log`): `bulb` (`bulb` = the bulb's id, `what` = its label) and `brum` (`phase` =
  `start` / `end`, `what` = Started / Ended). They are made by the shared `ReptileLogic.log` with `extra`, so their
  summary line reads "2026-12-24 · Pip · Bulb · Arcadia T5 HO 6% UVB" and "… · Pip · Brum · Started" (ReptileLogic's
  LABELS, which mirror `script.reptile_log`, don't know these types; it title-cases the type). If that line matters in
  the HA todo list, add `bulb: "Bulb Changed"` and `brum: "Brumation"` to the labels in both `script.reptile_log` and
  `app/www/reptilelogic.js` together (they are parity-tested against the script copies in `test/reptile-rig.js`).
- The dashboard card wasn't changed and doesn't use these entries in its rules (not checked how its log list labels
  them). If the card should pause feeding during brumation too, that is a card change for later.

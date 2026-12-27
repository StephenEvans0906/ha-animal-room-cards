# Paste-able prompt for Stephen's Home Assistant chat: R9 Leaflitter Category and Pair in `script.isopod_log`

Written 27 Dec 2026 by the R9 Leaflitter helper (branch `claude/r9-leaf`, no Home Assistant access). It adds to the D9, R6,
R7 and R8 prompts (`ha-prompt-2026-12-27-d9-isopod.md`, `ha-prompt-2026-12-27-r6-leaflitter.md`,
`ha-prompt-2026-12-27-r7-leaflitter.md`, `ha-prompt-2026-12-27-r8-leaflitter.md`); run those first if they haven't been
done. Paste everything under the line.

---

Make the live `script.isopod_log` match the app's JavaScript copy after Duet's R9 report (finding 7, Leaflitter part L 3).
The copy is the spec: `isoLog`, `catOf` and `isoCat` in `app/www/isopodlogic.js` (branch `claude/r9-leaf`, or main once
merged). test3451 lists the cases. Every error text below must match word for word.

**Before you change anything:** save `script.isopod_log` as it is now to
`docs/playbook/backups/isopod_log-2026-12-27-r9.yaml` (JSON from `ha_config_get_script`, with a first comment line saying
what it is and how to restore, like the other backups). Use `ha_config_set_script`; never edit `.storage`.

## 1. Category and Pair at most 200 characters

Right after the R8 check on `what`, `buyer`, `seller` and `platform` (same place, same order, before anything is saved),
check `cat` and then `pair`, each trimmed. When one is longer than 200 characters, save nothing and return
`{ok: false, error: "Category Can Be At Most 200 Characters"}` or `"Pair Can Be At Most 200 Characters"`.

## 2. Category read as the forms offer it

Today `cat` is compared exactly: "isopods", "ISOPODS" or "Isopod" skip both the Purchase line rule and the count, and any
text ("Teleporters") is stored on a sale.

Read the trimmed `cat` like this ("fold"): spaces collapsed, lower case, a final "ies" turned into "y", then a final "s"
dropped ("Isopods" → "isopod", "supplies" → "supply").
- The list for a **Bought** is `Isopods, Supplies, Food, Substrate, Enclosure, Other`; for a **Sold** or **Traded** it is
  `Isopods, Other`; for any other event the Bought list.
- An empty `cat` stays empty.
- Otherwise find the entry of the list whose fold equals the fold of `cat`, and use that entry's spelling from then on
  (store it, and use it in every rule below). "isopods", " ISOPODS ", "Isopod" → `Isopods`; "supply" → `Supplies`.
- No match on a **Sold, Traded or Bought**: save nothing and return
  `{ok: false, error: "Category Must Be One Of Isopods, Supplies, Food, Substrate, Enclosure, Other"}` for a Bought, or
  `"Category Must Be One Of Isopods, Other"` for a Sold / Traded. (On other events an unknown `cat` is kept as typed,
  capped as in 1.)

Then the existing rules use the read Category:
- the Keep Lines Pure check on a Bought into a bin (today `cat in ["", "Isopods"]`) now runs for "isopods" too;
- a Bought with a whole How Many, Category empty or `Isopods`, not `no_count`, not an open order, adds to the bin's count
  (so "Starter Culture" with Category "isopods" counts in, as with "Isopods").

## Check it

Run each case against the live script with `ha_call_service` on a test bin "R9 Test" (count 40) you delete afterwards
(with its log entries and their `todo.isopod_deleted` markers), and report each result:
- Bought 10, price 30, what "Orange R9 Test", cat "isopods" → refused with the line message (the same as with "Isopods")
- Bought 10, price 30, what "Starter Culture", cat "isopods" → ok, stored cat "Isopods", count 50
- Bought 2, price 8, what "Cork Bark", cat "supply" → ok, stored cat "Supplies", count unchanged
- General Sold, price 5, cat "Teleporters" → "Category Must Be One Of Isopods, Other"
- General Bought, price 5, cat "Livestock" → "Category Must Be One Of Isopods, Supplies, Food, Substrate, Enclosure, Other"
- General Bought, price 5, cat of 5,000 "C"s → "Category Can Be At Most 200 Characters"
- Sold 1, price 5, pair of 5,000 "P"s → "Pair Can Be At Most 200 Characters"

Nothing else changes. (R9's other Leaflitter fixes, Edit Entry, dates, quarantine, the Available List, the Buyer Book and
Restore, are in the app and card only; the script already refuses dates other than YYYY-MM-DD and 12/26/2026.)

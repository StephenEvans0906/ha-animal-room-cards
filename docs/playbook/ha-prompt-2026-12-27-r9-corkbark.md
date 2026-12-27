# For the Home Assistant chat: `script.reptile_update` and `script.reptile_log`, R9 corrections (27 Dec 2026)

Paste this into the Home Assistant chat **after** the R8 prompt (docs/playbook/ha-prompt-2026-12-27-r8-corkbark.md). The
apps' copy of the scripts and its test: `app/www/reptilelogic.js`, `test/test3432.js` (branch `claude/r9-corkbark`).

The Reptiles dashboard card now does the gear-rename work itself (it sends the whole gear list with each row kept as
stored), so the live scripts only need the checks below. Nothing here renames or removes a script, list or field.

---

Please update `script.reptile_update` and `script.reptile_log` (Reptile Room) again. Read both scripts first and show me
the parts you'll change. Use the config tools, never edit `.storage`. Same rules as R6 to R8: "changed" means a field (or
a row in a list, or a key in an object) whose value differs from what the animal has now; a value left as it was saved is
never checked. Refuse on the first bad value as `{ok: false, error: "<text>"}` and write nothing. Nothing else changes.

## 1. `script.reptile_update`: gear rows

| Rule | Detail |
|---|---|
| Compare a gear row with the **stored row of the same name** (case, accents and outer spaces ignored) when there is one, else the stored row in the same place | Swapping two names in the list then sends each whole row as it was stored, and nothing in it is checked again (before, a swapped row's older Last "06/15/2026" was refused "Last Must Be A Date") |
| A changed `every` that is blank or only spaces is **0** (No Schedule) | Both apps save it that way. Store a changed `every` as the number it reads as: `" 0 "` → `0`, `"30"` → `30`. An `every` left as stored ("2 weeks", null) is kept as it is |
| `note` (when changed) at most 500 characters | `"<Name> Note Can Be Up To 500 Characters"` |
| A row that isn't the stored row in its place (even a whole stored row brought from another place) can't share its name with another row | `"<Name> Is Already In The Gear List"` (renaming row 1 onto row 3's name would leave two pieces sharing one set of ✓ entries) |

## 2. `script.reptile_update`: more text caps (changed fields only)

| Field | Max | Refusal |
|---|---|---|
| `lineage` | 200 | `"Lineage Can Be Up To 200 Characters"` |
| `encType`, `encSize` | 80 | `"Enclosure Type Can Be Up To 80 Characters"`, `"Enclosure Size Can Be Up To 80 Characters"` |
| `sireName` | 80 | `"Sire Can Be Up To 80 Characters"` |
| `bulbs` rows: `brand` / `name` (when changed) | 40 / 60 | `"Bulb Brand Can Be Up To 40 Characters"`, `"Bulb Name Can Be Up To 60 Characters"` |
| `careOwn` rows: `name` (when changed) | 40 | `"Own Care Item Name Can Be Up To 40 Characters"` |

## 3. `script.reptile_log`: caps and references

| Field | Rule | Refusal |
|---|---|---|
| `prey`, `buyer` | at most 80 characters | `"Prey Can Be Up To 80 Characters"`, `"Buyer Can Be Up To 80 Characters"` |
| `cat` (expense / sale category) | at most 40 characters | `"Category Can Be Up To 40 Characters"` |
| any other `extra` key | a plain field name (a letter or `_`, then letters, digits or `_`, up to 40), and a text value at most 500 characters | `"Extra Field <key>: Use A Plain Field Name"`, `"<key> Can Be Up To 500 Characters"` |
| `extra.mateId` | an animal with that id is in `todo.reptiles` | `"No Animal With That mateId"` |
| type `bulb` with `extra.bulb` | the animal has a bulb with that id | `"<Animal> Has No Bulb <id>"` |
| type `gear` | `what` names a piece in the animal's `gear` (case, accents and outer spaces ignored) | `"<What> Isn't In <Animal>'s Gear"` |

Left as it is: `guide` is still only capped at 80 (the scripts don't have the care guide to check an id against).

## 4. Check

After saving, run these and show me each result:
1. `reptile_update` Rex with a gear list where two rows' names and rows are swapped (each row exactly as stored) → ok.
2. `reptile_update` Rex adding `{name: "Cork Hide", every: "   "}` → ok, stored `every: 0`.
3. `reptile_log` `{type: "gear", animal: "Rex", what: "No Such Gear"}` → refused "No Such Gear Isn't In Rex's Gear".
4. `reptile_log` `{type: "pair", animal: "<a female>", extra: {mateId: "nobody"}}` → refused "No Animal With That mateId".
5. `reptile_update` Rex `{lineage: <300 characters>}` → refused "Lineage Can Be Up To 200 Characters".
Then put back anything the checks changed.

# For the Home Assistant chat: `script.reptile_update` and `script.reptile_log`, R10 corrections (27 Dec 2026)

Paste this into the Home Assistant chat **after** the R9 prompt (docs/playbook/ha-prompt-2026-12-27-r9-corkbark.md). The
apps' copy of the scripts and its tests: `app/www/reptilelogic.js`, `test/test3501.js`, `test/test3503.js`,
`test/test3504.js` (branch `claude/r10-corkbark`).

Three R9 checks refused saves they shouldn't. The rule they break: **a value already stored, sent back as it is, never
blocks a save; only newly typed text is capped.** Nothing here renames or removes a script, list or field.

---

Please update `script.reptile_log` and `script.reptile_update` (Reptile Room) again. Read both scripts first and show me
the parts you'll change. Use the config tools, never edit `.storage`. Same rules as R6 to R9. Nothing else changes.

## 1. `script.reptile_log`: a stored Prey over 80 still logs

The R9 cap "`prey` at most 80 characters" (also `buyer` 80, `cat` 40) now applies only to **new** text. Skip the cap when
the value is exactly (same characters) one of these:
- the animal's own stored `prey`;
- a `prey`, `buyer` or `cat` already stored on one of that animal's entries in `todo.reptile_log`.

So ✓ Fed on an animal whose Prey was typed long on the dashboard logs, with the prey kept as stored. A new 81-character
prey is still refused `"Prey Can Be Up To 80 Characters"`.

## 2. `script.reptile_log`: bulb ids compared as text

For type `bulb` with `extra.bulb`: the animal has the bulb when a stored bulb's `id`, **as text**, equals `extra.bulb` as
text. A bulb stored `{id: 7}` matches `extra.bulb` `"7"` and `7`. Otherwise still `"<Animal> Has No Bulb <id>"`.

## 3. `script.reptile_update`: gear renamed in a chain

R9 said "compare a gear row with the stored row of the same name when there is one, else the stored row in the same
place". Add: use the stored row of the same name **only when that stored row's own place is also moving**, meaning the
row now in that place is blank, not an object, or has a name some stored row already has (a swap or rotation). When the
row now in that place has a **new** name (row 1 Thermostat → Thermostat 2, row 3 Cork Hide → Thermostat), compare each row
with the stored row in its own place. Each piece then keeps its own Every, Last and note, and a value left as stored on
it (a 600-character note, Every "2 weeks") isn't checked again. The "`<Name> Is Already In The Gear List`" check is unchanged.

## 4. Check

After saving, run these and show me each result:
1. `reptile_log` `{type: "feed", animal: "Rex", prey: <Rex's stored prey>}` after setting Rex's prey to 100 characters → ok.
2. The same with a new 81-character prey → refused "Prey Can Be Up To 80 Characters".
3. `reptile_log` `{type: "bulb", animal: "Rex", what: "T5 UVB", extra: {bulb: "7"}}` with Rex's bulb stored `{id: 7, …}` → ok.
4. `reptile_update` Rex with gear `[Thermostat row renamed "Thermostat 2", UVB row as stored, Cork Hide row renamed
   "Thermostat"]` (each row otherwise as stored) → ok, stored exactly as sent.
5. `reptile_update` Rex with rows 1 and 2 swapped (each exactly as stored) → ok.
Then put back anything the checks changed.

(Corkbark's Make Animals and Hand Over Records now cut a long father's name, lineage and own care name themselves and say
so, so the scripts' `sireName` 80, `lineage` 200 and own care name 40 caps stay as they are.)

# For the Home Assistant chat: `script.reptile_update` and `script.reptile_log`, R8 corrections and more junk (27 Dec 2026)

Paste this into the Home Assistant chat **after** the R7 prompt (docs/playbook/ha-prompt-2026-12-27-r7-corkbark.md). The
R7 file was corrected in place for the two refusals below (the gear Every rule and the dayStart / dayEnd targets), so if
R7 has **not** been applied yet, apply the corrected R7 file and then this one. If R7 **is** already live, part 1 here
undoes its two wrong refusals. The apps' copy of the scripts and its test: `app/www/reptilelogic.js`, `test/test3380.js`
(branch `claude/r8-corkbark`).

---

Please update `script.reptile_update` and `script.reptile_log` (Reptile Room) again. Read both scripts first and show me
the parts you'll change. Use the config tools, never edit `.storage`. Same rules as R6 / R7: "changed" means a field (or a
row in a list, or a key in an object) whose value differs from what the animal has now; a value left as it was saved is
never checked. Refuse on the first bad value as `{ok: false, error: "<text>"}` and write nothing. Nothing else changes.

## 1. Two R7 checks that refuse good values (release blockers: fix these first)

| Field | What R7 said | Correct rule |
|---|---|---|
| `gear` rows, `every` | whole, 1 to 3,650 | whole, **0** to 3,650. 0 (or blank / missing) is **No Schedule**: both apps save a gear piece with Replace Every left blank as `every: 0`. Refusal text: `"<Name> Every Must Be 0 (No Schedule) To 3,650"`, `"<Name> Every Can't Be Negative"` |
| `tgt` keys | only tDay, tNight, bask, water, rhDay, rhNight | also **dayStart** and **dayEnd** (Lights On / Lights Off; the Reptiles dashboard card writes them): a whole hour 0 to 23, stored as a number. Refusals: `"Lights On Must Be An Hour From 0 To 23"`, `"Lights Off Must Be An Hour From 0 To 23"`; the unknown-key text becomes `"Unknown Target <key>: Use tDay, tNight, bask, water, rhDay, rhNight, dayStart Or dayEnd"` |

## 2. `script.reptile_update`: more that must be refused (changed fields only)

| Field | Rule | Refusal |
|---|---|---|
| name 60, species 80, morph 120, hets 120, prey 80, enclosure 120, source 120, notes 2,000, tempDay / tempNight / humidity 60, guide 80 (characters) | text (or a number) no longer than that | `"<Label> Can Be Up To <n> Characters"` (labels: Name, Species, Morph, Hets, Prey, Enclosure, Breeder / Source, Notes, Day Temps, Night Temps, Humidity, Guide); `"<Label> Must Be Text"` |
| `stage` | baby, juv or adult, any case and outer spaces ignored; "Hatchling" is read as baby and "Juvenile" as juv. **Store the key**. Blank clears it | `"Life Stage Must Be baby, juv Or adult"` |
| `group` | snake, lizard, amphibian, turtle or other | `"Type Must Be snake, lizard, amphibian, turtle Or other"` |
| `gear` rows (new or changed) | `name` at most 60 characters; `kind` (when given and changed) uvb, heat or other; the row's name (case, accents and outer spaces ignored) not already used by another row in the list | `"Gear: A Name Can Be Up To 60 Characters"`, `"<Name> Kind Must Be uvb, heat Or other"`, `"<Name> Is Already In The Gear List"` |
| `forSale` | `platform` (when changed) at most 80 characters, `note` at most 140 | `"For Sale Platform Can Be Up To 80 Characters"`, `"For Sale Note Can Be Up To 140 Characters"` |
| `bulbs` rows (new or changed) | `kind` (when given and changed) uvb or heat; `type` (when given and changed) t5, t8, compact or mvb; a list that grows past 4 bulbs | `"Bulb Kind Must Be uvb Or heat"`, `"Bulb Type Must Be t5, t8, compact Or mvb"`, `"Bulbs: Up To 4 Per Animal"` |

## 3. `script.reptile_log`: more that must be refused

| Field | Rule | Refusal |
|---|---|---|
| `note` 2,000, `what` 120, `extra.parasite` 120, `extra.method` 80, `extra.incName` 80 (characters) | text no longer than that | `"Note Can Be Up To 2,000 Characters"` (and What, Parasite, Method, Incubator) |
| `extra.dust` | plain, cal, d3 or multi | `"Dusting Must Be plain, cal, d3 Or multi"` |
| `extra.fecal` | neg, pos or pending | `"Fecal Must Be neg, pos Or pending"` |
| brum `extra.phase` | start or end | `"Brumation Must Be start Or end"` |
| med, dose, move | `what` given (not only spaces) | `"Medication: Give The Medicine (what)"`, `"Dose Given: Give The Medicine (what)"`, `"Moved: Give The New Enclosure (what)"` |
| pair, lock | `what` or `extra.mateId` given | `"Paired: Give Who With (what or mateId)"`, `"Lock: Give Who With (what or mateId)"` |

Not refused on purpose (the apps' copy doesn't either): a gear or bulb entry for a piece the animal doesn't list now (Edit
Entry on an old entry after a rename must still save), a `mateId` of an animal not on this list (Hand Over carries ids of
animals from another phone), and a guide id (the scripts don't have the care guide).

## Check it

| Call | Expected |
|---|---|
| reptile_update `changes: {gear: [{name: "Cork Hide", every: 0}]}` | ok, a No Schedule row |
| reptile_update `changes: {gear: [{name: "Cork Hide", every: 4000}]}` | refused, "Cork Hide Every Must Be 0 (No Schedule) To 3,650" |
| reptile_update `changes: {tgt: {dayStart: 7, dayEnd: 19}}` | ok, stored 7 and 19 |
| reptile_update `changes: {tgt: {dayStart: 24}}` | refused, "Lights On Must Be An Hour From 0 To 23" |
| reptile_update `changes: {name: "<61 letters>"}` | refused, "Name Can Be Up To 60 Characters" |
| reptile_update `changes: {stage: "Juvenile"}` | ok, stored `juv` |
| reptile_update `changes: {stage: "<b>x</b>"}` | refused, "Life Stage Must Be baby, juv Or adult" |
| reptile_update on Rex (gear Thermostat) `changes: {gear: [<Rex's rows>, {name: "thermostat"}]}` | refused, "thermostat Is Already In The Gear List" |
| reptile_update `changes: {bulbs: [{kind: "uvb", type: "zzz"}]}` | refused, "Bulb Type Must Be t5, t8, compact Or mvb" |
| reptile_log feed `extra: {dust: "bogus"}` | refused, "Dusting Must Be plain, cal, d3 Or multi" |
| reptile_log move with no `what` | refused, "Moved: Give The New Enclosure (what)" |
| reptile_log note of 50,000 characters | refused, "Note Can Be Up To 2,000 Characters" |
| reptile_update on an animal whose notes are already 3,000 characters, `changes: {notes: <the same text>}` | ok (unchanged, not checked) |

Then tell me what you changed, in one or two lines.

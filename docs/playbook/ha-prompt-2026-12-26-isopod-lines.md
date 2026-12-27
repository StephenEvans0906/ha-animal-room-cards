# Paste-able prompt for Stephen's Home Assistant chat: Keep Lines Pure in `script.isopod_log` and `script.isopod_add`

Written 26 Dec 2026 by the R5 leaf-lines helper (branch `claude/r5-leaf-lines`, no Home Assistant access). It **replaces
the earlier prompt** (25 Dec, "unpaired Split / Arrived and the backdated Count Update"): parts 1 and 2 below are that
prompt again, so run this one whether or not the earlier one was done. Paste everything under the line.

---

Make the real `script.isopod_log` and `script.isopod_add` on Home Assistant do exactly what their JavaScript copies in the
repo do (Duet R5 blockers 2 and 3, finding 12). Stephen's rule: two lines or two species are never in one bin, and a bin's
log is never shared. The JavaScript is the spec: `isoLog`, `buyCheck`, `splitNameCheck`, `binKey` / `sameLine`, `nameWords`,
`ownWords`, `PLAIN_WORDS`, `twoNames`, `isMixed` in `app/www/isopodlogic.js`, and `isopodAdd` in `apps/isopod/src/isoscripts.js`
(branch `claude/r5-leaf-lines`, or main once it is merged). Every error text below must match word for word.

**Before you change anything:** save both scripts as they are now to `docs/playbook/backups/isopod_log-2026-12-26.yaml`
and `docs/playbook/backups/isopod_add-2026-12-26.yaml` (JSON from `ha_config_get_script`, with a first comment line
saying what it is and how to restore, like the other backups). Use `ha_config_set_script`; never edit `.storage`.

In `isopod_log`, fetch `todo.isopod_log` (needs_action and completed) next to the existing `todo.isopods` fetch, parse each
item's description as JSON, and keep only `type == "event"`. Run the checks in this order, after "No bin named …" and before
anything is written; each refusal returns `{ok: false, error}` and saves nothing.

1. **Unpaired (from the earlier prompt):** a `Split` or `Split In` with a blank `pair` → "A split is made in the app or on
   the dashboard, where the line check runs: open the colony and use Split". An `Arrived` with a blank `pair` → "An Arrived
   needs its order: mark the order Arrived on the colony".
2. **Backdated Count Update (from the earlier prompt):** a `Count Update` with a quantity, not dated before the bin's
   `added`, whose bin has later count-changing entries in the log (`Count Update`, `Sold`, `Traded`, `Loss`, `Bought`,
   `Split`, `Split In`, `Arrived` on that bin with a `sortKey` above this entry's `sort_key`, leaving out Count Updates dated
   before `added`): start from the typed count and apply each later entry in `sortKey` order as `IsoLogic.step` does (a
   Count Update with a quantity sets it; Sold / Traded / Loss take a whole quantity off, never below 0, nothing when the
   count isn't known; a Bought adds only when it has no `noCount` and its `fx` has `count`; Split In / Arrived add and Split
   takes off only when `fx` has `count`). Save that as the count (a number, or the text with `countNote` when it has none),
   drop `countNote` otherwise, and save `countBase: {n: typed number or null, text: typed text when there is no number else
   "", at: sort_key, seen: [the new entry's id]}`. With no later entries, nothing changes from today's behaviour.
3. **Split In needs its real Split:** find the event with `event == "Split"`, the same `pair`, on another bin.
   - none → "A Split In comes only with its Split: open the other colony and use Split"
   - a `Split In` with that `pair` already in the log → "That split is already counted in"
   - its `qty` isn't this quantity (compare as numbers / text the way HA stores them) → "A Split In moves as many as its
     Split (N)" with N its `qty` (0 when it has none)
   - **Mixed Bin (Cleanup Crew, Stephen 26 Dec 2026):** a bin whose JSON has `mixed: true`. If the Split's bin is Mixed
     and this bin isn't → "<Split's bin> is a Mixed Bin, so its animals go only into another Mixed Bin". If this bin is
     Mixed, it takes the split whatever its species (the three checks above still apply), and the next check is skipped.
   - then the Split's bin (look it up in `todo.isopods` by name) and this bin must be the same species and line
     (`sameLine`): springtail on both or neither (`kind == "springtail"`); if both have a `guide`, the same `guide`;
     otherwise no two different scientific names (the first `Genus species` in `care.name`, lower case) and the same
     species name (the name without a trailing " #n", and without a trailing "(…)" unless the brackets hold only digits;
     lower case, spaces squeezed); and the same Line (`line`, else that "(…)" part; lower case, a leading "line " dropped,
     spaces squeezed; both empty is the same). **Or** this bin is new and empty (its `count` has no number and the log has
     no entry on it except an `Added` with no quantity) and its name passes `splitNameCheck` against the Split's bin (step 5
     words). Otherwise → "<Split's bin> and <this bin> aren't the same species and line, so one can't be split into the
     other".
4. **Arrived needs its open order:** the event whose `id` is the `pair` must be a `Bought` on this same bin with `order ==
   "open"`, and no `Arrived` with that `pair` may be in the log yet. Otherwise → "An Arrived needs an open order on this
   colony: mark the order Arrived on the colony".
5. **Bought into a bin (Stephen, 26 Dec 2026):** when there is a bin that isn't Mixed (`mixed: true` takes any What),
   the category is blank or `Isopods` and `what` isn't blank (orders, `no_count` and quantity-less ones too):
   - *words* of a text: lower case; remove "mixed size" / "mixed sizes"; every run of characters that isn't a–z or 0–9
     becomes a space; split; a word longer than 4 letters ending in "ies" ends in "y" instead; else a word longer than 3
     ending in "s" (not "ss") loses the "s".
   - *plain words*: isopod springtail starter culture colony restock more extra adult juvenile juvy juv mancae manca baby
     young breeder breeding group sub subadult size add on addon the of from for pack lot count ct pc piece live new sp spp
     bin tub box one two three four five six seven eight nine ten.
   - *the bin's own words*: the words of its name without " #n", its Line (`line`, else the name's "(…)" part unless it is
     only digits), `gen`, `care.name`, and `guide` with "-" as spaces; plus "line" when it has a Line.
   - another bin (not this one) whose words (name without " #n"), or its species name's words, equal the What's words, and
     whose species name differs from this bin's → refuse (message below).
   - any What word that isn't plain, isn't all digits and isn't one of the bin's own → "<what> isn't <bin>'s species, morph
     or line, so it can't go into that bin: add it as its own bin".
   - the bin has a Line, the What has at least one word that isn't plain or digits, and not every word of the Line (other
     than "line") is among them → "<bin> is <its Line as saved>, and <what> doesn't say that line: write the line in what,
     or add it as its own bin".
   (So "Dairy Cow Line B" into a Line A bin, "Orange Dairy Cow", "Dairy Cow F2" into a bin with no Generation, "Cubaris",
   "Panda King", "rubber duckies" into a Dairy Cow bin are refused; "Dairy Cow", "Dairy Cows", "Starter Culture",
   "Culture", "Isopods", "Restock" are fine, and into a Line A bin "Dairy Cow Line A" is fine but "Dairy Cow" is not.)
6. Change the `pair` field's description to "Set only by the Isopods page and the app (the two halves of a Split, an order
   and its arrival). Never fill it in yourself." and add one line to `script.isopod_assistant`'s prompt: "Never invent a
   pair, and never log a Bought of one species into another species' bin: a new species or line gets its own bin
   (isopod_add first)."
7. **`isopod_add`:** add an optional boolean field `mixed` ("Mixed Bin (Cleanup Crew)": "Optional: true = a bin that takes
   any species; its animals never go back into a pure bin."). When it is true (true, "true", "on", 1, "1"), save `mixed:
   true` on the new bin and skip the name rule below. Otherwise, after the blank-name check, refuse a name with two lines or species in it, exactly as `twoNames` does
   (its regular expressions can be copied as they are: the "(…)" part checked with `twoLines`, the rest with the second
   pattern, case ignored, plus the case-sensitive `[A-Z\d]x[A-Z\d]` one) → "A bin holds one line: give each line or species
   its own bin." ("Dairy Cow (Line A x Line B)", "Rubber Ducky / Dairy Cow", "Mixed Isopods", "Cubaris Mix", "Line A;
   Line B" refused; "T+ Albino" and "Colony 3 (2)" fine.)

(An Arrived on a Mixed bin follows step 4 as it is. The Mixed Bin switch, turning it off, the Available List and the
waitlist are the card's and the app's; nothing else changes on Home Assistant. The dashboard card sets `mixed` itself
after an `isopod_add` that didn't save it, so the switch works before this change too.)

**Check it:** with a throwaway bin pair on Home Assistant (archived, notes "temporary test record, safe to delete"), run
each case of `test/test3001.js` and `test/test3007.js` against the real scripts and compare the `{ok, error}` and the bin's count with what
`node test/test3001.js` expects; then record them in `test/test258.js` as a new section 2d (as 2c was recorded on 25 Dec),
delete the throwaway records, and save the new scripts as `…-after-R5.yaml` backups. Add a DECISIONS.md line ("script.isopod_log
and isopod_add now match isoLog: Keep Lines Pure, Duet R5") with the undo (restore the 2026-12-26 backups). Tell Stephen
in one line when it's live.

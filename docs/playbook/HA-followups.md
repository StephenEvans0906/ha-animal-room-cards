# Home Assistant follow-ups for the Reptile and Isopod pages

Written 2026-12-24 by the Reptile / Isopod follow-up helper (no Home Assistant access in that session).
These are changes that live in Home Assistant, not in this repo, left over from the Reptile (R0–R10) and Isopod (I1–I9)
playbooks. Each one is for Stephen's Home Assistant chat to do with ha-mcp. Before each script change, save the
current version to `docs/playbook/backups/<script>-<date>-before-followups.yaml` (as the playbooks did) and note
the config hash before and after in `docs/playbook/DECISIONS.md`.

Nothing here is urgent: the cards work without them. What each one fixes is said under it.

## 1. `script.page_settings_update`: whitelist the new section and label keys

**Why:** the Ask box can only hide, move or rename what this script's whitelist lists for each page. The playbooks added
sections and buttons that aren't in it yet, so "hide the supplies section" or "rename the Animal button" is refused today.
Only add keys; don't remove or rename any (AGENTS.md rule 2).

Read the script first (`ha_config_get_script` with `script_id: page_settings_update`) and find the per-page lists.
Then add exactly these keys, keeping whatever the lists already have:

| Page (`page`) | List | Add these keys | From |
|---|---|---|---|
| `reptile` | sections (`hide` / `order`) | `care`, `supplies` | R8 (🌿 Care), R9 (📦 Supplies) |
| `reptile` | labels | `addanimal`, `care`, `supplies` | R4 (`➕ Animal` button), R8, R9 section headings |
| `isopod` | sections (`hide` / `order`) | `supplies` | I8 (📦 Supplies) |

For checking: these are every key the cards read today (2026-12-24). Anything listed here and missing from the script
can't be changed from the Ask box.

- **Reptiles** sections: `feedlist`, `care`, `animals`, `freezer`, `supplies`, `spending`, `archived`.
  Labels: `title`, `subtitle`, `purchase`, `sale`, `send`, `addanimal`, `feedlist`, `care`, `freezer`, `supplies`.
  Tile fields: `alerts`, `lastfed`, `sensor`, `species`, `status`.
- **Isopods** sections: `bins`, `money`, `supplies`, `archived`.
  Labels: `title`, `subtitle`, `purchase`, `sale`, `send`, `tendall`, `add`.
  Tile fields: `care`, `count`, `flags`, `status`.

The cards now show hidden sections by name ("Hidden: Colonies, Money. Ask the box to show them."), so the names
people see are: Reptiles `feedlist` = Feeding, `spending` = Money; Isopods `bins` = Colonies; the rest are the key with a
capital. If the assistant's prompt (in `script.reptile_assistant` / `script.isopod_assistant`) describes the
section keys, it can mention these names too, so "show the colonies" maps to `bins`.

**Check:** ask the Isopod box "hide the supplies section". The page should show "Hidden: Supplies. Ask the box to show
them." and the ↩️ Undo link. Then ask it to show it again. Same on Reptiles with "hide the care section".

## 2. `script.isopod_assistant`: tell Gemini about the newer events

**Why:** `script.isopod_log` accepts these events (its `event` options, read from the 2026-12-23 backup
`isopod_log-2026-12-23-after-I8.yaml`):

> Misted & Fed, Protein, Calcium, Count Update, Sold, Bought, Traded, Mancae Spotted, Mold / Mites, Problem Cleared,
> Split, Loss, Note, **Litter / Substrate Top-Up**, **Split In**, **Arrived**, **Treatment**

The four in bold were added in I6 and I8. The assistant's prompt was written before them (DECISIONS I6: "`script.isopod_assistant`
doesn't list it yet, so voice can't log a top-up"), so by voice or the Ask box today:
- "topped up the litter in the Dairy Cows" is logged as a Note (or refused), and the bin's Top-Up date doesn't move;
- "split 20 Dairy Cows into a new bin" can't be logged as a linked Split / Split In pair;
- "started a 7 day treatment on the Rubber Duckies" is logged as a Note.

**Change:** read the script, find where it lists the events it may use (the prompt text and any allowed-values list
or check it runs before calling `isopod_log`), and add the new ones with one line each:

- `Litter / Substrate Top-Up`: fresh leaf litter or substrate added to a bin. Saves the bin's top-up date. Optional `note` (what was added).
- `Treatment`: a treatment course started (mites, mold, etc.). `quantity` = number of days; `note` = what was used. Changes nothing else on the bin.
- `Split`: isopods moved out of a bin into another; `quantity` = how many. Always log a matching `Split In` on the other bin
  with the same `pair` value (any short id, e.g. `split-<timestamp>`), `note` "To <other bin>" / "From <bin>". If the other
  bin doesn't exist yet, call `isopod_add` for it first. If the pair can't be done safely, have it answer that the
  split should be logged on the page (the card does both halves and undoes them together).
- `Arrived`: leave it to the page (it closes an online order: `pair` = the order entry's id). The assistant should answer
  "Mark it Arrived on the page" rather than guess the order id.

Keep everything else as it is. The card already shows whatever the assistant logged (`done` / `failed` lines and a
"✅ Logged N things" toast), so nothing changes in the repo for this.

**Check:** in the Isopod Ask box, "topped up the substrate in <a test bin> today". The answer should list
"Litter / Substrate Top-Up", and that bin's popup should show Litter / Substrate with today's date. Remove the entry
afterwards (tap twice ✕ in Recent: the card puts the old date back).

## 3. `script.reptile_assistant`: check it knows care, gear and supplies (read-only check first)

**Why:** R8 added log types `care` (Misted, Water Changed, …; `extra.care` = the schedule key) and `gear`
(`what` = the bulb or heater name, `act` = Bulb Changed / Replaced / Done), sent through `script.reptile_log`'s `extra`
field (R5). R9 added `todo.reptile_supplies`. The playbook didn't record whether the assistant's prompt was updated.
Read `script.reptile_assistant` and check whether it can log "misted Gus" as `type: care, what: Misted, extra: {care: mist}`
and "changed Gus's UVB bulb" as `type: gear`. If not, add one line for each to its prompt, the same way as the Isopod
change above. Supplies are written by the card directly (no script), so the assistant doesn't need them unless Stephen
wants "used a tub of calcium" by voice; leave that out unless asked.

**Check:** "misted Gus" in the Reptile Ask box; Gus's popup → Care should show Misting done today. Remove the entry after.

## 4. Feeder sizes have no form on the card

Not a script change, just so the Home Assistant chat knows: the Reptile card has no way to add a feeder size to
`todo.reptile_freezer` (sizes come from Home Assistant). With none, the card now says "No Feeder Sizes Yet. Sizes are
added to the Reptile Freezer list in Home Assistant." If Stephen wants a new size, add it with ha-mcp as an item whose
summary is the name and whose description is JSON `{"id": "<lowercase, no spaces>", "name": "<Name>", "source": "shop" or "order", "vendor": "", "unitCost": null}`
(the fields the card reads: id, name, source, vendor, unitCost, nextItem, bag, low). A form for this on the card is a
possible later job.

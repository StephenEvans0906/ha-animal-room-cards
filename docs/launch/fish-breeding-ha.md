# Fish breeding: what Home Assistant sees (for Stephen's HA chat)

Siphon's new Breeding view (tank page → Livestock → Breeding, and Tanks ⋮ → Breeding) logs two new kinds of
`todo.fish_log` entry and marks one kind of Move. **Nothing in Home Assistant has to change**: they are ordinary
`fish_log` items, synced like every other entry. This note is only so the HA side knows what they are. Don't edit HA
for this.

## The entries

| Kind (`type`) | Summary as HA lists it | Fields | Changes a count? |
|---|---|---|---|
| `spawn` (new) | `2026-12-11 · Rack 1 · Spawn · Cherry Shrimp · 25` | `what` (the animal, capitalized), `count` = eggs, only when known | No |
| `fry` (new) | `2026-12-12 · Rack 1 · Fry Seen · Cherry Shrimp · 9` | `what`, `count` = fry seen, only when known | No |
| `berried` (as before) | `2026-12-10 · Rack 1 · Berried · Cherry Shrimp · 2` | the app now also saves `what` (which animals); `count` = berried females | No |
| Move with `fry: true` | `… · Moved Out · Cherry Shrimp · 5` and `… · Moved In · …` | both halves of a Move Livestock (`loss` move `out`, `added` move `in`) carry `fry: true` | Yes, as any Move |

Births are still `birth` entries (they add to the row, as before). No `fx`, `row` or `rid` on `spawn` / `fry` /
`berried`: they never touch a livestock number, so `fish_recount`, `fish_log_remove` and `fish_edit` handle them
like a Note. Every entry keeps the sync contract (stable `id`, `updated`, `v`, no nulls).

## What the dashboard shows

- **This build's dashboard card** (any commit from this branch on): Recent, Search, Export and the Tank Journal name
  them "Spawn" and "Fry Seen". Its Log Something list, its Berried form (the one Berried Females Seen box) and Edit
  Entry's kinds are unchanged (test510 holds every dashboard screen; test1425 checks these); an existing Spawn or Fry
  Seen entry keeps its own kind in Edit Entry. The shrimp status line counts Fry Seen as young seen ("Breeding
  (Berried/Young …)"). The Breeding view itself is app only.
- **An older dashboard card** (the CDN pin before this merge): the entries still list, with the raw kind ("spawn",
  "fry") where the newer card says Spawn / Fry Seen, and counts are the same (test1425 renders main's card with
  them when the checkout has it). Nothing breaks; updating the resource pin just gives them their names.

## HA scripts

- `script.fish_log` (HA's own, used by the dashboard's Log Something) doesn't need to accept `spawn` / `fry`: the
  dashboard never offers them. If a voice intent ever logs them, the script would store them like any other kind;
  the summary would read "Spawn" only if HA's label map gets the two words (`spawn: Spawn`, `fry: Fry Seen`). Optional.
- `script.fish_move` (HA's) doesn't know `fry: true`; only the app's Move Fry sends it, and the app runs its own
  move rules (`app/www/fishlogic.js`). A Move made on the dashboard is never marked as fry, which is right.

## If the HA chat wants to show breeding on the dashboard later

The rules are in `app/www/breeding.js` (`ARC.BREED`, pure functions: `episode`, `rowFacts`, `growth`) and
`FishLogic.rowHistory(tank, logs, row)` (in the bundle). The hatch window comes from the species guide's
`brood: [min, max]` (days) and `broodTyp` when a species has them, else a general dwarf shrimp default of 21–35 days
(about 30), shown as "About".

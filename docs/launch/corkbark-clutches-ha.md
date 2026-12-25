# Corkbark breeding and Home Assistant (test1430–1436)

Corkbark's breeding records are ordinary items in the lists the owner-only sync already carries, so **no Home Assistant
script, list or dashboard change is needed**. Nothing here was changed in Home Assistant.

## What the app writes
All on the mother (`animalId`), in `todo.reptile_log`:

| type | fields |
|---|---|
| `pair`, `lock`, `ovul`, `preshed`, `gravid` | `mateId?` (the male's id), `what?` (his name) |
| `clutch` | `count` (eggs laid), `good?`, `slugs?`, `mateId?`, `what?` (father), `incName?`, `incF?` (°F), `incRh?` (%), `method?`, `expect?` (YYYY-MM-DD) |
| `birth` | `count` (born alive), `still?`, `slugs?`, `mateId?`, `what?` |
| `candle` | `clutchId`, `good`, `slugs` |
| `eggloss`, `hatch` | `clutchId`, `count` |

Hatchlings made into animals (`todo.reptiles`) carry `clutchId`, `dam`, `sire` (or `sireName`), `hatched`, `hatchNo`,
`lineage`, `source: "Own Breeding"`.

## How the dashboard card shows them today (unchanged card)
- The animal popup's Breeding block lists `pair` ("Paired With Rex") and `clutch` ("Clutch: 8 Eggs · Rex"; the father's
  name sits in `what`, which the card shows after the count).
- The other new kinds show in the card's log with its fallback label: the type title-cased ("Lock", "Ovul", "Preshed",
  "Gravid", "Birth", "Candle", "Eggloss"). The card's Edit Entry keeps every breeding field (`{...old}`; test1435).

## Optional, later (not done)
If Stephen wants nicer dashboard labels: add to `R_LABEL` in `cards/reptile-room-card.js`
`lock: "Lock Observed", ovul: "Ovulation", preshed: "Pre-lay Shed", gravid: "Gravid", birth: "Live Birth", candle: "Candled", eggloss: "Egg Loss", hatch: "Hatched"`,
then rebuild `dist/` and refresh the test510-style snapshots. `script.reptile_log` already accepts any `type` plus fields, so
voice logging would need no change either.

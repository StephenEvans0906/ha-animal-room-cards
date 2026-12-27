# For the Home Assistant chat: what `script.fish_tank_update` and `script.fish_log` must refuse, and keep (R8, 27 Dec 2026)

Paste this into the Home Assistant chat **after** the R7 Siphon prompt (docs/playbook/ha-prompt-2026-12-27-r7-siphon.md)
has been applied. It brings the live scripts in line with the apps' copy of them again (`app/www/fishlogic.js`, branch
`claude/r8-siphon`, test3390-test3392).

---

Please update `script.fish_tank_update` and `script.fish_log` (Fish Room) again. These still get through and are
stored, though the Fish Room card can't read them: Seasonal Schedules (`seasons`) with month 13 or "abc", an interval of
-3, or a key in another case ("gear:Winter Filter"); Away Dates (`away`) trips from "abc" to "12/26"; and a dose unit
"🐟". Same rules as before: refuse on the first bad value, naming the field and the fix, as `{ok: false, error: "<text>"}`,
and write nothing. Nothing else changes. Read both scripts first and show me the parts you'll change. Use the config
tools, never edit `.storage`.

"Changed" means as in R6 / R7: a rule (a key of `seasons`), a trip (by its whole value) or a row whose value differs from
what the tank has now. A value left as it was saved is never checked, so an Undo can put an older shape back.

## `script.fish_tank_update`

| Field | Rule | Refusal |
|---|---|---|
| `seasons` | null or "" clears it (not checked). Otherwise an object | `"Seasons Must Be A Set Of Rules (Like {\"wc\": {\"on\": [4, 5, 6]}})"` |
| `seasons` keys (each changed key) | `wc`, `feed`, `test`, `top`, or `gear:<key>` / `dose:<key>`, where `<key>` is the card's name key of the piece or product: lower case, every run of characters that aren't letters or digits made one space, no spaces at either end, and each word longer than 3 letters that ends in "ies" ending in "y" instead, or one that ends in "s" (not "ss") without it ("Winter Filters" → `winter filter`, "Easy-Green" → `easy green`) | `"Season Key \"<key>\" Must Be wc, feed, test, top, gear:<name> Or dose:<name>"`; a gear / dose key in another form: `"Season Key \"gear:Winter Filters\" Should Be \"gear:winter filter\""` |
| `seasons` rule (each changed key; null removes that rule) | an object. `on` (when given): a list of 1 or more whole months 1 to 12 (numbers, or text that is one: "4"). `alt` (when given and not null): an object with `m`, months as `on`, and `every`, whole days 1 to 3,650 | `"Season Rule For <key> Must Be {on: [Months], alt: {m: [Months], every: Days}}"`, `"Months For <key> Must Be 1 To 12"`, `"Every (Days) For <key> Must Be 1 To 3,650"` |
| `away` | null clears it. Otherwise a list | `"Away Must Be A List Of Trips"` |
| `away` trips (each new or changed one) | an object with an `id`; `from` and `to` real dates written `YYYY-MM-DD`, `to` not before `from`; `room` (when given) true or false; `note` (when given and changed) text up to 140 characters. (Each tank keeps its own copy: `{id, from, to, note?, room?}`) | `"Each Trip Needs An Id"`, `"A Trip's From And To Must Be Dates (YYYY-MM-DD)"`, `"A Trip's Back Date Is Before Its Leave Date"`, `"A Trip's Room Must Be True Or False"`, `"A Trip's Note Can Be Up To 140 Characters"` |
| `doses` rows (new or changed): `unit` | when given and changed: a word, a letter first, then letters, digits, spaces, `_ / . -`, up to 20 ("mL", "drops", an older "scoop") | `"Unit For <Product> Must Be A Word (Like mL Or Drops)"` |

### Renames (the apps send these; the Home Assistant chat never needs to)

The apps and the dashboard now run the fish rules themselves when Edit Tank renames something, so these don't go
through the live script. If the chat ever renames a Regular Dose or a piece of equipment itself, do what the apps do:

- **A Regular Dose** (a `doses` row's `what`): every Dose entry on this tank (`todo.fish_log`, `type: "dose"`, the same
  tank, `what` with the same name key as the old name) takes the new name (its `what` and its summary), and the tank's
  `seasons` rule `dose:<old key>` moves to `dose:<new key>` (unless one is already there).
- **A piece of equipment**: as before, its Filter Clean entries follow; now its `seasons` rule `gear:<old>` moves to
  `gear:<new>` too.
- **A custom water value** (a `waterParams` row with a `c_…` key): keep its `k` when only its `name` changes; its readings
  are stored under `p_<k>`.

## `script.fish_log`

| Field | Rule | Refusal |
|---|---|---|
| `extra.unit` (any type) | when given: a word, as the dose row's unit above (blank is dropped, as now) | `"Unit Must Be A Word (Like mL Or Drops)"` |

## Check it

Use a test tank (or Black Rose), and put it back afterwards:

| Call | Expected |
|---|---|
| fish_tank_update `changes: {seasons: {wc: {on: [13]}}}` | refused, "Months For wc Must Be 1 To 12" |
| fish_tank_update `changes: {seasons: {wc: {alt: {m: [12], every: -3}}}}` | refused, "Every (Days) For wc Must Be 1 To 3,650" |
| fish_tank_update `changes: {seasons: {"gear:Winter Filter": {on: [4, 5]}}}` | refused, "Season Key \"gear:Winter Filter\" Should Be \"gear:winter filter\"" |
| fish_tank_update `changes: {seasons: {"gear:winter filters": {on: [4, 5]}}}` | refused (the key is `gear:winter filter`) |
| fish_tank_update `changes: {seasons: {wc: {on: ["4", "5", "6"]}}}` | ok (months as text are fine) |
| fish_tank_update `changes: {away: [{id: "aw-x", from: "abc", to: "12/26"}]}` | refused, "A Trip's From And To Must Be Dates (YYYY-MM-DD)" |
| fish_tank_update `changes: {away: [{id: "aw-x", from: "2027-01-10", to: "2027-01-12", room: true}]}` | ok |
| fish_tank_update `changes: {doses: [{what: "Prime", amount: 2, unit: "🐟"}]}` | refused, "Unit For Prime Must Be A Word (Like mL Or Drops)" |
| fish_log `type: dose, what: Prime, extra: {amount: 2, unit: "🐟"}` | refused, "Unit Must Be A Word (Like mL Or Drops)" |
| fish_log `type: dose, what: Prime, extra: {amount: 2, unit: "mL"}` | ok |

Tell me which checks you added and paste one refusal from each table.

---

## Not for the chat (app-side, already in the build)

- The Siphon sync no longer drops text the card reads (gear Every "2 weeks", Last "12/01/2026", Water Change Every
  "every 7 days", price "$12.50", percent "30%", log dates "12/19/2026"): nothing to change on the Home Assistant side.
  Records the chat writes in those shapes stay as written.

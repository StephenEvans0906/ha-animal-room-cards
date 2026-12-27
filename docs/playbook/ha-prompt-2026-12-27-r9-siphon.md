# For the Home Assistant chat: what `script.fish_tank_update` and `script.fish_log` must refuse, and keep (R9, 27 Dec 2026)

Paste this into the Home Assistant chat **after** the R8 Siphon prompt (docs/playbook/ha-prompt-2026-12-27-r8-siphon.md)
has been applied. It brings the live scripts in line with the apps' copy of them again (`app/www/fishlogic.js`, branch
`claude/r9-siphon`, test3441).

---

Please update `script.fish_tank_update` and `script.fish_log` (Fish Room) again. These still get through and are stored,
though the Siphon app's own forms refuse them: a 3-year trip (every job reads "With The Sitter" until 2029), a trip in 1990,
400 trips, a trip id that is `{}`, two trips with one id, trips with junk fields; Seasonal Schedules months `[true]` or
`[[4]]`, an `alt.every` of `true`, a rule with extra keys; dose units saved with spaces or a newline around them (" mL ",
"mL\n"); and a Regular Dose renamed onto another dose's name. Same rules as before: refuse on the first bad value, naming
the field and the fix, as `{ok: false, error: "<text>"}`, and write nothing. Nothing else changes. Read both scripts first
and show me the parts you'll change. Use the config tools, never edit `.storage`.

"Changed" means as in R6 to R8: a rule (a key of `seasons`), a trip (by its whole value) or a row whose value differs from
what the tank has now. A value left as it was saved is never checked, so an Undo can put an older shape back. "Today" is
Home Assistant's local date (America/Phoenix).

## `script.fish_tank_update`

| Field | Rule | Refusal |
|---|---|---|
| `away` (the whole list) | no more than 20 trips (or no more than the tank has now, if it already has more) | `"Up To 20 Trips Are Kept"` |
| `away` (the whole list) | no two trips with the same `id` (after trimming), unless the tank already has them twice | `"Two Trips Have The Id \"<id>\""` |
| `away` trips (each new or changed one): `id` | text or a number, not blank, up to 40 characters (an object, a list or true is no id) | `"Each Trip Needs An Id (Up To 40 Letters Or Digits)"` |
| `away` trips: length | from `from` to `to`, both counted, up to 120 days | `"A Trip Can Be Up To 120 Days"` |
| `away` trips: `to` | not more than 365 days before today | `"That Trip Is Over A Year Ago"` |
| `away` trips: `from` | not more than 730 days after today | `"A Trip's Leave Date Must Be In The Next 2 Years"` |
| `away` trips: fields | only `id`, `from`, `to`, `note`, `room`, plus any field the trip with that id already had (older builds' fields are kept) | `"A Trip Can Only Have id, from, to, note And room (Not \"<field>\")"` |
| `seasons` rule months (`on`, `alt.m`) | each month a number, or text of digits only ("4"); `true`, `[4]` or "4.0" is no month (they used to read as 1 and 4). At most 12 | `"Months For <key> Must Be 1 To 12"` |
| `seasons` rule `alt.every` | a number, or text of digits only; `true` is no number | `"Every (Days) For <key> Must Be 1 To 3,650"` |
| `seasons` rule keys | a rule has only `on` and `alt`; `alt` has only `m` and `every` | `"A Rule For <key> Can Only Have on And alt (m, every)"` |
| `doses` rows | two rows with the same name, ignoring case ("Easy Green" / "easy green"), are refused unless the tank already has that name that many times (as livestock and equipment already are) | `"\"<Product>\" is in the dose list twice. Give each a different name."` |
| `doses` rows (new or changed): `unit` | stored trimmed (" mL " is saved as "mL"); the R8 check is on the trimmed text | — |

### Renames (the apps send these; the Home Assistant chat never needs to)

If the chat ever renames things itself, do what the apps now do:

- **A Regular Dose renamed onto a name another dose row already has** is refused by the duplicate rule above. Its Dose
  entries never move onto another dose's name, so two doses' histories never merge.
- **Two names swapped in one save** (two equipment pieces or two doses): both move at once. Each Filter Clean or Dose entry
  takes its own piece's new name, and the `seasons` rules trade places (`gear:left` ↔ `gear:right`). They never stay with
  the old names.
- **A rule already under the new name, left by a piece that is gone**: it is replaced by the renamed piece's own rule, or
  removed when the renamed piece has none. The renamed piece never takes over a stale rule.

## `script.fish_log`

| Field | Rule | Refusal |
|---|---|---|
| `extra.unit` (any type) | stored trimmed ("mL\n" is saved as "mL"); the R8 check is on the trimmed text | — |

## Check it

Use a test tank (or Black Rose), and put it back afterwards (today below is Dec 27, 2026):

| Call | Expected |
|---|---|
| fish_tank_update `changes: {away: [{id: "aw-x", from: "2027-01-01", to: "2029-12-31"}]}` | refused, "A Trip Can Be Up To 120 Days" |
| fish_tank_update `changes: {away: [{id: "aw-x", from: "1990-01-01", to: "1990-01-05"}]}` | refused, "That Trip Is Over A Year Ago" |
| fish_tank_update `changes: {away: [{id: {}, from: "2027-01-10", to: "2027-01-12"}]}` | refused, "Each Trip Needs An Id (Up To 40 Letters Or Digits)" |
| fish_tank_update `changes: {away: [{id: "x", from: "2027-01-10", to: "2027-01-12"}, {id: "x", from: "2027-02-01", to: "2027-02-03"}]}` | refused, "Two Trips Have The Id \"x\"" |
| fish_tank_update `changes: {away: [{id: "aw-x", from: "2027-01-10", to: "2027-01-12", junk: "abc"}]}` | refused (not "junk") |
| fish_tank_update `changes: {away: [{id: "aw-x", from: "2027-01-10", to: "2027-01-12", room: true}]}` | ok |
| fish_tank_update `changes: {seasons: {wc: {on: [true]}}}` | refused, "Months For wc Must Be 1 To 12" |
| fish_tank_update `changes: {seasons: {wc: {alt: {m: [12], every: true}}}}` | refused, "Every (Days) For wc Must Be 1 To 3,650" |
| fish_tank_update `changes: {seasons: {wc: {on: [4], why: "x"}}}` | refused, "A Rule For wc Can Only Have on And alt (m, every)" |
| fish_tank_update `changes: {seasons: {wc: {on: ["4", 5]}}}` | ok |
| fish_tank_update `changes: {doses: [{what: "Easy Green"}, {what: "easy green"}]}` on a tank with one Easy Green | refused, "\"easy green\" is in the dose list twice…" |
| fish_tank_update `changes: {doses: [{what: "Prime", amount: 2, unit: " mL "}]}` | ok, stored unit "mL" |
| fish_log `type: dose, what: Prime, extra: {amount: 2, unit: "mL\n"}` | ok, stored unit "mL" |

Tell me which checks you added and paste one refusal from each table.

---

## Not for the chat (app-side, already in the build)

- The Siphon sync now keeps text values only within the ranges it applies to plain numbers ("150%", "-$5", "-3 fish",
  "$20,000,000", Every "5000 days" are dropped as their numbers are). The card reads log entries the same way. Nothing to
  change on the Home Assistant side.
- On a Pet Sitter trip, Siphon now says "With The Sitter" for a job due any time up to the trip's last night away, as
  Leaflitter and Corkbark do.

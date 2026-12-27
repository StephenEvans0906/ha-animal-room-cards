# For the Home Assistant chat: more junk `script.fish_log` and `script.fish_tank_update` should refuse (R7, 27 Dec 2026)

Paste this into the Home Assistant chat. It follows `ha-prompt-2026-12-27-d9-scripts.md` and
`ha-prompt-2026-12-27-r6-siphon.md` (do those first if they aren't done yet) and makes the two scripts match the app's
copy of them (`app/www/fishlogic.js`, branch `claude/r7-siphon`, test3355).

---

Please update `script.fish_log` and `script.fish_tank_update` (Fish Room) once more. Duet's R7 check found values the
forms refuse that the scripts still store, and the card then shows nonsense ("Cleaned In 16d", a top off bigger than
the tank, two "Otos" rows after which every Edit Tank save is refused). Stephen's rule (26 Dec 2026): a value that
isn't plainly what the field holds is refused, naming the field and the fix. Nothing else about the scripts changes:
same fields, same summaries, same matching, same stamps.

Before you change anything, read both scripts and show me the parts you'll change. Use the config tools, never edit
`.storage` by hand. A refusal is `{ok: false, error: "<text>"}`, as now.

## script.fish_log

1. **Date:** refuse a date later than tomorrow (Arizona time, as the script already uses for today):
   `"⚠️ That Date Is In The Future"`.
2. **Type:** must be one of `wc, topoff, test, loss, birth, filter, dose, sale, count, added, note, trim, molt, berried,
   expense, feed, treat, spawn, fry, health`. Otherwise refuse `"Type Must Be One Of: <that list, comma and space>"`.
3. **Zero amounts and counts:** a Sale or Expense with `count` 0: `"Count Must Be 1 To 100,000"`. A Dose, Feed or
   Treatment with `extra.amount` 0: `"Amount Must Be More Than 0, Up To 1,000,000"`.
4. **No product:** a Dose with no `what` (missing, empty or spaces): `"Say Which Product"`; a Treatment:
   `"Say Which Medicine"`.
5. **More water than the tank:** for a Top Off or Water Change on a tank, work out what the tank holds from its
   `volume` (gallons; liters ÷ 3.785411784 when `volumeUnit` is "L"), else `dimL × dimW × dimH ÷ 231` (inches; cm ÷ 2.54
   each), rounded to 0.1. If `extra.gal` is more than that: `"Top Off Can't Be More Than <Tank> Holds (<gal> gal)"`
   (Water Change: `"Water Change Can't Be More Than <Tank> Holds (<gal> gal)"`). A Top Off whose `extra.in` is more than
   the tank's `dimH` (inches): `"Top Off Can't Be More Than <Tank> Is Tall (<in> in)"`. A tank with no numbers: no check.

## script.fish_tank_update

As before, only check what the call changes: a field equal to what the tank already has, or a list row identical to
one the tank already has, is never refused.

1. **Yes / no fields:** `archived`, `quarantine`, `planned`, `maintExact` take only true or false when changed.
   `"Archived Must Be True Or False"`, `"Quarantine Tank Must Be True Or False"`, `"Planned Must Be True Or False"`,
   `"Keep Exact Date Must Be True Or False"`.
2. **Two rows with one name:** in `livestock` (by `name`) or `equipmentList` (by `name`), rows whose names are the
   same ignoring case and outer spaces, when the call has more of them than the tank already had:
   `"\"<Name>\" is in the livestock list twice. Put them on one row."` /
   `"\"<Name>\" is in the equipment list twice. Give each a different name."` (Two such rows the tank already had still
   save, even with a count changed.)
3. **`doses` rows** new or changed: a row with no `what` (empty or spaces): `"A Dose Row Needs A Product"`.
4. **`equipmentList` rows** new or changed:
   - no `name` (empty or spaces): `"An Equipment Row Needs A Name"`;
   - `every` in words counts as its days ("9999 months" is 299,970 days): more than 3,650 days is refused
     `"Every (Days) For <Name> Must Be 0 To 3,650"`;
   - `last` later than today: `"Last Done For <Name> Is In The Future"`;
   - `added` must be a real day (YYYY-MM-DD, M/D/YYYY or M/D/YY) up to today:
     `"Added For <Name> Must Be A Date Up To Today (YYYY-MM-DD)"`;
   - `act` and `act2` (the button words) must be one of `Cleaned, Refilled, Replaced, Changed, Bulb Changed, Checked,
     Serviced, Done`: `"Button For <Name> Must Be One Of: <list>"` / `"Second Button For <Name> Must Be One Of: <list>"`.
5. **`waterParams` rows** new or changed:
   - `k` must start with a letter and be letters, digits or `_`, up to 40 ("ph", "c_copper"; "🐟" or "" is refused):
     `"A Water Value Needs A Key Made Of Letters (Like ph Or c_copper)"`;
   - with both `lo` and `hi` given as numbers, `lo` more than `hi`: `"<Value>: Min Is Higher Than Max"` (e.g.
     `"pH: Min Is Higher Than Max"`).
6. **`plants2` rows** new or changed: each must be an object with an `id` (not empty) and a `name` (not empty or
   spaces): `"Each Plant Needs An Id And A Name"`.

## Check it

Show me each case below and what the script answers (refused with that text, or ok), then undo the test entries:
- fish_log wc dated a month ahead (refused); type "xyz" (refused); expense count 0 (refused); dose amount 0 (refused);
  dose with no what (refused); top off `extra.gal` 500 into a 20 gal tank (refused); top off 1 gal (ok);
- fish_tank_update `archived: "yes"` (refused), `archived: true` (ok, then set it back);
  livestock rows "Otos" and "otos" (refused); a gear row named "   " (refused); gear act "Polished" (refused);
  gear added "abc" (refused); gear every "9999 months" (refused); a dose row named "   " (refused); pH lo 8 hi 6
  (refused); a water value with key "🐟" (refused); a plants2 row `{name: "Java Fern"}` with no id (refused).

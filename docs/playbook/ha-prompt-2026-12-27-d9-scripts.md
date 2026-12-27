# For the Home Assistant chat: make `script.fish_log` and `script.fish_tank_update` refuse junk (D9, 27 Dec 2026)

Paste this into the Home Assistant chat. It changes two Home Assistant scripts so they match the app's copy of them
(`app/www/fishlogic.js`, branch `claude/d9-siphon-log`, test3172).

---

Please update `script.fish_log` and `script.fish_tank_update` (Fish Room). Right now they read every number with
`| int` or `| float`, so "twelve" saves 0, an Added of -5 takes 5 animals away, and a price of "$12" saves $0. Stephen's
rule (26 Dec 2026): a value that isn't plainly a number is refused, naming the field and the fix. Nothing else about
the scripts changes: same fields, same summaries, same matching, same stamps.

Before you change anything, read both scripts and show me the parts you'll change. Use the config tools, never edit
`.storage` by hand. Keep the scripts' current `response_variables` shape: a refusal is `{ok: false, error: "<text>"}`,
the way a bad date is refused now.

## How to read a number (the same rule in every app)

Write one reusable check (a macro in each script, or the same few template lines) that takes the raw value and a label
and either gives a number or an error text:

1. A real number (not text) is fine as it is, apart from the limits below.
2. Text: trim the spaces. If it starts with "-", refuse: `"<Label> Can't Be Negative"`.
3. Money (price) may start with "$". A percent may end with "%".
4. Commas: a comma before exactly three digits is a thousands separator ("1,250" is 1250, "1,250.50" is 1250.5).
   Any other comma is refused: `"Use A Period For Decimals (3.5)"`. Never read "3,5" as 35 or 3.5.
5. What's left must be only digits with at most one period (`^(\d+\.?\d*|\.\d+)$`). Hex ("0x10") and exponents ("1e3")
   are refused. A whole-number field takes only digits ("12.0" is fine as 12):
   `"<Label> Must Be A Whole Number"`, otherwise `"<Label> Must Be A Number"`.
6. Limits (refuse outside them):

| Field | Label | Kind | Limits |
|---|---|---|---|
| fish_log `count` | Count | whole | 0 to 100,000 → `"Count Must Be 0 To 100,000"` |
| fish_log `pct` | Percent | whole | 1 to 100 → `"Percent Must Be 1 To 100"` |
| fish_log `price` | Price | money, up to 2 decimals | 0 to 1,000,000; more decimals → `"Price Can Have Up To 2 Decimals"` |
| `extra.amount` | Amount | up to 3 decimals | 0 to 1,000,000 |
| `extra.gal` / `extra.in` | Gallons / Inches | number | more than 0, up to 100,000 → `"Gallons Must Be More Than 0, Up To 100,000"` |
| `extra.p_temp` etc. | Temp, pH, GH, KH, Ammonia, Nitrite, Nitrate, Phosphate, TDS | number | what a kit can give: Temp 32-120 (°F), pH 0-14, GH / KH 0-50, Ammonia / Nitrite 0-20, Nitrate / Phosphate 0-500, TDS 0-5,000 → `"pH 34 Is Not Possible (0 To 14)"` |
| other `extra.p_<name>` (custom values) | the name in capitals | number, may be below 0 (ORP) | -1,000,000 to 1,000,000 |
| fish_tank_update `volume`, `dimL`, `dimW`, `dimH` | Volume, Length, Width, Height | number | more than 0, up to 100,000; blank ("" or none) = no size |
| fish_tank_update `wcDays`, `testDays`, `topDays`, `feedDays` | Water Change Every, Test Every, Top Off Every, Feed Every | whole | 0 to 3,650; blank = no reminder |

Store the number you read (as a number, not the text). "$12" stores 12, "30%" stores 30, "1,250" stores 1250.

## `script.fish_log`

- Check `count`, `pct` and `price` when they're given (not none and not ""), and every `extra.amount`, `extra.gal`,
  `extra.in` and `extra.p_*` that's given, before anything is written. Refuse on the first bad one.
- A `what` that is only spaces (not an empty one, which stays "no what" as now): for `added`, `loss`, `count` and `birth`, refuse with `"Say Which Animal"` (it made a
  livestock row with a blank name that the card hides). For any other type, treat it as no `what`.
- Keep the date check as it is.

## `script.fish_tank_update`

- Check only the fields this call changes: a field in `changes` whose value is different from what the tank has now.
  A tank saved long ago with `wcDays: "7 days"` must still save when the call changes something else, and that old
  text stays exactly as it was. A new tank (`add: true`) checks every field it's given.
- `size` given as text: trim it and make runs of spaces one space ("   " becomes "").
- `started`, when it changes and isn't blank: a real `YYYY-MM-DD` date, or older free text that has a year in it
  ("12/26/2025", "2025", "Spring 2024"). Otherwise refuse: `"Started Must Be A Date (YYYY-MM-DD)"`.

- A tank with no `id` (saved long ago, or by hand) gets one on its next update, the same way a new tank does: from
  its name, lowercase, every run of other characters made one "-", no "-" at either end ("Black Rose" → `black-rose`;
  a name with no a-z or 0-9 gets `tank-<time in base 36>`), and "-2", "-3"… added when another tank has that id
  (ignoring case). Keep an id that's already there. Without one, every entry for that tank lands in "General".
  (The app does this in `makeTankId`, `app/www/fishlogic.js`.)

## Check it

Run each of these against a test tank (or with the script's check mode if it has one) and tell me the result:

| Call | Expected |
|---|---|
| fish_log Added, `what: "Ember Tetras"`, `count: "twelve"` | refused, "Count Must Be A Whole Number" |
| fish_log Added, `count: -5` | refused, "Count Can't Be Negative" |
| fish_log Added, `count: "1,5"` | refused, "Use A Period For Decimals (3.5)" |
| fish_log Added, `what: "   "`, `count: 2` | refused, "Say Which Animal" |
| fish_log Sale, `count: 1`, `price: "$12"` | ok, price 12 |
| fish_log Water Change, `pct: "30%"` | ok, pct 30 |
| fish_log Test, `extra: {p_ph: "34"}` | refused, "pH 34 Is Not Possible (0 To 14)" |
| fish_tank_update `changes: {volume: "75g"}` | refused, "Volume Must Be A Number" |
| fish_tank_update `changes: {wcDays: "weekly"}` | refused, "Water Change Every Must Be A Whole Number" |
| fish_tank_update on a tank with `wcDays: "7 days"`, `changes: {notes: "x"}` | ok, `wcDays` still "7 days" |
| fish_tank_update on a tank with no `id`, named "Black Rose", `changes: {notes: "x"}` | ok, the tank now has `id: "black-rose"` |

Then tell me what you changed, in one or two lines. The app's recorded parity cases are in `test/test35.js` in the repo,
if anything there needs a new recording.

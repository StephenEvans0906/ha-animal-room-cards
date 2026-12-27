# For the Home Assistant chat: make `script.reptile_log` and `script.reptile_update` refuse junk (R6, 27 Dec 2026)

Paste this into the Home Assistant chat. It changes two Home Assistant scripts so they match the apps' copy of them
(`app/www/reptilelogic.js`, branch `claude/r6-corkbark`, tests 3280-3281).

---

Please update `script.reptile_log` and `script.reptile_update` (Reptile Room). Right now they store whatever they're
given: a weight of -1500 g, a feed dated 2099 (no feeding reminder for 72 years), a reading of 999°F, a course of -3
days, a sale of -$100 for 0 animals, Feeds Every "abc", a sex of "🐍", Targets of [90, 80] or "hot", care every -2 days,
and a name of only spaces renames the animal to "". Stephen's rule (26 Dec 2026): a value that isn't plainly a number
(or a date) is refused, naming the field and the fix. Nothing else about the scripts changes: same fields, same
summaries, same matching, same stamps.

Before you change anything, read both scripts and show me the parts you'll change. Use the config tools, never edit
`.storage` by hand. Keep the scripts' current `response_variables` shape: a refusal is `{ok: false, error: "<text>"}`,
the way an unknown animal is refused now. Nothing is written when a call is refused.

## How to read a number (the same rule as the Fish Room scripts)

The same check `script.fish_log` uses (docs/playbook/ha-prompt-2026-12-27-d9-scripts.md):

1. A real number (not text) is fine as it is, apart from the limits below.
2. Text: trim the spaces. If it starts with "-", refuse: `"<Label> Can't Be Negative"` (temperatures may be below 0).
3. Money may start with "$". A percent may end with "%". A temperature may end with "°F" or "F".
4. A comma before exactly three digits is a thousands separator ("1,250"); any other comma is refused:
   `"Use A Period For Decimals (3.5)"`.
5. What's left must be only digits with at most one period. Hex ("0x10") and exponents ("1e3") are refused.
   A whole-number field takes only digits ("12.0" is fine): `"<Label> Must Be A Whole Number"`, otherwise
   `"<Label> Must Be A Number"`.
6. Outside the limits: `"<Label> Must Be <min> To <max>"` (numbers with thousands commas, "0.01 To 100,000").

Store the number you read, as a number.

## `script.reptile_log`

Check before anything is written; refuse on the first bad one.

| Field | Label | Limits |
|---|---|---|
| `type` | | one of feed, refuse, blue, shed, weight, waste, handle, clean, vet, note, reading, freezer, expense, sale, med, dose, move, care, gear, bulb, brum, pair, lock, ovul, preshed, gravid, clutch, birth, candle, eggloss, hatch → else `"Unknown Entry Type <type>"` |
| `date` (when given) | | a real `YYYY-MM-DD` → else `"Date Must Be A Date (YYYY-MM-DD)"`; not after today (Phoenix) → `"Date Can't Be In The Future"`; not before 1990 → `"Date Must Be 1990 Or Later"` |
| `grams` | Weight (type weight), else Prey Weight | 0.01 to 100,000. A weight entry with no grams: `"Weight: Give The Grams"` |
| `count` | How Many | whole; 1 to 100,000 for feed, refuse, sale, expense, eggloss, hatch; 0 to 500 for clutch, birth; 0 to 100,000 otherwise |
| `price` | Price | money, up to 2 decimals, 0 to 10,000,000 |
| freezer `qty` | How Many | whole; 0 to 100,000 for kind count, 1 to 100,000 for buy and pull |
| `extra.tempF` | Temp | -40 to 150 |
| `extra.rh` | Humidity | 0 to 100 |
| `extra.days` | Course | whole, 1 to 365 |
| `extra.doseMl` | Dose | 0.001 to 1,000 |
| `extra.fee` | Fees | money, 0 to 10,000,000 |
| `extra.good`, `extra.slugs`, `extra.still` | Good, Slugs, Stillborn | whole, 0 to 500 |
| `extra.incF` | Incubator Temp | 50 to 110 → `"Incubator Temp Must Be 50 To 110"` |
| `extra.incRh` | Incubator Humidity | 0 to 100 |
| `extra.lengthIn` | Length | 0.01 to 100,000 |

## `script.reptile_update`

Check only the fields this call changes: a field in `changes` whose value is different from what the animal has now
(a new animal, `add: true`, checks every field it's given). An animal saved long ago with `feedDays: "every 10 days"`
must still save when the call changes something else, and that old text stays exactly as it was. A blank value
(none or "") clears the field as now and isn't checked.

| Field | Rule | Refusal |
|---|---|---|
| `name` given but only spaces | refuse (it renamed the animal to "") | `"Give The Animal A Name"` |
| `feedDays` | whole, 0 to 3,650 | `"Feeds Every Must Be A Whole Number"` / `"Feeds Every Can't Be Negative"` |
| `qDays` | whole, 1 to 3,650 | `"Quarantine Days Must Be …"` |
| `checkup` | whole, 0 to 120 (months) | `"Checkup Every …"` |
| `paid` | money, 0 to 10,000,000 | `"Paid …"` |
| `sex` | male, female or unknown, or the older spellings: m, f, u, 1.0, 0.1, 0.0.1, unsexed (any case) | `"Sex Must Be Male, Female Or Unknown"` |
| `acquired`, `hatched` | a real `YYYY-MM-DD` not after today, or older text with a digit in it ("Spring 2024", "12/26": the importer keeps those as typed) | `"Acquired Must Be A Date (YYYY-MM-DD)"`, `"Acquired Can't Be In The Future"` |
| `qSince`, `added` | a real `YYYY-MM-DD`, not after today | `"Quarantine Since Must Be A Date (YYYY-MM-DD)"`, `"… Can't Be In The Future"` |
| `tgt` | an object; each changed key of tDay, tNight, bask, water (°F, -40 to 150) and rhDay, rhNight (%, 0 to 100) is `[min, max]` with min ≤ max (null or "" clears it) | `"Targets Must Be Like {tDay: [80, 86]}"`, `"Day Temp Must Be [Min, Max]"`, `"Day Temp: Min Is More Than Max"`, `"Day Humidity Must Be 0 To 100"` |
| `care` | an object; each changed value whole, 0 to 3,650 days | `"Care Every Can't Be Negative"` |
| `preyPct` | `[min, max]`, each 0 to 100, min above 0 and not more than max | `"Prey Size: Min Must Be Above 0 And Not More Than Max"` |
| `gear`, `bulbs`, `careOwn` | a list | `"Gear Must Be A List"` |
| a bulb's `installed` | not after today | `"Bulb Went In Can't Be In The Future"` |

## Check it

Run each of these against a test animal (or Rex) and tell me the result:

| Call | Expected |
|---|---|
| reptile_log weight, `grams: -1500` | refused, "Weight Can't Be Negative" |
| reptile_log weight, `grams: 0` | refused, "Weight Must Be 0.01 To 100,000" |
| reptile_log feed, `date: "2099-01-01"` | refused, "Date Can't Be In The Future" |
| reptile_log feed, `date: "yesterday"` | refused, "Date Must Be A Date (YYYY-MM-DD)" |
| reptile_log reading, `extra: {tempF: 999}` | refused, "Temp Must Be -40 To 150" |
| reptile_log med, `extra: {days: -3}` | refused, "Course Can't Be Negative" |
| reptile_log sale, `price: 100`, `count: 0` | refused, "How Many Must Be 1 To 100,000" |
| reptile_log type `bogus` | refused, "Unknown Entry Type bogus" |
| reptile_log weight, `grams: "1,250"` | ok, grams 1250 |
| reptile_update `changes: {feedDays: "abc"}` | refused, "Feeds Every Must Be A Whole Number" |
| reptile_update `changes: {sex: "🐍"}` | refused, "Sex Must Be Male, Female Or Unknown" |
| reptile_update `changes: {tgt: {tDay: [90, 80]}}` | refused, "Day Temp: Min Is More Than Max" |
| reptile_update `changes: {name: "   "}` | refused, "Give The Animal A Name" |
| reptile_update on an animal with `feedDays: "every 10 days"`, `changes: {notes: "x"}` | ok, `feedDays` still "every 10 days" |

Then tell me what you changed, in one or two lines. The apps' copy and its tests are `app/www/reptilelogic.js` and
`test/test3280.js` / `test/test3281.js` in the repo.

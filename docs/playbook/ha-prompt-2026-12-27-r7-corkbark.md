# For the Home Assistant chat: more junk `script.reptile_log` and `script.reptile_update` must refuse (R7, 27 Dec 2026)

Paste this into the Home Assistant chat **after** the R6 prompt (docs/playbook/ha-prompt-2026-12-27-r6-corkbark.md) has
been applied. It adds checks so the scripts match the apps' copy of them again (`app/www/reptilelogic.js`, branch
`claude/r7-corkbark`, test3365).

---

Please update `script.reptile_log` and `script.reptile_update` (Reptile Room) again. The R6 checks are in; these still
get through: `archived: "no"` archives the animal (any text counts as true), `noFeedTracking: "false"` stops feeding
reminders, Paid is checked on `paid` but both apps keep it in `price` (so -150 or "abc" is stored), a care start
(`careSet`) of 2099 puts a care off for 72 years, gear rows with every -5 or a Last of 2099, a hatch of 400 on an 8-egg
clutch, a 0-egg clutch, readings with no temp or humidity, care entries with no care, and unknown target / care keys.
Same rules as before: refuse on the first bad value, naming the field and the fix, as `{ok: false, error: "<text>"}`,
and write nothing. Nothing else changes. Read both scripts first and show me the parts you'll change. Use the config
tools, never edit `.storage`.

Numbers are read with the same rule as R6 ("How to read a number"). "Changed" means as in R6: a field (or a row in a
list, or a key in an object) whose value differs from what the animal has now; a value left as it was saved is never
checked, so old text ("every 2 weeks", "06/01/2026") still saves.

## `script.reptile_update`

| Field | Rule | Refusal |
|---|---|---|
| `archived`, `noFeedTracking`, `trackWeight`, `keepExact`, `qEnded` | true / false. Read "true", "yes", "y", "on", "1", 1 as true and "false", "no", "n", "off", "0", 0 as false (any case), and **store the true/false**, never the text | `"Archived Must Be true Or false"` (labels: Archived, Don't Track Feeding, Track Weight, Keep Exact Dates, Quarantine Ended) |
| `price` | money, 0 to 10,000,000, the same check as `paid` (label Paid) | `"Paid Can't Be Negative"`, `"Paid Must Be A Number"` |
| `feedMode` | schedule, log or none | `"Feeding Must Be schedule, log Or none"` |
| `acquired`, `hatched` | as R6, and also: any 4-digit year after this year is in the future ("2099", "Spring 2099"). (A date-shaped text that isn't a date, "2026-02-30", stays allowed for these two: the app's importer keeps it as typed.) | `"Acquired Can't Be In The Future"` |
| `qSince`, `added` | as R6: a `YYYY-MM-DD` that isn't a real date ("2026-02-30") is refused | `"Quarantine Since Must Be A Date (YYYY-MM-DD)"` |
| `tgt` | a changed key that isn't tDay, tNight, bask, water, rhDay, rhNight, dayStart or dayEnd. dayStart / dayEnd (Lights On / Off, the Reptiles card writes them) are a whole hour 0 to 23 (corrected in R8) | `"Unknown Target <key>: Use tDay, tNight, bask, water, rhDay, rhNight, dayStart Or dayEnd"`, `"Lights On Must Be An Hour From 0 To 23"` |
| `care` | a changed key that isn't mist, water, spot, substrate, dust, soak or `own_<letters, digits, _>` | `"Unknown Care <key>: Use mist, water, spot, substrate, dust, soak Or an own_ key"` |
| `careSet` | an object; each changed key one of the care keys above, its value a real `YYYY-MM-DD`, not after today | `"Care Start Must Be Like {mist: \"2026-12-01\"}"`, `"Unknown Care <key>"`, `"Care Start Must Be A Date (YYYY-MM-DD)"`, `"Care Start Can't Be In The Future"` |
| `gear` rows (each row that is new or changed) | `name` text that isn't only spaces; `every` (when given and changed) whole, 0 to 3,650, where 0 (or blank) is No Schedule: both apps store a piece with no Every as `every: 0`, never refuse it (corrected in R8); `last` (when given and changed) a real `YYYY-MM-DD`, not after today | `"Gear: Give Each Piece A Name"`, `"<Name> Every Can't Be Negative"`, `"<Name> Every Must Be A Whole Number"`, `"<Name> Last Can't Be In The Future"` |
| `bulbs` rows (new or changed) | an object; `installed` (when changed) a real `YYYY-MM-DD`, not after today; `months` (when changed) whole, 1 to 120 | `"Bulb Went In Must Be A Date (YYYY-MM-DD)"`, `"Bulb Replace After Must Be 1 To 120"` |
| `careOwn` rows (new or changed) | `name` not only spaces; `every` (when changed) whole, 1 to 3,650 | `"Own Care Items: Give Each One A Name"`, `"<Name> Every Can't Be Negative"` |
| `forSale` | none / null takes the listing down (not checked); otherwise an object: `price` (when changed) money 0 to 10,000,000, `since` (when changed) a real `YYYY-MM-DD` not after today | `"For Sale Price Can't Be Negative"`, `"For Sale Since Can't Be In The Future"` |

## `script.reptile_log`

| Field | Rule | Refusal |
|---|---|---|
| `count` on clutch | whole, 1 to 500, and required | `"How Many Must Be 1 To 500"`, `"Eggs Laid: Give How Many (1 Or More)"` |
| `count` on hatch, eggloss | whole, 1 to 500 | `"How Many Must Be 1 To 500"` |
| clutch `extra.good` + `extra.slugs` | not more than `count` | `"Good And Slugs Are More Than The <count> Eggs Laid"` |
| `extra.expect` | a real `YYYY-MM-DD`, on or after the entry's date and at most 365 days after it | `"Expected Hatch Must Be A Date (YYYY-MM-DD)"`, `"Expected Hatch Must Be On Or After The Laid Date, Within A Year"` |
| candle, hatch, eggloss with `extra.clutchId` | read `todo.reptile_log` (todo.get_items): the clutch entry with that `id` (type clutch or birth) must exist. Candle: Good + Slugs not more than its eggs (`count`). Hatch / egg loss: `count` not more than the eggs still incubating = the clutch's Good (its `good`, else count − slugs; a later candle's `good` replaces it, or count − its `slugs`) less every hatch and egg loss already logged on that clutchId | `"No Clutch With That clutchId"`, `"Good And Slugs Are More Than The 8 Eggs Laid"`, `"Only 4 Eggs Are Still Incubating"` |
| reading | `extra.tempF` or `extra.rh` given | `"Reading: Give A Temp Or Humidity"` |
| care | `extra.care` one of mist, water, spot, substrate, dust, soak, `own_…` | `"Care: Give Which Care (mist, water, spot, substrate, dust, soak)"` |
| `extra.minutes` | 1 to 1,440 | `"Minutes Can't Be Negative"`, `"Minutes Must Be 1 To 1,440"` |
| `quality` | letters, digits, spaces, ' and - only, up to 40 | `"Shed Quality Must Be A Word Like Complete"` |

## Check it

Use a test animal (or Rex; Luna for the clutch rows, with a clutch of 8, Good 6, and 2 hatched):

| Call | Expected |
|---|---|
| reptile_update `changes: {archived: "no"}` | ok, `archived` stored as false (the animal stays in the list) |
| reptile_update `changes: {noFeedTracking: "false"}` | ok, stored false |
| reptile_update `changes: {archived: "maybe"}` | refused, "Archived Must Be true Or false" |
| reptile_update `changes: {price: -150}` | refused, "Paid Can't Be Negative" |
| reptile_update `changes: {careSet: {mist: "2099-01-01"}}` | refused, "Care Start Can't Be In The Future" |
| reptile_update `changes: {gear: [{name: "UVB Tube", every: -5}]}` | refused, "UVB Tube Every Can't Be Negative" |
| reptile_update `changes: {gear: [{name: "Cork Hide", every: 0}]}` | ok, a No Schedule row (R8) |
| reptile_update `changes: {tgt: {dayStart: 7, dayEnd: 19}}` | ok (R8) |
| reptile_update `changes: {acquired: "2099"}` | refused, "Acquired Can't Be In The Future" |
| reptile_update `changes: {tgt: {foo: 999}}` | refused, "Unknown Target foo: …" |
| reptile_update on an animal with gear every "2 weeks", renaming that gear row only | ok, every still "2 weeks" |
| reptile_log clutch `count: 0` | refused, "How Many Must Be 1 To 500" |
| reptile_log clutch `count: 8, extra: {expect: "2099-01-01"}` | refused, "Expected Hatch Must Be On Or After The Laid Date, Within A Year" |
| reptile_log hatch `count: 400, extra: {clutchId: <Luna's clutch>}` | refused, "Only 4 Eggs Are Still Incubating" |
| reptile_log reading with no extra | refused, "Reading: Give A Temp Or Humidity" |
| reptile_log care `extra: {care: "bogus"}` | refused, "Care: Give Which Care (…)" |
| reptile_log handle `extra: {minutes: -30}` | refused, "Minutes Can't Be Negative" |

Then tell me what you changed, in one or two lines. The apps' copy and its test: `app/www/reptilelogic.js`,
`test/test3365.js`.

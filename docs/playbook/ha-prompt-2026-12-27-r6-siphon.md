# For the Home Assistant chat: the rest of the junk `script.fish_log` and `script.fish_tank_update` should refuse (R6, 27 Dec 2026)

Paste this into the Home Assistant chat. It follows `ha-prompt-2026-12-27-d9-scripts.md` (do that one first if it
isn't done yet) and makes the two scripts match the app's copy of them (`app/www/fishlogic.js`, branch
`claude/r6-siphon`, test3254).

---

Please update `script.fish_log` and `script.fish_tank_update` (Fish Room) once more. The D9 change made them refuse
junk in count, pct, price and the extra amounts. Duet's R6 check found more fields they still store as given, and
the cards then misread them (a sale fee of "99999999" counted as a $99,999,999 fee in Spent). Stephen's rule (26 Dec
2026): a value that isn't plainly what the field holds is refused, naming the field and the fix. Nothing else about
the scripts changes: same fields, same summaries, same matching, same stamps.

Before you change anything, read both scripts and show me the parts you'll change. Use the config tools, never edit
`.storage` by hand. A refusal is `{ok: false, error: "<text>"}`, as now. Use the same number check you wrote for D9
(trim, "$" on money, the comma rule, digits only, then the limits).

## script.fish_log

1. `extra.fee` (a sale's fees): read as money, like price. 0 to 1,000,000, up to 2 decimals, may start with "$".
   Refusals: `"Fees Must Be A Number"`, `"Fees Can't Be Negative"`, `"Fees Must Be 0 To 1,000,000"`,
   `"Use A Period For Decimals (3.5)"`. Store the number ("$3" is stored as 3).
2. `extra.time` (a test's time of day): kept only when it is 24-hour `HH:MM` (00:00 to 23:59), outer spaces trimmed.
   Anything else ("25:99", "7pm", "abc") is not stored; the test is still saved and ordered by when it was logged
   (as the app does, test2001).
3. Days (a treatment's course length). If `days` is given at the top level and `extra.days` isn't, use it as
   `extra.days` (today it is dropped without a word). Read as a whole number. For a Treatment it must be 1 to 3,650:
   `"Days Must Be 1 To 3,650"` (also for 0 and for 99999); other types 0 to 3,650. Text: `"Days Must Be A Whole Number"`;
   a minus: `"Days Can't Be Negative"`.
4. `cause` (a loss's cause, at the top level or in `extra`): must be one of `disease, age, jumped, water, aggression,
   new, unknown, other` (case ignored, stored lower case). Otherwise refuse:
   `"Cause Must Be One Of: disease, age, jumped, water, aggression, new, unknown, other"`.
5. `cat` (category): must have at least one letter. "🐟" or "123" is refused: `"Category Must Be A Word (Like Fish Or Food)"`.
6. `extra.unit` made only of spaces is treated as no unit (not stored).

## script.fish_tank_update

Only check what the call changes: a field equal to what the tank already has, or a list row identical to one the tank
already has, is never refused (older records keep "12 adults", "monthly", "12/01/2026" and nameless rows as they are).

1. `livestock` rows that are new or changed:
   - a row whose name is empty or only spaces: `"A Livestock Row Needs A Name"`;
   - a count given as a number, or text starting with a digit, "-", "$", "." or ",", must be a whole number
     0 to 100,000 (`"Count For <Name> Can't Be Negative"`, `"Count For <Name> Must Be A Whole Number"`,
     `"Count For <Name> Must Be 0 To 100,000"`). Words ("lots") are still allowed, as now.
2. `doses` rows that are new or changed: `amount` must be a number more than 0 (`"Dose Amount For <What> Must Be A
   Number"`, `"Dose Amount For <What> Must Be More Than 0"`); `every` must be a whole number 1 to 3,650 or plain words
   ("weekly", "monthly", "30 days"); 0 is no schedule: `"Every (Days) For <What> Must Be 0 To 3,650"`.
3. `equipmentList` rows that are new or changed: `every` as for doses (`"Every (Days) For <Name> Must Be 0 To 3,650"`);
   `last` must be a real date written YYYY-MM-DD, M/D/YYYY or M/D/YY ("12/26" and "13/45/2024" are refused:
   `"Last Done For <Name> Must Be A Date (YYYY-MM-DD)"`); `kind` must be a word (start with a letter; letters, digits, spaces,
   "-", "_" or "/", up to 40): "🐟" or "123" is refused (`"Kind For <Name> Must Be A Word (Like Canister Or Heater)"`).
4. `waterParams` rows that are new or changed: each `lo` / `hi` must be a number. For the kit values it must be in
   the kit's range (pH 0-14, Temp 32-120, GH and KH 0-50, Ammonia and Nitrite 0-20, Nitrate and Phosphate 0-500,
   TDS 0-5000): `"Max For pH Must Be 0 To 14"`, `"Min For Temp Must Be 32 To 120"` (also for -5: never "Can't Be
   Negative"). Text: `"Min For Temp Must Be A Number"`. Custom values may be below 0.
5. `qDays` (quarantine days): a whole number 0 to 3,650 (`"Quarantine Days Must Be A Whole Number"`, ...).
6. `group`: one of Fish, Amphibian, Invert, Shrimp, Other (case ignored):
   `"Group Must Be One Of: Fish, Amphibian, Invert, Shrimp, Other"`.
7. `started`: when it is written with numbers (it has something like `12/26` or `2025-12`), it must be a real day as
   YYYY-MM-DD, M/D/YYYY or M/D/YY: "13/45/2024" is refused (`"Started Must Be A Date (YYYY-MM-DD)"`). Words with a year
   ("Spring 2024") are still fine. The card now reads "12/26/2025" and "Dec 26, 2025" as that day for its schedules.

## Check it

Show me each case below and what the script answers (refused with that text, or ok), then undo the test entries:
- fish_log sale fee "99999999" (refused), fee "$3" (ok, stored 3);
- fish_log test time "25:99" (ok, no time stored), "07:45" (ok, stored);
- fish_log treat `days: "0"` (refused "Days Must Be 1 To 3,650"), `days: "7"` (ok, stored as days 7);
- fish_log loss cause "abc" (refused);
- fish_tank_update livestock count -5 (refused), a new row named "   " (refused), doses every -7 (refused),
  gear last "12/26" (refused), range pH hi 34 (refused), started "13/45/2024" (refused), started "Spring 2024" (ok).

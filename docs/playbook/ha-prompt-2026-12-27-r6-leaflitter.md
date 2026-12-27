# Paste-able prompt for Stephen's Home Assistant chat: R6 Leaflitter checks in `script.isopod_log`, `script.isopod_add` and the Monday reset

Written 27 Dec 2026 by the R6 Leaflitter helper (branch `claude/r6-leaf`, no Home Assistant access). It adds to the D9
prompt (`ha-prompt-2026-12-27-d9-isopod.md`); run that one first if it hasn't been done. Paste everything under the line.

---

Make the live Home Assistant side of the isopod page match the app's JavaScript copies after Duet's R6 report (findings
16, 30 and 35). The copies are the spec: `isoLog` / `inputErr` and `binNameErr`, `moistOf`, `tgtRange`, `careIso` in
`app/www/isopodlogic.js`, and `isopodAdd` in `apps/isopod/src/isoscripts.js` (branch `claude/r6-leaf`, or main once
merged). test3315 and test3317 list every case. Every error text below must match word for word.

**Before you change anything:** save `script.isopod_log`, `script.isopod_add` and the weekly Monday reset automation as
they are now to `docs/playbook/backups/isopod_log-2026-12-27-r6.yaml`, `isopod_add-2026-12-27-r6.yaml` and
`isopod_monday_reset-2026-12-27-r6.yaml` (JSON from `ha_config_get_script` / `ha_config_get_automation`, with a first
comment line saying what it is and how to restore, like the other backups). Use `ha_config_set_script` /
`ha_config_set_automation`; never edit `.storage`.

## 1. `script.isopod_log`: How Many 0 on a Sold, Traded, Loss or Split

After the D9 `quantity` checks: when `event` is `Sold`, `Traded`, `Loss`, `Split` or `Split In` and the quantity (thousands
commas removed) is a whole number equal to 0, refuse with `{ok: false, error: "How Many Must Be At Least 1"}` and save
nothing. A `Count Update` of 0 is still saved (it sets the bin to 0) and a blank quantity is still allowed.

## 2. `script.isopod_add`: the name, the care targets and the guide id

Checks first, in this order, before anything is written; each returns `{ok: false, error}`:

1. **`species`**: after trimming, a name with no letter in any script (regex `\p{L}`; "🐛", "½", "0", "12") → "A Bin Name Needs
   A Letter, Like Dairy Cow B". ("Dairy Cow 2", "Kim B" are fine.)
2. **`tgt`** (only when given):
   - not an object (a string, a list) → "Care Targets Must Be Moisture And A Temperature Range"
   - `tgt.moist`, when not blank: trimmed and lower-cased it must be `dry`, `medium` or `humid` (so "Humid" is saved as
     `humid`), else "Moisture Must Be Dry, Medium Or Humid"
   - `tgt.t`, when not blank: a list of two numbers, or text like "70-80" / "70 to 80" / "70-80°F" (saved as `[70, 80]`);
     low ≤ high, low ≥ 40 and high ≤ 100, else "Temperatures Must Be Whole °F From 40 To 100, Low Then High"
     (this refuses `[150, 200]`, `["abc", 80]`, `["", 80]`, `[80, 70]`)
   - save only `{moist, t}` in that shape (`moist` lower case, `t` two numbers); nothing else from `tgt`
3. **`guide`** (only when given): it must be a string that is one of the species guide's entry ids. Home Assistant has no
   copy of the guide data, so: if the script can't check the id, save it only when it is a plain id (lower-case letters,
   digits and dashes, `^[a-z0-9]+(-[a-z0-9]+)*$`, at most 80 characters), else "Guide Isn't One Of The Guide's Species".

## 3. The weekly Monday reset automation: read Added the app's way

The reset unchecks a bin that is checked off, has no misting date (`last_care` blank) and was added before this week's
Monday. Today it only reads `added` as `YYYY-MM-DD` or "Dec 1, 2026", so bins added as "12/01/2026", "2026/12/01" or the
first card's yearless "Dec 1" stay Tended for ever and misting never comes due (R6 finding 16).

Read `added` the way `careIso` in `app/www/isopodlogic.js` does:
- `YYYY-MM-DD` as it is
- `YYYY-M-D` or `YYYY/M/D` (one or two digits) → zero-padded `YYYY-MM-DD`, if it's a real date
- `M/D/YYYY` → `YYYY-MM-DD`, if it's a real date
- a month name (3+ letters, case ignored, an optional ".") and a day, with an optional ", YYYY" ("Dec 1", "December 1",
  "Dec 1, 2026"): with no year, this year, or last year when that day would be after today
- anything else: no date (the bin is left as it is)

Then compare that date with this week's Monday as before.

## Check it

Run each case against the live scripts with `ha_call_service` on a test bin you delete afterwards (with its log entries
and their `todo.isopod_deleted` markers), and report each result:
- `isopod_log` Sold, quantity "0" → "How Many Must Be At Least 1"; Count Update "0" → ok, bin count 0
- `isopod_add` species "🐛" → refused; `tgt {moist: "Humid", t: "70-80"}` → ok, saved `{"moist":"humid","t":[70,80]}`;
  `tgt {t: [150, 200]}` → refused; `guide "no such entry"` → refused
- the Monday reset on a test bin checked off with `added` "12/01/2026" and no `last_care` → unchecked

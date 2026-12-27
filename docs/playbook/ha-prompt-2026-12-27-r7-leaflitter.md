# Paste-able prompt for Stephen's Home Assistant chat: R7 Leaflitter checks in `script.isopod_log` and `script.isopod_add`

Written 27 Dec 2026 by the R7 Leaflitter helper (branch `claude/r7-leaf`, no Home Assistant access). It adds to the D9 and
R6 prompts (`ha-prompt-2026-12-27-d9-isopod.md`, `ha-prompt-2026-12-27-r6-leaflitter.md`); run those first if they haven't
been done. Paste everything under the line.

---

Make the live Home Assistant side of the isopod page match the app's JavaScript copies after Duet's R7 report (findings
15 and 17). The copies are the spec: `isoLog` and `evOf` / `LOG_EVENTS` in `app/www/isopodlogic.js`, and `isopodAdd` in
`apps/isopod/src/isoscripts.js` (branch `claude/r7-leaf`, or main once merged). test3374 lists every case. Every error
text below must match word for word.

**Before you change anything:** save `script.isopod_log` and `script.isopod_add` as they are now to
`docs/playbook/backups/isopod_log-2026-12-27-r7.yaml` and `isopod_add-2026-12-27-r7.yaml` (JSON from
`ha_config_get_script`, with a first comment line saying what it is and how to restore, like the other backups). Use
`ha_config_set_script`; never edit `.storage`.

**Also first:** search the automations and scripts that call `script.isopod_log` (and the isopod log's recent entries)
for the events they send. Older data has lines with the events "Misted" and "Fed". If anything live still sends an event
that is not in the list in step 1, stop and tell Stephen which one and where, instead of making step 1's change.

## 1. `script.isopod_log`: read the event as the log spells it, refuse any other

Today the script saves whatever `event` it is sent. "sold", "Sold ", "protein" or "Misted & Fed " are saved as "ok" and
written to the log, but none of them is `Sold` / `Protein` / `Misted & Fed`, so no count, Money or care date moves.

As the very first check, before every other one (so the rest of the script only ever sees the real spelling):

1. Take `event`, trim it, turn every run of spaces into one space, and lower-case it.
2. Compare it with each of these, lower-cased, and when one matches use **that spelling** as the event from here on (it
   is what is stored in the entry and its summary line):
   `Misted & Fed`, `Protein`, `Calcium`, `Count Update`, `Sold`, `Bought`, `Traded`, `Mancae Spotted`, `Mold / Mites`,
   `Problem Cleared`, `Litter / Substrate Top-Up`, `Treatment`, `Split`, `Split In`, `Selected`, `Arrived`, `Loss`, `Note`
3. When none matches, save nothing and return `{ok: false, error: "<event as sent, trimmed, first 40 characters> Isn't An
   Event The Log Takes (Like Sold, Protein Or Misted & Fed)"}`; when `event` is blank: `{ok: false, error: "Pick An Event
   (Like Sold, Protein Or Misted & Fed)"}`. (`Added` is refused here too: only `isopod_add` writes it.)

Everything after this (the D9 / R6 checks, the Split / Split In / Arrived pair rules, the line checks on `Bought`) runs on
the matched spelling, so "split in" with no pair is refused as "Split In" is, and "bought" gets the line check.

## 2. `script.isopod_add`: the species name's length

After the R6 check that the name has a letter: when the trimmed `species` (runs of spaces made one) is longer than 80
characters, save nothing and return `{ok: false, error: "A Species Name Can Be At Most 80 Characters"}`. 80 is what the Add
Species box takes. Exactly 80 is fine.

## Check it

Run each case against the live scripts with `ha_call_service` on a test bin you delete afterwards (with its log entries
and their `todo.isopod_deleted` markers), and report each result:
- `isopod_log` event "sold", quantity 5, price 10 → ok; the entry's event is `Sold`, the summary says "Sold 5 · $10", the
  test bin's count drops by 5
- `isopod_log` event "Misted & Fed " → ok, stored as `Misted & Fed`, the bin's `last_care` is today
- `isopod_log` event "protein" → ok, stored as `Protein`, the bin's `protein` is today
- `isopod_log` event "Teleported" → "Teleported Isn't An Event The Log Takes (Like Sold, Protein Or Misted & Fed)"; event ""
  → "Pick An Event (Like Sold, Protein Or Misted & Fed)"; nothing saved
- `isopod_log` event "split in", quantity 5, no pair → refused with the existing Split message
- `isopod_add` species of 81 "N"s → "A Species Name Can Be At Most 80 Characters"; 80 "N"s → ok (delete that bin)

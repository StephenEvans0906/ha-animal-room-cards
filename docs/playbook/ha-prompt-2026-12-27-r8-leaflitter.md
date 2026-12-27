# Paste-able prompt for Stephen's Home Assistant chat: R8 Leaflitter text caps in `script.isopod_log`

Written 27 Dec 2026 by the R8 Leaflitter helper (branch `claude/r8-leaf`, no Home Assistant access). It adds to the D9, R6
and R7 prompts (`ha-prompt-2026-12-27-d9-isopod.md`, `ha-prompt-2026-12-27-r6-leaflitter.md`,
`ha-prompt-2026-12-27-r7-leaflitter.md`); run those first if they haven't been done. Paste everything under the line.

---

Make the live `script.isopod_log` match the app's JavaScript copy after Duet's R8 report (finding 20, Leaflitter part).
The copy is the spec: `isoLog` in `app/www/isopodlogic.js` (branch `claude/r8-leaf`, or main once merged). test3403 lists
the cases. Every error text below must match word for word.

**Before you change anything:** save `script.isopod_log` as it is now to
`docs/playbook/backups/isopod_log-2026-12-27-r8.yaml` (JSON from `ha_config_get_script`, with a first comment line saying
what it is and how to restore, like the other backups). Use `ha_config_set_script`; never edit `.storage`.

## `script.isopod_log`: What, Buyer, Seller and Platform at most 200 characters

Today a 300- or 5,000-character `what`, `buyer`, `seller` or `platform` is stored whole and the script says ok. The forms
cap What and Buyer at 200 characters.

Right after the event check from the R7 prompt and the existing D9 / R6 number and date checks (before anything is saved),
take each of these, trimmed, in this order: `what`, `buyer`, `seller`, `platform`. When one is longer than 200 characters,
save nothing and return `{ok: false, error: "<Label> Can Be At Most 200 Characters"}`, where Label is `What`, `Buyer`,
`Seller` or `Platform`. Exactly 200 is fine. `note` is not capped.

Nothing else changes. (The rest of R8's Leaflitter fixes, impossible dates, Restore and the trip popup, are in the app
and card only; the script already refuses a date such as "Dec 99" or "Feb 30" with "Date Must Be A Date Like 2026-12-26".)

## Check it

Run each case against the live script with `ha_call_service` on a test bin you delete afterwards (with its log entries
and their `todo.isopod_deleted` markers), and report each result:
- event "Sold", quantity 1, price 5, buyer of 201 "B"s → "Buyer Can Be At Most 200 Characters", nothing saved
- event "Sold", quantity 1, price 5, platform of 201 "P"s → "Platform Can Be At Most 200 Characters"
- event "Bought", no species (General), price 5, seller of 201 "S"s → "Seller Can Be At Most 200 Characters"
- event "Protein", what of 201 "W"s → "What Can Be At Most 200 Characters"
- event "Protein", what of exactly 200 "W"s → ok (stored whole)

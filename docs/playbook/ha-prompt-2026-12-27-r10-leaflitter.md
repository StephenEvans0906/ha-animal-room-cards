# Paste-able prompt for Stephen's Home Assistant chat: R10 Leaflitter online orders in `script.isopod_log`

Written 27 Dec 2026 by the R10 Leaflitter helper (branch `claude/r10-leaf`, no Home Assistant access). It adds to the D9,
R6, R7, R8 and R9 prompts (`ha-prompt-2026-12-27-d9-isopod.md`, `…-r6-leaflitter.md`, `…-r7-leaflitter.md`,
`…-r8-leaflitter.md`, `…-r9-leaflitter.md`); run those first if they haven't been done. Paste everything under the line.

---

Make the live `script.isopod_log` match the app's JavaScript copy after Duet's R10 report (blocker 2, Leaflitter part L 1).
The copy is the spec: `isoLog` in `app/www/isopodlogic.js` (branch `claude/r10-leaf`, or main once merged). test3506 lists
the cases. Every error text below must match word for word.

**Before you change anything:** save `script.isopod_log` as it is now to
`docs/playbook/backups/isopod_log-2026-12-27-r10.yaml` (JSON from `ha_config_get_script`, with a first comment line saying
what it is and how to restore, like the other backups). Use `ha_config_set_script`; never edit `.storage`.

## 1. An online order is always isopods into a bin

A **Bought** with `order` "open" (trimmed, any case) is counted into its bin when it arrives, so it must be a purchase of
isopods. After the Category is read (the R9 fold) and before the Keep Lines Pure check on a Bought: when `order` is "open"
and either there is no bin or the read Category isn't empty or `Isopods`, save nothing and return
`{ok: false, error: "An Online Order Needs A Bin And The Isopods Category"}`. (The Purchase form already refuses it the same
way.)

## 2. Arrived checks the order as it is now

Today an **Arrived** checks only that its order (the Bought whose `id` equals `pair`) is on this bin, is "open" and isn't
counted yet. The order's What and Category can have changed since it was made (Edit Entry, a restored backup, this chat).
After those checks, before anything is saved:
- When the order's Category isn't empty or `Isopods` (the R9 fold: "isopods" counts as Isopods), return
  `{ok: false, error: "Only Isopods Arrive Into A Colony: This Order Is <its Category as stored>"}`.
- When the bin isn't a Mixed Bin (`mixed` true) and the order has a What, run the same Keep Lines Pure check as a Bought
  into that bin, on the order's trimmed What. When it refuses, return
  `{ok: false, error: "Lines Stay Separate: <the What, trimmed> Can't Go Into <bin>"}`.

## Check it

On a test bin "R10 Test" (count 40) and a bin "Cubaris Rubber Ducky", both deleted afterwards with their log entries and
their `todo.isopod_deleted` markers, report each result:
- Bought 10, price 30, what "Starter Culture", cat "Supplies", order "open" → "An Online Order Needs A Bin And The Isopods Category"
- Bought 10, price 30, what "Starter Culture", cat "isopods", order "open" → ok, count stays 40; then Arrived 10 with
  `pair` its id → ok, count 50
- Edit (by hand, `todo.update_item`) a new open order's description to cat "Supplies", what "Cork Bark"; Arrived 10 → "Only
  Isopods Arrive Into A Colony: This Order Is Supplies", count unchanged
- The same with cat "Isopods", what "Cubaris" → "Lines Stay Separate: Cubaris Can't Go Into R10 Test", count unchanged

Nothing else changes. (R10's Edit Entry fix, where a stored Event or Bin with outer spaces or an empty Event is kept on a
Note-only save, is in the app and card only.)

# Paste-able prompt for Stephen's Home Assistant chat: D9 input checks in `script.isopod_log` and `script.isopod_add`

Written 27 Dec 2026 by the D9 card/Leaflitter helper (branch `claude/d9-card-leaf`, no Home Assistant access). It adds to
the 26 Dec prompt (`ha-prompt-2026-12-26-isopod-lines.md`); run that one first if it hasn't been done. Paste everything
under the line.

---

Make the real `script.isopod_log` and `script.isopod_add` on Home Assistant refuse what the app's and dashboard's forms
refuse (Duet D9 findings 21 and 24). Stephen's rule (26 Dec 2026): "We shouldn't allow people to type in things that break
features." The JavaScript copies are the spec: `isoLog` with `inputErr`, `moneyErr`, `badComma` and `countParse` in
`app/www/isopodlogic.js`, and `isopodAdd` in `apps/isopod/src/isoscripts.js` (branch `claude/d9-card-leaf`, or main once
merged). test3226 lists every case. Every error text below must match word for word.

**Before you change anything:** save both scripts as they are now to `docs/playbook/backups/isopod_log-2026-12-27.yaml`
and `docs/playbook/backups/isopod_add-2026-12-27.yaml` (JSON from `ha_config_get_script`, with a first comment line saying
what it is and how to restore, like the other backups). Use `ha_config_set_script`; never edit `.storage`.

The shared number rule (one rule in every app): a comma is a thousands separator only when exactly three digits follow it
("1,250" = 1250, "1,250.50" = 1250.5). Any other comma ("1,5", "12,50") is refused with "<Field>: Use A Period For
Decimals (3.5)". Never read "1,5" as 15 or 1.5. Hex ("0x10") and exponents ("1e3") are refused as not a number.

## `script.isopod_log`: checks first, in this order, before anything is written

Each refusal returns `{ok: false, error}` and saves nothing. Run them right after the "No bin named …" / "Pick a bin for …"
check.

1. **`price`, then `fee`** (label "Price", "Fees"), when not blank:
   - starts with "-" (or "$-") → "<Label> Can't Be Negative"
   - strip one leading "$"; if it matches `^\d{1,3}(,\d{3})+(\.\d*)?$` remove the commas; else if it still has a comma →
     "<Label>: Use A Period For Decimals (3.5)"
   - not `^(\d+\.?\d*|\.\d+)$` → "<Label> Must Be A Number" (this refuses "abc", "75g", "½", "12/26", "25 each")
   - more than 2 decimals → "<Label> Can Have Up To 2 Decimals"
   - over 1,000,000 → "<Label> Must Be 0 To 1,000,000"
2. **`quantity`**, when not blank:
   - on a `Count Update`: a wrong comma (`badComma`) → "Count: Use A Period For Decimals (3.5)"; no number by the count rule
     (`countParse`: "40", "~40", "about 40", "1,500", "1 500", "1.5k", "20-30", "40 adults", "40ish") → "Count Must Be A
     Number, A Range Like 20-30, Or 1.5k" (this refuses "lots", "abc", "-5", "12/26"); over 100,000 → "Count Must Be 0 To
     100,000"
   - on any other event (label "Days" on a `Treatment`, else "How Many"): remove thousands commas ("1,500" → 1500);
     starts with "-" → "<Label> Can't Be Negative"; any other comma → "<Label>: Use A Period For Decimals (3.5)"; not whole
     digits → "<Label> Must Be A Whole Number"; a Treatment outside 1 to 3,650 → "Days Must Be 1 To 3,650"; anything else
     over 100,000 → "How Many Must Be 0 To 100,000"
3. **`date`**, when not blank: a real YYYY-MM-DD day, or M/D/YYYY ("12/20/2026" → 2026-12-20). Anything else ("12/26",
   "abc", "-5", "2026-02-30") → "Date Must Be A Date Like 2026-12-26" (today it is silently logged as today). A date after
   today → "Date Can't Be In The Future".

## `script.isopod_log`: what is saved

4. **Price and fee are saved as their number**: "$1,250.50" → 1250.5 (today the comma is kept as text).
5. **A price of 0 on a `Sold`, `Traded` or `Bought` is kept** as `price: 0` (a gift or free cuttings; Money shows it as
   Free, not "Missing Price"). Today `{% if price %}` drops it.
6. **A `Count Update` of 0 keeps its 0**: save `qty: 0` on the entry and write "Count Update 0" in the summary (the bin's
   count is already set to 0). Today the 0 is dropped from the entry, so the card's log replay brings the old count back.
   Other events still leave a 0 quantity out, as now.

6a. **Reading a bin's stored count** (the script's copy of `countParse`, used for the bin's current count): a comma counts
   only before exactly three digits, so an old "1,5" has no number (not 15); a space works the same way ("1 500" = 1500);
   and a trailing word is allowed and kept as the note: adults, isopods, springtails, juveniles, juvies, babies, mancae,
   animals, ct, count, total, "or so", "in the bin", and "ish" ("40 adults" = 40, "40ish" = 40, "20-30 adults" = 25).

## `script.isopod_add`

7. **`count`** (label "Rough Count"), when not blank: a minus sign before the number → "Rough Count Can't Be Negative";
   a wrong comma → "Rough Count: Use A Period For Decimals (3.5)"; no number by the count rule → "Rough Count Must Be A
   Number, A Range Like 20-30, Or 1.5k"; over 100,000 → "Rough Count Must Be 0 To 100,000". A good count is saved as typed
   ("40 adults" stays "40 adults"; the apps read it as 40).
8. **`starterSize`** (label "Starter Size"), when not blank: thousands commas removed; "-" → "Starter Size Can't Be
   Negative"; another comma → "Starter Size: Use A Period For Decimals (3.5)"; not whole digits → "Starter Size Must Be A
   Whole Number" ("10 adults" is refused); over 100,000 → "Starter Size Must Be 0 To 100,000". Saved as a number.
9. **`starterPrice`**: the money rule of step 1 with the label "Starter Price". Saved as a number ("1,250.50" → 1250.5).

## Check it

Run each case of `test/test3226.js` against the real scripts with a throwaway bin ("Zz D9 Test Bin", archived, deleted
afterwards together with its log entries): every refusal must give exactly the error shown, and the "read as" cases must
save what the test expects. Then report back which cases matched.

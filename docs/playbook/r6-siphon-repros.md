# R6 part S (Siphon + Fish Room card): Duet's repros, before (9061e60) and after (branch claude/r6-siphon)

Repros: `reports/2026-12-27-R6/partS/repro/` on branch `duet-reports`, run with `REPO=<checkout> node repro/<file>.js`.

| Finding | Repro | Before | After |
|---|---|---|---|
| 1 Edit Entry no-change | r6s-editentry-old (app and DASH=1) | 8 of 14 old-shape entries "✅ Saved", values converted ("7.2-7.4" → 7.3, "12/19/2026" → ISO) | all 14 "No Changes", unchanged |
| 2 Supplies no-change | r6s-edit-others (Supplies) | "2 bottles", "Jan 2027", Low "one" deleted; "ml" refused; id added | all 12 "No Changes"; list reads "2 bottles" as 2 |
| 7 Room Equipment no-change | r6s-edit-others (Room Equipment), r6s-readers part 2 | every 90 → 90 months; text dates / price deleted; `added` written; "12/01/2026" unread (323 days late) | all 6 "No Changes"; form shows Days; Last Done read as Dec 1 (next Dec 31) |
| 11 Edit Tank nameless row | d9s-old-fields "Old Rows" | "✅ Saved", row removed (`gone`), `count: null` added | "No Changes"; one change writes only that field |
| 19 Started shapes | r6s-readers part 1 | "12/26/2025" / "Dec 26, 2025": raw text, "Water Change In 7d", not in Share | read as Dec 26, 2025 (12 mo), "Water Change Due (None Logged Yet)", in Share; Edit Tank shows it as saved |
| 20 Volume text | r6s-readers part 4 | "about 75 gal" / "75-80 gal" → no size | 75 / 77.5 (ARC.oldNum) |
| 25 Voice copies | r6s-voice-more | fee, time, days, cause, cat, list rows, qDays, group, "13/45/2024" all stored | refused naming the field (a bad test time is left out, test2001); HA prompt ha-prompt-2026-12-27-r6-siphon.md |
| 31 Importer | r6s-import-cols | 99999999 passed the check then the whole save refused; 40 gal / 40 in / 30 gal saved; bad Qty dropped; "abc" / "-5 gal" sizes kept | each listed under problems at the check; the rest imports |
| 34 Calculators comma | r6s-calc-comma | "0,5" read as 0.5 and saved to the tank | "⚠️ Use A Period For Decimals (3.5)" |
| 37 Edit Entry inch Top Off | r6s-topoff-edit | both boxes kept, inches won, 500 gal / 99 in saved | one-of (typing clears the other); 500 gal / 99 in refused with topCap wording |
| 40 Several Tanks / old schedule | d9s-fuzz-forms several; d9s-old-fields | blank Percent logged 30%; "10,5" shown as 30 with no note | "⚠️ Enter The Percent Changed"; "Saved Before: 10,5 (Can't Be Read; …)" |
| 41 Wording | d9s-voice; d9s-fuzz-forms log / edit / several | "whole number above 0" vs "0 To 100,000"; "Temp Must Be 0 To 1,000,000", "Can't Be Below 0" | one range per refusal ("Count Must Be A Whole Number From 1 To 100,000", "Min For Temp Must Be 32 To 120", "Amount Must Be More Than 0, Up To 1,000,000") |
| POLISH | d9s-fuzz-forms log | Expense How Many 0, dose / feed / treat amount 0 saved | refused |

Left as they were: a pasted "3⏎4" (jsdom only; a text box drops the line break before the app sees it); Pet Sitter notes
(the box already stops at 2,000 characters; the PDF font has no emoji).

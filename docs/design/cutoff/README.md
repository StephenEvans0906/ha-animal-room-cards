# Cut-Off Text (Dec 29 2026)

Every screen of Siphon, Corkbark and Leaflitter, and the three dashboard cards, measured in Chromium with worst-case
made-up data (40+ character names, $12,345.67, −$2,345.51, 1,250 livestock, 300 shrimp, long notes, Water Change Overdue
120d) at 320, 360, 412 and 800 px wide and at 412 px with 200% text (Android's largest font size).

Text counts as cut off when it ends in "…", is clipped by a box that hides overflow, splits a word mid-way ("Fis / h"),
or runs past its box or the screen. The sweep is `test/cutoff-rig.js`; the tests are test5000-test5008 (the three apps, in
three parts each) and test5009 (the dashboards). To add a screen: `docs/design/ecosystem/audit/screens.json`, or the
rig's `EXTRA` list (a title and the words to tap). To allow a deliberate clamp: the rig's `DELIBERATE` list.

Pictures: `before-*.png` drawn by e7e752a, `after-*.png` by this change, same data (`node docs/design/cutoff/capture.js`).

| Picture | Was | Now |
| --- | --- | --- |
| 01 Siphon stats, 320 | "1853" and "Livestock" split | 1,853; numbers and labels shrink together to fit (fitStats) |
| 02 Siphon Money tiles, 320 | "+$2,297…" | tiles shrink to fit, one per row when they still don't |
| 03 Siphon Breakdown, 412 | "Sup / plies", "Fis / h" (kit row rules on the table) | the table's own grid kept |
| 04 Siphon species chips | a pill inside a bigger pill, long names right-aligned, "ⓘ Clown Pleco" under "Clown Pleco" | one pill, left-aligned, "ⓘ Care" when it would repeat the name |
| 05 Siphon tank, 200% | hero emoji clipped, "Water / Change" | emoji at its size, labels wrap whole words |
| 06 Corkbark home, 200% | "Corkbar / k", "Anima / ls" | titles shrink to fit, labels wrap whole words |
| 07 Corkbark Today, 320 | names and notes split mid-word | rows wrap: the button goes under the name |
| 08 Corkbark Breeding, 320 | "Pairing" split in the top bar | Pairing / Clutch go under the title |
| 09 Corkbark status tiles, 200% | "Yesterda / y" | tile values shrink to fit |
| 10 Leaflitter home, 200% | "Coloni…" in the tab bar, "Problem / s" | tab names shrink to fit, stats two per row |
| 11 Leaflitter Money, 200% | "$12,…", "−$10,…" | tiles shrink to fit |
| 12 Leaflitter See All Money, 320 | "Sup / plies", amounts split | the table's own grid kept; the Breakdown stacks (name, then In / Spent / Net) |
| 13 Leaflitter Breeder Money, 360 | "−$10,000.16" split | stats wrap as whole tiles, a number never splits |
| 14 Leaflitter What Happened, 200% | "Purchas / e", "Add Speci / es" | buttons wrap as whole buttons |

Also: key / value rows (`.k-kv`) put a long value under its fact instead of splitting words; sheet footers ("Share As
Image") wrap whole buttons; "Remove Samples" / "Keep" wrap whole buttons.

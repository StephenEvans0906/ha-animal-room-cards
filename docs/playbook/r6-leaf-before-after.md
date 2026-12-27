# R6 Leaflitter fixes: Duet's repros before (main 4d219c7) and after (branch claude/r6-leaf)

Duet's part L and part U Leaflitter repros (`reports/2026-12-27-R6/partL/repro`, `partU/repro` on branch duet-reports),
run with `REPO=<checkout>` on a clean main worktree and on this branch, 27 Dec 2026.

| Repro | Main | This branch |
|---|---|---|
| r6L-nochange.js (every Edit screen, no change) | 16 WROTE / 26 KEPT | 3 WROTE / 39 KEPT (left: Edit Entry note trim, shared.js, finding 11/L14, owned by claude/r6-card; two first DOA reports on sales that had none, a real save) |
| r6L-dash-nochange.js (dashboard Edit Bin / Edit Supply) | 4 WROTE | 0 WROTE |
| nochange-leaf.js (3 old phones, Edit Supply) | 3 FAIL | none |
| leaf-supply-nochange.js | "✅ Saved: Leaf Litter", new `updated` | "No Changes", record unchanged |
| leaf-two-readers.js (card vs Pet Sitter Sheet, Colony Size chart) | 6 DIFF rows | 0 DIFF rows |
| leaf-monday-reset.js | "12/01/2026" / "Dec 7" stay Tended | all four shapes unchecked, Misting due |
| r6L-junk.js 1 (restore junk) | stored as written, nothing said | bad values left out of colonies, 4 log entries and 1 supply left out, the sheet names them |
| r6L-junk.js 2 (isopod_add tgt / guide) | `[150, 200]`, `["abc", 80]`, "no-such-entry" saved "ok" | refused; "Humid" / "70-80" saved as `{"moist":"humid","t":[70,80]}` |
| r6L-junk.js 3 (temperature readers) | four readers disagree | room check, popup, Edit Bin and sitter agree on every row |
| r6L-junk.js 4a (Available List, nothing typed) | "Prices Kept", Zebra #2 $30 → $15, Dairy Cow gets `sell` | nothing written |
| r6L-junk.js 4b (Ready 500, 8 to spare) | "500 Ready" copied | "⚠️ Dairy Cow: Ready Can Be At Most 8, …" |
| r6L-readers.js (Photo Timeline) | "Dec 7" → 2001-12-07 | 2026-12-07 |
| r6L-misc.js (quarantine "Dec 20"; days unticked) | tile/popup off, Edit Bin on; "No Changes" | on everywhere ("24 Days Left"); "⚠️ Tick In Quarantine To Use Quarantine Days" |
| r6L-recheck.js | "$1250.5", "Now 1 bags", popup Added "Dec 24, 2026" | "$1,250.50", "Now 1 bag", popup "Dec 7" |
| d9L-junkbin.js | Split into "🐛", "½", "0" made a bin | "⚠️ A Bin Name Needs A Letter, Like Dairy Cow B" |
| d9L-voice.js | isopod_log Sold / Loss "0" → ok | "How Many Must Be At Least 1" |
| d9L-more.js | Cull price 0 → Traded "Gave Away"; Starter Size "Must Be At Least 1" vs "Must Be 0 To 100,000" | Sold $0 (Free); both "Starter Size Must Be 1 To 100,000" |

The Home Assistant side (isopod_log 0, isopod_add tgt / guide / names, the Monday reset automation):
`docs/playbook/ha-prompt-2026-12-27-r6-leaflitter.md`.

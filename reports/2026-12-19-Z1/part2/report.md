Report for Z1. Full regression (part: N1, N1R, W1 and the campaign and round scripts not run by the other helper)
Commit tested: 6c8ebce

Every script was copied to `/root/w/z1h/run/<report folder>/` (the reports in /root/w/dr are untouched) and run there one
at a time with `REPO=/root/w/zw2 NODE_PATH=/root/w/zw2/node_modules`, a 10-minute timeout, in the time zones its report
used. Outputs were compared with the saved ones after masking clock times, dates, ids and timings
(`tools/cmp.py`, `tools/cmpdir.sh`). Each difference was traced to a commit or decision in `git log c16fc48..6c8ebce`
(W1 fixes, `docs/w1-fixes.md`, item numbers = W1 report numbers), `docs/batch1-fixes.md`, or the round reports.
To tell "changed since W1" from "older", the same script was re-run on unpacked copies of older commits
(`git archive <sha> | tar -x`, nothing written to the repo): 42263bf (F), 7d3005c (N1R), c16fc48 (W1).
Run log with exit codes and times: `out/runlog.txt`; campaign outputs `out/campaign/`; my repros `repro/`, their output `out/repro/`.

## Release blockers (from this part)

1. **DATA, now fails (F walk): a Loss logged with no count and later given a count in Edit Entry is saved but never counted.**
   Broken since R4's 44f7754, not by the W1 commits. Details below.
2. **BROKEN, now fails (N1R search s13, s2_perf): every Search keystroke now formats every log entry.**
   At 50 tanks and 20,000 entries a keystroke takes 3 s in jsdom (W1: 20 ms). At 1,000 tanks it takes 41–49 s (N1R: 0.1–0.4 s).
   Introduced by the W1 Search change (3c4c21e). Details below.

## Counts

| Class | Scripts |
|---|---|
| now fails | 3 (F duet-F-walk; N1R search s2_perf and s13_keystroke_parts, which have one cause) |
| changed on purpose | 69 |
| still passes | 134 |
| still open | 16 |
| can't run / not a repro | 22 (harnesses, libraries, debug and stats helpers, superseded scripts) |

(Counted per distinct script. Identical copies in older folders count once, under the folder I ran them in. The table says
which copies they stand for.)

## Table

Legend: **pass** = still passes; **FAIL** = now fails; **purpose** = changed on purpose; **open** = still open; **n/a** = can't run or not a repro.

### Campaign scripts (2026-12-18-B … H); the `-r1` versions are the other helper's

| Script | Class | Reason |
|---|---|---|
| B/duet-B.js | purpose | R1 fixed B1–B6 (failed import keeps sync memory and the Undo copy, "This Backup Is Damaged Or Cut Off", "Not Shared"). Part 2 still copies the old app.js import steps (R1 replaced it with duet-B-r1.js). The FINDING lines left (3a, 3b, 4a) are the same as W1's run of the r1 copy. |
| C/duet-C.js | purpose | 47 of 48 FAILs: the script looks up "Spending by Category", now Title Case "Spending By Category" (R1 renamed it in duet-C-r1). C1 break-even fixed. The 1 remaining FAIL is C2 (free Export offers past years), accepted. |
| E/duet-E-odd-records.js | purpose | Odd HA records still draw with no crash. "1 Test Due" / "Water Test Never Logged" gone (W1 #8), "Edit To Add" (W1 #32). Patched copy: reads F's walk via `__dirname`. |
| F/duet-F-walk.js | **FAIL** | Edit Entry on the countless Loss, count set to 2: "Neon Tetra Now 7" is gone from the toast and the row stays 9 (should be 7). Everything else that differs is on purpose: delete of a move takes both halves (R9), Purchase wording, Title Case, the restore link (W1 #27), WC reminder panel, Pro off without build.json (7ae6967, fails closed), reminders name tanks (W1 #16). |
| F/measure.py | pass | Text-width estimate from hard-coded strings (doesn't read the code). Same numbers. |
| G/duet-G.js | open | Same 2 FAILs as when written ("connection gone from write 1": the message wording; R1 finding 4). App and dashboard match in every other step. Differences on purpose: pretty dates, Purchase, "Count Kept: A Later Count Sets It". Its "Delete the Move-out" step finds no row because the note now reads "Moved To" (W1 #32), so that step deletes nothing on both sides. |
| H/duet-H.js | open | Same SLOW items as before. Every timing is the same or faster (app start 1.6 s → 0.8 s, log 2.3 s → 1.1 s, recount 320 → 34 ms). |

### J and K, and their R3–R9 copies (run in 2026-12-18-R9/J-K, which holds all of them)

All scripts in J/repro, K/repro and R3–R8/J-K are byte-identical to the R9 copy, except `sweep.js` (J, R3, R4) and
`new/reg-loose.js` (R3, R4), which were also run. Compared with R9's `out/`.

| Script | Class | Reason |
|---|---|---|
| R9 repro: build-old, hist, j7-cleaned, mixed, r7-b2-app, r7-jlots-app, r8-jlots-retext-app, r8-rename-app, r9-jlots-sync-app, repro-old-entries, repro-rebase, sweep, upgrade-ops, upgrade-start, voice-after | pass (15) | Same output as R9 apart from clock times and ids. |
| R9 repro/r9-gone-app | pass | 6 of 6 OK. |
| R9 repro/r9-dupname-app | purpose | R9 new finding 2 fixed: the kept row is now "Otocinclus 2" (1) beside "Otocinclus" (4), 5 in all, as KNOWN_ISSUES says ("becomes Name 2"). |
| R9 repro/display-compare | purpose | Old vs new screen text. Only wording and UI differ (Title Case, Treat, "0 · Moved / Sold Out" W1 #7, 🔍). 0 writes on both sides. |
| K/repro: check-model, f1–f7 | pass (8) | Identical. |
| K/repro/case-diff | pass | Needs Python's case table (54 MB, not kept in the reports). Regenerated with `tools/make-py-case.sh` (Python 3.13). Same result as K: 55 lower, 55 upper, 6 trim differences. It doesn't read the repo. |
| new: reg-backdate-sweep, reg-backdate-upgraded, reg-dates, reg-edit-orphan(-j), reg-frozen, reg-loose, reg-lots, reg-notes | pass (9) | Identical. |
| new4 (5), new5 (6), new6 (5), new7 (7), new8 (5) | pass (28) | Identical. Their WRONG lines are the accepted ones R9 lists (r7-join 4d, r8-join 14 lines). |
| new9/r9-gone | pass | 80 OK, 0 WRONG. |
| new9/r9-texthist | purpose | R9 new finding 1 fixed: 49 OK, 0 WRONG (R9: 41 / 8). B1 now "lots" on both sides. |
| new9/r9-dupname, new9/r9-gone2 | purpose (2) | Same fix as r9-dupname-app. The 4 WRONG in r9-dupname and M4/M9 in r9-gone2 are now the wanted rows in another order. M6 and M10 are unchanged (rename into a removed name, the KNOWN_ISSUES trade-off). |
| R9 J-K tester/probe13 | pass | Identical. |
| J/repro/sweep.js, R3 & R4 repro/sweep.js (older versions) | purpose (3) | They expect an Added on "lots" to give 1. R5 decided text stays until a Count; the R9 copy has that and passes. (Each needs build-old.js first.) |
| R3 & R4 new/reg-loose.js (older versions) | purpose (2) | R5 found their plural expectations wrong (voice changed nothing); the R9 copy passes. |
| lib.js, applib.js, rlib.js, lib9.js, new9/dbg-m4.js | n/a (5) | Helpers and a debug script, not repros. |

### O (run in 2026-12-18-R3/O; the O originals are identical)

| Script | Class | Reason |
|---|---|---|
| a11y-walk | pass | 0 unnamed, 0 placeholder-only, 0 symbol-only controls. One more control per screen (the new buttons); the archived tank has 5 (W1 #22: no Log form). |
| contrast.js | purpose | Stops at once, as in R3: the CSS it checks for was fixed. |
| contrast-r3 | open | Same 61 ratios. The 3 non-text FAILs are R3's POLISH 10, unchanged. |
| focus-loss, r3-regress, r3-shell, r3-undo-steal | pass (4) | Same apart from ids and the new spoken label. |
| r3-graph | purpose | W1 #10: a tile with warnings isn't grey, and it now shows 📈 Nitrate Rising. |
| r3-headings | purpose | W1 #34 ("💧 Change All Shrimp Tanks"), and a new "Regular Doses" heading. |
| text-scale | pass | The new fixed sizes are photo thumbnails and the plant grid, not text. |
| boot.js | n/a | Harness. |

### P and Q (run in 2026-12-18-R9/P-Q; the older copies are identical unless listed)

| Script | Class | Reason |
|---|---|---|
| autobackup (Phoenix, Sydney, New York) | pass | Identical. |
| back, doubletap-app, doubletap-card, doubletap-confirm, lifecycle-save, lifecycle-sync, restore-signin, tokens, update | pass (9) | Identical to R3/R4. |
| q1-kept-sample-counts, q1b, q1c, q2-fixmain-overwrites-spare, q3-blank-name-dropped, q3b-blank-name-app, recount-owed, repair | pass (8) | Identical to their latest round. |
| firstrun | purpose | "panel offered again true": every new tank asks about WC reminders (W1 #11). |
| P/back, P/doubletap-card, P/lifecycle-save, P/tokens (the original P versions) | purpose (4) | P's findings, fixed in R3 (Back asks before dropping typed text, a waiting plan isn't replaced, Title Case lines). The updated copies pass. |
| harness.js | n/a | Harness. |

### Count stress testers (R5–R9 tester folders)

| Script | Class | Reason |
|---|---|---|
| R9 run14.js + lib14.js, all 15 batch18 runs (syncR, syncRL, leg2, syncL, full, rmrow_dead, rmrow, base1, base2, tokyo, leg1, sync, textL, textP, syncRLT) | purpose | Its oracle predates W1 Helper A (829f128). Unchanged, it flags W1's intended behaviour: editing one half of a Move now changes both halves (`entry-changed`), and an edit is refused when a *later* Loss, Sale or Move Out would go short ("… For The Later …"). Sample: 4 of 10 syncR seeds (`out/stress/unpatched-run14-syncR-10seeds.txt`). With those two rules taught to the oracle (`repro/stress14-w1/`, 8 lines, run as `REPO=<checkout> bash repro/stress14-w1/batch18-z1.sh syncR …`), every run matches R9 and W1: syncR 300, syncRL 294, leg2 398, syncL 294, full 200, rmrow_dead 150, rmrow 300, base1 300, base2 150, tokyo 300, leg1 300, sync 398, syncRLT 295 (`out/stress/summary.txt`). The failing seeds are R9's accepted ones. syncRL lost seed 7221, a move-half edit that W1 #1 fixed. textP (1230) and textL (2055) each flag one new seed, `edit-refused-text`. I traced both with dbg14: the move's date was edited to a day after the other tank's later Loss or Move Out, so the refusal is right. The oracle only judges the edited half's own (text) row. |
| R9 probe14.js (SKIPDEAD=1) | open | A–G clean. H and I flag `count` as in R9 (its open items), and the same on 7d3005c and c16fc48. |
| R8 run13, R7 run12, R6 run11, R5 run10 (base1's mix, 50 seeds each) | purpose (4) | Each 16 of 50 clean. All 34 failures are the same two W1 #1 / #2 kinds (`entry-changed` after a move-half edit; one "For The Later" refusal). Superseded by run14 above. The full batches (batch14–17) weren't re-run: run14 is their successor, with the same seeds and mixes. |
| R8 probe13, R9 J-K tester/probe13 | pass | Identical to R9. |
| R6 probe11.js `after` | n/a | Its harness merges without the app's `fish_recount` ("Nothing To Recount"). R7 replaced it with probe12, which runs the real sync. Same result on 7d3005c and c16fc48. |
| R7 probe12.js `after` | pass | "Recounted Tank A", Neon 5 = oracle (R6 blocker 2 stays fixed). |
| R6 probe11b, R7 probe12b | open (2) | "Only 5 Neon" on an old "lots" row with a negative start. R7 says the brief accepts it. |
| R5 run9.js | n/a | R5 replaced it with run10 and corrected its expectations. |
| dbg10–14, stats12–14, lib9–14, p9lib, batch*.sh | n/a | Helpers and batch files. |

### N1 (2026-12-18-N1). Every N1 script is byte-identical to its N1R copy, so each was run once, in the N1R folder

Compared with N1's own output, every N1 DATA and BROKEN finding stays fixed or changed as `docs/batch1-fixes.md` decided,
the same as N1R said. The class for each N1 script is the class of its N1R copy below.

### N1R photos

| Script | Class | Reason |
|---|---|---|
| p1, p1b, p2, p2b, p4, p4b, p5, p5b, p7, p7b, p8, p8b, p9, p10, p13, p15, p16, p17 | pass (18) | Same output as N1R (p1 and p7 exit 1; their output is identical to N1R's). |
| p11-thirteenth-photo-one-transaction | purpose | N1R's release blocker fixed: after a restore leaves 18 photos, one new photo asks "This has 18 photos already" and removes 1 (N1R: 7). |
| p12-unattached-photos-delete | purpose | N1R BROKEN 2 fixed: a merged plant's photo stays attached; Export no longer offers to delete it. |
| p14-export-wording-and-delete-taps | purpose | W1 #33 Export line; the Delete asks once. |
| p3-import-drops-phone-photos | purpose | W1 #39 "No New Photos (All 13 Already Here)". |
| p6-plant-photos-never-shown | purpose | Its first part passes ("RESULT: ok"). It then stops: an unsaved plant has no 📷 any more (W1 #26/#31). |
| h.js, h2.js | n/a (2) | Harnesses. |

### N1R plants

| Script | Class | Reason |
|---|---|---|
| repro/crud | pass | Identical. |
| repro/sync | purpose | S6 (phone Start Empty, dashboard saves Edit Tank later): the plants from the note now appear on both sides (N1R: empty list kept). The dashboard's Edit Tank opens with the review shown, and Save now saves it (W1 #6). The script's own check (an array exists) still passes. See notes. |
| repro/mig | purpose | W1 #24: "on wood" tags On Wood, "on the trunk" no longer adds Emersed. |
| repro/noreview | purpose | Its FAIL is W1 #6 (Save during the review saves the list). |
| repro/perf | open | P4 still slow at 2,000 plants (Use These 5.1 s, Save 7.1 s; N1R 4.9 / 8.5). |
| repro2/parse | purpose | 13 of 20 notes read right (N1R 9): mixed sections with "Floating:", "x3", abbreviated genus and nested brackets are fixed. |
| repro2/parse-month, parse-extra | purpose (2) | N1R's regression fixed: "planted early Nov. Back: Rotala" no longer swallows Rotala. One sentence becomes a plant name ("Rotala grows fast"). |
| repro2/sync3 | purpose | N1R BROKEN 3 (M4) and CONFUSING 2 fixed: merged ids, cells, later rename, removal and new cell all kept. |
| repro2/more, m6 | pass (2) | Same apart from ids. |
| repro2/perfsave | open | Save 7.6 s at 2,000 plants (N1R 8.4 s). |
| repro2/parse-old, probe | pass (2) | Run fine. No saved output; they print the old parser's and the card's helpers' results. |
| repro2/notes20.js, lib.js | n/a (2) | A data module and the harness. |

### N1R search

| Script | Class | Reason |
|---|---|---|
| s13_keystroke_parts | **FAIL** | Results HTML for one keystroke: 40–49 s (N1R 0.10–0.14 s); searchModel alone 1.0 s (N1R 12–19 ms). |
| s2_perf | **FAIL** | Each keystroke on the 1,000-tank set: 41–47 s (N1R 0.3–0.4 s). It ran 6 minutes. |
| s3_open_cost, s6, s7, s8, s11, s12, s16, s17, s20 | pass (9) | Same. |
| s9_hall_log | open | Same as N1R: Hall Log catch mode not in the fix brief. |
| s18_money_and_gone, s19_money_all_sales | open (2) | N1R BROKEN 1 (Search → General sale draws every sale) unchanged, as W1 #43 was skipped. |
| s1_search | purpose | Android Back closes a plant's history first (W1 #40). |
| s4_combo_dump, combo_popup.html | purpose | W1 #4/#8 ("WC Due (None Logged Yet)"), #15 ("🩺 Neon: 18 Days Left"), spoken labels (#41). |
| s5_buttons | purpose | W1 #41 "Tap Again To Delete" (the script then taps twice and the delete toasts). |
| s10_archived_combo | purpose | W1 #4/#10: the schedule counts from the tank's start and includes Rising. |
| s14_general_editor | purpose | N1R CONFUSING 2 and 3 fixed: typing in the search box no longer counts as an edit; the General editor has Delete. |
| s15_fold | purpose | W1 #42: Ø, ß and Ł fold. |
| harness.js | n/a | Harness. |

### N1R treatment (every saved boot × time-zone combination: 67 runs)

| Script | Class | Reason |
|---|---|---|
| t2, t7, t8r, t9, t12, t13, t16b | pass (7) | All PASS, as on N1R (only a "named" field, ✅ on a dosed tile, or the delete wording added). |
| t6, t8 (N1's version), t10, t11, t16 | open (5) | Same FAILs as N1R in every zone (t6 1, t8 2, t10 2, t11 2, t16 3: N1R's CONFUSING items). |
| t1_treat_midnight | purpose | 2 FAILs "day after: no box": the box now reads "Finished Paraguard: 2 Of 3 Doses Given" for 7 days (W1 #17). No tile badge. |
| t3_treat_two_edit | purpose | 1 FAIL: the check compares JSON exactly, and dueSchedule now carries `named` (W1 #16). |
| t5_quarantine | purpose | 3 FAILs: a 0 row has no quarantine line (W1 #7); the tile badge names the row and shows "Quarantine Done" on the clear day (W1 #15). |
| t14_qt_days | purpose | 5 FAILs check the `qSince` field. A row added with a count in Edit Tank is now logged as an Added (W1 #12), so its quarantine counts from that entry. Every Clear On / In Since date the user sees still passes. `repro/qt-blank-row.js` checks a row added with no count: it still gets qSince and the right date. |
| t15_dose_to_treat | purpose | N1R CONFUSING fixed: 2 PASS (was 2 FAIL). |
| t17_badges_otto | purpose | Never-logged doses aren't due at once (W1 #8). Switching on Quarantine now gives Otto a quarantine line and Move asks first, so the move in its count check doesn't happen. |
| smoke | pass | Runs (no checks). |
| h.js, hx.js | n/a (2) | Harnesses. |

### W1

| Script | Class | Reason |
|---|---|---|
| first-hour/walk1, walk2 | purpose (2) | W1 #3, #4, #8, #11, #13, #15, #29, #32, #33. Full Log 14 → 12 because the blank Trim and blank Dose are no longer saved (W1 #13). |
| first-hour/walk3 | purpose | Stops at P3: Quarantine Days without the switch is now refused (W1 #14). With that step made tolerant (`run/…/walk3-z1.js`), P4–P9 show W1 #7, #8 and #29 fixed. |
| first-hour/walk4 | pass | Same apart from ids. |
| first-hour/explore1 | pass | Runs; no saved output. |
| week/week | purpose | 10 days with W1 B's schedule, reminder, treatment and quarantine changes. End counts identical; all reminders name tanks. |
| week/extra | purpose | S1–S4 now PASS (were the W1 findings). It then stopped at S5 on the removed 💊 Dosed Today button (W1 #9). With that click made tolerant (`extra-z1.js`): 9 PASS, 0 FAIL. |
| week/blankwc | purpose | W1 #11. |
| week/midnight | purpose | Stops on the same removed button (W1 #9). Made tolerant (`midnight-z1.js`): the popup still moves to Day 2 at midnight. |
| upgrade/a_make82 | pass | Identical (build 82's own code). |
| upgrade/b_upgrade | purpose | W1 #5, #24, #28, #33, #39. Both phones identical, counts unchanged, photos byte for byte. |
| upgrade/c_extra | purpose | Stops at §2: Save during the review now saves the list (W1 #6), so the review isn't offered again. §3–6 are not reached. |
| search/room, s1–s9 | purpose (10) | W1 #1, #2, #7, #11, #18–23, #40, #41. s7 edits are now refused ("Only 2 Kuhli Loach … For The Later Moved Out Of 5"); s8 edits both halves. |
| first-hour/lib.js, upgrade/lib.js, search/lib.js, week/h.js, week/setup.js | n/a (5) | Harnesses. |

## Details of every "now fails"

### 1. DATA: a countless Loss edited to a count is never counted (F walk)

- Repro: `REPO=<checkout> node /root/w/z1h/repro/edit-countless-loss.js` (exit 1 = FAIL; output `out/repro/edit-countless-loss.txt`).
  1. A new tank, Log Added Neon Tetra 12.
  2. Log a Loss with no count ("Count Not Changed").
  3. Edit that Loss: count 2, Save. The toast says "✅ Saved: … Loss · Neon Tetra · 2".
- Expected: Neon Tetra 10 (12 − 2), and the toast says "Neon Tetra Now 10", as on 42263bf.
- Actual: Neon Tetra stays 12. The stored entry keeps `fx: {tank}` with no `row` or `rid`. A full `fish_recount` (as after a sync or at app start) also
  leaves 12, so the row's count isn't its baseline plus the log, and nothing repairs it.
- Cause: `app/www/fishlogic.js:578` treats an entry whose `fx` has a tank and no row as "changed no row, so it counts on none".
  `fishEdit` (`:890`) clears `fx.row` only when What or the tank changes, so a count added later leaves the entry on no row.
  The same code runs on the dashboard.
- Broken since 44f7754 ("Duet R4 fixes: no more frozen rows", bisected over first-parent commits 42263bf..7d3005c with
  `bisect-test.sh`). Not by the W1 commits: the same on 7d3005c and c16fc48. The F walk was not re-run after R1, so no round caught it.
- Fix idea: when an edit gives a count to an entry with `fx: {tank}` and no row, drop that `fx` (or match the row by name, as
  for a new entry), then recount.

### 2. BROKEN: Search formats every log entry on every keystroke (N1R s13, s2_perf)

- Repro: `REPO=<checkout> node /root/w/z1h/repro/search-keystroke-cost.js` (exit 1 = some keystroke over 1 s; output `out/repro/search-keystroke-cost.txt`).

  | Room | 6c8ebce, per keystroke | c16fc48 |
  |---|---|---|
  | 10 tanks, 1,000 entries | 105–129 ms | 4–11 ms |
  | 20 tanks, 3,000 entries | 325–378 ms | 5–9 ms |
  | 50 tanks, 5,000 entries | 754–769 ms | 7–10 ms |
  | 50 tanks, 20,000 entries | 2.9–3.1 s | 15–20 ms |
  | 1,000 tanks, 20,000 entries (s2_perf) | 41–47 s | ~0.3 s (N1R) |

- jsdom on this shared box. H measured a mid phone at about 4× jsdom, so 5,000 entries would be about 3 s per key on a phone.
- Cause: `cards/animal-room-cards.js:3051` passes `fmt` (`_formatLog`) to `searchModel`, and `searchModel` (`:1279-1287`) formats
  every log entry and runs `pretty(d.date)` for every keystroke before matching. The input handler (`:3433`) re-runs it on each key.
  `_formatLog` costs about 2 ms per entry on the big set.
- From the W1 Search change (3c4c21e, W1 #18 "matches the drawn line").
- Fix idea: build the drawn line once per entry and cache it with the model (or match the cheap stored fields first and
  format only candidates), and debounce the input.

## Notes

- **Plants: a second device's Edit Tank Save now accepts a note's plants** (`run/2026-12-19-N1R/plants/repro/sync.js` S6).
  The phone taps Start Empty. The dashboard, not yet synced, opens Edit Tank (which shows the review), changes WC days and
  saves. With W1 #6 that Save keeps the note's 2 plants, and the dashboard's newer record wins. On c16fc48 the empty list was
  kept. This follows W1 #6, but a user who only edited WC days didn't mean to accept plants. Worth a decision (CONFUSING).
- **AGENTS.md:134** still says `qSince` is set when a row is added by hand in Edit Tank. Now that's only true for rows added with
  no count (POLISH, doc).
- **G's and the r1 copies' "Delete the Move-out" step** looks for `/Moved to/` and silently finds nothing since W1 #32. The other
  helper's duet-G-r1.js has the same lookup.
- **Count stress for whoever runs /root/w/h9 (run14) on this commit:** unchanged, it now flags W1 #1 / #2 behaviour as
  failures (move-half edits change both halves; "For The Later" refusals). That's the oracle, not the app.
  `repro/stress14-w1/lib14.js` is lib14 with those two rules added (search "Z1"). With it every run matches W1/R9.
- **Old commits** used for "since when" checks were unpacked with
  `mkdir old/<sha> && git -C <checkout> archive <sha> | tar -x -C old/<sha> && ln -s <checkout>/node_modules old/<sha>/`
  and deleted afterwards (they hold files over 1 MB). `bisect-test.sh` re-creates the one it needs.
- **Not re-run:** H's profile (`PROF=1`) and DUMP variants, and R5's `run9.js` (R5 replaced it with run10 and corrected its expectations).
- **Files over 1 MB** made while running (J's `old-phone-files.json`, the unpacked old commits, Python's case table) were deleted
  or kept outside OUT. `tools/make-py-case.sh` remakes the case table.

Release blockers: 2. (1) DATA: a countless Loss given a count in Edit Entry is never counted (app/www/fishlogic.js:578, :890; since 44f7754). (2) BROKEN: every Search keystroke formats the whole log (cards/animal-room-cards.js:3051, :1279-1287; since 3c4c21e), 3 s per key at 20,000 entries.

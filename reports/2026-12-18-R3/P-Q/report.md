# R3 re-check of P and Q
Commit tested: 634cdd0 (counts-from-log). Earlier reports were on acabbcd.

How: the P and Q repro scripts were copied to `reports/2026-12-18-R3/P-Q/repro/` and run against `a checkout of counts-from-log at 634cdd0` (P) and `a checkout of counts-from-log at 634cdd0` (Q). New outputs are in `repro/out/`. `harness.js` needed no change. Four old scripts got extra cases, each marked "R3" in the script: `tokens.js` (case e2), `back.js`, `doubletap-card.js`, `lifecycle-save.js`. New scripts: `recount-owed.js`, `repair.js`, `doubletap-confirm.js`, `q1c-kept-sample-fixed.js`, `q3b-blank-name-app.js`. Nothing in any worktree or git was changed.

Numbering: this report uses the brief's names. Q1 = start-up repair (script `q2-fixmain-overwrites-spare.js`). Q2 = Clear Samples (scripts `q1-*.js`, `q1b-*.js`, new `q1c-*.js`). Q3 = blank name.

## P findings

| Finding | Status | Evidence |
|---|---|---|
| P1 DATA: count wrong on both sides after a sync cut off near the end | Fixed | `lifecycle-sync.txt` case 2: "drop after phone took HA's changes … network back, Sync Now x2: phone Neon 7, HA Neon 7, log says 7 · recount ran: true". Was Neon 8 on both sides. |
| P2 DATA: double tap on Undo Last Sync / Restore Automatic Backup / Sign Out confirms at once | Fixed | `doubletap-app.txt`: "Undo Last Sync x2 (gap 0): log entries 2 -> 2", "Restore Automatic Backup x2 (gap 150): 2 -> 2", "Sign Out x2: signed in = true". A real second tap still works: `doubletap-confirm.txt` "Undo Last Sync, taps 700 ms: log entries 2 -> 0", "Sign Out, taps 700 ms: signed in = false". |
| P3 BROKEN: "Tap Sync Now To Try Again" did not retry the recount | Fixed | `lifecycle-sync.txt` case 3: "tapped Sync Now: recount ran again: true". |
| P4 BROKEN: plan on screen silently replaced on resume or after a card save | Fixed | `lifecycle-save.txt` case 2: plan text "1 tank added" before and after resume. Tapping Sync on the old plan now shows "Things changed since you looked. Here's the new plan:". Case 3: plan unchanged 4.8 s after a card save. |
| P5 BROKEN: sign-in after an Android restore syncs with old sync memory, no plan | Fixed | `restore-signin.txt`: "1 tank(s) … plan asked first true · phone tanks now 1". Was: tank removed. |
| P6 BROKEN: renewal that never answers leaves sync stuck | Fixed | `tokens.txt` e2: after 21 s "Sync Now disabled false · line ⚠️ Not Synced: Can't Reach Home Assistant (Tap Here)", status "…It took too long to answer (timed out)." Request carries "connectTimeout 15000 readTimeout 15000". Next Sync Now: "✅ Synced". |
| P7 CONFUSING: Back drops a typed Log form, Move or rack water change silently | Fixed | `back.txt`: "Log form typed in tank popup … ⚠️ Not Saved Yet. Tap Again To Discard"; same for "Move, typed count" and "Shrimp rack water change, typed". |
| P8 POLISH: double tap on toggles undoes itself | Fixed | `doubletap-app.txt`: Reminders x2 → "pref now {on:false}", "✅ Phone Reminders Off"; Temperature x2 → "°C". `doubletap-confirm.txt`: "Preview Free x2 (gap 0): … -> Show Pro Again". |
| P9 POLISH: wording (Title Case lines, missing period) | Fixed | All `syncLine` texts and the banner are Title Case ("⬆️ Update Available: Build 95 (Tap To Install)", `update.txt`). `tokens.txt` b: "…Unable to resolve host. Your phone data still works…". |

## Q findings

| Finding | Status | Evidence |
|---|---|---|
| Q1 DATA: start-up repair writes over the only good copy | Partly fixed | Reported case fixed: `q2-fixmain-overwrites-spare.txt` "start 2: log entries shown = 40 lost = {}". `repair.txt` cases 1-5 clean. But the same overwrite still happens when start-up undoes a cut-off save of a big list: see New finding 1. |
| Q2 DATA: Clear Samples keeps a used sample tank whose numbers have no log | Fixed | `q1c.txt`: row is now plain `{"name":"Betta","count":1}`. "Loss 1 Betta: ok · count now 0", "Added 2 Betta (no loss first): ok · count now 3", "fish_recount: Nothing To Recount · Betta row now count 1". Shrimp Rack: "Blue Dream Neocaridina 35" kept after recount; "Added 5 … 40". Note: the old `q1-kept-sample-counts.js` now prints "BUG REPRODUCED" by mistake. It logs the Loss and then the Added on the same row and expects 3; with the Loss now allowed, 1 − 1 + 2 = 2 is right. `q1c` checks each step from a fresh start. |
| Q3 CONFUSING: blank-name record Home Assistant still has is removed from the phone | Fixed (record kept) | `q3-blank-name-dropped.txt`: "phone ops: [] · needs review: false". `q3b.txt`: phone log 1, HA log 1 after two syncs. But the sync now ends "Sync Didn't Finish" every time: see New finding 2. |

## New findings

### 1. DATA: a cut-off save of a big list, then storage full at the next start, loses the whole list
- Script: `repro/repair.js`, case 6b (output `out/repair.txt`). Case 6s is the same with a small list, as a control.
- Steps:
  1. Log list of 40 entries. `bigList` set to 1000 so the journal keeps a patch, as it does for any list of 200,000 characters or more (`store.js:184`, about 700-800 real log entries).
  2. Add an entry. The app is killed half-way through writing `log.json`. Now `log.json` is torn, `log.json.new` holds the new list, and the journal holds a patch.
  3. Start 1 with storage full. `load()` undoes the cut-off save (right: 40 entries show). It then writes the undone list with `_writeOrPend` → `saveList`, which writes `log.json.new` first. That write is torn.
  4. The app is closed before the next save (for example to free space) and opened again.
- Expected: start 2 still shows 40 entries. The good copy is never written over while it is the only one (the rule the Q1 fix added).
- Actual: start 2 shows 0, `lost {"log":true}`. Problems say "no good copy of log was left" and "an unfinished change to log … was left out, because newer changes were saved after it". The second reason is wrong. `log.damaged.json` keeps only the 200-character torn main file, not the torn `.new` (half the list).
- Control 6s (small list, the journal keeps the whole old list): start 2 shows 40.
- Why: `_writeOrPend` (`store.js:331-332`) calls `saveList`, which writes `.new` before the main file (`store.js:350-356`). Here `.new` is the only good copy. With both files torn, a patch journal can't be applied (`store.js:261`, `!(hasPatch && j.patch[n])`), so the journal is dropped (`store.js:276`).
- Possible fix: in `_writeOrPend`, for a list read from its spare copy (`_fromSpare` / `_fixMain`), write the main file first (as `_repairMain` does), and `.new` only after it.

### 2. CONFUSING: a blank-name record in Home Assistant makes every sync say "Sync Didn't Finish … Tap Sync Now to try again"
- Script: `repro/q3b-blank-name-app.js` (output `out/q3b.txt`).
- Steps: linked phone; log a Sale and sync. In Home Assistant, rename that item to spaces. Tap Sync Now twice.
- Expected: the item is left alone on both sides, as the note says, and the sync counts as done.
- Actual, both times: line "⚠️ Sync Didn't Finish (Tap Here)", detail "⚠️ Left alone: 1 log item in Home Assistant with no name. ⚠️ Still different after syncing: 1 log. Tap Sync Now to try again." Sync Now can never fix it; only renaming the item in Home Assistant does. The "Synced" time is never updated.
- Where: `sync.js:333` calls `differences(store.lists, ha, clean.skipIds)`. The blank-name ids are added only to the `skip` set built inside `planSync` (`sync.js:93`, `index()` at `sync.js:44`), so `differences()` (`sync.js:211-221`) still counts them. App side: `app.js:621-624`.
- Possible fix: return the blank-name ids from `planSync` and pass them to `differences()` too.

## Regression checks (clean unless said)
- **Recount owed after a cut-off sync** (`recount-owed.js`): the owed file is written before the sync writes anything. Network back, then Sync Now: the count ends at 7 on both sides and the file is cleared. Further Sync Nows run no recount. The recount count matches a run with no drop (2: the sync's recount and the follow-up sync's recount).
  - Killed after the cut-off and opened signed in: recounted at start, then both sides 7, and the next Sync Now runs 0 recounts.
  - Killed and opened signed out: `owedRecount` runs once at start, so the phone is 7; Home Assistant stays 8 until the next sign-in.
- **Start-up repair** (`repair.js`):
  - Torn main: repaired, and `.new` is not touched.
  - Torn main, and the repair write torn or refused: start 2 still shows 40 and repairs again.
  - Torn `.new` only: 40 shown, no problem.
  - Both torn: empty, `damaged.json` kept (only the main file's text, as before).
  - The one gap is New finding 1.
- **Double-tap guards:** in the app, Undo Last Sync, Restore Automatic Backup, Sign Out, Reminders, Temperature and Preview Free all ignore a second tap within 0.5 s and accept one at 0.7 s. Sync Now, the plan's Sync and Replace Everything run once.
  - The card's save buttons (0 ms and 120 ms, `doubletap-card.txt`) save once each. Covered: Quick WC, Fed, Cleaned, Log, Add Tank, Purchase, Rack WC, and new in R3: Sale, Move, Edit Tank (top Save), new Supply.
- **Back before discarding** (`back.txt`, R3 lines):
  - A typed Log form, Move or rack water change asks first, and the second Back discards. Move goes back to the tank popup.
  - No question when nothing was typed, when the count was typed then cleared, when only Loss was picked, after the entry was saved, or when the rack % was set back to 20.
  - ✕ and the Escape key ask the same way.
- **Pause/resume with a plan waiting** (`lifecycle-save.txt`): resume and card saves leave the plan alone. Sync on the old plan shows the new plan with the warning, and a second Sync applies it. After the plan is gone, resume syncs as normal.
- **Android backup rules (read only):** `backup_rules.xml` and `data_extraction_rules.xml` now leave out `sync-state.json` and `recount-owed.json` along with the sign-in files, for cloud backup and device transfer. Separately, `haCallback` clears the sync memory when a sign-in is saved with none before (`app.js:734-739`). Every restore case then starts with a first-sync plan:
  - Restored data and no sign-in: plan shown (`restore-signin.txt`).
  - If the encrypted sign-in (capacitor-secure-storage-plugin keeps it in SharedPreferences, which isn't excluded) comes back but can't be decrypted: `loadAuth` returns null, which is the same case.
  - If it does decrypt: there is no sync memory, so the plan is shown.
  - `before-last-sync.json`, `lost.json` and `owner.json` are still backed up. I found no harm from them.
- **Unchanged and still clean:** `firstrun.txt`, `update.txt` (only the new Title Case), and `autobackup` in Phoenix, Sydney and New York (same as before).

# Playbook: bring the Reptile and Isopod HA pages up to Siphon's level

**Now on:** Reptile: done (R0–R10, 2026-12-23) · Isopod: done (I1–I9, 2026-12-23)

**Scope: everything, unattended.** Stephen asked for the full job, run in the background with no input from him:
every item below is done, in order, to the end. Nothing here waits for him. Where a choice is needed, the playbook gives
the default: take it, and record it in `docs/playbook/DECISIONS.md` (date, card, phase, what you chose, why, how to
undo) so he can review later. Never stop to ask. The only reasons to stop are in "When to stop" below.
Tick each box (`- [x]`) in this file as you finish it, in the same commit, so the other chat and the next session can
see where things stand.

Goal: before either page becomes an app, give the Reptile Room and Isopod Grove dashboard cards the fixes, guards and
features the Fish Room card gained while it became Siphon. One coding chat per card works from this file. Porting to an
app comes later and follows `docs/APP_PLAYBOOK.md`.

Read first, in this order: `CLAUDE.md` (supervisor job, release steps, phone ping), `AGENTS.md` (code rules), this file,
then your card's survey: `docs/playbook/reptile-survey.md` or `docs/playbook/isopod-survey.md`. The surveys hold the
full port lists, line numbers and bugs found by reading (written 2026-12-23 against commit c525c3c; line numbers drift).

## Rules for running chats side by side
Three chats may push to `main` at the same time: Reptile, Isopod, and the Siphon/Fish chat.
- **Files you own.** Reptile chat: `cards/reptile-room-card.js` (moved out of animal-room-cards.js in R0) and the reptile HA scripts. Isopod chat: cards/isopod-room-card.js and the isopod HA scripts. The Siphon chat owns `FishRoomCard`, app/ and
  the fish scripts. Don't edit another chat's area.
- **cards/shared.js** changes Fish, Reptiles, Isopods and the Siphon app at once. Prefer an override inside your own
  card. If a shared change is truly needed: one small commit that touches only shared.js plus its test, run the full
  `npm test`, and say so in the commit title ("shared: …"). The Reptile chat may do this. The Isopod chat overrides
  in its own file instead; if that's impossible, it makes the shared commit under the same rule and logs it in
  DECISIONS.md.
- **Reusing fish code.** Fish helpers that are module-level consts in animal-room-cards.js (`titleName`, `agoT`, `toCsv`,
  `fmtCount`…) can be called from reptile methods as they are. Methods on `FishRoomCard` (`_once`, `_formKey`,
  `_cancelOk`, `_ph*`, search) are copied into your card or moved to shared.js under the rule above; never edit them in
  place for your card's sake.
- **Before every push:** `git fetch && git rebase origin/main`, then `npm run build && npm test`, then push. Never
  hand-merge `dist/`: after a rebase, rebuild it. Never force-push.
- **Test numbers:** Reptile 200–249, Isopod 250–299 (Siphon keeps 124–199). Add each to `test/run.js`.
- **Dashboard pin:** after CI is green, point the dashboard resource at *your* commit's full sha (CLAUDE.md step 4).
  Your commit sits on top of everyone else's, so the pin always moves forward. Check the CDN sha256.
- **HA scripts:** never rename or remove a script, list or field (AGENTS.md). Read a script live before changing it;
  mirror every rule the card relies on.
- **Phone ping:** one per finished job, as CLAUDE.md says.
- **Cheap by default:** helpers on Sonnet; the main chat checks every data bug itself before fixing.

## Running unattended
- **No questions.** Don't use AskUserQuestion and don't end a turn waiting for a reply. Decide, log it in DECISIONS.md,
  keep going. If unsure between two options, pick the one that changes less stored data and is easier to undo.
- **Keep going.** After a phase's release, start the next phase in the same turn. Don't summarize and stop.
- **Protect real data first.** Before the first change to any HA script or list in a phase, save the script's current
  YAML to `docs/playbook/backups/<script>-<date>.yaml` (no secrets in it) and read the list live. Make script changes
  additive: new fields and branches, never removing or renaming a script, list or field. Test a script change on a
  copy-safe input (a test record you then delete) before relying on it.
- **When to stop** (ping "🛠️ Workshop: needs you" with one line, then stop): a change would delete or rewrite existing
  records in an HA list in bulk; a script change fails and the old script can't be restored; CI stays red after two
  fix attempts on the same failure; or usage is about to run out (stop at a phase boundary, write where you got to at
  the top of this file).
- **Bulk data changes** (e.g. converting `last_care` text to dates, adding ids to old records) are allowed only as
  a migration that keeps the old field, runs once, is idempotent, and is checked by reading the list after. Record it
  in DECISIONS.md.
- **Progress:** tick boxes here as you finish them, in the same commit. Keep a one-line "Now on: Phase X" at the top.

## How every phase ends
Build, full `npm test`, commit, fetch + rebase, push, CI green, dashboard pin to your sha (CDN sha256 checked), a few
plain lines to Stephen, one phone ping. If usage runs low, stop at a phase boundary: nothing half-done. Each phase lists
its tests; every bug fixed gets a test that failed before the fix.

## Things both cards get (do these in each card's own phases below)
These are what the Fish card already has. Copy the pattern into your card (or lift to shared.js under the shared rule).
- **Discard guard:** tap outside, ✕ or Back on a form with changes asks "Discard Changes?"; Cancel discards; ✕ on a
  nested editor goes back one layer. Fish `_formKey`/`_edSig`/`_backdropClose`/`_cancelOk`/`_closeTo`/`_viewKey`.
- **Double-tap guard:** a second tap within a moment says "Just Saved That" instead of saving twice (`_once`,
  `_busyMark`, busy block in `_logVia`). Buttons show busy while saving.
- **Number and date rules** in every form (`_rules()`, `ARC.readNum`/`readDate`): no blank, future, impossible or
  far-past dates; no negative or absurd numbers; commas in money accepted; refusals start with ⚠️ (`_refuse`).
- **Edit Entry safety:** only relevant fields per kind, required fields can't be emptied, a select never silently
  picks its first option (`_editShown`/`_editRequired`/`_editCheck`/`_editFields`).
- **Stale-edit refusal:** a form open while the list changes underneath never writes old values back; save only the
  fields that changed (`_formBase`, `_saveTank`).
- **Real Undo / delete:** entries record what they changed (`fx`), and delete or Undo puts it back. Undo on every
  save, including archive, add, bulk actions.
- **Bad-record guard:** one odd record shows a "Can't Show This Record" tile instead of blanking the page
  (`cleanTank`/`cleanLog`/`brokenTank`/`_tile`).
- **Names:** saved capitalized (`titleName`), near-duplicate check "Did You Mean…?" (`nameMatch`/`_askName`); renames
  carry their log entries, photos and Money.
- **Wording:** Title Case for labels, buttons, toast headlines, statuses, placeholders; sentence case for sentences (AGENTS.md rule 4); facts not how-to; dates in screen format
  (`_nice`); counts with thousands separators (`fmtCount`); "Fed Today"-style relative times (`agoT`).
- **Layout:** works at 320, 360, 412 px and at 200% text; long names wrap; no clipped buttons; tap targets 44px;
  test52-style Chromium check for each card.
- **Money parity:** Sale fees + Platform, purchase From, How Many, category memory, name suggestions, unpriced entries
  under Need A Look, rich Transactions, Money tile size setting, Edit blocked on summary-only entries.
- **Search:** 🔍 in the header over records, log and notes, with edit/delete from results.
- **Photos:** record banner + tile thumbnail + photo on log entries; viewer with delete; rename/orphan handling
  (device-local, as on the Fish card).
- **Due list:** one `dueSchedule()` per card feeding the header summary (and later the app's reminders and widget);
  per-record schedules with blank = default, 0 = none; overdue keeps counting; alerts age out.
- **Supplies:** On Hand / Low / Expires list with Used and Bought, and low/expiry in the header.
- **Online orders:** "Not Arrived Yet" → Arrived (with dead on arrival / count) or Cancelled.
- **Quarantine and treatment courses:** start/end dates, "Quarantine Done", dose-given-today, finished.
- **Export:** CSV per list and a full backup (all lists, settings), Copy and Download.
- **Old entries reachable:** "Show More" on every short history list.
- **Performance:** cache the model between renders (fish `_model()` cache).
- **Sync-ready data (for the app later):** `id`, `updated`, `v` on every record, deletion markers list, JSON entries
  instead of summary-only lines. Needs HA script changes: read the script live, add fields without removing any.
- **Rules in one place:** card rules mirrored in a pure `app/www/<card>logic.js` the dashboard runs too
  (docs/APP_PLAYBOOK.md Phase 1), so the app port later is a lift, not a rewrite.

## Reptile Room: the full job
Survey: `docs/playbook/reptile-survey.md`. Tests 200–249.

### Phase R0: own file (no behaviour change)
- [x] Move `ReptileRoomCard` and its registration into `cards/reptile-room-card.js`. Helpers it uses from the top of
  animal-room-cards.js come from `window.ARC` or are copied in. Don't change shared.js or the Fish card here.
- [x] Add it to `build/build.js` (dist still holds all three cards, same resource) and to the syntax check in
  `test/run.js`; point reptile tests at it; `.github/workflows/apk.yml` paths unchanged (Siphon doesn't load it).
- [x] Whole suite passes; dashboard Reptiles page checked after pinning. Update "Files you own" above and AGENTS.md.

### Phase R1: stop data loss and silent changes
- [x] Discard guard on Edit Animal, Purchase (incl. new animal), Sale, Edit Entry, log form, freezer forms.
- [x] Double-tap guard on Pulled / Fed / Refused, quick buttons, Weigh, Log, Bought, Recount (a double tap logs twice).
- [x] Keep the Undo toast after Weigh (the prey % toast replaces it); show prey % in the same toast.
- [x] Edit Entry: a select with no matching option no longer saves the first one (shed with no quality → "Clean";
  `reading` → "note"; expense → "Supplies"). Per-kind fields and required fields.
- [x] Shed quality and "No Feed Tracking" survive a redraw (SH `_restore` restores only `.value`).
- [x] Stale-edit refusal + changed-fields-only save on Edit Animal.
- [x] Bad-record guard on tiles, feeding list, freezer and log.
- [x] New animal + its expense saved together (or the animal removed if the expense fails), with one Undo.

### Phase R2: input rules
- [x] `_rules()` + `readNum`/`readDate` for weight, prey g, freezer qty/price, feed days, prey %, price, acquired,
  log date. Future and blank dates refused.
- [x] Prey % can be cleared (both boxes empty saves "none").
- [x] Edit Animal's Paid uses the same money rule as Purchase ("1,250" accepted everywhere, "abc" nowhere).
- [x] Weight sanity: a jump over ~25% from the last weight asks "Tap Save Again If Right".
- [x] Freezer Recount and Bought get a date box (backdating allowed, future refused).
- [x] Remove the dead `data-flbuy` handler.

### Phase R3: Undo that really undoes (HA scripts)
- [x] First read live: does Fed lower the freezer count itself? What does deleting a feed / pull / buy put back? What
  does `reptile_update` do to old log summaries on rename? Write the answers in this file.
  **Answers (read live 2026-12-23):** `script.reptile_log` only adds a log entry (and, on a priced freezer Buy, sets that
  item's `unitCost`); it changes no animal record and no count. Fed does **not** lower the freezer count: only a Pull
  does, and the card works the count out from the log (last Recount + Buys − Pulls after it). Last fed / weight / shed
  and the feeding status are also worked out from the log, so deleting a feed / pull / buy / weight puts them back with
  nothing else to restore. `reptile_update` renames the todo item and the record's `name`; log entries point at the
  animal by `animalId`, so the history follows a rename; old summaries keep the old name as text (display only).
- [x] Entries store `fx`; delete and Undo restore freezer count, last weight, last shed, status, as the entry changed.
- [x] Undo for new-animal purchase, archive, unarchive, freezer recount.
- [x] Editing an entry's date or amount re-derives what follows (freezer count, last fed, last weight).

### Phase R4: wording, names, layout
- [x] Title Case: "Next Feed", "Feed Due Today", "No Feeds Logged", "In Blue, Feeding Paused", every toast, label,
  placeholder; ⚠️ on every refusal; dates in screen format; "Fed Today" style ago text.
- [x] Facts not how-to: drop "e.g." hints and long notes (Purchase hint, freezer price note).
- [x] Names saved capitalized (animals, freezer items, purchases); rename carries log, photos, Money.
- [x] Restore an **Add Animal** button (handler exists, button doesn't) with a duplicate-name check.
- [x] "No Schedule" shown quietly where feed tracking is off.
- [x] Layout audit at 320/360/412 px and 200% text: feeding-list rows and three buttons, freezer grid, weight chart,
  temp/RH history, Edit Animal rows, Money popup. Chromium test like test52.
- [x] AGENTS.md mentions a 📈 Sensors header button the card lacks. Default: fix AGENTS.md (the temp/RH history in
  each animal popup already covers it); log it.

### Phase R5: Money parity
- [x] Sale fees + Platform, purchase From (check `reptile_log` accepts each field before sending it).
- [x] Sale/Purchase "For" as an animal picker, pre-selected when opened from an animal.
- [x] Category memory, name suggestions, unpriced entries under Need A Look, rich Transactions.
- [x] By Animal section follows the chosen period.
- [x] Money tile Auto / Always Big / Always Small.

### Phase R6: find and look back
- [x] 🔍 Search over animals, log, notes, freezer, with edit/delete from results.
- [x] "Show More" on Recent (12), freezer history (12), weight and shed history.
- [x] Weight trend over the last 3+ weighings ("Losing Weight" alert) instead of last-two only; weight chart per
  period.
- [x] Shed history: interval between sheds, "Shed Due Soon" from the animal's average, incomplete-shed alert.
- [x] Feeding stats per animal: refusal streak alert (e.g. 3 refusals in a row), prey size vs weight (prey %) trend.
- [x] Cache `_model()` between renders.

### Phase R7: photos
- [x] Animal banner + tile thumbnail; photos on shed and weight entries; viewer with delete; rename/orphan handling.

### Phase R8: care schedules and due list
- [x] Per-animal schedules, all optional and blank by default (blank = not tracked, so nothing new shows as due until
  set): misting, water change, spot clean, full substrate change, calcium/vitamin dusting, soak. Enclosure gear with
  dates and action words (`GEAR_ACTS`): UVB bulb (default every 6 months once added), heat bulb.
- [x] `dueSchedule()` for the header summary (one copy of the feed rules; the HA sensor kept consistent).
- [x] "Tend All" bulk action (mist/water all) with Undo.
- [x] Temp/RH: off-target alerts age out; per-enclosure targets editable in Edit Animal; history range picker.

### Phase R9: new lists and logs
Default for every new list: a new HA todo list `todo.reptile_<name>` created with ha-mcp, empty, plus a page-settings
key to hide its section (shown by default only once it has an item). New log types are new `type` values in
`reptile_log`, added to the script without changing existing ones.
- [x] Supplies (substrate, supplements, feeder insects) with On Hand / Low / Expires.
- [x] Online orders: frozen feeder orders "Not Arrived Yet" → Arrived (freezer count goes up) / Cancelled.
- [x] Vet visits and medication courses (days, dose given today, finished); quarantine with start/end and
  "Quarantine Done".
- [x] Moving between enclosures and enclosure details (size, type). Breeding/pairing and eggs/clutch log, hidden
  until first used.

### Phase R10: export and app-readiness
- [x] CSV export (animals, feeds, weights, sheds, freezer, money) and full backup, Copy and Download.
- [x] Sync fields (`id`/`updated`/`v`), `reptile_deleted` markers, JSON entries for every log line.
- [x] Pure `app/www/reptilelogic.js` that the dashboard runs, mirroring `reptile_log`/`reptile_update`.
- [x] Final sweep: Sonnet helpers per TESTING.md streams A–D on the Reptile page; fix every DATA/BROKEN finding.

## Isopod Grove: the full job
Survey: `docs/playbook/isopod-survey.md`. Tests 250–299. Keep `I_THEME` exactly as it is; new parts use its variables.
Existing isopod tests that must stay green: test3, test8, test16, test108.

### Phase I1: stop data loss and silent changes
- [x] Discard guard on Edit Bin, Edit Entry, Add Species, Purchase, Sale/Trade, log note; ✕ goes back one layer.
- [x] Double-tap guard on Misted & Fed, Protein, Calcium, Sale quick buttons, Log, Tend All, Add, Research.
- [x] Edit Bin stale-count bug: an update arriving while the form is open no longer writes the old count back;
  changed-fields-only save.
- [x] Money: Edit blocked on old summary-only entries (would replace them with a near-empty record). Override in the
  isopod card; shared.js only under the shared rule.
- [x] Edit Entry per event: a real Event and Bin picker; only relevant boxes (no Price/Buyer on a misting); required
  fields (a sale's price, a Count's number).
- [x] Add/Research keep their typed text if they fail; busy guard while running.
- [x] Unarchive keeps a bin tended this week tended (Archive sets status completed today).
- [x] Bad-record guard per tile and in the log.

### Phase I2: input rules and counts
- [x] `_rules()` + `readNum`/`readDate` in every form.
- [x] Numeric count. Default: store `count` as a number plus `countNote` text. "20-30" → 25 with note "20-30";
  "1.5k" → 1500; "lots"/other text → count unchanged, note keeps the text, shown as "Not Counted". The old text field
  is kept (migration rule). The `isopod_log` script stops stripping to digits ("20-30" → 2030).
- [x] Refuse selling or losing more than the bin holds (`_overCount`); "Count Now N" in toasts (`_countNote`).
- [x] Edit Bin count change logs a Count entry.

### Phase I3: backdating and Undo (HA scripts)
- [x] Read `isopod_log`, `isopod_add`, `isopod_assistant`, the Monday reset automation live; write findings here.
- [x] Backdated Misted & Fed no longer marks the bin tended this week or overwrites a newer `last_care`; backdated
  Protein/Calcium/Mancae/Count never overwrite newer values.
- [x] `last_care` stored as a real date (YYYY-MM-DD), not "Dec 10".
- [x] Entries store `fx`; delete and Undo put back count, last_care, status, protein, calcium, mancae, problem.
- [x] Counts follow the log: baseline + Count/Sold/Traded/Loss in date order, so edit, delete and backdate recount.
- [x] Undo for Tend All (the ids are returned, then dropped), archive, add.
- [x] Species names are the join key: give bins an `id`, and make the `isopod_add` duplicate check case-insensitive.
- **I3 findings (read live 2026-12-23):** `script.isopod_log` wrote the event's date text ("Dec 10") into `last_care` / `protein` /
  `calcium` / `mancae` whatever the date, checked the bin off for any Misted & Fed (backdated too), and stripped counts to digits
  ("20-30" → 2030). `script.isopod_add` checked names case-sensitively and writes a summary-only "Added" line (no JSON; I9).
  `script.isopod_assistant` hands each bin's record (minus the care card) and the last 40 log summaries to Gemini, and runs its
  actions through `isopod_log` / `isopod_add` (so it gets every script fix). The Monday automation
  (`automation.isopods_monday_care_reminders_jennie`) reads only each bin's `status`: Mon 8:00 it writes the "Week of …" record
  from it, then resets every unarchived bin to `needs_action`; it never reads `last_care`, so storing YYYY-MM-DD is safe for it.
  Now: dates are YYYY-MM-DD and never move back; a Misted & Fed checks a bin off only when dated this week; every entry on a bin
  keeps `fx` (what it replaced); the card puts a bin back from `fx` + the entries left on delete / Undo / edit, and recounts
  from `countBase` + the counting entries (IsoLogic, test252).

### Phase I4: wording, names, layout
- [x] Title Case: "Type The Species Name", "Enter The New Count", "Every Bin Is Already Tended", "How Many",
  "Starter Size/Price", "Nothing Logged Yet"; ⚠️ on refusals; toasts in screen date format, not raw log lines.
- [x] Facts not how-to ("Care research runs…", "History fills in…", "✏️ Edit to add").
- [x] Species names saved capitalized, including Money Rename; rename carries log, weekly history, photos.
- [x] Edit Bin: starter size and price editable; rename a bin with everything following.
- [x] The title hardcodes the owner's name and the research prompt describes one home: make both settings, with
  today's values as the defaults so nothing changes on screen.
- [x] Layout audit at 320/360/412 px and 200% text: four quick buttons, long names, weekly cells, Money popup under
  I_THEME (chips must not fall back to HA's primary colour). Chromium test like test52.

### Phase I5: Money parity
- [x] Starter price reaches Money; purchases show How Many (`moneySpends` qty).
- [x] Purchase of isopods updates the bin count, or starts a New Bin from the purchase.
- [x] Sale: bin picker, category follows bin, Platform and Fees; Purchase From (`isopod_log` must accept the fields).
- [x] Rich Transactions, `hasSource`, unpriced under Need A Look, "General" treated as no bin, tile size setting.

### Phase I6: care schedules and due list
- [x] Per-bin schedules: misting (from `mist_schedule`, today only a flag), protein, calcium, leaf litter/substrate
  top-up; blank = default, 0 = none.
- [x] `dueSchedule()` and a header summary of what's due (replaces the Monday status reset as the source of truth).
- [x] Alerts that age out: mancae flag, open problems in the header, "No Count In 90 Days".
- [x] Weekly history grid keeps working from the log, not only the status flag.

### Phase I7: find, look back, photos
- [x] 🔍 Search over bins and log, with edit/delete from results (mind the header grid).
- [x] "Show More" on recent entries; colony growth chart from Counts.
- [x] Bin photo + tile thumbnail + photos on entries (needs bin ids from I3).
- [x] Cache the model between renders.

### Phase I8: new lists and logs
Same defaults as R9: new lists `todo.isopod_<name>`, sections hidden until used, new log types added to `isopod_log`.
- [x] Split a colony into a new or existing bin (both halves edited/deleted together).
- [x] Springtail cultures as bins with a kind (count "Not Counted", own care, no mancae).
- [x] Supplies (leaf litter, substrate, moss, calcium, protein food) with On Hand / Low / Expires.
- [x] Online orders for starter cultures: Not Arrived Yet → Arrived (with dead on arrival) / Cancelled.
- [x] Quarantine for new or mite-hit bins; mite treatment as a course.
- [x] Care card editable by hand; research and Ask box optional (`ask: false`).

### Phase I9: export and app-readiness
- [x] CSV export (bins, log, money) and full backup, Copy and Download.
- [x] Sync fields (`id`/`updated`/`v`), `isopod_deleted` markers, JSON entry for "Added" (`isopod_add`).
- [x] Pure `app/www/isopodlogic.js` run by the dashboard, mirroring `isopod_log`.
- [x] Final sweep: Sonnet helpers per TESTING.md streams A–D on the Isopod page; fix every DATA/BROKEN finding.

## Starter message for each chat
Paste into a new Claude Code chat on this repo (on the Home Assistant box), changing the card name, and leave it running:

> You're the supervisor for the **Reptile Room** card (or: **Isopod Grove** card) in this repo, running unattended in
> the background. Read CLAUDE.md, AGENTS.md, docs/HA_CARDS_PLAYBOOK.md and docs/playbook/reptile-survey.md (or
> isopod-survey.md). Do the full job: every phase of this card's checklist, in order, to the end, without asking me
> anything. Follow "Running unattended": take the playbook's defaults, log every judgment call in
> docs/playbook/DECISIONS.md, back up scripts before changing them, and keep going phase after phase in the same turn.
> Another chat works on the Fish/Siphon card and another on the other card at the same time: follow the side-by-side
> rules. Verify each bug before fixing it, add tests in your range, release each phase per CLAUDE.md (build, test, push,
> CI, dashboard pin, one phone ping). Use Sonnet helpers for sweeps and reviews. Stop only for the reasons in "When to
> stop", or when every box is ticked; then ping me a final summary.

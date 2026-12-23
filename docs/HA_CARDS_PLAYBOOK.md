# Playbook: bring the Reptile and Isopod HA pages up to Siphon's level

Goal: before either page becomes an app, give the Reptile Room and Isopod Grove dashboard cards the fixes, guards and
features the Fish Room card gained while it became Siphon. One coding chat per card works from this file. Porting to an
app comes later and follows `docs/APP_PLAYBOOK.md`.

Read first, in this order: `CLAUDE.md` (supervisor job, release steps, phone ping), `AGENTS.md` (code rules), this file,
then your card's survey: `docs/playbook/reptile-survey.md` or `docs/playbook/isopod-survey.md`. The surveys hold the
full port lists, line numbers and bugs found by reading (written 2026-12-23 against commit c525c3c; line numbers drift).

## Rules for running chats side by side
Three chats may push to `main` at the same time: Reptile, Isopod, and the Siphon/Fish chat.
- **Files you own.** Reptile chat: `class ReptileRoomCard` (cards/animal-room-cards.js lines ~33–1418 until step 0 moves it to
  cards/reptile-room-card.js) and the reptile HA scripts. Isopod chat: cards/isopod-room-card.js and the isopod HA scripts. The Siphon chat owns `FishRoomCard`, app/ and
  the fish scripts. Don't edit another chat's area.
- **cards/shared.js** changes Fish, Reptiles, Isopods and the Siphon app at once. Prefer an override inside your own
  card. If a shared change is truly needed: one small commit that touches only shared.js plus its test, run the full
  `npm test`, and say so in the commit title ("shared: …"). The Reptile chat may do this; the Isopod chat asks the owner
  first.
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

## Shared order of work (both cards)
Each phase ends with build, tests, commit, push, CI green and the dashboard pin. Stop after a phase if usage runs low:
every phase leaves the page better and nothing half-done.

1. **Stop data loss and silent changes.** Discard guard (tap outside / ✕ / Back on a half-filled form asks first;
   Cancel discards), double-tap guard on quick buttons, number and date rules in every form (`_rules()`), Edit Entry
   required fields so an edit never silently changes a value, bad-record guard so one odd record can't blank the page.
2. **Undo that really undoes.** Delete/Undo puts back what the entry changed, not just the log line. This touches HA
   scripts: read them first and add an `fx` (what it changed) to new entries, as the fish card does.
3. **Wording and layout.** Title Case everywhere, ⚠️ on refusals, names saved capitalized (`titleName`; a rename must
   carry its log entries), facts instead of how-to hints, and a 320–412px / 200% text audit (test52 is the model).
4. **Money parity.** Sale fees and Platform, purchase From, How Many, unpriced entries under Need A Look, category
   memory, name suggestions. Check the HA script accepts each new field before sending it.
5. **Features worth having.** Search, photos, due list (`dueSchedule`) and schedules, supplies, online orders,
   quarantine/treatment courses, export/backup. Ask the owner before each new list or log type.

## Reptile Room: what to do first
**Step 0, before anything else: move the Reptile card into its own file.** Today `ReptileRoomCard` lives in
cards/animal-room-cards.js with the Fish card, which Siphon also loads, so every reptile change touches a Siphon file.
Move it to `cards/reptile-room-card.js` (like `cards/isopod-room-card.js`), with no behaviour change:
- Move the class and its registration (`customElements.define`, `window.customCards` entry) as they are. The helpers it
  uses from the shared top of animal-room-cards.js (`esc`, `titleName`, `agoT`, date helpers…) either come from
  `window.ARC` in shared.js already or are copied into the new file. Do not change shared.js or the Fish card in this step.
- Add the new file to `build/build.js` so `dist/ha-animal-room-cards.js` still holds all three cards (same dashboard
  resource), and to the syntax check in `test/run.js`. Siphon (`app/scripts/copy-card.js`) keeps loading only
  shared.js and animal-room-cards.js, so the app gets smaller and never sees reptile code.
- Point any test that loads the reptile card at the new file. The whole suite must pass unchanged otherwise, and the
  dashboard Reptiles page must look and work exactly as before (check it after pinning).
- Commit it alone ("Move Reptile card into its own file"), then update the "Files you own" rule above and AGENTS.md.

Then, from `docs/playbook/reptile-survey.md`, in order:
1. Discard guard on Edit Animal / Add / Sale / Purchase / Edit Entry; double-save guard on Pulled / Fed / Refused
   (a double tap logs twice today); keep Undo after Weigh (the prey % toast replaces it).
2. Edit Entry: a select with no matching option saves the first one (a shed with no quality becomes "Clean"; a
   `reading` becomes "note"; an expense gets "Supplies"). Fix with `_editShown`/`_editRequired`/`_editCheck`.
3. `_rules()` + `readNum`/`readDate` for weight, prey g, freezer qty/price, feed days, prey %, price, dates; prey % can
   be cleared; shed quality and "No Feed Tracking" survive a redraw.
4. Put back an **Add Animal** button (the handler exists, the button doesn't), with a duplicate-name check.
5. Wording, capitalized names, phone-width audit; then Money parity; then search, photos, schedules (misting, water,
   spot clean, UVB bulb as dated gear).
**Check in HA before step 2's undo work:** does Fed lower the freezer count itself, and what does `reptile_update` do to
old log summaries on rename? AGENTS.md mentions a 📈 Sensors header button the card doesn't have: ask the owner whether
to add it or drop the line.

## Isopod Grove: what to do first
From `docs/playbook/isopod-survey.md`, in order. Keep `I_THEME` exactly as it is.
1. Guards: discard guard on every editor, double-tap guard on the quick buttons and Log, number/date rules.
2. **Bugs in the `isopod_log` script:** a backdated Misted & Fed marks the bin tended *this week* and overwrites
   `last_care`; backdated Protein/Calcium/Mancae/Count overwrite newer values; the count is stripped to digits
   ("20-30" → 2030). Fix in the script (read it live first) and the card.
3. Edit Bin writing a stale count back over a newer one (an update arriving while the form is open), and Money's Edit on
   old summary-only entries (would replace them with a near-empty record: block Edit there; the fix may be in shared.js,
   so ask first).
4. Money: starter price and purchases reach Money, with How Many.
5. Counts follow the log with undo data (`fx`), so delete, edit and backdate recount. This is the big one: plan it with
   the owner, since it needs a numeric count and script changes (docs/APP_PLAYBOOK.md Phase 1 suggests one
   `app/www/isopodlogic.js` run by the dashboard too).
6. Wording, capitalized species names (they are the join key: rename log entries with them), layout audit, then
   features (schedules, search, photos, springtail bins, supplies).

## Starter message for each chat
Paste into a new Claude Code chat on this repo, changing the card name:

> You're the supervisor for the **Reptile Room** card (or: **Isopod Grove** card) in this repo. Read CLAUDE.md,
> AGENTS.md, docs/HA_CARDS_PLAYBOOK.md and docs/playbook/reptile-survey.md (or isopod-survey.md). Follow the
> playbook's rules for running side by side; another chat works on the Fish/Siphon card and another on the other card at
> the same time. Work through the playbook's order for this card one phase at a time: verify each bug the survey lists
> before fixing it, add tests in your test-number range, release each phase per CLAUDE.md (build, test, push, CI,
> dashboard pin, phone ping), and tell me in a few plain lines what changed after each. Ask me before adding a new list,
> log type or header button, or changing a shared.js behaviour. Keep token use reasonable: Sonnet helpers for sweeps.

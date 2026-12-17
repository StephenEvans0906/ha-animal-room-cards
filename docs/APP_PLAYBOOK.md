# Playbook: Turning A Room Card Into A Phone App (Reptiles, Isopods)

How the Fish Room became the Siphon app (Dec 2026), written so a Claude Code supervisor can do the same for the
Reptile Room and the Isopod Grove faster and with fewer tokens. Read with `CLAUDE.md` (release steps, pings),
`AGENTS.md` (code rules, sync contract) and `TESTING.md` (how test rounds run).

## Where The Next Two Start

| | Fish (done) | Reptiles | Isopods |
|---|---|---|---|
| Card | `fish-room-card` in `cards/animal-room-cards.js` | `reptile-room-card`, same file | `isopod-room-card` in `cards/isopod-room-card.js` (keep its look, `I_THEME`) |
| Lists | `todo.fish_tanks`, `fish_log`, `fish_supplies`, `fish_deleted`, `fish_notes` | `todo.reptiles`, `reptile_log`, `reptile_freezer`, `reptile_briefing` | `todo.isopods`, `isopod_log`, `isopod_notes` |
| Scripts the card calls | ported to `app/www/fishlogic.js` | `reptile_log`, `reptile_update` | `isopod_add`, `isopod_log`, `isopod_research` (research needs HA's AI: app-only must do without it or skip it) |
| Deletion markers | `fish_deleted` | none yet | none yet |

## Phase 0: Decide Before Any Code (Stephen, 10 minutes)

Ask these in one AskUserQuestion; every later phase depends on them:
1. **Decided (Stephen, 2026-12-17): separate apps** for Reptiles and Isopods, each with its own name, ID, listing and
   12-tester closed test. Was: **One app or separate apps?** Siphon is fish-branded. Options: (a) separate apps per room under one developer
   name, each its own Play listing and 14-day closed test with 12 testers; (b) one app with rooms, which means
   renaming and redoing the store work. Each new app = new ID, new listing, new 12-tester test.
2. **Name, app ID, store title** (check Play search; get a long list of ideas at once, short brandable names;
   Title Case in titles). The ID can never change after the first upload.
3. **Who is it for?** Most users won't have Home Assistant: the app must work fully offline, the HA link stays hidden
   (7 taps on the build line, no password).
4. Fields or features to drop or add now (Fish dropped "Founders" late; asking up front saves a round).

## Phase 1: One Copy Of The Rules (Supervisor, Strongest Model)

The single most valuable step. Do it first this time (Fish did it last).
1. Read the room's HA scripts with ha-mcp (`ha_config_get_script`); never agy for HA work.
2. Port them to `app/www/<room>logic.js` as **pure functions**: `fn(lists, args, opts) → {result, ops}`, ops =
   `{op: add|update|remove, list, uid?, summary, description, rename?}`. Copy `fishlogic.js`'s shape: UMD wrapper that
   always sets `window.<Room>Logic` in a page, `opts.now`, `opts.tz` (Phoenix −420 on the dashboard), `opts.source`
   ("ha" on the dashboard, ids `ha-…`; "app" on the phone, ids `app-…`).
3. Add the sync contract fields if missing: `id`, `updated`, `v`, a `<room>_deleted` marker list, `fx` undo data on
   entries that change an animal. Write them into the HA scripts too, in the same commit as the port.
4. **Parity test against real Jinja**: render the HA templates locally with Jinja2 on thousands of generated cases and
   compare with the JS (the Fish check lived in the scratchpad as `ha/tpl.py`, `gen.js`, `chk.py`; keep the generated
   fixtures in `test/fixtures/` like test35). 0 mismatches before moving on.
5. Dashboard card runs the port (copy `FishRoomCard._fishLocal/_script/_fishRead/_fishRun`): fresh `todo.get_items`
   reads, ops applied with todo actions, one page-wide queue, all-or-nothing undo (including a write whose reply was
   lost; never undo over someone else's change), `use_scripts: true` to fall back. Bundle the port in `build/build.js`.
   Keep the old HA scripts (AGENTS rule 2); keep only the ones voice/automations use in step.
6. Test like test61: fake HA with real todo semantics, parity with the phone path, failure at every write.

## Phase 2: The App Shell (Mostly Reuse)

`app/` already has Capacitor, `store.js` (journaled saves, crash-safe), `localhass.js` (a `hass` stand-in so the real
card runs unchanged), `sync.js`, `haauth.js`, backup/restore, Phone Data page, Send Feedback, CI (`apk.yml`,
`play.yml`). For a separate app, copy `app/` to a new folder (or parameterise `app/` by room) rather than rewriting:
new appId, appName, redirect scheme, `build.json`, icon, debug strings ("<Name> Test"), store/ folder.
Lists, ENTITY map and the logic module are the only room-specific parts of `localhass.js`/`sync.js`.

## Phase 3: Test Rounds (Sonnet Helpers, Run In Parallel)

Follow `TESTING.md`. What worked:
- 2 helpers per round in the background: **A. users + careless input** (real Playwright taps via `test/rig/`) and
  **C. code review of the diff since last round**. Add B (90 simulated days) only in the first round or after logic
  changes; D (screen sizes) only after CSS changes.
- Only DATA and BROKEN trigger a rerun. CONF/COSM go on one list, fixed in one batch at the end.
- Every confirmed DATA/BROKEN gets a test in the fixing commit; rerun only the stream that found it.
- Brief helpers with: stream, commit, "what changed since last round" (a few lines), the "already decided" list,
  tester-only rules, report under ~500 words with severity + reproduction script. Fish needed 8 rounds; most data
  bugs were in delete/undo replay (Phase 1 parity work prevents most of them).

## Phase 4: Look And Wording (One Pass, Not Many)

- Visual audit: 2 Sonnet reviewers on screenshots from the rig (phone size, DPR 3), each told "visual, not function".
  Turn findings into a numbered list, ask Stephen once (AskUserQuestion, multiSelect), do them all in one batch.
- **Capitalization sweep once, early**: Title Case for every short label, button, heading, status value and short
  toast ("Cleaned Today", "Every 60 Days", "Not Counted Yet"); sentences stay sentence case. Watch template text
  built from helpers (`ago()` → use a title-cased wrapper), raw enum values (use label maps), "(no tank)"-style
  suffixes. Stephen notices these on screenshots; one Sonnet sweep with an edit list of allowed files fixed ~40.
- Things Stephen asked for that apply to every room: hide-able Money tile (auto/slim, calendar year, year picker),
  0 = "no schedule" quietly (no "Never Logged" for unscheduled things), units kept as typed where it helps, blank =
  sensible default, no "e.g." numbers, "Tap Again" to confirm deletes.

## Phase 5: Store And Release

Reuse `store/` as the template: `listing.md` (title ≤30, short ≤80, full ≤4000, data-safety and content-rating
answers), `PLAY_CONSOLE.md` (walkthrough), icon 512, feature graphic 1024×500, 7 captioned screenshots from the rig
with demo data (a Sonnet helper did them in ~6 minutes), `site/privacy.html` with the contact email
(siphon.app.help@gmail.com today; a studio-wide address if Stephen sets one up). Upload key: `scripts/make-upload-key.sh`
must run where GitHub secrets can be set (the HA-box session; the cloud proxy blocks it).

## Lessons Learned (Read These)

- **Chain test → commit → push with a hard stop**: `npm test > log 2>&1 || exit 1` (twice a failing commit went out
  because the command didn't stop on FAIL). Never pipe `npm test` through `tail` in a chain.
- **Pure logic + ops** made everything else cheap: the app, the dashboard, sync and tests all share one function.
- **Delete/undo is where data bugs live**: store `fx` on every entry that changes a count; deleting replays later
  entries in time order; a Count replaces, it doesn't add. Write the replay oracle test before the UI.
- **jsdom tests need `process.exit(0)`** at the end (open handles hang), and jsdom can't navigate: route external
  opens through a hook (`window.__openUrl`) so tests can see them.
- **Messages near the tapped control**: a message inside a section that just hid itself is invisible; check visibility.
- **A rebuilt button between blur and click eats the first tap**: don't replace innerHTML when it didn't change.
- **Read-modify-write on HA**: read fresh right before saving, serialize saves page-wide, verify a lost reply.
- **Secrets**: never in the repo or chat; the owner's email is private unless Stephen approves (he made a separate
  public address). The cloud session can't set Actions secrets or edit releases (proxy 403): CI does it.
- **Dates**: dashboard = Phoenix; app = phone clock (`ARC_DEVICE_DATES`). Pass `tz` explicitly to logic code.
- **Release checklist every time**: CI green (ignore emulator) → repoint dashboard resource to the full sha → check
  jsDelivr sha256 = `dist/` → APK link + build number in the reply → one phone ping with `clickAction`.
- **Another session pushes too**: `git fetch && git rebase origin/main` before push; never force-push; pick new test
  numbers that won't collide.

## Token Budget Habits

- Supervisor (strong model) does: specs, Phase 1 logic and parity, reviewing diffs, data-bug fixes. Helpers (Sonnet)
  do: test rounds, sweeps, screenshots, walkthrough docs. Haiku is fine for pure wording sweeps.
- Launch independent helpers in one message, in the background; never read their transcript files, only their reports.
- Read `git diff`, not whole files; grep for the exact spot before reading; use `sed -n` ranges.
- Keep helper reports short (word limits in the brief) and ask for reproduction scripts, not prose.
- Delegate only work that's more than a few lines; small fixes are cheaper done directly.
- One AskUserQuestion with all open decisions beats several round trips.
- Batch COSM fixes into one release; each release costs a CI wait, a repoint and a ping.

## Suggested Order For Each Room

0 decisions → 1 rules port + parity + dashboard on the port → 2 app shell copy → 3 round 1 (A, B, C) → fixes →
round 2 (A, C) until clean → 4 visual audit + capitalization sweep (one batch) → Stephen's device checklist →
5 store pack → closed test.

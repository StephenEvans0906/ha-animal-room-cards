# Duet test campaign 2

The ground rules are the same as docs/DUET.md. Use branch `counts-from-log` unless a section says otherwise.

---

## J. Upgrading to this release (most important)

The real phone and dashboard run `main` today (build 81, with the old count rules: rows have no `base`, entries have no `rid`). This branch changes how counts work.

1. Build a realistic old data set with the code on `main`, through the real fishlogic and card:
   - 12 tanks, one archived and one planned, with 2 years of entries;
   - voice entries (no `row`/`rid`, `source: "ha"`);
   - rows whose entries don't add up to the stored count;
   - a count of "lots";
   - renamed rows;
   - deleted entries with markers;
   - sales and purchases;
   - gear;
   - a supplies list.
2. Then switch to this branch's code and simulate:
   - first app start and first sync (with Home Assistant holding the same data);
   - the recount after the sync;
   - the dashboard card loading the same lists;
   - one log on each side;
   - Edit Tank;
   - Edit Entry;
   - deleting an old entry.
3. **Every livestock number must be unchanged** by the upgrade itself, unless a toast explains why. Report every number that moves, with the tank and row.
4. Check that nothing is written to Home Assistant just from opening the dashboard, and that the first sync's plan is small and readable.

## K. Voice script parity

The Home Assistant script `script.fish_log` is Jinja, and stays incremental. `test/test35.js` compares the app's port with real Jinja output in `test/fixtures/`. Using those fixtures and AGENTS.md, find inputs where voice and the app disagree:
- the row chosen;
- the count;
- refusals ("Only N …");
- date handling;
- names in other scripts or with emoji.

Also check what the app does when it later syncs those voice entries.

## L. Reptile card

This is the Reptiles page in `cards/animal-room-cards.js`, plus `enclosure-chart-card.js`. Walk every action:
- logging feeds, sheds, weights, waste, handling, cleaning, vet visits, sales;
- Edit;
- Delete;
- graphs.

Check:
- that every action toasts;
- esc() on user text;
- Title Case;
- dates and time zones;
- odd Home Assistant data (wrong types, missing fields);
- the scripts it calls (`script.reptile_log` and `reptile_update`, called through a fake; their contract is in AGENTS.md).

## M. Isopod card

Same as L, for `cards/isopod-room-card.js` (`script.isopod_log`, `isopod_add`, `isopod_research`, `isopod_assistant`). The isopod theme must stay as it is.

## N. The other dashboard cards

Cover home, agenda, budget, packages, camera-visits, wildlife-log, hall-log, morning-brief, room-sensors and ask-box. For each one, feed odd Home Assistant states and attributes: unavailable, unknown, missing attributes, huge strings, HTML in names, empty lists and many items. Find:
- crashes;
- script injection;
- buttons with no success or failure toast;
- wrong time zones;
- anything that breaks the page around it.

## O. Accessibility

Cover the app page and the fish card. Check:
- every button and input has an accessible name;
- focus order in popups, and that focus returns after a popup closes;
- the Escape and Back behaviour;
- colour contrast in light and dark;
- information shown only by colour (red/green money, warning badges);
- toasts announced to screen readers;
- text scaling to 200%.

Give concrete fixes with file and line.

## P. App shell and lifecycle

Covers `app/www/app.js` and `app/android`. Check:
- the Android Back button in every screen and popup;
- pause and resume in the middle of a save and in the middle of a sync;
- airplane mode during a sync;
- an expired or revoked Home Assistant token;
- the app killed during the first-run flow;
- the update banner (test builds);
- the weekly automatic backup at the day boundary;
- two quick taps on every main button.

## Q. Code review for real bugs

Read `app/www/fishlogic.js`, `sync.js`, `store.js`, `localhass.js` and `app.js`, and `cards/shared.js`. Look for concrete bugs only: wrong conditions, unhandled promise rejections, races between the lock and the timers, missing awaits, mutation of shared objects, off-by-one errors in dates, and silent catches that hide data loss. Every finding needs a repro or an exact line-level argument. No style comments.

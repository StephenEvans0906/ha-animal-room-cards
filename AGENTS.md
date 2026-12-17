# Instructions for coding agents (Antigravity, Gemini, Claude)

This repo holds six custom Lovelace cards for a Home Assistant setup. Home Assistant loads
`dist/ha-animal-room-cards.js` from the jsDelivr CDN (pinned to a commit sha). When a change is merged to main,
the CI workflow refreshes the CDN copy, so it's live within a few minutes plus a hard refresh.

## Files
- `cards/shared.js` is loaded FIRST in the bundle and defines the shared `window.ARC` namespace (idempotent if loaded twice):
  - Utilities: `esc`, `parse`, date helpers (`DAY`, `todayStr`, `dnum`, `dstr`, `addDays`, `daysBetween`, `nextSat`, `pretty`, `prettyShort`, `ago`), `fmtMoney`, `g2oz`, `fmtG`
  - `RoomCardBase`: base class shared by Reptile, Fish, and Isopod cards (subscriptions, page settings layer, `_logVia` / `_script` / `_toast` / `_toastUndo` / `_undo`, shared Ask box `_askHtml` / `_ask`, uniform header `_headHtml`, section headings `_sect`, archived row `_archivedHtml`, item modal `_itemModalHtml` and footer `_itemFooterHtml`, shared Purchase / Sale / Money modals and Money tile, shared `_logList` with inline ✏️ edit and tap-twice ✕ delete)
  - `ARC.STYLE`: structural CSS written against CSS variables so each card's theme block colors it
- `cards/animal-room-cards.js` reads from `window.ARC` and defines two cards extending `RoomCardBase`:
  - `custom:reptile-room-card` (Reptiles page, warm "terrarium" theme `R_THEME`)
  - `custom:fish-room-card` (Fish Room page, "deep water" theme `F_THEME`)
- `cards/isopod-room-card.js` reads from `window.ARC` and defines `custom:isopod-room-card` (the Isopod Grove page) extending `RoomCardBase`.
  It keeps its earthy/witchy look (`I_THEME`: moss, parchment, gold). Don't restyle it to match the others.
- `cards/morning-brief-card.js` defines `custom:morning-brief-card` (Morning Brief page).
  Uses Home Assistant's default theme variables (clean/calm, not the animal-page themes). See `docs/brief-schema.md`.
- `cards/packages-card.js` defines `custom:packages-card` (Packages tracker backed by `todo.packages`).
  Self-contained IIFE using Home Assistant's default light/dark theme variables (not the animal-page themes).
- `cards/ask-box-card.js` defines `custom:ask-box-card` (Ask Box backed by `script.home_ask` and `todo.for_claude`).
  Self-contained IIFE using Home Assistant's default light/dark theme variables (not the animal-page themes).
- `cards/budget-card.js` defines `custom:budget-card` (Budget page: ring hero, per-category cards, Over Cap / Within Cap / Not Used Yet groups). Self-contained IIFE, display only; reads `sensor.budget_<category>`, `sensor.budget_variable_total` and `sensor.budget_snapshot` (built from `templates.yaml` on the HA side). Test: `test/test23.js`.
- `cards/home-card.js` defines `custom:home-card` (config-driven Home page with live templates, hero, persistent `ask-box-card` and `packages-card`, tiles, truck, agenda, packages, cameras, weather forecast, animals, rows, and chips). Self-contained IIFE; no hardcoded entities. Test: `test/test24.js`.
- `cards/agenda-card.js` defines `custom:agenda-card` (upcoming-events calendar list across configured Home Assistant calendars with filter chips, multi-day expansion, course/DUE cleanup, and expandable details). Self-contained IIFE; no hardcoded entities. Test: `test/test25.js`.
- `cards/room-sensors-card.js` defines `custom:room-sensors-card` (animal room sensors overview in the warm terrarium theme with live tiles, alert chip, and 24h/7d SVG temperature & humidity history charts). Self-contained IIFE; no hardcoded entities. Test: `test/test26.js`.
- `dist/ha-animal-room-cards.js` is GENERATED from `cards/shared.js` + all card files by `npm run build`. Home Assistant loads only this file. Never edit it by hand.
- `test/` holds jsdom tests that render the cards with fake data and click through them.

## Uniform page structure (Reptiles, Fish Room, Isopod Grove)
- **Header**: left side has title, big summary line, and subtitle; right side has `🧾 Purchase` (`purchase`), `💵 Sale` (`sale`), then one page-specific button (Reptiles: `📈 Sensors` (`sensors`); Fish: `➕ Tank` (`addtank`); Isopods: `💧 Tend All` (`tendall`) and `🌱 Species` (`add`)).
- **Body**: shared Ask box (`_askHtml`), then ordered/hideable sections via `_sections`, then the layout-undo link (`_undoHtml`). Section headings use `_sect` (`.sect2` on main page / `.sect` in modals).
- **Money tile & modal**: main-page money button (section key `spending` on Reptiles, `money` on Fish & Isopods) shows Spent This Year always, In/Net This Year only when the page has any sale (Reptiles also keeps Food Rate). Opens the shared "Money" modal (totals kv, "Every Sale" by month, "By Animal/Tank/Species", "Spending by Category", "Every Purchase", "Buyers"; each section hidden when empty; ends with Purchase + Sale buttons).
- **Item modal (animal / tank / bin)**: title + ✕ → subtitle → alert banners → quick-button rows → Status → page-specific blocks → "Log Something" → "Recent" (last 12 via `_logList`) → Details (collapsible) → shared footer (`✏️ Edit` · `🗄️ Archive` tap twice / `♻️ Unarchive` · page extras like Isopods `🔄 Re-research care`).
- **Archived items**: hidden from main grids and header counts, listed in the `archived` section as link buttons that open the item modal.

## Rules (must follow)
1. Run `npm run build` and then `npm test` before every PR, and commit the rebuilt `dist/ha-animal-room-cards.js`. Only open the PR if tests pass. Add a test step when you add a feature.
2. Never rename or remove the Home Assistant scripts, lists, or fields the cards call (below).
   The cards only read lists and call scripts; they never edit scripts or automations.
3. Every button that changes something must show a toast confirming success or the error
   (use `_toast`, `_logVia`, `_script`). No silent actions.
4. Short title-type labels use Title Case ("Log a Purchase", "Water Heater"). Sentences stay normal case.
5. US units only: °F, inches, gallons and miles, with no metric in parentheses (e.g. `80.0°F`, `245 mi`). Gram weights stay as they are for now (`244 g (8.6 oz)`).
6. Keep emoji use light and functional. Don't add decorative emoji.
7. Keep each card in its own file; shared code lives only in `cards/shared.js`, which the build places first in the single bundle. No imports, no external URLs.
8. Escape anything from data with `esc()` before putting it in HTML.
9. Keep the page settings layer working: `_lbl`, `_show`, `_sections`, `_styleExtra` (see below).
   If you add a section or tile field, also add its key to `script.page_settings_update`'s whitelist
   in the PR description so the owner can add it on the Home Assistant side.

## Data model
Data lives in Home Assistant `local_todo` lists. Each item's `summary` is the display text and its
`description` is a JSON record. The cards subscribe with the websocket message
`todo/item/subscribe` and write with `todo.update_item` / `todo.remove_item` or by calling scripts.

| List | What's in it |
|---|---|
| `todo.reptiles` | One item per animal: id, species, sex, prey, feedDays, freezerItem, preyPct [min,max], haTemp/haRh sensor ids, tgt targets, morph, hets, price, archived |
| `todo.reptile_log` | Dated events: feed, refuse, blue, shed, weight, freezer (buy/count, qty, price), expense (what, price, cat), sale (what, count, price, buyer, cat, animalId), with `date`, `sortKey` |
| `todo.reptile_freezer` | Frozen feeder sizes: id, name, source (shop/order), vendor, unitCost, nextItem, bag |
| `todo.reptile_briefing` | Reference docs plus the `Page Settings` item for the Reptiles page |
| `todo.fish_tanks` | One item per tank: id, group, size (readable copy, written on save), volume + volumeUnit (gal/L, kept as typed), dimL/dimW/dimH + dimUnit (in/cm), wcDays (0 = no schedule; a blank box in Add / Edit Tank saves 0), livestock [{name,count}], equipmentList [{name,kind,every (0 = no schedule),last}], planned, archived, waterPreset, waterParams [{k,lo,hi} (custom: k `c_<slug>`, or `c_x<hash>` when the name has no a-z/0-9; n, u)], feedDays ("" = no schedule), food, fastDays ["Sun"...], doses [{what,amount,unit}] |
| `todo.fish_log` | Dated events: wc, filter, sale, expense, added, loss, count, molt, berried, test, dose, feed... with tankId, what, count, pct, price, buyer, cat; test results flat as `p_<key>` (temp, ph, nh3, no2, no3, gh, kh, tds, po4, sg, alk, ca, mg, or `c_<slug>`); dose/feed amount, unit. `script.fish_log` takes `extra` (merged into the record, can't override id/type/date) and `detail` (appended to the summary) |
| `todo.fish_supplies` | One item per supply (summary = name): id, qty, unit, low (reorder level), expires, note |
| `todo.fish_deleted` | Sync markers for deleted fish records (see Sync contract) |
| `todo.fish_notes` | Background note plus the `Page Settings` item for the Fish Room page |
| `todo.isopods` | Isopod bins: care card JSON, count, added, notes, starter price/size, archived (archived sets status `completed`) |
| `todo.isopod_log` | Colony log: `{type:"event", id, date, sortKey, species, event, qty, price, what, cat, buyer, note}`, weekly `{type:"week", week, done, missed}`, and legacy summary-only lines |
| `todo.isopod_notes` | Background note plus the `Page Settings` item for the Isopod Grove page |
| `todo.morning_brief` | Morning Brief document in the `"Brief"` item and optional weekly summary in the `"Weekly"` item (`v`, `written`, `updated`, `shape`, `categories`, `sections`; optional section `stats`, `"purchases"` section, and optional line `done` boolean/string, `time`, `status`, `badge`) |
| `todo.brief_replies` | Open reply items (`status: "needs_action"`) queued by `script.brief_reply` (`kind`, `ref`, `value`, `ts`) |
| `todo.packages` | Incoming packages: `summary` is the package name; `description` holds optional header line plus `Key: value` lines (`Status`, `Seller`, `Shipper`, `Order`, `Tracking`, `Carrier`, `ETA`, `Live`, `Suggest`, `Updated`); `due` as fallback ETA; `completed` items updated/completed today show as Delivered Today |
| `todo.for_claude` | Open items saved for Claude; `ask-box-card` reads its `state` count and shows `"<n> saved for Claude"` when > 0 |

`sortKey` = Phoenix local midnight of `date` in ms (UTC-7, no DST) plus the time-of-day part.

## Sync contract (fish data, for the Android app)
The fish lists are the data an app will two-way sync. Rules, so a synced copy stays right:
- **Synced lists:** `todo.fish_tanks` (tanks), `todo.fish_log` (log), `todo.fish_supplies` (supplies). Each record's description is JSON with a stable `id` that never changes.
- **Every write stamps** `updated` (ms since epoch) and `v` (data version, now `1`). The card does it via `_stamp(eid, d)` in `shared.js` (log edits, supplies); `script.fish_log` stamps new entries and any tank it changes; `script.fish_tank_update` stamps tank adds and edits. Newest `updated` wins on conflict.
- **Every delete leaves a marker** in `todo.fish_deleted`: summary = the record id, description `{id, list: "tanks"|"log"|"supplies", deleted, summary, v}`. The card does it via `_tombstone(eid, item)` on log delete, Undo and supply delete. Anything else that removes a fish record (tools, scripts) must add the marker too. Tanks are archived (`archived: true`), not deleted.
- **Keep fields you don't know about.** Edits merge into the stored record; never rebuild a record from only the fields a form shows.
- **Empty means absent:** don't store `null` values, except `tankId: null` on log entries not tied to a tank ("General").
- **Units are stored in US units** (°F, gallons, inches). An app may show metric, but converts only for display. Exception (Stephen, 2026-12-16): a tank's volume and dimensions are kept in the unit typed (gal or L, in or cm); the volume the dimensions make is shown in the volume unit picked.
- **Bump `v`** only for a breaking change to a record's shape, and ship the migration with it. Field names are frozen (see Rules).
- **Livestock names:** `script.fish_log` (and its copy, `applyToTank` in `app/www/fishlogic.js`) matches `what` to the tank's livestock by exact name first, then loosely. `as_new: true` means "this is not one of the tank's animals": no row is matched; Added / Count start a new row. Forms offer the tank's animals in a list and run typed names through `ARC.nameMatch` ("Did You Mean…?") before saving. Change the script and the app copy together and keep `test/test44.js` in step.
- **Undo data (`fx`):** a `fish_log` entry of a kind that can change a tank (sale, loss, added, count, birth, filter) on a tank always has `fx` with `tank` (the id it was logged on), plus what it changed: livestock `{row, to, from?, made?}`; filter clean `{gear: {name: last before}, on: date set}` for every gear the clean counted for (also one already cleaned that day, and one already cleaned later, with ""). `fx: {tank}` alone means it changed nothing; with no tank the entry gets `fx: {}` (changed nothing, even if Edit Entry later gives it a tank). `script.fish_log_remove` ({id}) deletes an entry, writes its deletion record and puts back the tank in `fx.tank` (else `tankId`): exactly as before if untouched since; otherwise the row as if this entry had never been logged (its later entries of that row replayed in the order logged, a Loss / Sale cut off at 0 taking its full count, a change made by hand between entries kept, any change made by hand since kept; with no later entries, this entry's share comes back out), except that a Count entry, or any entry with a later Count of the same animals (logged after it by `ts`, whatever its date: a Count replaces the number when it is logged), leaves the count and returns `kept` ("Count Kept: Changed Since" / "Count Kept: Recounted Since"); a row the entry made goes when none of it is left; a filter's last-cleaned goes back to the newest other clean of that gear on or before it. Deleting an entry also brings later entries in step in the same run (they are updated in `todo.fish_log`): later entries of that row get the replayed `from` / `to` (up to and including the first later Count, whose `to` stays), a row it made passes `made` on, a deleted Count passes its `from` (or `made`) to the first later Count of that row and `made` to any first later entry, and a later clean whose "before" was its date gets its own "before". A clean logged late (older than the gear's last-cleaned) stores the date found by following the newer cleans' "before" dates back. `fx` without a tank never counts for any tank, whatever `tankId` Edit Entry set. Entries without `fx`: only an exact-name, counted row. Use it for every undo / delete of a log entry; never remove a log entry with a plain todo call. `fish_move` (app only) moves livestock between two tanks in one save. In the cards this is the `_removeItem(eid, item)` hook in `RoomCardBase` (plain remove + marker); the fish card overrides it to call the script when `hass.services.script.fish_log_remove` exists. Check `_hasScript(name)` before using any newer script and keep the fallback. Money in summaries: `$12`, `$12.50`.
- **Phone saves (app/www/store.js):** every save writes a journal holding the lists as they were (plus before/after fingerprints) first. A save that fails, or is cut off by the app stopping, is undone, never finished later: the app said "not saved", so trying again must save it once. Only a journal whose lists all hold the new version (from their main copy) counts as finished. Journals from older builds (holding the new lists) are still finished as before. Start-up never fails on a write: if storage is full, the lists are shown as they should be and written before the next save (`_pending`), and the app says storage is full. The journal is cleared last, so a start that is stopped part-way does it all again and still says so.
- **Script rules shared with the app** (`app/www/fishlogic.js` is a copy of the Home Assistant scripts; change both, then re-run a live check): tank lookup is id, then id ignoring case, then exact name, then name contains; tank names are unique ignoring case; a tank id is never empty and never reused; type `count` with 0 sets the row to 0; an exact gear name cleans only that gear and "last cleaned" never moves back; counts typed as text are read as numbers.
- **Typed numbers and dates (fish card):** every form reads them through `ARC.readNum(text, kind, label)` and `ARC.readDate(text, opts)` (whole counts 0-100000, percent 1-100, days 0-3650, money up to 2 decimals, dates 1990 to tomorrow) and refuses with a toast starting ⚠️; nothing is silently cut. Records are cleaned on the way in (`cleanTank`, `cleanLog`) and each tile / row renders inside try/catch ("⚠️ Can't Show This One"), so one bad record never stops the page: keep both when adding fields.
- **HA-only, not synced:** `todo.fish_notes` (Page Settings and the background note) and the Ask box.
- **App writes:** straight to the lists (todo add/update/remove plus the stamp and marker rules above), so it works offline. Scripts stay for the dashboard, the Ask box and automations.
- **One copy of the fish rules (dashboard):** the Fish Room card on the dashboard runs `app/www/fishlogic.js` (bundled into `dist` by `build/build.js`) for fish_log, fish_log_remove, fish_tank_update and fish_move: it reads the four fish lists fresh with `todo.get_items`, works out the changes, and saves them with `todo.add_item` / `update_item` / `remove_item`, one save at a time. A write that fails midway is undone (newest first) so a save is all or nothing ("Nothing changed."; "Part of it was saved" only if undoing fails too). Dates are Phoenix (`tz: -420`), entries get `source: "ha"` and `ha-` ids. A write whose reply was lost is checked and put back too; putting back never writes over a change someone else made meanwhile (then it says part was saved). Known and accepted: times come from the browser clock, and the lists are read just before the save (a voice entry landing in that moment can be missed by the rules). Card config `use_scripts: true` goes back to the scripts. The phone app (`hass.local`) is unchanged. `script.fish_log` stays for voice and automations (test35 keeps it in step); the other fish scripts stay in Home Assistant but the card no longer calls them. Test: `test/test61.js`.
- **App copy of the scripts:** `app/www/fishlogic.js` is a JavaScript port of `script.fish_log` and `script.fish_tank_update` so the app works offline. When either script changes, change the port to match and re-run the Home Assistant parity check in `test/test35.js` (it compares against real Jinja output in `test/fixtures/`).
- **How the app syncs** (`app/www/sync.js`): matches records by `id`; the side that changed since the last sync wins, both changed means newer `updated` wins (tie: Home Assistant); markers delete on both sides unless the record was edited after the delete. A record that vanishes from one side without a marker is treated as deleted there only if the other side hadn't changed it since the last sync, so always leave markers. The first sync waits for an OK in the app. So does a sync that would remove a lot: more than 5 records and over 20% of a list when deletion markers ask for it, or, for records that are simply missing on one side with no marker, more than 5, or 2 or more making up over 20% of the list. A whole list missing on the phone that was there at the last sync counts as a first sync. A marker newer than the last sync also deletes a record that hasn't changed since then, whatever the clocks say. Markers older than 180 days whose record is gone on both sides are removed from both sides. Before a sync that changes or removes phone records, the app saves both sides to `before-last-sync.json` (Phone Data → Undo Last Sync puts the phone back from it). In the app, dates follow the phone's clock (`window.ARC_DEVICE_DATES`); the dashboard stays on Phoenix time.
- **Remote access:** Home Assistant Cloud remote UI is on, so a phone can reach HA away from home.

## Scripts the cards call (names are fixed)
`script.reptile_log`, `script.reptile_update`, `script.reptile_assistant`, `script.fish_log`,
`script.fish_tank_update`, `script.fish_assistant`, `script.page_settings_update`,
`script.isopod_log`, `script.isopod_add`, `script.isopod_research`, `script.isopod_assistant`,
`script.brief_reply`, `script.home_ask`, `script.package_link`.
They're called through `call_service` with `return_response: true` and return `{ok, summary, id}` or `{ok:false, error}` (assistants return `{reply, done, failed}`).
- `script.isopod_log` accepts `species` (blank allowed only for `Bought`/`Sold`/`Traded`), `event`, `quantity`, `price`, `what`, `cat`, `buyer`, `note`, `date` (YYYY-MM-DD), lowers bin count on `Sold`/`Traded` by `quantity`, and returns `{ok, summary, id}` or `{ok:false, error}`.
- `script.reptile_log` also supports `type: "sale"` with `what`, `count`, `price`, `buyer`, `cat`, `animal`, `note`, `date`.
- `script.home_ask` (configurable via `script` on `ask-box-card`, called through `hass.callService("script", script, {text, who?, conversation_id?}, undefined, false, true)` with `return_response: true`): accepts `text`, optional `who` (`hass.user.name`, omitted when missing), and optional `conversation_id` (included only when the last successful reply returned a non-empty one); returns `{ok, reply, conversation_id}` in `result.response` (runs up to 20–30 s; client timeout is 90 s).
- `script.package_link` (called via `hass.connection.sendMessagePromise({type:"call_service", domain:"script", service:"package_link", service_data:{from_uid, to_uid}, return_response:true})`): merges `from_uid` into `to_uid` and removes `from_uid` in `todo.packages`; returns `{ok:true, summary}` or `{ok:false, error}`.

## Page settings layer
The "Log or ask anything…" box lets Gemini change a whitelisted set of layout settings stored in the
`Page Settings` item (`todo.reptile_briefing`, `todo.fish_notes`, `todo.isopod_notes`): labels, hide,
order, tile, density (roomy/compact), accent (preset names), and reptile freezer thresholds. Cards read
them with `_st()`. Don't bypass this or let any setting inject raw HTML/CSS.

## The Android app (Siphon)
- Name **Siphon** (store title "Siphon: Aquarium & Fish Tank"), app ID `app.siphon.tanks`, sign-in link `app.siphon.tanks://auth-callback`. Test builds (`apk.yml`, debug) install beside it as `app.siphon.tanks.test`, named "Siphon Test" (`app/android/app/src/debug/res/values/strings.xml`). The HA dashboard card keeps the name "Fish Room"; the app passes `title: "Siphon"` in the card config.
- `apk.yml` builds the test APK on every push (release `app-latest`). `play.yml` (run by hand) builds the signed Play bundle `siphon.aab` (release `play-latest`) with the upload key from the secrets `UPLOAD_KEYSTORE_B64`, `UPLOAD_KEYSTORE_PASSWORD`, `UPLOAD_KEY_ALIAS` (made by `scripts/make-upload-key.sh`; never commit a key). Play builds have `"store": "play"` in `build.json`, which turns off the GitHub update check.
- Store texts, data-safety and content-rating answers, icon, feature graphic and screenshots are in `store/` (`store/PLAY_CONSOLE.md` walks through the Play Console). Privacy page: `site/privacy.html`.
- The Home Assistant link is hidden until 7 taps on the build line (no password). Send Feedback (Phone Data page) mails `window.SIPHON_FEEDBACK_EMAIL` (set in `app/www/index.html`; hidden if empty).
- Tank form: Water Change Every left blank saves 0 (no reminders; new tanks default to 0). In a new tank, livestock rows with a count are logged as Added entries (with the optional Paid $) once the tank is saved. The Money tile is big after the first sale this calendar year, otherwise slim; a per-phone switch and a year picker are in the Money popup (`fishroom/pref.moneyTile`).
- Phone Reminders (Siphon Pro, Phone Data page): `@capacitor/local-notifications` posts one notification a day for the next 14 days at the chosen time (pref `fishroom/pref.reminders` = `{on,time}`), text from `FishRoomCard.dueSchedule()` (same rules and wording as the header summary). Rescheduled on every data change, app start, time change and Pro change; ids 7000-7013. Free builds show a Pro button and cancel any reminders. Test: `test/test65.js`.
- Try Sample Tanks: the empty welcome screen shows "🐟 Try Sample Tanks" only when the card config has `samples: true` (the app sets it; the dashboard never does). The card fires `siphon-samples` / `siphon-samples-clear`; `app.js` writes 3 tanks and their log through the FishLogic scripts (so `fx` and stamps are right), every record carrying `sample: true`, and refuses if the phone has tanks or the Home Assistant link is on (samples must never reach Home Assistant). Clear removes every `sample: true` tank, log entry and supply in one save, with deletion markers. Sample tanks are skipped by `_activeTankCount` (free 5-tank limit). Test: `test/test66.js`.

## Testing
`npm install` once, then `npm test`. Tests live in `test/test2.js`...`test60.js` (`test/run.js` lists them); `test/run.js` checks syntax of all card files (including `cards/shared.js`) and the built bundle, and fails on any JS error.

# Reptile Room in Corkbark's look (dashboard, `layout: "app"`)

With `dist/app-look.js` loaded, a Reptile Room card set to `layout: "app"` draws the **Corkbark app's own screens**
(`apps/reptile/www/rapp.js`, unchanged) on Home Assistant's real lists. Without the add-on, or without the option, the
card draws exactly as before (test4300 compares the card's HTML in both cases).

## Dashboard card config

Resource (module), next to the main bundle (either order works: the add-on waits for the card to be defined):

```
https://cdn.jsdelivr.net/gh/StephenEvans0906/ha-animal-room-cards@<sha>/dist/app-look.js
```

View: a **panel** view (`panel: true`, one card, full width). Card:

```yaml
type: custom:reptile-room-card
layout: app
# optional:
# height: calc(100dvh - 56px)    # the frame's height (default: the screen under Home Assistant's header)
# app_base: https://cdn.jsdelivr.net/gh/StephenEvans0906/ha-animal-room-cards@<sha>/apps/reptile/www/
```

`app_base` is normally worked out from the add-on's own URL (`…@<sha>/dist/app-look.js` → `…@<sha>/apps/reptile/www/`):
Corkbark's pictures (the logo), the care guide's data (`rguide-data.js`, 280 KB, fetched the first time the Care Guide
opens) and, as a fallback, `styles.css` come from there, so they are always from the same commit.

## How it works

- `cards/applook-rep.js` patches the Reptile Room card's prototype (no change to `cards/reptile-room-card.js`): when
  `layout: "app"` is set it hands the card to a host; otherwise every call goes to the card's own code.
- The host puts one **same-origin frame** (`about:blank` iframe) in the card (a child of the card, drawn through a
  `<slot>` in its shadow root: jsdom gives an iframe inside a shadow root no window, a slotted one works in both).
  Corkbark's files run **once per frame with the frame's window and document** (they are wrapped as one function by
  `applook-rep-open.js` / `applook-rep-close.js`, never run on the dashboard page). So:
  - Corkbark's document-wide code (getElementById, document click handlers, `:root` / `body` styles) works unchanged;
    no shadow-root scoping of styles.css was needed.
  - Its fixed tab bar, + Log button, sheets and toast are fixed **to the frame**, so they sit at the foot of the card and
    never cover Home Assistant's header. The frame scrolls, not the dashboard.
  - None of its globals touch the dashboard: the main bundle's `window.ReptileLogic` stays the same object (test4300),
    and the shared kit (appkit.js) another helper's part loads runs in its own page, not in this frame.
- **Data**: Corkbark's store (`rstore.js`) opens on a backend that reads the five lists with `todo/item/list`
  (todo.reptiles, todo.reptile_log, todo.reptile_freezer, todo.reptile_supplies, todo.reptile_deleted). Its `save`
  is replaced: the lists are compared with the copy the app last read, **by each record's description `id`** (a deletion
  record by what and when it deleted), and only the records the person changed go to Home Assistant, as the phone's sync
  sends them (`app/www/sync.js` applyHA): `call_service` todo.add_item / todo.update_item / todo.remove_item over
  `hass.connection.sendMessagePromise`. Before writing, the touched lists are read again so updates and removes use
  Home Assistant's current uids; deletion records go first, then adds and changes, then removes; a record added as done
  gets its status set after (add_item can't). Then the lists are read back.
- A write Home Assistant refuses **throws**, so Corkbark's own `run()` puts its copy back and its toast says
  `⚠️ Not Saved: Home Assistant Didn't Save (<reason>)`; the frame then reads Home Assistant again (a save cut off part
  way may have landed partly). Success toasts (`✅ …`, with Undo) only show once Home Assistant confirmed every write.
- **Live**: `todo/item/subscribe` on the five lists (and, without subscriptions, a re-read when a list entity's state
  changes in the hass setter). A list that holds something the app doesn't replaces the app's copy (never during a save).
- **Safety**: a single save that would remove 10 or more records and over half of a list is refused (a wiped copy looks
  like that; deleting one animal with its history stays well under it). A list Home Assistant didn't answer for is
  never written. Deletion records keep the card's shape (`{id, list, deleted, summary, v: 1}`).

## Tabs and screens (all from Home Assistant's lists)

Animals · Today · Log · Money · More, exactly as the app: animal pages (Overview, Growth, History, Details), every log
sheet (feed with the freezer pull, refusal, shed, weight, care, meds, vet, pairing, clutch…), Add / Edit Animal,
Archive, Freezer & Feeders (and live cultures), Supplies, Breeding, Archived Animals, Care Guide, Power Outage, Pet Sitter
Sheet, Enclosure Labels, Vet Sheet, Share / For Sale pictures, Hand Over Records, Search, Settings (Maintenance Days,
Feeding Day, After A Refusal, Payday).

Screens: `rep/dash-*.png` (412×915 at 1×, plus `dash-wide-01-animals.png` at 1280×800), the app on the same records
`rep/app-*.png`, side by side `rep/compare-*.png`. Made by `node docs/design/applook/rep/capture.js` (after `npm run build`).

## Hidden on the dashboard, and why

| Hidden | Why |
| --- | --- |
| Corkbark Pro row, purchases, the 5-animal gate | The dashboard is never limited: settings always say Pro (rbilling.js isn't bundled). |
| Backup & Restore (backup files, restore, CSV, Import A Spreadsheet) | Phone files; Home Assistant has its own backups. importer.js / rimport.js aren't bundled. |
| Home Assistant link screen | This **is** Home Assistant (no link.js: `__noLinkFile`). |
| Send Feedback, What's New, update notices | App-store things (appupdate.js isn't bundled). |
| Sample animals | Would write sample records into the real lists. |
| More From One More Tank Studio, the version line, "Your data stays on this phone" | Store links / phone wording; the foot says "Your Reptile Lists In Home Assistant". |
| Photo captions (and, with `ha_photos: false` or without photosync.js, the Photos tab and photo buttons) | The Photos tab shows Home Assistant's media folder `onemoretank/corkbark/` (docs/launch/roomapps-photosync.md); captions stay in the app. With the option off, a photo tap says "📷 Photos Are Kept In The Corkbark App" (toast). |
| Settings → Daily Reminder | A phone notification. |
| Widgets, reminders, Android Back, deep links | Phone-only (no Capacitor in the frame: those calls do nothing). |

## Gaps against the app

- **Settings live in this browser** (localStorage `corkbark-dashboard/settings`), as they live on each phone: Feeding
  Day (default **Saturday**, matching the card), payday, maintenance days, refusal days. They are not in Home Assistant.
- **Due dates are Corkbark's own** (rmodel.js with that Feeding Day). The card prefers `sensor.reptile_feeding_schedule`
  (script.reptile_feeding_due) when it is current; the two can differ on edge cases (payday feeding, a moved feed day).
- **todo.reptile_briefing page settings** (section order / hiding / labels) don't apply: the app has its own layout.
- The card's **Ask box** (script.reptile_assistant) isn't in the app's screens.
- Phone **Back** button leaves the dashboard view (the app's own ← buttons and Escape work).
- Downloads (Pet Sitter PDF, labels PDF, share pictures, Hand Over Records) use a normal browser download; not checked
  inside the Home Assistant companion app.
- A record changed on two devices at once: the app sends the whole record it changed (newest write wins), not a
  field-by-field merge as the phone's sync does for some lists.
- Wide screens (1280×800) use the app's own tablet layout (two-column animals): fine, not designed for a monitor.

## What only the Home Assistant scripts did

The saved copies of `script.reptile_log` and `script.reptile_update` (docs/playbook/backups, Dec 23) only read and write
the todo lists (todo.get_items / add_item / update_item) and return `{ok, summary}`; Corkbark's `ReptileLogic`
(app/www/reptilelogic.js) is their copy and makes the same records and summaries. **No notification or sensor update is
lost** by writing the records directly, which is what the phone's sync already does. One thing to check on the Home
Assistant side (not touched here): if the automation that runs `script.reptile_feeding_due` (filling
`sensor.reptile_feeding_schedule`) is started by the logging scripts rather than by list changes, the sensor refreshes at
its next run instead of right away; the card falls back to its own sums when the sensor isn't from today.

## For the build (coordinator)

`build/applook-rep.json` is an ordered list: a string is a file, added whole; `{ "css": path, "into": "CorkbarkDash.css" }`
is a style sheet added as `(window.CorkbarkDash = window.CorkbarkDash || {}).css = "<the file as a JSON string>";`.
`test/applook-rep-rig.js` `bundle()` is the reference. Keep everything from `cards/applook-rep-open.js` to
`cards/applook-rep-close.js` together and in order (it is one function: don't minify those files one by one, and don't
drop `apps/shared/appkit.js` from it as a duplicate: this copy runs in the frame). Minifying the whole the way
build/build.js does is fine (test4300 runs the minified bundle). About 930 KB as is, 670 KB minified. No font files
(system fonts). If the file isn't called `app-look.js`, change `FILE` in cards/applook-rep.js (or set `app_base`).

# Fish Room in Siphon's look on the dashboard

A Fish Room card with `layout: "app"` draws Siphon's screens on a Home Assistant dashboard, from Home Assistant's own
Fish Room lists, when the add-on resource `dist/app-look.js` is loaded. Without that resource, or without
`layout: "app"`, the card draws exactly as before.

## Dashboard config

Add the resource after the main bundle (both pinned to the same commit):

```yaml
# Settings → Dashboards → Resources (type: JavaScript module)
- url: https://cdn.jsdelivr.net/gh/StephenEvans0906/ha-animal-room-cards@<sha>/dist/ha-animal-room-cards.js
- url: https://cdn.jsdelivr.net/gh/StephenEvans0906/ha-animal-room-cards@<sha>/dist/app-look.js
```

Then add a **panel** view (one card, full width) holding this card:

```yaml
type: custom:fish-room-card
layout: app
```

You don't need any other option. The card works out for itself that it is on the dashboard: the Siphon app never
loads `app-look.js`, so there is no `host:` flag. Leave out the app's own options (`pro_gate`, `samples`, `restore`,
`widget_tip`, `import`). The dashboard is never limited.

## What goes into dist/app-look.js

`build/applook-fish.json` lists the files, in this order (a plain JSON array):

| File | Why |
| --- | --- |
| `apps/shared/appkit.js` | the shared kit's `.k-*` parts (tab bar, rows, sheets, buttons). It is guarded (`if (W.APPKIT) return`), so it is safe if another part lists it too |
| `cards/applayout.js` | Siphon's screens: Today, Tanks, the tank page and its tabs, Log, Money's page, the Log sheet, menus and icons (guarded by `ARC.APP`) |
| `app/www/guide.js` | Species & Plant Guide, opened from More and from the Tanks ⋮ menu. Its data is the main bundle's lazy `guide` file |
| `app/www/breeding.js` | the Breeding cards on a tank's Livestock tab. Built on log entries, so it works on Home Assistant data |
| `apps/dashboard/applook-fish.js` | new (in `apps/`, not `cards/`: test3410 keeps the kit out of `cards/` except applayout.js): the dashboard shell (the tab bar, More), the placement inside Home Assistant's view, Siphon's palette and the hides for phone-only parts |

`build/build.js` is unchanged. The coordinator concatenates the list (with the other two apps' lists) into
`dist/app-look.js`. Minify it like the main bundle if you want, but **don't** split anything out of these files. One
more thing the coordinator must know: the dashboard bundle keeps the app layout's card methods in
`dist/ha-animal-room-cards.extras.js`. `applook-fish.js` asks for that file (`ARC.chunk("extras")`) as soon as it loads,
and draws a `layout: "app"` card in the app look only once the file is in. Until then the card shows the ordinary
dashboard look for a moment.

## What each tab has

The pages are the app's own, drawn by the same code (`cards/applayout.js` plus the card). Every save goes through the
card's own forms and `_logVia`. On the dashboard the card runs FishLogic and writes Home Assistant's todo lists, as the
plain card always has. Toasts are the card's `hass-notification`s, and Home Assistant shows them. Tabs, as in the app:

- **Tanks** (first): the Siphon bar with Search, Add Tank and ⋮ (Sort, Calculators, Species & Plant Guide, Room
  Equipment). Below it are the stats, the group chips plus Supplies, the list or card view, Planned and Archived, and
  + Log.
- **Today**: the date and progress, Due Now with Done (tap twice, the app's rule), Feeding groups, Done Today,
  Upcoming, and supplies running low.
- **Tank page** (full screen, tab bar kept): the header, the quick-log chips, and the Overview, Water, Livestock (with
  Breeding) and Log tabs, plus the ⋮ menu (Edit, Share, Move, Archive, Automatic Doses, and so on).
- **Log**: every entry in the room, newest first, with filter chips and Edit or Delete.
- **Money**: the month with In, Spent and Net, Purchase and Sale, Latest, See All Money, and the chart.
- **More** (the dashboard's own, in the kit's rows):
  - Tools: Search, Calculators, Species & Plant Guide, Shopping List.
  - Your Data: Tank Journal (PDF), Export (CSV files).
  - Help: About. It shows one line saying where the data comes from, and toasts.

  A page opened from More comes back to More when it closes, as in the app.

Placement: the tab bar, + Log and its band, every full-screen page, sheet, menu and dialog stay inside the card's
column. That is right of Home Assistant's sidebar and below its top bar (`--alk-l`, `--alk-r` and `--alk-t`, measured
from the card's box and `--header-height`). The page's own header sticks under Home Assistant's top bar.

On a wide screen (840 px or more), a tank opens beside the list, as on a tablet. The bottom bar stays a bottom bar,
because the app's left rail belongs to the app's own shell.

## Hidden on the dashboard, and why

- Siphon Pro, purchases and Pro gates: the dashboard is never limited. The card's `_pro()` is always true without
  `pro_gate`. The "Pro Ended" tag and Today's "Log These With Siphon Pro" are hidden as well.
- Backup & Restore, and the Export popup's Full Backup row: backups are the app's job. Home Assistant keeps its own
  data.
- The Home Assistant link and sync screens: the dashboard *is* Home Assistant.
- Phone Reminders and widgets: phone only. That includes the Edit Tank hint "turn on More → Phone Reminders", which is
  now hidden for every card once `app-look.js` is loaded (`ARC.LOOK`).
- Report A Problem by email, What's New, Quick Tips, update notices and the One More Tank Studio rows: app only.
- Maintenance Days: the app keeps it on the phone (maintdays.json), not in Home Assistant's lists, so the dashboard
  can't show it truthfully.
- Pet Sitter Sheet: its contacts and notes are kept on the phone, and its screen draws into the page's body.
- Away Dates: these are stored on the tank records and would work, but `away.js` patches every Fish Room card on the
  page and draws into the page's body (over Home Assistant's top bar), so it is left out for now. See gaps.
- Import From A Spreadsheet: it writes into the phone's store.

## Changes to existing files (all guarded)

The only existing file that changes is `cards/animal-room-cards.js`, in three spots. Each takes effect only when
`ARC.LOOK` is set, and only `applook-fish.js` sets it, so the app and a dashboard without the resource are unchanged:

- the Edit Tank phone-reminder hint: not shown when `ARC.LOOK` is set.
- the one-time Title Case rename of equipment names (`gearTitleOnce`): not run on a dashboard with the look loaded, so
  it never writes to Home Assistant on its own.
- 🔎 Find Species under unlinked livestock: not shown on a *plain* card when the look is loaded. An app-look card still
  shows it.

## Gaps compared with the app

- Photos: the phone's photos come through Home Assistant's media folder (`onemoretank/siphon/`,
  docs/launch/roomapps-photosync.md), shown beside this browser's own photo store; 📷 here uploads to the folder
  (`ha_photos: false`: this browser's photos only, as the plain card always had). The tank page's Photos tab (Photo Timeline) is not loaded.
- Away Dates, Pet Sitter Sheet, Maintenance Days, Stocking Planner (plans are kept per device), Cycling Tracker and New
  Arrival Checklists are not loaded. The last two patch every Fish Room card's saves, which would change a plain card
  on the same page.
- Log For Several Tanks saves one tank after another. The app's single `fish_batch` call needs the phone's stand-in.
- Android Back: Home Assistant's history handling applies. The card's own popup history entry still works; More has
  no Back of its own (tap a tab).
- Toasts are Home Assistant's own snackbar, not the kit's. Current Home Assistant draws them in the browser's top
  layer (a popover), so they show above the tab bar and above any open page, at the bottom of the screen, for a few
  seconds.
- The Species & Plant Guide says "Recently viewed on this phone": it keeps them in this browser.
- Before the extras file has loaded (a slow connection), the card shows the plain dashboard look for a moment.

## Pictures and checks

- `docs/design/applook/fish/capture.js` saves the same screens from the pretend dashboard (`dash-page.js`: Home
  Assistant's top bar, a panel view, the bundle plus this list, and a stand-in hass) and from the Siphon app, then
  makes side-by-side images:
  - `dash/*.png` and `app/*.png`: 412×915, with the 1280×800 desktop shots as `dash/desk-*.png`.
  - `compare-*.png`: the side-by-side images.
- `test/test4100.js` loads the dashboard bundle and this list in jsdom on a stand-in Home Assistant (`local: false`) and
  checks:
  - the tab bar, Tanks, a tank page and each of its tabs, Today, Log, Money and More;
  - Calculators opening from More, and returning to More when it closes;
  - a Water Change saved from Today through `hass.callService("todo", "add_item", {entity_id: "todo.fish_log"})`, with
    its toast;
  - no Pro, backup, sync, reminder or widget items;
  - a plain card on the same page keeping its look.

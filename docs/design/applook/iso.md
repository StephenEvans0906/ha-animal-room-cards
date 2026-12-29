# Isopod Grove in Leaflitter's look (dashboard)

The Isopod Grove dashboard card can draw the Leaflitter app's screens, with Home Assistant's own data. It needs the
second dashboard resource `dist/app-look.js` (loaded after `dist/ha-animal-room-cards.js`). The Isopod part of that
file is the list in `build/applook-iso.json`:

```
apps/shared/appkit.js            the shared app kit (.k-* parts; guarded, safe to load twice)
apps/isopod/src/isobreed.js      Colony Tools: Add Several Bins, Split, Cull Or Sell Out, Sales Log
apps/isopod/src/isolayout.js     the app layout (ARC.ISOAPP): tabs, bars, colony page, sheets
apps/isopod/src/isoguide-data.js the species guide's data (must come before isoguide.js: its own loader looks beside the page)
apps/isopod/src/isoguide.js      the species guide
apps/isopod/src/isoarrive.js     New Arrival Checklist
apps/isopod/src/isocharts.js     Colony Size chart, Room Over Time, Breeder Money, Share Colony
apps/isopod/src/isolabel.js      Bin Labels
apps/isopod/src/isosell.js       Buyer Book, sale details, Available List
apps/applook/applook-iso.js      the dashboard adapter (new; must be last)
```

No app file was changed. The adapter lives in apps/applook/, not cards/: test3410 allows the app kit in no cards/ file
but applayout.js. The phone app (apps/isopod/src, copied to www by apps/isopod/scripts/build.js) ships and
behaves exactly as before. A card without `layout: "app"` draws exactly as before, with or without app-look.js
(test4200 compares the two pages).

## Dashboard card config

Panel view (one full-width card):

```yaml
views:
  - title: Isopod Grove
    path: isopods
    panel: true
    cards:
      - type: custom:isopod-room-card
        layout: app
        host: dashboard
        title: Isopod Grove
```

- `layout: app`: the app's screens (needs app-look.js; without it the card draws its normal dashboard page).
- `host: dashboard`: optional (the dashboard is assumed whenever the phone app's shell, `window.IsoApp`, is absent);
  `host: app` would leave the app layout untouched.
- `title`: the top bar's title on Colonies (default "Isopod Grove"; other tabs show the tab's name).
- `ask: false` / `research: false` hide the Ask box and 🔄 Research as on the dashboard page; left out, both stay.

Resources (in this order, both `type: module`, same commit):

```
https://cdn.jsdelivr.net/gh/StephenEvans0906/ha-animal-room-cards@<sha>/dist/ha-animal-room-cards.js
https://cdn.jsdelivr.net/gh/StephenEvans0906/ha-animal-room-cards@<sha>/dist/app-look.js
```

app-look.js finds its own folder (the same stack-trace trick as build/lazy.js) and loads the logo and the display font
from `<that folder>/applook/`: `icon-leaflitter.png`, `cormorant-garamond-600.woff2`, `cormorant-garamond-700.woff2`
(copies of apps/isopod/src's). Without them the logo is left out and titles fall back to Georgia.

## What is on each tab

All saves are the card's own forms and calls: `script.isopod_log`, `script.isopod_add`, `script.isopod_research`,
`script.isopod_assistant`, `script.page_settings_update`, and `todo.*` on `todo.isopods`, `todo.isopod_log`,
`todo.isopod_supplies`. Toasts are Home Assistant's own (the card's `hass-notification`, with Undo).

- **Colonies**: the app's stat tiles, summary line, Room Over Time, filter chips (4+ colonies), Your Colonies as a list
  or photo cards, archived colonies, 🔍 Search, ➕ Add, ⋯ Colony Tools, and + Log. A colony opens as the app's colony page
  (hero, Misted + Fed / Protein / Calcium pills, status tiles, Overview / Growth / Log / Details tabs, Colony Size chart,
  Could Split Soon, Share Colony, Edit, Edit Care, 📷 Photo, 🔄 Research, 🏷️ Label, Sold, Archive, the Log form).
- **Today**: Mist + Feed due with Done, Protein / Calcium / Top-Up, Problems with Cleared, Quarantine Done, Coming Up,
  Tend All.
- **Log**: every entry by day with the app's filter chips, inline edit and delete.
- **Money**: the money tile, month picker, Purchase, Sale Or Trade, Latest, See All Money (the card's Money popup),
  Breeder Money.
- **More** (the dashboard's own): Supplies (the card's list with Used / Bought, Add Supply, Shopping List), Your Room
  (Species Guide, Colony Tools, Bin Labels), Your Data (Export: CSVs and the full backup download), Ask (the card's Ask
  box: log in your own words, ask, or change the page's settings, as on the dashboard page).
- **+ Log sheet** (What Happened?): pick a colony, Purchase, Sale Or Trade, Tend All, Add Species, Cull Or Sell Out,
  Split Into New Bins.

## Hidden on the dashboard, and why

Nothing is drawn for these because the app's own guards check for its phone shell (`window.IsoApp`), which the dashboard
never has, or because their files are not in the list:

| Left out | Why |
| --- | --- |
| Pro row, free-tier limit, purchases | the dashboard is never limited |
| Try With Sample Colonies, sample banner, first-colony hint | phone onboarding |
| Save A Backup File, Restore, Undo Last Restore, Phone Data | phone files (Export still downloads the full backup) |
| Home Assistant link / sync (test builds) | the dashboard is Home Assistant |
| Daily Reminder, widgets | phone notifications and home screen |
| Maintenance Days | a setting kept on the phone (IsoApp.maint); see gaps |
| Pet Sitter Sheet, Away Dates, Room Reading (isositter.js, isoroom.js) | their data lives in phone files (sitter.json, room.json) |
| Photo Timeline, Photos tab (phototimeline.js) | not loaded; the card's own 📷 Photo stays and now shows and adds photos in Home Assistant's media folder `onemoretank/leaflitter/` (docs/launch/roomapps-photosync.md; `ha_photos: false`: this browser's only) |
| Send Feedback, Privacy, What's New, version line, More From One More Tank Studio | app and store items |

Kept that the app hides: 🔄 Research (Gemini) on the colony page and the Ask box (in More), unless the config turns them
off.

## Gaps and differences from the app

- **Maintenance Days**: not offered. The card reads them from the phone (`IsoApp.maint`); on Home Assistant they would
  have to be stored in Home Assistant (e.g. the Page Settings item) so every screen agrees. Follow-up.
- **Buyer Book notes and waitlist**: the Buyer Book shows buyers from the log, but saving a note or a wait says
  "⚠️ The Buyer Book Isn't In This Build" (it is a phone file, buyers.json). Follow-up: keep it in a todo list.
- **Bin Labels**: the PDF downloads (🖨️ Download PDF To Print) instead of the phone's share sheet. The QR code still opens
  the colony in Leaflitter ("Scan To Open In Leaflitter").
- **Share Colony** downloads its PNG (the app shares it).
- **Page settings**: the app layout doesn't use the dashboard page's section order / hide / density (it has its own tabs);
  renamed labels apply where the card's own popups use them. Changing them still works through Ask.
- **Toasts** are Home Assistant's (bottom of the screen), not the app's snackbar above + Log.
- **Dates**: the card follows Home Assistant's time zone (the app follows the phone's), so "Today" / "Dec 29" wording and
  due counts can differ by a day from the app at night; the app also says "Today" where the dashboard says the date.
- **Placement**: the top bar is sticky under Home Assistant's header and the tab bar is sticky at the bottom of the card
  (not fixed), so on a computer they sit beside the sidebar. If a Home Assistant version wraps the view in a scrolling
  box, they scroll with the page instead (still usable). Colony pages and full-screen forms start under the header;
  bottom sheets dim the whole screen as Home Assistant's dialogs do. + Log's background band is left out (it would cover
  the sidebar).
- **Accessibility**: the app's own focus trap for dialogs (isoapp.js) isn't run; Home Assistant's page has none either.
- The app kit (appkit.js) adds its `.k-*` styles and `--k-*` sizes to the dashboard document and runs its look pass
  (`APPKIT.watch(document)`) on the document's own light DOM, as in the apps. Home Assistant draws almost everything in
  shadow roots, so this touches nothing seen so far, but it is shared by all three app looks (coordinator's call).

## Screenshots

`docs/design/applook/iso/`: `dash-*.png` (dashboard, 412x915, and `dash-09-colonies-desktop.png` at 1280x800 with a
sidebar; `dash-10-colonies-scrolled.png` shows the sticky bars), `app-*.png` (Leaflitter, same colonies),
`compare-*.png` side by side. Made by `docs/design/applook/iso/capture.js`:

```
npm run build && NODE_PATH=$(npm root -g) node docs/design/applook/iso/capture.js
```

The capture page's pretend Home Assistant is the app's own stand-in (apps/isopod/src/isohass.js + isoscripts.js) over the
app's sample colonies, so saves work; those two files are not part of app-look.js.

## Tests

`test/test4200.js`: the files in the list load after the bundle (twice is fine); cards without `layout: "app"` draw the same
HTML as with the bundle alone; `layout: "app"` draws the five tabs from the fake hass; More has Supplies, Species
Guide, Colony Tools, Bin Labels, Export and Ask, and no Pro, backup, restore, sync, reminders, feedback or What's New;
Used 1 on a supply goes through `hass.callService("todo", "update_item")`; Misted + Fed on a colony page goes through
`script.isopod_log`; Ask calls `script.isopod_assistant`; the + Log sheet, Bin Labels (Download PDF) and the guide open.

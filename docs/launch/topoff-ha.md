# Top Off: Home Assistant Side (paste into the Home Assistant chat)

Siphon and the Fish Room dashboard card now have **Top Off** as its own log kind (branch `claude/topoff`, tests
test1400-1404). Nothing on the Home Assistant side has to change for it to work, and nothing there was edited. This note
is for the Home Assistant chat, to make the HA scripts match.

## What the app and the card write

- A `todo.fish_log` entry with `type: "topoff"`, the usual fields (`id`, `tankId`, `date`, `sortKey`, `ts`, `source`,
  `updated`, `v: 1`), and optionally:
  - `gal` (number, gallons added; absent = not measured; never a percent, never `pct`),
  - `what` (the water, as typed: "RO/DI", "Tap", "Dechlorinated Tap"...),
  - `note`.
  - No `fx`: a top off never changes the tank record.
- Summary: `2026-12-20 · Black Rose · Top Off · RO/DI · 2 gal` (or `… · Top Off` with no amount).
- A tank may carry `topDays` (number of days, "Top Off Every (Days)" in Edit Tank; `""` once turned off; absent on
  tanks that never had one). It is a reminder only: it never touches `wcDays` or the Water Change due date.
- A top off is **never** a water change: it doesn't reset the Water Change due date and isn't counted with water changes.

## Why nothing breaks today

- The dashboard card runs the app's own copy of the fish rules (`app/www/fishlogic.js`) for `fish_log`, so dashboard
  top offs are written correctly without the HA script.
- `script.fish_log` already takes any `type` and keeps `extra` fields, so a Top Off sent to it (Ask box, automations)
  is stored; its summary just says `Topoff` instead of `Top Off` (the card and app show "Top Off" either way, from `type`).
- Older Siphon builds that sync a top off show it as "topoff" in Recent and ignore it for every schedule. No crash.

## Suggested changes for the Home Assistant chat

1. **`script.fish_log`**: in the type → label map, add `'topoff': 'Top Off'` (next to `'wc': 'Water Change'`), so the
   summary reads "Top Off". If the script builds the summary from `extra`, add ` · {{ gal }} gal` when `extra.gal` is
   given (the card and app pass it as `detail: " · 2 gal"` too, so a script that appends `detail` already has it).
   Keep the app copy in step: the label is already in `app/www/fishlogic.js` (`LABEL.topoff`).
2. **Ask box / Gemini prompt** (`script.home_ask` and whatever turns words into `fish_log` calls): "topped off Black Rose",
   "top off 2 gallons RO", "added 3 gal to the shrimp rack" → `type: topoff`, `extra: {gal: <number>}`,
   `detail: " · <number> gal"`, `what: <water>` when said. Never map these to `type: wc`.
3. **Anything that counts water changes** (Morning Brief, weekly summary, automations): they look for `type == "wc"`
   and stay right. If one should mention top offs, read `type == "topoff"` (and `gal`) separately.
4. **`script.page_settings_update` whitelist** (Fish Room page): add the tile key `lasttop` (the "Last Top Off 2d Ago ·
   2 gal" line on a tank tile; shown only on tanks with a top off logged) so it can be hidden like `lastwc`.
5. **`script.fish_tank_update`**: no whitelist change needed if it merges any field; if it filters fields, allow `topDays`.

## Top Off by the inch (branch `claude/topoff-inches`, test3110-3114)

- On a tank with `dimL` and `dimW` (todo.fish_tanks; `dimUnit` "in", or "cm" read as inches), Siphon and the Fish Room
  card log a top off in inches: 🚰 Top Off / +½ In / +1 In / +2 In, typed with an In / Gal choice, and Log For Several
  Tanks when every tank picked has both. Tanks without them keep +1 / +2 / +5 gal.
- The entry adds an optional `in` (number, the inches as typed) **beside** `gal`, which stays the stored amount:
  `gal = dimL × dimW × in ÷ 231`, rounded to 0.1. Everything that sums top offs keeps reading `gal`.
- Summary: `2026-12-20 · Reef Long · Top Off · 1 in (≈2.8 gal)` (the card and app send it as `detail: " · 1 in (≈2.8 gal)"`
  and `extra: {gal: 2.8, in: 1}`). Lists show "Top Off: 1 In (≈2.8 Gal)".
- A tank with no `dimL`/`dimW` but a standard US volume (5.5, 10, 15, 20, 29, 30, 37, 40, 45, 50, 55, 65, 75, 90, 110, 120,
  125, 150, 180, 210, 220, 300 gal; "20 Long" / "40 Long" by name) uses that size's footprint (75 gal: 48 × 18, so 1 in ≈
  3.7 gal) and the entry adds `std: "75"`. Nothing assumed is saved on the tank. Table: `STD_TANKS` in cards/animal-room-cards.js.
- An entry with `in` and no `gal` (another source) gets its gallons worked out when Siphon or the card reads it, on a tank
  with length and width; nothing is written back.
- Nothing on the Home Assistant side has to change: the card uses the app's fish rules, and `script.fish_log` already
  keeps `extra` fields. Paste-able prompt for the Home Assistant chat (optional):

> Siphon's Top Off log entries (todo.fish_log, type "topoff") can now carry `in` (inches added) beside `gal`. Please make
> the Ask box / Gemini mapping understand "topped off an inch on Reef Long" / "top off 2 in": call `script.fish_log` with
> `type: topoff`, `extra: {in: <inches>, gal: <gallons>}` and `detail: " · <inches> in (≈<gallons> gal)"`, where gallons =
> the tank's dimL × dimW × inches ÷ 231 rounded to 0.1 (dimensions from the tank's todo.fish_tanks record; if dimUnit is
> "cm", divide each by 2.54 first). If the tank has no dimL/dimW, send `extra: {in: <inches>}` only and `detail:
> " · <inches> in"`. Anything that adds up top-off gallons (Morning Brief, weekly summary) keeps reading `gal` only. Don't
> change the existing gallons path.

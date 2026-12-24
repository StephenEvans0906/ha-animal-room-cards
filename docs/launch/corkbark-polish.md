# Corkbark Polish Pass (2026-12-24)

Branch `claude/reptile-polish`, from `claude/app-reptile`. Tests: test1000–test1003 (plus small text updates in test900 and test901).
Screenshots at 412x915: `docs/design/corkbark-polish/before/` and `after/` (`node docs/design/corkbark-polish/capture.js after`
seeds a collection like Stephen's: 18 animals, Saturday feeds, a freezer).

## Design
- The warm brown palette from the chameleon icon: background #130a06, cards from #4a2c18, accent #f0a344. These are set in
  `app.config.json` (splash and launcher background), `styles.css` and the theme color.
- **Animals** (first tab) has the app icon in the top bar and a summary card (animals, feeds due, care due, need a look; tap
  for Today). Type chips with counts (All / Snakes / Lizards / Amphibians / Turtles / Other) wrap. "All" shows a section per
  type. Each card has a status dot and a chevron.
- First run: the icon, a line naming snakes, lizards and frogs, and three short steps.
- Tap targets are 48px (top-bar buttons, row buttons, chips, tabs, links, the toast's Undo).
- Quick buttons fill even rows, and labels never break mid-word at 130% text.
- On Today, a late feed reads "Feed N Days Late" and its buttons stay on the same line.
- With a sheet open, the toast moves to the top.

## Amphibians And Animals Without Feed Tracking
- **Type**: Snake / Lizard / Amphibian / Turtle / Other (`group`). It's guessed from the species when not picked: frog, toad,
  salamander, newt and axolotl are Amphibian.
- **Feeding**: Every N Days / Log Only, No Reminders / Don't Track Feeding (`feedMode`; `noFeedTracking` is still written for
  the dashboard). Typing a frog species or picking Amphibian on a new animal sets Log Only and turns Track Weight off.
- **Track Weight** (`trackWeight`): on for reptiles, off for amphibians unless turned on.
- **Targets**: day and night humidity and temperature, in the dashboard's `tgt` shape (rhDay, rhNight, tDay, tNight). Amphibians
  list humidity first. A Temp / Humidity reading (Day or Night) outside its target warns on the animal, its card and Today
  for 3 days. Humidity and temperature are each checked on their own newest reading.
- Quick buttons fit the animal:
  - Frog: Fed, Humidity, Care, Note, More.
  - Chameleon with feeding not tracked: no Fed / Refused; the Log sheet opens on Care.
  - Snakes keep In Blue.
- Insect feeds: food chips (Fruit Flies, Springtails, Crickets…), How Many, Dusted. All three can be changed in Edit Entry,
  and so can readings.
- The Feeding Day (e.g. Saturday) moves only schedules of 7 days or more.

## More From One More Tank Studio
More has the studio's apps with their icons (`www/img/`, taken from `docs/design/icons` and Siphon's `store/icon-512.png`):
- Siphon opens its Google Play page.
- Leaflitter shows Coming Soon. To link it, set `url` in `STUDIO` in `rapp.js`; its Play link is already there as `later`.

## Bugs Fixed (Two Test Rounds: A Rushed New Keeper, And A 19-Animal Keeper)
- **DATA:**
  - Deleting an animal deleted its freezer pulls and its sales or purchases. Feeder counts and money now stay.
  - The freezer could go below 0. With none left, Fed logs the feed and says to recount.
  - Picking a feeder in the Log sheet didn't take one out.
  - "$ Each" kept a deleted or edited buy's price. It now comes from the buys still in the log.
  - A double tap of Fed logged two feeds.
- **BROKEN:**
  - A temperature-only reading cleared a humidity warning.
  - Edit Entry couldn't fix readings or insect feeds.
  - A hopper-fed snake got the frog food picker.
  - A hidden feeder size could never come back. It now has Use Again under Hidden Sizes.
- **CONF / COSM:**
  - A new scheduled animal was never due. It's now due one schedule after it was acquired.
  - Tapping outside a sheet threw away typed text. Now it says to tap Cancel.
  - The second tap of a double tap landed on a bottom tab.
  - Dates in year 202 were accepted.
  - The Animals CSV showed a schedule for Log Only animals.
  - The shed toast had nested brackets.

## Left As Is
- Editing a freezer pull's date unlinks it from its feed. Editing the feed's date moves both.
- "Pulled 1 Small Rats" isn't made singular.
- Switching What Happened clears the Note (AGENTS.md: kinds start clean).
- The iOS and Android widget colors still use the old palette.

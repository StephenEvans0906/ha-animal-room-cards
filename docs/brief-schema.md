# Morning Brief Data Schema

This document describes the JSON payloads read and written by `custom:morning-brief-card`.

The card subscribes to two Home Assistant `local_todo` lists (configurable via `brief_entity` and `replies_entity`):

- **`todo.morning_brief`**: contains an item whose `summary` is `"Brief"` (daily brief), an optional second item whose `summary` is `"Weekly"` (weekly summary), and an optional third item whose `summary` is `"Monthly"` (monthly review). All three items store the brief JSON format below in their `description`.
- **`todo.brief_replies`**: open items (`status: "needs_action"`) queued by `script.brief_reply` waiting to be processed. Each item's `description` is JSON `{ "kind", "ref", "value", "ts" }`.

## Brief JSON (`todo.morning_brief` → item `"Brief"`)

| Field | Type | Required | Description |
|---|---|---|---|
| `v` | number | Yes | Schema version (`1`). |
| `written` | ISO 8601 string \| `null` | Yes | When today's brief was written. If `null`, unparseable, or older than the most recent 5:00 am local time, the card shows a red "The Morning Brief Didn't Run Today" banner. |
| `updated` | ISO 8601 string \| `null` | No | Optional timestamp of the latest in-place update; shown next to `written` as `· updated h:mm am/pm`. |
| `shape` | string | Yes | One-sentence overview of the day shown in the top banner below today's date. |
| `categories` | `string[]` | Yes | Budget/transaction categories offered in the inline picker for `recat` actions. |
| `sections` | `Section[]` | Yes | Brief sections rendered into dashboard tiles. Empty sections are hidden automatically. |

### `Section` Object

| Field | Type | Required | Description |
|---|---|---|---|
| `key` | string | Yes | Machine key for the section (case-insensitive, e.g. `"ask"`, `"due"`, `"stale"`, `"suggestion"`, `"weather"`, `"today"`, `"leave"`, `"money"`, `"purchases"`, `"mail"`, `"handling"`, `"animals"`, `"enclosures"`, `"overnight"`, `"kitty"`, `"truck"`, `"peak"`, `"ha"`, `"school"`, `"needs"`, `"heads"`, `"inbox"`, `"applied"`, `"added"`, `"taskhelp"`). |
| `title` | string | Yes | Short Title Case heading displayed for the section or sub-section (e.g. `"Ask Me"`, `"Due"`, `"Stale"`, `"Suggestions"`). |
| `stats` | `Stat[]` | No | Optional array of up to 3 `{ "label": string, "value": string }` callouts shown big at the top of a tile (e.g. `{"label": "High", "value": "66°F"}`, `{"label": "No Handling", "value": "5"}`, `{"label": "Next OK", "value": "7:40 pm"}`). At most 3 are rendered. |
| `lines` | `Line[]` | Yes | Items inside the section. |

#### Daily Dashboard Grouping and Tile Order

The daily brief renders as a responsive tile dashboard (single column in canonical order below 600px card width; balanced two-column masonry between full-width tiles at 600px and wider):

- **Top banner (full width):** Today's date (`"Tuesday, Dec 8"`), `shape`, single-line weather chip (`[icon] <Condition> · <High> / <Low>` derived from the `weather` section's `stats` or text, shown in °F only, with any metric in parentheses dropped; `weather` is not rendered as a tile), `Written` / `updated` timestamp, and status badges: `"<A> to answer"` (jumps to the first open-action line across daily + Weekly + Monthly) when `A > 0`, `"1 needs you"` / `"<N> need you"` (scrolls to and highlights the Needs You tile) when not-done `needs` lines `N > 0`, or `"All answered"` only when `A = 0` and `N = 0`.
- **1. Needs a Tap (full width):** Combines `ask` / `ask me` / `ask_me`, `due`, `stale`, and `suggestion` / `suggestions` in that order as action cards (1 per row below 600px, 2 per row at 600px+) under sub-headers. Includes only lines that have `actions` and are not `done` (queued lines stay with `"✓ Queued"`). Hidden when no lines qualify; never collapses.
- **2. Today:** Renders `leave` as a highlighted `"Leave by <time>"` chip at the top (stripping `"leave by <time>"` and joining punctuation from the subtext, or dropping the subtext if nothing meaningful remains) and `today` as a vertical timeline (untimed lines first, then timed rows). Live `input_text.next_leave` (gated by `input_datetime.next_leave`, valid until 10 minutes past leave time) overrides the brief's `leave` section from about 3 hours before an event and shows a `Live` badge.
- **2b. Leftover Due / Ask Me / Stale / Suggestion tiles:** Any lines from `due`, `ask`, `stale`, or `suggestion` excluded from Needs a Tap (no actions, or `done`) render as normal tiles named by their section title right after Today, in the order `due`, `ask`, `stale`, `suggestion`.
- **3. Money:** Shows `money` stats and lines, plus a collapsible `"Yesterday's Purchases"` list (collapsed by default) containing lines from the optional `"purchases"` section plus any `money` line with a `recat` action.
- **4. Mail & Packages (`mail` — card-owned):** The card builds this from Home Assistant (`todo.packages` and `input_text.mail_today`); the brief should not write `mail` (`script.brief_publish` drops it). Renders `Live` badge, optional `"Mail: <state>"` when `mail_today` changed today (Phoenix local time), `Packages` / `Live` stats, and open `todo.packages` items sorted by due date.
- **5. Animals:** Combines `handling` (card-owned via `sensor.snakes_no_handling` and `sensor.snakes_next_handling_ok`; the brief should not write `handling`, `script.brief_publish` drops it), `animals` (live lines from `script.animal_room_status` replace the brief's `animals` lines when available), `enclosures`, and live reptile sensor readings (`todo.reptiles` + `window.ARC.readSensor`).
- **6. Home:** Combines `overnight`, `kitty`, `truck` (with live `truck_soc`, `truck_range`, `truck_plug`, and `truck_lock`), `peak` (card-owned via `input_text.peak_watch_last`, `binary_sensor.srp_on_peak`, `input_boolean.truck_charging_held_for_peak`; the brief should not write `peak`, `script.brief_publish` drops it), and `ha` (card-owned via `update.*` entities; the brief should not write `ha`, `script.brief_publish` drops it) as compact rows.
- **7. Additional tiles (in order):** `school` (School — card-owned via `todo.kids_school`; the brief should not write `school`, `script.brief_publish` drops it), `needs` (Needs You — brief `For Claude` lines are dropped and replaced by live `todo.for_claude` open count; the brief should not write `For Claude` lines), `heads` (Heads Up), and any other unknown sections in original JSON order. `added` (Added to Todoist) and `taskhelp` (Task Help) are two of these: the brief writes them in that order, so Task Help sits right after Added to Todoist. Task Help info lines have no `id` or `actions`; offer lines have `id` = the Todoist task id and the actions `task_yes` ("Do It") and `task_no` ("No"), which queue a reply like the suggestion buttons do (toast, then `"✓ Queued"`).
- **8. Muted footers:** Section keys `"inbox"` and `"applied"` render as compact muted footers above `"Something Else…"` (Inbox first, then Applied), not as tiles.

Stat rows render up to 3 equal-width columns side by side at all widths; values ending in `(...)` render the main value prominently with the parenthesized part on a smaller line beneath. Tiles with more than 5 lines collapse to 5 lines with a `"Show All (<n>)"` / `"Show Less"` toggle; lines with open action buttons are never collapsed.

### `Stat` Object

| Field | Type | Required | Description |
|---|---|---|---|
| `label` | string | Yes | Short Title Case caption shown below the value. |
| `value` | string | Yes | Short string displayed prominently (e.g. `"66°F"`, `"5"`, `"7:40 pm"`). |

### `Line` Object

| Field | Type | Required | Description |
|---|---|---|---|
| `text` | string | Yes | Plain text displayed for the line (HTML-escaped by the card). |
| `flag` | `"urgent"` \| `"warn"` | No | Visual highlight: `"urgent"` uses red text/border and gives its tile a red left edge; `"warn"` uses amber. |
| `id` | string | When actionable | Stable unique identifier for the line, sent as `ref` to `script.brief_reply` and matched against open `todo.brief_replies` items to show `"✓ Queued"`. |
| `done` | boolean \| string | No | Truthy marks the line done and hides action buttons. `true` renders `"✓ Done"`; a non-empty string renders that text (adding a leading `"✓ "` if missing, HTML-escaped, e.g. `"✓ Fixed in chat"`). |
| `time` | string | No | Optional time or time range for `today` timeline rows (e.g. `"1:30 pm"`). When absent, a leading time or range is parsed from `text`. |
| `status` | `"out_for_delivery"` \| `"in_transit"` \| `"awaiting_tracking"` \| `"delivered"` | No | Optional package status for `mail` rows. When absent, derived heuristically from `text`. |
| `badge` | `"live"` \| `"frozen"` | No | Optional shipment badge for `mail` rows. When absent, derived from word match on `text`. |
| `actions` | `Action[]` | No | Quick-reply buttons shown under the line (hidden when `done` is truthy or the line is already queued). |

### `Action` Object

| Field | Type | Required | Description |
|---|---|---|---|
| `kind` | string | Yes | One of the reply kinds listed below. |
| `label` | string | Yes | Short Title Case button label (e.g. `"Looks Right"`, `"Recategorize"`, `"Mark Paid"`). |
| `value` | string | No | Optional static value sent to `script.brief_reply` (defaults to `""`). Ignored for `recat`, which sends the chosen category. |

### Reply JSON (`todo.brief_replies`)

Each item written by `script.brief_reply` has `status: "needs_action"` until processed and a JSON `description`:

| Field | Type | Description |
|---|---|---|
| `kind` | string | One of the 13 reply kinds below. |
| `ref` | string | Matching `line.id` from the brief, or `""` for `note`. |
| `value` | string | Action `value`, chosen category (`recat`), or typed note (`note`). |
| `ts` | ISO 8601 string | Timestamp when the reply was queued. |

## The 13 Reply Kinds

Every tap calls `script.brief_reply` with `{ kind, ref, value, label }`. For line actions, `label` starts with `line.text` up to the first `" — "`, `" – "`, `" · "`, or `" ("` (trimmed, capped at 50 characters with `"…"`).

| Kind | Typical Section | Button Behavior | `ref` | `value` | `label` Format |
|---|---|---|---|---|---|
| `ask_ok` | Ask Me | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `recat` | Ask Me / Purchases | Opens inline category picker from `categories` + `Cancel`; tapping a category sends | `line.id` | Chosen category | `<short text> → <category>` |
| `paid` | Due | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `stale_keep` | Stale | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `stale_tomorrow` | Stale | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `stale_delete` | Stale | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `sugg_yes` | Suggestions | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `sugg_no` | Suggestions | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `msugg_yes` | Monthly Suggestions | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `msugg_no` | Monthly Suggestions | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `task_yes` | Task Help | Sends immediately | `line.id` (a Todoist task id) | `action.value` or `""` | `<short text> · <action.label>` |
| `task_no` | Task Help | Sends immediately | `line.id` (a Todoist task id) | `action.value` or `""` | `<short text> · <action.label>` |
| `note` | Bottom "Something Else…" box | Sends typed text on Send or Enter | `""` | Trimmed typed text | Trimmed typed text (capped at 120 chars with `"…"`) |

## Writing Rules

- **US units only:** Write °F, miles, gallons and inches, with no metric in parentheses — e.g. `High 72°F`, `245 mi`, `40 gal`. Gram weights stay as they are (e.g. `244 g (8.6 oz)`). The card drops metric parentheticals such as `(22°C)` or `(394 km)` if they appear.
- **Title Case labels:** Section `title`, `stat.label`, and action `label` values use Title Case (`"Ask Me"`, `"Mark Paid"`). Line `text` and `shape` use normal sentence case.
- **Plain text only:** Do not put HTML in `text`, `shape`, `stats`, or `done`; the card escapes all text.

## Example Brief JSON

```json
{
  "v": 1,
  "written": "2026-12-08T05:52:00-07:00",
  "updated": "2026-12-08T11:46:00-07:00",
  "shape": "Calm morning, one bill due today and clear weather all afternoon.",
  "categories": ["Household", "Groceries", "Auto"],
  "sections": [
    {
      "key": "weather",
      "title": "Weather",
      "stats": [
        { "label": "High", "value": "72°F" },
        { "label": "Low", "value": "49°F" }
      ],
      "lines": [
        { "text": "Clear skies with a light afternoon breeze" }
      ]
    },
    {
      "key": "ask",
      "title": "Ask Me",
      "lines": [
        {
          "id": "tx-401",
          "text": "Northside Market $84.12 — auto-categorized as Shopping",
          "flag": "warn",
          "actions": [
            { "kind": "ask_ok", "label": "Looks Right" },
            { "kind": "recat", "label": "Recategorize" }
          ]
        }
      ]
    },
    {
      "key": "due",
      "title": "Due",
      "lines": [
        {
          "id": "bill-12",
          "text": "Electric bill $118 — due today",
          "flag": "urgent",
          "actions": [
            { "kind": "paid", "label": "Mark Paid", "value": "118" }
          ]
        }
      ]
    },
    {
      "key": "leave",
      "title": "Leave",
      "lines": [
        { "text": "Leave by 3:27 for afternoon pickup on Oak Ave" }
      ]
    },
    {
      "key": "today",
      "title": "Today",
      "lines": [
        { "text": "Trash bins out by curb", "done": "✓ Fixed in chat" },
        { "time": "1:30 pm", "text": "Dentist checkup" },
        { "text": "4:00 pm — Library book drop" }
      ]
    },
    {
      "key": "money",
      "title": "Money",
      "stats": [
        { "label": "Spent MTD", "value": "$640" },
        { "label": "Bills Left", "value": "$210" }
      ],
      "lines": [
        { "text": "Checking balance steady for the week" }
      ]
    },
    {
      "key": "purchases",
      "title": "Purchases",
      "lines": [
        {
          "id": "p-10",
          "text": "Corner Bakery $14.50 — Dining",
          "actions": [
            { "kind": "recat", "label": "Recategorize" }
          ]
        }
      ]
    },
    {
      "key": "mail",
      "title": "Mail",
      "lines": [
        { "text": "Feeder supply box", "status": "out_for_delivery", "badge": "frozen" },
        { "text": "Mail: nothing important" }
      ]
    },
    {
      "key": "applied",
      "title": "Applied from the Page",
      "lines": [
        { "text": "Marked water bill paid from yesterday's tap" }
      ]
    }
  ]
}
```

## Weekly Item (`todo.morning_brief` → item `"Weekly"`)

The optional `"Weekly"` item uses the exact same JSON shape as `"Brief"` (`v`, `written`, `updated`, `shape`, `categories`, `sections`), and renders as a full-width **"This Week"** tile (`mdi:calendar-week`) using the same line styling, chips, action buttons, and `script.brief_reply` payloads.

### Typical Weekly Section Keys

`flagged`, `week`, `heads`, `money`, `ask`, `jobs`, `stale`, `school`, `gmail`, `renewals`, `reset`, `inbox`, `unsubscribe`, `applied`

- **Section order:** Weekly sections are rendered as sub-headers in the exact order given in the JSON (the daily tile grouping is **not** applied). Empty sections remain hidden.
- **Categories:** Weekly `recat` pickers use `Weekly.categories`, falling back to `Brief.categories` if `Weekly.categories` is empty.
- **Header:** Shows `"This Week"`, `"Written <Day Mon D>"` (plus `· updated h:mm am/pm` when `updated` is set), and `shape` when expanded.

### Visibility, Placement, and Collapse Rules

- **Visibility:** The `"This Week"` tile is hidden if the `"Weekly"` item is missing, `written` is `null` or unparseable, or `written` is more than 8 days before now.
- **Sunday (`America/Phoenix`):** Placed **above** the daily tile grid (after the top banner) and **expanded**.
- **Monday–Saturday (`America/Phoenix`):** Placed **below** the daily tile grid (before the `"Inbox"` / `"Applied from the Page"` footers and `"Something Else…"`), **collapsed** to a single tappable button row (even if written/re-published today):
  `"This Week" · "Written Mon Dec 1" · "<n> open"` (or `"Nothing open"` when `n` is `0`), where `n` is the number of Weekly lines that still show action buttons (not `done` and not queued).
  Tapping the row expands the tile and shows a `"Collapse"` button in its header. The user's expanded/collapsed toggle is kept in memory across subscription updates while the card stays mounted.
- **Missing daily brief:** If `"Brief"` is missing or invalid while `"Weekly"` is valid, the `"This Week"` tile still renders alongside `"No brief yet."` for the daily part.

### Example Weekly JSON

```json
{
  "v": 1,
  "written": "2026-12-06T07:15:00-07:00",
  "updated": "2026-12-06T14:30:00-07:00",
  "shape": "Busy midweek with school pickup on Wednesday and two renewals to decide on.",
  "categories": ["Subscriptions", "Household", "School"],
  "sections": [
    {
      "key": "flagged",
      "title": "Flagged",
      "lines": [
        {
          "id": "w-flag-1",
          "text": "Car registration renewal $142 — due Friday",
          "flag": "urgent",
          "actions": [
            { "kind": "paid", "label": "Mark Paid", "value": "142" }
          ]
        }
      ]
    },
    {
      "key": "week",
      "title": "Week Ahead",
      "lines": [
        { "text": "Cooler midweek, highs around 64°F" }
      ]
    },
    {
      "key": "ask",
      "title": "Ask Me",
      "lines": [
        {
          "id": "w-ask-1",
          "text": "Cloud storage $9.99 — auto-categorized as Misc",
          "flag": "warn",
          "actions": [
            { "kind": "ask_ok", "label": "Looks Right" },
            { "kind": "recat", "label": "Recategorize" }
          ]
        }
      ]
    },
    {
      "key": "renewals",
      "title": "Renewals",
      "lines": [
        {
          "id": "w-ren-1",
          "text": "Streaming plan renews Dec 14 — pause for winter?",
          "actions": [
            { "kind": "sugg_yes", "label": "Yes" },
            { "kind": "sugg_no", "label": "Skip" }
          ]
        }
      ]
    },
    {
      "key": "stale",
      "title": "Stale",
      "lines": [
        {
          "id": "w-stale-1",
          "text": "Organize garage shelf (10 days old)",
          "actions": [
            { "kind": "stale_keep", "label": "Keep" },
            { "kind": "stale_tomorrow", "label": "Tomorrow" },
            { "kind": "stale_delete", "label": "Delete" }
          ]
        }
      ]
    },
    {
      "key": "reset",
      "title": "Weekly Reset",
      "lines": [
        { "id": "w-reset-1", "text": "Watered indoor plants", "done": true }
      ]
    }
  ]
}
```

## Monthly Item (`todo.morning_brief` → item `"Monthly"`)

The optional `"Monthly"` item uses the same JSON shape (`v`, `written`, `updated`, `shape`, `categories`, `sections`), and renders as a full-width **"This Month"** tile (`mdi:calendar-month`) using the same section, line, flag, stat, chip, and `script.brief_reply` behavior as `"This Week"`.

### Expected Monthly Section Keys

`debt`, `fixed`, `budget`, `wrong`, `suggestions`, `briefs`, `applied`

- **Section order:** Monthly sections are rendered in the exact order given in the JSON; unknown keys render too. Empty sections (no lines and no stats) are hidden.
- **Header:** Shows `"This Month"`, `"Written <Day Mon D>"` (plus `· updated h:mm am/pm` when `updated` is set), and `shape`.
- **Actions & `done`:** Lines with `actions` (typically `msugg_yes` / `msugg_no`) render buttons using the action's own `label` and send `script.brief_reply` with `{ kind, ref: line.id, value: action.value || "", label }`. Lines with a `done` string render that text in the muted chip instead of buttons.

### Visibility and Placement Rules

- **Visibility:** Hidden if the `"Monthly"` item is missing or `written` is `null` or unparseable. Otherwise shown from `written` until **either** every line that has `actions` is answered (`done` is truthy or `todo.brief_replies` has an open or completed item whose JSON `ref` equals `line.id`) **or** `now > written + 7 days`, whichever comes first. If `"Monthly"` has no lines with `actions` at all, it is shown for 7 days.
- **Placement:** Always rendered **expanded**, full-width, directly **above** the daily tile grid (after a prominent `"This Week"` tile on Sundays).
- **Badge & Missing daily brief:** Open-action Monthly lines are included in `"<A> to answer"` and jump targets. If `"Brief"` is missing while `"Monthly"` is visible, `"This Month"` still renders alongside `"No brief yet."`.

## Card Configuration (`morning-brief-card`)

All config keys are optional:

| Key | Default | Description |
|---|---|---|
| `brief_entity` | `todo.morning_brief` | Todo list holding `"Brief"`, `"Weekly"`, and `"Monthly"` items. |
| `replies_entity` | `todo.brief_replies` | Todo list holding queued replies from `script.brief_reply`. |
| `reptiles_list` | `todo.reptiles` | Reptile inventory list for live sensor checks. |
| `weather` | — | `weather.*` entity for current temperature and condition. |
| `truck_soc` | — | Sensor for truck battery percentage. |
| `truck_range` | — | Sensor for truck range (miles). |
| `truck_plug` | — | Sensor for truck plug state (`CONNECTED` / `DISCONNECTED`). |
| `truck_lock` | — | `lock.*` entity for truck lock state (`locked` / `unlocked`). |
| `handling_sensor` | `sensor.snakes_no_handling` | Sensor listing snakes on handling hold or `"All OK to handle"`. |
| `handling_next` | `sensor.snakes_next_handling_ok` | ISO timestamp when all snakes are OK to handle. |
| `peak_text` | `input_text.peak_watch_last` | Summary text for SRP peak watch. |
| `peak_on` | `binary_sensor.srp_on_peak` | Binary sensor indicating SRP on-peak right now. |
| `peak_held` | `input_boolean.truck_charging_held_for_peak` | Input boolean indicating truck charging is held for peak. |
| `packages` | `todo.packages` | Todo list for incoming packages. |
| `mail_today` | `input_text.mail_today` | Daily USPS mail summary (shown only when `last_changed` is today in Phoenix time). |
| `kids_school` | `todo.kids_school` | Todo list for upcoming school items. |
| `for_claude` | `todo.for_claude` | Todo list for pending Claude requests. |
| `leave_text` | `input_text.next_leave` | Live next-leave line (`"Leave by <time> · ..."`). |
| `leave_time` | `input_datetime.next_leave` | Datetime entity whose `attributes.timestamp` (seconds) gates `leave_text`. |
| `animal_status` | `script.animal_room_status` | Script called with `return_response: true` for live freezer/step-ups/water-change lines. |
| `stale_after` | `06:30` | Local `HH:MM` cutoff after which a brief from yesterday shows the stale banner. |
| `evening_from` | `18` | Local hour (0–23) when evening view (dimming past rows and Tomorrow strip) begins. |

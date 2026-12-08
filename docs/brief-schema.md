# Morning Brief Data Schema

This document describes the JSON payloads read and written by `custom:morning-brief-card`.

The card subscribes to two Home Assistant `local_todo` lists (configurable via `brief_entity` and `replies_entity`):

- **`todo.morning_brief`**: contains an item whose `summary` is `"Brief"` (daily brief) and an optional second item whose `summary` is `"Weekly"` (weekly summary). Both items store the brief JSON format below in their `description`.
- **`todo.brief_replies`**: open items (`status: "needs_action"`) queued by `script.brief_reply` waiting to be processed. Each item's `description` is JSON `{ "kind", "ref", "value", "ts" }`.

## Brief JSON (`todo.morning_brief` → item `"Brief"`)

| Field | Type | Required | Description |
|---|---|---|---|
| `v` | number | Yes | Schema version (`1`). |
| `written` | ISO 8601 string \| `null` | Yes | When today's brief was written. If `null`, unparseable, or older than the most recent 5:00 am local time, the card shows a red "The Morning Brief Didn't Run Today" banner. |
| `updated` | ISO 8601 string \| `null` | No | Optional timestamp of the latest in-place update; shown next to `written` as `· updated h:mm am/pm`. |
| `shape` | string | Yes | One-sentence overview of the day shown below the timestamp. |
| `categories` | `string[]` | Yes | Budget/transaction categories offered in the inline picker for `recat` actions. |
| `sections` | `Section[]` | Yes | Ordered list of brief sections. Empty sections are hidden automatically. |

### `Section` Object

| Field | Type | Required | Description |
|---|---|---|---|
| `key` | string | Yes | Machine key for the section (e.g. `"ask"`, `"due"`, `"stale"`, `"suggestion"`, `"weather"`). |
| `title` | string | Yes | Short Title Case heading displayed above the section's lines (e.g. `"Ask Me"`, `"Due"`, `"Stale"`, `"Suggestions"`). |
| `lines` | `Line[]` | Yes | Items inside the section. |

**Section display order:** Sections whose `key` or `title` (case-insensitive) matches `ask` / `ask me` / `ask_me`, `due`, `stale`, or `suggestion` / `suggestions` are always shown first in that exact order (`Ask Me`, `Due`, `Stale`, `Suggestion`). All other sections follow in their original JSON order.

### `Line` Object

| Field | Type | Required | Description |
|---|---|---|---|
| `text` | string | Yes | Plain text displayed for the line (HTML-escaped by the card). |
| `flag` | `"urgent"` \| `"warn"` | No | Visual highlight: `"urgent"` renders with red text and left border; `"warn"` renders in amber. |
| `id` | string | When actionable | Stable unique identifier for the line, sent as `ref` to `script.brief_reply` and matched against open `todo.brief_replies` items to show `"✓ Queued"`. |
| `done` | boolean | No | When `true`, the card shows a `"✓ Done"` chip and hides action buttons. |
| `actions` | `Action[]` | No | Quick-reply buttons shown under the line (hidden when `done` is `true` or the line is already queued). |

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
| `kind` | string | One of the 9 reply kinds below. |
| `ref` | string | Matching `line.id` from the brief, or `""` for `note`. |
| `value` | string | Action `value`, chosen category (`recat`), or typed note (`note`). |
| `ts` | ISO 8601 string | Timestamp when the reply was queued. |

## The 9 Reply Kinds

Every tap calls `script.brief_reply` with `{ kind, ref, value, label }`. For line actions, `label` starts with `line.text` up to the first `" — "`, `" – "`, `" · "`, or `" ("` (trimmed, capped at 50 characters with `"…"`).

| Kind | Typical Section | Button Behavior | `ref` | `value` | `label` Format |
|---|---|---|---|---|---|
| `ask_ok` | Ask Me | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `recat` | Ask Me | Opens inline category picker from `categories` + `Cancel`; tapping a category sends | `line.id` | Chosen category | `<short text> → <category>` |
| `paid` | Due | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `stale_keep` | Stale | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `stale_tomorrow` | Stale | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `stale_delete` | Stale | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `sugg_yes` | Suggestions | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `sugg_no` | Suggestions | Sends immediately | `line.id` | `action.value` or `""` | `<short text> · <action.label>` |
| `note` | Bottom "Something Else…" box | Sends typed text on Send or Enter | `""` | Trimmed typed text | Trimmed typed text (capped at 120 chars with `"…"`) |

## Writing Rules

- **Dual units for measurements:** Write measurements in metric with imperial in parentheses, or imperial with metric in parentheses — e.g. `High 72°F (22°C)`, `244 g (8.6 oz)`, `12 km (7.5 mi)`.
- **Title Case labels:** Section `title` values and action `label` values use Title Case (`"Ask Me"`, `"Mark Paid"`). Line `text` and `shape` use normal sentence case.
- **Plain text only:** Do not put HTML in `text` or `shape`; the card escapes all text.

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
      "key": "ask",
      "title": "Ask Me",
      "lines": [
        {
          "id": "tx-401",
          "text": "Amazon $84.12 — auto-categorized as Shopping",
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
      "key": "stale",
      "title": "Stale",
      "lines": [
        {
          "id": "todo-9",
          "text": "Call dentist (5 days old)",
          "actions": [
            { "kind": "stale_keep", "label": "Keep" },
            { "kind": "stale_tomorrow", "label": "Tomorrow" },
            { "kind": "stale_delete", "label": "Delete" }
          ]
        }
      ]
    },
    {
      "key": "suggestion",
      "title": "Suggestions",
      "lines": [
        {
          "id": "sugg-3",
          "text": "Batch errands after 2 pm — saves a second trip",
          "actions": [
            { "kind": "sugg_yes", "label": "Yes" },
            { "kind": "sugg_no", "label": "Skip" }
          ]
        }
      ]
    },
    {
      "key": "weather",
      "title": "Weather",
      "lines": [
        { "text": "High 72°F (22°C), low 49°F (9°C) · clear skies" },
        { "id": "chore-1", "text": "Trash bins out", "done": true }
      ]
    }
  ]
}
```

## Weekly Item (`todo.morning_brief` → item `"Weekly"`)

The optional `"Weekly"` item uses the exact same JSON shape as `"Brief"` (`v`, `written`, `updated`, `shape`, `categories`, `sections`), and renders as a **"This Week"** block using the same line styling, chips, action buttons, and `script.brief_reply` payloads.

### Typical Weekly Section Keys

`flagged`, `week`, `heads`, `money`, `ask`, `jobs`, `stale`, `school`, `gmail`, `renewals`, `reset`, `inbox`, `unsubscribe`, `applied`

- **Section order:** Weekly sections are rendered in the exact order given in the JSON (the daily `Ask Me` / `Due` / `Stale` / `Suggestion` priority reordering is **not** applied). Empty sections remain hidden.
- **Categories:** Weekly `recat` pickers use `Weekly.categories`, falling back to `Brief.categories` if `Weekly.categories` is empty.
- **Header:** Shows `"This Week"`, `"Written <Day Mon D>"` (plus `· updated h:mm am/pm` when `updated` is set), and `shape` when expanded.

### Visibility, Placement, and Collapse Rules

- **Visibility:** The `"This Week"` block is hidden if the `"Weekly"` item is missing, `written` is `null` or unparseable, or `written` is more than 8 days before now.
- **Sunday or written today (local time):** Placed **above** the daily brief (after any daily stale banner) and **expanded**.
- **Other days (local time):** Placed **below** the daily brief sections (above `"Something Else…"`), **collapsed** to a single tappable button row:
  `"This Week" · "Written Mon Dec 1" · "<n> open"` (or `"Nothing open"` when `n` is `0`), where `n` is the number of Weekly lines that still show action buttons (not `done` and not queued).
  Tapping the row expands the block and shows a `"Collapse"` button in its header. The user's expanded/collapsed toggle is kept in memory across subscription updates while the card stays mounted.
- **Missing daily brief:** If `"Brief"` is missing or invalid while `"Weekly"` is valid, the `"This Week"` block still renders alongside `"No brief yet."` for the daily part.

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
        { "text": "Cooler midweek, highs around 64°F (18°C)" }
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

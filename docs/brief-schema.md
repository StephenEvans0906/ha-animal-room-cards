# Morning Brief Data Schema

This document describes the JSON payloads read and written by `custom:morning-brief-card`.

The card subscribes to two Home Assistant `local_todo` lists (configurable via `brief_entity` and `replies_entity`):

- **`todo.morning_brief`**: contains an item whose `summary` is `"Brief"`. Its `description` holds the brief JSON below.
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

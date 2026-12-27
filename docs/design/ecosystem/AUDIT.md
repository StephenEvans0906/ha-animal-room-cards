# One Ecosystem: Design Audit Of Siphon, Corkbark And Leaflitter

27 Dec 2026, from `main` at 558c103. Audit only: no app code changed. What's here:

- `shots/sheet-NN-<screen>.png`: one sheet per screen, three apps across (Siphon, Corkbark, Leaflitter), 412×915.
- `shots/NN-<screen>-<app>.png`: the single pictures (deviceScaleFactor 2, sample data, reduced to 256 colors to keep the repo small).
- `capture.js`: makes them again (runs the existing phone sweeps; `scripts/phone-sweep.js` got a `--toastshot` flag for this).
- `draft.html` and `draft/*.png`: the final draft of the unified layout in all three themes (see "Best Of Each").
- `metrics.js` → `metrics.json`: live measurements of the shared parts in all three apps. It is the prototype of the per-step test below.

How to read the pictures: Siphon's have pink bands at the top and bottom. Those show where the phone's status bar and
gesture bar would cover the page (the sweep draws them). Corkbark and Leaflitter get the same insets but no bands. Siphon
has no Log tab, so its "Log" picture is a tank's Log tab. Siphon's empty Today shows the welcome screen, because with no
tanks every tab shows it.

| # | Sheet | What it shows |
|---|---|---|
| 1 | `sheet-01-main-list.png` | Tanks / Animals / Colonies |
| 2 | `sheet-02-detail.png` | a tank / animal / colony |
| 3 | `sheet-03-today.png` | Today |
| 4 | `sheet-04-log.png` | Log |
| 5 | `sheet-05-money.png` | Money |
| 6 | `sheet-06-more.png` | More |
| 7 | `sheet-07-settings.png` | Siphon Pro / Corkbark Settings / Leaflitter Phone Data |
| 8 | `sheet-08-add-sheet.png` | Add A Tank / Add An Animal / Add A Colony |
| 9 | `sheet-09-edit-sheet.png` | Edit sheets |
| 10 | `sheet-10-log-picker.png` | the Log button's sheet |
| 11 | `sheet-11-log-form.png` | a log form (water change / weight / protein) |
| 12 | `sheet-12-toast.png` | toast |
| 13–15 | `sheet-13-empty-main.png`, `-14-empty-today`, `-15-empty-money` | empty states |

## The Rule

**SAME** across the three apps: layout, sizes, spacing, 48px tap targets, corner radii, button shapes, the header
pattern, the tab bar pattern, the tile pattern, the row pattern, the toast, the sheet, the empty-state pattern and where
things sit.
**PER-APP**: the palette (accent, surfaces, lines, status colors), the display font, the icon set (Siphon and Leaflitter
draw line icons, Corkbark uses emoji), and the animal-specific screens and wording.

## Measured Today (412 wide, sample data)

From `metrics.json`. Siphon was measured with no insets. Corkbark and Leaflitter were measured with a 32px status bar
and a 24px gesture bar, so their bar and nav numbers include those insets.

| Part | Siphon | Corkbark | Leaflitter | Verdict |
|---|---|---|---|---|
| App bar height (without insets) | 64 | 61 (93 − 32) | 61 (93 − 32) | SAME: 64 |
| Title | Roboto 600 22px, white | Georgia 600 21.6px, sand | Cormorant Garamond 600 23.2px, leaf green | SAME size 22px; font and color PER-APP |
| Logo before the title | app icon (main page only) | app icon | app icon | SAME: 36px, radius 10, main tabs only |
| Header button | 48 round, no fill, line icon | 48 **square r12**, filled, bordered, emoji | 48 round, filled, bordered, emoji | SAME: 48 round, tonal fill, no border |
| Labeled header button | `+` icon only | "➕ Animal" | "🌱 Add" | SAME: icon-only on the main list (Search, Add, ⋯) |
| Tab bar height (without insets) | **80** | 64 | 64 (60 + 4) | SAME: 64 |
| Tabs | 4 (no Log) | 5 | 5 | SAME: 5 tabs (decision needed, see below) |
| Tab icon | 24 line icon in a 64×32 pill | 21px emoji, grayscale when off, **no pill** | line icon in a 52×28 pill | SAME: 24px icon in a 56×32 pill; the icon set is PER-APP |
| Tab label | 600 12px | 600 12.5px, accent when on | 700 12.5px | SAME: 600 12px |
| FAB | 56 high, r16, "+ Log" | 56, r18, "✏️ Log" | 56, **r28**, "＋ Log" | SAME: 56 high, r16, "+ Log" |
| Main list item | 76 row, r20, no border | 128 card, r18, border, status stripe | **2-column tiles** 130 high, r16, border, shadow | SAME: one row pattern (see Kit) |
| Filter chip | 48, **r12**, check mark | 48, pill, count | (none on the main list) | SAME: 48 pill |
| Primary button | 48 pill (r24) | 48, r14 | 48, **r10–12** | SAME: 48 pill |
| Toast | **light** (inverted), r8, 15px, ✓ line icon | dark, bordered, r14, 16px; **moves to the top** when a sheet is open | dark, accent border, r14, 15px | SAME: dark snackbar, r12, bottom, above the FAB |
| Add form | full screen, × + Save at the top, Cancel/Save at the bottom | centered floating card r22, square × button, Cancel/Add footer | centered floating card r22, plain ×, one full-width Add, **12.8px labels and button** | SAME: see Sheets |
| Sheet title | Roboto 22px | Georgia 20.8px | Cormorant ~1.2em | SAME 22px, font PER-APP |

## Differences, Ranked By How Much They Break "One Ecosystem"

Rank 1 is the one a user notices first when switching apps.

1. **The detail page is three different things** (`sheet-02`). Siphon: a full page with a back arrow, a large title,
   underline tabs (Overview / Water / Livestock / Photos / Log), status tiles and quick chips. Corkbark: a full page
   with a back arrow, a hero, an emoji action grid and a **filled segmented** tab bar (Overview / Growth / History /
   Photos / Details). Leaflitter: **not a page**: a centered popup with a close × and no tabs, with everything in one
   long scroll. → SAME: a full page, back arrow, title, status line, quick actions as chips, underline tabs. Tab names
   and contents stay PER-APP.
2. **The main list uses three patterns** (`sheet-01`). Siphon has photo rows (76px). Corkbark has tall cards with a
   status stripe on the left, grouped under section headings. Leaflitter has a 2-column tile grid. → SAME: one row
   (avatar 48, name + size, status line with a colored dot, chevron, min 72px, r16). Groups are allowed in every app.
   The grid could stay as an option for collections with photos, but it should be the same component in all three.
3. **The tab bar** (`sheet-01`, `sheet-03`). Siphon's is 80px tall with 4 tabs. Corkbark has no active pill and uses
   grayscale emoji. Leaflitter is close to Siphon's style but 64px. → SAME: 64px, 5 tabs, a pill behind the active icon,
   the same label size and badge. The icons stay PER-APP: Corkbark can keep its emoji inside the pill.
4. **Sheets and popups** (`sheet-08` to `sheet-11`). Siphon uses a bottom sheet with a grab handle for Log, and a full
   screen for Add/Edit. Corkbark and Leaflitter use centered floating cards for everything. Close buttons differ: Siphon a
   plain ×, Corkbark a filled square ×, Leaflitter a plain ×. Footers differ: Siphon Cancel + Save, Corkbark Cancel +
   Primary, Leaflitter one full-width primary. → SAME: a bottom sheet (top corners r28, grab handle, 22px title, 48px
   round × at the right, a sticky footer with Cancel + a primary pill) for short forms, and full screen for long ones
   (Add/Edit with sections). Fold and tablet keep the centered dialog (AGENTS.md "Fold and tablet").
5. **Buttons** (all sheets). Primary is a pill in Siphon, r14 in Corkbark and r10–12 in Leaflitter, at weight
   600 / 700 / 800. Secondary buttons are a tonal pill in Siphon and bordered rectangles in the other two. → SAME: 48px
   pill, weight 600. Primary = accent fill. Secondary = tonal fill. Text buttons for links.
6. **Money** (`sheet-05`, `sheet-15`). Siphon: a month switcher, an In/Spent/Net row, a bar chart, Breakdown /
   Transactions. Corkbark: three blocks of 3 tiles (This Month / This Year / All Time) and transactions. Leaflitter: one
   small table (This Month / This Year), Purchase / Sale Or Trade, Latest. → SAME: a month switcher, an In / Spent / Net
   stat row, Purchase + Sale buttons, then the transactions list. The chart and breakdown stay a Siphon Pro extra that
   the others can adopt later.
7. **More** (`sheet-06`). Siphon: one flat list with tonal icon squares and a Pro hero card. Corkbark: grouped cards
   under serif headings. Leaflitter: one card per item, some with inline buttons (Add Supply). Settings: Corkbark has a
   Settings page, Leaflitter has a Phone Data popup, Siphon spreads them over rows. → SAME: grouped list (section heading
   + a card of 64px rows: 40px icon, title, subtitle, chevron). The Pro row is a hero card at the top in all three.
8. **Toast** (`sheet-12`). Siphon's is light and inverted. The other two are dark and bordered, and Corkbark's jumps to
   the top when a sheet is open. → SAME: a dark snackbar (surface-3 fill, no border), r12, 48px min, bottom, above the
   FAB and nav. Undo is a text button in the accent color. It starts with ✅ / ⚠️ as AGENTS.md asks.
9. **Header buttons** (`sheet-01`). See the table: three shapes, and labeled vs icon-only. → SAME: round, tonal, icon-only.
10. **Log rows: edit and delete** (`sheet-04`). Siphon has small outline glyphs with no fill (they look like 24px; the
    tap area is 48). Corkbark has 48px filled square buttons with ✏️ and ✕. Leaflitter has emoji ✏️ and ✕ plus a filled
    📷 button. Rows are cards in Corkbark (grouped by day) and one card in Leaflitter. → SAME: a 48px round, unfilled
    icon button, Edit then Delete, right-aligned; day headings in all three.
11. **Today** (`sheet-03`). Siphon: date, a progress bar, Due Now / Feeding / Done Today / Upcoming checklist rows with
    circles. Corkbark: "Needs Doing" cards with Fed / Refused / Done buttons. Leaflitter: an "All Caught Up" card and Coming
    Up. → SAME: date + progress, sections Due Now / Done Today / Coming Up, one row pattern with an inline action. The
    action words stay PER-APP.
12. **Empty states** (`sheet-13` to `sheet-15`). Corkbark and Leaflitter: a big emoji, a serif title, text, a primary
    button. Siphon: plain text and two tonal pills on Money, and a welcome card on the first run. → SAME pattern
    (illustration 56px, 18px title, body, one primary, optional secondary).
13. **Section headings**. Siphon: 14px sans, muted. Corkbark: serif, sand. Leaflitter: small-caps letter-spaced serif in
    the detail popup, italic serif summary on the main list. → SAME size (14px, 600) and spacing; the font stays PER-APP.
14. **Chips**. Siphon r12 with a check mark; the others are pills with counts. → SAME pill; the check mark and count are
    both allowed.
15. **Focus rings on titles**. Siphon's page titles and Leaflitter's popup titles show a bright rectangle after the app
    moves focus to them (`sheet-01`, `-02`, `-09`). Corkbark hides it (`.appbar h1:focus { outline: none }`). → SAME:
    ring only on `:focus-visible`, never on programmatic focus of a heading.
16. **Text size in Leaflitter sheets**. Its labels and the Add button are 12.8px (`sheet-08`). The others use 14–16. →
    SAME type scale: labels 14, body 16.
17. **FAB radius and label** (r16 / r18 / r28; "+", "✏️", "＋"). → SAME r16, "+ Log".
18. **Sample-data banner**. Corkbark's and Leaflitter's are already the same pattern. Siphon has no sample banner on
    the main list. Already SAME in two apps; adopt in the kit as `.k-banner`.

Already the same or close: the 48px tap targets everywhere measured; the bottom-bar idea; a FAB labeled Log; a
`#toast` with Undo; inset handling (`--sat/--sab`); Title Case; US units with grams + ounces.

## Best Of Each: Which App Each Piece Comes From

Each piece is taken from the app that already does it best, then used in all three. You can see the result in the
final draft: `draft.html` (one self-contained page that opens in any browser) and one side-by-side picture per screen
in `draft/` (each phone 412×915, deviceScaleFactor 2): `01-main.png`, `02-today.png`, `03-log.png`, `04-money.png`,
`05-detail.png`, `06-edit.png`, `07-empty.png`. To make them again, run `node docs/design/ecosystem/draft.js`. It
writes draft.html from `draft.src.html` and checks that every tap target is at least 48px.

| Piece | From | Why |
|---|---|---|
| App bar | **Leaflitter** (36px logo + title in the app's display font), with **Siphon**'s round icon-only buttons on a tonal fill | The logo and display title are what make each app recognizable at a glance. Icon-only buttons stay 48px and never wrap at 2× text, which "➕ Animal" / "🌱 Add" do. |
| Tab bar | **Siphon / Leaflitter**: 64px, a pill behind the active icon, line icons, 12px labels | Already a standard Android pattern in two apps, and the pill shows the current tab without relying on color alone. Corkbark's grayscale emoji can't show the accent color. Each app keeps its own icon for the first tab (tank, lizard, isopod). |
| Stat tiles | **Leaflitter**'s 4-up strip on the main list; **Siphon**'s tiles with a "vs last month" line on Money | Four counts take one 64px row and answer "is anything wrong?" before the list. Siphon's change line makes Money tiles more than numbers. |
| List rows | **Siphon**'s row: 48 avatar, name + size, a status line with a colored dot, chevron | It's the densest of the three: 5 tanks fit where Corkbark shows 2 animals. The colored dot plus the word means status never relies on color alone. |
| Filter chips | **Corkbark**: 48px pills with counts | The counts show what each filter holds, and the pill matches the button shape. |
| Edit / delete | **Siphon**'s quiet 48px round icon buttons (line pencil and bin, no fill) | Filled squares (Corkbark) and emoji (Leaflitter) shout on every row of a long log. Quiet buttons keep the entry text first, and the tap area is the same. |
| Log | **Corkbark**'s room-wide Log: day headings and filter chips | The one log layout that reads like a diary. Siphon gets the same tab. |
| Money | **Siphon**'s month switcher + In / Spent / Net; **Leaflitter**'s Purchase + Sale buttons and Latest list | Month-by-month is how people check spending. The two big buttons are the actions people come to Money for. Siphon's chart and Breakdown stay below as a Pro extra. |
| Today | **Siphon**'s checklist (date, progress bar, Due Now / Done Today / Coming Up) + **Corkbark**'s one-tap buttons in each row (Fed / Refused, Done, Misted + Fed) | The progress bar gives a sense of done. Inline buttons log in one tap without opening a sheet. |
| Detail page | **Siphon**'s full page (back arrow, hero, quick-action chips, underline tabs, 2×2 status tiles) + **Corkbark**'s key/value card | A page keeps Back and the tab bar working the same everywhere, and Leaflitter's popup was the biggest break. Underline tabs are lighter than Corkbark's filled segmented bar. |
| Sheets | **Siphon**: full screen for long forms (Add/Edit), a bottom sheet with a grab handle for short ones (Log, Purchase); **Corkbark**'s sticky footer (Cancel + primary pill) | Long forms need the whole screen and the keyboard. A bottom sheet is in thumb reach. A footer that is always visible means Save is never scrolled away. |
| Toast | **Corkbark**: a dark snackbar with an Undo text button, at the bottom (not Corkbark's move to the top) | It matches the dark apps (Siphon's light toast flashes), and Undo is 48px. It now sits just above the FAB so it never covers it. |
| Empty state | **Corkbark**: picture, display-font title, one line, one primary; the app icon as the picture; Siphon's tonal pill as the optional second button | Clear and friendly, and the app icon ties the empty screen to the brand. |
| Buttons | **Siphon**: 48px pills, weight 600; primary = accent fill, secondary = tonal | One shape for every button. Pills match the chips and the FAB family. |
| FAB | **Siphon**: 56px, r16, "+ Log" | The standard Android extended FAB. Leaflitter's r28 looks like a chip. |

### The Three Open Decisions, As Drawn In The Draft

- **Siphon gets a Log tab**: 5 tabs (Main / Today / Log / Money / More) in every app.
- **Leaflitter uses rows, not tiles.** A colony tile shows an emoji, a name and two short lines, all of which fit in a
  row. Rows show more colonies per screen, leave room for the status line, and keep one main-list pattern in all three
  apps. The grid isn't clearly better for colonies, so it goes. (A photo grid could come back later for all three as
  a shared `.k-tile` view option.)
- **Corkbark gets line icons in the tab bar**, as the other two have, with a lizard for Animals. Emoji stay in its
  content (avatars, Money rows), where they carry the app's character.

## The Shared Kit

### Where It Lives

**`apps/shared/appkit.js`**, a new file, app only, never in the dashboard bundle. It defines
`window.APPKIT = { version, css, mount(root) }`. `css` is one string of rules for `.k-*` classes, written only against
`--k-*` custom properties. `mount(root)` adopts it as a constructable stylesheet: into a shadow root (Siphon's
`fish-room-card`, Leaflitter's `isopod-room-card`) or into `document` (Corkbark draws in the light DOM). Older WebViews
fall back to a `<style>` tag.

- Each builder copies it, the way they already copy shared files: Siphon's `app/scripts/copy-card.js` → `www/card/appkit.js`;
  Corkbark's `apps/reptile/scripts/configure.js` → `www/appkit.js`; Leaflitter's `apps/isopod/scripts/build.js`
  `SHARED` → `www/lib/appkit.js`. Each `index.html` loads it before the layout file.
- Why not `cards/shared.js` / `ARC.STYLE`: shared.js is the first part of the dashboard bundle (`build/build.js`). Any
  byte there counts against test890's 490 KB, which is now ~481 KB. `cards/applayout.js` is also app only, but it is
  Siphon's. A file under `apps/shared/` (where `roomlink.js` already lives) says "all three apps".
- Bundle check: the kit adds **0 bytes** to `dist/ha-animal-room-cards.js`. Step 1's test asserts that the dist has no
  `APPKIT` / `.k-` rules, so it can't creep in.
- Siphon's existing tokens (`cards/applayout.js` line 130: `--a-*` colors, `--sp1..6`, `--fs-*`, `--r1..4`) become the
  kit's values. Siphon then maps `--a-*` → `--k-*` in one line, so nothing moves in Siphon on day one.

### Tokens Each App Sets (PER-APP)

```css
/* Siphon (cards/applayout.js :host)        Corkbark (styles.css :root)       Leaflitter (isolayout.js :host) */
--k-bg:        #0a181e;                     #06140a;                          #140b06;
--k-surface:   #10232a;                     #0d2013;                          #2e1f14;
--k-surface-2: #163038;                     #112918;                          #22160d;
--k-surface-3: #1d3b45;                     #173822;                          #3a2818;
--k-line:      rgba(147,174,181,.16);       #1e4129;                          #4a3423;
--k-ink:       #e8eef0;                     #f6eadb;                          #e9e2cf;
--k-muted:     #a3bbc1;                     #8ca995;                          #b8a98c;
--k-accent:    #5fe0d0;                     #f0a344;                          #b9eaa0;
--k-on-accent: #03272b;                     #1f1004;                          #13240c;
--k-accent-soft: rgba(95,224,208,.16);      rgba(240,163,68,.18);             rgba(185,234,160,.16);
--k-title:     var(--k-ink);                #ecc58c;                          #b9eaa0;
--k-warn: #f2b14c;  --k-late: #ff8a7a;  --k-ok: #5fd39b;   (each app keeps its own three)
--k-font-display: Roboto, system-ui;        Georgia, serif;                   "Cormorant Garamond", Georgia, serif;
--k-font-body: system-ui, Roboto, sans-serif (same in all three)
```

Leaflitter's `--k-muted` and Corkbark's `--k-surface-3` are suggested values (neither app has one today); check their contrast with the sweep.

### Fixed In The Kit (SAME, not overridable)

Spacing 4 / 8 / 12 / 16 / 24 / 32. Radii 12 (chip-like boxes, toast) / 16 (cards, rows, FAB) / 24 (pills) / 28 (sheet
top). Type 13 / 14 / 16 / 18 / 22 / 30. Tap target 48. App bar 64 + top inset. Tab bar 64 + bottom inset. FAB 56.

### Components (Class Names)

| Class | What | Notes |
|---|---|---|
| `.k-bar`, `.k-bar-logo`, `.k-title`, `.k-hbtn` | app bar | opaque, bottom line, 36px logo on main tabs, round tonal icon buttons |
| `.k-nav`, `.k-tab`, `.k-tab-ic`, `.k-badge` | tab bar | 5 tabs, pill 56×32 behind the active icon; `.k-tab-ic` takes an `<svg>` or an emoji |
| `.k-fab` | Log button | 56, r16, accent |
| `.k-row` (+ `.k-row-av`, `.k-row-main`, `.k-row-sub`, `.k-dot.ok/.warn/.late`, `.k-chev`) | list row | the main list, More, Log entries, Today |
| `.k-group`, `.k-sect` | grouped card + section heading | More, Settings, detail sections |
| `.k-stat` / `.k-stats` | stat tiles | In / Spent / Net, counts on the main list |
| `.k-chip` / `.k-chips` | filter / choice chips | 48 pill, wraps (AGENTS.md chip rules) |
| `.k-btn.pri / .sec / .text`, `.k-ibtn` | buttons, icon buttons | 48 pill; `.k-ibtn` 48 round, unfilled (edit / delete) |
| `.k-sheet`, `.k-sheet-head`, `.k-sheet-foot`, `.k-full` | bottom sheet, full-screen form | handle, 22px title, 48 round ×, sticky footer |
| `.k-toast` | snackbar | dark, r12, bottom above the FAB; Undo text button |
| `.k-empty` | empty state | illustration, 18px title, body, one primary |
| `.k-banner` | sample-data / notice banner | as Corkbark's and Leaflitter's today |
| `.k-tabs` | underline page tabs | detail page |

## Migration Plan

Each step is one safe batch: one commit, one test, nothing else in it. Sizes: S = under 150 lines changed, M = 150–500,
L = over 500. Steps 2–9 each touch all three apps for one component, so each one alone gives a visible "same" win and
can be reverted alone.

| Step | What | Files | Size | Test (new, one per step) | Changes store screenshots? |
|---|---|---|---|---|---|
| 1 | Kit skeleton: `apps/shared/appkit.js` with tokens and `mount()`; three builders copy it; three index.html load it; each app maps its palette to `--k-*`. No class used yet. | appkit.js (new), copy-card.js, configure.js, build.js, 3 × index.html, applayout.js / styles.css / isolayout.js (token lines) | S | Boots the three apps (as `metrics.js`): `APPKIT` is mounted once, every `--k-*` token resolves to a non-empty value in each app, and `dist/ha-animal-room-cards.js` holds no `APPKIT`. test890 stays green. | No |
| 2 | Toast → `.k-toast` (dark snackbar, bottom, r12; Corkbark's stops jumping to the top) | appkit.js, app.js / rapp.js / isoapp.js toast markup | S | All three: the toast shows `.k-toast`, same radius/height/bottom offset (±2px); Undo ≥ 48px; it doesn't cover the FAB | Yes: Siphon's toast turns dark (the store shot with the "Logged" toast, `shotQuick`) |
| 3 | Buttons → `.k-btn` / `.k-ibtn` (48 pill, weight 600; edit/delete as round icon buttons) | appkit.js + class swaps in each layout file | M | Every visible primary/secondary in Add, Edit, Log and Money has `.k-btn`, radius = height/2, height ≥ 48; edit/delete are `.k-ibtn` 48×48 | Yes, small (button corners in Corkbark/Leaflitter shots) |
| 4 | Header → `.k-bar` / `.k-hbtn` / `.k-title` (64 + inset, 22px title, round icon-only buttons; focus ring only on `:focus-visible`) | applayout.js, rapp.js + styles.css, isolayout.js | M | Same bar height, title size and header button box in all three; no outline on a heading after programmatic focus | Yes: the top of every shot |
| 5 | Tab bar → `.k-nav` / `.k-tab` (64 + inset, pill, 12px labels; Corkbark's emoji go in the pill; Siphon from 80 to 64) | app.js `navBuild`, index.html CSS, rapp.js, isolayout.js | M | Same bar height, pill box, label size and badge spot in all three; 5 tabs once step 10 lands | Yes: the bottom of every shot |
| 6 | Rows, groups, section headings → `.k-row` / `.k-group` / `.k-sect`: More and Log lists first (lowest risk), then Today's rows | the three layout files | L (do as 6a More, 6b Log, 6c Today) | Rows in More / Log / Today measure the same min height, radius, icon box and chevron spot | Yes: More, Log, Today |
| 7 | Sheets → `.k-sheet` / `.k-full` (bottom sheet for short forms, full screen for Add/Edit; fold/tablet keep the dialog) | appkit.js; Corkbark `.overlay .sheet`, Leaflitter modals; Siphon already close | L (7a short sheets, 7b Add/Edit) | Each Add/Log sheet: `.k-sheet` anchored to the bottom (phone) with a 48 round ×, 22px title, sticky footer; keyboard sweep (`phone-sweep*`) stays clean | Yes: Add/Log shots |
| 8 | Main list → `.k-row` for tanks / animals / colonies (Leaflitter leaves its grid; Corkbark's tall cards become rows with a status dot) | applayout.js, rapp.js, isolayout.js | M | The first item in each app's main list is a `.k-row` with the same height range, avatar size and status line | Yes: every main-list shot (store shot 1 in all three apps) |
| 9 | Stat tiles + Money → `.k-stat` and the shared Money order (month switcher, In / Spent / Net, Purchase + Sale, transactions) | the three Money renderers | M | Money in all three: a `.k-stats` row of 3 tiles in the same order and size, two 48px buttons, then a list | Yes: Money shots |
| 10 | Detail page → full page with `.k-tabs` (Leaflitter's colony popup becomes a page; Corkbark's segmented tabs become underline tabs) | isolayout.js / isopod-room-card glue, rapp.js | L | Opening an item in each app shows a full page (no overlay) with a back button, a `.k-tabs` row and quick-action chips; Android Back returns to the list | Yes: detail shots |
| 11 | Empty states + banner → `.k-empty` / `.k-banner` | the three layout files | S | Empty Today / Money / Log in all three use `.k-empty` with one `.k-btn.pri` | Yes, small |
| 12 | Cleanup: delete the now-unused per-app CSS for the moved parts | styles.css, isolayout.js, applayout.js | M (deletions) | `metrics.js` turned into a strict test: every row of the table above within ±2px across the three apps | No |

Rough total: 3 S + 6 M + 3 L batches, about 12–15 commits. Each one runs the existing app tests, the
`phone-sweep*` base condition and `metrics.js`.

The test pattern for every step, from `metrics.js`: boot each app at 412×915 with samples (Siphon through
`scripts/store-shots.js` `openApp`, Corkbark and Leaflitter through the sweep's phone shell), open the screen, then
`window.__deep(".k-<part>")` must find the part in all three apps, and its box, radius and font size must match
across the apps within 2px. The palette and fonts are deliberately not compared.

### Decisions For Stephen (Before Steps 5, 8 And 10; The Draft Uses The Defaults In "Best Of Each")

- **Siphon gets a Log tab** (5 tabs like the others)? It is the only app without one; its log lives on each tank.
  Recommended: yes, a room-wide log like Corkbark's and Leaflitter's.
- **Leaflitter's tile grid** goes away for rows? Recommended: yes on the main list (it is the biggest visual outlier).
  The tile could come back later as a shared `.k-tile` view option in all three.
- **Corkbark's emoji tab icons**: keep them (in the pill), or draw a line-icon set like the other two? The owner rule says
  icons are PER-APP, so the default is to keep them.

### Store Screenshots

Steps 2, 4, 5, 8, 9 and 10 change what the store screenshots show: Siphon `store/screenshots` (`scripts/store-shots.js`),
Corkbark `store/reptile` (`scripts/reptile-store-shots.js`), Leaflitter `apps/isopod/store/screenshots`
(`apps/isopod/store/make-store.js`). Remake all three sets once after step 10 rather than after every step. The iOS
sets (`store/ios`, `scripts/store-shots-ios.js`) follow Siphon's.

### Bundle Budget

The kit adds nothing to `dist/ha-animal-room-cards.js` (test890: under 490 KB gzipped, now ~481 KB). The dashboard
cards keep their own themes: Isopod Grove keeps `I_THEME` exactly, as AGENTS.md requires. Only the app layouts move to
the kit. The one risk is putting kit CSS in `cards/shared.js` or a card file; step 1's test blocks that.

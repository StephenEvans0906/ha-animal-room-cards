Report for R12 part L
Commit tested: 9ed1663

Leaflitter and the Isopods dashboard card. Every repro ran in jsdom with the shared kit loaded (`KIT=1`, `repro/kitboot.js`, all of index.html's scripts). The repo's rigs load the kit now too: `test/iso-boot.js:11` lists `apps/shared/appkit.js`, and `test/d9leaf.js` boots through it. The old build was a temporary worktree of c1ebc77, removed at the end. WT is unchanged.

## Release blockers

1. **DATA, Leaflitter and the card (owner's rule): an entry with a count effect, changed in Edit Entry into a Bought of another Category, counts that purchase into the bin.** This is new to this report but was already in c1ebc77 (same output there). So it is not a regression, but it breaks the no-mixing rule the way R11 blocker 3 did.
   - Repro: `REPO=<checkout> KIT=1 node repro/r12L-evswap.js` → `out/r12L-evswap.txt` (exits 1). c1ebc77: `out/c1ebc77/r12L-evswap.txt`.
   - Steps: Dairy Cow at 40. Log Sold 5 (count 35). Edit Entry on it: Event Bought, Price 30, Category Supplies, What "Cubaris", How Many 30. Save.
   - Expected: the save is refused, or the Supplies purchase leaves the count at 40.
   - Actual: "✅ Saved: … Bought 30 · $30 · Cubaris · Dairy Cow Count Now 70". That puts 30 "Cubaris" into Dairy Cow.
   - Other starting entries do the same:
     - Loss 3: 37 → 70.
     - Count Update 45: 45 → 75.
     - The R11 blocker 3 purchase made into a Note first: 40 → 70.
   - With What "Cork Bark", 30 supplies are counted as isopods (35 → 70).
   - A plain Note with no count effect is fine (control: 40 stays 40).
   - Since R11, `lineIssues` flags it, but only Restore and the after-sync toast show that. The Edit Entry save says nothing.
   - Where:
     - Every count-changing entry stores `fx.count`. Edit Entry keeps `fx` when the Event changes: `_isoStrip`, cards/isopod-room-card.js:229, strips only the form fields.
     - app/www/isopodlogic.js:163 `buyCounts` counts any Bought that has `fx.count`, whatever its Category.
     - The R11 guard, cards/isopod-room-card.js:247, only applies when `old.event === "Bought"`.
   - Fix idea: drop `fx.count` (or set `noCount`) when an entry becomes a non-Isopods Bought. Or apply the :247 / :249 Isopods-and-line check to any entry that has `fx.count`.

Nothing that worked on R11 fails now.

## R11 blockers and repros (re-run on 9ed1663, kit boot)

| R11 item | Now | Output |
|---|---|---|
| Blocker 3: counted purchase renamed to another line, then counted more (1d, 1f; dashboard) | **Fixed.** Category Supplies or Other + What "Cubaris" or "Orange Dairy Cow", in one or two saves, now gets "⚠️ A Counted Purchase Stays In Isopods: Delete It And Log The Purchase Again For Another Category". What alone gets "⚠️ Lines Stay Separate". The card on the dashboard does the same. | `out/r11L-blockers-kit.txt` (all cases held), `out/r11L-dash.txt` |
| Blocker 4: page ends behind + Log's band | **Fixed.** By the cascade, Today, Log, Money and the colonies list all get `.iso-app[data-fab]`: 184px of end padding (24px inset) or 194px (34px inset), clearing the band at 176 / 186. More has no + Log (112 / 122). Part K's `leaf-end-confirm.js` still prints the old sum because its numbers are hard-coded and it doesn't read the new `[data-fab]` rule (isolayout.js:202). `overlap.js` is the real check. | `out/overlap.txt` lines 13-18 and 29-33, `out/leaf-end-confirm.txt` |
| Blocker 5: list rows and Photo Cards drop colony flags | **Fixed.** All 7 bins in both views keep every flag the tile shows: problem, quarantine, on order, mancae, springtails, protein, overdue. The dots are right: red for a problem or overdue, amber for due today, green otherwise. On c1ebc77 the problem row was "Tended" with a green dot. | `out/r11L-hunt.txt` S1, `out/r12L-pass.txt` P2 |
| Blocker 6: focus lost after a redraw | **Fixed.** Ticking a New Arrival Checklist step keeps focus on that step's button, and so does the Misted + Fed pill. c1ebc77 left nothing focused. The colony page's 4 tabs and the List / Photo Cards switch keep focus too. The repo's test1368 passes. | `out/r11L-focus-kit.txt`, `out/r12L-pass.txt` P3, `out/test1368.txt` |
| R11 blocker 2 for Leaflitter (kit styles lost on iOS 16.0-16.3) | **Fixed in jsdom.** With no adoptedStyleSheets, the card's shadow root keeps the kit's `<style>` after a redraw. | `out/K-kit-fallback.txt` |
| Rest of `r11L-blockers.js`: 1a order, 1b `isopod_log`, 1c Restore, 1e arrived and reopened, 2 Note-only and Date-only saves | Hold, as on R11. One change in 1c: Restore now warns on a counted Supplies "Cubaris", "Orange Dairy Cow" or "Cork Bark". That is on purpose (commit 5daa5d8e, isoapp.js:232). | `out/r11L-blockers-kit.txt` |

Repro changes, both for the same reason (the rename is now refused, so the old checks misread a correct count):
- `r11L-blockers.js` 1f now passes when the entry is still Isopods "Starter Culture", because counting 20 more is right then.
- `r11L-dash.js` got the same change.

## R11 findings 10, 11, 13, 14

| Finding | Now |
|---|---|
| 10: Money tiles count a trade as a Sale and a fee as a Purchase | **Fixed.** The first month reads "1 Sale · 1 Trade", "1 Fee", "+$43.50", matching See All Money. With a month before it, the tiles show comparisons ("↑ 400% vs Nov"). The Breakdown shows the fee under Fees. (`r11L-hunt.txt` S3) |
| 11: green dot and "Protein Due" for something due today | **Fixed.** Amber dot, "Protein Due Today" (isolayout.js:315-322; `r12L-pass.txt` P2). |
| 13, 2× tab labels and title | **Changed, can't see in jsdom.** `fitBar` runs the kit's `fitNav` (`--k-navk` is set, `out/K-navfit.txt`) and shrinks the title down to 60%. The pixels are covered by the build session (test3626). |
| 13, Text Size on iPhone | **Changed, read only.** apps/isopod/native/ios/CapacitorView.swift now sets `webkitTextSizeAdjust`, 88-150%, on each load and on a size change, as Siphon does. Needs a device. |
| 13, two reds and two ambers | **Fixed by the cascade.** In the app, `:host .kv span.duebig.bad/.neg`, `.bad`, `.neg`, `.banner`, `.badge.warn`, `.link.danger` and `.wkc.n` now use `--k-warn` / `--k-late` (isolayout.js:198-199). They outrank the card's own #e2a45c / #d9825b rules (for example (0,4,1) against (0,3,1)), and the dashboard keeps its own. Left over (POLISH, low): the photo viewer's delete button still has its own #b3261e background (isopod-room-card.js:2395). |
| 13, button weight | **Fixed.** `.iso-btn.gold` is 600 (isolayout.js:122). |
| 13, gap under the bar | **Fixed.** Padding 66px plus the wrap's 10px puts content 12px under the 64px bar on every tab, Money included. (`out/K-bargap.txt` prints 2px because it leaves out the wrap's 10px padding. It printed −4px on R11, which was the 6px gap.) |
| 13, surface-2 | **Fixed.** #3a2818, lighter than the surface #2e1f14 (index.html). |
| 13, font | **Fixed.** Cormorant Garamond 600 and 700 are bundled as woff2 with the OFL text. build.js copies src/ whole, and nothing points to Google Fonts any more. |
| 13, `ios.js` iPhone-only switch | **Fixed.** It now throws unless `TARGETED_DEVICE_FAMILY = 1;` is the only value. |
| 14, Money's ‹ has no first month | **Fixed.** ‹ goes off on Nov 2026, the first entry's month (`r11L-hunt.txt` S7). |
| 14, Log filter chips | **Fixed.** Every event is under a chip besides All. Counts still includes Mancae Spotted and leaves Sold, Loss and Bought to Sales and Problems: a grouping by kind, on purpose (isolayout.js:56 comment). |
| 14, trade "+$0" | **Fixed.** Latest says "Trade". |

## Quick pass over what the fixes touched

- **Counted purchases, every route:**
  - Edit Entry (one or two saves, What alone, lower-case "isopods", Bin moved to Cubaris Rubber Ducky, What "Orange Dairy Cow" + How Many): all refused, count kept.
  - `isopod_log` (no edit path), Restore (warns), the dashboard card, and Delete (count back to 40; the log's delete toast has no Undo, the same on c1ebc77): all fine.
  - The one hole is the Event change in blocker 1 above.
- **+ Log band:** every page clears it (above).
- **List and Photo Card flags and dots:** clean.
- **Focus after a redraw:** clean.
- **Money trade and fee counts:** clean.
- **The two layout fixes (detail tabs on one row at a wider font, share chips wrapping at 2×):** read in the CSS only. They need layout, so they are covered by the build session.
- **Repo tests run here:** test3620, 3622, 3623, 3624, 3625, 1368 and 1042 pass. test3541, 3621 and 3626 need Chromium and are covered by the build session.

Not checked (no layout or canvas in jsdom): real pixels, the title shrink, iPhone Text Size, and any iOS 16.0-16.3 device. All covered by the build session where it has the device or simulator.

Release blockers: 1 (Leaflitter: an entry with a count effect, changed into a Supplies or Other Bought in Edit Entry, counts it into the bin, "Cubaris" included; already in c1ebc77, not new in this build)

- Leaflitter to Google Play, closed test: NO-GO. Blocker 1 lets an ordinary Edit Entry fix count another line or a supply into a colony, against the owner's no-mixing rule. It's a small fix. Every R11 Leaflitter blocker (3-6) and findings 10, 11, 13 and 14 are fixed.
- Leaflitter to Apple: NO-GO. Blocker 1. Text Size and pixels on a real iPhone (including iOS 16.0-16.3) need a device or the build session, and the App Store screenshots are still to be made (R11).

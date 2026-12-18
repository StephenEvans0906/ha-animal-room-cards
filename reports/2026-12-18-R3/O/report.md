# R3 re-check: O. Accessibility
Commit tested: 634cdd0 (counts-from-log). Earlier report: acabbcd (`2026-12-18-O.md`).

How I tested: the same jsdom boot as before (Android build, stubbed Capacitor). No real browser or TalkBack here, so contrast and text size are read from the CSS, and screen reader behaviour is reasoned from the markup.

Scripts are in `reports/2026-12-18-R3/O/repro/`, output in `repro/out/`. Run each with `node repro/<name>.js` from `/root/w/r3-O`. `REPO` defaults to `a checkout of counts-from-log at 634cdd0`.
- Old scripts, copied unchanged: `a11y-walk.js`, `focus-loss.js`, `text-scale.js`. `contrast.js` stops at once because the CSS it checks for has changed (that is the fix).
- `contrast-r3.js`: the same 49 pairs updated to the new CSS, plus the focus rings and the textarea edge.
- `r3-regress.js`: focus into each popup and back to the opener (Escape, ✕, Back, Cancel, Save), nested layers, dirty forms, focus after taps, live regions, the normal click path.
- `r3-undo-steal.js`, `r3-shell.js`, `r3-headings.js`, `r3-graph.js`: one check each, named in the findings below.

Note on `a11y-walk` output: it still prints `bgInert=false bgTabStopsBefore=19`. That is the old script's test, not a fault. The fix puts `inert` on `ha-card` itself, and jsdom doesn't apply `inert` to focus. `r3-regress` section A shows `inert=true ovInsideCard=false` for every popup, so in a real browser those 19 page controls are skipped.

## O findings

| # | Finding | Status | Evidence |
|---|---|---|---|
| 1 | BROKEN: popups don't take focus or give it back; the page behind is reachable | **Partly fixed** | Fixed in the card: every popup has `role="dialog" aria-modal aria-labelledby`, focus goes to the title, `ha-card` is `inert`, and focus returns to the opener after Escape, ✕, Back, Cancel and Save (`r3-regress` A and C: 33 of 33 closes return "OK"). Still open: the app's `#syncline`, `#update` and `#dataopen` stay reachable behind the popup (`r3-shell`: `[CARD: popup] → #syncline → #update → #dataopen`, `inert set on: nothing in the app page`). |
| 2 | BROKEN: every tap redraws the card and throws focus away | **Partly fixed** | Fixed: supply + and −, graph chips, armed ✕ and Archive, and a text box with its caret across a redraw (`focus-loss`; `r3-regress` D: `Typing in Note, then a redraw: focus=card:input#fnote … caret=5`). Still moves: 🍽️ Fed, 💧 WC and 🧽 Filter, and "Yes, Use …" in Did You Mean, all go to the popup title (`💧 30% WC: card:button[data-wc=30] → card:div#mtitle`). The cause is that the button is `disabled` while saving, so `go()` skips it (shared.js:1016). This is better than before (the top of the popup, not the top of the page), but the place is still lost. |
| 3 | BROKEN: the toast's Undo can't be reached in time, and the first toast may not be read | **Partly fixed** | Fixed: `#toast.hidden` and `#msg.hidden` stay rendered off-screen (index.html:39), so the first message changes inside a live region that is already rendered. Undo toasts now last 20 s (`timers=[20000]`). Still open: no pause while Undo has focus (app.js:114). `#msg` still gets its text first and is moved with `appendChild` afterwards (app.js:135-139, `parent=importcard`). Also see new finding 1: a redraw now pulls focus off Undo. |
| 4 | CONFUSING: Escape closes nothing | **Fixed** | `r3-regress` A: `via esc … OK` for all 10 popups. B: Escape closes only the top layer (Edit Tank and Move go back to the tank popup; inline Edit Entry closes on its own). A form with typed text asks first: `toast="⚠️ Not Saved Yet. Tap Again To Discard"`. |
| 5 | CONFUSING: controls with no name, placeholder name, symbol name, 21× "Edit"/"Delete" | **Fixed** | `a11y-walk`: `UNNAMED CONTROLS (0)`, `NAME ONLY FROM PLACEHOLDER (0)`, `NAME IS ONLY A SYMBOL (0)`. Generic names are now only `{"Cancel":9,"Log":22}`, each one per screen. Armed delete reads `Delete 2026-12-18 · Community 40g · …`. WC buttons are named `30% WC, Water Change`. |
| 6 | CONFUSING: "Did You Mean …?" is silent | **Fixed** | `a11y-walk`: `DID YOU MEAN: {"shown":true,"live":true,"focusAfter":"card:button#dym_yes"}`; `r3-regress` D: `role=alert`. |
| 7 | CONFUSING: text contrast well under 4.5:1 | **Fixed** | `contrast-r3`: Archive/Delete link and armed Tap Again 4.60; `.del` and 📈 Graph 5.98 (on both HA themes); picked reminder chip 9.00. |
| 8 | CONFUSING: Import File has no visible focus | **Fixed (CSS read)** | index.html:42 `#importcard:has(#file:focus-visible) label[for=file]`, ring 7.63:1. The label and the input are both inside `#importcard`. Not seen in a real browser. |
| 9 | POLISH: text a little under 4.5:1 | **Fixed** | Warning badge 5.13, tile sub-line 4.89, danger button 5.16 (`contrast-r3`). |
| 10 | POLISH: text box edges hard to see | **Partly fixed** | The app passes: 3.12 against a card and 3.34 against the fill. In the card, the edge passes against its own fill (3.85) but not against the popup: `FAIL 2.95:1 (needs 3) Card: Text box edge #4d7a8c vs popup` (animal-room-cards.js:2773). |
| 11 | POLISH: information by colour only | **Fixed** | `r3-graph`: `svg role=img name="Nitrate over time, 1 of 3 tests in range" crosses=2 dots=1`. With the status line hidden, the tile shows a `WC Overdue` badge. The planned tile keeps its dashed stripe as a non-colour cue. |
| 12 | POLISH: no headings | **Fixed** | `r3-headings`: page title level 2, sections level 3 and 4, popup title level 2. One small new problem is listed below (new finding 4). |
| 13 | POLISH: text at 200% | **Fixed (CSS read)** | `.mhead { flex-wrap: wrap }`, `.mhead .mtitle { flex: 1 1 12ch }`, `nowrap` gone from `.edtop`; `.tlname` is now `.8em` (`text-scale`). |

Counts: fixed 9, partly fixed 4, still broken 0.

## New findings

### 1. CONFUSING: a card redraw while a popup is open pulls focus off the toast's Undo
- Repro: `node repro/r3-undo-steal.js`, last line: `one more redraw with Undo focused: before=toastact after=card #mtitle`. Also `r3-regress` E: `Focus on Undo (doc:button#toastact), then the card redraws with the popup open: focus=card:div#mtitle`.
- Expected: focus outside the card (the app's Undo, or Home Assistant's own toast on the dashboard) stays where it is when the card redraws.
- Actual: `_focusBack` treats "a popup is open and focus is not in it" as "the popup just opened", so any redraw pulls focus to the popup title. A TalkBack user who swipes to Undo after logging from the tank popup is sent back to the title if a redraw lands first.
  - When signed in, the app syncs 4 s after each change (app.js:497), and a sync or recount that changes the phone redraws the card.
  - On the dashboard, list update events redraw the card, and the Reptile card redraws every 30 s while nothing is typed (shared.js:249).
  - Not signed in, I saw no redraw in the 20 s window (`redraws … [0,30]`). So this depends on timing.
- Where: shared.js:1018, `const intoPopup = ov && (!snap.hadOv || !(snap.focus && snap.focus.inOv));`
- Fix: only take focus when the popup has just opened, or when focus was in the card's page behind it. Leave focus alone when it was outside the card:
  ```js
  const intoPopup = ov && (!snap.hadOv || (snap.focus && !snap.focus.inOv));
  ```
  The `if (ov) { … mtitle.focus() }` fallback a few lines down needs the same check: run it only when `!snap.hadOv || snap.focus`.

### 2. POLISH: after a quick log, focus lands on the popup title, not the button you tapped
- Repro: `node repro/r3-regress.js`, section D: `🍽️ Fed (busy while saving): card:button[data-feed=1] → card:div#mtitle`. 💧 WC, 🧽 Filter and Did You Mean "Yes" do the same.
- Expected: focus goes back to 🍽️ Fed once the save is done.
- Actual: during the save the button is redrawn `disabled`, `go()` refuses it (shared.js:1016), and focus falls back to `#mtitle`. When the button is enabled again, focus is no longer on it.
- Fix: in `_focusBack`, when `go(snap.focus.sel)` fails only because the element is disabled, keep `this._pendingFocus = snap.focus.sel` and focus the title. On the next render, if `_pendingFocus` is set, the element is enabled and focus is still on `#mtitle`, focus it and clear `_pendingFocus`. For Did You Mean, use `#logbtn`, which stays on screen.
- Related, same fix area: closing Edit Tank or Move (Escape, ✕, Back or Save) puts focus on the tank popup's title, not on its ✏️ Edit or Move button (`r3-regress` B and C). Remember the inner opener when a second layer opens (`_snapshot` currently records it only when there is no `#ov`, shared.js:998), and focus it when that layer closes.

### 3. POLISH: the popup title never shows a focus ring
- Repro: read animal-room-cards.js:2779-2780. `.mtitle:focus-visible { outline: … }` is followed by `.mtitle:focus { outline: none; }`. They have the same specificity, so the later rule wins every time.
- Expected: a keyboard user sees where focus went when a popup opens. Every popup now opens with focus on its title.
- Actual: no outline, even after a key press. The `.mtitle:focus-visible` part of line 2779 does nothing.
- Fix: replace line 2780 with `.mtitle:focus:not(:focus-visible) { outline: none; }`.

### 4. POLISH: two section headings contain a button, so the button is read as part of the heading
- Repro: `node repro/r3-headings.js`: `level 3 "Shrimp💧 Change" CONTAINS 1 control(s): rackwc` and `level 3 "Supplies➕ Supply" CONTAINS 1 control(s): supadd`.
- Expected: the heading reads "Shrimp" or "Supplies", and the button is its own stop.
- Actual: `role="heading"` sits on the whole row (shared.js:490-491), so the heading's name includes the button text. A "next heading" swipe lands on the row and the heading and button are read together.
- Fix: put the role on the label only: `<div class="sect2"><span role="heading" aria-level="3">${label}${sub}</span>${opts.right || ""}</div>`. Do the same on line 491.

### 5. POLISH: text box edge in the card still just under 3:1 against the popup
- This is the rest of O #10 (see table). `#4d7a8c` on `#11303f` is 2.95:1.
- Fix: use `#52808f` (3.19 on the popup, 4.16 on the fill) at animal-room-cards.js:2773.

### Needs a check on a real phone
- `aria-modal="true"` on the card's popup may make Chrome leave out everything outside the dialog. That includes the app's `#toast`, which lives outside the card. If it does, TalkBack can't reach the Undo button while a popup is open, and the "✅ Logged" message from a popup may not be read. jsdom can't show this. To check, log a 💧 WC from the tank popup with TalkBack on and swipe to Undo. If it can't be reached, show the message and Undo inside the open popup as well (for example, a small `role="status"` line under the quick buttons), or move focus to Undo for Undo toasts.
- When hidden, the toast keeps its last text in the page (it is only visually hidden). A screen reader user who reads to the end of the page hears an old "✅ Logged …". Clearing `#toasttext` a moment after hiding would fix it. This is minor.

## Clean
- **Names:** every control on every screen and popup has a name, including the new ones (Did You Mean, `What To Log`, the new-name box, delete and edit with the entry's text). See `a11y-walk`.
- **Focus in and out:** all 10 popups and every way of closing them in section A pass. That includes Cancel on Add A Tank, Supply and Shrimp Water Change, and Save on Purchase and Add A Supply.
- **Escape:** only the top layer closes (Edit Tank, then Move, then inline Edit Entry, then the tank popup). A dirty form asks first, exactly like Back. Escape on the main page does nothing and doesn't throw.
- **Android Back order:** this is the same as before (`a11y-walk` ANDROID BACK, with no difference from the old output). Edit Tank goes to the tank popup and then closes, Move does the same, inline Edit Entry closes on its own, and Phone Data goes back to the card.
- **Normal click path:** open tank, log a note, close with one ✕ all work: log entries 11 → 12, the form is cleared, there is a toast, and there are no errors. Purchase and Supply saves work too. `ERRORS: none` across the whole run.
- **Redraw while typing:** focus, the typed text and the caret position are kept (`caret=5`). A Home Assistant update while typing doesn't redraw.
- **Toast:** the region is rendered when its text changes, `role=status` is still there, and Undo is shown and lasts 20 s.
- **Contrast:** 47 of 51 pairs pass. The four that fail are the card text box edge (new finding 5) and three not in the O fix list: button edges, the tile and quick button edge, and the planned stripe, which has a dashed style as well.

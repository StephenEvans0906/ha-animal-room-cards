// The shared app kit (docs/design/ecosystem/AUDIT.md, "The Shared Kit"): one set of .k-* parts drawn the same in all
// three apps (Siphon, Corkbark, Leaflitter). App only: never in the dashboard bundle (test3410 checks dist/).
//   window.APPKIT = { version, css, mount(root), icon(name) }
//   - css: rules for .k-* classes, written only against --k-* custom properties. Each app sets its own --k-* palette and
//     display font (Siphon: app/www/index.html body.app, Corkbark: styles.css :root, Leaflitter: src/index.html :root).
//   - mount(root): adopts css into a shadow root or a document, once per root (a constructable stylesheet; an older
//     WebView gets a <style> tag at the end instead). The document is mounted as soon as this file loads.
//   - icon(name): a 24px line icon (<svg>) for the kit's parts (tab bar, header buttons, edit / delete).
// Copied by each app's builder: Siphon's copy-card.js → www/card/appkit.js, Corkbark's configure.js → www/appkit.js,
// Leaflitter's build.js → www/lib/appkit.js. Edit only this file (apps/shared/appkit.js).
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : null;
  if (!W || W.APPKIT) return;

  // ---------- fixed in the kit (SAME in every app; apps never set these) ----------
  // spacing 4 / 8 / 12 / 16 / 24 / 32, radii 12 / 16 / 24 / 28, type 12 / 13 / 14 / 16 / 18 / 22 / 30 (s: tab bar labels and small
  // captions, c, l: control labels, b: body, h, t: titles, d), tap 48, bar and tab bar 64,
  // FAB 56. --k-it / --k-ib: the system insets, as each app already works them out (--it / --ib). Set on the document only:
  // a card's shadow root inherits them (and an app's own override, e.g. Siphon's --k-navh: 0 when the bar is a rail).
  const FIXED = `
:root {
  --k-sp1: 4px; --k-sp2: 8px; --k-sp3: 12px; --k-sp4: 16px; --k-sp5: 24px; --k-sp6: 32px;
  --k-r1: 12px; --k-r2: 16px; --k-r3: 24px; --k-r4: 28px;
  --k-fs-s: 12px; --k-fs-c: 13px; --k-fs-l: 14px; --k-fs-b: 16px; --k-fs-h: 18px; --k-fs-t: 22px; --k-fs-d: 30px;
  --k-tap: 48px; --k-barh: 64px; --k-navh: 64px; --k-fabh: 56px;
  --k-it: var(--it, 0px); --k-ib: var(--ib, 0px);
  --k-navbar: calc(var(--k-navh) + var(--k-ib)); /* the tab bar's whole height (an app that measures its bar sets it: Siphon) */
  --k-font-body: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}`;

  // ---------- toast (step 2): Corkbark's dark snackbar with an Undo text button, at the bottom just above the + Log button
  // (64 tab bar + 16 + 56 FAB + 12), never over it. .k-low: a sheet or a full-screen page is open (no tab bar, no FAB): the
  // toast sits at the very bottom and the sheet ends above it (each app's --toasth / --arc-overlay-bottom); it never jumps
  // to the top. A tap on the message puts it away (each app's own handler); the buttons are 48px text buttons.
  const TOAST = `
.k-toast { position: fixed; left: calc(12px + var(--il, 0px)); right: calc(12px + var(--ir, 0px)); max-width: 560px; margin: 0 auto; box-sizing: border-box;
  bottom: calc(var(--k-navbar) + var(--k-sp4) + var(--k-fabh) + var(--k-sp3)); top: auto;
  min-height: 56px; padding: 4px 4px 4px 16px; display: flex; flex-wrap: wrap; align-items: center; gap: 0 4px;
  border: 0; border-radius: var(--k-r1); background: var(--k-surface-3); color: var(--k-ink); box-shadow: 0 8px 24px rgba(0,0,0,.5);
  font: 500 var(--k-fs-b)/1.35 var(--k-font-body); text-align: left; }
.k-toast.k-low { bottom: calc(var(--k-ib) + var(--k-sp3)); }
.k-toast > span:first-child { flex: 1 1 14rem; min-width: 0; padding: 8px 0; overflow-wrap: anywhere; }
.k-toast button { min-height: var(--k-tap); min-width: var(--k-tap); margin: 0 0 0 auto; padding: 0 12px; box-sizing: border-box;
  border: 0; border-radius: var(--k-r3); background: transparent; color: var(--k-accent); font: 600 var(--k-fs-b)/1.2 var(--k-font-body); box-shadow: none; }
.k-toast button + button { margin-left: 0; }
.k-toast button:focus-visible { outline: 2px solid var(--k-accent); outline-offset: -2px; }`;

  // ---------- buttons (step 3): 48px pills (weight 600; primary = accent fill, secondary = tonal), 48px round quiet icon
  // buttons for edit / delete (no fill), the 56px r16 "+ Log" button. Each app keeps where its + Log sits until the tab bar
  // step (5) puts that in the kit too. (button.k-btn: as specific as a card's own button.primary / button.del, and later)
  const BTN = `
.k-btn, button.k-btn { display: inline-flex; align-items: center; justify-content: center; gap: var(--k-sp2); box-sizing: border-box; min-height: var(--k-tap); min-width: var(--k-tap);
  padding: 0 20px; border: 0; border-radius: var(--k-r3); font: 600 var(--k-fs-b)/1.2 var(--k-font-body); text-align: center; box-shadow: none; cursor: pointer; }
/* a button narrower than its words (2x text, two side by side) wraps onto two lines instead of spilling (Dec 27 2026) */
.k-btn, button.k-btn { white-space: normal; overflow-wrap: break-word; max-width: 100%; padding-top: 6px; padding-bottom: 6px; }
/* narrow phones: less side padding, so one long word at 2x text still fits a half-width button (GitHub fonts, Dec 28 2026) */
@media (max-width: 400px) { .k-btn, button.k-btn { padding-left: 10px; padding-right: 10px; } .k-btn.text { padding-left: 8px; padding-right: 8px; } } .k-btn > * { min-width: 0; } .k-btn > .k-bi, .k-btn > .k-svg, .k-chip > .k-bi, .k-chip > .k-svg { flex: none; }
.k-btn.pri { background: var(--k-accent); color: var(--k-on-accent); }
.k-btn.sec { background: var(--k-surface-3); color: var(--k-ink); }
.k-btn.text { background: transparent; color: var(--k-accent); padding: 0 12px; }
.k-btn:disabled { opacity: .5; }
.k-btn .k-svg { width: 20px; height: 20px; flex: none; }
.k-ibtn, button.k-ibtn { display: inline-grid; place-items: center; box-sizing: border-box; width: var(--k-tap); height: var(--k-tap); min-width: var(--k-tap); min-height: var(--k-tap); flex: 0 0 var(--k-tap);
  padding: 0; margin: 0; border: 0; border-radius: var(--k-r3); background: transparent; color: var(--k-muted); font: 600 var(--k-fs-b)/1 var(--k-font-body); box-shadow: none; cursor: pointer; }
.k-ibtn:active { background: var(--k-surface-2); }
.k-ibtn.on, button.k-ibtn.on { width: auto; flex: 0 0 auto; padding: 0 14px; background: var(--k-late); color: var(--k-bg); font-weight: 700; } /* (a delete waiting for its second tap says so) */
.k-ibtn .k-svg, .k-ibtn svg { width: 20px; height: 20px; }
.k-fab, button.k-fab { display: flex; align-items: center; justify-content: center; gap: var(--k-sp2); box-sizing: border-box; height: var(--k-fabh); min-height: var(--k-fabh); min-width: var(--k-fabh);
  padding: 0 20px 0 16px; border: 0; border-radius: var(--k-r2); background: var(--k-accent); color: var(--k-on-accent); font: 600 var(--k-fs-b)/1 var(--k-font-body); box-shadow: 0 6px 18px rgba(0,0,0,.45); cursor: pointer; }
.k-fab .k-svg, .k-fab svg { width: 24px; height: 24px; flex: none; }
[data-k-bigtext] .k-fab, :host([data-k-bigtext]) .k-fab { width: var(--k-fabh); padding: 0; } [data-k-bigtext] .k-fab .k-fab-l, :host([data-k-bigtext]) .k-fab .k-fab-l { display: none; } /* (big text: + Log is its icon, so it covers less: bigText, test5932) */
.k-btn:focus-visible, .k-ibtn:focus-visible, .k-fab:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }`;

  // ---------- header (step 4): the app's logo + its title in its own display font, round icon-only buttons on a tonal fill;
  // 64 + the status bar; no hard line under it, a soft shadow instead. A heading the app moves focus to shows no ring.
  const BAR = `
.k-bar { display: flex; align-items: center; gap: var(--k-sp1); box-sizing: border-box; min-height: calc(var(--k-barh) + var(--k-it));
  padding-top: var(--k-it); padding-bottom: 0; padding-left: calc(var(--k-sp4) + var(--il, 0px)); padding-right: calc(var(--k-sp2) + var(--ir, 0px));
  background: var(--k-bg); border: 0; border-bottom: 0; box-shadow: 0 6px 14px -6px rgba(0,0,0,.65); flex-wrap: nowrap; }
.k-bar-logo { width: 36px; height: 36px; flex: none; border-radius: 10px; margin: 0 var(--k-sp2) 0 0; box-shadow: 0 1px 6px rgba(0,0,0,.5); object-fit: cover; }
.k-title, h1.k-title { flex: 1 1 auto; min-width: 0; margin: 0; padding: 0; font: var(--k-display-weight, 600) calc(var(--k-fs-t) * var(--k-fitk, 1))/1.2 var(--k-font-display); letter-spacing: 0; color: var(--k-title); overflow-wrap: break-word; }
.k-title:focus, .k-title:focus-visible { outline: none; }
.k-hbtn, button.k-hbtn { display: grid; place-items: center; box-sizing: border-box; width: var(--k-tap); height: var(--k-tap); min-width: var(--k-tap); min-height: var(--k-tap); flex: 0 0 var(--k-tap);
  margin: 0; padding: 0; border: 0; border-radius: var(--k-r3); background: transparent; color: var(--k-ink); font: 600 var(--k-fs-b)/1 var(--k-font-body); box-shadow: none; cursor: pointer; }
.k-hbtn.tonal, button.k-hbtn.tonal { background: var(--k-surface-2); }
.k-hbtn:disabled { opacity: .45; }
.k-hbtn .k-svg, .k-hbtn svg { width: 24px; height: 24px; }
.k-hbtn:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }`;

  // ---------- tab bar (step 5): 64 + the gesture bar, 5 tabs (main list, Today, Log, Money, More), a 56 × 32 pill behind the
  // active tab's line icon, 12px labels, Today's badge at the pill's top right; a soft shadow above it (no hard line, as the
  // header). The + Log button sits 16 above it in every app. (.k-nav .k-tab: more specific than each app's own tab rules.)
  const NAV = `
.k-nav { position: fixed; left: 0; right: 0; bottom: 0; box-sizing: border-box; display: flex; justify-content: center; min-height: calc(var(--k-navh) + var(--k-ib));
  margin: 0; padding: 0 var(--ir, 0px) var(--k-ib) var(--il, 0px); background: var(--k-surface); border: 0; box-shadow: 0 -6px 14px -6px rgba(0,0,0,.65); }
.k-nav-in { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); width: 100%; max-width: 640px; margin: 0 auto; }
.k-nav .k-tab { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--k-sp1); box-sizing: border-box;
  min-width: 0; width: auto; min-height: var(--k-navh); margin: 0; padding: 0 2px; border: 0; border-radius: 0; background: transparent; color: var(--k-muted);
  font: 600 var(--k-fs-s)/1.2 var(--k-font-body); text-align: center; box-shadow: none; cursor: pointer; filter: none; opacity: 1; }
.k-nav .k-tab .k-tab-ic { display: grid; place-items: center; width: 56px; max-width: 100%; height: 32px; border-radius: var(--k-r2); line-height: 1; font-size: 20px; filter: none; opacity: 1; }
.k-nav .k-tab-ic .k-svg, .k-nav .k-tab-ic svg { width: 24px; height: 24px; }
.k-nav .k-tab .k-tab-l { display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: inherit; font-size: calc(var(--k-fs-s) * var(--k-navk, 1)); }
.k-nav .k-tab.on, .k-nav .k-tab[aria-selected="true"], .k-nav .k-tab[aria-current] { color: var(--k-ink); font-weight: 600; }
.k-nav .k-tab.on .k-tab-ic, .k-nav .k-tab[aria-selected="true"] .k-tab-ic, .k-nav .k-tab[aria-current] .k-tab-ic { background: var(--k-accent-soft); color: var(--k-accent); }
.k-tab:focus-visible { outline: 2px solid var(--k-accent); outline-offset: -4px; }
.k-nav .k-badge { position: absolute; top: 6px; left: calc(50% + 8px); box-sizing: border-box; min-width: 18px; height: 18px; margin: 0; padding: 0 5px; border-radius: 9px;
  background: var(--k-late); color: var(--k-bg); font: 700 var(--k-fs-s)/18px var(--k-font-body); text-align: center; }
.k-fab, button.k-fab { position: fixed; right: calc(var(--k-sp4) + var(--ir, 0px)); bottom: calc(var(--k-navbar) + var(--k-sp4) + var(--toastlift, 0px)); }`;


  // ---------- rows, groups, section headings, chips (step 6): Siphon's row (a 40px round icon, a title and a muted line,
  // then a chevron or the row's own buttons), grouped in one card (a line between rows), under a 14px heading in the app's
  // display font; filter and choice chips are Corkbark's 48px pills with an optional count. A row that stands alone (the main
  // list, step 8) is a card of its own (.k-card) with a 48px avatar. (button.k-row: as specific as an app's own button rules)
  const ROWS = `
.k-sect, h2.k-sect, h3.k-sect, div.k-sect { display: block; margin: var(--k-sp5) var(--k-sp1) var(--k-sp2); padding: 0; border: 0; background: none;
  font: 600 var(--k-fs-l)/1.3 var(--k-font-display); color: var(--k-sect, var(--k-title)); letter-spacing: 0; text-transform: none; font-variant: normal; font-style: normal; }
.k-sect:first-child { margin-top: var(--k-sp2); }
.k-group, div.k-group { display: block; box-sizing: border-box; margin: 0 0 var(--k-sp2); padding: 0; background: var(--k-surface); border: 1px solid var(--k-line); border-radius: var(--k-r2); overflow: hidden; box-shadow: none; }
.k-row, button.k-row, div.k-row, li.k-row { display: flex; align-items: center; gap: var(--k-sp3); box-sizing: border-box; width: 100%; min-height: 64px; margin: 0;
  padding: var(--k-sp2) var(--k-sp2) var(--k-sp2) var(--k-sp4); background: transparent; border: 0; border-radius: 0; color: var(--k-ink);
  font: 400 var(--k-fs-b)/1.3 var(--k-font-body); text-align: left; box-shadow: none; list-style: none; cursor: default; }
button.k-row, a.k-row { cursor: pointer; }
.k-group > .k-row + .k-row, .k-group > .k-row + .k-rowx, .k-group > .k-rowx + .k-row, .k-group > .k-rowx + .k-rowx { border-top: 1px solid var(--k-line); }
.k-rowx { display: block; } /* a row with something under it (an open group, an editor): the line goes above it */
.k-rowx > .k-row { border: 0; }
.k-row-av, .k-row .k-row-av { flex: none; display: grid; place-items: center; box-sizing: border-box; width: 40px; height: 40px; margin: 0; padding: 0; border-radius: 20px; overflow: hidden; -webkit-text-size-adjust: 100%; text-size-adjust: 100%;
  background: var(--k-surface-2); color: var(--k-accent); font-size: 20px; line-height: 1; }
.k-row .k-row-av .k-svg, .k-row .k-row-av svg { width: 22px; height: 22px; }
.k-row .k-row-av img { width: 100%; height: 100%; object-fit: cover; display: block; }
.k-row-main, .k-row .k-row-main, button.k-row-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 2px; margin: 0; padding: 0; border: 0; background: none;
  color: inherit; font: inherit; text-align: left; box-shadow: none; }
.k-row .k-row-tap, button.k-row-tap { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: var(--k-sp3); align-self: stretch; box-sizing: border-box; min-height: 48px;
  margin: 0; padding: 0; border: 0; border-radius: 0; background: none; color: inherit; font: inherit; text-align: left; box-shadow: none; cursor: pointer; }
.k-row:has(> .k-row-tap) { padding-top: 0; padding-bottom: 0; }
.k-row .k-row-tap:focus-visible { outline: 2px solid var(--k-accent); outline-offset: -2px; }
button.k-row-main { align-self: stretch; min-height: 48px; cursor: pointer; }
.k-row-t, .k-row .k-row-t { display: block; font: 600 var(--k-fs-b)/1.3 var(--k-font-body); color: var(--k-ink); overflow-wrap: break-word; }
.k-row-t .k-sz { font-weight: 400; font-size: var(--k-fs-l); color: var(--k-muted); margin-left: 6px; }
.k-row-sub, .k-row .k-row-sub { display: block; font: 400 var(--k-fs-l)/1.35 var(--k-font-body); color: var(--k-muted); overflow-wrap: break-word; }
/* (cut-off text, test5000: a row's name and line never split mid-word beside buttons or an amount ("Noodles / worth"): the
   name takes at least its longest word, and what's at the end of the row goes under it, to the right, when that doesn't fit) */
.k-row, button.k-row, div.k-row, li.k-row { flex-wrap: wrap; row-gap: var(--k-sp1); }
.k-row > .k-row-main, .k-row > .k-row-tap { flex-basis: min-content; }
.k-row > .k-row-amt, .k-row > .k-row-end { margin-left: auto; }
:where(.mtable) > .mrow.k-row { display: grid; align-items: baseline; gap: 0 14px; min-height: 44px; padding: 8px 0; flex-wrap: nowrap; } /* (only Money's table, not Siphon's More rows, also .mrow; Money's Breakdown rows keep their table columns: "Fis / h" when they were drawn as a row) */
.k-row-sub.ok { color: var(--k-ok); } .k-row-sub.warn { color: var(--k-warn); } .k-row-sub.late { color: var(--k-late); }
.k-row-end { flex: none; display: flex; align-items: center; gap: var(--k-sp1); margin-left: auto; }
.k-row-amt { flex: none; font: 600 var(--k-fs-b)/1.2 var(--k-font-body); white-space: nowrap; }
.k-row-amt.in { color: var(--k-ok); } .k-row-amt.out { color: var(--k-late); }
.k-chev, .k-row .k-chev { flex: none; display: grid; place-items: center; width: 24px; height: 24px; margin: 0 4px 0 auto; color: var(--k-muted); font-size: 20px; line-height: 1; }
.k-chev .k-svg, .k-chev svg { width: 20px; height: 20px; }
.k-dot { display: inline-block; flex: none; width: 8px; height: 8px; margin: 0 6px 1px 0; border-radius: 50%; background: var(--k-muted); vertical-align: middle; }
.k-dot.ok { background: var(--k-ok); } .k-dot.warn { background: var(--k-warn); } .k-dot.late { background: var(--k-late); }
.k-card, .k-row.k-card, button.k-row.k-card { min-height: 72px; margin: 0 0 var(--k-sp2); padding: var(--k-sp3) var(--k-sp2) var(--k-sp3) var(--k-sp3); background: var(--k-surface); border: 1px solid var(--k-line); border-radius: var(--k-r2); }
.k-row.k-card .k-row-av, .k-card .k-row-tap .k-row-av { width: 48px; height: 48px; border-radius: var(--k-r1); font-size: 26px; }
.k-row:focus-visible, .k-row-main:focus-visible { outline: 2px solid var(--k-accent); outline-offset: -2px; }
.k-chips, div.k-chips { display: flex; flex-wrap: wrap; gap: var(--k-sp2); overflow: visible; }
.k-chip, button.k-chip { display: inline-flex; align-items: center; justify-content: center; gap: 6px; box-sizing: border-box; min-height: var(--k-tap); min-width: var(--k-tap); margin: 0;
  padding: 0 var(--k-sp4); border: 1px solid var(--k-line); border-radius: var(--k-r3); background: transparent; color: var(--k-ink); font: 600 var(--k-fs-b)/1.2 var(--k-font-body);
  text-align: center; white-space: nowrap; box-shadow: none; cursor: pointer; filter: none; opacity: 1; }
/* a chip narrower than its words (2x text, a two-up row) wraps onto two lines instead of spilling (CI fonts, Dec 27 2026) */
.k-chip, button.k-chip { max-width: 100%; white-space: normal; overflow-wrap: break-word; padding-top: 6px; padding-bottom: 6px; }
.k-chip[aria-pressed="true"], .k-chip[aria-checked="true"], .k-chip.on, button.k-chip.on, button.k-chip[aria-pressed="true"], button.k-chip[aria-checked="true"] { background: var(--k-accent-soft); border-color: var(--k-accent); color: var(--k-ink); }
.k-chip-n, .k-chip .k-chip-n, button.k-chip .k-chip-n { margin: 0; font-weight: 400; color: var(--k-muted); }
.k-chip:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }
.k-vh { position: absolute !important; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }`;

  // ---------- sheets (step 7): Siphon's full screen for long forms (Add / Edit: × at the left, the title, the page's
  // background) and its bottom sheet for short ones (top corners 28, a grab handle, × at the right), both with Corkbark's
  // sticky footer (Cancel + the primary pill); labels 14, boxes 48 with 16px text. .k-scrim is the dim layer an app's
  // sheet sits in (an app that lays its own out, Siphon, leaves it off); --k-sheet-b lifts a bottom sheet above a toast.
  // Fold and tablet (840 and wider) keep a centered dialog (AGENTS.md "Fold and tablet").
  const SHEET = `
.k-scrim, div.k-scrim { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 50; display: flex; flex-direction: column; align-items: stretch; justify-content: flex-end; box-sizing: border-box;
  margin: 0; padding: calc(var(--k-it) + var(--k-sp2)) var(--ir, 0px) max(var(--k-sheet-b, 0px), var(--k-kb, 0px)) var(--il, 0px); background: rgba(0,0,0,.62); overflow: hidden; overflow: clip; backdrop-filter: none; } /* (clip: never a scroll box, so focusing a box can't scroll the sheet up inside it) */
.k-scrim:has(> .k-full) { padding: 0 var(--ir, 0px) 0 var(--il, 0px); background: var(--k-bg); overflow-y: auto; overscroll-behavior: contain; justify-content: flex-start; }
.k-sheet, div.k-sheet { position: relative; box-sizing: border-box; width: 100%; max-width: 640px; max-height: 100%; margin: auto auto 0; padding: 0 var(--k-sp4) calc(var(--k-sp4) + var(--k-ib));
  overflow-y: auto; overscroll-behavior: contain; border: 0; border-radius: var(--k-r4) var(--k-r4) 0 0; background: var(--k-surface); color: var(--k-ink); box-shadow: 0 -8px 24px rgba(0,0,0,.4); --k-sheet-bg: var(--k-surface); }
.k-sheet.k-kbhold { display: flex; flex-direction: column; } .k-sheet.k-kbhold > * { flex: none; } .k-sheet.k-kbhold > .k-sheet-foot { margin-top: auto; } /* (held where the keyboard lifted it: kbHold) */
.k-scrim > .k-full { flex: none; } .k-scrim > :is(.k-full, div.k-full) { max-width: none; } /* (E7 #6: an app's narrow popup class, Leaflitter's .modal.small at 420, doesn't make the full screen a column at the left) */ /* (test6187: as tall as its form; shrunk to the screen, its sticky title scrolled away under the status bar and its Save row sat over the form's end) */
.k-sheet::before { content: ""; display: block; width: 32px; height: 4px; margin: 10px auto 2px; border-radius: 2px; background: var(--k-muted); opacity: .5; }
.k-full, div.k-full { position: relative; box-sizing: border-box; width: 100%; max-width: none; min-height: 100%; max-height: none; margin: 0; padding: 0 var(--k-sp4) 0;
  border: 0; border-radius: 0; background: var(--k-bg); color: var(--k-ink); box-shadow: none; overflow: visible; --k-sheet-bg: var(--k-bg); }
.k-sheet .k-grab, .k-full .k-grab { display: none; }
.k-sheet-head, div.k-sheet-head { display: flex; align-items: center; flex-wrap: nowrap; gap: var(--k-sp1); box-sizing: border-box; min-height: 56px; margin: 0 0 var(--k-sp2); padding: 0; background: var(--k-sheet-bg); }
.k-full > .k-sheet-head { position: sticky; top: 0; z-index: 6; min-height: calc(var(--k-barh) + var(--k-it)); margin: 0 calc(-1 * var(--k-sp4)) var(--k-sp2); padding: var(--k-it) var(--k-sp4) 0 var(--k-sp1); }
.k-sheet-title, .k-sheet-head .k-sheet-title, h2.k-sheet-title { flex: 1 1 0; min-width: 0; margin: 0; padding: 0; font: var(--k-display-weight, 600) calc(var(--k-fs-t) * var(--k-fitk, 1))/1.25 var(--k-font-display); color: var(--k-title); letter-spacing: 0; overflow-wrap: break-word; }
.k-sheet-title:focus { outline: none; }
.k-x, button.k-x { display: grid; place-items: center; flex: 0 0 var(--k-tap); box-sizing: border-box; width: var(--k-tap); height: var(--k-tap); min-width: var(--k-tap); min-height: var(--k-tap); margin: 0; padding: 0;
  border: 0; border-radius: var(--k-r3); background: transparent; color: var(--k-ink); font: 400 var(--k-fs-t)/1 var(--k-font-body); box-shadow: none; cursor: pointer; }
.k-x .k-svg, .k-x svg { width: 24px; height: 24px; }
.k-x:focus-visible { outline: 2px solid var(--k-accent); outline-offset: -2px; }
.k-full > .k-sheet-head > .k-x { order: -1; }
.k-sheet .k-sheet-head > .k-x { order: 9; }
.k-sback, button.k-sback { display: inline-flex; align-items: center; flex: 0 0 auto; order: -2; box-sizing: border-box; min-width: var(--k-tap); min-height: var(--k-tap); margin: 0; padding: 0 var(--k-sp2); border: 0; border-radius: var(--k-r1, 8px); background: transparent; color: var(--k-accent); font: 600 var(--k-fs-b)/1.2 var(--k-font-body); white-space: nowrap; cursor: pointer; } /* (‹ Back on a second step: the sheet it came from, top left) */
.k-sback:focus-visible { outline: 2px solid var(--k-accent); outline-offset: -2px; }
.k-sheet-foot, div.k-sheet-foot { position: sticky; bottom: 0; z-index: 5; display: flex; flex-wrap: wrap; gap: var(--k-sp3); box-sizing: border-box; margin: var(--k-sp4) calc(-1 * var(--k-sp4)) 0;
  padding: var(--k-sp3) var(--k-sp4) calc(var(--k-sp3) + var(--k-ib)); background: var(--k-sheet-bg); border-top: 1px solid var(--k-line); }
.k-sheet .k-sheet-foot { bottom: calc(-1 * (var(--k-sp4) + var(--k-ib))); margin-bottom: calc(-1 * (var(--k-sp4) + var(--k-ib))); } /* (to the sheet's very bottom edge, over its padding) */
.k-sheet-foot > button, .k-sheet-foot > .k-btn { flex: 1 1 0; min-width: min-content; min-height: var(--k-tap); margin: 0; }
.k-sheet-foot > .k-btn.pri, .k-sheet-foot > button.k-btn.pri { flex: 1.4 1 0; }
:is(.k-sheet, .k-full) label { font-size: var(--k-fs-l); font-weight: 600; line-height: 1.3; }
:is(.k-sheet, .k-full) :is(input:not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea) { box-sizing: border-box; min-height: var(--k-tap); border-radius: var(--k-r1); font-size: var(--k-fs-b); }
@media (min-width: 600px) and (min-height: 500px) { /* (E7 #1: written with the base rules' own selectors, so each line here wins over them; before, div.k-full kept min-height 100%, no max-height and no scroll inside a dim layer that couldn't scroll either) */
  :is(.k-scrim, div.k-scrim), :is(.k-scrim, div.k-scrim):has(> .k-full) { justify-content: flex-start; align-items: center; padding: calc(var(--k-it) + var(--k-sp5)) calc(var(--ir, 0px) + var(--k-sp5)) calc(max(var(--k-ib), var(--k-kb, 0px)) + var(--k-sp5)) calc(var(--il, 0px) + var(--k-sp5)); background: rgba(0,0,0,.62); overflow: hidden; }
  :is(.k-scrim, div.k-scrim):has(> .k-full) { overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; } /* (a page that grows past the window, Leaflitter's colony page, scrolls in its dim layer) */
  :is(.k-sheet, div.k-sheet), :is(.k-full, div.k-full) { width: 100%; max-width: 560px; max-height: 100%; min-height: 0; margin: auto; overflow-y: auto; border-radius: var(--k-r4); border: 1px solid var(--k-line); padding-bottom: var(--k-sp4); } /* (margin: auto centres it; taller than the window, its top stays at the top, never above it) */
  .k-scrim > :is(.k-full, div.k-full) { flex: 0 1 auto; max-width: 720px; background: var(--k-surface); --k-sheet-bg: var(--k-surface); }
  .k-sheet::before { visibility: hidden; }
  .k-full > .k-sheet-head { min-height: 64px; padding-top: 0; }
  :is(.k-sheet-foot, div.k-sheet-foot) { padding-bottom: var(--k-sp3); } .k-sheet .k-sheet-foot, .k-full .k-sheet-foot { bottom: calc(-1 * var(--k-sp4)); margin-bottom: calc(-1 * var(--k-sp4)); } /* (to the dialog's very bottom edge, over its padding) */
}`;

  // ---------- the main list (step 8): Leaflitter's 4-up stat strip (.k-stats of .k-stat), a heading with the List / Photo
  // Cards switch (.k-listhead, .k-view), then Siphon's rows (.k-row.k-card: the item's own photo as its 48px avatar, an emoji
  // when it has none) or big photo cards (.k-pcards of .k-pcard: the photo across the top, drawn art or the emoji without one).
  const LIST = `
.k-stats, div.k-stats, button.k-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); align-items: stretch; gap: var(--k-sp2); box-sizing: border-box; width: 100%; margin: 0 0 var(--k-sp3); padding: 0; border: 0; background: none;
  color: inherit; font: inherit; text-align: center; box-shadow: none; }
button.k-stats { cursor: pointer; }
.k-stats.k-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.k-stat, div.k-stat { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; box-sizing: border-box; min-width: 0; min-height: 78px; margin: 0; padding: var(--k-sp2) var(--k-sp1); /* (78: room for a two-line label, so a strip with one looks the same in all three apps; Jan 1 2027) */
  background: var(--k-surface); border: 1px solid var(--k-line); border-radius: var(--k-r2); text-align: center; }
.k-stat-n, .k-stat .k-stat-n { display: block; max-width: 100%; font: var(--k-display-weight, 600) calc(var(--k-fs-t) * var(--k-fitk, 1))/1.15 var(--k-font-display); color: var(--k-ink); overflow-wrap: break-word; font-variant-numeric: tabular-nums; }
.k-stat-n.warn { color: var(--k-warn); } .k-stat-n.late { color: var(--k-late); } .k-stat-n.ok { color: var(--k-ok); }
.k-stat-l, .k-stat .k-stat-l { display: block; max-width: 100%; font: 400 calc(var(--k-fs-c) * var(--k-fitk, 1))/1.25 var(--k-font-body); color: var(--k-muted); overflow-wrap: break-word; }
/* (cut-off text, test5000: a label or number never splits mid-word, "Livestoc / k"; fitStats shrinks one that doesn't fit its
   tile (--k-fitk, down to 70%), and past that the strip goes two across, k-2up) */
.k-stats.k-2up { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.k-listhead { display: flex; align-items: center; justify-content: space-between; gap: var(--k-sp2); margin: var(--k-sp4) 0 var(--k-sp2); }
.k-listhead > .k-sect { margin: 0 var(--k-sp1); }
.k-view, div.k-view { display: inline-flex; flex: none; margin: 0 0 0 auto; padding: 0; border: 1px solid var(--k-line); border-radius: var(--k-r3); overflow: hidden; background: none; }
.k-view button, .k-view > button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; box-sizing: border-box; min-height: var(--k-tap); min-width: var(--k-tap); margin: 0; padding: 0 12px;
  border: 0; border-radius: 0; background: transparent; color: var(--k-muted); font: 600 var(--k-fs-l)/1 var(--k-font-body); box-shadow: none; cursor: pointer; }
.k-view button + button { border-left: 1px solid var(--k-line); }
.k-view button[aria-pressed="true"] { background: var(--k-accent-soft); color: var(--k-ink); }
.k-view .k-svg { width: 20px; height: 20px; }
.k-view button:focus-visible { outline: 2px solid var(--k-accent); outline-offset: -2px; }
.k-rows { display: grid; grid-template-columns: 1fr; gap: 0; }
.k-row.k-card .k-row-av { background: var(--k-surface-2); }
.k-pcards { display: grid; grid-template-columns: 1fr; gap: var(--k-sp3); }
@media (min-width: 600px) { .k-pcards { grid-template-columns: repeat(2, minmax(0, 1fr)); } .k-rows { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: var(--k-sp2); } }
@media (min-width: 1000px) { .k-pcards { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.k-pcard, button.k-pcard { display: flex; flex-direction: column; box-sizing: border-box; width: 100%; margin: 0; padding: 0; border: 1px solid var(--k-line); border-radius: var(--k-r2); overflow: hidden;
  background: var(--k-surface); color: var(--k-ink); font: inherit; text-align: left; box-shadow: none; cursor: pointer; }
.k-pcard-ph { position: relative; display: grid; place-items: center; width: 100%; aspect-ratio: 16 / 9; overflow: hidden; background: var(--k-surface-2); font-size: 64px; line-height: 1; }
.k-pcard-ph img, .k-pcard-ph canvas { position: absolute; top: 0; right: 0; bottom: 0; left: 0; width: 100%; height: 100%; object-fit: cover; }
.k-pcard-bd { display: flex; flex: 1 1 auto; align-items: flex-start; gap: var(--k-sp3); min-height: 72px; padding: var(--k-sp3) var(--k-sp2) var(--k-sp3) var(--k-sp4); box-sizing: border-box; }
/* (cards side by side are one height, the body filling the rest, its words from the top, so names and status lines line up
   across a row and the chevron sits by the name, not in the middle of a taller neighbour's body) */
.k-pcards { align-items: stretch; } .k-pcard-bd > .k-chev { align-self: flex-start; margin-top: 1px; }
/* no photo: a short strip of the art or emoji, not a photo-sized box (set by the app where it knows, and by the photo
   painter when a photo comes or goes; a class, not :has(), for WebViews before Chrome 105) */
.k-pcard.k-pcard-noph .k-pcard-ph { aspect-ratio: auto; height: 76px; padding-top: 0; font-size: 40px; }
.k-pcard:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }`;

  // ---------- Money (step 9): Siphon's month switcher (.k-month) and In / Spent / Net tiles with the change from last month
  // (.k-stats.k-money), Purchase + Sale in the page (.k-btns), the Latest list (kit rows with the amount at the end); below
  // them the bar chart (.k-chart: In and Spent per month of the year, a month's pair a button that picks it) and the
  // Breakdown (.k-breakdown: per category, In / Spent / Net). Siphon keeps its own chart and Breakdown in that place.
  const MONEY = `
.k-month { display: flex; align-items: center; justify-content: space-between; gap: var(--k-sp2); min-height: var(--k-tap); margin: 0 0 var(--k-sp3); }
.k-month-l, .k-month .k-month-l { flex: 1 1 auto; min-width: 0; margin: 0; padding: 0; border: 0; background: none; color: var(--k-title); text-align: center;
  font: var(--k-display-weight, 600) var(--k-fs-h)/1.25 var(--k-font-display); box-shadow: none; }
.k-month .k-hbtn { background: var(--k-surface-2); }
.k-month .k-hbtn:disabled { opacity: .35; }
.k-stats.k-money .k-stat { align-items: flex-start; justify-content: flex-start; min-height: 88px; padding: var(--k-sp3); text-align: left; }
.k-stats.k-money .k-stat-l { order: -1; font-size: calc(var(--k-fs-c) * var(--k-fitk, 1)); }
.k-stats.k-money .k-stat-n { font-size: calc(var(--k-fs-t) * var(--k-fitk, 1)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; overflow-wrap: normal; } .k-stats.k-money .k-stat-n.k-long { font-size: calc(var(--k-fs-h) * var(--k-fitk, 1)); } .k-stats.k-money .k-stat-n.k-longer { font-size: calc(var(--k-fs-b) * var(--k-fitk, 1)); }
.k-stat-s { display: block; max-width: 100%; font: 400 var(--k-fs-s)/1.3 var(--k-font-body); color: var(--k-muted); overflow-wrap: break-word; }
/* (cut-off text, test5000: an amount too wide for its third even at 70% (the phone's biggest text): the three one under the other) */
.k-stats.k-money.k-1up { grid-template-columns: minmax(0, 1fr); } .k-stats.k-money.k-1up .k-stat { min-height: 0; }
.k-btns { display: flex; flex-wrap: wrap; gap: var(--k-sp3); margin: 0 0 var(--k-sp2); } .k-btns > .k-btn { flex: 1 1 0; min-width: max-content; padding: 0 var(--k-sp3); } /* (at big text the two go one under the other) */
.k-more, button.k-more { display: block; min-height: var(--k-tap); margin: var(--k-sp2) auto 0; padding: 0 var(--k-sp4); border: 0; background: none; color: var(--k-accent); font: 600 var(--k-fs-b)/1 var(--k-font-body); box-shadow: none; cursor: pointer; }
.k-chart { margin: 0 0 var(--k-sp2); padding: var(--k-sp3) var(--k-sp3) var(--k-sp2); background: var(--k-surface); border: 1px solid var(--k-line); border-radius: var(--k-r2); }
.k-chart-top { font: 400 var(--k-fs-s)/1 var(--k-font-body); color: var(--k-muted); margin: 0 0 6px; min-height: 12px; }
.k-bars { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); align-items: end; gap: 2px; height: 148px; }
.k-bar-m, button.k-bar-m { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px; box-sizing: border-box; min-width: 0; height: 100%; min-height: var(--k-tap); margin: 0; padding: 0 0 2px;
  border: 1px solid transparent; border-radius: var(--k-r1); background: none; color: var(--k-muted); font: 600 var(--k-fs-s)/1 var(--k-font-body); box-shadow: none; cursor: pointer; }
.k-bar-m[aria-pressed="true"] { border-color: var(--k-accent); color: var(--k-ink); }
.k-bar-m:disabled { opacity: .35; cursor: default; }
.k-bar-pair { display: flex; align-items: flex-end; gap: 2px; height: 116px; }
.k-bar-pair i { display: block; width: 7px; min-height: 0; border-radius: 3px 3px 0 0; background: var(--k-ok); }
.k-bar-pair i + i { background: var(--k-late); }
.k-legend { display: flex; gap: var(--k-sp4); margin: var(--k-sp2) 0 0; font: 400 var(--k-fs-c)/1.2 var(--k-font-body); color: var(--k-muted); }
.k-legend i { display: inline-block; width: 10px; height: 10px; margin-right: 6px; border-radius: 2px; background: var(--k-ok); vertical-align: -1px; } .k-legend span + span i { background: var(--k-late); }
.k-breakdown { margin: 0 0 var(--k-sp2); }
.k-bd-row { display: grid; grid-template-columns: minmax(0, 1fr) repeat(3, minmax(4.2em, auto)); align-items: center; gap: var(--k-sp2); min-height: var(--k-tap); padding: var(--k-sp1) var(--k-sp4); box-sizing: border-box;
  font: 400 var(--k-fs-l)/1.25 var(--k-font-body); color: var(--k-ink); font-variant-numeric: tabular-nums; }
.k-bd-row + .k-bd-row { border-top: 1px solid var(--k-line); }
.k-bd-row > span:only-child { grid-column: 1 / -1; } /* ("Nothing Logged In December 2026" across the row, not squeezed into the name column) */
.k-bd-row.k-bd-h { min-height: 40px; color: var(--k-muted); font-size: var(--k-fs-c); font-weight: 600; }
.k-bd-row > span { text-align: right; white-space: nowrap; } .k-bd-row > span:first-child { text-align: left; white-space: normal; overflow-wrap: anywhere; }
.k-bd-row .in { color: var(--k-ok); } .k-bd-row .out { color: var(--k-late); }
/* (cut-off text, test5000: when the four columns don't fit (a 320-wide phone, big text, "−$12,345.67"), fitParts sets
   k-bd-stack: the name on its own line, then each amount with its column's name, wrapping as a whole) */
.k-breakdown.k-bd-stack .k-bd-row.k-bd-h { display: none; }
.k-breakdown.k-bd-stack .k-bd-row { display: flex; flex-wrap: wrap; column-gap: var(--k-sp3); row-gap: 2px; padding-top: var(--k-sp2); padding-bottom: var(--k-sp2); }
.k-breakdown.k-bd-stack .k-bd-row > span:first-child { flex: 0 0 100%; font-weight: 600; overflow-wrap: break-word; }
.k-breakdown.k-bd-stack .k-bd-row > span + span { text-align: left; }
.k-breakdown.k-bd-stack .k-bd-row > span:nth-child(2)::before { content: "In "; } .k-breakdown.k-bd-stack .k-bd-row > span:nth-child(3)::before { content: "Spent "; } .k-breakdown.k-bd-stack .k-bd-row > span:nth-child(4)::before { content: "Net "; }
.k-breakdown.k-bd-stack .k-bd-row > span + span::before { color: var(--k-muted); font-weight: 400; }`;


  // ---------- the detail page (step 10): a tank / animal / colony as a full page in every app: the kit's bar (back arrow, the
  // item's name, its share and menu buttons), a hero (.k-hero: the item's own photo or its emoji in a 64px box, the name in the
  // display font, size or species, a status line with a dot), quick actions as a compact grid of equal tiles, all on screen at 360px (.k-pills /
  // .k-pill), underline page tabs (.k-tabs, where the app has tabs), 2-up status tiles (.k-tiles / .k-tile), then sections
  // as kit headings and groups, facts as key / value rows (.k-kv). A photo the app shows wide sits above the hero (.k-hero-ph).
  const DETAIL = `
.k-full.k-detail > .k-sheet-head { padding-left: var(--k-sp2); gap: var(--k-sp1); margin-bottom: var(--k-sp3); } /* (a detail page drawn as a full-screen sheet: its back arrow where the bar's is) */
.k-full.k-detail > .k-sheet-head > .k-sheet-title { padding-left: var(--k-sp1); }
.k-hero-ph:empty { display: none; }
.k-hero-ph img { display: block; width: 100%; height: 100%; max-height: none; object-fit: cover; } /* (the item's photo fills one 16:9 box in every app) */
.k-hero-ph:not(:empty) + .k-hero .k-hero-av, .k-hero-ph:not(:empty) ~ .k-hero .k-hero-av { display: none; } /* (a wide photo above is the item's photo: no second small copy) */
.k-bar > .k-hbtn:first-child:not(.tonal) { margin-left: calc(-1 * var(--k-sp2)); } /* (a page's back arrow lines its icon up with the content) */
.k-hero-ph, div.k-hero-ph, span.k-hero-ph { display: block; box-sizing: border-box; width: auto; max-width: none; aspect-ratio: 16 / 9; max-height: 280px; margin: 0 0 var(--k-sp3); position: relative; border-radius: var(--k-r2); overflow: hidden; background: var(--k-surface-2); }
.k-hero, div.k-hero { display: flex; align-items: center; gap: var(--k-sp4); box-sizing: border-box; margin: 0; padding: var(--k-sp1) 0 var(--k-sp2); border: 0; background: none; text-align: left; } /* (the page above it gives 12px: every app's content starts 12 under its bar) */
.k-hero-av, .k-hero .k-hero-av { flex: none; display: grid; place-items: center; box-sizing: border-box; width: 64px; height: 64px; margin: 0; padding: 0; border-radius: var(--k-r2); overflow: hidden; -webkit-text-size-adjust: 100%; text-size-adjust: 100%;
  background: var(--k-surface-2); color: var(--k-accent); font-size: 36px; line-height: 1; position: relative; }
.k-hero-av img, .k-hero-av canvas { position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; display: block; border-radius: 0; margin: 0; }
.k-hero-av .k-svg { width: 32px; height: 32px; }
.k-hero-main, .k-hero .k-hero-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 0; }
.k-hero-t, .k-hero .k-hero-t, h1.k-hero-t, h2.k-hero-t { display: block; margin: 0; padding: 0; font: var(--k-display-weight, 600) var(--k-fs-t)/1.2 var(--k-font-display); color: var(--k-title); letter-spacing: 0; overflow-wrap: break-word; }
.k-hero-t:focus { outline: none; }
.k-hero .k-hero-t { position: absolute !important; width: 1px !important; height: 1px !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; clip-path: inset(50%) !important; white-space: nowrap !important; } /* (the bar above already shows the name: one copy on screen; a screen reader still reads Siphon's h1) */
.k-hero-sub, .k-hero .k-hero-sub { display: block; margin: 0; font: 400 var(--k-fs-l)/1.35 var(--k-font-body); color: var(--k-muted); overflow-wrap: anywhere; }
.k-hero-st, .k-hero .k-hero-st { display: flex; align-items: baseline; gap: 0; margin: 0; font: 600 var(--k-fs-l)/1.35 var(--k-font-body); color: var(--k-muted); overflow-wrap: anywhere; }
.k-hero-st .k-dot { flex: none; align-self: center; }
.k-hero-st.ok { color: var(--k-ok); } .k-hero-st.warn { color: var(--k-warn); } .k-hero-st.late { color: var(--k-late); }
/* quick actions: a compact grid of equal tiles (icon over the word), every one on screen at 360px (no sideways scroll hiding
   any; 5 across at 360 and 412, more on a wide screen; with the phone's big text kitify widens them: --k-pillmin) */
.k-pills, div.k-pills.k-pills { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--k-pillmin, 58px), 1fr)); gap: var(--k-sp2); box-sizing: border-box; margin: var(--k-sp2) 0 var(--k-sp1); padding: var(--k-sp1) 0; overflow: visible; background: none; border: 0; }
.k-pill, button.k-pill, .k-pills > button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--k-sp1); box-sizing: border-box; width: auto; min-width: 0; min-height: 64px; height: auto; margin: 0;
  padding: var(--k-sp2) 2px; border: 1px solid var(--k-line); border-radius: var(--k-r2); background: transparent; color: var(--k-ink); font: 600 var(--k-fs-c)/1.2 var(--k-font-body); text-align: center; white-space: normal; overflow-wrap: normal; word-break: normal;
  box-shadow: none; cursor: pointer; filter: none; }
.k-pill.on, .k-pills > button.on, .k-pill[aria-pressed="true"] { background: var(--k-accent-soft); border-color: var(--k-accent); }
.k-pill:disabled { opacity: .5; }
.k-pill .k-svg, .k-pill svg { width: 20px; height: 20px; flex: none; color: var(--k-accent); }
.k-pill:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }
.k-tabs, div.k-tabs { display: flex; flex-wrap: wrap; gap: 0; box-sizing: border-box; margin: var(--k-sp2) calc(-1 * var(--k-sp4)) var(--k-sp3); padding: 0 var(--k-sp2); overflow: visible;
  background: var(--k-bg); border: 0; border-bottom: 1px solid var(--k-line); border-radius: 0; }
/* (big text: a second row of tabs, never a row that scrolls sideways or a tab cut at the edge) */
.k-tabs > button, .k-tabs > [role="tab"] { flex: 1 0 auto; position: relative; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; min-width: var(--k-tap); min-height: var(--k-tap); margin: 0; padding: 0 var(--k-sp3);
  border: 0; border-radius: 0; background: transparent; color: var(--k-muted); font: 600 var(--k-fs-l)/1.2 var(--k-font-body); white-space: nowrap; box-shadow: none; cursor: pointer; }
.k-tabs, div.k-tabs { position: sticky; top: var(--k-tbh, calc(var(--k-barh) + var(--k-it))); z-index: 5; background: var(--k-bg); } /* (they stay under the bar while the page scrolls, as Siphon's always did; --k-tbh: the bar's height when big text wraps its title, Siphon's tank page) */
.k-tabs > [aria-selected="true"] { color: var(--k-accent); background: transparent; }
.k-tabs > [aria-selected="true"]::after { content: ""; position: absolute; left: var(--k-sp3); right: var(--k-sp3); bottom: 0; height: 3px; border-radius: 3px 3px 0 0; background: var(--k-accent); }
@media (max-width: 440px) { .k-tabs > button, .k-tabs > [role="tab"] { padding-left: 6px; padding-right: 6px; } .k-tabs > [aria-selected="true"]::after { left: 6px; right: 6px; } } /* (a phone: five tabs stay on one row with a wider font; big text still gets a second row) */
.k-tabs > button:focus-visible { outline: 2px solid var(--k-accent); outline-offset: -4px; }
.k-tiles, div.k-tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--k-sp2); margin: 0 0 var(--k-sp3); padding: 0; }
.k-tile, div.k-tile { display: flex; flex-direction: column; gap: 2px; box-sizing: border-box; min-width: 0; min-height: 88px; margin: 0; padding: var(--k-sp3); background: var(--k-surface); border: 1px solid var(--k-line); border-radius: var(--k-r2); }
.k-tile-l, .k-tile .k-tile-l { display: flex; align-items: center; gap: 6px; font: 400 var(--k-fs-c)/1.3 var(--k-font-body); color: var(--k-muted); margin: 0; }
.k-tile-l .k-svg, .k-tile-l svg { width: 16px; height: 16px; color: var(--k-accent); flex: none; }
.k-tile-v, .k-tile .k-tile-v { display: block; margin: 0; font: var(--k-display-weight, 600) calc(var(--k-fs-h) * var(--k-fitk, 1))/1.2 var(--k-font-display); color: var(--k-ink); overflow-wrap: break-word; }
.k-tile.warn .k-tile-v, .k-tile-v.warn { color: var(--k-warn); } .k-tile.late .k-tile-v, .k-tile-v.late { color: var(--k-late); } .k-tile.ok .k-tile-v, .k-tile-v.ok { color: var(--k-ok); }
.k-tile-s, .k-tile .k-tile-s { display: block; margin: 0; font: 400 var(--k-fs-c)/1.3 var(--k-font-body); color: var(--k-muted); overflow-wrap: break-word; }
/* a tile that does something (APPKIT.tiles with act): the same look as a button, 44px+ (it is 88px), and a pressed state */
button.k-tile { width: 100%; align-items: stretch; text-align: left; font: inherit; color: inherit; cursor: pointer; appearance: none; -webkit-appearance: none; -webkit-tap-highlight-color: transparent; box-shadow: none; transition: background-color .12s ease, transform .12s ease; }
button.k-tile:active { background: var(--k-surface-2); transform: scale(.98); }
button.k-tile:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }
.k-kv, div.k-kv, .k-group > .k-kv { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 2px var(--k-sp3); box-sizing: border-box; min-height: var(--k-tap); margin: 0; padding: var(--k-sp3) var(--k-sp4);
  border: 0; background: none; font: 400 var(--k-fs-b)/1.35 var(--k-font-body); color: var(--k-ink); }
.k-group > .k-kv + .k-kv, .k-group > .k-kv + *, .k-group > * + .k-kv { border-top: 1px solid var(--k-line); }
/* (cut-off text, test5000: the fact and its value never split a word, "Axolot / l" at big text: each takes at least its longest
   word and the value goes under the fact, to the right, when both don't fit on one line) */
.k-kv > :first-child { flex: 1 1 min-content; min-width: 0; color: var(--k-muted); font-weight: 400; text-align: left; overflow-wrap: break-word; }
.k-kv > :last-child:not(:first-child) { flex: 1 1 min-content; min-width: 0; max-width: 100%; margin-left: auto; color: var(--k-ink); font-weight: 600; text-align: right; overflow-wrap: break-word; }
.k-kv .muted, .k-kv small { font-weight: 400; color: var(--k-muted); }
.k-dfoot, div.k-dfoot { display: flex; flex-wrap: wrap; gap: var(--k-sp2); margin: var(--k-sp4) 0 var(--k-sp2); }`;

  // ---------- empty states (step 11): Corkbark's pattern in every app, for every empty list and page: one card (.k-empty) with a
  // 72px picture (the app's icon on a first run, else the page's emoji or line icon), a one-line title in the display font (18),
  // one line of help, one primary pill, an optional tonal second and quiet text links under them.
  const EMPTY = `
.k-empty, div.k-empty { display: flex; flex-direction: column; align-items: center; gap: var(--k-sp2); box-sizing: border-box; width: auto; max-width: 560px; margin: var(--k-sp3) auto; padding: var(--k-sp5) var(--k-sp4);
  background: var(--k-surface); border: 1px solid var(--k-line); border-radius: var(--k-r2); color: var(--k-ink); text-align: center; box-shadow: none; }
.k-empty-pic, .k-empty .k-empty-pic { display: grid; place-items: center; box-sizing: border-box; width: 72px; height: 72px; margin: 0 0 var(--k-sp2); padding: 0; border-radius: 18px; overflow: hidden; -webkit-text-size-adjust: 100%; text-size-adjust: 100%;
  background: var(--k-surface-2); color: var(--k-accent); font-size: 40px; line-height: 1; box-shadow: none; filter: none; }
.k-empty-pic img { width: 100%; height: 100%; object-fit: cover; display: block; margin: 0; border-radius: 0; box-shadow: none; }
.k-empty-pic .k-svg, .k-empty-pic svg { width: 36px; height: 36px; }
.k-empty-pic.k-logo { background: none; box-shadow: 0 8px 24px rgba(0,0,0,.5); } .k-empty-pic.k-logo > img, .k-empty-pic.k-logo > svg { width: 100%; height: 100%; } /* (a first run: the app's own icon) */
.k-empty-t, .k-empty .k-empty-t, h2.k-empty-t, h3.k-empty-t { display: block; margin: 0; padding: 0; font: var(--k-display-weight, 600) var(--k-fs-h)/1.3 var(--k-font-display); color: var(--k-title); letter-spacing: 0; text-transform: none; }
.k-empty-p, .k-empty .k-empty-p, p.k-empty-p { display: block; max-width: 34em; margin: 0; padding: 0; font: 400 var(--k-fs-b)/1.45 var(--k-font-body); color: var(--k-muted); }
.k-empty-acts, .k-empty .k-empty-acts { display: flex; flex-direction: column; align-items: stretch; gap: var(--k-sp2); box-sizing: border-box; width: 100%; max-width: 360px; margin: var(--k-sp3) 0 0; }
.k-empty-acts > .k-btn, .k-empty-acts > button { width: 100%; margin: 0; }
.k-empty-acts > .k-btn.text, .k-empty-acts > button.k-btn.text { min-height: var(--k-tap); }`;

  // a long form's sections (Siphon's Add / Edit Tank: Basics, Schedules...): a card per section that opens and closes on
  // its heading, the chevron on the right. Used where a form has more than about 8 fields; a short form stays flat.
  const FSECT = `
details.k-fsect { display: block; box-sizing: border-box; margin: var(--k-sp3) 0 0; padding: 0 var(--k-sp3) var(--k-sp1); background: var(--k-surface); border: 0; border-radius: var(--k-r2); }
details.k-fsect > summary { display: flex; align-items: center; gap: var(--k-sp2); min-height: 56px; margin: 0; padding: 0; list-style: none; cursor: pointer; font: 600 var(--k-fs-b)/1.3 var(--k-font-body); color: var(--k-ink); }
details.k-fsect > summary::-webkit-details-marker { display: none; }
details.k-fsect > summary::after { content: ""; flex: none; width: 9px; height: 9px; margin: 0 8px 0 auto; border-right: 2px solid var(--k-muted); border-bottom: 2px solid var(--k-muted); transform: rotate(45deg); transition: transform .15s; }
details.k-fsect[open] > summary::after { transform: rotate(-135deg); }
details.k-fsect[open] > summary { border-bottom: 1px solid var(--k-line); margin-bottom: var(--k-sp2); }
details.k-fsect > summary > * { margin: 0; padding: 0; border: 0; font: inherit; color: inherit; text-transform: none; letter-spacing: 0; }
details.k-fsect > summary .k-fsect-sub, details.k-fsect > summary > * > span { font-weight: 400; font-size: var(--k-fs-c); color: var(--k-muted); margin-left: 6px; }
details.k-fsect > summary:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; border-radius: 8px; }
.k-sheet-title:focus, .k-sheet-title:focus-visible, .k-sect:focus, .k-sect:focus-visible { outline: none; box-shadow: none; } /* (a heading the app moves focus to: no ring, as the kit's bar title) */
.k-btn.k-wrap, button.k-btn.k-wrap { height: auto; min-height: var(--k-tap); white-space: normal; overflow-wrap: anywhere; text-overflow: clip; overflow: visible; flex-wrap: wrap; padding-top: 10px; padding-bottom: 10px; line-height: 1.3; }
/* the Pro hero card at the top of More (Siphon's, in all three): a big rounded card, a gold star tile, the name and one line */
.k-prohero, button.k-prohero, .k-group > .k-prohero { display: flex; align-items: center; gap: 16px; width: 100%; box-sizing: border-box; margin: var(--k-sp2) 0 var(--k-sp3); padding: 16px 12px 16px 16px; min-height: 88px; border: 0; border-radius: 28px; background: linear-gradient(135deg, var(--k-surface-3), var(--k-surface)); color: var(--k-ink); text-align: left; box-shadow: none; }
.k-prohero .k-row-av, .k-prohero .c { flex: none; display: grid; place-items: center; width: 56px; height: 56px; border-radius: 16px; background: var(--k-warn); color: var(--k-bg); }
.k-prohero .k-row-av svg, .k-prohero .c svg { width: 28px; height: 28px; color: var(--k-bg); }
.k-group.k-prohost { background: none; border: 0; overflow: visible; } .k-prohost > .k-prohero { margin: var(--k-sp2) 0 var(--k-sp3); }
.k-bi { display: inline-flex; align-items: center; margin-right: 6px; vertical-align: -4px; } .k-bi .k-svg { width: 20px; height: 20px; } .k-btn .k-bi, .k-chip .k-bi, .k-pill .k-bi { margin-right: 0; }`;
  // ---------- a quick action's pop-up menu (R12, Dec 29 2026): one tile per job; a job with presets (Water Change 10 / 30 /
  // 50%, Top Off amounts, each saved dose, Fed / Refused) opens a small menu anchored to its tile, and one tap on a choice
  // does what its own button did (most save at once with the usual Undo toast). The choices ARE the app's own buttons, moved
  // into the menu, so their handlers stay theirs. Below the tile, above it when there's no room; over + Log; closes on a tap
  // outside (that tap does nothing else), Escape or a scroll; role="menu", the first choice focused, arrows move.
  // At most 6 tiles, 3 across (.k-q6): the app puts "More" last when there are more jobs.
  const QMENU = `
.k-pills.k-q6, div.k-pills.k-pills.k-q6 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.k-pills.k-q6.k-q6-2, div.k-pills.k-pills.k-q6.k-q6-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.k-qopen .k-qchev { display: inline-flex; margin: 0 0 0 2px; vertical-align: -3px; } .k-qopen .k-qchev .k-svg, .k-qopen .k-qchev svg { width: 14px; height: 14px; color: var(--k-muted); }
.k-qopen.acc .k-qchev .k-svg, .k-qopen.acc .k-qchev svg { color: currentColor; } /* (on a filled accent button the muted gray all but vanished: Corkbark's Today "Fed") */
.k-qopen[aria-expanded="true"] { background: var(--k-accent-soft); border-color: var(--k-accent); }
.k-qmenu { position: fixed; z-index: 2147483000; top: 0; left: 0; box-sizing: border-box; min-width: 220px; max-width: calc(100vw - 24px); max-height: 70vh; overflow-y: auto; margin: 0; padding: var(--k-sp2) 0;
  border: 1px solid var(--k-line); border-radius: var(--k-r2); background: var(--k-surface-3); color: var(--k-ink); box-shadow: 0 10px 28px rgba(0,0,0,.55); }
.k-qmenu[hidden] { display: none !important; }
.k-qmenu > button, .k-qmenu > [role="menuitem"] { display: flex; flex-direction: row; align-items: center; justify-content: flex-start; gap: var(--k-sp3); box-sizing: border-box; width: 100%; min-width: 0; min-height: 48px; height: auto;
  margin: 0; padding: 10px 16px; border: 0; border-radius: 0; background: transparent; color: inherit; font: 500 var(--k-fs-b)/1.3 var(--k-font-body); text-align: left; white-space: normal; box-shadow: none; filter: none; cursor: pointer; }
.k-qmenu > button:active, .k-qmenu > button:hover, .k-qmenu > button:focus-visible { background: var(--k-surface-2); outline: none; }
.k-qmenu > button:disabled { opacity: .5; }
.k-qmenu > button .k-svg, .k-qmenu > button svg { width: 20px; height: 20px; flex: none; color: var(--k-accent); }
.k-qmenu > .k-qother { border-top: 1px solid var(--k-line); }`;
  // ---------- reduced motion (accessibility audit, Dec 30 2026; test5652): with the phone's Remove Animations / Reduce Motion
  // on, the kit's parts change at once (no press or chevron animation). Each card keeps its own rule for its own animations.
  const MOTION = `
@media (prefers-reduced-motion: reduce) { [class*="k-"], [class*="k-"]::before, [class*="k-"]::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; } }`;
  const css = FIXED + TOAST + BTN + BAR + NAV + ROWS + SHEET + LIST + MONEY + DETAIL + EMPTY + FSECT + QMENU + MOTION;

  // ---------- line icons (24 × 24, stroked in currentColor) ----------
  const P = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.4-4.4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    dots: '<circle cx="12" cy="5.5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="18.5" r="1.2"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    del: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
    today: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 9.5h16M8.5 3v4M15.5 3v4"/><path d="M8.5 14.5l2.2 2.2 4.6-4.6"/>',
    log: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    money: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><path d="M16 14.5h2"/>',
    more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    tank: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10.5c2.2 1 4 1 6 0s3.8-1 6 0 3.8 1 6 0"/><path d="M8 19v-3.5M12 19v-5M16 19v-2.5"/>',
    lizard: '<ellipse cx="12" cy="5.2" rx="2.2" ry="2.4"/><path d="M12 7.6c-1.8 0-2.6 1.6-2.6 4s.8 4.6 2.6 4.6 2.6-2.2 2.6-4.6-.8-4-2.6-4z"/><path d="M12 16.2c0 2.6 1.2 3.8 3 4.3"/><path d="M9.7 9.6 6.5 8.4 5.6 6.5M14.3 9.6l3.2-1.2.9-1.9M9.8 14.4l-3 1.4-.6 2M14.2 14.4l3 1.4.6 2"/>',
    isopod: '<ellipse cx="12" cy="12.5" rx="5.6" ry="7.5"/><path d="M6.6 10h10.8M6.4 13h11.2M6.8 16h10.4M10 5.4 8.2 3M14 5.4 15.8 3"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
    drop: '<path d="M12 3.2c3.6 4.3 6 7.7 6 10.6a6 6 0 0 1-12 0c0-2.9 2.4-6.3 6-10.6z"/>',
    print: '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14.5h10V21H7z"/>',
    share: '<circle cx="17.5" cy="5.5" r="2.5"/><circle cx="6.5" cy="12" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="M8.7 10.8l6.6-4M8.7 13.2l6.6 4"/>',
    camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>',
    chev: '<path d="M9.5 6l6 6-6 6"/>',
    chevd: '<path d="M6 9.5l6 6 6-6"/>',
    bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
    next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    food: '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z"/><path d="M9 4.5c-.8 1 .8 1.8 0 3M13 4.5c-.8 1 .8 1.8 0 3"/>',
    scale: '<path d="M12 4v16M8 20h8M5 7h14"/><path d="M5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7l-2.5 6a2.5 2.5 0 0 0 5 0z"/>',
    thermo: '<path d="M10 4.5a2 2 0 0 1 4 0V14a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>',
    leaf: '<path d="M5 19.5C5 11 10 5 20 4.5 20 14.5 14 19.5 5.5 19.5"/><path d="M5 19.5l8-8"/>',
    flask: '<path d="M9 3h6M10 3v6.2L4.8 18a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9.2V3"/><path d="M7.2 15h9.6"/>',
    wrench: '<path d="M15 3.5a4.5 4.5 0 0 0-4.3 5.9L3.8 16.3a1.9 1.9 0 0 0 2.7 2.7l6.9-6.9A4.5 4.5 0 0 0 19.3 8l-2.6 2.6-2.4-.5-.5-2.4L16.4 5A4.5 4.5 0 0 0 15 3.5z"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.5h.01"/>',
    note: '<path d="M6 3.5h9l4 4V20.5H6z"/><path d="M14.5 3.5v4.5H19M9 12h7M9 16h5"/>',
    shed: '<path d="M6 19c0-3 2.5-4 5-4s5-1 5-4-2.5-4-5-4-3.5-1.5-3.5-3"/><path d="M18 19c-1.5 0-2.5-1-2.5-2"/>',
    health: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/><path d="M8.5 12h2l1-2 1.5 4 1-2h1.5"/>',
    egg: '<path d="M12 3.5c3.6 0 6.5 5.4 6.5 9.6a6.5 6.5 0 0 1-13 0c0-4.2 2.9-9.6 6.5-9.6z"/>',
    box: '<path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9"/>',
    split: '<path d="M12 20v-6M12 14 6 8M12 14l6-6M6 4v4h4M18 4v4h-4"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
    bottle: '<path d="M10 3h4v3h-4zM9 6h6l1 3v10.5a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 8 19.5V9z"/><path d="M8 13h8"/>',
    archive: '<rect x="3.5" y="4.5" width="17" height="4" rx="1"/><path d="M5 8.5v10a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-10M10 12.5h4"/>',
    book: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13"/>',
    clipboard: '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h3"/>',
    tag: '<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8L21 12l-8.5 8.5z"/><circle cx="8.5" cy="8.5" r="1.5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    cloud: '<path d="M7 18.5a4 4 0 0 1-.6-8A5.5 5.5 0 0 1 17 9a4.5 4.5 0 0 1 .5 9.5z"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/>',
    folder: '<path d="M3.5 6.5a1 1 0 0 1 1-1h5l2 2.5h8a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    sparkle: '<path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z"/><path d="M18.5 16v4M16.5 18h4"/>',
    scissors: '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.6 8.5 20 17M8.6 15.5 20 7"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h.01M15.5 18h.01"/>',
    chart: '<path d="M4 19.5h16M6 15l4-4.5 3.5 3 5-6.5"/>',
    refuse: '<circle cx="12" cy="12" r="8"/><path d="M6.4 6.4l11.2 11.2"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    mist: '<path d="M8 10h7v10.5H8zM10 10V7h3v3M13 8.5h3"/><path d="M18.5 5.5h.01M20.5 8h.01M18.5 10.5h.01"/>',
    bone: '<g transform="rotate(-45 12 12)"><path d="M8 10.5h8M8 13.5h8M8 10.5A2 2 0 1 0 5.5 12a2 2 0 1 0 2.5 1.5M16 10.5a2 2 0 1 1 2.5 1.5 2 2 0 1 1-2.5 1.5"/></g>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><rect x="3.5" y="4.5" width="3" height="3" rx=".8"/><rect x="3.5" y="10.5" width="3" height="3" rx=".8"/><rect x="3.5" y="16.5" width="3" height="3" rx=".8"/>',
  };
  const icon = (name, size = 24) => P[name] ? `<svg class="k-svg" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[name]}</svg>` : "";

  // ---------- mount ----------
  const done = new WeakSet();
  const shadows = []; // (the card shadow roots mounted, for the popup helpers below: no walk over the whole page)
  let sheet = null;
  // Big text (the phone's font size at 150% or more; the WebView scales every font size, so an element's own 16px reads 24px
  // or more): data-k-bigtext on el (a card's host, or the page's <html>), and the floating + Log shows only its icon (s-shrimp
  // at 200%: the label covered values; test5932). Read again a moment later and on resize (the size can land after the first draw).
  function bigText(el) {
    if (!el || !el.toggleAttribute) return false;
    let big = false; try { big = parseFloat(W.getComputedStyle(el).fontSize) >= 24; } catch (e) { big = false; }
    if (el.hasAttribute("data-k-bigtext") !== big) el.toggleAttribute("data-k-bigtext", big);
    return big;
  }
  function bigWatch(el) {
    const go = () => bigText(el);
    go(); [400, 2000].forEach((ms) => W.setTimeout(go, ms));
    try { W.addEventListener("resize", go); } catch (e) { /* no window events */ }
  }
  function mount(root) {
    root = root || W.document;
    if (!root || done.has(root)) return false;
    done.add(root);
    try { bigWatch(root.host || root.documentElement); } catch (e) { /* not a page */ }
    if (root.host) shadows.push(root);
    try {
      if (!sheet) { sheet = new W.CSSStyleSheet(); sheet.replaceSync(css); }
      if (!("adoptedStyleSheets" in root)) throw new Error("no adoptedStyleSheets");
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    } catch (e) {
      // an older WebView: a <style> tag (in a document's head, or at the end of a shadow root)
      const st = W.document.createElement("style"); st.setAttribute("data-appkit", ""); st.textContent = css;
      const host = root.head || root; host.appendChild(st);
      // (a card redraws with shadowRoot.innerHTML, which takes the <style> out with everything else: put it back at the
      // end each time, before the page is painted; iOS 16.0-16.3, R11 blocker 2)
      if (!root.head && W.MutationObserver) new W.MutationObserver(() => { if (st.parentNode !== host) host.appendChild(st); }).observe(host, { childList: true });
    }
    return true;
  }
  const mounted = (root) => done.has(root || W.document);

  // the log rows the cards draw (shared.js _lineBtns: <button class="del" data-editlog>✏️ and data-del>✕): Edit and Delete as
  // the kit's quiet round icon buttons (a delete waiting for its second tap keeps its words). A string in, a string out, the
  // same every time (Siphon's quick redraw compares pages as strings).
  function lineBtns(html) {
    return String(html)
      .replace(/<button class="del" (data-editlog="[^"]*"[^>]*)>✏️<\/button>/g, (m, rest) => `<button class="k-ibtn del" ${rest}>${icon("edit", 20)}</button>`)
      .replace(/<button class="del ?" (data-del="[^"]*"[^>]*)>✕<\/button>/g, (m, rest) => `<button class="k-ibtn del" ${rest}>${icon("del", 20)}</button>`);
  }

  // a log line the cards draw (shared.js _logList: <div class="logline"><div><div>Dec 20 · Cory Tank · Dose · Ich Medicine</div>
  // [note]</div><span class="lbtns">✏️ ✕</span></div>) as a kit row: an icon, "Cory Tank · Dose" over "Ich Medicine · 5 mL",
  // then Edit and Delete (the " · " between them stays for a screen reader). The date goes (the day heading above says it). Anything else (an entry being edited) is left alone.
  // A string in, a string out, the same every time.
  const DAYLIKE = /^(Today|Yesterday|Undated|[A-Z][a-z]{2} \d{1,2}(, \d{4})?|\d{4}-\d{2}-\d{2})$/;
  function logRow(html, iconHtml = "") {
    const m = /^\s*<div class="logline( two)?">([\s\S]*?)<span class="lbtns">([\s\S]*)<\/span><\/div>\s*$/.exec(String(html));
    if (!m) return String(html);
    let body = m[2].trim(), note = "";
    const nm = /^<div><div>([\s\S]*?)<\/div>(?:<div class="muted small">([\s\S]*?)<\/div>)?<\/div>$/.exec(body);
    if (!nm) return `<div class="logline k-row">${iconHtml ? `<span class="k-row-av" aria-hidden="true">${iconHtml}</span>` : ""}<div class="k-row-main">${body}</div><span class="lbtns k-row-end">${lineBtns(m[3])}</span></div>`;
    const parts = nm[1].split(" · ");
    if (parts.length > 1 && DAYLIKE.test(parts[0].replace(/<[^>]*>/g, "").trim())) parts.shift();
    note = nm[2] || "";
    const title = parts.slice(0, Math.min(2, parts.length)).join(" · "), sub = parts.slice(2).join(" · ");
    return `<div class="logline k-row">${iconHtml ? `<span class="k-row-av" aria-hidden="true">${iconHtml}</span>` : ""}<div class="k-row-main"><span class="k-row-t">${title}</span>${sub ? `<span class="k-vh"> · </span><span class="k-row-sub">${sub}</span>` : ""}${note ? `<span class="k-row-sub">${note}</span>` : ""}</div><span class="lbtns k-row-end">${lineBtns(m[3])}</span></div>`;
  }
  // the buttons of an app's chip rows (<div class="fchips">, a list of class names) as kit chips: class k-chip added (and k-chips
  // on the row). A string in, a string out, the same every time.
  function chips(html, rows = ["fchips"]) {
    const re = new RegExp(`(<div class="((?:${rows.join("|")})\\b[^"]*)"([^>]*)>)([\\s\\S]*?)(</div>)`, "g");
    return String(html).replace(re, (m, open, cls, rest, inner, close) => `<div class="${/\bk-chips\b/.test(cls) ? cls : `${cls} k-chips`}"${rest}>${inner.replace(/<button\b([^>]*)>/g, (b, at) => (/\bk-chip\b/.test(at) ? b : /\bclass="/.test(at) ? `<button${at.replace(/\bclass="/, 'class="k-chip ')}>` : `<button class="k-chip"${at}>`))}${close}`);
  }
  // a chip's face: its words and a quiet count ("All 6")
  const chipN = (words, n) => `${words}${n != null && n !== "" ? ` <span class="k-chip-n">${n}</span>` : ""}`;

  // the List / Photo Cards switch: two 48px halves (a list icon, a grid icon), the one showing pressed; data-kview="list" / "cards"
  const viewSwitch = (on, label = "Show As") => `<div class="k-view" role="group" aria-label="${q(label)}"><button type="button" data-kview="list" aria-pressed="${on !== "cards"}" aria-label="List">${icon("list", 20)}</button><button type="button" data-kview="cards" aria-pressed="${on === "cards"}" aria-label="Photo Cards">${icon("grid", 20)}</button></div>`;
  // a remembered per-app choice (localStorage), read and saved without ever throwing
  const pref = (key, val) => { try { if (val === undefined) return W.localStorage.getItem(key); W.localStorage.setItem(key, val); return val; } catch (e) { return null; } };
  // the 4-up (or 3-up) stat strip: [[number, label, cls]...]; as a button when attrs are given (Corkbark's goes to Today)
  const stats = (items, attrs = "") => { const inner = items.map(([n, l, c]) => `<span class="k-stat"><span class="k-stat-n${c ? ` ${c}` : ""}">${n}</span><span class="k-stat-l">${l}</span></span>`).join(""); return attrs ? `<button type="button" class="k-stats${items.length === 3 ? " k-3" : ""}" ${attrs}>${inner}</button>` : `<div class="k-stats${items.length === 3 ? " k-3" : ""}">${inner}</div>`; };

  // ---------- Money's numbers and parts (step 9), for an app with no money model of its own to draw them (Corkbark,
  // Leaflitter): entries are [{ date: "YYYY-MM-DD", amt, in: true for money in, cat, title, sub, icon, attrs }]
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const ymAdd = (ym, n) => { const [y, m] = ym.split("-").map(Number), d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
  const usd = (v) => { const a = Math.abs(+v || 0), c = Math.round(a * 100) % 100 !== 0; return `$${a.toLocaleString("en-US", { minimumFractionDigits: c ? 2 : 0, maximumFractionDigits: 2 })}`; };
  const signed = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${usd(v)}`;
  // the Money tiles: whole dollars, so "$729.60" and "−$39.60" fit a third of a phone (the rows keep the cents), and a
  // long one ("$12,345") a size smaller instead of cut off with "…"
  const tileUsd = (v) => usd(Math.round(+v || 0)), tileSigned = (v) => { const r = Math.round(+v || 0); return `${r > 0 ? "+" : r < 0 ? "−" : ""}${usd(r)}`; };
  const tileFit = (s) => (String(s).length > 7 ? " k-long k-longer" : String(s).length > 5 ? " k-long" : "");
  function sums(entries, ym) {
    // (R11: a trade (trade: true) is counted as a Trade, not a Sale; a sale's fee (fee: true) isn't a Purchase, as See All Money)
    const o = { in: 0, spent: 0, nIn: 0, nOut: 0, nTr: 0, nFee: 0, nRef: 0 };
    for (const e of entries) if (String(e.date || "").slice(0, 7) === ym) { if (e.in) { o.in += +e.amt || 0; if (e.trade) o.nTr++; else o.nIn++; } else { o.spent += +e.amt || 0; if (e.fee) o.nFee++; else if (e.refund) o.nRef++; else o.nOut++; } } // (a refund, refund: true, isn't a Purchase: Duet E19 #9)
    o.in = Math.round(o.in * 100) / 100; o.spent = Math.round(o.spent * 100) / 100; o.net = Math.round((o.in - o.spent) * 100) / 100;
    return o;
  }
  // a change against last month: "↑ 20% vs Nov", "↓ $12 vs Nov", or a plain line when there's nothing to compare
  function vs(cur, prev, prevYm, kind, fallback) {
    const mon = MONTHS[+prevYm.slice(5) - 1].slice(0, 3);
    if (!prev.nIn && !prev.nOut && !prev.nTr && !prev.nFee && !prev.nRef) return fallback;
    // nothing logged this month yet (the morning of the 1st): its plain line, never "↓ 100% vs Dec" against a whole month (E2 #6)
    if (!cur.nIn && !cur.nOut && !cur.nTr && !cur.nFee && !cur.nRef) return fallback;
    const c = cur[kind], p = prev[kind], d = Math.round((c - p) * 100) / 100;
    if (!d) return `Same As ${mon}`;
    const arrow = d > 0 ? "↑" : "↓";
    return kind !== "net" && p > 0 ? `${arrow} ${Math.round(Math.abs(d) / p * 100)}% vs ${mon}` : `${arrow} ${usd(d)} vs ${mon}`;
  }
  const moneyLabel = (ym) => `${MONTHS[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`;
  // the switcher: ← December 2026 → (no step past this month, nor back past the first month with money in it: first is that
  // "YYYY-MM" or the entries to find it in; none logged: this month)
  const firstYm = (first, today) => {
    if (Array.isArray(first)) { let lo = ""; for (const e of first) { const m = String((e && e.date) || "").slice(0, 7); if (/^\d{4}-\d{2}$/.test(m) && (!lo || m < lo)) lo = m; } first = lo; }
    const now = String(today).slice(0, 7); return /^\d{4}-\d{2}$/.test(first || "") && first < now ? first : now;
  };
  const monthNav = (ym, today, first) => `<div class="k-month" role="group" aria-label="Month"><button type="button" class="k-hbtn tonal" data-kmonth="${ymAdd(ym, -1)}" aria-label="Previous Month" ${first !== undefined && ym <= firstYm(first, today) ? "disabled" : ""}>${icon("back")}</button><span class="k-month-l" role="heading" aria-level="2">${moneyLabel(ym)}</span><button type="button" class="k-hbtn tonal" data-kmonth="${ymAdd(ym, 1)}" aria-label="Next Month" ${ym >= String(today).slice(0, 7) ? "disabled" : ""}>${icon("next")}</button></div>`;
  // (today: YYYY-MM-DD, else the phone's own date; a past month's Net plain line is its own name, never "This Month": E15 #5)
  function moneyTiles(entries, ym, today) {
    const nowYm = /^\d{4}-\d{2}/.test(String(today || "")) ? String(today).slice(0, 7) : (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; })();
    const c = sums(entries, ym), pYm = ymAdd(ym, -1), p = sums(entries, pYm), q = (n, a, b) => `${n} ${n === 1 ? a : b}`;
    const both = (...x) => x.filter(Boolean).join(" · ");
    const inN = both(c.nIn ? q(c.nIn, "Sale", "Sales") : "", c.nTr ? q(c.nTr, "Trade", "Trades") : ""), outN = both(c.nOut ? q(c.nOut, "Purchase", "Purchases") : "", c.nFee ? q(c.nFee, "Fee", "Fees") : "", c.nRef ? q(c.nRef, "Refund", "Refunds") : "");
    return `<div class="k-stats k-3 k-money">`
      + `<div class="k-stat"><span class="k-stat-n${c.in ? " ok" : ""}${tileFit(tileUsd(c.in))}">${tileUsd(c.in)}</span><span class="k-stat-l">In</span><span class="k-stat-s">${vs(c, p, pYm, "in", inN || "Nothing Sold")}</span></div>`
      + `<div class="k-stat"><span class="k-stat-n${tileFit(tileUsd(c.spent))}">${tileUsd(c.spent)}</span><span class="k-stat-l">Spent</span><span class="k-stat-s">${vs(c, p, pYm, "spent", outN || "Nothing Bought")}</span></div>`
      + `<div class="k-stat"><span class="k-stat-n${Math.round(c.net) > 0 ? " ok" : Math.round(c.net) < 0 ? " late" : ""}${tileFit(tileSigned(c.net))}">${tileSigned(c.net)}</span><span class="k-stat-l">Net</span><span class="k-stat-s">${vs(c, p, pYm, "net", ym === nowYm ? "This Month" : moneyLabel(ym))}</span></div></div>`;
  }
  // Latest: the month's newest entries as kit rows (the amount at the end, green in, red out)
  const latestRows = (list) => list.map((e) => `<${e.attrs ? `button type="button" ${e.attrs}` : "div"} class="k-row${e.cls ? ` ${e.cls}` : ""}"><span class="k-row-av" aria-hidden="true">${e.icon || (e.in ? icon("cash", 22) : icon("receipt", 22))}</span><span class="k-row-main"><span class="k-row-t">${q(e.title)}</span>${e.sub ? `<span class="k-row-sub">${q(e.sub)}</span>` : ""}</span><span class="k-row-amt ${e.in ? "in" : "out"}">${e.trade && !(+e.amt) ? "Trade" : !(+e.amt) ? "Free" : `${e.in ? "+" : "−"}${usd(e.amt)}`}</span></${e.attrs ? "button" : "div"}>`).join("");
  // the chart: the year of the month shown, In and Spent per month; a month's pair picks it (not one still to come)
  function moneyChart(entries, ym, today) {
    const y = ym.slice(0, 4), months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, "0")}`), S = months.map((m) => sums(entries, m));
    const hi = Math.max(0, ...S.map((x) => Math.max(x.in, x.spent))), h = (v) => (hi > 0 && v > 0 ? Math.max(3, Math.round((v / hi) * 112)) : 0), now = String(today).slice(0, 7);
    return `<div class="k-chart"><div class="k-chart-top" aria-hidden="true">${hi > 0 ? usd(hi) : ""}</div><div class="k-bars" role="group" aria-label="In And Spent By Month">${months.map((m, i) => {
      const fu = m > now, x = S[i], name = moneyLabel(m);
      return `<button type="button" class="k-bar-m" data-kmonth="${m}" aria-pressed="${m === ym}" aria-label="${q(fu ? `${name}: Not Yet` : `${name}: In ${usd(x.in)}, Spent ${usd(x.spent)}`)}"${fu ? " disabled" : ""}><span class="k-bar-pair" aria-hidden="true"><i style="height:${h(x.in)}px"></i><i style="height:${h(x.spent)}px"></i></span><span aria-hidden="true">${MONTHS[i][0]}</span></button>`;
    }).join("")}</div><div class="k-legend" aria-hidden="true"><span><i></i>In</span><span><i></i>Spent</span></div></div>`;
  }
  // the Breakdown: the month's money per category, the biggest first
  function moneyBreakdown(entries, ym, by = "Category") {
    const g = new Map();
    for (const e of entries) { if (String(e.date || "").slice(0, 7) !== ym) continue; const k = e.cat || "Other"; const x = g.get(k) || { in: 0, out: 0 }; if (e.in) x.in += +e.amt || 0; else x.out += +e.amt || 0; g.set(k, x); }
    const rows = [...g.entries()].sort((a, b) => (b[1].in + b[1].out) - (a[1].in + a[1].out));
    if (!rows.length) return `<div class="k-group k-breakdown"><div class="k-bd-row"><span>Nothing Logged In ${q(moneyLabel(ym))}</span></div></div>`;
    return `<div class="k-group k-breakdown" role="table" aria-label="Breakdown By ${q(by)}"><div class="k-bd-row k-bd-h" role="row"><span role="columnheader">${q(by)}</span><span role="columnheader">In</span><span role="columnheader">Spent</span><span role="columnheader">Net</span></div>${rows.map(([k, x]) => `<div class="k-bd-row" role="row"><span role="cell">${q(k)}</span><span role="cell" class="${x.in ? "in" : ""}">${x.in ? usd(x.in) : "—"}</span><span role="cell" class="${x.out ? "out" : ""}">${x.out ? usd(x.out) : "—"}</span><span role="cell">${signed(Math.round((x.in - x.out) * 100) / 100)}</span></div>`).join("")}</div>`;
  }
  const money = { sums, vs, usd, signed, tileUsd, tileSigned, tileFit, ymAdd, label: moneyLabel, nav: monthNav, tiles: moneyTiles, latest: latestRows, chart: moneyChart, breakdown: moneyBreakdown };
  // the tab bar at big text (Android's font size up to 200%): when a label doesn't fit its fifth of the bar, all five shrink by
  // the same factor (--k-navk) until the widest fits (whole words, never "Mon…"; as Corkbark's fitNav did). Call it after
  // the bar is drawn and on resize.
  function fitNav(nav) {
    if (!nav || !nav.style) return;
    nav.style.setProperty("--k-navk", "1");
    let k = 1;
    // (measured again after each step, a few times: a label's width isn't quite proportional to its size, "Coloni…" at 200%)
    for (let i = 0; i < 4 && k > 0.5; i++) {
      let f = 1;
      for (const l of nav.querySelectorAll(".k-tab-l")) { const room = l.parentElement.clientWidth - 4, need = l.scrollWidth; if (room > 0 && need > room) f = Math.min(f, room / need); }
      if (f >= 1) break;
      k = Math.max(0.5, Math.floor(k * f * 100) / 100); nav.style.setProperty("--k-navk", String(k));
    }
    // (and again once the app's fonts have loaded: measured in the fallback font, the labels can come out too wide)
    if (!nav.__kfonts && W.document && W.document.fonts && W.document.fonts.ready) { nav.__kfonts = true; W.document.fonts.ready.then(() => fitNav(nav)).catch(() => {}); }
  }
  // cut-off text (test5000, docs/design/cutoff/): no stat label, Money amount or page title is cut with "…" or split mid-word.
  // fitWords(el, min) shrinks el's text (its --k-fitk, which the kit's sizes for these parts multiply) until its widest word
  // fits its box, down to min; { k, ok } (ok: it fits). Measured, as fitNav is: the phone's text size doesn't grow em lengths.
  function fitWords(el, min = 0.7, box = el) { // (box: what holds it, when the words' own box hugs them: a stat's label in its tile)
    const st = el.style; st.removeProperty("--k-fitk");
    if (!el.clientWidth) return { k: 1, ok: true }; // (not laid out: left as drawn)
    const ow = st.overflowWrap; st.overflowWrap = "normal";
    // fits: nothing past the box, and the words' own width (not rounded to whole pixels: "Livestock" 56.4 in 56) within it.
    // (A block's scrollWidth is never less than its width, so the words are measured, not the box: else a title that fits
    // was always shrunk a step, "Add An Animal" at 21.12px, Dec 30 2026)
    const D = el.ownerDocument, cs = (D.defaultView || W).getComputedStyle(box);
    const room = () => box.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    const words = () => { const r = D.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
    const fits = () => (box !== el || el.scrollWidth <= el.clientWidth) && words() <= room() + 0.25;
    let k = 1, ok = fits();
    for (let i = 0; i < 4 && !ok && k > min; i++) {
      k = Math.max(min, Math.floor((k * room()) / Math.max(words(), box === el ? el.scrollWidth - (el.clientWidth - room()) : 0, 1) * 100) / 100); st.setProperty("--k-fitk", String(k));
      ok = fits();
    }
    st.overflowWrap = ow; return { k, ok };
  }
  // the stat strip and the Money tiles: every label (and every number) the same size, the largest at which all fit; when one
  // wouldn't fit at 70% (the phone's biggest text, a 320-wide phone) the strip goes two across, the Money tiles one under
  // the other
  function fitStats(g) {
    if (g.classList.contains("k-2up") || g.classList.contains("k-1up")) g.classList.remove("k-2up", "k-1up"); // (no change, no write)
    const pass = () => {
      let ok = true;
      for (const sel of [".k-stat-n", ".k-stat-l"]) { const els = [...g.querySelectorAll(sel)], r = els.map((e) => fitWords(e, 0.7, e.closest(".k-stat") || e)); if (r.some((x) => !x.ok)) ok = false; const lo = Math.min(1, ...r.map((x) => x.k)); if (lo < 1) els.forEach((e) => e.style.setProperty("--k-fitk", String(lo))); }
      // (the small line under a Money amount, "↑ $2,320.51 vs Nov", isn't shrunk: it only has to keep its words whole)
      for (const e of g.querySelectorAll(".k-stat-s")) { if (!e.clientWidth) continue; const ow = e.style.overflowWrap; e.style.overflowWrap = "normal"; if (e.scrollWidth > e.clientWidth) ok = false; e.style.overflowWrap = ow; }
      return ok;
    };
    if (!pass() && g.querySelectorAll(".k-stat").length > 1) { g.classList.add(g.classList.contains("k-money") ? "k-1up" : "k-2up"); pass(); }
  }
  // Money's Breakdown: stacked (k-bd-stack) when a row is wider than the group or a category's name would split mid-word
  function fitBreakdown(g) {
    if (g.classList.contains("k-bd-stack")) g.classList.remove("k-bd-stack"); if (!g.clientWidth) return;
    const rows = [...g.querySelectorAll(".k-bd-row:not(.k-bd-h)")].filter((r) => r.children.length > 1);
    const bad = rows.some((r) => { if (r.scrollWidth > r.clientWidth + 1) return true; const n = r.firstElementChild, ow = n.style.overflowWrap; n.style.overflowWrap = "normal"; const over = n.scrollWidth > n.clientWidth; n.style.overflowWrap = ow; return over; });
    if (bad) g.classList.add("k-bd-stack");
  }
  // the quick actions 3 across (.k-q6): 2 across (k-q6-2) when a tile's word doesn't fit a third of the row (a wide font
  // such as DejaVu Sans with the phone's text 2×: "Change" and its ▾ were cut off in Water Change, test495)
  function fitQuick(g) {
    if (g.classList.contains("k-q6-2")) g.classList.remove("k-q6-2"); if (!g.clientWidth) return;
    const over = [...g.children].some((b) => b.tagName === "BUTTON" && b.clientWidth && b.scrollWidth > b.clientWidth + 1);
    if (over) g.classList.add("k-q6-2");
  }
  const FIT_TITLES = ".k-title, .k-sheet-title, .k-tile-v"; // (and a status tile's value: "Yesterday" at big text)
  const FIT_GROUPS = ".k-stats, .k-breakdown, .k-pills.k-q6";
  const fitGroup = (e) => { if (e.matches(".k-stats")) fitStats(e); else if (e.matches(".k-breakdown")) fitBreakdown(e); else fitQuick(e); };
  let fitRO = null;
  // what each part was fitted at (its width, words and text size): a part the same since is left alone, so a page kept on
  // screen (Siphon's Tanks page under a tank) costs a read, not a fit that lays the page out once per part (test1241)
  const fitSig = new WeakMap(), sigOf = (e) => `${e.clientWidth}|${W.getComputedStyle ? W.getComputedStyle(e).fontSize : ""}|${e.textContent}`;
  function fitParts(root) {
    if (!root || !root.querySelectorAll) return;
    // (a fit is part of the draw, not a change by hand: the app card that keeps a page drawn the same, Siphon's, runs it
    // (_appFit), so measuring never marks its page changed and it is kept, not drawn again; test1080, test1240)
    const one = (e) => {
      if (fitSig.get(e) === sigOf(e)) return;
      const rn = e.getRootNode && e.getRootNode(), host = rn && rn.host;
      const fit = () => { try { if (e.matches(FIT_GROUPS)) fitGroup(e); else fitWords(e); } catch (x) { /* never in the way */ } };
      if (host && typeof host._appFit === "function") host._appFit(fit); else fit();
      fitSig.set(e, sigOf(e));
    };
    // (again when a part changes width: the phone turned, a sheet opened beside it; a frame later, so a fit never loops)
    if (!fitRO && W.ResizeObserver) { const w = new WeakMap(); fitRO = new W.ResizeObserver((list) => { for (const en of list) { const e = en.target, wd = Math.round(en.contentRect.width); if (w.get(e) === wd) continue; w.set(e, wd); (W.requestAnimationFrame || W.setTimeout)(() => one(e)); } }); }
    const all = [...root.querySelectorAll(`${FIT_GROUPS}, ${FIT_TITLES}`)];
    for (const e of all) if (fitRO && !e.__kfit) { e.__kfit = true; fitRO.observe(e); }
    // (all read first, then all written: a few layouts for the page, not one per part; a title or tile value that fits at
    // full size, nearly always, is done in that one pass)
    const todo = all.filter((e) => fitSig.get(e) !== sigOf(e)); if (!todo.length) return;
    const rn = root.getRootNode ? root.getRootNode() : null, host = rn && rn.host;
    const run = () => {
      const words = todo.filter((e) => !e.matches(FIT_GROUPS)), rest = todo.filter((e) => !words.includes(e));
      const prep = words.map((e) => { const st = e.style, ow = st.overflowWrap; st.removeProperty("--k-fitk"); st.overflowWrap = "normal"; return { e, ow }; });
      for (const p of prep) { p.cw = p.e.clientWidth; p.ok = !p.cw || p.e.scrollWidth <= p.cw; if (p.ok) p.sig = sigOf(p.e); }
      for (const p of prep) p.e.style.overflowWrap = p.ow;
      for (const p of prep) { if (p.ok) fitSig.set(p.e, p.sig); else { try { fitWords(p.e); } catch (x) { /* never in the way */ } fitSig.set(p.e, sigOf(p.e)); } }
      for (const e of rest) { try { fitGroup(e); } catch (x) { /* never in the way */ } fitSig.set(e, sigOf(e)); }
    };
    if (host && typeof host._appFit === "function") host._appFit(run); else run();
  }

  // the detail page's hero: { av (photo / emoji / icon html), title, sub, status, lv: ok|warn|late, id (the title's id), tag }
  const hero = ({ av = "", title = "", sub = "", status = "", lv = "", id = "", tag = "h1", attrs = "" }) => `<div class="k-hero"><span class="k-hero-av" aria-hidden="true">${av}</span><div class="k-hero-main"><${tag} class="k-hero-t"${id ? ` id="${id}" tabindex="-1"` : ""}${attrs ? ` ${attrs}` : ""}>${title}</${tag}>${sub ? `<span class="k-hero-sub">${sub}</span>` : ""}${status ? `<span class="k-hero-st${lv ? ` ${lv}` : ""}"><i class="k-dot${lv ? ` ${lv}` : ""}"></i>${status}</span>` : ""}</div></div>`;
  // the detail page's 2-up status tiles (as Siphon's tank page): [{ icon, label, value, sub, lv: ok|warn|late, act, attrs }],
  // the text already escaped; the first four, each a label with its line icon, a big value in the due color and a small line.
  // A tile with `act` (what a tap does, e.g. "Log Water Change") is a button: `attrs` are its own (data-act ..., read by the
  // app's handler) and its name reads the tile and then the action ("Water Change: As Needed, Last Dec 29, 50%. Log Water Change")
  const tileAria = (t) => `${t.label}: ${t.value}${t.sub ? `, ${String(t.sub).replace(/\s+·\s+/g, ", ")}` : ""}. ${t.act}`.replace(/"/g, "&quot;");
  const tile = (t) => (t.act
    ? `<button type="button" class="k-tile k-tact${t.lv ? ` ${t.lv}` : ""}"${t.attrs ? ` ${t.attrs}` : ""} aria-label="${tileAria(t)}"><span class="k-tile-l" aria-hidden="true">${t.icon ? icon(t.icon, 18) : ""}${t.label}</span><span class="k-tile-v" aria-hidden="true">${t.value}</span>${t.sub ? `<span class="k-tile-s" aria-hidden="true">${t.sub}</span>` : ""}</button>`
    : `<div class="k-tile${t.lv ? ` ${t.lv}` : ""}"><div class="k-tile-l">${t.icon ? icon(t.icon, 18) : ""}${t.label}</div><div class="k-tile-v">${t.value}</div>${t.sub ? `<div class="k-tile-s">${t.sub}</div>` : ""}</div>`);
  const tiles = (list) => { const L = (list || []).filter(Boolean).slice(0, 4); return L.length ? `<div class="k-tiles">${L.map(tile).join("")}</div>` : ""; };
  // an empty state: { pic (html: the app icon <img>, an emoji or a line icon), title, text, acts (buttons html), cls }
  const empty = ({ pic = "", title = "", text = "", acts = "", cls = "", tag = "h2", logo = false, after = "" }) => `<div class="k-empty${cls ? ` ${cls}` : ""}">${pic ? `<span class="k-empty-pic${logo ? " k-logo" : ""}" aria-hidden="true">${pic}</span>` : ""}<${tag} class="k-empty-t">${title}</${tag}>${text ? `<p class="k-empty-p">${text}</p>` : ""}${acts ? `<div class="k-empty-acts">${acts}</div>` : ""}${after}</div>`;
  // the + Log button's face: the plus line icon and the word
  // a More list's or menu sheet's row icons (Corkbark and Leaflitter drew emoji in .k-row-av): the kit's line icons, as
  // Siphon's (one look). Only these emoji: an item's own avatar (an animal, a colony) is never one of them.
  const ROW_IC = { "📤": "share", "⚖️": "scale", "⚖": "scale", "🌀": "shed", "🧊": "snow", "🧴": "bottle", "🥚": "egg", "🗃️": "archive", "🗃": "archive", "📖": "book", "🔦": "bolt", "📋": "clipboard", "🔖": "tag", "🏷️": "tag", "⚙️": "gear", "⚙": "gear", "💾": "cloud", "⭐": "star", "✉️": "mail", "✉": "mail", "🧾": "receipt", "💵": "cash", "🔔": "bell", "🗓️": "today", "🗓": "today", "📅": "today", "⬇️": "download", "⬇": "download", "📂": "folder", "📱": "phone", "🔒": "lock", "✨": "sparkle", "📦": "box", "✂️": "scissors", "✂": "scissors", "🧮": "calc", "▦": "grid", "📈": "chart", "🧪": "flask", "🧬": "flask", "🛒": "receipt", "📥": "download" };
  function rowIcons(root) {
    if (!root || !root.querySelectorAll) return 0; let n = 0;
    root.querySelectorAll(".k-row-av").forEach((av) => { if (av.querySelector("svg, img")) return; const t = av.textContent.trim(), k = ROW_IC[t]; if (!k) return; av.innerHTML = `${icon(k, 22)}<span class="k-emo" hidden>${t}</span>`; av.setAttribute("aria-hidden", "true"); n++; }); // (the emoji kept hidden: the row's text reads as before)
    return n;
  }
  // fsect(nodes, { key, title (html), open, onToggle }): the nodes (one run of a form's fields, in order) moved into one
  // details.k-fsect put where the first one was; a node that is itself a <details> becomes the section (its summary kept)
  function fsect(nodes, { key = "", title = "", open = true, onToggle } = {}) {
    nodes = (nodes || []).filter(Boolean); if (!nodes.length || !W.document) return null;
    let d;
    if (nodes.length === 1 && nodes[0].tagName === "DETAILS") { d = nodes[0]; d.classList.add("k-fsect"); }
    else { d = W.document.createElement("details"); d.className = "k-fsect"; d.innerHTML = `<summary>${title}</summary>`; nodes[0].before(d); nodes.forEach((n) => d.appendChild(n)); d.open = !!open; }
    if (key) d.dataset.ksec = key;
    if (onToggle) d.addEventListener("toggle", () => onToggle(key, d.open));
    return d;
  }
  // the full look audit (docs/design/ecosystem/audit/): every page, sheet and pop-up in all three apps reads as the kit's.
  // kitify(root) runs after an app draws (Siphon's card and More screens, Corkbark's page and sheets, Leaflitter's card): a
  // heading the app drew (.sect, .sbt) gets .k-sect; an app's own button class gets the kit's (chips → .k-chip, primary /
  // alt → .k-btn pri / sec, links → .k-btn text, a ✕ → .k-x); a button's leading emoji that the kit has a line icon for is
  // drawn as that icon (the emoji stays in a hidden span, so the button's text reads as before). An item's own emoji (an
  // animal, a colony) is never one of them: a button (or a part of it) marked data-kown holds a name the person typed. Idempotent.
  const BTN_IC = Object.assign({}, ROW_IC, { "🐍": "shed", "➕": "plus", "＋": "plus", "✏️": "edit", "✏": "edit", "🗑️": "del", "🗑": "del", "📷": "camera", "📸": "camera", "🖼️": "camera", "🖼": "camera", "🖨️": "print", "🖨": "print", "💞": "health", "❤️": "health", "🔍": "search", "📤": "share", "📝": "note", "🍽️": "food", "🍽": "food", "⚖️": "scale", "⚖": "scale", "💧": "drop", "💦": "mist", "🌡️": "thermo", "🌡": "thermo", "✅": "check", "✔️": "check", "🏷️": "tag", "🩺": "health", "💊": "health", "📊": "chart", "📉": "chart", "🔁": "next", "➡️": "next", "🧹": "leaf", "🌱": "leaf", "🔧": "wrench", "🛠️": "wrench", "📥": "download", "📄": "note", "🗒️": "note", "📆": "today", "⏰": "bell", "📨": "mail", "💰": "cash", "🪙": "cash", "🔎": "search", "⚠️": "warn", "📒": "book", "📣": "bell", "🎁": "box", "🥀": "warn", "☠️": "warn", "☠": "warn", "☀️": "sparkle", "☀": "sparkle", "🔥": "thermo", "🪴": "leaf", "🍂": "leaf", "🥬": "leaf", "🍃": "leaf", "⏳": "today", "⏸️": "today", "⏸": "today" });
  const EMO_LEAD = /^\s*((?:\p{Extended_Pictographic}|[\u2795\uFF0B\u25A6])\uFE0F?)\s*/u;
  function kitify(root) {
    if (!root || !root.querySelectorAll) return 0;
    try { return kitify0(root); } finally { fitParts(root); settle(root); }
  }
  // (speed, R11 #14: watch's observers drop what this pass already covered, its own changes and an app's draw just before
  // it, so one draw is one pass, not three; changes outside root still get their own pass)
  const watchers = [], stat = { passes: 0 }; // (stat.passes: how many passes ran, for the speed test, test3647)
  function settle(root) {
    for (const o of watchers) { const recs = o.mo.takeRecords(); if (recs.some((r) => !root.contains(r.target))) o.soon(); }
  }
  function kitify0(root) {
    let n = 0; stat.passes++;
    const has = (e) => /(^|\s)k-/.test(e.getAttribute("class") || "");
    // an app's own sheet or dialog (a chart, a sale, the update notice, the photo source): the kit's sheet look
    const each = (sel, fn) => root.querySelectorAll(sel).forEach((e) => { try { fn(e); } catch (x) { /* one odd element never stops the rest */ } });
    each(".sheet:not(.k-sheet):not(.k-full), .au_box, .phsrcsh", (d) => { if (!has(d)) { d.classList.add("k-sheet"); n++; } });
    each('[role="dialog"]:not([class])', (d) => { d.classList.add("k-full"); n++; });
    // the quick actions' grid: each tile at least 4.4 times its text size (58px at the usual 13px), so a word never clips
    // with the phone's big text (text zoom doesn't grow em lengths, so it's measured)
    each(".k-pills", (g) => { const b = g.querySelector("button"); if (!b) return; const px = parseFloat(getComputedStyle(b).fontSize) || 13, v = `${Math.max(58, Math.round(px * 4.4))}px`; if (g.style.getPropertyValue("--k-pillmin") !== v) g.style.setProperty("--k-pillmin", v); });
    // an untitled page or sheet title (an h1 the app drew): the kit's sheet title; other headings: the kit's section heading
    each("h1:not([class])", (h) => { if (!h.closest(".k-bar, .k-hero, .k-empty, .k-sheet-head, button")) { h.classList.add("k-sheet-title"); n++; } });
    each("h2:not([class]), h3:not([class]), [role=heading]:not([class])", (h) => { if (!h.closest("summary, button, .k-hero, .k-empty, .k-sheet-head, .k-bar, .k-tile")) { h.classList.add("k-sect"); n++; } });
    each(".sect, .sbt, .gsect, .sgdh, .brh3, .ptl-h, .ptlh", (h) => { if (!has(h) && !h.closest("summary, button, .k-hero, .k-empty, .k-sheet-head, .k-bar")) { h.classList.add("k-sect"); n++; } });
    // a sheet's or page's title starts with no emoji (the kit's titles never do; kept hidden so the title reads as before)
    each(".k-sheet-title, .k-title, .mtitle, .k-sect", (h) => {
      const t = [...h.childNodes].find((x) => x.nodeType === 3 && x.textContent.trim()); if (!t || t !== [...h.childNodes].find((x) => x.nodeType === 3 || x.nodeType === 1)) return;
      const m = EMO_LEAD.exec(t.textContent); if (!m || !(BTN_IC[m[1]] || BTN_IC[m[1].replace(/\uFE0F/g, "")])) return;
      const sp = W.document.createElement("span"); sp.className = "k-emo"; sp.hidden = true; sp.textContent = m[0]; t.textContent = t.textContent.slice(m[0].length); h.insertBefore(sp, t); n++;
    });
    // the Pro entry on More is the kit's hero card (Siphon's .morepro; Corkbark's and Leaflitter's Pro rows, moved to the top)
    each('.morepro, [data-act="more:pro"], .k-row[data-app="pro"]', (b) => { if (b.classList.contains("k-prohero")) return; b.classList.add("k-prohero"); const g = b.parentElement; if (g && g.classList.contains("k-group")) { if (g.children.length === 1) g.classList.add("k-prohost"); else { const host = W.document.createElement("div"); host.className = "k-group k-prohost"; const top = g.parentElement.querySelector(":scope > .k-sect, :scope > .sect, :scope > .k-group") || g; top.before(host); host.appendChild(b); } } n++; });
    root.querySelectorAll("button, a.btn, a.link").forEach((b) => {
      try {
      if (b.closest("svg, .k-nav, .k-tabs, .k-pills, .k-toast, #toast, #wcq") || b.classList.contains("spchip")) return; // (.spchip: the livestock row's species chip is its own small pill, drawn by the card; as a kit button it was a pill in a pill) // (#wcq: Siphon's two-up water change pick, audit/left-different.md)
      if (!has(b)) {
        const c = b.classList, inChips = b.parentElement && b.parentElement.matches(".chips, .pick, .lchips, .fchips, .gchips, .iso-chips, .mchips, .seg, .segs, .mtabs, .msubtabs");
        if (/^[✕×✖]$/.test(b.textContent.trim())) { c.add("k-x"); b.innerHTML = icon("close"); }
        else if ([...c].some((x) => /chip$|^grow$|^segb?$/.test(x)) || inChips) {
          // a chip holds a few words on one line; an option with a second line or a long label is a wrapping kit button
          const long = b.textContent.trim().length > 22 || [...b.children].some((x) => !x.matches("svg, .k-svg, .k-bi, .k-emo, .k-n, i") && x.textContent.trim());
          if (long) c.add("k-btn", "sec", "k-wrap"); else c.add("k-chip");
        }
        else if (c.contains("link")) c.add("k-btn", "text");
        else if ((c.contains("primary") || c.contains("btn")) && (c.contains("alt") || c.contains("sec") || c.contains("ghost"))) c.add("k-btn", "sec");
        else if (c.contains("primary") || c.contains("btn") || c.contains("acc")) c.add("k-btn", "pri");
        else if (c.contains("fc")) c.add(b.textContent.trim().length > 22 ? "k-wrap" : "k-chip", ...(b.textContent.trim().length > 22 ? ["k-btn", "sec"] : []));
        else if (c.contains("srt") || c.contains("britem") || c.contains("mrowbtn") || c.contains("fitentry") || c.contains("iso-row")) c.add("k-row");
        else if (c.contains("phbtn") && c.contains("ptl-b")) c.add("k-btn", "sec");
        else if (c.contains("phbtn") && !c.contains("addmini") && b.textContent.trim()) c.add("k-btn", "sec");
        else if ((c.contains("phbtn") && !c.contains("addmini")) || c.contains("del")) c.add("k-ibtn");
        else if (c.contains("awbtn") && c.contains("p")) c.add("k-btn", "pri");
        else if (c.contains("awbtn") || c.contains("phsrcx") || (!b.getAttribute("class") && b.textContent.trim().length > 2 && !b.closest(".k-row, .k-group, .k-chips, .k-sheet-head, summary, .k-bar, .k-tabs, .k-month"))) c.add("k-btn", "sec");
        else if (c.contains("mperbtn")) c.add("k-month-l");
        else if (c.contains("qb") || c.contains("tbtn") || [...c].some((x) => /^(stbtn|au_go|iso-btn)$/.test(x))) c.add("k-btn", "sec");
        else if (c.contains("mstep")) c.add("k-ibtn");
        if (has(b)) n++;
      }
      // a leading emoji the kit draws as a line icon (only in the button's first text, never an item's avatar)
      let t = null; { const wk = W.document.createTreeWalker(b, 4); for (let x = wk.nextNode(); x; x = wk.nextNode()) { if (!x.textContent.trim()) continue; const hid = x.parentElement && x.parentElement.closest("[hidden], .k-bi, svg"); if (hid && b.contains(hid)) continue; t = x; break; } } // (hidden inside the button only: a closed tab's panel still gets its icons)
      if (t && t.parentElement && t.parentElement.closest(".k-row-av, .k-hero-av, .k-empty-pic, .k-pcard-ph")) return; // (an avatar: rowIcons' job, or the item's own emoji)
      if (!t || b.querySelector(".k-bi")) return;
      if (t.parentElement && t.parentElement.closest("[data-kown]")) return; // (an item's own name the person typed: their emoji stays, R11 finding 14)
      const m = EMO_LEAD.exec(t.textContent); if (!m) return;
      const k = BTN_IC[m[1]] || BTN_IC[m[1].replace(/\uFE0F/g, "")]; if (!k || !P[k]) return;
      const sp = W.document.createElement("span"); sp.className = "k-bi"; sp.setAttribute("aria-hidden", "true"); sp.innerHTML = `${icon(k, 20)}<span class="k-emo" hidden>${m[0].replace(/^\s+/, "")}</span>`; // (the emoji and its space: the text reads exactly as before)
      t.textContent = t.textContent.slice(m[0].length); t.parentNode.insertBefore(sp, t); n++;
      } catch (e) { /* one odd button never stops the rest */ }
    });
    return n;
  }
  const fab = (word = "Log") => `${icon("plus", 24)}<span class="k-fab-l">${word}</span>`;

  // a header's buttons ("🔍", "➕ Animal", "🌱 Add", "⋯"...): round icon-only .k-hbtn (tonal on a main tab), the words kept
  // as the button's aria-label. A button whose emoji has no line icon here keeps its words. drop: classes to take off (an
  // app's own header-button classes whose colors would win over the kit's).
  const EMO = { "🔍": "search", "➕": "plus", "＋": "plus", "✏️": "edit", "⋯": "dots", "…": "dots", "📸": "camera", "📷": "camera", "🧾": "receipt", "💵": "cash", "💧": "drop", "🌱": "plus", "←": "back", "✕": "close", "🖨️": "print", "📤": "share" };
  const unq = (t) => String(t).replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const q = (t) => String(t).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function hbtns(html, { tonal = true, drop = [] } = {}) {
    return String(html).replace(/<button\b([^>]*)>([\s\S]*?)<\/button>/g, (m, attrs, inner) => {
      if (/<svg\b/.test(inner)) return m;
      const text = unq(inner.replace(/<[^>]*>/g, "")).trim(), em = Object.keys(EMO).find((e) => text.startsWith(e));
      if (!em) return m;
      const words = text.slice(em.length).trim();
      let a = attrs.replace(/\bclass="([^"]*)"/, (x, c) => `class="${["k-hbtn", ...(tonal ? ["tonal"] : []), ...c.split(/\s+/).filter((k) => k && !drop.includes(k))].join(" ")}"`);
      if (!/\bclass="/.test(a)) a += ` class="k-hbtn${tonal ? " tonal" : ""}"`;
      const plus = EMO[em] === "plus" || words === "Log", label = plus && words === "Log" ? "Log Something" : plus && words && !/^(Add|Log)\b/.test(words) ? `Add ${words}` : words;
      if (!/\baria-label="/.test(a) && label) a += ` aria-label="${q(label)}"`;
      return `<button${a}>${icon(words === "Log" ? "plus" : EMO[em])}</button>`;
    });
  }

  // the look audit: anything drawn into the page later (a pop-up a shared script adds, chips filled in after a sheet opened)
  // gets the same pass; idempotent, so its own changes end the loop
  function watch(doc) {
    const node = doc && (doc.documentElement || (doc.host ? doc : null)); // (a document, or a card's shadow root)
    if (!node || !W.MutationObserver || doc.__kwatch) return; doc.__kwatch = true;
    let t = 0; const run = () => { t = 0; try { kitify(doc.body || doc); } catch (e) { /* never in the way */ } };
    const soon = () => { if (!t) t = W.setTimeout(run, 0); };
    const mo = new W.MutationObserver(soon); mo.observe(node, { childList: true, subtree: true }); watchers.push({ mo, soon });
    run();
    try { deviceWords(doc); } catch (e) { /* never in the way */ } // (an iPad or a Mac: the device's own name, below)
  }
  // the tile that opens a menu, and the menu: items is the choices' html (the app's own buttons; each gets role="menuitem").
  // key: the menu's own name on the page ("wc", "feed-<animal id>"), so a page drawn again comes out the same (test1080)
  let qmN = 0;
  const qmenu = ({ label, ic = "", items = "", cls = "", attrs = "", pill = true, text = "", key = "" }) => {
    const id = key ? `kqm-${String(key).replace(/[^\w-]/g, "_")}` : `kqm${++qmN}`;
    const its = String(items).replace(/<button\b(?![^>]*\brole=)/g, '<button role="menuitem" tabindex="-1"');
    return { tile: `<button type="button" class="${pill ? "k-pill " : ""}k-qopen${cls ? ` ${cls}` : ""}" aria-haspopup="menu" aria-expanded="false" aria-controls="${id}" data-kqm="${id}"${attrs ? ` ${attrs}` : ""}>${ic ? `<span class="qi" aria-hidden="true">${ic}</span>` : ""}<span class="k-qlabel">${text || label}<span class="k-qchev" aria-hidden="true">${icon("chevd", 14)}</span></span></button>`,
      menu: `<div class="k-qmenu" role="menu" id="${id}" aria-label="${label}" hidden>${its}</div>` };
  };
  // one set of listeners per root (a card's shadow root, or the document): opens, places, closes the menus under it
  function qmenuBind(root) {
    if (!root || root.__kqm) return; root.__kqm = true;
    const win = (root.ownerDocument || root).defaultView || W;
    let open = null;
    const items = (m) => [...m.querySelectorAll('[role="menuitem"]')].filter((b) => !b.disabled && b.offsetParent !== null);
    const close = (back) => { if (!open) return; const { m, o } = open; open = null; m.hidden = true; if (o.isConnected) { o.setAttribute("aria-expanded", "false"); if (back) try { o.focus({ preventScroll: true }); } catch (e) { /* gone */ } } };
    const place = (m, o) => {
      const r = o.getBoundingClientRect(), vw = win.innerWidth, vh = win.innerHeight, gap = 4, edge = 12;
      m.style.maxHeight = ""; m.style.minWidth = `${Math.max(220, Math.round(r.width))}px`;
      const w = m.offsetWidth, h = m.offsetHeight;
      const left = Math.max(edge, Math.min(r.left, vw - w - edge));
      let top = r.bottom + gap;
      if (top + h > vh - edge) { const up = r.top - gap - h; if (up >= edge) top = up; else { top = Math.max(edge, vh - edge - h); if (h > vh - 2 * edge) { m.style.maxHeight = `${vh - 2 * edge}px`; top = edge; } } }
      m.style.left = `${Math.round(left)}px`; m.style.top = `${Math.round(top)}px`;
    };
    const show = (o) => {
      const m = root.getElementById ? root.getElementById(o.dataset.kqm) : null; if (!m) return;
      close(false); m.hidden = false; o.setAttribute("aria-expanded", "true"); place(m, o); open = { m, o };
      const f = items(m)[0]; if (f) try { f.focus({ preventScroll: true }); } catch (e) { /* no focus */ }
    };
    // (capture: a tap outside an open menu only closes it)
    root.addEventListener("click", (e) => {
      const t = e.target && e.target.closest ? e.target : null; if (!t) return;
      const o = t.closest(".k-qopen");
      if (open && !open.m.contains(t)) { const same = o === open.o; close(false); e.stopPropagation(); e.preventDefault(); if (!same && o) show(o); return; }
      if (o && !open) { e.stopPropagation(); e.preventDefault(); show(o); }
    }, true);
    // (bubble: a choice's own handler has run; the menu closes)
    root.addEventListener("click", (e) => { if (open && e.target && e.target.closest && e.target.closest('.k-qmenu [role="menuitem"]')) close(false); });
    root.addEventListener("keydown", (e) => {
      if (!open) return;
      const L = items(open.m), i = L.indexOf(e.target);
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = L[(i + (e.key === "ArrowDown" ? 1 : L.length - 1)) % L.length]; if (n) n.focus(); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); const n = e.key === "Home" ? L[0] : L[L.length - 1]; if (n) n.focus(); }
      else if (e.key === "Tab") close(false);
    }, true);
    win.addEventListener("scroll", (e) => { if (open && !(e.target && e.target.nodeType === 1 && open.m.contains(e.target))) close(false); }, true);
    win.addEventListener("resize", () => close(false));
    win.addEventListener("popstate", () => close(false));
  }
  // ---------- the device's own name (docs/launch/ipad.md, test5601) ----------
  // The apps were written for phones: "On This Phone", "Phone Data", "Phone Reminders", "a backup moves your tanks to another
  // phone", and the iPhone build's own "this iPhone". On an iPad (the iOS app, an iPad's WebView: its user agent says iPad, or
  // Macintosh with a touch screen) or a Mac running the iPad app, the app's fixed phrases name that device instead ("On This
  // iPad", "iPad Data", "another device"). Android, an iPhone and the Home Assistant dashboard keep their words. Only phrases
  // are changed, never a bare "phone" on its own, and never what the person is typing (a text box, a text area).
  function deviceKind(win = W) {
    if (!win || win.APPKIT_CARDS_ONLY) return "phone";
    if (win.__kitDevice) return win.__kitDevice; // (tests and the store screenshots: "ipad", "mac" or "phone")
    const C = win.Capacitor, nav = win.navigator || {}, ua = String(nav.userAgent || "");
    if (!(C && typeof C.getPlatform === "function" && C.getPlatform() === "ios") || /iPhone|iPod/.test(ua)) return "phone";
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 0)) return "ipad";
    return /Macintosh/.test(ua) ? "mac" : "phone";
  }
  const DEVICE_NAME = { ipad: "iPad", mac: "Mac" };
  function deviceText(s, kind) {
    const n = DEVICE_NAME[kind], t = String(s == null ? "" : s);
    if (!n || !/phone/i.test(t)) return t;
    const dev = (p) => (p[0] === "P" ? "Device" : "device");
    return t
      .replace(/\b(?:i)?Phone (Data|Reminders?|Model)\b/g, `${n} $1`)
      .replace(/\b([Pp])hone (reminders?|notifications?|model|backup|settings|data|restored|[Ff]eature)\b/g, `${n} $2`)
      .replace(/\b(another|Another|other|Other|new|New|old|Old|a|A|any|Any|every|Every|that|That|two|Two|each|Each|Unknown|unknown) ([Pp]hone)(s?)\b/g, (m, w, p, s2) => `${w} ${dev(p)}${s2}`)
      .replace(/\b(this|This|the|The|your|Your|on|On) ([Pp]hone)\b/g, `$1 ${n}`)
      .replace(/\biPhone('s)?\b/g, `${n}$1`)
      .replace(/\b([Aa]) iPad\b/g, "$1n iPad");
  }
  // rewrite the fixed phrases under a document or a shadow root, now and whenever it changes (only on an iPad or a Mac)
  const DEV_ATTRS = ["aria-label", "placeholder", "title"];
  const typed = (el) => !el || /^(INPUT|TEXTAREA|SCRIPT|STYLE)$/.test(el.tagName) || (el.closest && el.closest("[contenteditable],[data-kit-keep]"));
  function deviceWords(root, kind = deviceKind()) {
    if (!DEVICE_NAME[kind] || !root || root.__kdev) return false; root.__kdev = kind;
    const doc = root.ownerDocument || root, win = doc.defaultView || W;
    const text = (n) => { if (!typed(n.parentElement)) { const v = deviceText(n.data, kind); if (v !== n.data) n.data = v; } };
    const attrs = (el) => { for (const a of DEV_ATTRS) { const v = el.getAttribute(a); if (v && /phone/i.test(v)) { const w = deviceText(v, kind); if (w !== v) el.setAttribute(a, w); } } };
    const walk = (node) => {
      if (node.nodeType === 3) return text(node);
      if (node.nodeType === 1) { if (/^(SCRIPT|STYLE|TEXTAREA)$/.test(node.tagName)) return; attrs(node); }
      const tw = doc.createTreeWalker(node, 5 /* elements and text */);
      for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (n.nodeType === 3) text(n); else attrs(n); }
    };
    walk(root.documentElement || root);
    if (win.MutationObserver) new win.MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "childList") m.addedNodes.forEach(walk);
        else if (m.type === "characterData") text(m.target);
        else if (m.type === "attributes" && m.target.nodeType === 1) attrs(m.target);
      }
    }).observe(root.documentElement || root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: DEV_ATTRS });
    return true;
  }

  // ---------- keyboard and screen reader help for every popup (accessibility audit, Dec 30 2026; test5650) ----------
  // All three apps, app only (never the dashboard). With a keyboard (an iPad's, a Chromebook's, a Bluetooth one on a phone):
  // - Tab and Shift+Tab stay inside the open popup (role="dialog"): the last control wraps to the first. A showing toast's
  //   buttons (Undo) are in the loop. A popup the page leaves controls beside (Siphon's tank page with the tab bar showing)
  //   is left alone: Tab goes on to them.
  // - When a popup closes (a tap, Escape, Android Back: the apps call APPKIT.closing()) and leaves focus nowhere (on the page
  //   itself), focus goes back to the control that opened it, or the same control drawn again, so TalkBack and VoiceOver
  //   carry on from there instead of starting again at the top.
  const FOC = 'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  const CTRL = 'button, a[href], input, select, textarea, summary, [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="radio"], [role="checkbox"], [tabindex]';
  const roots = (doc) => [doc, ...shadows.filter((r) => r.host.isConnected && r.host.ownerDocument === doc)];
  const shown = (e) => { if (!e || !e.isConnected || !e.getClientRects().length) return false; const c = (e.ownerDocument.defaultView || W).getComputedStyle(e); return c.visibility !== "hidden" && c.display !== "none"; };
  const blocked = (e) => !!(e.closest && e.closest('[inert], [hidden], [aria-hidden="true"]'));
  const within = (a, b) => { for (let n = a; n; n = n.parentNode || n.host) if (n === b) return true; return false; };
  const deepActive = (doc) => { let a = doc.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
  const deepAt = (doc, x, y) => { let el = doc.elementFromPoint(x, y); while (el && el.shadowRoot) { const n = el.shadowRoot.elementFromPoint(x, y); if (!n || n === el) break; el = n; } return el; };
  const isToast = (e) => !!(e.closest && e.closest("#toast, .k-toast"));
  // the open popups (shown, not behind an inert page), and the one on top
  function dialogs(doc) { const out = []; for (const r of roots(doc)) r.querySelectorAll('[role="dialog"], [role="alertdialog"]').forEach((d) => { if (shown(d) && !blocked(d)) out.push(d); }); return out; }
  function topModal(doc = W.document) {
    const ds = dialogs(doc); if (!ds.length) return null; if (ds.length === 1) return ds[0];
    const win = doc.defaultView || W;
    for (let i = ds.length - 1; i >= 0; i--) { const r = ds[i].getBoundingClientRect(), x = Math.min(Math.max(r.left + r.width / 2, 1), win.innerWidth - 1), y = Math.min(Math.max(r.top + Math.min(r.height / 2, 80), 1), win.innerHeight - 1), t = deepAt(doc, x, y); if (t && (within(t, ds[i]) || owned(ds[i]).some((o) => within(t, o)))) return ds[i]; }
    return ds[ds.length - 1];
  }
  // what a popup holds: itself and what it owns (aria-owns: Siphon's tank page owns its + Log button and ⋮ menu)
  function owned(d) { const r = d.getRootNode(), ids = (d.getAttribute("aria-owns") || "").split(/\s+/).filter(Boolean); return ids.map((id) => r.getElementById && r.getElementById(id)).filter(Boolean); }
  const usable = (e) => shown(e) && !blocked(e) && e.tabIndex >= 0;
  function trapList(d) {
    const list = []; for (const box of [d, ...owned(d)]) { if (box.matches(FOC) && usable(box)) list.push(box); box.querySelectorAll(FOC).forEach((e) => { if (usable(e)) list.push(e); }); }
    return list;
  }
  function onTab(e, doc) {
    if (e.key !== "Tab" || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const d = topModal(doc); if (!d) return;
    const inside = (x) => within(x, d) || owned(d).some((o) => within(x, o));
    const win = doc.defaultView || W;
    // controls the page leaves usable beside the popup (not covered by it, not inert): Tab goes on to them as usual
    for (const r of roots(doc)) for (const x of r.querySelectorAll(FOC)) {
      if (inside(x) || isToast(x) || !usable(x)) continue;
      const b = x.getBoundingClientRect(); if (b.bottom <= 0 || b.top >= win.innerHeight || b.right <= 0 || b.left >= win.innerWidth) continue;
      const t = deepAt(doc, Math.min(Math.max(b.left + b.width / 2, 1), win.innerWidth - 1), Math.min(Math.max(b.top + b.height / 2, 1), win.innerHeight - 1));
      if (t && (within(t, x) || within(x, t))) return;
    }
    const toasts = []; for (const r of roots(doc)) r.querySelectorAll("#toast button, .k-toast button").forEach((x) => { if (usable(x) && !inside(x)) toasts.push(x); });
    const list = trapList(d).concat(toasts); if (!list.length) return;
    const a = deepActive(doc), i = list.indexOf(a);
    let n = null;
    if (i >= 0) n = e.shiftKey ? (i === 0 ? list[list.length - 1] : null) : (i === list.length - 1 ? list[0] : null);
    else if (a && a !== doc.body && inside(a)) { // (on the title, or a menu choice: the next control after it, wrapping)
      const after = list.filter((x) => a.compareDocumentPosition(x) & 4), before = list.filter((x) => a.compareDocumentPosition(x) & 2);
      n = e.shiftKey ? (before.length ? null : list[list.length - 1]) : (after.length ? null : list[0]);
    } else n = e.shiftKey ? list[list.length - 1] : list[0];
    if (n) { e.preventDefault(); try { n.focus(); } catch (err) { /* not focusable */ } }
  }
  // the controls tapped lately (newest last), each with a way to find it again once the page is drawn again
  const taps = [];
  function remember(el) {
    if (!el || !el.closest) return; const c = el.closest(CTRL); if (!c) return;
    let key = c.id ? `#${W.CSS && W.CSS.escape ? W.CSS.escape(c.id) : c.id}` : "";
    if (!key) for (const at of c.attributes) if (/^data-/.test(at.name) && at.value && at.value.length < 80) { key = `${c.tagName.toLowerCase()}[${at.name}="${at.value.replace(/["\\]/g, "\\$&")}"]`; break; }
    if (!key && c.getAttribute("aria-label")) key = `${c.tagName.toLowerCase()}[aria-label="${c.getAttribute("aria-label").replace(/["\\]/g, "\\$&")}"]`;
    const last = taps[taps.length - 1]; if (last && last.el === c) return;
    taps.push({ el: c, root: c.getRootNode(), key }); if (taps.length > 12) taps.shift();
  }
  function refocus(doc) {
    const a = deepActive(doc); if (a && a !== doc.body && a !== doc.documentElement && a.isConnected && !blocked(a)) return false;
    const d = topModal(doc), ok = (x) => x && usable(x) && (!d || within(x, d) || owned(d).some((o) => within(x, o)));
    for (let i = taps.length - 1; i >= 0; i--) {
      const t = taps[i]; let x = t.el.isConnected ? t.el : null;
      if (!ok(x) && t.key) { try { x = [...(t.root.isConnected === false ? doc : t.root).querySelectorAll(t.key)].find(ok) || null; } catch (err) { x = null; } }
      if (ok(x)) { try { x.focus({ preventScroll: true }); } catch (err) { continue; } if (deepActive(doc) === x) return true; }
    }
    return false;
  }
  // a popup may be closing (Escape, Back, a tap): once the app has drawn the page again, focus is put back if it was lost
  function closing(doc = W.document) {
    if (!doc || W.APPKIT_CARDS_ONLY) return;
    const before = dialogs(doc).length; if (!before) return;
    const check = () => { if (dialogs(doc).length < before) refocus(doc); };
    for (const ms of [30, 120, 250, 600]) W.setTimeout(check, ms); // (an app may draw the page again a moment later)
  }
  function a11yKeys(doc) {
    if (!doc || doc.__ka11y || W.APPKIT_CARDS_ONLY) return; doc.__ka11y = true;
    doc.addEventListener("keydown", (e) => onTab(e, doc));
    doc.addEventListener("keydown", (e) => { if (e.key === "Escape") closing(doc); }, true);
    doc.addEventListener("click", (e) => { const p = e.composedPath ? e.composedPath() : []; remember(p[0] && p[0].nodeType === 1 ? p[0] : e.target); closing(doc); }, true);
  }

  // ---------- a bottom sheet stays where the keyboard lifted it (phone sweep, Dec 31 2026; test6186) ----------
  // Corkbark and Leaflitter (.k-scrim > .k-sheet; Siphon lays its own sheets out). On Android the page gets shorter while
  // the keyboard is up, so a short sheet with a text box rises with it; when the keyboard closed it dropped ~380px back to
  // the bottom, the box being typed in going with it. Now the sheet keeps its top and grows down to the bottom instead
  // (min-height, never past the screen: min()), its Cancel / Save row at the bottom, until it closes. The keyboard opening
  // again lets it go first, so it rises above the keyboard as before.
  function kbHold(doc) {
    if (!doc || doc.__kkb || W.APPKIT_CARDS_ONLY || !W.addEventListener) return; doc.__kkb = true;
    let lastH = W.innerHeight, lastW = W.innerWidth;
    const sheets = () => { const out = []; for (const r of roots(doc)) r.querySelectorAll(".k-scrim > .k-sheet").forEach((s) => { if (shown(s)) out.push(s); }); return out; };
    W.addEventListener("resize", () => {
      const h = W.innerHeight, was = lastH, w = W.innerWidth, wasW = lastW; lastH = h; lastW = w;
      if (Math.abs(w - wasW) > 2) return; // (turned, folded or a Split View change, not the keyboard: E7 #7)
      if (h < was - 120) { // the keyboard opened: a sheet with the focused box remembers its top above the keyboard
        const a = deepActive(doc);
        for (const s of sheets()) { s.style.minHeight = ""; s.classList.remove("k-kbhold"); if (a && within(a, s) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) s.__kkbTop = s.getBoundingClientRect().top; }
      } else if (h > was + 120) { // it closed: keep that top
        for (const s of sheets()) {
          if (s.__kkbTop == null) continue;
          const r = s.getBoundingClientRect(), grow = Math.round(r.top - s.__kkbTop);
          if (grow > 0) { s.style.minHeight = `min(${Math.round(r.height + grow)}px, 100%)`; s.classList.add("k-kbhold"); }
        }
      }
    });
    // iOS (iPhone and iPad) never makes the page shorter for the keyboard, so a bottom sheet stayed on the bottom edge with its
    // lower boxes and Save row behind it (E7 #3). --k-kb is how much of the page's bottom the keyboard covers (0 on Android,
    // where the page itself gets shorter); the dim layer lifts a bottom sheet, or a centred dialog, by that much, and the box
    // being typed in is brought into view (as Siphon's ios.js --kb).
    const vv = W.visualViewport;
    if (vv && vv.addEventListener) {
      let last = -1;
      const kb = () => {
        const k = Math.max(0, Math.round(W.innerHeight - vv.height - (vv.offsetTop || 0))), v = k > 60 && !(vv.scale && Math.abs(vv.scale - 1) > 0.01) ? k : 0; // (a pinch zoom isn't the keyboard)
        if (v === last) return; last = v;
        doc.documentElement.style.setProperty("--k-kb", `${v}px`);
        if (!v) return;
        const a = deepActive(doc);
        if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.scrollIntoView) W.requestAnimationFrame(() => a.scrollIntoView({ block: "nearest" }));
      };
      vv.addEventListener("resize", kb); vv.addEventListener("scroll", kb);
    }
  }

  W.APPKIT = { version: 1, bigText, topModal, closing, css, mount, mounted, icon, deviceKind, deviceText, deviceWords, lineBtns, logRow, chipN, chips, viewSwitch, pref, stats, money, fab, rowIcons, ROW_IC, fsect, kitify, watch, stat, BTN_IC, hbtns, fitNav, fitWords, fitStats, fitParts, hero, empty, tiles, qmenu, qmenuBind, ICONS: P };
  // (the dashboard add-on dist/app-look.js sets APPKIT_CARDS_ONLY: its styles, all .k-* classes and --k-* colors, still go on the
  // page, but the look pass rewrites only its own cards, never Home Assistant's page)
  if (W.document && W.APPKIT_CARDS_ONLY) mount(W.document);
  else if (W.document) { mount(W.document); a11yKeys(W.document); kbHold(W.document); if (W.document.readyState === "loading") W.document.addEventListener("DOMContentLoaded", () => watch(W.document)); else watch(W.document); }
})();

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
  // spacing 4 / 8 / 12 / 16 / 24 / 32, radii 12 / 16 / 24 / 28, type 13 / 14 / 16 / 18 / 22 / 30, tap 48, bar and tab bar 64,
  // FAB 56. --k-it / --k-ib: the system insets, as each app already works them out (--it / --ib).
  const FIXED = `
:root, :host {
  --k-sp1: 4px; --k-sp2: 8px; --k-sp3: 12px; --k-sp4: 16px; --k-sp5: 24px; --k-sp6: 32px;
  --k-r1: 12px; --k-r2: 16px; --k-r3: 24px; --k-r4: 28px;
  --k-fs-c: 13px; --k-fs-l: 14px; --k-fs-b: 16px; --k-fs-h: 18px; --k-fs-t: 22px; --k-fs-d: 30px;
  --k-tap: 48px; --k-barh: 64px; --k-navh: 64px; --k-fabh: 56px;
  --k-it: var(--it, 0px); --k-ib: var(--ib, 0px);
  --k-font-body: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}`;

  // ---------- toast (step 2): Corkbark's dark snackbar with an Undo text button, at the bottom just above the + Log button
  // (64 tab bar + 16 + 56 FAB + 12), never over it. .k-low: a sheet or a full-screen page is open (no tab bar, no FAB): the
  // toast sits at the very bottom and the sheet ends above it (each app's --toasth / --arc-overlay-bottom); it never jumps
  // to the top. A tap on the message puts it away (each app's own handler); the buttons are 48px text buttons.
  const TOAST = `
.k-toast { position: fixed; left: calc(12px + var(--il, 0px)); right: calc(12px + var(--ir, 0px)); max-width: 560px; margin: 0 auto; box-sizing: border-box;
  bottom: calc(var(--k-ib) + var(--k-navh) + var(--k-sp4) + var(--k-fabh) + var(--k-sp3)); top: auto;
  min-height: 56px; padding: 4px 4px 4px 16px; display: flex; flex-wrap: wrap; align-items: center; gap: 0 4px;
  border: 0; border-radius: var(--k-r1); background: var(--k-surface-3); color: var(--k-ink); box-shadow: 0 8px 24px rgba(0,0,0,.5);
  font: 500 15px/1.35 var(--k-font-body); text-align: left; }
.k-toast.k-low { bottom: calc(var(--k-ib) + var(--k-sp3)); }
.k-toast > span:first-child { flex: 1 1 14rem; min-width: 0; padding: 8px 0; overflow-wrap: anywhere; }
.k-toast button { min-height: var(--k-tap); min-width: var(--k-tap); margin: 0 0 0 auto; padding: 0 12px; box-sizing: border-box;
  border: 0; border-radius: var(--k-r3); background: transparent; color: var(--k-accent); font: 600 15px/1.2 var(--k-font-body); box-shadow: none; }
.k-toast button + button { margin-left: 0; }
.k-toast button:focus-visible { outline: 2px solid var(--k-accent); outline-offset: -2px; }`;

  // ---------- buttons (step 3): 48px pills (weight 600; primary = accent fill, secondary = tonal), 48px round quiet icon
  // buttons for edit / delete (no fill), the 56px r16 "+ Log" button. Each app keeps where its + Log sits until the tab bar
  // step (5) puts that in the kit too. (button.k-btn: as specific as a card's own button.primary / button.del, and later)
  const BTN = `
.k-btn, button.k-btn { display: inline-flex; align-items: center; justify-content: center; gap: var(--k-sp2); box-sizing: border-box; min-height: var(--k-tap); min-width: var(--k-tap);
  padding: 0 20px; border: 0; border-radius: var(--k-r3); font: 600 15px/1.2 var(--k-font-body); text-align: center; box-shadow: none; cursor: pointer; }
.k-btn.pri { background: var(--k-accent); color: var(--k-on-accent); }
.k-btn.sec { background: var(--k-surface-3); color: var(--k-ink); }
.k-btn.text { background: transparent; color: var(--k-accent); padding: 0 12px; }
.k-btn:disabled { opacity: .5; }
.k-btn .k-svg { width: 20px; height: 20px; flex: none; }
.k-ibtn, button.k-ibtn { display: inline-grid; place-items: center; box-sizing: border-box; width: var(--k-tap); height: var(--k-tap); min-width: var(--k-tap); min-height: var(--k-tap); flex: 0 0 var(--k-tap);
  padding: 0; margin: 0; border: 0; border-radius: var(--k-r3); background: transparent; color: var(--k-muted); font: 600 15px/1 var(--k-font-body); box-shadow: none; cursor: pointer; }
.k-ibtn:active { background: var(--k-surface-2); }
.k-ibtn .k-svg, .k-ibtn svg { width: 20px; height: 20px; }
.k-fab, button.k-fab { display: flex; align-items: center; justify-content: center; gap: var(--k-sp2); box-sizing: border-box; height: var(--k-fabh); min-height: var(--k-fabh); min-width: var(--k-fabh);
  padding: 0 20px 0 16px; border: 0; border-radius: var(--k-r2); background: var(--k-accent); color: var(--k-on-accent); font: 600 16px/1 var(--k-font-body); box-shadow: 0 6px 18px rgba(0,0,0,.45); cursor: pointer; }
.k-fab .k-svg, .k-fab svg { width: 24px; height: 24px; flex: none; }
.k-btn:focus-visible, .k-ibtn:focus-visible, .k-fab:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }`;

  const css = FIXED + TOAST + BTN;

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
    camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>',
  };
  const icon = (name, size = 24) => P[name] ? `<svg class="k-svg" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[name]}</svg>` : "";

  // ---------- mount ----------
  const done = new WeakSet();
  let sheet = null;
  function mount(root) {
    root = root || W.document;
    if (!root || done.has(root)) return false;
    done.add(root);
    try {
      if (!sheet) { sheet = new W.CSSStyleSheet(); sheet.replaceSync(css); }
      if (!("adoptedStyleSheets" in root)) throw new Error("no adoptedStyleSheets");
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    } catch (e) {
      // an older WebView: a <style> tag (in a document's head, or at the end of a shadow root)
      const st = W.document.createElement("style"); st.setAttribute("data-appkit", ""); st.textContent = css;
      (root.head || root).appendChild(st);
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
  // the + Log button's face: the plus line icon and the word
  const fab = (word = "Log") => `${icon("plus", 24)}<span class="k-fab-l">${word}</span>`;

  W.APPKIT = { version: 1, css, mount, mounted, icon, lineBtns, fab, ICONS: P };
  if (W.document) mount(W.document);
})();

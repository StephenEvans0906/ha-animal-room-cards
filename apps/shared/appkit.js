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
  // FAB 56. --k-it / --k-ib: the system insets, as each app already works them out (--it / --ib). Set on the document only:
  // a card's shadow root inherits them (and an app's own override, e.g. Siphon's --k-navh: 0 when the bar is a rail).
  const FIXED = `
:root {
  --k-sp1: 4px; --k-sp2: 8px; --k-sp3: 12px; --k-sp4: 16px; --k-sp5: 24px; --k-sp6: 32px;
  --k-r1: 12px; --k-r2: 16px; --k-r3: 24px; --k-r4: 28px;
  --k-fs-c: 13px; --k-fs-l: 14px; --k-fs-b: 16px; --k-fs-h: 18px; --k-fs-t: 22px; --k-fs-d: 30px;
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
.k-ibtn.on, button.k-ibtn.on { width: auto; flex: 0 0 auto; padding: 0 14px; background: var(--k-late); color: #1a0703; font-weight: 700; } /* (a delete waiting for its second tap says so) */
.k-ibtn .k-svg, .k-ibtn svg { width: 20px; height: 20px; }
.k-fab, button.k-fab { display: flex; align-items: center; justify-content: center; gap: var(--k-sp2); box-sizing: border-box; height: var(--k-fabh); min-height: var(--k-fabh); min-width: var(--k-fabh);
  padding: 0 20px 0 16px; border: 0; border-radius: var(--k-r2); background: var(--k-accent); color: var(--k-on-accent); font: 600 16px/1 var(--k-font-body); box-shadow: 0 6px 18px rgba(0,0,0,.45); cursor: pointer; }
.k-fab .k-svg, .k-fab svg { width: 24px; height: 24px; flex: none; }
.k-btn:focus-visible, .k-ibtn:focus-visible, .k-fab:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }`;

  // ---------- header (step 4): the app's logo + its title in its own display font, round icon-only buttons on a tonal fill;
  // 64 + the status bar; no hard line under it, a soft shadow instead. A heading the app moves focus to shows no ring.
  const BAR = `
.k-bar { display: flex; align-items: center; gap: var(--k-sp1); box-sizing: border-box; min-height: calc(var(--k-barh) + var(--k-it));
  padding-top: var(--k-it); padding-bottom: 0; padding-left: calc(var(--k-sp4) + var(--il, 0px)); padding-right: calc(var(--k-sp2) + var(--ir, 0px));
  background: var(--k-bg); border: 0; border-bottom: 0; box-shadow: 0 6px 14px -6px rgba(0,0,0,.65); flex-wrap: nowrap; }
.k-bar-logo { width: 36px; height: 36px; flex: none; border-radius: 10px; margin: 0 var(--k-sp2) 0 0; box-shadow: 0 1px 6px rgba(0,0,0,.5); object-fit: cover; }
.k-title, h1.k-title { flex: 1 1 auto; min-width: 0; margin: 0; padding: 0; font: var(--k-display-weight, 600) var(--k-fs-t)/1.2 var(--k-font-display); letter-spacing: 0; color: var(--k-title); overflow-wrap: break-word; }
.k-title:focus, .k-title:focus-visible { outline: none; }
.k-hbtn, button.k-hbtn { display: grid; place-items: center; box-sizing: border-box; width: var(--k-tap); height: var(--k-tap); min-width: var(--k-tap); min-height: var(--k-tap); flex: 0 0 var(--k-tap);
  margin: 0; padding: 0; border: 0; border-radius: var(--k-r3); background: transparent; color: var(--k-ink); font: 600 16px/1 var(--k-font-body); box-shadow: none; cursor: pointer; }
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
  font: 600 12px/1.2 var(--k-font-body); text-align: center; box-shadow: none; cursor: pointer; filter: none; opacity: 1; }
.k-nav .k-tab .k-tab-ic { display: grid; place-items: center; width: 56px; max-width: 100%; height: 32px; border-radius: var(--k-r2); line-height: 1; font-size: 20px; filter: none; opacity: 1; }
.k-nav .k-tab-ic .k-svg, .k-nav .k-tab-ic svg { width: 24px; height: 24px; }
.k-nav .k-tab .k-tab-l { display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: inherit; font-size: calc(12px * var(--k-navk, 1)); }
.k-nav .k-tab.on, .k-nav .k-tab[aria-selected="true"], .k-nav .k-tab[aria-current] { color: var(--k-ink); font-weight: 600; }
.k-nav .k-tab.on .k-tab-ic, .k-nav .k-tab[aria-selected="true"] .k-tab-ic, .k-nav .k-tab[aria-current] .k-tab-ic { background: var(--k-accent-soft); color: var(--k-accent); }
.k-tab:focus-visible { outline: 2px solid var(--k-accent); outline-offset: -4px; }
.k-nav .k-badge { position: absolute; top: 6px; left: calc(50% + 8px); box-sizing: border-box; min-width: 18px; height: 18px; margin: 0; padding: 0 5px; border-radius: 9px;
  background: var(--k-late); color: #1a0703; font: 700 11px/18px var(--k-font-body); text-align: center; }
.k-fab, button.k-fab { position: fixed; right: calc(var(--k-sp4) + var(--ir, 0px)); bottom: calc(var(--k-navbar) + var(--k-sp4) + var(--toastlift, 0px)); }`;

  const css = FIXED + TOAST + BTN + BAR + NAV;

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
  // the tab bar at big text (Android's font size up to 200%): when a label doesn't fit its fifth of the bar, all five shrink by
  // the same factor (--k-navk) until the widest fits (whole words, never "Mon…"; as Corkbark's fitNav did). Call it after
  // the bar is drawn and on resize.
  function fitNav(nav) {
    if (!nav || !nav.style) return;
    nav.style.setProperty("--k-navk", "1");
    let k = 1;
    for (const l of nav.querySelectorAll(".k-tab-l")) { const room = l.parentElement.clientWidth - 4, need = l.scrollWidth; if (room > 0 && need > room) k = Math.min(k, room / need); }
    if (k < 1) nav.style.setProperty("--k-navk", String(Math.max(0.5, Math.floor(k * 100) / 100)));
  }
  // the + Log button's face: the plus line icon and the word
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

  W.APPKIT = { version: 1, css, mount, mounted, icon, lineBtns, fab, hbtns, fitNav, ICONS: P };
  if (W.document) mount(W.document);
})();

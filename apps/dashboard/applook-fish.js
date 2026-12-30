// Fish Room in Siphon's look on a Home Assistant dashboard (dist/app-look.js; build/applook-fish.json lists what it needs:
// apps/shared/appkit.js, cards/applayout.js, the app's Species & Plant Guide and Breeding pages and this file). Never in the
// Siphon app (the app has its own shell, app/www/app.js) and never in the main bundle: a dashboard card draws as before
// unless its config says `layout: "app"` AND this resource is loaded (docs/design/applook/fish.md).
// What this file adds to a `layout: "app"` Fish Room card, all inside the card's own shadow root:
//   - the shell the app's app.js draws around the card: the bottom tab bar (Tanks / Today / Log / Money / More, the kit's
//     .k-nav) and a dashboard More screen (Search, Calculators, Tank Journal, Shopping List, Species & Plant Guide,
//     Export, About). The phone-only parts of the app's More (Siphon Pro, backups, phone reminders, widgets, the Home
//     Assistant link, Report A Problem, What's New, Maintenance Days and Away Dates kept on the phone) are not there.
//   - Siphon's palette and the kit's styles (APPKIT.mount), and placement in Home Assistant's view: every full-screen
//     page, sheet, menu, + Log and the tab bar stay inside the card's own column (left of a panel view's edge, right of
//     the sidebar) and start below Home Assistant's top bar (--alk-t / --alk-l / --alk-r, measured here).
//   - the card's Ask box (script.fish_assistant) on Tanks under the stat strip (and on More), a toast for every answer, and
//     room under the tab bar and + Log for the phone's system bar, also where Home Assistant's phone app reports no inset.
// Saves are the card's own: its forms, its scripts (on the dashboard the card runs FishLogic and writes Home Assistant's
// todo lists, as it always has), its toasts (Home Assistant shows them).
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : null;
  if (!W) return;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.LOOK) return;
  ARC.LOOK = { fish: true }; // (cards/animal-room-cards.js: no phone-only hints, no automatic renames, for any card on this page)
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TABS = [["tanks", "Tanks", "tank"], ["today", "Today", "today"], ["log", "Log", "log"], ["money", "Money", "money"], ["more", "More", "more"]]; // (the kit's icons, as app.js KIT_IC)
  const NAVH = 64;

  // ---------- styles (in the card's shadow root, after applayout.js's) ----------
  const CSS = `
:host { display: block; --it: 0px; --il: 0px; --ir: 0px; --ib: max(env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px)); --navh: ${NAVH}px; --navw: var(--alk-l, 0px);
  --k-bg: #0a181e; --k-surface: #10232a; --k-surface-2: #163038; --k-surface-3: #1d3b45; --k-line: rgba(147,174,181,.16); --k-ink: #e8eef0; --k-muted: #a3bbc1; --k-accent: #5fe0d0; --k-on-accent: #03272b; --k-accent-soft: rgba(95,224,208,.16); --k-title: var(--k-accent); --k-warn: #f2b14c; --k-late: #ff8a7a; --k-ok: #5fd39b;
  --k-font-display: Roboto, system-ui, -apple-system, "Segoe UI", sans-serif; --k-display-weight: 600; --k-it: 0px; --k-ib: var(--ib); --k-navh: ${NAVH}px; --k-navbar: calc(var(--navh) + var(--ib));
  --k-sp1: 4px; --k-sp2: 8px; --k-sp3: 12px; --k-sp4: 16px; --k-sp5: 24px; --k-sp6: 32px; --k-r1: 12px; --k-r2: 16px; --k-r3: 24px; --k-r4: 28px;
  --k-fs-s: 12px; --k-fs-c: 13px; --k-fs-l: 14px; --k-fs-b: 16px; --k-fs-h: 18px; --k-fs-t: 22px; --k-fs-d: 30px; --k-tap: 48px; --k-barh: 64px; --k-fabh: 56px;
  --k-font-body: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: #0a181e; }
/* the phone's system bar (Android's 3-button bar, the iPhone's home bar): the tab bar and + Log stay above it. Home
   Assistant's phone app can report 0 for the inset (its page draws under the bar anyway), so a touch screen keeps at
   least 48px clear */
@media (pointer: coarse) { :host { --ib: max(env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px), 48px); } }
/* the page's own header stays under Home Assistant's top bar while the page scrolls */
ha-card.app > .appbar { top: var(--alk-t, 0px); }
ha-card.app { min-height: calc(100vh - var(--alk-t, 0px)); }
/* every full-screen page, sheet and dialog: inside the card's column, below Home Assistant's top bar */
.overlay, .amenu-back, .phv, .coachdim, .phsrc { top: var(--alk-t, 0px) !important; left: var(--alk-l, 0px) !important; right: var(--alk-r, 0px) !important; }
.overlay.apptab, .overlay:has(> .tpage), #alkmore { bottom: calc(var(--navh) + var(--ib)) !important; }
.amenu { top: calc(var(--alk-t, 0px) + 56px) !important; right: calc(var(--alk-r, 0px) + 8px) !important; max-width: calc(100% - 16px); }
.amenu.up { top: auto !important; }
.xfab, .k-fab, button.k-fab, .fab { right: calc(var(--alk-r, 0px) + 16px) !important; bottom: calc(var(--navh) + var(--ib) + 16px + var(--toastlift, 0px)) !important; }
.onbceleb, .coachbub { left: calc(var(--alk-l, 0px) + 12px) !important; right: calc(var(--alk-r, 0px) + 12px) !important; }
@media (min-width: 840px) and (min-height: 500px) {
  /* a wide screen keeps the bottom bar (the app's rail is the app's own shell): + Log stays above it */
  .xfab { bottom: calc(var(--navh) + var(--ib) + 16px + var(--toastlift, 0px)) !important; }
  #ov:has(> .tpage) { left: calc(var(--alk-l, 0px) + clamp(300px, 32vw, 400px)) !important; }
}
/* phone-only words and buttons (the app's own shell answers them; a dashboard has none of it) */
#ed_remhint, [data-sitter], #todaypro, .ptag, #ex_jsonnp, #restoreopen, [data-widget], #widgettip, .kv:has(#ex_json) { display: none !important; } /* (and the backup file: backups are the app's) */
/* More covers the card's page: its + Log is not More's */
:host([data-alkmore]) .xfab, :host([data-alkmore]) .amenu, :host([data-alkmore]) .amenu-back { display: none !important; }
/* the bottom tab bar (the kit's .k-nav) in the card's column */
#alknav { position: fixed; z-index: 998; left: var(--alk-l, 0px); right: var(--alk-r, 0px); bottom: 0; }
#alknav.cover { visibility: hidden; }
#alknav .k-tab { font-family: inherit; }
#alknav .k-badge { background: var(--k-late); color: #2a0600; font-size: 11px; font-weight: 700; display: grid; place-items: center; }
#alknav .k-badge[hidden] { display: none; }
#alknav svg { display: block; }
/* More (the dashboard's): the app's list of rows in groups */
#alkmore { position: fixed; z-index: 990; top: var(--alk-t, 0px); left: var(--alk-l, 0px); right: var(--alk-r, 0px); overflow-y: auto; overscroll-behavior: contain; background: var(--k-bg); color: var(--k-ink); font-family: Roboto, system-ui, -apple-system, "Segoe UI", sans-serif; }
#alkmore[hidden] { display: none; }
#alkmore .appbar { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 4px; min-height: 64px; padding: 0 4px 0 16px; background: var(--k-bg); }
#alkmore .appbar .mark { width: 32px; height: 32px; flex: none; margin-right: 8px; }
#alkmore .appbar h1 { margin: 0; flex: 1 1 auto; font-size: 22px; font-weight: 600; color: var(--k-title); }
#alkmore .alkin { max-width: 640px; margin: 0 auto; padding: 0 16px 32px; box-sizing: border-box; }
#alkmore h2.k-sect { margin: 24px 4px 8px; font-size: 14px; font-weight: 600; color: var(--k-title); }
#alkmore .k-row { color: var(--k-ink); font: inherit; text-align: left; background: none; border-radius: 0; justify-content: flex-start; }
#alkmore .k-row-av { width: 40px; height: 40px; border-radius: 12px; background: var(--k-surface-2); color: var(--k-accent); display: grid; place-items: center; flex: none; }
#alkmore .k-row-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
#alkmore .k-row-t { font-size: 16px; font-weight: 500; overflow-wrap: anywhere; }
#alkmore .k-row-sub { font-size: 13px; color: var(--k-muted); margin-top: 2px; overflow-wrap: anywhere; }
#alkmore .k-chev { color: var(--k-muted); flex: none; }
#alkmore .al-ask { padding: 12px 14px; background: var(--k-surface); border-radius: 16px; }
#alkmore .al-ask .ask { margin: 0; }
#alkmore .alknote { margin: 16px 4px 0; font-size: 13px; color: var(--k-muted); }
/* the Ask box on Tanks, under the stat strip (the dashboard's: the Siphon app has none) */
#alkask { padding: 0 16px; }
#alkask .al-ask { padding: 12px 14px; background: var(--k-surface); border-radius: 16px; }
#alkask .al-ask .ask { margin: 0; }
#alkask .answer { margin-top: 8px; overflow-wrap: anywhere; }
`;

  // ---------- where the card sits in Home Assistant's view ----------
  // --alk-l / --alk-r: the card's left and right edges (Home Assistant's sidebar on the left, the view's edge on the right);
  // --alk-t: where Home Assistant's top bar ends (the card's offset in the page at the top: it scrolls with the window)
  function place(card) {
    if (!card.isConnected) return;
    const r = card.getBoundingClientRect(), vw = W.document.documentElement.clientWidth || W.innerWidth || 0;
    const sy = W.scrollY || W.pageYOffset || 0;
    let head = parseFloat(W.getComputedStyle(card).getPropertyValue("--header-height"));
    if (!(head >= 0)) head = 56;
    const off = r.top + sy;
    if (card._alkTop == null || (sy === 0 && r.top >= 0)) card._alkTop = off >= 0 && off <= head + 64 ? Math.round(off) : head;
    const set = (k, v) => { const s = `${Math.max(0, Math.round(v))}px`; if (card.style.getPropertyValue(k) !== s) card.style.setProperty(k, s); };
    set("--alk-t", card._alkTop); set("--alk-l", r.left); set("--alk-r", vw ? vw - r.right : 0);
  }

  // ---------- the tab bar ----------
  const icon = (n) => (W.APPKIT && W.APPKIT.icon ? W.APPKIT.icon(n) : ARC.APP ? ARC.APP.ic({ tank: "tank", today: "today", log: "journal", money: "wallet", more: "menu" }[n]) : "");
  function navEl(card) {
    let nav = card._alkNav;
    if (nav) return nav;
    nav = card._alkNav = W.document.createElement("div");
    nav.id = "alknav"; nav.className = "k-nav";
    nav.innerHTML = `<div role="tablist" aria-label="Sections" class="k-nav-in">${TABS.map(([k, n, i]) => `<button type="button" role="tab" class="k-tab" id="alk_${k}" data-alknav="${k}" aria-selected="false" tabindex="-1"><span class="k-tab-ic">${icon(i)}</span><span class="k-tab-l">${n}</span>${k === "today" ? '<span class="k-badge" id="alkdue" aria-hidden="true" hidden></span>' : ""}</button>`).join("")}</div>`;
    const btns = [...nav.querySelectorAll("[data-alknav]")];
    btns.forEach((b) => {
      b.addEventListener("click", () => go(card, b.dataset.alknav, true));
      b.addEventListener("keydown", (e) => {
        if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
        e.preventDefault(); const i = btns.indexOf(b), n = btns[(i + (e.key === "ArrowRight" ? 1 : btns.length - 1)) % btns.length]; n.focus(); go(card, n.dataset.alknav, false);
      });
    });
    return nav;
  }
  // the tab names whole at the phone's big text: all five shrink together until the widest fits (the kit's fitNav, as the
  // app's own tab bar; "Mon…" in a wide font such as DejaVu Sans at 200%, test5009). Again when the bar's width or text
  // size changes, not on every draw.
  function fitTabs(card, force) {
    const nav = card._alkNav; if (!nav || !nav.isConnected || !W.APPKIT || !W.APPKIT.fitNav) return;
    const sig = `${nav.clientWidth}|${W.getComputedStyle(nav).fontSize}`;
    if (!force && card._alkFit === sig) return;
    card._alkFit = sig; W.APPKIT.fitNav(nav);
  }
  const tabOf = (card) => (card._alkMore ? "more" : (card._state && card._state.appTab) || "tanks");
  function mark(card) {
    const nav = card._alkNav; if (!nav) return;
    const tab = tabOf(card);
    nav.querySelectorAll("[data-alknav]").forEach((b) => { const on = b.dataset.alknav === tab; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
    const told = card._alkTold || {};
    const R = card.shadowRoot, sheet = !!(R && [...R.children].some((e) => e.matches && e.matches(".overlay.bsheet")));
    // (a tank page keeps the bar, as in the app; a form, a sheet or a dialog covers it)
    const cover = !card._alkMore && !!told.cover && !(told.tpage && !sheet);
    nav.classList.toggle("cover", cover);
    if (cover) nav.setAttribute("inert", ""); else nav.removeAttribute("inert");
    const b = nav.querySelector("#alkdue"), due = +told.due || 0;
    if (b) { b.textContent = due > 99 ? "99+" : String(due || ""); b.hidden = !due; }
    const t = nav.querySelector("#alk_today"); if (t) t.setAttribute("aria-label", due ? `Today, ${due} Due` : "Today");
  }
  // a new tab starts at its top. (A page that was open had a history entry, _historySync; taking it back makes the browser
  // put the old scroll position back a moment later, so the top is set again after that.)
  function toTop() {
    try { W.scrollTo(0, 0); } catch (e) { return; }
    const again = () => { try { W.scrollTo(0, 0); W.requestAnimationFrame(() => W.scrollTo(0, 0)); } catch (e) { /* no window */ } };
    W.addEventListener("popstate", again, { once: true });
    setTimeout(() => W.removeEventListener("popstate", again), 800);
  }
  // a tab: Tanks / Today / Money are the card's own (appTab), Log is applayout.js's page (as app.js cardTab), More is ours
  function go(card, tab, focus) {
    const s = card._state || {};
    if (tab === "more") {
      if ((s.open || (s.modal && s.modal !== "money") || s.editLog) && card._backdropClose && !card._backdropClose("x")) return; // a typed form asks first
      if (s.open || (s.modal && s.modal !== "money") || s.logSheet || s.sortSheet || s.appMenu) { Object.assign(s, { open: null, modal: s.modal === "money" ? "money" : null, logSheet: false, sortSheet: false, appMenu: null }); }
      card._alkMore = true; card._render();
      const m = card.shadowRoot.getElementById("alkmore");
      if (m) m.scrollTop = 0;
      if (focus) { try { card.shadowRoot.getElementById("alkmoretitle").focus({ preventScroll: true }); } catch (e) { /* no focus */ } }
      return;
    }
    const was = card._alkMore; card._alkMore = false;
    let ok;
    if (tab === "log") {
      if (s.appTab === "log" && !s.open && !s.modal) { card._render(); ok = true; }
      else if (card.appTab("today") === false) ok = false;
      else { card._state.appTab = "log"; card._tabSwitch = true; card._render(); ok = true; }
    } else ok = card.appTab(tab);
    if (ok === false) { card._alkMore = was; card._render(); return; }
    if (was && ok !== false && tab === s.appTab) card._render();
    toTop();
    if (focus) { try { const el = [card.shadowRoot.querySelector("#apptitle"), card.shadowRoot.querySelector("#mtitle")].find((x) => x && !x.closest("[inert]")); if (el) el.focus({ preventScroll: true }); } catch (e) { /* no focus */ } }
  }

  // ---------- More (the dashboard's) ----------
  const ROWS = (card) => {
    const has = (m) => typeof card[m] === "function";
    const ic = (n) => (ARC.APP ? ARC.APP.ic(n) : "");
    const row = (k, i, t, sub) => `<button type="button" class="k-row mrow" data-alkmore="${k}"><span class="k-row-av">${ic(i)}</span><span class="k-row-main"><span class="k-row-t">${esc(t)}</span>${sub ? `<span class="k-row-sub">${esc(sub)}</span>` : ""}</span><span class="k-chev">${ic("chev")}</span></button>`;
    const grp = (id, title, rows) => (rows.trim() ? `<h2 class="k-sect" id="${id}">${esc(title)}</h2><div class="k-group" role="group" aria-labelledby="${id}">${rows}</div>` : "");
    const tanks = (() => { try { return card._model().tanks.filter((t) => !t.archived && !t.planned).length; } catch (e) { return 0; } })();
    return `${grp("alkg_tools", "Tools", `${row("search", "search", "Search", "Every Tank, Entry And Supply")}
      ${row("calc", "calc", "Calculators", "Water Change, Dosing, Volume")}
      ${ARC.GUIDE && has("_sgdOn") ? row("guide", "leaf", "Species & Plant Guide", "Care Cards And Tankmates") : ""}
      ${has("_shopHtml") ? row("shop", "cart", "Shopping List", "What To Buy Next") : ""}`)}
      ${grp("alkg_data", "Your Data", `${has("_jnOn") && card._jnOn() ? row("journal", "journal", "Tank Journal", "Every Tank's Record As A PDF") : ""}
      ${row("export", "download", "Export", "Spreadsheet Files Of Tanks, Log And Money")}`)}
      ${grp("alkg_help", "Help", `${row("about", "info", "About", `Siphon's Look On Home Assistant · ${tanks} Tank${tanks === 1 ? "" : "s"}`)}`)}`;
  };
  function moreHtml(card) {
    const mk = ARC.APP && ARC.APP.MARK ? ARC.APP.MARK.replace('class="mark"', 'class="mark k-bar-logo"') : "";
    const about = card._alkAbout ? `<p class="alknote" id="alkabout">Your tanks, log and money come from Home Assistant's Fish Room lists, so everything here is what the Fish Room card shows. Siphon Pro, backups, phone reminders and widgets are in the Siphon app only.</p>` : "";
    const askOn = !(card._config && card._config.ask === false) && typeof card._askHtml === "function";
    // the Fish Room card's Ask box (script.fish_assistant): log in your own words or ask, as on the classic page
    const ask = askOn ? `<h2 class="k-sect" id="alkg_ask">Ask</h2><div class="al-ask" role="group" aria-labelledby="alkg_ask">${card._askHtml("Log Or Ask Anything…")}<p class="alknote">Log in your own words, ask a question, or change this page's settings.</p></div>` : "";
    return `<div class="appbar k-bar">${mk}<h1 id="alkmoretitle" class="k-title" tabindex="-1">More</h1></div><div class="alkin">${ROWS(card)}${ask}${about}</div>`;
  }
  function moreAct(card, k) {
    const s = card._state;
    // (Money's page under More is closed first, as the app's More goes back to Tanks before Calculators)
    if (k !== "about" && (s.appTab === "money" || s.modal === "money")) { card._alkMore = false; card.appTab("tanks"); }
    const page = (o) => { card._alkMore = false; Object.assign(s, { open: null, editLog: null, confirmDel: null }, o); card._alkBack = true; card._render(); };
    try {
      if (k === "search") page({ modal: "search", q: "" });
      else if (k === "calc") { card._alkMore = false; card._alkBack = true; card._calcOpen(null, null); }
      else if (k === "journal") { card._alkMore = false; card._alkBack = true; Promise.resolve(card._jnOpen("all", null)).catch(() => card._toast("⚠️ Couldn't Open The Tank Journal")); }
      else if (k === "shop") page({ modal: "shop" });
      else if (k === "export") page({ modal: "export" });
      else if (k === "guide") { card._alkMore = false; card._alkBack = true; ARC.GUIDE.open(card, ""); }
      else if (k === "about") { card._alkAbout = !card._alkAbout; card._render(); card._toast(card._alkAbout ? "ℹ️ About: Shown Below The List" : "ℹ️ About: Hidden"); }
    } catch (e) { card._toast(`⚠️ Couldn't Open That: ${(e && e.message) || e}`); }
  }
  function moreEl(card) {
    let m = card._alkMoreEl;
    if (!m) {
      m = card._alkMoreEl = W.document.createElement("div");
      m.id = "alkmore"; m.setAttribute("role", "region"); m.setAttribute("aria-labelledby", "alkmoretitle");
      m.addEventListener("click", (e) => {
        const t = e.target.closest ? e.target : null; if (!t) return;
        if (t.closest("#askbtn")) { card._ask("fish_assistant"); return; }
        if (t.closest("#ansclose")) { Object.assign(card._state, { answer: null, askConv: null }); card._render(); return; }
        const b = t.closest("[data-alkmore]"); if (b) moreAct(card, b.dataset.alkmore);
      });
      m.addEventListener("keydown", (e) => { if (e.target && e.target.id === "asktext" && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); card._ask("fish_assistant"); } });
    }
    const html = moreHtml(card);
    if (m._html !== html) { m.innerHTML = html; m._html = html; }
    return m;
  }

  // ---------- after each draw of a `layout: "app"` card ----------
  function after(card) {
    const R = card.shadowRoot; if (!R) return;
    if (!card._alkInit) {
      card._alkInit = true;
      if (W.APPKIT && W.APPKIT.mount) W.APPKIT.mount(R);
      if (W.APPKIT && W.APPKIT.watch) W.APPKIT.watch(R);
      card.addEventListener("siphon-apptab", (e) => { card._alkTold = e.detail || {}; mark(card); });
      const again = () => { place(card); fitTabs(card, true); };
      W.addEventListener("resize", again);
      if (W.ResizeObserver) new W.ResizeObserver(again).observe(card);
    }
    place(card);
    // a page opened from More: closing it comes back to More (as the app's moreBack)
    const s = card._state || {};
    if (card._alkBack && !s.modal && !s.open) { card._alkBack = false; if (s.appTab !== "money") card._alkMore = true; }
    else if (card._alkBack && s.modal === "money" && s.appTab === "money") card._alkBack = false;
    const nav = navEl(card);
    if (card._alkMore) { const m = moreEl(card); m.hidden = false; if (m.parentNode !== R || m.nextSibling !== null && m.nextSibling !== nav) R.appendChild(m); }
    else if (card._alkMoreEl) { card._alkMoreEl.hidden = true; if (card._alkMoreEl.parentNode) card._alkMoreEl.remove(); }
    if (nav.parentNode !== R || R.lastChild !== nav) R.appendChild(nav);
    fitTabs(card);
    // the card's page under More: out of reach while More covers it
    const hc = R.querySelector(":scope > ha-card.app");
    if (hc) { if (card._alkMore) hc.setAttribute("inert", ""); else hc.removeAttribute("inert"); }
    if (card._alkMore) card.setAttribute("data-alkmore", ""); else card.removeAttribute("data-alkmore");
    mark(card);
  }

  // ---------- hooks on the card ----------
  function hook(C) {
    if (!C || C.prototype._alkHooked) return;
    C.prototype._alkHooked = true;
    const P = C.prototype;
    // the dashboard bundle keeps the app layout's methods in its extras file (build/split.js): the look waits for it
    const app0 = P._app;
    const extrasIn = () => !(ARC.chunk && ARC.chunk.has && ARC.chunk.has("extras")) || !!ARC.fishExtras;
    P._app = function () { return app0.call(this) && extrasIn(); };
    // photos: Home Assistant's media folder beside this browser's own (apps/shared/photosync.js, docs/launch/roomapps-photosync.md)
    const ph0 = P._P;
    P._P = function () { const base = ph0 ? ph0.call(this) : ARC.photos; return W.PhotoSync && base && this._app() ? W.PhotoSync.forCard(this, "siphon", base) : base; };
    const ask0 = P._ask;
    P._ask = async function (svc, ...a) {
      if (!this._app()) return ask0.call(this, svc, ...a);
      const box = this.shadowRoot && this.shadowRoot.getElementById("asktext");
      if (box && !box.value.trim() && !this._state.asking) { this._toast("Type What To Log Or Ask First"); try { box.focus(); } catch (e) { /* no focus */ } return; }
      const was = this._state.answer;
      const out = await ask0.call(this, svc, ...a);
      const x = this._state.answer;
      if (x && x !== was) {
        if (/^⚠️ Couldn't reach Gemini/.test(x.reply)) this._toast(`⚠️ Couldn't Reach Gemini: ${String(x.reply).replace(/^⚠️ Couldn't reach Gemini: /, "").replace(/\. Nothing was logged\.$/, "").slice(0, 80)}`);
        else if (!(x.done || []).length) this._toast((x.failed || []).length ? `⚠️ ${x.failed.length} Not Logged` : "✅ Gemini Answered");
      }
      return out;
    };
    const css0 = P._styleExtra;
    P._styleExtra = function (...a) { return (css0 ? css0.apply(this, a) : "") + (this._app() ? CSS : ""); };
    const r0 = P._render;
    P._render = function (...a) {
      const out = r0.apply(this, a);
      try { if (this._app()) after(this); else if (this._alkNav && this._alkNav.parentNode) this._alkNav.remove(); } catch (e) { /* the card as drawn */ }
      return out;
    };
    const redraw = () => W.document && W.document.querySelectorAll && walk(W.document, (c) => { if (c._config && c._config.layout === "app" && c._hass) { try { c._render(); } catch (e) { /* next update */ } } });
    if (!extrasIn() && ARC.chunk) { const p = ARC.chunk("extras"); if (p && p.then) p.then(redraw, () => {}); }
    redraw();
  }
  // every Fish Room card on the page, also inside Home Assistant's shadow roots
  function walk(root, fn, depth = 0) {
    if (depth > 30 || !root.querySelectorAll) return;
    for (const el of root.querySelectorAll("*")) { if (el.localName === "fish-room-card") fn(el); if (el.shadowRoot) walk(el.shadowRoot, fn, depth + 1); }
  }
  // applayout.js's helpers that would act on any Fish Room card once loaded: only for the app look's own cards
  function guardApp() {
    const A = ARC.APP; if (!A || A._alkGuard) return;
    A._alkGuard = true;
    ["spFindHtml", "spFindBind"].forEach((k) => { const f = A[k]; if (typeof f === "function") A[k] = function (card, ...a) { return card && card._app && card._app() ? f.call(this, card, ...a) : k === "spFindHtml" ? "" : undefined; }; });
    // Tanks: the card's Ask box (script.fish_assistant) under the stat strip, bound by the card itself (_bindCommon). Not
    // while More is up: More draws its own (one #asktext in the card at a time)
    const t0 = A.tanksHtml;
    if (typeof t0 === "function") A.tanksHtml = function (card, ...a) { const html = t0.call(this, card, ...a); return card && card._app && card._app() && !card._alkMore ? askMain(card, html) : html; };
  }
  const askOn = (card) => !(card._config && card._config.ask === false) && typeof card._askHtml === "function";
  function askMain(card, html) {
    if (!askOn(card)) return html;
    const at = html.indexOf('<div class="filters');
    if (at < 0) return html; // (no tanks yet: the welcome page)
    const box = `<div id="alkask" class="kmain"><h2 class="k-sect" id="alkg_askm">Ask</h2><div class="al-ask" role="group" aria-labelledby="alkg_askm">${card._askHtml("Log Or Ask Anything…")}</div></div>`;
    return html.slice(0, at) + box + html.slice(at);
  }
  guardApp();
  if (W.customElements) {
    const C = W.customElements.get("fish-room-card");
    if (C) hook(C); else W.customElements.whenDefined("fish-room-card").then(() => { guardApp(); hook(W.customElements.get("fish-room-card")); });
  }
  ARC.LOOK.fishHook = hook; ARC.LOOK.fishPlace = place; // (tests)
})();

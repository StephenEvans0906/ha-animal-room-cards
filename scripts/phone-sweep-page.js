// The page half of scripts/phone-sweep.js: Siphon's screens and the checks run on each, in the page (after the made-up
// tanks of scripts/store-shots.js are in). The Node half picks the phone (size, insets, text size, keyboard) and calls
// window.__PS.run(name) to set a scene up, then window.__PS.audit(opts) to measure what is wrong on screen.
// Scenes are the iPhone sweep's (app/ios/scripts/sweep-page.js) plus the full-screen pages it leaves out.
(function () {
  var BS = "Planted Community";
  var $ = function (id) { return document.getElementById(id); }, card = function () { return document.querySelector("fish-room-card"); };
  var root = function () { return card().shadowRoot; }, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var vis = function (e) { if (!e || !e.getClientRects().length) return false; var r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; var cs = getComputedStyle(e); if (cs.visibility === "hidden" || cs.opacity === "0") return false; var d = e.closest && e.closest("details:not([open])"); return !d || !!(e.closest("summary") && e.closest("summary").parentElement === d); };
  var all = function (sel) { var R = card() && root(); return (R ? [].slice.call(R.querySelectorAll(sel)) : []).concat([].slice.call(document.querySelectorAll(sel))); };
  async function find(sel, text, ms) {
    for (var t = 0; t < (ms || 5000); t += 100) {
      var el = all(sel).find(function (e) { return vis(e) && (!text || (text.test ? text.test(e.textContent.trim()) : e.textContent.indexOf(text) >= 0)); });
      if (el) return el; await wait(100);
    }
    throw new Error("not found: " + sel + (text ? " " + text : ""));
  }
  async function click(sel, text, ms) { (await find(sel, text)).click(); await wait(ms || 600); }
  function deep() { var a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; }
  function blur() { var a = deep(); if (a && a.blur) a.blur(); }
  function top() { var o = root().getElementById("ov"); if (o) { o.scrollTop = 0; var m = o.querySelector(".modal"); if (m) m.scrollTop = 0; } document.scrollingElement.scrollTop = 0; }
  async function reset() {
    blur();
    var so = $("sitterov"); if (so && vis(so)) { var sx = so.querySelector(".stx"); if (sx) sx.click(); await wait(400); }
    if (window.ARC && window.ARC.AWAY && window.ARC.AWAY.isOpen()) { window.ARC.AWAY.close(); await wait(300); }
    for (var id of ["proclose", "probclose", "si_close"]) { var b = $(id); if (b && vis(b)) { b.click(); await wait(300); } }
    if ($("tips") && !$("tips").classList.contains("hidden")) { var sk = $("tipskip"); if (sk) sk.click(); }
    var mb = $("moreback"); if (mb && vis(mb)) { mb.click(); await wait(300); }
    var c = card(); if (c._pv && c._phClose) c._phClose();
    Object.assign(c._state, { open: null, modal: null, logSheet: false, sharing: null, appMenu: null, sortSheet: false, editing: null, adding: false, confirmArch: null, editLog: null, confirmDel: null, moving: null });
    c._render(); await wait(300);
  }
  async function nav(id) { await reset(); $(id).click(); await wait(700); top(); }
  async function tank(name, tab) { await nav("nav_tanks"); await click(".tc, .tr", name); top(); if (tab) { await click("#tt-" + tab); top(); } }
  async function tankMenu(name) { await tank(name || BS); await click("#tpmenu, #appmenu"); }
  async function moreRow(k) { await nav("nav_more"); await click('[data-more="' + k + '"]', null, 800); top(); }
  async function logKind(k, several) { await nav("nav_tanks"); await click("#appfab"); if (several) { if ((await find("#logmulti")).getAttribute("aria-pressed") !== "true") await click("#logmulti"); await click("#logall"); } else { var t = all("[data-logtank]").filter(vis); if (t.length && !t.some(function (x) { return x.getAttribute("aria-pressed") === "true" || x.classList.contains("on"); })) { t[0].click(); await wait(300); } } if (k) await click('[data-logkind="' + k + '"]'); }
  // the layers on screen, bottom to top: the card's popup, its sheets and menus, the app's sheets, the Pet Sitter Sheet
  var LAYERS = "#ov .modal, #sheetov .modal, #sortov .modal, .lsheet, .amenu, .ptlview, .pvov, #prosheet .sheet, #probsheet .sheet, #tips .sheet, #sheetimp .sibox, #sitterov, #awayov, #awayov .awform";
  function layers() { var l = all(LAYERS).filter(function (e) { return vis(e) && !e.closest(".hidden"); }); return l; }
  // the layer on top: the last one whose middle is really drawn (z-order, not document order)
  function sheet() {
    var l = layers(); if (!l.length) return null;
    var hit = l.filter(function (e) { var r = e.getBoundingClientRect(), x = Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2)), y = Math.min(innerHeight - 2, Math.max(1, r.top + Math.min(r.height / 2, 60))); var t = at(x, y); return t && inside(e, t); });
    return (hit.length ? hit : l)[(hit.length ? hit : l).length - 1];
  }
  var scrolls = function (e) { return e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY); };
  function scroller(el) {
    if (el && el.querySelectorAll) { if (scrolls(el)) return el; var inner = [].slice.call(el.querySelectorAll("*")).filter(function (x) { return vis(x) && scrolls(x); }).sort(function (a, b) { return b.clientHeight - a.clientHeight; })[0]; if (inner) return inner; }
    for (var e = el; e; e = e.parentElement || (e.getRootNode && e.getRootNode().host)) { if (e.nodeType === 1 && scrolls(e)) return e; }
    return document.scrollingElement;
  }
  function scrollUp(el) { for (var e = up(el); e; e = up(e)) { if (e.nodeType === 1 && scrolls(e)) return e; } return document.scrollingElement; }
  function scrollAt(where) { var m = sheet(), s = scroller(m || document.body); var max = s.scrollHeight - s.clientHeight; s.scrollTop = where === "end" ? max : where === "mid" ? Math.round(max / 2) : 0; }
  function field(sel) {
    var m = sheet() || root();
    var list = sel === "first" || sel === "last" ? [].slice.call(m.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=date]):not([type=range]):not([type=color]), textarea")).filter(vis) : all(sel).filter(vis);
    var f = sel === "last" ? list[list.length - 1] : list[0];
    if (!f) throw new Error("no text box " + sel);
    return f;
  }
  // [name, set up, text box to type in]
  var scenes = [
    ["tanks", async function () { await nav("nav_tanks"); }],
    ["tanks-menu", async function () { await nav("nav_tanks"); await click("#appmenu"); }],
    ["sort-tanks", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#sortopen"); }],
    ["search", async function () { await nav("nav_tanks"); await click("#searchbtn"); }, "first"],
    ["add-tank", async function () { await nav("nav_tanks"); await click("#addtankbtn", null, 900); }, "first"],
    ["tank-overview", async function () { await tank(BS); }],
    ["tank-menu", async function () { await tankMenu(); }],
    ["tank-water", async function () { await tank(BS, "water"); }],
    ["tank-water-overlay", async function () { await tank(BS, "water"); var b = root().querySelector('[data-wover]:not([data-wover=""])'); if (b) { b.click(); await wait(300); } var d = root().querySelector("[data-wdose]"); if (d) { d.click(); await wait(300); } var k = root().querySelector(".wkey"); if (k) k.scrollIntoView({ block: "center" }); }],
    ["tank-livestock", async function () { await tank(BS, "livestock"); }],
    ["tank-photos", async function () { await tank(BS, "photos"); }],
    ["tank-log", async function () { await tank(BS, "log"); }, "last"],
    ["edit-tank", async function () { await tank(BS); await click("#editbtn", null, 900); }, "first"],
    ["edit-tank-dose", async function () { await tank(BS); await click("#editbtn", null, 900); root().querySelectorAll("#ov details").forEach(function (d) { d.open = true; }); var a = root().querySelector('[data-addrow="dose"]'); if (a) { a.click(); await wait(400); } }, ".r-amt"],
    ["move-livestock", async function () { await tank(BS); await click("#movebtn", null, 900); }],
    ["share-tank", async function () { await tank(BS); await click("#sharebtn", null, 2500); }],
    ["journal", async function () { await moreRow("journal"); await click("#jnopen", null, 1500); }],
    ["pet-sitter", async function () { await nav("nav_more"); await click('[data-more="sitter"]', null, 1500); var b = all("#sitterov button, .sitpick button, [data-sitpick]").filter(vis); if (!vis($("sitterov")) && b.length) { b[0].click(); await wait(1200); } }, "first"],
    ["will-it-fit", async function () { await tank(BS, "livestock"); await click("#fitbtn"); }, "#fitq"],
    ["today", async function () { await nav("nav_today"); }],
    ["log-sheet", async function () { await logKind(""); }],
    ["log-water-change", async function () { await logKind("wc"); }, "last"],
    ["log-water-test", async function () { await logKind("test"); }, "first"],
    ["log-livestock", async function () { await logKind("added"); }, "first"],
    ["log-loss", async function () { await logKind("loss"); }, "last"],
    ["log-health", async function () { await logKind("health"); }, "first"],
    // (Cause Of Loss and the Health Log, tests 2020-2023: an open case on the tank page and on Today)
    ["tank-health", async function () { var r = await card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { tank: BS, type: "health", what: "Neon Tetra", note: "Two fish with salt grains on their fins", extra: { symptoms: ["White Spots", "Clamped Fins"] } }, return_response: true }); void r; await wait(300); await tank(BS); }],
    ["today-health", async function () { await nav("nav_today"); }],
    ["tank-losses", async function () { await card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { tank: BS, type: "loss", what: "Ember Tetras", count: 1, extra: { cause: "disease" } }, return_response: true }); await wait(300); await tank(BS, "livestock"); }],
    ["log-several", async function () { await logKind("", true); }],
    ["money", async function () { await nav("nav_money"); }],
    ["money-add", async function () { await nav("nav_money"); await click("#moneyadd"); }],
    ["purchase", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#buyopen", null, 900); }, "last"],
    ["sale", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#saleopen", null, 900); }, "first"],
    ["breeding", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#bropen", null, 900); }],
    ["plan-a-tank", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#plnopen", null, 900); }],
    ["species-guide", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#sgdopen", null, 900); }, "first"],
    ["calculators", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#calcopen", null, 900); }, "first"],
    ["export", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#exportopen", null, 900); }],
    ["more", async function () { await nav("nav_more"); }],
    ["pro-paywall", async function () { await reset(); $("proget").click(); await wait(1500); }],
    ["more-pro", async function () { await moreRow("pro"); }],
    ["phone-data-backup", async function () { await moreRow("backup"); }],
    ["restore-paste", async function () { await moreRow("backup"); var p = $("pasteopen"); if (p && vis(p)) { p.click(); await wait(400); } else { await moreRow("import"); $("pasteopen").click(); await wait(400); } }, "#pastetext"],
    ["more-reminders", async function () { await moreRow("reminders"); }],
    ["more-import", async function () { await moreRow("import"); }],
    ["quick-tips", async function () { await reset(); await nav("nav_more"); await click('[data-more="tips"], #tipsopen', null, 900); }],
    ["help", async function () { await moreRow("help"); }],
    ["report-problem", async function () { await moreRow("help"); await click("#probopen", null, 900); }, "#probwhat"],
    ["about-privacy", async function () { await moreRow("about"); }],
    ["shopping-list", async function () { await nav("nav_tanks"); var c = card(); Object.assign(c._state, { open: null, modal: "shop" }); c._render(); await wait(500); }, "#shop_new"],
    ["auto-doses", async function () { await tank(BS); var c = card(); Object.assign(c._state, { modal: "autodose", adEdit: null }); c._render(); await wait(500); }],
    ["auto-doses-form", async function () { await tank(BS); var c = card(); Object.assign(c._state, { modal: "autodose", adEdit: "new" }); c._render(); await wait(500); }, "#ad_ml"],
    ["seasons", async function () { await tank(BS); var c = card(); Object.assign(c._state, { modal: "seasons", seKey: null }); c._render(); await wait(600); }],
    ["seasons-form", async function () { await tank(BS); var c = card(); Object.assign(c._state, { modal: "seasons", seKey: null }); c._render(); await wait(600); await click("[data-sekey]", null, 500); }, "#se_every"],
    ["first-tank-guide", async function () { await nav("nav_tanks"); card()._onbGuideOpen(); await wait(800); }],
    ["room-equipment-add", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#rgmenu", null, 900); }, "first"],
    ["room-equipment", async function () { await roomGear(); await nav("nav_tanks"); await click('[data-appgroup="supplies"]'); var x = root().querySelector(".rgrow"); if (x) x.scrollIntoView({ block: "center" }); await wait(400); }],
    ["room-equipment-edit", async function () { await roomGear(); await nav("nav_tanks"); await click('[data-appgroup="supplies"]'); await click("[data-rgopen]", null, 900); }, "first"],
    ["today-room-equipment", async function () { await roomGear(); await nav("nav_today"); }],
    // Away Dates and the Cycling Tracker (app/www/away.js, cycling.js; they save data, so they come last)
    ["tank-cycling", async function () { await reset(); var c = card(), C = window.ARC.CYCLE, t = c._model().tanks.find(function (x) { return x.name === BS; }); if (C && t && !(c._spRaw(t.uid).cycling || {}).on) { await C.start(c, t.uid); await wait(500); } await tank(BS); }],
    ["away-dates", async function () { await nav("nav_more"); await click('[data-more="away"]', null, 900); }],
    ["away-trip-form", async function () { await nav("nav_more"); await click('[data-more="away"]', null, 900); var b = document.querySelector("#awayov [data-awnew]"); if (b) { b.click(); await wait(400); } }, "first"],
    ["today-away", async function () { await reset(); var c = card(), A = window.ARC.AWAY, d = window.ARC.todayStr(); if (A && !A.tripsOf(c).length) { await A.save(c, "", { from: window.ARC.addDays(d, -2), to: window.ARC.addDays(d, 3), room: true, note: "Beach House" }); await wait(500); } await nav("nav_today"); }],
    ["room-equipment-price", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#rgmenu", null, 900); var R = root(), d = R.querySelector("details.esect"); if (d) d.open = true; var p = R.getElementById("rg_price"); p.value = "129.99"; p.dispatchEvent(new Event("input")); await wait(300); R.getElementById("rg_buy").scrollIntoView({ block: "center" }); await wait(300); }],
  ];
  // one Room Equipment piece, due now (for its scenes)
  async function roomGear() {
    if (card()._rgList && card()._rgList().length) return;
    await card()._hass.callService("todo", "add_item", { entity_id: "todo.fish_supplies", item: "RO/DI Cartridges", description: JSON.stringify({ id: "rg-sweep", kind: "gear", gk: "rodi", every: 6, everyU: "mo", gal: 200, last: "2026-06-01", added: "2026-05-01", warranty: "2027-05-01" }) });
    await wait(500);
  }

  // ---- the checks ----
  var lum = function (c) { var a = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
  var rgba = function (s) { var m = /rgba?\(([^)]+)\)/.exec(s || ""); if (!m) return null; var p = m[1].split(/[ ,/]+/).filter(Boolean).map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  var mix = function (f, b) { var a = f[3]; return [f[0] * a + b[0] * (1 - a), f[1] * a + b[1] * (1 - a), f[2] * a + b[2] * (1 - a), 1]; };
  var up = function (e) { return e.parentElement || (e.getRootNode && e.getRootNode().host) || null; };
  // the colour behind an element, or null when a picture or gradient is behind it (no reliable answer)
  function behind(e) {
    var stack = [];
    for (var p = e; p && p.nodeType === 1; p = up(p)) { var cs = getComputedStyle(p); if (cs.backgroundImage && cs.backgroundImage !== "none") return null; var c = rgba(cs.backgroundColor); if (c && c[3] > 0) { stack.push(c); if (c[3] >= 1) break; } }
    var out = [0, 0, 0, 1]; if (!stack.length || stack[stack.length - 1][3] < 1) out = rgba(getComputedStyle(document.body).backgroundColor) || [255, 255, 255, 1];
    for (var i = stack.length - 1; i >= 0; i--) out = mix(stack[i], out);
    return out;
  }
  function contrast(e) {
    var cs = getComputedStyle(e), f = rgba(cs.color); if (!f) return null; var b = behind(e); if (!b) return null;
    var op = 1; for (var p = e; p && p.nodeType === 1; p = up(p)) op *= parseFloat(getComputedStyle(p).opacity) || 1;
    f = mix([f[0], f[1], f[2], f[3] * op], b);
    var L1 = lum(f), L2 = lum(b); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
  }
  var label = function (e) { return ((e.getAttribute && (e.getAttribute("aria-label") || e.getAttribute("title"))) || e.textContent || e.placeholder || e.value || e.tagName).trim().replace(/\s+/g, " ").slice(0, 44); };
  var who = function (e) { return e ? e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "") : "?"; };
  function at(x, y) { var t = document.elementFromPoint(x, y); while (t && t.shadowRoot) { var u = t.shadowRoot.elementFromPoint(x, y); if (!u || u === t) break; t = u; } return t; }
  var inside = function (outer, t) { for (var p = t; p; p = up(p)) if (p === outer) return true; return false; };
  function clipped(e, r) { for (var p = up(e); p && p.nodeType === 1; p = up(p)) { var cs = getComputedStyle(p); if (/hidden|auto|scroll|clip/.test(cs.overflowY + cs.overflowX)) { var q = p.getBoundingClientRect(); if (r.bottom <= q.top + 1 || r.top >= q.bottom - 1 || r.right <= q.left + 1 || r.left >= q.right - 1) return true; } } return false; }
  var TAP = "button, a[href], [role=button], [role=tab], [role=menuitem], [role=switch], [role=checkbox], input:not([type=hidden]), select, textarea, summary, label.chip";
  // opts: {t,b,l,r: insets, toast: true when a toast is showing}
  function audit(opts) {
    opts = opts || {};
    var W = innerWidth, H = innerHeight, ins = { t: opts.t || 0, b: opts.b || 0, l: opts.l || 0, r: opts.r || 0 }, out = [];
    var add = function (kind, msg) { out.push({ kind: kind, msg: msg }); };
    var m = sheet(), scope = m ? [m] : [document.body, root()];
    var leaves = [], taps = [];
    var walk = function (n) { for (var c = n.firstElementChild; c; c = c.nextElementSibling) { if (/^(STYLE|SCRIPT|TEMPLATE)$/.test(c.tagName)) continue; if (!vis(c)) continue; var own = [].some.call(c.childNodes, function (x) { return x.nodeType === 3 && x.textContent.trim(); }); if (own || /^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(c.tagName)) leaves.push(c); if (c.matches && c.matches(TAP)) taps.push(c); walk(c); if (c.shadowRoot) walk(c.shadowRoot); } };
    scope.forEach(walk);
    // nav bar and toast are always on top of the page: check them too (not when a layer covers them)
    if (!m) [$("appnav")].forEach(function (x) { if (x && vis(x)) walk(x); });
    if (opts.toast) walk($("toast"));
    var pinned = function (p) { var ps = getComputedStyle(p).position; return ps === "fixed" || ps === "sticky"; };
    // the cover stays put while e scrolls: a fixed / sticky box around the cover that isn't around e
    var apart = function (t, e) { for (var p = t; p && p.nodeType === 1; p = up(p)) { if (inside(p, e)) return false; if (pinned(p)) return true; } return false; };
    // could the user scroll e out from under a bar / header? (no: it's pinned itself, or its scroll box is at the end it's near)
    var stuck = function (e, cy) { var s = scrollUp(e); for (var p = e; p && p !== s && p.nodeType === 1; p = up(p)) if (pinned(p)) return true; var max = s.scrollHeight - s.clientHeight; if (max < 2) return true; return cy > H / 2 ? s.scrollTop >= max - 2 : s.scrollTop <= 2; };
    var seen = {};
    leaves.forEach(function (e) {
      var r = e.getBoundingClientRect();
      if (r.width <= 2 || r.height <= 2 || r.bottom <= 0 || r.top >= H || clipped(e, r)) return;
      var cx = Math.min(W - 2, Math.max(1, r.left + r.width / 2)), lab = label(e);
      var mine = function (x, y) { var t = at(x, y); return t && (t === e || inside(e, t)); };
      // drawn under a system bar, and nothing (a header) covering it there
      if (ins.t && r.top < ins.t - 1 && mine(cx, Math.max(1, Math.min(ins.t - 1, r.top + 2)))) add("inset", "under the status bar: " + lab + " (" + who(e) + ")");
      if (ins.b && r.bottom > H - ins.b + 1 && stuck(e, H) && mine(cx, Math.min(H - 1, Math.max(H - ins.b + 1, r.bottom - 2)))) add("inset", "under the " + (ins.b > 40 ? "taskbar" : "gesture bar") + ": " + lab + " (" + who(e) + ")");
      var cy = Math.min(H - 2, Math.max(1, r.top + r.height / 2));
      if (ins.l && r.left < ins.l - 1 && mine(Math.max(1, r.left + 2), cy)) add("inset", "under the camera cutout (left): " + lab);
      if (ins.r && r.right > W - ins.r + 1 && mine(Math.min(W - 1, r.right - 2), cy)) add("inset", "under the camera cutout (right): " + lab);
      if ((r.right > W + 1 || r.left < -1) && !(function () { for (var p = up(e); p && p.nodeType === 1; p = up(p)) if (p.scrollWidth > p.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(p).overflowX)) return true; return false; })()) add("layout", "off the screen sideways: " + lab);
      // contrast (text only, only what is really on top)
      var own = [].some.call(e.childNodes, function (x) { return x.nodeType === 3 && x.textContent.trim(); });
      if (own && mine(cx, cy) && !(e.closest && e.closest("svg")) && !e.closest("[disabled], [aria-disabled=true]") && !(e.matches && e.matches(":disabled, ::placeholder"))) {
        var cr = opts.kb ? null : contrast(e), cs = getComputedStyle(e), fs = parseFloat(cs.fontSize), big = fs >= 24 || (fs >= 18.66 && parseInt(cs.fontWeight, 10) >= 700);
        if (cr !== null && cr < (big ? 3 : 4.5)) { var k = "c" + lab; if (!seen[k]) { seen[k] = 1; add("contrast", "contrast " + cr.toFixed(2) + ":1" + (big ? " (large)" : "") + ": " + lab + " (" + who(e) + " " + cs.color + ")"); } }
      }
    });
    taps.forEach(function (e) {
      var r = e.getBoundingClientRect();
      if (r.width <= 2 || r.height <= 2 || r.bottom <= 0 || r.top >= H || clipped(e, r)) return;
      if (e.closest("p, li") && e.tagName === "A") return; // a link in a sentence
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (cx < 0 || cx > W || cy < 0 || cy > H) return;
      var lab = label(e) || who(e), t = at(cx, cy);
      // a label wrapping the input, or an element wrapping a smaller visible input counts as the target
      var tr = e; var lb = e.closest && e.closest("label"); if (lb && /^(INPUT)$/.test(e.tagName)) tr = lb;
      var rr = tr.getBoundingClientRect(), pre = getComputedStyle(tr, "::before"), ext = pre && pre.content !== "none" && pre.position === "absolute";
      if ((rr.height < 47.5 || rr.width < 47.5) && !ext && e.type !== "checkbox" && e.type !== "radio") add("tap", "tap target " + Math.round(rr.width) + "x" + Math.round(rr.height) + ": " + lab + " (" + who(e) + ")");
      if (t && t !== e && !inside(e, t) && !inside(t, e) && !(lb && inside(lb, t)) && !(apart(t, e) && !stuck(e, cy))) { if (cy > ins.t && cy < H - ins.b) add("overlap", "covered at its middle: " + lab + " (" + who(e) + ") by " + who(t)); }
    });
    // a toast over a button of the sheet / page
    if (opts.toast) { var to = $("toast"), tr2 = to.getBoundingClientRect(); taps.forEach(function (e) { if (inside(to, e)) return; var r = e.getBoundingClientRect(); if (r.bottom > tr2.top + 2 && r.top < tr2.bottom - 2 && r.right > tr2.left && r.left < tr2.right && !clipped(e, r)) { var t = at(r.left + r.width / 2, Math.max(tr2.top + 2, Math.min(r.bottom - 2, tr2.bottom - 2))); if (t && inside(to, t)) add("toast", "the toast covers: " + label(e) + " (" + who(e) + ")"); } }); }
    // backgrounds: page / overscroll show a colour, the same dark one
    var hb = rgba(getComputedStyle(document.documentElement).backgroundColor), bb = rgba(getComputedStyle(document.body).backgroundColor);
    var bg = hb && hb[3] > 0 ? hb : bb; if (!bg || bg[3] === 0 || lum(bg) > 0.5) add("overscroll", "page background behind an overscroll is " + (bg ? "rgb(" + bg.slice(0, 3).join(",") + ")" : "none"));
    // the status bar band: what is drawn there must be opaque (a header), not see-through
    if (ins.t) { var tb = at(W / 2, Math.max(1, ins.t / 2)), tc = tb ? behind(tb) : null; if (tb && tc && lum(tc) > 0.6) add("inset", "status bar band shows a light colour (" + who(tb) + ")"); }
    // the focused field above the keyboard
    var a = deep(), vv = window.visualViewport || { height: H, offsetTop: 0 };
    if (opts.kb && a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { var fr = a.getBoundingClientRect(), fc = at(fr.left + Math.min(fr.width / 2, 40), Math.max(0, Math.min(H - 1, fr.top + Math.min(fr.height / 2, 20)))); if (fc && fc !== a && !inside(a, fc) && !inside(fc, a) && fr.top >= 0 && fr.bottom <= H) add("keyboard", "the focused field is covered by " + who(fc) + ": " + label(a)); var room = vv.height - ins.b - ins.t; if ((fr.height <= room ? fr.bottom > vv.offsetTop + vv.height - ins.b + 2 : fr.top + 48 > vv.offsetTop + vv.height - ins.b) || fr.top < vv.offsetTop + ins.t - 2) add("keyboard", "the focused field is not fully on screen: " + label(a) + " (" + Math.round(fr.top) + "-" + Math.round(fr.bottom) + " of " + Math.round(ins.t) + "-" + Math.round(vv.height - ins.b) + ")"); }
    // the sheet's last button can be scrolled above the bottom bar
    if (m) {
      var s = scroller(m), was = s.scrollTop; s.scrollTop = s.scrollHeight;
      var btns = [].slice.call(m.querySelectorAll("button")).filter(function (x) { return vis(x) && !clipped(x, x.getBoundingClientRect()) || (vis(x) && s.contains(x)); }), last = btns[btns.length - 1];
      if (last) { var lr = last.getBoundingClientRect(); if (lr.bottom > H - ins.b + 1) add("inset", "last button can't be scrolled above the " + (ins.b > 40 ? "taskbar" : "gesture bar") + ": " + label(last) + " (bottom " + Math.round(lr.bottom) + " of " + Math.round(H - ins.b) + ")"); }
      s.scrollTop = was;
    }
    var uniq = {}; out = out.filter(function (x) { var k = x.kind + x.msg; if (uniq[k]) return false; uniq[k] = 1; return true; });
    return out;
  }
  function geom() { var m = sheet(); if (!m) return null; var r = m.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), who: who(m) }; }
  window.__PS = {
    names: scenes.map(function (s) { return s[0]; }),
    field: function (name) { var s = scenes.find(function (x) { return x[0] === name; }); return s && s[2] || null; },
    run: async function (name) {
      var s = scenes.find(function (x) { return x[0] === name; }); if (!s) return { error: "no scene " + name };
      try { await s[1](); var to = $("toast"); if (to) to.classList.add("hidden"); await wait(400); return { ok: true, layers: layers().map(who) }; } catch (e) { return { error: (e && e.message) || String(e) }; }
    },
    focus: function (sel) { var f = field(sel); f.scrollIntoView({ block: "center" }); f.focus(); return label(f); },
    debug: function (sel) { var e = all(sel).filter(vis)[0]; if (!e) return "none"; var r = e.getBoundingClientRect(), t = at(r.left + r.width / 2, r.top + r.height / 2), s = scrollUp(e); return { e: who(e), r: [r.top, r.bottom], t: who(t), tpos: (function () { var o = []; for (var p = t; p && p.nodeType === 1; p = up(p)) o.push(who(p) + ":" + getComputedStyle(p).position); return o.slice(0, 6); })(), sc: who(s), st: s.scrollTop, max: s.scrollHeight - s.clientHeight, sheet: who(sheet()), scr: who(scroller(sheet())) }; },
    keepFocused: function () { var a = deep(); if (a && a !== document.body && a.scrollIntoViewIfNeeded) a.scrollIntoViewIfNeeded(false); },
    blur: blur, scrollAt: scrollAt, audit: audit, geom: geom, layers: function () { return layers().map(function (e) { var t = e.querySelector && e.querySelector(".ttab[aria-selected=true]"); return who(e) + (t ? "[" + t.id + "]" : ""); }); }, reset: reset,
    toast: function () { document.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: "✅ Water Change Logged For " + BS, duration: 60000 } })); },
    focusedRect: function () { var a = deep(); if (!a || a === document.body) return null; var r = a.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), who: who(a) }; },
  };
})(); 0;

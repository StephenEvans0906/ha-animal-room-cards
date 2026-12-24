// The iPhone screen sweep (app/ios/scripts/sweep.sh, docs/launch/iphone-sweep.md): every screen and sheet of Siphon, one after
// another, in the real app on the simulator (or in Chromium: scripts/ios-sweep-local.js). Runs in the page after seed.js.
// For each scene it writes ready-<n> ({name, tap}) into the folder GO; the test takes the picture (first tapping `tap`, a spot in
// the page, when the scene is about typing, so iOS opens its real keyboard) and writes go-<n>. The page then measures what
// is wrong on screen (text cut off or off the screen, things under the status bar or home indicator, a sheet whose last
// button can't be reached, the keyboard over the field being typed in) into find-<n>, and goes on. A scene that can't be set up
// is reported and skipped. Without GO (Chromium) the same talk goes through window.__sweep.
// Only the App Store's answers are stood in for (as store-page.js): the three products and "Siphon Pro is owned".
(function () {
  var GO = window.__shotGo || "", HOLD = window.__shotHold || 30000, BS = "Planted Community";
  var $ = function (id) { return document.getElementById(id); }, card = function () { return document.querySelector("fish-room-card"); };
  var root = function () { return card().shadowRoot; }, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var P = (window.Capacitor && window.Capacitor.Plugins) || {}, owned = false;
  var vis = function (e) { if (!e || !e.getClientRects().length) return false; var r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; var cs = getComputedStyle(e); return cs.visibility !== "hidden" && cs.opacity !== "0"; };
  var all = function (sel) { return [].slice.call(root().querySelectorAll(sel)).concat([].slice.call(document.querySelectorAll(sel))); };
  async function find(sel, text, ms) {
    for (var t = 0; t < (ms || 6000); t += 100) {
      var el = all(sel).find(function (e) { return vis(e) && (!text || (text.test ? text.test(e.textContent.trim()) : e.textContent.indexOf(text) >= 0)); });
      if (el) return el; await wait(100);
    }
    throw new Error("not found: " + sel + (text ? " " + text : ""));
  }
  async function click(sel, text, ms) { (await find(sel, text)).click(); await wait(ms || 600); }
  function top() { var o = root().getElementById("ov"); if (o) { o.scrollTop = 0; var m = o.querySelector(".modal"); if (m) m.scrollTop = 0; } document.scrollingElement.scrollTop = 0; }
  function blur() { var a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; if (a && a.blur) a.blur(); }
  // everything put away: the card's popups and sheets, the app's own sheets, a More screen
  async function reset() {
    blur();
    for (var id of ["proclose", "probclose", "si_close"]) { var b = $(id); if (b && vis(b)) { b.click(); await wait(300); } }
    if (!$("tips").classList.contains("hidden")) { var sk = $("tipskip"); if (sk) sk.click(); }
    var mb = $("moreback"); if (mb && vis(mb)) { mb.click(); await wait(300); }
    var c = card(); Object.assign(c._state, { open: null, modal: null, logSheet: false, sharing: null, appMenu: null, sortSheet: false, editing: null, adding: false, confirmArch: null, editLog: null, confirmDel: null });
    c._render(); await wait(300);
  }
  async function nav(id) { await reset(); $(id).click(); await wait(700); top(); }
  async function tank(name, tab) { await nav("nav_tanks"); await click(".tc, .tr", name); top(); if (tab) { await click("#tt-" + tab); top(); } }
  // the modal (or sheet) on top, and the box in it that scrolls
  function sheet() {
    var c = [].concat(all("#ov .modal"), all("#sheetov .lsheet, #sortov .lsheet, .lsheet, .amenu"), [].slice.call(document.querySelectorAll("#prosheet .sheet, #probsheet .sheet, #tips .sheet, #sheetimp .sibox"))).filter(function (e) { return e && vis(e) && !e.closest(".hidden"); });
    return c.length ? c[c.length - 1] : null;
  }
  var scrolls = function (e) { return e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY); };
  function scroller(el) { if (el && el.querySelectorAll) { if (scrolls(el)) return el; var inner = [].slice.call(el.querySelectorAll("*")).filter(function (x) { return vis(x) && scrolls(x); }).sort(function (a, b) { return b.clientHeight - a.clientHeight; })[0]; if (inner) return inner; } for (var e = el; e; e = e.parentElement || (e.getRootNode && e.getRootNode().host)) { if (e.nodeType === 1 && e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; } return document.scrollingElement; }
  function bottom() { var m = sheet(); var s = scroller(m || document.body); s.scrollTop = s.scrollHeight; if (m && m !== s) m.scrollTop = m.scrollHeight; }
  // a text box to type in: the selector, or "first" / "last" visible one in the sheet on top
  function field(sel) {
    var m = sheet() || root();
    var list = sel === "first" || sel === "last" ? [].slice.call(m.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=date]):not([type=range]), textarea")).filter(vis) : all(sel).filter(vis);
    var f = sel === "last" ? list[list.length - 1] : list[0];
    if (!f) throw new Error("no text box " + sel);
    f.scrollIntoView({ block: "center" });
    return f;
  }
  var plan = function (id, price, more) { return Object.assign({ identifier: id, priceString: "$" + price.toFixed(2), price: price, currencyCode: "USD" }, more); };
  var stand = { getPurchases: function () { return { purchases: owned ? [{ productIdentifier: "siphon_pro", transactionId: "1" }] : [] }; },
    getProducts: function () { return { products: [plan("siphon_pro", 99.99), plan("siphon_pro_monthly", 4.99), plan("siphon_pro_yearly", 39.99, { introEligibility: 2, introductoryPrice: { paymentMode: 0, numberOfPeriods: 1, subscriptionPeriod: { unit: 1, numberOfUnits: 1 } } })] }; },
    acknowledgePurchase: function () { return {}; } };
  async function moreRow(k) { await nav("nav_more"); await click('[data-more="' + k + '"]', null, 800); top(); }
  async function logKind(k, several) { await nav("nav_tanks"); await click("#appfab"); if (several) { if ((await find("#logmulti")).getAttribute("aria-pressed") !== "true") await click("#logmulti"); await click("#logall"); } else { var t = all("[data-logtank]").filter(vis); if (t.length && !t.some(function (x) { return x.getAttribute("aria-pressed") === "true" || x.classList.contains("on"); })) { t[0].click(); await wait(300); } } if (k) await click('[data-logkind="' + k + '"]'); }
  // [name, set up, text box to type in (the test taps it), ...]
  var scenes = [
    ["pro-sheet-buy", async function () { await reset(); $("proget").click(); await wait(2500); }],
    ["pro-sheet-buy-end", async function () { $("proget").click(); await wait(1500); bottom(); }],
    ["tanks", async function () { owned = true; window.dispatchEvent(new Event("online")); for (var i = 0; i < 50 && !window.SiphonPro.active; i++) await wait(200); await wait(800); await nav("nav_tanks"); }],
    ["tanks-end", async function () { await nav("nav_tanks"); bottom(); }],
    ["tanks-menu", async function () { await nav("nav_tanks"); await click("#appmenu"); }],
    ["sort-tanks", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#sortopen"); }],
    ["search", async function () { await nav("nav_tanks"); await click("#searchbtn"); }, "first"],
    ["add-tank", async function () { await nav("nav_tanks"); await click("#addtankbtn", null, 900); }, "first"],
    ["add-tank-end", async function () { await nav("nav_tanks"); await click("#addtankbtn", null, 900); bottom(); }],
    ["tank-overview", async function () { await tank(BS); }],
    ["tank-overview-end", async function () { await tank(BS); bottom(); }],
    ["tank-menu", async function () { await tank(BS); await click("#appmenu"); }],
    ["tank-water", async function () { await tank(BS, "water"); }],
    ["tank-livestock", async function () { await tank(BS, "livestock"); }],
    ["tank-log", async function () { await tank(BS, "log"); }],
    ["tank-log-percent", async function () { await tank(BS, "log"); }, "first"],
    ["tank-log-note", async function () { await tank(BS, "log"); }, "last"],
    ["edit-tank", async function () { await tank(BS); await click("#editbtn", null, 900); }, "first"],
    ["edit-tank-dose", async function () { await tank(BS); await click("#editbtn", null, 900); root().querySelectorAll("#ov details").forEach(function (d) { d.open = true; }); var a = root().querySelector('[data-addrow="dose"]'); if (a) { a.click(); await wait(400); } }, ".r-amt"],
    ["edit-tank-end", async function () { await tank(BS); await click("#editbtn", null, 900); bottom(); }],
    ["share-tank", async function () { await tank(BS); await click("#sharebtn", null, 2500); }],
    ["share-tank-end", async function () { await tank(BS); await click("#sharebtn", null, 2500); bottom(); }],
    ["will-it-fit", async function () { await tank(BS, "livestock"); await click("#fitbtn"); }, "#fitq"],
    ["will-it-fit-result", async function () { await tank(BS, "livestock"); await click("#fitbtn"); var q = await find("#fitq"); q.value = "Neon Tetra"; q.dispatchEvent(new Event("input", { bubbles: true })); await wait(600); await click("[data-fitsp]"); blur(); top(); }],
    ["today", async function () { await nav("nav_today"); }],
    ["today-end", async function () { await nav("nav_today"); bottom(); }],
    ["log-sheet", async function () { await logKind(""); }],
    ["log-water-change", async function () { await logKind("wc"); }, "first"],
    ["log-water-change-note", async function () { await logKind("wc"); }, "last"],
    ["log-water-test", async function () { await logKind("test"); }, "first"],
    ["log-water-test-last", async function () { await logKind("test"); }, "last"],
    ["log-water-test-end", async function () { await logKind("test"); bottom(); }],
    ["log-livestock", async function () { await logKind("added"); }, "first"],
    ["log-several", async function () { await logKind("", true); }],
    ["log-several-water-change", async function () { await logKind("wc", true); }, "last"],
    ["money", async function () { await nav("nav_money"); }],
    ["money-end", async function () { await nav("nav_money"); bottom(); }],
    ["money-transactions", async function () { await nav("nav_money"); await click(".mviews .mtab:last-child, [role=tab]", "Transactions"); }],
    ["money-add", async function () { await nav("nav_money"); await click("#moneyadd"); }],
    ["purchase", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#buyopen", null, 900); }, "first"],
    ["purchase-note", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#buyopen", null, 900); }, "last"],
    ["sale", async function () { await nav("nav_tanks"); await click("#appmenu"); await click("#saleopen", null, 900); }, "first"],
    ["more", async function () { await nav("nav_more"); }],
    ["more-pro", async function () { await moreRow("pro"); }],
    ["more-backup", async function () { await moreRow("backup"); }],
    ["more-backup-end", async function () { await moreRow("backup"); bottom(); }],
    ["more-reminders", async function () { await moreRow("reminders"); }],
    ["more-import", async function () { await moreRow("import"); }],
    ["journal", async function () { await nav("nav_more"); await click('[data-more="journal"]', null, 1200); }],
    ["calculators", async function () { await nav("nav_more"); await click('[data-more="calc"]', null, 900); }, "first"],
    ["calculators-end", async function () { await nav("nav_more"); await click('[data-more="calc"]', null, 900); bottom(); }],
    ["quick-tips", async function () { await nav("nav_more"); await click('[data-more="tips"]', null, 900); }],
    ["help", async function () { await moreRow("help"); }],
    ["report-problem", async function () { await moreRow("help"); await click("#probopen", null, 900); }, "#probwhat"],
    ["report-problem-end", async function () { await moreRow("help"); await click("#probopen", null, 900); bottom(); }],
    ["about", async function () { await moreRow("about"); }],
    ["about-end", async function () { await moreRow("about"); bottom(); }],
    ["first-tank-guide", async function () { await nav("nav_tanks"); card()._onbGuideOpen(); await wait(800); }],
  ];
  var ONLY = window.__sweepOnly; if (ONLY) scenes = scenes.filter(function (s) { return ONLY.indexOf(s[0]) >= 0 || /^pro-sheet|^tanks$/.test(s[0]); });

  // what is wrong on screen now
  function audit(name) {
    var out = [], W = innerWidth, H = innerHeight, ins = window.__siphonInsets || { t: 0, b: 0 }, vv = window.visualViewport || { height: H, offsetTop: 0 };
    var m = sheet(), scope = m ? [m] : [document.body, root()];
    var leaves = [];
    var walk = function (n) { for (var c = n.firstElementChild; c; c = c.nextElementSibling) { if (c.tagName === "STYLE" || c.tagName === "SCRIPT") continue; if (!vis(c)) continue; var own = [].some.call(c.childNodes, function (x) { return x.nodeType === 3 && x.textContent.trim(); }); if (own || /^(BUTTON|INPUT|SELECT|TEXTAREA|IMG|CANVAS)$/.test(c.tagName)) leaves.push(c); walk(c); if (c.shadowRoot) walk(c.shadowRoot); } };
    scope.forEach(walk);
    var label = function (e) { return (e.getAttribute("aria-label") || e.textContent || e.placeholder || e.tagName).trim().replace(/\s+/g, " ").slice(0, 50); };
    var sideways = function (e) { for (var p = e.parentElement; p; p = p.parentElement) if (p.scrollWidth > p.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(p).overflowX)) return true; return false; };
    var hit = function (e, x, y) { var rt = e.getRootNode(), t = (rt.elementFromPoint ? rt : document).elementFromPoint(x, y); return t && (t === e || e.contains(t)); };
    var fixed = function (e) { for (var p = e; p; p = p.parentElement || (p.getRootNode && p.getRootNode().host)) { if (p.nodeType === 1 && /fixed|sticky/.test(getComputedStyle(p).position)) return true; } return false; };
    leaves.forEach(function (e) {
      var r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      if (r.width <= 2 || r.height <= 2 || /^(IMG|CANVAS)$/.test(e.tagName)) return;
      var cx = Math.min(W - 1, Math.max(1, r.left + r.width / 2));
      if ((r.right > W + 1 || r.left < -1) && !sideways(e)) out.push("off the screen sideways: " + label(e));
      if (e.tagName !== "INPUT" && e.tagName !== "TEXTAREA" && e.tagName !== "SELECT" && e.scrollWidth > e.clientWidth + 1 && (cs.textOverflow === "ellipsis" || cs.overflowX === "hidden" || cs.overflow === "hidden")) out.push("text cut short: " + label(e));
      if (ins.t && r.top < ins.t - 1 && r.bottom > 1 && hit(e, cx, Math.max(1, r.top + 1))) out.push("under the status bar / Dynamic Island: " + label(e));
      if (ins.b && fixed(e) && r.bottom > H - ins.b + 1 && r.top < H - 1 && /^(BUTTON|INPUT|A|TEXTAREA)$/.test(e.tagName) && hit(e, cx, Math.min(H - 1, r.bottom - 1))) out.push("under the home indicator: " + label(e));
      if (/^(BUTTON)$/.test(e.tagName) && (r.height < 24 || r.width < 24) && label(e)) out.push("small tap target (" + Math.round(r.width) + "x" + Math.round(r.height) + "): " + label(e));
    });
    // the keyboard over the field being typed in
    var a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
    var kb = vv.height < H * 0.85;
    if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) { var fr = a.getBoundingClientRect(); if (fr.bottom > vv.offsetTop + vv.height + 1 || fr.top < vv.offsetTop - 1) out.push("keyboard covers the field being typed in: " + label(a) + " (field " + Math.round(fr.top) + "-" + Math.round(fr.bottom) + ", visible " + Math.round(vv.offsetTop) + "-" + Math.round(vv.offsetTop + vv.height) + ")"); }
    // a sheet's last button can be scrolled to
    if (m) {
      var s = scroller(m), was = s.scrollTop; s.scrollTop = s.scrollHeight;
      var btns = [].slice.call(m.querySelectorAll("button")).filter(vis), last = btns[btns.length - 1];
      if (last) { var lr = last.getBoundingClientRect(); if (lr.bottom > Math.min(H - ins.b, vv.offsetTop + vv.height) + 1) out.push("last button can't be scrolled into view: " + label(last) + " (bottom " + Math.round(lr.bottom) + " of " + Math.round(H - ins.b) + ")"); }
      s.scrollTop = was;
    }
    var where = a && /^(INPUT|TEXTAREA)$/.test(a.tagName) ? (function () { var fr = a.getBoundingClientRect(), sc = scroller(a.parentElement); return { field: [Math.round(fr.top), Math.round(fr.bottom)], vvTop: Math.round(vv.offsetTop), pageY: Math.round(window.scrollY), box: sc && sc !== document.scrollingElement ? Math.round(sc.scrollTop) : null }; })() : null;
    return { name: name, w: W, h: H, insets: ins, keyboard: kb, vvh: Math.round(vv.height), where: where, focused: a && a.tagName !== "BODY" ? label(a) : "", issues: out.filter(function (x, i) { return out.indexOf(x) === i; }) };
  }
  function clear() { if (!$("tips").classList.contains("hidden") && !/quick-tips/.test(window.__sweepName || "")) { var sk = $("tipskip"); if (sk) sk.click(); } $("toast").classList.add("hidden"); }
  async function write(file, text) { if (GO) { try { await P.Filesystem.writeFile({ path: "file://" + GO + "/" + file, data: text, encoding: "utf8" }); } catch (e) { /* the test goes by time */ } } else { (window.__sweepFiles = window.__sweepFiles || {})[file] = text; } }
  async function told(n) { for (var t = Date.now(); Date.now() - t < HOLD;) { if (GO) { try { await P.Filesystem.readFile({ path: "file://" + GO + "/go-" + n, encoding: "utf8" }); return; } catch (e) { /* not yet */ } } else if ((window.__sweepFiles || {})["go-" + n]) return; await wait(250); } }
  (async function () {
    try {
      for (var i = 0; ; i++) { var c = card(); if (c && c._model && c._model().tanks.length >= 6 && window.SiphonPro && window.SiphonPro.reason) break; if (i > 120) throw new Error("the tanks never showed"); await wait(500); }
      if (P.NativePurchases) for (var k in stand) (function (f) { P.NativePurchases[k] = async function () { return f(); }; })(stand[k]);
      await wait(1500); clear();
      for (var n = 0; n < scenes.length; n++) {
        var s = scenes[n], tap = null, err = "";
        window.__sweepName = s[0];
        try {
          await s[1](); clear(); await wait(500);
          if (s[2]) { var f = field(s[2]); await wait(300); var r = f.getBoundingClientRect(); tap = [Math.round(r.left + Math.min(r.width / 2, 60)), Math.round(r.top + r.height / 2)]; }
        } catch (e) { err = (e && e.message) || String(e); }
        await write("ready-" + n, JSON.stringify({ name: s[0], tap: tap, error: err }));
        await told(n);
        var a = err ? { name: s[0], issues: ["could not set up: " + err] } : audit(s[0]);
        await write("find-" + n, JSON.stringify(a));
        blur(); await wait(250);
      }
      await write("done", "ok");
    } catch (e) { await write("failed", (e && e.message) || String(e)); }
  })();
})(); 0;

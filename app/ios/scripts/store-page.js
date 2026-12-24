// The App Store pictures, one after another, in the real app on the simulator (runs in the page, after seed.js's made-up tanks).
// When a scene is ready this writes ready-<name> into the folder GO (on a simulator, a folder on the Mac); the next one starts once
// the test has taken its picture and written go-<name> there, or after HOLD ms. Only the App Store's answers are stood in for: the simulator has no
// App Store, so the three products and their prices (as set in App Store Connect) and "Siphon Pro is owned" come from here.
(function () {
  var GO = window.__shotGo || "", HOLD = window.__shotHold || 45000, BS = "Planted Community";
  var $ = function (id) { return document.getElementById(id); }, card = function () { return document.querySelector("fish-room-card"); };
  var root = function () { return card().shadowRoot; }, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var P = window.Capacitor.Plugins, owned = false;
  async function find(sel, text, ms) {
    for (var t = 0; t < (ms || 8000); t += 100) {
      var el = [].slice.call(root().querySelectorAll(sel)).find(function (e) { return e.getClientRects().length && (!text || (text.test ? text.test(e.textContent.trim()) : e.textContent.indexOf(text) >= 0)); });
      if (el) return el; await wait(100);
    }
    throw new Error("not found: " + sel + (text ? " " + text : ""));
  }
  async function click(sel, text) { (await find(sel, text)).click(); await wait(600); }
  function top() { var o = root().getElementById("ov"); if (o) { o.scrollTop = 0; var m = o.querySelector(".modal"); if (m) m.scrollTop = 0; } document.scrollingElement.scrollTop = 0; }
  // hides what comes after an element inside the open page, so a picture ends on what it is about
  function after(el, self) { var m = root().querySelector("#ov .modal") || root(); if (self) el.style.display = "none"; while (el && el !== m) { for (var n = el.nextElementSibling; n; n = n.nextElementSibling) n.style.display = "none"; el = el.parentElement; } }
  async function nav(id) { for (var i = 0; i < 4 && card()._state.open || card()._state.modal || card()._state.logSheet; i++) { Object.assign(card()._state, { open: null, modal: null, logSheet: false, sharing: null }); card()._render(); await wait(300); if (i > 5) break; } $(id).click(); await wait(700); top(); }
  async function tank(name) { await nav("nav_tanks"); await click(".tc", name); top(); }
  async function matched() { // the tank's stock linked to the species guide, as a person does (Yes on each match)
    await click("#tt-livestock"); var r = root().getElementById("spreview"); if (!r || !r.getClientRects().length) return; r.click(); await wait(600);
    for (var i = 0; i < 12; i++) { var y = [].slice.call(root().querySelectorAll("button")).find(function (b) { return b.getClientRects().length && /^✓ Yes$/.test(b.textContent.trim()); }); if (!y) break; y.click(); await wait(400); }
    await click("#tt-livestock");
  }
  var plan = function (id, price, more) { return Object.assign({ identifier: id, priceString: "$" + price.toFixed(2), price: price, currencyCode: "USD" }, more); };
  var stand = { getPurchases: function () { return { purchases: owned ? [{ productIdentifier: "siphon_pro", transactionId: "1" }] : [] }; },
    getProducts: function () { return { products: [plan("siphon_pro", 99.99), plan("siphon_pro_monthly", 4.99), plan("siphon_pro_yearly", 39.99, { introEligibility: 2, introductoryPrice: { paymentMode: 0, numberOfPeriods: 1, subscriptionPeriod: { unit: 1, numberOfUnits: 1 } } })] }; },
    acknowledgePurchase: function () { return {}; } };
  var scenes = [
    ["pro-sheet", async function () { $("proget").click(); await wait(2500); if (!/\$39\.99/.test($("plan_yearly_price").textContent)) throw new Error("no prices"); }, function () { $("proclose").click(); }],
    ["1-tanks", async function () { owned = true; window.dispatchEvent(new Event("online")); for (var i = 0; i < 50 && !window.SiphonPro.active; i++) await wait(200); if (!window.SiphonPro.active) throw new Error("Pro is off"); await wait(1500); await nav("nav_tanks"); }],
    ["2-tank", async function () { await tank(BS); var e = [].slice.call(root().querySelectorAll("#ov *")).find(function (x) { return x.getClientRects().length && !x.children.length && x.textContent.trim() === "Equipment"; }); if (e) { while (e.parentElement && !/^tp-/.test(e.parentElement.id || "")) e = e.parentElement; for (; e; e = e.nextElementSibling) e.style.display = "none"; } }],
    ["4-today", async function () { await nav("nav_today"); }],
    ["5-log-several", async function () { await nav("nav_tanks"); await click("#appfab"); await click("#logmulti"); var b = [].slice.call(root().querySelectorAll("[data-logsel]")).slice(1, 3).map(function (x) { return x.dataset.logsel; }); for (var k of b) { root().querySelector('[data-logsel="' + k + '"]').click(); await wait(250); } }],
    ["6-share", async function () { await tank(BS); await click("#sharebtn"); await wait(2500); after(await find(".shthemes")); top(); }],
    ["7-will-it-fit", async function () { await tank(BS); await matched(); await click("#fitbtn"); var q = await find("#fitq"); q.value = "Neon Tetra"; q.dispatchEvent(new Event("input", { bubbles: true })); await wait(600); await click("[data-fitsp]"); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); await wait(500);
      var h = [].slice.call(root().querySelectorAll("#fitout *")).find(function (e) { return /^shared water with tankmates$/i.test(e.textContent.trim()); }); if (h) { while (h.parentElement && h.parentElement.id !== "fitout") h = h.parentElement; for (; h; h = h.nextElementSibling) h.style.display = "none"; } top(); }],
    ["8-money", async function () { await nav("nav_money"); }],
  ];
  function mark(t) { var m = $("shotmark") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "shotmark" })); m.setAttribute("role", "img"); m.setAttribute("aria-label", t); window.__shotSaid = t; m.style.cssText = "position:fixed;left:0;bottom:0;width:2px;height:2px;z-index:2147483647;opacity:.02"; }
  function clear() { // nothing over the picture: Quick Tips put away as Skip does, no toast, no focus ring
    if (!$("tips").classList.contains("hidden")) { var sk = [].slice.call($("tips").querySelectorAll("button")).find(function (b) { return b.textContent.trim() === "Skip"; }); if (sk) sk.click(); }
    $("toast").classList.add("hidden"); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  async function say(file, text) { if (GO) try { await P.Filesystem.writeFile({ path: "file://" + GO + "/" + file, data: text, encoding: "utf8" }); } catch (e) { /* the test then goes by time */ } }
  async function told(name) { for (var t = Date.now(); Date.now() - t < HOLD;) { if (GO) { try { await P.Filesystem.readFile({ path: "file://" + GO + "/go-" + name, encoding: "utf8" }); return; } catch (e) { /* not yet */ } } await wait(700); } }
  (async function () {
    var name = "start";
    try {
      for (var i = 0; ; i++) { var c = card(); if (c && c._model && c._model().tanks.length >= 6 && window.ARC.photos && (await window.ARC.photos.count()) >= 6 && window.SiphonPro.reason === "play") break; if (i > 120) throw new Error("the tanks never showed"); await wait(500); }
      if (P.NativePurchases) for (var k in stand) (function (f) { P.NativePurchases[k] = async function () { return f(); }; })(stand[k]);
      await wait(1500); clear();
      for (var s of scenes) { name = s[0]; await s[1](); clear(); await wait(900); clear(); mark("SHOT " + name + " READY"); await say("ready-" + name, "ok"); await told(name); mark("SHOT WAIT"); if (s[2]) s[2](); await wait(400); }
      mark("SHOT ALL DONE");
    } catch (e) { var m = name + ": " + ((e && e.message) || e); mark("SHOT FAILED " + m); await say("failed", m); }
  })();
})(); 0;

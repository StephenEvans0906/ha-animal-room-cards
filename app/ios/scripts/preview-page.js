// The App Store app preview (app/ios/scripts/preview.sh only): a slow, scripted walk through the real app on the simulator, run in
// the page after seed.js's made-up tanks, while the Mac records the screen. Like store-page.js it talks to the UI test through
// files in the folder GO: ready-<step> when the page is set, go-<step> back from the test. The test does the home screen part
// (the widget), the page everything inside Siphon. Only the App Store's answers are stood in for (Siphon Pro owned), as in the pictures.
(function () {
  var GO = window.__shotGo || "", BS = "Planted Community";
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
  function unfocus() { setTimeout(function () { var a = root().activeElement || document.activeElement; if (a && a.blur) a.blur(); }, 60); }
  async function click(sel, text, after) { (await find(sel, text)).click(); unfocus(); await wait(after == null ? 900 : after); }
  function box() { var o = root().getElementById("ov"); if (!o) return document.scrollingElement; var m = o.querySelector(".modal"); return m && m.scrollHeight > m.clientHeight + 4 ? m : o; }
  // an eased scroll of the open page (or the screen), by px, over ms
  async function glide(px, ms) {
    var b = box(), from = b.scrollTop, to = Math.max(0, Math.min(b.scrollHeight - b.clientHeight, from + px)), t0 = performance.now();
    await new Promise(function (r) { (function step(now) { var k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; b.scrollTop = from + (to - from) * e; if (k < 1) requestAnimationFrame(step); else r(); })(t0); });
  }
  async function glideTo(el, ms, room) { var b = box(), y = el.getBoundingClientRect().top - b.getBoundingClientRect().top - (room || 120); await glide(y, ms); }
  async function nav(id) { for (var i = 0; i < 4 && (card()._state.open || card()._state.modal || card()._state.logSheet); i++) { Object.assign(card()._state, { open: null, modal: null, logSheet: false, sharing: null }); card()._render(); await wait(300); } $(id).click(); unfocus(); await wait(800); }
  var stand = { getPurchases: function () { return { purchases: owned ? [{ productIdentifier: "siphon_pro", transactionId: "1" }] : [] }; },
    getProducts: function () { return { products: [] }; }, acknowledgePurchase: function () { return {}; } };
  function clear() { // Quick Tips put away as Skip does, no focus ring (toasts stay: they are part of the story)
    if (!$("tips").classList.contains("hidden")) { var sk = [].slice.call($("tips").querySelectorAll("button")).find(function (b) { return b.textContent.trim() === "Skip"; }); if (sk) sk.click(); }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  function mark(t) { var m = $("shotmark") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "shotmark" })); m.setAttribute("role", "img"); m.setAttribute("aria-label", t); m.style.cssText = "position:fixed;left:0;bottom:0;width:2px;height:2px;z-index:2147483647;opacity:.02"; }
  async function say(file) { if (GO) try { await P.Filesystem.writeFile({ path: "file://" + GO + "/" + file, data: String(Date.now()), encoding: "utf8" }); } catch (e) { /* the test then times out */ } }
  async function told(name, ms) { for (var t = Date.now(); Date.now() - t < (ms || 240000);) { try { await P.Filesystem.readFile({ path: "file://" + GO + "/go-" + name, encoding: "utf8" }); return; } catch (e) { /* not yet */ } await wait(250); } throw new Error("never told " + name); }
  async function step(name) { await say("ready-" + name); await told(name); }
  (async function () {
    var name = "start";
    try {
      for (var i = 0; ; i++) { var c = card(); if (c && c._model && c._model().tanks.length >= 6 && window.ARC.photos && (await window.ARC.photos.count()) >= 6 && window.SiphonPro.reason === "play") break; if (i > 120) throw new Error("the tanks never showed"); await wait(500); }
      if (P.NativePurchases) for (var k in stand) (function (f) { P.NativePurchases[k] = async function () { return f(); }; })(stand[k]);
      try { var css = new CSSStyleSheet(); css.replaceSync("*:focus, *:focus-visible { outline: none !important; }"); root().adoptedStyleSheets = root().adoptedStyleSheets.concat(css); } catch (e) { /* the rings then show */ } // no focus rings on camera
      owned = true; window.dispatchEvent(new Event("online")); for (var j = 0; j < 50 && !window.SiphonPro.active; j++) await wait(200);
      await wait(1500); clear(); await nav("nav_tanks"); clear();
      name = "setup"; await step("setup"); // the test puts the widget on the home screen, off camera, and comes back
      await wait(1200); clear(); $("toast").classList.add("hidden"); await nav("nav_tanks"); document.scrollingElement.scrollTop = 0; await wait(1500); clear();
      name = "rec"; await step("rec"); // recording from here
      mark("PREVIEW TANKS"); await wait(2200);                                  // 1. Tanks at a glance
      await glide(380, 1300); await wait(500); await glide(-380, 900); await wait(400);
      name = "tank"; mark("PREVIEW TANK"); await click(".tc", BS, 1600);       // 2. a tank, its whole story
      await glide(520, 1500); await wait(700);
      name = "log"; mark("PREVIEW LOG"); await click("#tpfab, #appfab", null, 1100);   // 3. a water change, logged
      await click('[data-logkind="wc"]', null, 1200);
      var pct = root().getElementById("f_pct"); if (pct) { await glideTo(pct, 600, 260); pct.value = ""; for (var ch of "30") { pct.value += ch; pct.dispatchEvent(new Event("input", { bubbles: true })); await wait(260); } }
      await wait(600); var lb = await find("#logbtn"); await glideTo(lb, 500); await wait(300); lb.click(); await wait(2300);
      name = "today"; mark("PREVIEW TODAY"); $("toast").classList.add("hidden"); await nav("nav_today"); await wait(2400); // 4. Today
      await glide(300, 1100); await wait(800);
      name = "home"; mark("PREVIEW HOME"); await step("home");                 // 5. the test: home screen, the widget logs a task, back
      await wait(1800);
      name = "share"; mark("PREVIEW SHARE"); $("toast").classList.add("hidden"); await nav("nav_tanks"); await click(".tc", BS, 1300); // 6. Share Tank
      await click("#sharebtn", null, 2600);
      var th = [].slice.call(root().querySelectorAll("[data-shtheme]")).filter(function (b) { return !b.classList.contains("on"); });
      if (th[0]) { th[0].click(); await wait(1800); }
      await wait(1200);
      mark("PREVIEW DONE"); await say("ready-done");
    } catch (e) { var m = name + ": " + ((e && e.message) || e); mark("PREVIEW FAILED " + m); if (GO) try { await P.Filesystem.writeFile({ path: "file://" + GO + "/failed", data: m, encoding: "utf8" }); } catch (x) { /* */ } }
  })();
})(); 0;

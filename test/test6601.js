// test6601 (E7 #3, #7): the shared kit's keyboard handling in Corkbark and Leaflitter.
// 1. iOS never makes the page shorter for the keyboard, so a bottom sheet's lower boxes and Save row sat behind it. The kit
//    now reads visualViewport: --k-kb is how much of the page's bottom the keyboard covers (0 when the page itself shrinks,
//    as on Android), and the dim layer lifts a bottom sheet, or a centred dialog at 840+, above it. (jsdom: a stand-in
//    visualViewport; Chromium: the sheet's bottom with --k-kb set.)
// 2. Turning the device (or folding, or a Split View change) with a box focused in a bottom sheet looked like the keyboard
//    to kbHold: the sheet was held taller until it closed. A resize whose width changed is now left alone.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
(async () => {
  // ---- 1a. --k-kb from visualViewport ----
  {
    const dom = new JSDOM("<!doctype html><html><body><input id=i></body></html>", { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
    const w = dom.window;
    const vv = new w.EventTarget(); vv.height = 800; vv.offsetTop = 0;
    Object.defineProperty(w, "visualViewport", { value: vv, configurable: true });
    Object.defineProperty(w, "innerHeight", { value: 800, configurable: true, writable: true });
    w.eval(fs.readFileSync(path.join(__dirname, "../apps/shared/appkit.js"), "utf8"));
    const kb = () => w.document.documentElement.style.getPropertyValue("--k-kb");
    vv.height = 420; vv.dispatchEvent(new w.Event("resize"));
    assert.strictEqual(kb(), "380px", "the keyboard covers the bottom 380px");
    vv.height = 800; vv.dispatchEvent(new w.Event("resize"));
    assert.strictEqual(kb(), "0px", "closed: 0");
    vv.height = 770; vv.dispatchEvent(new w.Event("resize"));
    assert.strictEqual(kb(), "0px", "a small change (a bar) isn't the keyboard");
    // Android: the page itself gets shorter, so nothing more is added
    w.innerHeight = 420; vv.height = 420; vv.dispatchEvent(new w.Event("resize"));
    assert.strictEqual(kb(), "0px", "Android: the page already shrank");
  }
  // ---- 1b, 2: in Chromium ----
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  const SHEET = {
    corkbark: async (h) => { await h.page.evaluate(() => window.__deep(".k-fab").filter(window.__vis).pop().click()); await h.wait(700); },
    leaflitter: async (h) => { await h.click("[data-open]", 700); await h.page.evaluate(() => window.__deep(".k-pills button, .k-pill").filter(window.__vis).find((e) => /^Sale$/.test(e.textContent.trim())).click()); await h.wait(700); },
  };
  const sheetBox = (h) => h.page.evaluate(() => { const s = window.__deep(".k-scrim > .k-sheet").find(window.__vis); if (!s) return null; const r = s.getBoundingClientRect(); return { bottom: Math.round(innerHeight - r.bottom), top: Math.round(r.top), h: Math.round(r.height), hold: s.classList.contains("k-kbhold"), minH: s.style.minHeight }; });
  try {
    for (const app of ["corkbark", "leaflitter"]) {
      for (const [w, hh] of [[412, 915], [1194, 834]]) {
        const h = await R.open(b, app); await h.page.setViewportSize({ width: w, height: hh }); await h.wait(300);
        await SHEET[app](h);
        const before = await sheetBox(h); assert.ok(before, `${app} ${w}: a bottom sheet`);
        await h.page.evaluate(() => document.documentElement.style.setProperty("--k-kb", "350px")); await h.wait(200);
        const up = await sheetBox(h);
        assert.ok(up.bottom >= 350, `${app} ${w}×${hh}: with the keyboard up the sheet ends above it (${JSON.stringify({ before, up })})`);
        assert.ok(up.top >= 0, `${app} ${w}×${hh}: and its top stays on screen (${JSON.stringify(up)})`);
        await h.page.evaluate(() => document.documentElement.style.setProperty("--k-kb", "0px")); await h.wait(200);
        const down = await sheetBox(h);
        assert.ok(Math.abs(down.bottom - before.bottom) <= 2, `${app}: back where it was (${JSON.stringify({ before, down })})`);
        assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
        await h.close();
      }
      // 2. turned with a box focused: not the keyboard
      const h = await R.open(b, app); await h.page.setViewportSize({ width: 834, height: 1194 }); await h.wait(300);
      await SHEET[app](h);
      const ok = await h.page.evaluate(() => { const s = window.__deep(".k-scrim > .k-sheet").find(window.__vis); const i = s && [...s.querySelectorAll("input:not([type=checkbox]):not([type=radio]), textarea")].find(window.__vis); if (!i) return false; i.focus(); return true; });
      assert.ok(ok, `${app}: a box to focus in the sheet`);
      await h.page.setViewportSize({ width: 1194, height: 834 }); await h.wait(300);
      await h.page.setViewportSize({ width: 834, height: 1194 }); await h.wait(300);
      const r = await sheetBox(h);
      assert.ok(r && !r.hold && !r.minH, `${app}: turned sideways and back, the sheet isn't held taller (${JSON.stringify(r)})`);
      await h.close();
    }
    console.log("test6601 ok: the kit lifts bottom sheets above the iOS keyboard (--k-kb) and ignores turning the device (Corkbark, Leaflitter)");
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });

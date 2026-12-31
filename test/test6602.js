// test6602 (E7 #2, #8): Siphon's Log sheet as a centred dialog (600 px+ wide and 500 px+ tall: an iPad, a Fold open, a
// tablet) rises above an iPad's keyboard (ios.js --kb, as the phone layout always did: the medium rule's padding used to
// win over it) and stays clear of the status bar and the taskbar (--it / --ib, as the full-screen form dialogs do).
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  try {
    for (const [w, hh, it, ib] of [[834, 1194, 24, 20], [884, 1104, 32, 70]]) {
      const h = await R.open(b, "siphon"); await h.page.setViewportSize({ width: w, height: hh }); await h.wait(400);
      await h.page.evaluate(([it, ib]) => { const d = document.documentElement.style; d.setProperty("--it", it + "px"); d.setProperty("--ib", ib + "px"); }, [it, ib]);
      await h.page.evaluate(() => window.__deep(".xfab, .k-fab").filter(window.__vis).pop().click()); await h.wait(700);
      const box = () => h.page.evaluate(() => { const o = window.__deep(".overlay.bsheet").find(window.__vis); if (!o) return null; const m = o.querySelector(".modal"); const r = m.getBoundingClientRect(), c = getComputedStyle(o);
        return { top: Math.round(r.top), bottom: Math.round(innerHeight - r.bottom), padT: parseFloat(c.paddingTop), padB: parseFloat(c.paddingBottom), padL: parseFloat(c.paddingLeft) }; });
      const r0 = await box(); assert.ok(r0, `${w}×${hh}: the Log sheet is open`);
      assert.ok(r0.padT >= it + 24 && r0.padB >= ib + 24, `${w}×${hh}: clear of the status bar and taskbar (${JSON.stringify(r0)})`);
      assert.ok(r0.top >= it + 24 - 1 && r0.bottom >= ib + 24 - 1, `${w}×${hh}: the sheet sits inside them (${JSON.stringify(r0)})`);
      await h.page.evaluate(() => document.documentElement.style.setProperty("--kb", "400px")); await h.wait(250);
      const r1 = await box();
      assert.ok(r1.padB >= 424 && r1.bottom >= 423, `${w}×${hh}: above the keyboard (${JSON.stringify(r1)})`);
      assert.ok(r1.top >= it + 24 - 1, `${w}×${hh}: its top still on screen (${JSON.stringify(r1)})`);
      await h.close();
    }
    console.log("test6602 ok: Siphon's centred Log sheet clears the insets and rises above the keyboard");
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });

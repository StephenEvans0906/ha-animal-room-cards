// R11 blocker 4 (part K 2): Leaflitter's Log and Money (Today: none since the declutter) show + Log with its opaque band, so their end padding clears it
// as the colonies list's does: at the end of each page the last row sits fully above the band (overlap-rig.js no longer
// counts content wholly behind the band as fine at a page's end), and each page's bottom padding equals the list's.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig"), O = require("./overlap-rig");
  const b = await chromium.launch();
  try {
    const h = await R.open(b, "leaflitter", { photos: false });
    const pad = () => h.page.evaluate(() => { const e = window.__deep(".iso-app").filter(window.__vis).pop(); return e ? parseFloat(getComputedStyle(e).paddingBottom) : -1; });
    await h.tab("main"); const list = await pad();
    assert.ok(list >= 152, `the list clears the tab bar and the band (${list})`);
    // (Today has no + Log since the declutter, Dec 29 2026: it is for checking off; nothing sits under the tab bar at its end)
    await h.tab("today");
    assert.ok(!(await h.page.evaluate(() => window.__deep(".k-fab").some(window.__vis))), "today: no + Log");
    assert.deepStrictEqual(await O.under(h), [], "today: nothing behind the tab bar at the end of the page");
    for (const t of ["log", "money"]) {
      await h.tab(t);
      assert.ok(await h.page.evaluate(() => window.__deep(".k-fab").some(window.__vis)), `${t}: + Log shows`);
      assert.strictEqual(await pad(), list, `${t}: the same end padding as the list`);
      assert.deepStrictEqual(await O.under(h), [], `${t}: nothing behind + Log's band at the end of the page`);
    }
    assert.deepStrictEqual(h.errors, [], "no page errors");
    await h.close();
  } finally { await b.close(); }
  console.log("ok test3621");
})().catch((e) => { console.error(e); process.exit(1); });

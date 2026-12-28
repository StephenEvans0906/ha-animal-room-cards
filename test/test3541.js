// Kit polish (test3541): nothing sits under + Log, the tab bar or the toast. On every main screen (main list, Today, Log,
// Money, More) and the detail page of all three apps: at rest (scrolled to the top) no row sits under + Log (its opaque
// band, APPKIT.fabband, hides what's behind it); then, with a toast showing, every scroll box is scrolled to its end and
// no visible text, button, field or picture of the page in front intersects + Log, the tab bar or the toast (each page's
// end padding clears them: --k-toastclear grows it while a toast shows). The floating parts never cover each other.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig"), O = require("./overlap-rig");
  const b = await chromium.launch();
  try {
    for (const app of R.APPS) {
      const h = await R.open(b, app, { photos: false });
      const check = async (where) => {
        await h.page.evaluate(() => { window.scrollTo(0, 0); window.__deep("*").forEach((e) => { if (e.scrollTop) e.scrollTop = 0; }); }); await h.wait(150);
        assert.deepStrictEqual(await O.under(h, { end: false }), [], `${app} ${where}: at rest, no row sits under + Log`);
        const band = await O.onTop(h, ".k-fabband");
        if (await h.page.evaluate(() => window.__deep(".k-fab").some(window.__vis))) assert.ok(band === "top" || /covered by (button|svg|span|path)/.test(band), `${app} ${where}: + Log has its band behind it (${band})`);
        assert.deepStrictEqual(await O.under(h), [], `${app} ${where}: nothing under + Log or the tab bar at the end of the page`);
        await h.toast("✅ Saved: A Longer Message To Show The Toast Wrapping Onto Two Lines", true);
        assert.deepStrictEqual(await O.under(h, { toast: true }), [], `${app} ${where}: nothing under the toast at the end of the page`);
        assert.deepStrictEqual(await O.stack(h), [], `${app} ${where}: the toast, + Log and the tab bar don't cover each other`);
        await h.page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.click(); }); await h.wait(300);
      };
      for (const t of ["main", "today", "log", "money", "more"]) { await h.tab(t); await check(t); }
      await h.tab("main"); await h.click(O.OPEN[app], 900); await check("detail page");
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
  } finally { await b.close(); }
  console.log("ok test3541");
})().catch((e) => { console.error(e); process.exit(1); });

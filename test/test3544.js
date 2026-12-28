// Kit polish (test3544): the sweep. Nothing is cut off without a way to reach it (past the left or right edge outside a
// sideways scroller, or past the bottom of a fixed box that doesn't scroll) on every main screen, every tab of the detail
// page (nothing under + Log or the tab bar at the end of each either), an Add sheet, an Edit sheet, the Log sheet and
// the detail page's Log in all three apps. Leaflitter's colony page grows with its content, so its end padding counts.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig"), O = require("./overlap-rig");
  const TABS = { siphon: "[data-ttab]", corkbark: ".k-tabs [data-act=atab]", leaflitter: null };
  const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
  const EDIT = { siphon: "#editbtn", corkbark: "[data-act=editanimal]", leaflitter: "#editbtn" };
  const LOG = { siphon: "#appfab", corkbark: ".fab", leaflitter: "#isofab" };
  const b = await chromium.launch();
  try {
    for (const app of R.APPS) {
      let h = await R.open(b, app, { photos: false });
      const ok = async (where) => assert.deepStrictEqual(await O.cut(h), [], `${app} ${where}: nothing cut off`);
      for (const t of ["main", "today", "log", "money", "more"]) { await h.tab(t); await ok(t); }
      await h.tab("main"); await h.click(O.OPEN[app], 900); await ok("detail page");
      if (TABS[app]) {
        const names = await h.page.evaluate((s) => window.__deep(s).filter(window.__vis).map((e) => e.dataset.ttab || e.dataset.t), TABS[app]);
        assert.ok(names.length >= 4, `${app}: the detail page's tabs`);
        for (const k of names) {
          await h.page.evaluate(([s, k]) => window.__deep(s).filter(window.__vis).find((e) => (e.dataset.ttab || e.dataset.t) === k).click(), [TABS[app], k]); await h.wait(700);
          await ok(`detail tab ${k}`);
          assert.deepStrictEqual(await O.under(h), [], `${app} detail tab ${k}: nothing under + Log or the tab bar at the end`);
        }
      } else {
        const g = await h.page.evaluate(() => { const m = window.__deep("#ov.k-dpage > .modal")[0]; return m ? { sh: m.scrollHeight, ch: m.clientHeight } : null; });
        assert.ok(g && Math.abs(g.sh - g.ch) <= 1, `${app}: the colony page grows with its content (${JSON.stringify(g)})`);
      }
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`); await h.close();
      for (const [w, fn] of [["Add sheet", () => h.click(ADD[app], 900)], ["Edit sheet", async () => { await h.click(O.OPEN[app], 900); await h.click(EDIT[app], 900); }], ["Log sheet", () => h.click(LOG[app], 900)],
        ["detail page's Log", async () => { await h.click(O.OPEN[app], 900); await h.page.evaluate(() => window.__deep(".k-fab").filter(window.__vis).pop().click()); await h.wait(900); }]]) {
        h = await R.open(b, app, { photos: false }); await fn(); await ok(w);
        assert.deepStrictEqual(h.errors, [], `${app} ${w}: no page errors`); await h.close();
      }
    }
  } finally { await b.close(); }
  console.log("ok test3544");
})().catch((e) => { console.error(e); process.exit(1); });

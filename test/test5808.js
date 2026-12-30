// + Log on a detail page's History tab (Dec 30 2026, Leaflitter review: the floating + Log covered the first entry's Edit
// and Delete). Rule 0, all three apps: on the History / Log tab of a colony, tank or animal page no + Log is drawn (the
// tab has its own form or entries); on the other tabs it is there. Leaflitter's tab is History, as Corkbark's.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig"), O = require("./overlap-rig");
  const b = await chromium.launch();
  const TAB = { siphon: '[data-ttab="log"]', corkbark: '.k-tabs [data-act=atab][data-t="history"]', leaflitter: '[data-kdtab="log"]' };
  const OVER = { siphon: '[data-ttab="overview"], [data-ttab]:first-child', corkbark: '.k-tabs [data-act=atab][data-t="overview"]', leaflitter: '[data-kdtab="overview"]' };
  // (a + Log on screen: drawn and on top at its middle; the list page's own + Log under a detail page doesn't count)
  const fabs = (h) => h.page.evaluate(() => window.__deep(".k-fab").filter(window.__vis).filter((f) => { const r = f.getBoundingClientRect(), t = f.getRootNode().elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === f || f.contains(t)); }).length);
  try {
    for (const app of ["siphon", "corkbark", "leaflitter"]) {
      const h = await R.open(b, app, { photos: false });
      await h.click(O.OPEN[app], 900);
      const n0 = await fabs(h);
      assert.ok(n0 >= 1, `${app}: + Log on the detail page's first tab (${n0})`);
      const has = await h.page.evaluate((s) => window.__deep(s).filter(window.__vis).length, TAB[app]);
      assert.ok(has, `${app}: the page has its History / Log tab`);
      await h.page.evaluate((s) => window.__deep(s).filter(window.__vis)[0].click(), TAB[app]); await h.wait(700);
      assert.strictEqual(await fabs(h), 0, `${app}: no + Log on the History / Log tab`);
      if (app === "leaflitter") assert.strictEqual(await h.page.evaluate(() => window.__deep('[data-kdtab="log"]')[0].textContent), "History", "leaflitter: the tab is History");
      await h.page.evaluate((s) => window.__deep(s).filter(window.__vis)[0].click(), OVER[app]); await h.wait(700);
      assert.ok((await fabs(h)) >= 1, `${app}: + Log back on the first tab`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
  } finally { await b.close(); }
  console.log("ok test5808: no + Log over a detail page's History / Log tab in Siphon, Corkbark and Leaflitter");
})().catch((e) => { console.error(e); process.exit(1); });

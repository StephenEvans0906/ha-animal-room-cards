// App kit step 9 (test3463): Money is the kit's in all three apps (apps/shared/appkit.js): the month switcher (.k-month,
// two 48px round buttons around the month), a .k-stats row of 3 tiles (In, Spent, Net) in the same order and size, each with
// its line under it (the change from last month, or what it holds), Purchase and Sale as two 48px pills in the page, the
// Latest list (kit rows, the amount at the end), then the chart and the Breakdown below it (Siphon's own; Corkbark's and
// Leaflitter's the kit's, in the same place). The previous-month button moves the month, in all three.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  try {
    const all = await R.openAll(b), g = {};
    for (const [app, h] of Object.entries(all)) {
      await h.tab("money"); await h.wait(300);
      const m = (g[app] = {});
      m.nav = await h.kAll(".k-month .k-hbtn"); m.label = await h.k(".k-month .k-month-l");
      assert.ok(m.nav.length === 2 && m.nav.every((x) => x.w === 48 && x.h === 48) && m.label, `${app}: ← month → with 48px round buttons`);
      m.tiles = await h.kAll(".k-stats.k-money .k-stat");
      const labels = await h.page.evaluate(() => window.__deep(".k-stats.k-money .k-stat-l").filter(window.__vis).map((e) => e.textContent.trim()));
      assert.deepStrictEqual(labels, ["In", "Spent", "Net"], `${app}: In, Spent, Net`);
      const subs = await h.page.evaluate(() => window.__deep(".k-stats.k-money .k-stat-s").filter(window.__vis).map((e) => e.textContent.trim()));
      assert.ok(subs.length === 3 && subs.every(Boolean), `${app}: a line under each tile (${subs.join(" | ")})`);
      m.n = await h.k(".k-stats.k-money .k-stat-n");
      m.btns = await h.kAll(".k-btns .k-btn");
      assert.ok(m.btns.length === 2 && m.btns.every((x) => x.h >= 48 && x.radius === `${x.h / 2}px`) && /Purchase/.test(m.btns[0].text) && /Sale/.test(m.btns[1].text), `${app}: Purchase and Sale, 48px pills (${JSON.stringify(m.btns)})`);
      m.latest = await h.k(".k-sect + .k-group .k-row"); m.amt = await h.k(".k-group .k-row-amt");
      assert.ok(m.latest, `${app}: the Latest list`);
      const chart = await h.k(app === "siphon" ? ".mchart" : ".k-chart"), bd = await h.page.evaluate((sel) => !!window.__deep(sel).length, app === "siphon" ? ".mviews, .mtable" : ".k-breakdown");
      assert.ok(chart && bd, `${app}: the chart and the Breakdown`);
      assert.ok(chart.y > m.latest.y, `${app}: the chart below Latest`);
      m.chart = chart;
      const before = m.label.text;
      // (← stops at the first month with money, R11 finding 14: Leaflitter's samples have only December's)
      const first = await h.page.evaluate(() => { const b = window.__deep(".k-month .k-hbtn")[0]; return !!(b && b.disabled); });
      if (first) assert.ok(app === "leaflitter" && /December 2026/.test(before), `${app}: ← is off only on the first month with money (${before})`);
      else {
        await h.click(".k-month .k-hbtn", 600);
        const after = await h.k(".k-month .k-month-l");
        assert.ok(after && after.text !== before && /November 2026/.test(after.text), `${app}: ← shows last month (${before} → ${after && after.text})`);
      }
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
    }
    const v = (f) => ({ s: f(g.siphon), c: f(g.corkbark), l: f(g.leaflitter) });
    R.same("switcher top", v((x) => x.nav[0].y)); R.same("switcher left", v((x) => x.nav[0].x)); R.same("switcher right button", v((x) => x.nav[1].x));
    R.same("tile width", v((x) => x.tiles[0].w)); R.same("tile height", v((x) => x.tiles[0].h)); R.same("tile radius", v((x) => x.tiles[0].radius), 0);
    R.same("second tile left", v((x) => x.tiles[1].x)); R.same("tiles top", v((x) => x.tiles[0].y));
    R.same("amount size", v((x) => x.n.fontSize), 0);
    R.same("button width", v((x) => x.btns[0].w)); R.same("button height", v((x) => x.btns[0].h), 0); R.same("buttons top", v((x) => x.btns[0].y));
    R.same("Latest row height", v((x) => x.latest.h), 4); R.same("Latest left", v((x) => x.latest.x));
    await R.closeAll(all);
  } finally { await b.close(); }
  console.log("ok test3463");
})().catch((e) => { console.error(e); process.exit(1); });

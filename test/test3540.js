// Kit polish (test3540): the detail page is the same in all three apps, as the approved draft (docs/design/ecosystem/
// draft/05-detail.png) shows it: the tab bar stays under it, on top and usable (not inert), and + Log floats above the
// tab bar in the same place as on the main list (Siphon's tank page used to hide the bar and leave + Log floating over
// the page's rows; Corkbark's and Leaflitter's pages had no + Log; Leaflitter's colony page covered the bar). The bar of
// the page (back, title, the last button) measures the same in all three (±2px). And the same structure (the owner, after
// round C): tabs, four status tiles first on Overview, then a heading and the facts; titles and headings in the accent.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig"), O = require("./overlap-rig");
  const b = await chromium.launch();
  try {
    const all = await R.openAll(b, { photos: false }), g = {};
    for (const [app, h] of Object.entries(all)) {
      const main = await h.k(".k-fab");
      await h.click(O.OPEN[app], 900);
      assert.strictEqual(await O.onTop(h, ".k-nav"), "top", `${app}: the tab bar shows on top of the detail page`);
      assert.strictEqual(await O.onTop(h, ".k-fab"), "top", `${app}: + Log shows on the detail page`);
      const navInert = await h.page.evaluate(() => { const n = window.__deep(".k-nav").filter(window.__vis).pop(); return !!n.closest("[inert]") || getComputedStyle(n).visibility === "hidden"; });
      assert.ok(!navInert, `${app}: the tab bar can be tapped under the detail page`);
      const box = (sel) => h.page.evaluate((s) => { const e = window.__deep(s).filter(window.__vis).pop(); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(innerHeight - r.bottom), right: Math.round(innerWidth - r.right) }; }, sel);
      const m = (g[app] = { fab: await box(".k-fab"), nav: await box(".k-nav"), back: await box(".k-bar [aria-label=Back], .k-dhead [aria-label=Back]"), title: await box(".k-bar .k-title, .k-dhead .k-sheet-title"), hbtn: await box(".k-bar .k-hbtn, .k-dhead .k-hbtn") });
      for (const [k, v] of Object.entries(m)) assert.ok(v, `${app}: the detail page's ${k}`);
      assert.ok(Math.abs(m.fab.bottom - main.bottom) <= 2 && Math.abs(m.fab.right - main.right) <= 2, `${app}: + Log sits where it does on the main list (${JSON.stringify(m.fab)} vs ${JSON.stringify(main)})`);
      assert.ok(m.fab.y + m.fab.h <= m.nav.y, `${app}: + Log sits above the tab bar`);
      // the same structure: underline tabs (Overview first and picked), the 2-up status tiles first on Overview, then the
      // facts as a heading and a kit group; titles in the accent (--k-title: var(--k-accent)); no pill drawn as picked
      const st = await h.page.evaluate(() => {
        const vis = window.__vis, deep = window.__deep, one = (s) => deep(s).filter(vis).pop();
        const tabs = deep(".k-tabs [role=tab], .k-tabs > button").filter(vis), tiles = deep(".k-tiles > .k-tile").filter(vis);
        const t = one(".k-tiles"), r = (e) => e && Math.round(e.getBoundingClientRect().top);
        const after = t ? deep(".k-sect, .k-group").filter(vis).filter((e) => e.getBoundingClientRect().top > t.getBoundingClientRect().top) : [];
        const acc = getComputedStyle(one(".k-fab")).backgroundColor, col = (s) => { const e = one(s); return e && getComputedStyle(e).color; };
        return { tabs: tabs.map((e) => e.textContent.trim()), sel: (tabs.find((e) => e.getAttribute("aria-selected") === "true") || {}).textContent, tabsTop: r(one(".k-tabs")), tiles: tiles.length, tilesTop: r(t), firstAfter: after[0] && after[0].className,
          acc, title: col(".k-bar .k-title, .k-dhead .k-sheet-title"), hero: col(".k-hero-t"), sect: col(".k-sect"), picked: deep(".k-pills > button").filter(vis).filter((e) => e.classList.contains("on") || e.getAttribute("aria-pressed") === "true").length };
      });
      assert.ok(st.tabs.length >= 4 && st.tabs[0] === "Overview" && st.sel === "Overview", `${app}: underline tabs, Overview picked (${JSON.stringify(st.tabs)})`);
      assert.strictEqual(st.tiles, 4, `${app}: four status tiles on Overview`);
      assert.ok(/k-sect/.test(st.firstAfter || ""), `${app}: a heading starts the facts under the tiles (${st.firstAfter})`);
      assert.ok(st.title === st.acc && st.hero === st.acc && st.sect === st.acc, `${app}: the bar title, the hero name and the headings are the accent (${JSON.stringify(st)})`);
      assert.strictEqual(st.picked, 0, `${app}: no quick pill drawn as picked`);
      Object.assign(m, { tabsTop: st.tabsTop, tilesTop: st.tilesTop });
    }
    const v = (f) => Object.fromEntries(Object.entries(g).map(([a, x]) => [a, f(x)]));
    R.same("detail + Log bottom", v((x) => x.fab.bottom)); R.same("detail + Log right", v((x) => x.fab.right)); R.same("detail + Log height", v((x) => x.fab.h), 0);
    R.same("detail tab bar top", v((x) => x.nav.y)); R.same("detail tab bar height", v((x) => x.nav.h));
    R.same("detail back left", v((x) => x.back.x)); R.same("detail back top", v((x) => x.back.y)); R.same("detail title left", v((x) => x.title.x)); R.same("detail title height", v((x) => x.title.h));
    // (the tabs and tiles start where each app's quick actions end: a grid of every button, more rows for more buttons; declutter Dec 29 2026)
    for (const x of Object.values(g)) assert.ok(x.tilesTop > x.tabsTop, "tiles under the tabs");
    R.same("detail last button right", v((x) => x.hbtn.right)); R.same("detail last button top", v((x) => x.hbtn.y));
    await R.closeAll(all);
  } finally { await b.close(); }
  console.log("ok test3540");
})().catch((e) => { console.error(e); process.exit(1); });

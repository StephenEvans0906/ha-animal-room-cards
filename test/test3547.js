// Kit polish 2 (test3547): More's rows and the ⋮ sheet's rows draw the kit's line icons in all three apps (Corkbark's and
// Leaflitter's were emoji); only an item's own avatar (a tank, an animal, a colony) or an app icon keeps a picture. None of
// the emoji the kit maps (APPKIT.ROW_IC) is left in a row's icon.
const assert = require("assert"), path = require("path");
(async () => {
  global.window = { document: null }; require(path.join(__dirname, "../apps/shared/appkit.js"));
  const MAP = Object.keys(window.APPKIT.ROW_IC); delete global.window;
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const MENU = { siphon: "#appmenu", corkbark: "[data-act=mainmenu]", leaflitter: "[data-isotool=tools]" };
  const b = await chromium.launch();
  const look = (h) => h.page.evaluate(() => window.__deep(".k-row-av").filter(window.__vis).map((e) => ({ svg: !!e.querySelector("svg"), img: e.tagName === "IMG" || !!e.querySelector("img"), t: [...e.childNodes].filter((n) => !(n.nodeType === 1 && n.hidden)).map((n) => n.textContent).join("").trim(), row: ((e.closest(".k-row, button") || {}).textContent || "").trim().replace(/\s+/g, " ").slice(0, 30) })));
  try {
    for (const app of R.APPS) {
      const h = await R.open(b, app, { photos: false });
      await h.tab("more"); const more = await look(h);
      assert.ok(more.length >= 6, `${app}: More's rows`);
      for (const r of more) assert.ok(r.svg || r.img, `${app} More: "${r.row}" draws a line icon (or an app icon), not "${r.t}"`);
      await h.tab("main"); await h.click(MENU[app], 800); const menu = await look(h);
      for (const r of menu) { assert.ok(!MAP.includes(r.t), `${app} ⋮: "${r.row}" draws a line icon, not "${r.t}"`); }
      assert.ok(menu.filter((r) => r.svg).length >= 4, `${app} ⋮: line icons in the sheet's rows`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`); await h.close();
    }
  } finally { await b.close(); }
  console.log("ok test3547");
})().catch((e) => { console.error(e); process.exit(1); });

// Before / after shots (docs/design/tiles-fab/): the status tiles and + Log, the quick actions, Photo Cards. From a checkout:
//   node docs/design/tiles-fab/capture.js <before|after>
//   <tag>-<app>.png         the detail page at 360, scrolled so the status tiles sit where + Log is (Stephen's phone shot)
//   <tag>-quick-<app>.png   the detail page's top at 360: the quick actions (after: Water Change's / Feeding's menu open)
//   <tag>-cards-<app>-<w>.png  Photo Cards at 880 (an unfolded phone) and 1100 (a tablet); Siphon with two tanks photo-less
const path = require("path");
const ROOT = process.cwd();
const R = require(path.join(ROOT, "test/kit-rig"));
const { chromium } = require("playwright");
const OUT = path.join(__dirname);
const tag = process.argv[2] || "after";
const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
(async () => {
  const b = await chromium.launch();
  try {
    for (const app of R.APPS) {
      const h = await R.open(b, app);
      await h.page.setViewportSize({ width: 360, height: 760 }); await h.wait(300);
      await h.click(OPEN[app], 900);
      await h.page.screenshot({ path: path.join(OUT, `${tag}-quick-${app}.png`) });
      const op = await h.page.evaluateHandle(() => window.__deep(".k-pills .k-qopen").find(window.__vis) || null);
      if (op.asElement()) { await op.asElement().click(); await h.wait(300); await h.page.screenshot({ path: path.join(OUT, `${tag}-quick-${app}-menu.png`) }); await h.page.keyboard.press("Escape"); await h.wait(200); }
      // the tiles' second row level with + Log
      await h.page.evaluate(() => {
        const t = window.__deep(".k-tiles").filter(window.__vis).pop(), f = window.__deep(".k-fab").filter(window.__vis).pop(); if (!t || !f) return;
        const want = t.getBoundingClientRect().bottom - (f.getBoundingClientRect().top + 28);
        let p = t.parentElement || t.getRootNode().host;
        while (p) { const o = getComputedStyle(p).overflowY; if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) { p.scrollTop += want; return; } p = p.parentElement || (p.getRootNode && p.getRootNode().host) || null; }
        window.scrollBy(0, want);
      });
      await h.wait(400);
      await h.page.screenshot({ path: path.join(OUT, `${tag}-${app}.png`) });
      await h.close();
      const c = await R.open(b, app, app === "siphon" ? { photos: true, noPhoto: ["Bichir Planted", "Cory Tank"] } : {});
      for (const w of [880, 1100]) {
        await c.page.setViewportSize({ width: w, height: 900 }); await c.wait(300);
        await c.page.evaluate(() => { const x = window.__deep("[data-kview=cards]")[0]; if (x && x.getAttribute("aria-pressed") !== "true") x.click(); }); await c.wait(1200);
        await c.page.evaluate(() => { const t = document.querySelector("#toast"); if (t) t.click(); window.__deep(".k-toast").forEach((e) => { e.style.display = "none"; }); const k = window.__deep(".k-pcards, .tcards")[0]; if (k) k.scrollIntoView({ block: "start" }); });
        await c.wait(400);
        await c.page.screenshot({ path: path.join(OUT, `${tag}-cards-${app}-${w}.png`) });
      }
      await c.close();
    }
  } finally { await b.close(); }
  console.log(`saved ${tag} shots in ${OUT}`);
})().catch((e) => { console.error(e); process.exit(1); });

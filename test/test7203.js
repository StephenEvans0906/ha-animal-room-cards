// The summary tiles at the top of each app's main list (.k-stats of .k-stat: Animals, Feeds Due, Feeds Overdue, Care Due)
// are all the same height when one label wraps to two lines (test7203). Stephen's phone, Jan 1 2027: Corkbark's
// "Feeds Overdue" tile stood taller than the other three, because Corkbark's older .summary rule (align-items: center)
// also applies to the strip and kept the grid from stretching the tiles. Checked in a real browser at phone width, with
// the kit's CSS and each app's own stylesheet.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const R = path.join(__dirname, "..");
const kit = fs.readFileSync(path.join(R, "apps/shared/appkit.js"), "utf8");
const m = kit.match(/\.k-stats, div\.k-stats, button\.k-stats \{[^}]*\}/);
assert.ok(m, "the kit's strip rule");
assert.ok(/align-items: stretch/.test(m[0]), "the kit's strip stretches its tiles");
const css = kit.slice(kit.indexOf(".k-stats, div.k-stats"), kit.indexOf(".k-stats.k-money"));
const sheets = [["Corkbark", "apps/reptile/www/styles.css"]];
const tile = (n, l) => `<span class="k-stat"><span class="k-stat-n">${n}</span><span class="k-stat-l">${l}</span></span>`;
(async () => {
  const b = await chromium.launch();
  try {
    for (const [app, file] of sheets) {
      const p = await b.newPage({ viewport: { width: 412, height: 900 } });
      await p.setContent(`<style>:root{--k-sp1:4px;--k-sp2:8px;--k-sp3:12px;--k-fs-t:28px;--k-fs-c:15px;--k-r2:14px}</style><style>${fs.readFileSync(path.join(R, file), "utf8")}</style><style>${css}</style>`
        + `<main style="width:390px"><button type="button" class="k-stats summary">${tile(20, "Animals")}${tile(2, "Feeds Due")}${tile(0, "Feeds Overdue")}${tile(0, "Care Due")}</button></main>`);
      const hs = await p.$$eval(".k-stat", (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
      const labels = await p.$$eval(".k-stat-l", (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
      assert.ok(Math.max(...labels) > Math.min(...labels), `${app}: the long label wraps in this check (${labels})`);
      assert.ok(hs.every((h) => h === hs[0]), `${app}: all tiles the same height (${hs})`);
      await p.close();
    }
  } finally { await b.close(); }
  console.log("test7203 ok");
})().catch((e) => { console.error(e); process.exit(1); });

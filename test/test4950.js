// test4950 (Dec 29 2026): the Money tiles (In / Spent / Net, the shared kit's .k-stats.k-money) never cut a number off
// with "…". Real months reach "$729.60" and "−$39.60", which a third of a 360-wide phone can't hold at the tile size: the
// tiles show whole dollars (the rows keep the cents), a 6+ character amount a size smaller, and a free purchase reads
// "Free", not "−$0". Measured in a real browser (overflow hidden + ellipsis means nothing spills, so only a width
// check finds it).
const assert = require("assert"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
(async () => {
  const kit = fs.readFileSync(path.join(__dirname, "../apps/shared/appkit.js"), "utf8");
  const b = await chromium.launch();
  try {
    for (const width of [320, 360, 412]) {
      for (const scale of [1, 1.3]) {
        const pg = await b.newPage({ viewport: { width, height: 800 } });
        await pg.setContent(`<!doctype html><meta name="viewport" content="width=device-width"><style>html{font-size:${16 * scale}px} body{margin:0;padding:0 16px;background:#0b1a1f;color:#e8eef0;font-family:sans-serif}</style><div id="root"></div>`);
        await pg.addScriptTag({ content: kit });
        const res = await pg.evaluate(() => {
          const K = window.APPKIT, st = document.createElement("style"); st.textContent = K.css; document.head.appendChild(st);
          const M = K.money, out = [];
          for (const [i, s, n] of [[690, 729.6, -39.6], [9999.99, 12345.5, -2345.51], [0, 0, 0], [99999, 99999, -99999]]) {
            const tile = (txt, l) => `<div class="k-stat"><span class="k-stat-n${M.tileFit(txt)}">${txt}</span><span class="k-stat-l">${l}</span><span class="k-stat-s">↑ $136 vs Nov</span></div>`;
            const root = document.getElementById("root");
            root.innerHTML = `<div class="k-stats k-3 k-money">${tile(M.tileUsd(i), "In")}${tile(M.tileUsd(s), "Spent")}${tile(M.tileSigned(n), "Net")}</div>`;
            root.querySelectorAll(".k-stat-n").forEach((e) => out.push({ t: e.textContent, cut: e.scrollWidth > e.clientWidth + 1 }));
          }
          const row = document.createElement("div"); row.innerHTML = M.latest([{ in: false, amt: 0, title: "Freebies", sub: "Dec 26" }]);
          return { out, free: row.querySelector(".k-row-amt").textContent };
        });
        for (const x of res.out) assert.ok(!x.cut, `${width}px, text ×${scale}: "${x.t}" is cut off`);
        assert.ok(res.out.some((x) => x.t === "$730") && res.out.some((x) => x.t === "−$40"), "whole dollars: $730 and −$40");
        assert.strictEqual(res.free, "Free", "a free purchase reads Free, not −$0");
        await pg.close();
      }
    }
  } finally { await b.close(); }
  console.log("test4950 ok: Money tiles never cut off, whole dollars, Free");
})().catch((e) => { console.error(e); process.exit(1); });

// Detail page tabs at 2x text on a 360px phone (test6173, night sim Dec 31 2026): with the page scrolled, the sticky tabs
// sit just under the bar, whose height grows when big text wraps the name. Corkbark's animal page and Leaflitter's colony
// page had Overview and Growth under a two-line bar; Siphon's tank page already measured its bar (--k-tbh).
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig"), O = require("./overlap-rig");
  const b = await chromium.launch();
  try {
    for (const app of ["siphon", "corkbark", "leaflitter"]) {
      const h = await R.open(b, app);
      await h.page.setViewportSize({ width: 360, height: 740 });
      await h.page.evaluate(() => { const s = document.documentElement.style; s.webkitTextSizeAdjust = "200%"; s.textSizeAdjust = "200%"; window.dispatchEvent(new Event("resize")); });
      await h.wait(400);
      await h.click(O.OPEN[app], 900);
      await h.page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); });
      const r = await h.page.evaluate(async () => {
        const tabs = window.__deep(".k-tabs, .ttabs").filter(window.__vis)[0];
        if (!tabs) return { err: "no tabs" };
        for (let e = tabs; e && e.nodeType === 1; e = e.parentElement || e.getRootNode().host) { if (e.scrollHeight > e.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop += 900; }
        document.scrollingElement.scrollTop += 900;
        await new Promise((res) => setTimeout(res, 400));
        const btns = [...tabs.querySelectorAll("button")].filter(window.__vis);
        const hid = btns.filter((x) => { const q = x.getBoundingClientRect(), at = x.getRootNode().elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !(at === x || x.contains(at)); }).map((x) => x.textContent.trim());
        return { n: btns.length, hid, top: Math.round(tabs.getBoundingClientRect().top) };
      });
      assert.ok(!r.err && r.n >= 2, `${app}: the page has tabs (${JSON.stringify(r)})`);
      assert.deepStrictEqual(r.hid, [], `${app}: every tab can be tapped with the page scrolled (${JSON.stringify(r)})`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
  } finally { await b.close(); }
  console.log("test6173: all passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

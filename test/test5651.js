// test5651 (accessibility audit, Dec 30 2026; docs/launch/notes/a11y.md): Siphon's tank page at 2x text (Android's Font
// Size, iOS Larger Text). A long tank name wraps onto two lines and the sticky bar grows; the tabs (Overview, Water, ...)
// stick under the whole bar (cards/animal-room-cards.js measures it into --k-tbh; cards/applayout.js .ttabs and the kit's
// div.k-tabs read it) instead of under its first 64px, where the name covered them once the page was scrolled. At normal
// size nothing moves. Corkbark and Leaflitter's detail pages keep the kit's fallback (their titles stay on one line).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const R = require("./kit-rig");
const PS = fs.readFileSync(path.join(R.ROOT, "scripts/phone-sweep-page.js"), "utf8");
const kit = fs.readFileSync(path.join(R.ROOT, "apps/shared/appkit.js"), "utf8"), lay = fs.readFileSync(path.join(R.ROOT, "cards/applayout.js"), "utf8");
assert.ok(/\.k-tabs, div\.k-tabs \{ position: sticky; top: var\(--k-tbh, calc\(var\(--k-barh\) \+ var\(--k-it\)\)\)/.test(kit), "the kit's tabs stick under --k-tbh (the bar's height), falling back to 64px + the inset");
assert.ok(/\.ttabs \{ position: sticky; top: var\(--k-tbh, calc\(64px \+ var\(--it\)\)\)/.test(lay), "the tank page's tabs read the same");

(async () => {
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  try {
    const h = await R.open(browser, "siphon");
    await h.page.addScriptTag({ content: PS });
    const measure = async () => {
      const r = await h.page.evaluate((n) => window.__PS.run(n), "tank-overview"); assert.ok(!r.error, r.error);
      await h.wait(600);
      return h.page.evaluate(async () => {
        const R = document.querySelector("fish-room-card").shadowRoot, ov = R.getElementById("ov"), bar = R.querySelector(".tpage > .tpbar"), tabs = R.querySelector(".ttabs");
        ov.scrollTop = ov.scrollHeight; await new Promise((res) => setTimeout(res, 300)); // (scrolled: the bar and the tabs are both stuck)
        const b = bar.getBoundingClientRect(), t = tabs.getBoundingClientRect(), x = t.left + 40, y = t.top + Math.min(20, t.height / 2);
        let el = document.elementFromPoint(x, y); while (el && el.shadowRoot) { const n = el.shadowRoot.elementFromPoint(x, y); if (!n || n === el) break; el = n; }
        return { bar: Math.round(b.bottom), tabs: Math.round(t.top), lines: Math.round(R.querySelector(".tpname").getBoundingClientRect().height), hit: !!el && tabs.contains(el) };
      });
    };
    const normal = await measure();
    assert.ok(Math.abs(normal.tabs - normal.bar) <= 1, `normal text: the tabs sit right under the bar (${JSON.stringify(normal)})`);
    assert.ok(normal.hit, "normal text: the tabs are on top, tappable");
    await h.page.evaluate((n) => window.__PS.run(n), "tanks").catch(() => {});
    await h.page.evaluate(() => { const s = document.documentElement.style; s.webkitTextSizeAdjust = "200%"; s.textSizeAdjust = "200%"; window.dispatchEvent(new Event("resize")); });
    await h.wait(600);
    const big = await measure();
    assert.ok(big.lines > 60, `2x text: "Planted Community" wraps onto two lines (${big.lines}px)`);
    assert.ok(big.tabs >= big.bar - 1, `2x text: the tabs stick under the whole bar, not under its name (${JSON.stringify(big)})`);
    assert.ok(big.hit, "2x text: the tabs are on top, tappable (the name doesn't cover them)");
    assert.deepStrictEqual(h.errors, [], "no page errors");
    await h.close();
  } finally { await browser.close(); }
  console.log("test5651 ok");
})().catch((e) => { console.error(e); process.exit(1); });

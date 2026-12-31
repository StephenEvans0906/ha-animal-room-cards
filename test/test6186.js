// A short bottom sheet stays where the keyboard lifted it (test6186, phone sweep Dec 31 2026; apps/shared/appkit.js kbHold).
// On Android the page gets shorter while the keyboard is up, so a short sheet with a text box rises above it. When the
// keyboard closed, Corkbark's Vet sheet and Leaflitter's Buyer Book dropped ~380px back to the bottom, the box being typed
// in going with them. Now the sheet keeps its top and grows down to the bottom, its Cancel / Save row at the bottom; the
// keyboard opening again lets it go so it rises above the keyboard as before. Siphon lays its own sheets out (no .k-scrim).
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  const OPEN = {
    corkbark: async (h) => { await h.click("[data-act=animal]", 600); await h.click("[data-act=atab][data-t=details]", 400); await h.click("[data-act=vetinfo]", 600); },
    leaflitter: async (h) => { await h.click("[data-isotool=tools]", 500); await h.click("[data-isotool=sales]", 600); await h.click("#isobuyersopen", 600); },
  };
  const pos = (page) => page.evaluate(() => {
    const s = window.__deep(".k-scrim > .k-sheet").find(window.__vis); if (!s) return null;
    const f = window.__deep(".k-scrim > .k-sheet input:not([type=checkbox]):not([type=radio]), .k-scrim > .k-sheet textarea").find(window.__vis);
    const foot = s.querySelector(":scope > .k-sheet-foot");
    const r = s.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: innerHeight, field: f ? Math.round(f.getBoundingClientRect().top) : null, foot: foot ? Math.round(foot.getBoundingClientRect().bottom) : null };
  });
  try {
    for (const app of ["corkbark", "leaflitter"]) {
      const h = await R.open(b, app);
      const { page } = h;
      await OPEN[app](h);
      const p0 = await pos(page);
      assert.ok(p0 && p0.top > 300, `${app}: a short bottom sheet opens at the bottom (${JSON.stringify(p0)})`);
      await page.evaluate(() => { const f = window.__deep(".k-scrim > .k-sheet input:not([type=checkbox]):not([type=radio]), .k-scrim > .k-sheet textarea").find(window.__vis); f.focus(); });
      await page.setViewportSize({ width: 412, height: 503 }); await h.wait(300); // the keyboard opens: the page gets ~45% shorter
      const p1 = await pos(page);
      assert.ok(p1.bottom >= p1.h - 2 && p1.top < p0.top - 200, `${app}: the sheet rises above the keyboard (${JSON.stringify(p1)})`);
      await page.setViewportSize({ width: 412, height: 915 }); await h.wait(400); // and closes, the box still focused
      const p2 = await pos(page);
      assert.ok(Math.abs(p2.top - p1.top) <= 2, `${app}: the sheet keeps its top when the keyboard closes (up ${p1.top}, closed ${p2.top})`);
      assert.ok(Math.abs(p2.field - p1.field) <= 16, `${app}: the box being typed in stays put (up ${p1.field}, closed ${p2.field})`);
      assert.ok(p2.bottom >= p2.h - 30, `${app}: the sheet reaches down to the bottom, no page showing under it (${JSON.stringify(p2)})`);
      if (p2.foot != null) assert.ok(p2.foot >= p2.bottom - 2, `${app}: Cancel / Save sit at the sheet's bottom (${JSON.stringify(p2)})`);
      await page.setViewportSize({ width: 412, height: 503 }); await h.wait(300); // the keyboard again: the sheet fits above it
      const p3 = await pos(page);
      assert.ok(p3.top >= 0 && p3.bottom <= p3.h + 1, `${app}: with the keyboard up again the sheet fits above it (${JSON.stringify(p3)})`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
    console.log("test6186 ok: a short sheet keeps its place when the keyboard closes (Corkbark, Leaflitter)");
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });

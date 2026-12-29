// App kit step 10 (test3480): the detail page (a tank / an animal / a colony) is the kit's in all three apps
// (apps/shared/appkit.js): a full page (Leaflitter's colony is no longer a popup) with the kit's bar (a 48px back arrow, the
// name, round icon buttons), a hero (.k-hero: the emoji in a 64px box without a photo, the name in the display font, size or
// species, a status line with a dot), the quick buttons as one scrolling row of 48px pills (.k-pills), then sections as kit
// headings and groups of key / value rows (.k-kv); Siphon and Corkbark keep their tabs as underline tabs (.k-tabs). The hero,
// pills and rows measure the same in the three apps, and the back arrow goes back to the main list.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
  const BAR = { siphon: ".tpage > .tpbar.k-bar", corkbark: ".apage > .k-bar", leaflitter: ".k-detail > .k-sheet-head" };
  const b = await chromium.launch();
  try {
    const all = await R.openAll(b, { photos: false }), g = {};
    for (const [app, h] of Object.entries(all)) {
      await h.click(OPEN[app], 900);
      const d = (g[app] = {});
      d.bar = await h.k(BAR[app]); d.back = await h.k(`${BAR[app]} > button`);
      assert.ok(d.bar && d.back && d.back.w === 48 && d.back.h === 48 && d.back.x <= 16, `${app}: the kit's bar with a 48px back arrow at the left (${JSON.stringify(d.back)})`);
      d.av = await h.k(".k-hero .k-hero-av"); d.t = await h.k(".k-hero .k-hero-t"); d.st = await h.k(".k-hero .k-hero-st");
      assert.ok(d.av && d.av.w === 64 && d.av.h === 64 && d.av.radius === "16px", `${app}: the 64px emoji box (${JSON.stringify(d.av)})`);
      // (declutter, Dec 29 2026: the bar shows the name, so the hero's copy is off screen (Siphon's h1 still read aloud), and a
      // status line a tile already says is left out: Siphon's water change, Corkbark's feeding; Leaflitter's stays)
      assert.ok(!d.t || (d.t.w <= 1 && d.t.h <= 1), `${app}: one copy of the name on screen, in the bar (${JSON.stringify(d.t)})`);
      if (app === "leaflitter") { assert.ok(d.st && d.st.text.length > 1, `${app}: a status line`); assert.ok(await h.k(".k-hero-st .k-dot"), `${app}: the status line's dot`); }
      else assert.ok(!d.st, `${app}: no status line the tiles repeat (${JSON.stringify(d.st)})`);
      d.pills = await h.kAll(".k-pills .k-pill");
      // (declutter: a compact grid of equal tiles, every one on screen, no sideways scroll)
      const vw = await h.page.evaluate(() => innerWidth);
      assert.ok(d.pills.length >= 3 && d.pills.every((p) => p.h >= 48 && p.x >= 0 && p.x + p.w <= vw), `${app}: quick actions as 48px+ tiles, all on screen (${JSON.stringify(d.pills.slice(0, 3))})`);
      assert.ok(new Set(d.pills.map((p) => p.w)).size === 1, `${app}: equal widths`);
      assert.ok(d.pills[0].y > d.av.y, `${app}: the quick actions under the hero`);
      d.kv = await h.kAll(".k-group > .k-kv");
      assert.ok(d.kv.length >= 3 && d.kv.every((x) => x.h >= 48), `${app}: facts as kit key / value rows (${d.kv.length})`);
      assert.ok((await h.kAll(".k-sect")).length >= 1, `${app}: kit section headings`);
      if (app !== "leaflitter") { const tabs = await h.kAll(".k-tabs > [role=tab]"); assert.ok(tabs.length >= 4 && tabs.every((x) => x.h >= 48), `${app}: underline tabs`); }
      d.overlay = await h.page.evaluate(() => { const m = window.__deep(".k-scrim > .k-sheet").find(window.__vis); return !!m; });
      assert.ok(!d.overlay, `${app}: a page, not a bottom sheet`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
    }
    const v = (f) => ({ s: f(g.siphon), c: f(g.corkbark), l: f(g.leaflitter) });
    R.same("bar height", v((x) => x.bar.h)); R.same("back arrow left", v((x) => x.back.x));
    R.same("hero box left", v((x) => x.av.x)); R.same("hero box top", v((x) => x.av.y), 4);
    R.same("first pill left", v((x) => x.pills[0].x)); R.same("pill text size", v((x) => x.pills[0].fontSize), 0);
    R.same("fact row left", v((x) => x.kv[0].x)); R.same("fact row width", v((x) => x.kv[0].w)); R.same("fact text size", v((x) => x.kv[0].fontSize), 0);
    // back to the main list
    const BACK = { siphon: "#close", corkbark: "[data-act=back]", leaflitter: "#close" };
    for (const [app, h] of Object.entries(all)) {
      await h.click(BACK[app], 700);
      assert.ok(await h.k(".k-listhead") && !(await h.k(".k-hero")), `${app}: back shows the main list`);
    }
    await R.closeAll(all);
  } finally { await b.close(); }
  console.log("ok test3480");
})().catch((e) => { console.error(e); process.exit(1); });

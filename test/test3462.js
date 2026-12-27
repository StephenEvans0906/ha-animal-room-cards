// App kit step 8 (test3462): the main list is the kit's in all three apps (apps/shared/appkit.js). A 4-up stat strip
// (.k-stats), then the List / Photo Cards switch (.k-view, two 48px halves). List: each item is Siphon's row (.k-row.k-card:
// a 48px avatar, the name and size, a status dot and words, a chevron); Photo Cards: big cards (.k-pcard) with the photo
// (or drawn art / the emoji) across the top. The parts measure the same in the three apps, within 2px. The choice is kept
// on the phone (per app) and says so in a toast. Siphon opens in Photo Cards when a tank has a photo and nothing was picked;
// a row's avatar is the tank's own photo then.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  const KEY = { siphon: "fishroom/pref.tankView", corkbark: "corkbark/pref.view", leaflitter: "isopod/view" };
  const top = (h) => h.page.evaluate(() => { window.scrollTo(0, 0); });
  const pick = async (h, v) => { await h.click(`[data-kview="${v}"]`, 700); await top(h); };
  try {
    const all = await R.openAll(b), g = {};
    for (const [app, h] of Object.entries(all)) {
      const m = (g[app] = {});
      m.stats = await h.kAll(".k-stats .k-stat");
      assert.strictEqual(m.stats.length, 4, `${app}: a 4-up stat strip`);
      m.statN = await h.k(".k-stats .k-stat-n"); m.statL = await h.k(".k-stats .k-stat-l");
      m.view = await h.kAll(".k-view button");
      assert.ok(m.view.length === 2 && m.view.every((x) => x.h >= 48 && x.w >= 48), `${app}: the List / Photo Cards switch, 48px halves`);
      await pick(h, "list");
      assert.ok(/List/.test(await h.page.evaluate(() => (document.querySelector(".k-toast, #toast") || {}).textContent || "")), `${app}: a toast says the list shows`);
      m.row = await h.k(".k-row.k-card"); m.av = await h.k(".k-row.k-card .k-row-av"); m.t = await h.k(".k-row.k-card .k-row-t");
      m.sub = await h.k(".k-row.k-card .k-row-sub"); m.dot = await h.k(".k-row.k-card .k-dot"); m.chev = await h.k(".k-row.k-card .k-chev");
      assert.ok(m.row && m.av && m.t && m.sub && m.dot && m.chev, `${app}: a main-list row with avatar, title, status dot and words, chevron`);
      assert.ok(m.row.h >= 72 && m.row.h <= 100, `${app}: a row 72 to 100 high (${m.row.h})`);
      assert.strictEqual(await h.page.evaluate((k) => localStorage.getItem(k), KEY[app]), app === "leaflitter" ? "list" : "list", `${app}: List kept on the phone`);
      await pick(h, "cards");
      m.card = await h.k(".k-pcard");
      assert.ok(m.card, `${app}: Photo Cards shows big cards`);
      assert.strictEqual(await h.page.evaluate((k) => localStorage.getItem(k), KEY[app]), app === "leaflitter" ? "tiles" : "cards", `${app}: Photo Cards kept on the phone`);
      assert.ok(!(await h.k(".k-row.k-card")), `${app}: no rows in Photo Cards`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
    }
    const v = (f) => ({ s: f(g.siphon), c: f(g.corkbark), l: f(g.leaflitter) });
    R.same("stat tile height", v((x) => x.stats[0].h)); R.same("stat tile width", v((x) => x.stats[0].w)); R.same("stat radius", v((x) => x.stats[0].radius), 0);
    R.same("stat number size", v((x) => x.statN.fontSize), 0); R.same("stat label size", v((x) => x.statL.fontSize), 0);
    R.same("row left", v((x) => x.row.x)); R.same("row width", v((x) => x.row.w)); R.same("row radius", v((x) => x.row.radius), 0);
    R.same("avatar box", v((x) => x.av.w), 0); R.same("avatar height", v((x) => x.av.h), 0); assert.strictEqual(g.siphon.av.w, 48);
    R.same("avatar left (from the row)", v((x) => x.av.x - x.row.x));
    R.same("title size", v((x) => x.t.fontSize), 0); R.same("status size", v((x) => x.sub.fontSize), 0); R.same("dot", v((x) => x.dot.w), 0);
    R.same("chevron from the row's right edge", v((x) => x.row.x + x.row.w - (x.chev.x + x.chev.w)));
    R.same("switch half", v((x) => x.view[0].w)); R.same("switch height", v((x) => x.view[0].h), 0);
    R.same("card width", v((x) => x.card.w)); R.same("card radius", v((x) => x.card.radius), 0);
    await R.closeAll(all);
    // Siphon with tank photos and nothing picked: Photo Cards; switched to List, a row's avatar is the tank's photo
    const h = await R.open(b, "siphon", { photos: true });
    await h.page.evaluate(() => localStorage.removeItem("fishroom/pref.tankView")); await h.page.evaluate(() => document.querySelector("fish-room-card")._render()); await h.wait(500);
    assert.ok(await h.k(".k-pcard"), "Siphon: tanks with photos open in Photo Cards");
    await pick(h, "list"); await h.wait(600);
    const img = await h.page.evaluate(() => { const a = window.__deep(".k-row.k-card .k-row-av").find(window.__vis); return !!(a && a.querySelector("img, canvas")); });
    assert.ok(img, "Siphon: a row's avatar is the tank's own photo");
    await h.close();
  } finally { await b.close(); }
  console.log("ok test3462");
})().catch((e) => { console.error(e); process.exit(1); });

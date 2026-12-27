// Log For Several Tanks → Top Off is never more than a tank is tall or holds (topCap, as Log Something; test3162): the
// shortest or smallest tank picked names the limit, and nothing is logged.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
const mk = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
(async () => {
  const run = async (tanks, box, v) => {
    const h = await boot({ files: { "fishroom/tanks.json": J(tanks) } }); const { R, card } = h;
    await h.tap(h.$("nav_tanks")); Object.assign(card()._state, { logTank: null, open: null }); await h.render();
    await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap("#lognone");
    for (const t of card()._model().tanks) await h.tap(`[data-logsel="${t.uid}"]`);
    await h.tap('[data-logkind="topoff"]');
    const e = R("#" + box); assert.ok(e, box); e.value = v; e.dispatchEvent(new h.w.Event("input"));
    const n0 = h.recs("log").length;
    await h.tap("#lmgo", 400);
    const r = { toast: h.toast().trim(), n: h.recs("log").length - n0 }; h.w.close(); return r;
  };
  // by the inch: a 20 Long (12 in tall) and a 40 Breeder (16 in)
  const inch = [mk("a", "Pluto's", { size: "20g long" }), mk("b", "Essie's", { size: "40g Breeder" })];
  let r = await run(inch, "lm_in", "13");
  assert.strictEqual(r.n, 0); assert.strictEqual(r.toast, "⚠️ Inches Added Can't Be More Than Pluto's Is Tall (12 In)");
  r = await run(inch, "lm_in", "1");
  assert.strictEqual(r.n, 2, r.toast); assert.ok(/^✅/.test(r.toast), r.toast);
  // by the gallon: 10 gal and 29 gal (no footprint)
  const gal = [mk("c", "Ten", { volume: 10, volumeUnit: "gal", size: "10 gal bowl" }), mk("d", "Twenty Nine", { volume: 29, volumeUnit: "gal", size: "29 gal hex" })];
  r = await run(gal, "lm_gal", "12");
  assert.strictEqual(r.n, 0); assert.strictEqual(r.toast, "⚠️ Gallons Added Can't Be More Than Ten Holds (10 Gal)");
  r = await run(gal, "lm_gal", "2");
  assert.strictEqual(r.n, 2, r.toast);
  console.log("test3175 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

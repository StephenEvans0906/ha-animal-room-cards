// D9 finding 31, Top Off (test3159): a Top Off typed in inches is named "Inches Added" in its refusals (not Gallons), and a
// Top Off can't be more than the tank is tall (inches) or holds (gallons); a tank with no known size keeps the old limits.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const mk = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
  const h = await boot({ files: { "fishroom/tanks.json": J([mk("lg", "Pluto's", { size: "20g long" }), mk("dm", "Dims", { volume: 40, volumeUnit: "gal", dimL: 36, dimW: 18, dimH: 16, dimUnit: "in" }), mk("nz", "No Size", {})]) } });
  const { card, R } = h;
  const tank = (id) => card()._model().tanks.find((t) => t.id === id);
  const tops = () => h.recs("log").filter((x) => x.d.type === "topoff").map((x) => x.d);
  const top = async (id, unit, v) => {
    Object.assign(card()._state, { open: tank(id).uid, ttab: "log", ev: "topoff", modal: null, logSheet: false }); card()._skipIds = null; await h.render();
    if (R("#f_topu")) { R("#f_topu").value = unit; R("#f_topu").dispatchEvent(new h.w.Event("change")); await h.tick(30); }
    R("#f_gal").value = v; const n0 = tops().length; await h.tap("#logbtn", 250);
    return { saved: tops().length > n0, toast: h.toast().trim(), last: tops()[tops().length - 1] };
  };
  assert.strictEqual((await top("lg", "in", "abc")).toast, "⚠️ Inches Added Must Be A Number");
  assert.strictEqual((await top("lg", "in", "-2")).toast, "⚠️ Inches Added Can't Be Negative");
  assert.strictEqual((await top("lg", "gal", "abc")).toast, "⚠️ Gallons Must Be A Number", "in gallons it stays Gallons");
  let r = await top("lg", "in", "13"); assert.ok(!r.saved); assert.strictEqual(r.toast, "⚠️ Inches Added Can't Be More Than The Tank Is Tall (12 In)");
  r = await top("lg", "gal", "21"); assert.ok(!r.saved); assert.strictEqual(r.toast, "⚠️ Gallons Added Can't Be More Than The Tank Holds (20 Gal)");
  r = await top("dm", "in", "17"); assert.ok(!r.saved); assert.match(r.toast, /Tall \(16 In\)/);
  r = await top("dm", "gal", "99999"); assert.ok(!r.saved); assert.match(r.toast, /Holds \(40 Gal\)/);
  r = await top("lg", "in", "2"); assert.ok(r.saved, r.toast); assert.strictEqual(r.last.in, 2);
  r = await top("dm", "gal", "40"); assert.ok(r.saved, r.toast); assert.strictEqual(r.last.gal, 40);
  r = await top("nz", "gal", "500"); assert.ok(r.saved, "no size known: no tank limit"); assert.strictEqual(r.last.gal, 500);
  console.log("test3159 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

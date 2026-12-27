// R6 finding 37: Edit Entry on a Top Off by the inch shows Gallons and Inches Added for one amount: they are one group
// (ARC.EITHER, ARC.oneOf: typing in one clears the other) and follow Log Something's limits (topCap, test3162).
const assert = require("assert");
const { rig, mk, tank, J } = require("./r6s-rig.js");
(async () => {
  const F = () => ({ "fishroom/tanks.json": J([tank("u-t1", "Reef 20", { id: "t1", volume: 20, dimL: 24, dimW: 12, dimH: 16, dimUnit: "in" })]),
    "fishroom/log.json": J([mk("e1", "x", { id: "e1", tankId: "t1", type: "topoff", date: "2026-12-19", in: 1, gal: 1.2 })]) });
  const R = await rig(F());
  assert.ok(R.h.w.ARC.EITHER.some((g) => g.includes("le_gal") && g.includes("le_in")), "registered in ARC.EITHER");
  const put = (id, v) => (h) => R.type(h.R(`#${id}`), v);
  let boxes;
  let r = await R.editLog("e1", (h) => { put("le_gal", "3")(h); boxes = [h.R("#le_gal").value, h.R("#le_in").value]; });
  assert.deepStrictEqual(boxes, ["3", ""], "gallons typed: inches cleared");
  assert.deepStrictEqual([r.after.gal, r.after.in], [3, undefined], r.toast);
  const R2 = await rig(F());
  r = await R2.editLog("e1", (h) => { R2.type(h.R("#le_in"), "2"); boxes = [h.R("#le_gal").value, h.R("#le_in").value]; });
  assert.deepStrictEqual(boxes, ["", "2"], "inches typed: gallons cleared");
  assert.deepStrictEqual([r.after.in, r.after.gal], [2, 2.5], r.toast);
  r = await R2.editLog("e1", (h) => R2.type(h.R("#le_in"), "99"));
  assert.strictEqual(r.toast, "⚠️ Inches Added Can't Be More Than The Tank Is Tall (16 In)"); assert.deepStrictEqual(r.changed, []);
  r = await R2.editLog("e1", (h) => R2.type(h.R("#le_in"), "0"));
  assert.strictEqual(r.toast, "⚠️ Inches Added Must Be Above 0");
  r = await R2.editLog("e1", (h) => R2.type(h.R("#le_gal"), "500"));
  assert.strictEqual(r.toast, "⚠️ Gallons Added Can't Be More Than The Tank Holds (20 Gal)"); assert.deepStrictEqual(r.changed, []);
  r = await R2.editLog("e1", (h) => R2.type(h.R("#le_gal"), "99999999"));
  assert.strictEqual(r.toast, "⚠️ Gallons Added Can't Be More Than The Tank Holds (20 Gal)");
  r = await R2.editLog("e1");
  assert.strictEqual(r.toast, "No Changes");
  R.h.w.close(); R2.h.w.close();
  console.log("test3251 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

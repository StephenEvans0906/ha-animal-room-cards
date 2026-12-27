// R6 findings 2 and 7: Supplies and Room Equipment saved with nothing changed say "No Changes" and write nothing, on
// records in older shapes (On Hand "2 bottles", Expires "Jan 2027" / "06/2027", Low "one", a unit of 5, no id, size unit
// "ml"; Every "monthly" / 90 with no unit, Last Done "12/01/2026", Bought "Dec 2025", Price "$25", Warranty "2027").
// They're read by the shared readers: "2 bottles" is 2, "12/31/2027" is that day, an RO/DI "every 90" with no unit is 90
// days (the form shows Days, so a save never makes it 90 months), and "12/01/2026" is Last Done.
const assert = require("assert");
const { rig, mk, tank, J } = require("./r6s-rig.js");
const SUP = [["s1", "Prime", { id: "s1", qty: "2 bottles", unit: "bottles" }], ["s2", "Flakes", { id: "s2", qty: 1, expires: "Jan 2027" }],
  ["s3", "Pellets", { id: "s3", qty: 1, expires: "06/2027" }], ["s4", "Stability", { id: "s4", qty: 1, expires: "12/31/2027" }],
  ["s5", "Test Kit", { id: "s5", qty: 3, low: "one" }], ["s6", "Flourish", { id: "s6", qty: "1,5" }], ["s7", "No Id", { qty: 4 }],
  ["s8", "Number Unit", { id: "s8", qty: 2, unit: 5, note: 12 }], ["s9", "Lower ml", { id: "s9", qty: 1, size: 500, sizeU: "ml" }]];
const RG = [["g1", "Air Pump", { id: "g1", kind: "gear", gk: "air", every: "30", last: "2026-12-01" }], ["g2", "UV Bulb", { id: "g2", kind: "gear", gk: "pump", every: "monthly", last: "2026-11-01" }],
  ["g3", "RO Filter", { id: "g3", kind: "gear", gk: "rodi", every: 90, last: "12/01/2026", bought: "Dec 2025" }], ["g4", "Heater", { id: "g4", kind: "gear", gk: "ups", price: "$25", warranty: "2027" }],
  ["g5", "Old Thing", { id: "g5", kind: "gear", every: 30 }]];
(async () => {
  for (const layout of [true, false]) {
    const files = { "fishroom/supplies.json": J([...SUP, ...RG].map(([u, n, d]) => mk(u, n, d))), "fishroom/tanks.json": J([tank("u-t", "Tank", { volume: 20 })]) };
    const R = await rig(files, layout), c = R.c;
    const sl = (uid) => c()._supList().find((x) => x.uid === uid);
    assert.strictEqual(sl("s1").qty, 2, "On Hand \"2 bottles\" is 2"); assert.strictEqual(sl("s4").expires, "2027-12-31"); assert.strictEqual(sl("s6").qty, null, "\"1,5\" isn't read");
    for (const [uid] of SUP) { const r = await R.editSup(uid); assert.strictEqual(r.toast, "No Changes", `${uid}: ${r.toast}`); assert.deepStrictEqual(r.changed, [], uid); }
    // one change keeps the other boxes' text
    let r = await R.editSup("s2", (h) => R.type(h.R("#sp_note"), "opened"));
    assert.ok(/^✅ Saved/.test(r.toast), r.toast); assert.deepStrictEqual([r.after.expires, r.after.qty, r.after.note], ["Jan 2027", 1, "opened"]);
    const g3 = c()._rgList().find((x) => x.uid === "g3"), st = c()._rgState(g3);
    assert.deepStrictEqual([g3.last, g3.everyU, st.next], ["2026-12-01", "d", "2027-03-01"], "90 with no unit is days; 12/01/2026 is Last Done");
    for (const [uid] of RG) { const r2 = await R.editRg(uid); assert.strictEqual(r2.toast, "No Changes", `${uid}: ${r2.toast}`); assert.deepStrictEqual(r2.changed, [], uid); }
    c()._rgOpen("g3"); await R.h.tick(80);
    assert.strictEqual(R.h.R("#rg_unit").value, "d", "the form shows Days for a schedule saved with no unit");
    r = await R.editRg("g3", (h) => R.type(h.R("#rg_note"), "5-stage"));
    assert.deepStrictEqual([r.after.every, r.after.everyU, r.after.last, r.after.bought, r.after.note], [90, undefined, "12/01/2026", "Dec 2025", "5-stage"], J(r.after));
    R.h.w.close();
  }
  console.log("test3252 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

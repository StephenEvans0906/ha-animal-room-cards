// R6 findings 11 (Siphon part), 19, 20 and 40 (old schedule): Edit Tank on a tank whose livestock holds a row with no name
// says "No Changes" and keeps that row on a real save; a Started saved as "12/26/2025" / "Dec 26, 2025" is read by the one
// date reader (ARC.oldDate) for schedules, the popup and Share, and stays as typed; a Volume "about 75 gal" / "75-80 gal"
// is read by ARC.oldNum (75 / 77.5) like any old number; an unreadable schedule ("10,5", "-7") says what was saved.
const assert = require("assert");
const { rig, tank, J } = require("./r6s-rig.js");
(async () => {
  const T = [
    tank("u-lv", "Old Rows", { livestock: [{ name: "Ember Tetras", count: null }, { name: "Nerites", count: "12 adults" }, { name: "Mystery Row" }, { count: 4 }] }),
    tank("u-d1", "US Start", { started: "12/26/2025" }), tank("u-d2", "Month Start", { started: "Dec 26, 2025" }),
    tank("u-v1", "Vol About", { volume: "about 75 gal" }), tank("u-v2", "Vol Range", { volume: "75-80 gal" }),
    tank("u-s3", "Sched Comma", { wcDays: "10,5", testDays: "-7" }),
  ];
  for (const layout of [true, false]) {
    const R = await rig({ "fishroom/tanks.json": J(T) }, layout), m = () => R.c()._model();
    const by = (n) => m().tanks.find((t) => t.name === n);
    let r = await R.editTank("u-lv");
    assert.strictEqual(r.toast, "No Changes", r.toast); assert.deepStrictEqual(r.changed, []);
    r = await R.editTank("u-lv", (h) => R.type(h.R("#ed_wcDays"), "5"));
    assert.deepStrictEqual(r.changed, ["wcDays"], `only the schedule changed: ${r.changed}`);
    assert.ok(r.after.livestock.some((x) => x.name == null && x.count === 4), "the nameless row is kept");
    assert.ok(!("count" in r.after.livestock.find((x) => x.name === "Mystery Row")), "a row with no count stays with none");
    for (const n of ["US Start", "Month Start"]) {
      assert.strictEqual(by(n).started, "2025-12-26", n);
      assert.strictEqual(by(n).statusText, "Water Change Due (None Logged Yet)", `${n}: ${by(n).statusText}`);
    }
    r = await R.editTank("u-d1", async (h) => { assert.strictEqual(h.R("#ed_started").value, "12/26/2025", "the box shows it as saved"); });
    assert.strictEqual(r.toast, "No Changes"); assert.deepStrictEqual(r.changed, []);
    assert.strictEqual(by("Vol About").volume, 75); assert.strictEqual(by("Vol Range").volume, 77.5);
    assert.strictEqual(R.h.w.ARC.rawTankGal({ volume: "about 75 gal" }), 75);
    r = await R.editTank("u-v1"); assert.strictEqual(r.toast, "No Changes"); assert.deepStrictEqual(r.changed, []);
    Object.assign(R.c()._state, { open: "u-s3", editing: "u-s3" }); await R.h.render();
    const notes = R.h.RA(".modal .muted.small").map((e) => e.textContent).filter((t) => /Saved Before/.test(t));
    assert.ok(notes.some((t) => t.includes("10,5")) && notes.some((t) => t.includes("-7")), J(notes));
    r = await R.editTank("u-s3"); assert.strictEqual(r.toast, "No Changes"); assert.deepStrictEqual(r.changed, []);
    R.h.w.close();
  }
  console.log("test3253 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

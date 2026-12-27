// R6 finding 1 (Siphon app and dashboard card): Edit Entry saved with nothing changed on entries in older shapes (dates
// "12/19/2026", "2026-12-5", "Dec 8, 2026", a time in the date; "30%", "$12", "78°F", "7.2-7.4", "<5") says "No Changes"
// and writes nothing; a box left as drawn keeps its saved text when another box is changed.
const assert = require("assert");
const { rig, mk, tank, J } = require("./r6s-rig.js");
const L = (uid, d) => mk(uid, "x", { id: uid, tankId: "t1", ...d });
const CASES = [
  ["e1", { type: "wc", date: "12/19/2026", pct: 30 }], ["e2", { type: "wc", date: "2026-12-18", pct: "30%" }],
  ["e3", { type: "wc", date: "2026-12-5", pct: 25 }], ["e4", { type: "sale", date: "2026-12-12", what: "Cherry Shrimp", count: 2, price: "$12", cat: "Shrimp" }],
  ["e5", { type: "test", date: "2026-12-19", sortKey: 1797724800000, p_temp: "78°F", p_ph: "7.2-7.4", p_no3: "<5" }],
  ["e6", { type: "expense", date: "2026-12-09", what: "Food", price: "$8.99", cat: "Food" }],
  ["e7", { type: "note", date: "Dec 8, 2026", note: "old note" }], ["e8", { type: "feed", date: "2026-12-07T10:00:00", what: "Flakes" }],
];
(async () => {
  for (const layout of [true, false]) {
    const files = { "fishroom/tanks.json": J([tank("u-t1", "Old Tank", { id: "t1", volume: 40, livestock: [{ name: "Cherry Shrimp", count: 20 }] })]), "fishroom/log.json": J(CASES.map(([u, d]) => L(u, d))) };
    const R = await rig(files, layout);
    for (const [uid] of CASES) {
      const r = await R.editLog(uid);
      assert.strictEqual(r.toast, "No Changes", `${layout ? "app" : "dashboard"} ${uid}: ${r.toast}`);
      assert.deepStrictEqual(r.changed, [], `${uid} unchanged: ${r.changed}`);
    }
    // one box changed: the others keep their saved text ("7.2-7.4", "<5", "78°F")
    const r = await R.editLog("e5", (h) => R.type(h.R("#le_note"), "checked again"));
    assert.ok(/^✅ Saved/.test(r.toast), r.toast);
    assert.deepStrictEqual([r.after.p_ph, r.after.p_no3, r.after.p_temp, r.after.note], ["7.2-7.4", "<5", "78°F", "checked again"]);
    const r2 = await R.editLog("e1", (h) => R.type(h.R("#le_pct"), "40"));
    assert.deepStrictEqual([r2.after.date, r2.after.pct], ["12/19/2026", 40], "the untouched date keeps its text");
    R.h.w.close();
  }
  console.log("test3250 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

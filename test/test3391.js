// R8 findings 6, 7, 8, 19 (test3391), Siphon and the dashboard card: renames in Edit Tank keep their history.
//  - a Regular Dose renamed: its Dose entries take the new name (its last dose still counts) and its Seasonal Schedules rule
//    (dose:<name>) follows; its Calculators rate stays
//  - a custom water value renamed: it keeps its key (c_copper), so its readings stay on the Water Tests row
//  - a piece of equipment renamed: its seasonal rule (gear:<name>) follows, as its Filter Clean entries already did
//  - Seasonal Schedules, Save with nothing changed on a rule saved in another shape (months as text, out of order, all 12,
//    "10" days): "No Changes", nothing written
const assert = require("assert");
const { rig, tank, mk, J } = require("./r6s-rig.js");
const T = () => [
  tank("u-r1", "Rename Gear", { equipmentList: [{ name: "Winter Filter", kind: "canister", every: 30, last: "2026-12-05" }], seasons: { "gear:winter filter": { alt: { m: [12], every: 10 } } } }),
  tank("u-r2", "Rename Dose", { doses: [{ what: "Winter Dose", amount: 1, unit: "mL", every: 14, rate: { ml: 1, per: 10 } }], seasons: { "dose:winter dose": { alt: { m: [12], every: 3 } } } }),
  tank("u-r3", "Rename Range", { waterParams: [{ k: "ph", lo: 6.5, hi: 7.5 }, { k: "c_copper", name: "Copper", lo: 0, hi: 0.1 }] }),
  tank("u-s1", "Season Shapes", { equipmentList: [{ name: "Winter Filter", kind: "canister", every: 30 }, { name: "Chiller", kind: "chiller", every: 14 }], wcDays: 7, feedDays: 1,
    seasons: { wc: { on: ["4", "5", "6", "7", "8", "9", "10"] }, feed: { on: [10, 4, 5, 6, 7, 8, 9] }, "gear:winter filter": { alt: { m: [12], every: "10" } }, "gear:chiller": { on: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], alt: { m: [7], every: 7 } } } }),
];
const LOG = () => [mk("l1", "x", { id: "l1", tankId: "r3", type: "test", date: "2026-12-10", sortKey: Date.parse("2026-12-10"), p_c_copper: 0.05 }),
  mk("l2", "Rename Gear · Filter Clean · Winter Filter", { id: "l2", tankId: "r1", type: "filter", date: "2026-12-05", sortKey: Date.parse("2026-12-05"), what: "Winter Filter", act: "Cleaned" }),
  mk("l3", "Rename Dose · Dose · Winter Dose", { id: "l3", tankId: "r2", type: "dose", date: "2026-12-14", sortKey: Date.parse("2026-12-14"), what: "Winter Dose", amount: 1, unit: "mL" })];
(async () => {
  for (const layout of [true, false]) {
    const where = layout ? "app" : "dashboard";
    const { h, c, rec, type, editTank } = await rig({ "fishroom/tanks.json": J(T()), "fishroom/log.json": J(LOG()) }, layout);
    const rows = (kind) => h.RA(`.erow[data-row="${kind}"]`);
    const model = (uid) => c()._model().tanks.find((x) => x.uid === uid);
    // dose
    const d0 = model("u-r2").doseAll[0];
    let r = await editTank("u-r2", async () => { type(rows("dose")[0].querySelector(".r-name"), "Winter Ferts"); });
    assert.ok(/^✅/.test(r.toast), `${where}: ${r.toast}`);
    assert.deepStrictEqual(rec("tanks", "u-r2").seasons, { "dose:winter fert": { alt: { m: [12], every: 3 } } }, `${where}: the dose's seasonal rule follows (under the card's key, plurals out)`);
    assert.strictEqual(rec("tanks", "u-r2").doses[0].what, "Winter Ferts"); assert.ok(!("renamedFrom" in rec("tanks", "u-r2").doses[0]), "renamedFrom isn't stored");
    assert.deepStrictEqual(rec("tanks", "u-r2").doses[0].rate, { ml: 1, per: 10 }, `${where}: its Calculators rate stays`);
    assert.strictEqual(rec("log", "l3").what, "Winter Ferts", `${where}: its Dose entry takes the new name`);
    assert.ok(/Winter Ferts/.test(h.recs("log").find((x) => x.uid === "l3").summary));
    const d1 = model("u-r2").doseAll[0];
    assert.deepStrictEqual([d1.what, d1.lastD, d1.next, d1.everyNow], ["Winter Ferts", d0.lastD, d0.next, d0.everyNow], `${where}: the same due date as before the rename`);
    // custom water value
    r = await editTank("u-r3", async () => { const row = rows("wp").find((x) => x.querySelector(".r-cname") && x.querySelector(".r-cname").value === "Copper"); type(row.querySelector(".r-cname"), "Copper (Seachem)"); });
    assert.deepStrictEqual(r.changed, ["waterParams"], `${where}: ${J(r)}`);
    assert.deepStrictEqual(rec("tanks", "u-r3").waterParams[1], { k: "c_copper", name: "Copper (Seachem)", lo: 0, hi: 0.1 }, `${where}: the key, Min, Max kept; no unit added`);
    assert.strictEqual(model("u-r3").latest.c_copper && model("u-r3").latest.c_copper.v, 0.05, `${where}: its reading stays`);
    // equipment
    r = await editTank("u-r1", async () => { type(rows("gear")[0].querySelector(".r-name"), "Winter Canister"); });
    assert.deepStrictEqual(rec("tanks", "u-r1").seasons, { "gear:winter canister": { alt: { m: [12], every: 10 } } }, `${where}: the piece's seasonal rule follows`);
    assert.strictEqual(rec("log", "l2").what, "Winter Canister");
    assert.strictEqual(model("u-r1").gear[0].everyNow, 10, `${where}: still every 10 days in December`);
    // Seasonal Schedules, nothing changed
    const t = model("u-s1");
    for (const [k] of c()._seKeys(t)) {
      if (!(k in t.seasons)) continue;
      const before = J(rec("tanks", "u-s1"));
      Object.assign(c()._state, { open: "u-s1", modal: "seasons", seKey: k, editing: null }); await h.render();
      h.$("toasttext").textContent = "";
      await h.tap("#sesave", 300);
      assert.strictEqual(h.toast().trim(), "No Changes", `${where}: ${k}`);
      assert.strictEqual(J(rec("tanks", "u-s1")), before, `${where}: ${k} not written`);
      Object.assign(c()._state, { modal: null, seKey: null }); await h.render();
    }
  }
  console.log("test3391: renames keep a dose's history, a water value's key and seasonal rules; no-change seasons");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

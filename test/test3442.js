// R9 findings 2 and 12 (test3442), Siphon and the dashboard card, Edit Tank:
//  - renaming a Regular Dose to another dose row's name is refused ("Easy Green Is Listed Twice"), as water values are;
//    nothing is saved and neither dose's entries move (two histories never merge)
//  - after a custom water value is renamed (it keeps its key, c_copper), a new value with its old name saves with a key of
//    its own (c_copper_2), so the old name is free to use again; a second new row with that name is still "Listed Twice"
const assert = require("assert");
const { rig, tank, mk, J } = require("./r6s-rig.js");
const T = [
  tank("u-a", "Copper Tank", { waterParams: [{ k: "c_copper", name: "Copper", lo: 0, hi: 0.1 }] }),
  tank("u-c", "Doses", { doses: [{ what: "Easy Green", amount: 1, unit: "mL", every: 3 }, { what: "Potassium", amount: 2, unit: "mL", every: 7 }] }),
];
const log = [mk("la", "x", { id: "la", tankId: "a", type: "test", date: "2026-12-10", sortKey: Date.parse("2026-12-10"), p_c_copper: 0.05 }),
  mk("lc2", "Doses · Dose · Potassium", { id: "lc2", tankId: "c", type: "dose", date: "2026-12-10", sortKey: Date.parse("2026-12-10"), what: "Potassium", amount: 2, unit: "mL" })];
(async () => {
  for (const layout of [true, false]) {
    const { h, rec, type, editTank } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(log) }, layout);
    const rowsOf = (kind) => h.RA(`.erow[data-row="${kind}"]`);
    // 2
    let r = await editTank("u-c", async () => { type(rowsOf("dose")[1].querySelector(".r-name"), "Easy Green"); });
    assert.ok(/Easy Green Is Listed Twice/.test(r.toast), `${layout}: ${r.toast}`);
    assert.deepStrictEqual(r.changed, [], J(r.changed));
    assert.strictEqual(rec("log", "lc2").what, "Potassium");
    // 12
    r = await editTank("u-a", async () => { type(rowsOf("wp")[0].querySelector(".r-cname"), "Copper (Seachem)"); });
    assert.ok(/Saved/.test(r.toast), r.toast);
    const addNew = async (names) => {
      for (const nm of names) {
        h.R('[data-addrow="wp"]').click(); await h.tick(40);
        let rows = rowsOf("wp"), nr = rows[rows.length - 1];
        const k = nr.querySelector(".r-k"); k.value = "custom"; k.dispatchEvent(new h.w.Event("change")); await h.tick(30);
        rows = rowsOf("wp"); nr = rows[rows.length - 1];
        type(nr.querySelector(".r-cname"), nm); type(nr.querySelector(".r-hi"), "1");
      }
    };
    r = await editTank("u-a", () => addNew(["Copper", "Copper"]));
    assert.ok(/Copper Is Listed Twice/.test(r.toast), "two new rows of one name: " + r.toast);
    r = await editTank("u-a", () => addNew(["Copper"]));
    assert.ok(/Saved/.test(r.toast), `${layout}: ${r.toast}`);
    const wp = rec("tanks", "u-a").waterParams;
    assert.deepStrictEqual(wp.map((x) => [x.k, x.name]), [["c_copper", "Copper (Seachem)"], ["c_copper_2", "Copper"]], J(wp));
    h.w.close();
  }
  console.log("test3442: a dose renamed onto a taken name is refused; a renamed custom value's old name is free again");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

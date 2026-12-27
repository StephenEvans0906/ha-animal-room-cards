// R9 finding 22 (S 6) (test3444), Siphon and the dashboard card: Edit Entry on an entry kept in an older shape (a Water Change
// dated "12/19/2026" at "30%", a Sale at "$12.50") writes its summary with the card's readers: "2026-12-19 · … · 30%" (never
// "30%%" or the raw date) and the sale keeps its price; the toast reads "Sat, Dec 19 · … · 30%".
const assert = require("assert");
const { rig, tank, mk, J } = require("./r6s-rig.js");
const T = [tank("u-pl", "Planted", { size: "20 gal", volume: 20, livestock: [{ name: "Neons", count: 10 }] })];
const L = [mk("l1", "Planted · Water Change", { id: "l1", tankId: "pl", type: "wc", date: "12/19/2026", pct: "30%" }),
  mk("l2", "Planted · Sale · Neons", { id: "l2", tankId: "pl", type: "sale", date: "12/18/2026", what: "Neons", count: 2, price: "$12.50", cat: "Fish" })];
(async () => {
  for (const layout of [true, false]) {
    const { h, type, editLog } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(L) }, layout);
    const sum = (uid) => (h.recs("log").find((x) => x.uid === uid) || {}).summary;
    let r = await editLog("l1", async () => type(h.R("#le_note"), "big one"));
    assert.ok(/Sat, Dec 19 · Planted · Water Change · 30%$/.test(r.toast), `${layout}: ${r.toast}`);
    assert.deepStrictEqual(r.changed, ["note"], J(r.changed));
    assert.strictEqual(sum("l1"), "2026-12-19 · Planted · Water Change · 30%");
    r = await editLog("l2", async () => type(h.R("#le_note"), "to Sam"));
    assert.ok(/\$12\.50/.test(r.toast), r.toast);
    assert.strictEqual(sum("l2"), "2026-12-18 · Planted · Sale · Neons · 2 · $12.50");
    h.w.close();
  }
  console.log("test3444: Edit Entry summaries read kept values with the card's readers");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

// R3: Edit Entry on an old entry whose row was removed by an old build (no `gone` record), and on old entries no row matches.
// Run: node reg-edit-orphan.js   (REPO env)
const R = require("./rlib.js");
const { L, OL, P, J, ent, mk, rows, res, go } = R;
const out = [];
const log = [ent("t", "added", "Neon", 10, "2025-03-01"), ent("t", "added", "Platy", 5, "2025-03-01"), ent("t", "sale", "Platy", 5, "2025-06-01", { price: 20 }), ent("t", "loss", "Zebra Danio", 1, "2025-07-01")];
// the old build's Edit Tank removed the Platy row (0 left) and Zebra Danio was never a row: no gone, no base
const base = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 10 }] }], log);
const [, addP, saleP, lossZ] = log.map((e) => e.id);
for (const [label, id, ch, want] of [
  ["old Added Platy (row removed by an old build): date +1 day", addP, { date: "2025-03-02" }, "Neon 10"],
  ["old Added Platy: price only", addP, { price: 9 }, "Neon 10"],
  ["old Added Platy: count 5 -> 6", addP, { count: 6 }, "Neon 10"],
  ["old Sale Platy: date +1 day", saleP, { date: "2025-06-02" }, "Neon 10"],
  ["old Loss Zebra Danio (never a row): count 1 -> 2", lossZ, { count: 2 }, "Neon 10"],
]) {
  const g = go(base, L.fishEdit, { id, changes: ch });
  const o = OL.fishEdit ? (() => { const l = R.clone(base); const r = OL.fishEdit(l, { id, changes: ch }, { now: R.tick(), tz: R.TZ }); if (r.result.ok) R.apply(l, r.ops); return `${r.result.ok ? "saved" : "refused " + r.result.error} -> ${rows(l, "t")}`; })() : "(no fishEdit in old code)";
  out.push(`${rows(g.lists, "t") === want ? "OK   " : "WRONG"} ${label}: ${res(g.r)} -> ${rows(g.lists, "t")}   (want ${want}) | old code: ${o}`);
}
// and deleting them
for (const [label, id] of [["delete old Added Platy", addP], ["delete old Sale Platy", saleP]]) { const g = go(base, L.fishLogRemove, { id }); out.push(`${rows(g.lists, "t") === "Neon 10" ? "OK   " : "WRONG"} ${label}: ${res(g.r)} -> ${rows(g.lists, "t")}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/reg-edit-orphan.txt"), out.join("\n") + "\n");

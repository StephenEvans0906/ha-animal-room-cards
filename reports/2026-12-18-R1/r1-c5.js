// R1: round-9 Confusing 5. An entry of a removed row, moved by Edit Entry to another name or tank, should count there.
// Run from the repo root: node reports/2026-12-18-R1/r1-c5.js  (p9lib.js is the small two-device helper from round 9)
const { FL, mk } = require(process.env.HARNESS || "./p9lib.js");
const want = (k, got, w) => console.log(`${got === w ? "ok " : "BAD"}  ${k}: got ${JSON.stringify(got)} want ${JSON.stringify(w)}`);
for (const [label, changes, tank, exp] of [["What -> Tetra", { what: "Tetra" }, "a", "Guppy=5, Tetra=3"], ["Tank -> B", { tankId: "b" }, "b", "Neon=3"], ["What -> Guppy (a live row)", { what: "Guppy" }, "a", "Guppy=8"]]) {
  const x = mk([{ id: "a", name: "A", livestock: [] }, { id: "b", name: "B", livestock: [] }]);
  const e = x.log({ tank: "a", type: "added", what: "Neon", count: 3 }); x.log({ tank: "a", type: "added", what: "Guppy", count: 5 });
  x.etank("a", [{ orig: "Guppy", name: "Guppy", count: 5 }]); // remove Neon
  const r = x.go(FL.fishEdit, { id: e.id, changes });
  want(`Edit Entry of the removed Neon's Added 3, ${label}`, x.rows(tank), exp);
  console.log("     result", JSON.stringify({ ok: r.ok, notes: r.notes, summary: r.summary }).slice(0, 200), "| A gone", JSON.stringify(x.tk("a").gone || []));
}

// R5: a row added later whose name an old entry's word fits (voice rule or loosely). The old entry is from before the row
// existed and changed no row then. The card logs a Count "Set in Edit Tank" after the save, as it does. Run: node r5-newrow.js   (REPO env)
const R = require("../new/rlib.js");
const { L, J, P, ent, mk, res, go, tankOf } = R;
const out = [];
const c = (l, name) => { const r = tankOf(l, "t").livestock.find((x) => x.name === name); return r ? r.count : "none"; };
const say = (label, got, want, extra = "") => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}${extra ? "\n      " + extra : ""}`);
for (const [label, e] of [["old voice Loss 'neon' 2 (matched nothing then)", ent("t", "loss", "neon", 2, "2026-10-01", { source: "ha" })],
  ["old voice Loss 'neon' 2 with fx {tank}", ent("t", "loss", "neon", 2, "2026-10-01", { source: "ha", fx: { tank: "t" } })],
  ["old app Loss 'Neons' 2 (no row then)", ent("t", "loss", "Neons", 2, "2026-10-01")]]) {
  const l = mk([{ id: "t", name: "T", livestock: [{ name: "Otto", count: 3 }, { name: "Platy", count: 4 }] }], [ent("t", "added", "Otto", 3, "2026-09-01"), ent("t", "added", "Platy", 4, "2026-09-01"), e]);
  const rs = tankOf(l, "t").livestock.map((x) => ({ ...x })).concat([{ name: "Neon Tetra", count: 10, fresh: true }]);
  let g = go(l, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } });
  g = go(g.lists, L.fishLog, { tank: "t", type: "count", what: "Neon Tetra", count: 10, note: "Set in Edit Tank", extra: { hand: true } }); // as the card does after the save
  const a = c(g.lists, "Neon Tetra");
  g = go(g.lists, L.fishLog, { tank: "t", type: "loss", what: "Neon Tetra", count: 1 });
  say(`${label}; Edit Tank adds Neon Tetra 10, then Loss 1`, `${a} -> ${c(g.lists, "Neon Tetra")}`, "10 -> 9", res(g.r));
  const g2 = go(g.lists, L.fishLogRemove, { id: e.id }); say(`  then delete the old entry`, c(g2.lists, "Neon Tetra"), 9, res(g2.r));
}
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r5-newrow.txt"), out.join("\n") + "\n");

// R9 finding: a removed row kept by the recount (step 1, an Added logged on it after the removal) keeps its name even
// when the other side re-added a new row of that name: two rows, one name, each counting both rows' entries.
// Both directions; no extra edits (the Added itself makes the logger's tank record the newer one). Then later logs.
// Run: node r9-dupname.js   (REPO env)
const R = require("./lib9.js");
const { L, S, J, P, mk, clone, tankOf, sync, runIn, rowsOf, editTank } = R;
const out = [];
const say = (label, got, want) => out.push(`${got === want ? "OK   " : "WRONG"} ${label}: ${got}${got === want ? "" : `   (want ${want})`}`);
const both = (s) => { const p = rowsOf(s.phone), h = rowsOf(s.ha); return p === h ? p : `phone ${p} | ha ${h}`; };
const OT = { tank: "t", what: "Otocinclus" };
for (const [remover, logger] of [["phone", "ha"], ["ha", "phone"]]) for (const order of ["readd-then-log", "log-then-readd"]) {
  const l = mk([{ id: "t", name: "T", livestock: [] }], []);
  runIn(l, L.fishLog, { tank: "t", type: "added", what: "Guppy", count: 3, date: "2026-11-01" });
  runIn(l, L.fishLog, { ...OT, type: "added", count: 2, date: "2026-11-01" });
  const s = { phone: clone(l), ha: clone(l) }; let b = S.baseOf(s.phone);
  editTank(s[remover], (rs) => rs.filter((x) => x.name !== "Otocinclus"));
  const readd = () => { editTank(s[remover], (rs) => rs.concat([{ name: "Otocinclus", count: 4, fresh: true }])); runIn(s[remover], L.fishLog, { ...OT, type: "count", count: 4, note: "Set in Edit Tank" }); };
  const log = () => runIn(s[logger], L.fishLog, { ...OT, type: "added", count: 1 });
  if (order === "readd-then-log") { readd(); log(); } else { log(); readd(); }
  const sy = sync(s.phone, s.ha, b); b = sy.base;
  const lab = `${remover} removes Otocinclus 2 and re-adds Otocinclus 4 (Edit Tank); ${logger} logs Added 1 on the old row (${order === "readd-then-log" ? "after the re-add" : "before the re-add"}); sync`;
  say(lab, both(s), "Guppy 3, Otocinclus 4, Otocinclus 2 1");
  out.push(`      toast ${J(sy.notes)} · rows ${J(tankOf(s.phone, "t").livestock.map((x) => [x.name, x.count, x.base && x.base.rid]))}`);
  runIn(s.ha, L.fishLog, { ...OT, type: "sale", count: 1, price: 1 }); b = sync(s.phone, s.ha, b).base;
  say(`  then ha Sale 1 Otocinclus, sync`, both(s), "Guppy 3, Otocinclus 3, Otocinclus 2 1");
}
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r9-dupname.txt"), out.join("\n") + "\n");

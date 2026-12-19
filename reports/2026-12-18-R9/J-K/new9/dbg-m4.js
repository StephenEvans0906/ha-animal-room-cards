const R = require("./lib9.js");
const { L, S, J, P, mk, clone, tankOf, sync, runIn, rowsOf, editTank } = R;
const start = () => { const l = mk([{ id: "t", name: "T", livestock: [] }], []);
  runIn(l, L.fishLog, { tank: "t", type: "added", what: "Guppy", count: 3, date: "2026-11-01" });
  runIn(l, L.fishLog, { tank: "t", type: "added", what: "Otocinclus", count: 2, date: "2026-11-01" }); return l; };
const OT = { tank: "t", what: "Otocinclus" };
const l = start(), s = { phone: clone(l), ha: clone(l) }; let b = S.baseOf(s.phone);
editTank(s.phone, (rs) => rs.filter((x) => x.name !== "Otocinclus"));
editTank(s.phone, (rs) => rs.concat([{ name: "Otocinclus", count: 4, fresh: true }]));
runIn(s.phone, L.fishLog, { ...OT, type: "count", count: 4, note: "Set in Edit Tank" });
runIn(s.ha, L.fishLog, { ...OT, type: "added", count: 1 });
if (process.argv[3] === "notouch") { const sy = sync(s.phone, s.ha, b); console.log("NOTOUCH", rowsOf(s.phone), "|", rowsOf(s.ha), J(sy.notes)); process.exit(0); }
const w = s[process.argv[2] || "ha"];
editTank(w, (rs) => rs.map((x) => (x.name === "Guppy" ? { ...x, count: 7 } : x))); runIn(w, L.fishLog, { tank: "t", what: "Guppy", type: "count", count: 7 });
console.log("phone before:", rowsOf(s.phone), J(tankOf(s.phone, "t")));
console.log("ha before:", rowsOf(s.ha));
const sy = sync(s.phone, s.ha, b);
console.log("notes", J(sy.notes));
console.log("phone after:", J(tankOf(s.phone, "t")));
for (const it of s.phone.log) { const o = P(it.description); if (o.what === "Otocinclus") console.log(J({ id: o.id, type: o.type, count: o.count, ts: o.ts, rid: o.rid, row: o.row, fx: o.fx })); }

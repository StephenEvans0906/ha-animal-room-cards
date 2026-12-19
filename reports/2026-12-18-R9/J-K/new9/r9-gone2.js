// R9: removed-row return through the recount: removals on both sides, remove + re-add, several removals, removal + a
// rename into that name, renames of the removed row on the other side. Real sync.js + the app's recount + follow-up sync.
// Run: node r9-gone2.js   (REPO env)
const R = require("./lib9.js");
const { L, S, J, P, mk, clone, tankOf, sync, runIn, rowsOf, goneOf, editTank } = R;
const out = [];
const say = (label, got, want) => out.push(`${got === want ? "OK   " : "WRONG"} ${label}: ${got}${got === want ? "" : `   (want ${want})`}`);
const start = () => { const l = mk([{ id: "t", name: "T", livestock: [] }], []);
  runIn(l, L.fishLog, { tank: "t", type: "added", what: "Guppy", count: 3, date: "2026-11-01" });
  runIn(l, L.fishLog, { tank: "t", type: "added", what: "Otocinclus", count: 2, date: "2026-11-01" });
  return l; };
const both = (s) => { const p = rowsOf(s.phone), h = rowsOf(s.ha); return p === h ? p : `phone ${p} | ha ${h}`; };
const rm = (nm) => (rs) => rs.filter((x) => x.name !== nm);
const touch = (l) => { editTank(l, (rs) => rs.map((x) => (x.name === "Guppy" ? { ...x, count: 7 } : x))); runIn(l, L.fishLog, { tank: "t", what: "Guppy", type: "count", count: 7, note: "Changed in Edit Tank" }); };
const OT = { tank: "t", what: "Otocinclus" };
function run(label, steps, want) {
  for (const win of ["phone", "ha"]) {
    const l = start(), s = { phone: clone(l), ha: clone(l) }; let b = S.baseOf(s.phone);
    steps(s); touch(s[win]);
    const sy = sync(s.phone, s.ha, b); b = sy.base;
    const w = typeof want === "string" ? want : want[win];
    say(`${label} [${win} record wins]`, both(s), w);
    out.push(`      toast ${J(sy.notes)} · ids ${J(tankOf(s.phone, "t").livestock.map((x) => x.base && x.base.rid))} · gone r-ids [${goneOf(s.phone)}]`);
    const again = S.planSync({ phone: s.phone, ha: s.ha, base: b, now: R.tick() });
    if (again.phoneOps.length + again.haOps.length) say(`${label}   second sync changes nothing`, String(again.phoneOps.length + again.haOps.length), "0");
  }
}
run("M1 phone removes Otocinclus; ha Added 1 then removes it too", (s) => { editTank(s.phone, rm("Otocinclus")); runIn(s.ha, L.fishLog, { ...OT, type: "added", count: 1 }); editTank(s.ha, rm("Otocinclus")); }, "Guppy 7");
run("M2 ha removes Otocinclus; phone Added 1 then removes it too", (s) => { editTank(s.ha, rm("Otocinclus")); runIn(s.phone, L.fishLog, { ...OT, type: "added", count: 1 }); editTank(s.phone, rm("Otocinclus")); }, "Guppy 7");
run("M3 both remove Otocinclus, no logs", (s) => { editTank(s.phone, rm("Otocinclus")); editTank(s.ha, rm("Otocinclus")); }, "Guppy 7");
run("M4 phone removes Otocinclus, re-adds Otocinclus 4 in Edit Tank; ha Added 1 on the old row after",
  (s) => { editTank(s.phone, rm("Otocinclus")); editTank(s.phone, (rs) => rs.concat([{ name: "Otocinclus", count: 4, fresh: true }])); runIn(s.phone, L.fishLog, { ...OT, type: "count", count: 4, note: "Set in Edit Tank" });
    runIn(s.ha, L.fishLog, { ...OT, type: "added", count: 1 }); }, "Guppy 7, Otocinclus 4, Otocinclus 2 1");
run("M5 phone removes, re-adds, removes Otocinclus again; ha Added 1 on the old row after",
  (s) => { editTank(s.phone, rm("Otocinclus")); editTank(s.phone, (rs) => rs.concat([{ name: "Otocinclus", count: 4, fresh: true }])); runIn(s.phone, L.fishLog, { ...OT, type: "count", count: 4, note: "Set in Edit Tank" }); editTank(s.phone, rm("Otocinclus"));
    runIn(s.ha, L.fishLog, { ...OT, type: "added", count: 1 }); }, "Guppy 7, Otocinclus 1");
run("M6 phone removes Otocinclus + renames Guppy → Otocinclus (one save); ha Added 1 Otocinclus after",
  (s) => { editTank(s.phone, (rs) => rs.filter((x) => x.name !== "Otocinclus").map((x) => (x.name === "Guppy" ? { ...x, name: "Otocinclus", renamedFrom: "Guppy" } : x))); runIn(s.ha, L.fishLog, { ...OT, type: "added", count: 1 }); },
  "Otocinclus 7, Otocinclus 2 1"); // (the winner's Guppy = 7 lands on the renamed row; on the phone that is a Count by its old name)
run("M7 phone removes Otocinclus; ha renames it Oto Cat and logs Added 1 Oto Cat after",
  (s) => { editTank(s.phone, rm("Otocinclus")); editTank(s.ha, (rs) => rs.map((x) => (x.name === "Otocinclus" ? { ...x, name: "Oto Cat", renamedFrom: "Otocinclus" } : x))); runIn(s.ha, L.fishLog, { tank: "t", what: "Oto Cat", type: "added", count: 1 }); }, "Guppy 7, Oto Cat 1");
run("M8 phone removes Otocinclus and Guppy; ha Added 1 on each after", (s) => { editTank(s.phone, (rs) => rs.filter((x) => x.name !== "Otocinclus" && x.name !== "Guppy")); runIn(s.ha, L.fishLog, { ...OT, type: "added", count: 1 }); runIn(s.ha, L.fishLog, { tank: "t", what: "Guppy", type: "added", count: 1 }); },
  { phone: "Guppy 7, Otocinclus 1, Guppy 2 1", ha: "Guppy 7, Otocinclus 1" }); // (phone: its Count Guppy 7 on a removed name makes a new row)
run("M9 phone removes Otocinclus; ha Added 1; phone then adds a new Otocinclus 5 in Edit Tank",
  (s) => { editTank(s.phone, rm("Otocinclus")); runIn(s.ha, L.fishLog, { ...OT, type: "added", count: 1 }); editTank(s.phone, (rs) => rs.concat([{ name: "Otocinclus", count: 5, fresh: true }])); runIn(s.phone, L.fishLog, { ...OT, type: "count", count: 5, note: "Set in Edit Tank" }); },
  "Guppy 7, Otocinclus 5, Otocinclus 2 1");
run("M10 ha removes Otocinclus + renames Guppy → Otocinclus; phone Added 1 Otocinclus after",
  (s) => { editTank(s.ha, (rs) => rs.filter((x) => x.name !== "Otocinclus").map((x) => (x.name === "Guppy" ? { ...x, name: "Otocinclus", renamedFrom: "Guppy" } : x))); runIn(s.phone, L.fishLog, { ...OT, type: "added", count: 1 }); },
  "Otocinclus 7, Otocinclus 2 1"); // phone wins: ha's remove + rename is lost (accepted R8 item 1)
run("M11 phone removes Otocinclus; ha removes it too, then logs Added 1 Otocinclus (a new row there)", (s) => { editTank(s.phone, rm("Otocinclus")); editTank(s.ha, rm("Otocinclus")); runIn(s.ha, L.fishLog, { ...OT, type: "added", count: 1 }); }, "Guppy 7, Otocinclus 1");
run("M12 phone removes Otocinclus; ha Added 1, Loss 1 after it (row back at 0)", (s) => { editTank(s.phone, rm("Otocinclus")); runIn(s.ha, L.fishLog, { ...OT, type: "added", count: 1 }); runIn(s.ha, L.fishLog, { ...OT, type: "loss", count: 1 }); }, "Guppy 7, Otocinclus 0");
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r9-gone2.txt"), out.join("\n") + "\n");

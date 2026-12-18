// R4: Edit Entry on old entries (no fx/rid). An entry no row matches: only saved, unless the edit gives it a new animal or
// tank (then Added / Count start a row there). Entries that match a row still recount it.
// Run: node r4-edit.js   (REPO env, default /root/w/c2-J)
const R = require("../new/rlib.js");
const { L, J, P, ent, mk, rows, res, go, item } = R;
const out = [];
const T2 = [{ id: "t", name: "T", livestock: [{ name: "Neon", count: 10 }] }, { id: "u", name: "U", livestock: [{ name: "Otto", count: 3 }] }];
const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "added", "Platy", 5, "2026-01-02"), ent("t", "sale", "Platy", 5, "2026-02-01"), ent("t", "count", "cory", 6, "2026-03-01")];
const l0 = mk(T2, lg);
const both = (l) => `T: ${rows(l, "t")} | U: ${rows(l, "u")}`;
for (const [label, id, ch, want] of [
  ["orphan Added Platy: count 5 -> 6", lg[1].id, { count: 6 }, "T: Neon 10 | U: Otto 3"],
  ["orphan Added Platy: note only", lg[1].id, { note: "x" }, "T: Neon 10 | U: Otto 3"],
  ["orphan Count 'cory': date +1", lg[3].id, { date: "2026-03-02" }, "T: Neon 10 | U: Otto 3"],
  ["orphan Added Platy -> what Guppy (a new animal: starts a row)", lg[1].id, { what: "Guppy" }, "T: Neon 10, Guppy 5 | U: Otto 3"],
  ["orphan Added Platy -> tank U (new tank: starts a row there)", lg[1].id, { tankId: "u" }, "T: Neon 10 | U: Otto 3, Platy 5"],
  ["orphan Added Platy -> what Neon (an existing row: counts there)", lg[1].id, { what: "Neon" }, "T: Neon 15 | U: Otto 3"],
  ["matching Added Neon 10 -> 12", lg[0].id, { count: 12 }, "T: Neon 12 | U: Otto 3"],
  ["matching Added Neon -> tank U", lg[0].id, { tankId: "u" }, "T: Neon 0 | U: Otto 3, Neon 10"],
]) { const g = go(l0, L.fishEdit, { id, changes: ch }); const got = both(g.lists); out.push(`${got === want ? "OK   " : "WRONG"} ${label}: ${got}${got === want ? "" : `   (want ${want})`} · ${res(g.r)}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r4-edit.txt"), out.join("\n") + "\n");

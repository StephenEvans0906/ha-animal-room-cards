// R3 regression: rows frozen at the upgrade (old history with a Count that has no "from"), and later Counts.
// Run: node reg-frozen.js   (REPO env)
const R = require("./rlib.js");
const { L, S, P, ent, mk, rows, res, go, clone, sync, runIn } = R;
const out = [];
const say = (ok, label, got, want, extra = "") => out.push(`${ok ? "OK   " : "WRONG"} ${label}: ${got}${ok ? "" : `   (want ${want})`}${extra ? `\n      ${extra}` : ""}`);
// Neon: Added 10 (Oct 1), Count 12 (Oct 10, no from), Loss 1 (Oct 20), Count 14 (Nov 1, no from), Added 2 (Nov 10), Loss 1 (Nov 20) = 15
const log = [ent("t", "added", "Neon", 10, "2026-10-01"), ent("t", "count", "Neon", 12, "2026-10-10", { source: "ha" }), ent("t", "loss", "Neon", 1, "2026-10-20"),
  ent("t", "count", "Neon", 14, "2026-11-01", { source: "ha" }), ent("t", "added", "Neon", 2, "2026-11-10"), ent("t", "loss", "Neon", 1, "2026-11-20")];
const [aOct1, cOct10, lOct20, cNov1, aNov10, lNov20] = log.map((e) => e.id);
const base = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 15 }, { name: "Otto", count: 3 }] }], log);
const one = (label, fn, args, want) => { const g = go(base, fn, args); const got = rows(g.lists, "t"); say(got === want, label, got, want, res(g.r)); return g; };
one("delete Added 10 (before both Counts)", L.fishLogRemove, { id: aOct1 }, "Neon 15, Otto 3");
one("delete Loss 1 Oct 20 (between the Counts)", L.fishLogRemove, { id: lOct20 }, "Neon 15, Otto 3");
one("delete Added 2 Nov 10 (after the last Count)", L.fishLogRemove, { id: aNov10 }, "Neon 13, Otto 3");
one("delete the last Count (14, Nov 1): Count 12 then -1 +2 -1", L.fishLogRemove, { id: cNov1 }, "Neon 12, Otto 3");
one("delete the first Count (12, Oct 10): the Nov 1 Count still sets it", L.fishLogRemove, { id: cOct10 }, "Neon 15, Otto 3");
one("edit Loss Oct 20 date -> Nov 5 (now after the last Count)", L.fishEdit, { id: lOct20, changes: { date: "2026-11-05" } }, "Neon 14, Otto 3");
one("edit Added Nov 10 count 2 -> 5", L.fishEdit, { id: aNov10, changes: { count: 5 } }, "Neon 18, Otto 3");
one("edit Added Oct 1 count 10 -> 11 (before the Counts)", L.fishEdit, { id: aOct1, changes: { count: 11 } }, "Neon 15, Otto 3");
one("edit Loss Nov 20 date -> Oct 25 (now before the last Count)", L.fishEdit, { id: lNov20, changes: { date: "2026-10-25" } }, "Neon 16, Otto 3");
one("edit Count Nov 1 14 -> 20", L.fishEdit, { id: cNov1, changes: { count: 20 } }, "Neon 21, Otto 3");
one("edit Loss Oct 20 type -> added (before the last Count)", L.fishEdit, { id: lOct20, changes: { type: "added" } }, "Neon 15, Otto 3");
one("new app Loss 1 dated Oct 5 (before the Counts)", L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 1, date: "2026-10-05" }, "Neon 15, Otto 3");
one("new app Count 30 dated Oct 15 (between the Counts)", L.fishLog, { tank: "t", type: "count", what: "Neon", count: 30, date: "2026-10-15" }, "Neon 15, Otto 3");
// two steps: delete the last Count, then the Added after it
{ let g = go(base, L.fishLogRemove, { id: cNov1 }); const a = rows(g.lists, "t"); g = go(g.lists, L.fishLogRemove, { id: aNov10 }); const got = rows(g.lists, "t");
  say(got === "Neon 10, Otto 3", "delete the last Count, then the Added 2 after it", `${a} then ${got}`, "Neon 12 then Neon 10"); }
// across a sync: the phone has the frozen base (it logged Loss 1 today); the dashboard deletes / edits old entries
for (const [label, fn, args, want] of [
  ["dashboard deletes Loss Oct 20 (before a later Count)", L.fishLogRemove, { id: lOct20 }, "Neon 14, Otto 3"],
  ["dashboard deletes Added Nov 10 (after the last Count)", L.fishLogRemove, { id: aNov10 }, "Neon 12, Otto 3"],
  ["dashboard deletes the last Count", L.fishLogRemove, { id: cNov1 }, "Neon 11, Otto 3"],
  ["dashboard moves Loss Oct 20 to Nov 5", L.fishEdit, { id: lOct20, changes: { date: "2026-11-05" } }, "Neon 13, Otto 3"],
  ["dashboard edits Added Oct 1 count 10 -> 11", L.fishEdit, { id: aOct1, changes: { count: 11 } }, "Neon 14, Otto 3"],
]) {
  const phone = clone(base); runIn(phone, L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 1 }); // 14, base frozen
  const ha = clone(base); let b = S.baseOf(clone(base)); // last sync: both held the old data
  let s = sync(phone, ha, b); b = s.base;
  const r = runIn(ha, fn, args); const haSays = rows(ha, "t");
  s = sync(phone, ha, b);
  const ph = rows(phone, "t"), h = rows(ha, "t");
  say(ph === want && h === want, `sync: ${label}`, `dashboard ${haSays} | after sync phone ${ph}, HA ${h}`, want, `${res({ result: r.result })} · recount notes: ${JSON.stringify(s.recount.notes)}`);
}
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/reg-frozen.txt"), out.join("\n") + "\n");

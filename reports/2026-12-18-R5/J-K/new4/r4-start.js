// R4: old rows (no base, entries without fx/rid) get a live start number. For each history: the first app log on the row
// (Loss 1 today), then delete / backdate / edit, checked against the replay rule with the start AGENTS.md describes.
// Run: node r4-start.js   (REPO env, default /root/w/c2-J)
const R = require("../new/rlib.js");
const { L, J, P, ent, mk, rows, res, go, tankOf } = R;
const out = [];
const T = (n) => [{ id: "t", name: "T", livestock: [{ name: "Neon", count: n }, { name: "Otto", count: 3 }] }];
const neon = (l) => (tankOf(l, "t").livestock.find((x) => x.name === "Neon") || {}).count;
const base = (l) => { const b = (tankOf(l, "t").livestock.find((x) => x.name === "Neon") || {}).base || {}; return `start ${J(b.n)}${b.ids && b.ids.length ? `, FROZEN ${b.ids.length}` : ""}`; };
function caseOf(label, n, log, steps) {
  const l0 = mk(T(n), log);
  const g0 = go(l0, L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 1 }); // first touch
  const lines = [`first app Loss 1: ${J(neon(g0.lists))} (${base(g0.lists)})`]; let ok = neon(g0.lists) === n - 1;
  for (const [what, fn, args, want] of steps) {
    const a = typeof args === "function" ? args(log) : args;
    const g = go(g0.lists, fn, a); const got = neon(g.lists);
    if (J(got) !== J(want)) ok = false;
    lines.push(`${J(got) === J(want) ? "ok " : "BAD"} ${what}: ${J(got)}${J(got) === J(want) ? "" : ` (want ${J(want)})`}${g.r.result.ok ? (g.r.result.note ? ` · note ${g.r.result.note}` : "") : ` · ${g.r.result.error}`}`);
  }
  out.push(`${ok ? "OK   " : "WRONG"} ${label} (row ${n})\n      ${lines.join("\n      ")}`);
}
const D = (log, i) => ({ id: log[i].id });
// 1 adds up, no Count: Added 10, Loss 2 = 8
{ const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "loss", "Neon", 2, "2026-02-01")];
  caseOf("adds up, no Count", 8, lg, [["delete the Loss 2", L.fishLogRemove, (l) => D(l, 1), 9], ["delete the Added 10", L.fishLogRemove, (l) => D(l, 0), 0], ["Loss 1 dated 2026-01-15", L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 1, date: "2026-01-15" }, 6]]); }
// 2 doesn't add up (more than the log explains): Added 10, Loss 2, row 12 -> start 4
{ const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "loss", "Neon", 2, "2026-02-01")];
  caseOf("doesn't add up (row higher)", 12, lg, [["delete the Loss 2", L.fishLogRemove, (l) => D(l, 1), 13], ["delete the Added 10", L.fishLogRemove, (l) => D(l, 0), 1]]); }
// 3 doesn't add up (row lower than any start gives): frozen; delete leaves the number? (no later Count: it counts)
{ const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "loss", "Neon", 2, "2026-02-01")];
  caseOf("doesn't add up (row lower)", 5, lg, [["delete the Loss 2", L.fishLogRemove, (l) => D(l, 1), 6]]); }
// 4 ends in a Count, no from / was: taken as matched (start = 12 - 9 = 3)
{ const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "loss", "Neon", 1, "2026-02-01"), ent("t", "count", "Neon", 12, "2026-03-01")];
  caseOf("ends in a Count, no from / was", 12, lg, [["delete the Count", L.fishLogRemove, (l) => D(l, 2), 11], ["delete the Added 10", L.fishLogRemove, (l) => D(l, 0), 11], ["Loss 2 dated 2026-02-15 (before the Count)", L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 2, date: "2026-02-15" }, 11], ["Count 20 dated 2026-02-15 (before the Count)", L.fishLog, { tank: "t", type: "count", what: "Neon", count: 20, date: "2026-02-15" }, 11], ["edit the Count 12 -> 15", L.fishEdit, (l) => ({ id: l[2].id, changes: { count: 15 } }), 14]]); }
// 5 ends in a Count with "(was 9)" in its note
{ const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "loss", "Neon", 1, "2026-02-01"), ent("t", "count", "Neon", 12, "2026-03-01", { note: "Changed in Edit Tank (was 9)" })];
  caseOf("ends in a Count with (was 9)", 12, lg, [["delete the Count", L.fishLogRemove, (l) => D(l, 2), 8]]); }
// 6 ends in a Count with fx.from 11 (the row had 2 more than its log explains)
{ const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "loss", "Neon", 1, "2026-02-01"), ent("t", "count", "Neon", 12, "2026-03-01", { fx: { tank: "t", row: "Neon", to: 12, from: 11 } })];
  caseOf("ends in a Count with fx.from 11", 12, lg, [["delete the Count", L.fishLogRemove, (l) => D(l, 2), 10]]); }
// 7 a Count in the middle, history after it adds up
{ const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "count", "Neon", 8, "2026-02-01"), ent("t", "added", "Neon", 5, "2026-03-01")];
  caseOf("Count in the middle", 13, lg, [["delete the Count", L.fishLogRemove, (l) => D(l, 1), 14], ["delete the Added 5 (after the Count)", L.fishLogRemove, (l) => D(l, 2), 7], ["Loss 3 dated 2026-01-15", L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 3, date: "2026-01-15" }, 12]]); }
// 8 a Count in the middle, history after it doesn't add up: frozen; deletes before the Count keep it
{ const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "count", "Neon", 8, "2026-02-01"), ent("t", "added", "Neon", 5, "2026-03-01")];
  caseOf("Count in the middle, after it doesn't add up (frozen)", 20, lg, [["delete the Added 10 (before the Count)", L.fishLogRemove, (l) => D(l, 0), 19], ["Loss 3 dated 2026-01-15 (before the Count)", L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 3, date: "2026-01-15" }, 19], ["Count 30 dated 2026-01-15 (before the Count)", L.fishLog, { tank: "t", type: "count", what: "Neon", count: 30, date: "2026-01-15" }, 19], ["move the Added 5 to 2026-01-20 (before the Count)", L.fishEdit, (l) => ({ id: l[2].id, changes: { date: "2026-01-20" } }), 14]]); }
// 9 "(was 3)" impossible (Added 10 before it): falls back to "the Count matched" (start 2), so deleting the Count gives 11 (design)
{ const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "count", "Neon", 12, "2026-02-01", { note: "Changed in Edit Tank (was 3)" })];
  caseOf("(was 3) less than the Added before it", 12, lg, [["delete the Count", L.fishLogRemove, (l) => D(l, 1), 11]]); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r4-start.txt"), out.join("\n") + "\n");

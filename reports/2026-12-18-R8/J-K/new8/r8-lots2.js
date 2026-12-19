// R8: does an Edit Tank save that leaves a "lots" row as it is move the day its text began? And the first text period
// after text is typed a second time (delete-and-relog). fishlogic directly. Run: node r8-lots2.js (REPO env; OLD build via REPO_OLD)
const R = require("../new/rlib.js");
const { L, OL, J, P, ent, mk, go, tankOf } = R;
const out = [];
const row = (l, nm = "Cherry Shrimp") => (tankOf(l, "t").livestock || []).find((x) => x.name === nm);
const r2 = (g) => (g.r.result.ok ? J(row(g.lists) ? row(g.lists).count : "(no row)") : g.r.result.error);
const lastId = (l) => P(l.log[l.log.length - 1].description).id;
const CS = { tank: "t", what: "Cherry Shrimp" };
const B0 = mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: "lots" }, { name: "Neon", count: 5 }] }],
  [ent("t", "added", "Cherry Shrimp", 20, "2025-01-01"), ent("t", "loss", "Cherry Shrimp", 3, "2025-02-01"), ent("t", "added", "Neon", 5, "2025-01-01")]);
let a = go(B0, L.fishLog, { ...CS, type: "sale", count: 30, price: 60, date: "2026-03-01" }); const s1 = lastId(a.lists);
out.push(`1 Sale 30 dated 2026-03-01 on the history-text row: ${r2(a)} · textAt ${row(a.lists).base.textAt}`);
// Edit Tank save that renames Neon only (Cherry Shrimp sent as the card sends it: its row with base, count "lots")
let b = go(a.lists, L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(a.lists, "t").livestock.map((x) => (x.name === "Neon" ? { ...x, name: "Neon Tetra", renamedFrom: "Neon" } : x)) } });
out.push(`2 Edit Tank renames Neon only: Cherry Shrimp ${J(row(b.lists).count)} · textAt ${row(b.lists).base.textAt}`);
out.push(`3   then Edit Sale 30 → 31: ${r2(go(b.lists, L.fishEdit, { id: s1, changes: { count: 31 } }))}`);
// Edit Tank save with the lots field retyped (same text)
let c = go(a.lists, L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(a.lists, "t").livestock.map((x) => (x.name === "Cherry Shrimp" ? { ...x, count: "lots" } : x)) } });
out.push(`4 Edit Tank save, Cherry Shrimp "lots" unchanged: textAt ${row(c.lists).base.textAt}; Edit Sale 30 → 31: ${r2(go(c.lists, L.fishEdit, { id: s1, changes: { count: 31 } }))}`);
// text period, Count, text again: delete the old Sale and log it again
a = go(a.lists, L.fishLog, { ...CS, type: "count", count: 40, date: "2026-06-01" });
const G = go(a.lists, L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(a.lists, "t").livestock.map((x) => (x.name === "Cherry Shrimp" ? { ...x, count: "lots" } : x)) } });
out.push(`5 then Count 40 (2026-06-01), Edit Tank 'lots' again today: ${J(row(G.lists).count)}`);
out.push(`6   Edit Sale 30 (2026-03-01) → 31: ${r2(go(G.lists, L.fishEdit, { id: s1, changes: { count: 31 } }))}`);
const del = go(G.lists, L.fishLogRemove, { id: s1 });
out.push(`7   delete that Sale: ${r2(del)}; then log Sale 31 dated 2026-03-01 again: ${r2(go(del.lists, L.fishLog, { ...CS, type: "sale", count: 31, price: 60, date: "2026-03-01" }))}`);
const dc = go(G.lists, L.fishLogRemove, { id: lastId(a.lists) });
out.push(`8   delete the Count 40 instead: ${r2(dc)}; then Edit Sale 30 → 31: ${r2(go(dc.lists, L.fishEdit, { id: s1, changes: { count: 31 } }))}`);
// the old build (main): the same edit
{ const ga = (lists, fn, args) => { const l = R.clone(lists); const r = fn(l, args, { now: R.tick(), tz: R.TZ }); if (r.result.ok) R.apply(l, r.ops); return { lists: l, r }; };
  let o = ga(B0, OL.fishLog, { ...CS, type: "sale", count: 30, price: 60, date: "2026-03-01" }); const os = lastId(o.lists);
  o = ga(o.lists, OL.fishLog, { ...CS, type: "count", count: 40, date: "2026-06-01" });
  o = ga(o.lists, OL.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(o.lists, "t").livestock.map((x) => (x.name === "Cherry Shrimp" ? { ...x, count: "lots" } : x)) } });
  out.push(`9 old build (main): Sale 30, Count 40, Edit Tank 'lots': ${r2(o)}; Edit Sale 30 → 31: ${OL.fishEdit ? r2(ga(o.lists, OL.fishEdit, { id: os, changes: { count: 31 } })) : "(no fishEdit on main)"}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r8-lots2.txt"), out.join("\n") + "\n");

// Minimal repro (NEW code only, pure fishlogic): a row loses its `base` (the old phone's Edit Tank, or anything else that
// writes the livestock list without it), then the next log on that row makes a new baseline that leaves out the entries
// already carrying the row's id, gives the row that same id again, and the next recount counts those entries a second time.
// Run: node repro-rebase.js
const L = require("./lib.js");
const { J, P, req } = L;
const FL = req(L.NEW, "app/www/fishlogic.js");
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const lists = { tanks: [rec("Ta", { id: "ta", name: "Ta", group: "Fish", livestock: [{ name: "Neon", count: 10 }] })], log: [], supplies: [], deleted: [] };
const apply = (ops) => L.applyOps(lists, ops, "r");
const neon = () => P(lists.tanks[0].description).livestock.find((x) => x.name === "Neon");
const out = [];
let now = Date.now() - 3600e3;
// 1. the dashboard (new card) logs a Loss of 1: the row gets its base and id, the entry carries the id
let r = FL.fishLog(lists, { tank: "ta", type: "loss", what: "Neon", count: 1 }, { now: now += 1000, source: "ha", tz: -420 }); apply(r.ops);
out.push(`after Loss 1: ${neon().count} (rid ${neon().base.rid})`);
// 2. the old phone's Edit Tank saves the rows as {name, count}: base is gone, the number (9) stays
{ const t = P(lists.tanks[0].description); t.livestock = t.livestock.map((x) => ({ name: x.name, count: x.count })); lists.tanks[0] = { ...lists.tanks[0], description: J({ ...t, updated: now += 1000 }) }; }
out.push(`after the old Edit Tank: ${neon().count} (base ${neon().base ? "kept" : "gone"})`);
// 3. the next log on the row (new rules): Added 1
r = FL.fishLog(lists, { tank: "ta", type: "added", what: "Neon", count: 1 }, { now: now += 1000 }); apply(r.ops);
out.push(`after Added 1: ${neon().count} (base ${J(neon().base)})`);
// 4. the recount after the next sync (nothing else changed)
r = FL.fishRecount(lists, { rows: [], gone: {} }, { now: now += 1000 }); apply(r.ops);
out.push(`after the recount: ${neon().count} · recount says ${J(r.result)}`);
console.log(out.join("\n"));
console.log(neon().count === 10 ? "OK" : `WRONG: expected 10 (10 - 1 + 1), got ${neon().count}`);

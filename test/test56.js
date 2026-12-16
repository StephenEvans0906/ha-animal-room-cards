// Round 4 data fixes: (1) a no-tank entry (fx {}) later given a tank in Edit Entry is not a recount on that tank;
// (2) a late filter clean keeps the date the gear had before the newer clean, so deleting both ends there.
const assert = require("assert");
const FL = require("../app/www/fishlogic.js");
const J = JSON.stringify;
function mk(tank) {
  const lists = { tanks: [{ uid: "u1", summary: tank.name, status: "needs_action", description: J(tank) }], log: [], deleted: [], supplies: [] };
  let n = 0;
  const run = (fn, args, now) => {
    const o = fn(lists, args, { now }); assert.ok(o.result.ok, J(o.result));
    for (const op of o.ops) {
      if (op.op === "add") lists[op.list].push({ uid: "n" + n++, summary: op.summary, status: "needs_action", description: op.description });
      else if (op.op === "remove") lists[op.list] = lists[op.list].filter((x) => x.uid !== op.uid);
      else { const i = lists[op.list].findIndex((x) => x.uid === op.uid); lists[op.list][i] = { ...lists[op.list][i], description: op.description }; }
    }
    return o;
  };
  const tk = () => JSON.parse(lists.tanks[0].description);
  const logs = () => lists.log.map((x) => JSON.parse(x.description));
  return { lists, run, tk, logs };
}
// 1
{
  const { lists, run, tk, logs } = mk({ id: "t", name: "T", group: "Fish", livestock: [{ name: "Cherry Shrimp", count: 10 }], updated: 1, v: 1 });
  run(FL.fishLog, { tank: "T", type: "added", what: "Cherry Shrimp", count: 5 }, 1000);
  run(FL.fishLog, { type: "count", what: "Cherry Shrimp", count: 99 }, 2000);
  assert.strictEqual(J(logs()[1].fx), "{}");
  const it = lists.log[1]; const d = JSON.parse(it.description); d.tankId = "t"; it.description = J(d); // Edit Entry gives it the tank
  const r = run(FL.fishLogRemove, { id: logs()[0].id }, 3000);
  assert.ok(r.result.reverted && !r.result.kept, J(r.result));
  assert.strictEqual(tk().livestock[0].count, 10, "a General Count later moved to T is not a recount on T");
}
// 2
{
  const { run, tk, logs } = mk({ id: "t", name: "T", group: "Fish", equipmentList: [{ name: "Canister", kind: "canister", last: "2026-12-01" }], livestock: [], updated: 1, v: 1 });
  const last = () => tk().equipmentList[0].last;
  const id = (day) => logs().find((e) => e.date === day).id;
  run(FL.fishLog, { tank: "T", type: "filter", what: "Canister", date: "2026-12-10" }, 1000);
  run(FL.fishLog, { tank: "T", type: "filter", what: "Canister", date: "2026-12-05" }, 2000);
  assert.strictEqual(last(), "2026-12-10");
  run(FL.fishLogRemove, { id: id("2026-12-10") }, 3000); assert.strictEqual(last(), "2026-12-05");
  run(FL.fishLogRemove, { id: id("2026-12-05") }, 4000); assert.strictEqual(last(), "2026-12-01", "back to the date before both cleans");
  // and with a clean entry in between, deleting the late one falls back to that entry, not past it
  run(FL.fishLog, { tank: "T", type: "filter", what: "Canister", date: "2026-12-03" }, 5000);
  run(FL.fishLog, { tank: "T", type: "filter", what: "Canister", date: "2026-12-10" }, 6000);
  run(FL.fishLog, { tank: "T", type: "filter", what: "Canister", date: "2026-12-05" }, 7000);
  run(FL.fishLogRemove, { id: id("2026-12-10") }, 8000); assert.strictEqual(last(), "2026-12-05");
  run(FL.fishLogRemove, { id: id("2026-12-05") }, 9000); assert.strictEqual(last(), "2026-12-03");
  run(FL.fishLogRemove, { id: id("2026-12-03") }, 9500); assert.strictEqual(last(), "2026-12-01");
}
console.log("test56 ok");

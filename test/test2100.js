// Corkbark Your Own Care Items, the pure part (rmodel.js careOf / cleanOwn / ownKey): an animal's own items
// (careOwn [{k: "own_…", name}], every N days in care[k]) join the six fixed ones: due from the day they were set, a
// Today row like Misting ("Outdoor Time Due Today"), cleared by a care entry with that key, late by days. Bad keys,
// blank names, duplicates and more than 8 are dropped; an old record without careOwn works as before.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const T = "2026-12-24";
const animal = (uid, name, d) => ({ uid, summary: name, description: JSON.stringify({ id: uid, group: "turtle", feedMode: "none", ...d }) });
const log = (uid, d) => ({ uid, summary: "x", description: JSON.stringify(d) });
// 1. cleanOwn: keeps good rows (Title Case, 40 chars), drops bad keys, blank names, repeats, and past 8
const own = M.cleanOwn([{ k: "own_outdoor_time", name: "outdoor time" }, { k: "bad key", name: "X" }, { k: "own_b", name: "  " }, { k: "own_outdoor_time", name: "Again" }, "junk", null,
  ...Array.from({ length: 10 }, (_, i) => ({ k: `own_n${i}`, name: `Item ${i}` }))]);
assert.strictEqual(own.length, M.OWN_MAX); assert.deepStrictEqual(own[0], { k: "own_outdoor_time", name: "Outdoor Time" });
assert.deepStrictEqual(M.cleanOwn(undefined), []); assert.deepStrictEqual(M.cleanOwn("x"), []);
// 2. ownKey: from the name, unique against the keys given
assert.strictEqual(M.ownKey("Mister Refill!", []), "own_mister_refill");
assert.strictEqual(M.ownKey("Mister Refill", ["own_mister_refill"]), "own_mister_refill_2");
assert.strictEqual(M.ownKey("???", []), "own_item");
// 3. careOf: the six, then the animal's own, with done = the name and own = true
const co = M.careOf({ careOwn: [{ k: "own_outdoor_time", name: "Outdoor Time" }] });
assert.strictEqual(co.length, 7); assert.deepStrictEqual(co[6], ["own_outdoor_time", "Outdoor Time", "Outdoor Time", true, undefined]);
assert.strictEqual(M.careOf({}).length, 6);
// 4. due from the day it was set; Today shows it like the fixed ones; a care entry with the key clears it
const lists = { animals: [animal("tt", "Tank", { care: { mist: 2, own_outdoor_time: 3 }, careSet: { mist: "2026-12-22", own_outdoor_time: "2026-12-21" }, careOwn: [{ k: "own_outdoor_time", name: "Outdoor Time" }] })], log: [] };
let m = M.build(lists, { today: T });
const c = m.byId.tt.careDue.find((x) => x.k === "own_outdoor_time");
assert.ok(c && c.own && c.isDue && c.late === 0 && c.every === 3 && c.name === "Outdoor Time");
const row = m.todayRows.find((r) => r.kind === "care" && r.care.k === "own_outdoor_time");
assert.strictEqual(row.text, "Outdoor Time Due Today"); assert.ok(M.isDueRow(row));
assert.strictEqual(m.dueCount, 2, "misting and Outdoor Time");
lists.log.push(log("l1", { id: "l1", type: "care", care: "own_outdoor_time", what: "Outdoor Time", animalId: "tt", date: T, sortKey: Date.parse(T) }));
m = M.build(lists, { today: T });
assert.ok(!m.todayRows.some((r) => r.kind === "care" && r.care.k === "own_outdoor_time"), "done today");
assert.strictEqual(m.byId.tt.careDue.find((x) => x.k === "own_outdoor_time").due, "2026-12-27");
// 5. late: 2 days past
m = M.build(lists, { today: "2026-12-29" });
assert.strictEqual(m.todayRows.find((r) => r.kind === "care" && r.care.k === "own_outdoor_time").text, "Outdoor Time: 2 Days Late");
// 6. no every → not scheduled; an old record (no careOwn) works; a care key with no own row is ignored
const old = M.build({ animals: [animal("o", "Old", { care: { soak: 7, own_gone: 2 } })], log: [] }, { today: T });
assert.deepStrictEqual(old.byId.o.careDue.map((x) => x.k), ["soak"]); assert.deepStrictEqual(old.byId.o.careOwn, []);
const none = M.build({ animals: [animal("n", "None", { careOwn: [{ k: "own_x", name: "X" }] })], log: [] }, { today: T });
assert.strictEqual(none.byId.n.careDue.length, 0);
console.log("test2100 ok");

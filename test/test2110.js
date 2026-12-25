// Corkbark Done For All Due, the pure part (rmodel.js build → bulk): due and late feeds make one group, each care item
// due for two or more animals makes another (own items by name), in Today's order; a group of one gets no button.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const T = "2026-12-24";
const animal = (uid, d) => ({ uid, summary: uid, description: JSON.stringify({ id: uid, group: "snake", feedDays: 7, acquired: "2026-12-10", ...d }) });
const lists = { animals: [animal("a"), animal("b"), animal("c", { acquired: "2026-12-20" }),
  animal("f1", { group: "amphibian", feedMode: "none", care: { mist: 1, own_leaf: 30 }, careSet: { mist: "2026-12-20", own_leaf: "2026-11-01" }, careOwn: [{ k: "own_leaf", name: "Leaf Litter" }] }),
  animal("f2", { group: "amphibian", feedMode: "none", care: { mist: 1, own_lf: 30, soak: 7 }, careSet: { mist: "2026-12-23", own_lf: "2026-11-01", soak: "2026-12-01" }, careOwn: [{ k: "own_lf", name: "leaf litter" }] })], log: [] };
const m = M.build(lists, { today: T });
const g = Object.fromEntries(m.bulk.map((x) => [x.key, x]));
assert.deepStrictEqual(Object.keys(g).sort(), ["care:mist", "care:own:leaf litter", "feed"]);
assert.deepStrictEqual(g.feed.rows.map((r) => r.a.id), ["a", "b"], "c isn't due yet");
assert.strictEqual(g.feed.label, "Feeding");
assert.deepStrictEqual(g["care:mist"].rows.map((r) => r.a.id), ["f1", "f2"], "late first");
assert.strictEqual(g["care:mist"].label, "Misting");
assert.deepStrictEqual(g["care:own:leaf litter"].rows.map((r) => r.care.k), ["own_leaf", "own_lf"]);
assert.ok(!g["care:soak"], "one soak: no group");
// nothing due → no groups
assert.deepStrictEqual(M.build({ animals: [], log: [] }, { today: T }).bulk, []);
console.log("test2110 ok");

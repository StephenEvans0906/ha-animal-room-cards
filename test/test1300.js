// Corkbark care guide home (pure parts): ReptileGuide.yours lists the active animals' linked species with their names
// (species sorted, unknown ids skipped), recentAdd keeps the last 10 viewed, newest first, without repeats.
const assert = require("assert");
const G = require("../apps/reptile/www/rguide.js");
const y = G.yours([{ name: "Noodle", guide: "ball-python" }, { name: "Kernel", guide: "corn-snake" }, { name: "Pretzel", guide: "ball-python" }, { name: "Nobody", guide: "" }, { name: "Ghost", guide: "not-a-species" }]);
assert.deepStrictEqual(y.map((x) => [x.e.id, x.names]), [["ball-python", ["Noodle", "Pretzel"]], ["corn-snake", ["Kernel"]]]);
assert.deepStrictEqual(G.yours([]), []); assert.deepStrictEqual(G.yours(null), []);
let r = [];
r = G.recentAdd(r, "a"); r = G.recentAdd(r, "b"); r = G.recentAdd(r, "a");
assert.deepStrictEqual(r, ["a", "b"], "newest first, no repeats");
for (let i = 0; i < 15; i++) r = G.recentAdd(r, "s" + i);
assert.strictEqual(r.length, 10); assert.strictEqual(G.RECENT_MAX, 10);
assert.strictEqual(r[0], "s14"); assert.ok(!r.includes("a"), "oldest drop off");
assert.deepStrictEqual(G.recentAdd("junk", "x"), ["x"], "bad stored value tolerated");
assert.deepStrictEqual(G.recentAdd(["x", 5, null], "y"), ["y", "x"]);
console.log("test1300 ok");

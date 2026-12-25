// Corkbark live feeder cultures and food helpers, the pure parts (apps/reptile/www/rfeeders.js): a saved list is cleaned
// (bad records left out, unknown fields kept), each culture's due dates and Today rows (restart due / late, feed / water
// due, Low, Crashed), the dusting powders (remembered from the last feed; the older "dusted" flag reads as Calcium),
// the dusting facts line and who counts as a plant eater.
const assert = require("assert");
const F = require("../apps/reptile/www/rfeeders.js");
const ago = (d, t) => (d === t ? "Today" : "Earlier");
// clean
const c = F.clean([null, 5, { id: "" }, { id: "a", kind: "ff", name: "  Flies   #1 ", started: "2026-12-01", restart: "14", care: "", level: "low", extraField: 7 }, { id: "a", name: "dup" }, { id: "b", kind: "zzz", restart: 0, care: 9999, level: "weird", started: "nope" }]);
assert.strictEqual(c.length, 2);
assert.deepStrictEqual([c[0].name, c[0].kind, c[0].restart, c[0].care, c[0].level, c[0].extraField], ["Flies #1", "ff", 14, null, "low", 7]);
assert.deepStrictEqual([c[1].name, c[1].kind, c[1].restart, c[1].care, c[1].level, c[1].started], ["Other", "other", null, null, "ok", ""]);
assert.deepStrictEqual(F.clean(undefined), []);
// restart due on day 14, late after, Low still shows alongside
let v = F.view(c[0], "2026-12-15");
assert.strictEqual(v.restartDue, "2026-12-15");
assert.deepStrictEqual(v.rows.map((r) => [r.job, r.state, r.text]), [["restart", "due", "Flies #1: Restart Due Today"], ["low", "warn", "Flies #1: Running Low"]]);
v = F.view(c[0], "2026-12-17");
assert.strictEqual(v.rows[0].text, "Flies #1: Restart (2 Days Late)"); assert.strictEqual(v.rows[0].state, "late");
assert.deepStrictEqual(F.view(c[0], "2026-12-10").rows.map((r) => r.job), ["low"], "not due yet: only Low");
// feed / water: counted from the last time it was done, else from Started
const col = { id: "d", name: "Dubia Colony", kind: "dubia", started: "2026-12-01", restart: null, care: 3, level: "ok", lastCare: "2026-12-20" };
assert.deepStrictEqual(F.view(col, "2026-12-22").rows, []);
assert.deepStrictEqual(F.view(col, "2026-12-23").rows.map((r) => r.text), ["Dubia Colony: Feed / Water Due Today"]);
assert.deepStrictEqual(F.view({ ...col, lastCare: "" }, "2026-12-05").rows.map((r) => r.text), ["Dubia Colony: Feed / Water (1 Day Late)"]);
// crashed: one Crashed row, no feed / water nagging
assert.deepStrictEqual(F.view({ ...col, level: "crashed", lastCare: "" }, "2026-12-24").rows.map((r) => [r.job, r.text]), [["restart", "Dubia Colony: Crashed"]]);
// a culture started in the future (a wrong date) makes no rows
assert.deepStrictEqual(F.view({ ...col, started: "2027-01-01", lastCare: "" }, "2026-12-24").rows, []);
// kinds carry sensible defaults
assert.deepStrictEqual(F.kindOf("ff").slice(1), ["Fruit Flies", 14, null]);
assert.strictEqual(F.kindOf("dubia")[3], 3);
assert.strictEqual(F.kindOf("nope")[0], "other");
// dusting
assert.deepStrictEqual(F.DUST.map((d) => d[1]), ["Plain", "Calcium", "Calcium + D3", "Multivitamin"]);
const L = (date, x) => ({ d: { type: "feed", date, ...x } });
assert.strictEqual(F.lastDust([]), "plain");
assert.strictEqual(F.lastDust([L("2026-12-01", { dusted: true })]), "cal", "an older Dusted feed starts on Calcium");
assert.strictEqual(F.lastDust([L("2026-12-01", { dust: "d3", dusted: true }), L("2026-12-03", {}), { d: { type: "refuse", date: "2026-12-04", dust: "multi" } }]), "d3", "feeds without a powder and refusals don't change it");
assert.strictEqual(F.lastDust([L("2026-12-01", { dust: "d3" }), L("2026-12-02", { dust: "plain" })]), "plain");
assert.strictEqual(F.dustOf({ dust: "bogus", dusted: true }), "dusted");
assert.strictEqual(F.dustFacts([L("2026-12-01", { dust: "d3" }), L("2026-12-24", { dust: "cal" }), L("2026-12-30", { dust: "multi" })], "2026-12-24", ago), "Calcium Last: Today · D3 Last: Earlier", "a feed dated after today is left out");
assert.strictEqual(F.dustFacts([L("2026-12-01", {})], "2026-12-24", ago), "");
// plant eaters: by prey, species or the guide's diet; never a snake or frog
assert.ok(F.eatsPlants({ group: "lizard", species: "Bearded Dragon" }));
assert.ok(F.eatsPlants({ group: "turtle", species: "Russian Tortoise" }));
assert.ok(F.eatsPlants({ group: "lizard", prey: "CGD" }));
assert.ok(F.eatsPlants({ group: "lizard", species: "Mystery" }, "Omnivore"));
assert.ok(!F.eatsPlants({ group: "lizard", species: "Leopard Gecko", prey: "Crickets" }, "Insectivore"));
assert.ok(!F.eatsPlants({ group: "snake", species: "Ball Python", prey: "Salad" }));
assert.ok(!F.eatsPlants({ group: "amphibian", prey: "Fruit Flies" }));
assert.deepStrictEqual(F.GREENS, ["Salad", "Collards", "Squash", "CGD", "Fruit"]);
console.log("test2120 ok");

// String lights on the house map pass behind what stands taller than the wall (map.fest.behind). Sample house only.
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "../cards/scene-cards.js"), "utf8"), a = src.indexOf("    bulbs() {"), b = src.indexOf("    go(night, idle)", a);
assert.ok(a > 0 && b > a); const bulbs = (fest) => new Function("return {" + src.slice(a, b) + "}")().bulbs.call({ f: fest, c: { sky: {} } });
const eaves = [[0, 0], [400, 0], [400, 300], [0, 300]], all = bulbs({ eaves }), some = bulbs({ eaves, behind: [[90, -10, 120, 20], [500, 0, 9, 9]] }), inside = ([x, y]) => x >= 90 && x <= 210 && y >= -10 && y <= 10;
assert.ok(all.length > 45 && all.some(inside)); assert.ok(!some.some(inside), "none in front of the bed"); assert.deepStrictEqual(some, all.filter((p) => !inside(p)), "the others stay where they were");
console.log("test1624 ok");

// A room the vacuum only drives through gets no stripes; one where the cleaned area grows does. Sample data only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), src = fs.readFileSync(path.join(__dirname, "../cards/scene-cards.js"), "utf8");
const i = src.indexOf("  class Floors {"), cls = src.slice(i, src.indexOf("  class HouseMap {", i)), clamp = src.match(/  const mix3 = .*\n/)[0], kept = {}, localStorage = { getItem: (k) => kept[k], setItem: (k, v) => { kept[k] = v; } };
const Floors = new Function("localStorage", `${clamp} ${cls} return Floors;`)(localStorage), F = new Floors({ c: { floor: {} } }); let t = 1e9; const go = (room, area, s = 20) => { t += s * 1000; F.clean(room, [], t, String(area)); };
// out through the den (the last area may still come in late), the study cleaned, home through the den
go("den", 12.4); go("den", 0); go("den", 0); go("study", 0); const start = t; go("study", 0.3); assert.ok(!F.done.study, "not yet"); go("study", 0.7); go("study", 1.5); go("study", 3.7); const end = t; go("den", 3.7); go("den", 4); go("den", 4, 90); go("study", 4); go("den", 4);
assert.deepStrictEqual(Object.keys(F.done), ["study"]); assert.strictEqual(F.done.study.from, start, "counted from when it came in"); assert.ok(F.done.study.to >= end); assert.ok(JSON.parse(kept["wall-vacuumed"]).study);
go("", 4); go("den", "unavailable"); go("den", 4); go("den", 4.2); assert.ok(!F.done.den, "no number, no area"); go("den", 5); assert.ok(F.done.den, "really cleaned");
// without the area it is as before
const G = new Floors({ c: { floor: {} } }); G.done = {}; G.clean("den", [], 5e9); assert.ok(G.done.den);
console.log("ok");

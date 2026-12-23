// Plant Tips (pure rules): CO2 only when equipment is listed and none is CO2; light only when the tank's light for
// plants is set; carpets get their own tip; temperature by the target's middle; recent melters; a rhizome in the
// substrate. Removed plants and unlinked rows never give a tip.
const assert = require("assert");
const P = require("./plant-load.js")();
const row = (id, plant, o = {}) => ({ id, name: o.name || P.byId(plant).n, plant, cells: ["bc"], tags: [], ...o });
const kinds = (ws) => ws.map((w) => w.kind).sort();
const T = (o = {}) => ({ co2: null, light: "", targets: {}, today: "2026-12-23", ...o });
const rows = [row("a", "rotala-macrandra-variegated"), row("b", "java-fern", { cells: ["ml"], tags: ["wood"] }), row("c", "monte-carlo", { cells: ["fl"] })];
// nothing known about the tank: no tips at all
assert.deepStrictEqual(P.tips(T(), rows), [], "no CO2 / light / target known: quiet");
// CO2: needed by the variegated macrandra; none listed
let ws = P.tips(T({ co2: false }), rows);
assert.deepStrictEqual(kinds(ws), ["co2"]);
assert.deepStrictEqual(ws[0].plants.map((p) => p.id), ["rotala-macrandra-variegated"]);
assert.deepStrictEqual(P.tips(T({ co2: true }), rows), [], "CO2 listed: no tip");
// light: low light set: the high-light stem and the medium-light carpet (its own carpet tip), not the java fern
ws = P.tips(T({ light: "low" }), rows);
assert.deepStrictEqual(kinds(ws), ["carpet", "light"]);
const lt = ws.find((w) => w.kind === "light"), cp = ws.find((w) => w.kind === "carpet");
assert.deepStrictEqual(lt.plants.map((p) => p.id), ["rotala-macrandra-variegated"]); assert.strictEqual(lt.light, "low");
assert.strictEqual(cp.p.id, "monte-carlo"); assert.strictEqual(cp.needLight, "medium"); assert.strictEqual(cp.needCo2, false);
assert.deepStrictEqual(P.tips(T({ light: "high" }), rows), [], "high light: no light tip");
// a carpet that needs CO2 and more light, in a tank with neither: one carpet tip saying both (not also a CO2 tip)
ws = P.tips(T({ co2: false, light: "medium" }), [row("h", "dwarf-baby-tears", { cells: ["fl", "fc"] })]);
assert.deepStrictEqual(kinds(ws), ["carpet"]); assert.ok(ws[0].needCo2 && ws[0].needLight === "high");
// temperature: the target's middle more than 1 °F outside the plant's range
ws = P.tips(T({ targets: { t: [84, 88] } }), [row("m", "monte-carlo")]);
assert.deepStrictEqual(kinds(ws), ["range"]); assert.ok(ws[0].warm, "warmer"); assert.deepStrictEqual(ws[0].want, P.byId("monte-carlo").t);
assert.deepStrictEqual(P.tips(T({ targets: { t: [76, 80] } }), [row("m", "monte-carlo")]), [], "within (or just past) the range: quiet");
ws = P.tips(T({ targets: { t: [60, 64] } }), [row("x", "alternanthera-reineckii-mini")]);
assert.ok(ws.length === 1 && ws[0].kind === "range" && !ws[0].warm, "cooler");
// melt: a crypt planted in the last 30 days
ws = P.tips(T(), [row("f", "cryptocoryne-flamingo", { added: "2026-12-10" }), row("g", "cryptocoryne-wendtii", { added: "2026-10-01" })]);
assert.deepStrictEqual(kinds(ws), ["melt"]); assert.deepStrictEqual(ws[0].rows.map((r) => r.id), ["f"], "only the recent one");
assert.deepStrictEqual(P.tips(T(), [row("f", "cryptocoryne-flamingo", { added: "2027-01-10" })]), [], "a future date: no tip");
// rhizome: an Anubias placed in a grid cell with no wood / rock tag; tied to wood: quiet
ws = P.tips(T(), [row("n", "anubias-nana", { cells: ["fc"] }), row("o", "java-fern", { cells: ["bc"], tags: ["rock"] }), row("q", "anubias-petite", { cells: [], tags: [] })]);
assert.deepStrictEqual(kinds(ws), ["rhiz"]); assert.deepStrictEqual(ws[0].rows.map((r) => r.id), ["n"]);
// removed plants and rows without a link (or with an unknown id) never count
assert.deepStrictEqual(P.tips(T({ co2: false, light: "low" }), [row("a", "rotala-macrandra-variegated", { gone: "2026-12-01" }), { id: "z", name: "Mystery", cells: [] }, { id: "y", name: "Old", plant: "not-a-plant" }]), []);
// two rows of one plant give one tip naming both rows; keys are stable
ws = P.tips(T({ co2: false }), [row("a", "rotala-macrandra-variegated", { name: "Macrandra Back" }), row("b", "rotala-macrandra-variegated", { name: "Macrandra Left" })]);
assert.strictEqual(ws.length, 1); assert.deepStrictEqual(ws[0].rows.map((r) => r.name), ["Macrandra Back", "Macrandra Left"]);
assert.strictEqual(ws[0].key, P.tips(T({ co2: false }), [row("b", "rotala-macrandra-variegated")])[0].key, "same plants, same key");
console.log("test452 ok");

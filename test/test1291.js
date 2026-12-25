// Species & Plant Guide (test1291): the pure Compare functions. SpeciesData.compare(a, b) and PlantData.compare(a, b)
// give side-by-side rows of stored values; rows neither has are left out (Salinity for two freshwater fish, and there is
// no Lifespan in the guide), ranges carry their overlap or none: true, `same` marks the rows that match.
const assert = require("assert");
const path = require("path");
global.window = global;
require(path.join(__dirname, "../app/www/species-data.js"));
require(path.join(__dirname, "../app/www/species.js"));
const PL = require("./plant-load.js")();
const S = window.SpeciesData;

const c = S.compare("neon-tetra", "cardinal-tetra");
const keys = c.rows.map((r) => r.k);
assert.deepStrictEqual(keys, ["w", "t", "ph", "gh", "kh", "sz", "tank", "diet", "temp", "school", "care"], "the rows, in order; no salinity for two freshwater fish: " + keys);
assert.ok(!keys.includes("life") && !keys.includes("lifespan"), "no lifespan row");
const row = (res, k) => res.rows.find((r) => r.k === k);
const a = S.byId("neon-tetra"), b = S.byId("cardinal-tetra");
const t = row(c, "t");
assert.ok(t.range && Array.isArray(t.ov), "temperature has an overlap");
assert.deepStrictEqual(t.ov, [Math.max(a.t[0], b.t[0]), Math.min(a.t[1], b.t[1])]);
assert.strictEqual(t.same, JSON.stringify(a.t) === JSON.stringify(b.t));
assert.strictEqual(row(c, "w").same, true, "both freshwater");
assert.strictEqual(row(c, "w").a, "fresh");
assert.strictEqual(row(c, "school").a, a.school, "group size");
assert.strictEqual(row(c, "kh").ua, (a.unc || []).includes("kh"), "about flag");
// no overlap
const d = S.compare("neon-tetra", "discus");
const dt = row(d, "t"), D = S.byId("discus");
if (D.t[0] > a.t[1]) { assert.strictEqual(dt.none, true, "no shared temperature"); assert.strictEqual(dt.ov, null); }
// salt and fresh: salinity row appears (one has it), water differs
const m = S.compare("neon-tetra", "ocellaris-clownfish");
assert.ok(m.rows.some((r) => r.k === "sg" && r.a == null && Array.isArray(r.b)), "salinity row when one has it");
assert.strictEqual(row(m, "w").same, false);
assert.strictEqual(row(m, "sg").ov, null, "no overlap with nothing");
// same species: every row the same
assert.ok(S.compare("betta", "betta").rows.every((r) => r.same), "itself");
assert.strictEqual(S.compare("betta", "nope"), null);

// plants
const p = PL.compare("java-fern", "anubias-nana");
const pk = p.rows.map((r) => r.k);
assert.deepStrictEqual(pk, ["type", "placement", "light", "co2", "growth", "difficulty", "height", "t", "ph"], pk);
const J = PL.byId("java-fern"), N = PL.byId("anubias-nana");
const pt = row(p, "t"); assert.deepStrictEqual(pt.ov, [Math.max(J.t[0], N.t[0]), Math.min(J.t[1], N.t[1])]);
assert.strictEqual(row(p, "placement").same, JSON.stringify(J.placement) === JSON.stringify(N.placement));
assert.strictEqual(row(p, "type").same, true, "both epiphytes");
const ph = row(p, "height"); assert.ok(ph.range);
if (J.height[0] > N.height[1] || N.height[0] > J.height[1]) assert.strictEqual(ph.none, true); else assert.ok(ph.ov);
assert.strictEqual(PL.compare("java-fern", "nope"), null);
assert.ok(PL.compare("java-fern", "java-fern").rows.every((r) => r.same));
console.log("test1291 ok");

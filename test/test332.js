// Species guide: suggested targets (the overlap of ranges) and conflicts naming the species that disagree.
const assert = require("assert");
const S = require("./species-load.js")();
const sp = (id) => S.byId(id);
// two that overlap: the overlap of each range
const o1 = S.overlap(["neon-tetra", "bronze-cory"]);
for (const k of ["t", "ph", "gh", "kh"]) {
  const want = [Math.max(sp("neon-tetra")[k][0], sp("bronze-cory")[k][0]), Math.min(sp("neon-tetra")[k][1], sp("bronze-cory")[k][1])];
  assert.deepStrictEqual([...o1.ranges[k]], want, `${k} overlap`);
}
assert.strictEqual(o1.conflicts.length, 0, "no conflict");
assert.ok(!("sg" in o1.ranges), "no salinity for freshwater");
// discus and goldfish can't share: a temperature conflict naming both
const o2 = S.overlap(["discus", "comet-goldfish"]);
const c = o2.conflicts.find((x) => x.k === "t");
assert.ok(c && c.high.id === "discus" && c.low.id === "comet-goldfish", "conflict names the warm one and the cool one: " + JSON.stringify(o2.conflicts));
assert.ok(!o2.ranges.t, "no temperature suggested when they don't overlap");
// the conflict names the species wanting the highest low and the lowest high among several
const o3 = S.overlap(["discus", "neon-tetra", "comet-goldfish", "bronze-cory"]);
const c3 = o3.conflicts.find((x) => x.k === "t");
const lows = ["discus", "neon-tetra", "comet-goldfish", "bronze-cory"].map(sp);
assert.strictEqual(c3.high.r[0], Math.max(...lows.map((s) => s.t[0])));
assert.strictEqual(c3.low.r[1], Math.min(...lows.map((s) => s.t[1])));
// one species: its own ranges; unknown ids are ignored; duplicates count once
const o4 = S.overlap(["betta", "betta", "nope"]);
assert.deepStrictEqual([...o4.ranges.t], sp("betta").t); assert.deepStrictEqual([...o4.species], ["betta"]);
assert.deepStrictEqual(Object.keys(S.overlap([]).ranges), [], "nothing for no species");
// salt with fresh: flagged as mixed, salinity from the salt one only
const o5 = S.overlap(["ocellaris-clownfish", "neon-tetra"]);
assert.ok(o5.mixed, "fresh and salt mixed");
// rounding: pH one decimal, temperature whole degrees
const o6 = S.overlap(["neon-tetra", "cardinal-tetra", "harlequin-rasbora"]);
assert.ok(Number.isInteger(o6.ranges.t[0]) && Number.isInteger(o6.ranges.t[1]));
assert.strictEqual(o6.ranges.ph[0], Math.round(o6.ranges.ph[0] * 10) / 10);
console.log("test332 ok");

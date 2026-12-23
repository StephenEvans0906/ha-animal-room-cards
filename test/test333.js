// Species guide warnings: tank size, group size, fresh with salt, aggression, fin-nippers with long fins, predators
// with small animals, targets outside a species' range. Conservative: a good community tank gets none.
const assert = require("assert");
const S = require("./species-load.js")();
const W = (tank, rows) => S.warnings(tank, rows).map((w) => w.kind + ":" + w.ids.join("+"));
const row = (sp, count = 10, name) => ({ name: name || sp, count, sp });
// a good tank: nothing
assert.deepStrictEqual(W({ gal: 29, targets: { t: [74, 78], ph: [6.6, 7.2] } }, [row("neon-tetra", 12), row("bronze-cory", 6), row("otocinclus", 6), row("nerite-snail", 2)]), [], "a good community tank: no tips");
// too small
assert.ok(W({ gal: 10 }, [row("oscar", 1)]).includes("size:oscar"), "an oscar in 10 gal");
assert.ok(!W({ gal: null }, [row("oscar", 1)]).some((x) => x.startsWith("size")), "no size tip when the size isn't known");
// group too small; uncounted rows don't warn; rows of one species add up
assert.ok(W({}, [row("neon-tetra", 3)]).includes("school:neon-tetra"), "3 neons");
assert.ok(!W({}, [row("neon-tetra", null)]).length, "an uncounted row: no group tip");
assert.ok(!W({}, [row("neon-tetra", 3, "Neons"), row("neon-tetra", 4, "Neon Tetras (New)")]).length, "two rows of one species add up to 7");
const sch = S.warnings({}, [row("neon-tetra", 3)])[0]; assert.strictEqual(sch.need, S.byId("neon-tetra").school); assert.strictEqual(sch.have, 3);
// a row at 0 (sold out) or without a species is left out
assert.ok(!W({ gal: 5 }, [row("oscar", 0), { name: "Mystery Fish", count: 2 }]).length, "a sold-out row and an unlinked row: nothing");
// fresh with salt
assert.ok(W({}, [row("ocellaris-clownfish", 2), row("neon-tetra", 10)]).some((x) => x.startsWith("water:")), "clownfish with neons");
// aggressive cichlids with peaceful fish (not with snails)
const ag = W({}, [row("red-zebra-cichlid", 6), row("neon-tetra", 10), row("mystery-snail", 1)]);
assert.ok(ag.some((x) => x.startsWith("aggr:red-zebra-cichlid") && x.includes("neon-tetra") && !x.includes("mystery-snail")), "mbuna with neons: " + ag);
// fin-nippers with long fins
assert.ok(W({}, [row("tiger-barb", 6), row("betta", 1)]).some((x) => x.startsWith("nip:tiger-barb") && x.includes("betta")), "tiger barbs with a betta");
// predators: angelfish with neons, crayfish with shrimp; a pea puffer with cherry shrimp too; not a betta with neons (similar size)
assert.ok(W({}, [row("angelfish", 2), row("neon-tetra", 10)]).some((x) => x.startsWith("pred:angelfish")), "angelfish eat neons");
assert.ok(W({}, [row("pea-puffer", 3), row("neocaridina-shrimp", 20)]).some((x) => x.startsWith("pred:pea-puffer")), "pea puffers eat shrimp");
assert.ok(!W({}, [row("betta", 1), row("neon-tetra", 10)]).some((x) => x.startsWith("pred:betta") && x.includes("neon")), "a betta and neons: no predator tip");
// targets outside a species' range (by the target's middle)
const rg = S.warnings({ targets: { t: [82, 86] } }, [row("neon-tetra", 10), row("discus", 5)]);
assert.ok(rg.some((w) => w.kind === "range" && w.s.id === "neon-tetra" && w.k === "t"), "82-86°F is too warm for neons");
assert.ok(!rg.some((w) => w.kind === "range" && w.s.id === "discus"), "and fine for discus");
// stable keys (a hidden tip stays hidden while the tank is the same)
const k1 = S.warnings({ gal: 10 }, [row("oscar", 1)]).map((w) => w.key), k2 = S.warnings({ gal: 12 }, [row("oscar", 2)]).map((w) => w.key);
assert.deepStrictEqual(k1, k2, "keys don't change with counts or gallons");
// odd input never throws
assert.strictEqual(S.warnings(null, null).length, 0); assert.strictEqual(S.warnings({ gal: "x", targets: { t: ["a", 2] } }, [{ sp: "nope" }, null, 5]).length, 0);
console.log("test333 ok");

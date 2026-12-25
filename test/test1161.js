// Plant Guide v2 search: every other name (trade, older scientific, common) finds its own plant first; renamed
// taxonomy finds the plant both ways; Stephen's shorthand and his plants (DS, hairgrass, Anubias, Java fern, crypts)
// land on the right entries; varieties stay apart from their base plant.
const assert = require("assert");
const P = require("./plant-load.js")();
const L = P.list;
// each name a plant carries finds that plant as the best search result (ties allowed only with an exact name hit)
let checked = 0;
for (const p of L) for (const nm of [p.n, ...p.syn, p.sci]) {
  const r = P.search(nm, 3); checked++;
  assert.ok(r.length && r[0].id === p.id || (r.length && r[0].score === 100 && r.some((x) => x.id === p.id && x.score === 100)), `${nm} → ${p.id} (got ${r.map((x) => x.id + ":" + x.score).join(",")})`);
}
assert.ok(checked > 1000, `checked ${checked} names`);
const id = (n) => (P.match(n) || {}).id;
// Stephen's plants and shorthand
assert.strictEqual(id("DS"), "dwarf-sagittaria", "DS is his dwarf sag");
assert.strictEqual(id("Dwarf Sag"), "dwarf-sagittaria");
assert.strictEqual(id("Dwarf Hairgrass"), "dwarf-hairgrass"); assert.strictEqual(id("Hairgrass"), "dwarf-hairgrass");
assert.strictEqual(id("Anubias Nana"), "anubias-nana"); assert.strictEqual(id("Java Fern"), "java-fern");
assert.strictEqual(id("Cryptocoryne Wendtii"), "cryptocoryne-wendtii");
// current names and the old ones both find the plant
assert.strictEqual(id("Leptochilus Pteropus"), "java-fern"); assert.strictEqual(id("Microsorum Pteropus"), "java-fern");
assert.strictEqual(id("Micranthemum Callitrichoides"), "dwarf-baby-tears"); assert.strictEqual(id("Hemianthus Callitrichoides"), "dwarf-baby-tears");
assert.strictEqual(id("Micranthemum Glomeratum"), "pearlweed"); assert.strictEqual(id("Hemianthus Glomeratus"), "pearlweed");
// varieties stay apart: a variety word picks the variety, the base name picks the base
assert.strictEqual(id("Anubias Nangi"), "anubias-nangi", "Nangi is not Nana");
assert.strictEqual(id("Cryptocoryne Wendtii 'Green'"), "cryptocoryne-wendtii-green");
assert.strictEqual(id("Crypt Wendtii Red"), "cryptocoryne-wendtii-red");
assert.strictEqual(id("Buce Brownie Ghost"), "bucephalandra-brownie-ghost");
assert.strictEqual(id("Bucephalandra"), "bucephalandra", "plain Buce stays the general entry");
assert.strictEqual(id("Salvinia Natans"), "salvinia-natans"); assert.strictEqual(id("Salvinia Minima"), "salvinia");
assert.strictEqual(id("Tiger Val"), "vallisneria-tiger");
// the picker lists the kinds for a genus
assert.ok(P.search("Bucephalandra", 20).length >= 10, "Buce lists the varieties");
assert.ok(P.search("Cryptocoryne", 20).length >= 15, "crypts");
console.log("test1161 ok");

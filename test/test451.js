// Plant Guide matching: Stephen's real plants match the right entries; variety words count ("Rotala Macrandra
// 'Variegated'" is not plain Rotala Macrandra); a bare genus, an "Unknown: ..." placeholder or nonsense matches nothing.
const assert = require("assert");
const P = require("./plant-load.js")();
const F = require("./plant-fixtures.js");
for (const [name, id] of F.MUST) { const m = P.match(name); assert.ok(m && m.id === id, `${name} → ${id} (got ${m && m.id})`); }
// every one of his named plants matches something, except the bare genus "Myriophyllum" (several kinds)
for (const n of [...F.DUTCH, ...F.MURDER]) {
  const m = P.match(n);
  if (n === "Myriophyllum") assert.strictEqual(m, null, "Myriophyllum alone could be several");
  else assert.ok(m, `${n} matches the guide`);
}
const id = (n) => (P.match(n) || {}).id;
assert.strictEqual(id("Giant Val"), "jungle-val"); assert.strictEqual(id("Spiral Val"), "corkscrew-val");
assert.strictEqual(id("Octopus Plant"), "octopus-plant"); assert.strictEqual(id("Stargrass"), "stargrass");
assert.strictEqual(id("Cryptocoryne Wendtii"), "cryptocoryne-wendtii"); assert.strictEqual(id("Rotala Macrandra"), "rotala-macrandra");
assert.strictEqual(id("Sagittaria Subulata"), "dwarf-sagittaria", "scientific name");
// other ways people type them
assert.strictEqual(id("rotala pearl"), "rotala-pearl", "lower case, no quotes");
assert.strictEqual(id("Staurogyne Repens Tissue Culture"), "staurogyne-repens", "how it's sold is ignored");
assert.strictEqual(id("Java Ferns"), "java-fern", "plural");
assert.strictEqual(id("Java Fern Windelov"), "java-fern-windelov", "a variety beats the plain one");
assert.strictEqual(id("Java Fern 'Windeløv'"), "java-fern-windelov", "ø read as o");
assert.strictEqual(id("Monte Calro"), "monte-carlo", "one typo");
assert.strictEqual(id("Staurogyne Repns"), "staurogyne-repens", "a typo in a long word");
assert.strictEqual(id("Buce"), "bucephalandra");
assert.strictEqual(id("Anubias Nana Petite"), "anubias-petite");
assert.strictEqual(id("Water Wisteria x3"), "water-wisteria", "a count");
// nothing: vague, placeholders, junk
for (const n of ["Rotala", "Anubias", "Red Stem", "Unknown: red stem by the trunk", "", "   ", "Moss", "Neon Tetra", "Still To Order"]) assert.strictEqual(P.match(n), null, `${JSON.stringify(n)} matches nothing`);
// two plants in one row, fake plants, one word that's only part of a name: nothing
for (const n of ["Java Fern And Anubias", "Anubias & Java Fern", "Java Fern + Moss", "Fake Java Fern", "Plastic Anubias Nana", "Floating Plant", "Gold", "Coral", "Bamboo", "Kimberley"]) assert.strictEqual(P.match(n), null, `${n} matches nothing`);
// …but an exact name with "and" in it still matches, and one-word names that are whole names do
for (const [n, id] of [["Hornwort", "hornwort"], ["Stargrass", "stargrass"], ["Downoi", "downoi"], ["Salvinia", "salvinia"]]) assert.strictEqual((P.match(n) || {}).id, id, n);
// the picker's search still lists the kinds for a genus
const r = P.search("Rotala", 8); assert.ok(r.length >= 6 && r.every((x) => /rotala/i.test(x.n + x.sci + x.via)), "Rotala lists Rotalas");
assert.ok(P.search("Anubias", 20).length >= 6, "Anubias lists the Anubias");
// results are copies (changing one doesn't change the next search)
r[0].n = "X"; assert.notStrictEqual(P.search("Rotala", 8)[0].n, "X");
console.log("test451 ok");

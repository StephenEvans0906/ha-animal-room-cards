// A group word finds its group (test5937; s-betta, Dec 30 2026: "snail" in the species guide found nothing, though
// "mystery" found Mystery Snail; "shrimp" the same). In Siphon's guide "snail", "Snails", "shrimp", "crab", "frog" list
// that group's species whose names have the word (not "fish": that's every fish); a group word never links a livestock
// row by itself (match: two species fit alike). Leaflitter: "isopod" / "Isopods" lists the guide's isopods (not its
// springtails). Corkbark's guide already finds "gecko", "frogs", "tortoise".
const assert = require("assert");
global.window = global;
require("../app/www/species-data.js"); require("../app/www/species.js");
const S = window.SpeciesData, names = (q, n = 40) => S.search(q, n).map((x) => x.n);
for (const [q, w, g] of [["snail", "Snail", "Snail"], ["Snails", "Snail", "Snail"], ["shrimp", "Shrimp", "Shrimp"], ["crab", "Crab", "Crab"], ["frog", "Frog", "Amphibian"]]) {
  const r = S.search(q, 40);
  assert.ok(r.length >= 2, `${q}: ${r.length}`);
  assert.ok(r.every((x) => x.g === g && new RegExp(w, "i").test(x.n + " " + x.via)), `${q}: ${JSON.stringify(r.slice(0, 5))}`);
}
assert.ok(names("snail").includes("Mystery Snail") && names("snail").includes("Nerite Snail"), names("snail").join(", "));
assert.ok(names("shrimp").includes("Cherry Shrimp"));
assert.strictEqual(S.search("fish").length, 0, "fish alone is every fish: nothing");
assert.strictEqual(S.match("Snails"), null, "a group word alone links no species");
assert.strictEqual(names("mystery snail")[0], "Mystery Snail"); assert.strictEqual(names("cherry shrimp")[0], "Cherry Shrimp");
assert.strictEqual(names("betta")[0], "Betta");
console.log("ok - Siphon: snail, shrimp, crab, frog find their groups");
// Leaflitter
window.ARC = window.ARC || {};
require("../apps/isopod/src/isoguide-data.js"); require("../apps/isopod/src/isoguide.js");
const G = window.ARC.ISOGUIDE;
for (const q of ["isopod", "Isopods"]) {
  const r = G.search(q, 500); assert.ok(r.length > 20, `${q}: ${r.length}`);
  assert.ok(r.every((x) => G.byId(x.id).kind !== "springtail"), `${q}: no springtails`);
}
assert.ok(G.search("springtails", 50).length >= 3);
assert.strictEqual(G.search("dairy cow isopods", 3)[0].n, "Dairy Cow");
assert.strictEqual(G.match("Isopods"), null, "Isopods alone links nothing");
console.log("ok - Leaflitter: isopod lists the isopods");
console.log("test5937 passed");

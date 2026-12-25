// test1165: name fixes from QA (guide v2.1). Cherax boesemani and its trade names find the crayfish entry, not the
// Boesemani Rainbowfish; "Baby Tears" (used in US stores for both HC Cuba and Pearlweed) links neither silently and the
// search offers both, while the full names still link their own plant.
const assert = require("assert");
const S = require("./species-load.js")();
const P = require("./plant-load.js")();
const sid = (q) => (S.match(q) || {}).id || null;
for (const q of ["Cherax boesemani", "Cherax Boesemani", "Boesemani Crayfish", "Rainbow Crayfish", "Thunderbolt Crayfish", "Blue Moon Crayfish"]) assert.strictEqual(sid(q), "thunderbolt-crayfish", q);
for (const q of ["Boesemani Rainbowfish", "Boesemani", "Melanotaenia boesemani"]) assert.strictEqual(sid(q), "boesemani-rainbowfish", q);
assert.ok(S.sources("thunderbolt-crayfish").sites.some((x) => /Cherax_boesemani$/.test(x.url)), "the C. boesemani page is a source");
// Baby Tears: no silent link, both plants offered
assert.strictEqual(P.match("Baby Tears"), null, "Baby Tears is ambiguous");
const r = P.search("Baby Tears", 5).map((x) => x.id);
for (const id of ["dwarf-baby-tears", "pearlweed"]) assert.ok(r.slice(0, 3).includes(id), `Baby Tears offers ${id}: ${r}`);
for (const [q, id] of [["Dwarf Baby Tears", "dwarf-baby-tears"], ["HC Cuba", "dwarf-baby-tears"], ["Hemianthus Callitrichoides", "dwarf-baby-tears"], ["Pearlweed", "pearlweed"], ["Micranthemum Glomeratum", "pearlweed"], ["Baby Tears Pearlweed", "pearlweed"]]) assert.strictEqual((P.match(q) || {}).id, id, q);
console.log("test1165 ok");

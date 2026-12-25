// test1165: name fixes from QA (guide v2.1). Cherax boesemani and its trade names (Rainbow, Blue Moon, Supernova) find its own
// entry, not the Boesemani Rainbowfish nor Thunderbolt (C. pulcher); "Baby Tears" (used in US stores for both HC Cuba and Pearlweed) links neither silently and the
// search offers both, while the full names still link their own plant.
const assert = require("assert");
const S = require("./species-load.js")();
const P = require("./plant-load.js")();
const sid = (q) => (S.match(q) || {}).id || null;
for (const q of ["Cherax boesemani", "Cherax Boesemani", "Boesemani Crayfish", "Rainbow Crayfish", "Blue Moon Crayfish", "Supernova Crayfish"]) assert.strictEqual(sid(q), "boesemani-crayfish", q);
for (const q of ["Thunderbolt Crayfish", "Cherax pulcher", "Hoa Creek Crayfish", "Irian Jaya Crayfish"]) assert.strictEqual(sid(q), "thunderbolt-crayfish", q);
// two species, two entries: each keeps its own scientific name, and no name sits on both
const bo = S.byId("boesemani-crayfish"), tb = S.byId("thunderbolt-crayfish");
assert.strictEqual(bo.sci, "Cherax boesemani"); assert.strictEqual(tb.sci, "Cherax pulcher");
assert.ok(!tb.syn.some((x) => /boesemani|blue moon|supernova|rainbow/i.test(x) && !/thunderbolt/i.test(x)), "no boesemani names on the pulcher entry: " + tb.syn);
assert.ok(bo.solo && bo.unc.includes("t"), "a big crayfish, kept alone; one source, so its numbers are About");
// every name of every entry finds its own entry
const wrong = []; for (const s of S.list) for (const nm of [s.n, ...s.syn]) { const m = S.match(nm); if (m && m.id !== s.id && S.byId(m.id).sci !== s.sci) wrong.push(`${nm}: ${s.id} → ${m.id}`); }
assert.ok(!wrong.some((x) => /crayfish/.test(x)), "crayfish names: " + wrong.filter((x) => /crayfish/.test(x)));
for (const q of ["Boesemani Rainbowfish", "Boesemani", "Melanotaenia boesemani"]) assert.strictEqual(sid(q), "boesemani-rainbowfish", q);
assert.ok(S.sources("boesemani-crayfish").sites.some((x) => /Cherax_boesemani$/.test(x.url)), "the C. boesemani page is its source");
// Baby Tears: no silent link, both plants offered
assert.strictEqual(P.match("Baby Tears"), null, "Baby Tears is ambiguous");
const r = P.search("Baby Tears", 5).map((x) => x.id);
for (const id of ["dwarf-baby-tears", "pearlweed"]) assert.ok(r.slice(0, 3).includes(id), `Baby Tears offers ${id}: ${r}`);
for (const [q, id] of [["Dwarf Baby Tears", "dwarf-baby-tears"], ["HC Cuba", "dwarf-baby-tears"], ["Hemianthus Callitrichoides", "dwarf-baby-tears"], ["Pearlweed", "pearlweed"], ["Micranthemum Glomeratum", "pearlweed"], ["Baby Tears Pearlweed", "pearlweed"]]) assert.strictEqual((P.match(q) || {}).id, id, q);
console.log("test1165 ok");

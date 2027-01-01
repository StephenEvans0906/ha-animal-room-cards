// test6986 (Corkbark breeding, Duet E18 #9): an incubator temperature between two of the guide's bands (the shipped
// leopard gecko bands 79–81, 82–85, 86–88°F) is inside the guide's range: the window spans both bands, marked About,
// never "Outside The Guide's Range". In a band, below the lowest and above the highest behave as before. The species
// whose incubation temperature sets the hatchlings' sex (leopard gecko, bearded dragon) have a note; others none.
const assert = require("assert");
const B = require("../apps/reptile/www/rbreed.js");
const inc = B.incOf({ inc: { byTemp: [{ f: [79, 81], days: [55, 65] }, { f: [82, 85], days: [45, 55] }, { f: [86, 88], days: [35, 45] }] }, unc: ["inc"] });
const w = (t) => B.hatchWindow({ laid: "2026-05-01", incF: t }, inc);
const a = w(81.5);
assert.strictEqual(a.label, "About 45–65 Days · 81.5°F Is Between 79–81°F And 82–85°F"); assert.ok(!a.outside && a.about);
assert.deepStrictEqual([a.from, a.to], ["2026-06-15", "2026-07-05"]);
assert.strictEqual(w(85.5).label, "About 35–55 Days · 85.5°F Is Between 82–85°F And 86–88°F");
assert.ok(!/Outside/.test(w(85.5).label));
assert.strictEqual(w(84).label, "About At 82–85°F: 45–55 Days", "in a band: as before");
assert.ok(/Outside The Guide's Range/.test(w(78).label) && w(78).outside, "below every band: still outside");
assert.ok(/90°F Is Outside The Guide's Range/.test(w(90).label), "above every band: still outside");
assert.strictEqual(w(null).label, "About 35–65 Days (Depends On The Temperature)");
// temperature and sex
assert.ok(/decides a leopard gecko's sex/.test(B.tsdOf("leopard-gecko")));
assert.ok(/genetic males into females/.test(B.tsdOf("bearded-dragon")));
for (const id of ["ball-python", "corn-snake", "crested-gecko", ""]) assert.strictEqual(B.tsdOf(id), "", id);
console.log("test6986 ok: between the guide's bands, and incubation temperature and sex");

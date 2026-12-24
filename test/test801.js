// Launch usability (test801): a breeder's tub sheet (shrimp persona) imports one tank per tub. "Tub" (and "Bin") is
// the Tank column, "Strain" (and "Shrimp", "Morph") the Livestock Name column; before, Tub was skipped and every row went
// into one "New Tank".
const assert = require("assert");
const I = require("../app/www/importer.js");
(async () => {
  for (const h of ["Tub", "Tub Name", "Bin"]) assert.strictEqual(I.matchHeading(h).to, "tank", `${h} → Tank`);
  for (const h of ["Strain", "Shrimp", "Morph"]) assert.strictEqual(I.matchHeading(h).to, "live", `${h} → Livestock Name`);
  const text = "Tub,Rack,Strain,Count,Gallons,Last Water Change,Notes\nB1,Rack B,Blue Dream,45,5,12/18/2026,breeding colony\nB2,Rack B,Red Cherry,30,5,12/11/2026,\n";
  const r = await I.readFile({ name: "my-shrimp.csv", text }); assert.ok(r.ok, r.error);
  const an = I.analyze(r.sheets[0]);
  const g = (name) => an.cols.find((c) => c.heading === name).guess;
  assert.strictEqual(g("Tub"), "tank"); assert.strictEqual(g("Strain"), "live"); assert.strictEqual(g("Count"), "count");
  console.log("ok test801");
})().catch((e) => { console.error(e); process.exit(1); });

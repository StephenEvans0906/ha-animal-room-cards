// D7: Corkbark's store text says "Search every animal, entry, note, prey, morph and buyer": a buyer's name finds the sale.
const path = require("path"); const REPO = process.env.REPO || "/root/w/r5wD";
const { boot, sleep } = require(path.join(REPO, "test/reptile-app-rig.js"));
const { seed, animal, entry } = require(path.join(REPO, "test/breed-rig.js"));
(async () => {
  const A = await boot(seed({ animals: [animal("Luna", { group: "snake", morph: "Pastel" })], log: [entry("sale", { id: "s1", type: "sale", what: "Hatchling", date: "2026-12-20", price: 100, buyer: "Quinn Marlow", note: "paid cash" })] }));
  for (const q of ["Quinn", "marlow", "Pastel", "paid cash", "Hatchling"]) { let r; try { r = A.R.searchResults(q); } catch (e) { r = "ERR " + e.message; } console.log(`search ${JSON.stringify(q)} → ${typeof r === "string" ? r : JSON.stringify(r).slice(0, 200)}`); }
  process.exit(0);
})();

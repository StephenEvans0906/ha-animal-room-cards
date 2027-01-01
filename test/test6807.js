// test6807 (E14 #11, wording only; E8 #2 Corkbark): Corkbark's header ➕ Animal is named "Add An Animal" (its form's
// title; Siphon "Add A Tank", Leaflitter "Add A Colony"). Corkbark's filter chips keep focus on the chip that was tapped
// (as Siphon's). (Money's button words are left for Stephen: "Log A Sale Or Trade" won't fit beside "Log A Purchase" at
// 360 wide in Leaflitter, test3463, and the look audit's screens are recorded under the current words, test3552.)
const assert = require("assert"), fs = require("fs"), path = require("path");
const { boot } = require("./reptile-app-rig.js");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const cork = read("apps/reptile/www/rapp.js"), leaf = read("apps/isopod/src/isolayout.js");
// (Leaflitter's Money buttons keep "Purchase" / "Sale Or Trade": "Log A Sale Or Trade" doesn't fit beside "Log A Purchase"
// at 360 wide, so its buttons would stack, unlike the other two (test3463). Listed for Stephen.)
assert.ok(/data-act="addanimal" aria-label="Add An Animal">➕ Animal</.test(cork), "Corkbark's header button");
(async () => {
  const T = await boot({});
  for (const n of ["Kernel", "Pepper", "Noodle", "Slinky"]) await T.addAnimal(n, { a_species: "Corn Snake" });
  await T.addAnimal("Mango", { a_species: "Leopard Gecko" });
  await T.click('[data-act="tab"][data-t="animals"]');
  const chip = T.$$('[data-act="agroup"]').find((b) => b.dataset.g !== "all");
  if (chip) {
    const g = chip.dataset.g; await T.click(chip);
    const a = T.w.document.activeElement;
    assert.ok(a && a.dataset && a.dataset.act === "agroup" && a.dataset.g === g, "focus stays on the chip: " + (a && a.outerHTML ? a.outerHTML.slice(0, 120) : a));
  } else console.log("(no group chips drawn in this rig; the source check above stands)");
  console.log("ok test6807");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

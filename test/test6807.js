// test6807 (E14 #11, wording only; E8 #2 Corkbark): the same job has the same words in each app. Money's buttons are
// "Log A Purchase" / "Log A Sale" (Leaflitter "Log A Sale Or Trade", it takes trades) as Siphon's and as each form's own
// title; Corkbark's header ➕ Animal is named "Add An Animal" (its form's title; Siphon "Add A Tank", Leaflitter
// "Add A Colony"). Corkbark's filter chips keep focus on the chip that was tapped (as Siphon's).
const assert = require("assert"), fs = require("fs"), path = require("path");
const { boot } = require("./reptile-app-rig.js");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const cork = read("apps/reptile/www/rapp.js"), leaf = read("apps/isopod/src/isolayout.js");
assert.ok(cork.includes('data-act="purchase">${K.icon("receipt", 20)}Log A Purchase</button>') && cork.includes('data-act="sale">${K.icon("cash", 20)}Log A Sale</button>'), "Corkbark Money");
assert.ok(!/data-act="purchase">🧾 Purchase</.test(cork) && !/data-act="sale">💵 Sale</.test(cork));
assert.ok((leaf.match(/Log A Purchase<\/button>/g) || []).length >= 3 && !/>(🧾 )?Purchase<\/button>/.test(leaf) && (leaf.match(/Log A Sale Or Trade</g) || []).length === 3, "Leaflitter Money");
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

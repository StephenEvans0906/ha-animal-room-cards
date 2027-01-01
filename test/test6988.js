// test6988 (Corkbark, Duet E18 #1 #8): the Animals CSV carries Hatched, Mother and Father (last, after Care Targets), and
// Import A Spreadsheet on a fresh phone reads them back: the hatch date, and each parent linked to the animal of that name
// from the same file (a father typed by name, "Outside Male", stays a name). The For Sale list names each animal's hets
// ("Het Clown" for a Hets box of "Clown", "66% Het Clown" as typed).
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, animal } = require("./breed-rig.js");
const enc = (s) => new TextEncoder().encode(s);
(async () => {
  const animals = [
    animal("Peach", { species: "Ball Python", sex: "Female", morph: "Pastel", hets: "Clown", group: "snake", stage: "adult" }),
    animal("Rex", { species: "Ball Python", sex: "Male", morph: "Mojave", hets: "Clown", group: "snake", stage: "adult" }),
    animal("Hatchling #1", { species: "Ball Python", sex: "Female", morph: "Pastel Mojave", hets: "66% Het Clown", group: "snake", stage: "baby", hatched: "2026-04-20", acquired: "2026-04-20", dam: "peach", sire: "rex", lineage: "Peach × Rex", forSale: { price: 150 } }),
    animal("Hatchling #2", { species: "Ball Python", sex: "Male", morph: "Clown", group: "snake", stage: "baby", hatched: "2026-04-20", acquired: "2026-04-20", dam: "peach", sireName: "Outside Male", forSale: { price: 90 } }),
    animal("Bowie", { species: "Ball Python", sex: "Male", morph: "Spider", hets: "Clown, Pied", group: "snake", stage: "adult", forSale: { price: 75 } }),
  ];
  const A = await boot(seed({ animals, settings: { pro: true } }), Date.parse("2026-06-01T15:00:00"));
  const csv = A.R.csvOf("animals"), lines = csv.replace(/^\uFEFF/, "").split("\r\n");
  assert.ok(/,Care Targets,Hatched,Mother,Father$/.test(lines[0]), lines[0]);
  const row = (n) => lines.find((l) => l.startsWith(n + ","));
  assert.ok(/,2026-04-20,Peach,Rex$/.test(row("Hatchling #1")), row("Hatchling #1"));
  assert.ok(/,2026-04-20,Peach,Outside Male$/.test(row("Hatchling #2")), row("Hatchling #2"));
  assert.ok(/,,,$/.test(row("Peach")), "no hatch date or parents: empty cells");
  // the For Sale list names the hets
  const sale = A.R.saleListText();
  assert.ok(/Hatchling #1 · Ball Python · Pastel Mojave · 66% Het Clown · Female · Hatched Apr 20, 2026 · \$150/.test(sale), sale);
  assert.ok(/Bowie · Ball Python · Spider · Het Clown, Het Pied · Male/.test(sale), sale);
  assert.ok(/Hatchling #2 · Ball Python · Clown · Male · Hatched/.test(sale), "no hets: nothing added: " + sale);
  // ---- a fresh phone
  const B = await boot(seed({ animals: [], settings: { pro: true } }), Date.parse("2026-06-01T15:00:00"));
  B.w.TextDecoder = TextDecoder;
  await B.R.addFileBytes("corkbark-animals.csv", enc(csv)); await sleep(30);
  const s = B.$("#sheethost").textContent;
  assert.ok(/A List Of Animals/.test(s) && !/Not Used/.test(s), s.slice(0, 400));
  await B.click('[data-act="save"]');
  for (let i = 0; i < 100 && B.R.model.animals.length < 5; i++) await sleep(20);
  assert.ok(/Imported/.test(B.toast()), B.toast());
  const by = (n) => B.R.model.animals.find((a) => a.name === n), id = (n) => by(n).id;
  const h1 = by("Hatchling #1"), h2 = by("Hatchling #2");
  assert.strictEqual(h1.hatched, "2026-04-20"); assert.strictEqual(h2.hatched, "2026-04-20");
  assert.strictEqual(h1.dam, id("Peach")); assert.strictEqual(h1.sire, id("Rex"));
  assert.strictEqual(h2.dam, id("Peach")); assert.ok(!h2.sire); assert.strictEqual(h2.sireName, "Outside Male");
  // the Family card has its links back
  const fam = B.w.ReptileBreed.family(B.R.model.animals, h1.id);
  assert.strictEqual(fam.dam && fam.dam.name, "Peach"); assert.strictEqual(fam.sire && fam.sire.name, "Rex");
  // and the same columns come out again
  const l2 = B.R.csvOf("animals").replace(/^\uFEFF/, "").split("\r\n");
  for (const n of ["Hatchling #1", "Hatchling #2", "Peach"]) assert.strictEqual(l2.find((l) => l.startsWith(n + ",")).split(",").slice(-3).join(","), row(n).split(",").slice(-3).join(","), n);
  console.log("test6988 ok: Animals CSV keeps Hatched, Mother and Father; the For Sale list names hets");
  process.exit(0);
})().catch((e) => { console.log("FAIL", (e && e.stack) || e); process.exit(1); });

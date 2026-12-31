// E15: Leaflitter's E5 morph rule (lines are by morph) against bin names keepers give one morph's bins: are two bins of
// ONE morph, both linked to the same guide entry, still one line? (sameLine, used by splits, Edit Bin, the line check)
// REPO=<checkout> node leaf-binwords.js
const path = require("path"), REPO = process.env.REPO || "/root/w/e15w";
const L = require(path.join(REPO, "app/www/isopodlogic.js"));
const g = { guide: "laevis-dairy-cow", care: { name: "Dairy Cow (Porcellio laevis)" } };
const base = "Dairy Cow";
const names = ["Dairy Cow #2", "Dairy Cows", "Dairy Cow Starter", "Dairy Cow Bin 2", "Dairy Cow Tub A", "Dairy Cow Breeders", "Dairy Cow (Line B)",
  "Dairy Cow Shelf 2", "Dairy Cow Big Tub", "Dairy Cow Main", "Dairy Cow Backup", "Dairy Cow Sale Stock", "Dairy Cow Overflow", "Dairy Cow Rack 3",
  "Dairy Cow Garage", "Dairy Cow Sterilite", "Dairy Cow Tote", "Dairy Cow Bin B", "Dairy Cow Group 2", "Dairy Cow 2.0", "Porcellio Laevis Dairy Cow", "Dairy Cow Isopods",
  "Orange Dairy Cow", "Dairy Cow Orange"];
const out = [];
for (const n of names) out.push(`${L.sameLine(L.binKey(base, g), L.binKey(n, g)) ? "same line " : "TWO LINES "} "${base}" / "${n}"` + (L.morphDiff ? `  (words: ${L.morphDiff(L.spWords(base), L.spWords(n), [...L.guideWords(g)]).join(", ") || "-"})` : ""));
console.log(`${REPO}\n` + out.join("\n"));

// test3000 (Duet R5 finding 12, blocker 3, blocker 4: Keep Lines Pure, the pure rules in app/www/isopodlogic.js).
// One Line Per Bin catches "✕", ";", "|", " or ", "AxB" in a Line box and "A / B", "Mixed Isopods", "Cubaris Mix" as bin
// names, with no false hits ("T+ Albino", Xmas, Rex, Max, Oxford, Axanthic); a sync's "(2)" is never read as a Line;
// buyCheck (Purchase, isoLog's Bought) lets in only the bin's own species / morph / line or a What naming none;
// splitNameCheck (Split Into A New Bin) never names the new bin after another species or morph; sameLine.
const assert = require("assert");
const L = require("../app/www/isopodlogic.js");

// ---------- one line per bin ----------
for (const t of ["Line A ✕ Line B", "Line A; Line B", "Line A | Line B", "Line A or Line B", "AxB", "Line A x Line B", "A/B", "Hybrid", "Mixed Lines"])
  assert.strictEqual(L.twoLines(t), true, `twoLines(${t})`);
for (const t of ["Line A", "F2", "High White", "Line 3", "Orange Cream", "Axanthic", "Xmas", "Line A2", "Rex", "Max", "Phoenix", ""])
  assert.strictEqual(L.twoLines(t), false, `one line: ${t}`);
for (const t of ["Rubber Ducky / Dairy Cow", "A / B", "Mixed Isopods", "Box Of Mixed Species", "Cubaris Mix", "Rubber Ducky; Zebra", "Dairy Cow | Zebra",
  "Dairy Cow or Zebra", "Dairy Cow ✕ Zebra", "Dairy Cow (Line A x Line B)", "Dairy Cow (Line A or Line B)", "Dairy Cow x Rubber Ducky", "Dairy Cow Hybrid"])
  assert.strictEqual(L.twoNames(t), true, `twoNames(${t})`);
for (const t of ["T+ Albino", "Colony 3 (2)", "Xmas Isopods", "Oxford Line", "Ox Bin", "Max's Bin", "Dairy Cow #2", "Magic Potion", "Rex Bin",
  "Mexican Orange", "Exo Bin", "Dairy Cow (Line B) #3", "Orange Dairy Cow"])
  assert.strictEqual(L.twoNames(t), false, `one name: ${t}`);

// ---------- a sync's "(2)" is part of the name, not a Line ----------
assert.strictEqual(L.nameLine("Colony 3 (2)"), "");
assert.strictEqual(L.speciesPart("Colony 3 (2)"), "Colony 3 (2)");
assert.strictEqual(L.nameLine("Dairy Cow (Line B) #3"), "Line B");
assert.strictEqual(L.speciesPart("Dairy Cow (Line B) #3"), "Dairy Cow");

// ---------- Purchase into a bin (buyCheck) ----------
const dc = { guide: "laevis-dairy-cow", care: { name: "Dairy Cow (Porcellio laevis)" } }, lineA = { ...dc, line: "Line A" }, f2 = { ...dc, gen: "F2" };
const bins = ["Dairy Cow #1", "Dairy Cow #2", "Rubber Ducky", "Colony 3", "Colony 3 (2)"];
const ok = (bin, d, w) => assert.deepStrictEqual(L.buyCheck(bin, d, w, bins), { ok: true }, `${w} into ${bin} is allowed`);
const no = (bin, d, w) => assert.strictEqual(L.buyCheck(bin, d, w, bins).ok, false, `${w} into ${bin} is refused`);
// the bin's own species / morph / line (case, plurals, spacing ignored), or a What that names none
for (const w of ["Dairy Cow", "dairy  cows", "DAIRY COW", "Porcellio laevis", "Starter Culture", "Culture", "Isopods", "Restock", "10 Adults", "Breeding Group",
  "Mixed Sizes", "Dairy Cow Starter Culture", "Juvies", ""]) ok("Dairy Cow #1", dc, w);
// another species, morph, genus, line or generation: refused (Stephen, 26 Dec 2026)
for (const w of ["Dairy Cow Line B", "Dairy Cow (Line B)", "Line B", "Orange Dairy Cow", "Dairy Cow F2", "Cubaris", "Panda King", "rubber duckies",
  "Rubber Ducky", "Zebra", "Magic Potion", "Porcellio scaber", "Mixed Isopods", "Dairy Cow Line A"]) no("Dairy Cow #1", dc, w);
// a Line A bin: "Line A" said (any spelling) is fine, another line or no line named with the species is refused
for (const w of ["Dairy Cow (Line A)", "Dairy Cow Line A", "dairy cow line a", "Line A", "Starter Culture", "Restock"]) ok("Dairy Cow #2", lineA, w);
for (const w of ["Dairy Cow Line B", "Dairy Cow (Line B)", "Line B", "Dairy Cow"]) no("Dairy Cow #2", lineA, w);
assert.ok(L.buyCheck("Dairy Cow #2", lineA, "Dairy Cow", bins).line, "the refusal says the bin's line");
// generation: only the bin's own
ok("Dairy Cow #1", f2, "Dairy Cow F2"); no("Dairy Cow #1", f2, "Dairy Cow F3"); no("Dairy Cow #1", dc, "Dairy Cow F2");
// another bin's name is refused, the bin's own "(2)" name is fine
no("Colony 3 (2)", {}, "Colony 3"); ok("Colony 3 (2)", {}, "Colony 3 (2)"); ok("Colony 3", {}, "Colony 3");
assert.strictEqual(L.buyCheck("Colony 3 (2)", {}, "Colony 3", bins).other, "Colony 3");
// a bin the guide doesn't know is fine with its own name only
ok("Kim", {}, "Kim"); ok("Kim", {}, "Kims"); no("Kim", {}, "Zebra"); no("Bin 7", {}, "Rubber Ducky");

// ---------- Split Into A New Bin (splitNameCheck) ----------
const sOk = (from, d, n) => assert.deepStrictEqual(L.splitNameCheck(from, d, n), { ok: true }, `${from} → new bin ${n}`);
const sNo = (from, d, n) => assert.strictEqual(L.splitNameCheck(from, d, n).ok, false, `${from} → new bin ${n} is refused`);
for (const n of ["Dairy Cow #2", "Dairy Cow F2", "Dairy Cow (Line B)", "Dairy Cow Line B", "Dairy Cow Breeders", "Colony 3", "Bin 4", "Porcellio laevis Tub 2"]) sOk("Dairy Cow", dc, n);
for (const n of ["Zebra", "Orange Dairy Cow", "Rubber Ducky", "Panda King", "Cubaris"]) sNo("Dairy Cow", dc, n);
sNo("Kim", {}, "Zebra"); sOk("Kim", {}, "Kim #2"); sOk("Kim", {}, "Kim F2");
// a bin with a Line can't make a bin named for another line
assert.strictEqual(L.splitNameCheck("Dairy Cow #2", lineA, "Dairy Cow (Line B)").line, "Line A");
sOk("Dairy Cow #2", lineA, "Dairy Cow (Line A) #3"); sOk("Dairy Cow #2", lineA, "Dairy Cow F3");

// ---------- the same species and line (sameLine) ----------
const K = L.binKey;
// (E5, Stephen: lines are by morph, never merged because two morphs share a guide entry: one guide id and names that name
// another morph are two lines; a plural, "#n" or the guide's own words are the same, test6550)
// (Duet E15 #1: only a word that names a species or morph counts, the app's guide names, given here as isoguide.js gives them;
// test6761 has the everyday names, Main / Backup / Tote, that stay one line)
L.setMorphNames(["Dairy Cow", "Orange Dairy Cow", "Zebra", "Rubber Ducky", "Porcellio laevis", "Armadillidium maculatum"]);
assert.strictEqual(L.sameLine(K("Dairy Cow", dc), K("Dairy Cow Main", { guide: "laevis-dairy-cow" })), true, "one guide id, an everyday word: one line");
assert.strictEqual(L.sameLine(K("Dairy Cow", dc), K("Zebra", { guide: "laevis-dairy-cow" })), false, "one guide id, another name: two lines");
assert.strictEqual(L.sameLine(K("Dairy Cow", dc), K("Orange Dairy Cow", { guide: "laevis-dairy-cow" })), false, "one guide id, another morph: two lines");
assert.strictEqual(L.sameLine(K("Dairy Cow", dc), K("Dairy Cows #4", { guide: "laevis-dairy-cow" })), true, "one guide id, the same morph: one line");
assert.strictEqual(L.sameLine(K("Dairy Cow", dc), K("Rubber Ducky", { guide: "cubaris-rubber-ducky" })), false);
assert.strictEqual(L.sameLine(K("Kim", {}), K("Kim #2", {})), true, "no guide: the same name base");
assert.strictEqual(L.sameLine(K("Kim", {}), K("Zebra", {})), false);
assert.strictEqual(L.sameLine(K("Zebra", {}), K("Zebra #2", { guide: "armadillidium-maculatum" })), true, "a bin without a guide species: the same name base only");
assert.strictEqual(L.sameLine(K("Dairy Cow #1", dc), K("Dairy Cow #2", lineA)), false, "a Line on one side only");
assert.strictEqual(L.sameLine(K("Dairy Cow #2", lineA), K("Dairy Cow (Line A) #3", {})), true, "the Line from the name: the same line");
assert.strictEqual(L.sameLine(K("Dairy Cow", dc), K("Zebra", {})), false, "guide on one side, different name bases");
assert.strictEqual(L.sameLine(K("Dairy Cow #2", lineA), K("Dairy Cow #3", { ...dc, line: "A" })), true, "Line A = A");
assert.strictEqual(L.sameLine(K("Colony 3", {}), K("Colony 3 (2)", {})), false, "a sync's (2) is another bin");
assert.strictEqual(L.sameLine(K("Springs", { kind: "springtail" }), K("Springs #2", {})), false, "springtail vs isopod");
console.log("test3000 ok");

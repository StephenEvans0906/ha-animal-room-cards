// test6985 (Corkbark Pro, Duet E18 #2 #3 #5 #7 #10 #4): the Genetics Calculator's rules (apps/reptile/www/rgenetics.js).
// Super forms typed as "Super Yellow Belly" / "Super Fire" / "Black Eyed Leucistic" are two copies; possible hets in the
// common spellings ("Pos Clown", "Poss Het", "Pos. Het", "Het Clown 66%", "Clown (66%)", "66 Het Clown") keep their share,
// and any share the results print ("33%", "45%", "60%") reads back as that chance; a possible het with no share is
// counted as 50% and said so. Welfare: Spider × Spider and Champagne × Champagne warn once about the two-copy quarter,
// neither can be picked as two copies, Super Cinnamon / Super Black Pastel get the kink note. Names: Diablo Blanco,
// "Super Raptor" says which gene is super isn't known. Line-bred looks (Tangerine) are said back, never a gene. Species
// synonyms (BP, Leo, Ball-Python) and not the other leopard geckos. A hatchling's hets from the pairing.
const assert = require("assert");
const G = require("../apps/reptile/www/rgenetics.js");
const clownShare = (hets, morph = "Normal") => { const r = G.readMorph("bp", morph, hets); const p = G.pair("bp", r.picks, { clown: "vis" }); assert.ok(p.ok, p.error); return p.outcomes.filter((o) => o.genes.includes("clown")).reduce((n, o) => n + o.p, 0); };
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} ≠ ${b}`);
// ---- #2: super forms are two copies
for (const [m, id] of [["Super Yellow Belly", "yellowbelly"], ["Super Fire", "fire"], ["Black Eyed Leucistic", "fire"], ["Black-Eyed Leucistic", "fire"], ["Ivory", "yellowbelly"], ["Super YB", "yellowbelly"]]) {
  const r = G.readMorph("bp", m, ""); assert.strictEqual(r.picks[id], "2", `${m}: ${JSON.stringify(r)}`); assert.deepStrictEqual(r.unknown, [], m);
}
assert.strictEqual(G.readMorph("bp", "Yellow Belly", "").picks.yellowbelly, "1"); assert.strictEqual(G.readMorph("bp", "Fire", "").picks.fire, "1");
assert.deepStrictEqual(G.pair("bp", G.readMorph("bp", "Super Fire", "").picks, {}).outcomes.map((o) => [o.name, o.pct]), [["Fire", "100%"]], "Super Fire × Normal: all Fire");
// ---- #3: possible hets, every common spelling, with the right share
for (const [h, want] of [["Pos Het Clown", 0.25], ["Possible Het Clown", 0.25], ["Poss Het Clown", 0.25], ["Pos. Het Clown", 0.25], ["Pos Clown", 0.25], ["Possible Clown", 0.25], ["PH Clown", 0.25],
  ["66% Het Clown", 1 / 3], ["66 Het Clown", 1 / 3], ["Het Clown 66%", 1 / 3], ["Het Clown (66%)", 1 / 3], ["Clown (66%)", 1 / 3], ["Clown 66%", 1 / 3], ["67% Het Clown", 1 / 3],
  ["50% Pos Het Clown", 0.25], ["100% Het Clown", 0.5], ["Het Clown", 0.5], ["Clown", 0.5],
  ["33% Possible Het Clown", 1 / 6], ["60% Possible Het Clown", 0.3], ["45% Possible Het Clown", 5 / 22]]) near(clownShare(h), want, `Hets "${h}" × Clown`);
near(clownShare("", "Pastel Het Clown 66%"), 1 / 3, "Morph Pastel Het Clown 66%");
near(clownShare("", "Pastel 66% Het Clown"), 1 / 3, "Morph Pastel 66% Het Clown");
for (const h of ["Poss Het Clown", "66 Het Clown", "Het Clown (66%)"]) assert.deepStrictEqual(G.readMorph("bp", "", h).unknown, [], `${h}: nothing left over`);
// (a share before the next gene stays with that gene)
assert.deepStrictEqual(G.readMorph("bp", "", "Het Clown, 66% Het Pied").picks, { clown: "het", piebald: "66" });
assert.deepStrictEqual(G.readMorph("bp", "", "Het Clown 66%, Het Pied").picks, { clown: "66", piebald: "het" });
// a possible het with no share: 50%, and said so
assert.ok(G.readMorph("bp", "", "Pos Clown").notes.some((n) => /Counted As 50%/.test(n)), "no share: said to count as 50%");
assert.deepStrictEqual(G.readMorph("bp", "", "66% Het Clown").notes, [], "a share given: no note");
// any printed share is a state the calculator takes, and Edit Genes' states stay as they were
assert.ok(!G.genotypes("bp", { clown: "33" }).error && !G.genotypes("bp", { clown: "45" }).error);
assert.ok(G.genotypes("bp", { clown: "0" }).error && G.genotypes("bp", { pastel: "45" }).error, "0% and a share on a non-recessive are refused");
near(G.shareOf("33"), 1 / 3, "33"); near(G.shareOf("66"), 2 / 3, "66"); near(G.shareOf("45"), 5 / 11, "45"); near(G.shareOf("60"), 0.6, "60");
assert.strictEqual(G.describe("bp", { clown: "33" }), "33% Possible Het Clown");
// every label the results print reads back as the same chance
const rt = G.pair("bp", { clown: "het" }, { clown: "66" }).outcomes.find((o) => o.hets.length).hets[0];
assert.strictEqual(rt, "60% Possible Het Clown"); near(clownShare(rt), 0.3, "read back");
// ---- #5: welfare
const sp = G.pair("bp", { spider: "1" }, { spider: "1" });
assert.strictEqual(sp.warns.length, 1, sp.warns.join(" / ")); assert.ok(/never been proven to hatch/.test(sp.warns[0]) && /wobble/.test(sp.warns[0]), sp.warns[0]);
assert.ok(G.pair("bp", { spider: "1" }, {}).warns.some((w) => /wobble/.test(w)), "one Spider: the wobble");
const ch = G.pair("bp", { champagne: "1" }, { champagne: "1" });
assert.strictEqual(ch.warns.length, 1, ch.warns.join(" / ")); assert.ok(/super Champagne, which is reported not to survive/.test(ch.warns[0]));
assert.ok(/wobble/.test(G.pair("bp", { champagne: "1" }, {}).warns[0]), "one Champagne: the wobble");
for (const id of ["champagne", "spider"]) {
  assert.ok(/Pick Has It/.test(G.genotypes("bp", { [id]: "2" }).error || ""), `${id} two copies refused`);
  assert.ok(!G.statesFor(G.geneOf("bp", id)).some(([v]) => v === "2"), `${id}: Edit Genes offers no two copies`);
}
const sc = G.readMorph("bp", "Super Champagne", ""); assert.strictEqual(sc.picks.champagne, "1"); assert.ok(sc.notes.some((n) => /reported not to survive/.test(n)), JSON.stringify(sc));
for (const [id, n] of [["cinnamon", "Super Cinnamon"], ["blackpastel", "Super Black Pastel"]]) {
  assert.ok(G.pair("bp", { [id]: "1" }, { [id]: "1" }).warns.some((w) => w.startsWith(n) && /kinks/.test(w) && /duckbill/.test(w)), n);
  assert.deepStrictEqual(G.pair("bp", { [id]: "1" }, {}).warns, [], `${n}: no note when no super can hatch`);
}
assert.strictEqual(G.statesFor(G.geneOf("bp", "pinstripe")).length, 2, "other dominants keep two copies");
// ---- #10: names
const tri = { tremper: "vis", eclipse: "vis", blizzard: "vis" };
assert.deepStrictEqual(G.pair("leo", tri, tri).outcomes.map((o) => o.name), ["Diablo Blanco"]);
assert.deepStrictEqual(G.readMorph("leo", "Diablo Blanco", "").picks, tri);
assert.deepStrictEqual(G.pair("leo", { tremper: "vis", eclipse: "vis" }, { tremper: "vis", eclipse: "vis" }).outcomes.map((o) => o.name), ["Raptor"], "Raptor stays Raptor");
const sr = G.readMorph("leo", "Super Raptor", "");
assert.deepStrictEqual(sr.unknown, []); assert.ok(sr.notes.some((n) => /Which Gene Has Two Copies/.test(n)), JSON.stringify(sr));
// ---- #6: line-bred looks are said back, never a gene
const tg = G.readMorph("leo", "Tangerine Mack Snow", "Het Tremper");
assert.deepStrictEqual(tg.line, ["Tangerine"]); assert.deepStrictEqual(tg.unknown, []); assert.deepStrictEqual(tg.picks, { macksnow: "1", tremper: "het" });
assert.deepStrictEqual(G.readMorph("leo", "SHTCT", "").line, ["SHTCT"]);
assert.deepStrictEqual(G.readMorph("leo", "Bold Stripe", "").line, ["Bold Stripe"]);
// ---- #7: the species the calculator knows, by the guide's synonyms too
for (const t of ["Ball Python", "BP", "Ball-Python", "Ball Pythons", "ball-python", "Royal Python", "Python regius"]) assert.strictEqual(G.speciesOf(t), "bp", t);
for (const t of ["Leopard Gecko", "Leo", "leopard-gecko", "Common Leopard Gecko", "Eublepharis macularius"]) assert.strictEqual(G.speciesOf(t), "leo", t);
for (const t of ["Corn Snake", "East Indian Leopard Gecko east-indian-leopard-gecko", "Chinese Leopard Gecko", "Eublepharis macularius fuscus", "Crested Gecko", "Bearded Dragon", "Leopard Tortoise"]) assert.strictEqual(G.speciesOf(t), "", t);
// ---- #4: a hatchling's hets from the pairing
assert.deepStrictEqual(G.babyHets("bp", { pastel: "1", clown: "het" }, { mojave: "1", clown: "het" }), ["66% Possible Het Clown"]);
assert.deepStrictEqual(G.babyHets("bp", { clown: "vis" }, {}), ["Het Clown"]);
assert.deepStrictEqual(G.babyHets("bp", { clown: "vis" }, { clown: "vis" }), [], "every baby shows it");
assert.deepStrictEqual(G.babyHets("bp", { pastel: "1" }, { mojave: "1" }), [], "no recessives");
console.log("test6985 ok: supers, possible hets, welfare, names, line-bred, species, hatchling hets");

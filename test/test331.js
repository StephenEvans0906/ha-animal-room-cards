// Species guide matching: typos, morph and trade names, plurals, extra words; vague names suggest nothing.
const assert = require("assert");
const S = require("./species-load.js")();
const m = (q) => (S.match(q) || {}).id || null;
const cases = {
  "Neon Tetra": "neon-tetra", "neons": "neon-tetra", "Neon Tetras": "neon-tetra", "Neon Tetre": "neon-tetra", "neon  tetra!!": "neon-tetra",
  "Blue Dream": "blue-dream-shrimp", "Blue Dream Shrimp": "blue-dream-shrimp", "Cherry Shrimp": "neocaridina-shrimp", "RCS": "neocaridina-shrimp", "Yellow Shrimp": "yellow-neocaridina-shrimp", "Orange Sunkist": "orange-sunkist-shrimp", "Red Cherry": "neocaridina-shrimp",
  "Halfmoon Betta": "betta", "Betta Fish": "betta", "Female Betta": "betta", "Bettas": "betta", "Koi Betta": "betta",
  "BN Pleco": "bristlenose-pleco", "Bristlenose": "bristlenose-pleco", "Albino Bristlenose": "bristlenose-pleco",
  "Guppies": "guppy", "Mollies": "molly", "Dalmatian Molly": "molly", "Platies": "platy", "Mickey Mouse Platy": "platy",
  "Cherry Barbs": "cherry-barb", "Red Cherry Barb": "cherry-barb", "Tiger Barbs": "tiger-barb",
  "Mystery Snails": "mystery-snail", "Gold Mystery Snail": "mystery-snail", "Zebra Nerite": "nerite-snail", "Amanos": "amano-shrimp",
  "Oranda": "fancy-goldfish", "Oranda Goldfish": "fancy-goldfish", "Black Moor": "fancy-goldfish",
  "Kuhlis": "kuhli-loach", "Otos": "otocinclus", "SAE": "siamese-algae-eater", "GBR": "german-blue-ram", "Rams": "german-blue-ram",
  "Panda Corydoras": "panda-cory", "Corydras Panda": "panda-cory", "Pygmy Corydoras": "pygmy-cory", "Red Neon": "cardinal-tetra", "Cardinals": "cardinal-tetra", "Rams Horn": "ramshorn-snail", "Nerite": "nerite-snail", "Green Neon": "green-neon-tetra",
  "Ember Tetras": "ember-tetra", "Rummynose": "rummy-nose-tetra", "White Clouds": "white-cloud-mountain-minnow", "Kribs": "kribensis",
  "Clownfish": "ocellaris-clownfish", "Hippo Tang": "blue-tang", "Flame Angel": "flame-angelfish", "Yellow Lab": "yellow-lab",
  "ADF": "african-dwarf-frog", "Axolotls": "axolotl", "Paracheirodon innesi": "neon-tetra", "Blue Crayfish": "electric-blue-crayfish",
};
const bad = Object.entries(cases).filter(([q, id]) => m(q) !== id).map(([q, id]) => `${q}: ${m(q)} (want ${id})`);
assert.deepStrictEqual(bad, [], "matches:\n" + bad.join("\n"));
// vague or not a species: no suggestion
for (const q of ["Tetra", "Shrimp", "Snails", "Cory Cats", "Blue", "Tiger", "Electric Blue", "Blue Shrimp", "Java Fern", "Plants", "", "   ", "Yellow Gourami Shrimp", "Mbuna"]) assert.strictEqual(m(q), null, `"${q}" suggests nothing (got ${m(q)})`);
// a nickname in brackets isn't part of the name; a one-word name ("Bichir") with a word no species has is never the match
assert.strictEqual(m("Neon Tetra (from Petco)"), "neon-tetra"); assert.strictEqual(m("Senegal Bichir (Bob)"), "senegal-bichir"); assert.strictEqual(m("Halfmoon Betta [Blue]"), "betta");
assert.strictEqual(m("(Bob)"), null, "only a nickname: nothing");
assert.notStrictEqual(m("Endlicher's Bichir (Linguine)"), "senegal-bichir", "Endlicher's Bichir is not the Senegal Bichir");
assert.notStrictEqual(m("Endlicher's Bichir"), "senegal-bichir");
const endl = S.list.find((x) => /endlicher/i.test(x.n)); // (once the guide has it, the nickname doesn't get in the way)
if (endl) assert.strictEqual(m("Endlicher's Bichir (Linguine)"), endl.id);
assert.ok(S.search("Endlicher's Bichir (Linguine)", 6).some((x) => /bichir/i.test(x.n)), "the picker still lists bichirs for it");
// a kind word the species doesn't have rules it out
assert.notStrictEqual(m("Yellow Gourami"), "neocaridina-shrimp", "Yellow Gourami is not the yellow shrimp");
// search lists several, best first, with the name that matched
const r = S.search("cory", 30);
assert.ok(r.length >= 5 && r.every((x) => x.g === "Fish"), "cory lists many corydoras");
const bd = S.search("rcs")[0];
assert.strictEqual(bd.id, "neocaridina-shrimp"); assert.strictEqual(bd.via, "RCS", "via says which name matched");
assert.ok(S.search("tetra", 50).length >= 15, "a kind word lists the kind");
assert.strictEqual(S.search("").length, 0, "empty search: nothing");
assert.ok(S.search("x".repeat(500)).length === 0, "long nonsense: nothing, no error");
// plurals for messages
assert.strictEqual(S.plural(S.byId("neon-tetra")), "Neon Tetras");
assert.strictEqual(S.plural(S.byId("discus")), "Discus");
assert.strictEqual(S.plural(S.byId("molly")), "Mollies");
assert.strictEqual(S.plural(S.byId("kuhli-loach")), "Kuhli Loaches");
assert.strictEqual(S.plural(S.byId("neocaridina-shrimp")), "Cherry Shrimp");
assert.strictEqual(S.plural(S.byId("otocinclus")), "Otocinclus");
// fast enough to run on every keystroke (300 typed names well under a second)
const t0 = Date.now(); for (let i = 0; i < 300; i++) S.match(["neon tetras", "blue dream shrimp", "bristlenos pleco"][i % 3] + " q" + i.toString(36).replace(/\d/g, "z")); // (each different: no cache)
assert.ok(Date.now() - t0 < 3000, `300 matches in ${Date.now() - t0} ms`);
console.log("test331 ok");

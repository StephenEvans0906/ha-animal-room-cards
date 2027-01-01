// corkpro 3, Corkbark Pro: the Genetics Calculator's math (apps/reptile/www/rgenetics.js) against pairings with known odds:
// recessives (visual, het, 66% / 50% possible het), incomplete-dominant super forms, dominant genes, the BEL complex
// (two genes at one locus), several genes together, named combinations, the leopard gecko's three albino strains, the
// welfare notes, and reading an animal's Morph / Hets text. Every pairing's shares add up to 100%.
const assert = require("assert");
const G = require("../apps/reptile/www/rgenetics.js");
const odds = (sp, d, s) => { const r = G.pair(sp, d, s); assert.ok(r.ok, r.error); const o = {}; r.outcomes.forEach((x) => { o[x.name + (x.hets.length ? ` | ${x.hets.join(", ")}` : "")] = x.pct; }); return o; };
const sum = (r) => r.outcomes.reduce((n, x) => n + x.p, 0);
// recessive
assert.deepStrictEqual(odds("bp", { clown: "het" }, { clown: "het" }), { "Normal | 66% Possible Het Clown": "75%", Clown: "25%" });
assert.deepStrictEqual(odds("bp", { clown: "vis" }, { clown: "het" }), { Clown: "50%", "Normal | Het Clown": "50%" });
assert.deepStrictEqual(odds("bp", { clown: "vis" }, {}), { "Normal | Het Clown": "100%" });
assert.deepStrictEqual(odds("bp", { clown: "vis" }, { clown: "vis" }), { Clown: "100%" });
assert.deepStrictEqual(odds("bp", { clown: "het" }, {}), { "Normal | 50% Possible Het Clown": "100%" });
// a possible-het parent counts as the chance it is het: Het × 66% Het → 1 in 6 Clown; the rest 60% possible het
assert.deepStrictEqual(odds("bp", { clown: "het" }, { clown: "66" }), { "Normal | 60% Possible Het Clown": "83.33%", Clown: "16.67%" });
assert.deepStrictEqual(odds("bp", { piebald: "vis" }, { piebald: "50" }), { "Normal | Het Piebald": "75%", Piebald: "25%" });
// incomplete dominant and super forms
assert.deepStrictEqual(odds("bp", { pastel: "1" }, {}), { Pastel: "50%", Normal: "50%" });
assert.deepStrictEqual(odds("bp", { pastel: "1" }, { pastel: "1" }), { Pastel: "50%", "Super Pastel": "25%", Normal: "25%" });
assert.deepStrictEqual(odds("bp", { pastel: "2" }, {}), { Pastel: "100%" });
assert.deepStrictEqual(odds("bp", { yellowbelly: "1" }, { yellowbelly: "1" }), { "Yellow Belly": "50%", Ivory: "25%", Normal: "25%" });
assert.deepStrictEqual(odds("bp", { fire: "1" }, { fire: "1" }), { Fire: "50%", "Black-Eyed Leucistic": "25%", Normal: "25%" });
// dominant: two copies look like one
assert.deepStrictEqual(odds("bp", { pinstripe: "1" }, {}), { Pinstripe: "50%", Normal: "50%" });
assert.deepStrictEqual(odds("bp", { pinstripe: "2" }, {}), { Pinstripe: "100%" });
// the BEL complex: one locus, two genes make a Blue-Eyed Leucistic
assert.deepStrictEqual(odds("bp", { mojave: "1" }, { lesser: "1" }), { Mojave: "25%", Lesser: "25%", "Mojave Lesser (Blue-Eyed Leucistic)": "25%", Normal: "25%" });
assert.deepStrictEqual(odds("bp", { lesser: "1" }, { lesser: "1" }), { Lesser: "50%", "Super Lesser (Blue-Eyed Leucistic)": "25%", Normal: "25%" });
assert.deepStrictEqual(odds("bp", { mojave: "1", lesser: "1" }, {}), { Mojave: "50%", Lesser: "50%" }, "a Mojave Lesser passes one or the other, never both");
assert.deepStrictEqual(odds("bp", { phantom: "1" }, { mojave: "1" }), { Phantom: "25%", Mojave: "25%", "Purple Passion": "25%", Normal: "25%" });
assert.ok(!G.pair("bp", { mojave: "1", lesser: "1", butter: "1" }, {}).ok, "three BEL genes on one snake are refused");
assert.strictEqual(G.pair("bp", { mojave: "2", butter: "1" }, {}).error, "Female: One Animal Can Carry Only Two BEL Complex Genes (Mojave, Lesser, Butter, Russo, Phantom)");
// several genes at once: Pastel Het Clown × Mojave Het Clown, 16ths
const ph = odds("bp", { pastel: "1", clown: "het" }, { mojave: "1", clown: "het" });
assert.deepStrictEqual(ph, { "Normal | 66% Possible Het Clown": "18.75%", "Pastel | 66% Possible Het Clown": "18.75%", "Mojave | 66% Possible Het Clown": "18.75%", "Pastel Mojave | 66% Possible Het Clown": "18.75%", Clown: "6.25%", "Pastel Clown": "6.25%", "Mojave Clown": "6.25%", "Pastel Mojave Clown": "6.25%" });
const r16 = G.pair("bp", { pastel: "1", clown: "het" }, { mojave: "1", clown: "het" });
assert.strictEqual(r16.outcomes.find((o) => o.name === "Pastel Mojave Clown").oneIn, "1 In 16");
assert.strictEqual(r16.outcomes.find((o) => o.name === "Pastel Mojave").oneIn, "3 In 16");
// three genes: Albino Het Piebald × Het Albino Piebald → 1/4 each of the four looks
const ap = G.pair("bp", { albino: "vis", piebald: "het" }, { albino: "het", piebald: "vis" });
assert.deepStrictEqual(ap.outcomes.map((o) => [o.name, o.pct]).sort(), [["Albino Piebald", "25%"], ["Albino", "25%"], ["Normal", "25%"], ["Piebald", "25%"]]);
assert.deepStrictEqual(ap.outcomes.find((o) => o.name === "Normal").hets, ["Het Albino", "Het Piebald"]);
// named combinations
assert.deepStrictEqual(odds("bp", { spider: "1", pastel: "1" }, { pastel: "1" }), { Bumblebee: "25%", Pastel: "25%", "Killer Bee": "12.5%", Normal: "12.5%", Spider: "12.5%", "Super Pastel": "12.5%" });
assert.deepStrictEqual(odds("bp", { albino: "vis", axanthic: "vis" }, { albino: "vis", axanthic: "vis" }), { Snow: "100%" });
assert.strictEqual(G.pair("bp", { albino: "vis", axanthic: "vis" }, { albino: "vis", axanthic: "vis" }).outcomes[0].from, "Albino + Axanthic");
assert.deepStrictEqual(odds("bp", { pinstripe: "2", pastel: "2" }, {}), { "Lemon Blast": "100%" });
// leopard geckos
assert.deepStrictEqual(odds("leo", { macksnow: "1" }, { macksnow: "1" }), { "Mack Snow": "50%", "Super Snow": "25%", Normal: "25%" });
assert.deepStrictEqual(odds("leo", { tremper: "vis", eclipse: "vis" }, { tremper: "vis", eclipse: "vis" }), { Raptor: "100%" });
assert.deepStrictEqual(odds("leo", { bell: "vis", eclipse: "vis" }, { bell: "vis", eclipse: "vis" }), { Radar: "100%" });
assert.deepStrictEqual(odds("leo", { rainwater: "vis", eclipse: "vis" }, { rainwater: "vis", eclipse: "vis" }), { Typhoon: "100%" });
assert.deepStrictEqual(odds("leo", { macksnow: "2", eclipse: "vis" }, { macksnow: "2", eclipse: "vis" }), { "Total Eclipse": "100%" });
assert.deepStrictEqual(odds("leo", { bell: "vis", blizzard: "vis" }, { bell: "vis", blizzard: "vis" }), { "Blazing Blizzard": "100%" });
const strains = G.pair("leo", { tremper: "vis" }, { bell: "vis" });
assert.deepStrictEqual(odds("leo", { tremper: "vis" }, { bell: "vis" }), { "Normal | Het Tremper Albino, Het Bell Albino": "100%" }, "two albino strains don't make albinos");
assert.ok(strains.notes.some((n) => /separate genes/.test(n)), "the strains note");
assert.deepStrictEqual(odds("leo", { enigma: "1" }, {}), { Enigma: "50%", Normal: "50%" });
assert.deepStrictEqual(odds("leo", { lemonfrost: "1" }, { lemonfrost: "1" }), { "Lemon Frost": "50%", "Super Lemon Frost": "25%", Normal: "25%" });
// welfare notes
assert.ok(G.pair("bp", { spider: "1" }, {}).warns.some((w) => /wobble/.test(w)), "Spider wobble");
assert.ok(G.pair("bp", { champagne: "1" }, { champagne: "1" }).warns.some((w) => /super Champagne, which is reported not to survive/.test(w)), "Champagne × Champagne");
assert.ok(G.pair("leo", { enigma: "1" }, {}).warns.some((w) => /Enigma Syndrome/.test(w)), "Enigma Syndrome");
assert.ok(G.pair("leo", { lemonfrost: "1" }, {}).warns.some((w) => /tumors \(iridophoroma\)/.test(w)), "Lemon Frost tumors");
assert.ok(G.pair("bp", { butter: "1" }, { butter: "1" }).notes.some((n) => /Blue-Eyed Leucistic/.test(n)), "Super Butter is a BEL");
assert.ok(G.pair("bp", { banana: "1" }, {}).notes.some((n) => /sex-linked/.test(n)), "Banana is sex-linked");
// every pairing adds up to 100%
const rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const sp of ["bp", "leo"]) {
  const rand = rnd(sp === "bp" ? 7 : 11);
  for (let i = 0; i < 40; i++) {
    const pick = () => { const o = {}; G.SPECIES[sp].genes.forEach((g) => { if (g.locus === "bel") return; if (rand() < 0.22) { const s = G.statesFor(g); o[g.id] = s[Math.floor(rand() * s.length)][0]; } }); return o; };
    const r = G.pair(sp, pick(), pick());
    assert.ok(r.ok && Math.abs(sum(r) - 1) < 1e-9, `${sp} sums to 100%`);
  }
}
// the gene lists: no repeats, each with a known inheritance
for (const sp of ["bp", "leo"]) {
  const ids = G.SPECIES[sp].genes.map((g) => g.id), names = G.SPECIES[sp].genes.map((g) => g.name);
  assert.strictEqual(new Set(ids).size, ids.length); assert.strictEqual(new Set(names).size, names.length);
  G.SPECIES[sp].genes.forEach((g) => assert.ok(["rec", "inc", "dom"].includes(g.type), g.id));
}
// the species from an animal's species text
assert.strictEqual(G.speciesOf("Ball Python"), "bp"); assert.strictEqual(G.speciesOf("Leopard Gecko"), "leo"); assert.strictEqual(G.speciesOf("Crested Gecko"), "");
// an animal's Morph and Hets read into genes, and what isn't in the list said back
const rm = (...x) => { const r = G.readMorph(...x); return { picks: r.picks, unknown: r.unknown }; }; // (notes and line: test6985)
assert.deepStrictEqual(rm("bp", "Pastel Mojave", "Het Clown, 66% Albino"), { picks: { pastel: "1", mojave: "1", clown: "het", albino: "66" }, unknown: [] });
assert.deepStrictEqual(rm("bp", "Super Pastel Lesser", "het pied, 66% het hypo, ph clown"), { picks: { pastel: "2", lesser: "1", piebald: "het", hypo: "66", clown: "50" }, unknown: [] });
assert.deepStrictEqual(rm("bp", "Bumblebee Orange Dream", "pos het pied"), { picks: { spider: "1", pastel: "1", piebald: "50" }, unknown: ["Orange Dream"] });
assert.deepStrictEqual(rm("bp", "Ivory", "Clown"), { picks: { yellowbelly: "2", clown: "het" }, unknown: [] });
assert.deepStrictEqual(rm("leo", "Raptor", "50% het blizzard, Marble Eye"), { picks: { tremper: "vis", eclipse: "vis", blizzard: "50", marbleeye: "het" }, unknown: [] });
assert.deepStrictEqual(rm("leo", "Super Snow Tremper Albino", ""), { picks: { macksnow: "2", tremper: "vis" }, unknown: [] });
assert.deepStrictEqual(rm("bp", "Normal", ""), { picks: {}, unknown: [] });
assert.strictEqual(G.describe("bp", { pastel: "2", clown: "66", mojave: "1" }), "Super Pastel Mojave 66% Possible Het Clown");
console.log("test5762 ok: genetics odds for known pairings");

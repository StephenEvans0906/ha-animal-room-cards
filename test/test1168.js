// test1168: brood and hatch times for the Siphon Breeding view (species-guide-v2.md "Brood And Hatch Times"): `brood` is
// [min, max] whole days with broodTyp inside it, entries with one source (or sources that disagree) carry broodAbout, every
// firm figure rests on two sites, and the Breeding view reads them (Hatch Around for a firm figure, About otherwise).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const S = require("./species-load.js")();
const B = S.list.filter((s) => "brood" in s);
assert.ok(B.length >= 30, `30+ species with brood times (${B.length})`);
const sites = (s) => new Set(s.src.map((k) => k.split(":")[0])).size;
for (const s of B) {
  const at = s.id + ": ";
  assert.ok(Array.isArray(s.brood) && s.brood.length === 2 && s.brood.every((x) => Number.isInteger(x) && x >= 1 && x <= 90) && s.brood[0] <= s.brood[1], at + "brood " + s.brood);
  assert.ok(Number.isInteger(s.broodTyp) && s.broodTyp >= s.brood[0] && s.broodTyp <= s.brood[1], at + "broodTyp inside");
  assert.ok(!("broodAbout" in s) || s.broodAbout === true, at + "broodAbout is true or absent");
  if (!s.broodAbout) assert.ok(sites(s) >= 2, at + "a firm figure has two sites");
}
for (const s of S.list) if (!("brood" in s)) assert.ok(!("broodTyp" in s) && !("broodAbout" in s), s.id + ": no stray brood fields");
// what keepers expect, roughly
const b = (id) => S.byId(id).brood;
assert.ok(b("guppy")[0] >= 21 && b("guppy")[1] <= 45, "guppy gestation about a month");
assert.ok(b("betta")[1] <= 3 && b("angelfish")[1] <= 5 && b("bristlenose-pleco")[1] <= 10, "egg-layers hatch in days");
assert.ok(b("neocaridina-shrimp")[1] <= 35 && S.byId("neocaridina-shrimp").broodAbout, "cherry shrimp: weeks, About (sources disagree)");
assert.deepStrictEqual(S.list.filter((s) => s.sci === "Neocaridina davidi").map((s) => JSON.stringify(s.brood)).filter((x, i, a) => a.indexOf(x) === i), [JSON.stringify(b("neocaridina-shrimp"))], "color lines share it");
assert.ok(!("brood" in S.byId("amano-shrimp")) && !("brood" in S.byId("nerite-snail")), "no hatch figure for Amano and nerite (larvae need brackish water)");
// the report lists each one
const rep = fs.readFileSync(path.join(__dirname, "../docs/launch/species-guide-v2.md"), "utf8").split("## Brood And Hatch Times")[1];
assert.ok(rep && /brackish/.test(rep), "report section");
for (const s of B.filter((x) => x.sci !== "Neocaridina davidi" || x.id === "neocaridina-shrimp")) assert.ok(rep.includes("`" + s.id + "`"), "report lists " + s.id);
// the Breeding view reads it: a firm figure is "Around", an About one is "About"
global.window.ARC = global.window.ARC || {};
require("../app/www/breeding.js");
const BR = global.window.ARC.BREED;
const g = BR.broodOf(S.byId("guppy")), n = BR.broodOf(S.byId("neocaridina-shrimp"));
assert.deepStrictEqual(g, { min: b("guppy")[0], max: b("guppy")[1], typ: S.byId("guppy").broodTyp, guide: true });
assert.strictEqual(n.about, true, "About for a one-source or disputed figure");
console.log(`test1168 ok (${B.length} species with brood times, ${B.filter((s) => !s.broodAbout).length} firm)`);

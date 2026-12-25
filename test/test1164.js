// test1164: Species Guide v2.1 (docs/launch/species-guide-v2.md, "v2.1: Second Sources"): provenance on every entry, every
// entry the v2.1 pass firmed rests on two distinct sites (two src keys from different sites), the sources doc lists each page and
// no longer calls those entries approximate, and Stephen's shrimp and snails keep two sites.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const S = require("./species-load.js")();
const sites = (s) => new Set(s.src.map((k) => k.split(":")[0])).size;
for (const s of S.list) {
  assert.ok(Array.isArray(s.src) && s.src.length && s.checked === "2026-12", `provenance ${s.id}`);
  assert.ok(s.unc.every((k) => s[k] != null), `unc names fields it has ${s.id}`);
}
const rep = fs.readFileSync(path.join(__dirname, "../docs/launch/species-guide-v2.md"), "utf8");
const sec = rep.split("## v2.1: Second Sources")[1];
assert.ok(sec, "v2.1 section in the report");
const list = (h) => { const m = sec.split(`### ${h}`)[1]; assert.ok(m, `### ${h}`); return [...m.split("\n### ")[0].matchAll(/`([a-z0-9-]+)`/g)].map((x) => x[1]); };
const firmed = list("Firmed In v2.1");
assert.ok(firmed.length >= 1, "some entries firmed");
const doc = fs.readFileSync(path.join(__dirname, "../docs/launch/species-guide-sources.md"), "utf8").split("\n");
for (const id of firmed) {
  const s = S.byId(id);
  assert.ok(s, `firmed id exists ${id}`);
  assert.ok(s.src.length >= 2 && sites(s) >= 2, `firmed ${id} has 2 src keys from 2 sites (${s.src})`);
  const line = doc.find((x) => x.includes(`\`${id}\`)`));
  assert.ok(line && !/\*approximate\*/.test(line), `${id}: sources doc no longer approximate`);
  for (const x of S.sources(s).sites) assert.ok(line.includes(x.url), `${id} lists ${x.url}`);
}
// the doc's still-approximate entries match the sources doc
const still = [...rep.split("### Still Approximate").pop().split("\n### ")[0].split("\n## ")[0].matchAll(/`([a-z0-9-]+)`/g)].map((x) => x[1]); // (the latest pass's list)
const marked = doc.filter((x) => x.startsWith("- **") && /\*approximate\*/.test(x)).map((x) => /`([a-z0-9-]+)`\)/.exec(x)[1]);
assert.deepStrictEqual([...still].sort(), [...marked].sort(), "still approximate list = sources doc marks");
// Stephen's animals
for (const id of ["neocaridina-shrimp", "amano-shrimp", "nerite-snail", "mystery-snail", "axolotl"]) assert.ok(sites(S.byId(id)) >= 2, `${id}: two sites`);
console.log(`test1164 ok (${firmed.length} species firmed with a second site)`);

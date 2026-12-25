// test1167: guide v2.2 (LiveAquaria, Aquasabi, Aquarium Glaser as second sources; plant-guide-v2.md and species-guide-v2.md
// "v2.2"): the new sites are in the source tables with https URLs, every entry the pass firmed rests on two sites, the sources
// docs list each new page, and Stephen's plants are two-source. Aquasabi never firms a plant's temperature or pH next to
// Flowgrow (its figures are Flowgrow's), and no firmed range is narrower than 6 °F or 1.0 pH.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const P = require("./plant-load.js")();
const S = require("./species-load.js")();
const PS = global.window.PLANT_SRC, SS = global.window.SPECIES_SOURCES;
assert.ok(PS.liveaquaria && PS.aquasabi && PS.glaser && [PS.liveaquaria, PS.aquasabi, PS.glaser].every((x) => /^https:\/\/www\.(liveaquaria\.com|aquasabi\.de|aquariumglaser\.de)\//.test(x.url)), "plant source table");
assert.ok(SS.la && SS.ag && SS.la.url === "https://www.liveaquaria.com/products/" && SS.ag.url === "https://www.aquariumglaser.de/", "species source table");
const sec = (f) => { const t = fs.readFileSync(path.join(__dirname, "../docs/launch", f), "utf8").split("\n## v2.2:")[1]; assert.ok(t, `${f}: v2.2 section`); return t; };
const ids = (t, h) => { const m = t.split(`### ${h}`)[1]; assert.ok(m, h); return [...m.split("\n### ")[0].split("\n## ")[0].matchAll(/^- `([a-z0-9-]+)`/gm)].map((x) => x[1]); };
// plants
const pt = sec("plant-guide-v2.md"), pf = ids(pt, "Firmed In v2.2");
assert.ok(pf.length >= 50, `50+ plants in v2.2 (${pf.length})`);
const pdoc = fs.readFileSync(path.join(__dirname, "../docs/launch/plant-guide-sources.md"), "utf8").split("\n");
const care = (p) => p.src.filter((k) => k !== "wiki");
for (const id of pf) {
  const p = P.byId(id); assert.ok(p, id);
  assert.ok(care(p).length >= 2, `${id}: 2 care src keys (${p.src})`);
  const line = pdoc.find((x) => x.startsWith(`- ${id}:`));
  for (const k of p.src.filter((k) => ["liveaquaria", "aquasabi"].includes(k))) assert.ok(line.includes(`https://${new URL(PS[k].url).host}/`), `${id} lists its ${k} page`);
  const row = new RegExp("^- `" + id + "`: ([^(\\n]*)", "m").exec(pt)[1], fm = /firm ([a-z0-9,]+)/.exec(row), firmed = fm ? fm[1].split(",") : [];
  for (const k of ["t", "ph"]) if (firmed.includes(k)) {
    assert.ok(!p.unc.includes(k) && p[k][1] - p[k][0] >= (k === "t" ? 6 : 1), `${id}: firmed ${k} ${p[k]} is not narrow`);
    assert.ok(care(p).filter((x) => x !== "aquasabi" && x !== "flowgrow").length >= 1 || !care(p).includes("flowgrow"), `${id}: ${k} not firmed on Aquasabi + Flowgrow alone`);
  }
}
for (const id of ["dwarf-sagittaria", "java-fern", "anubias-nana", "anubias-glabra", "anubias-coffeefolia", "anubias-petite", "cryptocoryne-wendtii"]) { const p = P.byId(id); assert.ok(!p.approx && !p.unc.length && care(p).length >= 2, `${id}: every field two-source`); }
assert.ok(P.byId("anubias-nangi").approx, "Nangi stays approximate (Flowgrow is its only temperature and pH source)");
// species
const st = sec("species-guide-v2.md"), sf = ids(st, "Firmed In v2.2");
assert.ok(sf.length >= 20, `20+ species in v2.2 (${sf.length})`);
const sdoc = fs.readFileSync(path.join(__dirname, "../docs/launch/species-guide-sources.md"), "utf8").split("\n");
for (const id of sf) {
  const s = S.byId(id); assert.ok(s, id);
  assert.ok(new Set(s.src.map((k) => k.split(":")[0])).size >= 2, `${id}: 2 sites`);
  const line = sdoc.find((x) => x.includes(`\`${id}\`)`));
  for (const x of S.sources(s).sites) assert.ok(line.includes(x.url), `${id} lists ${x.url}`);
  assert.ok(!/\*approximate\*/.test(line), `${id}: no longer approximate`);
}
assert.ok(S.sources("whiptail-catfish").line.includes("LiveAquaria"), "the care card names LiveAquaria");
assert.ok(S.sources("acei-cichlid").line.includes("Aquarium Glaser"), "the care card names Aquarium Glaser");
console.log(`test1167 ok (${pf.length} plants, ${sf.length} species in v2.2)`);

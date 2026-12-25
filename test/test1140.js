// test1140: species guide v2 (docs/launch/species-guide-v2.md): 700+ entries, every one checked against the pages in its src,
// old ids all kept, names unique, ranges sane, old scientific names, L-numbers and trade names still find the species, and the
// care card says where its values come from ("Sources: … · Checked Dec 2026").
const assert = require("assert");
const S = require("./species-load.js")();
const L = S.list, T = global.window.SPECIES_SOURCES;
assert.ok(L.length >= 700, `700+ species (${L.length})`);
// every old id is still there (tanks link to species by id)
const old = require("./fixtures/species-v1-ids.json");
assert.deepStrictEqual(old.filter((id) => !S.byId(id)), [], "old ids kept");
// provenance on every entry: known sites, real page keys, the month checked
assert.ok(T && ["sf", "fb", "wp", "ac", "la", "ag"].every((k) => T[k] && T[k].name && /^https:\/\//.test(T[k].url)), "the sources table");
const noSrc = [], badSrc = [];
for (const s of L) {
  if (!Array.isArray(s.src) || !s.src.length) { noSrc.push(s.id); continue; }
  for (const k of s.src) if (!/^(sf|fb|wp|ac|la|ag):[^\s:]+$/.test(k)) badSrc.push(`${s.id}: ${k}`);
  assert.strictEqual(s.checked, "2026-12", s.id + ": checked Dec 2026");
  const src = S.sources(s);
  assert.ok(src && src.sites.length === s.src.length && /^Sources: [A-Z].* · Checked Dec 2026$/.test(src.line), s.id + ": " + (src && src.line));
  assert.ok(src.sites.every((x) => /^https:\/\/(www\.seriouslyfish\.com|www\.fishbase\.se|en\.wikipedia\.org|www\.aquariumcoop\.com|www\.liveaquaria\.com|www\.aquariumglaser\.de)\//.test(x.url)), s.id + ": source URLs");
}
assert.deepStrictEqual(noSrc, [], "every entry has a source");
assert.deepStrictEqual(badSrc, [], "source keys are site:page");
assert.strictEqual(S.sources("neon-tetra").sites[0].url.startsWith("https://www.seriouslyfish.com/species/"), true);
assert.strictEqual(S.sources("no-such-species"), null);
// sane values (beyond test330's shape checks): standard units, groups that fit the water
for (const s of L) {
  const at = s.id + ": ";
  assert.ok(s.t[0] >= 39 && s.t[1] <= 95 && s.t[1] - s.t[0] >= 2, at + "°F range " + s.t);
  assert.ok(s.ph[1] - s.ph[0] >= 0.3, at + "pH range");
  if (s.w === "salt") assert.ok(s.sg[0] >= 1.015 && s.ph[0] >= 7.5, at + "reef water");
  if (s.g !== "Fish" && s.g !== "Amphibian") assert.ok(s.sz <= 24, at + "invertebrate size");
  assert.ok(s.tank >= s.sz * 0.9 || s.g !== "Fish", at + `a ${s.sz} in fish in ${s.tank} gal`);
  assert.ok(s.unc.every((k) => s[k] != null), at + "unc names fields it has");
}
// Stephen's animals (CLAUDE.md, the brief): coldwater axolotl, betta, Linguini's species, cherry and Amano shrimp
const ax = S.byId("axolotl");
assert.ok(ax.t[0] >= 55 && ax.t[1] <= 70 && /heat/i.test(ax.note) && ax.g === "Amphibian", "axolotl: coldwater, no tropical heater");
assert.ok(S.byId("betta").t[0] >= 75 && S.byId("betta").lf, "betta: warm, long fins");
assert.strictEqual(S.match("Endlicher's Bichir (Linguini)").id, "endlichers-bichir");
assert.ok(/endlicherii/.test(S.byId("endlichers-bichir").sci) && S.byId("endlichers-bichir").syn.includes("Polypterus endlicheri"), "bichir: valid name, old spelling kept");
assert.strictEqual(S.byId("neocaridina-shrimp").sci, "Neocaridina davidi");
assert.strictEqual(S.byId("amano-shrimp").sci, "Caridina multidentata");
// search still finds species by old scientific names, L/C numbers and trade names
const m = (q) => (S.match(q) || {}).id || null;
const cases = {
  "Hyphessobrycon eques": "serpae-tetra", "Megalamphodus eques": "serpae-tetra", "Hemigrammus bleheri": "rummy-nose-tetra", "Moenkhausia sanctaefilomenae": "red-eye-tetra",
  "Corydoras panda": "panda-cory", "Hoplisoma panda": "panda-cory", "Corydoras aeneus": "bronze-cory", "Corydoras pygmaeus": "pygmy-cory", "Hemichromis bimaculatus": "jewel-cichlid",
  "Premnas biaculeatus": "maroon-clownfish", "Polypterus endlicheri": "endlichers-bichir", "Palaemonetes paludosus": "ghost-shrimp", "Parambassis ranga": "indian-glassfish",
  "Glossolepis incisus": "red-rainbowfish", "Centropyge loricula": "flame-angelfish",
  "L333": "king-tiger-pleco", "L046": "zebra-pleco", "L134": "leopard-frog-pleco", "L183": "starlight-pleco", "CW010": "gold-laser-cory",
  "Blue Dream": "blue-dream-shrimp", "Red Cherry": "neocaridina-shrimp", "Cherry Shrimp": "neocaridina-shrimp", "Taiwan Bee": "taiwan-bee-shrimp", "King Kong Shrimp": "taiwan-bee-shrimp",
  "Tangerine Tiger": "tangerine-tiger-shrimp", "OEBT": "blue-tiger-shrimp", "Black Kuhli": "black-kuhli-loach", "Three Stripe Cory": "three-stripe-cory",
  "Gardneri": "gardneri-killifish", "Demasoni": "demasoni-cichlid", "Sparkling Gourami": "sparkling-gourami", "Scarlet Badis": "scarlet-badis", "Nerite": "nerite-snail",
};
const miss = Object.entries(cases).filter(([q, id]) => m(q) !== id).map(([q, id]) => `${q}: ${m(q)} (want ${id})`);
assert.deepStrictEqual(miss, [], "aliases:\n" + miss.join("\n"));
// a moved scientific name is kept as a synonym on its own entry
for (const [id, was] of [["serpae-tetra", "Hyphessobrycon eques"], ["panda-cory", "Corydoras panda"], ["jewel-cichlid", "Hemichromis bimaculatus"]]) assert.ok(S.byId(id).syn.includes(was) && S.byId(id).sci !== was, `${id}: old name ${was} kept as a synonym`);
// the care card shows the sources line (the Fish Room card, as test334 opens it)
(async () => {
  const { boot, rec, tick, txt } = require("./species-boot.js");
  const h = await boot({ tanks: [rec("Community", { id: "t1", name: "Community", group: "Fish", wcDays: 0, volume: 20, volumeUnit: "gal", livestock: [{ name: "Neons", count: 8, species: "neon-tetra" }] })] });
  await h.open("Community");
  h.q("[data-spinfo]").click(); await tick();
  const line = txt(h.q(".spcard .spsrc"));
  assert.strictEqual(line, "Sources: Seriously Fish, FishBase, Wikipedia · Checked Dec 2026", line);
  console.log(`test1140 ok (${L.length} species, every one with sources)`);
})().catch((e) => { console.error(e); process.exit(1); });

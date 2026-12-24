// Species guide: marine angelfish names never suggest the freshwater angelfish, and the tank's water steers matches
// (a saltwater tank prefers marine species, a freshwater tank freshwater ones).
const assert = require("assert");
const S = require("./species-load.js")();
const m = (q, w) => (S.match(q, w ? { w } : undefined) || {}).id || null;
for (const q of ["Koran Angel", "Emperor Angel", "Queen Angel", "French Angel", "Lemonpeel Angel", "Bicolor Angel", "Potter's Angel", "Majestic Angelfish", "Rock Beauty Angel", "Cherub Angel", "Regal Angel", "Keyhole Angel", "Blueface Angel", "Pygmy Angel", "Marine Angel"])
  assert.ok(!["angelfish", "altum-angelfish"].includes(m(q)) && !S.search(q, 10).some((x) => x.id === "angelfish"), `${q}: not the freshwater angelfish (${m(q)})`);
assert.strictEqual(m("Flame Angel"), "flame-angelfish"); assert.strictEqual(m("Coral Beauty"), "coral-beauty-angelfish");
for (const q of ["Angel", "Angelfish", "Koi Angel", "Platinum Angel", "Altum"]) assert.ok(["angelfish", "altum-angelfish"].includes(m(q)), `${q} is still the freshwater angelfish (${m(q)})`);
// water: a saltwater tank never gets a freshwater suggestion for an ambiguous name; a freshwater tank keeps its matches
assert.strictEqual(m("Angel", "salt"), null, "Angel in a saltwater tank: not the freshwater one");
assert.strictEqual(m("Angel", "fresh"), "angelfish");
assert.strictEqual(m("Neon", "salt"), null); assert.strictEqual(m("Neons", "fresh"), "neon-tetra");
assert.strictEqual(m("Clownfish", "salt"), "ocellaris-clownfish"); assert.strictEqual(m("Neon Goby", "salt"), "neon-goby");
assert.strictEqual(S.search("angel", 1, { w: "salt" })[0].w, "salt", "search in a saltwater tank lists marine first");
assert.strictEqual(m("Neon Tetra", "bogus"), "neon-tetra", "an unknown water is no preference");
// the card: a saltwater tank (Water Preset Saltwater) doesn't offer the freshwater angelfish; a freshwater one does
(async () => {
  const { boot, rec, tick, txt } = require("./species-boot.js");
  const tk = (id, name, extra, angel = "Majestic Angel") => rec(name, { id, name, group: "Fish", wcDays: 0, livestock: [{ name: "Angel", count: 1 }, { name: angel, count: 1 }], ...extra });
  const h = await boot({ tanks: [tk("r1", "Reef 40", { waterPreset: "marine" }, "Koran Angel"), tk("f1", "Living Room 55", {})] });
  await h.open("Reef 40");
  assert.strictEqual(txt(h.$("spreview")), "🔎 Is Koran Angel Koran Angelfish?", "reef: only the marine angel is offered, not Angel as the freshwater one");
  await h.close(); await h.open("Living Room 55");
  assert.strictEqual(txt(h.$("spreview")), "🔎 Is Angel Angelfish?", "fresh: only Angel matches, not the marine angel");
  // Edit Tank: choosing Saltwater in the form changes the offer at once
  await h.close(); await h.open("Living Room 55"); h.$("editbtn").click(); await tick();
  const row = () => h.qa('#rows_ls .erow[data-row="ls"]').find((r) => r.querySelector(".r-name").value === "Angel");
  assert.ok(txt(row().querySelector(".spline")).includes("Link To Angelfish?"));
  h.set("ed_waterPreset", "marine", "change"); await tick(); h.set(row().querySelector(".r-name"), "Angel"); await tick();
  assert.ok(!txt(row().querySelector(".spline")).includes("Link To Angelfish?"), "after Saltwater: not offered: " + txt(row().querySelector(".spline")));
  // the public search takes the water too
  assert.strictEqual(h.card.speciesSearch("angel", 1, { w: "salt" })[0].w, "salt");
  console.log("test337 ok");
})().catch((e) => { console.error(e); process.exit(1); });

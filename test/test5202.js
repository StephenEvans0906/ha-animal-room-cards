// Your Own Species with the guide loaded on first use (test5202): ownspecies.js starts before the guide's data is in, so it
// must not load this phone's species on their own (that would make the guide look loaded with none of the built-ins and
// stop the fetch); they join the built-ins when the data arrives ("speciesready"), and both are found.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js", "app/www/planner.js", "app/www/ownspecies.js"];
const until = async (h, f, ms = 4000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) return false; await h.tick(25); } return true; };
(async () => {
  const mine = { id: "my-qwerty", n: "Qwerty Glimmerfish", sci: "Qwertyus glimmer", g: "Fish", made: 1000, updated: 1000, own: true };
  const h = await boot({ lazySpecies: { delay: 400 }, extra: EXTRA, before: (w) => { w.localStorage.setItem("fishroom/species.own", JSON.stringify({ v: 1, list: [mine] })); } });
  const S = h.w.SpeciesData;
  assert.strictEqual(h.w.SPECIES_DATA, undefined, "no guide data at start");
  assert.ok(!S.byId("my-qwerty") || !S.loaded, "this phone's species alone don't count as the guide being in");
  S.need();
  assert.ok(await until(h, () => S.loaded), "the guide arrived");
  assert.ok(await until(h, () => !!S.byId("my-qwerty")), "this phone's species joined the guide");
  assert.ok(S.list.length > 700, `the built-ins are there too (${S.list.length})`);
  assert.ok(S.list.some((s) => /neon tetra/i.test(s.n)), "a built-in is found");
  assert.strictEqual(S.list.filter((s) => s.id === "my-qwerty").length, 1, "listed once");
  console.log("test5202 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

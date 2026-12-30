// Conservative tankmates (test5939; s-betta, Dec 30 2026: a betta's Good Tankmates were Kribensis, Lionhead Cichlid,
// Marbled Headstander and Armoured Stickleback, even opened from her 5 gal tank). A long-finned species is offered only
// peaceful tankmates no more than half again its size, never a nipper, a sparring or territorial species or a killifish,
// and no one offers it to a species that isn't; a species that fights its own kind (a betta, labyrinth fish) never gets
// another of that kind, a gourami included when the guide doesn't mark it (by its genus). In the guide, a species in a
// tank shows "Good Tankmates For 5 Gal": only those whose smallest tank fits; none, "best kept alone there".
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js"];
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
(async () => {
  const h = await boot({ extra: EXTRA });
  const S = h.w.SpeciesData, by = (id) => S.byId(id), T = { peaceful: 0, "semi-aggressive": 1, aggressive: 2 };
  const good = S.mates("betta", { limit: 300 }).good.map((x) => by(x.id));
  assert.ok(good.length >= 10, `some left: ${good.length}`);
  for (const o of good) {
    assert.strictEqual(o.temp, "peaceful", `${o.n}: peaceful`);
    assert.ok(!(+o.sz > 2.5 * 1.5), `${o.n}: ${o.sz} in, not much bigger`);
    assert.ok(!o.nip && !/gourami|betta|paradise|killi|lyretail|panchax/i.test(o.n), `${o.n}: no nippers, labyrinth fish or killifish`);
  }
  for (const id of ["kribensis", "lionhead-cichlid", "marbled-headstander", "honey-gourami", "sparkling-gourami", "rosy-tetra"]) assert.ok(by(id) && !good.some((o) => o.id === id), `${id} isn't a good tankmate for a betta`);
  assert.ok(good.some((o) => o.id === "harlequin-rasbora"), "harlequin rasboras still are");
  // the other way round: a kribensis doesn't offer a betta
  assert.ok(!S.mates("kribensis", { limit: 300 }).good.some((x) => x.id === "betta"));
  // a tank size: only those whose smallest tank fits
  const g20 = S.mates("betta", { limit: 300, gal: 20 }).good.map((x) => by(x.id));
  assert.ok(g20.length && g20.every((o) => !(+o.tank > 20.5)), "20 gal");
  assert.strictEqual(S.mates("betta", { limit: 300, gal: 5 }).good.length, 0, "5 gal: none");
  // other species keep a list (not only bettas changed)
  assert.ok(S.mates("neon-tetra", { limit: 8 }).good.length === 8);
  console.log("ok - a betta's tankmates are peaceful, small and not its rivals");
  // in the guide, from a 5 gal betta tank
  ok(await h.send("fish_tank_update", { add: true, tank: "Bubbles", changes: { group: "Fish", volume: 5, livestock: [{ name: "Betta", count: 1, species: "betta" }] } }));
  await h.tick(150);
  await h.tap("[data-open]");
  await h.tap('[data-ttab="livestock"]');
  await h.tap('[data-spinfo="betta"]');
  await h.tap('.spcard [data-sgdopen="sp:betta"]');
  const heads = h.RA("h3.sgdh").map((x) => h.sq(x.textContent));
  assert.deepStrictEqual(heads, ["Good Tankmates For 5 Gal", "Bad Tankmates"]);
  const sec = h.RA("h3.sgdh")[0].nextElementSibling;
  assert.ok(!sec.querySelector("[data-sgdgo]"), "none listed");
  assert.strictEqual(h.sq(sec.textContent), "None in the guide pass every check for a 5 gal tank. Bettas are best kept alone there.");
  console.log("ok - the guide: Good Tankmates For 5 Gal, best kept alone");
  console.log("test5939 passed");
  process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });

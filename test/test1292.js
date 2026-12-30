// Species & Plant Guide (test1292, the app): the Tanks screen's ⋮ menu has Species & Plant Guide; it opens the guide's
// home: a search box (species and plants), Your Tanks' Species (with which tanks), Your Plants, Recently Viewed (this
// phone, fishroom/guide.recent, last 10, both kinds) and Browse (chips that wrap, a list with Show More). Empty states say
// what to do. Back steps back a page, then closes it.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js"];
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
const type = async (h, id, v) => { const q = h.R(`#${id}`); assert.ok(q, `#${id} is there`); q.value = v; q.dispatchEvent(new h.w.Event("input")); await h.tick(); };

(async () => {
  // a phone with no linked species or plants: the empty states
  const e = await boot({ extra: EXTRA });
  ok(await e.send("fish_tank_update", { add: true, tank: "Bare Tank", changes: { group: "Fish", livestock: [{ name: "Mystery Fish", count: 2 }] } }));
  await e.tick(150);
  await e.tap("#appmenu");
  const it = e.RA('.amenu [role="menuitem"]').find((b) => e.sq(b.textContent) === "Species & Plant Guide");
  assert.ok(it && it.id === "sgdopen", "menu item");
  await e.tap(it);
  assert.strictEqual(e.card()._state.modal, "spguide");
  assert.strictEqual(e.sq(e.R("#mtitle").textContent), "Species & Plant Guide");
  assert.ok(!e.R(".amenu"), "menu closed");
  const body = () => e.sq(e.R(".sgdbody").textContent);
  assert.ok(/No species linked yet\. Open a tank's Edit Tank and link its livestock to the species guide, or search above\./.test(body()), body());
  assert.ok(/No plants linked yet\. Add plants on a tank's Tank Map, then accept their care info\./.test(body()));
  assert.ok(/Species and plants you open show up here, on this phone\./.test(body()));
  assert.deepStrictEqual(e.RA("h3.sgdh").map((x) => e.sq(x.textContent)), ["Your Tanks' Species", "Your Plants", "Recently Viewed", "Browse"], "real headings");
  // search: both kinds, nothing found says so
  await type(e, "sgdq", "java fern");
  const res = e.RA("#sgdres [data-sgdgo]").map((b) => b.dataset.sgdgo);
  assert.ok(res.includes("pl:java-fern"), "plants found: " + res);
  await type(e, "sgdq", "neon");
  assert.ok(e.RA("#sgdres [data-sgdgo]").some((b) => b.dataset.sgdgo === "sp:neon-tetra"), "species found");
  await type(e, "sgdq", "zzzqqq");
  assert.ok(/Nothing in the guide matches “zzzqqq”/.test(e.sq(e.R("#sgdres").textContent)));
  await type(e, "sgdq", "");
  assert.ok(e.R("#sgdres h3"), "sections back when the box is cleared");
  assert.ok(e.R("#sgdq").closest("label") && /Search Species And Plants/.test(e.R("#sgdq").closest("label").textContent), "labelled search box");
  // Browse: chips wrap, a list with Show More
  assert.ok(/\.sgdchips \{[^}]*flex-wrap: wrap/.test(e.w.ARC.GUIDE.CSS), "chip rows wrap");
  assert.ok(/\.sgdchip \{[^}]*min-height: 48px/.test(e.w.ARC.GUIDE.CSS) && /\.sgdit \{[^}]*min-height: 56px/.test(e.w.ARC.GUIDE.CSS), "48px tap targets");
  await e.tap('[data-sgdbr="sp-fresh"]');
  assert.strictEqual(e.R('[data-sgdbr="sp-fresh"]').getAttribute("aria-pressed"), "true");
  const n0 = e.RA(".sgdbody [data-sgdgo]").length;
  assert.strictEqual(n0, 40, "40 at a time");
  assert.ok(/\d+ In The Guide/.test(body()));
  await e.tap("#sgdmore");
  assert.strictEqual(e.RA(".sgdbody [data-sgdgo]").length, 80, "Show More");
  await e.tap('[data-sgdbr="pl-epiphyte"]');
  assert.ok(e.RA(".sgdbody [data-sgdgo]").every((b) => b.dataset.sgdgo.startsWith("pl:")), "plant type list");
  // (the list is A to Z, 40 at a time: with 200+ epiphytes, Show More until Java Fern is there)
  for (let i = 0; i < 20 && !e.R('[data-sgdgo="pl:java-fern"]') && e.R("#sgdmore"); i++) await e.tap("#sgdmore");
  assert.ok(e.R('[data-sgdgo="pl:java-fern"]'), "java fern among the epiphytes");
  // open a plant from the list: its page, then Back to the home (the browse kept)
  await e.tap('[data-sgdgo="pl:java-fern"]');
  assert.strictEqual(e.sq(e.R("#mtitle").textContent), "Java Fern");
  assert.ok(e.R(".pgcard"), "the plant's care card");
  assert.ok(!e.R(".sgdbody [data-sgdopen]"), "no Open In Guide inside the guide");
  assert.ok(!/Change it in ✏️ Edit/.test(body()), "no edit hint inside the guide");
  assert.strictEqual(await e.back(), true);
  assert.strictEqual(e.sq(e.R("#mtitle").textContent), "Species & Plant Guide");
  assert.strictEqual(e.R('[data-sgdbr="pl-epiphyte"]').getAttribute("aria-pressed"), "true", "the browse kept");
  assert.deepStrictEqual(JSON.parse(e.w.localStorage.getItem("fishroom/guide.recent")), ["pl:java-fern"]);
  assert.ok(e.R('#sgdres [data-sgdgo="pl:java-fern"]'), "Recently Viewed lists it");
  // last 10, newest first, both kinds; an unknown id is skipped
  const ids = ["neon-tetra", "betta", "guppy", "oscar", "angelfish", "discus", "bronze-cory", "tiger-barb", "cardinal-tetra", "ember-tetra", "otocinclus"];
  for (const id of ids) { await type(e, "sgdq", id.replace(/-/g, " ")); await e.tap(`[data-sgdgo="sp:${id}"]`); assert.strictEqual(e.R(".sgdbody .spcard").getAttribute("aria-label"), `Care Card: ${e.w.SpeciesData.byId(id).n}`); await e.back(); }
  await type(e, "sgdq", "");
  const rec = JSON.parse(e.w.localStorage.getItem("fishroom/guide.recent"));
  assert.strictEqual(rec.length, 10, "last 10");
  assert.deepStrictEqual(rec.slice(0, 3), ["sp:otocinclus", "sp:ember-tetra", "sp:cardinal-tetra"], "newest first");
  assert.ok(!rec.includes("pl:java-fern"), "the oldest dropped");
  e.w.localStorage.setItem("fishroom/guide.recent", JSON.stringify(["sp:nope", "pl:java-fern", "sp:betta", 5]));
  await e.render();
  const recBox = e.RA("h3.sgdh").find((x) => /Recently Viewed/.test(x.textContent)).nextElementSibling;
  assert.deepStrictEqual([...recBox.querySelectorAll("[data-sgdgo]")].map((b) => b.dataset.sgdgo), ["pl:java-fern", "sp:betta"], "unknown ids skipped");
  // Back closes the guide (to the Tanks screen)
  assert.strictEqual(await e.back(), true);
  assert.strictEqual(e.card()._state.modal, null, "closed");
  assert.ok(!e.R(".sgdm"));

  // a phone with linked species and plants: Your Tanks' Species with their tanks
  const h = await boot({ extra: EXTRA });
  ok(await h.send("fish_tank_update", { add: true, tank: "Black Rose", changes: { group: "Fish", livestock: [{ name: "Neon Tetras", count: 10, species: "neon-tetra" }, { name: "Gone Guppies", count: 0, species: "guppy" }], plants2: [{ id: "p1", name: "Java Fern", plant: "java-fern", cells: [], tags: [] }, { id: "p2", name: "Old Moss", plant: "java-moss", cells: [], tags: [], gone: "2026-12-01" }] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Nano", changes: { group: "Fish", livestock: [{ name: "Neons", count: 6, species: "neon-tetra" }, { name: "Cherry Shrimp", count: 20, species: "neocaridina-shrimp" }] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Old Tank", changes: { group: "Fish", archived: true, livestock: [{ name: "Oscar", count: 1, species: "oscar" }] } }));
  await h.tick(150);
  await h.tap("#appmenu"); await h.tap("#sgdopen");
  const sec = (name) => { const hh = h.RA("h3.sgdh").find((x) => h.sq(x.textContent) === name); return hh.nextElementSibling; };
  const items = (name) => [...sec(name).querySelectorAll("[data-sgdgo]")].map((b) => `${b.dataset.sgdgo} ${h.sq(b.querySelector(".muted").textContent)}`);
  assert.deepStrictEqual(items("Your Tanks' Species"), ["sp:neocaridina-shrimp In Nano", "sp:neon-tetra In Black Rose and Nano"], "linked species on active tanks, with their tanks (not 0-count, not archived)");
  assert.deepStrictEqual(items("Your Plants"), ["pl:java-fern In Black Rose"], "linked plants (not removed ones)");
  await h.tap('[data-sgdgo="sp:neon-tetra"]');
  assert.strictEqual(h.sq(h.R("#mtitle").textContent), "Neon Tetra");
  assert.ok(/In Black Rose and Nano/.test(h.sq(h.R(".sgdhere").textContent)));
  assert.ok(h.R('.sgdbody .spcard[aria-label="Care Card: Neon Tetra"]'), "care card");
  assert.ok(!h.R(".sgdbody #spclose"), "no Close inside the guide");
  console.log("test1292 ok");
  process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });

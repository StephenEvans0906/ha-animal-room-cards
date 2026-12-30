// Species & Plant Guide (test1293, the app): Open In Guide on the tank page's species care card and on a plant's care
// card (Tank Map) opens that page alone, and Back goes straight back to the tank, on the tab it was on. A species page
// lists Good / Bad Tankmates (each opens its page). Compare: pick another (search), then side-by-side rows; differences
// carry a class and the text "≠ Differs" (not color alone), ranges show "Overlap: …" or "No Overlap", temperature in
// the card's unit.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js"];
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
const type = async (h, id, v) => { const q = h.R(`#${id}`); assert.ok(q, `#${id} is there`); q.value = v; q.dispatchEvent(new h.w.Event("input")); await h.tick(); };

(async () => {
  const h = await boot({ extra: EXTRA });
  ok(await h.send("fish_tank_update", { add: true, tank: "Black Rose", changes: { group: "Fish", volume: 40, livestock: [{ name: "Neon Tetras", count: 10, species: "neon-tetra" }, { name: "Cardinals", count: 8, species: "cardinal-tetra" }], plants2: [{ id: "p1", name: "Java Fern", plant: "java-fern", cells: [3], tags: ["wood"] }] } }));
  await h.tick(150);
  const S = h.w.SpeciesData, title = () => h.sq(h.R("#mtitle").textContent), body = () => h.sq(h.R(".sgdbody").textContent);
  await h.tap("[data-open]");
  const uid = h.card()._state.open;
  await h.tap('[data-ttab="livestock"]');
  await h.tap('[data-spinfo="neon-tetra"]');
  const btn = h.R('.spcard [data-sgdopen="sp:neon-tetra"]');
  assert.ok(btn && h.sq(btn.textContent) === "Open In Guide" && btn.getAttribute("aria-label") === "Open In Guide: Neon Tetra", "Open In Guide on the care card");
  await h.tap(btn);
  assert.strictEqual(h.card()._state.modal, "spguide");
  assert.strictEqual(title(), "Neon Tetra");
  assert.strictEqual(h.R("#close").getAttribute("aria-label"), "Back");
  // Good and Bad Tankmates, from mates()
  const heads = h.RA("h3.sgdh").map((x) => h.sq(x.textContent));
  // (in a 40 gal tank: For 40 Gal, those that fit it; test5939)
  assert.deepStrictEqual(heads, ["Good Tankmates For 40 Gal", "Bad Tankmates"]);
  const sec = (name) => h.RA("h3.sgdh").find((x) => h.sq(x.textContent) === (name === "Good Tankmates" ? "Good Tankmates For 40 Gal" : name)).nextElementSibling;
  const m = S.mates("neon-tetra", { gal: 40 });
  assert.deepStrictEqual([...sec("Good Tankmates").querySelectorAll("[data-sgdgo]")].map((b) => b.dataset.sgdgo), JSON.parse(JSON.stringify(m.good.map((x) => `sp:${x.id}`))));
  assert.deepStrictEqual([...sec("Bad Tankmates").querySelectorAll("[data-sgdgo]")].map((b) => b.dataset.sgdgo), JSON.parse(JSON.stringify(m.bad.map((x) => `sp:${x.id}`))));
  assert.ok(/Angelfish may eat Neon Tetras/.test(h.sq(sec("Bad Tankmates").textContent)), "the reason shown");
  assert.ok(/Shared Temp \d+–\d+°F/.test(h.sq(sec("Good Tankmates").textContent)), "shared temperature in °F");
  await h.tap(sec("Bad Tankmates").querySelector('[data-sgdgo="sp:angelfish"]'));
  assert.strictEqual(title(), "Angelfish", "a tankmate opens its page");
  assert.strictEqual(await h.back(), true);
  assert.strictEqual(title(), "Neon Tetra");
  // Back: straight back to the tank, on Livestock
  assert.strictEqual(await h.back(), true);
  assert.strictEqual(h.card()._state.modal, null);
  assert.strictEqual(h.card()._state.open, uid, "back on the tank");
  assert.strictEqual(h.card()._state.ttab, "livestock", "on the tab it was on");
  // the plant's care card (Tank Map)
  await h.tap('[data-plhist="p1"]');
  const pb = h.R('.pgcard [data-sgdopen="pl:java-fern"]');
  assert.ok(pb, "Open In Guide on the plant card");
  await h.tap(pb);
  assert.strictEqual(title(), "Java Fern");
  // Compare plants
  await h.tap("#sgdcmp");
  assert.strictEqual(title(), "Compare");
  assert.ok(/Compare Java Fern with:/.test(body()));
  await type(h, "sgdcq", "anubias nana");
  assert.ok(!h.R('[data-sgdcmp="java-fern"]'), "not itself");
  await h.tap('[data-sgdcmp="anubias-nana"]');
  const th = h.RA(".sgdct thead th").map((x) => h.sq(x.textContent));
  assert.deepStrictEqual(th, ["Java Fern", "Anubias Nana"]);
  const rows = () => h.RA(".sgdct tbody tr:not(.sgdov)").map((tr) => ({ k: h.sq(tr.querySelector("th").textContent), dif: tr.classList.contains("dif"), v: [...tr.querySelectorAll("td")].map((x) => h.sq(x.textContent)) }));
  const pr = rows(), P = h.w.PlantData.compare("java-fern", "anubias-nana");
  assert.deepStrictEqual(pr.map((x) => x.k.replace(/≠ Differs$/, "")), ["Type", "Placement", "Light", "CO2", "Growth", "Difficulty", "Height", "Temp", "pH"]);
  pr.forEach((x, i) => { assert.strictEqual(x.dif, !P.rows[i].same, `${x.k}: highlighted when different`); assert.strictEqual(/≠ Differs$/.test(x.k), x.dif, `${x.k}: a text marker, not color alone`); });
  assert.ok(pr.find((x) => x.k === "Type").v.every((v) => v === "Epiphyte"));
  const ovs = h.RA(".sgdct tr.sgdov").map((x) => h.sq(x.textContent));
  const tr = P.rows.find((r) => r.k === "t");
  if (!tr.same) assert.ok(ovs.includes(`Overlap: ${tr.ov[0]}–${tr.ov[1]}°F`), "temperature overlap: " + ovs);
  const hr = P.rows.find((r) => r.k === "height");
  if (hr.none) assert.ok(ovs.includes("No Overlap") && h.R(".sgdct tr.sgdov.none"), "no overlap said");
  assert.ok(/rows differ, marked ≠ Differs\./.test(body()));
  // Compare Another, then a species compare from its page
  await h.tap("#sgdcmpre");
  assert.ok(h.R("#sgdcq"), "pick again");
  assert.strictEqual(await h.back(), true); // back to Java Fern
  assert.strictEqual(title(), "Java Fern");
  assert.strictEqual(await h.back(), true); // to the tank
  assert.strictEqual(h.card()._state.open, uid);

  // species compare from the menu's guide: neon vs discus (no shared temperature) and the suggestions from your tanks
  await h.back(); // close the tank
  await h.tap("#appmenu"); await h.tap("#sgdopen");
  await h.tap('[data-sgdgo="sp:neon-tetra"]');
  await h.tap("#sgdcmp");
  assert.ok(h.R('[data-sgdcmp="cardinal-tetra"]') && !h.R('[data-sgdcmp="neon-tetra"]'), "From Your Tanks suggestions, not itself");
  await type(h, "sgdcq", "discus");
  await h.tap('[data-sgdcmp="discus"]');
  const sr = rows();
  assert.deepStrictEqual(sr.map((x) => x.k.replace(/≠ Differs$/, "")), ["Water", "Temp", "pH", "GH", "KH", "Adult Size", "Smallest Tank", "Diet", "Temperament", "Group", "Care"], "species rows (no Salinity, no Lifespan)");
  const N = S.byId("neon-tetra"), Dd = S.byId("discus");
  const temp = sr.find((x) => /^Temp/.test(x.k));
  assert.ok(temp.dif && temp.v[0] === `${N.t[0]}–${N.t[1]}°F`, "temperature shown: " + temp.v);
  if (Dd.t[0] > N.t[1]) assert.ok(h.RA(".sgdct tr.sgdov.none").some((x) => h.sq(x.textContent) === "No Overlap"), "No Overlap for temperature");
  assert.strictEqual(sr.find((x) => x.k === "Water").dif, false);
  assert.ok(sr.find((x) => /^Adult Size/.test(x.k)).v[0] === `${N.sz} In`);
  assert.ok(h.R('[data-sgdgo="sp:discus"]'), "Open Discus");
  await h.tap('[data-sgdgo="sp:discus"]');
  assert.strictEqual(title(), "Discus");
  console.log("test1293 ok");
  process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });

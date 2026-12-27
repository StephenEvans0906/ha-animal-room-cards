// Top Off by the inch on an assumed standard footprint (test3116): a 75 gal tank with no dimensions has +½ / +1 / +2 In;
// +1 In saves in 1, gal 3.7 (48 × 18 ÷ 231) and std "75", toasts "✅ Top Off: 1 In (≈3.7 Gal)" and reads "Top Off: 1 In
// (≈3.7 Gal)". The typed form offers In / Gal there too, and Log For Several Tanks gives inches when every tank picked has
// real or assumed dimensions (std only on the assumed ones). The tank record never gets dimensions.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  const { R, card } = h;
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  ok(await h.send("fish_tank_update", { add: true, tank: "Big Display", changes: { group: "Fish", volume: 75, volumeUnit: "gal", wcDays: 7, livestock: [] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Reef Long", changes: { group: "Fish", dimL: 36, dimW: 18, dimH: 16, dimUnit: "in", wcDays: 7, livestock: [] } }));
  await h.tick(100);
  const tank = (n) => card()._model().tanks.find((t) => t.name === n);
  const tops = () => h.recs("log").filter((x) => x.d.type === "topoff");
  Object.assign(card()._state, { open: tank("Big Display").uid, ttab: "overview", modal: null, logSheet: false }); await h.render();
  assert.ok(R('[data-topin="1"]') && !R('[data-top="5"]'), "inch buttons on a standard 75");
  await h.tap('[data-topin="1"]', 250);
  let e = tops().slice(-1)[0];
  assert.ok(e.d.in === 1 && e.d.gal === 3.7 && e.d.std === "75", `assumed footprint: ${e.description}`);
  assert.strictEqual(h.toast().trim(), "✅ Top Off: 1 In (≈3.7 Gal)");
  assert.ok(card()._formatLog(tank("Big Display").lastTop, { hideTank: true }).includes("Top Off: 1 In (≈3.7 Gal)"));
  const rec = h.recs("tanks").find((x) => x.d.name === "Big Display").d;
  assert.ok(rec.dimL == null && rec.dimW == null, "no dimensions saved");
  // the seeded 40 gal Black Rose: a 40 breeder (36 × 18)
  Object.assign(card()._state, { open: tank("Black Rose").uid, ttab: "overview" }); await h.render();
  await h.tap('[data-topin="2"]', 250);
  e = tops().slice(-1)[0];
  assert.ok(e.d.in === 2 && e.d.gal === 5.6 && e.d.std === "40", e.description);
  // typed
  Object.assign(card()._state, { open: tank("Big Display").uid, ttab: "log", ev: "topoff" }); card()._skipIds = null; await h.render();
  assert.ok(R("#f_topu") && R("#f_topu").value === "in", "In / Gal on a standard size");
  R("#f_gal").value = "2"; await h.tap("#logbtn", 250);
  e = tops().slice(-1)[0];
  assert.ok(e.d.in === 2 && e.d.gal === 7.5 && e.d.std === "75", e.description);
  // several tanks: a standard one and a measured one
  await h.tap(h.$("nav_tanks")); Object.assign(card()._state, { logTank: null, open: null }); await h.render();
  await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap("#lognone");
  for (const n of ["Big Display", "Reef Long"]) await h.tap(`[data-logsel="${tank(n).uid}"]`);
  await h.tap('[data-logkind="topoff"]');
  assert.ok(R("#lm_in"), "inches for the pair");
  await h.tap('[data-lmin="1"]'); await h.tap("#lmgo", 400);
  const two = tops().slice(-2).map((x) => x.d), big = two.find((d) => d.tankId === tank("Big Display").id), reef = two.find((d) => d.tankId === tank("Reef Long").id);
  assert.ok(big.gal === 3.7 && big.std === "75" && reef.gal === 2.8 && reef.std == null, JSON.stringify(two));
  console.log("test3116 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

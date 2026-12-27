// Top Off by the inch for several tanks (test3114): when every tank picked has its length and width, Log For Several
// Tanks → Top Off asks Inches Added (chips No Amount / ½ In / 1 In / 2 In) and works out each tank's own gallons (36 × 18
// and 24 × 12 in: 1 in = 2.8 and 1.2 gal); one toast with Undo takes them all back. A tank without dimensions in the
// pick: gallons as before. A bad amount is refused.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  await h.send("fish_tank_update", { tank: "Black Rose", changes: { volume: 33 } }); await h.tick(100); // (not a standard size: no assumed footprint, test3115)
  const { R, RA, card } = h;
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  ok(await h.send("fish_tank_update", { add: true, tank: "Reef Long", changes: { group: "Fish", dimL: 36, dimW: 18, dimH: 16, dimUnit: "in", wcDays: 7, livestock: [] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Nano Cube", changes: { group: "Fish", dimL: 24, dimW: 12, dimH: 12, dimUnit: "in", wcDays: 7, livestock: [] } }));
  await h.tick(100);
  const tank = (n) => card()._model().tanks.find((t) => t.name === n);
  const tops = () => h.recs("log").filter((x) => x.d.type === "topoff");
  const pick = async (names) => {
    await h.tap(h.$("nav_tanks")); card()._state.logTank = null; card()._state.open = null; await h.render();
    await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap("#lognone");
    for (const n of names) await h.tap(`[data-logsel="${tank(n).uid}"]`);
    await h.tap('[data-logkind="topoff"]');
  };
  await pick(["Reef Long", "Nano Cube"]);
  assert.ok(R("#lm_in") && !R("#lm_gal") && !R("#lm_pct") && R("#lm_what"), "inches and water");
  assert.deepStrictEqual(RA("[data-lmin]").map((b) => b.textContent.trim()), ["No Amount", "½ In", "1 In", "2 In"]);
  for (const b of RA("[data-lmin]")) assert.ok(b.classList.contains("fc"), "the usual chips");
  R("#lm_in").value = "-1"; R("#lm_in").dispatchEvent(new h.w.Event("input")); await h.tap("#lmgo", 200);
  assert.ok(/⚠️ Inches Added Must Be A Number Above 0/.test(h.toast()) && !tops().length, `refused: ${h.toast()}`);
  await h.tap('[data-lmin="1"]');
  assert.strictEqual(R("#lm_in").value, "1"); assert.strictEqual(R('[data-lmin="1"]').getAttribute("aria-pressed"), "true");
  await h.tap("#lmgo", 400);
  const made = tops();
  assert.strictEqual(made.length, 2, "one per tank");
  const by = (n) => made.find((x) => x.d.tankId === tank(n).id).d;
  assert.ok(by("Reef Long").in === 1 && by("Reef Long").gal === 2.8, JSON.stringify(by("Reef Long")));
  assert.ok(by("Nano Cube").in === 1 && by("Nano Cube").gal === 1.2, JSON.stringify(by("Nano Cube")));
  assert.ok(made.every((x) => / · Top Off · 1 in \(≈\d\.\d gal\)$/.test(x.summary)), made.map((x) => x.summary).join(" | "));
  assert.strictEqual(h.toast().trim(), "✅ Logged: Top Off 1 In · 2 Tanks");
  await h.tap(h.$("toastact"), 300);
  assert.strictEqual(tops().length, 0, "Undo takes them all back");

  // a tank without dimensions in the pick: gallons
  await pick(["Reef Long", "Black Rose"]);
  assert.ok(R("#lm_gal") && !R("#lm_in"), "gallons when one has no dimensions");
  await h.tap('[data-lmgal="2"]'); await h.tap("#lmgo", 400);
  assert.ok(tops().length === 2 && tops().every((x) => x.d.gal === 2 && x.d.in == null), tops().map((x) => x.description).join(" | "));
  console.log("test3114 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

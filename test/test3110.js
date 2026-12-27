// Top Off by the inch on the tank page (test3110): a tank with its length and width (36 × 18 in, or the same in cm) has
// 🚰 Top Off, +½ In, +1 In, +2 In instead of +1 / +2 / +5 gal. +1 In saves `in: 1` and `gal` = 36 × 18 × 1 ÷ 231 = 2.8
// (to 0.1), toasts "✅ Top Off: 1 In (≈2.8 Gal)" with Undo, reads "Top Off: 1 In (≈2.8 Gal)" in Recent and on the status
// card. A tank without dimensions keeps its gallon buttons; "Top Off" with no amount stays.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  await h.send("fish_tank_update", { tank: "Black Rose", changes: { volume: 33 } }); await h.tick(100); // (not a standard size: no assumed footprint, test3115)
  const { R, RA, card } = h;
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  ok(await h.send("fish_tank_update", { add: true, tank: "Reef Long", changes: { group: "Fish", dimL: 36, dimW: 18, dimH: 16, dimUnit: "in", wcDays: 7, livestock: [] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Metric Box", changes: { group: "Fish", dimL: 91.44, dimW: 45.72, dimH: 40, dimUnit: "cm", wcDays: 7, livestock: [] } }));
  await h.tick(100);
  const tank = (n) => card()._model().tanks.find((t) => t.name === n);
  const open = async (n) => { Object.assign(card()._state, { open: tank(n).uid, ttab: "overview", modal: null, logSheet: false }); await h.render(); };
  const tops = () => h.recs("log").filter((x) => x.d.type === "topoff");

  await open("Reef Long");
  assert.deepStrictEqual(RA("[data-topin]").map((b) => b.textContent.replace("🚰", "").trim()), ["+½ In", "+1 In", "+2 In"], "inch buttons");
  assert.ok(R('[data-top="0"]') && !R('[data-top="1"]') && !R('[data-top="5"]'), "Top Off with no amount, no gallon buttons");
  assert.strictEqual(R('[data-topin="0.5"]').getAttribute("aria-label"), "Top Off ½ In");
  for (const b of RA("[data-top], [data-topin]")) assert.ok(b.classList.contains("qb"), "the usual quick buttons (48px tap targets)");

  await h.tap('[data-topin="1"]', 250);
  let e = tops().slice(-1)[0];
  assert.ok(e && e.d.in === 1 && e.d.gal === 2.8 && e.d.pct == null && e.d.tankId === tank("Reef Long").id, `1 in, 2.8 gal: ${e && e.description}`);
  assert.strictEqual(h.toast().trim(), "✅ Top Off: 1 In (≈2.8 Gal)", "toast");
  assert.ok(!h.$("toastact").classList.contains("hidden"), "with Undo");
  assert.ok(/ · Top Off · 1 in \(≈2\.8 gal\)$/.test(e.summary), `summary: ${e.summary}`);
  await open("Reef Long");
  assert.ok(h.sq(R("#tp-overview").textContent).includes("1 In (≈2.8 Gal)"), "Last Top Off says it");
  card()._state.ttab = "log"; await h.render();
  assert.ok(h.sq(R("#tp-log").textContent).includes("Top Off: 1 In (≈2.8 Gal)"), "Recent: Top Off: 1 In (≈2.8 Gal)");
  // Undo takes it back
  await open("Reef Long"); await h.tap('[data-topin="0.5"]', 250);
  e = tops().slice(-1)[0];
  assert.ok(e.d.in === 0.5 && e.d.gal === 1.4, `½ in: ${e.description}`);
  assert.strictEqual(h.toast().trim(), "✅ Top Off: ½ In (≈1.4 Gal)");
  h.$("toastact").click(); await h.tick(300);
  assert.strictEqual(tops().length, 1, "Undo took the ½ in back out");
  // no amount still plain
  await open("Reef Long"); await h.tap('[data-top="0"]', 250);
  e = tops().slice(-1)[0];
  assert.ok(e.d.gal == null && e.d.in == null, `no amount: ${e.description}`);

  // a tank in centimeters: the same 36 × 18 in
  await open("Metric Box");
  await h.tap('[data-topin="2"]', 250);
  e = tops().slice(-1)[0];
  assert.ok(e.d.in === 2 && e.d.gal === 5.6 && e.d.tankId === tank("Metric Box").id, `cm tank: ${e.description}`);

  // no dimensions: the gallon buttons as before
  await open("Black Rose");
  assert.ok(!R("[data-topin]") && R('[data-top="1"]') && R('[data-top="2"]') && R('[data-top="5"]'), "Black Rose keeps +1 / +2 / +5 gal");
  await h.tap('[data-top="2"]', 250);
  e = tops().slice(-1)[0];
  assert.ok(e.d.gal === 2 && e.d.in == null, `gallons only: ${e.description}`);
  assert.ok(/Top Off · Black Rose · 2 gal/.test(h.toast()), h.toast());
  console.log("test3110 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

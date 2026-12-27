// Top Off for several tanks (test1403): the Log sheet has Top Off (its own icon, right after Water Change), one tank
// (its Log Something form on Top Off) or Several Tanks: Gallons Added (optional, chips No Amount / 1 / 2 / 5 gal, never a
// percent) and Water (optional), one entry per tank, one toast whose Undo takes them all back. A bad amount is refused.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  await h.send("fish_tank_update", { tank: "Black Rose", changes: { volume: 33 } }); await h.tick(100); // (not a standard size: gallon chips for several tanks, test3115/test3117)
  const { R, RA, card } = h;
  const tops = () => h.recs("log").filter((x) => x.d.type === "topoff");
  await h.tap(h.$("nav_tanks"));
  card()._state.logTank = null; card()._state.open = null; await h.render();
  // the Log sheet: Top Off right after Water Change, with its icon
  await h.tap("#appfab");
  const kinds = RA("[data-logkind]").map((b) => b.dataset.logkind);
  assert.strictEqual(kinds[kinds.indexOf("wc") + 1], "topoff", `Top Off follows Water Change: ${kinds.join(",")}`);
  assert.ok(R('[data-logkind="topoff"] svg.ktop') && /Top Off/.test(R('[data-logkind="topoff"]').textContent), "its own icon and name");
  // one tank: its form on Top Off
  await h.tap('[data-logkind="topoff"]');
  assert.ok(!R("#sheetov") && R("#ev") && R("#ev").value === "topoff" && R("#f_gal"), "the tank's Top Off form");
  await h.tap("#close"); await h.tap(h.$("nav_tanks"));
  // several tanks
  card()._state.logTank = null; card()._state.open = null; await h.render();
  await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap("#logall");
  const all = RA("[data-logsel]").length;
  assert.ok(!R('[data-logkind="topoff"]').disabled, "Top Off can be logged for several tanks");
  await h.tap('[data-logkind="topoff"]');
  assert.ok(R("#lm_gal") && !R("#lm_pct") && R("#lm_what"), "gallons and water, no percent");
  assert.deepStrictEqual(RA("[data-lmgal]").map((b) => b.textContent.trim()), ["No Amount", "1 gal", "2 gal", "5 gal"]);
  assert.strictEqual(R('[data-lmgal=""]').getAttribute("aria-pressed"), "true", "No Amount to start");
  // a bad amount is refused
  R("#lm_gal").value = "-2"; R("#lm_gal").dispatchEvent(new h.w.Event("input")); await h.tap("#lmgo", 200);
  assert.ok(/⚠️ Gallons Added Must Be A Number Above 0/.test(h.toast()) && tops().length === 0, `refused: ${h.toast()}`);
  await h.tap('[data-lmgal="2"]');
  assert.strictEqual(R("#lm_gal").value, "2"); assert.strictEqual(R('[data-lmgal="2"]').getAttribute("aria-pressed"), "true");
  R("#lm_what").value = "RO/DI"; R("#lm_what").dispatchEvent(new h.w.Event("input"));
  await h.tap("#lmgo", 400);
  const made = tops();
  assert.strictEqual(made.length, all, "one per tank");
  assert.ok(made.every((x) => x.d.gal === 2 && x.d.what === "RO/DI" && x.d.pct == null), `2 gal of RO/DI each: ${made.map((x) => x.description).join(" | ")}`);
  assert.strictEqual(new Set(made.map((x) => x.d.tankId)).size, all, "each for its own tank");
  assert.ok(made.every((x) => / · Top Off · RO\/DI · 2 gal$/.test(x.summary)), `summaries: ${made.map((x) => x.summary).join(" | ")}`);
  assert.strictEqual(h.toast().trim(), `✅ Logged: Top Off 2 gal · ${all} Tanks`, "one toast");
  assert.ok(!h.recs("log").slice(-all).some((x) => x.d.type === "wc"), "no water change logged");
  await h.tap(h.$("toastact"), 300);
  assert.strictEqual(tops().length, 0, "Undo takes them all back");
  // no amount: plain top offs
  await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap("#lognone");
  const two = RA("[data-logsel]").slice(0, 2).map((x) => x.dataset.logsel);
  for (const u of two) await h.tap(`[data-logsel="${u}"]`);
  await h.tap('[data-logkind="topoff"]'); await h.tap("#lmgo", 400);
  assert.ok(tops().length === 2 && tops().every((x) => x.d.gal == null), "two top offs, no amount");
  assert.strictEqual(h.toast().trim(), "✅ Logged: Top Off · 2 Tanks");
  console.log("test1403 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

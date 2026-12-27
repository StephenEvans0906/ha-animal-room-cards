// Controller and ICP imports in the app (test2086): a controller datalog comes in free, its toast says how many readings
// and how many columns were skipped, with Undo for the whole import; an ICP lab file is free too (no Pro sheet); it asks the Sample Date (from the report's title rows) and the tank, and comes in as one test.
const assert = require("assert");
const { bootApp, tick, P, FREE, PRO, fixture } = require("./import-rig");
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: JSON.stringify({ updated: 1, v: 1, ...d }) });
(async () => {
  // ---- Siphon Free: a controller file is free ----
  let h = await bootApp({ "fishroom/tanks.json": JSON.stringify([rec("Reef 40", { id: "reef-40", group: "Fish" })]) }, FREE);
  let { $ } = h;
  await h.open("apex-fusion-datalog.csv", fixture("apex-fusion-datalog.csv").toString("utf8"));
  assert.strictEqual(h.colSel("Amp_3").value, "skip"); assert.strictEqual(h.colSel("Tmp").value, "wp:temp");
  h.select("si_q_tank", "reef-40");
  await h.check();
  assert.ok($("si_go"), $("si_warn") && $("si_warn").textContent);
  assert.strictEqual($("si_sum").textContent, "1 Tank · 252 Readings In 36 Water Tests · 2 Columns Skipped");
  await h.go();
  assert.strictEqual(h.toast(), "✅ Imported 252 Readings Into 1 Tank, Skipped 2 Columns");
  let log = h.log();
  assert.strictEqual(log.length, 36);
  assert.ok(log.every((e) => e.source === "import" && /^\d\d:\d\d$/.test(e.time) && e.tankId === "reef-40"));
  await h.undo();
  assert.ok(/Import Undone: 36 Entries Removed/.test(h.toast()), h.toast());
  assert.strictEqual(h.log().length, 0);
  // ---- an ICP report on Siphon Free: free, like every import (Stephen, 26 Dec 2026: the listings promise import is free) ----
  await h.open("icp-triton-style.csv", fixture("icp-triton-style.csv").toString("utf8"));
  assert.ok(/ICP Lab Results: Each Sample Comes In As One Water Test/.test($("si_fnote").textContent), $("si_fnote") && $("si_fnote").textContent);
  assert.ok(!/Siphon Pro/.test($("si_fnote").textContent), "no Pro mark on ICP");
  const sd = $("si_q_sampledate");
  assert.ok(sd && sd.type === "date" && sd.value === "2026-12-01", "Sample Date from the report");
  h.select("si_q_tank", "reef-40");
  await h.check();
  assert.ok($("si_go"), "the preview on Free: " + ($("si_warn") && $("si_warn").textContent));
  assert.ok($("prosheet").classList.contains("hidden"), "no Pro sheet");
  // ---- with Pro: the date asked, one test with every element ----
  h = await bootApp({ "fishroom/tanks.json": JSON.stringify([rec("Reef 40", { id: "reef-40", group: "Fish" })]) }, PRO);
  ({ $ } = h);
  await h.open("icp-triton-style.csv", fixture("icp-triton-style.csv").toString("utf8"));
  h.select("si_q_tank", "reef-40");
  h.type("si_q_sampledate", "2030-01-01");
  await h.check();
  assert.ok(/Pick The Sample Date/.test($("si_warn").textContent), "a date in the future is refused");
  h.type("si_q_sampledate", "2026-11-30");
  await h.check();
  assert.ok($("si_go"), $("si_warn") && $("si_warn").textContent);
  assert.strictEqual($("si_sum").textContent, "1 Tank · 20 Readings In 1 Water Test · 3 Columns Skipped");
  assert.ok(/Nickel "<0.5" Is Under What The Lab Can Measure/.test($("si_problems").textContent));
  await h.go();
  assert.strictEqual(h.toast(), "✅ Imported 20 Readings Into 1 Tank, Skipped 3 Columns");
  log = h.log();
  assert.strictEqual(log.length, 1); assert.strictEqual(log[0].date, "2026-11-30"); assert.strictEqual(log[0].p_c_strontium, 8.1);
  const t = h.tanks().find((x) => x.id === "reef-40");
  assert.ok(t.waterParams.some((w) => w.k === "c_strontium" && w.name === "Strontium" && w.unit === "mg/L"), JSON.stringify(t.waterParams));
  // the same report again: nothing new
  await h.open("icp-triton-style.csv", fixture("icp-triton-style.csv").toString("utf8"));
  h.select("si_q_tank", "reef-40"); h.type("si_q_sampledate", "2026-11-30");
  await h.check();
  assert.ok(/Nothing New To Import/.test($("si_none").textContent));
  console.log("test2086 ok: controller and ICP imports in the app");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

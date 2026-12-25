// Automatic Doses is Siphon Pro (test2061): on Siphon Free the tank page's button says so and opens the Pro sheet
// (siphon-pro, why "autodose") instead of the screen; with Pro it opens.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00", layout: "app" });
  b.card.setConfig({ type: "custom:fish-room-card", ask: false, pro_gate: true, layout: "app" });
  b.w.SiphonPro = { active: false };
  await b.tank("Nano Reef", { doses: [{ what: "All For Reef", amount: 5, unit: "mL" }] });
  let why = null; b.card.addEventListener("siphon-pro", (e) => { why = e.detail.why; });
  b.s.open = b.tankUid("Nano Reef"); await b.draw();
  const btn = b.R.querySelector("[data-adopen]");
  assert.ok(btn && /Set Up Automatic Doses · Siphon Pro/.test(b.txt(btn)), b.txt(btn));
  btn.click(); await b.tick();
  assert.strictEqual(why, "autodose"); assert.notStrictEqual(b.s.modal, "autodose");
  b.w.SiphonPro.active = true; await b.draw();
  b.R.querySelector("[data-adopen]").click(); await b.tick();
  assert.strictEqual(b.s.modal, "autodose");
  console.log("test2061 ok: automatic doses behind Siphon Pro");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

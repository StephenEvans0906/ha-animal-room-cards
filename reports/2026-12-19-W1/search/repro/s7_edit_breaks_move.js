// Editing (from Search) an Added entry that a later Move Out depends on: is the impossible history refused like a
// direct Loss of too many is?
const L = require("./lib.js");
const { roomHarness, dumpRes } = require("./s1_queries.js");
const { search, tapResult, where } = require("./s2_open_back.js");
const all = (h) => h.tanks().map((t) => `${t.name}=${((t.livestock || []).find((x) => x.name === "Kuhli Loach") || {}).count ?? "-"}`).join(", ");
async function variant(name, change) {
  const h = await roomHarness();
  console.log(`\n=== ${name} ===\n  before: ${all(h)}`);
  await search(h, "kuhli"); await tapResult(h, "Log", /QT 10 · Added · Kuhli/);
  await L.act(h, name, () => change(h), { wait: 350 });
  console.log(`  after:  ${all(h)}  | editor still open? ${!!h.$("lesave")}`);
}
(async () => {
  // a direct Loss of too many, for comparison: refused
  { const h = await roomHarness(); console.log("=== For comparison: log a Loss of 13 Neon Tetra in Planted 29 (it has 11) today ==="); L.openTank(h, "Planted 29"); await L.tick(); L.pickEv(h, "loss"); await L.tick(); L.set(h, "f_what_sel", "Neon Tetra", "change"); await L.tick(); L.set(h, "f_count", "13"); L.click(h, "logbtn"); await L.tick(300); console.log("  Loss of 13:", h.toasts.slice(-1)); }
  await variant("Edit the Added: How Many 5 → 2, Save", async (h) => { L.set(h, "le_count", "2"); L.click(h, "lesave"); await L.tick(300); });
  await variant("Edit the Added: Tank QT 10 → Shrimp Rack 10, Save", async (h) => { const o = [...h.$("le_tankId").options].find((x) => /Shrimp/.test(x.text)); L.set(h, "le_tankId", o.value, "change"); L.click(h, "lesave"); await L.tick(300); });
  await variant("Edit the Added: Date → Dec 18 (after the move), Save", async (h) => { L.set(h, "le_date", "2026-12-18"); L.click(h, "lesave"); await L.tick(300); });
  await variant("Cancel, then delete the Added (✕ twice)", async (h) => { const uid = h.card()._state.editLog; L.click(h, "lecancel"); await L.tick(); const b = () => [...h.R().querySelectorAll("[data-del]")].find((x) => x.dataset.del === uid); b().click(); await L.tick(600); b().click(); await L.tick(300); });
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });

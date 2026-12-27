// D9 blocker 1, equipment (test3154): gear schedules written as text read as days ("monthly" 30, "30 days" 30), a last date
// "12/01/2026" reads as that day, and an Edit Tank save never rewrites a box left as drawn: Every null stays no schedule (not
// the kind's 60), "monthly" stays, a piece with no kind keeps none (not Canister) and keeps its last date as saved.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const eq = [{ name: "Canister", kind: "canister", every: null, last: "2026-12-01" }, { name: "HOB", kind: "hob", every: "30", last: "2026-11-01" }, { name: "Sponge", kind: "sponge", every: "monthly", last: "2026-11-01" }, { name: "UV", every: "30 days", last: "12/01/2026" }];
  const h = await boot({ files: { "fishroom/tanks.json": J([{ uid: "u-lv", summary: "Old Rows", status: "needs_action", description: J({ id: "lv", name: "Old Rows", group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, equipmentList: eq }) }]) } });
  const { card, R } = h;
  const t = () => card()._model().tanks[0], raw = () => h.recs("tanks")[0].d;
  assert.strictEqual(J(t().gear.map((g) => [g.name, g.every, g.last || null])), J([["Canister", null, "2026-12-01"], ["HOB", 30, "2026-11-01"], ["Sponge", 30, "2026-11-01"], ["UV", 30, "2026-12-01"]]));
  const open = async () => { card()._state.editing = null; await h.render(); Object.assign(card()._state, { open: t().uid, editing: t().uid, modal: null }); await h.render(); };
  await open(); await h.tap("#edsave", 300);
  assert.strictEqual(h.toast(), "No Changes"); assert.strictEqual(J(raw().equipmentList), J(eq));
  await open(); R("#ed_wcDays").value = "5"; await h.tap("#edsave", 300);
  assert.match(h.toast(), /✅ Saved/); assert.strictEqual(J(raw().equipmentList), J(eq), "the gear rows are as saved");
  // a box that is changed is saved as typed (and only that box)
  await open();
  const row = h.RA("#rows_gear .erow").find((x) => x.querySelector(".r-name").value === "UV");
  row.querySelector(".r-every").value = "45"; await h.tap("#edsave", 300);
  assert.strictEqual(J(raw().equipmentList.find((g) => g.name === "UV")), J({ name: "UV", every: 45, last: "12/01/2026" }));
  console.log("test3154 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

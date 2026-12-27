// R8 part S: R7 P3 re-check. A supply saved with On Hand "1,5" (can't be read): the Supplies form shows a "Saved Before"
// note under the box, and a Save with nothing changed writes nothing.
// Run: REPO=<checkout> node repro/r8s-supnote.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wS";
const { rig, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
(async () => {
  const sup = [mk("u-sp1", "Prime", { qty: "1,5", unit: "bottles" })];
  const { h, c, editSup } = await rig({ "fishroom/supplies.json": J(sup) });
  Object.assign(c()._state, { modal: "supply", supEdit: "u-sp1", open: null, editing: null }); await h.render();
  console.log("On Hand box:", J(h.R("#sp_qty") && h.R("#sp_qty").value), "| note:", J(h.RA(".muted.small").map((e) => h.sq(e.textContent)).find((x) => /Saved Before/.test(x)) || ""));
  Object.assign(c()._state, { modal: null, supEdit: null }); await h.render();
  const r = await editSup("u-sp1");
  console.log("no-change save:", J(r.toast), "| changed:", J(r.changed));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

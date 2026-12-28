// R10 part S (saves that change what wasn't touched): dose rows saved before R9 with a unit holding spaces (" mL ", "mL\n");
// R9 trims units on new writes. Edit Tank saved with nothing changed, and with only another row changed.
// Run: REPO=<checkout> node repro/r10s-unit-spaces.js (DASH=1)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { rig, tank, J } = require(path.join(REPO, "test/r6s-rig.js"));
const DASH = !!process.env.DASH;
const T = [tank("u-u", "Units", { doses: [{ what: "Prime", amount: 2, unit: " mL ", every: 7 }, { what: "Iron", amount: 1, unit: "mL\n", every: 3 }, { what: "Excel", amount: 5, unit: "mL", every: 1 }] })];
(async () => {
  const { h, rec, type, editTank } = await rig({ "fishroom/tanks.json": J(T) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}`];
  let b = rec("tanks", "u-u"), r = await editTank("u-u");
  out.push(`nothing changed: ${J(r.toast)} | changed: ${r.changed.map((k) => `${k}: ${J(b[k])} → ${J(r.after[k])}`).join("; ") || "(nothing)"}`);
  b = rec("tanks", "u-u");
  r = await editTank("u-u", async () => { type(h.RA('.erow[data-row="dose"]')[2].querySelector(".r-every"), "2"); });
  out.push(`only Excel's Every 1 → 2: ${J(r.toast)} | changed: ${r.changed.map((k) => `${k}: ${J(b[k])} → ${J(r.after[k])}`).join("; ") || "(nothing)"}`);
  b = rec("tanks", "u-u");
  r = await editTank("u-u", async () => { type(h.RA('.erow[data-row="dose"]')[0].querySelector(".r-amt"), "3"); });
  out.push(`only Prime's Amount 2 → 3: ${J(r.toast)} | changed: ${r.changed.map((k) => `${k}: ${J(b[k])} → ${J(r.after[k])}`).join("; ") || "(nothing)"}`);
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

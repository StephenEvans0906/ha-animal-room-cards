// R8 part S (class: junk that gets through): Room Equipment's Every box is checked as 0-3,650 whatever the unit, so
// "3650" with Months or Weeks is taken (304 or 70 years), where a tank's Equipment and the script copies refuse any
// Every over 3,650 days (AGENTS.md R7). Edits one piece, sets Every and its unit, Saves, and prints the toast, what is
// stored and the row's Due First line.
// Run: REPO=<checkout> node repro/r8s-rg-junk.js       (DASH=1: the dashboard card)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { rig, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
(async () => {
  const sup = [mk("u-rg1", "RO Filter", { kind: "gear", gk: "rodi", every: 3, everyU: "mo", last: "2026-12-01", act: "Replaced" })];
  const { h, c, rec, type, editRg } = await rig({ "fishroom/supplies.json": J(sup) }, !process.env.DASH);
  const out = [];
  for (const [ev, u] of [["3650", "mo"], ["3650", "w"], ["3650", "d"], ["3651", "d"], ["200", "mo"], ["0", "d"]]) {
    const r = await editRg("u-rg1", async () => { type(h.R("#rg_every"), ev); const s = h.R("#rg_unit"); s.value = u; s.dispatchEvent(new h.w.Event("change")); });
    const d = rec("supplies", "u-rg1");
    const box = h.w.document.createElement("div"); box.innerHTML = c()._rgHtml();
    const row = box.querySelector(".rgrow .supinfo");
    out.push(`Every ${ev} ${u}: ${J(r.toast)} | stored every=${J(d.every)} everyU=${J(d.everyU)} | row: ${row ? h.sq(row.textContent) : "-"}`);
  }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

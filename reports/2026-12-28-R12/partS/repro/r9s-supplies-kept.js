// R9 part S (saves that change what wasn't touched; two readers): Supplies and Room Equipment records in shapes the Home
// Assistant chat writes and the sync now keeps (price "$12.50", Room Equipment every "2 weeks" / last "12/01/2026"), opened
// and saved with nothing changed. Also what the Room Equipment row shows. Run: REPO=<checkout> node repro/r9s-supplies-kept.js  (DASH=1)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { rig, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
const DASH = !!process.env.DASH;
const S = [mk("s1", "Prime", { id: "s1", name: "Prime", cat: "Conditioner", price: "$12.50", have: 1 }),
  mk("g1", "RO Filter", { id: "g1", kind: "gear", gk: "rodi", every: "2 weeks", last: "12/01/2026", act: "Replaced" }),
  mk("g2", "UV Bulb", { id: "g2", kind: "gear", gk: "uv", every: "monthly", everyU: "d", last: "Dec 1, 2026" })];
(async () => {
  const { h, c, rec, editSup, editRg } = await rig({ "fishroom/supplies.json": J(S) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}`];
  out.push(`Room Equipment rows: ${c()._rgHtml ? (() => { const d = h.w.document.createElement("div"); d.innerHTML = c()._rgHtml(); return [...d.querySelectorAll(".rgrow")].map((x) => h.sq(x.textContent)).join(" / "); })() : "(no _rgHtml)"}`);
  let r = await editSup("s1"); out.push(`Supply Prime price "$12.50", Save with nothing changed: ${J(r.toast)} | changed: ${r.changed.map((k) => `${k} → ${J(r.after[k])}`).join("; ") || "(nothing)"}`);
  for (const uid of ["g1", "g2"]) { r = await editRg(uid); out.push(`Room Equipment ${uid} ${J(JSON.parse(S.find((x) => x.uid === uid).description))}, Save with nothing changed: ${J(r.toast)} | changed: ${r.changed.map((k) => `${k} → ${J(r.after[k])}`).join("; ") || "(nothing)"}`); }
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

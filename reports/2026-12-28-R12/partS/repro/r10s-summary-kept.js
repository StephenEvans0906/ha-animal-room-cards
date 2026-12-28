// R10 part S (two readers for one value): R9 made Edit Entry's summary read kept values with cleanLog ("30%", never "30%%").
// The other numbers a summary prints (a Top Off's inches and gallons, a Dose's amount, a Treatment's days) in the shapes the
// sync keeps as stored (text the card reads: "2 in", "1.5 gal", "2 mL", "7 days"). Edit Entry → add a note only → Save.
// Prints the toast, the stored summary, what the Log tab shows. Run: REPO=<checkout> node repro/r10s-summary-kept.js (DASH=1)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { rig, tank, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
const DASH = !!process.env.DASH;
const T = [tank("u-pl", "Planted", { size: "20 gal", volume: 20, dimL: 24, dimW: 12, dimH: 16, livestock: [{ name: "Neons", count: 10 }] })];
const L = [
  mk("s1", "Planted · Top Off", { id: "s1", tankId: "pl", type: "topoff", date: "2026-12-19", in: "2 in" }),
  mk("s2", "Planted · Top Off", { id: "s2", tankId: "pl", type: "topoff", date: "2026-12-18", gal: "1.5 gal" }),
  mk("s3", "Planted · Dose · Prime", { id: "s3", tankId: "pl", type: "dose", date: "2026-12-17", what: "Prime", amount: "2 mL", unit: "mL" }),
  mk("s4", "Planted · Treatment · Paraguard", { id: "s4", tankId: "pl", type: "treat", date: "2026-12-16", what: "Paraguard", amount: 5, unit: "mL", days: "7 days" }),
  mk("s5", "Planted · Water Change", { id: "s5", tankId: "pl", type: "wc", date: "2026-12-15", pct: 25, gal: "5 gal" }),
];
(async () => {
  const { h, c, rec, type, editLog } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(L) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}`];
  Object.assign(c()._state, { open: "u-pl", ttab: "log", modal: null, editing: null }); await h.render();
  out.push(`Log tab before: ${h.RA(".logrow, li, .kv").map((x) => h.sq(x.textContent)).filter((x) => /Top Off|Prime|Paraguard|Water Change/.test(x)).slice(0, 6).map((x) => x.slice(0, 70)).join(" / ")}`);
  for (const it of L) {
    const b = rec("log", it.uid);
    const r = await editLog(it.uid, async () => { const n = h.R("#le_note"); if (n) type(n, "checked"); });
    out.push(`${it.uid} ${J(Object.fromEntries(Object.entries(b).filter(([k]) => ["in", "gal", "amount", "days", "pct"].includes(k))))}: ${J(r.toast)} | changed: ${r.changed.map((k) => `${k}: ${J(b[k])} → ${J(r.after[k])}`).join("; ") || "(nothing)"} | summary now ${J((h.recs("log").find((x) => x.uid === it.uid) || {}).summary)}`);
  }
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

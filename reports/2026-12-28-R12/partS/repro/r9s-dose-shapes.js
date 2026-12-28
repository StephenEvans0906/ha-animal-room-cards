// R9 part S (saves that change what wasn't touched; renames): Edit Tank, Save with nothing changed, on Regular Dose rows in
// shapes R8's dose rename (renamedFrom, animal-room-cards.js:3677) now looks at: a name with spaces around it, in lower
// case, with a plural ("Easy Greens" vs entries "Easy Green"), a row with a Calculators rate. Every stored field of the tank
// and of its Dose entries is diffed. Run: REPO=<checkout> node repro/r9s-dose-shapes.js   (DASH=1: dashboard)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { rig, tank, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
const DASH = !!process.env.DASH;
const T = [tank("u-d", "Doses", { doses: [{ what: " prime ", amount: 2, unit: "mL", every: 7 }, { what: "Easy Greens", amount: 1, unit: "mL", every: 3 }, { what: "Flourish", amount: 5, unit: "mL", every: 7, rate: { amt: 5, unit: "mL", per: 60, perUnit: "gal" } }] })];
const L = [mk("d1", "Doses · Dose · Prime", { id: "d1", tankId: "d", type: "dose", date: "2026-12-18", what: "Prime", amount: 2, unit: "mL" }),
  mk("d2", "Doses · Dose · Easy Green", { id: "d2", tankId: "d", type: "dose", date: "2026-12-19", what: "Easy Green", amount: 1, unit: "mL" })];
(async () => {
  const { h, c, rec, type, editTank } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(L) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}`];
  const logs0 = J(h.recs("log").map((x) => [x.uid, x.summary, x.d.what]));
  const b = rec("tanks", "u-d"), r = await editTank("u-d");
  out.push(`Edit Tank, Save with nothing changed: ${J(r.toast)} | tank changed: ${r.changed.map((k) => `${k}: ${J(b[k])} → ${J(r.after[k])}`).join("; ") || "(nothing)"} | Dose entries ${J(h.recs("log").map((x) => [x.uid, x.summary, x.d.what])) === logs0 ? "unchanged" : `${logs0} → ${J(h.recs("log").map((x) => [x.uid, x.summary, x.d.what]))}`}`);
  const b2 = rec("tanks", "u-d"), r2 = await editTank("u-d", async () => { type(h.RA('.erow[data-row="dose"]')[2].querySelector(".r-name"), "Flourish Comprehensive"); });
  out.push(`rename Flourish (has a Calculators rate): ${J(r2.toast)} | tank changed: ${r2.changed.map((k) => `${k}: ${J(b2[k])} → ${J(r2.after[k])}`).join("; ") || "(nothing)"}`);
  Object.assign(c()._state, { open: "u-d", ttab: "overview", editing: null, modal: null }); await h.render();
  out.push(`rows: ${h.RA(".kv").filter((x) => /🧪/.test(x.textContent)).map((x) => h.sq(x.textContent)).join(" / ")}`);
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

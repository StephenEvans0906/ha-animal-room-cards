// R8 part S (classes: saves that change what wasn't touched; two readers for one value). Edit Tank and Seasonal
// Schedules on cases R7 didn't try:
//  A. renaming a piece of equipment / a regular dose that has a Seasonal Schedules rule ("gear:<name>" / "dose:<name>"):
//     does the rule follow the rename, as the piece's Filter Clean entries do?
//  B. renaming a custom water range made in the app ("Copper", key c_copper, readings p_c_copper): do its readings stay?
//  C. removing one dose row next to rows saved in other shapes ("2 mL", every "weekly", a row with no product)
//  D. Seasonal Schedules: Save with nothing changed on rules saved in other shapes (months as text, out of order, all 12,
//     the interval as text), and on a rule saved under a key in another case ("gear:Winter Filter")
// Prints the toast and every stored field that changed, and what the tank page then shows.
// Run: REPO=<checkout> node repro/r8s-edittank-more.js       (DASH=1: the dashboard card)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wS";
const { rig, tank, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
const DASH = !!process.env.DASH;
const T = [
  tank("u-r1", "Rename Gear", { equipmentList: [{ name: "Winter Filter", kind: "canister", every: 30, last: "2026-12-05" }], seasons: { "gear:winter filter": { alt: { m: [12], every: 10 } } } }),
  tank("u-r2", "Rename Dose", { doses: [{ what: "Winter Dose", amount: 1, unit: "mL", every: 14 }], seasons: { "dose:winter dose": { alt: { m: [12], every: 3 } } } }),
  tank("u-r3", "Rename Range", { waterParams: [{ k: "ph", lo: 6.5, hi: 7.5 }, { k: "c_copper", name: "Copper", lo: 0, hi: 0.1 }] }),
  tank("u-r4", "Remove Dose", { doses: [{ what: "Prime", amount: 2, unit: "mL", every: 7 }, { what: "   ", amount: 1 }, { what: "Excel", amount: "2 mL", unit: "mL", every: "weekly" }, { what: "Iron", amount: 1, unit: "mL" }] }),
  tank("u-s1", "Season Shapes", { equipmentList: [{ name: "Winter Filter", kind: "canister", every: 30 }, { name: "Chiller", kind: "chiller", every: 14 }], wcDays: 7, feedDays: 1,
    seasons: { wc: { on: ["4", "5", "6", "7", "8", "9", "10"] }, feed: { on: [10, 4, 5, 6, 7, 8, 9] }, "gear:winter filter": { alt: { m: [12], every: "10" } }, "gear:chiller": { on: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], alt: { m: [7], every: 7 } } } }),
  tank("u-s2", "Season Old Key", { equipmentList: [{ name: "Winter Filter", kind: "canister", every: 30 }], seasons: { "gear:Winter Filter": { alt: { m: [12], every: 10 } } } }),
];
const log = [mk("l1", "x", { id: "l1", tankId: "r3", type: "test", date: "2026-12-10", sortKey: Date.parse("2026-12-10"), p_c_copper: 0.05 }),
  mk("l2", "x", { id: "l2", tankId: "r1", type: "filter", date: "2026-12-05", sortKey: Date.parse("2026-12-05"), what: "Winter Filter", act: "Cleaned" }),
  mk("l3", "x", { id: "l3", tankId: "r2", type: "dose", date: "2026-12-14", sortKey: Date.parse("2026-12-14"), what: "Winter Dose", amount: 1, unit: "mL" })];
(async () => {
  const { h, c, rec, type, editTank } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(log) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}`];
  const sq = h.sq;
  const show = (label, before, r) => out.push(`${label}: ${J(r.toast)} | changed: ${r.changed.length ? r.changed.map((k) => `${k}: ${J(before[k])} → ${J(r.after[k])}`).join("; ") : "(nothing)"}`);
  const rowsOf = (kind) => h.RA(`.erow[data-row="${kind}"]`);
  const page = async (uid) => { Object.assign(c()._state, { open: uid, ttab: "overview", editing: null, modal: null }); await h.render(); const t = c()._model().tanks.find((x) => x.uid === uid); return t; };
  // A. rename a piece with a seasonal rule
  let t = await page("u-r1");
  out.push(`A1 before: Due First row: ${h.RA(".kv.gear").map((x) => sq(x.textContent).replace(/✓ \w+/g, "")).join(" / ")}`);
  let b = rec("tanks", "u-r1");
  let r = await editTank("u-r1", async () => { type(rowsOf("gear")[0].querySelector(".r-name"), "Winter Canister"); });
  show("A1 rename gear 'Winter Filter' → 'Winter Canister'", b, r);
  t = await page("u-r1");
  out.push(`   seasons now: ${J(rec("tanks", "u-r1").seasons)} | Due First row: ${h.RA(".kv.gear").map((x) => sq(x.textContent).replace(/✓ \w+/g, "")).join(" / ")} | Filter Clean entry what: ${J(rec("log", "l2").what)}`);
  t = await page("u-r2");
  out.push(`A2 before: dose model: ${J((t.doseAll || []).map((d) => [d.what, d.every, d.everyNow, d.next, d.left]))} | rows: ${h.RA(".kv").filter((x) => /🧪/.test(x.textContent)).map((x) => sq(x.textContent)).join(" / ")}`);
  b = rec("tanks", "u-r2");
  r = await editTank("u-r2", async () => { type(rowsOf("dose")[0].querySelector(".r-name"), "Winter Ferts"); });
  show("A2 rename dose 'Winter Dose' → 'Winter Ferts'", b, r);
  t = await page("u-r2");
  out.push(`   seasons now: ${J(rec("tanks", "u-r2").seasons)} | dose model: ${J((t.doseAll || []).map((d) => [d.what, d.every, d.everyNow, d.next, d.left]))} | rows: ${h.RA(".kv").filter((x) => /🧪/.test(x.textContent)).map((x) => sq(x.textContent)).join(" / ")} | Dose entry what: ${J(rec("log", "l3").what)}`);
  // B. rename a custom range made in the app
  b = rec("tanks", "u-r3");
  r = await editTank("u-r3", async () => { const row = rowsOf("wp").find((x) => x.querySelector(".r-cname") && x.querySelector(".r-cname").value === "Copper"); const nm = row && row.querySelector(".r-cname"); if (nm) type(nm, "Copper (Seachem)"); else out.push("   (no name box found on the Copper row: " + (row ? row.innerHTML.slice(0, 300) : "no row") + ")"); });
  show("B rename custom range 'Copper' → 'Copper (Seachem)'", b, r);
  t = await page("u-r3");
  out.push(`   ranges: ${J(rec("tanks", "u-r3").waterParams)} | latest per key: ${J(Object.fromEntries(Object.entries(t.latest || {}).map(([k, v]) => [k, v && v.v])))} | water rows: ${h.RA(".kv").map((x) => sq(x.textContent)).filter((x) => /copper/i.test(x)).join(" / ") || "(no Copper row)"}`);
  // C. remove the first dose row (Prime); the hidden row and the text-shaped Excel row stay as saved
  b = rec("tanks", "u-r4");
  r = await editTank("u-r4", async () => { rowsOf("dose")[0].querySelector("[data-rx]").click(); await h.tick(20); });
  show("C remove dose row 'Prime'", b, r);
  b = rec("tanks", "u-r4");
  r = await editTank("u-r4", async () => { const rows = rowsOf("dose"); type(rows[rows.length - 1].querySelector(".r-every"), "5"); });
  show("C2 then change Iron's Every to 5", b, r);
  // D. Seasonal Schedules, Save with nothing changed
  for (const uid of ["u-s1", "u-s2"]) {
    t = c()._model().tanks.find((x) => x.uid === uid);
    for (const [k, label] of c()._seKeys(t)) {
      if (!t.seasons || !Object.keys(t.seasons).length) continue;
      const before = rec("tanks", uid);
      Object.assign(c()._state, { open: uid, modal: "seasons", seKey: k, editing: null }); await h.render();
      if (!h.R("#sesave")) { out.push(`D ${t.name} ${k}: no editor (modal ${c()._state.modal})`); continue; }
      h.$("toasttext").textContent = "";
      await h.tap("#sesave", 300);
      const after = rec("tanks", uid);
      out.push(`D ${t.name} · ${label} (${k}) saved as ${J((before.seasons || {})[k])}: ${J(h.toast().trim())} | seasons ${J(before.seasons) === J(after.seasons) ? "unchanged" : `${J(before.seasons)} → ${J(after.seasons)}`}`);
      Object.assign(c()._state, { modal: null, seKey: null }); await h.render();
    }
  }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

// R9 part S (saves that change what wasn't touched): the shapes R8's sync now keeps on the phone (gear Every "2 weeks", Last
// "12/01/2026", Water Change Every "every 7 days", a Water Change dated "12/19/2026" at "30%", a sale at "$12.50"), each
// edited with ONE change somewhere else in the same record. Every stored field is diffed. (DASH=1: the dashboard card.)
// Run: REPO=<checkout> node repro/r9s-kept-onechange.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { rig, tank, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
const DASH = !!process.env.DASH;
const T = [tank("u-pl", "Planted", { size: "20 gal", volume: 20, wcDays: "every 7 days", feedDays: "daily", livestock: [{ name: "Neons", count: 10 }],
  equipmentList: [{ name: "Sponge", kind: "sponge", every: "2 weeks", last: "12/01/2026" }, { name: "Hob", kind: "hob", every: "monthly", last: "Dec 5, 2026" }] })];
const L = [mk("l1", "Planted · Water Change", { id: "l1", tankId: "pl", type: "wc", date: "12/19/2026", pct: "30%" }),
  mk("l2", "Planted · Sale · Neons", { id: "l2", tankId: "pl", type: "sale", date: "12/18/2026", what: "Neons", count: 2, price: "$12.50", cat: "Fish" })];
(async () => {
  const { h, c, rec, type, editLog, editTank } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(L) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}`];
  const rowsOf = (kind) => h.RA(`.erow[data-row="${kind}"]`);
  const show = (label, before, r) => out.push(`${label}: ${J(r.toast)} | changed: ${r.changed.length ? r.changed.map((k) => `${k}: ${J(before[k])} → ${J(r.after[k])}`).join("; ") : "(nothing)"}`);
  let b = rec("tanks", "u-pl");
  let r = await editTank("u-pl", async () => { type(h.R("#ed_name") || h.R('[id$="name"]'), "Planted 20"); });
  show("Edit Tank: rename the tank only", b, r);
  b = rec("tanks", "u-pl");
  r = await editTank("u-pl", async () => { type(rowsOf("gear")[0].querySelector(".r-name"), "Sponge Filter"); });
  show("Edit Tank: rename Sponge only (Every \"2 weeks\", Last \"12/01/2026\")", b, r);
  b = rec("tanks", "u-pl");
  r = await editTank("u-pl", async () => { const g = rowsOf("gear")[1], ev = g.querySelector(".r-every"); if (ev) type(ev, "21"); else out.push("  (no Every box on the HOB row)"); });
  show("Edit Tank: HOB Every \"monthly\" → 21 (Last \"Dec 5, 2026\" untouched)", b, r);
  Object.assign(c()._state, { open: "u-pl", ttab: "overview", editing: null, modal: null }); await h.render();
  out.push(`   page: ${h.RA(".kv.gear").map((x) => h.sq(x.textContent).replace(/✓ \w+/g, "")).join(" / ")}`);
  b = rec("log", "l1");
  r = await editLog("l1", async () => { const n = h.R("#le_note"); if (n) type(n, "big one"); else out.push("  (no note box)"); });
  show("Edit Entry: Water Change \"12/19/2026\" at \"30%\", add a note only", b, r);
  b = rec("log", "l2");
  r = await editLog("l2", async () => { const n = h.R("#le_note"); if (n) type(n, "to Sam"); });
  show("Edit Entry: Sale \"12/18/2026\" at \"$12.50\", add a note only", b, r);
  b = rec("log", "l2");
  r = await editLog("l2", async () => { const n = h.R("#le_count"); if (n) type(n, "3"); else out.push("  (no count box)"); });
  show("Edit Entry: the Sale's How Many 2 → 3", b, r);
  out.push(`summaries now: ${J(h.recs("log").map((x) => [x.uid, x.summary]))} (were ${J(L.map((x) => [x.uid, x.summary]))})`);
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

// R10 part S (class: renames; two readers for one value). R9 made a Regular Dose renamed onto another dose's name refused
// ("Listed Twice") and fish_tank_update leave entries alone when the new name is a name the tank "already had". New cases:
//  G1. in ONE save: remove dose "Potassium" and rename "Easy Green" to "Potassium"
//  G2. the same for equipment: remove "Right" and rename "Left" to "Right"
//  G3. a dose removed in an EARLIER save (its entries stay), then another dose renamed onto its name; then renamed back
//  G4. the same as G3 for equipment
//  G5. two pieces with different Last dates swapped by name in one save (Edit Tank logs a "clean" when a Last moves later)
// Prints the toast, stored rows, each entry's what, seasons, and what the page shows.
// Run: REPO=<checkout> node repro/r10s-rename-gone.js   (DASH=1: dashboard)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { rig, tank, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
const DASH = !!process.env.DASH;
const d = (s) => Date.parse(s);
// (entries as fish_log writes them: ts is when it was logged, and each Filter Clean moved the piece's Last to its date)
const T = [
  tank("u-g1", "Doses", { doses: [{ what: "Easy Green", amount: 1, unit: "mL", every: 3 }, { what: "Potassium", amount: 2, unit: "mL", every: 7 }], seasons: { "dose:potassium": { on: [3, 4, 5] } } }),
  tank("u-g2", "Gear", { equipmentList: [{ name: "Left", kind: "hob", every: 30, last: "2026-12-18" }, { name: "Right", kind: "sponge", every: 14, last: "2026-11-20" }] }),
  tank("u-g3", "Old Doses", { doses: [{ what: "Easy Green", amount: 1, unit: "mL", every: 3 }, { what: "Potassium", amount: 2, unit: "mL", every: 7 }] }),
  tank("u-g5", "Swap Gear", { equipmentList: [{ name: "Left", kind: "hob", every: 30, last: "2026-12-18" }, { name: "Right", kind: "sponge", every: 14, last: "2026-11-20" }] }),
  tank("u-g4", "Old Gear", { equipmentList: [{ name: "Left", kind: "hob", every: 30, last: "2026-12-18" }, { name: "Right", kind: "sponge", every: 14, last: "2026-11-20" }] }),
];
const log = [
  mk("g1a", "Doses · Dose · Easy Green", { id: "g1a", tankId: "g1", type: "dose", date: "2026-12-18", ts: d("2026-12-18") + 9e6, sortKey: d("2026-12-18"), what: "Easy Green", amount: 1, unit: "mL" }),
  mk("g1b", "Doses · Dose · Potassium", { id: "g1b", tankId: "g1", type: "dose", date: "2026-12-01", ts: d("2026-12-01") + 9e6, sortKey: d("2026-12-01"), what: "Potassium", amount: 2, unit: "mL" }),
  mk("g2a", "Gear · Filter Clean · Left", { id: "g2a", tankId: "g2", type: "filter", date: "2026-12-18", ts: d("2026-12-18") + 9e6, sortKey: d("2026-12-18"), what: "Left" }),
  mk("g2b", "Gear · Filter Clean · Right", { id: "g2b", tankId: "g2", type: "filter", date: "2026-11-20", ts: d("2026-11-20") + 9e6, sortKey: d("2026-11-20"), what: "Right" }),
  mk("g3a", "Old Doses · Dose · Easy Green", { id: "g3a", tankId: "g3", type: "dose", date: "2026-12-18", ts: d("2026-12-18") + 9e6, sortKey: d("2026-12-18"), what: "Easy Green", amount: 1, unit: "mL" }),
  mk("g3b", "Old Doses · Dose · Potassium", { id: "g3b", tankId: "g3", type: "dose", date: "2026-12-01", ts: d("2026-12-01") + 9e6, sortKey: d("2026-12-01"), what: "Potassium", amount: 2, unit: "mL" }),
  mk("g4a", "Old Gear · Filter Clean · Left", { id: "g4a", tankId: "g4", type: "filter", date: "2026-12-18", ts: d("2026-12-18") + 9e6, sortKey: d("2026-12-18"), what: "Left" }),
  mk("g4b", "Old Gear · Filter Clean · Right", { id: "g4b", tankId: "g4", type: "filter", date: "2026-11-20", ts: d("2026-11-20") + 9e6, sortKey: d("2026-11-20"), what: "Right" }),
  mk("g5a", "Swap Gear · Filter Clean · Left", { id: "g5a", tankId: "g5", type: "filter", date: "2026-12-18", ts: d("2026-12-18") + 9e6, sortKey: d("2026-12-18"), what: "Left" }),
  mk("g5b", "Swap Gear · Filter Clean · Right", { id: "g5b", tankId: "g5", type: "filter", date: "2026-11-20", ts: d("2026-11-20") + 9e6, sortKey: d("2026-11-20"), what: "Right" }),
];
(async () => {
  const { h, c, rec, type, editTank } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(log) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}`];
  const sq = h.sq;
  const show = (label, before, r) => out.push(`${label}: ${J(r.toast)} | changed: ${r.changed.length ? r.changed.map((k) => `${k}: ${J(before[k])} → ${J(r.after[k])}`).join("; ") : "(nothing)"}`);
  const rowsOf = (kind) => h.RA(`.erow[data-row="${kind}"]`);
  const page = async (uid) => { Object.assign(c()._state, { open: uid, ttab: "overview", editing: null, modal: null }); await h.render(); };
  const doseRows = () => h.RA(".kv").filter((x) => /🧪/.test(x.textContent)).map((x) => sq(x.textContent)).join(" / ");
  const gearRows = () => h.RA(".kv.gear").map((x) => sq(x.textContent).replace(/✓ \w+/g, "")).join(" / ");
  const whats = (ids) => J(ids.map((u) => `${u}:${rec("log", u).what}`));
  const rx = async (row) => { row.querySelector(".rx").click(); await h.tick(40); };
  // G1
  await page("u-g1"); out.push(`G1 before: ${doseRows()}`);
  let b = rec("tanks", "u-g1");
  let r = await editTank("u-g1", async () => { const rs = rowsOf("dose"); await rx(rs[1]); type(rowsOf("dose")[0].querySelector(".r-name"), "Potassium"); });
  show("G1 remove 'Potassium' and rename 'Easy Green' → 'Potassium' in one save", b, r);
  await page("u-g1"); out.push(`   doses: ${J(rec("tanks", "u-g1").doses)} | seasons: ${J(rec("tanks", "u-g1").seasons)} | entries: ${whats(["g1a", "g1b"])} | rows: ${doseRows()}`);
  // G2
  await page("u-g2"); out.push(`G2 before: ${gearRows()}`);
  b = rec("tanks", "u-g2");
  r = await editTank("u-g2", async () => { const rs = rowsOf("gear"); await rx(rs[1]); type(rowsOf("gear")[0].querySelector(".r-name"), "Right"); });
  show("G2 remove 'Right' and rename 'Left' → 'Right' in one save", b, r);
  await page("u-g2"); out.push(`   gear: ${J(rec("tanks", "u-g2").equipmentList)} | entries: ${whats(["g2a", "g2b"])} | rows: ${gearRows()}`);
  out.push(`   all Gear log entries: ${J(h.recs("log").filter((x) => x.d && x.d.tankId === "g2").map((x) => [x.uid, x.summary, x.d.date, x.d.what, x.d.fx || null]))}`);
  // G5
  await page("u-g5"); out.push(`G5 before: ${gearRows()}`);
  b = rec("tanks", "u-g5");
  r = await editTank("u-g5", async () => { const g = rowsOf("gear"); type(g[0].querySelector(".r-name"), "Right"); type(g[1].querySelector(".r-name"), "Left"); });
  show("G5 swap 'Left' <-> 'Right' in one save (different Last dates)", b, r);
  await page("u-g5"); out.push(`   gear: ${J(rec("tanks", "u-g5").equipmentList)} | rows: ${gearRows()}`);
  out.push(`   all Swap Gear log entries: ${J(h.recs("log").filter((x) => x.d && x.d.tankId === "g5").map((x) => [x.uid, x.d.date, x.d.what]))}`);
  // G3
  b = rec("tanks", "u-g3");
  r = await editTank("u-g3", async () => { await rx(rowsOf("dose")[1]); });
  show("G3a remove 'Potassium'", b, r);
  b = rec("tanks", "u-g3");
  r = await editTank("u-g3", async () => { type(rowsOf("dose")[0].querySelector(".r-name"), "Potassium"); });
  show("G3b later: rename 'Easy Green' → 'Potassium' (only old entries have that name)", b, r);
  await page("u-g3"); out.push(`   doses: ${J(rec("tanks", "u-g3").doses.map((x) => x.what))} | entries: ${whats(["g3a", "g3b"])} | rows: ${doseRows()}`);
  b = rec("tanks", "u-g3");
  r = await editTank("u-g3", async () => { type(rowsOf("dose")[0].querySelector(".r-name"), "Easy Green"); });
  show("G3c rename it back to 'Easy Green'", b, r);
  await page("u-g3"); out.push(`   entries: ${whats(["g3a", "g3b"])} | rows: ${doseRows()}`);
  // G4
  b = rec("tanks", "u-g4");
  r = await editTank("u-g4", async () => { await rx(rowsOf("gear")[1]); });
  show("G4a remove 'Right'", b, r);
  b = rec("tanks", "u-g4");
  r = await editTank("u-g4", async () => { type(rowsOf("gear")[0].querySelector(".r-name"), "Right"); });
  show("G4b later: rename 'Left' → 'Right'", b, r);
  await page("u-g4"); out.push(`   entries: ${whats(["g4a", "g4b"])} | rows: ${gearRows()}`);
  b = rec("tanks", "u-g4");
  r = await editTank("u-g4", async () => { type(rowsOf("gear")[0].querySelector(".r-name"), "Left"); });
  show("G4c rename it back to 'Left'", b, r);
  await page("u-g4"); out.push(`   entries: ${whats(["g4a", "g4b"])} | rows: ${gearRows()}`);
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

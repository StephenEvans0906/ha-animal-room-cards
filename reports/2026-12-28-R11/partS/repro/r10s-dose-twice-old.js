// R10 part S (two readers): a tank saved by R8 with two dose rows of one name (R9 finding 2 made new ones refused; rows saved
// twice before still save). What do the two rows show? Run: REPO=<checkout> node repro/r10s-dose-twice-old.js (DASH=1)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { rig, tank, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
const DASH = !!process.env.DASH;
const T = [tank("u-c", "Doses", { doses: [{ what: "Easy Green", amount: 1, unit: "mL", every: 3 }, { what: "Easy Green", amount: 2, unit: "mL", every: 7 }] })];
const log = [mk("l1", "Doses · Dose · Easy Green", { id: "l1", tankId: "c", type: "dose", date: "2026-12-18", ts: Date.parse("2026-12-18"), sortKey: Date.parse("2026-12-18"), what: "Easy Green", amount: 1, unit: "mL" })];
(async () => {
  const { h, c, rec, editTank } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(log) }, !DASH);
  Object.assign(c()._state, { open: "u-c", ttab: "overview", editing: null, modal: null }); await h.render();
  const rows = h.RA(".kv").filter((x) => /🧪/.test(x.textContent)).map((x) => h.sq(x.textContent));
  console.log(`# ${DASH ? "Dashboard card" : "Siphon app"}\nstored: ${J(rec("tanks", "u-c").doses)}\nrows: ${rows.join(" / ")}`);
  const r = await editTank("u-c");
  console.log(`Edit Tank, nothing changed: ${J(r.toast)} | changed: ${J(r.changed)}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

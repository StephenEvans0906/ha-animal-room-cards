// R8 part S (class: saves that change what wasn't touched): R7 made Edit Tank keep each list row exactly as saved when it
// is left as drawn. This changes ONE box inside a row saved in an odd shape (the HA chat's or a hand edit's) and diffs
// every stored field: the other boxes of that row, and the other rows, must stay as saved.
// Run: REPO=<checkout> node repro/r8s-edittank-rowchange.js       (DASH=1: the dashboard card)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wS";
const { rig, tank, J } = require(path.join(REPO, "test/r6s-rig.js"));
const T = [
  tank("u-g2", "Odd Button", { equipmentList: [{ name: "Canister", kind: "canister", every: 30, act: "Polished" }, { name: "CO2", kind: "co2", every: 30, act: "Checked", act2: "Polished" }] }),
  tank("u-g3", "Odd Dates", { equipmentList: [{ name: "Canister", kind: "canister", every: 30, added: "abc" }, { name: "HOB", kind: "hob", every: 7, added: "12/01/2026" }] }),
  tank("u-g4", "Gear Every Words", { equipmentList: [{ name: "Canister", kind: "canister", every: "2 weeks", added: "12/01/2026" }, { name: "Sponge", kind: "sponge", every: "abc" }] }),
  tank("u-d1", "Odd Doses", { doses: [{ what: "Prime", amount: "2 mL", unit: "mL", every: 7 }, { what: "Excel", amount: 1, unit: "mL", every: "weekly" }] }),
  tank("u-w1", "Odd Ranges", { waterParams: [{ k: "ph2", name: "pH Probe", lo: "6,5", hi: "abc" }, { k: "ph", lo: 6.5, hi: 7.5 }] }),
  tank("u-q1", "Quarantine Words", { quarantine: true, qDays: "14 days" }),
];
const STEPS = {
  "Odd Button": ["gear row 1 (act 'Polished'): Every 30 → 21", (h, rows) => rows("gear")[0].querySelector(".r-every")],
  "Odd Dates": ["gear row 2 (added '12/01/2026'): Every 7 → 10", (h, rows) => rows("gear")[1].querySelector(".r-every")],
  "Gear Every Words": ["gear row 2 (every 'abc'): Name Sponge → Sponge Filter", (h, rows) => rows("gear")[1].querySelector(".r-name")],
  "Odd Doses": ["dose row 1 (amount '2 mL'): Every 7 → 3", (h, rows) => rows("dose")[0].querySelector(".r-every")],
  "Odd Ranges": ["range row 1 ('ph2', lo '6,5', hi 'abc'): Max → 8", (h, rows) => rows("wp")[0].querySelector(".r-hi")],
  "Quarantine Words": ["Quarantine Days '14 days' → 21", (h) => h.R("#ed_qDays")],
};
const VAL = { "Odd Button": "21", "Odd Dates": "10", "Gear Every Words": "Sponge Filter", "Odd Doses": "3", "Odd Ranges": "8", "Quarantine Words": "21" };
(async () => {
  const DASH = !!process.env.DASH;
  const { h, rec, type, editTank } = await rig({ "fishroom/tanks.json": J(T) }, !DASH);
  const rows = (k) => h.RA(`.erow[data-row="${k}"]`);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}: one box changed inside an odd row`];
  for (const t of T) {
    const [label, el] = STEPS[t.summary], before = rec("tanks", t.uid);
    let found = true;
    const r = await editTank(t.uid, async () => { const e = el(h, rows); if (!e) { found = false; return; } type(e, VAL[t.summary]); });
    out.push(`${t.summary} · ${label}${found ? "" : " (box not found)"}: ${J(r.toast)}`);
    for (const k of r.changed) out.push(`   ${k}: ${J(before[k])} → ${J(r.after[k])}`);
  }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

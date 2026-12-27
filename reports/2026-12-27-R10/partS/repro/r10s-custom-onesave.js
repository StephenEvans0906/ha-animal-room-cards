// R10 part S (renames; two keys for one value). R9 fixed: after a custom water value is renamed (it keeps its key c_copper), a
// new value with the old name gets c_copper_2. New cases in ONE Edit Tank save:
//  H1. rename "Copper" → "Copper (Seachem)" and add a new custom value "Copper"
//  H2. add two new custom values whose keys are the same ("Iron" and "Iron!")
//  H3. swap two custom values' names ("Copper" ↔ "Iron")
// Run: REPO=<checkout> node repro/r10s-custom-onesave.js   (DASH=1: dashboard)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wS";
const { rig, tank, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
const DASH = !!process.env.DASH;
const T = [tank("u-h1", "One Save", { waterParams: [{ k: "c_copper", name: "Copper", lo: 0, hi: 0.1 }] }),
  tank("u-h2", "Two New", { waterParams: [] }),
  tank("u-h3", "Swap Custom", { waterParams: [{ k: "c_copper", name: "Copper", lo: 0, hi: 0.1 }, { k: "c_iron", name: "Iron", lo: 0, hi: 0.5 }] })];
const log = [mk("la", "x", { id: "la", tankId: "h1", type: "test", date: "2026-12-10", sortKey: Date.parse("2026-12-10"), p_c_copper: 0.05 }),
  mk("lb", "x", { id: "lb", tankId: "h3", type: "test", date: "2026-12-11", sortKey: Date.parse("2026-12-11"), p_c_copper: 0.06, p_c_iron: 0.2 })];
(async () => {
  const { h, c, rec, type, editTank } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(log) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}`];
  const show = (label, before, r) => out.push(`${label}: ${J(r.toast)} | changed: ${r.changed.length ? r.changed.map((k) => `${k}: ${J(before[k])} → ${J(r.after[k])}`).join("; ") : "(nothing)"}`);
  const rowsOf = (kind) => h.RA(`.erow[data-row="${kind}"]`);
  const addCustom = async (name, hi) => {
    const add = h.R('[data-addrow="wp"]'); add.click(); await h.tick(40);
    const rows = rowsOf("wp"), nr = rows[rows.length - 1], k = nr.querySelector(".r-k");
    k.value = "custom"; k.dispatchEvent(new h.w.Event("change")); await h.tick(30);
    const row2 = rowsOf("wp")[rowsOf("wp").length - 1]; type(row2.querySelector(".r-cname"), name); type(row2.querySelector(".r-hi"), hi);
  };
  const page = async (uid) => { Object.assign(c()._state, { open: uid, ttab: "overview", editing: null, modal: null }); await h.render(); return c()._model().tanks.find((x) => x.uid === uid); };
  const wpRows = () => h.RA(".kv").map((x) => h.sq(x.textContent)).filter((x) => /copper|iron/i.test(x)).map((x) => x.slice(0, 60)).join(" / ");
  let b = rec("tanks", "u-h1");
  let r = await editTank("u-h1", async () => { type(rowsOf("wp")[0].querySelector(".r-cname"), "Copper (Seachem)"); await addCustom("Copper", "1"); });
  show("H1 rename 'Copper' → 'Copper (Seachem)' and add a new 'Copper' in one save", b, r);
  await page("u-h1"); out.push(`   waterParams: ${J(rec("tanks", "u-h1").waterParams)} | rows: ${wpRows()}`);
  b = rec("tanks", "u-h2");
  r = await editTank("u-h2", async () => { await addCustom("Iron", "1"); await addCustom("Iron!", "2"); });
  show("H2 add 'Iron' and 'Iron!' in one save", b, r);
  out.push(`   waterParams: ${J(rec("tanks", "u-h2").waterParams)}`);
  await page("u-h3"); out.push(`H3 before: ${wpRows()}`);
  b = rec("tanks", "u-h3");
  r = await editTank("u-h3", async () => { const w0 = rowsOf("wp"); type(w0[0].querySelector(".r-cname"), "Iron"); type(w0[1].querySelector(".r-cname"), "Copper"); });
  show("H3 swap 'Copper' <-> 'Iron' names in one save", b, r);
  await page("u-h3"); out.push(`   waterParams: ${J(rec("tanks", "u-h3").waterParams)} | rows: ${wpRows()}`);
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

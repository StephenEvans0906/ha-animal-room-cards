// R9 part S (classes: saves that change what wasn't touched; two readers / two keys for one value). R8 made Edit Tank renames
// keep history (findings 6-8): a custom water value keeps its key, a Regular Dose's entries and seasonal rule follow its name,
// a piece's seasonal rule follows. New cases around those fixes:
//  A. a custom value renamed ("Copper" → "Copper (Seachem)", keeps key c_copper), then a NEW custom value named "Copper" added:
//     which key does it get, and whose readings does each row show?
//  B. a custom value renamed to the name of another custom value on the tank
//  C. a Regular Dose renamed to the name another dose row already has; and renamed back and forth (A → B → A)
//  D. a dose renamed while a Dose entry of it was logged with Several Tanks (tankIds) and one on another tank
//  E. a piece renamed onto a name that already has a Seasonal Schedules rule
//  F. two pieces swapped by name in one save (each keeps its own seasonal rule?)
// Prints the toast, the stored rows and keys, and what the page shows. Run: REPO=<checkout> node repro/r9s-rename-more.js  (DASH=1: dashboard)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { rig, tank, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
const DASH = !!process.env.DASH;
const T = [
  tank("u-a", "Copper Tank", { waterParams: [{ k: "c_copper", name: "Copper", lo: 0, hi: 0.1 }] }),
  tank("u-b", "Two Customs", { waterParams: [{ k: "c_copper", name: "Copper", lo: 0, hi: 0.1 }, { k: "c_iron", name: "Iron", lo: 0, hi: 0.5 }] }),
  tank("u-c", "Doses", { doses: [{ what: "Easy Green", amount: 1, unit: "mL", every: 3 }, { what: "Potassium", amount: 2, unit: "mL", every: 7 }] }),
  tank("u-d", "Several", { doses: [{ what: "Prime", amount: 2, unit: "mL", every: 7 }] }),
  tank("u-d2", "Other Tank", { doses: [{ what: "Prime", amount: 1, unit: "mL", every: 7 }] }),
  tank("u-e", "Gear Seasons", { equipmentList: [{ name: "Old Filter", kind: "hob", every: 30, last: "2026-12-05" }], seasons: { "gear:old filter": { alt: { m: [12], every: 10 } }, "gear:new filter": { alt: { m: [12], every: 5 } } } }),
  tank("u-f", "Swap", { equipmentList: [{ name: "Left", kind: "hob", every: 30, last: "2026-12-05" }, { name: "Right", kind: "sponge", every: 14, last: "2026-12-05" }], seasons: { "gear:left": { alt: { m: [12], every: 10 } }, "gear:right": { alt: { m: [12], every: 4 } } } }),
];
const log = [mk("la", "x", { id: "la", tankId: "a", type: "test", date: "2026-12-10", sortKey: Date.parse("2026-12-10"), p_c_copper: 0.05 }),
  mk("lb", "x", { id: "lb", tankId: "b", type: "test", date: "2026-12-11", sortKey: Date.parse("2026-12-11"), p_c_copper: 0.06, p_c_iron: 0.2 }),
  mk("lc1", "Doses · Dose · Easy Green", { id: "lc1", tankId: "c", type: "dose", date: "2026-12-18", sortKey: Date.parse("2026-12-18"), what: "Easy Green", amount: 1, unit: "mL" }),
  mk("lc2", "Doses · Dose · Potassium", { id: "lc2", tankId: "c", type: "dose", date: "2026-12-10", sortKey: Date.parse("2026-12-10"), what: "Potassium", amount: 2, unit: "mL" }),
  mk("ld1", "Several · Dose · Prime", { id: "ld1", tankId: "d", type: "dose", date: "2026-12-19", sortKey: Date.parse("2026-12-19"), what: "Prime", amount: 2, unit: "mL" }),
  mk("ld2", "Several Tanks · Dose · Prime", { id: "ld2", tankId: "d", tankIds: ["d", "d2"], type: "dose", date: "2026-12-17", sortKey: Date.parse("2026-12-17"), what: "Prime", amount: 2, unit: "mL" }),
  mk("ld3", "Other Tank · Dose · Prime", { id: "ld3", tankId: "d2", type: "dose", date: "2026-12-16", sortKey: Date.parse("2026-12-16"), what: "Prime", amount: 1, unit: "mL" })];
(async () => {
  const { h, c, rec, type, editTank } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(log) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}`];
  const sq = h.sq;
  const show = (label, before, r) => out.push(`${label}: ${J(r.toast)} | changed: ${r.changed.length ? r.changed.map((k) => `${k}: ${J(before[k])} → ${J(r.after[k])}`).join("; ") : "(nothing)"}`);
  const rowsOf = (kind) => h.RA(`.erow[data-row="${kind}"]`);
  const page = async (uid) => { Object.assign(c()._state, { open: uid, ttab: "overview", editing: null, modal: null }); await h.render(); return c()._model().tanks.find((x) => x.uid === uid); };
  const latest = (t) => J(Object.fromEntries(Object.entries(t.latest || {}).map(([k, v]) => [k, v && v.v])));
  const wpRows = () => h.RA(".kv").map((x) => sq(x.textContent)).filter((x) => /copper|iron/i.test(x)).map((x) => x.slice(0, 80)).join(" / ");
  // A
  let b = rec("tanks", "u-a");
  let r = await editTank("u-a", async () => { type(rowsOf("wp")[0].querySelector(".r-cname"), "Copper (Seachem)"); });
  show("A1 rename 'Copper' → 'Copper (Seachem)'", b, r);
  b = rec("tanks", "u-a");
  r = await editTank("u-a", async () => {
    const add = h.R('[data-add="wp"]') || h.RA("button").find((x) => /Add.*(Value|Range|Water)/i.test(x.textContent));
    if (!add) { out.push("   (no add button for water values)"); return; }
    add.click(); await h.tick(40);
    const rows = rowsOf("wp"), nr = rows[rows.length - 1], k = nr.querySelector(".r-k");
    if (k) { k.value = "custom"; k.dispatchEvent(new h.w.Event("change")); await h.tick(30); }
    const row2 = rowsOf("wp")[rowsOf("wp").length - 1];
    type(row2.querySelector(".r-cname"), "Copper"); const hi = row2.querySelector(".r-hi"); if (hi) type(hi, "1");
  });
  show("A2 then add a new custom value 'Copper'", b, r);
  let t = await page("u-a");
  out.push(`   waterParams: ${J(rec("tanks", "u-a").waterParams)} | latest per key: ${latest(t)} | rows: ${wpRows()}`);
  // B
  b = rec("tanks", "u-b");
  r = await editTank("u-b", async () => { type(rowsOf("wp")[1].querySelector(".r-cname"), "Copper"); });
  show("B rename 'Iron' → 'Copper' (another row's name)", b, r);
  t = await page("u-b"); out.push(`   waterParams: ${J(rec("tanks", "u-b").waterParams)} | latest: ${latest(t)} | rows: ${wpRows()}`);
  // C
  const doseRows = () => h.RA(".kv").filter((x) => /🧪/.test(x.textContent)).map((x) => sq(x.textContent)).join(" / ");
  t = await page("u-c"); out.push(`C before: ${doseRows()}`);
  b = rec("tanks", "u-c");
  r = await editTank("u-c", async () => { type(rowsOf("dose")[1].querySelector(".r-name"), "Easy Green"); });
  show("C1 rename 'Potassium' → 'Easy Green' (the other row's name)", b, r);
  t = await page("u-c"); out.push(`   doses: ${J(rec("tanks", "u-c").doses)} | entries: ${J(["lc1", "lc2"].map((u) => rec("log", u).what))} | rows: ${doseRows()}`);
  b = rec("tanks", "u-c");
  r = await editTank("u-c", async () => { type(rowsOf("dose")[0].querySelector(".r-name"), "Easy Green Plus"); });
  show("C2 rename 'Easy Green' → 'Easy Green Plus'", b, r);
  b = rec("tanks", "u-c");
  r = await editTank("u-c", async () => { type(rowsOf("dose")[0].querySelector(".r-name"), "Easy Green"); });
  show("C3 and back to 'Easy Green'", b, r);
  t = await page("u-c"); out.push(`   doses: ${J(rec("tanks", "u-c").doses.map((x) => x.what))} | entries: ${J(["lc1", "lc2"].map((u) => rec("log", u).what))} | rows: ${doseRows()}`);
  // D
  t = await page("u-d"); out.push(`D before: Several: ${doseRows()}`); await page("u-d2"); out.push(`   Other Tank: ${doseRows()}`);
  b = rec("tanks", "u-d");
  r = await editTank("u-d", async () => { type(rowsOf("dose")[0].querySelector(".r-name"), "Prime Pro"); });
  show("D rename 'Prime' → 'Prime Pro' on Several", b, r);
  out.push(`   entries what: ${J(["ld1", "ld2", "ld3"].map((u) => [u, rec("log", u).what, (h.recs("log").find((x) => x.uid === u) || {}).summary]))}`);
  await page("u-d"); out.push(`   Several now: ${doseRows()}`); await page("u-d2"); out.push(`   Other Tank now: ${doseRows()}`);
  // E
  b = rec("tanks", "u-e");
  r = await editTank("u-e", async () => { type(rowsOf("gear")[0].querySelector(".r-name"), "New Filter"); });
  show("E rename 'Old Filter' → 'New Filter' (a rule is already saved under new filter)", b, r);
  await page("u-e"); out.push(`   seasons: ${J(rec("tanks", "u-e").seasons)} | row: ${h.RA(".kv.gear").map((x) => sq(x.textContent).replace(/✓ \w+/g, "")).join(" / ")}`);
  // F
  await page("u-f"); out.push(`F before: ${h.RA(".kv.gear").map((x) => sq(x.textContent).replace(/✓ \w+/g, "")).join(" / ")}`);
  b = rec("tanks", "u-f");
  r = await editTank("u-f", async () => { const g = rowsOf("gear"); type(g[0].querySelector(".r-name"), "Right"); type(g[1].querySelector(".r-name"), "Left"); });
  show("F swap 'Left' ↔ 'Right' in one save", b, r);
  await page("u-f"); out.push(`   seasons: ${J(rec("tanks", "u-f").seasons)} | rows: ${h.RA(".kv.gear").map((x) => sq(x.textContent).replace(/✓ \w+/g, "")).join(" / ")}`);
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
